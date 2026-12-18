export const FUMBLEZ_ASSET_BASE='https://dreixbefehl-collab.github.io/Zaamd-Web/fumblez/';
export function fumblezPage(template,requestUrl,{streak=false,expansion=false,royalPairs=false,customization=false,patches=false,cpuCustomization=false}={}){
 const url=new URL(requestUrl),origin=url.origin,watch=url.pathname==='/fumblez-watch';
 if(!template.includes('<head>')||!template.includes('<body>'))throw Error('fumblez_template_changed');
 const page=template.replace('<head>','<head><base href="'+FUMBLEZ_ASSET_BASE+'">')
  .replace('<body>',watch?'<body data-arena-watch="1">':'<body data-arena-entry="1" data-fumblez-menu="1"'+(streak?' data-fumblez-streak="1"':'')+(expansion?' data-fumblez-expansion="1"':'')+(royalPairs?' data-fumblez-royal-pairs="1"':'')+(customization?' data-fumblez-customization="1"':'')+(patches?' data-fumblez-patches="1"':'')+(cpuCustomization?' data-fumblez-cpu-customization="'+(cpuCustomization===21?21:cpuCustomization===20?20:cpuCustomization===19?19:cpuCustomization===18?18:cpuCustomization===17?17:cpuCustomization===16?16:cpuCustomization===15?15:cpuCustomization===14?14:cpuCustomization===13?13:cpuCustomization===12?12:cpuCustomization===11?11:cpuCustomization===10?10:cpuCustomization===9?9:cpuCustomization===8?8:cpuCustomization===7?7:cpuCustomization===6?6:cpuCustomization===5?5:cpuCustomization===4?4:cpuCustomization===3?3:cpuCustomization===2?2:1)+'"':'')+'>')
  .replace('href="../index.html"','href="'+origin+'/rear-home"')
  .replaceAll('href="/arena"','href="'+origin+'/arena"')
  .replaceAll('href="/player"','href="'+origin+'/player"');
 return {page,headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"no-store","Content-Security-Policy":"default-src 'none'; base-uri https://dreixbefehl-collab.github.io; style-src 'unsafe-inline' https://dreixbefehl-collab.github.io/Zaamd-Web/fumblez/; script-src 'unsafe-inline' https://dreixbefehl-collab.github.io/Zaamd-Web/fumblez/; connect-src 'self'; img-src https://dreixbefehl-collab.github.io/Zaamd-Web/ data:; media-src https://dreixbefehl-collab.github.io/Zaamd-Web/; frame-ancestors 'none'","Referrer-Policy":"no-referrer","X-Content-Type-Options":"nosniff"}};
}
