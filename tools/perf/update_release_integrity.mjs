// Regenerate after bumping index/buildVersion and editing release files.
// Preserve every previous critical pin; add paths explicitly if needed.
// --check verifies the exact checkout without changing a byte.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {runInNewContext} from 'node:vm';
const root=new URL('../../',import.meta.url);
const core=[
 'index.html','js/buildVersion.js','css/style.css',
 'js/boot.js','js/passage.js','js/updateNotice.js','js/main.js','js/pvp.js','js/pvpSave.js','js/joinQueue.js','js/transport.js',
 'js/dock/index.js','js/dock/world.js','js/dock/berthSync.js',
 'js/island/foot.js','js/island/fallsPassage.js','js/island/skullDescent.js','js/island/skullVault.js',
 'js/island/areas/lagoon.js','js/island/areas/lagoonArt.js','js/weatherRoofs.js','js/onfoot/net.js','js/onfoot/melee.js','js/onfoot/battle.js',
 'js/onfoot/followers.js','js/onfoot/dockFollowerFooting.js','js/gamepad.js','js/preloadList.js',
];
const BLOCK=/\/\/ BEGIN GENERATED RELEASE INTEGRITY\nconst RELEASE_INTEGRITY = (\{[\s\S]*?\});\n\/\/ END GENERATED RELEASE INTEGRITY/;
const safe=name=>['index.html','manifest.webmanifest','favicon.ico'].includes(name)||/^(?:js|css|assets)\/(?:[\w-]+\/)*[\w.-]+\.(?:js|css|png|json|mp3|ttf|jpg|webp|ico)$/.test(name)&&!name.split('/').some(p=>p==='.'||p==='..');
const stamp=bytes=>createHash('sha256').update(bytes).digest('hex');
export function buildReleaseIntegrity(source,read,extra=[]){
 const version=source.match(/^const VERSION = 'pfp-(v\d+)'/m)?.[1];
 if(!version)throw Error('Expected explicit worker build version');
 const match=source.match(BLOCK);if(!match)throw Error('Missing generated release block');
 const previous=JSON.parse(match[1]);if(!previous?.files||Array.isArray(previous.files)||!Object.keys(previous.files).length)throw Error('Missing previous release pins');
 const ix=source.indexOf('const SHELL = [');if(ix<0)throw Error('Missing worker shell');
 const end=source.indexOf('];',ix);if(end<0)throw Error('Incomplete worker shell');
 const shellEntries=runInNewContext(source.slice(ix+'const SHELL = '.length,end+1),Object.create(null),{timeout:1000,contextCodeGeneration:{strings:false,wasm:false}});
 if(!Array.isArray(shellEntries)||shellEntries.some(p=>typeof p!=='string'))throw Error('Expected literal worker shell paths');
 const shell=new Set(shellEntries.filter(p=>p.startsWith('./')).map(p=>p.slice(2)));
 // Refuse silently mismatched index/build stamps, even if their hashes "match".
 if(!String(read('index.html')).includes(`<meta name="pfp-build" content="${version}">`))throw Error('Index does not match worker build '+version);
 if(!new RegExp(`\\bBUILD_VERSION\\s*=\\s*['"]${version}['"]`).test(String(read('js/buildVersion.js'))))throw Error('Build module does not match worker build '+version);
 const old=Object.keys(previous.files).map(name=>{if(!name.startsWith('./'))throw Error('Bad previous release pin: '+name);return name.slice(2)});
 const names=[...new Set([...old,...core,...extra,...[...shell].filter(Boolean)])];
 const files={};for(const name of names){
  if(!safe(name))throw Error('Invalid release-critical source: '+name);
  if(!shell.has(name))throw Error('Release-critical source not in worker shell: '+name);
  files['./'+name]=stamp(read(name));
 }
 const manifest={version,files};
 const stale=[];for(const [name,hash] of Object.entries(files))if(previous.files[name]!==hash)stale.push(name);
 if(previous.version!==version)stale.push('manifest version');
 const block='// BEGIN GENERATED RELEASE INTEGRITY\nconst RELEASE_INTEGRITY = '+JSON.stringify(manifest,null,2)+';\n// END GENERATED RELEASE INTEGRITY';
 // Deterministic small packs avoid hundreds of HTTP requests; path hash gives
 // stable membership across releases. Only first-party source text is packed.
 const packCount=16,packs=Array.from({length:packCount},()=>Object.create(null));
 for(const name of names.filter(n=>/\.(?:js|css)$/.test(n)).sort()){
  const bytes=read(name),text=Buffer.from(bytes).toString('utf8');
  if(!Buffer.from(text,'utf8').equals(Buffer.from(bytes)))throw Error('Invalid source UTF-8: '+name);
  const bucket=parseInt(stamp(Buffer.from('./'+name)).slice(0,2),16)%packCount;
  packs[bucket]['./'+name]=text;
 }
 return {manifest,stale,source:source.replace(BLOCK,block),packs:packs.map(entries=>JSON.stringify(entries))};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const args=process.argv.slice(2),check=args.includes('--check'),extra=args.filter(a=>a!=='--check');
 const path=new URL('sw.js',root),source=readFileSync(path,'utf8');
 const result=buildReleaseIntegrity(source,name=>readFileSync(new URL(name,root)),extra);
 const folder=new URL('release-packs/',root);
 const packStale=[];
 for(let i=0;i<result.packs.length;i++){
  const url=new URL('shell-'+String(i).padStart(2,'0')+'.json',folder);
  let actual;try{actual=readFileSync(url,'utf8')}catch{}
  if(actual!==result.packs[i]){
   packStale.push(i);
   if(!check){mkdirSync(folder,{recursive:true});writeFileSync(url,result.packs[i]);}
  }
 }
 if(check){if(result.stale.length||packStale.length){console.error('Stale release pins/packs: '+result.stale.join(', ')+' packs '+packStale.join(','));process.exitCode=1;}else console.log('Verified '+result.manifest.version+' '+Object.keys(result.manifest.files).length+' critical source hashes and '+result.packs.length+' shell packs');}
 else{writeFileSync(path,result.source);console.log('Stamped '+result.manifest.version+' '+Object.keys(result.manifest.files).length+' critical source hashes, '+packStale.length+' packs changed');}
}
