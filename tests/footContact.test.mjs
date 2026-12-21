import test from 'node:test';
import assert from 'node:assert/strict';
import {contactShift,wantsContact,makeGroundContact} from '../js/onfoot/groundContact.js';
import * as T from 'three';
const active={active:true,air:false,swim:false,wade:0,pose:null,speed:4.2,body:{off:0}};
test('contact visual correction is limited both upwards/downwards, with a neutral zone',()=>{
 assert.equal(contactShift(-.22),.095);assert.equal(contactShift(.22),-.055);
 assert.equal(contactShift(.002),0);assert.equal(contactShift(Infinity),0);
 assert.ok(Math.abs(contactShift(-.04)-.033)<1e-12);
});
test('does not plant airborne, wet, special actions or steep step visual body easing',()=>{
 assert.equal(wantsContact(active),true);
 for(const flags of [{air:true},{swim:true},{wade:.02},{pose:'hop'},{rest:true},{ride:1},{camHook:true},{speed:9.6},{active:false},{body:{off:.06}},{body:{climb:1}}])
  assert.equal(wantsContact({...active,...flags}),false);
});
function sampleRig(){
 const parent=new T.Group(), root=new T.Group();parent.add(root);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-.2,-.05,-.1,.2,-.05,-.1,.2,-.05,.12],3));
 const bone=new T.Bone(), boneRoot=new T.Group();root.add(boneRoot);boneRoot.add(bone);
 g.setAttribute('skinIndex',new T.Uint16BufferAttribute(new Uint16Array(12),4));g.setAttribute('skinWeight',new T.Float32BufferAttribute([1,0,0,0,1,0,0,0,1,0,0,0],4));g.setIndex([0,1,2]);
 const m=new T.SkinnedMesh(g,new T.MeshBasicMaterial());root.add(m);m.bind(new T.Skeleton([bone]));return {v7:true,clip:'walk',root,atlasMeshes:[m]};
}
test('pose only lifts the inner model on a dry floor and restores it after a jump',()=>{
 const p=sampleRig(), c=makeGroundContact();const w={...active,x:0,y:0,z:0};
 const ledges=[],world={ground:()=>0,layer:y=>ledges.push(y)};
 c.sample(world,w);for(let i=0;i<45;i++)c.update.call(p,1/60);
 assert.ok(Math.abs(p.root.position.y-.043)<1e-5);
 assert.equal(w.y,0);assert.equal(p.root.parent.position.y,0);
 assert.equal(ledges.at(-1),null);
 c.sample(world,{...w,air:true});assert.equal(p.root.position.y,0);
});
test('no extrapolation across a discontinuous or mismatched deck layer',()=>{
 const p=sampleRig(), c=makeGroundContact();
 const world={ground:(x)=>x>0?.22:0};
 c.sample(world,{...active,x:0,y:0,z:0});c.update.call(p,.1);
 assert.equal(p.root.position.y,0);
});
test('rejecting a floor seam releases the previous offset at a bounded speed',()=>{
 const p=sampleRig(),c=makeGroundContact(), world={ground:()=>0},w={...active,x:0,y:0,z:0};
 c.sample(world,w);for(let i=0;i<45;i++)c.update.call(p,1/60);
 const start=p.root.position.y;
 world.ground=(x)=>x>.2?.4:0;c.update.call(p,1/60);
 const next=p.root.position.y;
 assert.ok(next<start&&next>0&&start-next<=.95/60+1e-7);
});
test('indexed contact probes retain original first-vertex ties and never update the renderer palette',()=>{
 const a=sampleRig(),b=sampleRig(),ca=makeGroundContact(),cb=makeGroundContact(),w={...active,x:0,y:0,z:0};
 const g=b.atlasMeshes[0].geometry;
 g.setIndex(Array.from({length:60},()=>[0,1,2]).flat());
 let redundant=0;const sk=b.atlasMeshes[0].skeleton,old=sk.update.bind(sk);
 sk.update=()=>{redundant++;old();};
 const world={ground:(x,z)=>x*.08+z*.06};
 for(let i=0;i<100;i++){
  const ang=Math.sin(i*.17)*.3;
  a.atlasMeshes[0].skeleton.bones[0].rotation.z=ang;
  b.atlasMeshes[0].skeleton.bones[0].rotation.z=ang;
  ca.sample(world,w);cb.sample(world,w);ca.update.call(a,1/60);cb.update.call(b,1/60);
  assert.equal(a.root.position.y,b.root.position.y);
 }
 assert.equal(redundant,0);
});
