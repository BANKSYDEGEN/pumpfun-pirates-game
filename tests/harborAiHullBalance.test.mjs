// v895 Harbor NPC hull pacing. Exercise the actual host/spawn function against
// deterministic dependencies, comparing only the two v894 hull constants.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as cfg from '../js/config.js';
import { BALL_DMG, modeStats, maxRun, newRun } from '../js/upgrades.js';

const pvp = readFileSync(new URL('../js/pvp.js', import.meta.url), 'utf8');
const src = pvp.slice(pvp.indexOf('  function scaleAi(e)'), pvp.indexOf('  function clearLocalAi('));
const legacyAI = {...cfg.HARBOR_AI, hpMul: 2.15};
const legacyHp = L => 1 + 0.2 * Math.max(0,L);
const spawn = (L, boss, old = false) => {
  const e = {harborBoss:boss, hp:70,maxHp:70, maxSpeed:8, cd:3, mesh:{userData:{len:20,beam:6,depth:2,hitLen:20},scale:{multiplyScalar(k){this.k=k}}}};
  const api = new Function('copyLevel','harborScale','HARBOR_SIZE_PER_LV','HARBOR_HP_BASE','harborHpScale','PVP_DMG_MUL','HARBOR_AI','HARBOR_DMG_PER_LV','PVP_AI_DMG_MUL','harborGoldRoll','HARBOR_BOSS','harborGold','K',src+';return scaleAi;');
  api(() => L,cfg.harborScale,cfg.HARBOR_SIZE_PER_LV,cfg.HARBOR_HP_BASE,old?legacyHp:cfg.harborHpScale,cfg.PVP_DMG_MUL,old?legacyAI:cfg.HARBOR_AI,cfg.HARBOR_DMG_PER_LV,cfg.PVP_AI_DMG_MUL,l=>cfg.harborGoldRoll(l,()=>0.5),cfg.HARBOR_BOSS,cfg.harborGold,{refitGuns(){}})(e);
  return e;
};
test('new regular AI and Commodore hull health is easier, scales monotonically, and remains substantial', () => {
  for(let L=0;L<=44;L++){
    const regular=spawn(L,false), boss=spawn(L,true), oldRegular=spawn(L,false,true), oldBoss=spawn(L,true,true);
    assert.equal(regular.hp,regular.maxHp);
    assert.equal(boss.hp,boss.maxHp);
    assert.ok(regular.hp/oldRegular.hp >= .8 && regular.hp/oldRegular.hp <= .94, 'regular L'+L);
    assert.ok(boss.hp/oldBoss.hp >= .86 && boss.hp/oldBoss.hp <= 1, 'boss L'+L);
    assert.ok(boss.hp>regular.hp*2);
    if (L>0) { assert.ok(regular.hp>spawn(L-1,false).hp); assert.ok(boss.hp>spawn(L-1,true).hp); }
  }
  assert.deepEqual([spawn(0,false).hp,spawn(44,false).hp],[196,1662]);
  assert.deepEqual([spawn(0,true).hp,spawn(44,true).hp],[441,3739.5]);
});
test('only assigned hull health changes: spawned payout, AI attack, movement, cannon count, geometry, and cooldown unchanged', () => {
  for(let L=0;L<=44;L++)for(const boss of [false,true]){
    const withoutHp=({hp,maxHp,...rest})=>rest;
    const next=spawn(L,boss),old=spawn(L,boss,true);
    // The fixture creates a unique method per ship; normalize just for structural comparison.
    next.mesh.scale.multiplyScalar=old.mesh.scale.multiplyScalar;
    assert.deepEqual(withoutHp(next),withoutHp(old));
  }
  assert.equal(cfg.HARBOR_BOSS.every[0],180);
  assert.equal(cfg.HARBOR_BOSS.every[1],300);
  assert.deepEqual([0,10,20,30,44].map(cfg.harborGold),[50,119,187,256,351]);
  assert.deepEqual([0,10,20,30,44].map(cfg.harborGoldRange),[[25,75],[59,178],[94,281],[128,383],[176,527]]);
  assert.deepEqual([0,1,2,3,4,5].map(cfg.pvpTierCost),[75,540,930,1500,2360,3750]);
});
test('estimated one-side sustained attack using actual player stats: maxed ship needs fewer connected broadsides; beginner remains safe from trivial one-volley kills', () => {
  const PVP={base:cfg.PVP_BASE_HP,mul:cfg.PVP_HULL_MUL,boost:true};
  const estimate=(run,accuracy,boss) => {
    const L=Object.values(run.levels).reduce((a,b)=>a+b,0),p=modeStats(run,PVP);
    const damage=(BALL_DMG[0]+BALL_DMG[1])/2*p.gunDmg*cfg.PVP_DMG_MUL*p.cannons*accuracy;
    const shots=[true,false].map(old=>Math.ceil(spawn(L,boss,old).hp/damage));
    return {shots,seconds:shots.map(n=>Number(((n-1)*p.reload).toFixed(2)))};
  };
  assert.deepEqual(estimate(newRun(),0.65,false),{shots:[4,4],seconds:[6.6,6.6]});
  assert.deepEqual(estimate(maxRun(),0.65,false),{shots:[11,9],seconds:[9.75,7.8]});
  assert.deepEqual(estimate(maxRun(),0.65,true),{shots:[22,19],seconds:[20.47,17.55]});
  assert.ok(estimate(newRun(),1,false).shots[1]>=2);
  assert.ok(estimate(maxRun(),1,false).shots[1]>=5);
});
test('both regular and boss spawn paths use the same tuning and host snapshots share actual HP; remote players untouched', () => {
  const regular=pvp.slice(pvp.indexOf('  function aiTick(dt)'),pvp.indexOf('  // harbor economy:'));
  const boss=pvp.slice(pvp.indexOf('  function spawnBoss()'),pvp.indexOf('  function bossTick(dt)'));
  assert.match(regular,/scaleAi\(e\); bots\.set\(id, e\)/);
  assert.match(boss,/scaleAi\(e\); bots\.set\(id, e\)/);
  assert.match(pvp,/const aiRows = .*?Math\.round\(b\.hp\), Math\.round\(b\.maxHp\)/);
  assert.equal(cfg.PVP_BASE_HP,380);
  assert.equal(cfg.PVP_HULL_MUL,1.5);
  assert.equal(cfg.PVP_DMG_MUL,1.4);
  assert.equal(cfg.PVP_AI_DMG_MUL,3.05);
});
