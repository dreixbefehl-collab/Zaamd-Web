import {readFileSync,readdirSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {releaseDate} from '../fumblez-release-content.mjs';
import {BATTLE_TRACKS} from './bgm.mjs';
const vars=JSON.parse(readFileSync('wrangler-live.jsonc','utf8')).vars;
if(vars.FUMBLEZ_RELEASE_ENABLED!=='1'){console.log('Fumblez not enabled; no live asset check required.');process.exit(0);}
if(!releaseDate(vars.FUMBLEZ_RELEASE_DATE))throw Error('Missing confirmed release date');
const root=process.argv[2]??'site',origin='https://zaamd-friend.zaamd-support.workers.dev',base='https://dreixbefehl-collab.github.io/Zaamd-Web/';
const sha=b=>createHash('sha256').update(b).digest('hex');
const files=[...readdirSync(join(root,'fumblez')).filter(n=>/\.(mjs|css|webp)$/.test(n)).map(n=>'fumblez/'+n),...readdirSync(join(root,'fumblez/cards')).filter(n=>n.endsWith('.webp')).map(n=>'fumblez/cards/'+n),...BATTLE_TRACKS.map(t=>t.file.slice(3))];
const cardCount=existsSync('Fumblez_Expansion_Cards.zip')?47:22;
if(files.filter(n=>n.startsWith('fumblez/cards/')).length!==cardCount||!files.includes('fumblez/ui.mjs'))throw Error('Local assets incomplete');
for(const name of files){
 const versioned=['fumblez/ui.mjs','fumblez/ui.css','fumblez/bgm.mjs','fumblez/reference.mjs','fumblez/se.mjs','fumblez/engine.mjs','fumblez/playback.mjs','fumblez/arena-entry.mjs','fumblez/card-access.mjs'].includes(name);
 const r=await fetch(base+name.split('/').map(encodeURIComponent).join('/')+(versioned?'?v=20261211-r22':''),{headers:{Origin:origin,'Cache-Control':'no-cache'},signal:AbortSignal.timeout(20000)});
 if(!r.ok)throw Error('Live asset not ready: '+name+' HTTP '+r.status);
 if(name.endsWith('.mjs')&&(!/javascript|ecmascript/i.test(r.headers.get('content-type')??'')||!['*',origin].includes(r.headers.get('access-control-allow-origin'))))throw Error('Module CORS/MIME mismatch: '+name);
 if(sha(Buffer.from(await r.arrayBuffer()))!==sha(readFileSync(join(root,name))))throw Error('Live asset version mismatch: '+name);
}
console.log('Verified '+files.length+' deployed Fumblez assets by SHA-256, module MIME and CORS.');
