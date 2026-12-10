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
  let s;try{s=await request('session');}catch(e){if(e.status===401||e.status===403||e.status===503)throw e;return null;}
  if(s.authenticated!==true||s.repository!=='wissem-bejaoui/portfolio'||s.branch!=='v2')throw Error('Unexpected publication target');
  return snapshot(await request('snapshot'));
 }
 async function publish(baseRevision,content){
  if(!revision(baseRevision))throw Error('Reload the authenticated snapshot first');
  const r=await request('publish',{method:'POST',headers:{'Content-Type':'application/json','X-Portfolio-Action':'publish'},body:JSON.stringify({baseRevision,files:content})});
  if(!revision(r.revision)||!Array.isArray(r.changed)||r.changed.some(p=>!paths.includes(p)))throw Error('Unverified publication result; reload before retrying');
  return r;
 }
 function previewUrl(page,lang,base){
  if(!pages.includes(page)||!languages.includes(lang))throw Error('Invalid preview route');
  const url=new URL('../'+page+'.html',base);url.searchParams.set('lang',lang);url.searchParams.set('preview','1');return url.href;
 }
 globalThis.PortfolioPublish={files,snapshot,connect,publish,previewUrl,pages,languages};
})();
