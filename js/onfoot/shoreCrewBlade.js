import * as T from 'three';
import { arm,rig,eul } from './swimPose.js';
import { swordGeo } from './swords.js';
import { DUEL } from '../npc/encounter.js';
export function attachBlade(a,p,fig,material){
  const r=rig(p);if(!r)return;
  const {B,R,dir}=r;
  const q=Object.fromEntries(['upperarm.R','forearm.R','upperarm.L','forearm.L','head','spine'].map(k=>[k,new T.Quaternion()]));
  const blade=a.blade||(a.blade=new T.Mesh(swordGeo('cutlass'),material));
  blade.visible=false;blade.scale.setScalar(1.04);if(blade.parent!==fig)fig.add(blade);
  const hand=new T.Vector3();
  p.addPost('duel',()=>{
    blade.visible=!!a.anger&&!a.down;
    if(!blade.visible)return;
    const f=a.wind>0?1-a.wind/DUEL.wind:0;
    const pull=Math.sin(Math.min(1,f*1.55)*Math.PI*.5);
    // Appearance-only recovery: ease the existing phase without changing
    // combat timing, reach, hit ownership or the source actor's state.
    const follow=Math.min(1,Math.max(0,(a.cool-.79)/.31));
    const release=a.wind?Math.max(0,(f-.65)/.35):follow*follow*(3-2*follow);
    const sweep=Math.min(1,release),cock=pull*(1-sweep),flinch=a.flinch/.2;
    arm(q,R,dir,'R',.48+.39*cock-.9*sweep,.06+.79*cock-.28*sweep,.66+.42*sweep-.61*cock,.78+.75*cock-.51*sweep);
    arm(q,R,dir,'L',.47-.32*sweep,-.51-.23*cock,.57+.2*flinch,1.04+.26*flinch);
    eul(q,R,'spine',-.09-.19*flinch+.2*sweep,-.43*cock+.44*sweep,.09*cock);
    eul(q,R,'head',.1*flinch,.19*cock-.2*sweep,0);
    for(const k in q)B[k].quaternion.slerp(q[k],.89);
    // The hand socket below refreshes its ancestor chain. The rest of
    // the dressed rig is updated once by the renderer, not twice here.
    hand.set(-B['forearm.R'].position.length()*.88,0,0);
    B['forearm.R'].localToWorld(hand);fig.worldToLocal(hand);blade.position.copy(hand);
    blade.rotation.set(.65-.89*cock+1.11*sweep,.28-.9*sweep,.31+.39*cock+.64*sweep,'YXZ');
  },8);
}
