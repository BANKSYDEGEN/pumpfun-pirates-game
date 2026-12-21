import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import './helpers/threeRegister.mjs';
const THREE=await import('three');
const {islandSurface}=await import('../js/island/look.js');
const {surfaceWeatherMaterial}=await import('../js/island/surfaceWeather.js');
const {groundMaterial,groundTier,groundSet}=await import('../js/island/ground.js');
const data=file=>readFileSync(new URL('../'+file,import.meta.url));

test('one mipmapped stack per quality, no desktop slope layers on mobile',()=>{
  for(const [low,compact,size,layers] of [[false,false,512,13],[true,false,256,7],[true,true,128,7]]){
    assert.equal(groundTier(low,compact),size);
    const bytes=data('assets/island/tex/island-ground-1-'+size+'.jpg');
    const sof=bytes.indexOf(Buffer.from([255,192]));
    assert.ok(sof>1);
    assert.equal(bytes.readUInt16BE(sof+5),size*layers);
    assert.equal(bytes.readUInt16BE(sof+7),size);
    assert.ok(bytes.length < ({128:95000,256:400000,512:2500000})[size]);
  }
  for(const low of [false,true]){
    const a=groundSet(low);
    assert.equal(a,groundSet(low));
    const t=a.uniforms.uGround.value;
    assert.ok(t.isDataArrayTexture && t.generateMipmaps);
    assert.equal(t.wrapS,THREE.RepeatWrapping);
    assert.equal(t.wrapT,THREE.RepeatWrapping);
    assert.equal(t.image.depth,a.layers);
    assert.equal(a.uniforms.uGroundReady.value,0);
  }
});

function shader(mat,lib){
  const {vertexShader,fragmentShader}=THREE.ShaderLib[lib];
  const s={vertexShader,fragmentShader,uniforms:{}};
  mat.onBeforeCompile(s);
  return s;
}
for (const low of [false,true]) test((low?'Phone':'PC')+' terrain receives road, film, depth and existing light hooks without altering props',()=>{
  const road={tex:new THREE.Texture(),uv:new THREE.Vector4()};
  const weather={uniforms:{uWxFilm:{value:new THREE.Vector2()}}};
  const base=islandSurface(new THREE.MeshToonMaterial({vertexColors:true}),{low,uTime:{value:1},road});
  surfaceWeatherMaterial(base,weather,{low});
  const mat=groundMaterial(base,low,{x:90,y:108,z:188}),s=shader(mat,low?'lambert':'standard'),f=s.fragmentShader;
  assert.ok(low?mat.isMeshLambertMaterial:mat.isMeshStandardMaterial);
  assert.equal(s.uniforms.uGateCenter.value.x,90);
  assert.equal(s.uniforms.uRoad.value,road.tex);
  assert.equal(s.uniforms.uWxFilm,weather.uniforms.uWxFilm);
  assert.equal(s.uniforms.uGround,groundSet(low).uniforms.uGround);
  assert.match(f,/wxExposure/);
  assert.match(f,/uGroundReady/);
  assert.match(f,/textureGrad\(uGround/);
  assert.match(f,/vW1\.w/);
  assert.match(f,/harborPaint/);
  assert.doesNotMatch(f,/isTri\(|uDetail|uLibOn/);
  assert.equal(f.includes('seabedCausticWeb'),!low);
  assert.equal(f.includes('groundFetch(p,l+7.'),!low);
  assert.equal(f.includes('roughnessFactor=groundRough'),!low);
  assert.equal(f.includes('vec3 slope='),!low);
  assert.ok(s.vertexShader.includes('vOP = position;'));
  const prop=shader(base,'toon');
  assert.doesNotMatch(prop.fragmentShader,/uGround/);
  assert.notEqual(base.customProgramCacheKey(),mat.customProgramCacheKey());
  mat.dispose();base.dispose();road.tex.dispose();
});

test('optional shoreline program keeps the wave history and supports a missing road mask',()=>{
  const wave={value:0};
  const base=islandSurface(new THREE.MeshToonMaterial({vertexColors:true}),{low:false,swashPilot:{uSwashClock:wave}});
  const s=shader(groundMaterial(base,false),'standard');
  assert.equal(s.uniforms.uSwashClock,wave);
  assert.match(s.vertexShader,/vSwashWorld =/);
  assert.match(s.fragmentShader,/swashHistory\(vSwashWorld.xz\)/);
  assert.doesNotMatch(s.fragmentShader,/uRoad|seabedCausticWeb/);
});

test('service worker, preload index and chunk renderer point to the same module',()=>{
  for(const path of ['sw.js','js/preloadList.js']){
    assert.equal(data(path).toString().split('js/island/ground.js').length,2);
  }
  const f=data('js/island/foot.js').toString();
  assert.ok(f.indexOf('groundMaterial(shoreTerrain || MATS.toon, low, SKULL, canopyShade?.uniforms)')>0);
  assert.match(f,/new THREE.Mesh\(EMPTY_CHUNK_GEO, terrainMat\)/);
});

for (const low of [false,true]) test((low?'Phone':'PC')+' terrain canopy occlusion preserves weather and native light hooks',()=>{
  const base=islandSurface(new THREE.MeshToonMaterial({vertexColors:true}),{low,uTime:{value:1}});
  const weather={uniforms:{uWxFilm:{value:new THREE.Vector2()}}};
  surfaceWeatherMaterial(base,weather,{low});
  const canopy={uCanopyOcclusion:{value:new THREE.Texture()},uCanopyBounds:{value:new THREE.Vector4()}};
  const mat=groundMaterial(base,low,null,canopy), s=shader(mat,low?'lambert':'standard'),f=s.fragmentShader;
  assert.equal(s.uniforms.uCanopyOcclusion,canopy.uCanopyOcclusion);
  assert.equal(s.uniforms.uCanopyBounds,canopy.uCanopyBounds);
  assert.equal(s.uniforms.uWxFilm,weather.uniforms.uWxFilm);
  assert.match(f,/wxExposure/);
  assert.match(f,/uGroundReady/);
  assert.match(f,/canopyCover=texture2D\(uCanopyOcclusion/);
  assert.equal(f.includes('smoothstep(9.,44.,length(vViewPosition))'),!low);
  assert.notEqual(mat.customProgramCacheKey(),groundMaterial(base,low).customProgramCacheKey());
  assert.doesNotMatch(shader(base,'toon').fragmentShader,/uCanopyOcclusion/);
});
