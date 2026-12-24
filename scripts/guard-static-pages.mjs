import {readdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {withRefreshGuard,refreshGuardStyle} from '../refresh-guard.mjs';
export function guardStaticPages(root){
 const files=readdirSync(root).filter(name=>/^(?:index|news|sound|novel|mission(?:0[2-8](?:win)?)?)\.html$/.test(name));
 for(const file of files){const path=join(root,file),html=readFileSync(path,'utf8'),guarded=withRefreshGuard(html);if(!guarded.includes(refreshGuardStyle))throw Error('Missing refresh guard: '+file);if(guarded!==html)writeFileSync(path,guarded);}
 return files;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log('Refresh-protected static pages:',guardStaticPages(process.argv[2]??'site').join(', '));
