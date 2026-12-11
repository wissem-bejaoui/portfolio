/* Recovery storage is independent of the active draft. Never replace unreadable data. */
(() => {
 'use strict';
 const object=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
 const validBundle=value=>object(value)&&value.schemaVersion===1&&object(value.files);
 function readArchive(storage,key){
  const raw=storage.getItem(key),rows=raw===null?[]:JSON.parse(raw);
  if(!Array.isArray(rows)||rows.some(entry=>!object(entry)||typeof entry.date!=='string'||!validBundle(entry.bundle)))throw Error('Invalid recovery archive');
  return rows;
 }
 function archive(storage,key,bundle){
  if(!validBundle(bundle))throw Error('Invalid recovery bundle');
  const rows=readArchive(storage,key),encoded=JSON.stringify(bundle);
  if(rows.some(entry=>JSON.stringify(entry.bundle)===encoded))return false;
  rows.push({date:new Date().toISOString(),bundle});
  storage.setItem(key,JSON.stringify(rows));return true;
 }
 function prepareReload({conflict,dirty,confirm,archiveCurrent}){
  if(conflict){
   if(!confirm(dirty?'Reload and archive your current changes? Stored recovery data will be preserved.':'Reload without deleting stored recovery data?'))return null;
   if(dirty)archiveCurrent();
   return {discard:false};
  }
  if(dirty&&!confirm('Reload from source and discard local changes?'))return null;
  return {discard:true};
 }
 globalThis.PortfolioDrafts={readArchive,archive,prepareReload};
})();
