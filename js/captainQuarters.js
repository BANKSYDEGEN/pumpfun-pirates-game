import {gunDeckArt} from './gunDeck.js';
import { fitOut, quartersPlan } from './shipAccess.js';
// A full-width cabin underneath the helm. Local +Z runs from the windows
// towards the bow. The three glazed walls are part of the room itself.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildBerth } from './captainBerth.js';
import { buildChartDesk } from './chartDesk.js';
import { cabinSurface, finishPiece } from './quartersFinish.js';

// Both batches are independent of the exterior skin. Keep only the two most
// recent idle layouts. Live ships also index their existing immutable buffers
// without adding a reference; an evicted but still-drawn layout can be
// reused by another arrival rather than baked and uploaded again.
const cabins=new Map(), residentCabins=new Map();
function releaseCabin(cabin){
  if(--cabin.refs!==0)return;
  if(residentCabins.get(cabin.key)===cabin)residentCabins.delete(cabin.key);
  for(const geometry of cabin.geometries)geometry.dispose();
  cabin.chartGeometry?.dispose();
  cabin.cancelDecor?.();
  for(const g of cabin.lateGeometry||[])g.dispose();
}

export function buildQuarters(body,route,{lite,shadows,wallAt,deckY,holdWidth,holdShell,aft,split}){
  const base=deckY(aft), L=split-aft, H=route.lower.top-base;
  const B=wallAt(split)+.09,W=B-.20;
  const {door}=route;
  const shapeKey=[!!lite,base,aft,L,H,B,door.z,door.y,door.height,holdShell?.singleDeck,holdShell?.start,holdShell?.end,holdShell?.mast,holdShell?.rope,holdShell?.gunRadius,holdShell?.gunFloorLift,holdShell?.gunPitch,JSON.stringify(holdShell?.gunFit||null),holdShell?.plankApproach?.z,holdShell?.plankApproach?.start,holdShell?.stations?.map(g=>g.z).join(",")].join('|');
  const room=route.room={z:aft, floor:base, length:L, half:W, height:H, windows:[], aisle:1.1, holdWidth, holdShell, deckY};
  route.plan=quartersPlan(route);
  // The fitted plan includes the interior loft, gun stations and the
  // optional secondary hatch. Different plans must never reuse a cabin.
  const key=shapeKey+'|'+JSON.stringify(route.plan);
  let cabin=cabins.get(key);
  if(cabin)cabins.delete(key);
  else if((cabin=residentCabins.get(key)))cabin.refs++; // restore LRU reference
  else{
    cabin=bakeCabin(room,B,door,lite,route.plan);
    cabin.key=key;
    residentCabins.set(key,cabin);
  }
  cabins.set(key,cabin);
  if(cabins.size>2){
    const [oldest,expired]=cabins.entries().next().value;
    cabins.delete(oldest);
    releaseCabin(expired);
  }
  room.windows=cabin.windows.map(w=>({...w}));
  const group=new THREE.Group();
  group.name='captain-quarters';group.position.set(0,base,aft);body.add(group);
  cabin.refs++;
  group.userData.dispose=function(){
    delete this.dispose;
    releaseCabin(cabin);
  };
  if(cabin.prepareDecor){
    let details=null;
    route.warmGunDeckDressing=()=>cabin.prepareDecor();
    route.showGunDeckDressing=visible=>{
      if(!details&&!visible)return false;
      if(!details){
        if(!cabin.decorReady)return false; // no synchronous generation inside the player's step
        details=new THREE.Group();details.name='owned-lower-storage-and-station-decor';
        for(const geometry of cabin.lateGeometry){
          const mesh=new THREE.Mesh(geometry,cabinSurface(false,lite));
          mesh.userData.cabinMaterial=mesh.material;
          mesh.userData.sharedGeo=true;mesh.userData.noMerge=true;
          mesh.receiveShadow=shadows;details.add(mesh);
        }
        group.add(details);
      }
      details.visible=visible;
      return true;
    };
  }
  if(cabin.chartGeometry){
    const mesh=new THREE.Mesh(cabin.chartGeometry,cabinSurface(false,lite));
    mesh.name="quarters.chart-display";mesh.userData.cabinMaterial=mesh.material;mesh.userData.noMerge=true;mesh.userData.sharedGeo=true;mesh.receiveShadow=shadows;group.add(mesh);
  }
  route.leaves=[];
  for(let i=0;i<cabin.geometries.length;i++){
    const material=cabinSurface(i===1,lite);
    const mesh=new THREE.Mesh(cabin.geometries[i],material);
    mesh.name=['quarters.fittings','quarters.glass','portLeaf','starboardLeaf','store.left','store.right'][i];
    mesh.castShadow=!i&&shadows;mesh.receiveShadow=!i&&shadows;
    mesh.userData.cabinMaterial=material;
    mesh.userData.noMerge=true;
    mesh.userData.sharedGeo=true;
    if(i===2||i===3){
      const sign=i===2?-1:1,hinge=new THREE.Group();
      hinge.position.set(sign*.635,door.y-base,door.z-aft);
      mesh.position.copy(hinge.position).multiplyScalar(-1);
      group.add(hinge);hinge.add(mesh);route.leaves.push({hinge,sign});
    }else{
      if(i===4||i===5)route.plan.hold.bulkhead.leaves.push({mesh,sign:i===4?-1:1});
      group.add(mesh);
    }
  }
}

function bakeCabin(room,B,door,lite,plan){
  const {z:aft,floor:base,length:L,half:W,height:H,windows}=room;
  const size=[W,L,H], zero=[0,0,0], unit=new THREE.BoxGeometry(1,1,1);
  const bins=[[],[],[],[]], m=new THREE.Matrix4(), q=new THREE.Quaternion(), e=new THREE.Euler();
  let batch=0,chartOnly=false,structure=true; const chartParts=[];
  // Bake positions, normals and finish selectors into two indexed batches.
  function add(key,src,pos=zero,rot=zero,scale=[1,1,1]){
    const g=src.clone();
    m.compose(new THREE.Vector3(...pos),q.setFromEuler(e.set(...rot)),new THREE.Vector3(...scale));
    g.applyMatrix4(m);
    if(!g.attributes.normal)g.computeVertexNormals();
    if(!g.index)g.setIndex(Array.from({length:g.attributes.position.count},(_,i)=>i));
    finishPiece(g,key,size,structure);
    if(src.userData.hold){
      const h=src.userData.hold,d=h.bulkhead,pos=g.attributes.position,rgb=g.attributes.color;
      // These factors live in the cached vertex colors, costing no per-frame
      // shadow lights. The local x/z coordinates travel with a rolling ship.
      for(let i=0;i<pos.count;i++){
        const x=pos.getX(i),y=base+pos.getY(i),z=aft+pos.getZ(i);
        const floor=key==='floor'&&y<d.y+.79;
        let shade=key==='floor'?floor?.87:.52:.73;
        if(floor){
          let dist=Math.min(z-h.aft,h.fore-z,Math.abs(z-d.z));
          for(const b of h.blocks){
            const dz=Math.max(0,b[2]-z,z-b[3]);
            if(dz>=.7)continue;
            const dx=Math.max(0,b[0]-x,x-b[1]);
            dist=Math.min(dist,Math.sqrt(dx*dx+dz*dz));
          }
          shade*=.28+.72*Math.min(1,dist*1.95);
        }
        const a=Math.abs(x)-1.03,b=z-d.z;
        const glow=.9/(1+1.5*a*a+1.08*b*b);
        rgb.setXYZ(i,rgb.getX(i)*(shade+glow),rgb.getY(i)*(shade+.51*glow),rgb.getZ(i)*(shade+.17*glow));
      }
    }
    (chartOnly?chartParts:bins[batch || +(key==='glass')]).push(g);
  }
  function box(key,x,y,z,w,h,d,rotation=zero,bevel=0){
    if(!lite && bevel>0) add(key,new RoundedBoxGeometry(w,h,d,1,Math.min(bevel,w*.46,h*.46,d*.46)),[x,y,z],rotation);
    else add(key,unit,[x,y,z],rotation,[w,h,d]);
  }
  const kit={box,add,lite,batch(i){batch=i;bins[i]??=[];},structure(value){structure=value;}};
  // The floor covers the projecting wings of the gallery as well as the
  // regular hull planking. The ceiling follows the underside of the helm.
  const o=plan.opening,hatch=o?o.z-aft:L+.2;
  // Remove the top floor itself as well as the ship's already-cut deck.
  const openingHalf=o?.hx??0,hatchHalf=o?.hz??0,edge=B+.1;
  const front=Math.min(L+.105,hatch-hatchHalf),back=Math.max(-.105,hatch+hatchHalf);
  for(const [a,b] of [[-.105,front],[back,L+.105]])
    if(b>a)box('floor',0,-.052,(a+b)/2,2*edge,.13,b-a);
  const innerA=Math.max(-.105,hatch-hatchHalf),innerB=Math.min(L+.105,hatch+hatchHalf);
  if(innerB>innerA)for(const [a,b] of [[-edge,o.x-openingHalf],[o.x+openingHalf,edge]])
    box('floor',(a+b)/2,-.052,(innerA+innerB)/2,b-a,.13,innerB-innerA);
  box('teak',0,H-.082,L/2,2*B+.19,.145,L+.19);
  box('floor',0,H-.012,L/2,2*B+.23,.018,L+.21);
  const beams=Math.max(3,Math.round(L/.89));
  for(let i=0;i<=beams;i++){
    const z=.1+(L-.2)*i/beams;
    box('walnut',0,H-.209,z,2*B,.155,.157);
    if(!lite){
      box('teak',0,H-.283,z,2*B,.026,.113);
      for(const side of [-1,1]){
        box('walnut',side*(B-.253),H-.423,z,.5,.108,.132,[0,0,-side*.74]);
        box('brass',side*(B-.504),H-.286,z,.058,.042,.165);
      }
    }
  }
  for(const x of [-.58,.58]){
    box('ebony',x,H-.172,L/2,.087,.062,L);
    if(!lite)box('brass',x,H-.203,L/2,.017,.012,L);
  }
  if(!lite)for(let i=0;i<beams;i++){
    const length=(L-.2)/beams;
    const z=.1+length*(i+.5);
    box('paint',0,H-.16,z,1.09,.029,length-.136);
    add('brass',new THREE.OctahedronGeometry(1),[0,H-.177,z],zero,[.057,.019,.101]);
    for(const side of [-1,1])box('brass',0,H-.18,z+side*(length/2-.128),1.03,.015,.017);
  }
  // Join the stair backs to the sides of the cabin and frame the passage.
  for(const s of [-1,1]){
    const w=B-.695;
    box('walnut',s*(.695+w/2),H/2,L,w,H,.114);
    for(const x of [.747,B-.1]){
      box('ebony',s*x,H*.5,L-.075,.116,H,.145);
      box('brass',s*x,2.18,L-.11,.13,.058,.13);
      box('brass',s*x,.20,L-.11,.13,.058,.13);
    }
    if(!lite)for(let i=0;i<3;i++){
      const x=s*(.875+(i+.5)*(w-.3)/3);
      box('teak',x,1.1,L-.062,(w-.3)/3-.055,1.87,.034);
      box('walnut',x,1.1,L-.081,(w-.3)/3-.095,1.76,.024);
    }
    box('ebony',s*(.71+w/2),.105,L-.094,w,.18,.12);
  }
  const opening=2.32;
  box('walnut',0,(H+opening)/2,L,1.48,H-opening,.14);
  box('teak',0,opening+.04,L-.024,1.66,.11,.24);
  box('brass',0,opening+.12,L-.04,1.74,.032,.22);
  // Short hanging oil lantern at the inner doorway.
  const ly=H-.65;
  add('iron',new THREE.CylinderGeometry(.013,.013,.27,5),[0,ly+.27,L-.24]);
  for(const side of [-1,1]){
    add('brass',new THREE.CylinderGeometry(.126,.15,.055,8),[0,ly+side*.147,L-.24]);
    if(!lite)for(const t of [-1,1])box('iron',side*.085,ly,L-.24+t*.085,.014,.30,.014);
  }
  add('candle',new THREE.CylinderGeometry(.094,.108,.255,8),[0,ly,L-.24]);

  function gallery(side,span,count){
    const angle=side*Math.PI/2, axes=[0,-angle,0];
    // Local -Z faces out of this wall. Port reads left to right along +Z.
    const pt=(u,y,d)=>side?[side*(B-d),y,L/2+side*u]:[u,y,d];
    const slab=(key,u,y,d,w,h,t)=>box(key,...pt(u,y,d),w,h,t,axes);
    const path=(key,coords,r,seg=8)=>{
      const vs=coords.map(c=>new THREE.Vector3(...pt(...c)));
      add(key,new THREE.TubeGeometry(new THREE.CatmullRomCurve3(vs),seg,r,5));
    };
    const full=span/2, sill=.89, crown=H-.37, spring=crown-.20;
    const pitch=(span-.36)/count;
    // Closed timber spandrels stop at the real openings. There is no wall
    // or hidden plate behind a single light.
    slab('walnut',0,(sill-.15)/2,0,span+.15,sill+.15,.185);
    slab('paint',0,(H+.94+crown)/2,0,span+.13,H+.94-crown,.181);
    slab('paint',0,.384,-.115,span+.08,.505,.083);
    slab('teak',0,H-.22,.077,span,.31,.09);
    slab('walnut',0,H+.44,.081,span,.89,.07);
    for(const y of [.035,.717,sill-.055,crown+.043,H+.018,H+.865]){
      slab('walnut',0,y,-.052,span+.22,.12,.217);
      slab('brass',0,y+.026,-.16,span+.24,.037,.049);
      if(!lite)slab('teak',0,y-.053,-.153,span+.24,.025,.056);
    }
    slab('teak',0,sill-.043,.046,span,.10,.293);
    slab('brass',0,H+.935,0,span+.13,.055,.242);
    // Recessed cherry panels inside and a continuous cap below the glass.
    if(lite)slab('ebony',0,.104,.106,span,.13,.062);
    else {
      // Genuine gallery kickboard: deep enough to screen the fastener ends.
      slab('ebony',0,.096,.135,span,.177,.115);
      slab('teak',0,.052,.197,span,.081,.034);
    }
    slab('teak',0,.191,.124,span,.034,.072);
    for(let i=0;i<count;i++){
      const u=(i-(count-1)/2)*pitch;
      slab('teak',u,.486,.101,pitch-.057,.518,.041);
      slab('walnut',u,.49,.122,pitch-.110,.456,.026);
      if(!lite)slab('ebony',u,.485,.137,pitch-.215,.335,.016);
    }

    for(let i=0;i<=count;i++){
      const u=(i-count/2)*pitch;
      slab('walnut',u,(crown+sill)/2,0,.126,crown-sill+.048,.189);
      slab('teak',u,(crown+sill)/2,.099,.059,crown-sill,.048);
      slab('brass',u,(crown+sill)/2,-.107,.044,crown-sill,.055);
      if(!lite)for(const y of [sill+.036,spring-.028]){
        slab('brass',u,y,-.10,.133,.058,.09);
        slab('walnut',u,y+.04,.105,.112,.045,.069);
      }
      if(i===count)break;
      const mid=u+pitch/2, w=pitch-.105, r=w/2;
      const arch=(f)=>spring+.20*Math.sqrt(Math.max(0,1-f*f));
      const n=lite?6:12;
      // Lintel infill follows the exact same ellipse as the architrave.
      const curve=[],P=[],idx=[];
      for(let j=0;j<=n;j++){
        const f=-1+j*2/n,U=mid+f*r,Y=arch(f);
        curve.push([U,Y,-.098]);
        for(const d of [-.078,.078])P.push(...pt(U,Y,d),...pt(U,crown+.02,d));
        if(j){
          const b=j*4;
          for(const [a,c] of [[0,1],[2,3],[0,2]])idx.push(b+a-4,b+c-4,b+a,b+a,b+c-4,b+c);
        }
      }
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(idx);
      add('walnut',g);
      path('brass',curve,.034,n);
      if(!lite)path('teak',curve.map(([x,y])=>[x,y,.084]),.046,n);
      // A single clear pane behind the wood muntins. Side sashes face
      // sideways and the stern sashes face aft. Both are transparent inwards.
      add('glass',new THREE.PlaneGeometry(w+.02,crown-sill),pt(mid,(sill+crown)/2,0),axes);
      for(let j=1;j<3;j++){
        const f=j*2/3-1;
        slab('ebony',mid+r*f,(arch(f)+sill)/2,0,.027,arch(f)-sill+.007,.048);
      }
      for(let j=1;j<4;j++)slab('ebony',mid,sill+(crown-sill)*j/4,0,w+.025,.029,.056);
      const [x,y,z]=pt(mid,sill+(crown-sill)*.385,0);
      windows.push({side,x,y:y+base,z:z+aft,width:w,height:crown-sill});
      if(!lite){
        slab('brass',mid,.375,-.162,pitch-.12,.021,.04);
        for(const s of [-1,1]) {
          path('gilding',[[mid,.39,-.19],[mid+s*.20*pitch,.52,-.175],[mid+s*.33*pitch,.41,-.189],[mid+s*.23*pitch,.32,-.177],[mid+s*.20*pitch,.395,-.169]],.021,9);
        }
        add('brass',new THREE.OctahedronGeometry(.075),pt(mid,.374,-.196),axes,[1,1.4,.59]);
      }
    }
    for(const s of [-1,1]){
      slab('walnut',s*(full-.08),H/2,0,.24,H+.005,.24);
      slab('teak',s*(full-.078),H/2,-.119,.156,H+.038,.119);
      slab('brass',s*(full-.078),H/2,-.18,.038,H+.14,.033);
      slab('ebony',s*(full-.075),H+.44,.016,.192,.92,.208);
      // Curved knees below the overhanging sill.
      if(!lite)path('walnut',[[s*(full-.25),.025,-.043],[s*(full-.25),-.2,.04],[s*(full-.29),-.45,.29],[s*(full-.38),-.63,.33]],.096);
    }
    for(let i=0;i<count;i++){
      const u=(i-(count-1)/2)*pitch;
      slab('ebony',u,H+.432,-.1,pitch-.037,.598,.067);
      slab('paint',u,H+.432,-.135,pitch-.104,.49,.023);
      if(lite)continue;
      const v=H+.43;
      // Paired scrolls carved in relief instead of a printed frieze.
      if(!side && Math.abs(u)<.34)continue;
      for(const s of [-1,1]){
        const x=f=>u+s*pitch*f;
        path('brass',[[u,v-.185,-.158],[x(.06),v-.04,-.192],[x(.26),v+.17,-.198],[x(.36),v+.085,-.176],[x(.285),v+.012,-.175],[x(.235),v+.052,-.182]],.024,11);
        path('teak',[[x(.075),v-.094,-.167],[x(.145),v-.012,-.176],[x(.27),v-.108,-.197],[x(.37),v-.068,-.18]],.032,7);
      }
      add('gilding',new THREE.OctahedronGeometry(.077),pt(u,v+.085,-.178),axes,[.81,1.65,.59]);
    }
  }
  const bays=W>2.63?7:W>1.95?5:3;
  gallery(0,2*B,bays);
  for(const s of [-1,1])gallery(s,L,Math.max(3,Math.min(7,Math.round((L-.36)/.92))));
  // Stern compass rose and swept volutes, on the timber above the real glass.
  const sy=H+.446;
  add('ebony',new THREE.CylinderGeometry(.394,.45,.145,24),[0,sy,-.229],[Math.PI/2,0,0]);
  add('brass',new THREE.TorusGeometry(.371,.031,5,26),[0,sy,-.313]);
  for(let i=0;i<(lite?8:16);i++){
    const a=i*Math.PI/(lite?4:8), r=i%2?.20:.354;
    add(i%2?'teak':'gilding',new THREE.OctahedronGeometry(1),[r*.5*Math.sin(a),sy+r*.5*Math.cos(a),-.324],[0,0,-a],[.044,r*.52,.051]);
  }
  add('brass',new THREE.SphereGeometry(.095,10,6),[0,sy,-.351]);
  // Separate, cached door leaves pivot on their outer stiles.
  const dz=door.z-aft, dy=door.y-base, dh=door.height;

  for(const s of [-1,1]){
    batch=s<0?2:3; box('ebony',s*.317,dy+dh/2,dz,.634,dh+.01,.10);
    const x=s*.314;
    box('walnut',x,dy+dh/2,dz+.052,.612,dh-.044,.056);
    for(const [cy,h] of [[.533,.705],[1.604,1.055]]){
      box('teak',x,dy+cy,dz+.086,.484,h,.061);
      box('ebony',x,dy+cy,dz+.118,.399,h-.09,.017);
      box(lite?'walnut':'paint',x,dy+cy,dz+.131,.361,h-.135,.028);
      if(!lite){
        for(const side of [-1,1]){
          box('brass',x+side*.158,dy+cy,dz+.148,.011,h-.19,.012);
          box('brass',x,dy+cy+side*(h-.19)/2,dz+.148,.327,.013,.013);
        }
        add('gilding',new THREE.OctahedronGeometry(.057),[x,dy+cy,dz+.147],zero,[1,1.68,.31]);
      }
    }
    box('brass',s*.552,dy+dh/2,dz+.094,.011,dh-.135,.018);
    for(const h of [.18,1.01,2.151]){
      box('iron',s*.454,dy+h,dz+.147,.34,.061,.022);
      add('brass',new THREE.CylinderGeometry(.029,.029,.159,8),[s*.61,dy+h,dz+.15]);
      if(!lite)for(const u of [.342,.49])add('brass',new THREE.SphereGeometry(.019,7,4),[s*u,dy+h,dz+.168]);
    }
    box('iron',s*.099,dy+1.082,dz+.145,.086,.241,.038);
    add('brass',new THREE.SphereGeometry(.036,10,6),[s*.099,dy+1.134,dz+.186]);
    add('brass',new THREE.TorusGeometry(.062,.013,6,16),[s*.099,dy+1.077,dz+.207]);
    batch=0;
    box('brass',s*.71,dy+.129,dz+.096,.139,.222,.053);
    box('teak',s*.706,dy+dh-.072,dz+.097,.177,.156,.064);
  }
  // Carved fan over a central brass boss. The door has no false lights.
  for(const [key,w,h,z] of [['walnut',1.45,.445,.115],['teak',1.339,.385,.138],['paint',1.276,.332,.158]]){
    box(key,0,dy+dh+.306,dz+z,w,h,.04);
  }
  for(const s of [-1,1])for(let i=1;i<=4;i++){
    box('brass',s*(.152+i*.088),dy+dh+.31,dz+.188,.018,.257-.035*i,.013,[0,0,-s*.85]);
  }
  if(!lite){
    add('brass',new THREE.TorusGeometry(.169,.019,6,24),[0,dy+dh+.304,dz+.201]);
    add('seal',new THREE.CircleGeometry(.165,32),[0,dy+dh+.304,dz+.202]);
  }else{
    add('brass',new THREE.TorusGeometry(.144,.021,6,24),[0,dy+dh+.304,dz+.186]);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      add('gilding',new THREE.OctahedronGeometry(1),[.068*Math.sin(a),dy+dh+.304+.068*Math.cos(a),dz+.188],[0,0,-a],[.022,.075,.025]);
    }
  }
  structure=false;
  // Each end curtain gathers into a braided tie below the arch, leaving
  // the middle of each sash unobstructed. Both faces share the same weave.
  for(const s of [-1,1]){
    const folds=lite?8:24,rows=lite?4:12,P=[],I=[],T=[];
    const sheet=(u,t)=>{
      const gathered=Math.exp(-((t-.39)**2)/.027);
      const drape=.19+.22*t*t-.115*gathered+.04*Math.sin(2*Math.PI*t);
      const wave=Math.sin(7*Math.PI*u+.25*t);
      const looseZ=.196+.065*wave*(1-.67*gathered)+.071*u*u+.031*Math.sin(7*t);
      // Tuck the end curtain into the real teak header (d=.077, thickness
      // .09) instead of leaving its upper pleats floating forward of it.
      // Blend only the last fifth; the braided gather, hem, windows, room
      // collision and compact curtain are unchanged. Same indexed cloth.
      const a=lite?0:Math.max(0,Math.min(1,(t-.78)/.22)),seam=a*a*(3-2*a);
      const stitchedZ=.087+.015*wave+.010*u*u;
      return [s*(B-.165-u*drape-.035*wave),.958+t*(H-1.185)+.024*wave*(1-t),
        looseZ+(stitchedZ-looseZ)*seam];
    };
    for(let j=0;j<=rows;j++)for(let i=0;i<=folds;i++){
      const u=i/folds,t=j/rows,a=P.length/3,b=a-folds-1;
      P.push(...sheet(u,t));T.push(u,t);
      if(i&&j)I.push(b-1,b,a-1,a-1,b,a);
    }
    const curtain=new THREE.BufferGeometry();
    curtain.setAttribute('position',new THREE.Float32BufferAttribute(P,3));
    curtain.setAttribute('uv',new THREE.Float32BufferAttribute(T,2));
    curtain.setIndex(I);curtain.computeVertexNormals();
    add('red',curtain);
    const cord=(pts,r)=>add('brass',new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(v=>new THREE.Vector3(...v))),lite?5:17,r,5));
    cord(Array.from({length:12},(_,i)=>sheet(1,i/11)),.013);
    const y=.958+.39*(H-1.185);
    cord([[s*(B-.1),y+.08,.154],[s*(B-.237),y,.293],[s*(B-.32),y,.195],[s*(B-.292),y-.05,.282],[s*(B-.289),y-.19,.278]],.019);
    add('brass',new THREE.CylinderGeometry(.012,.046,.093,7),[s*(B-.287),y-.21,.278]);
  }
  if(!lite){
    // Pleated pelmet. Follow the actual mullions as the gallery goes from
    // three lights to seven. The scalloped hem is clear of the sight line.
    const pitch=(2*B-.36)/bays;
    box('walnut',0,H-.264,.298,2*B-.25,.156,.158,zero,.021);
    box('brass',0,H-.32,.389,2*B-.25,.023,.026);
    for(let i=0;i<bays;i++){
      const x=(i-bays/2)*pitch, n=16,rows=3;
      const points=[],uv=[],idx=[],hem=[];
      for(let j=0;j<=rows;j++)for(let k=0;k<=n;k++){
        const u=k/n,v=j/rows,fold=Math.cos(8*Math.PI*u),hang=4*u*(1-u);
        const px=x+pitch*u,py=H-.30-(.16+.21*hang+.017*fold)*v;
        const pz=.344+.033*fold*(1.-v*.74)+.046*v+.036*hang*Math.sin(v*Math.PI*2.4);
        const a=points.length/3,b=a-n-1;
        points.push(px,py,pz);uv.push(u,1-v);
        if(k&&j)idx.push(b-1,a-1,b,a-1,a,b);
        if(j===rows)hem.push(new THREE.Vector3(px,py,pz+.008));
      }
      const valance=new THREE.BufferGeometry();
      valance.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
      valance.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
      valance.setIndex(idx);valance.computeVertexNormals();add('red',valance);
      add('brass',new THREE.TubeGeometry(new THREE.CatmullRomCurve3(hem),n,.016,4));
      if(i){
        add('brass',new THREE.CylinderGeometry(.022,.048,.118,7),[x,H-.526,.412]);
        add('gilding',new THREE.OctahedronGeometry(.057),[x,H-.425,.416],zero,[1,1.27,.6]);
      }
    }
    add('walnut',new THREE.CylinderGeometry(.248,.272,.094,24),[0,H-.51,.432],[Math.PI/2,0,0]);
    add('brass',new THREE.TorusGeometry(.235,.019,6,32),[0,H-.51,.481]);
    add('seal',new THREE.CircleGeometry(.23,32),[0,H-.51,.483]);
  }
  // An octant and its suspension cord on the forward bulkhead of the
  // larger cabins. Shallow enough to leave the wardrobe and aisle clear.
  if(!lite&&L>6.5){
    const x=-W*.53,y=1.49,z=L-.183;
    box('teak',x,y,z,1.03,1.32,.087,zero,.024);
    box('ebony',x,y,z-.049,.946,1.24,.024);
    box('paint',x,y,z-.071,.89,1.18,.036);
    add('brass',new THREE.TorusGeometry(.52,.043,6,24,1.378),[x,y+.20,z-.138],[0,0,-Math.PI*.5-.689]);
    const stick=(a,length,rad,col,cy,d)=>{
      const u=length/2;
      add(col,new THREE.CylinderGeometry(rad,rad,length,6),[x+Math.sin(a)*u,y+cy-Math.cos(a)*u,z-d],[0,0,a]);
    };
    for(const s of [-1,1])stick(s*.69,.54,.027,'teak',.20,.139);
    stick(.17,.62,.024,'brass',.20,.178);
    add('brass',new THREE.CylinderGeometry(.068,.068,.071,14),[x,y+.2,z-.173],[Math.PI/2,0,0]);
    add('iron',new THREE.TorusGeometry(.069,.015,5,14),[x,y+.335,z-.132]);
    if(!lite)for(let k=-6;k<=6;k++){
      const a=k*.10;
      box('ivory',x+.52*Math.sin(a),y+.20-.52*Math.cos(a),z-.183,.011,k%2?.031:.066,.012,[0,0,a]);
    }
  }
  // Real island survey in the old clock's place. The gilded oak frame
  // shares the existing fitting batch and uses no cabin lights or collider.
  {
    chartOnly=true;
    const x=(B+.69)/2,z=L-.146,y=1.54,w=1.19,h=.96;
    box('walnut',x,y,z,w+.16,h+.17,.14,zero,.025);
    box('ebony',x,y,z-.077,w+.06,h+.055,.036);
    add('islandChart',new THREE.PlaneGeometry(w,h),[x,y,z-.103],[0,Math.PI,0]);
    for(const t of [-1,1]){
      box('brass',x,y+t*(h/2+.021),z-.111,w+.097,.034,.027);
      box('brass',x+t*(w/2+.023),y,z-.111,.036,h+.067,.027);
      for(const k of [-1,1])
        add('gilding',new THREE.OctahedronGeometry(.035),[x+t*(w/2+.022),y+k*(h/2+.021),z-.13],zero,[1,1,.40]);
    }
  }
  chartOnly=false;
  structure=true;
  if(!lite){
    // Carved relief above the central compass echoes the stern rail.
    for(const s of [-1,1]){
      const crown=[[0,H+.74,-.25],[.43*s,H+.93,-.23],[1.29*s,H+.72,-.19],[s*(B-.63),H+.82,-.18],[s*(B-.10),H+1.08,-.18]];
      for(const [key,r,dy] of [['ebony',.084,0],['brass',.026,.068]]){
        const spline=new THREE.CatmullRomCurve3(crown.map(([x,y,z])=>new THREE.Vector3(x,y+dy,z)));
        add(key,new THREE.TubeGeometry(spline,24,r,7));
      }
    }
  }
  structure=false;
  fitOut(kit,room,door,plan);
  buildChartDesk(kit,room);
  buildBerth(kit,room);
  const runnerWidth=Math.min(1.48,2*(W-1.22));
  // A side hatch need not interrupt the central runner. Low keeps its old geometry.
  const spans=!lite&&(!o||Math.abs(o.x)-o.hx>runnerWidth/2+.035) ? [[.34,L-.34]] :
    [[.34,Math.min(L-.34,hatch-hatchHalf-.035)],[Math.max(.34,hatch+hatchHalf+.035),L-.34]];
  for(const [a,b] of spans){
    if(b-a>.08)add('carpet',new THREE.PlaneGeometry(runnerWidth,b-a),[0,.019,(a+b)/2],[-Math.PI/2,0,0]);
  }
  const merge=list=>{
    try{return mergeGeometries(list,false);}
    finally{for(const g of list)g.dispose();list.length=0;}
  };
  const cabin={geometries:bins.map(merge),chartGeometry:merge(chartParts),windows,refs:1};
  if(plan.hold?.bulkhead){
    cabin.lateGeometry=[];cabin.decorReady=false;
    let iterator=null,finished=false,count=0;
    cabin.prepareDecor=()=>{
      if(cabin.decorReady)return true;
      // At most one station/prop or one merge per frame. The cache entry owns
      // intermediate pieces and can be safe to drop on mesh/cache eviction.
      batch=0;
      if(count>=4||finished&&bins[0].length){
        cabin.lateGeometry.push(merge(bins[0]));count=0;
        return cabin.decorReady=finished;
      }
      if(!iterator)iterator=gunDeckArt(kit,plan,{propsOnly:true});
      finished=iterator.next().done;++count;
      return cabin.decorReady=finished&&!bins[0].length;
    };
    cabin.cancelDecor=()=>{iterator?.return();for(const x of bins[0])x.dispose();bins[0].length=0;};
  }
  return cabin;
}
