// Cosmetic swim punch after the normal swim/scuba animation layers.
// Uses the actual V7 male/female armature; no weapon, hit or network event.
import * as THREE from 'three';
import {rig, arm, BONES, sm} from './swimPose.js';
export const SHARK_PUNCH_SECONDS=.48;
export function makeSharkPunchPose(p){
 const r=rig(p);if(!r)return null;
 const {B,R,dir}=r,S=Object.fromEntries(BONES.map(k=>[k,new THREE.Quaternion()]));
 let age=SHARK_PUNCH_SECONDS;
 function update(dt){
   if(age>=SHARK_PUNCH_SECONDS)return;
   if(p.footState!=='swim'&&p.footState!=='tread'){age=SHARK_PUNCH_SECONDS;return;}
   age=Math.min(SHARK_PUNCH_SECONDS,age+Math.min(.1,Math.max(0,dt)));
   const extend=sm(.07,.20,age)*(1-sm(.24,.43,age));
   const w=sm(0,.07,age)*(1-sm(.34,SHARK_PUNCH_SECONDS,age));
   // Raise the right fist from the guard, push it forward, then retract.
   arm(S,R,dir,'R',.34-.19*extend,-.18+.12*extend,.35+.65*extend,1.15-.99*extend);
   arm(S,R,dir,'L',.42,-.38,.34,.87);
   for(const n of ['upperarm.R','forearm.R','upperarm.L','forearm.L'])B[n].quaternion.slerp(S[n],w);
 }
 p.addPost('sharkPunch',update,8);
 return ()=>{age=0;};
}
