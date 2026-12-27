import './helpers/threeRegister.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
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
const {Texture,RedFormat,RepeatWrapping,LinearMipmapLinearFilter,NoColorSpace}=await import('three');
const {compilePreview}=await import('../js/upgradeVisuals.js');
const {setShipDetail,disposeShip}=await import('../js/ships.js');
const {getSkin}=await import('../js/skins.js'); await import('../js/skinLooks.js');
const {hash}=await import('../assets/ships/pvp/pvpKit.js');
const close=(x,y)=>assert.ok(Math.abs(x-y)<4e-5,`${x} !== ${y}`);
const max={hull:6,armor:6,sails:6,cannons:8,reload:6,range:6,rudder:6};

let sharedTexture;
test('flaming tall roots keep two FX draws, exact original Low and fitted High roots',()=>{
  for(const pvp of [true,false])for(const levels of [{},max])for(const quality of ['high','low']){
    setShipDetail(quality==='low');
    const ship=compilePreview(levels,{quality,pvp,skin:getSkin('flaming'),flagMap:new Texture(),light:false,shadows:false});
    const low=quality==='low', roots=[], sparks=[];
    ship.traverse(o=>{if(o.userData?.fzFlames)roots.push(o);if(o.isPoints&&o.material?.fragmentShader?.includes('varying float vAge;'))sparks.push(o);});
    assert.equal(roots.length,1); assert.equal(sparks.length,1);
    const [fl]=roots,[sp]=sparks,{shape,zAt}=ship.userData.layout;
    const n=low?28:69, rows=low?5:8, samples=(rows+1)*2, pos=fl.geometry.attributes.position.array;
    assert.equal(fl.geometry.attributes.position.count,n*samples);
    assert.equal(fl.geometry.index.count,n*rows*6);
    assert.equal(sp.geometry.attributes.position.count,n*(low?1:3));
    assert.equal(fl.material.forceSinglePass,true);assert.equal(fl.material.depthWrite,false);
    const seed=fl.geometry.attributes.seed.array;
    assert.ok(seed.every((v,i)=>i%3!==2||v>=0));
    assert.equal(fl.material.vertexShader.includes('mix(1.12,0.94,smoothstep(.12,.66,h))'),!low);
    assert.equal(fl.material.fragmentShader.includes('uniform sampler2D uFireNoise'),!low);
    if(low) assert.equal(fl.material.uniforms.uFireNoise,undefined);
    else {
      const texture=fl.material.uniforms.uFireNoise.value;
      assert.equal(texture.image.width,128); assert.equal(texture.image.height,128);
      assert.equal(texture.image.data.byteLength,16384);
      assert.equal(texture.wrapS,RepeatWrapping); assert.equal(texture.wrapT,RepeatWrapping);
      assert.equal(texture.format,RedFormat); assert.equal(texture.colorSpace,NoColorSpace); assert.equal(texture.generateMipmaps,true);
      assert.equal(texture.minFilter,LinearMipmapLinearFilter);
      assert.equal(fl.material.fragmentShader.match(/texture2D\(uFireNoise/g).length,3);
      assert.doesNotMatch(fl.material.fragmentShader,/float noise\(/);
      assert.equal(texture,sharedTexture ||= texture);
    }
    const nR=low?18:44, gap=ship.userData.walkInfo?.boardingBay?.edges;
    const art=ship.userData.art || {railY:t=>t<.37?ship.userData.captainRoute.lower.top+.68:shape.top(t)+.62};
    for(let k=0;k<nR;k++){
      const t=.12+(k+hash(k)*.8)/nR*.82,sx=k%2?1:-1,y=art.railY(t);
      const stagger=!low&&t>.36&&t<.865&&(!gap||t<gap[1]-.023||t>gap[2]+.023);
      const tuck=stagger?.12+hash(k+19)*.38:.05;
      const x=sx*(Math.max(.2,shape.halfW(t)-.06*Math.max(0,y-shape.top(t)))+.12);
      close(pos[k*samples*3],x);close(pos[k*samples*3+1],y-tuck);close(pos[k*samples*3+2],zAt(t));
      close(seed[k*samples*3+1],2.2+hash(k+2)*2.4+(stagger?tuck*.55:0));
    }
    disposeShip(ship);
  }
});

test('shared fire texture has smooth wrap edges and a useful tonal range',()=>{
  const a=sharedTexture.image.data,w=128;
  let lo=255,hi=0,edge=0,interior=0;
  for(let i=0;i<a.length;i++){
    lo=Math.min(lo,a[i]);hi=Math.max(hi,a[i]);
    const x=i%w,y=Math.floor(i/w);
    if(x===0||y===0)edge=Math.max(edge,Math.abs(a[i]-a[y*w+(x+w-1)%w]),Math.abs(a[i]-a[((y+w-1)%w)*w+x]));
    interior=Math.max(interior,Math.abs(a[i]-a[y*w+(x+1)%w]),Math.abs(a[i]-a[((y+1)%w)*w+x]));
  }
  assert.ok(lo<20&&hi>235); assert.ok(edge<50&&interior<55);
});
