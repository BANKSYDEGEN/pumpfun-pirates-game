import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { SUMMIT, summitPath, summitWaterY } from '../js/island/summit.js';
register('./helpers/threeLoader.mjs', import.meta.url);
global.location={search:'?coast=1'};
const F=await import('../js/island/foot.js');
const {zipLines}=await import('../js/dock/zipline.js');
const {registerSummit}=await import('../js/island/areas/summitDetails.js');
const {newBody,placeBody,stepBody}=await import('../js/onfoot/physics.js');
const {H,waterAt}=F;
const {castleLine,skullLine}=zipLines(F);

function walk(path,offset,maxSlope) {
  let worst=0;
  for(let i=1;i<path.length;i++) {
    const [x,z]=path[i-1], [x1,z1]=path[i];
    const L=Math.hypot(x1-x,z1-z),n=Math.ceil(L/.2);
    if(!n)continue;
    const dx=(x1-x)/L,dz=(z1-z)/L;
    let last;
    for(let j=0;j<=n;j++) {
      const a=x+dx*L*j/n+dz*offset, b=z+dz*L*j/n-dx*offset, y=H(a,b);
      assert.equal(waterAt(a,b),null,`wet trail at ${a},${b}`);
      if(j)worst=Math.max(worst,Math.abs(y-last)*n/L);
      last=y;
    }
  }
  assert.ok(worst<maxSlope && worst<F.WALK_RULES.slope,`peak rise/run ${worst} at offset ${offset}`);
}

test('graded approach and four-metre shore walk join level landing stations',()=>{
  const areas=F.MAP_PATHS().areas;
  const approach=areas.find(p=>p.id==='wf_hill_trail').pts;
  const start=approach.findIndex(([x,z])=>x===SUMMIT.castle[0]&&z===SUMMIT.castle[1]);
  assert.ok(start>20);
  walk(approach.slice(0,start+1),0,.48);
  const loop=areas.find(p=>p.id==='wf_lakeside_walk').pts;
  assert.deepEqual(loop,summitPath);
  assert.deepEqual(loop[0],castleLine.B);
  assert.deepEqual(loop.at(-1),skullLine.A);
  for(const shift of [-2,-1,0,1,2])walk(loop,shift,.40);
  for(const [landing,remote,line] of [[castleLine.B,castleLine.A,castleLine],[skullLine.A,skullLine.B,skullLine]]) {
    assert.ok(line.minClr>=2.6);
    const dx=(landing[0]-remote[0])/line.L, dz=(landing[1]-remote[1])/line.L;
    for(let t=0;t<=7.2;t+=.2) {
      const x=landing[0]+dx*t,z=landing[1]+dz*t;
      assert.ok(Math.abs(H(x,z)-SUMMIT.landingY)<.06);
      assert.equal(waterAt(x,z),null);
    }
  }
});

test('continuous downhill outlet, wetted map, original dry grotto and saved edits',()=>{
  let previous=Infinity, lastLeft=SUMMIT.x, lastRight=SUMMIT.x;
  for(let z=SUMMIT.z;z<=SUMMIT.lipZ;z+=.5) {
    const y=summitWaterY(SUMMIT.x,z);
    assert.ok(y<=previous);
    previous=y;
    let left=Infinity, right=-Infinity;
    for(let x=-234;x<=-190;x+=.25) {
      const s=waterAt(x,z);
      if(s===null)continue;
      assert.equal(s,y);
      assert.equal(F.mapFreshWaterAt(x,z),1);
      assert.ok(H(x,z)<s);
      left=Math.min(left,x);right=Math.max(right,x);
    }
    assert.ok(right-left>=7 && left<=lastRight && right>=lastLeft,`broken outlet at ${z}`);
    lastLeft=left;lastRight=right;
  }
  assert.ok(lastRight-lastLeft>=SUMMIT.lipWidth-.55);
  assert.equal(waterAt(-206,-196),null);
  assert.equal(H(-206,-196),21);
  const {x,z,y}=SUMMIT;
  assert.ok(y-H(x,z)>3.8);
  const q=F.TERRAIN.IDX(...F.TERRAIN.cell(x,z));
  try {
    F.TERRAIN.set([[q,6]]);
    assert.equal(waterAt(x,z),null);
    assert.equal(F.mapFreshWaterAt(x,z),0);
  } finally { F.TERRAIN.set([[q,0]]); }
  assert.equal(waterAt(x,z),y);
});

test('body physics permit crossing above the channel, swimming underneath, and climbing ashore',()=>{
  const n=F.AREA_DECKS.length;
  const world={layer:F.setLayer,water:waterAt,ground:(x,z)=>F.areaDeckAt(x,z)??H(x,z)};
  const deck=d=>F.AREA_DECKS.push({...d,c:Math.cos(d.yaw),s:Math.sin(d.yaw)});
  const traverse=(from,to,check)=>{
    const b=newBody();
    placeBody(b,world,...from);
    const count=Math.ceil(Math.hypot(to[0]-from[0],to[1]-from[1])*10);
    for(let i=1;i<=count;i++){
      const x=from[0]+(to[0]-from[0])*i/count,z=from[1]+(to[1]-from[1])*i/count;
      stepBody(b,world,x,z,1/60,6);
      assert.ok(!b.air);
      check(b,x,z);
    }
    return b;
  };
  try {
    registerSummit({H,addDeck:deck,addBox(){},poi(){}});
    for(const [a,b] of [[SUMMIT.castle,SUMMIT.skull],[SUMMIT.skull,SUMMIT.castle]])
      traverse(a,b,body=>assert.ok(body.y>68.2&&!body.swim));
    traverse([-208,-218],[-208,-211],body=>assert.ok(body.swim&&body.y<66.3));
    for(const bank of [[-235,-244],[-188,-244],[-212,-264]]) {
      const dry=traverse([SUMMIT.x,SUMMIT.z],bank,()=>{});
      assert.ok(!dry.swim && dry.wade===0);
    }
  } finally { F.setLayer(null); F.AREA_DECKS.length=n; }
});

