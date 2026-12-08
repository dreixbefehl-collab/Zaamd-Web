export const BATTLE_TRACKS=Object.freeze([
 {title:'Fumblez1',file:'../Fumblez1.mp3'},
 {title:'Fumblez2',file:'../Fumblez2.mp3'},
 {title:'Fumblez3',file:'../Fumblez3.mp3'},
 {title:'Fumblez4',file:'../Fumblez4.mp3'},
 {title:'ベビ・インスト',file:'../community-bgm/community-01.mp3'}
]);
export function shuffleTracks(random=Math.random,previous=null){
 const tracks=BATTLE_TRACKS.slice();
 for(let i=tracks.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[tracks[i],tracks[j]]=[tracks[j],tracks[i]];}
 if(tracks[0].file===previous){[tracks[0],tracks[1]]=[tracks[1],tracks[0]];}
 return tracks;
}
export function createBattleBgm(audio,notify=()=>{},random=Math.random){
 // Keep effect cues intelligible under the soundtrack; independent BGM/SE toggles remain.
 try{audio.volume=.45;}catch{}
 let enabled=true,active=false,queue=[],previous=null,failures=0;
 function advance(){
  if(!active||!enabled)return;
  if(!queue.length)queue=shuffleTracks(random,previous);
  const track=queue.shift();previous=track.file;
  audio.src=track.file;notify(track.title);
  audio.play().catch(()=>{});
 }
 audio.addEventListener('ended',()=>{failures=0;advance();});
 audio.addEventListener('error',()=>{if(active&&enabled&&++failures<BATTLE_TRACKS.length)advance();else notify('');});
 return {
  start(){active=true;queue=[];failures=0;advance();},
  stop(){active=false;audio.pause();audio.removeAttribute('src');audio.load();notify('');},
  setEnabled(value){enabled=!!value;if(!enabled){audio.pause();notify('');}else if(active){failures=0;if(audio.getAttribute('src')&&!audio.error){audio.play().catch(()=>{});}else advance();}},
 };
}
