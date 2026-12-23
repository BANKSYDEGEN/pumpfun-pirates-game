import test from 'node:test';
import assert from 'node:assert/strict';
import {Texture,Vector3} from 'three';
import {harborParts} from '../js/island/plazaTown.js';
import {eastPort} from '../js/dock/eastPort.js';
import {berthPaintStand,paintStandBlocked} from '../js/dock/paintStand.js';
import {FLEET_CLASSES} from '../js/fleetClasses.js';
const ctx=new Proxy({}, {get:(_,k)=>k==='getImageData'?(_,__,w,h)=>({data:new Uint8ClampedArray(w*h*4)}):k==='measureText'?()=>({width:10}):k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):()=>{}});
globalThis.Image=class {set src(v){queueMicrotask(()=>this.onerror?.());}};
globalThis.document={createElement:()=>({width:64,height:64,style:{},getContext:()=>ctx})};
const {compilePreview}=await import('../js/upgradeVisuals.js');
const {disposeShip}=await import('../js/ships.js');
const {SKINS}=await import('../js/skins.js');
const local=(x,z)=>[x,z], berths=[...harborParts(local,a=>a).berths,...eastPort(local).berths];
test('real six hull classes: workshop off both boarding axes, 14 berths and both hull headings',()=>{
 let checked=0, minimum=Infinity;
 for(const f of FLEET_CLASSES){
  const rank=f.rank,levels=rank===0?{}:{hull:rank,cannons:8,sails:6,range:6,armor:6};
  const ship=compilePreview(levels,{quality:'low',pvp:true,flagMap:new Texture(),skin:SKINS.find(s=>s.id==='classic')});
  const bay=ship.userData.walkInfo.boardingBay,pl=bay.plank;
  assert.ok(bay,'rope bay '+f.name);
  assert.ok(pl,'plank '+f.name);
  for(const b of berths){
   const s=berthPaintStand(b);
   for(const yaw of [b.yaw,b.yaw+Math.PI]){
    ship.position.set(b.x,0,b.z);ship.rotation.y=yaw;ship.updateMatrixWorld(true);
    const root=ship.userData.body.getObjectByName('pvpLift')||ship.userData.body;
    // Project each physical boarding timber corner onto the dock's longitudinal axis.
    // The entire dock-to-plank straight lane stays within these projected extent limits.
    for(const side of [-1,1]){
      const values=[bay.z-.55,bay.z+.55,pl.z-pl.hw-.42,pl.z+pl.hw+.42].flatMap(z=>[pl.start,pl.end].map(x=>{
       const w=root.localToWorld(new Vector3(side*x,pl.y,z));
       return (w.x-s.x)*s.nz-(w.z-s.z)*s.nx;
      }));
      const lo=Math.min(...values),hi=Math.max(...values),clear=lo>0?lo-1.15:hi<0?-hi-1.15:-1.15;
      // Allow the player to walk along the approach corridor including body clearance.
      assert.ok(clear>2,JSON.stringify({berth:b.id,rank,side,yaw,clear}));
      minimum=Math.min(minimum,clear);checked++;
    }
   }
  }
  disposeShip(ship);
 }
 console.log('Verified actual hull/plank longitudinal clearance',checked,minimum);
 assert.equal(checked,336);
});
