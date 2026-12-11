/* Shared translation inventory and validation. Edits mutate only the supplied draft. */
(() => {
 'use strict';
 const langs=['fr','en','ar'];
 const optionalFields=new Set(['cvDescription','cvTitle','subtitle']);
 const groups=['experience','skills','education','projects','additional'];
 const localeKeys=Object.keys;
 function entries(data,catalogs){
  const out=[];
  function add(group,id,obj,key,optional=false){
   out.push({id:group+'/'+id+'/'+key,group,kind:'content',label:key,optional,
    get:l=>obj[key]?.[l]??'',
    set:(l,v)=>{if(!obj[key]||typeof obj[key]!=='object')obj[key]={fr:'',en:'',ar:''};obj[key][l]=v;}});
  }
  for(const key of ['firstName','lastName','role','location','headline','intro','summary','mobility'])add('profile','profile',data.profile,key);
  add('languages','languages',data.languages,'summary');
  for(const group of groups)for(const r of data[group]){
   const fields=group==='experience'?['title','company','period','description','cvDescription']:
    group==='projects'?(r.skillRef?['shortName','subtitle','cvTitle']:['shortName','title','subtitle','description','cvDescription','cvTitle']):
    group==='additional'?['title','description']:['title','description','cvDescription'];
   for(const k of fields)add(group,r.id,r,k,optionalFields.has(k)||(group==='additional'&&k==='title'));
  }
  for(const [page,blocks] of Object.entries(data.settings?.blocks||{}))for(const block of blocks){add('page blocks',page+'/'+block.id,block,'title',block.type!=='button');if(block.type==='text')add('page blocks',page+'/'+block.id,block,'text');}
  for(const project of data.projects)for(const block of project.blocks||[]){add('project blocks',project.id+'/'+block.id,block,'title',block.type!=='button');if(block.type==='text')add('project blocks',project.id+'/'+block.id,block,'text');}
  const keys=[...new Set(langs.flatMap(l=>localeKeys(catalogs[l]||{})))].sort();
  for(const key of keys)out.push({id:'interface/'+key,group:key.split('.')[0],kind:'interface',label:key,optional:false,get:l=>catalogs[l]?.[key]??'',set:(l,v)=>{catalogs[l][key]=v;}});
  return out;
 }
 const has=(entry,l)=>typeof entry.get(l)==='string'&&!!entry.get(l).trim();
 const active=entry=>!entry.optional||langs.some(l=>has(entry,l));
 const missing=entry=>active(entry)?langs.filter(l=>!has(entry,l)):[];
 function coverage(rows){
  const required=rows.filter(active);
  return Object.fromEntries(langs.map(l=>[l,{complete:required.filter(r=>has(r,l)).length,total:required.length}]));
 }
 function validateCatalogs(catalogs,baseline){
  const errors=[];
  if(!catalogs||langs.some(l=>!catalogs[l]||typeof catalogs[l]!=='object'||Array.isArray(catalogs[l])))return ['Missing translation catalog'];
  const keys=new Set(langs.flatMap(l=>Object.keys(baseline?.[l]||catalogs[l])));
  for(const l of langs){
   for(const k of keys)if(typeof catalogs[l][k]!=='string'||!catalogs[l][k].trim())errors.push(l.toUpperCase()+' / '+k+': translation required');
   for(const k of Object.keys(catalogs[l]))if(!keys.has(k))errors.push(l.toUpperCase()+' / '+k+': unexpected key');
  }
  return errors;
 }
 function filter(rows,{scope='all',group='all',query='',status='all'}={}){
  const q=query.trim().toLocaleLowerCase();
  return rows.filter(r=>(scope==='all'||r.kind===scope)&&(group==='all'||r.group===group)&&
   (status==='all'||status==='missing'&&missing(r).length>0||status==='complete'&&active(r)&&!missing(r).length||status==='optional'&&!active(r))&&
   (!q||[r.id,r.label,...langs.map(l=>r.get(l))].some(s=>String(s).toLocaleLowerCase().includes(q))));
 }
 globalThis.PortfolioTranslations={langs,entries,active,missing,coverage,validateCatalogs,filter};
})();
