/* Theme preferences are independent of the language preference. */
(() => {
  'use strict';
  const root = document.documentElement;
  const key = 'portfolio-theme';
  const media = matchMedia('(prefers-color-scheme:dark)');
  const valid = value => value === 'light' || value === 'dark';
  let saved;
  try { saved = localStorage.getItem(key); } catch {}
  if (!valid(saved)) saved = null;
  let current = saved || (media.matches ? 'dark' : 'light');
  let button;
  const icons = {
    light:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    dark:'<path d="M20.9 13.4A9 9 0 0 1 10.6 3.1 9 9 0 1 0 20.9 13.4Z"/>'
  };
  function render() {
    root.dataset.theme = current;
    root.style.colorScheme = current;
    if (!button) return;
    const next = current==='dark'?'light':'dark';
    const fallback = root.lang==='en'?(next==='light'?'Switch to light mode':'Switch to dark mode'):(next==='light'?'Activer le mode clair':'Activer le mode sombre');
    const label = window.PortfolioI18n?.t('theme.'+next,fallback)||fallback;
    button.setAttribute('aria-label',label); button.title=label;
    button.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[next]+'</svg>';
  }
  render();
  document.addEventListener('DOMContentLoaded',() => {
    const nav = document.querySelector('header nav');
    if (!nav) return;
    button=document.createElement('button');
    button.className='theme-toggle';button.type='button';
    nav.append(button);render();
    button.addEventListener('click',()=>{
      current=current==='dark'?'light':'dark';
      saved=current;if(!window.PortfolioPreview?.active)try{localStorage.setItem(key,current)}catch{}
      render();
    });
  },{once:true});
  document.addEventListener('portfolio:languagechange',render);
  const follow = () => { if (!saved) { current=media.matches?'dark':'light';render(); } };
  if(media.addEventListener) media.addEventListener('change',follow); else media.addListener(follow);
  window.addEventListener('storage',event=>{
    if(event.key!==key)return;
    saved=valid(event.newValue)?event.newValue:null;
    current=saved||(media.matches?'dark':'light');render();
  });
})();
