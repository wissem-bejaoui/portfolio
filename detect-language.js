(() => {
  // Language-specific links (including index.html for French) are explicit.
  if (!location.pathname.endsWith('/')) return;
  const pages = {ar:'ar.html',en:'en.html',fr:'index.html'};
  let saved;
  try { saved = localStorage.getItem('portfolio-language'); } catch {}
  const preferences = navigator.languages?.length ? navigator.languages : [navigator.language];
  const preferred = preferences.map(tag => String(tag).toLowerCase().split('-')[0])
    .find(code => Object.hasOwn(pages,code));
  const chosen = Object.hasOwn(pages,saved) ? saved : preferred;
  if (!chosen || chosen === 'fr') return;
  const target = new URL(pages[chosen],location.href);
  target.search = location.search;
  target.hash = location.hash;
  location.replace(target.href);
})();
