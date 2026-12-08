const NEWS_ID='news-fumblez-launch';
export function releaseDate(value){
 if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
 const d=new Date(value+'T00:00:00Z');
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===value?value:null;
}
const title='FUMBLEZ 登場！ 4機のチームで、ダイスバトルに挑め！';
const dateLabel=d=>d.replaceAll('-','.');
export function fumblezNews(html,date,origin){
 if(!releaseDate(date)||html.includes('id="'+NEWS_ID+'"'))return html;
 const marker='<div aria-label="公式ニュース一覧">';
 if(!html.includes(marker))throw Error('fumblez_news_marker_missing');
 const href=new URL('/fumblez',origin).href;
 return html.replace(marker,marker+`\n<details class="news" id="${NEWS_ID}"><summary><div class="meta"><time class="date" datetime="${date}">${dateLabel(date)}</time><span class="category">NEW GAME</span></div><h2>${title}</h2></summary><div class="detail">
 <p>鋼王騎帝 -ツァームド- の公式交流サイトに、新たなゲーム『FUMBLEZ（ファンブルズ）』が登場！ 4機体・4人のパイロットでチームを組み、ダイスで決まる自動カードバトルに挑もう。</p>
 <h3>CPU BATTLE</h3><p>自分とCPUの両チームを自由に編成。機体、パイロット、ダイス配分を組み合わせ、さまざまな戦術を研究できます。未指定の項目はランダムでもOK！</p>
 <h3>TEAM EDIT &amp; ARENA</h3><p>登録プレイヤーは出撃チームを保存して出撃準備をONにすると、オンライン時に自動放送の抽選対象になります。放送ではチームの編成を見て勝敗を予想したり、NICEで応援したりできます。</p>
 <p>CHIP・EXPECTとランキングは既存のEXPECT Z ARENAと共通。予想は任意で、観戦だけでも楽しめます。開催はオンライン人数や通信保護の状況によって制限されます。</p>
 <h3>RULE &amp; CARD LIST</h3><p>全22種類のカード画像とルールを閲覧できます。新たな戦闘BGMもSOUNDに追加！</p>
 <p>チームを編成し、あなたの戦術を見つけよう！</p><a class="link" href="${href}">FUMBLEZへ</a></div></details>`);
}
export function fumblezLatest(html,date){
 if(!releaseDate(date))return html;
 const pattern=/<!-- LATEST_NEWS_START -->[\s\S]*?<!-- LATEST_NEWS_END -->/;
 if(!pattern.test(html))throw Error('fumblez_latest_marker_missing');
 return html.replace(pattern,`<!-- LATEST_NEWS_START --><a id="latestNews" href="news.html#${NEWS_ID}"><span class="latest-news-meta"><span>LATEST NEWS</span><time datetime="${date}">${dateLabel(date)}</time></span><strong>${title}</strong><span class="latest-news-more">詳しく見る ›</span></a><!-- LATEST_NEWS_END -->`);
}
export function fumblezSound(html,enabled){
 if(enabled)return html.replace('全18曲。','全22曲。');
 return html.replace(/<!-- FUMBLEZ_SOUND_START -->[\s\S]*?<!-- FUMBLEZ_SOUND_END -->/,'').replace('全22曲。','全18曲。');
}
