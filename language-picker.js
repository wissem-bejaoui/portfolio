(() => {
  const key = 'portfolio-language-position';
  const landmarks = [...document.querySelectorAll('header,.workshop-scroll,main>section,#atelier article,.training>div,footer')];
  function topOf(node) {
    return window.scrollY + node.getBoundingClientRect().top;
  }
  function span(index) {
    const next = landmarks.slice(index+1).find(node => topOf(node)>topOf(landmarks[index])+1);
    return Math.max(1,(next ? topOf(next) : document.documentElement.scrollHeight)-topOf(landmarks[index]));
  }
  for (const link of document.querySelectorAll('.language-toggle a')) {
    link.addEventListener('click', event => {
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      try { localStorage.setItem('portfolio-language',link.hreflang); } catch {}
      if (link.hasAttribute('aria-current')) {
        event.preventDefault();
        return;
      }
      const index = Math.max(0,landmarks.findLastIndex(node => topOf(node)<=window.scrollY+1));
      const state = {path:link.pathname,index,atTop:window.scrollY<=1,
        fraction:Math.max(0,(window.scrollY-topOf(landmarks[index]))/span(index))};
      try { sessionStorage.setItem(key,JSON.stringify(state)); } catch {}
    });
  }
  try {
    const state = JSON.parse(sessionStorage.getItem(key));
    sessionStorage.removeItem(key);
    if (!state || state.path!==location.pathname || !landmarks[state.index] || location.hash) return;
    const top = state.atTop ? 0 : topOf(landmarks[state.index])+state.fraction*span(state.index);
    window.scrollTo({top,behavior:'instant'});
  } catch {}
})();
