// Skull Peak's relief shares the original jaw, trigger and altar coordinate frame.
// Only visuals: vertices stay out of the entry, and no collision or rewards live here.
import * as THREE from 'three';

const smooth = (a,b,x) => { const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t); };
const mix = (a,b,t) => a+(b-a)*t;
const wave = (x,y) => Math.sin(x*.65+y*1.08)*Math.sin(y*.74-x*.26);
const ribs = (x,y) => Math.sin(4.1*y + .66*Math.sin(x*.8))*.07 + Math.sin(1.46*y + x*.23)*.12;
const profile = [8.3,10.4,12.7,15.8,19.2,22.4,25.4,27.8,29.5,30.35];
const half = [8.2,9.3,12.4,13.6,14.0,13.5,12.0,9.3,6.2,.85];
function sections(y, k) {
  let i=0; while(i<profile.length-2 && y>profile[i+1])i++;
  return mix(k[i],k[i+1],smooth(profile[i],profile[i+1],y));
}

// Concave stone geometry, not eye decals or emissive spheres.
export function skullSample(u,v) {
  const y0=mix(profile[0],profile.at(-1),v);
  const x=u*(sections(y0,half)+.30*Math.sin(y0*1.9+u*1.5))+.42*smooth(22,30.3,y0);
  const y=y0+.28*wave(x,y0)*Math.sin(v*Math.PI)+.31*u*smooth(21,30,y0);
  const side=x<0?-1:1;
  const ex=(Math.abs(x)-(5.35+.16*side))/3.85, ey=(y-(17.0+.20*side))/4.0;
  const orbital=Math.hypot(ex+.26*ey,ey+.13*ex);
  const socket=1-smooth(.36,1.09,orbital);
  const rim=smooth(.77,.98,orbital)*(1-smooth(1.00,1.34,orbital));
  const noseW=mix(1.92,.49,smooth(10.75,15.3,y));
  const nose=(1-smooth(.48,1.1,Math.abs(x+.16)/noseW))*smooth(10.25,11.05,y)*(1-smooth(14.65,15.5,y));
  const cheek=smooth(5,8,Math.abs(x))*(1-smooth(10.5,13.8,Math.abs(x)))*(1-smooth(1.0,3.0,Math.abs(y-12.75)));
  const dome=7.5-3.15*u*u-3.0*smooth(21.6,30.4,y);
  const teethShelf=(1-smooth(8.5,11.1,y))*(1-smooth(7.8,10.2,Math.abs(x)));
  const z=dome - socket*5.05 - nose*4.4 + rim*.73 + cheek*1.25 + teethShelf*.2
    + wave(x,y)*.26+ribs(x,y);
  const damp=Math.max(socket*.92,nose*.77);
  const lichen=smooth(.45,.75,wave(x*.72,y*.67))*(.4+.6*smooth(14,26,y));
  return { x,y,z, shade:1-.72*damp, lichen };
}
export function skullRelief(low) {
  const nx=low?40:64, ny=low?32:50, p=[],c=[],ix=[];
  const stone=new THREE.Color(), damp=new THREE.Color(0x747b65), mineral=new THREE.Color(0x9b9080);
  const shade = (x,y,intensity,lichen) => {
    stone.setHex(0xaca498).lerp(mineral,.5+.35*Math.sin(y*1.6+.3*Math.sin(x*.7))).lerp(damp,lichen*.48);
    stone.multiplyScalar(intensity*(.94+.06*wave(x*1.6,y*1.4))); c.push(stone.r,stone.g,stone.b);
  };
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const q=skullSample(2*i/nx-1,j/ny); p.push(q.x,q.y,q.z); shade(q.x,q.y,q.shade,q.lichen);
    if(j&&i){const d=j*(nx+1)+i,a=d-(nx+1)-1;ix.push(a,a+1,d,a,d,d-1);}
  }
  // Wrap edges back into the mountain, instead of a face pasted on a plane.
  const border=[];
  for(let i=0;i<=nx;i++)border.push(i);
  for(let j=1;j<=ny;j++)border.push(j*(nx+1)+nx);
  for(let i=nx-1;i>=0;i--)border.push(ny*(nx+1)+i);
  for(let j=ny-1;j>0;j--)border.push(j*(nx+1));
  const base=p.length/3;
  border.forEach((a,i)=>{
    const x=p[3*a], y=p[3*a+1], z=p[3*a+2]; p.push(x*.97,y+(y>29?-.22:.14),z-6);
    shade(x,y,.77,.48);
    const k=(i+1)%border.length; ix.push(a,base+i,base+k,a,base+k,border[k]);
  });
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(ix);g.computeVertexNormals();
  return g;
}

// Irregular stone courses on the existing interior planes. Local depth
// changes are cosmetic and bounded below a footstep's reach. Edges meet exactly.
export function caveStone(w,h,{horizontal=false,seed=0,low=false}={}) {
  const g=new THREE.PlaneGeometry(w,h,low?10:16,low?7:11);
  const p=g.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i), y=p.getY(i);
    const interior=smooth(0,1.2,w*.5-Math.abs(x))*smooth(0,.8,h*.5-Math.abs(y));
    p.setZ(i,interior*(horizontal?.07:.34)*(.5+.5*wave(x+seed,y-seed)));
  }
  g.computeVertexNormals();
  return g;
}
