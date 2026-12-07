import template from './mission08.html';
import {devicePage,origin,policy} from './mission08-device-page.mjs';
export default {fetch(request){
 const url=new URL(request.url);
 if(url.origin!==origin||url.pathname!=='/'||request.method!=='GET')return new Response('Not found',{status:404,headers:{'Cache-Control':'no-store'}});
 const lv=url.searchParams.get('level');
 if(lv!==null&&!['1','2','3','4','5'].includes(lv))return new Response('Invalid level',{status:400});
 try{return new Response(devicePage(template,lv),{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Security-Policy':policy,'X-Robots-Tag':'noindex, nofollow','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff'}})}
 catch{return new Response('Preview unavailable',{status:503})}
}};
