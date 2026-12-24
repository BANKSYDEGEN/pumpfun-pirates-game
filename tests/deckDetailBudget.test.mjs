import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {attachNativeCrew, nativeCrewDiagnostics} from '../js/crewNativeV7.js';
import {PirateGLB} from '../js/pirateGLB.js';

function setup(t,low,load=()=>new Promise(()=>{})) {
  const idle=[],loads=[],list=[];
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(65,1,.1,300);
  camera.updateMatrixWorld();
  const renderer={info:{render:{frame:0}}};
  function frame(){
    scene.updateMatrixWorld();
    renderer.info.render.frame++;
    scene.onBeforeRender(renderer,scene,camera);
  }
  t.mock.method(PirateGLB,'create',opt=>{loads.push(opt);return load(opt);});
  const originals=[globalThis.document,globalThis.requestIdleCallback];
  globalThis.document={hidden:false};
  globalThis.requestIdleCallback=fn=>idle.push(fn);
  function add(z,idx=0){
    const mesh=new T.Mesh(new T.BufferGeometry(),new T.ShaderMaterial({uniforms:{uNativeCrew:{value:0}}}));
    const lod=new T.LOD();lod.addLevel(mesh,0);lod.addLevel(new T.Object3D(),80);
    const seat={v:idx,info:[0,1,0,0],o:[0,0,0]};
    const state=attachNativeCrew(lod,mesh,[seat],low);list.push(state);
    lod.position.z=z;
    scene.add(lod);
    // Simulate the first merged draw, which registers this scene for near LOD selection.
    mesh.onBeforeRender(renderer,scene,camera);
    return state;
  }
  t.after(()=>{
    for(const s of list)if(!s.disposed)s.group.userData.dispose();
    [globalThis.document,globalThis.requestIdleCallback]=originals;
    assert.equal(nativeCrewDiagnostics().states.length,0);
  });
  return {add,frame,loads,idle,drain:()=>idle.splice(0).forEach(f=>f())};
}

test('14 decks request no native rig before the first draw and only one near rig on Low',async t=>{
  const h=setup(t,true);
  const decks=Array.from({length:14},(_,i)=>h.add(-3-i));
  for(const s of decks){
    await s.setGear({hat:'tricorn'});
    await s.setGear({hat:'none',outfit:'shirt'});
  }
  assert.equal(h.loads.length,0);
  assert.equal(h.idle.length,0);
  h.frame();h.frame();
  assert.equal(h.idle.length,1);
  assert.deepEqual(decks.filter(s=>s.wanted),[decks[0]]);
  h.drain();
  assert.equal(h.loads.length,1);
  assert.equal(h.loads[0].lod,'lo');
  for(const s of decks)assert.equal(s.mesh.visible,true);
  assert.equal(decks.filter(s=>s.pending).length,1);
  assert.equal(decks[0].gear.hat,'none');
  h.frame();h.drain();assert.equal(h.loads.length,1);
});

test('High selects two nearest visible decks, staggers starts, cancels hidden and stale work',t=>{
  const h=setup(t,false),far=h.add(-55),first=h.add(-3),second=h.add(-8),third=h.add(-11);
  h.frame();
  assert.equal(h.idle.length,1);
  assert.ok(first.wanted && second.wanted && !third.wanted && !far.wanted);
  first.lod.removeFromParent();
  h.drain();
  assert.equal(h.loads.length,0);
  h.frame();
  second.group.userData.dispose();
  h.drain();assert.equal(h.loads.length,0);
  h.frame();
  third.lod.visible=false; h.drain();
  assert.equal(h.loads.length,0);
  third.lod.visible=true;
  h.frame(); h.drain();
  assert.equal(h.loads.length,1);
  assert.equal(h.loads[0].lod,'hi');
  const original=third.ticket;
  third.setGear({hat:'none'});
  assert.ok(third.ticket>original);
  assert.equal(third.group.visible,false);
  assert.equal(third.mesh.visible,true);
});

test('a completed crew replaces the merged draw only when visible, and retains live roster ownership',async t=>{
  const load=async()=>{
    const root=new T.Group(), head=new T.Bone(),geo=new T.BoxGeometry(1,2,1);
    head.name='head';
    const count=geo.attributes.position.count;
    geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(new Uint16Array(count*4),4));
    geo.setAttribute('skinWeight',new T.Float32BufferAttribute(Array.from({length:count*4},(_,i)=>+(i%4===0)),4));
    const body=new T.SkinnedMesh(geo,new T.MeshBasicMaterial());
    root.add(body);body.add(head);body.bind(new T.Skeleton([head]));
    return {v7:true,root,copyStandingBounds(out){return out.setFromObject(root);},clips:{idle:new T.AnimationClip('idle',1,[])},_faceTick(){}};
  };
  const h=setup(t,true,load), s=h.add(-4,25);
  s.lod.userData.pfpLocalShip=true;
  const g=s.mesh.geometry=new T.BoxGeometry(1,2,1);
  g.setAttribute('aPart',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count),1));
  const u=s.mesh.material.uniforms;
  for(const k of ['uT','uGap','uFireP','uFireS','uHit'])u[k]={value:0};
  await s.setGear({hat:'none'},{test:'loaded-crew'});
  h.frame();h.drain();
  assert.ok(s.mesh.visible&&!s.group.visible);
  await new Promise(r=>setImmediate(r));
  assert.equal(s.error,null);
  assert.ok(s.ready&&!s.pending);
  h.frame();
  assert.ok(s.owned&&s.group.visible&&!s.mesh.visible);
  assert.equal(u.uNativeCrew.value,1);
  assert.equal(s.batches[0].actors.length,1);
  const palette=s.batches[0].palette;
  s.lod.position.z=-60;
  h.frame();
  assert.ok(s.mesh.visible&&!s.group.visible);
  assert.equal(u.uNativeCrew.value,0);
  s.lod.position.z=-3;h.frame();
  assert.equal(s.batches[0].palette,palette);
  assert.ok(s.group.visible);
  assert.equal(h.loads.length,1);
  let released=0;
  palette.addEventListener('dispose',()=>released++);
  s.group.userData.dispose();
  assert.equal(released,1);
});
