/* Printing uses the current translated CV, never a separate stale copy. */
(() => {
 const button=document.getElementById('cv-print');
 if(!button)return;
 document.addEventListener('portfolio:languagechange',()=>{button.disabled=false;});
 button.addEventListener('click',()=>window.print());
})();
