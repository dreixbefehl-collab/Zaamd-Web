// Board seats and dice presentation share the same geometry.
// Coordinates are [row,column]: two seats left-to-right; 3–6 clockwise from the top.
const seats={2:[[1,1],[1,2]],3:[[1,2],[3,3],[3,1]],4:[[1,2],[2,3],[4,2],[2,1]],5:[[1,2],[2,3],[3,3],[3,1],[2,1]],6:[[1,2],[2,3],[3,3],[4,2],[3,1],[2,1]]};
export function seatPositions(size){const p=seats[size];if(!p)throw Error('invalid_size');return p.map(x=>[...x]);}
export function diceLayout(ring,turn,target){
 const positions=seatPositions(ring.length),a=ring.indexOf(turn),b=ring.indexOf(target);
 if(a<0||b<0||a===b)throw Error('invalid_duel');
 const [ar,ac]=positions[a],[br,bc]=positions[b],vertical=ac===bc;
 const turnFirst=vertical?ar<br:ac<bc;
 const groups=[{id:turn,color:'green'},{id:target,color:'red'}];
 return {direction:vertical?'vertical':'horizontal',groups:turnFirst?groups:groups.reverse()};
}

// Attack presentation is chosen by the actual attacker's machine/form and number of dice, never the turn owner or a die face.
const attackStyles={
 '騎:1':['lunge','beam-blue-thin','beam-blue-heavy'],
 '騎:2':['slash','beam-blue-thin','lunge'],
 '騎:3':['lunge','scatter','beam-blue-thin'],
 '官':['lunge','beam-white-thin','ram'],
 '博':['lunge','beam-green-thin','beam-green-heavy'],
 '将':['lunge','slash','scatter'],
 '王':['lunge','ram','scatter'],
 '士':['lunge','ram','bullet'],
 '帝':['slash','scatter','beam-red-heavy'],
 '衛':['lunge','bullet','beam-black-heavy'],
 '軍':['lunge','slash','bullet']
};
export function attackStyle(machine,form,count){
 const key=machine==='騎'?'騎:'+([1,2,3].includes(form)?form:1):machine;
 return (attackStyles[key]??attackStyles['軍'])[Math.min(3,Math.max(1,count||1))-1];
}
export function attackVisual(events,before){
 const hit=events.find(e=>e.kind==='attack-result'),roll=events.find(e=>e.kind==='normal-roll');
 if(!hit||!roll)return null;
 const fighter=before?.players?.[hit.id],faces=hit.id===roll.turn?roll.turnFaces:roll.targetFaces;
 if(!fighter||!faces?.length)return null;
 const style=attackStyle(fighter.machine,fighter.form,faces.length);
 return {style,source:hit.id,target:hit.defender,count:faces.length,heavy:style.endsWith('-heavy')};
}

export function attackContactMs(visual){if(!visual)return 0;const style=visual.style;return visual.heavy?1000:style==='ram'?470:style==='lunge'?320:style==='slash'?380:style==='scatter'?360:style==='bullet'?230:350;}

// Remaining HP ratio determines the persistent health colour.
export function hpTone(hp,maxHp){const ratio=hp/Math.max(1,maxHp);return ratio<=.25?'critical':ratio<=.5?'low':ratio<1?'damaged':'full';}
