import test from 'node:test';import assert from 'node:assert/strict';
import {fixture} from './helpers/bridgeFootFixture.mjs';
import {skullMineSites,SITES} from '../js/island/moneyMakers/index.js';
for(const low of [true,false])test('rear limestone shelf blends into crest and native mine slots stay below it '+(low?'Low':'High'),()=>{
 const {F,floor,T,scene}=fixture(low),S=F.SKULL;const shelf=scene.getObjectByName('skull_hillside');shelf.updateWorldMatrix(true,false);
 const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
 for(const z of [197,199,201,203])for(const x of [84,88,90,92,96]){
   ray.ray.origin.set(x,190,z); const hit=ray.intersectObject(shelf,false)[0];
   // Rear edge is submerged, not a standing green wall above the crest.
   if(z>=199&&hit)assert.ok(hit.point.y<=F.H(x,z)+.08,JSON.stringify({x,z,hit:hit.point.y,terrain:F.H(x,z)}));
 }
 const layout={FM:F,footToHarbor:F.CO.toHarbor};const sites=skullMineSites(layout);
 assert.deepEqual(sites.map(m=>m.id),SITES.mine.map(m=>m.id));
 assert.equal(new Set(sites.map(m=>m.nativeOre)).size,3);
 const nodes=F.SKULL_DESCENT.mines.flatMap(m=>m.nodes);
 for(const m of sites){const node=nodes.find(n=>n.id===m.nativeOre);assert.equal(m.kind,node.kind);const [x,z]=F.CO.fromHarbor(m.x,m.z);
 assert.ok(Math.abs(m.scopeFloor-(S.y+node.stand[1]))<.01);assert.ok(F.H(x,z)>m.scopeFloor+3.5);
 floor.setLayer(m.scopeFloor);assert.ok(Math.abs(floor.groundAt(x,z)-m.scopeFloor)<.06);assert.ok(!floor.blocked(x,z,x,z));}
 floor.setLayer(null);
 assert.deepEqual(skullMineSites({FM:{},footToHarbor:layout.footToHarbor}),SITES.mine);
});
