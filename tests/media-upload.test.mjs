import test from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto} from 'node:crypto';
import {MAX_UPLOAD,identify,uploadPath,mediaType,base64} from '../server/media.mjs';
import {githubClient} from '../server/github.mjs';
import {createHandler} from '../server/worker.mjs';
if(!globalThis.crypto)Object.defineProperty(globalThis,'crypto',{value:webcrypto});
const head='a'.repeat(40),next='b'.repeat(40),blob='c'.repeat(40),oldTree='d'.repeat(40),newTree='e'.repeat(40);
const env={ADMIN_ORIGIN:'https://test.example',GOOGLE_CLIENT_ID:'test.apps.googleusercontent.com',GOOGLE_CLIENT_SECRET:'test-only',SESSION_SECRET:'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',GITHUB_TOKEN:'test'};
const png=Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aV1sAAAAASUVORK5CYII=','base64'));
test('immutable media naming, type check and limits',async()=>{
 assert.equal(identify(png,'image/png'),'png');
 assert.equal(identify(png,'video/mp4'),null);
 assert.equal(identify(new TextEncoder().encode('<svg onload="alert(1)"></svg>'),'image/svg+xml'),null);
 assert.equal(identify(new Uint8Array(MAX_UPLOAD+1),'image/png'),null);
 const path=await uploadPath(png,'image/png');
 assert.match(path,/^assets\/uploads\/[a-f0-9]{64}\.png$/);
 assert.equal(await uploadPath(png,'image/png'),path);
 assert.equal(mediaType(path),'image/png');assert.equal(mediaType('assets/uploads/../code.js'),null);
 assert.deepEqual(Buffer.from(base64(png),'base64'),Buffer.from(png));
});
test('upload makes one non-force commit containing only the immutable media blob',async()=>{
 const calls=[];
 const client=githubClient(env,async(url,options)=>{
  const path=new URL(url).pathname.replace('/repos/wissem-bejaoui/portfolio','');
  const body=options.body?JSON.parse(options.body):null;calls.push({path,body});
  if(path==='/git/ref/heads/v2')return Response.json({object:{sha:head}});
  if(path==='/git/commits/'+head)return Response.json({tree:{sha:oldTree}});
  if(path==='/git/blobs')return Response.json({sha:blob});
  if(path==='/git/trees')return Response.json({sha:newTree});
  if(path==='/git/commits')return Response.json({sha:next});
  if(path==='/git/refs/heads/v2')return Response.json({object:{sha:next}});
  throw Error(path);
 });
 await assert.rejects(client.upload(png,'image/png',next),e=>e.status===409);
 assert.equal(calls.some(x=>x.path==='/git/blobs'),false);
 const result=await client.upload(png,'image/png',head);
 assert.equal(result.revision,next);
 assert.deepEqual(calls.find(x=>x.path==='/git/trees').body.tree,[{path:result.path,mode:'100644',type:'blob',sha:blob}]);
 assert.deepEqual(calls.find(x=>x.path==='/git/refs/heads/v2').body,{sha:next,force:false});
});
test('upload and media read are authenticated; CSRF, MIME and size checks precede writes',async()=>{
 let called=0;const path=await uploadPath(png,'image/png');
 const client=()=>({upload:async()=>{called++;return {path,revision:next,type:'photo'};},readMedia:async()=>new Response(png)});
 const allow=createHandler({verify:async()=>true,client}),deny=createHandler({verify:async()=>false,client});
 const req=(headers={},body=png)=>new Request(env.ADMIN_ORIGIN+'/api/media/upload',{method:'POST',headers:{Origin:env.ADMIN_ORIGIN,'Content-Type':'image/png','X-Portfolio-Action':'upload-media','X-Portfolio-Revision':head,...headers},body});
 assert.equal((await deny(req(),env)).status,401);
 assert.equal((await allow(req({Origin:'https://evil.test'}),env)).status,403);
 assert.equal((await allow(req({'X-Portfolio-Action':'wrong'}),env)).status,403);
 assert.equal((await allow(req({'Content-Type':'text/html'}),env)).status,415);
 assert.equal((await allow(req({'Content-Length':String(MAX_UPLOAD+1)}),env)).status,413);
 assert.equal(called,0);assert.equal((await allow(req(),env)).status,200);assert.equal(called,1);
 const url=env.ADMIN_ORIGIN+'/'+path;
 assert.equal((await deny(new Request(url),env)).status,401);
 const part=await allow(new Request(url,{headers:{Range:'bytes=0-7'}}),env);
 assert.equal(part.status,206);assert.equal(part.headers.get('Content-Type'),'image/png');assert.deepEqual(new Uint8Array(await part.arrayBuffer()),png.subarray(0,8));
 assert.equal((await allow(new Request(url,{headers:{Range:'bytes=999999-'}}),env)).status,416);
 assert.equal((await allow(new Request(env.ADMIN_ORIGIN+'/assets/uploads/bad.svg'),env)).status,404);
});

test('Worker refuses corrupted upstream media before serving any byte range',async()=>{
 const path=await uploadPath(png,'image/png'),corrupt=png.slice();corrupt[25]^=1;
 const handler=createHandler({verify:async()=>true,client:()=>({readMedia:async()=>new Response(corrupt)})});
 for(const headers of [{},{Range:'bytes=0-7'}]){
  const response=await handler(new Request(env.ADMIN_ORIGIN+'/'+path,{headers}),env);
  assert.equal(response.status,502);assert.equal(response.headers.get('Content-Type'),'application/json; charset=utf-8');
 }
});

test('duplicate media rechecks revision before reporting reuse',async()=>{
 let reads=0;const calls=[];
 const client=githubClient(env,async(url,options)=>{
  const path=new URL(url).pathname.replace('/repos/wissem-bejaoui/portfolio','');calls.push({path,method:options.method});
  if(path==='/git/ref/heads/v2')return Response.json({object:{sha:++reads===1?head:next}});
  if(path==='/git/commits/'+head)return Response.json({tree:{sha:oldTree}});
  if(path==='/git/blobs')return Response.json({sha:blob});
  if(path==='/git/trees')return Response.json({sha:oldTree});
  throw Error(path);
 });
 await assert.rejects(client.upload(png,'image/png',head),e=>e.status===409);
 assert.equal(calls.some(c=>c.method==='PATCH'||c.path==='/git/commits'),false);
});
