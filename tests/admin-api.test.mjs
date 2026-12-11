import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {webcrypto} from 'node:crypto';
import {config,claimsValid,authenticate,begin,complete,verifyGoogle} from '../server/auth.mjs';
import {PATHS,validateBundle} from '../server/schema.mjs';
import {githubClient} from '../server/github.mjs';
import {createHandler} from '../server/worker.mjs';

const files=Object.fromEntries(await Promise.all(PATHS.map(async p=>[p,JSON.parse(await readFile(new URL('../'+p,import.meta.url),'utf8'))])));
const copy=x=>JSON.parse(JSON.stringify(x));
const env={ADMIN_ORIGIN:'https://admin.test',GOOGLE_CLIENT_ID:'test.apps.googleusercontent.com',GOOGLE_CLIENT_SECRET:'test-only',SESSION_SECRET:'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',GITHUB_TOKEN:'test-only'};
const cfg=config(env);
const claims={iss:'https://accounts.google.com',aud:cfg.clientId,email:cfg.email,email_verified:true,sub:'12345',nonce:'test',iat:990,exp:2000,nbf:900};
test('valid canonical content',()=>assert.deepEqual(validateBundle(files,files),[]));
test('arbitrary path, unknown field, missing locale and null record rejected',()=>{
 for(const modify of [f=>f['server/worker.mjs']={},f=>f[PATHS[0]].profile.secret='x',f=>delete f['locales/ar.json']['nav.index'],f=>f[PATHS[0]].experience=[null]]){
  const f=copy(files);modify(f);assert.ok(validateBundle(f,files).length);
 }
});
test('Google OIDC claims fail closed',()=>{
 assert.ok(claimsValid(claims,cfg,'test',1000));assert.throws(()=>config({}));
 for(const [k,v] of [['iss','bad'],['aud','bad'],['email','other@example.com'],['email_verified',false],['nonce','wrong'],['exp',999],['nbf',1001],['iat',1031],['sub','']])assert.equal(claimsValid({...claims,[k]:v},cfg,'test',1000),false);
});
test('forged cookie and legacy Access assertion are rejected',async()=>{
 assert.equal(await authenticate(new Request(cfg.origin),cfg),false);
 assert.equal(await authenticate(new Request(cfg.origin,{headers:{Cookie:'__Host-portfolio-session=bad','Cf-Access-Jwt-Assertion':'bad'}}),cfg),false);
});
test('actual RSA Google ID verification, PKCE, signed session and tampering',async()=>{
 if(!globalThis.crypto)Object.defineProperty(globalThis,'crypto',{value:webcrypto,configurable:true});
 const kp=await crypto.subtle.generateKey({name:'RSASSA-PKCS1-v1_5',modulusLength:2048,publicExponent:new Uint8Array([1,0,1]),hash:'SHA-256'},true,['sign','verify']);
 const jwk=await crypto.subtle.exportKey('jwk',kp.publicKey);
 const flow=await begin(cfg),url=new URL(flow.location);
 assert.equal(url.origin,'https://accounts.google.com');assert.equal(url.searchParams.get('scope'),'openid email');
 assert.equal(url.searchParams.get('code_challenge_method'),'S256');
 assert.match(flow.cookie,/HttpOnly; Secure; SameSite=Lax/);
 const encode=x=>Buffer.from(JSON.stringify(x)).toString('base64url');
 const time=Math.floor(Date.now()/1000),p={...claims,nonce:url.searchParams.get('nonce'),iat:time,exp:time+60,nbf:time-1};
 const h=encode({alg:'RS256',kid:'test-key'}),body=encode(p);
 const sig=Buffer.from(await crypto.subtle.sign('RSASSA-PKCS1-v1_5',kp.privateKey,new TextEncoder().encode(h+'.'+body))).toString('base64url');
 const token=h+'.'+body+'.'+sig;
 let exchanges=0;
 const transport=async (target,options)=>{
  assert.equal(options.redirect,'manual');
  if(target==='https://oauth2.googleapis.com/token'){
   exchanges++;const verifier=options.body.get('code_verifier');
   const challenge=Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))).toString('base64url');
   assert.equal(challenge,url.searchParams.get('code_challenge'));
   assert.equal(options.body.get('redirect_uri'),cfg.redirect);
   return Response.json({id_token:token});
  }
  assert.equal(target,'https://www.googleapis.com/oauth2/v3/certs');return Response.json({keys:[{...jwk,kid:'test-key',alg:'RS256'}]});
 };
 assert.equal(await verifyGoogle(h+'.'+encode({...p,exp:time+120})+'.'+sig,cfg,p.nonce,transport),null);
 assert.equal(await verifyGoogle(token,cfg,'wrong',transport),null);
 const callback=state=>new Request(cfg.redirect+'?code=test&state='+state,{headers:{Cookie:flow.cookie.split(';')[0]}});
 await assert.rejects(complete(callback('bad'),cfg,transport));assert.equal(exchanges,0);
 const session=await complete(callback(url.searchParams.get('state')),cfg,transport);assert.equal(exchanges,1);
 const cookie=session.split(';')[0];assert.match(session,/Max-Age=3600/);
 assert.equal(await authenticate(new Request(cfg.origin,{headers:{Cookie:cookie}}),cfg),true);
 const [value,signature]=cookie.split('.');
 assert.equal(await authenticate(new Request(cfg.origin,{headers:{Cookie:value+'.'+(signature[0]==='A'?'B':'A')+signature.slice(1)}}),cfg),false);
 assert.equal(await authenticate(new Request(cfg.origin,{headers:{Cookie:cookie}}),{...cfg,secret:Buffer.alloc(32,1).toString('base64url')}),false);
});
test('anonymous login shell, protected API/assets, same-origin sign-in and logout',async()=>{
 const h=createHandler({client:()=>{throw Error('must not reach GitHub');}});
 const req=(path,options)=>new Request(cfg.origin+path,options);
 for(const p of ['/api/session','/api/snapshot','/api/publish','/data/portfolio.json','/admin/app.js'])assert.equal((await h(req(p),env)).status,401);
 for(const p of ['/','/admin/index.html']){const r=await h(req(p),env);assert.equal(r.status,303);assert.equal(r.headers.get('Location'),'/auth/login');}
 const login=await h(req('/auth/login'),env);assert.equal(login.status,200);assert.equal(login.headers.get('Referrer-Policy'),'same-origin');assert.match(await login.text(),/Continue with Google/);
 assert.equal((await h(req('/'),{})).status,503);
 assert.equal((await h(new Request('https://wrong.test/api/session'),env)).status,403);
 for(const path of ['/auth/start','/auth/logout'])for(const origin of ['https://other.test','null',undefined])assert.equal((await h(req(path,{method:'POST',headers:origin===undefined?{}:{Origin:origin}}),env)).status,403);
 const start=await h(req('/auth/start',{method:'POST',headers:{Origin:cfg.origin}}),env);assert.equal(start.status,303);assert.match(start.headers.get('Location'),/^https:\/\/accounts\.google\.com\//);
 assert.equal((await h(req('/auth/callback?code=x&state=x'),env)).headers.get('Location'),'/auth/login?error=AUTH-01');
 const logout=await h(req('/auth/logout',{method:'POST',headers:{Origin:cfg.origin}}),env);assert.equal(logout.status,303);assert.match(logout.headers.get('Set-Cookie'),/Max-Age=0/);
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
function mockGitHub({changedHead=false,badParent=false,badTree=false,badAck=false}={}){
 const parent='a'.repeat(40),next='b'.repeat(40),other='c'.repeat(40),calls=[];let reads=0;
 const transport=async (url,init)=>{
  assert.equal(init.redirect,'manual');
  const path=new URL(url).pathname.replace('/repos/wissem-bejaoui/portfolio','');
  calls.push({path,method:init.method,body:init.body?JSON.parse(init.body):null});
  if(path==='/git/ref/heads/v2')return Response.json({object:{sha:changedHead&&++reads>1?other:parent}});
  if(path.startsWith('/contents/')){const p=path.slice(10);const b=p.endsWith('.html')?Buffer.from('<html><head><title>Old</title><meta name="description" content="Old"></head><body>Current code</body></html>'):Buffer.from(JSON.stringify(files[p]));return Response.json({encoding:'base64',content:b.toString('base64'),size:b.length});}
  if(path==='/git/commits/'+parent)return Response.json({tree:{sha:badParent?'invalid':'d'.repeat(40)}});
  if(path==='/git/trees')return Response.json({sha:badTree?'invalid':'e'.repeat(40)});
  if(path==='/git/commits')return Response.json({sha:next});
  if(path==='/git/refs/heads/v2')return Response.json({object:{sha:badAck?other:next}});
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

test('admin native logout form preserves same-origin header policy',async()=>{
 const h=createHandler({verify:async()=>true});
 const r=await h(new Request(cfg.origin+'/admin/index.html'),{...env,ASSETS:{fetch:async()=>new Response('<form method="post" action="/auth/logout"></form>')}});
 assert.equal(r.status,200);assert.equal(r.headers.get('Referrer-Policy'),'same-origin');
 const api=await h(new Request(cfg.origin+'/api/session'),env);assert.equal(api.headers.get('Referrer-Policy'),'no-referrer');
});

test('callback diagnostics identify missing flow, state and token exchange without leaking secrets',async()=>{
 const h=createHandler();
 const req=path=>new Request(cfg.origin+path);
 for(const [query,code] of [['?code=x&state=x','AUTH-01'],['?error=access_denied','AUTH-02']]){
  const r=await h(req('/auth/callback'+query),env);
  assert.equal(r.headers.get('Location'),'/auth/login?error='+code);
 }
 const flow=await begin(cfg),state=new URL(flow.location).searchParams.get('state');
 const cb=s=>new Request(cfg.redirect+'?code=test&state='+s,{headers:{Cookie:flow.cookie.split(';')[0]}});
 await assert.rejects(complete(cb('bad'),cfg),e=>e.code==='AUTH-03');
 for(const [error,code] of [['invalid_client','AUTH-04'],['invalid_grant','AUTH-05'],['other','AUTH-06']]){
  await assert.rejects(complete(cb(state),cfg,async()=>Response.json({error,error_description:'PRIVATE'}, {status:400})),e=>e.code===code&&!e.message.includes('PRIVATE'));
 }
 const r=await h(req('/auth/login?error=%3Cscript%3E'),env);
 const html=await r.text();assert.match(html,/AUTH-10/);assert.ok(!html.includes('<script>'));
});

test('Workers-compatible outbound mode blocks redirects without forwarding credentials',async()=>{
 const flow=await begin(cfg),state=new URL(flow.location).searchParams.get('state');
 const request=new Request(cfg.redirect+'?code=test&state='+state,{headers:{Cookie:flow.cookie.split(';')[0]}});
 let calls=0;
 await assert.rejects(complete(request,cfg,async (url,options)=>{
  calls++;assert.equal(url,'https://oauth2.googleapis.com/token');assert.equal(options.redirect,'manual');
  return new Response(null,{status:307,headers:{Location:'https://unexpected.test/'}});
 }),e=>e.code==='AUTH-11');
 assert.equal(calls,1);
 calls=0;
 const client=githubClient(env,async (url,options)=>{
  calls++;assert.equal(options.redirect,'manual');
  return new Response(null,{status:302,headers:{Location:'https://unexpected.test/'}});
 });
 await assert.rejects(client.snapshot(),e=>e.status===502&&e.message==='Unexpected GitHub redirect');
 assert.equal(calls,1);
});

test('French SEO changes publish only generated metadata and content atomically',async()=>{
 const {client,parent,calls}=mockGitHub(),edited=copy(files);
 edited[PATHS[0]].settings.seo={index:{title:{fr:'Studio <example> & "design"'},description:{fr:'A & B'}}};
 const result=await client.publish({baseRevision:parent,files:edited});
 assert.deepEqual(result.changed,[PATHS[0]]);
 const entries=calls.find(c=>c.path==='/git/trees').body.tree;
 assert.deepEqual(entries.map(x=>x.path),[PATHS[0],'index.html']);
 assert.match(entries[1].content,/Studio &lt;example&gt; &amp; &quot;design&quot;/);
 assert.match(entries[1].content,/<body>Current code<\/body>/);
 assert.equal(calls.filter(c=>c.method==='PATCH').length,1);
});

test('no-op publication rechecks revision before reporting success',async()=>{
 const a=mockGitHub();assert.deepEqual(await a.client.publish({baseRevision:a.parent,files}),{revision:a.parent,changed:[]});
 assert.equal(a.calls.some(c=>c.method==='POST'||c.method==='PATCH'),false);
 const b=mockGitHub({changedHead:true});await assert.rejects(b.client.publish({baseRevision:b.parent,files}),e=>e.status===409);
 assert.equal(b.calls.some(c=>c.method==='POST'||c.method==='PATCH'),false);
});
test('malformed GitHub parent and tree cannot produce a ref update',async()=>{
 const edited=copy(files);edited['locales/fr.json']['nav.index']='Accueil QA';
 for(const options of [{badParent:true},{badTree:true}]){
  const a=mockGitHub(options);await assert.rejects(a.client.publish({baseRevision:a.parent,files:edited}),e=>e.status===502);
  assert.equal(a.calls.some(c=>c.method==='PATCH'||c.path==='/git/commits'&&c.method==='POST'),false);
 }
});
test('wrong GitHub ref acknowledgement is not reported as successful publication',async()=>{
 const a=mockGitHub({badAck:true}),edited=copy(files);edited['locales/fr.json']['nav.index']='Accueil QA';
 await assert.rejects(a.client.publish({baseRevision:a.parent,files:edited}),e=>e.status===502&&e.message.includes('unconfirmed'));
 assert.equal(a.calls.filter(c=>c.method==='PATCH').length,1);
});
test('content reader rejects arbitrary revision input before network access',async()=>{
 const a=mockGitHub();await assert.rejects(a.client.readFile(PATHS[0],'main&path=secret'),e=>e.status===400);
 assert.equal(a.calls.length,0);
});
