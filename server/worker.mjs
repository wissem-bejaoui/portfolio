import {config,authenticate} from './auth.mjs';
import {githubClient,ApiError,BRANCH,REPO} from './github.mjs';
import {PATHS} from './schema.mjs';
const MAX=512000;
const security={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow','Content-Security-Policy':"default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'"};
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{...security,'Content-Type':'application/json; charset=utf-8'}});
async function readBody(request){
 if(!request.body)throw new ApiError(400,'Body required');
 if(Number(request.headers.get('Content-Length'))>MAX)throw new ApiError(413,'Payload too large');
 const reader=request.body.getReader(),chunks=[];let size=0;
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>MAX){await reader.cancel();throw new ApiError(413,'Payload too large');}chunks.push(value);}
 const all=new Uint8Array(size);let offset=0;for(const c of chunks){all.set(c,offset);offset+=c.byteLength;}
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(all));}catch{throw new ApiError(400,'Invalid JSON');}
}
export function createHandler({verify=authenticate,client=githubClient}={}){
 return async(request,env)=>{
  try{
   let c;try{c=config(env);}catch{return json({error:'Admin service not configured'},503);}
   if(!await verify(request,c))return json({error:'Authentication required'},401);
   const url=new URL(request.url),path=url.pathname;
   if(path==='/api/session'&&request.method==='GET')return json({authenticated:true,repository:REPO,branch:BRANCH});
   if(path==='/api/snapshot'&&request.method==='GET')return json(await client(env).snapshot());
   if(path==='/api/history'&&request.method==='GET')return json(await client(env).history());
   if(path==='/api/version'&&request.method==='GET')return json(await client(env).version(url.searchParams.get('revision')));
   if((path==='/api/publish'||path==='/api/rollback')&&request.method==='POST'){
    if(request.headers.get('Origin')!==url.origin||request.headers.get('X-Portfolio-Action')!==path.split('/').pop())return json({error:'Cross-origin or unconfirmed request'},403);
    if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('Content-Type')||''))return json({error:'JSON required'},415);
    const body=await readBody(request);return json(await (path==='/api/rollback'?client(env).rollback(body):client(env).publish(body)));
   }
   if(request.method==='GET'&&PATHS.includes(path.slice(1)))return json(await client(env).readFile(path.slice(1)));
   if(path.startsWith('/api/'))return json({error:'Endpoint not found'},404);
   if(!['GET','HEAD'].includes(request.method))return json({error:'Method not allowed'},405);
   if(path==='/')return new Response(null,{status:302,headers:{...security,Location:'/admin/index.html'}});
   if(!env.ASSETS)return json({error:'Admin assets unavailable'},503);
   const response=await env.ASSETS.fetch(request),headers=new Headers(response.headers);
   for(const [k,v] of Object.entries(security))headers.set(k,v);
   if(/^\/(?:index|experience|projects|skills|education|contact|cnc|n8n|cv)\.html$/.test(path)&&url.searchParams.get('preview')==='1'){
    headers.set('X-Frame-Options','SAMEORIGIN');headers.set('Content-Security-Policy',security['Content-Security-Policy'].replace("frame-ancestors 'none'","frame-ancestors 'self'"));
   }
   return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
  }catch(e){return e instanceof ApiError?json({error:e.message,...(e.details?{details:e.details}:{})},e.status):json({error:'Service unavailable'},502);}
 };
}
export default {fetch:createHandler()};
