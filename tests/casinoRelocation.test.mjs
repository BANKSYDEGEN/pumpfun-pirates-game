import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.location={search:'',hostname:'localhost'};
const D=await import('../js/island/casinoData.js');
const P=await import('../js/island/casinoParcel.js');
const C=await import('../js/island/casinoClub.js');
const V=await import('../js/island/village.js');
const L=await import('../js/island/casinoLazy.js');
const {t2w}=await import('../js/island/coast.js');
const {pointInPoly}=await import('../js/island/safeZones.js');
const {RANGE_PRACTICE}=await import('../js/island/guildSwitch.js');
const {stationPoint}=await import('../js/island/table3d.js');
const {casinoWayfindingLayout,clubEntrySteps}=await import('../js/island/casino.js');
const F=await import('../js/island/foot.js');
const overlap=(a,b)=>a.lx0<b.lx1&&a.lx1>b.lx0&&a.lz0<b.lz1&&a.lz1>b.lz0;
test('exact approved Rum Row parcel retains Gallery and all other houses',()=>{
 assert.equal(D.CASINO_ON,true);assert.equal(D.GALLERY_ON,true);
 assert.deepEqual([D.CASINO_HALL.arch.lx,D.CASINO_HALL.arch.lz],[-26.5,-120.4]);
 assert.equal(V.VILLAGE_LOTS.length,22);assert.equal(V.VILLAGE_LOTS.some(o=>o.n===4||o.n===5),false);
 for(const R of D.casinoRects){
  assert.equal(V.VILLAGE_LOTS.some(o=>overlap(R,o)),false);
  assert.equal(V.VILLAGE_ROADS.some(o=>overlap(R,o)),false);
  assert.equal(overlap(R,RANGE_PRACTICE),false);
  for(const x of [R.lx0,R.lx1])for(const z of [R.lz0,R.lz1])assert.equal(pointInPoly(...t2w(x,z)),true);
 }
 assert.equal(D.casinoClear(21.25,-50.4),true,'Gallery terrain still cleared');
});
test('existing authored tables preserve local positions while moving to new plot',()=>{
 const tableIds=[...D.CASINO_TABLES,...D.CASINO_WING_TABLES,...C.CLUB_SLOTS];
 assert.equal(new Set(tableIds.map(t=>t.id)).size,19);
 for(const t of tableIds){
  const loc=stationPoint(t),a=P.casinoLocalToTown(...loc);
  assert.ok(Math.abs(a.lx-t.at.lx)<.001&&Math.abs(a.lz-t.at.lz)<.001,t.id);
  assert.ok(D.casinoRects.some(R=>t.e.lx>=R.lx0&&t.e.lx<=R.lx1&&t.e.lz>=R.lz0&&t.e.lz<=R.lz1),t.id);
 }
 assert.deepEqual(stationPoint(D.CASINO_TABLES[0]).map(v=>+v.toFixed(2)),[-5.6,1.4]);
 assert.equal(casinoWayfindingLayout(true).length,16);
});
test('render visibility, strict table proximity and old plot exclusion',()=>{
 let p;L.setCasinoFootProbe(()=>p);
 for(const t of [...D.CASINO_TABLES,...D.CASINO_WING_TABLES,...C.CLUB_SLOTS]){
  const y=C.CLUB_SLOTS.includes(t)?C.CLUB_Y:D.CASINO_Y;p=[...t2w(t.e.lx,t.e.lz),y];assert.equal(L.casinoFootInside(),true,t.id);
  p[2]+=10;assert.equal(L.casinoFootInside(),false,t.id);assert.equal(L.casinoFootRenderable(),true,t.id);
 }
 p=[...t2w(21.25,-50.4),2.72];assert.equal(L.casinoFootInside(),false);assert.equal(L.casinoFootRenderable(),false);
 p=[...t2w(D.CASINO_HALL.arch.lx,D.CASINO_HALL.arch.lz+3),D.CASINO_Y];assert.equal(L.casinoStaffApproach(),true);
});
test('new floors follow the terrain, secondary club stairs connect to Rum Row',()=>{
 for(const R of D.casinoRects)for(let x=R.lx0+.2;x<R.lx1-.2;x+=.5)for(let z=R.lz0+.2;z<R.lz1-.2;z+=.5){
  const p=t2w(x,z);assert.ok(Math.max(F.H(...p),F.Htri(...p))<=D.CASINO_Y+.02);
 }
 const steps=clubEntrySteps();assert.equal(steps.length,12);
 assert.equal(steps[0].y,C.CLUB_Y);assert.ok(steps.at(-1).y-steps.at(-1).base<.3);
 for(let i=1;i<steps.length;i++)assert.ok(steps[i-1].y-steps[i].y<.3);
 const front=P.casinoLocalToTown(0,7.48);
 assert.ok(Math.abs(V.villageRoadY(front.lx,front.lz)-D.CASINO_Y)<.15);
 const last=P.casinoLocalToTown(steps.at(-1).x,steps.at(-1).z+steps.at(-1).d/2);
 assert.ok(last.lz<-115.7); // keep almost half the width of Rum Row unobstructed
});
