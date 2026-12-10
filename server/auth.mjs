/* Google OIDC authorization-code flow, PKCE and signed host-only sessions. */
const enc=new TextEncoder(),dec=new TextDecoder('utf-8',{fatal:true});
const issuer='https://accounts.google.com',jwks='https://www.googleapis.com/oauth2/v3/certs';
const FLOW='__Host-portfolio-flow',SESSION='__Host-portfolio-session',FLOW_TTL=600,SESSION_TTL=3600;
const now=()=>Math.floor(Date.now()/1000);
export class SignInError extends Error{constructor(code){super(code);this.code=code;}}
const b64=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const unb64=s=>{if(typeof s!=='string'||!/^[A-Za-z0-9_-]+$/.test(s))throw Error('Invalid encoding');return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));};
const random=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
const parse=s=>JSON.parse(dec.decode(unb64(s)));
export function config(env){
 const origin=String(env.ADMIN_ORIGIN||''),clientId=String(env.GOOGLE_CLIENT_ID||''),clientSecret=String(env.GOOGLE_CLIENT_SECRET||''),secret=String(env.SESSION_SECRET||'');
 const u=new URL(origin);
 if(u.protocol!=='https:'||u.origin!==origin||!clientId.endsWith('.apps.googleusercontent.com')||!clientSecret||unb64(secret).length!==32||!env.GITHUB_TOKEN)throw Error('Configuration required');
 return {origin,clientId,clientSecret,secret,email:'wissem.bijaui@gmail.com',redirect:origin+'/auth/callback'};
}
const cookie=(name,value,age)=>name+'='+value+'; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age='+age;
const readCookie=(request,name)=>{
 const matches=(request.headers.get('Cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(name+'='));
 return matches.length===1?matches[0].slice(name.length+1):'';
};
const key=c=>crypto.subtle.importKey('raw',unb64(c.secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
async function seal(payload,c){
 const body=b64(enc.encode(JSON.stringify(payload)));
 return body+'.'+b64(new Uint8Array(await crypto.subtle.sign('HMAC',await key(c),enc.encode(body))));
}
async function open(value,c,kind){
 try{
  if(!value||value.length>4096)return null;
  const [body,sig,...extra]=value.split('.');
  if(extra.length||!await crypto.subtle.verify('HMAC',await key(c),unb64(sig),enc.encode(body)))return null;
  const p=parse(body);
  if(p.kind!==kind||p.origin!==c.origin||p.aud!==c.clientId||!Number.isInteger(p.exp)||p.exp<=now()||p.exp>now()+(kind==='flow'?FLOW_TTL:SESSION_TTL))return null;
  return p;
 }catch{return null;}
}
export async function authenticate(request,c){
 const p=await open(readCookie(request,SESSION),c,'session');
 return !!p&&p.email===c.email&&typeof p.sub==='string'&&p.sub.length>0;
}
export function claimsValid(p,c,nonce,t=now()){
 return !!p&&['https://accounts.google.com','accounts.google.com'].includes(p.iss)&&p.aud===c.clientId&&(!p.azp||p.azp===c.clientId)&&
 typeof p.email==='string'&&p.email===c.email&&p.email_verified===true&&typeof p.sub==='string'&&!!p.sub&&p.nonce===nonce&&
 Number.isFinite(p.exp)&&p.exp>t&&Number.isFinite(p.iat)&&p.iat<=t+30&&p.iat>=t-600&&(p.nbf===undefined||Number.isFinite(p.nbf)&&p.nbf<=t);
}
let cache=null;
async function keys(transport,refresh=false){
 if(!refresh&&cache&&cache.until>Date.now())return cache.keys;
 const r=await transport(jwks,{redirect:'manual'});
 if(!r.ok)throw Error('Google keys unavailable');
 const d=await r.json();if(!Array.isArray(d.keys))throw Error('Invalid Google keys');
 cache={keys:d.keys,until:Date.now()+300000};return d.keys;
}
async function checkedGoogle(token,c,nonce,transport){
 if(typeof token!=='string'||token.length>16000)throw new SignInError('AUTH-07');
 let header,claims,h,p,s;
 try{
  const parts=token.split('.');if(parts.length!==3)throw Error('Invalid token');
  [h,p,s]=parts;header=parse(h);claims=parse(p);
  if(header.alg!=='RS256'||typeof header.kid!=='string')throw Error('Invalid header');
 }catch{throw new SignInError('AUTH-07');}
 const find=ks=>ks.find(k=>k.kid===header.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig'));
 let k;
 try{ k=find(await keys(transport));if(!k)k=find(await keys(transport,true)); }
 catch{throw new SignInError('AUTH-09');}
 if(!k)throw new SignInError('AUTH-09');
 let valid=false;
 try{
  const publicKey=await crypto.subtle.importKey('jwk',k,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  valid=await crypto.subtle.verify('RSASSA-PKCS1-v1_5',publicKey,unb64(s),enc.encode(h+'.'+p));
 }catch{throw new SignInError('AUTH-07');}
 if(!valid)throw new SignInError('AUTH-07');
 if(!claimsValid(claims,c,nonce))throw new SignInError(claimsValid(claims,{...c,email:claims.email},nonce)&&claims.email!==c.email?'AUTH-08':'AUTH-07');
 return claims;
}
export async function verifyGoogle(token,c,nonce,transport=(...args)=>globalThis.fetch(...args)){
 try{return await checkedGoogle(token,c,nonce,transport);}catch{return null;}
}
export async function begin(c){
 const state=random(),nonce=random(),verifier=random(),exp=now()+FLOW_TTL;
 const challenge=b64(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(verifier))));
 const url=new URL(issuer+'/o/oauth2/v2/auth');
 url.search=new URLSearchParams({client_id:c.clientId,redirect_uri:c.redirect,response_type:'code',scope:'openid email',state,nonce,code_challenge:challenge,code_challenge_method:'S256',prompt:'select_account',login_hint:c.email}).toString();
 return {location:url.href,cookie:cookie(FLOW,await seal({kind:'flow',origin:c.origin,aud:c.clientId,state,nonce,verifier,exp},c),FLOW_TTL)};
}
export const clearFlow=()=>cookie(FLOW,'',0);
export const clearSession=()=>cookie(SESSION,'',0);
export async function complete(request,c,transport=(...args)=>globalThis.fetch(...args)){
 const q=new URL(request.url).searchParams;
 if(q.has('error'))throw new SignInError('AUTH-02');
 const flow=await open(readCookie(request,FLOW),c,'flow');
 if(!flow)throw new SignInError('AUTH-01');
 if(q.getAll('state').length!==1||q.getAll('code').length!==1||q.get('state')!==flow.state||!q.get('code'))throw new SignInError('AUTH-03');
 let response;
 try{
  response=await transport('https://oauth2.googleapis.com/token',{method:'POST',redirect:'manual',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code:q.get('code'),client_id:c.clientId,client_secret:c.clientSecret,redirect_uri:c.redirect,grant_type:'authorization_code',code_verifier:flow.verifier})});
 }catch{throw new SignInError('AUTH-06');}
 if(!response.ok){
  if(response.status>=300&&response.status<400)throw new SignInError('AUTH-11');
  let code;try{code=(await response.json()).error;}catch{}
  throw new SignInError(['invalid_client','unauthorized_client'].includes(code)?'AUTH-04':['invalid_grant','redirect_uri_mismatch','invalid_request'].includes(code)?'AUTH-05':'AUTH-06');
 }
 let tokens;try{tokens=await response.json();}catch{throw new SignInError('AUTH-06');}
 const p=await checkedGoogle(tokens?.id_token,c,flow.nonce,transport);
 try{return cookie(SESSION,await seal({kind:'session',origin:c.origin,aud:c.clientId,email:p.email,sub:p.sub,exp:now()+SESSION_TTL},c),SESSION_TTL);}
 catch{throw new SignInError('AUTH-10');}
}
