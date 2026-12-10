(() => {
  let stops = [...document.querySelectorAll('.hero h1,#atelier .section-title,#atelier .row,#projects h2,#competences h2,.training h2:first-of-type,footer h2')];
  if (!stops.length) return;
  const track = document.createElement('div');
  track.className='page-thread';
  track.setAttribute('aria-hidden','true');
  const ink=document.createElement('i');
  ink.className='ink';
  const head=document.createElement('i');
  head.className='thread-head';
  track.append(ink,head);
  let dots=stops.map(stop=>{
    const dot=document.createElement('i');
    dot.className=stop.matches('.row')?'knot job-knot':'knot';track.append(dot);return dot;
  });
  document.body.append(track);
  document.documentElement.classList.add('timeline-on');
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const clamp=n=>Math.max(0,Math.min(1,n));
  let frame=0,dirty=true,positions=[];
  function paint(){
    frame=0;
    if(dirty){
      const bodyTop=document.body.getBoundingClientRect().top;
      const railX=track.getBoundingClientRect().left+1;
      positions=stops.map((node,i)=>{
        const date=node.matches('.row') && node.querySelector('small');
        const rect=(date||node).getBoundingClientRect();
        if(date)dots[i].style.setProperty('--branch-width',Math.max(0,(document.dir==='rtl'?railX-rect.right:rect.left-railX)-6)+'px');
        return rect.top-bodyTop+Math.min(rect.height/2,24);
      });
      const first=positions[0],last=positions[positions.length-1];
      track.style.top=first+'px';track.style.height=last-first+'px';
      positions.forEach((y,i)=>dots[i].style.top=y-first+'px');
      dirty=false;
    }
    const height=document.documentElement.clientHeight;
    const y=scrollY+height*.52;
    const end=positions[positions.length-1];
    const maxScroll=Math.max(0,document.documentElement.scrollHeight-height);
    const remaining=Math.max(0,maxScroll-scrollY);
    const finishRange=Math.min(height*.85,maxScroll);
    const progress=finishRange ? clamp(1-remaining/finishRange) : 1;
    const easing=progress*progress*(3-2*progress);
    const gap=Math.max(0,end-(maxScroll+height*.52));
    const cursor=Math.min(end,y+gap*easing);
    track.style.setProperty('--filled',clamp((cursor-positions[0])/Math.max(1,end-positions[0])));
    head.style.transform='translate(-50%,'+(Math.min(end,Math.max(positions[0],cursor))-positions[0]-6)+'px)';
    positions.forEach((point,i)=>{
      const past=point<=cursor;
      const active=past && (i===positions.length-1 || positions[i+1]>cursor);
      if(stops[i].matches('.row')){
        const arrival=clamp((cursor-point+28)/56);
        dots[i].style.setProperty('--branch-fill',arrival);
        stops[i].style.setProperty('--entry',arrival);
      }
      dots[i].classList.toggle('past',past);
      dots[i].classList.toggle('current',active);
      stops[i].classList.toggle('current',active);
      const parent=stops[i].closest('.training>div')||stops[i].closest('#competences')||stops[i];
      if(!reduced.matches){
        const amount=clamp((point-cursor-height*.06)/(height*.4));
        parent.style.setProperty('--lift',amount*24+'px');
        parent.style.setProperty('--light',1-.28*amount);
      }
    });
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(paint)}
  function measure(){dirty=true;schedule()}
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',measure);
  document.addEventListener('portfolio:languagechange',()=>{
    stops=[...document.querySelectorAll('#atelier .section-title,#atelier .row')];
    dots.forEach(dot=>dot.remove());
    dots=stops.map(stop=>{const dot=document.createElement('i');dot.className=stop.matches('.row')?'knot job-knot':'knot';track.append(dot);return dot;});
    measure();
  });
  addEventListener('load',measure);
  if('ResizeObserver' in window)new ResizeObserver(measure).observe(document.querySelector('main'));
  reduced.addEventListener('change',measure);
  paint();
})();
