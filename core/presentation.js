/* Shared presentation model: validated configuration, never user-supplied HTML or CSS. */
(() => {
 'use strict';
 const presets={index:['classic','split','centered'],experience:['classic','cards','compact'],skills:['classic','list','compact'],education:['classic','stacked','cards'],projects:['classic','gallery','showcase'],contact:['classic','centered','compact'],cv:['classic','minimal','modern'],cnc:['classic','stacked','compact'],n8n:['classic','stacked','compact']};
 const types=['photo','svg','video'];
 const assetRoot=typeof document!=='undefined'&&document.currentScript?.src?new URL('../',document.currentScript.src):null;
 const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
 function source(v,type){
  if(typeof v!=='string'||v.length>2000||!v||!types.includes(type)||/[\s\\<>"'{}]/.test(v))return false;
  const ext=type==='video'?/\.(mp4|webm)$/i:type==='svg'?/\.svg$/i:/\.(png|webp|jpe?g|avif|gif)$/i;
  if(/^assets\/[a-zA-Z0-9_./-]+$/.test(v))return !v.split('/').some(p=>p==='.'||p==='..'||!p)&&ext.test(v);
  try{const u=new URL(v);return u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&ext.test(u.pathname);}catch{return false;}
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
  for(const r of d.projects||[]){
   if(r.media===undefined)continue;
   if(!Array.isArray(r.media)||r.media.length>8||r.media.some(m=>!object(m)||Object.keys(m).some(k=>!['type','src'].includes(k))||!source(m.src,m.type)))errors.push('Projects / '+r.id+' / media: use up to 8 supported image, SVG or video URLs');
  }
  return errors;
 }
 function media(r){return r.media!==undefined?r.media:(r.image?[{type:/\.svg$/i.test(r.image)?'svg':'photo',src:r.image}]:[]);}
 function node(m,doc=document){
  if(!source(m.src,m.type))return null;
  const el=doc.createElement(m.type==='video'?'video':'img');
  el.className='portfolio-media';el.src=assetRoot&&m.src.startsWith('assets/')?new URL(m.src,assetRoot).href:m.src;
  if(m.type==='video'){el.controls=true;el.preload='none';el.playsInline=true;el.setAttribute('aria-label','Project video');}
  else{el.alt='';el.loading='lazy';el.decoding='async';el.referrerPolicy='no-referrer';}
  return el;
 }
 function gallery(r,doc=document){
  const host=doc.createElement('div');host.className='portfolio-media-gallery';
  for(const m of media(r)){const el=node(m,doc);if(el)host.append(el);}
  return host;
 }
 function apply(d,page,doc=document){
  if(!Object.hasOwn(presets,page))return;
  const p=config(d,page);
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
 globalThis.PortfolioPresentation={presets,types,source,background,config,validate,media,node,gallery,apply};
})();
