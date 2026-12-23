import './helpers/threeRegister.mjs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {fakeDom} from './helpers/fakeDom.mjs';
const dom=fakeDom({search:'?coast=1'});
const T=await import('three'),F=await import('../js/island/foot.js'),{createCanoe}=await import('../js/dock/canoe.js');
const {spotById}=await import('../js/island/digSpots.js');
const {readFileSync}=await import('node:fs');
const {render}=await import('../tools/gen_digspots.mjs');
test('the server map registry stays byte-for-byte identical',()=>{
 assert.equal(readFileSync(new URL('../supabase/functions/pvp/digSpots.ts',import.meta.url),'utf8'),render());
});
test('every terrain detail level shows water in the channel and dry ground at the yard, western beach and all seven digs',()=>{
 const down=new T.Vector3(0,-1,0),ray=new T.Raycaster();
 for(const step of [1,2,4,8]){
  const tiles=new Map();
  const floor=(x,z)=>{
   const ci=Math.floor((x+940)/320),cj=Math.floor((z+820)/320),key=ci+','+cj;
   if(!tiles.has(key))tiles.set(key,new T.Mesh(F.chunkGeo(ci,cj,step)));
   ray.set(new T.Vector3(x,500,z),down);
   const y=ray.intersectObject(tiles.get(key),false)[0]?.point.y;
   assert.ok(Number.isFinite(y),'missing ground at '+[x,z,step]);return y;
  };
  for(let z=380;z<=460;z+=10)for(let x=-510;x<=-430;x+=10)assert.ok(floor(x,z)<-6);
  for(const [x,z] of [[-330,560],[-516,600],[-400,580],[-258,580],[-470,660]])assert.ok(floor(x,z)>.5);
  for(const id of [16,17,21,22,25,26,27]){
   const {x,z}=spotById('dig'+id);
   assert.ok(floor(x,z)>.3,[x,z,step].join());
  }
  for(const m of tiles.values()){m.geometry.dispose();m.material.dispose()}
 }
});
for(const low of [true,false])test('canoe can land on all four sides and cannot beach at the former islet, low='+low,()=>{
 const layout={FM:F,harborToFoot:F.CO.fromHarbor},world={blocked:(x,z)=>F.hitCollider(...F.CO.fromHarbor(x,z))};
 const canoe=createCanoe({scene:new T.Scene(),layout,world,canvas:dom.doc.createElement('canvas'),pirate:{object:new T.Group()},walker:{w:{}},low,touch:low,waveY:()=>.05});
 const at=F.CO.toHarbor(-470,420);
 assert.ok(!canoe.canLandAshore(...at));assert.equal(canoe.findDry(...at,0),null);
 for(const [x,z,dx,dz] of [[-435,580,0,1],[-452,594,0,-1],[-435,604,1,0],[-336,570,-1,0]]){
  let r=0;while(F.H(x-dx*r,z-dz*r)>-1.8 && r<260)r++;
  assert.ok(r<260);
  const entry=F.CO.toHarbor(x-dx*(r+2),z-dz*(r+2));
  assert.ok(canoe.canLandAshore(...entry));const spot=canoe.findDry(...entry,Math.atan2(dx,dz));
  assert.ok(spot);assert.ok(F.H(...F.CO.fromHarbor(spot.x,spot.z))>.65);
 }
});
