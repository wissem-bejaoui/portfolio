/* Access application JWT validation, independent of any browser-supplied identity headers. */
const jwksCache=new Map();
const decode=s=>{if(!/^[A-Za-z0-9_-]+$/.test(s))throw Error('Invalid base64url');return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));};
const json=s=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(decode(s)));
export function config(env){
 const issuer=String(env.ACCESS_TEAM_DOMAIN||'').replace(/\/$/,'');
 const audience=String(env.ACCESS_AUD||''),email=String(env.ADMIN_EMAIL||'').trim().toLowerCase();
 if(!/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer)||!audience||!email||!env.GITHUB_TOKEN)throw Error('Configuration required');
 return {issuer,audience,email};
}
export function claimsValid(p,c,now=Math.floor(Date.now()/1000)){
 return p.iss===c.issuer&&Array.isArray(p.aud)&&p.aud.includes(c.audience)&&Number.isFinite(p.exp)&&p.exp>now&&
  (p.nbf===undefined||Number.isFinite(p.nbf)&&p.nbf<=now)&&
  (p.iat===undefined||Number.isFinite(p.iat)&&p.iat<=now+30)&&typeof p.email==='string'&&p.email.toLowerCase()===c.email;
}
async function keys(issuer,refresh=false){
 const old=jwksCache.get(issuer);if(!refresh&&old&&old.until>Date.now())return old.keys;
 const r=await fetch(issuer+'/cdn-cgi/access/certs',{redirect:'error'});if(!r.ok)throw Error('Access keys unavailable');
 const d=await r.json();if(!Array.isArray(d.keys))throw Error('Invalid Access keys');
 jwksCache.set(issuer,{keys:d.keys,until:Date.now()+300000});return d.keys;
}
export async function authenticate(request,c){
 const token=request.headers.get('Cf-Access-Jwt-Assertion');
 if(!token||token.length>16000)return false;
 try{
  const parts=token.split('.');if(parts.length!==3)return false;
  const h=json(parts[0]),p=json(parts[1]);
  if(h.alg!=='RS256'||typeof h.kid!=='string'||!claimsValid(p,c))return false;
  const find=ks=>ks.find(k=>k.kid===h.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig'));
  let k=find(await keys(c.issuer));if(!k)k=find(await keys(c.issuer,true));if(!k)return false;
  const key=await crypto.subtle.importKey('jwk',k,{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  return await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(parts[2]),new TextEncoder().encode(parts[0]+'.'+parts[1]));
 }catch{return false;}
}
