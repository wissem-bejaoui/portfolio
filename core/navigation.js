/* Shared navigation: one component for all eight pages. */
(() => {
  const root = document.documentElement;
  const page = root.dataset.page;
  const routes = ['index','experience','projects','skills','education','contact'];
  const active = ['cnc','n8n'].includes(page) ? 'projects' : page;
  const anchors = {atelier:'experience',parcours:'experience',huawei:'experience',distri:'experience',flash:'experience',libya:'experience',indep:'experience',projects:'projects',competences:'skills',contact:'contact',cnc:'cnc',n8n:'n8n','flow-booking':'n8n','flow-tech':'n8n'};
  const anchor = location.hash.slice(1);
  if ((page === 'index' && anchors[anchor]) || (page === 'projects' && ['cnc','n8n','flow-booking','flow-tech'].includes(anchor))) {
    location.replace(anchors[anchor]+'.html'+location.search+location.hash);
    return;
  }
  const defaults = ['Accueil','Parcours','Projets','Compétences','Formation','Contact'];
  const header = document.getElementById('site-header');
  header.innerHTML = '<a class="brand" href="index.html"><span data-i18n="brand.first">Wissem</span> <span class="brand-last" data-i18n="brand.last">Bejaoui</span></a>'+
    '<nav aria-label="Navigation principale" data-i18n-aria-label="nav.label">'+
    routes.map((route,i)=>'<a href="'+route+'.html" data-i18n="nav.'+route+'"'+(route===active?' aria-current="page"':'')+'>'+defaults[i]+'</a>').join('')+
    '<div class="language-toggle" role="group" aria-label="Langue" data-i18n-aria-label="nav.language">'+
    [['fr','Français'],['en','English'],['ar','العربية']].map(([code,label])=>'<button type="button" data-language="'+code+'" lang="'+code+'" aria-label="'+label+'" aria-pressed="'+(code==='fr')+'">'+code.toUpperCase()+'</button>').join('')+
    '</div></nav>';
})();
