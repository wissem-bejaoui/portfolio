/* Canvas addresses existing canonical records; no independent content store. */
(() => {
 'use strict';
 const pages={index:'Home',experience:'Experience',projects:'Projects',skills:'Skills',education:'Education',contact:'Contact',cv:'CV',cnc:'CNC',n8n:'Automation'};
 const profile={
  index:[['name','Name','.hero h1',['firstName','lastName']],['role','Professional title','.hero .role',['role']],['headline','Headline','.hero .eyebrow',['headline']],['intro','Introduction','.hero .intro',['intro']]],
  cv:[['name','Name','.cv-identity h1',['firstName','lastName']],['role','Professional title','.cv-role',['role']],['contact','Contact','.cv-contact',['location','phoneDisplay','phone','email']],['mobility','Mobility','.cv-mobility',['mobility']],['summary','Summary','[data-i18n="cv.profile"]',['summary']]],
  contact:[['contact','Contact details','#contact',['phoneDisplay','phone','email']]]
 };
 const clone=x=>JSON.parse(JSON.stringify(x)),equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 function layers(data,page,V){
  if(!Object.hasOwn(pages,page))return [];
  const rows=[{id:'page',label:pages[page]+' page',kind:'page'}];
  if(page==='index')rows.push({id:'hero',label:'Hero',kind:'hero',selector:'.hero'});
  for(const [id,label,selector,fields] of profile[page]||[])rows.push({id,label,selector,kind:'profile',fields,...(page==='index'?{parent:'hero'}:{})});
  if(page==='index')rows.push({id:'hero-buttons',label:'Buttons',kind:'hero-buttons',parent:'hero',selector:'.hero .buttons'},{id:'hero-background',label:'Background',kind:'hero-background',parent:'hero',selector:'.hero-photo'});
  if(page==='index')for(const x of V.home(data))rows.push({id:'home:'+x.id,label:x.id[0].toUpperCase()+x.id.slice(1),kind:'home',key:x.id,selector:'[data-home-section="'+x.id+'"]',visible:x.visible});
  const group=['cnc','n8n'].includes(page)?'projects':page;
  if(['experience','skills','education','projects'].includes(group))for(const record of data[group]||[]){
   if(!/^[a-z0-9][a-z0-9_-]{0,79}$/.test(record.id)||(['cnc','n8n'].includes(page)&&record.id!==page))continue;
   rows.push({id:'record:'+group+':'+record.id,label:record.shortName?.en||record.title?.en||record.id,kind:'record',group,key:record.id,selector:'[data-canvas-record="'+group+':'+record.id+'"]',visible:record.visibility?.website!==false});
  }
  if(page==='cv')for(const id of V.cvOrder(data))rows.push({id:'cv:'+id,label:id[0].toUpperCase()+id.slice(1),kind:'cv',key:id,selector:'[data-cv-section="'+id+'"]'});
  for(const block of data.settings?.blocks?.[page]||[]){if(!/^block-[a-z0-9-]{1,80}$/.test(block.id))continue;rows.push({id:'block:'+block.id,label:block.type[0].toUpperCase()+block.type.slice(1)+' block',kind:'block',key:block.id,selector:'[data-block-scope="page"][data-block-id="'+block.id+'"]',visible:block.visible});}
  return rows;
 }
 function move(rows,key,delta,getId=x=>x.id){
  const i=rows.findIndex(x=>getId(x)===key),j=i+delta;
  if(i<0||j<0||j>=rows.length||!Number.isInteger(delta)||Math.abs(delta)!==1)return false;
  [rows[i],rows[j]]=[rows[j],rows[i]];return true;
 }
 function history(limit=40){
  let past=[],future=[];
  return {record(before,after){if(equal(before,after))return false;past.push(clone(before));if(past.length>limit)past.shift();future=[];return true;},undo(current){if(!past.length)return null;future.push(clone(current));return past.pop();},redo(current){if(!future.length)return null;past.push(clone(current));return future.pop();},clear(){past=[];future=[];},get canUndo(){return past.length>0;},get canRedo(){return future.length>0;}};
 }
 globalThis.PortfolioCanvas={pages,layers,move,history};
})();
