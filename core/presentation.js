/* Shared presentation model: validated configuration, never user-supplied HTML or CSS. */
(() => {
 'use strict';
 const presets={index:['classic','split','centered'],experience:['classic','cards','compact'],skills:['classic','list','compact'],education:['classic','stacked','cards'],projects:['classic','gallery','showcase'],contact:['classic','centered','compact'],cv:['classic','minimal','modern'],cnc:['classic','stacked','compact'],n8n:['classic','stacked','compact']};
 const types=['photo','svg','video','youtube','vimeo','link'];
 const themes=['graphite','emerald','violet','amber','rose','mono'],fonts=['sans','serif','mono'],navPages=['index','experience','projects','skills','education','contact'];
 const builtIn=[{type:'photo',src:'assets/images/workshop.webp',name:'Workshop photo'},{type:'svg',src:'assets/animations/cnc-engraver.svg',name:'CNC animation'},{type:'svg',src:'assets/animations/n8n-workflow.svg',name:'Workflow animation'},{type:'svg',src:'assets/animations/creative-motion.svg',name:'Creative motion'},{type:'svg',src:'assets/animations/digital-product.svg',name:'Digital product'},{type:'svg',src:'assets/animations/photo-composition.svg',name:'Photo composition'}];
 function embed(v,type){
  try{
   const u=new URL(v);if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
   if(type==='youtube'){
    let id='';
    if(u.hostname==='youtu.be')id=u.pathname.slice(1);
    else if(['youtube.com','www.youtube.com','m.youtube.com','www.youtube-nocookie.com'].includes(u.hostname)){
     if(u.pathname==='/watch')id=u.searchParams.get('v')||'';
     else id=/^\/(?:embed|shorts)\/([A-Za-z0-9_-]+)$/.exec(u.pathname)?.[1]||'';
    }
    return /^[A-Za-z0-9_-]{11}$/.test(id)?'https://www.youtube-nocookie.com/embed/'+id:null;
   }
   if(type==='vimeo'&&['vimeo.com','www.vimeo.com','player.vimeo.com'].includes(u.hostname)){
    const id=/^\/(?:video\/)?([0-9]{1,15})\/?$/.exec(u.pathname)?.[1];
    return id?'https://player.vimeo.com/video/'+id+'?dnt=1':null;
   }
  }catch{}
  return null;
 }
 function externalLink(v){try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port;}catch{return false;}}
 const brand=d=>({theme:'graphite',font:'sans',...(d.settings?.brand||{})});
 const navigation=d=>d.settings?.navigation||navPages.map(page=>({page,visible:true}));
 const library=d=>[...builtIn,...(d.settings?.mediaLibrary||[])];

 const homeSections=['about','projects','skills','experience','contact'],cvSections=['profile','skills','experience','education','projects'],mediaLayouts=['stack','grid','carousel'];
 const templates={
  professional:{theme:'graphite',font:'sans',layouts:{index:'split',experience:'classic',skills:'compact',projects:'gallery',contact:'compact',cv:'classic'},home:['about','experience','skills','projects','contact']},
  creative:{theme:'violet',font:'serif',layouts:{index:'centered',projects:'showcase',skills:'list',experience:'compact',contact:'centered',cv:'minimal'},home:['projects','about','skills','contact','experience']},
  photographer:{theme:'mono',font:'serif',layouts:{index:'split',projects:'gallery',experience:'compact',skills:'compact',contact:'centered',cv:'minimal'},home:['projects','about','contact','skills','experience']},
  video:{theme:'amber',font:'sans',layouts:{index:'centered',projects:'showcase',experience:'cards',skills:'compact',contact:'centered',cv:'modern'},home:['projects','about','contact','experience','skills']},
  developer:{theme:'emerald',font:'mono',layouts:{index:'split',projects:'gallery',experience:'cards',skills:'compact',contact:'compact',cv:'modern'},home:['projects','skills','about','experience','contact']},
  minimal:{theme:'mono',font:'sans',layouts:{index:'centered',projects:'gallery',experience:'compact',skills:'list',contact:'compact',cv:'minimal'},home:['about','projects','contact','skills','experience']}
 };
 // Legacy false entries were optional placeholders. Only explicitly added or visible rows are layers.
 const home=d=>(d.settings?.homeSections||[]).filter(x=>x.visible===true||x.added===true).map(x=>({id:x.id,visible:x.visible,added:true}));
 const availableHome=d=>homeSections.filter(id=>!home(d).some(x=>x.id===id));
 function addHome(d,id){if(!availableHome(d).includes(id))return false;d.settings.homeSections=[...home(d),{id,visible:true,added:true}];return true;}
 function removeHome(d,id){const rows=home(d);if(!rows.some(x=>x.id===id))return false;d.settings.homeSections=rows.filter(x=>x.id!==id);return true;}
 function setHomeVisibility(d,id,visible){const rows=home(d),row=rows.find(x=>x.id===id);if(!row||typeof visible!=='boolean')return false;row.visible=visible;d.settings.homeSections=rows;return true;}
 const cvOrder=d=>d.settings?.cvOrder||[...cvSections];
 function validOrder(list,allowed){return Array.isArray(list)&&list.length===allowed.length&&new Set(list).size===allowed.length&&list.every(id=>allowed.includes(id));}
 function applyTemplate(d,key){
  if(!Object.hasOwn(templates,key))return false;
  const t=templates[key],s=d.settings;s.brand={theme:t.theme,font:t.font};
  s.presentation??={};for(const [page,layout] of Object.entries(t.layouts))s.presentation[page]={...(s.presentation[page]||{}),layout};
  s.homeSections=t.home.map(id=>({id,visible:true,added:true}));return true;
 }
 const assetRoot=typeof document!=='undefined'&&document.currentScript?.src?new URL('../',document.currentScript.src):null;
 const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 function source(v,type){
  if(typeof v!=='string'||v.length>2000||!v||!types.includes(type)||/[\s\\<>"'{}]/.test(v))return false;
  if(type==='youtube'||type==='vimeo')return !!embed(v,type);
  if(type==='link')return externalLink(v);
  const ext=type==='video'?/\.(mp4|webm)$/i:type==='svg'?/\.svg$/i:/\.(png|webp|jpe?g|avif|gif)$/i;
  if(/^assets\/[a-zA-Z0-9_./-]+$/.test(v))return !v.split('/').some(p=>p==='.'||p==='..'||!p)&&ext.test(v);
  try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&ext.test(u.pathname);}catch{return false;}
 }
 const blockPages=Object.keys(presets).filter(x=>x!=='cv');
 const blockTypes=['text','media','button','animation'];
 const animationKinds=['orbit','bars','wave'];
 const animationColors={blue:'#649bff',green:'#6ee7b7',violet:'#c4b5fd',amber:'#fcd34d',rose:'#fda4af',white:'#e2e8f0'};
 const localText=v=>object(v)&&Object.keys(v).length===3&&['fr','en','ar'].every(l=>typeof v[l]==='string'&&v[l].length<=4000);
 const blank=()=>({fr:'',en:'',ar:''});
 function newBlock(type,id){
  if(!blockTypes.includes(type))throw Error('Unknown block type');
  return {id,type,visible:true,title:blank(),...(type==='text'?{text:blank()}:type==='media'?{media:{type:'photo',src:''}}:type==='button'?{url:''}:{animation:{kind:'orbit',color:'blue',speed:6}})};
 }
 function validAnimation(a){return object(a)&&Object.keys(a).every(k=>['kind','color','speed'].includes(k))&&animationKinds.includes(a.kind)&&Object.hasOwn(animationColors,a.color)&&Number.isInteger(a.speed)&&a.speed>=2&&a.speed<=20;}
 function validBlocks(rows){
  if(!Array.isArray(rows)||rows.length>20)return false;
  const ids=new Set();
  for(const r of rows){
   if(!object(r)||typeof r.id!=='string'||!/^block-[a-z0-9-]{1,80}$/.test(r.id)||ids.has(r.id)||!blockTypes.includes(r.type)||typeof r.visible!=='boolean'||!localText(r.title))return false;
   if(r.type!=='button'&&Object.values(r.title).some(x=>x.trim())&&!['fr','en','ar'].every(l=>r.title[l].trim()))return false;
   ids.add(r.id);const field={text:'text',media:'media',button:'url',animation:'animation'}[r.type];
   if(Object.keys(r).some(k=>!['id','type','visible','title',field].includes(k)))return false;
   if(r.type==='text'&&(!localText(r.text)||!['fr','en','ar'].every(l=>r.text[l].trim())))return false;
   if(r.type==='media'&&(!object(r.media)||Object.keys(r.media).some(k=>!['type','src'].includes(k))||!source(r.media.src,r.media.type)))return false;
   if(r.type==='button'&&(!source(r.url,'link')||!['fr','en','ar'].every(l=>r.title[l].trim())))return false;
   if(r.type==='animation'&&!validAnimation(r.animation))return false;
  }
  return true;
 }
 function animationNode(a,doc=document){
  if(!validAnimation(a))return null;
  const ns='http://www.w3.org/2000/svg',el=(tag,attrs)=>{const n=doc.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,String(v));return n;};
  const svg=el('svg',{viewBox:'0 0 640 280',role:'img','aria-label':'Animated illustration',class:'portfolio-animation'});
  svg.dataset.mediaLabel='illustration';svg.setAttribute('aria-label',mediaLabel('illustration',doc.documentElement.lang));
  svg.style.setProperty('--motion-duration',a.speed+'s');svg.style.setProperty('--motion-accent',animationColors[a.color]);
  svg.append(el('rect',{width:640,height:280,rx:18,class:'motion-bg'}));
  if(a.kind==='orbit'){
   svg.append(el('circle',{cx:320,cy:140,r:90,class:'motion-guide',fill:'none'}));
   const g=el('g',{class:'motion-orbit'});g.append(el('circle',{cx:320,cy:50,r:22,class:'motion-fill'}),el('rect',{x:390,y:125,width:32,height:32,rx:8,class:'motion-fill'}));svg.append(g,el('circle',{cx:320,cy:140,r:42,class:'motion-center'}));
  }else if(a.kind==='bars'){
   for(let n=0;n<7;n++)svg.append(el('rect',{x:114+n*60,y:64+(n%3)*26,width:38,height:154-(n%3)*26,rx:7,class:'motion-bar motion-fill','data-delay':n%3}));
  }else{
   svg.append(el('path',{d:'M50 140Q117 32 185 140T320 140T455 140T590 140',fill:'none',class:'motion-wave','stroke-width':8,'stroke-linecap':'round'}));
  }
  return svg;
 }
 function blockNode(block,lang,doc=document){
  if(!validBlocks([block]))return null;
  const get=v=>v?.[lang]||'',section=doc.createElement('section');section.className='builder-custom-block';section.dataset.blockId=block.id;
  if(block.type!=='button'&&get(block.title).trim()){const h=doc.createElement('h2');h.textContent=get(block.title);section.append(h);}
  if(block.type==='text'){const p=doc.createElement('p');p.textContent=get(block.text);section.append(p);}
  if(block.type==='media'){const m=node(block.media,doc);if(m)section.append(m);}
  if(block.type==='button'){const a=doc.createElement('a');a.className='primary';a.href=block.url;a.target='_blank';a.rel='noopener noreferrer';a.textContent=get(block.title);section.append(a);}
  if(block.type==='animation'){const a=animationNode(block.animation,doc);if(a)section.append(a);}
  return section;
 }
 function renderBlocks(d,page,lang,doc=document){
  if(!blockPages.includes(page))return;
  const host=doc.querySelector('main');if(!host)return;
  host.querySelector('#builder-custom-blocks')?.remove();
  const rows=(d.settings?.blocks?.[page]||[]).map(block=>({block,scope:'page'}));
  const projectId=page==='projects'?new URLSearchParams(location.search).get('project'):['cnc','n8n'].includes(page)?page:null;
  if(projectId){const project=d.projects.find(r=>r.id===projectId&&r.visibility?.website!==false);if(project)rows.push(...(project.blocks||[]).map(block=>({block,scope:'project'})));}
  const group=doc.createElement('div');group.id='builder-custom-blocks';
  for(const {block,scope} of rows){if(block.visible!==true)continue;const child=blockNode(block,lang,doc);if(child){child.dataset.blockScope=scope;group.append(child);}}
  if(group.children.length)host.append(group);
 }
 const background=v=>v===''||source(v,'photo');
 const config=(d,page)=>({layout:'classic',background:undefined,...(d.settings?.presentation?.[page]||{})});
 function validate(d){
  const errors=[],p=d.settings?.presentation;
  if(p!==undefined){
   if(!object(p))errors.push('Appearance: invalid configuration');
   else for(const [page,value] of Object.entries(p)){
    if(!Object.hasOwn(presets,page)||!object(value)||Object.keys(value).some(k=>!['layout','background'].includes(k))||!presets[page].includes(value.layout)||('background'in value&&!background(value.background)))errors.push('Appearance / '+page+': invalid layout or photo');
   }
  }
  const settings=d.settings||{};
  if(settings.blocks!==undefined&&(!object(settings.blocks)||Object.entries(settings.blocks).some(([page,rows])=>!blockPages.includes(page)||!validBlocks(rows))))errors.push('Page builder: invalid custom blocks');
  for(const r of d.projects||[])if(r&&r.blocks!==undefined&&!validBlocks(r.blocks))errors.push('Projects / '+r.id+' / blocks: invalid custom blocks');
  const br=settings.brand,lib=settings.mediaLibrary,nav=settings.navigation,seo=settings.seo;
  if(settings.homeSections!==undefined&&(!Array.isArray(settings.homeSections)||settings.homeSections.length>homeSections.length||new Set(settings.homeSections.map(x=>x?.id)).size!==settings.homeSections.length||settings.homeSections.some(x=>!object(x)||!homeSections.includes(x.id)||Object.keys(x).some(k=>!['id','visible','added'].includes(k))||typeof x.visible!=='boolean'||('added'in x&&x.added!==true))))errors.push('Page builder: invalid home sections');
  if(settings.cvOrder!==undefined&&!validOrder(settings.cvOrder,cvSections))errors.push('CV: invalid section order');
  for(const r of d.projects||[])if(r&&r.mediaLayout!==undefined&&!mediaLayouts.includes(r.mediaLayout))errors.push('Projects / '+r.id+' / media layout: invalid choice');
  if(br!==undefined&&(!object(br)||Object.keys(br).some(k=>!['theme','font'].includes(k))||!themes.includes(br.theme)||!fonts.includes(br.font)))errors.push('Appearance: invalid theme or font');
  if(lib!==undefined&&(!Array.isArray(lib)||lib.length>100||lib.some(m=>!object(m)||Object.keys(m).some(k=>!['type','src','name'].includes(k))||!source(m.src,m.type)||typeof m.name!=='string'||!m.name.trim()||m.name.length>100)))errors.push('Media library: invalid entry');
  if(nav!==undefined&&(!Array.isArray(nav)||nav.length!==navPages.length||new Set(nav.map(x=>x?.page)).size!==navPages.length||nav.some(x=>!object(x)||Object.keys(x).some(k=>!['page','visible'].includes(k))||!navPages.includes(x.page)||typeof x.visible!=='boolean'||(x.page==='index'&&!x.visible))))errors.push('Pages: invalid navigation configuration');
  if(seo!==undefined&&(!object(seo)||Object.entries(seo).some(([page,v])=>!Object.hasOwn(presets,page)||!object(v)||Object.keys(v).some(k=>!['title','description'].includes(k))||Object.entries(v).some(([k,langs])=>!object(langs)||Object.keys(langs).some(l=>!['fr','en','ar'].includes(l))||Object.values(langs).some(x=>typeof x!=='string'||x.length>(k==='title'?120:320))))))errors.push('SEO: invalid localized metadata');
  for(const r of d.projects||[]){
   if(!r||r.media===undefined)continue;
   if(!Array.isArray(r.media)||r.media.length>8||r.media.some(m=>!object(m)||Object.keys(m).some(k=>!['type','src'].includes(k))||!source(m.src,m.type)))errors.push('Projects / '+r.id+' / media: use up to 8 supported image, SVG or video URLs');
  }
  return errors;
 }
 function media(r){return r.media!==undefined?r.media:(r.image?[{type:/\.svg$/i.test(r.image)?'svg':'photo',src:r.image}]:[]);}
 const mediaLabels={
  demo:{fr:'Ouvrir la démo',en:'Open live demo',ar:'فتح العرض'},
  load:{fr:'Charger la vidéo',en:'Load video',ar:'تحميل الفيديو'},
  video:{fr:'Vidéo du projet',en:'Project video',ar:'فيديو المشروع'},
  previous:{fr:'Média précédent',en:'Previous media',ar:'الوسائط السابقة'},
  next:{fr:'Média suivant',en:'Next media',ar:'الوسائط التالية'},
  illustration:{fr:'Illustration animée',en:'Animated illustration',ar:'رسم متحرك'}
 };
 function mediaLabel(key,lang){return mediaLabels[key]?.[lang]||mediaLabels[key]?.en||'';}
 function localizeMedia(lang,doc=document){
  for(const el of doc.querySelectorAll('[data-media-text]'))el.textContent=mediaLabel(el.dataset.mediaText,lang);
  for(const el of doc.querySelectorAll('[data-media-label]'))el.setAttribute('aria-label',mediaLabel(el.dataset.mediaLabel,lang));
 }
 function node(m,doc=document){
  if(!source(m.src,m.type))return null;
  if(m.type==='link'){
   const a=doc.createElement('a');a.className='portfolio-external-link';a.href=m.src;a.target='_blank';a.rel='noopener noreferrer';a.dataset.mediaText='demo';a.textContent=mediaLabel('demo',doc.documentElement.lang);return a;
  }
  if(m.type==='youtube'||m.type==='vimeo'){
   const url=embed(m.src,m.type),host=doc.createElement('div'),button=doc.createElement('button');
   host.className='portfolio-embed';button.className='primary';button.type='button';
   button.dataset.mediaText='load';button.textContent=mediaLabel('load',doc.documentElement.lang);
   host.resetVideo=()=>{button.textContent=mediaLabel('load',doc.documentElement.lang);host.replaceChildren(button);};
   button.addEventListener('click',()=>{
    const frame=doc.createElement('iframe');frame.className='portfolio-media portfolio-embed-frame';frame.src=url;frame.title=m.type==='youtube'?'YouTube video':'Vimeo video';frame.referrerPolicy='strict-origin-when-cross-origin';frame.setAttribute('allow','encrypted-media; picture-in-picture; fullscreen');frame.setAttribute('allowfullscreen','');frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation');host.replaceChildren(frame);
   });host.append(button);return host;
  }
  const el=doc.createElement(m.type==='video'?'video':'img');
  el.className='portfolio-media';el.src=assetRoot&&m.src.startsWith('assets/')?new URL(m.src,assetRoot).href:m.src;
  if(m.type==='video'){el.controls=true;el.preload='none';el.playsInline=true;el.dataset.mediaLabel='video';el.setAttribute('aria-label',mediaLabel('video',doc.documentElement.lang));}
  else{el.alt='';el.loading='lazy';el.decoding='async';el.referrerPolicy='no-referrer';}
  return el;
 }
 function gallery(r,doc=document){
  const host=doc.createElement('div');host.className='portfolio-media-gallery';
  const layout=mediaLayouts.includes(r.mediaLayout)?r.mediaLayout:'stack';host.dataset.mediaLayout=layout;
  const items=media(r).map(m=>node(m,doc)).filter(Boolean);
  for(const el of items)host.append(el);
  if(layout==='carousel'&&items.length>1){
   const controls=doc.createElement('div'),previous=doc.createElement('button'),next=doc.createElement('button'),count=doc.createElement('span');controls.className='portfolio-gallery-controls';
   previous.type=next.type='button';previous.textContent='←';next.textContent='→';previous.dataset.mediaLabel='previous';next.dataset.mediaLabel='next';previous.setAttribute('aria-label',mediaLabel('previous',doc.documentElement.lang));next.setAttribute('aria-label',mediaLabel('next',doc.documentElement.lang));count.setAttribute('aria-live','polite');
   let index=0;
   function select(delta){index=(index+delta+items.length)%items.length;items.forEach((el,i)=>{el.hidden=i!==index;if(el.hidden){if(el.tagName==='VIDEO')el.pause();el.resetVideo?.();}});count.textContent=(index+1)+' / '+items.length;}
   previous.addEventListener('click',()=>select(-1));next.addEventListener('click',()=>select(1));controls.append(previous,count,next);host.append(controls);select(0);
  }
  return host;
 }
 function apply(d,page,doc=document){
  if(!Object.hasOwn(presets,page))return;
  const p=config(d,page),br=brand(d);
  doc.documentElement.dataset.palette=themes.includes(br.theme)?br.theme:'graphite';
  doc.documentElement.dataset.font=fonts.includes(br.font)?br.font:'sans';
  const nav=doc.querySelector('#site-header nav');
  if(nav){
   const links=[...nav.querySelectorAll('a[data-i18n^="nav."]')];
   for(const item of navigation(d)){const a=links.find(x=>x.dataset.i18n==='nav.'+item.page);if(a){a.hidden=!item.visible;nav.insertBefore(a,nav.querySelector('.language-toggle'));}}
  }
  doc.documentElement.dataset.layout=presets[page].includes(p.layout)?p.layout:'classic';
  if(page==='index'){
   const img=doc.getElementById('workshop-photo');
   if(img&&p.background!==undefined&&background(p.background)){
    img.hidden=!p.background;if(p.background&&img.getAttribute('src')!==p.background){img.src=p.background;img.referrerPolicy='no-referrer';}
   }
  }else if(page!=='cv'){
   let img=doc.getElementById('portfolio-page-background');
   if(p.background&&background(p.background)){
    if(!img){img=doc.createElement('img');img.id='portfolio-page-background';img.alt='';img.referrerPolicy='no-referrer';doc.body.prepend(img);}
    if(img.getAttribute('src')!==p.background)img.src=p.background;
   }else img?.remove();
  }
 }
 globalThis.PortfolioPresentation={presets,types,themes,fonts,navPages,builtIn,brand,navigation,library,home,availableHome,addHome,removeHome,setHomeVisibility,homeSections,cvSections,cvOrder,mediaLayouts,templates,applyTemplate,blockPages,blockTypes,animationKinds,animationColors,newBlock,validBlocks,animationNode,blockNode,renderBlocks,mediaLabel,localizeMedia,embed,source,background,config,validate,media,node,gallery,apply};
})();
