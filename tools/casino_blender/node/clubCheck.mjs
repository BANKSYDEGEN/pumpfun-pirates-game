// [Timothy] THE GOLDEN DOUBLOON CASINO probe (tests/casino.test.mjs): load the hill + casino GLBs in node (fetch -> local files), build Main Street,
// then measure the hall: colliders, decks, E points, walkability from Main Street through the arch, terrain vs the floor, neighbours.
//   cd tools/roundabout_blender/node && QS='?coast=1' node --import ./reg.mjs ../../casino_blender/node/casino_check.mjs
import { readFileSync } from 'node:fs';
const ROOT = new URL('../../../', import.meta.url);
globalThis.ProgressEvent = class { constructor(t, o = {}) { Object.assign(this, { type: t }, o); } };
globalThis.Request = class { constructor(u, o = {}) { this.url = String(u); this.headers = new Headers(o.headers || {}); this.credentials = o.credentials; this.signal = o.signal; } };
globalThis.fetch = async (u) => new Response(readFileSync(new URL((u.url || String(u)).replace(/^.*?assets\//, 'assets/'), ROOT)));
const low = process.env.LOW === '1';
const HS = await import('../../../js/island/hillStreet.js'), C = await import('../../../js/island/casino.js'), CD = await import('../../../js/island/casinoData.js');
await HS.loadHill(low); const kit = await C.loadCasinoReady(low);
const F = await import('../../../js/island/foot.js'), CO = await import('../../../js/island/coast.js');
const R = new Proxy({}, { get: () => [0, 0, 1, 1] }); for (const fn of ['buildStreet', 'buildInland', 'buildCoast']) F[fn](R, low, []);
const out = { on: CD.CASINO_ON, kit: !!kit, lods: kit ? kit.lods.length : 0, colliders: kit ? kit.colliders.length : 0, tablesGlb: kit ? kit.tables : null, hall: CD.CASINO_HALL };
const t2w = CO.t2w, ga = (lx, lz) => { const [x, z] = t2w(lx, lz); return F.areaDeckAt(x, z) ?? F.H(x, z); }, hit = (lx, lz, r = 0.45) => F.hitCollider(...t2w(lx, lz), r);
import assert from 'node:assert/strict';
import * as T from 'three';
const {POKER,CLUB_STOPS,CLUB_SLOTS,CLUB_Y,clubAt,clubHeight,DECKS}=await import('../../../js/island/casinoClub.js');
const {casinoFootInside,setCasinoFootProbe}=await import('../../../js/island/casinoLazy.js');
const {matchStations}=await import('../../../js/island/table3d.js');
const {ellInside}=await import('../../../js/island/coliseum.js');
assert.ok(C.clubPlaced());
console.log('Grid',Array.from({length:9},(_,i)=>Array.from({length:8},(_,j)=>F.H(...t2w(14+i*4,-56-j*4)).toFixed(2)).join(' ')));
const art=C.buildCasino();
const hall=art.getObjectByName('Doubloon shell');
assert.ok(hall);
assert.equal(kit.dealers.length,17);
assert.deepEqual(matchStations(kit.placements,CLUB_SLOTS).map(q=>q.slot),[-1,0,1]);
const stops=F.INTERACT.filter(q=>q.id.startsWith('club_')||/^casino_slots_(8|9|10)$/.test(q.id)||q.id==='squadhall');
assert.equal(stops.length,CLUB_STOPS.length+4);
const problems=[],report={};
for(const [i,[x,z]] of POKER.entries()){
 const anchor=art.getObjectByName('shared_club_draw_'+(i+1));
 assert.ok(anchor&&anchor.position.x===x&&anchor.position.z===z,'Cards must land on the visible felt.');
}
art.updateMatrixWorld(true);
const surfaces=[hall,...kit.lods[0].children.filter(o=>o.isMesh&&o.name.includes('LOD'))];
assert.ok(surfaces.length>1);
function trace(a,b){
 const p=art.localToWorld(new T.Vector3(...a)),v=art.localToWorld(new T.Vector3(...b)).sub(p);
 return new T.Raycaster(p,v.clone().normalize(),.003,v.length()).intersectObjects(surfaces,false)[0];
}
for(const z of [-1.42,-13.9]){
 for(const dz of [-.64,0,.64]){
  const wall=trace([-7,1.62,z+dz],[-8.15,1.62,z+dz])||trace([-8.15,1.62,z+dz],[-16,4.21,z+dz]);
  if(wall)problems.push(['stair clearance',z,dz,art.worldToLocal(wall.point).toArray()]);
 }
}
for(const z of [-19.1,-10.41,-4.1,2.65]){
 const h=trace([-10,4.78,z],[-6.7,4.78,z])||trace([-6.7,4.78,z],[-10,4.78,z]);
 if(h)problems.push(['balcony',z,art.worldToLocal(h.point).toArray()]);
}
const ceilings=[];
for(const [x,z,min] of [[-23.2,-3,11.9],[-18.45,-11.24,11.9],[2.1,1.85,10.8],[2.1,4.77,10.8],[2.15,-18.22,9.38]]){
 const hit=trace([x,5,z],[x,18,z]),y=hit?art.worldToLocal(hit.point).y:0;
 ceilings.push([x,z,+y.toFixed(2)]);
 if(y<min||y>12.2)problems.push(['ceiling',x,z,y]);
}
function bad(type,x,z,n){
 if(!report[type])console.log('First issue',type,x,z,n);
 if(!report[type]||report[type].n<n)report[type]={x,z,n};
}
function path(pts){
 let last;
 for(let i=1;i<pts.length;i++){
   const [a,b]=pts[i-1],[c,d]=pts[i],count=Math.ceil(10*Math.hypot(c-a,d-b));
   for(let j=0;j<=count;j++){
     const x=a+(c-a)*j/count,z=b+(d-b)*j/count,{lx,lz}=clubAt(x,z),y=ga(lx,lz);
     if(hit(lx,lz))bad('blocked',x,z,1);
     if(Math.abs(y-last)>.2)bad('step',x,z,Math.abs(y-last));
     const p=t2w(lx,lz);setCasinoFootProbe(()=>[...p,y]);
     if(z<=6.7&&!casinoFootInside())bad('foot',x,z,1);
     last=y;
   }
 }
}
for(const q of stops){
 const [lx,lz]=CO.w2t(q.x,q.z);
 if(hit(lx,lz)||Math.abs(ga(lx,lz)-(q.id==='club_tap'?CD.CASINO_Y:CLUB_Y))>.05)problems.push([q.id,lx,lz,ga(lx,lz)]);
}
path([[-20.6,10],[-20.6,-4],[-17.7,-6],[-17.7,-13.9],[0,-13.9]]);
path([[0,-13.9],[0,-29.62]]);
path([[-17.7,-13.9],[-17.7,-18],[-15,-19.81],[-16.3,-19.81],[-13.7,-19.81]]);
path([[-27.2,5.25],[-26.5,3.41],[-20.6,3.41],[-20.6,-1.42],[0,-1.42]]);
path([[-18,-5.69],[-13.72,-5.69]]);
for(const center of [-1.42,-13.9])for(const d of [-.55,.55])path([[-17.7,center+d],[-3,center+d]]);
path([[-10.13,-3.4],[-10.13,-11.32]]);

path([[-20.6,-3.72],[-25.45,-3.72]]);
for(const [l,r,b,f] of DECKS)for(let x=l+.22;x<r-.2;x+=.12)for(let z=b+.21;z<f-.2;z+=.12){
 const {lx,lz}=clubAt(x,z),p=t2w(lx,lz);
 const poke=Math.max(F.H(...p),F.Htri?.(...p)??0)-clubHeight(x,z);
 if(poke>.014)bad('terrain',x,z,poke);
 if(ellInside(lx,lz))bad('arena',x,z,1);
}
console.log(JSON.stringify({low,report,problems,ceilings,stations:stops.length,shell:hall.geometry.index.count/3}));
assert.deepEqual(problems,[]);assert.deepEqual(report,{});
