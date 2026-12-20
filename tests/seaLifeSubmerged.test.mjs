import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import * as T from '../vendor/three-0.165.0/build/three.module.min.js';
import { readFileSync } from 'node:fs';
register('./helpers/threeLoader.mjs',import.meta.url);
const { seaLife } = await import('../js/seaLife.js');
const { waterSampler } = await import('../js/breachSpray.js');
const { waveHeight, stepSeaWeather, createOcean } = await import('../js/ocean.js');

const m=new T.Matrix4(), p=new T.Vector3();
// Near-player, regular ocean grid. Mirror the two actual PlaneGeometry
// triangles and interpolate the wave field at their vertices.
function surface(x,z,t,cell){
  const ix=Math.floor(x/cell)*cell, iz=Math.floor(z/cell)*cell;
  const u=(x-ix)/cell, v=(z-iz)/cell;
  const a=waveHeight(ix,iz,t), b=waveHeight(ix+cell,iz,t);
  const c=waveHeight(ix,iz+cell,t), d=waveHeight(ix+cell,iz+cell,t);
  return u+v<1 ? a*(1-u-v)+b*u+c*v : d*(u+v-1)+b*(1-v)+c*(1-u);
}

test('normal swimmers stay submerged at their actual deformed fin, nose and tail vertices on all grids',()=>{
  for(const tier of ['low','high','ultra']){
    const ocean=createOcean(tier),cell=ocean.mesh.userData.step;
    const sample=waterSampler(waveHeight,cell);
    const palettes=new Map();
    const scene=new T.Scene(), streams=[];
    const update=seaLife(scene,{isFree:()=>true,harborZone:{wildlifeLand:()=>false}},sample,tier,()=>{},(...x)=>streams.push(x));
    for (let i=0;i<220;i++) {
      // Sample all shark and whale variants before the first breach.
      const t=i/10;
      stepSeaWeather(.1,i<70?0:i<140?.42:1);
      streams.length=0; update(t,{x:27+140.6*(i%4),z:-8},true);
      for(const mesh of scene.children){
        const kind=mesh.name.slice(4), axis=/fish|shark/.test(kind)?'x':'y';
        if(!palettes.has(mesh)){
          const shader={...T.ShaderLib.phong,uniforms:{}};
          mesh.material.onBeforeCompile(shader);
          palettes.set(mesh,shader.uniforms.swimBones.value.image);
        }
        const {width,data}=palettes.get(mesh);
        const fins=mesh.geometry.attributes.fin;
        for(let j=0;j<mesh.count;j++){
          mesh.getMatrixAt(j,m);const verts=mesh.geometry.attributes.position;
          for(let k=0;k<verts.count;k++){
            p.fromBufferAttribute(verts,k);
            // Mirror the neighboring eight-joint spine transforms and tip motion from the
            // actual GPU palette instead of assuming a sinusoidal tail.
            const bone=T.MathUtils.clamp((.16-p.z)/.085,0,6.99999);
            const base=(j*width+Math.floor(bone))*4, w=bone%1;
            const c=(1-w)*data[base]+w*data[base+4],s=(1-w)*data[base+1]+w*data[base+5];
            const old=p[axis], tip=(j*width+8)*4, sign=Math.sign(p.x);
            p[axis]=old*c+p.z*s+(1-w)*data[base+2]+w*data[base+6];
            p.z=p.z*c-old*s+(1-w)*data[base+3]+w*data[base+7];
            p.y+=fins.getX(k)*(data[tip]+sign*data[tip+1]);
            p.applyMatrix4(m);
            if(!(p.y<surface(p.x,p.z,t,cell)-.13))assert.fail([tier,kind,t,p.toArray()].join(' '));
          }
        }
      }
      for(const [x,y,z] of streams)assert.ok(y<surface(x,z,t,cell)-.25);
    }
    ocean.mesh.geometry.dispose();ocean.mesh.material.dispose();ocean.uniforms.uNoise.value.dispose();
  }
  stepSeaWeather(.1,null);
});

test('rare breach is a single dolphin or whale, never in shallow/blocked water',()=>{
  const scene=new T.Scene(), splashes=[];
  const islands={isFree:()=>true,harborZone:{wildlifeLand:()=>false}};
  const update=seaLife(scene,islands,()=>0,'high',(...x)=>splashes.push(x));
  const highCenters=(species)=>{
    const mesh=scene.getObjectByName('sea_'+species);
    let n=0;
    for(let i=0;i<mesh.count;i++){mesh.getMatrixAt(i,m);if(m.elements[13]>0)n++;}
    return n;
  };
  for(const [kind,period,delay,width] of [['dolphin',68,41,1.35],['whale',105,17,2.8]]){
    const radius=kind==='dolphin'?26:52, phase=kind==='dolphin'?1.71:5.13, span=radius*2.6+60;
    const focus={x:((Math.round(-phase))+phase)*span,z:((Math.round(phase))-phase)*span};
    let windows=0, was=false, frames=0;
    for(let i=0;i<7200;i++){
      update(i*.05,focus,true);
      const n=highCenters(kind);
      assert.ok(n<=1);
      if(n && !was)windows++;
      was=!!n;frames+=n;
    }
    assert.ok(windows>=3 && windows<=Math.ceil(360/period),kind);
    assert.ok(frames*.05 < windows*width,kind);
    islands.harborZone={wildlifeLand:()=>true};
    update(period-delay+width*.5,focus,true);
    assert.equal(highCenters(kind),0);
    islands.harborZone=null; islands.isFree=()=>false;
    update(period-delay+width*.5,focus,true);
    assert.equal(highCenters(kind),0);
    islands.isFree=()=>true;islands.harborZone={wildlifeLand:()=>false};
  }
  assert.ok(splashes.length>0 && splashes.length<13);
});

test('Lagoon swim shadows render beneath the still surface; fishing float keeps its surface animation',()=>{
  const fishing=readFileSync(new URL('../js/island/areas/fishing2.js',import.meta.url),'utf8');
  assert.match(fishing,/s\.position\.y = lakeY - 0\.24; s\.renderOrder = 2/);
  assert.match(fishing,/bob\.position\.set\(tgt\.x, lakeY \+ 0\.05 \+ 0\.04 \* Math\.sin/);
});
