/* In-place i18n: translate text nodes, accessible attributes and metadata,
   not the page DOM. Interactive state and SVG animation instances stay intact. */
(() => {
  'use strict';
  const root = document.documentElement;
  const languages = ['fr','en','ar'];
  const key = 'portfolio-language';
  const cache = new Map();
  const page = root.dataset.page;
  let dictionary = {};
  let current = 'fr';
  let sequence = 0;
  const normalize = value => typeof value === 'string' ? value.toLowerCase().split('-')[0] : '';
  const valid = value => languages.includes(value);
  let saved;
  try { saved = localStorage.getItem(key); } catch {}
  const query = normalize(new URLSearchParams(location.search).get('lang'));
  const system = (navigator.languages || [navigator.language]).map(normalize).find(valid);
  const initial = valid(query) ? query : valid(saved) ? saved : system || 'fr';
  function load(lang) {
    if (!cache.has(lang)) {
      cache.set(lang, (window.PortfolioPreview?.active?Promise.resolve(window.PortfolioPreview.read('locales/'+lang+'.json')):fetch('locales/'+lang+'.json').then(response => {
        if (!response.ok) throw new Error('Locale unavailable: '+lang);
        return response.json();
      })).catch(error => { cache.delete(lang); throw error; }));
    }
    return cache.get(lang);
  }
  const lookup = (id, fallback='') => Object.prototype.hasOwnProperty.call(dictionary,id) ? dictionary[id] : fallback;
  window.PortfolioI18n = { t:lookup, get language(){return current;}, setLanguage:change };
  function updateLinks(lang) {
    for (const link of document.querySelectorAll('a[href]')) {
      const href = link.getAttribute('href');
      if (!/^(?:index|experience|projects|skills|education|contact|cnc|n8n|cv)\.html(?:[?#]|$)/.test(href)) continue;
      const url = new URL(href,location.href);
      url.searchParams.set('lang',lang);
      if(window.PortfolioPreview?.active)url.searchParams.set('preview','1');
      link.setAttribute('href',url.pathname.split('/').pop()+url.search+url.hash);
    }
  }
  function apply(lang,data,records) {
    dictionary = {...data,...window.PortfolioData.translations(records,lang)};
    current = lang;
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    const walker = document.createTreeWalker(document.body,NodeFilter.SHOW_COMMENT);
    while (walker.nextNode()) {
      const marker = walker.currentNode;
      const id = marker.data.trim();
      if (!id.startsWith('i18n:')) continue;
      const target = marker.nextSibling;
      if (target && target.nodeType === Node.TEXT_NODE) target.nodeValue = lookup(id.slice(5),target.nodeValue);
    }
    for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = lookup(node.dataset.i18n,node.textContent);
    for (const attr of ['alt','aria-label','title']) {
      for (const node of document.querySelectorAll('[data-i18n-'+attr+']')) {
        node.setAttribute(attr,lookup(node.getAttribute('data-i18n-'+attr),node.getAttribute(attr)||''));
      }
    }
    const custom=records.settings?.seo?.[page];
    document.title = custom?.title?.[lang]?.trim()||lookup(page+'.title',document.title);
    const description = document.querySelector('meta[name="description"]');
    if (description) description.content = custom?.description?.[lang]?.trim()||lookup(page+'.description',description.content);
    for (const button of document.querySelectorAll('[data-language]')) button.setAttribute('aria-pressed',String(button.dataset.language===lang));
    if(window.PortfolioData.render(records,lang,dictionary)===false)return;
    window.PortfolioPresentation?.renderBlocks(records,page,lang);
    window.PortfolioPresentation?.localizeMedia(lang);
    document.getElementById('portfolio-load-notice')?.remove();
    updateLinks(lang);
    try {
      const url = new URL(location.href); url.searchParams.set('lang',lang);
      history.replaceState(history.state,'',url);
    } catch {}
    document.documentElement.dataset.contentReady='true';
    document.dispatchEvent(new CustomEvent('portfolio:languagechange',{detail:{lang}}));
  }
  async function change(lang,persist=true) {
    if (!valid(lang)||window.PortfolioPreview?.unavailable) return;
    const request = ++sequence;
    try {
      const [data,records] = await Promise.all([load(lang),window.PortfolioData.load()]);
      if (request!==sequence) return;
      apply(lang,data,records);
      if (persist && !window.PortfolioPreview?.active) try {localStorage.setItem(key,lang);} catch {}
    } catch (error) {
      console.warn('Could not load locale',error);
      if(request!==sequence)return;
      if(lang!=='fr'&&!Object.keys(dictionary).length&&!window.PortfolioPreview?.requested){await change('fr',false);return;}
      let notice=document.getElementById('portfolio-load-notice');
      if(!notice){notice=document.createElement('p');notice.id='portfolio-load-notice';notice.setAttribute('role','alert');document.body.prepend(notice);}
      const messages={fr:'Impossible de charger le contenu actualisé. Réessayez en rechargeant la page.',en:'Updated content could not be loaded. Please reload the page.',ar:'تعذّر تحميل المحتوى المحدّث. يرجى إعادة تحميل الصفحة.'};
      notice.textContent=messages[lang];notice.lang=lang;notice.dir=lang==='ar'?'rtl':'ltr';
      document.dispatchEvent(new CustomEvent('portfolio:loaderror',{detail:{lang}}));
    }
  }
  document.querySelectorAll('[data-language]').forEach(button => button.addEventListener('click',()=>change(button.dataset.language)));
  change(initial,false).then(()=>languages.filter(lang=>lang!==initial).forEach(lang=>load(lang).catch(()=>{})));
})();
