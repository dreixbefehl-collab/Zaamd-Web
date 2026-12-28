import assert from 'node:assert/strict';
import {build} from 'esbuild';
const out=await build({entryPoints:['new-year-skit.mjs'],bundle:true,keepNames:true,format:'esm',platform:'browser',write:false});
const {withNewYearSkit,withNewYearHistory}=await import('data:text/javascript;base64,'+Buffer.from(out.outputFiles[0].text).toString('base64'));
for(const h of [withNewYearSkit('<html><head></head><body><!-- LATEST_NEWS_START --><a id="latestNews">old</a><!-- LATEST_NEWS_END --></body></html>','home',{preview:true}),withNewYearHistory('<html><head></head><body><section id="profile"></section></body></html>')]){
 assert.doesNotMatch(h,/__name\s*\(/,'No server bundler helper in emitted browser HTML');for(const [,s] of h.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))new Function(s);
}
console.log('Bundled Worker browser scripts have no server helper dependencies');
