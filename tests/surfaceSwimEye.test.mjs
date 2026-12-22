import {test} from 'node:test';
import assert from 'node:assert/strict';
globalThis.location={search:'?coast=1'};
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b);

test('rough Harbor sea triangles can cover the old surface camera in all three tiers',async()=>{
  const { surfaceSwimEye }=await import('../js/playerView.js');
  const { waterSampler }=await import('../js/breachSpray.js');
  const { waveHeight,stepSeaWeather }=await import('../js/ocean.js');
  const { CO,H,waterAt }=await import('../js/island/foot.js');
  const captures=[[700/120,189.6,14.7,16.92],[900/168,222.6,126,47],[5,222.6,-202.6,23.5]];
  for(let i=0;i<120;i++)stepSeaWeather(.08,1);
  for(const [step,x,z,t] of captures){
    const foot=CO.fromHarbor(x,z), water=waterAt(...foot);
    assert.equal(water,.05);assert.ok(H(...foot)<water-1.25);
    const drawn=waterSampler(waveHeight,step)(x,z,t), old=.32+water+waveHeight(x,z,t);
    assert.ok(drawn-old>.4,'surface eye below rendered crest');
    near(surfaceSwimEye(old,drawn),drawn+.25);
    assert.equal(surfaceSwimEye(drawn+.5,drawn),drawn+.5);
  }
  assert.equal(surfaceSwimEye(2,null),2);
});
