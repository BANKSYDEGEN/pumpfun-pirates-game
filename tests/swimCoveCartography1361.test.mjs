import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Color} from 'three';
globalThis.location=new URL('http://localhost/?coast=1');
const F=await import('../js/island/foot.js');
const CO=await import('../js/island/coast.js');
const {swimCoveWalkPolygon}=await import('../js/island/westBeachLanding.js');
const {atlasPlan}=await import('../js/mapSurvey.js');
const {coastLayout}=await import('../js/dock/layout.js');
const {newSurvey,sampleSurvey}=await import('../js/mapAtlas.js');
const {GEO_LABELS}=await import('../js/islandGeography.js');
const layout=await coastLayout();F.buildInland(new Proxy({},{get:()=>[0,0,1,1]}),true,[]);
const C=CO.SWIM_COVE,J=C.jetty,ink=new Color();
test('public survey maps actual still-water Swim Cove and dry beach without changing water scratch',()=>{
 const before={...F.WATER_KIND};let wet=0,dry=0;
 for(let lx=C.lx-C.ax-2;lx<=C.lx+C.ax+2;lx+=2)for(let lz=C.lz-C.az-2;lz<=C.lz+C.az+2;lz+=2){
  const [x,z]=CO.t2w(lx,lz),q={},w=F.waterAt(x,z,q);
  const code=F.mapFreshWaterAt(x,z);
  if(q.k==='cove'){wet++;assert.equal(code,1);assert.equal(F.mapPixel(x,z,ink),2);}
  else if(w===null){dry++;assert.equal(code,0);}
 }
 assert.ok(wet>400&&dry>100);assert.deepEqual(F.WATER_KIND,before);
 const [x,z]=CO.t2w(C.lx,C.lz),b={x0:x-8,x1:x+8,z0:z-8,z1:z+8},s=sampleSurvey(newSurvey(b,4),F,ink);
 assert.equal(s.tint[(2*s.w+2)*4+3],3,'actual atlas inland still-water code');
});
test('shared atlas exposes exact public cove walkway, supported jetty steps and board, not hidden triggers',()=>{
 const plan=atlasPlan(F,layout,null),get=id=>plan.publicMap.find(p=>p.id===id);
 assert.deepEqual(get('swim_cove_walk').points,swimCoveWalkPolygon().map(p=>CO.t2w(...p)));
 const checks=[['swim_cove_jetty',(J.lx0+J.lx1)/2],['swim_cove_steps',(J.lx1+J.tower.lx0)/2],['swim_cove_tower',(J.tower.lx0+J.tower.lx1)/2],['swim_cove_board',(J.tower.lx1+J.board.lx1)/2]];
 for(const [id,lx]of checks){
  const q=get(id);assert.ok(q&&q.kind==='pad');const [x,z]=CO.t2w(lx,J.lz);
  const xs=q.points.map(p=>p[0]),zs=q.points.map(p=>p[1]);
  assert.ok(x>Math.min(...xs)&&x<Math.max(...xs)&&z>Math.min(...zs)&&z<Math.max(...zs));assert.ok(Number.isFinite(F.coveDeckAt(x,z)));
 }
 assert.ok(!plan.places.some(x=>x.id==='swim_cove'),'retain existing geography label, no duplicate pin');assert.equal(GEO_LABELS.find(x=>x.id==='coral_swim').name,'CORAL SWIM COVE');assert.ok(plan.places.some(x=>x.id==='cove'&&x.name==='Smugglers’ Cove'));
 assert.ok(plan.publicMap.some(p=>p.id==='mole')&&plan.publicMap.some(p=>p.id==='battery_deck'));assert.ok(!plan.places.some(p=>/dig|chest|grotto|shard/i.test(p.id)));
 const old=globalThis.location;globalThis.location=new URL('http://localhost/?coast=1&boardwalkArt=0');try{assert.ok(!atlasPlan(F,layout,null).publicMap.some(p=>p.id==='swim_cove_walk'));}finally{globalThis.location=old;}
});
