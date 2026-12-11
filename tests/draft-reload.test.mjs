import test from 'node:test';
import assert from 'node:assert/strict';
import '../admin/drafts.js';
const D=globalThis.PortfolioDrafts,key='archive';
const bundle=id=>({schemaVersion:1,files:{'data/portfolio.json':{id}}});
function store(initial={}){
 const map=new Map(Object.entries(initial));
 return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),map};
}
function prepare(options={}){return D.prepareReload({conflict:false,dirty:false,confirm:()=>true,archiveCurrent:()=>{throw Error('Unexpected archive');},...options});}
test('ordinary clean reload discards only the active draft without a prompt',()=>{assert.deepEqual(prepare({confirm:()=>{throw Error('Unexpected prompt');}}),{discard:true});});
test('ordinary dirty reload requires confirmation',()=>{assert.equal(prepare({dirty:true,confirm:()=>false}),null);assert.deepEqual(prepare({dirty:true}),{discard:true});});
test('clean conflicting reload preserves the stored draft and can be canceled',()=>{assert.deepEqual(prepare({conflict:true}),{discard:false});assert.equal(prepare({conflict:true,confirm:()=>false}),null);});
test('dirty conflicting reload archives current changes independently of original stored data',()=>{const storage=store({draft:'original raw data'});assert.deepEqual(prepare({dirty:true,conflict:true,archiveCurrent:()=>D.archive(storage,key,bundle('current'))}),{discard:false});assert.equal(storage.getItem('draft'),'original raw data');assert.deepEqual(D.readArchive(storage,key)[0].bundle,bundle('current'));});
test('failed archive write blocks reload and keeps existing data',()=>{const storage=store({draft:'original raw data'});storage.setItem=()=>{throw Error('Quota exceeded');};assert.throws(()=>prepare({dirty:true,conflict:true,archiveCurrent:()=>D.archive(storage,key,bundle('current'))}),/Quota/);assert.equal(storage.getItem('draft'),'original raw data');assert.equal(storage.getItem(key),null);});
test('duplicate archive entries are not written again',()=>{const storage=store();assert.equal(D.archive(storage,key,bundle('one')),true);const raw=storage.getItem(key);storage.setItem=()=>{throw Error('Unexpected write');};assert.equal(D.archive(storage,key,bundle('one')),false);assert.equal(storage.getItem(key),raw);});
test('malformed archive is not overwritten',()=>{for(const raw of ['{','{}','[null]','[{"date":"x","bundle":null}]','']){const storage=store({[key]:raw});assert.throws(()=>D.archive(storage,key,bundle('one')));assert.equal(storage.getItem(key),raw);}});
