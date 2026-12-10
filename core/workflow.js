(() => {
  const demo = document.querySelector('.flow-demo');
  if (!demo) return;

  const selectors = [...demo.querySelectorAll('.flow-controls button')];
  const booking = demo.querySelector('#flow-booking');
  const chat = booking.querySelector('.chat-window');
  const messages = [...chat.querySelectorAll('.bubble')];
  const outcomes = booking.querySelector('.chat-outcomes');
  const fallback = {start:'Essayer la prise de rendez-vous',confirm:'Confirmer le rendez-vous',done:'Recommencer'};
  const actionLabel = stage => window.PortfolioI18n?.t('workflow.'+stage,fallback[stage]) || fallback[stage];
  const action = document.createElement('button');
  action.type = 'button';
  action.className = 'booking-action';
  chat.querySelector('.chat-log').setAttribute('aria-live', 'polite');
  outcomes.setAttribute('aria-live', 'polite');

  function showBooking(stage) {
    chat.hidden = stage === 'start';
    messages.forEach((message, index) => {
      message.hidden = stage === 'start' || (stage === 'confirm' && index >= 2);
    });
    outcomes.hidden = stage !== 'done';
    action.textContent = actionLabel(stage);
    action.dataset.stage = stage;
  }

  action.addEventListener('click', () => {
    showBooking(action.dataset.stage === 'confirm' ? 'done' : 'confirm');
  });
  booking.insertBefore(action, outcomes);

  function choose(selected) {
    for (const button of selectors) {
      const active = button === selected;
      document.getElementById(button.getAttribute('aria-controls')).hidden = !active;
      button.setAttribute('aria-pressed', String(active));
    }
  }
  for (const button of selectors) button.addEventListener('click', () => choose(button));
  demo.classList.add('flow-live');
  document.addEventListener('portfolio:languagechange',()=>{action.textContent=actionLabel(action.dataset.stage);});
  showBooking('start');
  choose(selectors[0]);
})();
