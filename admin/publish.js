/* Same-origin API only. GitHub credentials never enter the browser. */
(() => {
 'use strict';
 const pages=['index','experience','projects','skills','education','contact','cnc','n8n','cv'];
 const languages=['fr','en','ar'];
 const paths=['data/portfolio.json',...languages.map(l=>'locales/'+l+'.json')];
 const revision=v=>typeof v==='string'&&/^[a-f0-9]{40}$/.test(v);
 const copy=v=>JSON.parse(JSON.stringify(v));
 function files(data,catalogs){return {'data/portfolio.json':copy(data),...Object.fromEntries(languages.map(l=>['locales/'+l+'.json',copy(catalogs[l])]))};}
 function snapshot(value){
  if(!revision(value?.revision)||!value.files||paths.some(p=>!value.files[p]||typeof value.files[p]!=='object'||Array.isArray(value.files[p])))throw Error('Invalid server snapshot');
  return {revision:value.revision,data:value.files[paths[0]],catalogs:Object.fromEntries(languages.map(l=>[l,value.files['locales/'+l+'.json']]))};
 }
 async function request(path,options={}){
  const r=await fetch('/api/'+path,{credentials:'same-origin',cache:'no-store',redirect:'error',...options});
  let d;try{d=await r.json();}catch{throw Object.assign(Error('Admin API unavailable'),{status:r.status});}
  if(!r.ok)throw Object.assign(Error(d.error||'Request failed'),{status:r.status,details:d.details});
  return d;
 }
 async function connect(){
  let s;try{s=await request('session');}catch(e){if(e.status===404)return null;throw e;}
  if(s.authenticated!==true||s.repository!=='wissem-bejaoui/portfolio'||s.branch!=='v2')throw Error('Unexpected publication target');
  return snapshot(await request('snapshot'));
 }
 async function publish(baseRevision,content){
  if(!revision(baseRevision))throw Error('Reload the authenticated snapshot first');
  const r=await request('publish',{method:'POST',headers:{'Content-Type':'application/json','X-Portfolio-Action':'publish'},body:JSON.stringify({baseRevision,files:content})});
  if(!revision(r.revision)||!Array.isArray(r.changed)||r.changed.some(p=>!paths.includes(p)))throw Error('Unverified publication result; reload before retrying');
  return r;
 }
 async function uploadMedia(baseRevision,file){
  if(!revision(baseRevision))throw Error('Reload the authenticated snapshot first');
  const r=await request('media/upload',{method:'POST',headers:{'Content-Type':file.type,'X-Portfolio-Action':'upload-media','X-Portfolio-Revision':baseRevision},body:file});
  if(!revision(r.revision)||!/^assets\/uploads\/[a-f0-9]{64}\.(png|jpg|webp|gif|mp4|webm)$/.test(r.path)||!['photo','video'].includes(r.type))throw Error('Unverified upload result. Reload before retrying.');
  return r;
 }
 async function history(){
  const r=await request('history');
  if(!revision(r.revision)||!Array.isArray(r.entries)||r.entries.some(e=>!revision(e.revision)||typeof e.message!=='string'||typeof e.date!=='string'||!Array.isArray(e.paths)||e.paths.some(p=>!paths.includes(p))))throw Error('Invalid history response');
  return r;
 }
 async function version(target){
  if(!revision(target))throw Error('Invalid revision');
  const r=await request('version?revision='+target);const s=snapshot(r);
  if(s.revision!==target||!revision(r.baseRevision)||typeof r.compatible!=='boolean'||!Array.isArray(r.issues))throw Error('Invalid historical version');
  return {...s,baseRevision:r.baseRevision,compatible:r.compatible,issues:r.issues};
 }
 async function rollback(baseRevision,targetRevision){
  if(!revision(baseRevision)||!revision(targetRevision))throw Error('Invalid rollback revision');
  const r=await request('rollback',{method:'POST',headers:{'Content-Type':'application/json','X-Portfolio-Action':'rollback'},body:JSON.stringify({baseRevision,targetRevision})});
  if(!revision(r.revision)||!Array.isArray(r.changed)||r.changed.some(p=>!paths.includes(p)))throw Error('Unverified restore result; reload before retrying');
  return r;
 }
 function previewUrl(page,lang,base){
  if(!pages.includes(page)||!languages.includes(lang))throw Error('Invalid preview route');
  const url=new URL('../'+page+'.html',base);url.searchParams.set('lang',lang);url.searchParams.set('preview','1');return url.href;
 }
 globalThis.PortfolioPublish={files,snapshot,connect,publish,uploadMedia,history,version,rollback,previewUrl,pages,languages};
})();
