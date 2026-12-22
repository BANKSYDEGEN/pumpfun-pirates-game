import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=(f)=>readFileSync(new URL(f,import.meta.url),'utf8');
const hall=src('../js/pumpfun/render.js'),weather=src('../js/island/surfaceWeather.js');
test('floor and rugs retain their albedo light and no pale additive wall sheets',()=>{
  assert.equal((hall.match(/emissiveMap:t,emissiveIntensity:\.4/g)||[]).length,2);
  assert.doesNotMatch(hall,/color:0xffc58a|hq_night_fill|function nightFill/);
  assert.match(weather,/vec3 warm=diffuseColor\.rgb/);
});
test('HQ pools are soft neutral, single layer and above runners; no extra realtime lights',()=>{
  const glow=hall.slice(hall.indexOf('function glow('),hall.indexOf('export const hqNightAmount='));
  assert.match(glow,/rgba\(248,241,225,0\.12\)/);
  assert.doesNotMatch(glow,/0\.62|pool\(5,-18\.5/);
  assert.match(glow,/Y\+\.085/);
  assert.doesNotMatch(hall,/new THREE\.(Point|Spot|Ambient|Hemisphere)Light/);
});
