import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import * as T from '../vendor/three-0.165.0/build/three.module.min.js';
import { FISH_CM } from '../js/inventory/catalog.js';
register('./helpers/threeLoader.mjs',import.meta.url);
const { swimMesh } = await import('../js/swimRig.js');
const { seaLife } = await import('../js/seaLife.js');
const { breachSpray, waterSampler } = await import('../js/breachSpray.js');
const { createFishing2, showLen } = await import('../js/island/areas/fishing2.js');

function shader(mesh) {
  const sh={...T.ShaderLib.phong,uniforms:{}};
  mesh.material.onBeforeCompile(sh);
  return sh;
}

test('all seventeen models have a moving, continuous spine, weighted fins and valid detail levels',()=>{
  for(const kind of ['dolphin','whale','orca','blueWhale','shark','hammerhead','tiger','blacktip','fish',...Object.keys(FISH_CM)]){
    let detail=0;
    for(const low of [false,true]){
      const clock={value:0}, mesh=swimMesh(kind,low,2,clock),g=mesh.geometry;
      const sh=shader(mesh), texture=sh.uniforms.swimBones.value;
      const {data,width,height}=texture.image, v=g.attributes.position;
      assert.equal(height,2);
      assert.equal(width,9);
      assert.ok(g.index.count%3===0 && g.index.array.every(i=>i<v.count));
      if(low)assert.ok(g.index.count<detail*.55,kind);
      detail=g.index.count;
      g.computeBoundingBox();
      assert.ok(Math.abs(g.boundingBox.max.z-.5)<.001 && Math.abs(g.boundingBox.min.z+.5)<.001);
      for(const attr of Object.values(g.attributes)){
        assert.equal(attr.count,v.count);
        assert.ok(attr.array.every(Number.isFinite));
      }
      assert.ok(g.attributes.fin.array.some(w=>w>.5));
      assert.ok(sh.vertexShader.includes(['dolphin','whale','orca','blueWhale'].includes(kind)?'swing*transformed.yz':'swing*transformed.xz'));
      const rest=data.slice();
      clock.value=.41;
      mesh.userData.pose(0,.11,7,.87,.15);mesh.userData.flush();
      assert.notDeepEqual(data.slice(4,32),rest.slice(4,32));
      assert.deepEqual(Array.from(data.slice(0,4)),[1,0,0,0]);
      assert.deepEqual(data.slice(width*4),rest.slice(width*4));
      const neck=kind==='eel'||kind==='leviathan'?.37:.16;
      for(let j=1;j<8;j++){
        const k=j*4,z=neck-(j-.5)*(neck+.435)/7;
        assert.ok(Math.abs(Math.hypot(data[k],data[k+1])-1)<1e-6);
        assert.ok(Math.abs((data[k+1]-data[k-3])*z+data[k+2]-data[k-2])<1e-6);
        assert.ok(Math.abs((data[k]-data[k-4])*z+data[k+3]-data[k-1])<1e-6);
      }
      let freed=false;
      texture.addEventListener('dispose',()=>{freed=true;});
      g.dispose();mesh.material.dispose();mesh.dispose();
      assert.ok(freed);
    }
  }
});

for (const low of [false,true]) test('all journal species keep their caught lengths and rig on tier low='+low,()=>{
  const near=new T.Group(),dock={x:-205,z1:-97,hw:1.6};
  const catches=[],released=[];
  const game=createFishing2({MATS:{},OUT:{},near,lakeY:20,dockY:21.3,dock,low,
    journal:{add:c=>{catches.push(c.id);return {};}}});
  game.player({x:-205,y:21.3,z:-96,yaw:0},{});
  for(const [id,[,cm]] of Object.entries(FISH_CM)){
    Object.assign(game.st,{mode:'land',catchR:{id,cm},t0:1});
    game.tick(1,.02);
    const fish=game.st.fish;
    assert.ok(fish.visible&&fish.isInstancedMesh);
    assert.equal(fish.name,'catch_'+id);
    assert.equal(fish.material.customProgramCacheKey().split('_').at(-3), String(low));
    assert.equal(fish.scale.x,showLen(cm));
    const texture=shader(fish).uniforms.swimBones.value;
    texture.addEventListener('dispose',()=>released.push(id));
    const data=texture.image.data, initial=data.slice();
    game.tick(1.22,.02);assert.notDeepEqual(data,initial);
    game.tick(2.3,.02);assert.ok(game.st.showCard);
    game.tick(5,.02);assert.ok(!fish.visible&&game.st.mode==='idle');
  }
  assert.deepEqual(catches,Object.keys(FISH_CM));game.dispose();
  assert.deepEqual(released,catches);
  assert.ok(!near.children.some(o=>o.name.startsWith('catch_')));
});

test('a single leader exits and reenters on a gravity arc at either 20 or 60 fps',()=>{
  for(const [kind,peak,scale,radius,phase,zone=0] of [
    ['fish',54,1.04,11,0],['dolphin',27.675,3.3,26,1.71],
    ['shark',132,6.1,31,3.42],['whale',89.4,20,52,5.13],
    ['orca',72,8.1,35,6.84],['shark_hammerhead',179,4.55,31,3.42,1],
    ['shark_tiger',146,5.45,31,3.42,2],['shark_blacktip',46,2.3,31,3.42,3],
  ])for(const fps of [20,60]){
    const scene=new T.Scene(),islands={isFree:()=>true},events=[],hits=[],span=radius*2.6+60;
    const focus={x:(phase+zone)*span,z:-phase*span};
    const update=seaLife(scene,islands,()=>0,'low',(...e)=>hits.push(e),null,null,(...e)=>events.push(e));
    const mesh=scene.getObjectByName('sea_'+kind);
    let high=0;
    for(let i=-fps*2;i<fps*2;i++){
      update(peak+i/fps,focus,true);
      const matrix=mesh.instanceMatrix.array;
      for(let j=1;j<mesh.count;j++)assert.ok(matrix[j*16+13]<0);
      if(matrix[13]>0) {
        high++;
        if(i)assert.equal(Math.sign(matrix[9]),-Math.sign(i));
        if(i===0)assert.ok(matrix[13]>.3);
      }
    }
    assert.ok(high>0&&high<1.4*fps,kind);
    assert.deepEqual(events.filter(e=>e[3]===scale).map(e=>e[5]),[false,true],kind);
    assert.equal(hits.filter(e=>e[2]===scale).length,1,kind);
    islands.harborZone={wildlifeLand:()=>true};
    update(peak,focus,true);assert.equal(mesh.count,0);
    update(peak,focus,false);assert.ok(scene.children.every(m=>!m.visible));
  }
});

test('neighboring cells vary sharks, whale pairs and family pods within their species limits',()=>{
  for(const tier of ['low','high','ultra']){
    const scene=new T.Scene(),update=seaLife(scene,{isFree:()=>true},()=>0,tier);
    const sharks=['sea_shark','sea_shark_hammerhead','sea_shark_tiger','sea_shark_blacktip'];
    const size=name=>scene.getObjectByName(name).count;
    for(let i=-4;i<=4;i++){
      const focus=(phase,radius)=>({x:(phase+i)*(radius*2.6+60),z:-phase*(radius*2.6+60)});
      update(1,focus(3.42,31),true);
      const primary=sharks[i&3];
      assert.ok(size(primary)>=1);
      for(const name of sharks)assert.ok(size(name)<= (name.endsWith('blacktip')?(tier==='ultra'?4:tier==='high'?2:1):1));
      assert.equal(sharks.filter(n=>size(n)>0).length,tier==='low'?1:2);
      update(2,focus(5.13,52),true);
      assert.equal(Number(size('sea_whale')>0),1-(i&1));assert.ok(size('sea_whale')<=(tier==='ultra'?2:1));
      assert.equal(size('sea_blueWhale'),i&1);
      update(3,focus(6.84,35),true);
      const [lo,hi]=tier==='low'?[2,3]:tier==='high'?[3,5]:[4,7];
      assert.ok(size('sea_orca')>=lo&&size('sea_orca')<=hi);
    }
  }
});

test('no two pods break the surface together over a long offshore run',()=>{
  const scene=new T.Scene(),update=seaLife(scene,{isFree:()=>true},()=>0,'high');
  const focus={x:0,z:0},view={submerged:true,camera:{x:0,y:-100,z:0}};
  const seen=new Set();
  for(let i=0;i<18000;i++){
    update(i/10,focus,true,view);
    let up=0;
    for(const mesh of scene.children){
      for(let j=0;j<mesh.count;j++){
        if(mesh.instanceMatrix.array[16*j+13]>0){up++;seen.add(mesh.name);}
      }
    }
    assert.ok(up<=1,'concurrent breaches at '+i/10);
  }
  assert.ok(seen.size>=4);
});

test('blue whale rolls near the surface and smoothly submerges without a full leap',()=>{
  const scene=new T.Scene(),events=[],islands={isFree:()=>true};
  const update=seaLife(scene,islands,()=>0,'high',null,null,null,(...e)=>events.push(e));
  const whale=scene.getObjectByName('sea_blueWhale');
  const span=52*2.6+60,focus={x:6.13*span,z:-5.13*span};
  let prior, peak=-Infinity;
  for(let frame=-200;frame<=200;frame++){
    update(114+frame/20,focus,true);
    assert.equal(whale.count,1);
    const y=whale.instanceMatrix.array[13];
    if(prior!==undefined)assert.ok(Math.abs(y-prior)<.3);
    if(Math.abs(frame)===200)assert.ok(y<-5);
    peak=Math.max(y,peak);prior=y;
  }
  assert.ok(peak>.1&&peak<.2);
  assert.deepEqual(events.filter(e=>e[3]===4).map(e=>e[5]),[false,true]);
  islands.harborZone={wildlifeLand:()=>true};
  update(114,focus,true);assert.equal(whale.count,0);
});

test('spray follows the same ocean triangles and reuses one bounded pool',()=>{
  const wave=(x,z,t)=>x*z+.5*t;
  const sample=waterSampler(wave,2);
  assert.equal(sample(.4,.6,2),1);
  assert.ok(Math.abs(sample(-.4,-.6,2)-1)<1e-7);
  for(const tier of ['low','high','ultra']){
    const scene=new T.Scene(),fx=breachSpray(scene,tier,()=>0,5);
    fx.tick(0,true);assert.equal(scene.children.length,0);
    for(let i=0;i<10;i++)fx.burst(0,0,.75,16,1+i*.01,true);
    fx.tick(1.3,true);
    const p=scene.getObjectByName('breach_spray'),g=p.geometry;
    assert.ok(p.visible && g.instanceCount>0 && g.instanceCount<=g.attributes.sprayCenter.count);
    assert.ok(g.attributes.sprayCenter.array.every(Number.isFinite));
    fx.tick(10,true);assert.ok(!p.visible);
    fx.burst(2,4,0,3.3,11,false);fx.tick(11.07,true);assert.ok(p.visible);
    fx.tick(11.08,false);assert.ok(!p.visible);assert.equal(scene.children.length,1);
  }
});

test('shipping wildlife creates no title meshes and at most one eligible rig per playable frame',()=>{
  for(const tier of ['low','high','ultra']){
    const scene=new T.Scene(), blocked={isFree:()=>false};
    const updateHidden=seaLife(scene,blocked,()=>0,tier,null,null,null,null,{defer:true,balanced:tier==='high'});
    updateHidden(0,{x:0,z:0},false);
    updateHidden(.1,{x:0,z:0},true);
    assert.equal(scene.children.length,0);
    const update=seaLife(scene,{isFree:()=>true},()=>0,tier,null,null,null,null,{defer:true,balanced:tier==='high'});
    assert.equal(scene.children.length,0);
    const animals=new Set();
    for(let c=0;c<9;c++){
      const focus={x:c*135,z:-c*23};
      for(let n=0;n<14;n++){
        const prev=scene.children.length;
        update(1+c*.30+n/60,focus,true);
        assert.ok(scene.children.length-prev<=1);
        scene.children.filter(o=>o.visible).forEach(o=>animals.add(o.name));
      }
    }
    assert.equal(animals.size,9);
    update(8,{x:0,z:0},false);
    assert.ok(scene.children.every(o=>!o.visible&&o.count===0));
  }
});

test('balanced swimming meshes retain form detail between Low and full rigs',()=>{
  const clock={value:0};
  for(const kind of ['fish','dolphin','shark','hammerhead','tiger','blacktip','whale','blueWhale','orca',...Object.keys(FISH_CM)]){
    const low=swimMesh(kind,true,1,clock), full=swimMesh(kind,false,1,clock), mid=swimMesh(kind,false,1,clock,{balanced:true});
    const tris=o=>o.geometry.index.count/3;
    assert.ok(tris(low)<tris(mid)&&tris(mid)<tris(full),kind);
    for(const o of [low,full,mid]){o.geometry.dispose();o.material.dispose();o.dispose();}
  }
});

test('only byte-identical generated marine programs share a per-tier/mode shader key',()=>{
 for(const low of [false,true]) for(const fresh of [false,true]) for(const landed of [false,true]){
  const owners=new Map();
  for(const kind of ['dolphin','whale','blueWhale','orca','shark','hammerhead','blacktip','tiger','fish','eel','leviathan']){
   const clock={value:0},mesh=swimMesh(kind,low,2,clock,{eyeDepth:fresh?{value:0}:null,landed}),mat=mesh.material,sh=shader(mesh),key=mat.customProgramCacheKey();
   const data={source:[sh.vertexShader,sh.fragmentShader],flags:[mat.side,mat.vertexColors,mat.forceSinglePass,mat.transparent,mat.depthWrite,mat.shininess,mat.specular.getHex()],attrs:Object.keys(mesh.geometry.attributes).sort()};
   if(owners.has(key)){const other=owners.get(key);assert.deepEqual(data,other.data,[low,fresh,landed,kind,other.kind].join('/'));assert.notEqual(sh.uniforms.swimBones.value,other.bones);}
   else owners.set(key,{data,kind,bones:sh.uniforms.swimBones.value});
   mesh.geometry.dispose();mat.dispose();mesh.dispose();
  }
  // The rebuilt great-white jaw is its own vertex program; the original
  // nonwhite program sharing remains unchanged.
  assert.equal(owners.size,low?6:7);
  assert.ok([...owners.values()].some(v=>v.kind==='shark'));
 }
});
