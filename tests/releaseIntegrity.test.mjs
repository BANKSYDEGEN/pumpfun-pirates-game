import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {webcrypto,createHash} from 'node:crypto';
const root=new URL('../',import.meta.url),source=readFileSync(new URL('sw.js',root),'utf8');
const origin='https://game.test/',url=req=>new URL(req.url||req,origin).href;
function harness(phone=true, delay=false){
 const handlers={},all=new Map(),network=[],deleted=[];
 let mixed=null,active=0,peak=0;
 const self={location:new URL(origin+'sw.js'+(phone?'?m=1':'')),registration:{scope:origin},navigator:{userAgent:phone?'iPhone':'desktop'},clients:{claim:async()=>{}},addEventListener:(k,h)=>handlers[k]=h};
 const caches={async open(n){if(!all.has(n)){const m=new Map();all.set(n,{m,async match(x){return m.get(url(x))?.clone();},async put(x,r){m.set(url(x),r);},async keys(){return [...m.keys()].map(url=>({url}));},async add(x){this.put(x,await context.fetch(x));}});}return all.get(n);},async keys(){return [...all.keys()]},async delete(n){deleted.push(n);return all.delete(n)}};
 const context=vm.createContext({URL,Response,Uint8Array,crypto:webcrypto,self,caches,async fetch(req){const p=new URL(url(req)).pathname.slice(1);network.push(p);active++;peak=Math.max(peak,active);if(delay)await new Promise(r=>setTimeout(r,2));active--;let bytes=critical.has('./'+p)?readFileSync(new URL(p,root)):'unhashed shell';if(p===mixed)bytes=Buffer.concat([Buffer.from(bytes),Buffer.from('\n// altered')]);return new Response(bytes);}});
 vm.runInContext(source,context);
 const manifest=vm.runInContext('RELEASE_INTEGRITY',context),critical=new Set(Object.keys(manifest.files));
 const life=async name=>{let pending;handlers[name]({waitUntil(p){pending=p}});await pending};
 return {manifest,critical,network,deleted,caches,life,peak:()=>peak,mix(p){mixed=p;},version:vm.runInContext('VERSION',context)};
}
test('manifest matches the release stamp and actual critical source bytes; no art or duplicated network reads',()=>{
 const h=harness();
 assert.equal(h.manifest.version,h.version.slice(4));assert.ok(h.critical.size>=20);
 for(const p of h.critical){assert.ok(p==='./index.html'||p.startsWith('./js/')||p.startsWith('./css/')||p==='./assets/ships/pvp/flameFlow.js'||p==='./assets/ships/pvp/flamingRedesign.js'||p==='./assets/ships/pvp/newShips/poseidon.js'||p==='./assets/ships/pvp/diamond.js');assert.equal(h.manifest.files[p],createHash('sha256').update(readFileSync(new URL(p,root))).digest('hex'),p);}
});
test('matching new index stamp with a stale shared cave module cannot install; previous cache survives, coherent retry succeeds',async()=>{
 const h=harness(),old=await h.caches.open('pfp-v1000');await old.put('./js/main.js',new Response('previous coherent app'));
 h.mix('js/island/foot.js');await assert.rejects(h.life('install'),/shell integrity mismatch .\/js\/island\/foot.js/);
 assert.deepEqual(h.deleted,[]);assert.equal(await (await old.match('./js/main.js')).text(),'previous coherent app');
 h.mix(null);h.network.length=0;await h.life('install');await h.life('activate');assert.ok(h.deleted.includes('pfp-v1000'));
 for(const path of h.critical)assert.equal(h.network.filter(p=>p===path.slice(2)).length,1,path);
});

test('bounded phone and desktop install, newly pinned worker stale rejection and coherent recovery',async()=>{
 for(const [phone,cap] of [[true,2],[false,3]]){
  const h=harness(phone,true),old=await h.caches.open('pfp-v1000');await old.put('./js/main.js',new Response('old app'));
  h.mix('js/island/terrainDetailWorker.js');await assert.rejects(h.life('install'),/shell integrity mismatch .\/js\/island\/terrainDetailWorker.js/);
  assert.deepEqual(h.deleted,[]);assert.equal(await (await old.match('./js/main.js')).text(),'old app');
  h.mix(null);h.network.length=0;await h.life('install');await h.life('activate');
  assert.equal(h.peak(),cap);assert.ok(h.deleted.includes('pfp-v1000'));
  for(const path of h.critical)assert.equal(h.network.filter(p=>p===path.slice(2)).length,1,path);
 }
});

test('held-ledge receiver cannot install with its old stance module missing the new exports',async()=>{
 const h=harness(),old=await h.caches.open('pfp-v1273');await old.put('./js/onfoot/stanceMotion.js',new Response('old stance module'));
 assert.ok(h.critical.has('./js/onfoot/stanceMotion.js'));
 h.mix('js/onfoot/stanceMotion.js');await assert.rejects(h.life('install'),/shell integrity mismatch .\/js\/onfoot\/stanceMotion.js/);
 assert.deepEqual(h.deleted,[]);assert.equal(await (await old.match('./js/onfoot/stanceMotion.js')).text(),'old stance module');
 h.mix(null);await h.life('install');await h.life('activate');assert.ok(h.deleted.includes('pfp-v1273'));
});


test('controller journal and portable cast changes reject mixed releases and preserve the current cache',async()=>{
 const paths=['js/dock/fifthLight.js','js/gamepad.js','js/dock/portableFishing.js','js/dock/index.js'];
 for(const path of paths){
  const h=harness(),old=await h.caches.open('pfp-v1274');await old.put('./'+path,new Response('previous coherent app'));
  assert.ok(h.critical.has('./'+path));
  h.mix(path);await assert.rejects(h.life('install'),new RegExp('shell integrity mismatch'));
  assert.deepEqual(h.deleted,[]);assert.equal(await (await old.match('./'+path)).text(),'previous coherent app');
  h.mix(null);await h.life('install');await h.life('activate');assert.ok(h.deleted.includes('pfp-v1274'));
 }
});


test('localized campaign does not install with a stale translation helper, dictionaries remain lazy',async()=>{
 const h=harness(),old=await h.caches.open('pfp-v1275');await old.put('./js/i18n.js',new Response('old helper'));
 assert.ok(h.critical.has('./js/i18n.js'));
 assert.ok([...h.critical].every(path=>!path.startsWith('./js/languages/')));
 h.mix('js/i18n.js');await assert.rejects(h.life('install'),/shell integrity mismatch .\/js\/i18n.js/);
 assert.deepEqual(h.deleted,[]);assert.equal(await (await old.match('./js/i18n.js')).text(),'old helper');
 h.mix(null);h.network.length=0;await h.life('install');await h.life('activate');assert.ok(h.deleted.includes('pfp-v1275'));
 assert.equal(h.network.some(path=>path.startsWith('js/languages/')),false);
});

test('casino camera walls and temporary lens cannot install as a mixed release',async()=>{
 for(const path of ['js/dock/indoorWalls.js','js/dock/world.js','js/playerView.js']){
  const h=harness(),old=await h.caches.open('pfp-v1276');await old.put('./js/main.js',new Response('previous coherent app'));
  assert.ok(h.critical.has('./'+path));
  h.mix(path);await assert.rejects(h.life('install'),/shell integrity mismatch/);
  assert.deepEqual(h.deleted,[]);assert.equal(await (await old.match('./js/main.js')).text(),'previous coherent app');
  h.mix(null);h.network.length=0;await h.life('install');await h.life('activate');
  assert.ok(h.deleted.includes('pfp-v1276'));
  assert.equal(h.network.filter(p=>p===path).length,1);
 }
});

test('deck sandal fit cannot install with older trouser fit logic',async()=>{
 const h=harness(),old=await h.caches.open('pfp-v1277');await old.put('./js/main.js',new Response('previous coherent app'));
 for(const path of ['./js/trouserFit.js','./js/pirateItems.js'])assert.ok(h.critical.has(path));
 h.mix('js/trouserFit.js');await assert.rejects(h.life('install'),/shell integrity mismatch/);
 assert.deepEqual(h.deleted,[]);assert.equal(await (await old.match('./js/main.js')).text(),'previous coherent app');
 h.mix(null);await h.life('install');await h.life('activate');assert.ok(h.deleted.includes('pfp-v1277'));
});

test('Thornwatch setup cannot install with stale authority, probe or reward modules',async()=>{
 for(const path of ['js/dock/raidAuthority.js','js/dock/raidProbe.js','js/dock/raidRewards.js']){
  const h=harness(),old=await h.caches.open('pfp-v1317');await old.put('./js/main.js',new Response('previous coherent app'));
  assert.ok(h.critical.has('./'+path));
  h.mix(path);await assert.rejects(h.life('install'),/shell integrity mismatch/);
  assert.deepEqual(h.deleted,[]);assert.equal(await (await old.match('./js/main.js')).text(),'previous coherent app');
  h.mix(null);await h.life('install');await h.life('activate');assert.ok(h.deleted.includes('pfp-v1317'));
 }
});

test('shared fleet arrival cannot install a stale pinned path, model, or timeline',async()=>{
 for(const path of ['js/dock/raidArrivalManifest.js','js/dock/raidArrivalTimeline.js','js/dock/raidArrivalView.js','js/pillyFleet.js','js/crewAiPilly.js']){
  const h=harness(),old=await h.caches.open('pfp-v1318');await old.put('./js/main.js',new Response('previous coherent app'));
  assert.ok(h.critical.has('./'+path));
  h.mix(path);await assert.rejects(h.life('install'),/shell integrity mismatch/);
  assert.deepEqual(h.deleted,[]);assert.equal(await (await old.match('./js/main.js')).text(),'previous coherent app');
  h.mix(null);await h.life('install');await h.life('activate');assert.ok(h.deleted.includes('pfp-v1318'));
 }
});

test('HQ board display and pointer grids cannot install mixed source',async()=>{
 for(const path of ['js/pumpfun/boardgrid.js','js/pumpfun/boardkit.js','js/pumpfun/dexpanel.js','js/pumpfun/wallboards.js','js/pumpfun/render.js','js/dock/pumpfun.js']){
  const h=harness(),old=await h.caches.open('pfp-v1320');await old.put('./js/main.js',new Response('previous coherent app'));
  assert.ok(h.critical.has('./'+path));
  h.mix(path);await assert.rejects(h.life('install'),/shell integrity mismatch/);
  assert.deepEqual(h.deleted,[]);assert.equal(await (await old.match('./js/main.js')).text(),'previous coherent app');
  h.mix(null);await h.life('install');await h.life('activate');assert.ok(h.deleted.includes('pfp-v1320'));
 }
});


test('Flaming Ship shader and root definitions cannot install as a mixed release',async()=>{
 for(const path of ['assets/ships/pvp/flameFlow.js','assets/ships/pvp/flamingRedesign.js']){
  const h=harness(),old=await h.caches.open('pfp-v1321');await old.put('./js/main.js',new Response('previous coherent app'));
  assert.ok(h.critical.has('./'+path));h.mix(path);await assert.rejects(h.life('install'),/shell integrity mismatch/);
  assert.deepEqual(h.deleted,[]);assert.equal(await (await old.match('./js/main.js')).text(),'previous coherent app');
  h.mix(null);h.network.length=0;await h.life('install');await h.life('activate');assert.ok(h.deleted.includes('pfp-v1321'));
  assert.equal(h.network.filter(p=>p===path).length,1);
 }
});

test('compact amber glass cannot install with a stale town kit shader',async()=>{
 const h=harness(),old=await h.caches.open('pfp-v1340');await old.put('./js/main.js',new Response('old coherent release'));
 assert.ok(h.critical.has('./js/island/townkit.js'));
 h.mix('js/island/townkit.js');await assert.rejects(h.life('install'),/shell integrity mismatch .\/js\/island\/townkit.js/);
 assert.deepEqual(h.deleted,[]);assert.equal(await (await old.match('./js/main.js')).text(),'old coherent release');
 h.mix(null);await h.life('install');await h.life('activate');assert.ok(h.deleted.includes('pfp-v1340'));
});

test('Diamond facet shader cannot install with stale source',async()=>{
 const h=harness(),old=await h.caches.open('pfp-v1347');await old.put('./js/main.js',new Response('old coherent release'));
 assert.ok(h.critical.has('./assets/ships/pvp/diamond.js'));
 h.mix('assets/ships/pvp/diamond.js');await assert.rejects(h.life('install'),/shell integrity mismatch/);
 assert.deepEqual(h.deleted,[]);assert.equal(await (await old.match('./js/main.js')).text(),'old coherent release');
 h.mix(null);await h.life('install');await h.life('activate');assert.ok(h.deleted.includes('pfp-v1347'));
});

test('local progress copy cannot install with a stale export helper',async()=>{
 const h=harness(),old=await h.caches.open('pfp-v1349');await old.put('./js/main.js',new Response('old coherent release'));
 assert.ok(h.critical.has('./js/localProgressExport.js'));
 h.mix('js/localProgressExport.js');await assert.rejects(h.life('install'),/shell integrity mismatch/);
 assert.deepEqual(h.deleted,[]);assert.equal(await (await old.match('./js/main.js')).text(),'old coherent release');
 h.mix(null);await h.life('install');await h.life('activate');assert.ok(h.deleted.includes('pfp-v1349'));
});

test('bridge pane placement and receiving shader cannot install as a mixed release',async()=>{
 for(const path of ['js/island/thornBridge.js','js/island/look.js']){
  const h=harness(),old=await h.caches.open('pfp-v1357');await old.put('./js/main.js',new Response('previous coherent app'));
  assert.ok(h.critical.has('./'+path));h.mix(path);await assert.rejects(h.life('install'),/shell integrity mismatch/);
  assert.deepEqual(h.deleted,[]);assert.equal(await (await old.match('./js/main.js')).text(),'previous coherent app');
  h.mix(null);h.network.length=0;await h.life('install');await h.life('activate');assert.ok(h.deleted.includes('pfp-v1357'));
  assert.equal(h.network.filter(p=>p===path).length,1);
 }
});

test('Gallows Rum Works cask geometry cannot install with stale factory art',async()=>{
 const h=harness(),old=await h.caches.open('pfp-v1358');await old.put('./js/main.js',new Response('previous coherent app'));
 const path='js/island/areas/rumWorks.js';assert.ok(h.critical.has('./'+path));
 h.mix(path);await assert.rejects(h.life('install'),/shell integrity mismatch/);
 assert.deepEqual(h.deleted,[]);assert.equal(await (await old.match('./js/main.js')).text(),'previous coherent app');
 h.mix(null);h.network.length=0;await h.life('install');await h.life('activate');assert.ok(h.deleted.includes('pfp-v1358'));
 assert.equal(h.network.filter(p=>p===path).length,1);
});

test('Smugglers Cove hearth art cannot install with a stale island source',async()=>{
 const h=harness(),old=await h.caches.open('pfp-v1359');await old.put('./js/main.js',new Response('previous coherent app'));
 const path='js/island/foot.js';assert.ok(h.critical.has('./'+path));
 h.mix(path);await assert.rejects(h.life('install'),/shell integrity mismatch/);
 assert.deepEqual(h.deleted,[]);assert.equal(await (await old.match('./js/main.js')).text(),'previous coherent app');
 h.mix(null);h.network.length=0;await h.life('install');await h.life('activate');assert.ok(h.deleted.includes('pfp-v1359'));
 assert.equal(h.network.filter(p=>p===path).length,1);
});

test('Swim Cove navigation and cabin chart source cannot install a mixed survey release',async()=>{
 for(const path of ['js/island/foot.js','js/island/westBeachLanding.js','js/mapCartography.js','js/quartersFinish.js']){
  const h=harness(),old=await h.caches.open('pfp-v1360');await old.put('./js/main.js',new Response('previous coherent app'));
  assert.ok(h.critical.has('./'+path));h.mix(path);await assert.rejects(h.life('install'),/shell integrity mismatch/);
  assert.deepEqual(h.deleted,[]);assert.equal(await (await old.match('./js/main.js')).text(),'previous coherent app');
  h.mix(null);h.network.length=0;await h.life('install');await h.life('activate');assert.ok(h.deleted.includes('pfp-v1360'));
  assert.equal(h.network.filter(p=>p===path).length,1);
 }
});

test('guild oil-lamp refinements cannot install with a stale guild shader source',async()=>{
 const h=harness(),old=await h.caches.open('pfp-v1361');await old.put('./js/main.js',new Response('previous coherent app'));
 const path='js/island/guildFinish.js';assert.ok(h.critical.has('./'+path));
 h.mix(path);await assert.rejects(h.life('install'),/shell integrity mismatch/);
 assert.deepEqual(h.deleted,[]);assert.equal(await (await old.match('./js/main.js')).text(),'previous coherent app');
 h.mix(null);h.network.length=0;await h.life('install');await h.life('activate');assert.ok(h.deleted.includes('pfp-v1361'));
 assert.equal(h.network.filter(p=>p===path).length,1);
});

test('Pilly gallery cabinet art cannot install with stale fort geometry',async()=>{
 const h=harness(),old=await h.caches.open('pfp-v1362');await old.put('./js/main.js',new Response('previous coherent app'));
 const path='js/island/areas/pillyStronghold.js';assert.ok(h.critical.has('./'+path));
 h.mix(path);await assert.rejects(h.life('install'),/shell integrity mismatch/);
 assert.deepEqual(h.deleted,[]);assert.equal(await (await old.match('./js/main.js')).text(),'previous coherent app');
 h.mix(null);h.network.length=0;await h.life('install');await h.life('activate');assert.ok(h.deleted.includes('pfp-v1362'));
 assert.equal(h.network.filter(p=>p===path).length,1);
});

test('Pilly treasury jewel art cannot install a stale fort source',async()=>{
 const h=harness(),old=await h.caches.open('pfp-v1363');await old.put('./js/main.js',new Response('previous coherent app'));
 const path='js/island/areas/pillyStronghold.js';assert.ok(h.critical.has('./'+path));
 h.mix(path);await assert.rejects(h.life('install'),/shell integrity mismatch/);
 assert.deepEqual(h.deleted,[]);assert.equal(await (await old.match('./js/main.js')).text(),'previous coherent app');
 h.mix(null);h.network.length=0;await h.life('install');await h.life('activate');assert.ok(h.deleted.includes('pfp-v1363'));
 assert.equal(h.network.filter(p=>p===path).length,1);
});

test('swept shore boarding cannot install mismatched movement and contact sources',async()=>{
 for(const path of ['js/shipAccess.js','js/dock/index.js','js/onfoot/walker.js']){
  const h=harness(),old=await h.caches.open('pfp-v1364');await old.put('./js/main.js',new Response('previous coherent app'));
  assert.ok(h.critical.has('./'+path));h.mix(path);await assert.rejects(h.life('install'),/shell integrity mismatch/);
  assert.deepEqual(h.deleted,[]);assert.equal(await (await old.match('./js/main.js')).text(),'previous coherent app');
  h.mix(null);h.network.length=0;await h.life('install');await h.life('activate');assert.ok(h.deleted.includes('pfp-v1364'));
  assert.equal(h.network.filter(p=>p===path).length,1);
 }
});

test('cabin header attachment and published raid UI cannot install mixed sources',async()=>{
 for(const path of ['js/captainQuarters.js','js/dock/raidHud.js','js/dock/raidRewards.js']){
  const h=harness(),old=await h.caches.open('pfp-v1365');await old.put('./js/main.js',new Response('previous coherent app'));
  assert.ok(h.critical.has('./'+path));h.mix(path);await assert.rejects(h.life('install'),/shell integrity mismatch/);
  assert.deepEqual(h.deleted,[]);assert.equal(await (await old.match('./js/main.js')).text(),'previous coherent app');
  h.mix(null);h.network.length=0;await h.life('install');await h.life('activate');assert.ok(h.deleted.includes('pfp-v1365'));
  assert.equal(h.network.filter(p=>p===path).length,1);
 }
});

test('startup roster readiness cannot install with a stale crew bake module',async()=>{
 const path='js/crewV4.js',h=harness(),old=await h.caches.open('pfp-v1366');await old.put('./js/main.js',new Response('old coherent release'));
 assert.ok(h.critical.has('./'+path));h.mix(path);await assert.rejects(h.life('install'),/shell integrity mismatch/);
 assert.deepEqual(h.deleted,[]);assert.equal(await (await old.match('./js/main.js')).text(),'old coherent release');
 h.mix(null);h.network.length=0;await h.life('install');await h.life('activate');assert.ok(h.deleted.includes('pfp-v1366'));
 assert.equal(h.network.filter(p=>p===path).length,1);
});

test('tavern cylinder compaction cannot install with a stale timber mesh module',async()=>{
 const path='js/tavern/timbers.js',h=harness(),old=await h.caches.open('pfp-v1367');await old.put('./js/main.js',new Response('old coherent release'));
 assert.ok(h.critical.has('./'+path));h.mix(path);await assert.rejects(h.life('install'),/shell integrity mismatch/);
 assert.deepEqual(h.deleted,[]);assert.equal(await (await old.match('./js/main.js')).text(),'old coherent release');
 h.mix(null);h.network.length=0;await h.life('install');await h.life('activate');assert.ok(h.deleted.includes('pfp-v1367'));
 assert.equal(h.network.filter(p=>p===path).length,1);
});

test('mission payment display cannot install with stale quest receipt or story card modules',async()=>{
 for(const path of ['js/dock/questPay.js','js/dock/storyMissions.js']){
  const h=harness(),old=await h.caches.open('pfp-v1368');await old.put('./js/main.js',new Response('old coherent release'));
  assert.ok(h.critical.has('./'+path));h.mix(path);await assert.rejects(h.life('install'),/shell integrity mismatch/);
  assert.deepEqual(h.deleted,[]);assert.equal(await (await old.match('./js/main.js')).text(),'old coherent release');
  h.mix(null);h.network.length=0;await h.life('install');await h.life('activate');assert.ok(h.deleted.includes('pfp-v1368'));
  assert.equal(h.network.filter(p=>p===path).length,1);
 }
});
