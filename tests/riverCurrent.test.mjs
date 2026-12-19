import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);
globalThis.location={search:'?coast=1',href:'http://localhost/?coast=1'};
const F=await import('../js/island/foot.js');
const { createRiverCurrent, MAX_RIVER_CURRENT }=await import('../js/island/riverCurrent.js');
const river=F.MAP_PATHS().river, sample=createRiverCurrent(river,F.LAKE,F.FOOT_SWIM.depth);
function at(x,z){
  const h=F.waterAt(x,z), out={x:0,z:0};
  return F.WATER_KIND.k==='river'&&!F.WATER_KIND.mouth ? sample(x,z,h-F.H(x,z),out) : out;
}
const speed=v=>Math.hypot(v.x,v.z);
test('actual ribbon runs downstream through bends, with no current in lake, banks or ocean',()=>{
  const out={x:7,z:8}, checked=new Set();
  let peak=0;
  for(let i=1;i<river.length-1;i++){
    const [x,z]=river[i],[nx,nz]=river[i+1],p=at(x,z),a=speed(p); checked.add(F.WATER_KIND.k);
    assert.ok(a<=MAX_RIVER_CURRENT+1e-8); peak=Math.max(peak,a);
    if(a>.015)assert.ok((nx-x)*p.x+(nz-z)*p.z>0);
    if(F.WATER_KIND.k!=='river'||F.WATER_KIND.mouth)assert.equal(a,0);
  }
  assert.ok(peak>1.1);assert.ok(checked.has('lake')&&checked.has('sea')&&checked.has('river'));
  const [x,z]=river[42], mid=speed(sample(x,z,2.4,out));
  const bank=speed(sample(x,z+7,2.4,out));
  assert.ok(bank>0&&bank<mid);
  assert.equal(speed(sample(x,z+11,2.4,out)),0);
  assert.equal(speed(sample(x,z,F.FOOT_SWIM.depth,out)),0);
  assert.ok(speed(sample(x,z,F.FOOT_SWIM.depth+.15,out))<.12);
  assert.equal(F.waterAt(F.LAKE.x,F.LAKE.z),F.LAKE.y+.05);
});

test('arc stations and junction fade do not snap at segment joins or the classified water borders',()=>{
  let prev=null;
  for(let i=1;i<river.length;i++){
    const [a,b]=river[i-1], [x,z]=river[i], n=Math.ceil(Math.hypot(x-a,z-b)/.12);
    for(let j=0;j<=n;j++){
      const q=at(a+(x-a)*j/n,b+(z-b)*j/n);
      if(prev)assert.ok(Math.hypot(prev.x-q.x,prev.z-q.z)<.04);
      prev=q;
    }
  }
});
