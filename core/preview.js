/* Read a draft only inside the current manager's same-origin preview frame. */
(() => {
 'use strict';
 const requested=new URLSearchParams(location.search).get('preview')==='1';
 let files=null;
 if(requested&&window.parent!==window){
  try{if(parent.location.origin===location.origin)files=parent.PortfolioDraftPreview?.read(window)||null;}catch{}
 }
 if(files){document.documentElement.dataset.preview='true';}
 const active=!!files,unavailable=requested&&!active;
 window.PortfolioPreview={active,requested,unavailable,read:path=>files?.[path]};
 if(unavailable){
  const showError=()=>{const message=document.createElement('p');message.setAttribute('role','alert');message.textContent='Draft preview unavailable. Close and reopen it from Portfolio Manager.';document.body.replaceChildren(message);};
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',showError,{once:true});else showError();return;
 }
 if(!active)return;
 // Drafts are not persisted. External/contact links are inert inside preview.
 const guard=event=>{
  const a=event.target.closest?.('a[href]');if(!a)return;
  const href=a.getAttribute('href');
  if(/^(?:index|experience|projects|skills|education|contact|cnc|n8n|cv)\.html(?:[?#]|$)/.test(href)){const url=new URL(href,location.href);url.searchParams.set('preview','1');if(!url.searchParams.has('lang'))url.searchParams.set('lang',document.documentElement.lang);a.setAttribute('href',url.pathname.split('/').pop()+url.search+url.hash);}
  else if(!href.startsWith('#'))event.preventDefault();
 };
 document.addEventListener('click',guard,true);
 document.addEventListener('auxclick',guard,true);
})();
