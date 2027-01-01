// Shared by the entry form and authoritative matchmaking server.
// Preserve existing ASCII case-insensitive room keys; normalize composed kana.
export function normalizePasswordCode(value){
 if(typeof value!=='string'||value.length>128||/[\p{Cc}\p{Cf}\p{Cs}\p{Zl}\p{Zp}]/u.test(value))return null;
 const code=value.trim().normalize('NFC').replace(/[a-z]/g,c=>c.toUpperCase());
 const length=Array.from(code).length;
 return length>=1&&length<=16?code:null;
}
