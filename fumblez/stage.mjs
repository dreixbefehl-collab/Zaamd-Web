import {mkdirSync,copyFileSync,cpSync,statSync,readdirSync,rmSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {execFileSync} from 'node:child_process';
const dest=resolve(process.argv[2]??'site');
if(dest===resolve('.')||dest===resolve('fumblez'))throw Error('unsafe staging destination');
execFileSync(process.execPath,['fumblez/prepare-cards.mjs'],{stdio:'inherit'});
const target=join(dest,'fumblez');
mkdirSync(target,{recursive:true});
const publicFiles=['index.html','ui.css','ui.mjs','engine.mjs','playback.mjs','reference.mjs','arena-entry.mjs','card-access.mjs','bgm.mjs','se.mjs','card-back.webp'];
const assetsOnly=process.argv.includes('--assets-only');
if(assetsOnly){publicFiles.shift();rmSync(join(target,'index.html'),{force:true});}
for(const name of publicFiles)copyFileSync(join('fumblez',name),join(target,name));
cpSync('fumblez/cards',join(target,'cards'),{recursive:true});
for(let i=1;i<=4;i++)copyFileSync('Fumblez'+i+'.mp3',join(dest,'Fumblez'+i+'.mp3'));
const cardCount=existsSync('Fumblez_Expansion_Cards.zip')?47:22;
if(process.argv.includes('--require-expansion')&&cardCount!==47)throw Error('Expansion archive required');
const required=[...publicFiles.map(n=>join(target,n)),...Array.from({length:cardCount},(_,i)=>join(target,'cards','card-'+String(i+1).padStart(2,'0')+'.webp')),...Array.from({length:4},(_,i)=>join(dest,'Fumblez'+(i+1)+'.mp3'))];
if(required.some(p=>statSync(p).size===0)||readdirSync(join(target,'cards')).filter(n=>n.endsWith('.webp')).length!==cardCount)throw Error('Fumblez staging incomplete');
console.log('Fumblez public files staged: '+cardCount+' cards, card back, four battle tracks and required modules.');
