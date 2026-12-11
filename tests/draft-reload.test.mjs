import test from 'node:test';
import assert from 'node:assert/strict';
import '../admin/drafts.js';
const D=globalThis.PortfolioDrafts,key='archive';
const bundle=id=>({schemaVersion:1,files:{'data/portfolio.json':{id}}});
function store(initial={}){
 const map=new Map(Object.entries(initial));
 return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k),map};
}
function prepare(options={}){return D.prepareReload({conflict:false,dirty:false,confirm:()=>true,archiveCurrent:()=>{throw Error('Unexpected archive');},...options});}
test('ordinary clean reload discards only the active draft without a prompt',()=>{assert.deepEqual(prepare({confirm:()=>{throw Error('Unexpected prompt');}}),{discard:true});});
test('ordinary dirty reload requires confirmation',()=>{assert.equal(prepare({dirty:true,confirm:()=>false}),null);assert.deepEqual(prepare({dirty:true}),{discard:true});});
test('clean conflicting reload preserves the stored draft and can be canceled',()=>{assert.deepEqual(prepare({conflict:true}),{discard:false});assert.equal(prepare({conflict:true,confirm:()=>false}),null);});
test('dirty conflicting reload archives current changes independently of original stored data',()=>{const storage=store({draft:'original raw data'});assert.deepEqual(prepare({dirty:true,conflict:true,archiveCurrent:()=>D.archive(storage,key,bundle('current'))}),{discard:false});assert.equal(storage.getItem('draft'),'original raw data');assert.deepEqual(D.readArchive(storage,key)[0].bundle,bundle('current'));});
test('failed archive write blocks reload and keeps existing data',()=>{const storage=store({draft:'original raw data'});storage.setItem=()=>{throw Error('Quota exceeded');};assert.throws(()=>prepare({dirty:true,conflict:true,archiveCurrent:()=>D.archive(storage,key,bundle('current'))}),/Quota/);assert.equal(storage.getItem('draft'),'original raw data');assert.equal(storage.getItem(key),null);});
test('duplicate archive entries are not written again',()=>{const storage=store();assert.equal(D.archive(storage,key,bundle('one')),true);const raw=storage.getItem(key);storage.setItem=()=>{throw Error('Unexpected write');};assert.equal(D.archive(storage,key,bundle('one')),false);assert.equal(storage.getItem(key),raw);});
test('malformed archive is not overwritten',()=>{for(const raw of ['{','{}','[null]','[{"date":"x","bundle":null}]','']){const storage=store({[key]:raw});assert.throws(()=>D.archive(storage,key,bundle('one')));assert.equal(storage.getItem(key),raw);}});

test('draft replacement preserves newer data from another tab',()=>{const storage=store({draft:'newer'});for(const next of ['mine',null])assert.throws(()=>D.replaceDraft(storage,'draft','older',next),D.DraftConflictError);assert.equal(storage.getItem('draft'),'newer');});
test('matching draft can be updated and removed',()=>{const storage=store();let expected=D.replaceDraft(storage,'draft',null,'first');expected=D.replaceDraft(storage,'draft',expected,'second');assert.equal(storage.getItem('draft'),'second');assert.equal(D.replaceDraft(storage,'draft',expected,null),null);assert.equal(storage.getItem('draft'),null);});
test('unchanged draft avoids unnecessary storage writes',()=>{const storage=store({draft:'same'});storage.setItem=()=>{throw Error('Unexpected write');};assert.equal(D.replaceDraft(storage,'draft','same','same'),'same');});
test('archive deletion keeps entries added since the recovery panel opened',()=>{const storage=store();D.archive(storage,key,bundle('first'));const first=D.readArchive(storage,key)[0];D.archive(storage,key,bundle('second'));assert.equal(D.removeArchived(storage,key,first),true);assert.deepEqual(D.readArchive(storage,key).map(r=>r.bundle),[bundle('second')]);assert.equal(D.removeArchived(storage,key,first),false);});
