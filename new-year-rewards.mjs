// Pure account mutations. Caller must authenticate and commit inside the account transaction.
// Preview mutates the real owner account but uses an independent receipt and delta ledger.
// Preview authorization is exclusively supplied by the server transaction.
import {chipFields,expectBalance,PROFILE_ICONS} from './player-account.mjs';
import {paidPilots as LOCKED_PILOTS,ownedBattleRoyalPilots as ownedCards} from './fumblez-battleroyal/wallet.mjs';
export const NEW_YEAR_FORTUNES=Object.freeze([
  {
    "label": "大吉",
    "weight": 15,
    "poem": "流るるは\n良きこと\nそうで無きことも\n思えば光る\nあなたの笑顔",
    "body": "普段見ている\nいつもの景色も\nいつしか自分にとって\n大切なものに\nなって行きます。\nそれを忘れなければ\nあなたの笑顔は\n何よりも素敵なものに\nなるでしょう。"
  },
  {
    "label": "吉",
    "weight": 40,
    "poem": "照り返す\n川面を映す\nその瞳\n知らぬその奥\n恋の始まり",
    "body": "忙しく\n日々を送った先に\n何があるのか\nそれを経験した\n今だからこそ\n一度\n立ち止まり思え。\nたとえ\n人に喜ばれなくとも\nあなたがあなたを\n愛せなければ\nそこに本当の\n幸せはない。"
  },
  {
    "label": "凶",
    "weight": 40,
    "poem": "ささくれた\n心にできた\n蟠り\n珠にしいよと\n魂磨け",
    "body": "自分勝手でも\n良いではないかと\n開き直ることも\n時として\n必要かもしれない。\nだがその行先には\nひとり後悔する\nあなたしか居ない。\n全てを\n完璧にはできない。\n後悔しない生き方など\nできない。\nそれでもあなたが信じる\nその道を行け。\nあなたの本当の道を行け。"
  },
  {
    "label": "大凶",
    "weight": 5,
    "poem": "沈む日に\nあだ名を呼ばれ\n振り返る\n光眩しい\nあの日の君が",
    "body": "欲は\n思い通りに\nならないことを\n思い通りに\nしようとする。\n愛は\nそれを受け入れる。\nどちらも苦しい。\nけれど\n愛があるなら\n欲の先にも\n本当の愛が待っている。"
  }
].map(Object.freeze));
export const NEW_YEAR_GIFT=10,OMIKUJI_PRICE=10,OMIKUJI_EXPECT=50;
const JST=9*3600000;
const date=now=>new Date(now+JST);
export const newYearActive=now=>Number.isSafeInteger(now)&&date(now).getUTCFullYear()>=2027&&date(now).getUTCMonth()===0;
export const newYearYear=now=>String(date(now).getUTCFullYear());
export const PREVIEW_KEY='preview-2027';
export const newYearPreviewActive=now=>Number.isSafeInteger(now)&&now>=Date.parse('2026-12-28T00:00:00+09:00')&&now<Date.parse('2027-01-01T00:00:00+09:00');
const activeKey=(now,preview)=>preview?(newYearPreviewActive(now)?PREVIEW_KEY:null):(newYearActive(now)?newYearYear(now):null);
const receipt=(p,year)=>p.newYearEvents?.[year]??{};
const save=(p,year,r)=>({...p,newYearEvents:{...p.newYearEvents,[year]:r}});
const ok=(player,r)=>({ok:true,player,receipt:r});
const fail=(error)=>({ok:false,error});
export function omikujiExpiry(now){const d=date(now);d.setUTCFullYear(d.getUTCFullYear()+1);return d.getTime()-JST;}
function pick(n,rng){const value=rng();if(!Number.isFinite(value)||value<0||value>=1)throw Error('invalid_rng');return Math.floor(value*n);}
export function selectFortune(rng){let n=pick(100,rng);for(const f of NEW_YEAR_FORTUNES){if(n<f.weight)return f;n-=f.weight;}throw Error('invalid_fortune');}
export function newYearGift(p,now,{preview=false}={}){
 const y=activeKey(now,preview);if(!p?.id||!y)return fail('closed');
 const r=receipt(p,y);if(preview&&r.reversedAt!==undefined)return fail('closed');if(r.giftAt!==undefined)return ok(p,r);
 const chips=chipFields(p).chips+NEW_YEAR_GIFT;if(!Number.isSafeInteger(chips))return fail('balance_limit');
 const next={...r,giftAt:now,...(preview?{previewLedger:{...r.previewLedger,giftChips:NEW_YEAR_GIFT}}:{})};return ok(save({...p,chips},y,next),next);
}
export function drawOmikuji(p,now,rng,{preview=false}={}){
 const y=activeKey(now,preview);if(!p?.id||!y)return fail('closed');
 const r=receipt(p,y);if(preview&&r.reversedAt!==undefined)return fail('closed');if(r.draw)return ok(p,r);
 const chips=chipFields(p).chips;if(chips<OMIKUJI_PRICE)return fail('insufficient_balance');
 const f=selectFortune(rng);
 const draw={label:f.label,poem:f.poem,body:f.body,drawnAt:now,expiresAt:omikujiExpiry(now)};
 const next={...r,draw,...(preview?{previewLedger:{...r.previewLedger,spentChips:OMIKUJI_PRICE}}:{})};return ok(save({...p,chips:chips-OMIKUJI_PRICE},y,next),next);
}
// Reward selection uses current ownership at opening; retries return the original receipt.
// Opening an already issued omamori does not equip again or award again.
export function openOmamori(p,now,year,rng,{preview=false}={}){
 if(!p?.id||!Number.isSafeInteger(now)||typeof year!=='string'||(preview?year!==PREVIEW_KEY||!newYearPreviewActive(now):!/^\d{4}$/.test(year)))return fail('closed');
 const r=receipt(p,year);if(!r.draw||now<r.draw.drawnAt||now>=r.draw.expiresAt)return fail('closed');
 if(r.reward)return ok(p,r);
 // Initial opening is restricted to the event month; profile reopening remains read-only.
 if(year!==activeKey(now,preview))return fail('closed');
 const owned=ownedCards(p),available=LOCKED_PILOTS.filter(id=>!owned.includes(id));
 const card=available.length?available[pick(available.length,rng)]:null;
 const displayCard=card??LOCKED_PILOTS[pick(LOCKED_PILOTS.length,rng)];
 const icon=PROFILE_ICONS[pick(PROFILE_ICONS.length,rng)],expect=card?0:OMIKUJI_EXPECT;
 const balance=expectBalance(p)+expect;if(!Number.isSafeInteger(balance))return fail('balance_limit');
 const next={...r,reward:{card,displayCard,icon,expect,openedAt:now},...(preview?{previewLedger:{...r.previewLedger,expect,addedCard:card,addedIcon:chipFields(p).ownedIcons.includes(icon)?null:icon,previousIcon:p.icon??'guest',equippedIcon:icon}}:{})};
 const player={...p,ownedIcons:[...new Set([...chipFields(p).ownedIcons,icon])],icon,expect:balance};
 if(card)player.ownedBattleRoyalPilots=[...owned,card];
 return ok(save(player,year,next),next);
}
export function privateOmikujiHistory(p,now){
 return Object.entries(p?.newYearEvents??{}).filter(([y,r])=>/^\d{4}$/.test(y)&&r?.draw&&r.draw.drawnAt<=now&&now<r.draw.expiresAt).map(([year,r])=>({year,draw:r.draw,reward:r.reward??null})).sort((a,b)=>b.draw.drawnAt-a.draw.drawnAt);
}

// Internal maintenance helper. Not exposed as an HTTP mode. Caller must
// verify the account owner, get explicit authorization and check live matches
// and subsequent grants before supplying verifiedCard/verifiedIcon.
export function reverseNewYearPreview(p,now,{verifiedCard=false,verifiedIcon=false}={}){
 const r=p?.newYearEvents?.[PREVIEW_KEY],l=r?.previewLedger;
 if(!p?.id||!Number.isSafeInteger(now))return fail('invalid_preview');
 if(r?.reversedAt!==undefined)return ok(p,r);
 if(r?.promotedAt!==undefined)return fail('retained_as_2027');
 if(!l)return fail('no_preview');
 const chips=chipFields(p).chips-(l.giftChips??0)+(l.spentChips??0),expect=expectBalance(p)-(l.expect??0);
 if(!Number.isSafeInteger(chips)||chips<0||!Number.isSafeInteger(expect)||expect<0)return fail('balance_conflict');
 const later=Object.entries(p.newYearEvents).filter(([key])=>key!==PREVIEW_KEY).map(([,entry])=>entry?.reward).filter(Boolean);
 if(l.addedCard&&(!verifiedCard||p.battleRoyalDeck?.includes(l.addedCard)||later.some(x=>x.card===l.addedCard)))return fail('card_conflict');
 if(l.addedIcon&&(!verifiedIcon||later.some(x=>x.icon===l.addedIcon)))return fail('icon_conflict');
 const ownedIcons=chipFields(p).ownedIcons.filter(id=>id!==l.addedIcon);
 let icon=p.icon;
 if(r.reward&&icon===l.equippedIcon)icon=l.previousIcon==='guest'||ownedIcons.includes(l.previousIcon)?l.previousIcon:'guest';
 const player={...p,chips,expect,ownedIcons,icon};
 if(l.addedCard)player.ownedBattleRoyalPilots=ownedCards(p).filter(id=>id!==l.addedCard);
 const next={reversedAt:now,previewLedger:l};
 return ok(save(player,PREVIEW_KEY,next),next);
}

// Explicit owner decision on 2026-12-28: retain the completed preview as the 2027 result.
// Caller must verify the immutable owner ID. No reward or balance is changed.
export function retainCompleted2027Preview(p,now){
 const r=p?.newYearEvents?.[PREVIEW_KEY];
 if(!p?.id||!Number.isSafeInteger(now)||!r||r.reversedAt!==undefined||r.promotedAt!==undefined||p.newYearEvents['2027']||!Number.isSafeInteger(r.giftAt)||!r.draw||!r.reward)return p;
 if(!newYearPreviewActive(r.giftAt)||!newYearPreviewActive(r.draw.drawnAt)||!newYearPreviewActive(r.reward.openedAt))return p;
 if(now<r.reward.openedAt)return p;
 return {...p,newYearEvents:{...p.newYearEvents,[PREVIEW_KEY]:{...r,promotedAt:now},'2027':{giftAt:r.giftAt,draw:r.draw,reward:r.reward,retainedFromPreview:true}}};
}
