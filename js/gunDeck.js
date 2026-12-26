// The hold uses the same ship-local metres as the captain's stairs. +Z is
// forward, -X is starboard. No change to the shell, stretch or water mask.
import * as T from 'three';
import {deckGun,gunDimensions} from './navalGuns.js';

const clamp=(a,min,max)=>Math.max(min,Math.min(a,max));
const R=.23;

const atSide=(at,z,hz)=>Math.min(at(z-hz).w,at(z).w,at(z+hz).w);
export function planGunDeck(h,F,room,at){
  const {a,b}=h.loft, mast=room.holdShell.mast;
  if(!Number.isFinite(mast)||mast-2.9<F.bottomZ+1.65||mast+.54>b||
     F.bottomZ-1.26<a||atSide(at,F.bottomZ+.84,.66)<1.43)return;
  const stations=room.holdShell.stations;
  if(!stations?.length)return;
  const wallZ=Math.min(stations[0].z-1.18,mast-2.9,F.bottomZ+clamp((b-F.bottomZ)*.205,2.48,4.7));
  const section=at(wallZ), blocks=h.blocks=[], stores=h.stores=[], guns=h.guns=[];
  h.bulkhead={z:wallZ,y:section.y,top:section.roof,w:section.w,half:.69,
    closed:true,locked:true,slide:0,leaves:[]};
  // Transverse secondary companionway: step in from starboard, descend
  // toward the center aisle. Fit the complete aperture, top approach and
  // lower exit between the actual gun stations, boarding access and mast.
  // Smaller hulls retain their separate cabin companionway.
  const plank=room.holdShell.plankApproach,rope=room.holdShell.rope;
  let L=null,best=-Infinity;
  for(const hz of [.514,.464,.416]){
    for(let dz=-3.65;dz<=3.65;dz+=.065){
      const z=mast+dz;
      if(z-hz<wallZ+.65||z+hz>b-1.05)continue;
      if(plank&&Math.abs(z-plank.z)<hz+.68)continue;
      if(Number.isFinite(rope)&&Math.abs(z-rope)<hz+.46)continue;
      if(stations.some(g=>Math.abs(g.z-z)<room.holdShell.gunRadius+hz+.21))continue;
      const width=atSide(at,z,hz+.12);
      // If the hatch is abreast of the mast, end short of its partner;
      // on the lower level the central aisle opens directly beyond it.
      const nearMast=Math.abs(dz)<hz+.72;
      const bottomX=nearMast?-.78:.08;
      const topX=Math.max(-width+.56,bottomX-2.72),run=bottomX-topX;
      const top=room.deckY(z),low=at(z).y;
      if(run<1.79||top-low<1.65||Math.abs(topX-.32)>width-.20)continue;
      // Avoid a tight 90° turn at the lower exit. The bottom and its
      // clear landing must fit across the same dry below-deck section.
      if(Math.max(Math.abs(bottomX),Math.abs(bottomX+.48))+.27>width)continue;
      const score=run-.14*Math.abs(dz)+.2*hz;
      if(score<=best)continue;best=score;
      L={axis:'x',x:(topX+bottomX)/2,z,hx:run*.5,hz,topX,bottomX,
        topZ:z-hz,bottomZ:z+hz,top,low,count:Math.ceil((top-low)/.193)};
    }
    if(L)break;
  }
  h.stairs=L;
  // Undercroft blocks only the occupied riser structure. The actual bottom
  // tread hands off into the open central lower walkway.
  if(L)blocks.push([L.topX+.12,L.bottomX-.23,L.z-L.hz,L.z+L.hz]);
  const topZ=L?.topZ??mast;
  function store(type,s,z,hx,hz,margin=.13){
    const x=s*(atSide(at,z,hz)-hx-margin);
    if(Math.abs(x)-hx<.53)return;
    const item={type,x,y:at(z).y,z,hx,hz};
    stores.push(item);
    blocks.push([x-hx,x+hx,z-hz,z+hz]);
    return item;
  }
  // A strongbox on the starboard wall, in sight from the bottom tread.
  const chest=store('chest',-1,F.bottomZ+.84,.38,.66);
  h.x=chest.x;h.chest=chest.z;
  store('ledger',-1,F.bottomZ-.65,.32,.61);
  store('cask',1,wallZ-.89,.375,.375);
  for(let i=0,q=F.bottomZ-2.11;q>a+.67;q-=1.24,i++){
    store(i%2?'cask':'freight',-1,q,.383,.49);
    if(q<F.topZ-.69)store(i%2?'freight':'cask',1,q,.375,.49);
  }
  // Each port inherits the visible upper barrel's exact longitudinal
  // station. Never fill a rope gap or move a lower gun independently.
  const lowerCount=room.holdShell.lowerGunCount;
  const lowerStations=lowerCount==null?stations:Array.from({length:Math.min(lowerCount,stations.length)},(_,i)=>stations[lowerCount>1?Math.round(i*(stations.length-1)/(lowerCount-1)):stations.length>>1]);
  for(const {z,i} of lowerStations){
    const v=at(z),w=atSide(at,z,.45);
    const fit=room.holdShell.gunFit||gunDimensions(1,0,.7375*.77,.40);
    // Keep the wheels on the actual sole. Elevate the casting about its
    // trunnions to clear the waterline; the bed never floats.
    const base=v.y, axis=base+fit.axis;
    const center=fit.rear+.39*(fit.front-fit.rear), tip=fit.front-center;
    // The Brigantine has a real raised sole (not gun pedestals); larger
    // hulls already have enough freeboard. Keep the casting near the normal
    // game broadside's elevation instead of pointing a prop toward the sky.
    // Existing aim/ballistics remain unchanged. The conservative static
    // freeboard calculation is for a flat, normally floating vessel.
    const rest=room.holdShell.gunPitch??Math.atan(9.375/48), dryMouth=.10-(.17*(room.holdShell.gunDepth||3.6)-.60);
    const rise=Math.min(tip*.38,Math.max(tip*Math.sin(rest),dryMouth-axis));
    const pitch=Math.asin(rise/tip), tipX=tip*Math.cos(pitch);
    const outer=room.holdWidth(axis+rise,z),reach=Math.max(w-.18,outer+.23-center-tipX);
    const depth=Math.max(.40,w-(reach+fit.rear));
    const gx=reach+fit.rear-.38;
    const portY=axis+Math.tan(pitch)*Math.max(0,outer-reach-center);
    const portHalf=Math.max(.28,fit.r+.09), portHalfY=Math.max(.31,fit.r/Math.cos(pitch)+.08);
    guns.push({z,i,w,x:reach,base,axis,outer,y:v.y,depth,gx,pitch,portY,portHalf,portHalfY});
    for(const side of [-1,1]){
      const inner=reach+fit.rear-.04, half=Math.max(fit.width,.38);
      blocks.push([side<0?-v.w:inner,side<0?-inner:v.w,z-half,z+half]);
      blocks.push([side*gx-.193,side*gx+.193,z-.188,z+.188]);
    }
  }
  const endGun=Math.max(L?.bottomZ??-Infinity,guns.at(-1)?.z??F.bottomZ);
  for(const s of [-1,1]){
    if(endGun+1.48<b-.77)store(s>0?'shot':'cask',s,endGun+1.48,.34,.37);
    const gap=guns.find((g,i)=>i&&g.z-guns[i-1].z>2.12&&g.z<topZ-.76);
    if(gap)store('shot',s,gap.z-1.085,.32,.258);
  }
}

export function doorBlocked(d){return d.closed||d.slide<.999;}
export function cargoBlocked(h,x,z){
  const d=h.bulkhead;
  if(!d)return Math.abs(x)<.59&&Math.abs(z-h.chest)<.34;
  if(Math.abs(z-d.z)<.405&&(doorBlocked(d)||Math.abs(x)>d.half-R-.015))return true;
  for(const q of h.blocks){
    if(z<=q[2]-R||z>=q[3]+R)continue;
    const a=Math.max(q[0]-x,0,x-q[1]),b=Math.max(q[2]-z,0,z-q[3]);
    if(a*a+b*b<R*R)return true;
  }
  return false;
}
export function cargoControl(h,x,y,z){
  const d=h?.bulkhead;
  if(!d)return null;
  if(Math.abs(y-d.y)<.36&&Math.abs(x)<1.02&&Math.abs(z-d.z)<1.33)return 'door';
  if(z<d.z-.42&&Math.abs(y-h.stores[0].y)<.36&&Math.hypot(x-h.x,z-h.chest)<1.13)return 'chest';
  return null;
}
// Only the captain is given controls. Locking also closes the leaves.
// Block both close and lock if the captain is standing in the opening.
export function commandBulkhead(d,lock,z){
  if(!lock&&d.locked)return 'UNLOCK STORAGE FIRST';
  if(!d.closed&&Math.abs(z-d.z)<.46)return 'STEP CLEAR OF THE DOOR';
  if(lock){
    d.locked=!d.locked;
    if(d.locked)d.closed=true;
    return d.locked?'STORAGE LOCKED':'STORAGE UNLOCKED';
  }
  d.closed=!d.closed;
  return d.closed?'STORAGE CLOSED':'STORAGE OPEN';
}
export function advanceBulkhead(d,dt){
  if(!d)return;
  const target=d.closed?0:1;
  if(target===d.slide)return;
  d.slide=clamp(d.slide+(target?1:-1)*3.1*dt,0,1);
  const a=d.slide*d.slide*(3-2*d.slide);
  for(const {mesh,sign} of d.leaves)mesh.position.x=sign*(d.half+.026)*a;
}

// Clip the existing smooth timber triangles against the exact port window.
// Preserve all unaffected triangles, UVs and interpolated normals, and retain
// the original indexed source on small classes.
export function cutGunPorts(geometry,guns,dy=0,dz=0){
  if(!guns?.length)return geometry;
  const A=geometry.attributes, ids=geometry.index?.array, n=ids?.length??A.position.count;
  const positions=Array.from(A.position.array),uv=Array.from(A.uv.array),normals=Array.from(A.normal.array),out=[];
  const sample=i=>[A.position.getX(i),A.position.getY(i),A.position.getZ(i),A.uv.getX(i),A.uv.getY(i),A.normal.getX(i),A.normal.getY(i),A.normal.getZ(i)];
  const split=(poly,k,v,dir)=>{let inside=[],outside=[];for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],d=(a[k]-v)*dir,e=(b[k]-v)*dir,yes=d>=0;
    (yes?inside:outside).push(a);
    if(yes!==(e>=0)){const t=d/(d-e),p=a.map((x,j)=>x+(b[j]-x)*t);inside.push(p);outside.push(p);}
  }return [inside,outside]};
  const emit=poly=>{if(poly.length<3)return;const ix=positions.length/3;for(const v of poly){positions.push(...v.slice(0,3));uv.push(...v.slice(3,5));normals.push(...v.slice(5));}for(let j=1;j<poly.length-1;j++)out.push(ix,ix+j,ix+j+1)};
  // A completely outside triangle keeps its original index bytes. Test its
  // exact inclusive bounds before allocating full 8-component vertex samples.
  // All window planes are fixed for this call; once a triangle might overlap,
  // use the same original polygon splitter and preserve the same plane order.
  const ports=guns.map(g=>{
    const z=g.z-dz,y=g.portY-dy,zh=g.portHalf,yh=g.portHalfY;
    const z0=z-zh,z1=z+zh,y0=y-yh,y1=y+yh;
    return {z0,z1,y0,y1,planes:[[2,z0,1],[2,z1,-1],[1,y0,1],[1,y1,-1]]};
  });
  const p=A.position;
  for(let i=0;i<n;i+=3){
    const a=ids?ids[i]:i,b=ids?ids[i+1]:i+1,c=ids?ids[i+2]:i+2;
    const ay=p.getY(a),by=p.getY(b),cy=p.getY(c),az=p.getZ(a),bz=p.getZ(b),cz=p.getZ(c);
    const ymin=Math.min(ay,by,cy),ymax=Math.max(ay,by,cy),zmin=Math.min(az,bz,cz),zmax=Math.max(az,bz,cz);
    let first=0;
    while(first<ports.length){
      const {z0,z1,y0,y1}=ports[first];
      if(!(zmax<=z0||zmin>=z1||ymax<=y0||ymin>=y1))break;
      first++;
    }
    if(first===ports.length){out.push(a,b,c);continue;}
    const original=[a,b,c];let polys=[original.map(sample)],modified=false;
    for(let port=first;port<ports.length;port++){
      const {z0,z1,y0,y1,planes}=ports[port],next=[];
      for(let poly of polys){
        if(poly.every(v=>v[2]<=z0)||poly.every(v=>v[2]>=z1)||poly.every(v=>v[1]<=y0)||poly.every(v=>v[1]>=y1)){next.push(poly);continue;}
        // Preserve every polygon outside the four window planes.
        modified=true;
        for(const [k,v,dir] of planes){
          const [inside,outside]=split(poly,k,v,dir);if(outside.length>=3)next.push(outside);poly=inside;if(poly.length<3)break;
        }
      }
      polys=next;if(!polys.length)break;
    }
    if(modified)polys.forEach(emit);else out.push(...original);
  }
  const geo=new T.BufferGeometry();geo.userData={...geometry.userData};geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));geo.setIndex(out);geometry.dispose();return geo;
}
export function fitBattery(body,h,lite,gold,fit){
  if(!h?.guns?.length)return null;
  const gun=deckGun(fit,lite,gold,true),p=new T.Vector3(),q=new T.Quaternion(),m=new T.Matrix4(),up=new T.Vector3(0,1,0),s=new T.Vector3(1,1,1),r=new T.Quaternion(),roll=new T.Vector3(0,0,1);
  const truck=new T.InstancedMesh(gun.geometry,gun.material,h.guns.length*2), casting=new T.InstancedMesh(gun.barrel,gun.material,h.guns.length*2);
  const root=new T.Group();root.name='lower-live-battery';root.add(truck,casting);body.add(root);
  for(const mesh of [truck,casting]){mesh.name='lower-live-cannon';mesh.userData.sharedGeo=true;mesh.userData.noMerge=true;mesh.userData.dispose=()=>mesh.dispose();mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);}
  const center=fit.front-gun.tip, muzzles={port:[],star:[]},seats=[], active=new Set();
  function matrix(seat,t){
    const {g,sx,i,marker}=seat, kick=seat.kick==null?0:.105*Math.exp(-t*8)*Math.max(0,1-t*.9);
    const x=sx*(g.x+center-kick);
    q.setFromAxisAngle(up,sx<0?Math.PI:0);
    p.set(x,g.base,g.z);truck.setMatrixAt(i,m.compose(p,q,s));
    p.y=g.axis;r.setFromAxisAngle(roll,g.pitch);q.multiply(r);casting.setMatrixAt(i,m.compose(p,q,s));
    marker.position.set(x+sx*(gun.tip+.04)*Math.cos(g.pitch),g.axis+(gun.tip+.04)*Math.sin(g.pitch),g.z);
  }
  for(const g of h.guns)for(const sx of [-1,1]){
    const marker=new T.Object3D(),seat={g,sx,i:seats.length,marker,kick:null};
    marker.userData.station=g.i;marker.userData.lowerGun=true;marker.userData.kick=()=>{seat.kick=performance.now();active.add(seat)};
    root.add(marker);muzzles[sx>0?'port':'star'].push(marker);seats.push(seat);matrix(seat,10);
  }
  truck.instanceMatrix.needsUpdate=casting.instanceMatrix.needsUpdate=true;truck.computeBoundingSphere();casting.computeBoundingSphere();
  return {muzzles,tick(){if(!active.size)return;const now=performance.now();for(const seat of active){
    const t=(now-seat.kick)/1000;matrix(seat,t);if(t>1.12){seat.kick=null;active.delete(seat)}
  }truck.instanceMatrix.needsUpdate=casting.instanceMatrix.needsUpdate=true;}};
}

// All props except the moving doors share the existing timber
// batch. Positions below are measured from the hold sole, in ship space.
export function dressHold(kit,p,opts){
  for(const _ of gunDeckArt(kit,p,opts)){}
}
export function* gunDeckArt(kit,p,{propsOnly=false,deferProps=false}={}){
  const {add,box,lite,batch}=kit,h=p.hold,d=h.bulkhead,L=h.stairs;
  if(!d)return;
  const half=Math.PI/2, zero=[0,0,0],n=lite?8:14;
  const B=(m,x,y,z,w,t,l,rot=zero,bevel=0)=>box(m,x,y-p.floor,z-p.z,w,t,l,rot,bevel);
  const A=(m,g,x,y,z,rot=zero,s)=>add(m,g,[x,y-p.floor,z-p.z],rot,s);
  const drum=(m,x,y,z,r,t,rot=zero,r2=r)=>A(m,new T.CylinderGeometry(r,r2,t,n),x,y,z,rot);
  const ring=(m,x,y,z,r,t,rot=zero)=>A(m,new T.TorusGeometry(r,t,lite?4:6,n+4),x,y,z,rot);
  const knob=(m,x,y,z,r)=>A(m,new T.SphereGeometry(r,n,6),x,y,z);
  function light(x,y,z){
    drum('candle',x,y,z,.085,.234);
    for(const k of [-1,1]){
      drum('brass',x,y+.126*k,z,.117,.038);
      for(const s of [-1,1])B('iron',x+.069*s,y,z+.069*k,.014,.23,.014);
    }
    drum('brass',x,y+.187,z,.038,.094,zero,.119);
    ring('iron',x,y+.27,z,.049,.011);
  }
  function strongbox({x,y,z}){
    const s=-Math.sign(x);
      // Barrel lid, brass hasp, pierced lock escutcheon and lift rings.
      B('paint',x-s*.43,y+1.28,z,.076,.673,1.283);
      for(const k of [-1,1]){
        B('teak',x-s*.39,y+1.28+k*.336,z,.106,.058,1.396);
        B('brass',x-s*.34,y+1.28,z+k*.646,.018,.632,.032);
      }
      ring('brass',x-s*.375,y+1.28,z,.242,.018,[0,half,0]);
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4,r=i%2?.148:.225;
        A('gilding',new T.OctahedronGeometry(1),x-s*.35,y+1.28+.5*r*Math.cos(a),z+.5*r*Math.sin(a),[a,0,0],[.021,r*.5,.044]);
      }
      B('ebony',x,y+.096,z,.747,.168,1.296,zero,.026);
      B('teak',x,y+.344,z,.696,.423,1.249,zero,.024);
      for(let i=0;i<3;i++)B('paint',x+s*.351,y+.206+i*.128,z,.025,.119,1.218);
      A('walnut',new T.CylinderGeometry(.357,.357,1.263,n,1,false,-half,Math.PI),x,y+.536,z,[-half,0,0]);
      for(const t of [-1,1]){
        const u=z+t*.48;
        A('brass',new T.CylinderGeometry(.371,.371,.084,n,1,true,-half,Math.PI),x,y+.536,u,[-half,0,0]);
        B('brass',x+s*.36,y+.342,u,.034,.435,.083);
        for(const dy of [.199,.403,.527])knob('iron',x+s*.38,y+dy,u,.021);
        ring('iron',x,y+.36,z+t*.641,.093,.017);
        B('brass',x,y+.412,z+t*.636,.189,.065,.04);
      }
      B('brass',x+s*.351,y+.541,z,.04,.039,1.26);
      B('gilding',x+s*.374,y+.491,z,.056,.224,.216,zero,.025);
      drum('ebony',x+s*.407,y+.52,z,.032,.024,[0,0,half]);
      B('ebony',x+s*.41,y+.482,z,.02,.064,.029);
  }
  if(!propsOnly){
  kit.structure?.(true);
  // Recessed sliding doors disappear into a double-skinned bulkhead.
  const H=d.top-d.y,mid=d.y+H*.5,z=d.z;
  for(const s of [-1,1]){
    const span=d.w-d.half;
    for(const face of [-1,1]){
      const k=z+.113*face, edge=s*(d.half+span*.5);
      B('walnut',edge,mid,k,span+.045,H+.044,.06);
      B('paint',edge,d.y+.524,k+.036*face,span,1.038,.033);
      const boards=Math.ceil(span/.27);
      for(let i=1;i<boards;i++)
        B('ebony',s*(d.half+span*i/boards),mid,k+.052*face,.01,H,.012);
      for(const [dy,t] of [[.087,.15],[1.024,.104],[H-.093,.16]]){
        B('teak',edge,d.y+dy,k+.068*face,span,t,.09);
        B('brass',edge,d.y+dy+.032,k+.117*face,span,.015,.011);
      }
      for(const x of [d.half+.07,d.w-.098]){
        B('ebony',s*x,mid,k+.104*face,.157,H,.121);
        B('teak',s*x,mid,k+.164*face,.102,H,.025);
        for(const dy of [.155,H-.165])B('brass',s*x,d.y+dy,k+.174*face,.158,.072,.03);
      }
      const lx=s*(d.half+.343);
      B('iron',lx,d.top-.60,k+.091*face,.185,.55,.063);
      B('brass',lx,d.top-.328,k+.19*face,.034,.042,.216);
      light(lx,d.top-.61,k+.275*face);
    }
    batch(s<0?4:5);
    const cx=s*d.half*.5;
    B('ebony',cx,mid,z,d.half-.003,H-.018,.078);
    for(const f of [-1,1]){
      const edge=z+f*.045;
      for(let i=0;i<4;i++)
        B(i%2?'walnut':'teak',s*d.half*(i+.5)/4,mid,edge,d.half/4-.009,H-.044,.024);
      for(const dy of [.17,H-.17,.86]){
        B('iron',cx,d.y+dy,edge+.018*f,d.half-.018,.085,.027);
        for(const a of [.065,d.half-.065])knob('brass',s*a,d.y+dy,edge+.032*f,.019);
      }
      B('brass',s*.037,mid,edge+.017*f,.036,H-.04,.018);
      B('brass',s*.152,d.y+1.058,edge+.016*f,.12,.155,.018);
      ring('iron',s*.152,d.y+1.056,edge+.03*f,.066,.015);
      knob('brass',s*.152,d.y+1.114,edge+.031*f,.023);
      // Compass half-stars meet across the centre seam.
      for(let i=1;i<8;i++){
        const a=i*Math.PI/8,r=i%2?.134:i===4?.29:.207;
        A('gilding',new T.OctahedronGeometry(1),s*.5*r*Math.sin(a),d.y+1.52+.5*r*Math.cos(a),edge+.026*f,
          [0,0,-a*s],[.037,r*.5,.013]);
      }
    }
    batch(0);
  }
  B('ebony',0,d.top-.057,z,1.72,.114,.44);
  B('brass',0,d.y+.009,z,1.41,.018,.245);
  // A bound runner marks the cargo side, ending before the bottom step.
  const runner=d.z-p.stair.bottomZ-.63;
  A('carpet',new T.PlaneGeometry(1.15,runner),0,d.y+.012,d.z-.29-runner/2,[-half,0,0]);
  // Open transverse companionway. Every tread shares the exact
  // elevation and coordinates consumed by holdStairLayer. No posts,
  // handrails or protruding trim obstruct the weather-deck walking route.
  if(L){
    const run=L.bottomX-L.topX,rise=L.top-L.low,tread=run/L.count,riser=rise/L.count;
    const angle=Math.atan2(rise,run),wide=L.hz*2;
    for(let i=0;i<L.count;i++){
      const y=L.top-(i+1)*riser,x=L.topX+(i+.5)*tread;
      B('teak',x,y-.044,L.z,tread+.014,.088,wide,zero,.009);
      B('walnut',x-tread/2,y+riser/2-.037,L.z,.047,riser-.057,wide-.025);
      B('brass',x+tread/2,y-.014,L.z,.022,.029,wide-.022);
      if(!lite)for(const k of [-1,1])B('iron',x,y+.002,L.z+k*(L.hz-.089),.026,.007,.026);
    }
    for(const k of [-1,1]){
      const z=L.z+k*L.hz;
      B('walnut',L.x,(L.top+L.low)/2-.105,z,Math.hypot(run,rise),.167,.083,[0,0,-angle]);
      B('teak',L.x,L.top-.166,z,run+.035,.324,.089);
      B('brass',L.x,L.top-.011,z,run+.035,.020,.091);
    }
    B('teak',L.bottomX+.02,L.top-.166,L.z,.046,.324,wide);
    B('brass',L.bottomX+.02,L.top-.011,L.z,.055,.020,wide);
  }
  kit.structure?.(false);
  const chest=h.stores.find(v=>v.type==='chest');
  if(chest)strongbox(chest);
  }
  if(deferProps)return;

  for(const g of h.guns)for(const s of [-1,1]){
    const {z,portY:y,portHalf:hx,portHalfY:hy}=g;
    const inner=s*(g.w-.03),outer=s*(g.outer+.05);
    for(const x of [inner]){
      for(const k of [-1,1]){
        B('teak',x,y+k*(hy+.038),z,.19,.076,2*hx+.16);
        B('iron',x,y,z+k*(hx+.041),.15,2*hy+.08,.082);
      }
    }

    yield;
  }
  for(const {type,x,y,z,hx,hz} of h.stores){
    const s=-Math.sign(x);
    if(type==='chest')continue;
    if(type==='cask'){
      const g=new T.LatheGeometry([[0,0],[.294,.01],[.338,.18],[.357,.457],[.337,.72],[.294,.89],[0,.89]].map(([r,y])=>new T.Vector2(r,y)),n);
      A('teak',g,x,y,z);
      for(const [dy,r] of [[.068,.312],[.253,.354],[.637,.354],[.821,.316]])drum('iron',x,y+dy,z,r,.053);
      drum('walnut',x,y+.89,z,.272,.012);
      drum('brass',x+.14,y+.907,z,.042,.027);
      if(!lite)for(let i=0;i<3;i++)ring('parchment',x,y+.932+.041*i,z,.20-i*.012,.023,[half,0,0]);
    }else if(type==='ledger'){
      for(const k of [-1,1])B('walnut',x,y+.39,z+k*.51,.54,.78,.094);
      B('teak',x,y+.811,z,.637,.103,1.218,zero,.017);
      B('leather',x,y+.876,z-.146,.496,.032,.593,[0,.118,0]);
      B('parchment',x,y+.898,z-.146,.45,.023,.56,[0,.118,0]);
      if(!lite)for(let i=-3;i<=3;i++)B('walnut',x+i*.045,y+.912,z-.146,.007,.005,.412,[0,.118,0]);
      drum('green',x,y+.991,z+.375,.077,.252);
      drum('brass',x,y+1.166,z+.375,.038,.115);
      drum('leather',x,y+1.239,z+.375,.03,.046);
    }else if(type==='freight'){
      for(let i=0;i<2;i++){
        const cy=y+.329+i*.658;
        B(i?'walnut':'teak',x,cy,z,.676,.651,.876);
        for(const k of [-1,1]){
          B('iron',x,cy+.255*k,z,.702,.064,.919);
          B('teak',x+s*.349,cy,z+k*.411,.051,.642,.068);
        }
        B('teak',x+s*.36,cy,z,.048,.086,.94,[.562,0,0]);
      }
    }else{
      B('walnut',x,y+.116,z,hx*2,.228,hz*2);
      for(let i=0;i<3;i++)for(const k of [-1,1])knob('iron',x+(i-1)*.18,y+.299,z+k*.092,.089);
      for(const k of [-1,1])knob('iron',x+k*.092,y+.427,z,.089);
    }
    yield;
  }
}
