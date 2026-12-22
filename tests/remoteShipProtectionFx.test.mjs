import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import * as THREE from 'three';

const code=readFileSync(new URL('../js/pvp.js',import.meta.url),'utf8');
const slice=(a,b)=>{
 const i=code.indexOf(a),j=code.indexOf(b,i+1);
 assert.ok(i>=0&&j>i);
 return code.slice(i,j);
};

test('remote framed spawn, harbor berth arrival and respawn retain protection with no shield mesh',()=>{
 const scene=new THREE.Scene(),local={alive:true,mesh:{userData:{len:9}}};
 const addFloat=new THREE.Group();
 const evaluate=runInNewContext(`
 let rateRoom, rateAt=-Infinity, sampleStep=.25;
 ${slice('  function updateRemote(e, dt)', '  // per-ship skin hook')}
 ${slice('  const shieldGeo', '  function dropShip')}
 ${slice('  function shipProtectedHarbor(s)', '  const harborPvpCanHit')}
 ({ updateRemote, shield, shipProtectedHarbor });
 `,{THREE,scene,P:()=>local,performance,where:'harbor',room:{hz:()=>4},HB_PVP_ON:true,
 SHIP_LOD:true, peers:new Map(), mooredStep:()=>.016,
 farCrew:()=>{},skinFx:()=>{},angWrap:x=>x,me:{protect:2},unmannedLocal:()=>false,
 K:{camera:null,floatShip:()=>{if(!addFloat.parent)scene.add(addFloat);}}});
 const remote={alive:false,x:0,y:0,z:0,yaw:0,mesh:{userData:{len:9}},net:{kind:'player'}};
 const receive=(a,p,unmanned)=>{remote.netState={at:performance.now(),a,p,v:0,t:0,x:20,z:17,y:0,h:80,m:80};remote._unmanned=unmanned;evaluate.updateRemote(remote,.016);};
 for (const [alive,prot,docked,protectedShip] of [[true,true,false,true],[true,true,true,true],
   [true,false,true,true],[true,false,false,false],[false,false,false,true],[true,true,false,true]]) {
   receive(alive,prot,docked);
   assert.equal(remote.alive,alive);
   assert.equal(remote.prot,prot);
   assert.equal(evaluate.shipProtectedHarbor(remote),protectedShip);
   assert.equal(remote.shield,undefined);
   assert.deepEqual(scene.children,[addFloat]);
 }
 assert.match(code,/shield\(pl, pl\.alive && !me\.dead && me\.protect > 0\)/);
 evaluate.shield(local,true);
 assert.ok(local.shield?.visible&&scene.children.includes(local.shield),'local visual still works');
 assert.match(code,/me\.protect > 0 : s\.prot\) \{ fx\.splash\(p\); return true; \}/);
});
