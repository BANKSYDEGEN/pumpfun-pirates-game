import test from 'node:test';
import assert from 'node:assert/strict';
import {Texture} from 'three';
import {stormGunPlan,stormCannonAllowed,stormCannonHull} from '../js/fleetClasses.js';
import {stormStats,shipStats,gunList,newRun} from '../js/upgrades.js';
import {shipProgression} from '../js/shipProgression.js';
const ctx=new Proxy({}, {get:(_,k)=>k==='getImageData'?(_,__,w,h)=>({data:new Uint8ClampedArray(w*h*4)}):k==='measureText'?()=>({width:10}):k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{}});
globalThis.Image=class {set src(v){queueMicrotask(()=>this.onerror?.());}};
globalThis.document={createElement:()=>({width:64,height:64,style:{},getContext:()=>ctx})};
const {compilePreview}=await import('../js/upgradeVisuals.js');
const {disposeShip}=await import('../js/ships.js');
const {SKINS}=await import('../js/skins.js');
test('Storm Hunt plans preserve gold cost and legacy full broadside for each legal hull and cannon tier',()=>{
 for(let h=0;h<=6;h++)for(let c=0;c<=8;c++){
  const run=newRun();run.levels.hull=h;run.levels.cannons=c;
  const p=stormGunPlan(run.levels),s=stormStats(run),legacy=shipStats({...run,levels:{...run.levels,cannons:p.level}});
  assert.ok(Math.abs(s.cannons*s.gunDmg-legacy.cannons*legacy.gunDmg)<1e-9);
  assert.equal(s.cannons,p.total);
  const next=shipProgression(run,1e5,{pvp:false,storm:true,statsOf:stormStats,costOf:t=>t.cost}).byId.cannons;
  if(c<8)assert.equal(!!next.blocked,!stormCannonAllowed(h,c+1));
 }
 assert.equal(stormCannonHull(1),1);
});
test('real physical Storm Hunt mounts match every purchased tier, with unique tips',()=>{
 for(let h=0;h<=6;h++)for(let c=0;c<=8;c++){
  if(c&&!stormCannonAllowed(h,c))continue;
  const levels={hull:h,cannons:c,sails:6,range:6,armor:6};
  const p=stormGunPlan(levels),ship=compilePreview(levels,{quality:'low',pvp:true,storm:true,ownerGunDeck:true,flagMap:new Texture(),skin:SKINS.find(s=>s.id==='classic')});
  for(const side of ['port','star']){
   const shots=gunList({mesh:ship,cannons:p.total},side);
   console.log(h,c,side,p.total,shots.length,ship.userData.muzzles[side].length,ship.userData.lowerMuzzles?.[side]?.length);
   assert.equal(shots.length,p.total);
   assert.equal(new Set(shots).size,p.total);
  }
  disposeShip(ship);
 }
});
