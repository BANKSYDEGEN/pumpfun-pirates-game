import test from 'node:test';
import assert from 'node:assert/strict';
import { FIGHT_S, STRIKES, TIERS, atRodStation, makeReelFight, nextReelZone, reelPull, stepReel } from '../js/island/areas/fishTune.js';

test('single action and live marker: immediate duplicate input cannot help or cost a strike', () => {
  const f=makeReelFight('common',5,()=>0.5);
  assert.equal(f.zc,0.5);
  f.p=f.zc;
  assert.equal(reelPull(f,5.1,()=>0.5),'perfect');
  assert.equal(f.got,1);
  assert.ok(Math.abs(f.p-f.zc) > f.zone/2);
  assert.equal(reelPull(f,5.1),'wait');
  assert.equal(reelPull(f,5.29),'wait');
  assert.equal(f.miss,0);
  assert.equal(reelPull(f,5.31),'miss');
  assert.equal(f.miss,1);
});

test('tug patterns vary while pulls, strike limits and economy stay unchanged', () => {
  for (const rarity of Object.keys(TIERS)) {
    assert.notEqual(makeReelFight(rarity,0,()=>0).zc,makeReelFight(rarity,0,()=>0.99).zc);
    const f=makeReelFight(rarity,0,()=>0.5);
    for (let i=0;i<f.need;i++) {
      f.p=f.zc; const n=reelPull(f,i+0.5,()=>0.95);
      assert.equal(n,i===f.need-1?'land':'perfect'); assert.equal(f.got,i+1);
    }
    const m=makeReelFight(rarity,0);
    for(let i=0;i<STRIKES;i++){
      m.p=0; assert.equal(reelPull(m,i+0.5),i===STRIKES-1?'snap':'miss');
    }
    assert.equal(reelPull(m,FIGHT_S+0.1),'expired');
  }
});

test('new green zones stay playable across the full marker range, including dropped frames', () => {
  for (const n of [0,0.07,0.25,0.5,0.75,0.99,1]) {
    const z=nextReelZone(0.34,n,()=>0.6);
    assert.ok(z>=0.17 && z<=0.83);
    assert.ok(Math.abs(n-z)>0.17);
  }
  const f=makeReelFight('legendary',0);
  for(const dt of [0.016,0.25,1,4.8,9,0.15]){
    stepReel(f,4,dt); assert.ok(f.p>=0&&f.p<=1); assert.ok(f.zc>=f.zone/2&&f.zc<=1-f.zone/2);
  }
});

test('rod requires actual dock footing, not the same X/Z while swimming underneath or in transit', () => {
  const dock={x:-205,z1:-97,hw:1.6}, y=21.6, m={x:-205,z:-95.8,y,fishAllowed:true};
  assert.ok(atRodStation(m,dock,y));
  assert.ok(atRodStation({...m,x:-203.5},dock,y));
  assert.ok(!atRodStation({...m,y:20.2},dock,y));
  assert.ok(!atRodStation({...m,fishAllowed:false},dock,y));
  assert.ok(!atRodStation({...m,z:-92},dock,y));
  assert.ok(!atRodStation(null,dock,y));
});
