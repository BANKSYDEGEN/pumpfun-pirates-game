import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDocking} from '../../js/dock/docking.js';
const main=readFileSync(new URL('../../js/main.js',import.meta.url),'utf8');
const draw=new Function('ocean','MAX_HULLS','escorts','enemies','player','dock','_hullList','hullCap','wakes','t','performance',main.slice(main.indexOf('  // hull foam collars'),main.indexOf('  // ocean follows the player')));
const ship=extra=>({x:0,z:0,yaw:0,speed:0,sinking:0,alive:true,anchor:true,_safe:true,mesh:{userData:{len:26}},...extra});
test('real dock modes, current peer lease and speed gate only stationary slots; cap and canoe untouched',()=>{
 const berth={id:'B1',x:2,z:2,yaw:0},docking=createDocking({berths:[berth],myId:'me'}), p=ship(), e=ship({net:{kind:'player',id:'peer'}}), ai=ship();
 const dock={on:true,docking,canoeHull:()=>({speed:3.25,capY:2,slopeZ:1,slopeX:0,halfBeam:2,x:2,z:3,yaw:0,len:5})};
 const tick=(offset=0)=>{
  const array=()=>Array.from({length:12},()=>({set(...v){this.v=v}}));
  const uniforms={uHulls:{value:array()},uHullY:{value:array()},uHullV:{value:new Float32Array(12)},uCanoeHull:{},uHullCount:{},uMooredFoam:{value:999}},caps=[];
  draw({uniforms},12,{list:[]},[ai,e],p,dock,[],(s,y)=>{caps.push(s);y.set(1,0,0,5)},{update(){}},0,{now:()=>performance.now()+offset});
  assert.equal(uniforms.uHullCount.value,4);assert.equal(uniforms.uCanoeHull.value,1);assert.equal(uniforms.uHullV.value[1],3.25);assert.deepEqual(uniforms.uHullY.value[1].v,[2,1,0,2]);assert.deepEqual(caps,[p,ai,e]);
  return uniforms.uMooredFoam.value;
 };
 assert.equal(tick(),0);assert.equal(docking.begin(p,berth),true);assert.equal(tick(),0);assert.equal(docking.tick(p,20),'docked');assert.equal(tick(),1);
 p.sinking=.01;assert.equal(tick(),0);p.sinking=0;assert.equal(docking.setSail(p),true);assert.equal(tick(),0);assert.equal(docking.tick(p,20),'free');
 docking.onPeer('peer','unknown');assert.equal(tick(),0);docking.onPeer('peer','B1');assert.equal(tick(),8);assert.equal(tick(7000),0);
 e.speed=-3;assert.equal(tick(),0);e.speed=0;docking.onPeer('peer','');assert.equal(tick(),0);
 docking.onPeer('peer','B1');docking.dropPeer('peer');assert.equal(tick(),0);docking.onPeer('peer','B1');dock.on=false;assert.equal(tick(),0);
});
