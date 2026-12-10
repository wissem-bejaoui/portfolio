(() => {
  const frame=document.querySelector('.workshop-cover');
  const image=frame.querySelector('img');
  const backdrop=document.createElement('div');
  backdrop.className='cover-backdrop';
  document.body.prepend(backdrop);
  backdrop.append(image);
  document.documentElement.classList.add('has-cover-backdrop');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let queued=false;
  function draw(){
    queued=false;
    const rect=frame.getBoundingClientRect();
    const height=backdrop.clientHeight,width=backdrop.clientWidth;
    if(!height||!width)return;
    const start=rect.top+scrollY;
    const phase=Math.max(0,Math.min(1,scrollY/Math.max(1,start+rect.height*.84)));
    const t=phase*phase*(3-2*phase);
    const left=rect.left*(1-t),top=rect.top*(1-t);
    const w=rect.width+(width-rect.width)*t,h=rect.height+(height-rect.height)*t;
    backdrop.style.clipPath='inset('+top+'px '+(width-left-w)+'px '+(height-top-h)+'px '+left+'px)';
    const zoom=reduced.matches?1:1+.38*t;
    Object.assign(image.style,{width:w+'px',height:h+'px',left:left+'px',top:top+'px',transform:'scale('+zoom+')',opacity:String(1-.82*t)});
    const edge=top+h;
    const fade=(1-t)*Math.min(150,h*.30);
    backdrop.style.maskImage=fade>1
      ? 'linear-gradient(to bottom, black '+(edge-fade)+'px, transparent '+edge+'px)'
      : 'none';
  }
  function schedule(){if(!queued){queued=true;requestAnimationFrame(draw)}}
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  reduced.addEventListener('change',schedule);
  if('ResizeObserver' in window)new ResizeObserver(schedule).observe(frame);
  draw();
})();
