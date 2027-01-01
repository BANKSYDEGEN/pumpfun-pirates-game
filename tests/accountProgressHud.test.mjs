import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Load accountProgressHud.js with a controllable readPlayerProgress stub (avoids browser importmap 'three' from pvpSave.js)
let stubProgress = null;
globalThis.__TEST_READ_PROGRESS__ = async () => stubProgress;
const hudSrc = fs.readFileSync(path.join(root, 'js/accountProgressHud.js'), 'utf8')
  .replace("import { readPlayerProgress } from './pvpSave.js';", 'const readPlayerProgress = (...a) => globalThis.__TEST_READ_PROGRESS__(...a);')
  .replace("'./dock/prestigeAura.js'", JSON.stringify(new URL('../js/dock/prestigeAura.js',import.meta.url).href))
  .replace("'./xpCurve.js'",JSON.stringify(new URL('../js/xpCurve.js',import.meta.url).href));
const { accountLevel, progression, refreshProfileProgress } = await import('data:text/javascript;base64,' + Buffer.from(hudSrc).toString('base64'));

function makeEl() {
  const attrs = new Map();
  return {
    textContent: '',
    hidden: false,
    max: 100,
    value: 0,
    isConnected: true,
    setAttribute(k, v) { attrs.set(k, String(v)); },
    getAttribute(k) { return attrs.get(k) ?? null; },
  };
}

function makeProfileSection() {
  const els = {
    '[data-level]': makeEl(),
    '[data-total]': makeEl(),
    '[data-prestige]': makeEl(),
    '[data-prestige-bonus]': makeEl(),
    'progress': makeEl(),
    '[data-detail]': makeEl(),
  };
  return {
    isConnected: true,
    els,
    querySelector(sel) { return els[sel] ?? null; },
  };
}

test('accountLevel accepts enabled valid responses and rejects disabled/invalid ones', () => {
  assert.equal(accountLevel({ ok: true, enabled: true, level: 1 }), 1);
  assert.equal(accountLevel({ ok: true, enabled: true, level: 50 }), 50);
  assert.equal(accountLevel({ ok: true, enabled: false, level: 1 }), null);
  assert.equal(accountLevel({ ok: false, enabled: true, level: 1 }), null);
  assert.equal(accountLevel({ ok: true, enabled: true, level: 0 }), null);
  assert.equal(accountLevel({ ok: true, enabled: true, level: 51 }), 51);
  assert.equal(accountLevel(null), null);
});

test('progression computes exact continuous bar values and retains lifetime XP',()=>{
 const l1=progression({ok:true,enabled:true,level:1,cycleXp:75,lifetimeXp:75,progressionMode:'continuous',progressionXp:75,nextLevelXp:100,prestige:0});
 assert.deepEqual(l1,{level:1,lifetime:75,max:false,goal:100,value:75,left:25});
 const l50=progression({ok:true,enabled:true,level:50,cycleXp:175,lifetimeXp:134050,progressionMode:'continuous',progressionXp:134050,nextLevelXp:140975,prestige:1});
 assert.deepEqual(l50,{level:50,lifetime:134050,max:false,goal:7100,value:175,left:6925});
});
test('refreshProfileProgress paints continuous level, total XP, progress, no old badge', async()=>{
 const sec=makeProfileSection();
 stubProgress={ok:true,enabled:true,level:50,cycleXp:175,lifetimeXp:134050,progressionMode:'continuous',progressionXp:134050,nextLevelXp:140975,prestige:1};
 await refreshProfileProgress(sec);
 assert.equal(sec.els['[data-level]'].textContent,'Level 50');
 assert.equal(sec.els['[data-total]'].textContent,'134,050 total XP');
 assert.equal(sec.els['[data-prestige]'].hidden,true);
 assert.equal(sec.els['progress'].hidden,false);
 assert.equal(sec.els['progress'].max,7100);
 assert.equal(sec.els['progress'].value,175);
 assert.equal(sec.els['[data-detail]'].textContent,'6,925 XP to Level 51');
});
test('pvpSave refreshes account XP on recorded PvP kill, treasure dig, and initial device key', () => {
  const src = fs.readFileSync(path.join(root, 'js/pvpSave.js'), 'utf8');
  assert.match(src, /if \(j\.result === 'recorded'\) signalProgressRefresh\(\);/);
  assert.match(src, /if\(j\?\.ok&&!j\.error\)\{const extra=await retailChestReceipt\('map',id\);if\(!same\(\)\)return stale;signalProgressRefresh\(\);/);
  assert.match(src, /ls\.set\(DK_KEY, k\); signalProgressIdentityChange\(\);/);
});

test('Account progression card has no Prestige offer or confirmation',()=>{
 const src=fs.readFileSync(path.join(root,'js/uiProfile.js'),'utf8');
 assert.match(src,/id="pf-account-xp"/);
 assert.doesNotMatch(src,/<button[^>]+data-prestige-(?:open|apply)/);
 assert.match(src,/Device practice only/);
});
test('retired prestige receipts cannot reset voyage or discard cottage storage', async () => {
  const src = fs.readFileSync(path.join(root,'js/pvpSave.js'),'utf8');
  const fn = src.slice(src.indexOf('export function resetVoyageForPrestige'), src.indexOf('function notePrestige'));
  const {resetVoyageForPrestige}=await import('data:text/javascript;base64,'+Buffer.from(fn).toString('base64'));
  const old={v:1,ch:{done:['intro'],prestige:1},cave:{on:false,prize:'kept'},lq:{day:'2026-12-21',paid:3},kos:5};
  const storage=new Map([['pfp_story_v1',JSON.stringify(old)],['pfp_story_voyage_v1',JSON.stringify({...old,ch:{...old.ch,voyage:1}})],['inventory','rare'],['booty','1000'],['cottages','kept']]);
  const before=JSON.stringify([...storage]);
  for(const level of [0,1,2,50,100]) for(const accepted of [false,true]){
    assert.equal(resetVoyageForPrestige(level,{storage,accepted}),false);
    assert.equal(JSON.stringify([...storage]),before);
  }
  const note=src.slice(src.indexOf('function notePrestige'),src.indexOf('export async function prestigeNow'));
  assert.doesNotMatch(note,/resetVoyageForPrestige\(/);
  // Preserve the separate historical ship epoch guard: changing it blindly
  // may let a stale device restore upgrades from before an old reset.
  assert.match(note,/levels: Object.fromEntries\(UPGRADES.map/);
  const story=fs.readFileSync(path.join(root,'js/dock/storyMissions.js'),'utf8');
  const houses=fs.readFileSync(path.join(root,'js/dock/houses.js'),'utf8');
  assert.doesNotMatch(story,/addEventListener\('pfp-prestige/);
  assert.doesNotMatch(houses,/addEventListener\('pfp-prestige-accepted/);
});
test('title help explains continuous levels and no prestige reset',()=>{
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const faq=html.slice(html.indexOf('id="faq"'),html.indexOf('id="faq"')+6000);
  assert.match(faq,/ACCOUNT LEVELS &amp; AURAS/);
  assert.match(faq,/Every 50 levels unlocks another selectable aura/);
  assert.doesNotMatch(faq,/choose Prestige|return to Level 1/);
});
