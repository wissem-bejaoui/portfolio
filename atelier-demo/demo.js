const run=document.querySelector('.run'),pin=document.querySelector('.pin'),trace=document.querySelector('#trace'),tool=document.querySelector('#tool');
const reduced=matchMedia('(prefers-reduced-motion:reduce)');
const length=trace.getTotalLength();
let frame=0;
function paint(){
  frame=0;
  const span=Math.max(1,run.offsetHeight-pin.offsetHeight);
  const fraction=reduced.matches?1:Math.max(0,Math.min(1,-run.getBoundingClientRect().top/span));
  const point=trace.getPointAtLength(length*fraction);
  trace.style.strokeDasharray=String(length);
  trace.style.strokeDashoffset=String(length*(1-fraction));
  tool.setAttribute('transform','translate('+(point.x-204)+' '+(point.y-158)+')');
}
function update(){if(!frame)frame=requestAnimationFrame(paint)}
addEventListener('scroll',update,{passive:true});addEventListener('resize',update);reduced.addEventListener('change',update);paint();
const buttons=[...document.querySelectorAll('[data-result]')];
buttons.forEach(button=>button.onclick=()=>{
  buttons.forEach(item=>item.setAttribute('aria-pressed',String(item===button)));
  document.querySelector('#answer').textContent=button.dataset.result==='yes'?'نجرّب الكابل القديم مع الشاحن السليم، وبعد الشاحن القديم مع الكابل السليم. هكّا نحدّد شنوّة القطعة اللي سبّبت المشكل.':'نفحص منفذ الشحن وحالتو. إذا ما بان حتى سبب، يلزم تشخيص إضافي قبل ما نقرّر تبديل أي قطعة.';
});
