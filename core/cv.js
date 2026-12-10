/* Printing uses the current translated CV, never a separate stale copy. */
(() => {
 const button=document.getElementById('cv-print');
 if(!button)return;
 document.addEventListener('portfolio:languagechange',()=>{button.disabled=false;});
 document.addEventListener('portfolio:loaderror',()=>{if(document.documentElement.dataset.contentReady!=='true')button.disabled=true;});
 button.addEventListener('click',()=>window.print());
})();
