import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createOcean,WAVES,waveHeight,stepSeaWeather} from '../js/ocean.js';

const legacy = (x,z,t) => WAVES.reduce((h,[dx,dz,a,len])=>{
  const n=Math.hypot(dx,dz), k=2*Math.PI/len;
  return h+a*Math.sin(k*((dx/n)*x+(dz/n)*z)-Math.sqrt(9.8*k)*t);
},0);
const fill = state => {for(let i=0;i<480;i++) stepSeaWeather(.05,state);};
const testPoints=[[0,0,1],[35,-25,17],[-175,90,19.3],[1200,-12,34.5]];
test('weather eases in both directions and reshapes the same CPU/GPU waves', () => {
  const oceans=['low','high','ultra'].map(createOcean);
  try {
    const sample = () => testPoints.map(([x,z,t])=>waveHeight(x,z,t));
    const check = () => {
      for(const o of oceans) for(const [x,z,t] of testPoints) {
        const predicted=o.uniforms.uWaves.value.reduce((h,v)=>h+v.z*Math.sin(v.w*(v.x*x+v.y*z)-Math.sqrt(9.8*v.w)*t),0);
        assert.ok(Math.abs(waveHeight(x,z,t)-predicted)<1e-10);
      }
    };
    const a=()=>oceans[0].uniforms.uWaves.value.map(v=>v.z);
    fill(0); const calm=sample(), ca=a();check();
    stepSeaWeather(.016,.42);assert.ok(Math.max(...sample().map((v,i)=>Math.abs(v-calm[i])))<.01);
    fill(.42); const chop=sample(), ch=a();check();
    fill(1);const storm=sample(), st=a();check();
    assert.notDeepEqual(calm,chop);assert.notDeepEqual(chop,storm);
    assert.ok((ch[2]-ca[2])/ca[2] > (ch[0]-ca[0])/ca[0], 'squall preferentially builds chop');
    assert.ok((st[0]-ch[0]) > (st[2]-ch[2]),'tempest preferentially builds long swell');
    const paused=sample();stepSeaWeather(0,0);assert.deepEqual(sample(),paused);
    stepSeaWeather(.016,0);assert.ok(Math.max(...sample().map((v,i)=>Math.abs(v-storm[i])))<.01);
    fill(0);assert.deepEqual(sample(),calm);
    stepSeaWeather(0,null);check();
    for(const [i,[x,z,t]] of testPoints.entries())assert.equal(sample()[i],legacy(x,z,t));
    assert.deepEqual(a(),WAVES.map(w=>w[2]));
  } finally { stepSeaWeather(0,null);for(const o of oceans){o.mesh.geometry.dispose();o.mesh.material.dispose();o.uniforms.uNoise.value.dispose();} }
});
test('wave envelope resolves before gameplay frame and shared/nightly runs keep legacy sea',()=>{
  const main=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
  const frame=main.slice(main.indexOf('function frame()'));
  assert.match(frame,/stepSeaWeather\(running \? dt : 0, game\.mode === 'pvp' \|\| game\.mode === 'daily' \? null/);
  assert.ok(frame.indexOf('stepSeaWeather(')<frame.indexOf('floatShip('));
  assert.match(main,/if \(game\.mode === 'pvp'\) stepSeaWeather\(0, null\)/);
});
