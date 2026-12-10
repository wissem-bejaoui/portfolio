import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {config,claimsValid,authenticate} from '../server/auth.mjs';
import {PATHS,validateBundle} from '../server/schema.mjs';
import {githubClient} from '../server/github.mjs';
import {createHandler} from '../server/worker.mjs';

const files=Object.fromEntries(await Promise.all(PATHS.map(async p=>[p,JSON.parse(await readFile(new URL('../'+p,import.meta.url),'utf8'))])));
const copy=x=>JSON.parse(JSON.stringify(x));
const env={ACCESS_TEAM_DOMAIN:'https://test.cloudflareaccess.com',ACCESS_AUD:'test-aud',ADMIN_EMAIL:'admin@example.com',GITHUB_TOKEN:'test-only'};
const cfg=config(env);
const claims={iss:cfg.issuer,aud:[cfg.audience],email:cfg.email,exp:2000,nbf:900};
test('valid canonical content',()=>assert.deepEqual(validateBundle(files,files),[]));
test('arbitrary path, unknown field, missing locale and null record rejected',()=>{
 for(const modify of [f=>f['server/worker.mjs']={},f=>f[PATHS[0]].profile.secret='x',f=>delete f['locales/ar.json']['nav.index'],f=>f[PATHS[0]].experience=[null]]){
  const f=copy(files);modify(f);assert.ok(validateBundle(f,files).length);
 }
});
test('claim checks fail closed',()=>{
 assert.ok(claimsValid(claims,cfg,1000));assert.throws(()=>config({}));
 for(const [k,v] of [['iss','bad'],['aud',['bad']],['email','other@example.com'],['exp',999],['nbf',1001]])assert.equal(claimsValid({...claims,[k]:v},cfg,1000),false);
});
test('unsigned or malformed assertion rejected',async()=>{
 assert.equal(await authenticate(new Request('https://admin.test'),cfg),false);
 assert.equal(await authenticate(new Request('https://admin.test',{headers:{'Cf-Access-Jwt-Assertion':'bad'}}),cfg),false);
});
test('real RSA signature verification and tamper rejection',async()=>{
 const oldFetch=globalThis.fetch;
 if(!globalThis.crypto)Object.defineProperty(globalThis,'crypto',{value:webcrypto,configurable:true});
 const keys=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
 const jwk=await crypto.subtle.exportKey('jwk',keys.publicKey);
 globalThis.fetch=async()=>Response.json({keys:[{...jwk,kid:'test-key',alg:'RS256'}]});
 try{
  const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
  const h=encode({alg:'RS256',kid:'test-key'}),p=encode({...claims,exp:Math.floor(Date.now()/1000)+60});
  const sig=Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',keys.privateKey,new TextEncoder().encode(h+'.'+p))).toString('base64url');
  const req=t=>new Request('https://admin.test',{headers:{'Cf-Access-Jwt-Assertion':t}});
  assert.equal(await authenticate(req(h+'.'+p+'.'+sig),cfg),true);
  assert.equal(await authenticate(req(h+'.'+encode({...claims,exp:Math.floor(Date.now()/1000)+120})+'.'+sig),cfg),false);
 }finally{globalThis.fetch=oldFetch;}
});
test('all routes reject anonymous access and missing config',async()=>{
 const h=createHandler({verify:async()=>false,client:()=>{throw Error('must not reach GitHub');}});
 for(const p of ['/','/admin/index.html','/api/session','/api/snapshot','/api/publish'])assert.equal((await h(new Request('https://admin.test'+p),env)).status,401);
 assert.equal((await h(new Request('https://admin.test'),{})).status,503);
});
test('publish requires same origin, custom action and valid JSON',async()=>{
 let called=0;
 const h=createHandler({verify:async()=>true,client:()=>({publish:async body=>{called++;return body;}})});
 const req=(headers,body='{}')=>new Request('https://admin.test/api/publish',{method:'POST',headers,body});
 const valid={Origin:'https://admin.test','Content-Type':'application/json','X-Portfolio-Action':'publish'};
 assert.equal((await h(req({...valid,Origin:'https://other.test'}),env)).status,403);
 assert.equal((await h(req({...valid,'X-Portfolio-Action':'no'}),env)).status,403);
 assert.equal((await h(req({...valid,'Content-Type':'text/plain'}),env)).status,415);
 assert.equal((await h(req(valid,'{'),env)).status,400);
 assert.equal((await h(req(valid,'x'.repeat(512001)),env)).status,413);
 assert.equal(called,0);
 assert.equal((await h(req(valid),env)).status,200);assert.equal(called,1);
});
function mockGitHub({changedHead=false}={}){
 const parent='a'.repeat(40),next='b'.repeat(40),other='c'.repeat(40),calls=[];let reads=0;
 const transport=async (url,init)=>{
  const path=new URL(url).pathname.replace('/repos/wissem-bejaoui/portfolio','');
  calls.push({path,method:init.method,body:init.body?JSON.parse(init.body):null});
  if(path==='/git/ref/heads/v2')return Response.json({object:{sha:changedHead&&++reads>1?other:parent}});
  if(path.startsWith('/contents/')){const p=path.slice(10);const b=Buffer.from(JSON.stringify(files[p]));return Response.json({encoding:'base64',content:b.toString('base64'),size:b.length});}
  if(path==='/git/commits/'+parent)return Response.json({tree:{sha:'d'.repeat(40)}});
  if(path==='/git/trees')return Response.json({sha:'e'.repeat(40)});
  if(path==='/git/commits')return Response.json({sha:next});
  if(path==='/git/refs/heads/v2')return Response.json({object:{sha:next}});
  throw Error('Unexpected GitHub request '+path);
 };
 return {client:githubClient(env,transport),parent,next,calls};
}
test('publish only changed allowlisted paths, one non-force commit',async()=>{
 const {client,parent,next,calls}=mockGitHub();const edited=copy(files);edited['locales/fr.json']['nav.index']='Accueil test';
 const r=await client.publish({baseRevision:parent,files:edited});
 assert.equal(r.revision,next);assert.deepEqual(r.changed,['locales/fr.json']);
 assert.deepEqual(calls.find(c=>c.path==='/git/trees').body.tree.map(x=>x.path),['locales/fr.json']);
 assert.deepEqual(calls.find(c=>c.method==='PATCH').body,{sha:next,force:false});
});
test('stale and concurrent revision cannot update branch',async()=>{
 const a=mockGitHub();await assert.rejects(a.client.publish({baseRevision:'f'.repeat(40),files}),e=>e.status===409);
 assert.equal(a.calls.some(c=>c.method==='PATCH'),false);
 const b=mockGitHub({changedHead:true});const edited=copy(files);edited['locales/fr.json']['nav.index']='Accueil test';
 await assert.rejects(b.client.publish({baseRevision:b.parent,files:edited}),e=>e.status===409);
 assert.equal(b.calls.some(c=>c.method==='PATCH'),false);
});
