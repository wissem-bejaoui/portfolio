/* Fixed repository and branch; never use client-supplied paths, repo or ref. */
import {PATHS,validateBundle} from './schema.mjs';
import {mediaType,uploadPath,base64} from './media.mjs';
import {SEO_PAGES,metadata,changedSeo,rewriteMetadata} from './seo.mjs';
export const REPO='wissem-bejaoui/portfolio',BRANCH='v2';
export class ApiError extends Error{constructor(status,message,details){super(message);this.status=status;this.details=details;}}
const sha=s=>typeof s==='string'&&/^[a-f0-9]{40}$/.test(s);
export function githubClient(env,transport=(...args)=>globalThis.fetch(...args)){
 async function api(path,method='GET',body){
  const r=await transport('https://api.github.com/repos/'+REPO+path,{method,redirect:'manual',headers:{Authorization:'Bearer '+env.GITHUB_TOKEN,Accept:'application/vnd.github+json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'portfolio-manager','Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
  if(r.status>=300&&r.status<400)throw new ApiError(502,'Unexpected GitHub redirect');
  if(!r.ok)throw new ApiError(r.status===409||r.status===422?409:502,'GitHub request rejected');
  return r.json();
 }
 async function head(){const d=await api('/git/ref/heads/'+BRANCH);if(!sha(d.object?.sha))throw new ApiError(502,'Invalid GitHub ref');return d.object.sha;}
 async function assertHead(expected){if(await head()!==expected)throw new ApiError(409,'Branch changed. Reload before retrying.');}
 async function parentTree(revision){const commit=await api('/git/commits/'+revision);if(!sha(commit.tree?.sha))throw new ApiError(502,'Invalid GitHub parent tree');return commit.tree.sha;}
 async function updateHead(expected,next){await assertHead(expected);const result=await api('/git/refs/heads/'+BRANCH,'PATCH',{sha:next,force:false});if(result.object?.sha!==next)throw new ApiError(502,'Publication result unconfirmed. Reload before retrying.');}
 async function readText(path,revision){
   if(revision!==BRANCH&&!sha(revision))throw new ApiError(400,'Invalid content revision');
   if(!PATHS.includes(path)&&!SEO_PAGES.some(p=>path===p+'.html'))throw new ApiError(404,'Unknown content file');
   const d=await api('/contents/'+path+'?ref='+revision);
   if(d.encoding!=='base64'||typeof d.content!=='string'||!Number.isInteger(d.size)||d.size<0||d.size>300000)throw new ApiError(502,'Invalid repository content');
   const bytes=Uint8Array.from(atob(d.content.replace(/\s/g,'')),c=>c.charCodeAt(0));
   if(bytes.byteLength!==d.size)throw new ApiError(502,'Repository file size mismatch');
   return new TextDecoder('utf-8',{fatal:true}).decode(bytes);
 }
 async function readFile(path,revision=BRANCH){if(!PATHS.includes(path))throw new ApiError(404,'Unknown content file');return JSON.parse(await readText(path,revision));}
 async function snapshotAt(revision){
  const files=Object.fromEntries(await Promise.all(PATHS.map(async path=>[path,await readFile(path,revision)])));
  return {revision,files};
 }
 async function snapshot(){return snapshotAt(await head());}
 async function history(){
  const revision=await head();
  const batches=await Promise.all(PATHS.map(async path=>{
   const rows=await api('/commits?sha='+revision+'&path='+encodeURIComponent(path)+'&per_page=20');
   if(!Array.isArray(rows))throw new ApiError(502,'Invalid GitHub history');
   return rows.filter(r=>sha(r.sha)).map(r=>({revision:r.sha,date:r.commit?.committer?.date||'',message:String(r.commit?.message||'').split('\n')[0].slice(0,250),path}));
  }));
  const unique=new Map();for(const row of batches.flat()){if(!unique.has(row.revision))unique.set(row.revision,{revision:row.revision,date:row.date,message:row.message,paths:[]});unique.get(row.revision).paths.push(row.path);}
  return {revision,entries:[...unique.values()].sort((a,b)=>b.date.localeCompare(a.date)).slice(0,40)};
 }
 async function historical(target,current){
  if(!sha(target))throw new ApiError(400,'Invalid historical revision');
  if(target!==current){const comparison=await api('/compare/'+target+'...'+current+'?per_page=1');if(comparison.status!=='ahead'&&comparison.status!=='identical')throw new ApiError(422,'Revision is not an ancestor of v2');}
  try{return await snapshotAt(target);}catch{throw new ApiError(422,'This version does not contain the current four content files or cannot be read');}
 }
 async function version(target){
  const current=await snapshot(),old=await historical(target,current.revision);
  const errors=validateBundle(old.files,current.files);
  return {...old,baseRevision:current.revision,compatible:!errors.length,issues:errors.slice(0,100)};
 }
 async function rollback(body){
  if(!body||Object.keys(body).some(k=>!['baseRevision','targetRevision'].includes(k))||!sha(body.baseRevision)||!sha(body.targetRevision))throw new ApiError(400,'Invalid rollback request');
  const current=await snapshot();if(body.baseRevision!==current.revision)throw new ApiError(409,'Content changed on GitHub. Reload before restoring.');
  const old=await historical(body.targetRevision,current.revision);
  return commitFiles(current,old.files,'Restore portfolio content from '+body.targetRevision.slice(0,12));
 }
 async function publish(body){
  if(!body||Object.keys(body).some(k=>!['baseRevision','files'].includes(k))||!sha(body.baseRevision))throw new ApiError(400,'Invalid publication request');
  const current=await snapshot();
  if(body.baseRevision!==current.revision)throw new ApiError(409,'Content changed on GitHub. Reload before publishing.');
  return commitFiles(current,body.files,'Update portfolio content via Admin Manager');
 }
 async function commitFiles(current,files,message){
  const errors=validateBundle(files,current.files);
  if(errors.length)throw new ApiError(422,'Validation failed',errors.slice(0,100));
  const changed=PATHS.filter(p=>JSON.stringify(files[p])!==JSON.stringify(current.files[p]));
  if(!changed.length){await assertHead(current.revision);return {revision:current.revision,changed:[]};}
  const baseTree=await parentTree(current.revision);
  const entries=changed.map(path=>({path,mode:'100644',type:'blob',content:JSON.stringify(files[path],null,2)+'\n'}));
  for(const page of changedSeo(current.files,files)){
   const path=page+'.html',old=await readText(path,current.revision);let content;
   try{content=rewriteMetadata(old,metadata(files,page));}catch{throw new ApiError(422,'Unexpected HTML metadata template: '+page);}
   if(content!==old)entries.push({path,mode:'100644',type:'blob',content});
  }
  const tree=await api('/git/trees','POST',{base_tree:baseTree,tree:entries});
  if(!sha(tree.sha))throw new ApiError(502,'Invalid GitHub tree');
  const commit=await api('/git/commits','POST',{message,tree:tree.sha,parents:[current.revision]});
  if(!sha(commit.sha))throw new ApiError(502,'Invalid GitHub commit');
  await updateHead(current.revision,commit.sha);
  return {revision:commit.sha,changed};
 }
 async function upload(bytes,type,expected){
  if(!sha(expected))throw new ApiError(400,'Invalid upload revision');
  const path=await uploadPath(bytes,type);if(!path)throw new ApiError(415,'Unsupported or invalid media file');
  const current=await head();if(current!==expected)throw new ApiError(409,'Branch changed. Reload before uploading.');
  const baseTree=await parentTree(current);
  const blob=await api('/git/blobs','POST',{content:base64(bytes),encoding:'base64'});
  if(!sha(blob.sha))throw new ApiError(502,'Invalid media blob');
  const tree=await api('/git/trees','POST',{base_tree:baseTree,tree:[{path,mode:'100644',type:'blob',sha:blob.sha}]});
  if(!sha(tree.sha))throw new ApiError(502,'Invalid media tree');
  if(tree.sha===baseTree){await assertHead(current);return {path,revision:current,type:type.startsWith('video/')?'video':'photo',reused:true};}
  const commit=await api('/git/commits','POST',{message:'Add portfolio media '+path.split('/').pop().slice(0,12),tree:tree.sha,parents:[current]});
  if(!sha(commit.sha))throw new ApiError(502,'Invalid media commit');
  await updateHead(current,commit.sha);
  return {path,revision:commit.sha,type:type.startsWith('video/')?'video':'photo',reused:false};
 }
 async function readMedia(path){
  if(!mediaType(path))throw new ApiError(404,'Unknown media');
  const r=await transport('https://api.github.com/repos/'+REPO+'/contents/'+path+'?ref='+BRANCH,{redirect:'manual',headers:{Authorization:'Bearer '+env.GITHUB_TOKEN,Accept:'application/vnd.github.raw+json','X-GitHub-Api-Version':'2022-11-28','User-Agent':'portfolio-manager'}});
  if(!r.ok)throw new ApiError(r.status===404?404:502,'Media unavailable');
  return r;
 }
 return {snapshot,publish,readFile,history,version,rollback,upload,readMedia};
}
