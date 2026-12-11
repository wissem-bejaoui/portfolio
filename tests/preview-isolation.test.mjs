import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source=await readFile(new URL('../core/preview.js',import.meta.url),'utf8');
function runtime({requested=true,framed=false,allowed=false,crossOrigin=false,ready=false}={}){
 const location=new URL('https://portfolio.test/index.html'+(requested?'?preview=1':''));
 const window={},events={},root={dataset:{},lang:'ar'},body={children:['published fallback'],replaceChildren(...nodes){this.children=nodes;}};
 const document={documentElement:root,body,readyState:ready?'complete':'loading',createElement:()=>({setAttribute(k,v){this[k]=v;}}),addEventListener:(type,fn)=>events[type]=fn};
 const parent=framed?{location:{origin:crossOrigin?'https://other.test':location.origin},PortfolioDraftPreview:{read:caller=>allowed&&caller===window?{'data/portfolio.json':{marker:'draft'}}:null}}:window;
 window.parent=parent;
 vm.runInNewContext(source,{window,parent,document,location,URL,URLSearchParams});
 events.DOMContentLoaded?.();
 function click(href,type='click'){
  let canceled=false;const anchor={getAttribute:()=>href,setAttribute:(k,v)=>href=v};
  events[type]?.({target:{closest:()=>anchor},preventDefault:()=>canceled=true});return {href,canceled};
 }
 return {preview:window.PortfolioPreview,body,root,click};
}
test('normal public page remains available',()=>{const r=runtime({requested:false});assert.equal(r.preview.active,false);assert.equal(r.preview.unavailable,false);assert.deepEqual(r.body.children,['published fallback']);});
test('standalone preview never silently shows published fallback',()=>{for(const ready of [false,true]){const r=runtime({ready});assert.equal(r.preview.unavailable,true);assert.equal(r.body.children[0].role,'alert');assert.match(r.body.children[0].textContent,/Draft preview unavailable/);}});
test('only designated same-origin frame receives draft',()=>{const r=runtime({framed:true,allowed:true});assert.equal(r.preview.active,true);assert.equal(r.preview.read('data/portfolio.json').marker,'draft');assert.equal(r.root.dataset.preview,'true');for(const options of [{framed:true},{framed:true,allowed:true,crossOrigin:true}]){const bad=runtime(options);assert.equal(bad.preview.unavailable,true);assert.equal(bad.preview.read('data/portfolio.json'),undefined);}});
test('external links blocked on click and auxiliary click',()=>{const r=runtime({framed:true,allowed:true});for(const type of ['click','auxclick'])for(const href of ['https://example.test/','mailto:test@example.test','tel:+1234567'])assert.equal(r.click(href,type).canceled,true);});
test('internal preview navigation preserves project, locale and preview flag',()=>{const r=runtime({framed:true,allowed:true});for(const type of ['click','auxclick']){const result=r.click('projects.html?project=qa',type);const u=new URL(result.href,'https://portfolio.test/');assert.equal(result.canceled,false);assert.equal(u.searchParams.get('project'),'qa');assert.equal(u.searchParams.get('preview'),'1');assert.equal(u.searchParams.get('lang'),'ar');}assert.equal(r.click('#section').canceled,false);});
