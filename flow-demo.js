(() => {
  const demo=document.querySelector('.flow-demo');
  const buttons=[...demo.querySelectorAll('.flow-controls button')];
  function choose(selected){
    for(const button of buttons){
      const active=button===selected;
      document.getElementById(button.getAttribute('aria-controls')).hidden=!active;
      button.setAttribute('aria-pressed',String(active));
    }
  }
  for(const button of buttons)button.addEventListener('click',()=>choose(button));
  demo.classList.add('flow-live');
  choose(buttons[0]);
})();
