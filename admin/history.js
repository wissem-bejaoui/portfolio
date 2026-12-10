/* Compare public content only, preserving record identity and detecting order changes. */
(() => {
 'use strict';
 const equal=(a,b)=>a===b||JSON.stringify(a)===JSON.stringify(b);
 const recordList=v=>Array.isArray(v)&&v.every(r=>r&&typeof r.id==='string')&&new Set(v.map(r=>r.id)).size===v.length;
 function compare(current,previous){
  const changes=[];
  function walk(a,b,path){
   if(equal(a,b))return;
   if(recordList(a)&&recordList(b)){
    const left=new Map(a.map(r=>[r.id,r])),right=new Map(b.map(r=>[r.id,r]));
    if(!equal([...left.keys()],[...right.keys()]))changes.push({path:path+' / order',before:[...left.keys()],after:[...right.keys()]});
    for(const id of new Set([...left.keys(),...right.keys()]))walk(left.get(id),right.get(id),path+' / '+id);
   }else if(a&&b&&typeof a==='object'&&typeof b==='object'&&!Array.isArray(a)&&!Array.isArray(b)){
    for(const k of new Set([...Object.keys(a),...Object.keys(b)]))walk(a[k],b[k],path+' / '+k);
   }else changes.push({path,before:a,after:b});
  }
  for(const k of new Set([...Object.keys(current),...Object.keys(previous)]))walk(current[k],previous[k],k);
  return changes;
 }
 globalThis.PortfolioHistory={compare};
})();
