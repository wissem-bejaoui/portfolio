/* Validate immutable media before serving full or partial responses. */
import {mediaType,uploadPath} from './media.mjs';
export async function mediaResponse(bytes,path,request,security={}){
 const type=mediaType(path);
 if(!type||await uploadPath(bytes,type)!==path)throw Error('Media integrity check failed');
 const total=bytes.byteLength,headers=new Headers({...security,'Content-Type':type,'Accept-Ranges':'bytes','X-Content-Type-Options':'nosniff'});
 const range=request.headers.get('Range');
 if(request.method==='GET'&&range){
  const match=/^bytes=(\d*)-(\d*)$/.exec(range);
  let start=0,end=total-1;
  const validNumber=s=>/^\d+$/.test(s)&&Number.isSafeInteger(Number(s));
  let valid=!!match&&!!(match[1]||match[2]);
  if(valid&&match[1]){
   valid=validNumber(match[1])&&(!match[2]||validNumber(match[2]));
   start=Number(match[1]);if(match[2])end=Math.min(end,Number(match[2]));
  }else if(valid){valid=validNumber(match[2])&&Number(match[2])>0;start=Math.max(0,total-Number(match[2]));}
  if(!valid||start>=total||end<start){headers.set('Content-Range','bytes */'+total);return new Response(null,{status:416,headers});}
  headers.set('Content-Range','bytes '+start+'-'+end+'/'+total);headers.set('Content-Length',String(end-start+1));
  return new Response(bytes.subarray(start,end+1),{status:206,headers});
 }
 headers.set('Content-Length',String(total));
 return new Response(request.method==='HEAD'?null:bytes,{headers});
}
