// Regenerate after bumping index/buildVersion and editing the release files.
// Optional arguments add any source/CSS paths that changed in this release.
// No art hashes or extra service-worker requests on phone.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
const root=new URL('../../',import.meta.url);
const path=x=>new URL(x,root);
const workerPath=path('sw.js');
let sw=readFileSync(workerPath,'utf8');
const version=sw.match(/const VERSION = 'pfp-(v\d+)'/)?.[1];
if(!version)throw Error('Expected explicit worker build version');
const core=[
 'index.html','js/buildVersion.js','css/style.css',
 'js/boot.js','js/passage.js','js/updateNotice.js','js/main.js','js/pvp.js','js/pvpSave.js','js/joinQueue.js','js/transport.js',
 'js/dock/index.js','js/dock/world.js','js/dock/berthSync.js',
 'js/island/foot.js','js/island/fallsPassage.js','js/island/skullDescent.js','js/island/skullVault.js',
 'js/island/areas/lagoon.js','js/island/areas/lagoonArt.js','js/weatherRoofs.js','js/onfoot/net.js','js/onfoot/melee.js','js/onfoot/battle.js',
 'js/onfoot/followers.js','js/onfoot/dockFollowerFooting.js','js/gamepad.js','js/preloadList.js',
];
const files={};
for(const name of [...new Set([...core,...process.argv.slice(2).filter(p=>/^(js|css)\/[\w./-]+\.(?:js|css)$/.test(p))])].sort()){
 if(!sw.includes(JSON.stringify('./'+name))&&!sw.includes("'./"+name+"'"))throw Error('Release-critical file not in worker shell: '+name);
 files['./'+name]=createHash('sha256').update(readFileSync(path(name))).digest('hex');
}
const block='// BEGIN GENERATED RELEASE INTEGRITY\nconst RELEASE_INTEGRITY = '+JSON.stringify({version,files},null,2)+';\n// END GENERATED RELEASE INTEGRITY';
sw=sw.replace(/\/\/ BEGIN GENERATED RELEASE INTEGRITY[\s\S]*?\/\/ END GENERATED RELEASE INTEGRITY/,block);
if(!sw.includes(block))throw Error('Missing generated release block');
writeFileSync(workerPath,sw);
console.log('Stamped',version,Object.keys(files).length,'critical files');
