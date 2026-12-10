const cards=[...document.querySelectorAll('article')];
const buttons=[...document.querySelectorAll('button')];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let mode=['A','B','C'].includes(location.hash.slice(1))?location.hash.slice(1):'A', frame=0;
function draw(){
 frame=0;
 const progress=2*Math.min(1,Math.max(0,scrollY/Math.max(1,document.documentElement.scrollHeight-innerHeight)));
 const base=Math.min(1,Math.floor(progress));
 const t=progress-base;
 cards.forEach((card,i)=>{
   const incoming=i===base+1;
   card.style.visibility=(i===base||incoming)?'visible':'hidden';
   card.setAttribute('aria-hidden',String(i!==Math.round(progress)));
   card.style.zIndex=incoming?'2':'1';
   let transform='none',clip='none',opacity=1;
   if(reduced.matches){opacity=i===Math.round(progress)?1:0}
   else if(mode==='A'){transform='translateX('+((i-progress)*100)+'%)'}
   else if(mode==='B' && incoming){clip='circle('+t*150+'% at 50% 45%)';if(t===0)opacity=0}
   else if(mode==='C'){transform='scale('+(incoming?.85+.15*t:1+.35*t)+')';opacity=incoming?t:1-t*.65}
   Object.assign(card.style,{transform,clipPath:clip,opacity});
 });
}
function select(next){
 mode=next;
 buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===next)));
 history.replaceState(null,'','#'+next);
 window.scrollTo({top:0,behavior:'instant'});draw();
}
function schedule(){if(!frame)frame=requestAnimationFrame(draw)}
document.documentElement.classList.add('demo');
buttons.forEach(b=>b.onclick=()=>select(b.dataset.mode));
addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);reduced.addEventListener('change',schedule);
select(mode);
