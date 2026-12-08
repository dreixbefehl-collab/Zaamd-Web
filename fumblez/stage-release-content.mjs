import {readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {releaseDate,fumblezNews,fumblezLatest,fumblezSound} from '../fumblez-release-content.mjs';
const dest=process.argv[2]??'site',vars=JSON.parse(readFileSync('wrangler-live.jsonc','utf8')).vars;
const enabled=vars.FUMBLEZ_RELEASE_ENABLED==='1',date=releaseDate(vars.FUMBLEZ_RELEASE_DATE);
if(enabled&&!date)throw Error('A confirmed launch date is required');
const change=(file,fn)=>{const path=join(dest,file);writeFileSync(path,fn(readFileSync(path,'utf8')));};
change('sound.html',s=>fumblezSound(s,enabled));
if(enabled){
 change('news.html',s=>fumblezNews(s,date,'https://zaamd-friend.zaamd-support.workers.dev'));
 change('index.html',s=>fumblezLatest(s,date));
}
console.log('Fumblez launch content: '+(enabled?date:'not published'));
