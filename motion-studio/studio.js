const jobs=[
 ['Tunis','Huawei','Étés 2017 et 2018','Réparation de smartphones et de modems en service après-vente.','#dce9d4'],
 ['Ariana','DISTRI-INFO · Flash Phone','2018 – 2023','Maintenance informatique, réparation et assistance aux utilisateurs.','#b9d8c9'],
 ['Libye','Computer Store Libya','Déc. 2023 – fév. 2024','Vente de matériel informatique, service après-vente et assistance en ligne.','#e7e5c8']
];
const modes=[...document.querySelectorAll('nav button')], cities=[...document.querySelectorAll('.rail button')];
const surface=document.querySelector('.surface'), rail=document.querySelector('.rail i');
const [date,city,company,detail]=['small','h2','h3','p'].map(s=>surface.querySelector(s));
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let mode=0,current=0,previous=0;
function paint(index){
 const [name,employer,time,description,color]=jobs[index];
 city.textContent=name;company.textContent=employer;date.textContent=time;detail.textContent=description;surface.style.setProperty('--paper',color);
 cities.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
 rail.style.setProperty('--stop',index);
}
function move(el,frames,duration,delay=0){
 return el.animate(frames,{duration,delay,easing:'cubic-bezier(.18,.82,.22,1)',fill:'backwards'});
}
function show(index,from=current){
 document.querySelector('.old')?.remove();
 for(const el of [rail,surface,date,city,company,detail])el.getAnimations().forEach(a=>a.cancel());
 previous=from;current=index;
 const old=surface.cloneNode(true);old.classList.add('old');old.setAttribute('aria-hidden','true');old.querySelector('.copy').removeAttribute('aria-live');
 paint(index);
 if(reduced.matches||!surface.animate)return;
 const direction=index>=from?1:-1;
 move(rail,[{transform:'translateX('+from*100+'%)'},{transform:'translateX('+index*100+'%)'}],520);
 if(mode===0){
  const a=cities[index].getBoundingClientRect(),b=city.getBoundingClientRect();
  move(city,[{transformOrigin:'0 50%',transform:'translate('+ (a.left+a.width*.45-b.left)+'px,'+(a.top-b.top)+'px) scale(.24)'},{transformOrigin:'0 50%',transform:'none'}],620);
  city.parentElement.style.overflow='visible';
  for(const el of [company,detail])move(el,[{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],310,220);
 }else if(mode===1){
  city.parentElement.style.overflow='hidden';
  [city,company,detail].forEach((el,i)=>move(el,[{opacity:0,transform:'translateY('+direction*105+'%) skewY('+direction*3+'deg)'},{opacity:1,transform:'none'}],490,65*i));
 }else{
  surface.before(old);
  const x=(index+.5)*100/3;
  const aperture=move(surface,[{clipPath:'circle(0% at '+x+'% 0%)'},{clipPath:'circle(150% at '+x+'% 0%)'}],680);
  aperture.finished.then(()=>old.remove()).catch(()=>old.remove());
  move(city,[{filter:'blur(4px)',transform:'scale(.94)'},{filter:'blur(0)',transform:'none'}],400,80);
 }
}
modes.forEach((b,i)=>b.onclick=()=>{mode=i;modes.forEach((v,k)=>v.setAttribute('aria-pressed',String(k===i)));show((current+1)%jobs.length)});
cities.forEach((b,i)=>b.onclick=()=>show(i,i===current?previous:current));
document.getElementById('replay').onclick=()=>{paint(previous);show(current,previous)};
paint(0);
