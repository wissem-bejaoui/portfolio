import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,access,readdir} from 'node:fs/promises';
import vm from 'node:vm';
import {PATHS,validateBundle} from '../server/schema.mjs';
import {createHandler} from '../server/worker.mjs';
const root=new URL('../',import.meta.url),read=p=>readFile(new URL(p,root),'utf8');
const pages=['index','experience','projects','skills','education','contact','cnc','n8n','cv'];
const files=Object.fromEntries(await Promise.all(PATHS.map(async p=>[p,JSON.parse(await read(p))])));
const copy=x=>JSON.parse(JSON.stringify(x)),data=files[PATHS[0]];
test('all nine pages resolve internal assets, no inline scripts, shared core order',async()=>{
 for(const page of pages){
  const html=await read(page+'.html');
  for(const [,href] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
   if(/^(?:https?:|mailto:|tel:|#)/.test(href))continue;
   await access(new URL(href.split(/[?#]/)[0],root));
  }
  assert.ok(html.indexOf('core/preview.js')<html.indexOf('core/data.js'));
  assert.ok(html.indexOf('core/data.js')<html.indexOf('core/i18n.js'));
  assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/g.test(html));
  assert.ok(!/data-i18n-href=/.test(html));
 }
});
test('data and all three locale catalogs validate with strict server boundary',()=>{
 assert.deepEqual(validateBundle(files,files),[]);
 const huge=copy(files);huge[PATHS[0]].profile.summary.fr='x'.repeat(310000);
 assert.ok(validateBundle(huge,files).some(e=>e.includes('300 KB')));
 const bad=copy(files);bad[PATHS[0]].projects[0].skillRef='';
 assert.ok(validateBundle(bad,files).some(e=>e.includes('linked skill')));
});
test('public scripts parse and admin assets resolve',async()=>{
 for(const folder of ['core','admin'])for(const file of await readdir(new URL(folder+'/',root))){
  if(file.endsWith('.js'))new vm.Script(await read(folder+'/'+file),{filename:file});
 }
 const html=await read('admin/index.html');
 for(const [,href] of html.matchAll(/(?:href|src)="([^"]+)"/g)){
  if(/^(?:https?:|mailto:|tel:|about:|#)/.test(href))continue;
  await access(new URL(href,new URL('admin/',root)));
 }
});
function fakeNode(tag,text=''){
 const n={tag,textContent:text,children:[],hidden:false,style:{},dataset:{},append(...nodes){this.children.push(...nodes);},querySelectorAll(selector){if(selector===':scope > :not(h2)')return this.children.filter(c=>c.tag!=='h2');return [];},remove(){if(this.parent){this.parent.children=this.parent.children.filter(x=>x!==this);}}};
 return n;
}
async function runtime(page,sections=[]){
 const window={},redirects=[],document={currentScript:{src:'https://test.example/core/data.js'},documentElement:{dataset:{page}},querySelectorAll:s=>s==='.cv-paper>.cv-section'?sections:[],createElement:tag=>fakeNode(tag),createTextNode:text=>fakeNode('#text',text)};
 const location={href:'https://test.example/'+page+'.html',replace:url=>redirects.push(url)};
 const ctx={window,document,location,URL,console};vm.createContext(ctx);vm.runInContext(await read('core/data.js'),ctx);
 return {core:window.PortfolioData,window,redirects};
}
test('hidden detail redirects with locale and preview flag',async()=>{
 const r=await runtime('cnc'),d=copy(data);d.projects.find(p=>p.id==='cnc').visibility.website=false;r.window.PortfolioPreview={active:true};
 assert.equal(r.core.render(d,'ar',{}),false);assert.equal(r.redirects.length,1);
 const u=new URL(r.redirects[0]);assert.equal(u.pathname,'/projects.html');assert.equal(u.searchParams.get('lang'),'ar');assert.equal(u.searchParams.get('preview'),'1');
});
test('CV hides empty sections and uses localized fallback for empty overrides',async()=>{
 const sections=Array.from({length:5},()=>{const n=fakeNode('section');n.children=[fakeNode('h2')];return n;});
 const r=await runtime('cv',sections),d=copy(data);
 d.experience.forEach(x=>x.visibility.cv=false);d.skills.forEach(x=>x.visibility.cv=false);
 const skill=d.skills[0];skill.visibility.cv=true;skill.cvDescription={fr:'',en:'',ar:''};
 r.core.render(d,'en',{});
 assert.equal(sections[2].hidden,true);assert.equal(sections[1].hidden,false);
 assert.equal(sections[1].children[1].children.at(-1).textContent,skill.description.en);
});
test('Worker CSP blocks inline scripts, only approved preview may be framed',async()=>{
 const env={ADMIN_ORIGIN:'https://test.example',GOOGLE_CLIENT_ID:'test.apps.googleusercontent.com',GOOGLE_CLIENT_SECRET:'test-only',SESSION_SECRET:'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA',GITHUB_TOKEN:'test',ASSETS:{fetch:async()=>new Response('ok')}};
 const handler=createHandler({verify:async()=>true});
 for(const [p,frame] of [['/admin/index.html','DENY'],['/cv.html?preview=1','SAMEORIGIN']]){
  const r=await handler(new Request('https://test.example'+p),env);
  assert.equal(r.headers.get('X-Frame-Options'),frame);
  assert.ok(r.headers.get('Content-Security-Policy').includes("script-src 'self';"));
 }
});

test('presentation core accepts safe layouts and media, rejects arbitrary markup and URLs',async()=>{
 const context={URL};vm.createContext(context);vm.runInContext(await read('core/presentation.js'),context);
 const V=context.PortfolioPresentation;
 assert.equal(Object.keys(V.presets).length,9);assert.ok(Object.values(V.presets).every(x=>x.length===3));
 for(const [src,type] of [['assets/animations/cnc-engraver.svg','svg'],['https://example.test/demo.mp4','video'],['https://example.test/photo.webp','photo']])assert.equal(V.source(src,type),true);
 for(const [src,type] of [['javascript:alert(1)','photo'],['assets/../secret.png','photo'],['http://example.test/a.mp4','video'],['https://example.test/demo.html','video'],['https://user@example.test/demo.png','photo']])assert.equal(V.source(src,type),false);
 const updated=copy(files);updated[PATHS[0]].settings.presentation={index:{layout:'split',background:'https://example.test/photo.webp'},projects:{layout:'gallery'}};
 updated[PATHS[0]].projects[0].media=[{type:'video',src:'https://example.test/demo.mp4'}];
 assert.deepEqual(validateBundle(updated,files),[]);
 updated[PATHS[0]].projects[0].media[0].src='javascript:alert(1)';
 assert.ok(validateBundle(updated,files).some(e=>e.includes('media')));
 updated[PATHS[0]].projects[0].media=[];updated[PATHS[0]].settings.presentation.index.layout='custom-css';
 assert.ok(validateBundle(updated,files).some(e=>e.includes('Appearance')));
});
test('portfolio can remove legacy domain-specific projects while preserving schema',()=>{
 const updated=copy(files);updated[PATHS[0]].projects=updated[PATHS[0]].projects.filter(p=>!['cnc','n8n'].includes(p.id));
 assert.deepEqual(validateBundle(updated,files),[]);
});

test('builder themes, navigation, reusable media and SEO share the strict publication boundary',()=>{
 const d=copy(files),settings=d[PATHS[0]].settings;
 settings.brand={theme:'emerald',font:'serif'};
 settings.navigation=['index','experience','projects','skills','education','contact'].map(page=>({page,visible:page!=='education'}));
 settings.mediaLibrary=[{name:'Showreel',type:'youtube',src:'https://youtu.be/dQw4w9WgXcQ'}];
 settings.seo={index:{title:{fr:'Portfolio créatif'},description:{en:'Selected projects'}}};
 assert.deepEqual(validateBundle(d,files),[]);
 const V=globalThis.PortfolioPresentation;
 assert.equal(V.embed('https://www.youtube.com/watch?v=dQw4w9WgXcQ','youtube'),'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');
 assert.equal(V.embed('https://vimeo.com/123456','vimeo'),'https://player.vimeo.com/video/123456?dnt=1');
 for(const v of ['https://youtube.com.evil.test/watch?v=dQw4w9WgXcQ','https://evil.test/embed/dQw4w9WgXcQ','javascript:alert(1)'])assert.equal(V.source(v,'youtube'),false);
 const bad=copy(d);bad[PATHS[0]].settings.brand.theme='custom-css';assert.ok(validateBundle(bad,files).length);
 const nav=copy(d);nav[PATHS[0]].settings.navigation[0].visible=false;assert.ok(validateBundle(nav,files).length);
 const media=copy(d);media[PATHS[0]].settings.mediaLibrary[0].src='https://evil.test/embed/dQw4w9WgXcQ';assert.ok(validateBundle(media,files).length);
 const seo=copy(d);seo[PATHS[0]].settings.seo.index.title.fr='x'.repeat(121);assert.ok(validateBundle(seo,files).length);
});

test('design templates preserve content and validate every preset',()=>{
 const V=globalThis.PortfolioPresentation;
 for(const key of Object.keys(V.templates)){
  const updated=copy(files),d=updated[PATHS[0]],before=copy(d);
  assert.equal(V.applyTemplate(d,key),true);
  assert.deepEqual(d.profile,before.profile);
  assert.deepEqual(d.projects,before.projects);
  assert.deepEqual(d.skills,before.skills);
  assert.deepEqual(validateBundle(updated,files),[]);
  assert.equal(d.settings.homeSections.length,5);
  assert.ok(d.settings.homeSections.every(x=>x.visible));
 }
 const updated=copy(files),d=updated[PATHS[0]];
 assert.equal(V.applyTemplate(d,'__proto__'),false);
 assert.deepEqual(updated,files);
});
test('home and CV section order, project gallery layout validate fail closed',()=>{
 const V=globalThis.PortfolioPresentation,updated=copy(files),d=updated[PATHS[0]];
 assert.deepEqual(V.home(d),[]);
 d.settings.homeSections=V.homeSections.map(id=>({id,visible:true,added:true})).reverse();
 d.settings.cvOrder=[...V.cvSections].reverse();
 d.projects[0].mediaLayout='carousel';
 assert.deepEqual(validateBundle(updated,files),[]);
 d.settings.cvOrder[0]=d.settings.cvOrder[1];assert.ok(validateBundle(updated,files).some(x=>x.includes('CV:')));
 d.settings.cvOrder=[...V.cvSections];
 d.settings.homeSections[0].id='unknown';assert.ok(validateBundle(updated,files).some(x=>x.includes('Page builder')));
 d.settings.homeSections=V.home(files[PATHS[0]]);
 d.projects[0].mediaLayout='script';assert.ok(validateBundle(updated,files).some(x=>x.includes('media layout')));
});
test('built-in SVG motion assets are tracked and have reduced motion CSS',async()=>{
 for(const path of ['creative-motion','digital-product','photo-composition']){
  const svg=await read('assets/animations/'+path+'.svg');
  assert.match(svg,/prefers-reduced-motion/);assert.ok(!/<script\b|<foreignObject\b|\son\w+=/i.test(svg));
 }
});

test('custom page and project blocks are validated, localized and safe',()=>{
 const V=globalThis.PortfolioPresentation,updated=copy(files),d=updated[PATHS[0]];
 const text=V.newBlock('text','block-text');text.text={fr:'Texte',en:'Text',ar:'نص'};
 const animation=V.newBlock('animation','block-motion');
 const button=V.newBlock('button','block-button');button.title={fr:'Voir',en:'View',ar:'عرض'};button.url='https://example.test/project';
 d.settings.blocks={index:[text,animation,button]};
 d.projects[0].blocks=[V.newBlock('animation','block-project')];
 assert.deepEqual(validateBundle(updated,files),[]);
 const bad=copy(updated);bad[PATHS[0]].settings.blocks.index[2].url='javascript:alert(1)';assert.ok(validateBundle(bad,files).length);
 const unsafe=copy(updated);unsafe[PATHS[0]].projects[0].blocks[0].animation.color='url(https://evil.test)';assert.ok(validateBundle(unsafe,files).length);
 const duplicate=copy(updated);duplicate[PATHS[0]].settings.blocks.index.push(text);assert.ok(validateBundle(duplicate,files).length);
 const partial=copy(updated);partial[PATHS[0]].settings.blocks.index[0].text.ar='';assert.ok(validateBundle(partial,files).length);
});

test('optional block titles are complete across FR EN AR or blank',()=>{
 const V=globalThis.PortfolioPresentation,updated=copy(files),d=updated[PATHS[0]];
 const block=V.newBlock('animation','block-qa-title');
 d.settings.blocks={index:[block]};
 assert.deepEqual(validateBundle(updated,files),[]);
 block.title.en='Motion';
 assert.ok(validateBundle(updated,files).some(x=>x.includes('custom blocks')));
 block.title.fr='Animation';block.title.ar='حركة';
 assert.deepEqual(validateBundle(updated,files),[]);
});
test('editor does not throw on a null record; schema rejects missing baseline',()=>{
 const updated=copy(data);updated.projects=[null];
 assert.ok(globalThis.PortfolioEditor.validate(updated).length);
 assert.ok(validateBundle(files,null).length);
});

test('media labels support all three languages and localize without replacing nodes',()=>{
 const V=globalThis.PortfolioPresentation;
 const link={dataset:{mediaText:'demo'}},button={dataset:{mediaText:'load'}},next={dataset:{mediaLabel:'next'},setAttribute(k,v){this[k]=v;}};
 const doc={querySelectorAll:s=>s==='[data-media-text]'?[link,button]:[next]};
 V.localizeMedia('ar',doc);
 assert.equal(link.textContent,'فتح العرض');assert.equal(button.textContent,'تحميل الفيديو');assert.equal(next['aria-label'],'الوسائط التالية');
 V.localizeMedia('en',doc);
 assert.equal(link.textContent,'Open live demo');assert.equal(next['aria-label'],'Next media');
 assert.equal(V.mediaLabel('video','fr'),'Vidéo du projet');
});
