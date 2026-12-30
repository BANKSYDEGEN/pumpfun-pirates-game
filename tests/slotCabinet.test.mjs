import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {order, PITCH, stopAngle, displayedKeys} from '../js/casino/slotCabinet.js';
import {names, iconUrl, finishes, finishFor, neighbor} from '../js/casino/slotMarks.js';
import {SLOT_SYMBOLS} from '../js/casino/engine.js';
import {cabinetPose,stationPoint} from '../js/island/table3d.js';
import {CASINO_TABLES,CASINO_WING_TABLES} from '../js/island/casinoData.js';
import {CLUB_SLOTS,RISE,slotFace} from '../js/island/casinoClub.js';

test('all original receipt keys map exactly to drum angles and themed marks',()=>{
  assert.deepEqual(new Set(order),new Set(SLOT_SYMBOLS));
  assert.equal(names.seven,'Skull');
  assert.equal(names.chest,'Ship');
  assert.equal(names.skull,'Emerald');
  assert.equal(new Set(SLOT_SYMBOLS.map(iconUrl)).size,7);
  for(const k of SLOT_SYMBOLS){
    assert.equal(displayedKeys([{rotation:{x:stopAngle(k)}}])[0],k);
    assert.equal(displayedKeys([{rotation:{x:stopAngle(k)+14*PITCH}}])[0],k);
  }
});
test('all 10 cabinets stay at the existing station feet, raised club floor, and face their interaction',()=>{
  const all=[...CASINO_TABLES,...CASINO_WING_TABLES,...CLUB_SLOTS].filter(x=>x.game==='slots');
  assert.equal(all.length,10);
  for(const station of all){
    const raised=CLUB_SLOTS.includes(station)?RISE:0;
    const pose=cabinetPose({id:station.id,station,p:['slots',0,0,0,raised]});
    assert.deepEqual([pose.x,pose.z],stationPoint(station));
    assert.equal(pose.y,raised);
    const [x,z]=stationPoint({at:station.e});
    const d=Math.hypot(x-pose.x,z-pose.z);
    assert.ok(d>=1.2);
    assert.ok(Math.abs((x-pose.x)/d-Math.sin(pose.yaw))<1e-9);
    assert.ok(Math.abs((z-pose.z)/d-Math.cos(pose.yaw))<1e-9);
  }
});
test('3D slot visuals are still reached solely through the existing client with an explicit control',()=>{
  const source=readFileSync(new URL('../js/casino/ui.js',import.meta.url),'utf8');
  assert.match(source,/const res = await call\('slots', \{ bet, choice: null \}\)/);
  assert.match(source,/if \(S.busy \|\| ov.classList.contains\('wait3d'\)/);
  assert.doesNotMatch(source,/onTap:\s*slSpin/);
});

test('every bank has distinct cabinet names, non-winning idle lines and matching prompts',()=>{
  const all=[...CASINO_TABLES,...CASINO_WING_TABLES,...CLUB_SLOTS].filter(t=>t.game==='slots');
  assert.deepEqual(CLUB_SLOTS.map(q=>slotFace(q.id)),['CORAL','PEARL','EMERALD']);
  for(const line of [all.slice(1,4),all.slice(4,7),CLUB_SLOTS]){
    assert.equal(new Set(line.map(q=>slotFace(q.id))).size,3);
  }
  const gallery=['house_slot_0',...CLUB_SLOTS.map(q=>q.id),'house_slot_1'];
  assert.equal(new Set(gallery.map(slotFace)).size,5);
  assert.equal(new Set(gallery.map(q=>finishFor(q).idle.join('/'))).size,5);
  for(const {id,title,label} of all){
    assert.equal(title,slotFace(id)+' TREASURE SLOTS');
    assert.equal(label,'E · '+title);
    assert.equal(finishFor(id),finishes[slotFace(id)]);
    const {idle}=finishFor(id);
    assert.equal(new Set(idle).size,3);
    assert.deepEqual(displayedKeys(idle.map(k=>({rotation:{x:stopAngle(k)}}))),idle);
  }
});
test('the flat display shows the same upper and lower symbols as the real drums at every stop',()=>{
  for(const k of SLOT_SYMBOLS)for(const d of [-1,1]){
    const adjacent=displayedKeys([{rotation:{x:stopAngle(k)-d*PITCH}}])[0];
    assert.equal(neighbor(k,d),adjacent);
  }
});
