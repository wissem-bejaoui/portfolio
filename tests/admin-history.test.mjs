import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {githubClient} from '../server/github.mjs';
import {PATHS} from '../server/schema.mjs';
import {createHandler} from '../server/worker.mjs';
const files=Object.fromEntries(await Promise.all(PATHS.map(async p=>[p,JSON.parse(await readFile(new URL('../'+p,import.meta.url),'utf8'))])));
const previous=JSON.parse(JSON.stringify(files));previous['locales/fr.json']['nav.index']='Accueil ancien';
const head='a'.repeat(40),old='b'.repeat(40),next='c'.repeat(40);
const env={ADMIN_ORIGIN:'https://test.example',GOOGLE_CLIENT_ID:'test.apps.googleusercontent.com',GOOGLE_CLIENT_SECRET:'test-only',SESSION_SECRET:'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',GITHUB_TOKEN:'test'};
function mock({status='ahead',moved=false,incompatible=false,seo=false}={}){
 const calls=[];let heads=0;
 const transport=async(url,options)=>{
  const u=new URL(url),path=u.pathname.replace('/repos/wissem-bejaoui/portfolio',''),body=options.body?JSON.parse(options.body):null;
  calls.push({path,method:options.method,body});
  if(path==='/git/ref/heads/v2')return Response.json({object:{sha:moved&&++heads>1?'d'.repeat(40):head}});
  if(path==='/commits')return Response.json([{sha:old,commit:{message:'Old content',committer:{date:'2026-12-01T00:00:00Z'}}}]);
  if(path.startsWith('/compare/'))return Response.json({status});
  if(path.startsWith('/contents/')){
   const p=path.slice(10),historical=u.searchParams.get('ref')===old;
   if(p.endsWith('.html')){const b=Buffer.from('<html><head><title>Current</title><meta name="description" content="Current"></head><body>New code</body></html>');return Response.json({encoding:'base64',content:b.toString('base64'),size:b.length});}
   const value=historical?JSON.parse(JSON.stringify(previous[p])):files[p];if(seo&&historical&&p===PATHS[0])value.settings.seo={index:{title:{fr:'Old SEO title'}}};
   if(incompatible&&historical&&p==='data/portfolio.json')return Response.json({encoding:'base64',content:Buffer.from('{}').toString('base64'),size:2});
   const b=Buffer.from(JSON.stringify(value));return Response.json({encoding:'base64',content:b.toString('base64'),size:b.length});
  }
  if(path==='/git/commits/'+head)return Response.json({tree:{sha:'e'.repeat(40)}});
  if(path==='/git/trees')return Response.json({sha:'f'.repeat(40)});
  if(path==='/git/commits')return Response.json({sha:next});
  if(path==='/git/refs/heads/v2')return Response.json({object:{sha:next}});
  throw Error('Unexpected request '+path);
 };
 return {client:githubClient(env,transport),calls};
}
test('history merges duplicates across content paths',async()=>{
 const {client}=mock(),r=await client.history();assert.equal(r.revision,head);assert.equal(r.entries.length,1);assert.deepEqual(r.entries[0].paths,PATHS);
});
test('compatible historical snapshot and stale revision rejection',async()=>{
 const {client,calls}=mock();const r=await client.version(old);assert.equal(r.compatible,true);assert.equal(r.baseRevision,head);
 await assert.rejects(client.rollback({baseRevision:old,targetRevision:old}),e=>e.status===409);assert.equal(calls.some(c=>c.method==='PATCH'),false);
});
test('restore only changed approved file, no force push',async()=>{
 const {client,calls}=mock();const result=await client.rollback({baseRevision:head,targetRevision:old});
 assert.equal(result.revision,next);assert.deepEqual(result.changed,['locales/fr.json']);
 assert.deepEqual(calls.find(c=>c.path==='/git/trees').body.tree.map(t=>t.path),['locales/fr.json']);
 assert.deepEqual(calls.find(c=>c.path==='/git/commits'&&c.method==='POST').body.parents,[head]);
 assert.deepEqual(calls.find(c=>c.method==='PATCH').body,{sha:next,force:false});
});
test('non ancestor, incompatible and concurrent revisions cannot write',async()=>{
 for(const options of [{status:'diverged'},{incompatible:true},{moved:true}]){
  const {client,calls}=mock(options);await assert.rejects(client.rollback({baseRevision:head,targetRevision:old}),e=>[409,422].includes(e.status));assert.equal(calls.some(c=>c.method==='PATCH'),false);
 }
});
test('history endpoints require authentication and rollback same-origin action',async()=>{
 const deny=createHandler({verify:async()=>false});
 for(const p of ['history','version?revision='+old,'rollback'])assert.equal((await deny(new Request('https://test.example/api/'+p),env)).status,401);
 let called=0;const allow=createHandler({verify:async()=>true,client:()=>({rollback:async()=>{called++;return {revision:next,changed:[]};}})});
 const req=origin=>new Request('https://test.example/api/rollback',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json','X-Portfolio-Action':'rollback'},body:JSON.stringify({baseRevision:head,targetRevision:old})});
 assert.equal((await allow(req('https://other.example'),env)).status,403);assert.equal(called,0);
 assert.equal((await allow(req('https://test.example'),env)).status,200);assert.equal(called,1);
});
test('compare tracks record order, field updates, additions and removals',async()=>{
 const context={};vm.createContext(context);vm.runInContext(await readFile(new URL('../admin/history.js',import.meta.url),'utf8'),context);
 const changes=context.PortfolioHistory.compare({x:[{id:'a',title:'old'},{id:'b'}]},{x:[{id:'c'},{id:'a',title:'new'}]});
 for(const path of ['x / order','x / a / title','x / b','x / c'])assert.ok(changes.some(c=>c.path===path));
});

test('rollback regenerates SEO from restored data without restoring historical code',async()=>{
 const {client,calls}=mock({seo:true});
 await client.rollback({baseRevision:head,targetRevision:old});
 const entries=calls.find(c=>c.path==='/git/trees').body.tree;
 const html=entries.find(x=>x.path==='index.html');
 assert.match(html.content,/<title>Old SEO title<\/title>/);
 assert.match(html.content,/<body>New code<\/body>/);
});
