// Cosmetic dressing for the existing shared dig locations. No collision,
// rewards, saved coordinates, prompt radius or treasure state here.
import * as THREE from 'three';
import { M } from './kit.js';

const TAU=2*Math.PI;
const tone=new THREE.Color(), rimTone=new THREE.Color();
const wave=(n,a)=>.56*Math.sin(a*3+n*.91)+.44*Math.cos(a*5+n*1.44);
const DAMP=0x92714e, DRY=0xc7aa76, DIRT=0x79664a;
export function digSurfaceColor(base,n,x,z,rim=false) {
  const r=Math.hypot(x,z), a=Math.atan2(z,x), grain=wave(n,a);
  const soil=base.g > base.r*1.17 ? DIRT : (n===4 ? 0xa99064 : DRY);
  tone.copy(base).lerp(rimTone.set(soil),rim ? Math.max(.18,.74-(r-1.4)*.34) : .67);
  if (!rim) tone.lerp(rimTone.set(DAMP),.23*(1-Math.min(1,r/1.9)));
  return tone.multiplyScalar((rim ? .87 : 1)+grain*(rim ? .105 : .15)).getHex();
}

export function dressDigSpot(kit,H,base,x,z,n) {
  const y=H(x,z), seed=n*.813, rise=.025;
  const ring=(rad,a)=>{ const v=rad*(1+.08*wave(n,a)), px=Math.cos(a)*v, pz=Math.sin(a)*v*.88;
    return [px,H(x+px,z+pz)-y+rise,pz]; };
  const add=(g,c,m,mat)=>kit.add(g,c,{m,mat,outline:false});
  // Four offset shovelfuls, not a rim or painted outline. All four pieces
  // still share the existing static kit batch and stable selection order.
  for(let side=0;side<4;side++){
    const pos=[];
    for(let i=0;i<3;i++){
      const start=seed+side*1.61+.23*Math.sin(seed+side*1.4);
      const span=.66+.21*Math.cos(seed*.4+side*1.9);
      const a=start+i*span/3,b=start+(i+1)*span/3;
      const reach=(j)=>1.88+(0.35+0.17*Math.sin(seed+side)) * Math.sin(Math.PI*j/3);
      const u=ring(1.49,a),v=ring(1.49,b),w=ring(reach(i+1),b),q=ring(reach(i),a);
      pos.push(...u,...v,...q,...v,...w,...q);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.computeVertexNormals();
    add(g,p=>digSurfaceColor(base,n,p.x,p.z,true),M(x,y,z),1);
  }
}

export function digMound(k,M0,d,base) {
  // Keep the old .855m x 1.9m walking envelope and its animation scale;
  // the new look is terrain-coloured and has no cartoon outline mesh.
  const geo=new THREE.SphereGeometry(1.9,12,6,0,TAU,0,Math.PI/2);
  k.add(geo,p=>digSurfaceColor(base,d.n,p.x,p.z),{m:M0,mat:1,outline:false});
}
