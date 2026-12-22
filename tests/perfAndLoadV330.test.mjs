// [v330] BANKSY t1746u / t1751u "Optimized load time and graphics and speed first" + t1752u-t1754u Storm Hunt fixes.
// node --test --import ./tests/helpers/threeRegister.mjs tests/perfAndLoadV330.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import * as THREE from 'three';
import { lists, staticGraph, renderHtmlBlock, renderListModule } from '../tools/perf/gen_preload.mjs';
import { mergeInto } from '../js/staticMerge.js';
import { HARBOR_MODULES } from '../js/preloadList.js';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const exists = (p) => existsSync(new URL('../' + p.replace(/^\.\//, ''), import.meta.url));
const SW = read('sw.js'), HTML = read('index.html'), MAIN = read('js/main.js'), DOCK = read('js/dock/index.js');
const swList = (name) => { const body = SW.match(new RegExp('const ' + name + ' = \\[([\\s\\S]*?)\\n\\];'))[1].split('\n').map(l => l.replace(/\/\/.*$/, '')).join('\n');
  return [...body.matchAll(/"([^"]+)"/g)].map(m => m[1]); };

test('sw.js is pfp-v331 or later', () => { assert.ok(+(SW.match(/const VERSION = 'pfp-v(\d+)'/) || [])[1] >= 331); });
test('sw.js SHELL: every URL exists (cache.addAll never fails the install) + no duplicates + the generated preload list', () => {
  const shell = swList('SHELL'); assert.ok(shell.length > 100);
  const missing = shell.filter(u => u !== './' && !exists(u)); assert.deepEqual(missing, []);
  assert.equal(new Set(shell).size, shell.length, 'duplicate SHELL entries');
  assert.ok(shell.includes('./js/preloadList.js'));
});
test('sw.js ASSETS exist and the background art fill is low priority + skips Save-Data phones', () => {
  assert.deepEqual(swList('ASSETS').filter(u => !exists(u)), []);
  assert.match(SW, /priority: 'low'/); assert.match(SW, /saveData/);
});
test('index.html: the whole boot module graph is modulepreloaded (fresh), after the import map, every href exists', () => {
  const { boot } = lists();
  assert.ok(HTML.includes(renderHtmlBlock(boot.filter(f => f !== 'js/main.js'))), 'stale: node tools/perf/gen_preload.mjs');
  const im = HTML.indexOf('<script type="importmap">'), firstPre = HTML.indexOf('rel="modulepreload"'); assert.ok(im > 0 && firstPre > im, 'modulepreload must follow the import map');
  const hrefs = [...HTML.matchAll(/<link rel="modulepreload" href="\.\/([^"]+)"/g)].map(m => m[1]);
  assert.ok(hrefs.length >= 90, 'boot graph preloaded: ' + hrefs.length);
  assert.deepEqual(hrefs.filter(h => !exists(h)), []);
  assert.ok(hrefs.includes('vendor/three-0.165.0/build/three.module.min.js') && hrefs.includes('js/main.js'));
});
test('js/preloadList.js HARBOR_MODULES is fresh, exists, and excludes boot modules', () => {
  const { boot, harbor } = lists();
  assert.equal(read('js/preloadList.js'), renderListModule(harbor));
  assert.deepEqual(HARBOR_MODULES, harbor); assert.ok(harbor.includes('js/dock/index.js') && harbor.includes('js/pvp.js'));
  const b = new Set(boot); assert.equal(HARBOR_MODULES.filter(m => b.has(m)).length, 0);
  assert.deepEqual(HARBOR_MODULES.filter(m => !exists(m)), []);
});
test('zero broken static imports across the boot + harbor graphs', () => {
  const all = staticGraph(['js/main.js', 'js/pvp.js', 'js/dock/index.js', 'js/island/foot.js']);
  const bad = [];
  for (const f of all) { if (/\.min\.js$/.test(f) || !exists(f)) continue; const src = read(f).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"`\\])\/\/[^\n]*/g, '$1');
    for (const m of src.matchAll(/(?:^|[;\n}])\s*(?:import|export)\s+(?:[\w*{}\s,$]+?\s+from\s+)?['"](\.[^'"]+)['"]/g)) {
      const p = new URL(m[1], new URL('../' + f, import.meta.url)); if (!existsSync(p)) bad.push(f + ' -> ' + m[1]); } }
  assert.deepEqual(bad, []);
});
test('idle Harbor warmup has kill switches, respects Save-Data, batches work and stops on entry', async () => {
  assert.match(MAIN, /import \{ HARBOR_MODULES \} from '\.\/preloadList\.js'/);
  const lo=MAIN.indexOf('if (DOCK_ON && !appleTouchStartup'),hi=MAIN.indexOf('\nrenderer.setAnimationLoop(frame);',lo);
  assert.ok(lo>0&&hi>lo);
  const block=MAIN.slice(lo,hi);
  function start({query='',saveData=false,type='4g',hidden=false,pending=false,apple=false,state='title'}={}){
    const queue=[],hints=[],art=[],responses=[],game={state};
    const context={
      DOCK_ON:true,appleTouchStartup:apple,location:{search:query},navigator:{connection:{saveData,effectiveType:type}},
      document:{hidden},game,pvpJoinPending:pending,dock:null,dockLoading:null,enteredAt:null,
      quality:'low',isMobile:true,harborHints:new Set(), HARBOR_MODULES:Array.from({length:29},(_,i)=>'js/test-'+i+'.js'),
      setTimeout:f=>queue.push(f),window:{requestIdleCallback:f=>queue.push(f)},warmDesktop:()=>false,
      warmDockEntry:()=>{},hintHarborModule:m=>hints.push(m),
      fetch:(u,opts)=>{assert.equal(opts.priority,'low');assert.equal(opts.credentials,'same-origin');art.push(u);return new Promise(r=>responses.push(r));}
    };
    runInNewContext(block,context);
    const flush=()=>{for(let i=0;queue.length&&i<20;i++)queue.shift()();};
    return {queue,hints,art,responses,context,flush};
  }
  for(const opts of [{query:'?prefetch=0'},{saveData:true},{type:'3g'},{hidden:true},{pending:true},{apple:true},{state:'playing'}]) {
    const r=start(opts);r.flush();assert.deepEqual(r.hints,[],JSON.stringify(opts));assert.deepEqual(r.art,[]);
  }
  const disabledArt=start({query:'?warmart=0'});disabledArt.flush();
  assert.ok(disabledArt.hints.includes('js/test-28.js'));assert.deepEqual(disabledArt.art,[]);
  const entry=start();entry.queue.shift()();entry.queue.shift()();
  assert.equal(entry.hints.length,13,'first 12 Harbor hints besides PvP');
  assert.equal(entry.art.length,1,'only one cosmetic asset starts');
  entry.context.pvpJoinPending=true;entry.flush();
  assert.equal(entry.hints.length,13,'admission cancels further idle module warming');
  entry.responses[0]({ok:true,arrayBuffer:async()=>new ArrayBuffer(0)});
  await Promise.resolve();await Promise.resolve();
  assert.equal(entry.art.length,1,'admission stops the next art request when the in-flight one finishes');
});
test('harbor load: island art + your pirate start downloading in parallel (no serial await chain)', () => {
  const W = read('js/dock/world.js');
  assert.match(W, /const kitP = PAR \? loadTownKit/); assert.match(W, /const natP = PAR && NAT_ON \? loadNatureKit/); assert.match(W, /const shopsP = PAR/); assert.match(W, /parworld=0/);
  assert.ok(W.indexOf('const kitP') < W.indexOf('const skull = await skullP'), 'kits start before the first await');
  const TK = read('js/island/townkit.js'); assert.match(TK, /_kitP = loadTownKit0/); assert.match(TK, /_natP = loadNatureKit0/);
  assert.ok(DOCK.indexOf('const pirate0 = loadPirate') < DOCK.indexOf('const layout = await coastLayout()'), 'pirate GLB starts before the island build');
  assert.ok(DOCK.indexOf('loadTownKit(LOW, renderer)') < DOCK.indexOf('const layout = await coastLayout()'));
});
test('graphics: the texture tier sets anisotropy, bounded by renderer capability', () => {
  const town=read('js/island/townkit.js'),lib=read('js/island/libTex.js');
  assert.match(town, /map\.anisotropy = low \? 4 : 8/); assert.match(town, /cards\.anisotropy = low \? 4 : 8/);
  const libTier=lib.match(/const texLow = [^;]+;/)?.[0], libAni=lib.match(/t\.anisotropy = [^;]+;/)?.[0];
  const rendererAni=MAIN.match(/THREE\.Texture\.DEFAULT_ANISOTROPY = [^;]+;/)?.[0];
  assert.ok(libTier&&libAni&&rendererAni);
  for(const [low,nativeTex,cap,want,defaultWant] of [[true,false,8,4,4],[true,true,16,8,8],[false,false,4,8,4],[false,true,0,8,1]]){
    const gfxFlags={nativeTex},t={},THREE={Texture:{}},renderer={capabilities:{getMaxAnisotropy:()=>cap}};
    runInNewContext(libTier+' '+libAni+' '+rendererAni,{
      low,gfxFlags,t,THREE,renderer,isMobile:low,quality:low?'low':'high'
    });
    assert.equal(t.anisotropy,want);
    assert.equal(THREE.Texture.DEFAULT_ANISOTROPY,defaultWant);
  }
});
test('lights stay culled: cottage interiors build on entry; real island lights are High-only opt-in and pooled', () => {
  const H = read('js/dock/houses.js'); assert.match(H, /interior = buildInteriorRoom\(\{ tier, cottageId: d\.id, low \}\)/);
  assert.equal((H.match(/new THREE\.PointLight/g) || []).length, 4);
  const F=read('js/island/foot.js'),gate=F.match(/const realLights = [^;]+;/)?.[0],
    pool=F.match(/const lights = \[\]; if \(realLights\)[^\n]+/)?.[0];
  assert.ok(gate&&pool);
  for(const [low,search,want] of [[false,'',0],[false,'?islandlights=0',0],[false,'?islandlights=1',6],[true,'?islandlights=1',0]]){
    let n=0;runInNewContext(gate+' '+pool,{
      low,location:{search},URLSearchParams,THREE:{PointLight:class {}},root:{add:()=>n++}
    });
    assert.equal(n,want);
  }
});
test('mergeInto ignoreGroups merges single-material Box / Cylinder parts (zipline stations); default keeps grouped geometry separate', () => {
  const mat = new THREE.MeshBasicMaterial(), mk = () => { const h = new THREE.Group(); for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat); m.position.x = i; h.add(m); } for (let i = 0; i < 3; i++) h.add(new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1, 6), mat)); return h; };
  const a = mk(); assert.equal(mergeInto(a, [...a.children]), 0); assert.equal(a.children.length, 8);
  const b = mk(); assert.equal(mergeInto(b, [...b.children], () => '', { ignoreGroups: true }), 7); assert.equal(b.children.length, 1);
  for (const c of b.children) assert.equal(c.geometry.groups.length, 0);
  assert.match(read('js/opt.js'), /mergeInto\(host, list, \(\) => '', \{ ignoreGroups: true \}\)/);
});
test('frame(): camera and hull scratch are allocated outside the frame and reused', () => {
  const frameAt=MAIN.indexOf('function frame() {');
  for (const [key,value] of [['_camTgt','new THREE.Vector3()'],['_camD','new THREE.Vector3()'],['_UP','new THREE.Vector3(0, 1, 0)'],['_hullList','[]']]) {
    assert.ok(MAIN.indexOf(key+' = '+value)>=0&&MAIN.indexOf(key+' = '+value)<frameAt,key);
  }
  assert.match(MAIN, /_hullList\.length = 0; _hullList\.push\(player\); for \(const s of list\) _hullList\.push\(s\)/);
  assert.match(MAIN, /const tgt = _camTgt\.set\(player\.x/);
  assert.doesNotMatch(MAIN, /for \(const s of \[player, \.\.\.list\]\)/);
  assert.doesNotMatch(MAIN, /const tgt = new THREE\.Vector3\(player\.x/);
});
// ---------- t1752u / t1753u / t1754u Storm Hunt ----------
test('t1752u: #waves-entry is a top-level fixed overlay (never inside #title, which is hidden in-game)', () => {
  const title = HTML.indexOf('<div id="title" class="overlay">'), we = HTML.indexOf('<div id="waves-entry"'); assert.ok(title > 0 && we > title);
  let depth = 0, end = -1; const re = /<div\b|<\/div>/g; re.lastIndex = title; let m;
  while ((m = re.exec(HTML))) { depth += m[0] === '</div>' ? -1 : 1; if (!depth) { end = m.index; break; } }
  assert.ok(we > end, '#waves-entry must come after #title closes');
  const css = read('css/style.css'); assert.match(css, /#waves-entry \{ position: fixed; inset: 0;[^}]*z-index: 45;/);
});
test('t1752u/t1753u: Storm Hunt from inside the game starts straight away, steps aboard, and switches the dock world off', () => {
  assert.match(MAIN, /const inGame = game\.mode === 'pvp' && game\.state !== 'title', nm = getSavedName\(\) \|\| \(pvp && pvp\.name\)/);
  assert.match(MAIN, /if \(dock\?\.onFoot\) dock\.goAboard\?\.\(true\)/);
  assert.match(MAIN, /const leftPvp = game\.mode === 'pvp' && mode !== 'pvp';/); assert.match(MAIN, /if \(leftPvp\) pvp\?\.leave\(\);/);
  assert.match(MAIN, /if \(leftPvp && dock\) \{ try \{ dock\.ship\(0\); \}/);
  assert.match(MAIN, /resetShop\(\);/); assert.match(read('js/pvp.js'), /window\.PFP_OPEN_WAVES\?\.\(\)/);
  assert.match(DOCK, /startWaves: \(\) => \{ goAboard\(true\); ctx\.openWaves\(\); \}/);
});
test('Storm Hunt credits 10% of validated score; no run gold is banked, and Harbor waits for the one payout', async () => {
  // Execute only the pure present-day award expression, never a database call.
  const idx=read('supabase/functions/pvp/index.ts'),claim=idx.slice(idx.indexOf('case "waves_claim":'),idx.indexOf('case "waves_score":'));
  const formula=claim.match(/const base = ([^/]+)\/\*[^*]+\*\/, gold = ([^;]+);/);
  assert.ok(formula&&claim.indexOf('wavesProblem(')<claim.indexOf('const base')&&claim.indexOf('const base')<claim.indexOf('db.rpc('));
  for(const [score,holder,gfind,b,g] of [[0,false,0,0,0],[9,false,0,0,0],[10,false,0,1,1],[249,true,.10,24,53],[-9,false,0,0,0]]) {
    const result=runInNewContext('['+formula[1]+','+formula[2].replace(/\bbase\b/g,'('+formula[1]+')')+']',{score,holder,gfind});
    assert.deepEqual(Array.from(result),[b,g]);
  }
  assert.match(claim,/p_score: score, p_wave: wave/);
  const a=MAIN.indexOf('function wavesBank()'),z=MAIN.indexOf("$('btn-again').onclick",a);
  assert.ok(a>=0&&z>a);
  const callbacks=[], game={mode:'waves',runId:'test-run',wave:12,score:249,sunk:1,gold:99999};
  let resolveClaim;
  const profile={gold:77},el={classList:{add(){},contains:()=>false,toggle(){}}};
  const api=runInNewContext(MAIN.slice(a,z)+';({wavesBank,returnToHarbor})',{
    game,profile,$:()=>el,WAVES_HOME:true,closeShop(){},startPvp:async()=>{callbacks.push('enter');game.mode='pvp';},
    wavesClaim:request=>{callbacks.push(['claim',request]);return new Promise(r=>resolveClaim=r);},
    formatGoldAmount:n=>String(n),toTitle(){throw Error('unexpected fallback');}
  });
  const first=api.returnToHarbor(), second=api.returnToHarbor();
  assert.equal(callbacks.length,1);
  assert.equal(callbacks[0][1].score,249);assert.equal(callbacks[0][1].gold,undefined);
  resolveClaim({ok:true,gold:24});await Promise.all([first,second]);
  assert.equal(callbacks.length,2);assert.equal(callbacks[1],'enter');assert.equal(profile.gold,77);
  assert.match(MAIN, /'⚓ RETURN TO HARBOR'/);
  assert.doesNotMatch(MAIN, /profile\.gold \+= game\.gold/);
});
test('t1754u: the old open sea in Storm Hunt + Arena: scene-level island pieces follow the harbor world', () => {
  assert.match(DOCK, /const EXTRA_RE = \/\^\(zipline\|battle_areas\|house_plaques\|house_fallback_exteriors\)\$\//);
  assert.match(DOCK, /harborExtras\(v \|\| viewing\); \/\/ \[v330\] t1754u/); assert.match(DOCK, /harborExtras\(view \|\| on\);/);
  assert.match(DOCK, /setZone\(v \|\| viewing\);/); // islands.setHarbor(null) off the harbor = the classic rocky open sea
  assert.match(read('js/dock/zipline.js'), /g\.name = 'zipline'/); assert.match(read('js/onfoot/battle.js'), /root\.name = 'battle_areas'/);
});
