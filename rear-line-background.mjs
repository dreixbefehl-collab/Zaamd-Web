import {chipFields,expectBalance,spendShopPrice,validShopCurrency} from './player-account.mjs';
export const BACKGROUNDS=Object.freeze([['default','標準',0],['wasteland','荒野',30],['hangar','格納庫',30],['palace','王宮',30],['moonflowers','月夜の花畑',30],['crystal','水晶洞窟',30],['aurora','オーロラ',30],['teddy','クマのぬいぐるみ',30],['hotspring','温泉',30],['vault','黄金の金庫',150]].map(([id,name,price])=>Object.freeze({id,name,price})));
export const BACKGROUNDS_READY=true; // Main Pages deployment 47459991580 verified and extracted all nine assets.
export const backgroundUrl=id=>BACKGROUNDS.some(b=>b.id===id&&b.price>0)?'https://dreixbefehl-collab.github.io/Zaamd-Web/assets/profile-backgrounds/'+id+'.webp':null;
export function backgroundFields(p){
 const ownedBackgrounds=BACKGROUNDS.filter(b=>b.price>0&&Array.isArray(p.ownedBackgrounds)&&p.ownedBackgrounds.includes(b.id)).map(b=>b.id);
 return {ownedBackgrounds,background:ownedBackgrounds.includes(p.background)?p.background:'default'};
}
export function changeBackground(p,action,id,ready=BACKGROUNDS_READY,currency='CHIP'){
 if(!validShopCurrency(currency))return 'invalid_currency';
 const b=BACKGROUNDS.find(b=>b.id===id);if(!b)return 'invalid_background';
 const {ownedBackgrounds}=backgroundFields(p);
 if(action==='equip'){
  if(id!=='default'&&!ownedBackgrounds.includes(id))return 'not_owned';
  if(id!=='default'&&!ready)return 'assets_pending';
  p.background=id;return null;
 }
 if(action!=='exchange'||b.price===0)return 'invalid_background';
 if(ownedBackgrounds.includes(id))return null;
 if(!ready)return 'assets_pending';
 const error=spendShopPrice(p,b.price,currency);if(error)return error;
 p.ownedBackgrounds=[...ownedBackgrounds,id];return null;
}
export function backgroundShop(p){return {chips:chipFields(p).chips,expect:expectBalance(p),...backgroundFields(p),catalog:BACKGROUNDS,ready:BACKGROUNDS_READY}}
