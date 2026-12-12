/* Draft editing, isolated preview and authenticated publication. */
(() => {
 'use strict';
 const routes=[
  ['canvas','Canvas','Select a layer to edit the live website.','<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 4v16m8-16v16"/>'],
  ['search','Search','Find content, media and missing translations across the workspace.','<circle cx="10" cy="10" r="6"/><path d="m15 15 5 5"/>'],
  ['overview','Overview','A summary of the content currently in the data core.','<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>'],
  ['profile','Profile','Identity, contact information and professional summary.','<circle cx="12" cy="8" r="3"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>'],
  ['experience','Experience','Work history shared by the website and CV.','<rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V4h8v3M3 13h18"/>'],
  ['skills','Skills','Technical and professional competencies.','<rect x="6" y="6" width="12" height="12" rx="2"/><path d="M9 2v4m6-4v4M9 18v4m6-4v4M2 9h4m-4 6h4m12-6h4m-4 6h4"/>'],
  ['education','Education','Training and qualifications.','<path d="m2 9 10-5 10 5-10 5L2 9zm4 2v6c4 3 8 3 12 0v-6"/>'],
  ['projects','Projects','Projects, illustrations and portfolio visibility.','<path d="M3 7V5h7l2 2h9v13H3zM9 12l-2 2 2 2m6-4 2 2-2 2"/>'],
  ['languages','Languages','Language proficiency and display preferences.','<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18-5-5-5-13 0-18"/>'],
  ['additional','Additional','Additional professional information and driving licence.','<path d="M4 6h16M4 12h16M4 18h10"/>'],
  ['cv','CV Manager','Review and edit CV-specific content and visibility.','<path d="M6 3h8l4 4v14H6zM14 3v5h5M9 12h6m-6 4h6"/>'],
  ['translations','Translations','Edit content and website interface translations side by side.','<path d="M3 5h12M9 3v2m4 0c0 6-4 10-9 12m2-9c1 3 3 5 6 7m2 5 4-10 4 10m-6-3h4"/>'],
  ['history','Version history','Review previous content versions and restore safely.','<path d="M3 12a9 9 0 1 0 3-7M3 4v5h5M12 7v5l3 2"/>'],
  ['media','Media library','Manage reusable images, animations, videos and demo links.','<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8" cy="8" r="2"/><path d="m3 19 6-6 4 4 4-5 4 4"/>'],
  ['pages','Pages & SEO','Configure navigation and localized page metadata.','<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h5"/>'],
  ['builder','Page builder','Choose a portfolio template and organize homepage sections.','<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 9v12"/>'],
  ['appearance','Appearance','Customize each page, layouts and background photos.','<rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 15h18M10 3v12"/>'],
  ['settings','Settings','Review presentation and publication configuration.','<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>']
 ];
 const collections=['experience','skills','education','projects','additional'];
 const labels={firstName:'First name',lastName:'Last name',role:'Professional title',location:'Location',headline:'Headline',intro:'Introduction',summary:'Summary',mobility:'Mobility',email:'Email',phone:'Phone',phoneDisplay:'Display phone',title:'Title',period:'Period',company:'Company',description:'Website description',cvDescription:'CV description',cvTitle:'CV title',shortName:'Short name',subtitle:'Subtitle',image:'Image path',page:'Detail page',skillRef:'Linked skill',experienceWebsiteOrder:'Website experience order',experienceCvOrder:'CV experience order'};
 const content=document.getElementById('manager-content'),nav=document.getElementById('manager-nav');
 const make=(tag,cls,text)=>{const el=document.createElement(tag);if(cls)el.className=cls;if(text!==undefined)el.textContent=text;return el;};
 const icon=path=>{const el=document.createElementNS('http://www.w3.org/2000/svg','svg');el.setAttribute('viewBox','0 0 24 24');el.setAttribute('class','manager-icon');el.setAttribute('aria-hidden','true');el.innerHTML=path;return el;};
 let data,original,catalogs,originalCatalogs,lang='fr',route='canvas',filter='all',query='';
 const E=window.PortfolioEditor,T=window.PortfolioTranslations,P=window.PortfolioPublish,H=window.PortfolioHistory,V=window.PortfolioPresentation,S=window.PortfolioSchema,D=window.PortfolioDrafts;
 let revision=null,busy=false,conflict=false,connection='local',message='';
 const publishButton=document.getElementById('publish-data'),previewButton=document.getElementById('preview-data'),reloadButton=document.getElementById('reload-data');
 const dialog=document.getElementById('preview-dialog'),frame=document.getElementById('preview-frame'),pageSelect=document.getElementById('preview-page'),langSelect=document.getElementById('preview-language'),sizeSelect=document.getElementById('preview-size');
 const studioButton=document.getElementById('studio-data'),previewStatus=document.getElementById('preview-status'),workspace=document.getElementById('manager-main');
 let previewFiles=null,previewProject=null,previewTimer=null,previewSignature='';
 const C=window.PortfolioCanvas,canvasHistory=C.history();
 let canvasPage='index',canvasLayer='page',canvasZoom=100,canvasDoc=null,highlighted=null,canvasPanel='pages',resumeCanvas=false,heroExpanded=true;
 const addSectionButton=document.getElementById('canvas-add-section'),insertMenu=document.getElementById('canvas-insert-menu');
 const board=document.getElementById('canvas-board'),artboard=document.getElementById('studio-artboard'),topTools=document.getElementById('studio-top-tools'),globalActions=document.getElementById('studio-actions'),actionsAnchor=document.getElementById('studio-actions-anchor'),rail=document.getElementById('studio-rail');
 const explorer=document.getElementById('canvas-explorer'),canvasPages=document.getElementById('canvas-pages'),canvasLayers=document.getElementById('canvas-layers'),sections=document.getElementById('manager-sections'),undoCanvas=document.getElementById('canvas-undo'),redoCanvas=document.getElementById('canvas-redo');
 const studioOpen=()=>dialog.open&&dialog.dataset.mode==='studio';
 const expandPreview=document.getElementById('expand-preview');
 const routePage=()=>route==='canvas'?canvasPage:({profile:'index',additional:'cv',languages:'education',cv:'cv',appearance:'index'})[route]||(P.pages.includes(route)?route:'index');
 window.PortfolioDraftPreview={read:caller=>dialog.open&&caller===frame.contentWindow&&previewFiles?E.clone(previewFiles):null};
 const draftFiles=()=>P.files(E.normalize(data),catalogs);
 function previewNavigate(){const url=new URL(P.previewUrl(pageSelect.value,langSelect.value,location.href));if(pageSelect.value==='projects'&&previewProject)url.searchParams.set('project',previewProject);frame.src=url.href;}
 previewButton.addEventListener('click',()=>{if(route==='canvas'&&studioOpen())expandPreview.click();else openPreview(routePage());});
 studioButton.addEventListener('click',()=>{if(studioOpen()){dialog.close();return;}openPreview(routePage(),null,true);});
 function openPreview(page,projectId=null,studio=false){
  if(!data||busy)return;
  if(errors().length){alert('Complete the required content before opening a preview. Use Review issues to locate missing fields.');return;}
  clearTimeout(previewTimer);previewFiles=draftFiles();previewSignature=JSON.stringify(previewFiles);previewProject=projectId;pageSelect.value=page;langSelect.value=lang;
  if(!dialog.open){
   dialog.dataset.mode=studio?'studio':'modal';
   if(studio){workspace.dataset.studio='open';studioButton.setAttribute('aria-pressed','true');dialog.show();}
   else dialog.showModal();
  }
  expandPreview.hidden=!studioOpen();
  previewStatus.textContent=studioOpen()?'Live · Unpublished':'Unpublished preview';
  previewNavigate();layoutArtboard();
 }
 function queueStudioPreview(){
  if(!studioOpen()||busy)return;
  clearTimeout(previewTimer);
  if(errors().length){previewStatus.textContent='Preview paused · Review required fields';return;}
  const snapshot=draftFiles(),signature=JSON.stringify(snapshot);
  if(signature===previewSignature){previewStatus.textContent='Live · Unpublished';return;}
  previewStatus.textContent='Updating preview…';
  previewTimer=setTimeout(()=>{
   if(!studioOpen()||busy||errors().length)return;
   previewFiles=draftFiles();previewSignature=JSON.stringify(previewFiles);
   // Reuse the selected page and language; refresh only the authorized frame.
   previewNavigate();previewStatus.textContent='Live · Unpublished';
  },500);
 }
 pageSelect.addEventListener('change',()=>{previewProject=null;if(route==='canvas'){canvasPage=pageSelect.value;canvasLayer='page';insertMenu.hidden=true;heroExpanded=true;renderCanvas();}previewNavigate();});langSelect.addEventListener('change',()=>{if(route==='canvas'&&studioOpen()){lang=langSelect.value;updateLanguage();renderCanvas();}previewNavigate();});
 sizeSelect.addEventListener('change',()=>{frame.dataset.size=sizeSelect.value;layoutArtboard();});
 expandPreview.addEventListener('click',()=>{
  if(!studioOpen())return;
  clearTimeout(previewTimer);resumeCanvas=route==='canvas';clearCanvasHighlight();
  dialog.close();delete workspace.dataset.studio;dialog.dataset.mode='modal';studioButton.setAttribute('aria-pressed','false');expandPreview.hidden=true;
  dialog.showModal();layoutArtboard();previewStatus.textContent='Unpublished preview';
  if(!errors().length){previewFiles=draftFiles();previewSignature=JSON.stringify(previewFiles);previewNavigate();}
 });
 document.getElementById('close-preview').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('close',()=>{if(dialog.open)return;const reopen=resumeCanvas&&route==='canvas';resumeCanvas=false;clearCanvasHighlight();clearTimeout(previewTimer);previewFiles=null;previewProject=null;previewSignature='';frame.src='about:blank';delete workspace.dataset.studio;delete dialog.dataset.mode;studioButton.setAttribute('aria-pressed','false');layoutArtboard();if(reopen&&!busy&&!errors().length)openPreview(canvasPage,null,true);});
 reloadButton.addEventListener('click',()=>{
  if(busy||!data)return;
  try{
   const next=D.prepareReload({conflict,dirty:dirty(),confirm:text=>confirm(text),archiveCurrent:()=>D.archive(localStorage,recoveryKey,{schemaVersion:1,files:P.files(data,catalogs)})});
   if(next){message='';canvasHistory.clear();load(next.discard);}
  }catch{message='Reload canceled: current changes could not be archived. Export your changes before retrying.';status();}
 });
 publishButton.addEventListener('click',async()=>{
  if(!revision||busy||conflict||!dirty()||errors().length)return;
  const submitted=draftFiles();
  const changes=H.compare(P.files(original,originalCatalogs),submitted);
  const summary=changes.slice(0,8).map(c=>c.path).join('\n');
  if(!confirm('Publish '+changes.length+' changed field(s)?\n\n'+summary+(changes.length>8?'\n…':'')+'\n\nYour website content will be updated.'))return;busy=true;message='Publishing…';status();
  try{const result=await P.publish(revision,submitted);revision=result.revision;original=E.clone(submitted['data/portfolio.json']);originalCatalogs=Object.fromEntries(T.langs.map(l=>[l,E.clone(submitted['locales/'+l+'.json'])]));data=E.clone(original);catalogs=E.clone(originalCatalogs);canvasHistory.clear();message=result.changed.length?'Committed to v2 · '+revision.slice(0,7)+' · Site deployment may take time.':'No content changes to publish.';}
  catch(e){conflict=e.status!==422;message=(e.status===422?'Validation failed. ':e.status===409?'Conflict: GitHub changed. ':e.status===401||e.status===403?'Session expired. ':'Publication not confirmed. ')+(e.message||'Request failed')+' Export your changes before reloading.';if(e.details?.length)message+=' '+e.details.slice(0,3).join('; ');}
  finally{busy=false;render();}
 });
 const translationFilters={scope:'content',group:'all',status:'all',query:''};
 const notice=document.querySelector('.manager-notice');
 const exportButton=document.getElementById('export-data'),resetButton=document.getElementById('reset-data');
 const draftKey='portfolio-manager-draft-v1',recoveryKey='portfolio-manager-recovery-v1';let draftSaved=false,observedDraft=null;
 function storageConflict(){conflict=true;draftSaved=false;message='Saved draft changed in another tab. Export or reload to preserve both versions.';}
 function clearDraft(){
  draftSaved=false;
  try{observedDraft=D.replaceDraft(localStorage,draftKey,observedDraft,null);return true;}
  catch(e){if(e instanceof D.DraftConflictError)storageConflict();else{conflict=true;message='Saved draft could not be cleared. Export or reload before continuing.';}return false;}
 }
 function saveDraft(){
  if(!data||!original||busy||conflict)return;
  if(!dirty()){clearDraft();return;}
  try{observedDraft=D.replaceDraft(localStorage,draftKey,observedDraft,JSON.stringify({baseline:P.files(original,originalCatalogs),data,catalogs}));draftSaved=true;}
  catch(e){draftSaved=false;if(e instanceof D.DraftConflictError)storageConflict();}
 }
 window.addEventListener('storage',event=>{
  if(!data||!original||event.storageArea!==localStorage||!(event.key===draftKey||event.key===null))return;
  try{if(localStorage.getItem(draftKey)!==observedDraft){storageConflict();status();}}catch{}
 });
 function downloadBundle(bundle,name){
  const url=URL.createObjectURL(new Blob([JSON.stringify(bundle,null,2)+'\n'],{type:'application/json'}));const link=make('a');link.href=url;link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 function recoverDraft(){
  try{
   const raw=localStorage.getItem(draftKey);observedDraft=raw;if(raw===null)return;
   const stored=JSON.parse(raw);
   if(!stored.data||!stored.catalogs||!stored.baseline)throw Error('Invalid stored draft');
   if(H.compare(stored.baseline,P.files(original,originalCatalogs)).length){
    // Preserve conflicting drafts separately; declining a download must never erase work.
    const bundle={schemaVersion:1,files:P.files(stored.data,stored.catalogs)};
    D.archive(localStorage,recoveryKey,bundle);
    if(clearDraft())message='An earlier draft was archived. Open Settings / Recovered drafts to download it.';
    return;
   }
   if(stored.data.schemaVersion===1&&stored.data.profile&&stored.data.settings&&stored.data.languages&&collections.every(k=>Array.isArray(stored.data[k])&&stored.data[k].every(r=>r&&typeof r==='object'))&&T.langs.every(l=>stored.catalogs[l]&&typeof stored.catalogs[l]==='object')){
    if(confirm('Recover your unpublished local changes?')){data=E.clone(stored.data);catalogs=E.clone(stored.catalogs);message='Local changes recovered.';}
    else if(confirm('Discard the saved draft permanently?'))clearDraft();
    else {data=E.clone(stored.data);catalogs=E.clone(stored.catalogs);message='Saved draft kept to avoid data loss.';}
   }else throw Error('Invalid stored draft structure');
  }catch{message='Draft recovery failed. Stored data was not deleted; export it before clearing browser storage.';conflict=true;}
 }
 function recoveryPanel(){
  const p=panel('Recovered drafts');let rows=[];
  if(conflict)p.append(action('Download stored draft data',()=>{try{const raw=localStorage.getItem(draftKey);if(raw===null){alert('No stored draft found.');return;}const url=URL.createObjectURL(new Blob([raw],{type:'application/json'}));const link=make('a');link.href=url;link.download='portfolio-local-recovery.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch{alert('Stored draft could not be read.');}}));
  try{rows=D.readArchive(localStorage,recoveryKey);}
  catch{p.append(make('p','manager-muted','Recovery archive cannot be read. Browser storage was not changed.'));return p;}
  if(!rows.length){p.append(make('p','manager-muted','No conflicting drafts archived on this device.'));return p;}
  rows.forEach((entry,i)=>{
   const row=make('div','manager-cv-row'),actions=make('div','manager-edit-actions');
   row.append(make('span','',new Date(entry.date).toLocaleString()));
   actions.append(action('Download',()=>downloadBundle(entry.bundle,'portfolio-recovered-'+(i+1)+'.json')),action('Remove',()=>{if(!confirm('Permanently remove this recovered draft?'))return;try{D.removeArchived(localStorage,recoveryKey,entry);render();}catch{alert('Unable to update recovery archive.');}}));
   row.append(actions);p.append(row);
  });return p;
 }

 const dirty=()=>!!data&&(JSON.stringify(data)!==JSON.stringify(original)||JSON.stringify(catalogs)!==JSON.stringify(originalCatalogs));
 const errors=()=>{try{return S.validateBundle(draftFiles(),P.files(original,originalCatalogs));}catch{return ['Invalid draft structure'];}};
 function status(){if(!data)return;saveDraft();const issues=errors();document.getElementById('manager-connection').textContent=connection==='connected'?'Connected':connection==='blocked'?'Disconnected':'Local editor';document.getElementById('manager-validation').hidden=!issues.length;document.getElementById('manager-validation').textContent='Review '+issues.length+' issue(s)';document.getElementById('manager-save-state').textContent=busy?'Working…':conflict?'Needs attention':dirty()?issues.length?'Review required':draftSaved?'Draft saved':'Unsaved draft':'Up to date';publishButton.hidden=route!=='canvas'&&!dirty()&&!busy;notice.textContent=message||(connection==='blocked'?'Connection unavailable. Your local changes are retained.':issues.length?'Review '+issues.length+' required fields before publishing.':'');notice.hidden=!notice.textContent;exportButton.disabled=busy;resetButton.disabled=busy||!dirty();previewButton.disabled=busy||!!issues.length;publishButton.disabled=busy||conflict||!revision||!dirty()||!!issues.length;reloadButton.disabled=busy;studioButton.disabled=busy||(!studioOpen()&&!!issues.length);queueStudioPreview();canvasHistoryStatus();content.inert=busy;explorer.inert=busy;nav.inert=busy;document.querySelector('.manager-language').inert=busy;}
 document.querySelectorAll('.manager-more-menu button').forEach(button=>button.addEventListener('click',()=>{button.closest('details').open=false;}));
 document.getElementById('manager-validation').addEventListener('click',()=>goTo('overview'));
 function changed(){if(!conflict)message='';status();if(route==='canvas'&&!dialog.open&&!busy&&!errors().length)syncCanvasMode();}
 window.addEventListener('beforeunload',event=>{if(dirty()){event.preventDefault();event.returnValue='';}});
 exportButton.addEventListener('click',()=>{const next=E.clone(data);if(errors().length&&!confirm('Export this unfinished draft? It may require corrections before import or publication.'))return;const bundle={schemaVersion:1,files:{'data/portfolio.json':next,...Object.fromEntries(T.langs.map(l=>['locales/'+l+'.json',catalogs[l]]))}};const url=URL.createObjectURL(new Blob([JSON.stringify(bundle,null,2)+'\n'],{type:'application/json'}));const a=make('a');a.href=url;a.download='portfolio-changes.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);notice.hidden=false;notice.textContent='Change bundle exported (data + FR/EN/AR). Nothing has been published.';});
 resetButton.addEventListener('click',()=>{if(dirty()&&confirm('Discard all local changes?')){canvasHistory.clear();data=E.clone(original);catalogs=E.clone(originalCatalogs);if(!conflict)message='';render();}});
 try {const saved=localStorage.getItem('portfolio-language');if(['fr','en','ar'].includes(saved))lang=saved;}catch{}
 if(matchMedia('(max-width:650px)').matches){sizeSelect.value='mobile';frame.dataset.size='mobile';}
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
 function inputField(obj,k,options={}){
   const wrap=make('label','manager-edit-field'),caption=make('span','manager-muted',labels[k]||k);wrap.append(caption);
   const multi=options.localized||localized(obj[k]),long=['description','cvDescription','summary','intro','mobility'].includes(k);
   const field=make(long?'textarea':'input','manager-input');field.dataset.field=k;
   if(long)field.rows=3;else field.type=k==='email'?'email':'text';
   field.value=multi?(obj[k]?.[lang]||''):(obj[k]??'');
   if(multi)field.dir=lang==='ar'?'rtl':'ltr';
   field.addEventListener('input',()=>{if(multi){if(!obj[k])obj[k]=E.text();obj[k][lang]=field.value;}else obj[k]=field.value;changed();});
   wrap.append(field);return wrap;
 }
 function editFields(obj,keys){const host=make('div','manager-edit-fields');for(const k of keys)host.append(inputField(obj,k,{localized:['title','description','cvDescription','cvTitle','shortName','subtitle'].includes(k)||localized(obj[k])}));return host;}
 function visibilityEditor(r,kind){
   const host=make('div','manager-edit-actions');
   for(const [key,label] of [['website','Show on website'],['cv','Show on CV']]){
    const wrap=make('label','manager-check'),input=make('input');input.type='checkbox';input.checked=show(r,key);
    // Additional information currently has no standalone website section.
    if(kind==='additional'&&key==='website'){input.disabled=true;wrap.title='No website section for additional CV information';}
    input.addEventListener('change',()=>{r.visibility[key]=input.checked;render();});
    wrap.append(input,document.createTextNode(label));host.append(wrap);
   }const hint=make('span','manager-muted','Display only · published JSON remains public');host.append(hint);return host;
 }
 function action(label,fn){const b=make('button','manager-button',label);b.type='button';b.addEventListener('click',fn);return b;}
 function chips(r){const el=make('div','manager-chips');for(const [w,label] of [['website','Website'],['cv','CV']])el.append(make('span','manager-chip'+(show(r,w)?' is-on':''),label+': '+(show(r,w)?'Visible':'Hidden')));return el;}
 function row(r,kind){
  const d=make('details','manager-record'),s=make('summary'),name=make('div','manager-record-title'),record=kind==='projects'?linked(r):r;
  d.dataset.recordId=r.id;const t=make('h3','',title(record));t.dir=lang==='ar'?'rtl':'ltr';name.append(t,make('small','',r.id));
  const chevron=icon('<path d="m6 9 6 6 6-6"/>');chevron.classList.add('manager-chevron');
  s.append(name,chips(r),chevron);const b=make('div','manager-record-body');const keys=kind==='experience'?['title','company','period','description','cvDescription']:kind==='projects'?(r.skillRef?['shortName','subtitle','cvTitle','image']:['shortName','title','subtitle','description','cvDescription','cvTitle','image']):kind==='additional'?['title','description']:['title','description','cvDescription'];
  if(r.skillRef)b.append(make('p','manager-muted','Title and description are inherited from skill: '+r.skillRef));
  b.append(editFields(r,kind==='projects'?keys.filter(k=>k!=='image'):keys));if(kind==='projects'){b.append(mediaEditor(r),blockEditor(()=>r.blocks||[],items=>{r.blocks=items;changed();},'Project content blocks'),action('Preview project',()=>openPreview(r.page?r.page.replace('.html',''):'projects',r.page?null:r.id)));}b.append(visibilityEditor(r,kind));
  const actions=make('div','manager-edit-actions'),idx=data[kind].findIndex(x=>x.id===r.id);
  const up=action('↑ Move up',()=>{E.move(data,kind,r.id,-1);render();}),down=action('↓ Move down',()=>{E.move(data,kind,r.id,1);render();});up.disabled=idx===0;down.disabled=idx===data[kind].length-1;
  const del=action('Delete',()=>{if(!confirm('Delete this record from the local data?'))return;try{E.remove(data,kind,r.id);render();}catch(e){alert(e.message);}});del.classList.add('manager-danger');
  const dup=action('Duplicate',()=>{const copy=E.clone(r);copy.id='record-'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36));if(kind==='projects')copy.page='';data[kind].splice(idx+1,0,copy);render();const found=[...content.querySelectorAll('details')].find(d=>d.querySelector('summary small')?.textContent===copy.id);if(found){found.open=true;found.scrollIntoView({block:'nearest'});}});actions.append(up,down,dup,del);b.append(actions);d.append(s,b);return d;
 }
 function mediaEditor(r){
  const host=make('section','manager-media-editor');
  host.append(make('h3','','Project media'),make('p','manager-muted','Use library items, direct HTTPS media, YouTube, Vimeo or a live demo link. Videos never autoplay.'));
  const layouts=make('div','manager-layout-choices');
  for(const value of V.mediaLayouts){const button=action(({stack:'Stacked',grid:'Grid',carousel:'Carousel'})[value],()=>{r.mediaLayout=value;for(const b of layouts.children)b.setAttribute('aria-pressed',String(b===button));changed();});button.setAttribute('aria-pressed',String((r.mediaLayout||'stack')===value));layouts.append(button);}
  host.append(layouts);
  const list=make('div','manager-list');
  function ensure(){if(r.media===undefined)r.media=E.clone(V.media(r));return r.media;}
  function draw(){
   list.replaceChildren();
   const media=V.media(r);
   media.forEach((m,i)=>{
    const line=make('div','manager-media-row'),type=make('select','manager-select'),src=make('input','manager-input');
    for(const [value,label] of [['photo','Photo'],['svg','Animated SVG'],['video','Video'],['youtube','YouTube'],['vimeo','Vimeo'],['link','Live demo link']]){const o=make('option','',label);o.value=value;type.append(o);}type.value=m.type;type.setAttribute('aria-label','Media type');
    src.value=m.src;src.placeholder='https://… or assets/…';src.setAttribute('aria-label','Media URL');
    const preview=make('div','manager-media-preview');
    function refresh(){preview.replaceChildren();const current=V.media(r)[i];const el=V.node(current);if(el)preview.append(el);else preview.append(make('p','manager-muted','Enter a supported file URL.'));}
    type.addEventListener('change',()=>{ensure()[i].type=type.value;changed();refresh();});
    src.addEventListener('input',()=>{ensure()[i].src=src.value;changed();});
    src.addEventListener('change',refresh);
    const remove=action('Remove',()=>{ensure().splice(i,1);changed();draw();});
    const move=delta=>{const rows=ensure(),j=i+delta;if(j<0||j>=rows.length)return;[rows[i],rows[j]]=[rows[j],rows[i]];changed();draw();};
    const up=action('↑',()=>move(-1)),down=action('↓',()=>move(1));up.disabled=i===0;down.disabled=i===media.length-1;up.setAttribute('aria-label','Move media up');down.setAttribute('aria-label','Move media down');
    const actions=make('div','manager-edit-actions');actions.append(up,down,remove);line.append(type,src,actions);list.append(line,preview);refresh();
   });
   add.disabled=media.length>=8;
  }
  const add=action('+ Add media',()=>{ensure().push({type:'photo',src:''});changed();draw();list.querySelector('.manager-media-row:last-of-type input')?.focus();});
  const library=make('select','manager-select');library.setAttribute('aria-label','Media library');
  const items=V.library(data);const placeholder=make('option','','Choose from library');placeholder.value='';library.append(placeholder);
  items.forEach((m,i)=>{const o=make('option','',m.name);o.value=String(i);library.append(o);});
  library.addEventListener('change',()=>{if(library.value!==''&&V.media(r).length<8){const m=items[Number(library.value)];ensure().push({type:m.type,src:m.src});changed();draw();}library.value='';});
  host.append(list,add,library);draw();return host;
 }
 function mediaLibrary(){
  const p=panel('Media library');
  p.append(make('p','manager-muted','Register reusable public media URLs. Removing a library entry does not remove media already used in a project.'));
  const form=make('form','manager-media-add'),name=make('input','manager-input'),type=make('select','manager-select'),src=make('input','manager-input'),error=make('p','manager-muted');
  name.placeholder='Media name';name.required=true;name.maxLength=100;name.setAttribute('aria-label','Media name');
  src.placeholder='Public HTTPS URL or assets/…';src.required=true;src.maxLength=2000;src.setAttribute('aria-label','Media source');
  for(const [value,label] of [['photo','Photo'],['svg','Animated SVG'],['video','Video file'],['youtube','YouTube'],['vimeo','Vimeo'],['link','Live demo link']]){const o=make('option','',label);o.value=value;type.append(o);}type.setAttribute('aria-label','Media type');
  const add=make('button','primary','Add to library');add.type='submit';form.append(name,type,src,add);
  form.addEventListener('submit',e=>{e.preventDefault();if(!name.value.trim()||!V.source(src.value.trim(),type.value)){error.textContent='Check the name and media URL.';return;}const list=data.settings.mediaLibrary??=[];if(list.length>=100){error.textContent='Library limit reached.';return;}list.push({name:name.value.trim(),type:type.value,src:src.value.trim()});changed();render();});
  p.append(form,error);
  const upload=make('input','manager-input');upload.type='file';upload.accept='image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm';upload.setAttribute('aria-label','Upload media file');
  const uploadButton=action('Upload file',async()=>{
   const file=upload.files?.[0];if(!file)return;
   if(connection!=='connected'||!revision||conflict||busy){error.textContent='Connect and reload before uploading.';return;}
   if(dirty()){error.textContent='Publish or discard pending changes before uploading a file.';return;}
   if((data.settings.mediaLibrary||[]).length>=100){error.textContent='Library limit reached.';return;}
   if(file.size>4*1024*1024||file.size<16||!['image/png','image/jpeg','image/webp','image/gif','video/mp4','video/webm'].includes(file.type)){error.textContent='Choose a supported image or short video under 4 MiB.';return;}
   if(!confirm('Upload '+file.name+' to your public portfolio repository? The file will be public immediately. Its library entry will stay unpublished until you choose Publish.'))return;
   busy=true;message='Uploading media…';status();
   try{
    const result=await P.uploadMedia(revision,file);
    revision=result.revision;
    const list=data.settings.mediaLibrary??=[];
    if(!list.some(m=>m.src===result.path))list.push({name:file.name.slice(0,100),type:result.type,src:result.path});
    message=result.reused?'Existing media reused. Review and publish the library entry.':'File uploaded. Publish to save the library entry.';
   }catch(e){conflict=true;message='Upload not confirmed. '+(e.message||'Request failed')+' Reload before retrying.';}
   finally{busy=false;render();}
  });
  uploadButton.disabled=connection!=='connected'||!revision||conflict;
  const uploadBox=make('div','manager-upload-box');uploadBox.append(make('strong','','Upload from device'),make('p','manager-muted','PNG, JPG, WebP, GIF, MP4, WebM · up to 4 MiB. Files are public once uploaded. SVG files must use trusted existing assets or public URLs.'),upload,uploadButton);p.append(uploadBox);
  const search=make('input','manager-input');search.type='search';search.placeholder='Search media';search.setAttribute('aria-label','Search media');p.append(search);
  const grid=make('div','manager-library-grid');
  V.library(data).forEach((m,i)=>{
   const card=make('article','manager-library-item'),preview=make('div','manager-library-preview'),el=V.node(m);if(el)preview.append(el);
   card.append(preview,make('strong','',m.name),make('small','manager-muted',m.type));
   if(i>=V.builtIn.length)card.append(action('Remove from library',()=>{if(confirm('Remove this library entry? Existing project references will remain.')){data.settings.mediaLibrary.splice(i-V.builtIn.length,1);changed();render();}}));
   else card.append(make('small','manager-muted','Built-in'));
   grid.append(card);
  });search.addEventListener('input',()=>{const q=search.value.trim().toLowerCase();for(const card of grid.children)card.hidden=!card.textContent.toLowerCase().includes(q);});p.append(grid);content.append(p);
 }
 function pagesSettings(){
  const p=panel('Navigation'),nav=V.navigation(data);
  p.append(make('p','manager-muted','Reorder or hide navigation links. Hidden pages remain publicly accessible by their URL.'));
  const set=()=>data.settings.navigation??=E.clone(nav);
  for(const [i,item] of nav.entries()){
   const line=make('div','manager-cv-row'),name=make('label','manager-check'),check=make('input');
   check.type='checkbox';check.checked=item.visible;check.disabled=item.page==='index';
   check.addEventListener('change',()=>{set()[i].visible=check.checked;changed();});
   name.append(check,document.createTextNode(routes.find(r=>r[0]===item.page)?.[1]||(item.page==='index'?'Home':item.page)));
   const buttons=make('div','manager-edit-actions'),move=delta=>{const n=set(),j=i+delta;[n[i],n[j]]=[n[j],n[i]];changed();render();};
   const up=action('↑',()=>move(-1)),down=action('↓',()=>move(1));up.disabled=i===0;down.disabled=i===nav.length-1;up.setAttribute('aria-label','Move page up');down.setAttribute('aria-label','Move page down');buttons.append(up,down);line.append(name,buttons);p.append(line);
  }
  const seo=panel('Page metadata');
  seo.append(make('p','manager-muted','Set title and description in the selected language. Blank values use the existing translations. French metadata also updates the static HTML during Publish. EN and AR metadata update in the browser.'));
  for(const page of Object.keys(V.presets)){
   const section=make('details','manager-record'),summary=make('summary','',page==='index'?'Home':page.toUpperCase()),body=make('div','manager-record-body');
   for(const [key,max] of [['title',120],['description',320]]){
    const label=make('label','manager-edit-field'),field=make(key==='description'?'textarea':'input','manager-input');
    label.append(make('span','manager-muted',key==='title'?'Page title':'Search description'));
    field.maxLength=max;field.value=data.settings.seo?.[page]?.[key]?.[lang]||'';field.placeholder=catalogs[lang]?.[page+'.'+key]||'Default';field.dir=lang==='ar'?'rtl':'ltr';
    field.addEventListener('input',()=>{const s=data.settings.seo??={};const obj=s[page]??={};const values=obj[key]??={};values[lang]=field.value;changed();});
    label.append(field);body.append(label);
   }
   section.append(summary,body);seo.append(section);
  }
  content.append(p,seo);
 }
 function orderEditor(items,labels,onChange,{visibility=false}={}){
  const list=make('div','manager-list');
  function draw(){
   list.replaceChildren();
   items.forEach((item,i)=>{
    const line=make('div','manager-cv-row'),id=visibility?item.id:item,name=make('label','manager-check');
    if(visibility){const box=make('input');box.type='checkbox';box.checked=item.visible;box.addEventListener('change',()=>{item.visible=box.checked;onChange(items);});name.append(box);}
    name.append(document.createTextNode(labels[id]||id));
    const buttons=make('div','manager-edit-actions');
    const move=delta=>{const j=i+delta;if(j<0||j>=items.length)return;[items[i],items[j]]=[items[j],items[i]];onChange(items);draw();};
    const up=action('↑',()=>move(-1)),down=action('↓',()=>move(1));up.disabled=i===0;down.disabled=i===items.length-1;up.setAttribute('aria-label','Move '+id+' up');down.setAttribute('aria-label','Move '+id+' down');buttons.append(up,down);line.append(name,buttons);list.append(line);
   });
  }draw();return list;
 }
 function blockEditor(read,write,heading='Custom blocks'){
  const host=make('section','manager-block-editor'),list=make('div','manager-list'),picker=make('select','manager-select');
  const names={text:'Text section',media:'Media',button:'Action button',animation:'Animated illustration'};
  host.append(make('h3','',heading),make('p','manager-muted','Add sections below the existing content. Text follows the selected FR / EN / AR language.'));
  picker.setAttribute('aria-label','Block type');for(const type of V.blockTypes){const o=make('option','',names[type]);o.value=type;picker.append(o);}
  const add=action('Add block',()=>{const rows=read().slice();if(rows.length>=20)return;rows.push(V.newBlock(picker.value,'block-'+crypto.randomUUID()));write(rows);draw();list.lastElementChild.open=true;});
  function draw(){
   list.replaceChildren();const rows=read();add.disabled=rows.length>=20;
   rows.forEach((block,i)=>{
    const card=make('details','manager-record'),summary=make('summary','',names[block.type]+(block.title[lang]?' · '+block.title[lang]:'')),body=make('div','manager-record-body');
    function commit(){write(rows);}
    function field(label,value,fn,multi=false){const wrap=make('label','manager-edit-field'),input=make(multi?'textarea':'input','manager-input');wrap.append(make('span','manager-muted',label));input.value=value;input.maxLength=multi?4000:2000;input.dir=lang==='ar'?'rtl':'ltr';input.addEventListener('input',()=>{fn(input.value);commit();});wrap.append(input);body.append(wrap);return input;}
    function select(label,values,value,fn){const wrap=make('label','manager-edit-field'),input=make('select','manager-select');wrap.append(make('span','manager-muted',label));for(const [key,name] of values){const option=make('option','',name);option.value=key;input.append(option);}input.value=value;input.addEventListener('change',()=>{fn(input.value);commit();});wrap.append(input);body.append(wrap);}
    const visible=make('label','manager-check'),check=make('input');check.type='checkbox';check.checked=block.visible;check.addEventListener('change',()=>{block.visible=check.checked;commit();});visible.append(check,document.createTextNode('Show on website'));body.append(visible);
    field(block.type==='button'?'Button label':'Heading (optional)',block.title[lang],v=>{block.title[lang]=v;summary.textContent=names[block.type]+(v?' · '+v:'');});
    if(block.type==='text')field('Text',block.text[lang],v=>block.text[lang]=v,true);
    if(block.type==='button')field('HTTPS destination',block.url,v=>block.url=v);
    if(block.type==='media'){
     select('Media type',V.types.map(x=>[x,x]),block.media.type,v=>block.media.type=v);
     const url=field('Media URL',block.media.src,v=>block.media.src=v);
     const items=V.library(data);select('Choose library item',[['','Choose…'],...items.map((m,j)=>[String(j),m.name])],'',v=>{if(v!==''){const m=items[Number(v)];block.media={type:m.type,src:m.src};commit();draw();list.children[i].open=true;}});
    }
    if(block.type==='animation'){
     const preview=make('div','manager-motion-preview'),refresh=()=>{preview.replaceChildren();const n=V.animationNode(block.animation);if(n)preview.append(n);};
     select('Animation style',V.animationKinds.map(x=>[x,x]),block.animation.kind,v=>{block.animation.kind=v;refresh();});
     select('Accent color',Object.keys(V.animationColors).map(x=>[x,x]),block.animation.color,v=>{block.animation.color=v;refresh();});
     const speed=make('label','manager-edit-field'),range=make('input'),caption=make('span','manager-muted','Cycle duration: '+block.animation.speed+' s');range.type='range';range.min='2';range.max='20';range.step='1';range.value=block.animation.speed;range.addEventListener('input',()=>{block.animation.speed=Number(range.value);caption.textContent='Cycle duration: '+range.value+' s';commit();refresh();});speed.append(caption,range);body.append(speed,preview);refresh();
    }
    const actions=make('div','manager-edit-actions'),move=delta=>{const j=i+delta;if(j<0||j>=rows.length)return;[rows[i],rows[j]]=[rows[j],rows[i]];commit();draw();list.children[j].open=true;};
    const up=action('↑ Move up',()=>move(-1)),down=action('↓ Move down',()=>move(1));up.disabled=i===0;down.disabled=i===rows.length-1;
    actions.append(up,down,action('Remove',()=>{if(!confirm('Remove this block from the draft?'))return;rows.splice(i,1);commit();draw();}));body.append(actions);card.append(summary,body);list.append(card);
   });
  }
  const controls=make('div','manager-edit-actions');controls.append(picker,add);host.append(controls,list);draw();return host;
 }
 function builder(){
  const p=panel('Portfolio templates');
  p.append(make('p','manager-muted','Apply a coordinated visual preset. Your profile, projects, media and translations are preserved. Review your draft before publishing.'));
  const names={professional:'Professional',creative:'Creative',photographer:'Photographer',video:'Video editor',developer:'Developer',minimal:'Minimal'};
  const descriptions={professional:'Split hero · structured experience',creative:'Editorial type · featured projects',photographer:'Image gallery · monochrome',video:'Showcase · warm accent',developer:'Technical type · project grid',minimal:'Centered hero · compact content'};
  const grid=make('div','manager-template-grid');
  for(const [key,t] of Object.entries(V.templates)){
   const card=make('article','manager-template-card'),thumb=make('div','manager-template-thumb');
   thumb.dataset.template=key;thumb.append(make('span','template-mini-nav'),make('span','template-mini-title'),make('span','template-mini-line'),make('span','template-mini-button'),make('span','template-mini-image'));
   card.append(thumb,make('h3','',names[key]),make('p','manager-muted',descriptions[key]),action('Use '+names[key],()=>{
    if(!confirm('Apply '+names[key]+' design and homepage sections to your draft? Existing content will remain.'))return;
    V.applyTemplate(data,key);changed();render();
   }));grid.append(card);
  }
  p.append(grid);
  const sections=panel('Homepage sections');
  sections.append(make('p','manager-muted','Your hero stays at the top. Choose which sections appear beneath it and arrange them in your preferred order.'));
  const names2={about:'About',projects:'Selected projects',skills:'Skills',experience:'Experience',contact:'Contact'};
  const sectionList=make('div','manager-list'),available=make('div','manager-edit-actions');
  function drawHomeSections(){
   sectionList.replaceChildren(orderEditor(E.clone(V.home(data)),names2,items=>{data.settings.homeSections=E.clone(items);changed();},{visibility:true}));
   available.replaceChildren(...V.availableHome(data).map(id=>action('+ '+names2[id],()=>{if(V.addHome(data,id)){changed();drawHomeSections();}})));
   if(!V.home(data).length)sectionList.append(make('p','manager-muted','No optional homepage sections added.'));
   for(const row of V.home(data))sectionList.append(action('Remove '+names2[row.id],()=>{if(confirm('Remove this section from Home? Its original content will remain.')){V.removeHome(data,row.id);changed();drawHomeSections();}}));
  }
  drawHomeSections();sections.append(sectionList,make('h3','','Add section'),available,action('Preview homepage',()=>openPreview('index')));
  const blocks=panel('Custom page blocks');for(const page of V.blockPages){const details=make('details','manager-record'),summary=make('summary','',page==='index'?'Home':page.toUpperCase());const editor=blockEditor(()=>data.settings.blocks?.[page]||[],items=>{(data.settings.blocks??={})[page]=items;changed();},'Page content');details.append(summary,editor,action('Preview page',()=>openPreview(page)));blocks.append(details);}content.append(p,sections,blocks);
 }
 function appearance(){
  const brand=panel('Site theme'),settings=V.brand(data),themes=make('div','manager-layout-choices'),fonts=make('div','manager-layout-choices');
  const colors={graphite:'#649bff',emerald:'#6ee7b7',violet:'#c4b5fd',amber:'#fcd34d',rose:'#fda4af',mono:'#e2e8f0'};
  function choose(key,value,group,button){data.settings.brand={...V.brand(data),[key]:value};for(const x of group.children)x.setAttribute('aria-pressed',String(x===button));changed();}
  for(const value of V.themes){const button=action(value[0].toUpperCase()+value.slice(1),()=>choose('theme',value,themes,button));const dot=make('span','manager-palette-dot');dot.style.background=colors[value];button.prepend(dot);button.setAttribute('aria-pressed',String(settings.theme===value));themes.append(button);}
  for(const value of V.fonts){const button=action(({sans:'Modern sans',serif:'Editorial serif',mono:'Technical mono'})[value],()=>choose('font',value,fonts,button));button.setAttribute('aria-pressed',String(settings.font===value));fonts.append(button);}
  brand.append(make('p','manager-muted','Palette'),themes,make('p','manager-muted','Typography'),fonts,action('Preview theme',()=>openPreview('index')));content.append(brand);
  const p=panel('Page designs');
  p.append(make('p','manager-muted','Choose a layout per page. Existing content and translations stay unchanged.'));
  const names={index:'Home',experience:'Experience',skills:'Skills',education:'Education',projects:'Projects',contact:'Contact',cv:'CV',cnc:'CNC detail',n8n:'n8n detail'};
  for(const [page,presets] of Object.entries(V.presets)){
   const section=make('details','manager-record'),summary=make('summary'),title=make('div','manager-record-title'),current=V.config(data,page);
   title.append(make('h3','',names[page]),make('small','',current.layout));summary.append(title,icon('<path d="m6 9 6 6 6-6"/>'));
   const body=make('div','manager-record-body'),choices=make('div','manager-layout-choices');
   const write=patch=>{data.settings.presentation??={};data.settings.presentation[page]={...V.config(data,page),...patch};if(data.settings.presentation[page].background===undefined)delete data.settings.presentation[page].background;changed();};
   for(const name of presets){
    const b=action(name[0].toUpperCase()+name.slice(1),()=>{write({layout:name});title.querySelector('small').textContent=name;for(const x of choices.children)x.setAttribute('aria-pressed',String(x===b));});b.setAttribute('aria-pressed',String(name===current.layout));choices.append(b);
   }
   body.append(choices);
   if(page!=='cv'){
    const label=make('label','manager-edit-field'),input=make('input','manager-input');label.append(make('span','manager-muted','Background photo'));input.placeholder='HTTPS image URL or assets/images/…';input.value=current.background??(page==='index'?'assets/images/workshop.webp':'');
    input.addEventListener('input',()=>write({background:input.value}));label.append(input);
    const actions=make('div','manager-edit-actions');const photos=make('select','manager-select');photos.setAttribute('aria-label','Background media');const option=make('option','','Choose photo from library');option.value='';photos.append(option);for(const m of V.library(data).filter(x=>x.type==='photo')){const o=make('option','',m.name);o.value=m.src;photos.append(o);}photos.addEventListener('change',()=>{if(photos.value){input.value=photos.value;write({background:input.value});}photos.value='';});actions.append(photos,action('No photo',()=>{input.value='';write({background:''});}));body.append(label,actions);
   }
   body.append(action('Preview page',()=>openPreview(page)));section.append(summary,body);p.append(section);
  }
  content.append(p);
 }
 function updateLanguage(){
  for(const b of document.querySelectorAll('[data-lang]'))b.setAttribute('aria-pressed',String(b.dataset.lang===lang));
  document.getElementById('open-website').href='../index.html?lang='+lang;
  document.getElementById('open-cv').href='../cv.html?lang='+lang;
 }
 function goTo(target,id,field,language){
  if(T.langs.includes(language))lang=language;
  if(route!==target){query='';filter='all';canvasHistory.clear();if(route==='canvas'&&dialog.open){resumeCanvas=false;dialog.close();}route=target;window.history.pushState(null,'','#'+target);}
  else{query='';filter='all';}
  render();
  const record=id?[...content.querySelectorAll('[data-record-id]')].find(x=>x.dataset.recordId===id):null;
  if(record)record.open=true;
  const root=record||content,control=field?[...root.querySelectorAll('[data-field]')].find(x=>x.dataset.field===field):null;
  (control||record||content).scrollIntoView({block:'nearest'});
  control?.focus();
 }
 function validationTarget(issue){
  const parts=issue.split(':')[0].split(' / '),group=parts[0].toLowerCase();
  if(T.langs.includes(group))return {route:'translations',language:group,translationKey:parts[1]||''};
  if(group==='profile'||group==='languages')return {route:group,field:parts[1]==='display phone'?'phoneDisplay':parts[1]};
  if(collections.includes(group))return {route:group,id:parts[1],field:({'CV description':'cvDescription','short name':'shortName'})[parts[2]]||parts[2]};
  if(group==='page builder')return {route:'builder'};
  if(group==='cv')return {route:'cv'};
  if(['appearance','media library','pages','seo'].includes(group))return {route:({'appearance':'appearance','media library':'media','pages':'pages','seo':'pages'})[group]};
  return {route:/^(fr|en|ar)$/.test(group)?'translations':'overview'};
 }
 function searchPage(){
  const p=panel('Search workspace'),input=make('input','manager-input'),results=make('div','manager-list');
  input.type='search';input.placeholder='Search any content, page or media';input.setAttribute('aria-label','Search workspace');
  function draw(){
   results.replaceChildren();const q=input.value.trim().toLocaleLowerCase();if(!q){results.append(make('p','manager-muted','Search across all three languages.'));return;}
   const matches=[];
   for(const r of routes)if(r[1].toLowerCase().includes(q))matches.push({label:r[1],detail:'Workspace page',go:()=>goTo(r[0])});
   for(const [key,value] of Object.entries(data.profile))if(JSON.stringify(value).toLocaleLowerCase().includes(q))matches.push({label:labels[key]||key,detail:'Profile',go:()=>goTo('profile',null,key)});
   for(const k of collections)for(const r of data[k])if(JSON.stringify(k==='projects'?linked(r):r).toLocaleLowerCase().includes(q))matches.push({label:title(k==='projects'?linked(r):r),detail:k,go:()=>goTo(k,r.id)});
   for(const m of V.library(data))if((m.name+' '+m.src).toLocaleLowerCase().includes(q))matches.push({label:m.name,detail:'Media library',go:()=>goTo('media')});
   for(const entry of T.entries(data,catalogs))if(entry.kind==='interface'&&[entry.label,...T.langs.map(l=>entry.get(l))].some(v=>String(v).toLocaleLowerCase().includes(q)))matches.push({label:entry.label,detail:'Website translation',go:()=>{translationFilters.scope='interface';translationFilters.group='all';translationFilters.status='all';translationFilters.query=entry.label;goTo('translations');}});
   for(const m of matches.slice(0,60)){const row=make('div','manager-search-result');row.append(make('strong','',m.label),make('small','manager-muted',m.detail),action('Open',m.go));results.append(row);}
   if(!matches.length)results.append(make('p','manager-empty','No matching results.'));
   else if(matches.length>60)results.append(make('p','manager-muted','Showing the first 60 results. Refine your search.'));
  }
  input.addEventListener('input',draw);p.append(input,results);content.append(p);draw();input.focus();
 }
 function validationPanel(){
  const list=errors(),p=panel('Portfolio health');
  const coverage=T.coverage(T.entries(data,catalogs));
  p.append(make('p','manager-muted',T.langs.map(l=>l.toUpperCase()+': '+coverage[l].complete+'/'+coverage[l].total).join(' · ')));
  if(!list.length){p.append(make('p','','Ready to publish.'));return p;}
  p.append(make('p','manager-muted',list.length+' issue(s) to review.'));
  for(const issue of list.slice(0,30)){const target=validationTarget(issue),row=make('div','manager-cv-row');row.append(make('span','',issue),action('Review',()=>{if(target.translationKey!==undefined){translationFilters.scope='interface';translationFilters.group='all';translationFilters.status='missing';translationFilters.query=target.translationKey;}goTo(target.route,target.id,target.field,target.language);}));p.append(row);}
  if(list.length>30)p.append(make('p','manager-muted','Resolve the first issues to reveal the remaining ones.'));
  return p;
 }
 function overview(){
  const hero=make('section','studio-welcome'),identity=make('div','studio-identity'),avatar=make('span','studio-avatar',((local(data.profile.firstName)||'W')[0]+(local(data.profile.lastName)||'B')[0]).toUpperCase());
  const person=make('div');person.append(make('p','manager-caption','YOUR PORTFOLIO'),make('h2','',local(data.profile.firstName)+' '+local(data.profile.lastName)),make('p','manager-muted',local(data.profile.role)));identity.append(avatar,person);
  const shortcuts=make('div','manager-edit-actions');shortcuts.append(action('Edit profile',()=>goTo('profile')),action('Open studio',()=>openPreview('index',null,true)));hero.append(identity,shortcuts);content.append(hero);
  const metrics=make('div','manager-metrics');for(const k of ['experience','skills','education','projects']){
   const a=make('a','manager-metric');a.href='#'+k;a.append(make('span','manager-muted',routes.find(r=>r[0]===k)[1]),make('strong','',String(data[k].length)),make('span','manager-muted',data[k].filter(r=>show(r,'website')).length+' on website'));metrics.append(a);
  }
  const grid=make('div','manager-overview-grid'),p=panel('Create & edit'),q=panel('Website & CV');
  function shortcut(host,heading,description,target){
   const a=make('a','studio-shortcut');a.href='#'+target;const copy=make('span');copy.append(make('strong','',heading),make('small','',description));a.append(copy,icon('<path d="m9 6 6 6-6 6"/>'));host.append(a);
  }
  shortcut(p,'Projects','Showcase work and media','projects');shortcut(p,'Page builder','Templates and content blocks','builder');shortcut(p,'Appearance','Layouts, backgrounds and styles','appearance');shortcut(p,'Media library','Reusable images and videos','media');
  shortcut(q,'CV Manager','Choose sections and content','cv');shortcut(q,'Translations','Edit French, English and Arabic','translations');shortcut(q,'Pages & SEO','Navigation and page metadata','pages');shortcut(q,'Version history','Review or restore content','history');
  grid.append(p,q);content.append(metrics,grid,validationPanel());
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
  search.addEventListener('input',()=>{query=search.value;draw();});sel.addEventListener('change',()=>{filter=sel.value;draw();});const add=action('+ Add record',()=>{const id='record-'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36));E.add(data,k,id);query='';filter='all';render();const found=[...content.querySelectorAll('details')].find(d=>d.querySelector('summary small')?.textContent===id);if(found){found.open=true;found.scrollIntoView({block:'nearest'});found.querySelector('input,textarea')?.focus();}});bar.append(search,sel,count,add);p.append(bar,list);content.append(p);draw();
 }
 function translations(){
  const p=panel('Translation Manager'),rows=T.entries(data,catalogs),bar=make('div','manager-filter');
  p.append(make('p','manager-muted','Edit all three languages together. Content fields also update the Smart Editor. Interface text uses the shared locale catalogs.'));
  const stats=make('div','manager-translation-stats');
  function refreshStats(){
   const cov=T.coverage(rows);stats.replaceChildren(...T.langs.map(l=>{const box=make('div','manager-metric');box.append(make('span','manager-muted',l.toUpperCase()),make('strong','',cov[l].complete+' / '+cov[l].total));return box;}));
  }
  function select(label,key,options){
   const s=make('select','manager-select');s.setAttribute('aria-label',label);
   for(const [v,t] of options){const o=make('option','',t);o.value=v;s.append(o);}s.value=translationFilters[key];
   s.addEventListener('change',()=>{translationFilters[key]=s.value;if(key==='scope'){translationFilters.group='all';rebuildGroups();}draw();});return s;
  }
  const search=make('input','manager-input');search.type='search';search.placeholder='Search text or field';search.setAttribute('aria-label','Search translations');search.value=translationFilters.query;
  search.addEventListener('input',()=>{translationFilters.query=search.value;draw();});
  const scope=select('Translation type','scope',[['all','All translations'],['content','Content'],['interface','Website interface']]);
  const group=select('Section','group',[['all','All sections']]);
  function rebuildGroups(){
   const names=[...new Set(rows.filter(r=>translationFilters.scope==='all'||r.kind===translationFilters.scope).map(r=>r.group))].sort();
   group.replaceChildren();for(const name of ['all',...names]){const o=make('option','',name==='all'?'All sections':name);o.value=name;group.append(o);}group.value=translationFilters.group;
  }
  const state=select('Translation status','status',[['all','All statuses'],['missing','Missing translation'],['complete','Complete'],['optional','Optional / unused']]);
  const count=make('span','manager-muted'),list=make('div','manager-translation-list');
  let limit=25;
  function row(entry){
   const card=make('article','manager-translation-record'),head=make('div','manager-translation-head'),title=make('div');
   const parts=entry.id.split('/'),record=entry.kind==='content'&&collections.includes(parts[0])?data[parts[0]].find(r=>r.id===parts[1]):null;
   title.append(make('h3','',labels[entry.label]||entry.label),make('p','manager-muted',record?(local(record.title)||local(record.shortName)||parts[0]):entry.kind==='content'?parts[0]:entry.group));
   const badge=make('span','manager-chip');head.append(title,badge);
   const columns=make('div','manager-translation-grid');
   function update(){const missing=T.missing(entry);badge.textContent=missing.length?'Missing '+missing.map(l=>l.toUpperCase()).join(', '):T.active(entry)?'Complete':'Optional';badge.classList.toggle('is-on',T.active(entry)&&!missing.length);}
   for(const l of T.langs){
    const label=make('label','manager-edit-field'),field=make('textarea','manager-input');
    label.append(make('span','manager-muted',l.toUpperCase()));field.rows=3;field.dir=l==='ar'?'rtl':'ltr';field.lang=l;field.value=entry.get(l);field.placeholder=entry.optional?'Optional':'Translation required';
    field.addEventListener('input',()=>{entry.set(l,field.value);changed();update();refreshStats();});
    label.append(field);columns.append(label);
   }
   card.append(head,columns);update();return card;
  }
  function draw(){
   const matching=T.filter(rows,translationFilters);count.textContent=matching.length+' fields';list.replaceChildren();
   const groups=new Map();
   for(const entry of matching.slice(0,limit)){if(!groups.has(entry.group))groups.set(entry.group,[]);groups.get(entry.group).push(entry);}
   for(const [name,entries] of groups){const section=make('details','manager-record manager-translation-section'),summary=make('summary','',name+' · '+entries.length);section.open=translationFilters.group!=='all'||translationFilters.status==='missing';section.append(summary,...entries.map(row));list.append(section);}
   if(!matching.length)list.append(make('p','manager-empty','No matching translations.'));
   if(matching.length>limit)list.append(action('Show more ('+(matching.length-limit)+')',()=>{limit+=25;draw();}));
  }
  rebuildGroups();bar.append(search,scope,group,state,count);p.append(stats,bar,list);content.append(p);refreshStats();draw();
 }
 function cv(){
  const p=panel('CV builder');const order=panel('CV section order');order.append(orderEditor(E.clone(V.cvOrder(data)),{profile:'Profile',skills:'Skills',experience:'Experience',education:'Education, languages & additional',projects:'Projects'},items=>{data.settings.cvOrder=E.clone(items);changed();}));content.append(order);p.append(make('p','manager-muted','Choose what belongs on your CV. Edit the source record once; the website and CV share the same content.'));
  const controls=make('div','manager-edit-actions'),link=make('a','manager-link','Open published CV ↗');link.href='../cv.html?lang='+lang;
  controls.append(action('Preview draft CV',()=>openPreview('cv')),link);p.append(controls);
  for(const k of collections){
   const section=make('details','manager-record'),summary=make('summary'),name=make('div','manager-record-title');
   const updateCount=()=>name.querySelector('small').textContent=data[k].filter(r=>show(r,'cv')).length+' / '+data[k].length+' included';
   name.append(make('h3','',routes.find(r=>r[0]===k)[1]),make('small',''));updateCount();summary.append(name,icon('<path d="m6 9 6 6 6-6"/>'));
   const list=make('div','manager-record-body');
   for(const r of data[k]){
    const line=make('div','manager-cv-row'),label=make('label','manager-check'),toggle=make('input');toggle.type='checkbox';toggle.checked=show(r,'cv');
    toggle.addEventListener('change',()=>{r.visibility.cv=toggle.checked;updateCount();changed();});
    label.append(toggle,document.createTextNode(title(k==='projects'?linked(r):r)));line.append(label,action('Edit',()=>{location.hash=k;setTimeout(()=>{const found=[...content.querySelectorAll('details')].find(x=>x.querySelector('summary small')?.textContent===r.id);if(found){found.open=true;found.scrollIntoView({block:'nearest'});}},0);}));list.append(line);
   }
   section.append(summary,list);p.append(section);
  }
  const l=make('label','manager-check'),check=make('input');check.type='checkbox';check.checked=show(data.languages,'cv');check.addEventListener('change',()=>{data.languages.visibility.cv=check.checked;changed();});l.append(check,document.createTextNode('Include languages'));p.append(l,action('CV design',()=>{location.hash='appearance';}));content.append(p);
 }
 function history(){
  const p=panel('Version history'),list=make('div','manager-list'),detail=make('div','manager-history-detail');
  p.append(make('p','manager-muted','Recent content commits on v2. Restoring creates a new content commit and regenerates affected French metadata. Code and Git history are preserved.'));
  content.append(p);p.append(list);
  if(connection!=='connected'||!revision){list.append(make('p','manager-empty','Connect through the protected Admin service to access history.'));return;}
  const openedRevision=revision;
  const valid=()=>p.isConnected&&route==='history'&&revision===openedRevision&&!busy;
  let selection=0,selectedRow=null;
  async function inspect(entry,item){
   if(selectedRow===item){selection++;detail.remove();detail.replaceChildren();item.classList.remove('is-selected');item.querySelector('button').setAttribute('aria-expanded','false');selectedRow=null;return;}
   if(selectedRow){selectedRow.classList.remove('is-selected');selectedRow.querySelector('button').setAttribute('aria-expanded','false');}
   selectedRow=item;item.classList.add('is-selected');item.querySelector('button').setAttribute('aria-expanded','true');item.after(detail);
   const request=++selection;detail.replaceChildren(make('p','manager-muted','Loading selected version…'));
   try{
    const v=await P.version(entry.revision);if(!valid()||request!==selection)return;
    detail.replaceChildren(make('h2','','Compare with current content'),make('p','manager-muted',v.revision.slice(0,12)+' · '+entry.message));
    if(v.baseRevision!==revision){detail.append(make('p','manager-empty','The branch has changed. Reload before restoring.'));return;}
    if(!v.compatible){detail.append(make('p','manager-empty','This older version is incompatible with the current data structure. Restore is disabled.'));for(const issue of v.issues.slice(0,8))detail.append(make('p','manager-muted',String(issue)));return;}
    const old=P.files(v.data,v.catalogs),changes=H.compare(P.files(original,originalCatalogs),old);
    detail.append(make('p','manager-muted',changes.length+' changed fields / records'));
    const actions=make('div','manager-edit-actions');
    actions.append(action('Preview version',()=>{if(!valid())return;previewFiles=old;previewProject=null;pageSelect.value='index';langSelect.value=lang;dialog.showModal();previewNavigate();}));
    const restore=action('Restore version',async()=>{
     if(!valid()||conflict||!changes.length)return;
     if(dirty()){alert('Publish or discard your local changes before restoring.');return;}
     if(!confirm('Restore content from '+v.revision.slice(0,7)+'? A new commit will be created on v2.'))return;
     busy=true;message='Restoring…';status();
     try{const result=await P.rollback(revision,v.revision);revision=result.revision;original=E.clone(v.data);originalCatalogs=E.clone(v.catalogs);data=E.clone(original);catalogs=E.clone(originalCatalogs);message=result.changed.length?'Restored in commit '+revision.slice(0,7)+' · Site deployment may take time.':'Content already matches.';}
     catch(e){conflict=true;message='Restore not confirmed. '+(e.message||'Request failed')+' Reload before retrying.';}
     finally{busy=false;render();}
    });
    restore.disabled=conflict||dirty()||!changes.length;actions.append(restore);detail.append(actions);
    if(!changes.length)detail.append(make('p','manager-muted','This version already matches your current content.'));
    else if(dirty())detail.append(make('p','manager-muted','Publish or discard your pending changes before restoring.'));
    else if(conflict)detail.append(make('p','manager-muted','Reload before restoring.'));
    const values=v=>v===undefined?'—':typeof v==='string'?v:JSON.stringify(v,null,2);
    let limit=20;const diff=make('div','manager-list');
    function drawDiff(){
     diff.replaceChildren();
     for(const c of changes.slice(0,limit)){
      const item=make('article','manager-translation-record');item.append(make('h3','',c.path));
      const grid=make('div','manager-history-diff');
      for(const [label,value] of [['Current',c.before],['Selected version',c.after]]){const box=make('div');box.append(make('p','manager-muted',label),make('pre','manager-history-value',values(value)));grid.append(box);}
      item.append(grid);diff.append(item);
     }
     if(changes.length>limit)diff.append(action('Show more',()=>{limit+=20;drawDiff();}));
    }
    detail.append(diff);drawDiff();
   }catch(e){if(valid()&&request===selection)detail.replaceChildren(make('p','manager-empty',e.message||'Unable to read version'));}
  }
  list.append(make('p','manager-muted','Loading history…'));
  P.history().then(result=>{
   if(!valid())return;list.replaceChildren();
   if(result.revision!==revision){list.append(make('p','manager-empty','The branch has changed. Reload before browsing history.'));return;}
   for(const entry of result.entries){
    const item=make('div','manager-history-row'),info=make('div','manager-record-title');
    info.append(make('h3','',entry.message||'Content update'),make('small','',entry.revision.slice(0,7)+' · '+(entry.date?new Date(entry.date).toLocaleString():'Unknown date')),make('p','manager-muted',entry.paths.join(' · ')));
    const button=action('Compare',()=>inspect(entry,item));button.setAttribute('aria-expanded','false');
    if(entry.revision===result.revision)info.append(make('span','manager-chip is-on','Current version'));
    else if(entry===result.entries[0])info.append(make('span','manager-chip','Latest listed content version'));
    item.append(info,button);list.append(item);
   }
   if(!result.entries.length)list.append(make('p','manager-empty','No content versions found.'));
  }).catch(e=>{if(valid())list.replaceChildren(make('p','manager-empty',e.message||'Unable to load history'));});
 }

 function canvasSnapshot(){return {data:E.clone(data),catalogs:E.clone(catalogs)};}
 function canvasHistoryStatus(){undoCanvas.disabled=busy||!canvasHistory.canUndo;redoCanvas.disabled=busy||!canvasHistory.canRedo;}
 function canvasChange(fn,redraw=true){
  if(busy||!data)return;
  const before=canvasSnapshot();fn();canvasHistory.record(before,canvasSnapshot());changed();if(redraw)renderCanvas();canvasHistoryStatus();
 }
 function applyCanvasHistory(direction){
  if(busy||route!=='canvas'||!data)return;
  const next=canvasHistory[direction](canvasSnapshot());if(!next)return;
  data=next.data;catalogs=next.catalogs;changed();renderCanvas();
 }
 undoCanvas.addEventListener('click',()=>applyCanvasHistory('undo'));redoCanvas.addEventListener('click',()=>applyCanvasHistory('redo'));
 function layoutArtboard(){
  if(route!=='canvas'||!studioOpen()){for(const el of [artboard,frame]){el.style.width='';el.style.height='';}frame.style.transform='';frame.style.zoom='';return;}
  const [width,height]=({desktop:[1440,900],tablet:[768,1024],mobile:[390,844]})[sizeSelect.value]||[1440,900];
  const pad=innerWidth<=650?16:36,available=Math.max(1,board.clientWidth-pad);
  const scale=Math.min(1,available/width)*canvasZoom/100;
  artboard.style.width=(width*scale)+'px';artboard.style.height=(height*scale)+'px';
  frame.style.width=width+'px';frame.style.height=height+'px';frame.style.transform='scale('+scale+')';frame.style.zoom='';
  const label=document.getElementById('canvas-zoom');label.textContent=canvasZoom===100?'Fit '+Math.round(scale*100)+'%':Math.round(scale*100)+'%';label.title='Fit artboard';
 }
 const boardObserver=typeof ResizeObserver==='function'?new ResizeObserver(()=>layoutArtboard()):null;boardObserver?.observe(board);
 window.addEventListener('resize',layoutArtboard);
 function changeZoom(delta){canvasZoom=Math.max(50,Math.min(200,canvasZoom+delta));layoutArtboard();}
 document.getElementById('canvas-zoom').addEventListener('click',()=>{canvasZoom=100;layoutArtboard();});
 function setCanvasPanel(panel){
  canvasPanel=panel;delete document.body.dataset.canvasSidebar;document.getElementById('canvas-sidebar-toggle').setAttribute('aria-pressed','false');
  explorer.hidden=panel==='content';sections.open=panel==='content';
  for(const btn of rail.querySelectorAll('[aria-pressed]'))btn.setAttribute('aria-pressed',String(btn.dataset.tool===panel));
 }
 rail.querySelectorAll('[data-tool]').forEach(button=>button.addEventListener('click',()=>{
  if(busy||!data)return;
  if(button.dataset.tool==='insert'){setCanvasPanel('pages');if(!addSectionButton.hidden){insertMenu.hidden=false;addSectionButton.setAttribute('aria-expanded','true');insertMenu.querySelector('button')?.focus();}return;}
  setCanvasPanel(button.dataset.tool);
 }));
 document.getElementById('canvas-sidebar-toggle').addEventListener('click',()=>{const collapsed=document.body.dataset.canvasSidebar==='collapsed';if(collapsed)delete document.body.dataset.canvasSidebar;else document.body.dataset.canvasSidebar='collapsed';document.getElementById('canvas-sidebar-toggle').setAttribute('aria-pressed',String(!collapsed));});
 document.getElementById('canvas-zoom-out').addEventListener('click',()=>changeZoom(-10));document.getElementById('canvas-zoom-in').addEventListener('click',()=>changeZoom(10));
 function clearCanvasHighlight(){if(highlighted){highlighted.el.style.outline=highlighted.outline;highlighted.el.style.outlineOffset=highlighted.offset;highlighted=null;}}
 function canvasRows(){return C.layers(data,canvasPage,V);}
 function highlightCanvas(scroll=false){
  clearCanvasHighlight();if(!studioOpen()||route!=='canvas'||!data)return;
  try{const doc=frame.contentDocument;if(doc?.documentElement.dataset.page!==canvasPage||doc.documentElement.dataset.preview!=='true')return;
   const row=canvasRows().find(x=>x.id===canvasLayer);if(!row?.selector)return;const el=doc.querySelector(row.selector);if(!el||el.hidden)return;
   highlighted={el,outline:el.style.outline,offset:el.style.outlineOffset};el.style.outline='2px solid #7867ed';el.style.outlineOffset='-2px';if(scroll)el.scrollIntoView({block:'nearest',behavior:'auto'});
  }catch{}
 }
 frame.addEventListener('load',()=>{
  if(!studioOpen()||route!=='canvas')return;
  try{
   const doc=frame.contentDocument;if(!doc||doc.documentElement.dataset.preview!=='true'||doc.documentElement.dataset.page!==canvasPage)return;
   if(canvasDoc!==doc){canvasDoc=doc;doc.documentElement.dataset.canvasReady='true';doc.addEventListener('click',event=>{
    if(!studioOpen()||route!=='canvas'||canvasDoc!==doc||doc!==frame.contentDocument||busy)return;
    const matches=canvasRows().filter(row=>row.selector&&event.target.closest?.(row.selector)).sort((a,b)=>Number(b.kind==='block'||!!b.parent)-Number(a.kind==='block'||!!a.parent));
    if(matches.length){event.preventDefault();event.stopImmediatePropagation();canvasLayer=matches[0].id;renderCanvas();highlightCanvas();return;}
    if(event.target.closest?.('a,button')){event.preventDefault();event.stopImmediatePropagation();}
   },true);doc.addEventListener('portfolio:languagechange',()=>highlightCanvas());}
   highlightCanvas();
  }catch{}
 });
 function selectCanvasPage(page){
  if(!Object.hasOwn(C.pages,page)||busy)return;
  canvasPage=page;canvasLayer='page';previewProject=null;insertMenu.hidden=true;heroExpanded=true;renderCanvas();
  if(studioOpen()){pageSelect.value=page;previewNavigate();}else if(!errors().length)openPreview(page,null,true);
 }
 function canvasField(host,label,value,write,{long=false,options=null,localized=false}={}){
  const wrap=make('label','manager-edit-field'),field=make(options?'select':long?'textarea':'input','manager-input');wrap.append(make('span','manager-muted',label));
  if(options)for(const option of options){const o=make('option','',option.label??option);o.value=option.value??option;field.append(o);}
  field.value=value??'';if(long)field.rows=4;if(localized)field.dir=lang==='ar'?'rtl':'ltr';
  if(options)field.addEventListener('change',()=>canvasChange(()=>write(field.value)));
  else{let before=null;field.addEventListener('focus',()=>{before=canvasSnapshot();});field.addEventListener('input',()=>{if(busy)return;write(field.value);changed();});field.addEventListener('change',()=>{if(before){canvasHistory.record(before,canvasSnapshot());before=canvasSnapshot();canvasHistoryStatus();}});}
  wrap.append(field);host.append(wrap);return field;
 }
 function drawInsertMenu(){
  addSectionButton.hidden=!V.blockPages.includes(canvasPage);
  if(addSectionButton.hidden){insertMenu.hidden=true;return;}
  addSectionButton.setAttribute('aria-expanded',String(!insertMenu.hidden));addSectionButton.setAttribute('aria-controls','canvas-insert-menu');
  const items=[];
  const addChoice=(label,fn)=>{const button=action(label,fn);button.className='canvas-tree-item';items.push(button);};
  if(canvasPage==='index'&&V.availableHome(data).length){items.push(make('p','canvas-insert-heading','Available sections'));for(const id of V.availableHome(data))addChoice(id[0].toUpperCase()+id.slice(1),()=>canvasChange(()=>{if(V.addHome(data,id)){canvasLayer='home:'+id;insertMenu.hidden=true;}}));}
  items.push(make('p','canvas-insert-heading','Custom blocks'));
  for(const type of V.blockTypes)addChoice(type[0].toUpperCase()+type.slice(1),()=>{
   const rows=data.settings.blocks?.[canvasPage]||[];if(rows.length>=20){alert('This page already has 20 custom blocks.');return;}
   canvasChange(()=>{const block=V.newBlock(type,'block-'+(globalThis.crypto?.randomUUID?.()||Date.now().toString(36)));((data.settings.blocks??={})[canvasPage]??=[]).push(block);canvasLayer='block:'+block.id;insertMenu.hidden=true;});
  });
  insertMenu.replaceChildren(...items);
 }
 addSectionButton.addEventListener('click',()=>{if(busy||!data)return;insertMenu.hidden=!insertMenu.hidden;addSectionButton.setAttribute('aria-expanded',String(!insertMenu.hidden));});
 function renderCanvas(){
  if(!data||route!=='canvas')return;
  const rows=canvasRows();if(!rows.some(x=>x.id===canvasLayer))canvasLayer='page';
  canvasPages.replaceChildren(...Object.entries(C.pages).map(([id,label])=>{const b=action(label,()=>selectCanvasPage(id));b.className='canvas-tree-item';b.setAttribute('aria-pressed',String(canvasPage===id));return b;}));
  if(rows.find(x=>x.id===canvasLayer)?.parent==='hero')heroExpanded=true;
  canvasLayers.replaceChildren(...rows.filter(row=>!row.parent||heroExpanded).map(row=>{
   const b=action(row.label+(row.visible===false?' · Hidden':''),()=>{canvasLayer=row.id;insertMenu.hidden=true;renderCanvas();highlightCanvas(true);});b.className='canvas-tree-item canvas-layer-item';b.dataset.layerId=row.id;
   if(row.parent)b.dataset.layerParent=row.parent;
   b.setAttribute('aria-pressed',String(canvasLayer===row.id));
   if(row.kind==='hero'){const line=make('div','canvas-layer-group'),toggle=action(heroExpanded?'▾':'▸',()=>{if(heroExpanded&&rows.find(x=>x.id===canvasLayer)?.parent==='hero')canvasLayer='hero';heroExpanded=!heroExpanded;renderCanvas();});toggle.className='canvas-layer-toggle';toggle.setAttribute('aria-label','Toggle Hero layers');toggle.setAttribute('aria-expanded',String(heroExpanded));line.append(toggle,b);return line;}return b;
  }));
  drawInsertMenu();
  const row=rows.find(x=>x.id===canvasLayer),p=panel(row.label);p.classList.add('canvas-properties');content.replaceChildren(p);
  const section=label=>{const n=make('div','canvas-property-section');n.append(make('h3','',label));p.append(n);return n;};
  const arrange=(host,up,down)=>{const bar=make('div','manager-edit-actions');bar.append(action('↑ Up',up),action('↓ Down',down));host.append(bar);};
  const localizedField=(host,obj,k,label=k,long=false)=>canvasField(host,label,obj[k]?.[lang]||'',value=>{obj[k]??=E.text();obj[k][lang]=value;},{long,localized:true});
  const editPage=()=>{
   const design=section('Design'),conf=V.config(data,canvasPage);
   canvasField(design,'Layout',conf.layout,value=>{(data.settings.presentation??={})[canvasPage]={...V.config(data,canvasPage),layout:value};if(data.settings.presentation[canvasPage].background===undefined)delete data.settings.presentation[canvasPage].background;},{options:V.presets[canvasPage]});
   if(canvasPage!=='cv')canvasField(design,'Background photo',conf.background??(canvasPage==='index'?'assets/images/workshop.webp':''),value=>{(data.settings.presentation??={})[canvasPage]={...V.config(data,canvasPage),background:value};});
   const brand=section('Global style');for(const [key,values] of [['theme',V.themes],['font',V.fonts]])canvasField(brand,key==='theme'?'Color palette':'Typography',V.brand(data)[key],value=>{data.settings.brand={...V.brand(data),[key]:value};},{options:values});
   const more=section('Content');const target={index:'profile',cnc:'projects',n8n:'projects',contact:'profile'}[canvasPage]||canvasPage;
   more.append(action('Open full editor',()=>goTo(target)));
  };
  if(row.kind==='page'||row.kind==='hero')editPage();
  if(row.kind==='hero-buttons'){const fields=section('Button labels');for(const [key,label] of [['index.a.text.1','Projects button'],['index.a.text.2','CV button']])canvasField(fields,label,catalogs[lang][key],value=>catalogs[lang][key]=value,{localized:true});}
  if(row.kind==='hero-background'){const fields=section('Background'),conf=V.config(data,'index');canvasField(fields,'Background photo',conf.background??'assets/images/workshop.webp',value=>{(data.settings.presentation??={}).index={...V.config(data,'index'),background:value};});}
  if(row.kind==='profile'){const fields=section('Content');for(const k of row.fields){if(localized(data.profile[k]))localizedField(fields,data.profile,k,labels[k]||k,['intro','summary','mobility'].includes(k));else canvasField(fields,labels[k]||k,data.profile[k],value=>data.profile[k]=value);}}
  if(row.kind==='home'){
   const fields=section('Section'),item=V.home(data).find(x=>x.id===row.key);
   fields.append(action(item.visible?'Hide section':'Show section',()=>canvasChange(()=>V.setHomeVisibility(data,row.key,!item.visible))),action('Remove from Home',()=>{if(confirm('Remove this section from Home? Its original content will remain.'))canvasChange(()=>{V.removeHome(data,row.key);canvasLayer='page';});}));
   arrange(fields,()=>canvasChange(()=>{data.settings.homeSections=E.clone(V.home(data));C.move(data.settings.homeSections,row.key,-1);}),()=>canvasChange(()=>{data.settings.homeSections=E.clone(V.home(data));C.move(data.settings.homeSections,row.key,1);}));
   if(row.key==='about')localizedField(fields,data.profile,'summary','Summary',true);else fields.append(action('Edit '+row.key,()=>goTo(row.key==='contact'?'profile':row.key)));
  }
  if(row.kind==='cv'){
   const fields=section('Section');arrange(fields,()=>canvasChange(()=>{data.settings.cvOrder=E.clone(V.cvOrder(data));C.move(data.settings.cvOrder,row.key,-1,x=>x);}),()=>canvasChange(()=>{data.settings.cvOrder=E.clone(V.cvOrder(data));C.move(data.settings.cvOrder,row.key,1,x=>x);}));
   if(row.key==='profile')localizedField(fields,data.profile,'summary','Summary',true);else fields.append(action('Open records',()=>goTo(row.key)));
  }
  if(row.kind==='record'){
   const record=data[row.group].find(x=>x.id===row.key),source=row.group==='projects'&&record.skillRef?data.skills.find(x=>x.id===record.skillRef)||record:record,fields=section('Content');
   localizedField(fields,source,'title','Title');localizedField(fields,source,'description','Description',true);
   if(row.group==='projects'){localizedField(fields,record,'shortName','Short name');localizedField(fields,record,'subtitle','Subtitle');}
   if(row.group==='experience'){localizedField(fields,record,'period','Period');localizedField(fields,record,'company','Company');}
   fields.append(action(record.visibility.website?'Hide from website':'Show on website',()=>canvasChange(()=>record.visibility.website=!record.visibility.website)));
   fields.append(action('Open record editor',()=>goTo(row.group,record.id)));
  }
  if(row.kind==='block'){
   const blocks=data.settings.blocks[canvasPage],block=blocks.find(x=>x.id===row.key),fields=section('Content');
   localizedField(fields,block,'title','Title');if(block.type==='text')localizedField(fields,block,'text','Text',true);
   if(block.type==='button')canvasField(fields,'Link',block.url,value=>block.url=value);
   if(block.type==='media'){canvasField(fields,'Media type',block.media.type,value=>block.media.type=value,{options:V.types});canvasField(fields,'Media source',block.media.src,value=>block.media.src=value);}
   if(block.type==='animation'){canvasField(fields,'Animation',block.animation.kind,value=>block.animation.kind=value,{options:V.animationKinds});canvasField(fields,'Color',block.animation.color,value=>block.animation.color=value,{options:Object.keys(V.animationColors)});canvasField(fields,'Duration (seconds)',String(block.animation.speed),value=>block.animation.speed=Number(value),{options:Array.from({length:19},(_,i)=>String(i+2))});}
   fields.append(action(block.visible?'Hide block':'Show block',()=>canvasChange(()=>block.visible=!block.visible)));
   arrange(fields,()=>canvasChange(()=>C.move(blocks,row.key,-1)),()=>canvasChange(()=>C.move(blocks,row.key,1)));
   fields.append(action('Remove block',()=>{if(confirm('Remove this block from the draft?'))canvasChange(()=>{blocks.splice(blocks.indexOf(block),1);canvasLayer='page';});}));
  }
  canvasHistoryStatus();highlightCanvas();
 }
 function syncCanvasMode(){
  const active=route==='canvas';document.body.dataset.workspace=active?'canvas':'content';rail.hidden=!active;topTools.hidden=!active;explorer.hidden=!active||canvasPanel==='content';sections.open=!active||canvasPanel==='content';document.getElementById('canvas-sidebar-toggle').hidden=!active;undoCanvas.hidden=redoCanvas.hidden=!active;
  if(active){if(globalActions.parentNode!==topTools)topTools.append(globalActions);}else if(globalActions.parentNode===topTools)actionsAnchor.before(globalActions);
  for(const id of ['canvas-zoom-out','canvas-zoom','canvas-zoom-in'])document.getElementById(id).hidden=!active;
  if(!active){layoutArtboard();delete document.body.dataset.canvasSidebar;document.getElementById('canvas-sidebar-toggle').setAttribute('aria-pressed','false');return;}
  layoutArtboard();
  if(data&&!busy&&!dialog.open&&!errors().length)openPreview(canvasPage,null,true);
 }

 function render(){
  const selected=routes.find(r=>r[0]===route)||routes.find(r=>r[0]==='overview');
  document.getElementById('manager-title').textContent=route==='canvas'?'Inspector':selected[1];document.getElementById('manager-subtitle').textContent=selected[2];workspace.dataset.route=route;
  for(const a of nav.querySelectorAll('a')){if(a.hash==='#'+route)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');}
  updateLanguage();if(!data){syncCanvasMode();return;}
  const expanded=new Set([...content.querySelectorAll('details[open] summary .manager-record-title small')].map(n=>n.textContent));
  content.replaceChildren();
  if(route==='canvas')renderCanvas();
  else if(route==='overview')overview();
  else if(route==='search')searchPage();
  else if(collections.includes(route))collection(route);
  else if(route==='profile'){for(const [heading,keys] of [['Identity',['firstName','lastName','role','location']],['Introduction',['headline','intro','summary','mobility']],['Contact',['email','phone','phoneDisplay']]]){const p=panel(heading);p.append(editFields(data.profile,keys));content.append(p);}}
  else if(route==='languages'){const p=panel('Language proficiency');p.append(editFields(data.languages,['summary']),visibilityEditor(data.languages,'languages'));content.append(p);}
  else if(route==='cv')cv();
  else if(route==='translations')translations();
  else if(route==='history')history();
  else if(route==='appearance')appearance();
  else if(route==='builder')builder();
  else if(route==='media')mediaLibrary();
  else if(route==='pages')pagesSettings();
  else if(route==='settings'){const p=panel('Display settings');for(const k of ['experienceWebsiteOrder','experienceCvOrder']){const wrap=make('label','manager-edit-field'),sel=make('select','manager-select');wrap.append(make('span','manager-muted',labels[k]));for(const value of ['oldest-first','newest-first']){const o=make('option','',value);o.value=value;sel.append(o);}sel.value=data.settings[k];sel.addEventListener('change',()=>{data.settings[k]=sel.value;changed();});wrap.append(sel);p.append(wrap);}const q=panel('Publication');q.append(make('p','','Publication targets v2 only. Connection and validation status are shown above; no browser token is required.'));const backup=panel('Content backup'),file=make('input','manager-input');file.type='file';file.accept='.json,application/json';file.setAttribute('aria-label','Import content backup');backup.append(make('p','manager-muted','Export the current content bundle, or import a compatible bundle into your unpublished draft. Media files are not included.'),action('Export content',()=>exportButton.click()),file,action('Import backup',async()=>{
   const selected=file.files?.[0];if(!selected||selected.size>1200000){alert('Choose a JSON backup under 1.2 MB.');return;}
   try{
    const value=JSON.parse(await selected.text());
    const paths=['data/portfolio.json','locales/fr.json','locales/en.json','locales/ar.json'];
    if(value.schemaVersion!==1||!value.files||Object.keys(value.files).length!==4||!paths.every(k=>Object.hasOwn(value.files,k)))throw Error('Invalid backup bundle');
    const imported=P.snapshot({revision:'0'.repeat(40),files:value.files});
    const issues=S.validateBundle(value.files,P.files(original,originalCatalogs));
    if(issues.length)throw Error(issues.slice(0,5).join('\n'));
    if(!confirm('Replace your local draft with this backup? Nothing will be published yet.'))return;
    data=E.clone(imported.data);catalogs=E.clone(imported.catalogs);changed();render();
   }catch(e){alert('Cannot import backup: '+e.message);}
  }));content.append(p,q,backup,recoveryPanel());}
  for(const d of content.querySelectorAll('details'))if(expanded.has(d.querySelector('summary small')?.textContent))d.open=true;
  status();syncCanvasMode();
 }
 function navigate(){const hash=location.hash.slice(1);const next=routes.some(r=>r[0]===hash)?hash:'canvas',moved=route!==next;if(moved){query='';filter='all';canvasHistory.clear();if(route==='canvas'&&dialog.open){resumeCanvas=false;dialog.close();}}route=next;render();if(moved&&studioOpen()){pageSelect.value=routePage();previewProject=null;previewNavigate();}}
 const menu=document.getElementById('manager-menu');menu.addEventListener('click',()=>{const open=menu.getAttribute('aria-expanded')!=='true';menu.setAttribute('aria-expanded',String(open));nav.classList.toggle('is-open',open);if(open)sections.open=true;});
 const headings={search:'Workspace',experience:'Content',cv:'Publishing',media:'Design & settings'};
 for(const r of routes){if(r[0]==='overview')continue;if(headings[r[0]])nav.append(make('p','manager-nav-heading',headings[r[0]]));const a=make('a','manager-nav-link');a.href='#'+r[0];a.append(icon(r[3]),make('span','',r[1]));a.addEventListener('click',()=>{nav.classList.remove('is-open');menu.setAttribute('aria-expanded','false');});nav.append(a);}
 document.querySelectorAll('[data-lang]').forEach(b=>b.addEventListener('click',()=>{lang=b.dataset.lang;render();if(studioOpen()){langSelect.value=lang;previewNavigate();}}));
 window.addEventListener('hashchange',navigate);
 navigate();
 async function load(discard=false){
  if(busy)return;
  busy=true;content.setAttribute('aria-busy','true');if(data)status();
  try{
   let remote=null;
   remote=await P.connect();connection=remote?'connected':'local';
   document.getElementById('manager-signout').hidden=!remote;
   let nextData,nextCatalogs,nextRevision;
   if(remote){nextData=remote.data;nextCatalogs=remote.catalogs;nextRevision=remote.revision;}
   else{const [records,...loaded]=await Promise.all([fetch('../data/portfolio.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Data unavailable');return r.json();}),...T.langs.map(l=>fetch('../locales/'+l+'.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Locale unavailable: '+l);return r.json();}))]);nextData=records;nextCatalogs=Object.fromEntries(T.langs.map((l,i)=>[l,loaded[i]]));nextRevision=null;}
   const incoming=P.files(nextData,nextCatalogs),issues=S.validateBundle(incoming,incoming);
   if(issues.length)throw Error('Published content failed validation: '+issues[0]);
   original=E.clone(nextData);originalCatalogs=E.clone(nextCatalogs);revision=nextRevision;
   data=E.clone(original);catalogs=E.clone(originalCatalogs);conflict=false;if(discard===true)clearDraft();else recoverDraft();
  }catch(error){connection='blocked';if(data){message='Reload failed; existing local changes retained. '+(error.message||'');revision=null;connection='blocked';}else{content.replaceChildren();const p=panel('Unable to load portfolio');p.append(make('p','','Check the connection and portfolio content.'),make('p','manager-muted',error.message||'Unable to load workspace'));const b=make('button','manager-button','Retry');b.type='button';b.addEventListener('click',load);p.append(b);content.append(p);}}
  finally{busy=false;content.setAttribute('aria-busy','false');if(data)navigate();}
 }
 document.getElementById('manager-signout').addEventListener('submit',event=>{if(busy||(conflict&&!confirm('Sign out? Download any stored recovery data first if needed.'))||(dirty()&&!confirm('Sign out and discard unsaved changes?'))){event.preventDefault();return;}if(data){if(!conflict)clearDraft();original=E.clone(data);originalCatalogs=E.clone(catalogs);}});
 load();
})();
