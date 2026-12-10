const effects = ['A · Fondu', 'B · Rideau', 'C · Profondeur', 'D · Page tournée'];
const slides = [...document.querySelectorAll('.slide')];
const options = document.querySelector('.options');
let selected = 0, reverse = false, run = 0;
function play() {
  const current = ++run;
  const [outgoing,incoming] = reverse ? [slides[1],slides[0]] : slides;
  for(const slide of slides){
    slide.getAnimations().forEach(a=>a.cancel());
    slide.hidden=false;
  }
  incoming.style.zIndex=2;
  outgoing.style.zIndex=1;
  let first,last,exit;
  const dir=reverse?-1:1;
  switch(selected){
    case 0:first={opacity:0};last={opacity:1};break;
    case 1:first={clipPath:reverse?'inset(0 0 0 100%)':'inset(0 100% 0 0)'};last={clipPath:'inset(0 0% 0 0%)'};break;
    case 2:first={transform:'translateY(88%) scale(.91)'};last={transform:'none'};exit=[{transform:'none',opacity:1},{transform:'scale(.84)',opacity:.48}];break;
    case 3:incoming.style.zIndex=0;outgoing.style.zIndex=2;first={opacity:.7};last={opacity:1};outgoing.style.transformOrigin=reverse?'right center':'left center';exit=[{transform:'perspective(950px) rotateY(0deg)'},{transform:'perspective(950px) rotateY('+(-dir*90)+'deg)'}];break;
  }
  const timing={duration:matchMedia('(prefers-reduced-motion:reduce)').matches?80:760,easing:'cubic-bezier(.22,.7,.18,1)',fill:'both'};
  if(timing.duration===80){exit=null;first={opacity:0};last={opacity:1};incoming.style.zIndex=2;outgoing.style.zIndex=1}
  if(exit)outgoing.animate(exit,timing);
  incoming.animate([first,last],timing).finished.then(()=>{if(current===run)outgoing.hidden=true}).catch(()=>{});
}
effects.forEach((label,index)=>{
  const button=document.createElement('button');button.textContent=label;button.setAttribute('aria-pressed',String(index===selected));
  button.onclick=()=>{selected=index;[...options.children].forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));play()};
  options.append(button);
});
document.getElementById('replay').onclick=play;
document.getElementById('reverse').onclick=()=>{reverse=!reverse;play()};
