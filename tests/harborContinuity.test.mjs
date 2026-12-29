import test from 'node:test';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
globalThis.location={search:'?coast=1',hostname:'localhost',href:'http://localhost/?coast=1'};
globalThis.window=globalThis;
globalThis.addEventListener??=()=>{};
globalThis.matchMedia??=()=>({matches:false});
const F=await import('../js/island/foot.js');
const C=await import('../js/island/coliseum.js');
const B=await import('../js/island/battery.js');
const {hit,seats}=await import('../js/tavern/layout.js');
const {PATHS}=await import('../js/tavern/parcel.js');
const {createHarborDeckLookup}=await import('../js/dock/world.js');
const {CO,PV}=F, T=CO.t2w;
const atlas=new Proxy({},{get:()=>[0,0,1,1]});
const kit=F.buildCoast(atlas,process.env.FULL!=='1',[],false);
const parts=PV.harborParts((x,z)=>CO.toHarbor(...T(x,z)),CO.t2wYaw);
const pier=createHarborDeckLookup(parts.decks);
// The headless coast uses procedural fallback art. Also test the same
// routes against the collision shapes carried by the shipped dock model.
const data=readFileSync(new URL('../assets/island/docks.glb',import.meta.url));
const json=JSON.parse(data.subarray(20,20+data.readUInt32LE(12)));
const obstacles=json.nodes.flatMap(n=>JSON.parse(n.extras?.colliders||'[]'));
assert.ok(obstacles.length>80);
function dockHit(x,z){
  return z>=0&&obstacles.some(([kind,u,v,w,d])=>kind==='b'
    ? Math.abs(x-u)<w/2+.45&&Math.abs(z-v)<d/2+.45
    : Math.hypot(x-u,z-v)<w+.45);
}
const floor=(x,z)=>{
  const p=T(x,z), deck=F.areaDeckAt(...p)??F.mainMoleDeckAt(...p)??Math.max(F.H(...p),PV.villageRoadY(x,z)??-Infinity);
  return Math.max(deck,pier(...CO.toHarbor(...p))??-Infinity);
};
function terrainHit(x,z,y){
  F.setLayer(y);
  try { return F.hitCollider(...T(x,z)); }
  finally { F.setLayer(null); }
}
function path(label,points,limit=.05){
 test(label,()=>{
  let last,n=0,worst=0,bad,blocked;
  for(let i=1;i<points.length;i++){
   const [u,v]=points[i-1], [a,b]=points[i],m=Math.max(1,Math.ceil(Math.hypot(a-u,b-v)/.09));
   for(let j=0;j<=m;j++){
    const x=u+(a-u)*j/m,z=v+(b-v)*j/m, y=floor(x,z), delta=Math.abs(y-(last??y));
    assert.ok(Number.isFinite(y)&&y>2.2,'floor at '+[x,z,y]);
    if(!blocked&&(terrainHit(x,z,y)||dockHit(x,z)||hit(x-118,z+24)))blocked=[x,z];
    if(delta>worst){worst=delta;bad=[x,z,last,y]} last=y;n++;
   }
  }
  console.log(label,n,'samples, max change',worst.toFixed(4));
  assert.ok(!blocked,'blocked at '+blocked);
  assert.ok(worst<limit,'step at '+bad);
 });
}
for(const j of PV.JETTIES)path('Berths '+j.id,[[j.lx,54],[j.lx,4],[6,4]]);
test('J4 submerged pier post stays solid below, but not across the boardwalk',()=>{
  const x=6.62,z=7.70;
  assert.equal(terrainHit(x,z,2.59),true,'support pile still solid below decking');
  assert.equal(terrainHit(x,z,floor(x,z)),false,'real feet clear the submerged pile');
  assert.equal(dockHit(x,z),false,'dock art has no above-deck obstacle across this lane');
});
path('Pier to village',[[6,4],[6,-6],[2,-12],[2,-15.5],[-116.5,-15.5],[-116.5,-114.7],[-42,-114.7],[-42,-80],[-67.75,-80],[-67.75,-15.5]]);
path('Main square to bar',[[2,-15.5],[95.55,-15.5],[95.55,-24],[118,-24],[127,-24]]);
path('Market to lighthouse',[[95.55,-24],[95.55,-15.5],[100.5,-15.5],[100.5,-2],[108,-2],[108,2],[108,109]]);
path('Tavern to battery',[[118,-24],[118,-4],[118,0],[174,0],...B.BATTERY_GUIDE.slice(3)]);
path('Tavern to patio',[[118,-24],[125,-19.6],[127.75,-18.2],[127.75,-15.5],[134.3,-15.5]]);
const via=PATHS.find(v=>v.id==='coliseum').points.map(([x,y,z])=>[118+x,z-24]);
path('Tavern to Coliseum',[[108,-31],...via,[95.8,-39.45],...C.FISH_STAIR.path]);
path('Return from hill to square',[[118,-2],[112,-2],[100,-2],[94,-2],[94,-15.5]]);
test('Boardwalk follows the visible grade within 1 mm away from pier roots',()=>{
 for(let x=-175;x<99;x+=.092){
  const deck=pier(...CO.toHarbor(...T(x,3)));
  assert.ok(Math.abs(deck-PV.bwY(x))<.001,'boardwalk profile '+[x,deck]);
 }
});
test('Village apron meets plaza, boardwalk and every intermediate sample',()=>{
 for(let u=-145;u<=-55;u+=.5)for(let z=-2;z<=0;z+=.125){
   assert.ok(Math.abs(floor(u,z)-(PV.STREET_Y+(PV.bwY(u)-PV.STREET_Y)*(z+2)/2))<.026,'village join '+[u,z,floor(u,z)]);
 }
});
test('Tavern seat exits, old prop anchors and boardwalk stays clear',()=>{
 for(const s of seats.filter(s=>!s.guest))assert.equal(hit(...s.exit),false);
 for(const [x,z] of [[40,-22],[-34,-3.5],[-28,-4],[-20,-3.5],[-14,-4.5],[20,-3.5],[26,-4],[34,-3.5],[74,-4.5],[82,-3.5]])assert.equal(F.hitCollider(...T(x,z)),false,'old cargo '+[x,z]);
});
test('All floor batches are finite and reuse existing material',()=>{
 const groups=kit.pieces.filter(p=>p.key?.startsWith('harbor_'));
 assert.deepEqual([...new Set(groups.map(p=>p.key))].sort(),['harbor_east_landing','harbor_village_quay']);
 let n=0;
 for(const p of groups){
   const g=kit.b.get(p.bucket)[p.gi];assert.equal(p.bucket,'toon');
   assert.ok(g.attributes.position.array.every(Number.isFinite)&&g.attributes.normal.array.every(Number.isFinite));
   n+=g.attributes.position.count/3;
 }
 console.log('Paving triangles',n);assert.ok(n>=120&&n<200);
});

test('Both landings and the three widths of the curved Coliseum approach have continuous front faces',async()=>{
 const {Mesh,MeshBasicMaterial,Raycaster,Vector3}=await import('three');
 const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,1.2);
 const mat=new MeshBasicMaterial();
 const meshes=kit.pieces.filter(p=>p.key==='harbor_east_landing'||p.key==='harbor_village_quay'||
   (p.bucket==='toon'&&p.box.min.x>=-606&&p.box.max.x<=-530&&p.box.min.z>=-45&&p.box.max.z<=17&&p.box.max.y<=9.6))
   .map(p=>new Mesh(kit.b.get(p.bucket)[p.gi],mat));
 const probe=(u,v,y,amt)=>{
   const [x,z]=T(u,v);ray.ray.origin.set(x,y+.65,z);
   const hits=ray.intersectObjects(meshes,false);
   const d=Math.min(...hits.map(it=>Math.abs(it.point.y-y)));
   assert.ok(d<amt,'mesh offset '+d+' at '+[u,v,y]);
 };
 for(let u=-145.91;u<-54;u+=1.43)for(let v=-1.93;v<0;v+=.21)probe(u,v,floor(u,v),.019);
 for(let u=99.02;u<120;u+=.39)for(let v=u<116?-5.98:-3.97;v<0;v+=.27)probe(u,v,floor(u,v),.019);
 for(let s=.06;s<C.FISH_STAIR.sShell;s+=.16){
   const [x,z]=C.fishAt(s), [a,b]=C.fishAt(s-.025),[e,f]=C.fishAt(s+.025), l=Math.hypot(e-a,f-b);
   for(const off of [-2.85,0,2.85]){
     const u=x-(f-b)*off/l,v=z+(e-a)*off/l;
     probe(u,v,C.fishSample(u,v).y,.06);
   }
 }
 mat.dispose();
});
