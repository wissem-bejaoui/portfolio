(() => {
  const bench = document.getElementById('devices');
  const runway = bench.parentElement;
  const strip = bench.querySelector('.panels');
  const slides = [...strip.children];
  const choices = [...bench.querySelectorAll('.choice')];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let step, pin, frame, selected = -1, swiping = false;
  bench.classList.add('slideshow');
  function select(index, animate) {
    selected=index;
    choices[index].checked=true;
    slides.forEach((slide,i)=>{
      slide.setAttribute('aria-hidden',String(index!==i));
      slide.querySelectorAll('a').forEach(link=>{link.tabIndex=index===i?0:-1});
    });
    strip.scrollTo({left:(document.dir==='rtl'?-1:1)*index*strip.clientWidth,behavior:animate&&!reduced.matches?'smooth':'instant'});
  }
  function render(){
    frame=0;
    if(swiping)return;
    const travelled=pin-runway.getBoundingClientRect().top;
    const index=Math.max(0,Math.min(slides.length-1,Math.floor(travelled/step)));
    if(index!==selected)select(index,Math.abs(index-selected)===1);
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(render)}
  function measure(){
    const viewport=document.documentElement.clientHeight;
    const height=bench.offsetHeight;
    step=Math.max(180,Math.round(viewport*.48));
    pin=Math.min(0,viewport-height);
    runway.style.setProperty('--pin',pin+'px');
    runway.style.setProperty('--bench-height',height+'px');
    runway.style.setProperty('--run',(slides.length-.35)*step+'px');
    runway.classList.add('pinned');
    if(selected>=0)select(selected,false);
    render();
  }
  function go(index){
    const start=window.scrollY+runway.getBoundingClientRect().top-pin;
    window.scrollTo({top:start+(index+.35)*step,behavior:'instant'});
    select(index,true);
  }
  choices.forEach((choice,i)=>choice.addEventListener('change',()=>go(i)));
  let startX,startY;
  strip.addEventListener('touchstart',event=>{
    startX=event.touches[0].clientX;startY=event.touches[0].clientY;
  },{passive:true});
  strip.addEventListener('touchmove',event=>{
    const dx=Math.abs(event.touches[0].clientX-startX);
    if(dx>12 && dx>1.4*Math.abs(event.touches[0].clientY-startY))swiping=true;
  },{passive:true});
  let timer;
  function finishSwipe(){
    if(!swiping)return;
    swiping=false;
    go(Math.max(0,Math.min(slides.length-1,Math.round(Math.abs(strip.scrollLeft)/strip.clientWidth))));
  }
  function afterSwipe(){clearTimeout(timer);timer=setTimeout(finishSwipe,150)}
  strip.addEventListener('scroll',()=>{if(swiping)afterSwipe()},{passive:true});
  strip.addEventListener('touchend',afterSwipe,{passive:true});
  strip.addEventListener('touchcancel',afterSwipe,{passive:true});
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',measure);
  if('ResizeObserver' in window)new ResizeObserver(measure).observe(bench);
  measure();
})();
