// Coconut palms for the shoreline and the fixed plaza planters. Units are metres.
// The crown is the same spiral of 14 rachises at every distance. Only the
// sampling of each rib and its individual pinnae changes across detail levels.
import * as THREE from 'three';

const {sin,cos,PI}=Math;
const turn=2*PI, spiral=PI*(3-Math.sqrt(5));
const noise=(a,b)=>{const n=Math.sin(a*37.11+b*161.33)*45937.333;return n-Math.floor(n);};

export function shorePalm(variant=0,tier=0){
  const v=Math.abs(variant|0)%3, level=Math.max(0,Math.min(2,tier|0));
  const close=level===0, distant=level===2;
  const H=[9.35,10.6,11.78][v], lean=[2.08,1.36,2.82][v], sweep=[.57,-.82,-.29][v];
  const X=[],C=[],M=[],S=[],UV=[],faces=[];
  const color=new THREE.Color();
  function vertex(p,hex,light,mat,wind,u,w){
    const i=M.length;
    X.push(...p);color.setHex(hex);
    C.push(color.r*light,color.g*light,color.b*light);M.push(mat);
    S.push(Math.max(0,Math.min(1,wind)));UV.push(u,w);return i;
  }
  function quad(a,b,c,d){faces.push(a,b,c,a,c,d);}

  // Keep the walk and cover cylinder centred, then turn toward the light.
  // The stem tapers from the root flare up to a thick boot of cut leaf bases.
  function axis(y){
    const t=Math.max(0,(y-3.2)/(H-3.2));
    return [lean*t*t*(2.23-1.23*t),y,sweep*t*t*(1-t)*5.3];
  }
  const rings=[[-.85,0,1],[.3,.02,.75]];
  if(close){
    for(let j=1;j<=9;j++){
      const y=.42+(H-1.04)*(j+.035*sin(1.7*j+v))/9;
      rings.push([y-.073,.017,.82],[y,0,1.08]);
    }
    rings.push([H-.36,.038,.61],[H-.14,.073,.49]);
  }else if(distant)rings.push([3.2,0,1],[H*.71,0,1]);
  else rings.push([1.22,0,.99],[3.2,.01,1],[H*.58,0,.86],[H*.79,0,1],[H-.5,.015,.76]);
  rings.push([H,.055,.54]);
  const sides=[8,5,4][level],bark=[0x9f8064,0xb49775,0xa7886b][v];
  let last;
  for(const [y,lip,k] of rings){
    const [x,,z]=axis(y), t=Math.max(0,y/H);
    const radius=.341-.142*t+.064*Math.max(0,1-y/1.17)+lip;
    const row=[];
    for(let i=0;i<=sides;i++){
      const u=i/sides,a=u*turn+.17*v, r=radius*(1+.034*sin(a*3+t*7.3));
      const p=[x+r*cos(a),y+(close&&y>0&&y<H?.022*sin(2*a+t*8):0),z+r*sin(a)];
      row.push(vertex(p,bark,k*(.9+.09*cos(a*2+1)+.055*sin(a*3+t*8)),0,.155*t*t,u,y/1.38));
      if(i&&last)quad(last[i-1],row[i-1],row[i],last[i]);
    }
    last=row;
  }
  const top=vertex([lean,H+.05,0],0x796439,.82,0,.155,.5,1);
  for(let i=0;i<sides;i++)faces.push(last[i+1],last[i],top);

  for(let j=0;j<14;j++){
    // Oldest leaves hang below the crown. Young leaves point skyward.
    const a=j/13, r=b=>noise(j+41*v+1,b);
    const azimuth=spiral*j+.72*v+.22*(r(1)-.5),dx=cos(azimuth),dz=sin(azimuth);
    const L=([5.14,5.43,5.65][v]+.58*(r(2)-.5))*(1-.35*a**5);
    const lift=.217+1.32*a+.2*(r(3)-.5);
    const curve=1.62+.27*sin(a*PI)-.94*a**4+.13*(r(4)-.5);
    const lateral=L*.23*(r(5)-.5), bank=.43*(r(6)-.5);
    const green=j<2?[0x777537,0x70742d][j]:j>=11?0x88a943:
      [0x487429,0x386a32,0x618838,0x59862d][Math.floor(r(7)*4)];
    const steps=close?7:distant&&j%2===1?2:3, count=close?20:5, points=[];
    function xyz(x,h,z){return [lean+x*dx-z*dz,H-.26+.266*a+h,x*dz+z*dx];}
    const spread=t=>L*(.022+.145*sin(PI*t)**.77)*(1-.38*a**4);
    const wind=t=>.155+.785*t*t;
    let left,right;
    for(let i=0;i<=steps;i++){
      const t=i/steps, angle=lift-curve*t;
      const x=L*(sin(lift)-sin(angle))/curve,h=L*(cos(angle)-cos(lift))/curve,z=lateral*t*t;
      points.push([x,h,z]);
      // At range the narrow ribs widen to carry the mean area of the pinnae.
      const half=distant?spread(t)*.81:(close?.069:.104)*(1-.85*t);
      const sag=distant?half*.32:0;
      const tint=distant?green:j<2?0x948044:0x8d9d43;
      const rib=side=>vertex(xyz(x,h-sag+side*bank*half,z+side*half),tint,.66+.37*t,1,wind(t),(side+1)/2,t);
      const l=rib(-1),q=rib(1);
      if(i)quad(left,right,q,l);
      left=l;right=q;
    }
    if(distant)continue;
    // Pinnae sprout directly from the rendered rib, even on a coarser curve.
    // Their forward sweep and folded tips vary independently on each side.
    for(const side of [-1,1])for(let k=0;k<count;k++){
      const seed=12+5*k+(side>0?100:0);
      const jitter=close?.26*(r(seed)-.5)+side*.19:.11*(r(seed)-.5)+side*.064;
      const base=.087+.888*(k+.06+jitter)/count;
      const end=Math.min(.997,base+.888*(close?1.16:1.08)/count);
      const t=(base+end)/2,angle=lift-curve*t;
      const blade=spread(t)*(close?.72+.36*r(seed+1):.88+.22*r(seed+1)),reach=blade*(close?.25+.59*t+.15*r(seed+2):.225+.4*t+.105*r(seed+2));
      const drop=blade*(close?.31+.53*r(seed+3)+side*bank-.18*a+.12*sin(k*1.41+j):.46+.25*r(seed+3)+side*bank-.17*a);
      const light=(close?.77+.43*t:.67+.34*t)*(.85+.28*r(seed+4));
      function add(s,across,fwd,fall,b,u){
        const q=s*steps,n=Math.min(steps-1,Math.floor(q)),f=q-n;
        const [x,h,z]=points[n].map((p,o)=>p+(points[n+1][o]-p)*f);
        const p=xyz(x+fwd*reach*cos(angle),h+fwd*reach*sin(angle)-fall*drop,z+side*across*blade);
        return vertex(p,green,b*light,1,wind(s)+.142*across,u,across);
      }
      // At close range alternate thin tips and broader folded pairs. Real
      // geometry gives the depth pass the very same edges without alpha cuts.
      const fold=close?(k+side)%2===0:k%2===1;
      const A=add(base,0,0,0,.75,0),B=add(end,0,0,0,.84,1);
      // Staggered, torn pinnae. The two trailing corners carry the bend
      // with no extra triangles at any distance.
      const broken=close&&r(seed+331)<.094;
      const mid=fold?(close?add(base*.88+end*.12,broken?.41:.67,.63,broken?.18:.37,1.18,.08):add(base*.8+end*.2,.64,.55,.11,1.13,.1)):null;
      const tip=close?add(base*.39+end*.61,broken?.67:1,broken?.59:1,broken?.49:1,1.32,.94):add(base*.15+end*.85,1,1,1,1.03,.81);
      if(fold){
        if(side>0)quad(A,mid,tip,B);else quad(B,tip,mid,A);
      }else if(side>0)faces.push(A,tip,B);else faces.push(B,tip,A);
    }
  }
  if(close){
    // Nut clusters tuck into the base of the lower leaves.
    for(let j=0;j<5;j++){
      const a=spiral*j+v, x=lean+.31*cos(a),z=.31*sin(a), y=H-.31-.14*(j%3);
      const nut=(dx,dy,dz,f)=>vertex([x+dx,y+dy,z+dz],j%2?0x9c7a32:0x899134,f,1,.155,dx+.5,dy+.5);
      const top=nut(0,.21,0,.95),base=nut(0,-.2,0,.57);
      const ring=Array.from({length:5},(_,i)=>nut(.146*cos(turn*i/5),0,.146*sin(turn*i/5),.79));
      for(let i=0;i<5;i++)faces.push(ring[i],top,ring[(i+1)%5],ring[(i+1)%5],base,ring[i]);
    }
  }
  const g=new THREE.BufferGeometry();
  for(const [name,data,n] of [['position',X,3],['color',C,3],['aMat',M,1],['aSway',S,1],['uv',UV,2]])
    g.setAttribute(name,new THREE.Float32BufferAttribute(data,n));
  g.setIndex(faces);g.computeVertexNormals();
  // The longitudinal bark texture seam shares one normal at both UV edges.
  const normal=g.attributes.normal;
  for(let j=0;j<rings.length;j++){
    const i=j*(sides+1),n=new THREE.Vector3().fromBufferAttribute(normal,i);
    n.add(new THREE.Vector3().fromBufferAttribute(normal,i+sides)).normalize();
    for(const p of [i,i+sides])normal.setXYZ(p,n.x,n.y,n.z);
  }
  g.computeBoundingSphere();g.computeBoundingBox();
  return g;
}
