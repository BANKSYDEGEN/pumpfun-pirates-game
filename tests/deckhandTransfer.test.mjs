import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { fakeDom } from './helpers/fakeDom.mjs';
import { PirateGLB } from '../js/pirateGLB.js';
import { addCrew, setCrewQuality, deckCrewContacts, deckhandPatrols, applyShipCrewRoster, setDeckCrewAway } from '../js/crew.js';
import { crewAppearance } from '../js/crewV4.js';
import { deckhandSeed, DECKHAND_SEEDS } from '../js/shipCrewRoster.js';
import { createFollowers } from '../js/onfoot/followers.js';
import { createShoreRoster } from '../js/onfoot/shoreCrew.js';
import { readFileSync } from 'node:fs';

const lanes=[{x:-1,a:1,b:4},{x:1,a:1,b:4},{x:0,a:5,b:7}];
function makeShip(quality,compact=false,transfer=true){
 setCrewQuality(quality,quality==='low');
 const body=new T.Group(),guns=[{x:3,y:2,z:0,sx:1,i:0},{x:-3,y:2,z:0,sx:-1,i:0}];
 const lod=addCrew(body,{guns,helm:{x:0,y:2,z:-3},walk:{lanes:compact?[]:lanes,y:2},transferDeckhands:transfer});
 body.add(lod);return {body,lod,contacts:deckCrewContacts(body)};
}
for(const quality of ['low','high'])test(quality+' exact same three deck identities become the shore roster, then return; no extra guns or collisions',t=>{
 const {doc}=fakeDom(),create=doc.createElement;
 doc.createElement=tag=>{const el=create(tag);if(tag==='canvas')el.getContext=()=>new Proxy({}, {get:(_,k)=>k==='getImageData'?(_,__,w,h)=>({data:new Uint8ClampedArray(w*h*4)}):k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}});return el;};
 t.mock.method(PirateGLB,'create',()=>new Promise(()=>{}));
 const {body,lod,contacts}=makeShip(quality),deck=()=>contacts().filter(c=>c.role===1);
 const guns=contacts().filter(c=>c.role===0).map(c=>c.seat);
 assert.equal(guns.length,2);assert.deepEqual(deck().map(c=>c.seat.v),DECKHAND_SEEDS);
 const roster={'deck:2':'inez'};
 applyShipCrewRoster(body,roster);
 let flag=true,walker={w:{x:0,y:3,z:.16,yaw:0,jumps:1}};
 const floor=(x,z)=>Math.abs(x)<=2&&z>=0?3:null;
 const world={deckAt:floor,ground:(x,z)=>floor(x,z)??-3,water:(x,z)=>floor(x,z)===null?0:null,blocked:()=>false};
 const hp=createShoreRoster();
 const team=createFollowers({scene:new T.Scene(),world,walker,low:quality==='low',stageLocal:true,shoreRoster:hp,flagEscort:()=>flag,lookSeedOf:i=>deckhandSeed(i,roster),onActive:away=>setDeckCrewAway(body,away)});
 t.after(()=>team.dispose());
 for(let i=0;i<7;i++)team.prepareNext();
 assert.deepEqual(team.list.map(c=>c.lookSeed),[18,43,20]);
 assert.deepEqual(deck().map(c=>c.seat.lookV??c.seat.v),[18,43,20]);
 const verifyAppearance=()=>{for(const c of team.list){
  const g=c.p.object.userData.gear,a=crewAppearance(c.lookSeed);
  assert.equal(g.skinColor,a.skinColor);assert.equal(g.hairColor,a.hairColor);
  assert.equal(g.eyeColor,a.eyeColor);assert.equal(g.body,a.female?1:0);
 }};
 verifyAppearance();assert.ok(team.list.every(c=>!c.p.object.visible));
 // Existing dry-pier landing path: the captain lands, the three followers use safe grounded formation.
 team.enter(true);assert.equal(deck().length,0);assert.deepEqual(contacts().filter(c=>c.role===0).map(c=>c.seat),guns);
 for(let i=0;i<6;i++)team.update(1/60);
 assert.ok(team.list.every(c=>c.p.object.visible&&c.body.y===3&&!c.body.swim));
 assert.equal(new Set(team.list.map(c=>c.x+'/'+c.z)).size,3);
 const same=team.list.slice();
 // Combat health stays with the same slot, even when attempting to exit/re-enter.
 assert.ok(team.hurtShore(same[1],100));assert.equal(hp.health(1),0);
 assert.equal(team.list.length,2);
 team.exit();assert.equal(deck().length,3);assert.ok(same.every(c=>!c.p.object.visible));
 team.enter();assert.equal(deck().length,0);assert.equal(team.list.length,2);
 team.exit();team.recoverShore();
 assert.equal(hp.health(1),100);
 team.enter();assert.deepEqual(team.list,same);
 // Fast reboard then water departure keeps identity, and CTF escort uses the existing three slots.
 team.exit();walker.w.z=-2;walker.w.y=0;walker.w.swim=true;flag=false;
 team.enter();assert.equal(deck().length,0);verifyAppearance();
 team.exit();assert.equal(deck().length,3);assert.ok(same.every(c=>!c.p.object.visible));
 // Leaving and immediately entering helm never duplicates gunner/captain slots.
 for(let i=0;i<3;i++){team.enter();team.exit();}
 assert.equal(deck().length,3);assert.equal(lod.userData.seats.length,6);
});
test('compact player hull stays without deck roamers; non-player low quality keeps its prior roster cap',()=>{
 for(const [compact,transfer] of [[true,true],[false,false]]){
  const {body,contacts}=makeShip('low',compact,transfer);
  assert.equal(contacts().filter(c=>c.role===1).length,0);
  setDeckCrewAway(body,true);assert.equal(contacts().filter(c=>c.role===0).length,2);
 }
});
test('remote presentation uses existing validated foot state and no new network fields',()=>{
 const src=readFileSync(new URL('../js/pvp.js',import.meta.url),'utf8');
 assert.match(src,/if \('ft' in m\) p\.voiceOnFoot = Array\.isArray\(m\.ft\).*m\.ft\.every\(Number\.isFinite\)/);
 assert.match(src,/setDeckCrewAway\(e\.mesh\?\.userData\?\.body,!!\(p\.inHarbor&&p\.voiceOnFoot\)\)/);
 const a=makeShip('high'),b=makeShip('high');
 setDeckCrewAway(a.body,true);
 assert.equal(a.contacts().filter(c=>c.role===1).length,0);assert.equal(b.contacts().filter(c=>c.role===1).length,3);
 setDeckCrewAway(a.body,false);assert.equal(a.contacts().filter(c=>c.role===1).length,3);
});

test('persistent deck presentation hides original art but not physical crew contacts',()=>{
  const {body,lod,contacts}=makeShip('high'),poses=Array.from({length:3},()=>({motion:{},position:new T.Vector3()}));
  const before=contacts().filter(c=>c.role===1).map(c=>[c.x,c.y,c.z]);
  assert.ok(deckhandPatrols(body,poses));
  assert.deepEqual(poses.map(c=>c.position.toArray()),before);
  setDeckCrewAway(body,'patrol');
  assert.equal(lod.children[0].material.uniforms.uShoreAway.value,2);
  assert.deepEqual(contacts().filter(c=>c.role===1).map(c=>[c.x,c.y,c.z]),before);
  assert.ok(deckhandPatrols(body,poses));
  setDeckCrewAway(body,true);
  assert.equal(contacts().filter(c=>c.role===1).length,0);
  assert.equal(deckhandPatrols(body,poses),false);
  setDeckCrewAway(body,false);
  assert.equal(contacts().filter(c=>c.role===1).length,3);
  const small=makeShip('low',true);
  assert.equal(deckhandPatrols(small.body,poses),false);
});
