import {config,authenticate,begin,complete,clearFlow,clearSession,SignInError} from './auth.mjs';
import {loginPage,errorCode} from './login.mjs';
import {githubClient,ApiError,BRANCH,REPO} from './github.mjs';
import {PATHS} from './schema.mjs';
import {MAX_UPLOAD,mediaType} from './media.mjs';
const MAX=512000;
const security={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; media-src 'self' https:; font-src 'self'; connect-src 'self'; frame-src 'self' https://www.youtube-nocookie.com https://player.vimeo.com; object-src 'none'; base-uri 'self'; frame-ancestors 'none'; form-action 'self'"};
const json=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{...security,'Content-Type':'application/json; charset=utf-8'}});
const redirect=(location,cookies=[])=>{const headers=new Headers({...security,Location:location});for(const c of cookies)headers.append('Set-Cookie',c);return new Response(null,{status:303,headers});};
const login=(error=false)=>new Response(loginPage(error),{headers:{...security,'Referrer-Policy':'same-origin','Content-Security-Policy':security['Content-Security-Policy'].replace("form-action 'self'","form-action 'self' https://accounts.google.com"),'Content-Type':'text/html; charset=utf-8'}});
const publicStyles=new Set(['/core/theme.js','/styles/theme.css','/styles/base.css','/styles/admin.css']);
async function readBytes(request,max){
 if(!request.body)throw new ApiError(400,'Body required');
 if(Number(request.headers.get('Content-Length'))>max)throw new ApiError(413,'Payload too large');
 const reader=request.body.getReader(),chunks=[];let size=0;
 while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw new ApiError(413,'Payload too large');}chunks.push(value);}
 const all=new Uint8Array(size);let offset=0;for(const c of chunks){all.set(c,offset);offset+=c.byteLength;}
 return all;
}
async function readBody(request){const all=await readBytes(request,MAX);
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(all));}catch{throw new ApiError(400,'Invalid JSON');}
}
export function createHandler({verify=authenticate,client=githubClient}={}){
 return async(request,env)=>{
  try{
   let c;try{c=config(env);}catch{return json({error:'Admin service not configured'},503);}
   const url=new URL(request.url),path=url.pathname;
   if(url.origin!==c.origin)return json({error:'Unexpected admin origin'},403);
   const signedIn=await verify(request,c);
   if(path==='/auth/login'&&request.method==='GET')return signedIn?redirect('/admin/index.html'):login(url.searchParams.get('error'));
   if(path==='/auth/start'&&request.method==='POST'){
    if(request.headers.get('Origin')!==c.origin)return json({error:'Invalid origin'},403);
    if(signedIn)return redirect('/admin/index.html');
    const flow=await begin(c);return redirect(flow.location,[flow.cookie]);
   }
   if(path==='/auth/callback'&&request.method==='GET'){
    try{return redirect('/admin/index.html',[await complete(request,c),clearFlow()]);}
    catch(e){const code=errorCode(e instanceof SignInError?e.code:'AUTH-10');console.warn('Portfolio sign-in failed:',code);return redirect('/auth/login?error='+code,[clearFlow()]);}
   }
   if(path==='/auth/logout'&&request.method==='POST'){
    if(request.headers.get('Origin')!==c.origin)return json({error:'Invalid origin'},403);
    return redirect('/auth/login',[clearSession(),clearFlow()]);
   }
   if(!signedIn&&!(publicStyles.has(path)&&['GET','HEAD'].includes(request.method))){
    if(request.method==='GET'&&(path==='/'||path==='/admin/'||path==='/admin/index.html'))return redirect('/auth/login');
    return json({error:'Authentication required'},401);
   }
   if(path==='/api/media/upload'&&request.method==='POST'){
    if(request.headers.get('Origin')!==url.origin||request.headers.get('X-Portfolio-Action')!=='upload-media')return json({error:'Cross-origin or unconfirmed request'},403);
    const type=request.headers.get('Content-Type')||'';
    if(!['image/png','image/jpeg','image/webp','image/gif','video/mp4','video/webm'].includes(type))return json({error:'Unsupported media type'},415);
    const bytes=await readBytes(request,MAX_UPLOAD);
    return json(await client(env).upload(bytes,type,request.headers.get('X-Portfolio-Revision')));
   }
   if(path.startsWith('/assets/uploads/')&&['GET','HEAD'].includes(request.method)){
    const file=path.slice(1),type=mediaType(file);
    if(!type)return json({error:'Unknown media'},404);
    const response=await client(env).readMedia(file);
    const headers=new Headers({...security,'Content-Type':type,'Accept-Ranges':'bytes'});
    const bytes=await readBytes(response,MAX_UPLOAD),total=bytes.byteLength;
    const range=request.headers.get('Range');
    if(request.method==='GET'&&range){
     const match=/^bytes=(\d*)-(\d*)$/.exec(range);
     let start=0,end=total-1;
     if(match&&(match[1]||match[2])){
      if(match[1]){start=Number(match[1]);if(match[2])end=Math.min(end,Number(match[2]));}
      else start=Math.max(0,total-Number(match[2]));
     }else start=total;
     if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start<0||start>=total||end<start){headers.set('Content-Range','bytes */'+total);return new Response(null,{status:416,headers});}
     headers.set('Content-Range','bytes '+start+'-'+end+'/'+total);headers.set('Content-Length',String(end-start+1));
     return new Response(bytes.subarray(start,end+1),{status:206,headers});
    }
    headers.set('Content-Length',String(total));return new Response(request.method==='HEAD'?null:bytes,{headers});
   }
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
   // Native form POSTs need their same-origin Origin header (no-referrer would make it null).
   if(path==='/admin/index.html')headers.set('Referrer-Policy','same-origin');
   if(/^\/(?:index|experience|projects|skills|education|contact|cnc|n8n|cv)\.html$/.test(path)&&url.searchParams.get('preview')==='1'){
    headers.set('X-Frame-Options','SAMEORIGIN');headers.set('Content-Security-Policy',security['Content-Security-Policy'].replace("frame-ancestors 'none'","frame-ancestors 'self'"));
   }
   return new Response(response.body,{status:response.status,statusText:response.statusText,headers});
  }catch(e){return e instanceof ApiError?json({error:e.message,...(e.details?{details:e.details}:{})},e.status):json({error:'Service unavailable'},502);}
 };
}
export default {fetch:createHandler()};
