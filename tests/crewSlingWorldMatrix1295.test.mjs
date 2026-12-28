import './helpers/threeRegister.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { syncCarry } from '../js/carryWeapons.js';
import { decodeWeaponLook,setObjLook } from '../js/onfoot/weaponLook.js';

function fixture(){
 const scene=new T.Scene(), actor=new T.Group(), rig=new T.Group();
 scene.add(actor);actor.add(rig);
 const root=new T.Bone(),spine=new T.Bone(),arm=new T.Bone();
 root.name='root';spine.name='spine';arm.name='upperarmL';
 spine.position.y=.65;arm.position.set(.12,.15,0);root.add(spine);spine.add(arm);rig.add(root);
 // A real skinned body with independently articulated limb vertices.
 const g=new T.BoxGeometry(.42,1.4,.24,3,10,2).translate(0,.7,0);
 const P=g.attributes.position,ind=new Uint16Array(P.count*4),w=new Float32Array(P.count*4);
 for(let i=0;i<P.count;i++){ind[i*4]=P.getY(i)>.65&&P.getY(i)<.95?2:0;w[i*4]=1;}
 g.setAttribute('skinIndex',new T.BufferAttribute(ind,4));g.setAttribute('skinWeight',new T.BufferAttribute(w,4));g.computeBoundingBox();
 const mesh=new T.SkinnedMesh(g,new T.MeshBasicMaterial());rig.add(mesh);
 scene.updateMatrixWorld(true);mesh.bind(new T.Skeleton([root,spine,arm]));
 const p={v5:true,scene:rig,lod:'hi',footSpeed:0,footState:'idle',addPost(name,fn){this.post=fn;}};
 setObjLook(actor,decodeWeaponLook(511));
 syncCarry(p,{carryCrew:1,carryMusket:'relic_navy'},mesh);
 function refit(){p.carry.t=0;p.carry.sig=null;p.post.call(p,1/60);return p.carry;}
 return {actor,scene,mesh,p,refit};
}
test('crew sling fit remains in the same spine frame after unrendered movement and rotation',()=>{
 const a=fixture();const first=a.refit();
 const ref=[...first.musket.position.toArray(),...first.musket.quaternion.toArray(),first.zMin], geometry=first.musket.geometry;
 for(const [x,z,yaw] of [[1,-.4,Math.PI],[1,-5,Math.PI],[-8,-17,.3],[100,125,2.1],[0,0,0]]){
   a.scene.updateMatrixWorld(true); // last rendered frame
   a.actor.position.set(x,.1,z);a.actor.rotation.y=yaw; // next frame before any render or whole-scene update
   const fitted=a.refit(),got=[...fitted.musket.position.toArray(),...fitted.musket.quaternion.toArray(),fitted.zMin];
   for(let i=0;i<ref.length;i++) assert.ok(Math.abs(ref[i]-got[i])<1e-6,'crew local mount diverged '+JSON.stringify({x,z,yaw,ref,got}));
   assert.equal(fitted.musket.geometry,geometry);assert.ok(fitted.musket.visible);
 }
});
