import {readFileSync,mkdirSync,writeFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {resolve} from 'node:path';
const sha=b=>createHash('sha256').update(b).digest('hex');
const archive=resolve('Fumblez_Web_Cards.zip');
const expected='907fa70f9b4f17e82f2e53acd6d44392905de2a5e0b151f04fbe83e88d4aae4c';
if(!existsSync(archive)){
 if(process.argv.includes('--optional')){console.log('Card archive not yet uploaded: image-free UI prototype only.');process.exit(0);}
 throw Error('Fumblez_Web_Cards.zip is required');
}
if(sha(readFileSync(archive))!==expected)throw Error('Unexpected Fumblez card archive SHA-256');
const read=path=>execFileSync('unzip',['-p',archive,path],{maxBuffer:4*1024*1024});
const manifestPath='fumblez/cards/manifest.json';
const manifest=JSON.parse(read(manifestPath));
const paths=Array.from({length:22},(_,i)=>'fumblez/cards/card-'+String(i+1).padStart(2,'0')+'.webp');
if(manifest.length!==22||manifest.some((m,i)=>m.path!==paths[i]))throw Error('Unexpected card manifest');
const assets=manifest.map(m=>{
 const bytes=read(m.path);
 if(bytes.length!==m.bytes||sha(bytes)!==m.sha256||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WEBP'||m.width!==720||m.height!==1019)throw Error('Invalid card: '+m.path);
 return [m.path,bytes];
});
mkdirSync('fumblez/cards',{recursive:true});
for(const [path,bytes] of assets)writeFileSync(path,bytes);
writeFileSync(manifestPath,JSON.stringify(manifest,null,2)+'\n');
console.log('Verified and extracted all 22 original WebP cards.');

const expansionArchive=resolve('Fumblez_Expansion_Cards.zip');
if(existsSync(expansionArchive)){
 const expansionExpected='bbce054c2770a6a44273e7ac3a64f7b1e367748369e17bb950fd9167c178e305';
 if(sha(readFileSync(expansionArchive))!==expansionExpected)throw Error('Unexpected expansion archive SHA-256');
 const readExpansion=path=>execFileSync('unzip',['-p',expansionArchive,path],{maxBuffer:4*1024*1024});
 const expansionManifestPath='fumblez/cards/expansion-manifest.json';
 const expansionManifest=JSON.parse(readExpansion(expansionManifestPath));
 const expansionPaths=Array.from({length:25},(_,i)=>'fumblez/cards/card-'+String(i+23).padStart(2,'0')+'.webp');
 if(expansionManifest.length!==25||expansionManifest.some((m,i)=>m.path!==expansionPaths[i]||m.source!==String(27586+i)+'.webp'))throw Error('Unexpected expansion card manifest');
 const expansionAssets=expansionManifest.map(m=>{
  const bytes=readExpansion(m.path);
  if(bytes.length!==m.bytes||sha(bytes)!==m.sha256||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WEBP'||m.width!==1086||m.height!==1536)throw Error('Invalid expansion card: '+m.path);
  return [m.path,bytes];
 });
 for(const [path,bytes] of expansionAssets)writeFileSync(path,bytes);
 writeFileSync(expansionManifestPath,JSON.stringify(expansionManifest,null,2)+'\n');
 console.log('Verified and extracted all 25 expansion WebP cards.');
}else if(process.argv.includes('--require-expansion'))throw Error('Fumblez_Expansion_Cards.zip is required for expansion release');
