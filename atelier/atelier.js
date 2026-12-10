const story = document.querySelector('.story');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const clamp = value => Math.min(1, Math.max(0, value));
function smooth(value) {
  const t = clamp(value);
  return t*t*(3-2*t);
}
function paint() {
  document.documentElement.classList.toggle('live', !motion.matches);
  if (motion.matches) return;
  const stage = story.firstElementChild;
  const progress = clamp(-story.getBoundingClientRect().top / Math.max(1,story.offsetHeight-stage.offsetHeight));
  const expand = smooth(progress/.46);
  const inspect = smooth((progress-.46)/.48);
  const vars = {
    top: (1-expand)*40+'%', side: (1-expand)*6+'%', bottom: (1-expand)*9+'%',
    round: (1-expand)*16+'px', zoom: 1+inspect*2.75,
    intro: 1-smooth(progress/.25), rise: -progress*120+'px',
    mark: smooth((progress-.29)/.14)*(1-smooth((progress-.60)/.14)),
    cap: smooth((progress-.73)/.22)
  };
  for(const [key,value] of Object.entries(vars)) stage.style.setProperty('--'+key,value);
}
let queued = false;
function schedule(){
  if(queued)return;
  queued=true;
  requestAnimationFrame(()=>{queued=false;paint()});
}
addEventListener('scroll',schedule,{passive:true});
addEventListener('resize',schedule);
motion.addEventListener('change',schedule);
paint();
