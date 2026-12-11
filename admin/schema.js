/* Same strict validation in browser and Worker. */
(()=>{
'use strict';
/* Publication boundary: only explicitly supported public content files can be written. */
const PATHS=['data/portfolio.json','locales/fr.json','locales/en.json','locales/ar.json'];
const E=globalThis.PortfolioEditor,T=globalThis.PortfolioTranslations;
const obj=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const exact=(v,allowed)=>obj(v)&&Object.keys(v).every(k=>allowed.includes(k));
const str=v=>typeof v==='string'&&v.length<=12000;
const localized=v=>exact(v,['fr','en','ar'])&&['fr','en','ar'].every(k=>str(v[k]));
const optional=v=>v===null||v===undefined||localized(v);
const vis=v=>exact(v,['website','cv'])&&typeof v.website==='boolean'&&typeof v.cv==='boolean';
function validateBundle(files,baseline){
 const errs=[];
 if(!exact(files,PATHS)||PATHS.some(p=>!Object.hasOwn(files,p))||!exact(baseline,PATHS)||PATHS.some(p=>!Object.hasOwn(baseline,p)))return ['Exactly four approved files are required'];
 for(const p of PATHS)if(new TextEncoder().encode(JSON.stringify(files[p],null,2)+'\n').length>300000)return ['Content file exceeds 300 KB: '+p];
 if(new TextEncoder().encode(JSON.stringify({baseRevision:'0'.repeat(40),files})).length>512000)return ['Combined content exceeds publication size limit'];
 const d=files[PATHS[0]],group=['experience','skills','education','projects','additional'];
 if(!exact(d,['schemaVersion','profile','experience','skills','education','languages','projects','additional','settings'])||d.schemaVersion!==1)return ['Invalid portfolio shape'];
 const pf=['firstName','lastName','role','location','headline','intro','summary','mobility'],contact=['email','phone','phoneDisplay'];
 if(!exact(d.profile,[...pf,...contact])||pf.some(k=>!localized(d.profile[k]))||contact.some(k=>!str(d.profile[k])))return ['Invalid profile shape'];
 if(!exact(d.languages,['summary','visibility'])||!localized(d.languages.summary)||!vis(d.languages.visibility))return ['Invalid language shape'];
 if(!exact(d.settings,['experienceWebsiteOrder','experienceCvOrder','presentation','brand','navigation','mediaLibrary','seo','homeSections','cvOrder','blocks']))return ['Invalid settings shape'];
 for(const g of group){
  if(!Array.isArray(d[g])||d[g].length>200)return ['Invalid collection: '+g];
  for(const r of d[g]){
   const common=['id','title','description','visibility'],extra=g==='experience'?['period','company','cvDescription']:g==='projects'?['shortName','subtitle','cvDescription','cvTitle','image','page','skillRef','media','mediaLayout','blocks']:g==='additional'?[]:['cvDescription'];
   if(!exact(r,[...common,...extra])||!str(r.id)||!vis(r.visibility))return ['Invalid record shape: '+g];
   if(g==='projects'&&Object.hasOwn(r,'skillRef')&&(!str(r.skillRef)||!r.skillRef))return ['Invalid linked skill reference'];
   const linked=g==='projects'&&!!r.skillRef;
   if(linked&&(!str(r.skillRef)||['cnc','n8n'].includes(r.id)||r.title!==undefined||r.description!==undefined||r.cvDescription!==undefined))return ['Invalid linked project'];
   if(!linked&&(!(g==='additional'?optional(r.title):localized(r.title))||!localized(r.description)))return ['Invalid record text: '+g];
   if(!optional(r.cvDescription))return ['Invalid CV text'];
   if(g==='experience'&&(!localized(r.period)||!localized(r.company)))return ['Invalid experience fields'];
   if(g==='projects'&&(!localized(r.shortName)||!optional(r.subtitle)||!optional(r.cvTitle)||!str(r.image)||!str(r.page)))return ['Invalid project fields'];
   if(g==='additional'&&r.visibility.website)return ['Additional records are CV-only'];
  }
 }
 const catalogs=Object.fromEntries(T.langs.map(l=>[l,files['locales/'+l+'.json']]));
 const previous=Object.fromEntries(T.langs.map(l=>[l,baseline['locales/'+l+'.json']]));
 for(const l of T.langs)if(!obj(catalogs[l])||Object.values(catalogs[l]).some(v=>!str(v)))return ['Invalid locale: '+l];
 errs.push(...E.validate(d),...T.validateCatalogs(catalogs,previous));
 return errs;
}

globalThis.PortfolioSchema={PATHS,validateBundle};
})();
