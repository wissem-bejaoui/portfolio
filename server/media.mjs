/* Immutable, content-addressed public raster images and short video files. */
export const MAX_UPLOAD=4*1024*1024;
const mime={png:'image/png',jpg:'image/jpeg',webp:'image/webp',gif:'image/gif',mp4:'video/mp4',webm:'video/webm'};
export const mediaType=path=>{const m=/^assets\/uploads\/[a-f0-9]{64}\.(png|jpg|webp|gif|mp4|webm)$/.exec(path);return m?mime[m[1]]:null;};
export function identify(bytes,type){
 if(!(bytes instanceof Uint8Array)||bytes.length<16||bytes.length>MAX_UPLOAD)return null;
 const at=(n,...values)=>values.every((v,i)=>bytes[n+i]===v);
 const text=(n,s)=>at(n,...Array.from(s,c=>c.charCodeAt(0)));
 let ext=null;
 if(at(0,137,80,78,71,13,10,26,10)&&text(12,'IHDR'))ext='png';
 else if(at(0,255,216,255)&&at(bytes.length-2,255,217))ext='jpg';
 else if(text(0,'RIFF')&&text(8,'WEBP')&&(text(12,'VP8 ')||text(12,'VP8L')||text(12,'VP8X')))ext='webp';
 else if(text(0,'GIF87a')||text(0,'GIF89a'))ext='gif';
 else if(text(4,'ftyp')&&new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(0)>=16)ext='mp4';
 else if(at(0,26,69,223,163))ext='webm';
 return ext&&mime[ext]===type?ext:null;
}
export async function uploadPath(bytes,type){
 const ext=identify(bytes,type);if(!ext)return null;
 const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));
 return 'assets/uploads/'+Array.from(digest,b=>b.toString(16).padStart(2,'0')).join('')+'.'+ext;
}
export function base64(bytes){
 if(typeof bytes.toBase64==='function')return bytes.toBase64();
 const chunks=[];for(let i=0;i<bytes.length;i+=24576)chunks.push(btoa(String.fromCharCode(...bytes.subarray(i,i+24576))));
 return chunks.join('');
}
