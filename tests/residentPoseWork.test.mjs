import './helpers/threeRegister.mjs';
import {test} from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import * as T from 'three';
import {installActivity} from '../js/island/harborLife.js';
import {rig,arm,eul} from '../js/onfoot/swimPose.js';
// Matched reference: the old code called the full root update before the
// precise hand chains. Use the existing native artist rig, no placeholder bones.
function nativeRig(sex,lod){
 const data=readFileSync(new URL('../assets/pirates/pirate_'+sex+'_v7_'+lod+'.glb',import.meta.url));
 const gl=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)));
 const ns=gl.nodes.map(n=>{const b=new T.Bone();b.name=n.name.replaceAll('.','');if(n.translation)b.position.fromArray(n.translation);if(n.rotation)b.quaternion.fromArray(n.rotation);if(n.scale)b.scale.fromArray(n.scale);return b;});
 for(const [i,n] of gl.nodes.entries())for(const c of n.children||[])ns[i].add(ns[c]);
 const scene=new T.Group();for(const n of gl.scenes[0].nodes)scene.add(ns[n]);
 const root=new T.Group();root.scale.setScalar(1.3);root.add(scene);
 const fig=new T.Group();fig.add(root);
 const stage=new T.Scene();stage.add(fig);
 const p={root,scene,posts:{},addPost(k,f){this.posts[k]=f;}};
 const r=rig(p);assert.ok(r);
 return {root,fig,stage,p,r};
}
function props(fig){
 const root=new T.Group(),rod=new T.Group(),mug=new T.Group(),box=new T.Group();
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(6),3));
 const cord=new T.Line(g,new T.LineBasicMaterial());root.add(rod,mug,box,cord);fig.add(root);
 return {root,rod,mug,box,cord};
}
// Reference implements the same pose math as v1112, including its
// otherwise-unnecessary per-frame descendant traversal.
function original(p,fig,a,props){
 const {B,R,dir}=rig(p),S=Object.fromEntries(['upperarm.R','forearm.R','upperarm.L','forearm.L','head'].map(k=>[k,new T.Quaternion()]));
 const hand=new T.Vector3(),right=new T.Vector3(),left=new T.Vector3(),tip=new T.Vector3();let elapsed=0,last='';
 const handPoint=(side,into)=>{const b=B['forearm.'+side],s=side==='R'?-1:1;into.set(s*b.position.length()*.88,0,0);b.localToWorld(into);fig.worldToLocal(into);return into;};
 return (dt)=>{
  if(!fig.visible)return;elapsed+=Math.min(.1,dt);const mode=a.action;const changed=mode!==last;if(changed){last=mode;elapsed=0;}
  const fish=mode==='fish',drink=mode==='drink',carry=mode==='carry',shop=mode==='shop';
  props.root.visible=fish||drink||carry;props.rod.visible=props.cord.visible=fish;props.mug.visible=drink;props.box.visible=carry;
  if(!(fish||drink||carry||shop))return;
  if(fish){const pull=Math.max(0,Math.sin(elapsed*1.2))**7;arm(S,R,dir,'R',.38,-.36+.22*pull,.85,.74+.58*pull);arm(S,R,dir,'L',.4,-.52,.75,.54);}
  else if(drink){const sip=Math.max(0,Math.sin(elapsed*.58))**8;arm(S,R,dir,'R',.36,-.64+.67*sip,.53,.84+.91*sip);eul(S,R,'head',-.11*sip,0,0);B.head.quaternion.slerp(S.head,.8);}
  else if(carry){arm(S,R,dir,'R',.34,-.43,.8,1.22);arm(S,R,dir,'L',.34,-.43,.8,1.22);}
  else {const g=Math.max(0,Math.sin(elapsed*.8))**3;arm(S,R,dir,'R',.6,-.74+.28*g,.22+.6*g,.4+.8*g);eul(S,R,'head',.13+.08*Math.sin(elapsed*.9),.24*Math.sin(elapsed*.48),0);B.head.quaternion.slerp(S.head,.72);}
  const bones=fish||carry?['upperarm.R','forearm.R','upperarm.L','forearm.L']:['upperarm.R','forearm.R'];for(const k of bones)B[k].quaternion.slerp(S[k],.86);
  p.root.updateMatrixWorld(true);handPoint('R',right);
  if(fish){props.rod.position.copy(right);props.rod.rotation.x=.95+.12*Math.sin(elapsed*1.1);props.rod.updateMatrix();tip.set(0,1.83,0).applyMatrix4(props.rod.matrix);const a=props.cord.geometry.attributes.position;a.setXYZ(0,tip.x,tip.y,tip.z);a.setXYZ(1,tip.x,-1.5,tip.z+3.4);a.needsUpdate=true;}
  else if(drink)props.mug.position.copy(right);
  else if(carry){handPoint('L',left);props.box.position.copy(hand.copy(right).add(left).multiplyScalar(.5));props.box.position.z+=.08;}
 };
}
function fixture(sex,lod,baseline){
 const f=nativeRig(sex,lod),s={action:'idle'},pr=props(f.fig);
 if(baseline)f.step=original(f.p,f.fig,s,pr);
 else {installActivity(f.p,f.fig,s,pr);f.step=f.p.posts.harborResident;}
 return {...f,s,pr};
}
const count=(f,first=0,last=360)=>{
 const modes=['shop','fish','carry','drink','walk','idle'];let n=0;
 const orig=T.Matrix4.prototype.multiplyMatrices;
 T.Matrix4.prototype.multiplyMatrices=function(a,b){n++;return orig.call(this,a,b);};
 const start=performance.now(),states=[];
 try{for(let i=first;i<last;i++){
  f.s.action=modes[Math.floor(i/60)%modes.length];
  f.fig.position.set(i*.07,2+Math.cos(i/14),-3);f.fig.rotation.y=i/45;
  f.root.position.y=Math.sin(i/31)*.02;
  f.r.B.spine.rotation.y=Math.cos(i/9)*.12;
  f.step(1/60);
  // After the renderer's ordinary world update every prop/bone transform
  // (including hidden art) must match exactly.
  f.stage.updateMatrixWorld();
  const pose=Object.values(f.r.B).flatMap(b=>b.quaternion.toArray());
  const art=[f.pr.rod,f.pr.mug,f.pr.box,f.pr.cord].flatMap(o=>[o.visible,...o.matrixWorld.elements]);
  states.push([...pose,...art,...f.pr.cord.geometry.attributes.position.array]);
 }}finally{T.Matrix4.prototype.multiplyMatrices=orig;}
 return {n,states,elapsed:performance.now()-start};
};
for(const sex of ['male','female'])for(const lod of ['hi','lo'])test('native resident pose and prop parity '+sex+' '+lod,t=>{
 const a=fixture(sex,lod,true),b=fixture(sex,lod,false);
 const before=count(a),after=count(b);
 assert.deepEqual(after.states,before.states);
 assert.ok(after.n<before.n*.9);
 t.diagnostic(JSON.stringify({sex,lod,frames:360,before:before.n,after:after.n,beforeMs:before.elapsed,afterMs:after.elapsed}));
});

const {attachBlade}=await import('../js/onfoot/shoreCrewBlade.js');
const {DUEL}=await import('../js/npc/encounter.js');
for(const sex of ['male','female'])test('native neutral pirate cutlass visual is unchanged during retaliation '+sex,t=>{
 const a=nativeRig(sex,'lo'),b=nativeRig(sex,'lo');
 function setup(f,baseline){
  const actor={anger:1,down:0,wind:0,cool:0,flinch:0};
  attachBlade(actor,f.p,f.fig,new T.MeshBasicMaterial());
  let n=0;const orig=T.Matrix4.prototype.multiplyMatrices;
  T.Matrix4.prototype.multiplyMatrices=function(a,b){n++;return orig.call(this,a,b);};
  const rows=[];
  try{for(let i=0;i<240;i++){
   actor.wind=i%120<40?DUEL.wind*(1-i%120/40):0;
   actor.cool=i%120>=40?DUEL.reload*(1-(i%120-40)/80):0;
   actor.flinch=i%20===0?.2:0;
   actor.down=i===185?1:0;actor.anger=i===185?0:1;
   f.fig.position.set(i/18,2,-3);f.fig.rotation.y=i/29;
   f.p.posts.duel();
   // Reference maintained the redundant matrices before obtaining the same
   // world/local grip; total transforms are identical after the render.
   if(baseline&&actor.blade.visible)f.root.updateMatrixWorld(true);
   f.stage.updateMatrixWorld();
   rows.push([actor.blade.visible,...actor.blade.matrixWorld.elements,...Object.values(f.r.B).flatMap(b=>b.quaternion.toArray())]);
  }}finally{T.Matrix4.prototype.multiplyMatrices=orig;}
  return {rows,n};
 }
 const ref=setup(a,true),out=setup(b,false);
 assert.deepEqual(out.rows,ref.rows);assert.ok(out.n<ref.n*.8);
 t.diagnostic(JSON.stringify({sex,frames:240,before:ref.n,after:out.n}));
});
