import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { t2w, toHarbor, fromHarbor } from '../js/island/coast.js';
import { spectatorSlots, coliseumSpectators, seatCrew, CREW_PER_BENCH, CAPTAINS_IN_STANDS } from '../js/onfoot/coliseumSpectators.js';

test('eight sorted captains deterministically reserve separate three-seat groups',()=>{
  const ids=Array.from({length:8},(_,i)=>`pirate-${i}`);
  const got=spectatorSlots(ids);
  assert.deepEqual(got,spectatorSlots([...ids].reverse()));
  assert.equal(got.size,CAPTAINS_IN_STANDS);
  assert.equal(new Set([...got.values()].flatMap(s=>[s*3,s*3+1,s*3+2])).size,24);
  assert.equal(spectatorSlots([...ids,ids[0],'overflow']).size,8);
  assert.equal(CREW_PER_BENCH,3);
});
test('shared shell assigns local and valid streamed peers without reserving for canoe or zipline',()=>{
  const seats=Array.from({length:24},(_,i)=>({x:i+20,z:i+50,y:11,yaw:i*.01}));
  const c=coliseumSpectators({footToHarbor:toHarbor,harborToFoot:fromHarbor},seats);
  const spot=(lx,lz)=>{const [x,z]=toHarbor(...t2w(lx,lz));return {x,z};};
  const arena=spot(61,-136), outside=spot(-135,-144);
  const pears=new Map([['peer',arena],['can', {...arena,cn:[1,0,0]}],['zip',{...arena,fy:12}],['street',outside]]);
  c.update('me',arena,pears);
  const mine=c.seatsFor('me'), theirs=c.seatsFor('peer');
  assert.equal(mine.length,3);assert.equal(theirs.length,3);
  assert.ok(!mine.some(a=>theirs.some(b=>a.x===b.x && a.z===b.z)));
  for (const key of ['can','zip','street']) assert.equal(c.seatsFor(key),null);
  c.update('me',arena,pears);assert.equal(c.seatsFor('me'),mine,'unchanged membership keeps the same bench object');
  c.update('me',outside,pears);assert.equal(c.seatsFor('me'),null);assert.equal(c.seatsFor('peer').length,3);
  pears.delete('peer');c.update('me',outside,pears);assert.equal(c.seatsFor('peer'),null);
  c.clear();assert.equal(c.seatsFor('street'),null);
});
test('seated follower uses existing rig pose and sets the actual hip on the stand',()=>{
  const o=new THREE.Group(), hip=new THREE.Bone();hip.name='root';hip.position.set(0,.84,0);o.add(hip);
  const updates=[];const c={p:{object:o,update:(...a)=>updates.push(a)},fight:{mode:'gun'}};
  o.userData.canoeSeat=true;o.userData.emote='cheer';o.userData._cfW={gun:{visible:true},sword:{visible:true}};
  const seat={x:11,z:-22,y:10.98,yaw:.4};
  seatCrew(c,seat,{position:new THREE.Vector3(10,12,-18)},.016);
  assert.deepEqual(updates,[[.016,0,'sit']]);assert.equal(c.speed,0);
  assert.equal(c.spectating,true);assert.equal(c.fight,null);
  assert.equal(o.userData.canoeSeat,undefined);assert.equal(o.userData.emote,null);
  assert.equal(o.userData._cfW.gun.visible,false);assert.equal(o.userData._cfW.sword.visible,false);
  assert.ok(Math.abs(hip.getWorldPosition(new THREE.Vector3()).y-(seat.y+.025))<1e-6);
  assert.equal(o.rotation.y,.4);
  seatCrew(c,seat,{position:new THREE.Vector3(400,0,0)},.016);
  assert.equal(o.visible,false);assert.equal(updates.length,1);
});
