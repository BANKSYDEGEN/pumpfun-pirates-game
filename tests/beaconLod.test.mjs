import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
const {Vector3,Raycaster}=await import('three');
const {buildLighthouse,tickLighthouse,triggerLighthouseHit,BEACON_BODY_RANGE}=await import('../js/lighthouseKit.js');
const {lighthouseWalk}=await import('../js/dock/lighthouseClimb.js');
const {gfxFlags}=await import('../js/phoneMode.js');
const specs=[{climbable:true,style:'bands',height:20,base:'none',yaw:.371},
  {sandWalk:{entryY:-.49},style:'stone',height:14,base:'apron',yaw:-1.27,baseR:4.6}];
const triangles=o=>o.geometry.index.count/3;
const visibleBody=root=>['lh_body','lh_mid','lh_horizon'].filter(n=>root.getObjectByName(n)?.visible);
for(const low of [true,false])test((low?'Low':'High')+' keeps exact real stair surface, compact mid and stable horizon LOD',()=>{
  const before=gfxFlags.lodBias;gfxFlags.lodBias=1;
  try{for(const spec of specs){
    const g=buildLighthouse({...spec,low});g.updateMatrixWorld(true);
    const body=g.getObjectByName('lh_body'),mid=g.getObjectByName('lh_mid'),far=g.getObjectByName('lh_horizon'),lens=g.getObjectByName('lh_lens'),beam=g.getObjectByName('lh_beam');
    assert.ok(triangles(mid)<triangles(body));
    assert.ok(triangles(mid)<5800);
    assert.ok(triangles(far)<1300);
    assert.equal(mid.castShadow,false);assert.equal(far.castShadow,false);
    const walk=lighthouseWalk(g),steps=g.userData.gallery.steps;
    const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,2.15);
    for(let i=0;i<steps;i++){
      const p=walk.point((i+.5)/steps);
      ray.ray.origin.set(p.x,p.y+1.85,p.z);
      const hit=ray.intersectObject(mid,false)[0];
      assert.ok(hit&&Math.abs(hit.point.y-walk.surface(p.x,p.z,p.y).y)<.025,'mid tread '+i);
    }
    const {near:nearR,far:farR}=BEACON_BODY_RANGE[low?'low':'high'];
    const at=(d,h=3)=>tickLighthouse(g,d,new Vector3(d,h,0),.7);
    at(nearR+5);assert.deepEqual(visibleBody(g),['lh_mid']);
    for(const x of [nearR+3,nearR-2,nearR,nearR+2]){at(x);assert.deepEqual(visibleBody(g),['lh_mid']);}
    at(nearR-5);assert.deepEqual(visibleBody(g),['lh_body']);
    at(farR+7);assert.deepEqual(visibleBody(g),['lh_horizon']);
    for(const x of [farR+3,farR-3,farR]){at(x);assert.deepEqual(visibleBody(g),['lh_horizon']);}
    at(farR-7);assert.deepEqual(visibleBody(g),['lh_mid']);
    at(500);assert.ok(triangles(lens)<128);assert.equal(triangles(beam),96);assert.equal(beam.material.uniforms.uFine.value,0);
    assert.equal(beam.frustumCulled,true);
    assert.ok(triggerLighthouseHit(g));at(500);
    assert.ok(beam.material.uniforms.uOp.value>.54);
    // A pirate on the tall gallery must get the near view, not the mid
    // selected by distance to the tower's ground-level origin.
    at(4,g.userData.lensY);assert.deepEqual(visibleBody(g),['lh_body']);
    assert.ok(triangles(lens)>900);assert.equal(g.getObjectByName('lh_glass')?.visible??false,!low);
    assert.ok(triangles(beam)>96);assert.equal(beam.material.uniforms.uFine.value,1);
  }}finally{gfxFlags.lodBias=before;}
});
test('offshore clone has a cheap close mesh and independent distance selection',()=>{
  const g=buildLighthouse({style:'bands',height:19,base:'rock',baseR:8,hut:true});
  const copy=g.clone(true);g.updateMatrixWorld(true);copy.updateMatrixWorld(true);
  assert.equal(g.getObjectByName('lh_body').castShadow,false);
  tickLighthouse(g,1,new Vector3(10,3,0),0);
  tickLighthouse(copy,2,new Vector3(500,3,0),0);
  assert.deepEqual(visibleBody(g),['lh_body']);assert.deepEqual(visibleBody(copy),['lh_horizon']);
  assert.ok(g.getObjectByName('lh_lens').geometry.index.count>copy.getObjectByName('lh_lens').geometry.index.count);
});
