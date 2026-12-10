/* Fixed repository and branch; never use client-supplied paths, repo or ref. */
import {PATHS,validateBundle} from './schema.mjs';
export const REPO='wissem-bejaoui/portfolio',BRANCH='v2';
export class ApiError extends Error{constructor(status,message,details){super(message);this.status=status;this.details=details;}}
const sha=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
export function githubClient(env,transport=fetch){
 async function api(path,method='GET',body){
  const r=await transport('https://api.github.com/repos/'+REPO+path,{method,redirect:'error',headers:{Authorization:'Bearer '+env.GITHUB_TOKEN,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'portfolio-manager','Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
  if(!r.ok)throw new ApiError(r.status===409||r.status===422?409:502,'GitHub request rejected');
  return r.json();
 }
 async function head(){const d=await api('/git/ref/heads/'+BRANCH);if(!sha(d.object?.sha))throw new ApiError(502,'Invalid GitHub ref');return d.object.sha;}
 async function readFile(path,revision=BRANCH){
   if(!PATHS.includes(path))throw new ApiError(404,'Unknown content file');
   const d=await api('/contents/'+path+'?ref='+revision);
   if(d.encoding!=='base64'||typeof d.content!=='string'||d.size>300000)throw new ApiError(502,'Invalid repository content');
   const bytes=Uint8Array.from(atob(d.content.replace(/\s/g,'')),c=>c.charCodeAt(0));
   return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 }
 async function snapshot(){
  const revision=await head();
  const files=Object.fromEntries(await Promise.all(PATHS.map(async path=>[path,await readFile(path,revision)])));
  return {revision,files};
 }
 async function publish(body){
  if(!body||Object.keys(body).some(k=>!['baseRevision','files'].includes(k))||!sha(body.baseRevision))throw new ApiError(400,'Invalid publication request');
  const current=await snapshot();
  if(body.baseRevision!==current.revision)throw new ApiError(409,'Content changed on GitHub. Reload before publishing.');
  const errors=validateBundle(body.files,current.files);
  if(errors.length)throw new ApiError(422,'Validation failed',errors.slice(0,100));
  const changed=PATHS.filter(p=>JSON.stringify(body.files[p])!==JSON.stringify(current.files[p]));
  if(!changed.length)return {revision:current.revision,changed:[]};
  const parent=await api('/git/commits/'+current.revision);
  const tree=await api('/git/trees','POST',{base_tree:parent.tree.sha,tree:changed.map(path=>({path,mode:'100644',type:'blob',content:JSON.stringify(body.files[path],null,2)+'\n'}))});
  const commit=await api('/git/commits','POST',{message:'Update portfolio content via Admin Manager',tree:tree.sha,parents:[current.revision]});
  if(!sha(commit.sha))throw new ApiError(502,'Invalid GitHub commit');
  if(await head()!==current.revision)throw new ApiError(409,'Branch changed while publishing. Reload and retry.');
  await api('/git/refs/heads/'+BRANCH,'PATCH',{sha:commit.sha,force:false});
  return {revision:commit.sha,changed};
 }
 return {snapshot,publish,readFile};
}
