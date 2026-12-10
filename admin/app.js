/* Read-only content workspace. No secrets, write endpoints or pretend authentication. */
(() => {
 'use strict';
 const routes=[
  ['overview','Overview','A summary of the content currently in the data core.','<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'],
  ['profile','Profile','Identity, contact information and professional summary.','<circle cx="12" cy="8" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>'],
  ['experience','Experience','Work history shared by the website and CV.','<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 13h18"/>'],
  ['skills','Skills','Technical and professional competencies.','<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4"/>'],
  ['education','Education','Training and qualifications.','<path d="m2 9 10-5 10 5-10 5L2 9zm4 2v6c4 3 8 3 12 0v-6"/>'],
  ['projects','Projects','Projects, illustrations and portfolio visibility.','<path d="M3 7V5h7l2 2h9v13H3zM9 12l-2 2 2 2m6-4 2 2-2 2"/>'],
  ['languages','Languages','Language proficiency and display preferences.','<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18"/>'],
  ['additional','Additional','Additional professional information and driving licence.','<path d="M4 6h16M4 12h16M4 18h10"/>'],
  ['cv','CV Manager','Review the CV-specific content and visibility.','<path d="M6 3h8l4 4v14H6zM14 3v5h5M9 12h6m-6 4h6"/>'],
  ['translations','Translations','Inspect content translation coverage in FR, EN and AR.','<path d="M3 5h12M9 3v2m4 0c0 6-4 10-9 12m2-9c1 3 3 5 6 7m2 5 4-10 4 10m-6-3h4"/>'],
  ['settings','Settings','Review presentation and publication configuration.','<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>']
 ];
 const collections=['experience','skills','education','projects','additional'];
 const labels={firstName:'First name',lastName:'Last name',role:'Professional title',location:'Location',headline:'Headline',intro:'Introduction',summary:'Summary',mobility:'Mobility',email:'Email',phone:'Phone',phoneDisplay:'Display phone',title:'Title',period:'Period',company:'Company',description:'Website description',cvDescription:'CV description',cvTitle:'CV title',shortName:'Short name',subtitle:'Subtitle',image:'Image path',page:'Detail page',skillRef:'Linked skill',experienceWebsiteOrder:'Website experience order',experienceCvOrder:'CV experience order'};
 const content=document.getElementById('manager-content'),nav=document.getElementById('manager-nav');
 const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;};
 const icon=path=>{const el=document.createElementNS('http://www.w3.org/2000/svg','svg');el.setAttribute('viewBox','0 0 24 24');el.setAttribute('class','manager-icon');el.setAttribute('aria-hidden','true');el.innerHTML=path;return el;};
 let data,lang='fr',route='overview',filter='all',query='';
 try {const saved=localStorage.getItem('portfolio-language');if(['fr','en','ar'].includes(saved))lang=saved;}catch{}
 const fromUrl=new URLSearchParams(location.search).get('lang');
 if(['fr','en','ar'].includes(fromUrl))lang=fromUrl;
 const local=v=>window.PortfolioData.local(v,lang);
 const localized=v=>v&&typeof v==='object'&&!Array.isArray(v)&&['fr','en','ar'].every(l=>typeof v[l]==='string');
 const show=(r,w)=>window.PortfolioData.visible(r,w);
 function linked(r){const s=data.skills.find(s=>s.id===r.skillRef);return s?{...r,title:s.title,description:s.description,cvDescription:s.cvDescription}:r;}
 function title(r){return local(r.title)||local(r.shortName)||r.id;}
 function panel(heading){const p=make('section','manager-panel');p.append(make('h2','',heading));return p;}
 function fieldList(obj,exclude=[]){
  const dl=make('dl','manager-fields');
  Object.entries(obj).filter(([k,v])=>!exclude.includes(k)&&v!==null&&v!==undefined).forEach(([k,v])=>{
   const line=make('div','manager-field'),dt=make('dt','',labels[k]||k);
   const val=localized(v)?local(v):typeof v==='object'?JSON.stringify(v):String(v);
   const dd=make('dd','',val||'—');
   if(localized(v))dd.dir=lang==='ar'?'rtl':'ltr';
   line.append(dt,dd);dl.append(line);
  });return dl;
 }
 function chips(r){const el=make('div','manager-chips');for(const [w,label] of [['website','Website'],['cv','CV']])el.append(make('span','manager-chip'+(show(r,w)?' is-on':''),label+': '+(show(r,w)?'Visible':'Hidden')));return el;}
 function row(r,kind){
  const d=make('details','manager-record'),s=make('summary'),name=make('div','manager-record-title'),record=kind==='projects'?linked(r):r;
  const t=make('h3','',title(record));t.dir=lang==='ar'?'rtl':'ltr';name.append(t,make('small','',r.id));
  const chevron=icon('<path d="m6 9 6 6 6-6"/>');chevron.classList.add('manager-chevron');
  s.append(name,chips(r),chevron);const b=make('div','manager-record-body');b.append(fieldList(record,['id','visibility']));d.append(s,b);return d;
 }
 function updateLanguage(){
  for(const b of document.querySelectorAll('[data-lang]'))b.setAttribute('aria-pressed',String(b.dataset.lang===lang));
  document.getElementById('open-website').href='../index.html?lang='+lang;
  document.getElementById('open-cv').href='../cv.html?lang='+lang;
 }
 function overview(){
  const metrics=make('div','manager-metrics');for(const k of ['experience','skills','education','projects']){
   const a=make('a','manager-metric');a.href='#'+k;a.append(make('span','manager-muted',routes.find(r=>r[0]===k)[1]),make('strong','',String(data[k].length)),make('span','manager-muted',data[k].filter(r=>show(r,'website')).length+' on website'));metrics.append(a);
  }
  const grid=make('div','manager-overview-grid'),p=panel('Profile'),q=panel('Publishing');
  p.append(fieldList(data.profile,['summary','headline','intro','mobility','phoneDisplay','phone','email']));
  q.append(make('p','','Content is loaded from the current public data file. Editing, authentication and GitHub publication will be added separately.'));
  const link=make('a','manager-link','Review CV ↗');link.href='../cv.html?lang='+lang;q.append(link);
  grid.append(p,q);content.append(metrics,grid);
 }
 function collection(k){
  const p=panel(routes.find(r=>r[0]===k)[1]),bar=make('div','manager-filter'),search=make('input','manager-input');
  search.type='search';search.placeholder='Search records';search.setAttribute('aria-label','Search records');search.value=query;
  const sel=make('select','manager-select');sel.setAttribute('aria-label','Filter by visibility');
  for(const [val,name] of [['all','All records'],['website','Visible on website'],['cv','Visible on CV'],['hidden','Hidden from both']]){const o=make('option','',name);o.value=val;sel.append(o);}sel.value=filter;
  const count=make('span','manager-muted'),list=make('div','manager-list');
  function draw(){
   const q=query.toLocaleLowerCase().trim();
   const rows=data[k].filter(r=>(filter==='all'||filter==='hidden'&&!show(r,'website')&&!show(r,'cv')||filter==='website'&&show(r,'website')||filter==='cv'&&show(r,'cv'))&&(!q||JSON.stringify(k==='projects'?linked(r):r).toLocaleLowerCase().includes(q)));
   count.textContent=rows.length+' / '+data[k].length;list.replaceChildren(...rows.map(r=>row(r,k)));
   if(!rows.length)list.append(make('p','manager-empty','No matching records.'));
  }
  search.addEventListener('input',()=>{query=search.value;draw();});sel.addEventListener('change',()=>{filter=sel.value;draw();});bar.append(search,sel,count);p.append(bar,list);content.append(p);draw();
 }
 function translations(){
  const p=panel('Content translation coverage'),counts={fr:{complete:0,total:0},en:{complete:0,total:0},ar:{complete:0,total:0}},missing=[];
  function walk(v,path){
   if(!v||typeof v!=='object')return;
   if(['fr','en','ar'].some(l=>Object.hasOwn(v,l))){
    // Explicit empty subtitles are optional. Count other translated fields.
    if(path.endsWith('.subtitle')&&Object.values(v).every(x=>x===''))return;
    for(const l of ['fr','en','ar']){counts[l].total++;if(typeof v[l]==='string'&&v[l].trim())counts[l].complete++;else missing.push(path+' · '+l.toUpperCase());}return;
   }
   Object.entries(v).forEach(([k,val])=>walk(val,path+'.'+k));
  }
  walk(data,'data');p.append(fieldList(Object.fromEntries(Object.entries(counts).map(([l,v])=>[l.toUpperCase(),v.complete+' / '+v.total+' fields']))));
  if(missing.length)for(const m of missing)p.append(make('p','manager-muted',m));else p.append(make('p','manager-muted','No missing required content translations detected.'));content.append(p);
 }
 function cv(){
  const p=panel('CV content');p.append(make('p','manager-muted','Only records currently marked visible on the CV are listed below.'));
  const a=make('a','manager-link','Open current CV ↗');a.href='../cv.html?lang='+lang;p.append(a);
  for(const k of collections){const records=data[k].filter(r=>show(r,'cv'));p.append(make('h3','',routes.find(r=>r[0]===k)[1]+' · '+records.length));for(const r of records)p.append(row(r,k));}content.append(p);
 }
 function render(){
  const selected=routes.find(r=>r[0]===route)||routes[0];
  document.getElementById('manager-title').textContent=selected[1];document.getElementById('manager-subtitle').textContent=selected[2];
  for(const a of nav.querySelectorAll('a')){if(a.hash==='#'+route)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
  updateLanguage();if(!data)return;
  const expanded=new Set([...content.querySelectorAll('details[open] summary .manager-record-title small')].map(n=>n.textContent));
  content.replaceChildren();
  if(route==='overview')overview();
  else if(collections.includes(route))collection(route);
  else if(route==='profile'){const p=panel('Personal information');p.append(fieldList(data.profile));content.append(p);}
  else if(route==='languages'){const p=panel('Language proficiency');p.append(fieldList(data.languages,['visibility']),chips(data.languages));content.append(p);}
  else if(route==='cv')cv();
  else if(route==='translations')translations();
  else if(route==='settings'){const p=panel('Display settings');p.append(fieldList(data.settings));const q=panel('Publication');q.append(make('p','','Read-only. No server, token or GitHub write connection is configured.'));content.append(p,q);}
  for(const d of content.querySelectorAll('details'))if(expanded.has(d.querySelector('summary small')?.textContent))d.open=true;
 }
 function navigate(){const hash=location.hash.slice(1);const next=routes.some(r=>r[0]===hash)?hash:'overview';if(route!==next){query='';filter='all';}route=next;render();}
 for(const r of routes){const a=make('a','manager-nav-link');a.href='#'+r[0];a.append(icon(r[3]),make('span','',r[1]));nav.append(a);}
 document.querySelectorAll('[data-lang]').forEach(b=>b.addEventListener('click',()=>{lang=b.dataset.lang;render();}));
 window.addEventListener('hashchange',navigate);
 navigate();
 async function load(){
  content.setAttribute('aria-busy','true');
  try{data=await window.PortfolioData.load();navigate();}
  catch(error){content.replaceChildren();const p=panel('Unable to load portfolio');p.append(make('p','','Check that you are serving the repository over HTTP and the data file is available.'));const b=make('button','manager-button','Retry');b.type='button';b.addEventListener('click',load);p.append(b);content.append(p);}
  finally{content.setAttribute('aria-busy','false');}
 }
 load();
})();
