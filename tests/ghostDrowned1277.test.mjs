import './helpers/threeRegister.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { createHash } from 'node:crypto';
// Exercise the same ship compiler/skin route. Native frames supply the raster gate.
globalThis.Image=class {set src(v){queueMicrotask(()=>this.onerror?.());}};
function canvas(){
  const c={width:64,height:64,style:{},getContext(){return ctx;}};
  const ctx=new Proxy({}, {get(_,k){
    if(k==='createLinearGradient'||k==='createRadialGradient')return()=>({addColorStop(){}});
    if(k==='getImageData')return (_,__,w,h)=>({data:new Uint8ClampedArray(w*h*4)});
    if(k==='measureText')return()=>({width:10}); return ()=>{};
  },set(){return true;}}); return c;
}
globalThis.document={createElement:canvas};
const {Texture,ShaderLib,MeshToonMaterial}=await import('three');
const {compilePreview}=await import('../js/upgradeVisuals.js');
const {setShipDetail,disposeShip,SCHEMES}=await import('../js/ships.js');
const {getSkin,skinBuildOpts,skinMaterialFx}=await import('../js/skins.js'); await import('../js/skinLooks.js');
const max={hull:6,armor:6,sails:6,cannons:8,reload:6,range:6,rudder:6};
function compiledShader(m) {
  const shader={uniforms:{},vertexShader:ShaderLib.toon.vertexShader,fragmentShader:ShaderLib.toon.fragmentShader};
  m.onBeforeCompile(shader,null);
  return shader;
}
test('drowned ghost finish is High-only, retains mask/logo and opaque fitted hull',()=>{
  for(const pvp of [true,false])for(const levels of [{},max])for(const quality of ['high','low']){
    setShipDetail(quality==='low');
    const ship=compilePreview(levels,{quality,pvp,skin:getSkin('ghost'),flagMap:new Texture(),light:false,shadows:false});
    const low=quality==='low',hulls=new Set(),sails=new Set();
    ship.traverse(o=>{
      const m=o.material,key=m?.customProgramCacheKey?.()||'';
      if(key.includes('drowned-hull')||key.includes('pvp-ghost'))hulls.add(m);
      if(key.includes('drowned-cloth')||key.includes('spectral-cloth'))sails.add(m);
    });
    assert.equal(hulls.size,1); assert.ok(sails.size>0);
    for(const m of hulls) {
      assert.equal(m.transparent,false); assert.equal(m.depthWrite,true);
      assert.equal(m.customProgramCacheKey().includes('drowned-hull'),!low);
      const sh=compiledShader(m);
      assert.equal(sh.fragmentShader.includes('sheet * veil * .88'),!low);
      assert.ok(sh.fragmentShader.includes('vGhostP'));
    }
    for(const m of sails) {
      assert.equal(m.transparent,true); assert.equal(m.depthWrite,false);
      assert.equal(m.opacity,.62); assert.equal(m.alphaTest,.5);
      assert.equal(m.alphaMap.image.width,128); assert.equal(m.alphaMap.image.height,128);
      assert.equal(m.customProgramCacheKey().includes('drowned-cloth'),!low);
      const sh=compiledShader(m);
      assert.equal(sh.fragmentShader.includes('float ink=smoothstep(.17,.55,diffuseColor.r);'),!low);
      assert.ok(sh.fragmentShader.includes('texture2D(alphaMap, uvGhost).g'));
      assert.equal(sh.fragmentShader.match(/texture2D\(alphaMap, uvGhost\)/g).length,1);
    }
    disposeShip(ship);
  }
});

test('moonlit Ghost caches a distinct High palette without changing original skin, Low or other skins',()=>{
  const ghost=getSkin('ghost'),oldWood=ghost.palette.wood,oldLantern=ghost.palette.lantern,oldWindow=ghost.palette.window;
  const low=skinBuildOpts(ghost,'low'),high=skinBuildOpts(ghost,'high');
  assert.equal(low.scheme,'skin_ghost');assert.equal(high.scheme,'skin_ghost_moonlit');
  assert.equal(skinBuildOpts(ghost,'low'),low);assert.equal(skinBuildOpts(ghost,'high'),high);
  assert.notEqual(high.mainSailMap,low.mainSailMap);assert.notEqual(high.flagMap,low.flagMap);
  assert.equal(SCHEMES[low.scheme].wood,oldWood);assert.equal(ghost.palette.wood,oldWood);
  assert.equal(SCHEMES[high.scheme].wood,0x324355);
  for(const s of [low,high]){
    assert.equal(SCHEMES[s.scheme].lantern,oldLantern);
    assert.equal(SCHEMES[s.scheme].window,oldWindow);
  }
  const golden=getSkin('golden');
  assert.equal(skinBuildOpts(golden,'high'),skinBuildOpts(golden,'low'));
  const art=new MeshToonMaterial();art.userData.art=true;
  const a=skinMaterialFx(ghost,'high')(art),b=skinMaterialFx(ghost,'low')(art);
  assert.notEqual(a,b);assert.equal(a.emissive.getHex(),0x123941);
  assert.equal(a.emissiveIntensity,.18);assert.equal(b.emissive.getHex(),0x1f9a5a);assert.equal(b.emissiveIntensity,.55);
  assert.equal(skinMaterialFx(ghost,'high')(art),a);assert.equal(skinMaterialFx(ghost,'low')(art),b);
  assert.equal(art.emissive.getHex(),0);assert.equal(art.emissiveIntensity,1);
  const shared=new MeshToonMaterial();
  assert.equal(skinMaterialFx(ghost,'high')(shared),skinMaterialFx(ghost,'low')(shared));
});
