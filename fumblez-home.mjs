// Only composed by the Worker after the independent Fumblez release flag is on.
export function fumblezHomeLink(html,origin){
 if(html.includes('id="fumblezEntrance"'))return html;
 const marker='<!-- LATEST_NEWS_START -->';
 if(!html.includes(marker))throw Error('fumblez_home_marker_missing');
 const href=new URL('/fumblez',origin).href;
 return html.replace(marker,`<style>#fumblezEntrance{display:block;max-width:540px;margin:14px auto 0;padding:17px 10px;text-align:center;text-decoration:none;color:#f4dba4;background:linear-gradient(115deg,#22202a,#3b2c1c 50%,#22202a);border:2px solid #bca16b;border-radius:9px;box-shadow:inset 0 0 18px #0007}#fumblezEntrance strong{display:block;font:bold clamp(27px,8vw,43px)/1.2 Georgia,serif;letter-spacing:.12em}#fumblezEntrance span{display:block;font-size:12px;margin-top:5px}#fumblezEntrance small{display:block;margin-top:9px;font-weight:bold;color:#ffe7b0}#fumblezEntrance:focus-visible{outline:2px solid #ffe7b0;outline-offset:3px}</style><a id="fumblezEntrance" href="${href}"><strong>FUMBLEZ</strong><span>ファンブルズ ｜ 4対4 自動カードバトル</span><small>PLAY ›</small></a>`+marker);
}
