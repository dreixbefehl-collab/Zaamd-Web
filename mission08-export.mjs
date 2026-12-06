// Read-only extraction from the browser that played MISSION 08.
export const exportKey='zaamd-web.mission08.growth.v1';
export function extractMission08(raw){
 if(typeof raw!=='string'||raw.length>65536)return null;
 try{
  const p=JSON.parse(raw);
  if(p.version!==1||!Number.isSafeInteger(p.losses)||p.losses<0||!Array.isArray(p.entries))return null;
  const entries=p.entries.filter(e=>Array.isArray(e)&&typeof e[0]==='string'&&Number.isInteger(e[1])&&e[1]>=1&&e[1]<=4);
  return {format:'zaamd-mission08-learning-v1',mission:'mission08',version:1,losses:p.losses,entries};
 }catch{return null}
}
export function mission08ExportPage(){
 return `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>MISSION 08 CPU EXPORT</title><style>body{background:#141a24;color:#eee;font-family:system-ui,sans-serif;margin:0;padding:24px}main{max-width:520px;margin:auto}h1{font-size:24px;color:#e6d4a0}button,a{display:block;padding:16px;border:1px solid #a99865;background:#263142;color:#eee;text-align:center;border-radius:6px;font-size:16px;text-decoration:none;margin-top:12px}textarea{width:100%;box-sizing:border-box;min-height:100px;background:#10151e;color:#ddd}button:disabled{opacity:.5}small{color:#bdc5d1}</style></head><body><main><h1>MISSION 08 CPU EXPORT</h1><p>このブラウザで育てたCPUの敗戦学習だけを取り出します。アカウント・CHIP・クリア状況には触れません。</p><p id="status">確認中…</p><button id="save" disabled>学習データを保存</button><button id="copy" disabled>コピー用データを表示</button><textarea id="data" readonly hidden></textarea><small>保存したJSONファイルを開発担当に渡してください。データはこのページから送信されません。</small><a href="/rear-home">交流サイトへ戻る</a></main><script>
const extractMission08=${extractMission08.toString()};
const status=document.getElementById('status'),save=document.getElementById('save'),copy=document.getElementById('copy'),area=document.getElementById('data');
let payload=null;try{payload=extractMission08(localStorage.getItem(${JSON.stringify(exportKey)}))}catch{}
if(!payload){status.textContent='このブラウザにMISSION 08の学習データが見つかりません。同じブラウザで開いてください。'}else{
const data=JSON.stringify(payload);status.textContent='CPU Lv.'+Math.min(5,1+payload.losses)+' / CPU敗戦 '+payload.losses+' 回 / 記憶 '+payload.entries.length+' 件';
save.disabled=false;copy.disabled=false;
save.onclick=()=>{const url=URL.createObjectURL(new Blob([data],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='mission08-trained-cpu.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)};
copy.onclick=()=>{area.hidden=false;area.value=data;area.focus();area.select()};
}
</script></body></html>`;
}
