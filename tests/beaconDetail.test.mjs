import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import './helpers/threeRegister.mjs';
const {Vector3,Raycaster}=await import('three');
const {buildLighthouse,tickLighthouse,triggerLighthouseHit}=await import('../js/lighthouseKit.js');
const {lighthouseWalk}=await import('../js/dock/lighthouseClimb.js');
const {gfxFlags}=await import('../js/phoneMode.js');
const opts=[
  {climbable:true,style:'bands',height:20,base:'none',yaw:.371},
  {sandWalk:{entryY:-.49},style:'stone',height:14,base:'apron',yaw:-1.27,baseR:4.6}
];

for(const tier of ['compact','high','ultra'])test(tier+' keeps both spirals, the horizon silhouette and the working optic',()=>{
  const low=tier==='compact';
  gfxFlags.ultra=tier==='ultra';
  for(const spec of opts){
    const g=buildLighthouse({...spec,low});
    g.updateMatrixWorld(true);
    const walk=lighthouseWalk(g),d=g.userData.gallery;
    const detail=g.getObjectByName('lh_body'),far=g.getObjectByName('lh_horizon');
    const rotor=g.getObjectByName('lh_rot'), lens=g.getObjectByName('lh_lens');
    assert.equal(d.steps,spec.climbable?96:75);
    assert.equal(d.turns,2);
    assert.equal(g.userData.lensY,d.floor+1.85);
    assert.ok(g.userData.top>g.userData.lensY+2);
    const tris=o=>o.geometry.index.count/3;
    assert.ok(tris(detail)<(low?8400:29000));
    assert.ok(tris(far)<1300);
    console.log({tier,height:spec.height,body:tris(detail),proxy:tris(far),lens:tris(lens)});
    for(const mesh of [detail,far,lens]){
      for(const a of Object.values(mesh.geometry.attributes)) assert.ok(a.array.every(Number.isFinite));
      assert.ok(mesh.geometry.index.array.every(i=>i<mesh.geometry.attributes.position.count));
    }
    const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,2.15);
    for(let i=0;i<d.steps;i++){
      const p=walk.point((i+.5)/d.steps),floor=walk.surface(p.x,p.z,p.y);
      ray.ray.origin.set(p.x,p.y+1.85,p.z);
      const hit=ray.intersectObject(detail,false)[0];
      assert.ok(hit && Math.abs(hit.point.y-floor.y)<.025,'physical tread '+i);
    }
    const fromSea=new Vector3(500,3,21),onDeck=new Vector3(walk.top.x,walk.top.y+1.5,walk.top.z);
    tickLighthouse(g,1,fromSea,0);
    assert.equal(far.visible,true);assert.equal(detail.visible,false);assert.ok(tris(lens)<128);
    const angle=rotor.rotation.y;
    tickLighthouse(g,2,onDeck,.6);
    assert.equal(far.visible,false);assert.equal(detail.visible,true);assert.ok(tris(lens)>900);
    assert.notEqual(angle,rotor.rotation.y);
    assert.ok(walk.deck(walk.top.x,walk.top.z,walk.top.y));
    assert.equal(g.children.filter(o=>o.isPointLight).length,0);
  }
  gfxFlags.ultra=false;
});

test('hitting a cloned offshore beacon leaves the original weather, glow and other ships untouched',()=>{
  const parent=buildLighthouse({style:'bands',height:19,base:'rock',baseR:8,hut:true});
  const copy=parent.clone(true),cam=new Vector3(5,3,11);
  assert.equal(lighthouseWalk(parent),null);
  assert.ok(parent.getObjectByName('lh_body').geometry.attributes.position.array.every(Number.isFinite));
  const beam=g=>g.getObjectByName('lh_beam').material.uniforms;
  tickLighthouse(parent,1,cam,0);
  const before=beam(parent).uOp.value;
  assert.ok(triggerLighthouseHit(copy));
  tickLighthouse(copy,2,cam,.88);
  assert.notEqual(beam(copy),beam(parent));
  assert.ok(beam(copy).uOp.value>.54);assert.equal(before,beam(parent).uOp.value);
  copy.userData.hitUntil=0;tickLighthouse(copy,3,cam,1);
  assert.ok(Math.abs(beam(copy).uOp.value-.34)<1e-5);
  assert.equal(beam(parent).uOp.value,before);
});

test('the four new renderer modules load through the actual static boot graph and are cached offline',async()=>{
  // Optional preload link hints are not required for the static imports
  // and the existing production HTML is intentionally untouched.
  const {lists}=await import('../tools/perf/gen_preload.mjs');
  const boot=lists().boot;
  const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
  for(const name of ['beaconArchitecture','beaconStairs','beaconSurface','beaconOptics']){
    const path='js/'+name+'.js';
    assert.equal(boot.filter(f=>f===path).length,1,path);
    assert.equal(sw.split('./'+path).length,2,path);
  }
});
