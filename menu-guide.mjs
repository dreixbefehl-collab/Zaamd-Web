// Per-menu first-visit guides, no server state and no game-rule changes.
const homeGuides=[
 ['training','TRAINING','trPage','基本操作を学んだらMISSIONへ。クリア状況に応じて次のミッションが解禁されます。'],
 ['local','LOCAL','lcPage','同じ端末を交代で使う対戦です。ジャンケン、ユニット選択、先後決めから始めましょう。'],
 ['database','DATABASE','db','機体やパイロットの情報、駒の行動範囲を確認できます。気になる項目をタップしてください。'],
 ['rule','RULE','rulePage','基本ルールを確認できます。駒の動きはDATABASE、実際の操作はTRAININGで覚えましょう。'],
 ['movie','MOVIE','moviePage','公式映像を視聴できます。再生ボタンを押すとYouTubeに接続します。']
];
export function menuGuides(url){
 const u=new URL(url),p=u.pathname;
 if(p==='/rear-home')return homeGuides;
 if(p==='/player')return [['player','PLAYER','main','登録・ログインすると、名前・アイコン・一言を設定できます。戦績やチップは登録したアカウントに保存されます。']];
 if(p==='/test'&&u.searchParams.get('challenge')==='1')return [['rear-battle','REAR LINE BATTLE','main','お互いに準備完了を押して対戦開始！ 登録者が勝利すると10 CHIPを獲得できます。']];
 if(p==='/test')return u.searchParams.get('online')==='1'?[['online','ONLINE','main','相手を自動で探します。マッチング待ちの間はCPU戦を楽しめます。対人戦が始まったら画面の案内に従ってください。']]:[['friend','FRIEND','main','部屋を作ると6桁のコードが発行されます。友達に伝えるか、友達から受け取ったコードで参加しましょう。']];
 if(p==='/practice')return [['practice','CPU戦','main','NORMAL・HARD・GAMERから難易度を選べます。CPU戦で操作や戦術を練習しましょう。']];
 if(p==='/community')return [['community','COMMUNITY','main','スレッドを選んで書き込み、または新しい話題を立てましょう。登録者は登録名・投稿時のアイコンで参加できます。ネタバレは題名に明記し、ルールを守って交流しましょう。']];
 if(p==='/rear-info/news.html')return [['news','NEWS','main','最新の更新情報や開発状況を確認できます。記事の題名をタップすると詳細が開きます。']];
 if(p==='/rear-info/sound.html')return [['sound','SOUND','main','曲名をタップして試聴できます。もう一度タップすると停止・一時停止できます。音源は再生時に読み込みます。']];
 if(p.startsWith('/rear-mission/'))return [['mission','MISSION','main','各ミッションの勝利条件を確認してから挑戦しましょう。クリアすると次のミッションが解禁されます。']];
 return [];
}
const style='<style>.menu-guide{margin:8px 0;padding:0;text-align:left;color:#eee;font:13px/1.6 system-ui,sans-serif}.menu-guide-toggle,.menu-guide-close{min-height:34px;border:1px solid #9c8858;border-radius:5px;background:#252d38;color:#e6d4a0;padding:4px 10px;font:inherit;cursor:pointer}.menu-guide-panel{margin:5px 0;padding:10px;border:1px solid #e6d4a0;border-radius:6px;background:#202938}.menu-guide-panel strong{display:block;color:#e6d4a0}.menu-guide-panel p{margin:5px 0;color:#eee;text-align:left;font:inherit}.menu-guide [hidden]{display:none!important}body.lc-match #lcPage>.menu-guide,#trPage:has(#trLesson:not([hidden]))>.menu-guide{display:none!important}</style>';
export function withMenuGuide(html,requestUrl){
 const steps=menuGuides(requestUrl);
 if(!steps.length||!html.includes('</body>'))return html;
 const script='<script>(()=>{const steps='+JSON.stringify(steps)+';'+String.raw`if(window.top!==window)return;const prefix='zaamd-web.menu-guide.v1.';for(const [id,title,target,copy] of steps){const host=target==='main'?(document.querySelector('main')||document.body):document.getElementById(target);if(!host)continue;const root=document.createElement('div');root.className='menu-guide';root.dataset.guide=id;const open=document.createElement('button');open.type='button';open.className='menu-guide-toggle';open.textContent='？ ガイド';const panel=document.createElement('div');panel.className='menu-guide-panel';panel.hidden=true;panel.id='menu-guide-panel-'+id;open.setAttribute('aria-controls',panel.id);open.setAttribute('aria-expanded','false');const heading=document.createElement('strong');heading.textContent=title+' GUIDE';const p=document.createElement('p');p.textContent=copy;const close=document.createElement('button');close.type='button';close.className='menu-guide-close';close.textContent='閉じる';panel.append(heading,p,close);root.append(open,panel);const key=prefix+id;function seen(){for(const n of ['localStorage','sessionStorage'])try{if(window[n].getItem(key)==='1')return true}catch{}return false}function remember(){for(const n of ['localStorage','sessionStorage'])try{window[n].setItem(key,'1');return}catch{}}function show(){panel.hidden=false;open.setAttribute('aria-expanded','true');remember()}function hide(){panel.hidden=true;open.setAttribute('aria-expanded','false')}open.onclick=()=>panel.hidden?show():hide();close.onclick=hide;if(target==='main'){const h=host.querySelector('h1');if(h&&h.parentElement===host)h.after(root);else host.prepend(root)}else{const first=host.firstElementChild;if(first)first.after(root);else host.prepend(root)}let checked=false;function check(){if(host.hidden||!host.getClientRects().length){if(checked)hide();return}if(checked)return;checked=true;if(!seen())show();if(target==='main')observer.disconnect()}const observer=new MutationObserver(check);observer.observe(host,{attributes:true,attributeFilter:['hidden','style','class']});check()}})();</script>`;
 return html.replace('</head>',style+'</head>').replace('</body>',script+'</body>');
}
