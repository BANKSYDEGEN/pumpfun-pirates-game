import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {coastLayout} from '../js/dock/layout.js';
import {createSafeZone,dockBoundarySamples,dockWeaponStanceAllowed} from '../js/dock/safe.js';
import {insideSafeZoneH} from '../js/island/safeZones.js';

test('rowing-mode controller cannot invoke the stale land stance or badge, while live on-foot can',()=>{
  assert.equal(dockWeaponStanceAllowed(true,true,true,false),true);
  assert.equal(dockWeaponStanceAllowed(true,false,false,true),false);
  assert.equal(dockWeaponStanceAllowed(true,true,true,true),false);
  assert.equal(dockWeaponStanceAllowed(true,false,false,false),false);
  const dock=readFileSync(new URL('../js/dock/index.js',import.meta.url),'utf8');
  assert.match(dock,/cycleWeapon:\s*\(\) => dockWeaponStanceAllowed\(on, onFoot, walker.active, inCanoe\(\)\) && battle\?\.cycleStance/);
  const land=readFileSync(new URL('../js/onfoot/battle.js',import.meta.url),'utf8');
  assert.match(land,/isleSafe\._isleSafe && !me.arena[\s\S]*weapons stay holstered in Safe Zones/);
});

test('real dock samples stay on the exact vessel protection line; outside water still honours the old grace',async()=>{
  const layout=await coastLayout(), {FM,safe}=layout;
  const predicate=(x,z)=>{
    const p=layout.harborToFoot(x,z);
    return FM.H(...p)<-.62 && FM.waterAt(...p)!==null && FM.WATER_KIND.k==='sea';
  };
  const points=dockBoundarySamples(safe,predicate);
  assert.ok(points.length>10);
  const ALL=dockBoundarySamples(safe,()=>true);
  assert.ok(points.length<ALL.length,'must omit dry land');
  const zone=createSafeZone(safe,layout.graceS);
  // This offshore location left the red foot ward, but the independent
  // vessel exclusion line, marker placement and grace stay unchanged.
  assert.ok(predicate(105,190));
  assert.equal(insideSafeZoneH(105,190),false);
  assert.equal(zone.canFire({x:105,z:190},10),true);
  const [x,z]=safe.pts[1], [r,w]=safe.pts[2], mx=(x+r)/2,mz=(z+w)/2;
  const s={x:mx+2,z:mz}; zone.tick(s,10);assert.equal(s._safe,true);
  s.x=mx-2; zone.tick(s,11); assert.equal(s._safe,false);
  assert.equal(zone.canFire(s,12),false);assert.equal(zone.canFire(s,15.01),true);
  for(const [x,z] of points){
    assert.ok(safe.pts.some(([ax,az],i)=>{
      const [bx,bz]=safe.pts[(i+1)%safe.pts.length],dx=bx-ax,dz=bz-az;
      const d=(x-ax)*dx+(z-az)*dz,L2=dx*dx+dz*dz;
      return d>=-1e-6 && d<=L2+1e-6 && Math.abs(dx*(z-az)-dz*(x-ax))<1e-6;
    }),'no marker shifted inside or out');
  }
});
