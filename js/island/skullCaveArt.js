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

  // Close the skull's rear. The existing edge remains world-fixed and every
  // dome strip shares its border with the front wrap, including at Low.
  const steps=low?4:7, cy=19.45, cz=-7.2;
  const count=border.length;
  for(let ring=1;ring<steps;ring++){
    const t=ring/steps, radius=Math.cos(t*Math.PI/2);
    for(let i=0;i<count;i++){
      const a=base+i,k=(i+1)%count, prev=base+(ring-1)*count, next=base+ring*count;
      const x=p[3*a]*radius, y=mix(cy,p[3*a+1],radius);
      const z=mix(p[3*a+2],cz,Math.sin(t*Math.PI/2))+.16*Math.sin(x*.6+y*.38)*Math.sin(Math.PI*t);
      p.push(x,y,z); shade(x,y,.88,.42);
      ix.push(prev+i,next+i,next+k,prev+i,next+k,prev+k);
    }
  }
  const end=p.length/3,last=base+(steps-1)*count;
  p.push(0,cy,cz);shade(0,cy,.88,.42);
  for(let i=0;i<count;i++)ix.push(last+i,end,last+(i+1)%count);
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

/* Continuous limestone envelope: three inner/outer galleries and the cap use
 * opposite winding. Portal geometry is physically open (no alpha or DoubleSide).
 */
export function caveEnvelope(low) {
  const pieces=[];
  const shape=(u,v)=>Math.sin(u*5.8+v*3.1)*.18+Math.sin(u*12.7-v*3.0)*.10;
  const edge=(u,v)=>Math.sin(Math.PI*u)*Math.sin(Math.PI*v);
  function panel(sizeU,sizeV,point,flip=false,mid=0) {
    const p=[],ix=[];
    for(let j=0;j<=sizeV;j++)for(let i=0;i<=sizeU;i++){
      p.push(...point(i/sizeU,j/sizeV));
      if(i&&j){
        const d=j*(sizeU+1)+i,a=d-sizeU-2;
        if(flip) ix.push(a,d,a+1,a,d-1,d); else ix.push(a,a+1,d,a,d,d-1);
      }
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();
    pieces.push({g,mid});
  }
  const uN=low?10:17, vN=low?6:11, x0=6.5, zb=-12.5, z0=5.4;
  // Inner geometry varies only toward its solid side. No face protrudes
  // into the nominal 13 m x 18 m x 7 m chamber.
  for(const side of [-1,1]){
    panel(uN,vN,(u,v)=>[side*(x0+(.44+shape(u,v))*edge(u,v)),7*v,mix(zb,z0,u)],side===-1);
    panel(uN,vN,(u,v)=>[side*(x0+.52+(.65+shape(u,v))*edge(u,v)),7.75*v,mix(zb-.52,z0+.62,u)],side!==-1);
  }
  panel(uN,vN,(u,v)=>[mix(-x0,x0,u),7*v,zb-(.45+shape(u,v))*edge(u,v)]);
  panel(uN,vN,(u,v)=>[mix(-x0-.52,x0+.52,u),7.75*v,zb-.52-(.55+shape(u,v))*edge(u,v)],true);
  panel(uN,vN,(u,v)=>[mix(-x0,x0,u),7+(.39+shape(u,v))*edge(u,v),mix(zb,z0,v)]);
  // Solid sloped cap, visible to cameras above the cave. Ridge rises toward
  // the mountain in the middle while the four outer edges seal exactly.
  panel(uN,vN,(u,v)=>[mix(-x0-.52,x0+.52,u),7.75+(1.86+shape(u,v))*edge(u,v),mix(zb-.52,z0+.62,v)],true);
  // Continuous rock brow with an irregular shape, not separate dangling teeth.
  // Use the same profile at both ends of the reveal; only rock above y=3.35
  // rounds in. The original six-metre collision opening is not changed.
  const profile=t=>{
    if(t<.22)return [-3,3.35*t/.22];
    if(t>.78)return [3,3.35*(1-t)/.22];
    const a=Math.PI*(t-.22)/.56;
    return [-3*Math.cos(a),3.35+(2.42+.13*Math.sin(6*a)+.07*Math.sin(11*a))*Math.sin(a)];
  };
  const outline=(t,front)=>{
    const r=front?x0+.52:x0, h=front?7.75:7;
    if(t<.22)return [-r,h*t/.22];
    if(t>.78)return [r,h*(1-t)/.22];
    return [mix(-r,r,(t-.22)/.56),h];
  };
  // Split samples at the jamb shoulders so the Low profile can't cut their corners.
  const seg=low?4:7, arch=low?14:24, total=2*seg+arch;
  const walk=u=>{const i=u*total;return i<seg?.22*i/seg:i>seg+arch?.78+.22*(i-seg-arch)/seg:.22+.56*(i-seg)/arch;};
  for(const front of [false,true])panel(total,low?2:3,(u,v)=>{
    const t=walk(u),[px,py]=profile(t),[x,y]=outline(t,front);
    const r=mix(z0,z0+.62,Number(front));
    return [mix(px,x,v),mix(py,y,v),r+(front?1:-1)*(.17+shape(u,v)*.4)*edge(u,v)];
  },!front);
  panel(total,low?2:4,(u,v)=>{
    const [x,y]=profile(walk(u));
    return [x+Math.sign(x)*.12*edge(u,v),y+.08*edge(u,v),mix(z0,z0+.62,v)];
  });
  return pieces;
}

const lime = new THREE.Color(), wet = new THREE.Color(0x52656a), vein = new THREE.Color(0x8d8171);
export function cavePigment(p) {
  const {x,y,z}=p;
  const band=Math.sin(3.3*y + .24*x - .26*z + .55*Math.sin(z*.63) + .38*Math.sin(x*.84));
  const cloud=wave(x+.33*z,y+.37*z);
  const dark=.31*(1-smooth(.10,1.75,y))+.19*smooth(5.5,8.9,y);
  lime.setHex(0x787c77).lerp(vein,.23+.18*band+.18*cloud).lerp(wet,dark);
  lime.multiplyScalar(.84+.12*cloud+.08*band);
  return lime.getHex();
}

export function caveFloorPigment(p) {
  const {x,z}=p;
  const shoulder=smooth(1.05,4.75,Math.abs(x + Math.sin(z*.4)*.65));
  const ribbon=wave(x*.86,z*.79);
  lime.setHex(0x8b8274).lerp(wet,.15+.61*shoulder+.10*ribbon);
  lime.multiplyScalar(.94+.10*wave(x*1.1,z*.78)+.05*Math.sin(z*2.2+x*.52));
  return lime.getHex();
}
