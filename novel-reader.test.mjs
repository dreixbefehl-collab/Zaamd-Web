import {novelEpisodes} from './novel-catalog.mjs';
import assert from 'node:assert/strict';
import {validateEpisodes,savedPosition,stepPosition} from './novel-reader.mjs';
const first={id:'c1-e1',chapter:1,episode:1,title:'試験1',pages:['assets/novel/c1-e1/001.webp','assets/novel/c1-e1/002.webp']},second={id:'c1-e2',chapter:1,episode:2,title:'試験2',pages:['assets/novel/c1-e2/001.webp']};
const catalog=validateEpisodes([second,first]);assert.equal(catalog[0].id,first.id);assert.equal(savedPosition(catalog,{id:first.id,page:2}),null);assert.deepEqual(stepPosition(catalog,{id:first.id,page:0},1),{id:first.id,page:1});assert.deepEqual(stepPosition(catalog,{id:first.id,page:1},1),{id:second.id,page:0});assert.deepEqual(stepPosition(catalog,{id:second.id,page:0},-1),{id:first.id,page:1});assert.equal(stepPosition(catalog,{id:second.id,page:0},1),null);assert.throws(()=>validateEpisodes([first,first]));assert.throws(()=>validateEpisodes([{...first,pages:['https://example.invalid/001.webp']}]));assert.throws(()=>validateEpisodes([{...first,pages:['assets/novel/c1-e1/../x.webp']}]));
console.log('Novel reader catalogue, local progress, page and episode navigation passed');

const production=validateEpisodes(novelEpisodes);assert.equal(production.length,12);assert.equal(production.at(-1).title,'夢の終わり');assert.equal(production.reduce((n,e)=>n+e.pages.length-1,0),266);assert.ok(production.every(e=>e.chapter===1&&e.pages[0].endsWith('/000.jpg')));
