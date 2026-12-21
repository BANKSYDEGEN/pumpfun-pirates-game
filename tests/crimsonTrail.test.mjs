import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {streetAt} from '../js/islandGeography.js';
import {newBody,placeBody,stepBody} from '../js/onfoot/physics.js';
import * as F from '../js/island/foot.js';
import {HARBOR_MODULES} from '../js/preloadList.js';
import {_route} from '../js/island/areas/route.js';
import {CLIMB} from '../js/island/areas/hillRound.js';
const world={
  ground(x,z) {
    const high=F.highBridgeAt(x,z);
    if(high)return high.y+.12;
    const b=F.BRIDGE;
    if(Math.abs(x-b.ax)<=b.half && z>=b.az-1&&z<=b.bz+1){
      const u=Math.max(0,Math.min(1,(z-b.az)/b.L));
      return b.deckY+.12-b.sag*Math.sin(u*Math.PI);
    }
    return F.areaDeckAt(x,z)??F.H(x,z);
  },
  water:F.waterAt,layer:F.setLayer
};
const path=F.CRIMSON_WALK;
const flames=[];
F.buildInland(new Proxy({},{get:()=>[0,0,1,1]}),true,flames);
const dress=F.crimsonDressing(true,{value:0},flames);

test('HUD, terrain map and treasure chart share the continuous route over the climb and both bridges',()=>{
  assert.deepEqual(streetAt('crimson_trail').pts,path);
  assert.deepEqual(F.MAP_PATHS().ASegments,[path]);
  assert.deepEqual(path[0],path.at(-1));
  assert.ok(path.some(([x,z])=>Math.hypot(x-CLIMB.P[3][0],z-CLIMB.P[3][1])<.001));
  assert.ok(path.every(([x,z])=>Math.hypot(x+420.5,z+84)>7.5));
  for(const [x,z] of path)if(z>=-106&&z<=-60&&Math.abs(x-16)<3)assert.equal(x,16);
});
test('both travel directions remain dry, continuous and clear for a walking pirate',()=>{
  for(const p of [path,[...path].reverse()]){
    const body=newBody();placeBody(body,world,...p[0]);
    let meters=0,spans=0,high=0;
    for(let i=1;i<p.length;i++){
      const [a,b]=p[i-1],[u,v]=p[i],d=Math.hypot(u-a,v-b),n=Math.ceil(d/.075);
      meters+=d;
      for(let j=1;j<=n;j++){
        const x=a+(u-a)*j/n,z=b+(v-b)*j/n;
        F.setLayer(body.y);
        const prev=body.y,h=F.highBridgeAt(x,z);
        if(h){assert.ok(h.inside);high++;}
        else if(Math.abs(x-16)<1.35&&z>=-103&&z<=-64)spans++;
        else assert.ok(!F.hitCollider(x,z,.45),'collision '+[x,z]);
        stepBody(body,world,x,z,1/60,4.5);
        assert.ok(!body.air&&!body.swim&&Math.abs(body.y-prev)<.225,'footing '+[x,z]);
      }
    }
    F.setLayer(null);
    assert.ok(meters>1840&&meters<1860&&spans>500&&high>1500);
  }
});
test('all 19 old Lamplighter positions and Ridge View furniture have no interaction or collision',()=>{
  assert.equal(_route.lamps.length,19);
  assert.ok(!F.INTERACT.some(q=>q.id.startsWith('route_lamp_')));
  assert.ok(F.INTERACT.some(q=>q.id==='route_ridge'));
  const retired=[...F.obstacleIds()].filter(([id,o])=>o.retiredRouteProp);
  assert.ok(retired.length>=21);
  for(const [id,o] of retired){
    assert.equal(o.off,true);
    assert.ok(!F.MAP_CIRCS().includes(o)&&!F.MAP_BOXES().includes(o));
    assert.ok(!F.obstaclesNear(o.x,o.z,1).some(q=>q.id===id));
    F.pieceBlockers({min:{x:o.x-.1,y:1000,z:o.z-.1},max:{x:o.x+.1,y:1001,z:o.z+.1}},false);
    assert.equal(o.off,true);
    F.applyAdminColliders({['!cmod_'+id]:{s:'cyl',x:100,z:700,r:2}});
    assert.ok(!F.ADMIN_COL.cols.some(c=>c.ob===id));
  }
  F.applyAdminColliders({});
  assert.ok(flames.length>0);
});
test('trail art is batched, finite and clear of either span',()=>{
  const sites=dress.userData.sites;
  assert.ok(sites.length>10&&sites.length<=25);
  assert.equal(dress.getObjectByName('crimson_compass_lanterns').count,sites.length);
  for(const {x,z,y} of sites) {
    assert.equal(y,F.H(x,z));assert.equal(F.areaDeckAt(x,z),null);
    assert.ok(!F.highBridgeAt(x,z,150));
  }
  dress.traverse(o=>{if(o.geometry)for(const a of Object.values(o.geometry.attributes))assert.ok(a.array.every(Number.isFinite));});
});
test('compact and full terrain carry route data including skirts',()=>{
  for(const step of [1,2]){
    const g=F.chunkGeo(3,1,step);
    assert.equal(g.attributes.position.count,g.attributes.aCrimson.count);
    assert.ok(g.attributes.aCrimson.array.some((x,i)=>i%2===1&&x>180));
    assert.ok(g.attributes.position.array.every(Number.isFinite));
    g.dispose();
  }
});
test('all trail modules available in the offline cache and harbor preload',()=>{
  const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
  for(const name of ['Route','Surface','Verge','Pennants']){
    const p='js/island/crimson'+name+'.js';
    assert.ok(HARBOR_MODULES.includes(p)&&sw.includes(p));
  }
});
