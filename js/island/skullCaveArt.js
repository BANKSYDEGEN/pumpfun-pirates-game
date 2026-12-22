// Skull Peak's relief shares the original jaw, trigger and altar coordinate frame.
// Cave geometry and its layered walking surfaces share a world-local frame.
import * as THREE from 'three';

const smooth = (a,b,x) => { const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t); };
const mix = (a,b,t) => a+(b-a)*t;
const wave = (x,y) => Math.sin(x*.65+y*1.08)*Math.sin(y*.74-x*.26);
// Folded limestone across the same world-local rock frame, not a
// texture band per face. The weathered seams turn around the aperture.
const beddingPhase = (x,y,z) => y*.92 + x*.19 - z*.13
  + .65*Math.sin(x*.24 + z*.22) + .27*Math.sin(z*.71 + x*.17);
const browStone = new THREE.Color(), marl = new THREE.Color(0x746f5e);
const chalkVein = new THREE.Color(0xad9e85), runoff = new THREE.Color(0x59666a);
function limestone(x,y,z) {
  const ph=beddingPhase(x,y,z), layer=Math.sin(ph);
  const contact=1-smooth(.02,.31,Math.abs(layer+.23));
  const sat=smooth(.03,.74,wave(x*.58-z*.22,y*.54+z*.31));
  const seep=smooth(.08,.75,wave(x*.59+z*.26,y*.21+z*.31));
  return browStone.setHex(0x999082).lerp(marl,.36*contact+.16*sat)
    .lerp(chalkVein,.26*smooth(.32,.86,layer)*(1-.43*sat))
    .lerp(runoff,.28*seep*(1-.68*smooth(12,22,y)))
    .multiplyScalar(.91+.12*layer-.10*contact+.09*sat);
}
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
  const lichenTint=new THREE.Color(0x697357);
  const shade = (x,y,z,intensity,lichen) => {
    const stone=limestone(x,y,z).lerp(lichenTint,lichen*.41)
      .multiplyScalar(intensity*(.97+.06*wave(x*1.6,y*1.4)));
    c.push(stone.r,stone.g,stone.b);
  };
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
    const q=skullSample(2*i/nx-1,j/ny); p.push(q.x,q.y,q.z); shade(q.x,q.y,q.z,q.shade,q.lichen);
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
    shade(x,y,z-6,.77,.48);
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
      p.push(x,y,z); shade(x,y,z,.88,.42);
      ix.push(prev+i,next+i,next+k,prev+i,next+k,prev+k);
    }
  }
  const end=p.length/3,last=base+(steps-1)*count;
  p.push(0,cy,cz);shade(0,cy,cz,.88,.42);
  for(let i=0;i<count;i++)ix.push(last+i,end,last+(i+1)%count);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(ix);g.computeVertexNormals();
  return g;
}

// Index only projected rock triangles near the cave. This uses the same
// meshes that are drawn, including the Low silhouette and altered cheeks.
export function makeSkullRockIndex() {
  const bins=new Map(), cell=1.5, key=(x,z)=>x+128*z;
  function add(g,closed=false) {
    const p=g.attributes.position.array, I=g.index?.array, n=I?.length??p.length/3;
    for(let i=0;i<n;i+=3){
      const a=3*(I?I[i]:i),b=3*(I?I[i+1]:i+1),c=3*(I?I[i+2]:i+2);
      const x=p[a],y=p[a+1],z=p[a+2], bx=p[b]-x,bz=p[b+2]-z,cx=p[c]-x,cz=p[c+2]-z;
      const den=bx*cz-bz*cx;
      if(Math.abs(den)<1e-7||(!closed&&den>0))continue;
      const t=[x,y,z,bz/den,bx/den,cz/den,cx/den,p[b+1]-y,p[c+1]-y,den<0,closed];
      for(let j=Math.floor(Math.min(z,p[b+2],p[c+2])/cell);j<=Math.floor(Math.max(z,p[b+2],p[c+2])/cell);j++)
        for(let k=Math.floor(Math.min(x,p[b],p[c])/cell);k<=Math.floor(Math.max(x,p[b],p[c])/cell);k++){
          const id=key(k,j);
          if(!bins.has(id))bins.set(id,[]);
          bins.get(id).push(t);
        }
    }
  }
  function height(x,z,limit,head=NaN) {
    const b=bins.get(key(Math.floor(x/cell),Math.floor(z/cell)));
    if(!b)return head===head?false:-Infinity;
    let top=-Infinity, winding=0, prev=null;
    // Along a shared edge two coplanar faces of a closed mesh can both
    // register. The solid test is conservative there; floor picking is exact.
    for(const t of b){
      const dx=x-t[0],dz=z-t[2],u=dx*t[5]-dz*t[6],v=dz*t[4]-dx*t[3];
      if(u< -1e-7||v< -1e-7||u+v>1.0000001)continue;
      const y=t[1]+u*t[7]+v*t[8];
      if(head===head&&t[10]&&y>head){
        if(!prev||Math.abs(y-prev[0])>1e-6||prev[1]!==t[9])winding+=t[9]?1:-1;
        prev=[y,t[9]];
      }
      if(t[9]&&y<=limit&&y>top)top=y;
    }
    return head===head?winding>0:top;
  }
  // Exact vertical span on the same closed relief/cheek triangles. Two
  // fixed height probes miss thin overhangs and abrupt edited approaches.
  function overlaps(x,z,lo,hi) {
    const bin=bins.get(key(Math.floor(x/cell),Math.floor(z/cell)));
    if(!bin)return false;
    for(const t of bin){
      if(!t[10])continue;
      const dx=x-t[0],dz=z-t[2],u=dx*t[5]-dz*t[6],v=dz*t[4]-dx*t[3];
      if(u< -1e-7||v< -1e-7||u+v>1.0000001)continue;
      const hit=t[1]+u*t[7]+v*t[8];
      if(hit>lo+1e-5&&hit<hi-1e-5)return true;
    }
    return height(x,z,-Infinity,lo+.0001);
  }
  return {add,top:(x,z,limit)=>height(x,z,limit),contains:(x,y,z)=>height(x,z,-Infinity,y),overlaps};
}

// Cover the precise terrain cut around the hall with an opaque, recessed
// apron. It overlaps the real floor without z-fighting and never plugs either
// doorway above its walking surface.
export function skullHallUnderfloor() {
  const points=[[-7.4,-12.62],[-7.4,6.14],[-3.08,6.14],[-2.92,6.26],[2.92,6.26],[3.08,6.14],[7.4,6.14],[7.4,-12.62]];
  const p=[], ix=[];
  for(const [x,z] of points)p.push(x,-.10,z);
  for(let i=1;i<points.length-1;i++)ix.push(0,i,i+1);
  for(let n=0;n<points.length;n++){
    const i=points.length+n*4,j=(n+1)%points.length;
    const [a,b]=points[n],[c,d]=points[j];
    p.push(a,-.1,b,c,-.1,d,c,-2.3,d,a,-2.3,b);
    ix.push(i,i+2,i+1,i,i+3,i+2);
  }
  return tMesh(p,ix);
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

/* Skull Peak: the old treasure hall opens to a real dry, layered cave.
 * The perimeter and solid pillar footprint are shared by physics and mesh. */
const T_MOUTH=[-5.72,-2.48], T_Z=-12.46, T_SLOPE=.29;
const T_RING=[[-5.72,T_Z],[-2.48,T_Z],[-2.43,-15.6],[-1.42,-18.1],[1.42,-20.55],[5.5,-21.48],[7.66,-24.2],[9.15,-28.3],[9.62,-33.8],[8.54,-39.55],[4.6,-43.2],[-1.75,-44.05],[-6.58,-42.3],[-8.87,-39.3],[-9.4,-33.15],[-12.4,-31.48],[-14.05,-29.7],[-14.52,-27.05],[-13.12,-24.35],[-10.7,-22.07],[-7.38,-20.33],[-5.95,-18.49],[-5.9,-15.2]];
const T_PILLAR=[[-4.32,-23.96],[-.78,-23.5],[2.25,-24.75],[2.94,-28.47],[1.9,-31.9],[-1.81,-32.9],[-4.97,-30.4],[-5.24,-27.26]];
export const SKULL_TUNNEL_LAMPS=[[-5.48,-17.6],[-5.55,-26.63],[7.9,-26.46],[6.87,-39.17]];
export const skullTunnelFloor=z=>Math.min(0,(z-T_Z)*T_SLOPE);
const tunEdgeData=rows=>rows.map(([x,z],i)=>{const [a,b]=rows[(i+1)%rows.length];return [x,z,a-x,b-z];});
// Open exactly one panel on the south wall of the loop. Its end vertices
// remain part of the old floor and roof, at their original heights.
const forkEdge=9;
export const skullForkLip=T_RING.slice(forkEdge,forkEdge+2).map(([x,z])=>[x,skullTunnelFloor(z),z]);
const T_OUT=tunEdgeData(T_RING), T_IN=tunEdgeData(T_PILLAR);
const isExitJoint=([x,z])=>x===-14.05&&z===-29.7;
function tCross(x,z,list){
  let parity=false;
  for(const [a,b,d,e] of list)if((b>z)!==(b+e>z)&&x<a+(z-b)*d/e)parity=!parity;
  return parity;
}
function tEdgeDist(x,z,list,skip=false){
  let s=Infinity;
  for(let i=Number(skip);i<list.length;i++){
    const [a,b,d,e]=list[i],u=Math.max(0,Math.min(1,((x-a)*d+(z-b)*e)/(d*d+e*e)));
    const dx=x-a-d*u,dz=z-b-e*u;s=Math.min(s,dx*dx+dz*dz);
  }
  return Math.sqrt(s);
}
export const SKULL_EXIT_ON=!(typeof location!=='undefined'&&/[?&]skullExit=0(?:&|$)/.test(location.search));
// The exit begins at an existing 2.69 m section of the lower chamber.
// Its last shoulder meets a traversable contour instead of the peak's steep face.
const T_WALL=T_OUT.filter(e=>e!==T_OUT[0]&&(!SKULL_EXIT_ON||!isExitJoint(e)));
const T_FORK_WALL=T_WALL.filter(e=>e!==T_OUT[forkEdge]);
const E_ROWS_SRC=[[-14.285,-28.375,-4.615,1.35],[-17.35,-29.18,-4.8,1.5],[-20.06,-28.65,-5.02,1.57],[-21.92,-27.42,-5.22,1.58],[-23.0,-26.56,-5.34,1.51],[-24.0,-25.72,-5.46,1.44],[-25.23,-24.85,-5.55,1.38]];
export const SKULL_EXIT_ROUTE=E_ROWS_SRC.map(q=>q.slice(0,2));
export const SKULL_EXIT_TRAIL=[[-25.23,-24.85],[-25.14,-24.0],[-24.9,-23.5],[-24.4,-23.08],[-23.45,-21.08],[-22.5,-19.08],[-21,-16],[-21,-10],[-21,-6],[-21,-2],[-20,2],[-19,6],[-18,10],[-15,14],[-10,18],[-7,20],[-4,22]];
// All meshes and floor tests share these exact cross-sections.
const E_ROWS=E_ROWS_SRC.map(([x,z,y,r],i)=>{
  const p=E_ROWS_SRC[Math.max(i-1,0)],n=E_ROWS_SRC[Math.min(i+1,E_ROWS_SRC.length-1)],dx=n[0]-p[0],dz=n[1]-p[1],m=Math.hypot(dx,dz);
  if(!i)return [[-14.05,skullTunnelFloor(-29.7),-29.7],[-14.52,skullTunnelFloor(-27.05),-27.05]];
  return [[x-r*dz/m,y,z+r*dx/m],[x+r*dz/m,y,z-r*dx/m]];
});
const E_LEFT=E_ROWS.map(q=>q[0]), E_RIGHT=E_ROWS.map(q=>q[1]);
const E_RING=tunEdgeData([...E_LEFT,...[...E_RIGHT].reverse()].map(([x,y,z])=>[x,z]));
const E_SOLID=E_RING.filter((_,i)=>i!==E_ROWS.length-1&&i!==E_RING.length-1);
const E_BOUNDS=[Math.min(...E_RING.map(e=>e[0]))-.001,Math.max(...E_RING.map(e=>e[0]))+.001,
  Math.min(...E_RING.map(e=>e[1]))-.001,Math.max(...E_RING.map(e=>e[1]))+.001];
const E_TRIS=E_ROWS.slice(1).flatMap(([c,d],i)=>{const [a,b]=E_ROWS[i];return [[a,c,d],[a,d,b]];});
if(SKULL_EXIT_ON)SKULL_TUNNEL_LAMPS.push([-17.5,-29.83],[-22.9,-27.62]);
const E_OUT=E_ROWS_SRC.at(-1), E_PREV=E_ROWS_SRC.at(-2);
const eDx=E_OUT[0]-E_PREV[0],eDz=E_OUT[1]-E_PREV[1],eLen=Math.hypot(eDx,eDz),ex=eDx/eLen,ez=eDz/eLen;
const exitMouth=(x,z,pad=0)=>{
  if(!SKULL_EXIT_ON)return false;
  const dx=x-E_OUT[0],dz=z-E_OUT[1],along=dx*ex+dz*ez,side=dx*ez-dz*ex;
  return along>=-.08&&along<1.28&&Math.abs(side)<E_OUT[3]-pad;
};
export function skullExitFloor(x,z,pad=0) {
  if(!SKULL_EXIT_ON||x<E_BOUNDS[0]||x>E_BOUNDS[1]||z<E_BOUNDS[2]||z>E_BOUNDS[3])return null;
  if(pad&&tEdgeDist(x,z,E_SOLID)<pad)return null;
  for(const [a,b,c] of E_TRIS){
    const bx=b[0]-a[0],bz=b[2]-a[2],cx=c[0]-a[0],cz=c[2]-a[2],px=x-a[0],pz=z-a[2],den=bx*cz-bz*cx;
    const u=(px*cz-pz*cx)/den,v=(bx*pz-bz*px)/den;
    if(u>=-1e-5&&v>=-1e-5&&u+v<=1.00001)return a[1]+(b[1]-a[1])*u+(c[1]-a[1])*v;
  }
  return null;
}
export function skullExitCutsTerrain(x,z,lo,hi){
  if(x> -19.1)return false;
  const y=skullExitFloor(x,z);
  return y!==null&&hi>y+.14&&lo<y+3.76;
}
const tunnelFloor=(x,z)=>skullExitFloor(x,z)??skullTunnelFloor(z);
function skullExitBuild(low){
  const parts=[], f=[],w=[],v=[],o=[],caps=[];
  const I=[0,1,2,0,2,3], R=[0,2,1,0,3,2];
  const push=(arr,q,reverse=false)=>{for(const i of reverse?R:I)arr.push(...q[i]);};
  const height=(p,h)=>[p[0],p[1]+h,p[2]];
  const outs=(p,q,dir,h)=>{
    const dx=p[0]-q[0],dz=p[2]-q[2],d=Math.hypot(dx,dz)||1;
    return [p[0]+dx*dir/d,p[1]+h,p[2]+dz*dir/d];
  };
  const up=[3.62,3.58,3.60,3.57,3.53,3.54,3.56];
  // Both faces at a station use the same offsets. Per-span recession
  // made daylight slits at the polygon joints when seen from inside.
  const recession=(station,sign)=>station?.13+.045*Math.sin(station*2.65+sign):0;
  const outsideFoot=[0,0,0,-2.95,-3.3,-3.55,-3.85];

  for(let i=1;i<E_ROWS.length;i++){
    const [a,b]=E_ROWS[i-1],[c,d]=E_ROWS[i],sa=up[i-1],sb=up[i];
    push(f,[height(a,.025),height(c,.025),height(d,.025),height(b,.025)]);
    for(const sign of [-1,1]){
      const p=sign<0?a:b,q=sign<0?c:d;
      const backA=recession(i-1,sign),backB=recession(i,sign);
      const far=sign<0?b:a, farB=sign<0?d:c;
      const pLo=height(p,.025),qLo=height(q,.025),pHi=height(p,sa),qHi=height(q,sb);
      if(low){
        const pa=outs(p,far,backA,1.40),qa=outs(q,farB,backB,1.40);
        push(w,[pLo,qLo,qa,pa],sign<0);push(w,[pa,qa,qHi,pHi],sign<0);
      }else{
        let pp=pLo,qq=qLo;
        for(const [h,m] of [[.46,.3],[1.18,1],[2.15,.52],[2.74,.74]]){
          const pn=outs(p,far,backA*m,h),qn=outs(q,farB,backB*m,h);
          push(w,[pp,qq,qn,pn],sign<0);pp=pn;qq=qn;
        }
        push(w,[pp,qq,qHi,pHi],sign<0);
      }
      if(i>=4){
        // Buried skirts stitch the exposed exit stone into the hillside.
        push(o,[outs(p,far,.24,outsideFoot[i-1]),outs(q,farB,.24,outsideFoot[i]),outs(q,farB,.24,sb+.48),outs(p,far,.24,sa+.48)],sign>0);
      }
    }
    const mid=(p,q,h)=>[(p[0]+q[0])/2,(p[1]+q[1])/2+h,(p[2]+q[2])/2];
    const ridgeA=i===1?sa:sa+.43,ridgeB=sb+.43;
    push(v,[height(a,sa),height(c,sb),mid(c,d,ridgeB),mid(a,b,ridgeA)],true);
    push(v,[mid(a,b,ridgeA),mid(c,d,ridgeB),height(d,sb),height(b,sa)],true);
    if(i>=4){
      push(caps,[outs(a,b,.24,sa+.48),outs(c,d,.24,sb+.48),mid(c,d,ridgeB+.48),mid(a,b,ridgeA+.48)]);
      push(caps,[mid(a,b,ridgeA+.48),mid(c,d,ridgeB+.48),outs(d,c,.24,sb+.48),outs(b,a,.24,sa+.48)]);
    }
    if(i===E_ROWS.length-1){
      // A buried plinth under the open arch. The runway stays flush but
      // a downhill camera can no longer see sky under the tunnel slab.
      const nearA=outs(c,d,.24,0),nearB=outs(d,c,.24,0);
      const bankA=outs(c,d,.24,outsideFoot[i]),bankB=outs(d,c,.24,outsideFoot[i]);
      const middle=mid(c,d,-.24),base=mid(c,d,outsideFoot[i]-.28);
      push(o,[bankA,base,middle,nearA]);
      push(o,[base,bankB,nearB,middle]);
      for(const [p,q,rev] of [[c,d,false],[d,c,true]])
        push(o,[height(p,0),outs(p,q,.24,0),outs(p,q,.24,sb+.48),height(p,sb)],rev);
      push(o,[height(c,sb),mid(c,d,ridgeB),mid(c,d,ridgeB+.48),outs(c,d,.24,sb+.48)],true);
      push(o,[mid(c,d,ridgeB),height(d,sb),outs(d,c,.24,sb+.48),mid(c,d,ridgeB+.48)],true);
    }
  }
  for(const [p,kind] of [[f,'floor'],[w,'wall'],[v,'vault'],[o,'cap'],[caps,'cap']]){
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.computeVertexNormals();parts.push({g,kind});
  }
  return parts;
}

export function skullTunnelInside(x,z,pad=0,lower=null){
  if(lower&&z< -39&&lower.floor(x,z,pad)!==null)return true;
  if(skullExitFloor(x,z,pad)!==null)return true;
  if(x< -14.54||x>9.64||z< -44.08||z>T_Z+1e-5)return false;
  return tCross(x,z,T_OUT)&&!tCross(x,z,T_IN)&&
    (!pad||(tEdgeDist(x,z,lower?T_FORK_WALL:T_WALL)>=pad&&tEdgeDist(x,z,T_IN)>=pad));
}
export function skullTunnelMouth(x,z,pad=0){
  return z>=T_Z-.03&&z<=-10.8&&x>=T_MOUTH[0]+pad&&x<=T_MOUTH[1]-pad;
}
// Reuse the exact walk height and test the same ring for the player's wall
// margin. Rock and pillar remain solid, but the hill above remains normal.
export function skullTunnelLayer(x,y,z,pad=0,lower=null){
  if(lower&&z< -39){
    const bed=lower.floor(x,z);
    if(bed!==null)return Number.isFinite(y)&&y>=bed-1.18&&y<=bed+3.2&&(!pad||lower.floor(x,z,pad)!==null);
  }
  const f=tunnelFloor(x,z);
  return Number.isFinite(y)&&y>=f-1.18&&y<=f+1.58&&skullTunnelInside(x,z,pad,lower);
}
export function skullTunnelMove(x,y,z,fx,fz,lower=null){
  const start=Number.isFinite(fx)&&Number.isFinite(fz);
  const a=start&&skullTunnelLayer(fx,y,fz,0,lower);
  const b=skullTunnelLayer(x,y,z,0,lower);
  if((a||b)&&lower?.blocked(x,y,z)&&!(start&&lower.blocked(fx,y,fz)))return true;
  if(a){
    if(skullTunnelMouth(x,z,.42)||exitMouth(x,z,.42)||(lower&&lower.mouth(x,z,.42)!==null))return false;
    return !skullTunnelLayer(x,y,z,.42,lower);
  }
  if(b) {
    if(!start)return !skullTunnelLayer(x,y,z,.42,lower);
    return !((skullTunnelMouth(fx,fz,.36)||exitMouth(fx,fz,.36)||(lower&&lower.mouth(fx,fz,.36)!==null))&&skullTunnelLayer(x,y,z,.42,lower));
  }
  return null;
}
export function skullTunnelBank(x,z){
  // Measured native terrain is the flat treasure pad through z=-23.
  // Restore one soft spur behind the carved face, across the cave roofs,
  // blending onto native Skull Peak wherever the rising slope overtakes it.
  if(Math.abs(x)>23||z>2.25||z< -35)return 0;
  const ease=(a,b,v)=>{const u=Math.max(0,Math.min(1,(v-a)/(b-a)));return u*u*(3-2*u);};
  const crest=x+.08*Math.min(0,z+11)+.27*Math.sin(.25*z);
  const across=1-ease(9.25,21.5+.7*Math.sin(.32*z),Math.abs(crest));
  const face=1-ease(-5.5,2.25,z);
  const rear=ease(-35,-19,z);
  const y=9.74+.22*Math.cos(.42*x+.25*z)+.09*Math.sin(.81*x-.49*z);
  return y*across*face*rear;
}
export function skullTunnelCamera(ax,ay,az,bx,by,bz,lower=null){
  const f=lower?.floor(ax,az)??tunnelFloor(ax,az);
  const desc=ay>=f-.12&&ay<=f+3.48&&skullTunnelInside(ax,az,0,lower);
  const join=skullTunnelMouth(ax,az,.12)&&ay>=0&&ay<=3.30;
  const outside=lower?.mouth(ax,az,.12,3.5);
  const approach=outside!=null&&ay>=outside&&ay<=outside+3.45;
  if(!desc&&!join&&!approach)return null;
  const dx=bx-ax,dy=by-ay,dz=bz-az,L=Math.hypot(dx,dy,dz),n=Math.max(1,Math.min(80,Math.ceil(L/.17)));
  let keep=0;
  for(let i=1;i<=n;i++){
    const t=i/n,x=ax+dx*t,y=ay+dy*t,z=az+dz*t;
    let good;
    const bed=lower?.floor(x,z,.18);
    const open=lower?.mouth(x,z,.18,12);
    if(bed!=null)good=y>=bed+.28&&y<=bed+3.35&&!lower.blocked(x,y,z);
    else if(open!=null)good=y>=open+.28;
    else if(approach&&lower.mouth(x,z,-10,14)!=null)good=true;
    else if(skullTunnelInside(x,z,.18,lower)){
      const fl=tunnelFloor(x,z);
      good=y>=fl+.28&&y<=fl+3.35&&(z>-20.62||y<-.12);
    }else if(exitMouth(x,z,.18))good=y>E_OUT[2]+.28&&y<E_OUT[2]+3.38;
    else good= x> -6.17&&x<6.17&&z>T_Z-.025&&z<5.10&&y>.28&&y<6.58&&
      (z>-12.21||skullTunnelMouth(x,z,.18)&&y<3.38);
    if(!good)break;
    keep=t;
  }
  return keep;
}
function tMesh(pos,ix){
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3)); g.setIndex(ix);g.computeVertexNormals();
  return g;
}
function tDeck(kind,low){
  const shape=new THREE.Shape(T_RING.map(([x,z])=>new THREE.Vector2(x,-z)));
  if(kind!==0)shape.holes.push(new THREE.Path(T_PILLAR.map(([x,z])=>new THREE.Vector2(x,-z))));
  const original=new THREE.ShapeGeometry(shape), p=original.getAttribute('position'), I=original.index.array;
  const vertices=[], indices=[];
  const add=(x,z)=>{
    const d=Math.min(tEdgeDist(x,z,T_OUT),tEdgeDist(x,z,T_IN));
    const vault=3.62+Math.min(1.55,d*.45)*( .72+.28*Math.sin(.45*x+.31*z)**2 );
    vertices.push(x,skullTunnelFloor(z)+(kind===0?.025:kind===1?vault:vault+.42),z);
    return vertices.length/3-1;
  };
  for(let i=0;i<p.count;i++)add(p.getX(i),-p.getY(i));
  for(let i=0;i<I.length;i+=3){
    const a=I[i],b=I[i+1],c=I[i+2];
    if(kind===0){indices.push(a,b,c);continue;}
    const d=add((p.getX(a)+p.getX(b)+p.getX(c))/3,-(p.getY(a)+p.getY(b)+p.getY(c))/3);
    if(kind===1)indices.push(b,a,d,c,b,d,a,c,d);
    else indices.push(a,b,d,b,c,d,c,a,d);
  }
  original.dispose();return tMesh(vertices,indices);
}
export function skullTunnelBuild(low,lower=null){
  const parts=[{g:tDeck(0,low),kind:'floor'},{g:tDeck(1,low),kind:'vault'},{g:tDeck(2,low),kind:'cap'}];
  // Panel sides face the actual walk volumes. The exposed top of the
  // daylight connector is closed in the opposite direction as stone.
  for(const [loop,outer] of [[T_OUT,true],[T_IN,false]]){
    for(let i=Number(outer);i<loop.length;i++){
      if(outer&&lower&&i===forkEdge)continue;
      if(outer&&SKULL_EXIT_ON&&isExitJoint(loop[i]))continue;
      const [ax,az,dx,dz]=loop[i],L=Math.hypot(dx,dz),nx=-dz/L,nz=dx/L;
      const mid=[ax+.5*dx,az+.5*dz],flipped=!skullTunnelInside(mid[0]+nx*.07,mid[1]+nz*.07);
      const seg=Math.max(1,Math.ceil(L/(low?2.7:1.8))), rows=low?3:5,px=[],ix=[];
      for(let j=0;j<=rows;j++)for(let k=0;k<=seg;k++){
        const v=j/rows,u=k/seg,x=ax+u*dx,z=az+u*dz;
        const recess=.19*Math.sin(Math.PI*u)*Math.sin(Math.PI*v)*(.53+.47*Math.cos(v*17+i*.73+u*2.8));
        const side=flipped?1:-1;
        px.push(x+nx*side*recess,skullTunnelFloor(z)+3.62*v,z+nz*side*recess);
        if(j&&k){
          const d=j*(seg+1)+k,a=d-seg-2;
          if(flipped)ix.push(a,d,a+1,a,d-1,d); else ix.push(a,a+1,d,a,d,d-1);
        }
      }
      parts.push({g:tMesh(px,ix),kind:outer?'wall':'pillar'});
      if(outer&&Math.max(az,az+dz)>-22.3){
        const ox=flipped?nx:-nx,oz=flipped?nz:-nz;
        const X=ax+dx,Z=az+dz,y=skullTunnelFloor(az),Y=skullTunnelFloor(Z);
        const p=[ax,y,az,X,Y,Z,ax+ox*.12,y+4.04,az+oz*.12,X+ox*.12,Y+4.04,Z+oz*.12];
        parts.push({g:tMesh(p,flipped?[0,1,2,1,3,2]:[0,2,1,1,2,3]),kind:'cap'});
      }
    }
  }
  if(SKULL_EXIT_ON)parts.push(...skullExitBuild(low));
  return parts;
}
const tStone=new THREE.Color();
export function skullTunnelPigment(p,kind){
  const {x,y,z}=p;
  if(kind==='cap')return cavePigment(p);
  const course=Math.sin(y*8.7+.46*x-.41*z+.41*Math.sin(x*.91+z*.4));
  const salt=Math.sin(x*2.35+y*3.81+z*1.08)*Math.sin(z*.68-x*.40);
  let warmth=0;
  for(const [lx,lz] of SKULL_TUNNEL_LAMPS){
    const a=(lx-x)**2+(lz-z)**2+(tunnelFloor(lx,lz)+2.15-y)**2;
    warmth+=1.15/(1+.145*a);
  }
  const deep=kind==='vault'?.69:kind==='floor'?.94:kind==='pillar'?.83:.89;
  const grain=.89+.11*course+.095*salt;
  tStone.setHex(kind==='floor'?0x716b59:kind==='pillar'?0x69787b:0x707773);
  tStone.setRGB(tStone.r*deep*grain*(.87+1.24*warmth),tStone.g*deep*grain*(.96+.69*warmth),tStone.b*deep*grain*(1.04+.36*warmth));
  return tStone.getHex();
}

export function caveEnvelope(low, strata=false, tunnels=false) {
  const pieces=[];
  const shape=(u,v)=>Math.sin(u*5.8+v*3.1)*.18+Math.sin(u*12.7-v*3.0)*.10;
  const edge=(u,v)=>Math.sin(Math.PI*u)*Math.sin(Math.PI*v);
  // Broad sediment shelves, eroded before the final rock cap. All offsets
  // recede beyond the established clear planes and vanish at shared edges.
  const course=(u,v)=>{
    const phase=55*v+1.36*Math.sin(u*4.7)+.49*Math.sin(u*13.5);
    const bedding=.16*Math.cos(phase)+.055*Math.cos(2.07*phase+.3);
    return .47+bedding+.17*shape(u,v)+.07*Math.cos(u*17-v*13);
  };
  const rock=strata&&!low?3:0;
  function panel(sizeU,sizeV,point,flip=false,mid=0,inside=false) {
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
    pieces.push({g,mid,inside});
  }
  const uN=low?10:17, vN=low?6:11, x0=6.5, zb=-12.5, z0=5.4;
  // Inner geometry varies only toward its solid side. No face protrudes
  // into the nominal 13 m x 18 m x 7 m chamber.
  for(const side of [-1,1]){
    panel(uN,vN,(u,v)=>[side*(x0+(strata?mix(.44+shape(u,v),course(u,v),.40):.44+shape(u,v))*edge(u,v)),7*v,mix(zb,z0,u)],side===-1,rock,true);
    panel(uN,vN,(u,v)=>[side*(x0+.52+(.65+shape(u,v))*edge(u,v)),7.75*v,mix(zb-.52,z0+.62,u)],side!==-1);
  }
  if(tunnels){
    // Two parallel faces with an open rock heading left of the old altar.
    for(const inside of [true,false]){
      const ext=inside?x0:x0+.52, H=inside?7:7.75, Z=inside?zb:zb-.52;
      const [A,B]=T_MOUTH;
      for(const [l,r] of [[-ext,A],[B,ext]])
        panel(low?5:8,vN,(u,v)=>[mix(l,r,u),H*v,Z-(inside?.27:.42)*edge(u,v)],!inside,inside?rock:0,inside);
      panel(low?4:6,low?2:4,(u,v)=>[mix(A,B,u),mix(3.62,H,v),Z],!inside,inside?rock:0,inside);
    }
  }else{
  panel(uN,vN,(u,v)=>[mix(-x0,x0,u),7*v,zb-(strata?mix(.45+shape(u,v),course(u,v),.40):.45+shape(u,v))*edge(u,v)],false,rock,true);
  panel(uN,vN,(u,v)=>[mix(-x0-.52,x0+.52,u),7.75*v,zb-.52-(.55+shape(u,v))*edge(u,v)],true);
  }
  panel(uN,vN,(u,v)=>[mix(-x0,x0,u),7+(strata?course(v,u)*1.43:.39+shape(u,v))*edge(u,v),mix(zb,z0,v)],false,rock,true);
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
    const X=mix(px,x,v),Y=mix(py,y,v);
    const bedding=front?.31*Math.sin(beddingPhase(X,Y,r))+.11*Math.cos(Y*2.7-X*.77):0;
    return [X,Y,r+((front?1:-1)*(.17+shape(u,v)*.4)+bedding)*edge(u,v)];
  },!front,rock,!front);
  panel(total,low?2:4,(u,v)=>{
    const [x,y]=profile(walk(u));
    return [x+Math.sign(x)*.12*edge(u,v),y+.08*edge(u,v),mix(z0,z0+.62,v)];
  },false,rock,true);
  return pieces;
}


// Cave-only analytical light bake. The stock color buffer is the receiver:
// no scene lights, shadow maps, materials, textures or GPU attributes are added.
const flameCenters=[[-4,2.6,-6],[4,2.6,-6],[2.6,2.6,-11.8]];
const caveBase=new THREE.Color(), caveOriginal=new THREE.Color();
export function caveBouncedColor(base,p,n){
  const {x,y,z}=p;
  // Cool sky spills through the real aperture. Its off-axis footprint grows
  // and softens into the gallery, while the wall behind the brow occludes it.
  const penetration=Math.max(0,5.68-z), shift=-.55+.24*penetration;
  const angular=(x-shift)/(1.10+.22*penetration);
  const floorSight=(1-smooth(2.55,6.60,y))*(1-smooth(5.48,6.05,z));
  const faceSky=.26+.74*Math.max(0,(n.x*-.22+n.y*.63+n.z*.70));
  const skylight=(1-smooth(.40,11.50,penetration))*Math.exp(-.64*angular*angular)*floorSight*faceSky;
  // Existing flame bulbs are the sources. Wide soft pools approximate the
  // first wall/floor return; smaller directional hits face the source.
  let warmth=0, scatter=0;
  for(const [tx,ty,tz] of flameCenters){
    const dx=tx-x,dy=ty-y,dz=tz-z,r2=dx*dx+dy*dy+dz*dz;
    const r=Math.sqrt(r2+.20), diff=Math.max(0,(dx*n.x+dy*n.y+dz*n.z)/r);
    const fall=1-smooth(4.65,8.60,r);
    warmth+=(.37+.63*diff)*(1.34*fall/(1+.154*r2));
    scatter+=.36*fall/(1+.072*r2);
  }
  const darkWall=smooth(4.6,7,Math.abs(x)), darkVault=smooth(3.8,7.2,y);
  const occlusion=.14*darkWall+.13*darkVault+.10*darkWall*(1-smooth(.1,1.32,y));
  const ambient=.72-occlusion;
  const r=caveBase.setHex(base).r,g=caveBase.g,b=caveBase.b;
  const shade=.92+scatter*.20;
  caveBase.setRGB(
    Math.min(1,r*(ambient+warmth*1.21+skylight*.47)*shade + warmth*.076),
    Math.min(1,g*(ambient+warmth*.73+skylight*.73)*shade + warmth*.028),
    Math.min(1,b*(ambient+warmth*.29+skylight*1.16)*shade + skylight*.040)
  );
  // Prevent leaked tint on the outside threshold. Solid exterior shell
  // faces never enter the bake, even where they adjoin one of these points.
  const blend=1-smooth(5.38,6.02,z);
  return caveBase.lerp(caveOriginal.setHex(base),1-blend).getHex();
}

const chalk=new THREE.Color(), weatheredAsh=new THREE.Color(0x627071), erodedBand=new THREE.Color(0xa6977e);
const caveContactMinerals=[[-6.3,2.3],[6.3,-.6],[-6.3,-4.8],[6.3,-6.9],[-6.3,-9.7],[6.3,-10.6],[-4.2,-10.7],[4.2,-10.7]];
export function caveStoneContact(base,p,floor=false){
  const {x,y,z}=p;
  chalk.setHex(base);
  if(floor){
    let occlusion=0;
    for(const [cx,cz] of caveContactMinerals){
      const dx=x-cx,dz=z-cz;
      occlusion=Math.max(occlusion,1-smooth(.12,3.25,dx*dx+dz*dz));
    }
    const edge=smooth(4.6,6.55,Math.abs(x));
    chalk.lerp(weatheredAsh,(.08+.13*edge)*(.2+.8*occlusion));
    chalk.multiplyScalar(1-.20*occlusion-.10*edge);
    return chalk.getHex();
  }
  const dip=Math.sin(y*8.3+z*.49+.42*Math.sin(x*.9)+.27*Math.sin(z*1.57));
  const set=smooth(.63,.98,dip), joint=1-smooth(-.98,-.53,dip);
  const salts=smooth(.1,.78,wave(x+z*.29,y+z*.24));
  chalk.lerp(erodedBand,.14*set*(.52+.48*salts)).lerp(weatheredAsh,.12*joint);
  chalk.multiplyScalar(.91+.12*set-.11*joint);
  return chalk.getHex();
}

const lime = new THREE.Color(), wet = new THREE.Color(0x52656a), vein = new THREE.Color(0x8d8171);
export function cavePigment(p) {
  const {x,y,z}=p;
  if(z>=5.37) {
    // Material continuity between the skull and the sunlit stone jaw.
    // Keeps the fixed portal outline and sealing edges exactly as built.
    const center=1-smooth(2.3,6.75,Math.abs(x)), underBrow=1-smooth(4.76,7.84,y);
    return limestone(x,y,z).multiplyScalar(.97-.22*center*underBrow).getHex();
  }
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
