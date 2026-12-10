/* Local editor model. Pure validation and record operations; no publishing credentials. */
(() => {
 'use strict';
 const langs=['fr','en','ar'],groups=['experience','skills','education','projects','additional'];
 const clone=v=>JSON.parse(JSON.stringify(v));
 const text=()=>({fr:'',en:'',ar:''});
 const required=(v)=>v&&langs.every(l=>typeof v[l]==='string'&&v[l].trim());
 const optional=(v)=>v==null||v&&langs.every(l=>typeof v[l]==='string')&&(langs.every(l=>!v[l].trim())||required(v));
 const profileFields=['firstName','lastName','role','location','headline','intro','summary','mobility'];
 const reserved=new Set(['cnc','n8n']);
 function validate(d){
  const errors=[];
  if(!d||d.schemaVersion!==1||!d.profile||!d.languages||!d.settings||groups.some(k=>!Array.isArray(d[k])))return ['Invalid portfolio structure'];
  for(const k of profileFields)if(!required(d.profile[k]))errors.push('Profile / '+k+': FR, EN and AR required');
  if(!/^\+\d{6,15}$/.test(d.profile.phone))errors.push('Profile / phone: use international format (+216…)');
  if(!/^[A-Za-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(d.profile.email))errors.push('Profile / email: invalid address');
  if(typeof d.profile.phoneDisplay!=='string'||!d.profile.phoneDisplay.trim())errors.push('Profile / display phone required');
  const visibility=(r,path)=>{if(!r.visibility||['website','cv'].some(k=>typeof r.visibility[k]!=='boolean'))errors.push(path+': invalid visibility');};
  for(const k of groups){
   const ids=new Set();
   for(const r of d[k]){
    const path=k+' / '+(r.id||'new');
    if(!/^[a-z0-9][a-z0-9_-]{0,79}$/.test(r.id)||ids.has(r.id))errors.push(path+': invalid or duplicate ID');ids.add(r.id);
    visibility(r,path);
    const inherited=k==='projects'&&r.skillRef;
    if(inherited&&!d.skills.some(s=>s.id===r.skillRef))errors.push(path+': missing linked skill');
    if(!inherited&&k!=='additional'&&!required(r.title))errors.push(path+' / title: FR, EN and AR required');
    if(k==='additional'&&!optional(r.title))errors.push(path+' / title: complete all languages or leave empty');
    if(!inherited&&!required(r.description))errors.push(path+' / description: FR, EN and AR required');
    if(!optional(r.cvDescription))errors.push(path+' / CV description: complete all languages or leave empty');
    if(k==='experience')for(const f of ['period','company'])if(!required(r[f]))errors.push(path+' / '+f+': FR, EN and AR required');
    if(k==='projects'){
     if(!required(r.shortName))errors.push(path+' / short name: FR, EN and AR required');
     for(const f of ['subtitle','cvTitle'])if(!optional(r[f]))errors.push(path+' / '+f+': complete all languages or leave empty');
     if(r.image&&(!/^assets\/[\w./-]+\.(svg|png|webp|jpe?g)$/i.test(r.image)||r.image.includes('..')))errors.push(path+': invalid image path');
     if(r.page&&!(r.id==='cnc'&&r.page==='cnc.html'||r.id==='n8n'&&r.page==='n8n.html'))errors.push(path+': invalid detail page');
    }
   }
  }
  for(const id of reserved)if(!d.projects.some(r=>r.id===id))errors.push('Projects / '+id+': required by existing detail page; hide instead of deleting');
  if(!required(d.languages.summary))errors.push('Languages / summary: FR, EN and AR required');visibility(d.languages,'Languages');
  for(const k of ['experienceWebsiteOrder','experienceCvOrder'])if(!['oldest-first','newest-first'].includes(d.settings[k]))errors.push('Settings / '+k+': invalid order');
  return errors;
 }
 function newRecord(kind,id){
  if(!groups.includes(kind))throw Error('Unknown collection');
  const r={id,title:text(),description:text(),visibility:{website:kind!=='additional',cv:true}};
  if(kind==='experience')Object.assign(r,{period:text(),company:text(),cvDescription:null});
  if(kind==='skills'||kind==='education')r.cvDescription=null;
  if(kind==='projects')Object.assign(r,{shortName:text(),subtitle:text(),cvDescription:null,cvTitle:null,image:'',page:''});
  return r;
 }
 function add(d,k,id){if(d[k].some(r=>r.id===id))throw Error('ID already exists');const r=newRecord(k,id);d[k].push(r);return r;}
 function remove(d,k,id){
  if(k==='projects'&&reserved.has(id))throw Error('This project has a dedicated page. Hide it instead.');
  if(k==='skills'&&d.projects.some(r=>r.skillRef===id))throw Error('This skill is linked to a project. Remove that link/project first.');
  const i=d[k].findIndex(r=>r.id===id);if(i<0)throw Error('Record not found');d[k].splice(i,1);
 }
 function move(d,k,id,delta){const rows=d[k],i=rows.findIndex(r=>r.id===id),j=i+delta;if(i<0||j<0||j>=rows.length)return false;[rows[i],rows[j]]=[rows[j],rows[i]];return true;}
 function normalize(d){
  const out=clone(d);
  for(const k of groups)for(const r of out[k])for(const f of ['cvDescription','cvTitle','title'])if(r[f]&&typeof r[f]==='object'&&langs.every(l=>!r[f][l]?.trim())&&(f!=='title'||k==='additional'))r[f]=null;
  return out;
 }
 globalThis.PortfolioEditor={langs,groups,clone,text,validate,newRecord,add,remove,move,normalize};
})();
