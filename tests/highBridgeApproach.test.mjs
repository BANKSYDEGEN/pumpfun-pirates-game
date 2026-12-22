import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './helpers/bridgeFootFixture.mjs';

const fx=fixture(true);
const {floor,F,path,high,fish,cast,HB,HR,pt,walk}=fx;

test('compact coast: real walker crosses paved bridge, plateau fork and the fishing pier both ways', () => {
  const paths=F.MAP_PATHS().areas,fall=paths.find(p=>p.id==='wf_hill_trail'),skull=paths.find(p=>p.id==='skull_public_approach');
  assert.ok(high.pave&&fish.pave);
  assert.deepEqual(high.pts.at(-1),fish.pts[0],'continuous paved transfer at Trail A');
  assert.deepEqual(fall.pts[0],[-266,-60]);
  assert.deepEqual(skull.pts.at(-1),[90,180]);assert.equal(skull.pave,false);
  const apron=floor.AREA_DECKS.find(d=>d.id==='lagoon_gilly_apron');
  assert.ok(apron);
  assert.ok(Math.abs(fish.pts.at(-1)[0]-apron.x)<=apron.hw+.01&&Math.abs(fish.pts.at(-1)[1]-apron.z)<=apron.hl+.01,'public path reaches the current real apron instead of the old end');
  const finish=path.at(-1);
  assert.ok(Math.hypot(finish[0]-cast.x,finish[1]-cast.z)<cast.r);
  assert.equal(floor.nearInteract(...finish)?.id,cast.id,'native cast prompt reached on the dock');
  for(const route of [path,[...path].reverse()]){
    const t=walk(route,30);
    assert.equal(t.marks.length,route.length-1,JSON.stringify(t.marks.at(-1)));
    assert.ok(t.marks.every(p=>Math.hypot(p.goal[0]-p.actual[0],p.goal[1]-p.actual[1])<.15),'native walker reached all waypoints');
    assert.equal(t.count,0,JSON.stringify(t.err));
    assert.ok(t.maxStep<.22,`largest support change ${t.maxStep}`);
  }
});

test('landing flags cover their registered deck and ramp retaining masonry seats on coast terrain', () => {
  const land=floor.AREA_DECKS.find(d=>d.id==='rb_hb_east_land'),ramp=floor.AREA_DECKS.find(d=>d.id==='rb_hb_east_ramp');
  const tiles=HR.eastLandingPavers();
  assert.equal(tiles.length,54,'preserve old editor piece count');
  assert.ok(Math.abs(tiles.reduce((s,t)=>s+t.w*t.l,0)-4*land.hl*land.hw)<1e-6);
  for(let d=-.39;d<=7.39;d+=.07)for(let o=-5.19;o<=5.19;o+=.09)
    assert.ok(tiles.some(t=>Math.abs(t.d-d)<=t.l/2+1e-8&&Math.abs(t.o-o)<=t.w/2+1e-8),`uncovered stone at ${d},${o}`);
  const f=HR.rampFootings(F.H);
  assert.equal(f.length,6);
  assert.ok(Math.abs(f[0].d-f[0].span/2-7.4)<1e-6);
  assert.ok(Math.abs(f.at(-1).d+f.at(-1).span/2-15.2)<1e-6);
  for(const q of f)for(const h of [-q.span/2,0,q.span/2])for(const o of [-ramp.hw,0,ramp.hw]){
    assert.ok(q.bottom<=F.H(...pt(q.d+h,o))-.239);
    const top=q.top+h*q.slope,grade=HB.yb+(q.d+h-7.2)*(ramp.y1-ramp.y)/8;
    assert.ok(Math.abs(grade-top-.131)<1e-6);
  }
});
