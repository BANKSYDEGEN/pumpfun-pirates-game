import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import * as T from '../vendor/three-0.165.0/build/three.module.min.js';
register('./helpers/threeLoader.mjs',import.meta.url);
const {createDigVisual,DIG_IMPACTS,DIG_MOTION_END,sampleDigMotion}=await import('../js/dock/digVisual.js');
function fixture(low){
 const parent=new T.Group(), object=new T.Group();parent.add(object);
 const fig=new T.Group();fig.name='pirate-v4';object.add(fig);
 const root=new T.Group(),scene=new T.Group();root.add(scene);fig.add(root);
 const b=(p,name,x,y,z)=>{const n=new T.Bone();n.name=name;n.position.set(x,y,z);p.add(n);return n;};
 const pelvis=b(scene,'root',0,0,0),sp=b(pelvis,'spine',0,.65,0);
 b(sp,'head',0,.4,0);
 for(const [side,s] of [['L',1],['R',-1]]){
   b(b(sp,'upperarm'+side,s*.19,.34,0),'forearm'+side,s*.23,0,0);
   b(b(pelvis,'thigh'+side,s*.12,.45,0),'shin'+side,0,-.22,0);
 }
 const carried={visible:true};
 const p={root,scene,posts:[],carry:{sword:carried},addPost(key,fn,order){this.posts.push({key,fn,order});}};
 fig.userData.v4=p;
 const w={active:true,x:0,y:0,z:0,yaw:0,speed:0,body:{}};
 const vis=createDigVisual({parent,pirate:{object},ground:()=>0,low});
 const t=(time,can=true)=>{vis.tick(time,w,can);for(const x of p.posts)x.fn.call(p);};
 return {vis,parent,p,w,t,carried,object};
}
test('two impacts occur on the existing 2.2s reveal timeline without extra-time or idle objects',()=>{
 assert.ok(DIG_MOTION_END<2.2);
 for(const t of DIG_IMPACTS){
  assert.ok(Math.abs(sampleDigMotion(t)[1])<1e-6);
  assert.ok(sampleDigMotion(t-.13)[1]>.09);
 }
 const {vis,parent,t,p,carried,object}=fixture(true);
 assert.equal(parent.getObjectByName('local_dig_shovel'),undefined);
 assert.equal(vis.start({kind:'cave',x:0,z:.8},0),false);
 assert.equal(vis.start({kind:'dig',x:0,z:.8},0),true);
 t(.20);const tool=parent.getObjectByName('local_dig_shovel'), dust=parent.getObjectByName('local_dig_sand');
 assert.ok(tool.visible);assert.equal(carried.visible,false);
 t(.4);t(.42);assert.ok(dust.visible&&dust.count===9);
 t(1.03);t(1.07);assert.ok(dust.visible);
 t(2.2);assert.ok(!tool.visible&&!dust.visible&&p.posts.length===0&&carried.visible);
 assert.deepEqual(object.position.toArray(),[0,0,0]);
});
test('walking, jump, leaving land, conflicting pose and swizzling the active body clear every temporary object',()=>{
 for(const which of ['walk','jump','leave','conflict','swap']){
  const {vis,parent,p,w,t,carried,object}=fixture(false);
  vis.start({kind:'dig',x:.2,z:.9},1);t(1.18);t(1.41);t(1.44);
  assert.ok(parent.getObjectByName('local_dig_sand').visible);
  if(which==='walk')w.speed=1;if(which==='jump')w.body.air=true;if(which==='leave')w.active=false;
  if(which==='swap')object.children[0].userData.v4=null;
  t(1.46,which!=='conflict');
  assert.ok(p.posts.length===0&&carried.visible&&p.root.quaternion.w===1);
  assert.equal(parent.getObjectByName('local_dig_sand').visible,false);
  assert.ok(!parent.getObjectByName('local_dig_shovel').visible);
 }
});
