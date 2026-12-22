import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const T=await import('three');
const {canoeHipY,seatCanoeRider}=await import('../js/onfoot/canoeSeat.js');
function normal(obj, fallback=.8){
 let bone=null;obj.traverse(o=>{if(o.isBone&&o.name==='root')bone=o;});
 obj.updateWorldMatrix(true,true);
 return bone?obj.worldToLocal(bone.getWorldPosition(new T.Vector3())).y:fallback;
}
test('fresh parent transforms and the last matching root are sampled without walking accessory matrices',()=>{
 const world=new T.Group(), obj=new T.Group(), rig=new T.Group(), body=new T.Bone(), incumbent=new T.Bone();
 world.add(obj);obj.add(rig);rig.add(body,incumbent);body.name='root';incumbent.name='root';
 let visits=0;
 for(let i=0;i<70;i++){const group=new T.Group();const original=group.updateWorldMatrix;group.updateWorldMatrix=function(...a){visits++;return original.apply(this,a);};obj.add(group);}
 for(let i=0;i<36;i++){
  world.position.set(i*.6,2,i*3);
  world.rotation.y=i*.07;obj.position.set(.1*i,2+i,.3);obj.rotation.set(i*.02,.5,i*.012);obj.scale.set(1.31,.91,1.23);
  incumbent.position.set(.33,i*.03,-.2);rig.position.set(-.10,.72,.20);
  // Evaluate the candidate first, with stale matrices from the preceding loop.
  visits=0;const h=canoeHipY(obj);assert.equal(visits,0);assert.equal(h,normal(obj));assert.equal(visits,70);
 }
 const before=canoeHipY(obj);
 const replacement=new T.Bone();replacement.name='root';replacement.position.y=4.1;
 incumbent.removeFromParent();rig.add(replacement);
 assert.notEqual(canoeHipY(obj),before);assert.equal(canoeHipY(obj),normal(obj));
});
test('full bench placement preserves pose, slopes and distinct bone-less fallback',()=>{
 const p=new T.Group(),boat=new T.Group(),parent=new T.Group();parent.add(p,boat);
 boat.position.set(-4,12,9);boat.rotation.set(.7,-.3,.12);p.scale.setScalar(1.2);p.position.set(-2,10,-2);
 let updates=0;
 const a={object:p,update(dt,speed,pose){assert.deepEqual([dt,speed,pose],[.01,0,'canoe']);updates++;}};
 for(const useBone of [false,true]){
   let b;
   if(useBone){b=new T.Bone();b.name='root';p.add(b);b.position.set(0,.8,0);}
   p.visible=false;
   const h=normal(p),q=new T.Vector3(0,.425-h*p.scale.y,-1.60);
   boat.updateWorldMatrix(true,false);q.applyMatrix4(boat.matrixWorld);
   seatCanoeRider(a,boat,-1.6,.01);
   assert.deepEqual(p.position.toArray(),q.toArray());assert.deepEqual(p.quaternion.toArray(),boat.quaternion.toArray());
   assert.ok(p.visible&&p.userData.canoeSeat);
   if(useBone)b.removeFromParent();
 }
 assert.equal(updates,2);
 assert.equal(canoeHipY(p),null);
});
