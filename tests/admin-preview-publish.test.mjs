import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
import {createHandler} from '../server/worker.mjs';
const source=await readFile(new URL('../admin/publish.js',import.meta.url),'utf8');
const revision='a'.repeat(40),next='b'.repeat(40);
const sample={'data/portfolio.json':{schemaVersion:1},'locales/fr.json':{key:'FR'},'locales/en.json':{key:'EN'},'locales/ar.json':{key:'AR'}};
function api(fetch){const context={URL,fetch};vm.createContext(context);vm.runInContext(source,context);return context.PortfolioPublish;}
test('snapshot validation and same-origin API',async()=>{
 const calls=[];const p=api(async(url,options)=>{calls.push({url,options});return Response.json(url.endsWith('session')?{authenticated:true,repository:'wissem-bejaoui/portfolio',branch:'v2'}:{revision,files:sample});});
 const result=await p.connect();assert.equal(result.revision,revision);assert.equal(result.catalogs.ar.key,'AR');
 assert.deepEqual(calls.map(x=>x.url),['/api/session','/api/snapshot']);
 assert.equal(calls[0].options.credentials,'same-origin');
 assert.throws(()=>p.snapshot({revision:'bad',files:sample}));
});
test('wrong target blocked; static 404 is local',async()=>{
 await assert.rejects(api(async()=>Response.json({authenticated:true,repository:'other/repo',branch:'v2'})).connect());
 assert.equal(await api(async()=>new Response('not found',{status:404})).connect(),null);
 await assert.rejects(api(async()=>Response.json({error:'Unauthorized'},{status:401})).connect(),e=>e.status===401);
 await assert.rejects(api(async()=>Response.json({error:'Unavailable'},{status:502})).connect(),e=>e.status===502);
});
test('publish sends base revision and exact draft, validates response',async()=>{
 let body;const p=api(async(url,options)=>{assert.equal(url,'/api/publish');assert.equal(options.headers['X-Portfolio-Action'],'publish');body=JSON.parse(options.body);return Response.json({revision:next,changed:['locales/fr.json']});});
 const result=await p.publish(revision,sample);assert.equal(result.revision,next);assert.equal(body.baseRevision,revision);assert.deepEqual(body.files,sample);
 await assert.rejects(p.publish('bad',sample));
 await assert.rejects(api(async()=>Response.json({revision:next,changed:['server/worker.mjs']})).publish(revision,sample));
});
test('draft export is an independent copy; preview paths allowlisted',()=>{
 const p=api(()=>{}),d={profile:{name:'old'}},c={fr:{k:'f'},en:{k:'e'},ar:{k:'a'}};
 const f=p.files(d,c);d.profile.name='new';assert.equal(f['data/portfolio.json'].profile.name,'old');
 const base='https://example.test/portfolio/admin/index.html';
 const url=new URL(p.previewUrl('cv','ar',base));assert.equal(url.pathname,'/portfolio/cv.html');assert.equal(url.searchParams.get('preview'),'1');assert.equal(url.searchParams.get('lang'),'ar');
 assert.throws(()=>p.previewUrl('../admin','fr',base));assert.throws(()=>p.previewUrl('cv','xx',base));
});
test('worker frame policy limited to preview routes and live files stay authenticated',async()=>{
 const env={ADMIN_ORIGIN:'https://test.example',GOOGLE_CLIENT_ID:'test.apps.googleusercontent.com',GOOGLE_CLIENT_SECRET:'test-only',SESSION_SECRET:'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',GITHUB_TOKEN:'test',ASSETS:{fetch:async()=>new Response('html')}};
 const handler=createHandler({verify:async()=>true,client:()=>({readFile:async path=>({path})})});
 for(const [path,expected] of [['/cv.html?preview=1','SAMEORIGIN'],['/cv.html','DENY'],['/admin/index.html?preview=1','DENY']]){
  const r=await handler(new Request('https://test.example'+path),env);assert.equal(r.headers.get('X-Frame-Options'),expected);
 }
 const r=await handler(new Request('https://test.example/data/portfolio.json'),env);assert.equal((await r.json()).path,'data/portfolio.json');
 const denied=createHandler({verify:async()=>false});assert.equal((await denied(new Request('https://test.example/data/portfolio.json'),env)).status,401);
});
