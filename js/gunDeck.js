// The hold uses the same ship-local metres as the captain's stairs. +Z is
// forward, -X is starboard. No change to the shell, stretch or water mask.
import * as T from 'three';
import {deckGun} from './navalGuns.js';

const clamp=(a,min,max)=>Math.max(min,Math.min(a,max));
const R=.23;
const carriage={rear:-.64,front:1.72,r:.162,axis:.50,width:.40};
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
  // The second companionway occupies the actual gap at the lookout.
  // The top opens aft. The last tread joins the hold looking forward.
  const aft=stations.filter(g=>g.z<mast).at(-1)?.z??mast-3;
  const fore=stations.find(g=>g.z>mast)?.z??mast+3;
  const start=Math.max(aft+room.holdShell.gunRadius+.422,mast-1.55);
  let stop=Math.min(fore-.86,mast+1.78,b-1.05);
  while(stop>mast+.51&&at(stop+.18).w<1.41)stop-=.08;
  // Retain a wider turn apron between the existing aft cannon and the
  // stair mouth, without moving the lower exit toward the next gun.
  // Only use the spare run; compact hulls keep their existing tread pitch.
  function dimensions(limit){
    const apron=clamp(limit-start-2.16,0,.18);
    const run=Math.min(2.72,limit-start-apron),topZ=clamp(mast-1.28,start+apron,limit-run);
    const bottomZ=topZ+run,z=(topZ+bottomZ)/2;
    const width=atSide(at,z,run/2),hx=width>2.24?.514:.416;
    const x=-Math.min(1.76,Math.max(1.06,width-hx-.086));
    return {run,topZ,bottomZ,z,width,hx,x};
  }
  let q=dimensions(stop);
  const plank=room.holdShell.plankApproach;
  // On the few compact hulls where the plank approach lies across the new
  // stair opening, finish the flight just aft of its real timber approach.
  // Never cut a plank, a supporting floor or a gun station for the stairs.
  if(plank&&plank.z>=q.topZ&&plank.z<q.bottomZ+.04&&
      -q.x+q.hx+.174>plank.start-.18){
    const end=plank.z-.21;
    if(end>mast+.36&&end-start>=1.20)q=dimensions(Math.min(stop,end));
    // A fixed-width class may have additional inboard deck space. Move
    // the whole flight inward as a unit, preserving the mast and plank.
    if(room.holdShell.fleetFit&&plank.z>=q.topZ&&plank.z<q.bottomZ+.04){
      const x=plank.start-.18-q.hx-.174-.025;
      if(x>=q.hx+.76&&x<-q.x)q={...q,x:-x};
    }
  }
  const {run,topZ,bottomZ,z,hx,x}=q;
  const top=room.deckY(topZ),low=at(bottomZ).y;
  // On narrow hulls the old rope bay itself is the only clear spot to
  // jump onto the deck. Do not carve an open stair through that arrival.
  // Its existing, full-height cabin companionway still leads to this hold.
  const rope=room.holdShell.rope;
  const keepRopeLane=!plank&&Number.isFinite(rope)&&rope>=topZ-.48&&rope<=bottomZ+.48;
  const L=keepRopeLane?null:(h.stairs={x,z,hx,hz:run*.5,topZ,bottomZ,top,low,count:Math.ceil((top-low)/.193)});
  // A solid undercroft prevents walking through risers from the side.
  if(L)blocks.push([x-hx,x+hx,topZ+.12,bottomZ-.23]);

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
  for(const {z,i} of stations){
    const v=at(z),w=atSide(at,z,.45);
    const axis=Math.min(v.roof-.382,Math.max(.455,v.y+1.145));
    const outer=room.holdWidth(axis,z),base=axis-carriage.axis;
    // Shorter inboard beds on sloops keep gun crews out of the aisle.
    const depth=clamp(w-1.03,.47,1.02);
    const reach=w-.28*depth;
    const gx=w-depth-.373;
    guns.push({z,i,w,x:reach,base,axis,outer,y:v.y,depth,gx});
    for(const s of [-1,1]){
      const inner=w-depth-.035;
      blocks.push([s<0?-v.w:inner,s<0?-inner:v.w,z-.435,z+.435]);
      blocks.push([s*gx-.193,s*gx+.193,z-.188,z+.188]);
    }
  }
  const endGun=Math.max(L?.bottomZ??-Infinity,guns.at(-1).z);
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

export function fitBattery(body,h,lite,gold){
  if(!h?.guns?.length)return null;
  let mesh=null;
  return visible=>{
    if(!mesh&&!visible)return false;
    if(!mesh){
      // One shared static game mesh, no second volley state/socket/tip.
      // It is only allocated and drawn for the owner below deck.
      const gun=deckGun(carriage,lite,gold),p=new T.Vector3(),k=new T.Vector3(),q=new T.Quaternion(),m=new T.Matrix4(),up=new T.Vector3(0,1,0);
      mesh=new T.InstancedMesh(gun.geometry,gun.material,h.guns.length*2);
      mesh.name='owned-interior-decorative-guns';
      mesh.userData.sharedGeo=true;mesh.userData.noMerge=true;
      mesh.userData.dispose=()=>mesh.dispose();
      let i=0;
      for(const g of h.guns)for(const s of [-1,1]){
        // Stop the decorative metal at its packed port; nothing protrudes into the sea.
        const length=Math.max(.22,(g.outer-.10-g.x)/carriage.front);
        p.set(s*g.x,g.base,g.z);q.setFromAxisAngle(up,s<0?Math.PI:0);k.set(length,1,.842);
        mesh.setMatrixAt(i++,m.compose(p,q,k));
      }
      mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();
      (body.getObjectByName('pvpLift')||body).add(mesh);
    }
    mesh.visible=visible;
    return true;
  };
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
  // Open companionway. The geometry and the walking layer use identical
  // top-of-tread heights. Leave both ends free of lips and foot rails.
  if(L){
  const run=L.hz*2,rise=L.top-L.low,tread=run/L.count,riser=rise/L.count;
  const angle=Math.atan2(rise,run);
  for(let i=0;i<L.count;i++){
    const y=L.top-(i+1)*riser,z=L.topZ+(i+.5)*tread;
    B('teak',L.x,y-.044,z,L.hx*2,.088,tread+.014,zero,.009);
    B('walnut',L.x,y+riser/2-.037,z-tread/2,L.hx*2-.025,riser-.057,.047);
    B('brass',L.x,y-.014,z+tread/2,L.hx*2-.022,.029,.022);
    if(!lite)for(const s of [-1,1])B('iron',L.x+s*(L.hx-.089),y+.002,z,.026,.007,.026);
  }
  for(const s of [-1,1]){
    const x=L.x+s*L.hx;
    B('walnut',x,(L.top+L.low)/2-.105,L.z,.083,.167,Math.hypot(run,rise),[angle,0,0]);
    B('teak',x,L.top-.16,L.z,.089,.324,run+.095);
    B('brass',x,L.top+.012,L.z,.091,.025,run+.099);
    for(let i=0;i<=2;i++){
      const z=L.topZ+.055+i*(run-.11)/2;
      B('ebony',x,L.top+.351,z,.083,.731,.084);
      B('brass',x,L.top+.677,z,.096,.079,.097);
      B('brass',x,L.top+.103,z,.093,.048,.094);
    }
    B('walnut',x,L.top+.748,L.z,.105,.086,run+.057,zero,.014);
    B('brass',x,L.top+.39,L.z,.041,.037,run-.08);
    // Grab rails follow the stair pitch below the handrail.
    B('teak',x,(L.top+L.low)/2+.64,L.z,.063,.073,Math.hypot(run,rise),[angle,0,0]);
    for(const k of [.46,.94])B('iron',x,L.top-rise*k+.287,L.topZ+run*k,.052,.751,.052);
  }
  B('teak',L.x,L.top-.16,L.bottomZ+.02,2*L.hx,.32,.046);
  B('brass',L.x,L.top+.012,L.bottomZ+.02,2*L.hx,.026,.055);
  // The first visible room must have grounded cannon beds and the actual
  // storage container, even if its non-structural trim is still warming.
  B('walnut',L.x,L.top+.748,L.bottomZ-.052,2*L.hx,.086,.095,zero,.014);
  B('brass',L.x,L.top+.39,L.bottomZ-.052,2*L.hx,.037,.04);
  }
  for(const g of h.guns)for(const side of [-1,1]){
    const {base,y,z,depth}=g,b=base-y,x=side*(g.w-.46*depth);
    B('ebony',x,y+b*.5,z,.994*depth,b,.94*.838);
    B('walnut',x,base-.054,z,1.052*depth,.108,.976*.838);
  }
  const chest=h.stores.find(v=>v.type==='chest');
  if(chest)strongbox(chest);
  }
  if(deferProps)return;

  for(const g of h.guns)for(const s of [-1,1]){
    const {base,axis,y,z,depth}=g,b=base-y,X=s*(g.w-.46*depth);
    const bed=(mat,x,cy,cz,w,h,d,rot)=>B(mat,X+(x-X)*depth,cy,z+(cz-z)*.838,w*depth,h,d*.838,rot);
    // Braced magazine-red timber bed and iron runners.
    for(let i=0;i<3;i++)bed(i===1?'walnut':'red',X-s*.49,y+(i+.5)*b/3,z,.047,b/3-.01,.91);
    for(const side of [-1,1]){
      bed('teak',X,y+b*.5,z+side*.426,.98,b,.121);
      bed('iron',X-s*.514,y+b*.5,z+side*.359,.042,b,.056);
      bed('brass',X-s*.54,base-.102,z+side*.359,.016,.049,.052);
    }
    bed('iron',X,y+.059,z,1.025,.118,.989);
    bed('brass',X,base-.103,z,1.064,.019,.985);
    bed('iron',X-s*.52,y+b*.52,z,.052,.146,.256);
    ring('brass',X-s*.554*depth,y+b*.52,z,.072,.014,[0,half,0]);
    if(!lite)for(const k of [-1,1]){
      bed('walnut',X,y+b*.49,z+k*.492,.881,b*.54,.026);
      bed('iron',X,y+b*.49,z+k*.512,.94,.063,.02,[0,0,.51*s*k]);
      for(const r of [-1,1])knob('brass',X+r*.314,y+b*.49+.175*r*k*s,z+k*.527,.023);
    }
    // Dark packed gunports: no open sea crack through the lining on roll.
    const face=s*(g.w-.025);
    B('ebony',face,axis,z,.19,.561,.752);
    for(const k of [-1,1]){
      B('teak',face-s*.079,axis+.257*k,z,.107,.065,.849);
      B('iron',face-s*.082,axis,z+.389*k,.13,.552,.066);
    }
    const out=s*(g.outer+.132);
    B('ebony',out,axis,z,.234,.50,.752);
    for(const k of [-1,1]){
      B('iron',out+s*.097,axis+.228*k,z,.081,.052,.815);
      B('brass',out+s*.113,axis,z+k*.38,.054,.477,.038);
    }
    B('walnut',out+s*.193,axis+.276,z,.319,.062,.855,[0,0,s*.335]);
    yield; // one bank side at one station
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
