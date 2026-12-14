// Original REAR LINE v1.4 question catalog; website prices approved 2026-12-05.
import {chipFields,expectBalance,spendShopPrice,validShopCurrency} from './player-account.mjs';
const premium=Object.freeze({dream:[7,8],reason:[7,9],like:[8,9],dislike:[7,9],role:[7,8,9],self:[8,9],want:[8,9],value:[8,9],motto:[8,9],peace:[7,9]});
export const QUESTIONS=Object.freeze([
 ['dream','将来の夢','英雄/皇帝/金持ち/平和に暮らす/旅人/隠居/有名人/無職/赤ちゃん/特にない'],
 ['reason','戦う理由','正義/仲間のため/生きるため/強くなるため/金のため/モテたい/暇つぶし/断れなかった/なんとなく/忘れた'],
 ['like','好きなもの','勝利/仲間/チップ/Z/ごはん/睡眠/お金/静かな時間/自分/何もしたくない時間'],
 ['dislike','苦手なもの','敗北/朝/強い相手/集団行動/面倒ごと/空腹/説教/努力/人付き合い/だいたい全部'],
 ['role','戦場での役割','エース/参謀/守備役/切り込み隊長/支援役/囮/応援/見学/帰りたい人/たまたま来た人'],
 ['self','自分を一言で','天才/凡人/努力家/平和主義/危険人物/自由人/人見知り/負けず嫌い/赤ちゃん/わからない'],
 ['want','欲しいもの','強さ/お金/チップ/仲間/愛/自由/休み/新しいZ/睡眠時間/全部'],
 ['value','大事なもの','仲間/家族/誇り/約束/命/自由/お金/自分/ごはん/特にない'],
 ['motto','座右の銘','勝てばいい/生きて帰る/急がば回れ/明日は明日の風が吹く/やる時はやる/なんとかなる/無理はしない/寝れば治る/金がすべて/知らんけど'],
 ['peace','もし戦争が終わったら','旅に出る/家に帰る/店を開く/のんびり暮らす/結婚する/Zを降りる/いっぱい寝る/働かない/また戦う/何も考えてない']
].map(([id,label,answers])=>Object.freeze({id,label,answers:Object.freeze(answers.split('/')),prices:Object.freeze(answers.split('/').map((_,i)=>i<5?0:premium[id].includes(i)?10:5))})));
export const MAX_QA=5,FREE_ANSWERS=5;
export function validAnswers(input){
 if(!Array.isArray(input)||input.length>MAX_QA)return false;
 const seen=new Set();
 for(const a of input){
  if(!a||typeof a!=='object'||Array.isArray(a)||Object.keys(a).length!==2||!Object.hasOwn(a,'question')||!Object.hasOwn(a,'answer'))return false;
  if(!QUESTIONS.some(q=>q.id===a.question)||seen.has(a.question)||!Number.isInteger(a.answer)||a.answer<0||a.answer>=10)return false;
  seen.add(a.question);
 }
 return true;
}
const key=({question,answer})=>question+':'+answer;
const price=({question,answer})=>QUESTIONS.find(q=>q.id===question).prices[answer];
export function ownedAnswers(p){
 const raw=Array.isArray(p?.ownedQA)?p.ownedQA:[];
 return QUESTIONS.flatMap(q=>q.prices.map((v,i)=>v>0&&raw.includes(q.id+':'+i)?q.id+':'+i:null).filter(Boolean));
}
export function qaFields(p){const owned=ownedAnswers(p);return validAnswers(p?.profileQA)?p.profileQA.filter(a=>price(a)===0||owned.includes(key(a))).map(({question,answer})=>({question,answer})):[]}
export function publicQA(p){return qaFields(p).map(({question,answer})=>{const q=QUESTIONS.find(q=>q.id===question);return {question:q.label,answer:q.answers[answer]}})}
export function qaEditor(p){return {catalog:QUESTIONS,selected:qaFields(p),max:MAX_QA,chips:chipFields(p).chips,expect:expectBalance(p),owned:ownedAnswers(p)}}
export function saveQA(p,selected,maxCost,currency='CHIP'){
 if(!validShopCurrency(currency))return 'invalid_currency';
 if(!validAnswers(selected)||!Number.isSafeInteger(maxCost)||maxCost<0||maxCost>MAX_QA*10)return 'invalid_answers';
 const owned=ownedAnswers(p),pending=selected.filter(a=>price(a)>0&&!owned.includes(key(a))),total=pending.reduce((sum,a)=>sum+price(a),0);
 if(total>maxCost)return 'price_changed';
 const error=spendShopPrice(p,total,currency);if(error)return error;
 p.ownedQA=[...owned,...pending.map(key)];p.profileQA=selected.map(({question,answer})=>({question,answer}));
 return null;
}
