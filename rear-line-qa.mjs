// Original REAR LINE v1.4 question catalog. Prices for the website are not yet approved.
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
].map(([id,label,answers])=>Object.freeze({id,label,answers:Object.freeze(answers.split('/'))})));
export const MAX_QA=5,FREE_ANSWERS=5;
export function validAnswers(input){
 if(!Array.isArray(input)||input.length>MAX_QA)return false;
 const seen=new Set();
 for(const a of input){
  if(!a||typeof a!=='object'||Array.isArray(a)||Object.keys(a).length!==2||!Object.hasOwn(a,'question')||!Object.hasOwn(a,'answer'))return false;
  if(!QUESTIONS.some(q=>q.id===a.question)||seen.has(a.question)||!Number.isInteger(a.answer)||a.answer<0||a.answer>=FREE_ANSWERS)return false;
  seen.add(a.question);
 }
 return true;
}
export function qaFields(p){return validAnswers(p?.profileQA)?p.profileQA.map(({question,answer})=>({question,answer})):[]}
export function publicQA(p){return qaFields(p).map(({question,answer})=>{const q=QUESTIONS.find(q=>q.id===question);return {question:q.label,answer:q.answers[answer]}})}
export function qaEditor(p){return {catalog:QUESTIONS,selected:qaFields(p),max:MAX_QA,free:FREE_ANSWERS}}
