import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './helpers/bridgeFootFixture.mjs';
const F=await import('../js/island/foot.js');
const {TERRAIN:T,H}=F, q=(x,z)=>T.IDX(...T.cell(x,z));

// Regression samples from the old cut, the two stair verges and both
// switchbacks. The saved values are centimetres, not world heights.
const old=[[8,-116,-438],[12,-116,-17],[24,-112,-11],[24,-144,-1024],
  [24,-156,-93],[12,-52,1520],[8,-48,1621],[0,-44,1285],[-4,-44,1647],
  [20,-44,-84],[24,-44,-791],[-4,-36,-300],[8,-36,-1754],
  [-4,0,-367],[8,-4,-2878],[16,0,-2864],[16,-64,-134]];
const save=Object.fromEntries(old.map(([x,z,cm])=>[q(x,z),cm]));
function checkRidge(){
  assert.ok(Math.abs(H(24,-44)-H(20,-44))<4);
  assert.ok(Math.abs(H(12,-116)-H(8,-116))<4);
  assert.ok(Math.abs(H(16,-4)-H(16,0))<2);
  assert.ok(H(16,0)>80 && H(0,-164)>75,'keep both high ridges');
  for(const [x0,x1,z0,z1] of [[-16,44,-168,-112],[-24,32,-52,16]]){
    for(let z=z0;z<=z1;z+=4)for(let x=x0;x<=x1;x+=4){
      const ring=[H(x+4,z),H(x-4,z),H(x,z+4),H(x,z-4)];
      const tip=H(x,z)-ring.reduce((a,b)=>a+b)/4;
      assert.ok(Math.abs(tip)<3.5,`isolated point at ${x},${z}: ${tip}`);
      if(x<x1)assert.ok(Math.abs(H(x,z)-ring[0])<7.2,`side wall ${x},${z}`);
    }
  }
}
test('D3 dry banks have continuous shoulders with or without prior sculpting',()=>{
  checkRidge();
  const virgin=old.map(([x,z])=>H(x,z)), river=[-96,-88,-82,-72].map(z=>H(16,z));
  T.replace(save);
  try{
    checkRidge();
    assert.deepEqual(old.map(([x,z])=>H(x,z)),virgin);
    assert.deepEqual([-96,-88,-82,-72].map(z=>H(16,z)),river);
    assert.deepEqual(T.dump(),save);
    const id=q(24,-44), h=H(24,-44);
    T.set([[id,T.delta.get(id)+.75]]);
    assert.ok(Math.abs(H(24,-44)-h-.75)<.0001);
    T.replace(save);
    assert.equal(H(24,-44),h);
    T.set([[id,0]]);
    assert.equal(H(24,-44),h);
    assert.equal(T.brushHeight(id),h);
    T.set([[id,T.brushHeight(id)+.25-T.base(id)]]);
    assert.ok(Math.abs(H(24,-44)-h-.25)<.0001);
  } finally {T.replace({});}
});
for(const low of [true,false]) test(`saved world: walk both bends and bridge in both directions, low=${low}`,()=>{
  T.replace(save);
  try{
    const {walk}=fixture(low);
    const path=[[40,-149],[17,-150],[16,-148],[16,-104],[16,-64],[16,-45],[10,-44],[-4,-40],[-26,-33],[-40,-32]];
    for(const route of [path,[...path].reverse()]){
      const t=walk(route);
      assert.ok(t.marks.length===route.length-1 && t.marks.every(p=>p.n<3600),JSON.stringify(t.marks.at(-1)));
      assert.equal(t.count,0,JSON.stringify(t.err));
    }
  }finally{T.replace({});}
});

test('the visible bank stays below both flights and joins at x=20 on all four terrain tiers',()=>{
  T.replace(save);
  try{
    const {T:Three,floor}=fixture(true);
    const ray=new Three.Raycaster(new Three.Vector3(),new Three.Vector3(0,-1,0));
    const reference=new Map();
    for(const step of [1,2,4,8]){
      const mesh=new Three.Mesh(F.chunkGeo(2,2,step));
      const adjacent=new Three.Mesh(F.chunkGeo(3,2,step));
      try{
        for(const m of [mesh,adjacent]){
          const a=m.geometry.attributes.position;
          const seam=new Map();
          for(let i=0;i<a.count;i++){
            const z=a.getZ(i),y=a.getY(i);
            if(a.getX(i)===20&&z>=-168&&z<=-32&&z%4===0)
              seam.set(z,Math.max(y,seam.get(z)??-Infinity));
          }
          for(let z=-168;z<=-32;z+=4){
            assert.ok(seam.has(z),`missing seam vertex at ${z} with step ${step}`);
            if(!reference.has(z))reference.set(z,seam.get(z));
            assert.ok(Math.abs(seam.get(z)-reference.get(z))<.001,`seam ${step} ${z}`);
          }
        }
        for(const [start,end] of [[-150,-104],[-63,-45]])for(let z=start+.02;z<end;z+=.5){
          for(const x of [14.2,16,17.8])for(const s of [z,z+.46]){
            ray.ray.origin.set(x,130,s);
            const y=ray.intersectObject(mesh,false)[0]?.point.y;
            assert.ok(y<=floor.groundAt(x,s)+.002,`buried tread at ${x},${s}, step ${step}`);
          }
        }
      }finally{mesh.geometry.dispose();adjacent.geometry.dispose();}
    }
  }finally{T.replace({});}
});


test('saved-map brush obeys the wire cap and a natural zero crossing never resets the grade',()=>{
  T.replace(save);
  try{
    const id=q(24,-44), base=T.base(id), authored=H(24,-44);
    assert.ok(Math.abs(base-authored)>7);
    T.set([[id,T.brushDelta(id,base)]]);
    assert.ok(Math.abs(H(24,-44)-base)<=.011);
    assert.ok(Math.abs(T.dump()[id])===1); // reserved zero must not appear
    T.set([[id,T.brushDelta(id,base-32)]]);
    assert.equal(T.dump()[id],-3000);
    const replay=T.dump(), clipped=H(24,-44);
    T.replace({});T.replace(replay);
    assert.equal(H(24,-44),clipped);
  }finally{T.replace({});}
});
