import {planGunDeck,cargoBlocked,dressHold,cutGunPorts} from './gunDeck.js';
import {forwardLadderWalk,ladderAxis,ladderDrive} from './ladderMotion.js';
import { chartDeskLayout, CHART_STOOL_TOP } from './chartDesk.js';
import { joineryMap } from './quartersFinish.js';
import { createShipSwimHull } from './dock/shipSwimHull.js';
import { floorAt, PHYS } from './onfoot/physics.js';
function weatheredBoards(m){
  m.customProgramCacheKey=()=> 'boarding-rungs-teak-v1';
  m.onBeforeCompile=s=>{
    s.uniforms.grainTex={value:joineryMap()};
    s.vertexShader='varying vec2 plankUV;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nplankUV=uv;');
    s.fragmentShader='uniform sampler2D grainTex; varying vec2 plankUV;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        vec4 fibre=texture2D(grainTex,plankUV);
        diffuseColor.rgb*=.29+1.36*fibre.r;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.165,.11),.16*smoothstep(.46,.7,fibre.a));
        float height=.0016*fibre.g;
      `)
      .replace('#include <normal_fragment_maps>',`
        #include <normal_fragment_maps>
        vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
        vec3 tx=cross(dy,normal),ty=cross(normal,dx);
        float det=dot(dx,tx);
        normal=normalize(normal-sign(det)*(dFdx(height)*tx+dFdy(height)*ty)/max(1.e-8,abs(det)));
      `);
  };
}
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// One fitted loft supplies geometry, foot support, cameras and water. Tight
// taper at the stem is solid timber behind the forward service bulkhead.
export const CARGO_STATIONS=25;
function expandCargo(room,hold,low,stair){
  const {holdShell:shape,holdWidth:width,deckY,floor}=room;
  if(!shape||!width||!deckY)return;
  function at(z){
    const roof=Math.min(z<room.z+room.length?floor-.225:Infinity,deckY(z)-.265);
    // The sole may follow rising forward bilge, while the existing stair,
    // landing and storage still meet their original fixed vertical datum.
    const y=Math.max(low,shape.keel(z)+.22);
    const w=Math.max(0,Math.min(width(y-.055,z),width(roof,z))-.12);
    return {z,y,roof,w};
  }
  let a=shape.start+.29,b=shape.end-.29;
  const valid=p=>p.w>.72&&p.roof-p.y>1.78;
  while(a<stair.topZ&&!valid(at(a)))a+=.12;
  while(b>stair.bottomZ+.8&&!valid(at(b)))b-=.12;
  if(b-a<4||!valid(at(a))||!valid(at(b)))return;
  // A small chord allowance keeps straight boards inside the curved shell.
  const samples=Array.from({length:CARGO_STATIONS},(_,i)=>at(i===CARGO_STATIONS-1?b:a+(b-a)*i/(CARGO_STATIONS-1)));
  if(samples.some(v=>!valid(v)))return;
  hold.loft={a,b,samples};
  hold.aft=a;hold.fore=b;
  planGunDeck(hold,stair,room,z=>cargoAt(hold,z));
}
export function cargoAt(hold,z){
  const L=hold?.loft;if(!L||z<L.a||z>L.b)return null;
  const f=(z-L.a)/(L.b-L.a)*(CARGO_STATIONS-1),i=Math.min(CARGO_STATIONS-2,Math.floor(f)),t=f-i;
  const a=L.samples[i],b=L.samples[i+1], lerp=k=>a[k]+(b[k]-a[k])*t;
  return {y:lerp('y'),roof:lerp('roof'),w:lerp('w')};
}
export function cargoFloor(p,x,z){
  const h=p?.hold,L=h?.loft,v=cargoAt(h,z);
  if(!v||z<L.a+.24||z>L.b-.24||Math.abs(x)>v.w-.26)return null;
  const F=p.stair;
  if(cargoBlocked(h,x,z))return null;
  // The high part can be walked beneath; the last rising structure is
  // solid where head clearance falls below a standing pirate.
  const along=(z-F.topZ)/(F.bottomZ-F.topZ);
  if(along>.16&&along<.974&&Math.abs(x-F.x)<F.hx+.13)return null;
  // Neither a bilge-floor transition nor a tight taper may pass a modeled
  // timber beam, visible end cap or the storage chest.
  if(v.roof-v.y<1.66)return null;
  return v.y;
}

// All dimensions are in the same metres as captainRoute, including on stretched ships.
export function quartersPlan(r){
  const {half:w,length:l,z,floor}=r.room, d=r.door;
  const head=.24+Math.min(.55,Math.max(0,l-3.25)*.18);
  const foot=head+2.13, width=Math.min(1.22,w-.68);
  const {front,cz,seat}=chartDeskLayout(w,l);
  const deskZ=z+cz;
  const end=z+l, holdZ=d.z-1.20;
  // Keep the same hatch footprint beside the berth. Enter from the room
  // toward the clock wall; the lowest tread meets a dry sideways turn.
  const low=floor-2.38+(r.room.holdShell?.gunFloorLift||0), top=floor+.02, bottomZ=end-.46, topZ=bottomZ-2.52;
  const hx=l<5.95?.35:.445, inside=w-.02-width;
  const chestZ=z+foot+Math.max(.08,Math.min(.35,(l-foot)/2));
  const nearBerth=topZ-.10<chestZ+.55;
  // Even the outboard walkable edge must clear the bedside capsule on
  // the landing, not just the centre of the flight.
  const x=Math.min(w-.67,(w+.89)*.5,nearBerth?inside-hx-.215:Infinity);
  const opening={x,z:(topZ+bottomZ)/2,hx,hz:(bottomZ-topZ)/2};
  const stair={x,hx,topZ,bottomZ,top,low,count:13};
  // Retain the original cargo cellar. Its outboard leg extends just
  // enough for a real landing and a side turn into the centre storage lane.
  const aft=Math.min(holdZ-2.22,topZ-.76),fore=holdZ+2.22,turnEnd=bottomZ+.41;
  const side={inner:1.285,outer:Math.max(1.285,x+hx+.09),halfZ:(turnEnd-aft)*.5,z:(turnEnd+aft)*.5};
  // Small legacy cellars keep their old central chest. The fitted loft moves it.
  const hold={x:0,z:holdZ,aft,fore,chest:Math.max(holdZ-1.64,bottomZ+.86),side,turnEnd,
    nearX:x,near:topZ-.10,mouth:topZ,footX:x,foot:bottomZ+.29};
  const singleDeck=!!r.room.holdShell?.singleDeck;
  if(!singleDeck)expandCargo(r.room,hold,low,stair);


  return {w,l,z,floor,end,head:z+head,bedX:w-.02-width/2,inside:w-.02-width,
    chestZ,front,deskZ,
    seat,seatTop:CHART_STOOL_TOP,closetX:-w+.43,closetZ:end-.45,
    hatch:singleDeck?null:topZ,opening:singleDeck?null:opening,low,stair:singleDeck?null:stair,
    // The existing bedside sea chest becomes cargo storage on small hulls.
    // Wardrobe remains at the closet, using the very same account storage ID.
    storage:singleDeck?{x:inside,z:chestZ}:null,
    // Keep the bedside stand and stern crew clear of the stair opening.
    wakeX:singleDeck ? .12 : Math.min(.12,x-hx-.27),
    // Crew greet the captain from the stern window, facing into the room.
    crew:{x:!singleDeck&&z+.62>topZ-.19?Math.min(.04,x-hx-.24):.04,y:floor,z:z+.62,yaw:.15},
    hold:singleDeck?null:hold};
}
function buildCargoLoft({add,box,lite},p){
  const S=p.hold.loft.samples,F=p.stair,L=p.hold.stairs;
  // Board UVs measure metres, independent of hull tier. Keep flat normals
  // per span and reversed faces on both inward-facing lining walls.
  const bins={floor:[],walnut:[],teak:[]},indices=[];
  const face=(m,a,b,c,d,map)=>{
    const list=bins[m],start=list.length;
    for(const v of [a,b,c,a,c,d])list.push([v,map(v)]);
    // Deckhead panels share the indexed floor batch.
    if(L&&m==='floor')for(let i=0;i<6;i++)indices.push(start+i);
  };
  for(let i=1;i<S.length;i++){
    const [a,b]=[S[i-1],S[i]],az=a.z-p.z,bz=b.z-p.z,ay=a.y-p.floor,by=b.y-p.floor;
    const mapFloor=v=>[v[0]/.31,v[2]/2.5];
    // The shared cabin shader already draws physically scaled board seams,
    // grain and nails; a continuous sole avoids needless extra triangles.
    if(!L)face('floor',[-a.w,ay,az],[-b.w,by,bz],[b.w,by,bz],[a.w,ay,az],mapFloor);
    else{
      // A short grid carries contact shading in the existing
      // floor batch. Sample the same linear stations as the walking layer.
      const nz=Math.ceil((b.z-a.z)/(lite?.58:.245)),nx=lite?10:24;
      const gRow=(row,col)=>{
        const t=row/nz,w=a.w+(b.w-a.w)*t;
        return [w*(col*2/nx-1),ay+(by-ay)*t,az+(bz-az)*t];
      };
      // Share adjacent corners within each loft span.
      const start=bins.floor.length;
      for(let j=0;j<=nz;j++)for(let k=0;k<=nx;k++){
        const point=gRow(j,k);
        bins.floor.push([point,mapFloor(point)]);
        if(j===nz||k===nx)continue;
        const i=start+j*(nx+1)+k,next=i+nx+1;
        indices.push(i,next,next+1,i,next+1,i+1);
      }
    }
    // Oak deckhead, split on the exact same fore/aft cut lines as the
    // real cabin hatch. There is no panel floating over the staircase.
    const cuts=[a.z,...[F.topZ,F.bottomZ,...(L?[L.z-L.hz,L.z+L.hz]:[])].filter(q=>q>a.z&&q<b.z),b.z];
    const roofAt=(z,s)=>[s,z===a.z?a.roof-p.floor:z===b.z?b.roof-p.floor:
      a.roof-p.floor+(b.roof-a.roof)*(z-a.z)/(b.z-a.z),z-p.z];
    for(let k=1;k<cuts.length;k++){
      const u=cuts[k-1],v=cuts[k],av=cargoAt(p.hold,u),bv=cargoAt(p.hold,v);
      const middle=(u+v)*.5;
      const h=middle>F.topZ&&middle<F.bottomZ?F:L&&Math.abs(middle-L.z)<L.hz?L:null;
      for(const part of h?[-1,1]:[0]){
        const span=w=>part<0?[-w,Math.min(w,h.x-h.hx)]:part>0?[Math.min(w,h.x+h.hx),w]:[-w,w];
        const [al,ar]=span(av.w),[bl,br]=span(bv.w);
        face('floor',roofAt(u,al),roofAt(u,ar),roofAt(v,br),roofAt(v,bl),mapFloor);
      }
    }
    const wallMap=v=>[v[2]/2.4,v[1]/.34];
    for(const q of [-1,1]){
      const al=[q*a.w,ay,az],bl=[q*b.w,by,bz],ah=[q*a.w,a.roof-p.floor,az],bh=[q*b.w,b.roof-p.floor,bz];
      if(q<0)face('walnut',al,ah,bh,bl,wallMap);
      else face('walnut',bl,bh,ah,al,wallMap);
      for(const offset of [.32,1.25]){
        const e=[q*(a.w-.028),ay+offset,az],f=[q*(b.w-.028),by+offset,bz];
        const g=[e[0],e[1]+.085,e[2]],h=[f[0],f[1]+.085,f[2]];
        if(q<0)face('teak',e,g,h,f,wallMap);else face('teak',f,h,g,e,wallMap);
      }
    }
    if(i%2===0 && i<S.length-1){
      const top=a.roof-p.floor;
      for(const q of [-1,1]){
        if(p.hold.guns?.some(g=>Math.abs(g.z-a.z)<g.portHalf+.15))continue;
        box('ebony',q*(a.w-.035),(ay+top)/2,az,.065,top-ay,.126);
        if(!lite)for(const y of [ay+.38,top-.19])box('iron',q*(a.w-.074),y,az,.019,.056,.065);
      }
      if((a.z<F.topZ-.21||a.z>F.bottomZ+.21)&&(!L||Math.abs(a.z-L.z)>L.hz+.16))
        box('teak',0,top-.04,az,a.w*2,.078,.16);
      if(i%4===2&&!p.hold.guns?.some(g=>Math.abs(g.z-a.z)<.55)&&(!L||Math.abs(a.z-L.z)>.7)){
        const q=(i%8===2?1:-1),x=q*(a.w-.11),y=top-.44;
        box('candle',x,y,az,.107,.245,.115);
        for(const side of [-1,1])box('brass',x,y+side*.132,az,.153,.044,.167);
      }
    }
  }
  for(const [i,dir] of [[0,1],[S.length-1,-1]]){
    const a=S[i],mid=(a.roof+a.y)*.5-p.floor;
    box('teak',0,mid,a.z-p.z,a.w*2,a.roof-a.y,.08);
    box('ebony',0,mid,a.z-p.z+dir*.041,.14,a.roof-a.y,.043);
  }
  for(const [m,list] of Object.entries(bins)){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(list.flatMap(v=>v[0]),3));
    g.setAttribute('uv',new T.Float32BufferAttribute(list.flatMap(v=>v[1]),2));
    if(m==='floor'&&indices.length)g.setIndex(indices);
    g.computeVertexNormals();
    if(L)g.userData.hold=p.hold;
    add(m,m==='floor'?g:cutGunPorts(g,p.hold.guns,p.floor,p.z));
  }
}

export const CAPTAIN_PARROT_PERCH=Object.freeze({x:.23,z:-.59,y:1.38,thickness:.032,span:.435});

export function fitOut(kit,room,door,p=quartersPlan({room,door})){
  const {box,add,lite}=kit,x=p.closetX,z=p.l-.45;
  box('walnut',x,.96,z,.71,1.92,.49);
  for(const s of [-1,1]){
    box('teak',x+s*.171,.96,z-.26,.322,1.76,.044);
    box('ebony',x+s*.171,1.1,z-.286,.26,1.28,.016);
    box('walnut',x+s*.171,1.1,z-.298,.215,1.21,.02);
    add('brass',new T.SphereGeometry(.036,8,5),[x+s*.057,.92,z-.34]);
  }
  for(const y of [.095,1.88])box('brass',x,y,z,.78,.055,.56);
  // Sill-mounted armillary, attached to the stern cabinet, and two suspended
  // brass lanterns. Use the existing bins so these need no extra draw calls.
  if(!lite){
    const shelf=Math.min(.92,p.w*.5);
    box('teak',0,.857,.206,2*shelf,.08,.42);
    box('brass',0,.858,.419,2*shelf,.014,.012);
    // Built into the dead space beneath the sill. The larger ships have
    // two banks of drawers, small hulls keep a single central case.
    const bays=p.w>2.8?2:1;
    const half=Math.min(shelf-.03,bays===2?.862:.65);
    box('walnut',0,.46,.232,half*2,.74,.334);
    box('ebony',0,.127,.233,half*2+.05,.102,.37);
    for(let j=0;j<bays;j++){
      const u=half*((2*j+1)/bays-1),w=2*half/bays-.074;
      for(let k=0;k<3;k++){
        const y=.273+.216*k;
        box('teak',u,y,.407,w,.199,.028);
        box('paint',u,y,.425,w-.05,.157,.022);
        for(const s of [-1,1]){
          add('brass',new T.TorusGeometry(.033,.008,4,8),[u+s*w*.31,y-.012,.453]);
          add('brass',new T.SphereGeometry(.018,6,4),[u+s*w*.31,y+.018,.448]);
        }
      }
    }
    add('walnut',new T.CylinderGeometry(.157,.184,.067,20),[0,.93,.268]);
    add('brass',new T.CylinderGeometry(.022,.047,.229,12),[0,1.07,.268]);
    for(let j=0;j<5;j++)add('brass',new T.TorusGeometry(.217-j*.012,.008,6,36),[0,1.202,.268],[j*.68,.26+j*.33,j*.48]);
    add('gilding',new T.SphereGeometry(.061,14,9),[0,1.202,.268]);
    for(const side of [-1,1]){
      const x=side*p.w*.708,y=room.height-.68,z=Math.min(1.84,p.l*.4);
      add('iron',new T.CylinderGeometry(.014,.014,.34,7),[x,y+.36,z]);
      add('candle',new T.CylinderGeometry(.084,.072,.235,8),[x,y,z]);
      add('walnut',new T.CylinderGeometry(.042,.148,.096,8),[x,y+.192,z]);
      add('brass',new T.SphereGeometry(.045,8,5),[x,y+.243,z]);
      add('iron',new T.CylinderGeometry(.096,.051,.056,8),[x,y-.176,z]);
      for(const t of [-1,1]){
        add('brass',new T.CylinderGeometry(.132,.124,.033,8),[x,y+t*.131,z]);
        for(const k of [-1,1])box('ebony',x+t*.072,y,z+k*.072,.023,.255,.023);
      }
      add('brass',new T.CylinderGeometry(.103,.103,.014,8,1,true),[x,y,z]);
      if(side===1){
        const dist=[.338,.492,.624],levels=[.142,.217,.173];
        for(let j=0;j<3;j++){
          const u=dist[j]*Math.min(1,shelf/.72),height=levels[j],v=j===1?.225:.312,col=j===1?'leather':'green';
          const profile=[[.0,.0],[.054,0],[.056,.02],[.053,height-.038],[.048,height-.02],
            [.021,height+.004],[.018,height+.056],[.023,height+.061],[.023,height+.076],[0,height+.076]];
          add(col,new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),8),[u,.897,v]);
          add('walnut',new T.CylinderGeometry(.015,.016,.025,8),[u,.984+height,v]);
          add('parchment',new T.CylinderGeometry(.056,.057,.05,10,1,true),[u,.962,v]);
        }
      }else{
        // Mess books with gilt spine bands.
        for(let j=0;j<5;j++){
          const u=(-.68+j*.065)*Math.min(1,shelf/.72),h=[.28,.32,.248,.245,.296][j];
          box(['blue','red','ebony','leather','paint'][j],u,.897+h/2,.26,.061,h,.206);
          for(const f of [.18,.84])box('brass',u,.897+h*f,.365,.061,.012,.009);
        }
      }
    }
  }
  // Perch, domed cage, ring and feed cup on a bracket beside the wardrobe.
  const perch=CAPTAIN_PARROT_PERCH,cx=x+perch.x,cz=z+perch.z;
  box('teak',cx,1.16,cz,.56,.065,.64);
  for(const y of [1.22,1.72])add('brass',new T.CylinderGeometry(.24,.24,.045,16),[cx,y,cz]);
  for(let i=0,n=lite?8:16;i<n;i++){
    const a=i*2*Math.PI/n;
    box('brass',cx+.218*Math.cos(a),1.47,cz+.218*Math.sin(a),.013,.5,.013);
  }
  add('brass',new T.SphereGeometry(.217,12,5,0,Math.PI*2,0,Math.PI/2),[cx,1.73,cz]);
  add('iron',new T.TorusGeometry(.058,.012,5,12),[cx,1.98,cz]);
  // The macaw faces out into the room; the bar runs across both feet.
  box('teak',cx,perch.y,cz,perch.thickness,perch.thickness,perch.span);
  add('brass',new T.CylinderGeometry(.063,.046,.08,8),[cx+.1,1.28,cz+.096]);
  if(!p.hold)return; // single-deck cabin: no lower geometry or stair
  const low=p.low-p.floor;
  kit.structure?.(true);
  if(p.hold.loft)buildCargoLoft({add,box,lite},p);
  else{
  const h=p.hold.z-p.z;
  const [aft,fore]=[p.hold.aft-p.z,p.hold.fore-p.z];
  const mid=(aft+fore)/2,span=fore-aft;
  box('floor',0,low-.04,mid,2.72,.08,span);
  const {inner,outer,halfZ,z:sideZ}=p.hold.side,shaftZ=sideZ-p.z;
  const addSide=outer>1.39;
  if(addSide){
    box('floor',(inner+outer)/2,low-.04,shaftZ,outer-inner+.025,.08,2*halfZ);
    box('walnut',outer-.018,(low-.10)*.50,shaftZ,.07,-low-.10,2*halfZ);
    for(const z of [shaftZ-halfZ,shaftZ+halfZ])box('teak',(inner+outer)/2,(low-.10)*.50,z,outer-inner,.11-low,.085);
  }
  const wall=(s,a,b)=>{if(b>a)box('walnut',s*1.36,low/2,(a+b)/2,.08,-low,b-a);};
  for(const s of [-1,1]){
    if(s===1&&addSide){wall(s,aft,shaftZ-halfZ);wall(s,shaftZ+halfZ,fore);}
    else wall(s,aft,fore);
    box('teak',0,low/2,s<0?aft:fore,2.76,-low,.09);
    for(let i=-2;i<=2;i++)if(s<0||!addSide||Math.abs(h+i*.97-shaftZ)>halfZ+.07)
      box('ebony',s*1.28,low/2,h+i*.97,.095,-low,.09);
    for(let i=0;i<3;i++){
      const a=h-2.205,b=h+2.205,rail=(c,d)=>{if(d>c)box('teak',s*1.27,low+.36+i*.71,(c+d)/2,.06,.085,d-c);};
      if(s===1&&addSide){rail(a,shaftZ-halfZ);rail(Math.max(a,shaftZ+halfZ),b);}
      else rail(a,b);
    }
    box('teak',s*.45,low/2,h+.47,.072,-low,.08);
    box('candle',s*1.18,-.54,h-1.33,.1,.28,.115);
    for(const y of [-.7,-.38])box('brass',s*1.18,y,h-1.33,.16,.045,.165);
    kit.structure?.(false);
    for(const t of [-1,1]){
      const crate=h+(t<0&&s>0?-1.08:t*1.67);
      box('teak',s*.89,low+.35,crate,.64,.7,.72);
      for(const y of [.08,.61])box('iron',s*.89,low+y,crate,.66,.048,.735);
    }
    kit.structure?.(true);
  }
  }
  // Same run and rise as the cut deck and walker layer. The only pieces
  // alongside the treads are the two load-bearing under-step stringers.
  const F=p.stair, rise=(F.top-F.low)/F.count, run=(F.bottomZ-F.topZ)/F.count;
  const A=F.topZ-p.z, B=F.bottomZ-p.z, sh=B-A;
  for(let i=0;i<F.count;i++){
    const z=A+(i+.5)*run, y=F.top-p.floor-(i+1)*rise;
    box('teak',F.x,y-.047,z,2*F.hx,.094,run+.008);
    box('walnut',F.x,y+rise*.5-.012,z-run*.5+.024,2*F.hx,.94*rise,.050);
    box('brass',F.x,y-.007,z+run*.5-.024,2*F.hx-.08,.014,.043);
  }
  for(const side of [-1,1]){
    const x=F.x+side*(F.hx-.028);
    box('walnut',x,low*.5-.11,(A+B)/2,.054,.094,Math.hypot(sh,F.top-F.low),[Math.atan2(F.top-F.low,sh),0,0]);
  }
  kit.structure?.(false);
  if(p.hold.bulkhead)return dressHold(kit,p,{deferProps:true});
  // Visible lower-hold cargo chest: the same real storage is opened here.
  const chest=p.hold.chest-p.z;
  box('ebony',0,low+.23,chest,.93,.46,.46);
  box('teak',0,low+.34,chest,.95,.22,.48);
  box('walnut',0,low+.465,chest,.96,.10,.50);
  for(const x of [-.29,.29]){
    box('iron',x,low+.51,chest,.088,.024,.51);
    box('iron',x,low+.26,chest+.241,.082,.43,.026);
  }
  box('brass',0,low+.37,chest+.26,.15,.16,.045);
}
// Split each crossing deck strip at both edges of the companion hatch.
export function cutDeck(g,opening,stairs){
  const holes=stairs?[opening,stairs]:[opening];
  const edges=holes.flatMap(q=>[q.z-q.hz,q.z+q.hz]);
  const pos=[],uv=[],idx=[],a=g.attributes.position,t=g.attributes.uv;
  const mix=(x,y,k)=>x+(y-x)*k;
  for(let i=0;i<a.count-2;i+=2){
    const a0=a.getZ(i),a1=a.getZ(i+2);
    const splits=[a0,...edges.filter(k=>k>a0&&k<a1),a1];
    for(let j=1;j<splits.length;j++){
      const l=splits[j-1],r=splits[j],hole=holes.find(q=>Math.abs((l+r)/2-q.z)<q.hz);
      const {x,hx}=hole||opening;
      for(const side of hole?[1,-1]:[0]){
        const offset=pos.length/3;
        for(const b of [l,r]){
          const k=(b-a0)/(a1-a0),w=mix(a.getX(i),a.getX(i+2),k);
          for(const edge of [side<0?Math.min(w,x-hx):w,side>0?Math.max(-w,x+hx):-w]){
            pos.push(edge,mix(a.getY(i),a.getY(i+2),k),b);
            uv.push(mix(t.getX(i),t.getX(i+2),k),edge/1.4);
          }
        }
        for(let u=0;u<6;u++)idx.push(offset+g.index.getX(i*3+u)-i);
      }
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.deleteAttribute('normal');g.setIndex(idx);g.computeVertexNormals();return g;
}
export function cabinLayer(r,x,z){
  const p=r.plan,d=r.door,ax=Math.abs(x);
  if(!p)return null;
  if(z>=p.end-.31 && z<=d.z+.49 && ax<=.34){
    if(d.closed&&Math.abs(z-d.z)<.46)return null;
    return {stage:'passage',y:p.floor+.015};
  }
  if(z<p.z+.35||z>p.end-.31||ax>p.w-.32)return null;
  const f=p.stair;
  if(f&&Math.abs(x-f.x)<f.hx&&z>f.topZ&&z<f.bottomZ)return null;
  if(x>p.inside-.27&&z>p.head-.28&&z<p.chestZ+.55)return null;
  if(x<p.front+.29&&z<p.deskZ+1.36)return null;
  if(Math.hypot(x-p.seat,z-p.deskZ)<.44)return null;
  if(x<p.closetX+.77&&z>p.closetZ-1.08)return null;
  return {stage:'room',y:p.floor+.02};
}
export function inHold(p,x,z){
  const h=p.hold;
  if(!h)return false;
  if(h.loft)return cargoFloor(p,x,z)!==null;
  const F=p.stair;
  if(Math.abs(x)<.58&&Math.abs(z-h.chest)<.31)return false;
  // The turning space and its floor are built to the same coordinates.
  // Ignore the small lip of the last tread, not the full flight, on the hold layer.
  if(z>=F.bottomZ-.075&&z<=h.turnEnd-.052&&x>=-.50&&x<=F.x+F.hx-.115)return true;
  if(z>=h.aft+.19&&z<=F.topZ+.10&&x>=-.54&&x<=F.x+F.hx-.15)return true;
  if(z>F.topZ&&z<F.bottomZ-.075&&Math.abs(x-F.x)<F.hx-.10)return false;
  return Math.abs(x)<.95&&z>h.aft+.26&&z<h.z+1.85&&
    !(Math.abs(x)>.29&&Math.abs(z-h.z)>1.02)&&
    !(Math.abs(x)<.76&&Math.abs(z-h.z-.47)<.29);
}

// Accommodate the walking capsule but don't add unwitnessed invisible floor
// beyond the tread. A new level is chosen by the walker's actual feet.
// Local run/cross coordinates for either companionway. The captain's
// cabin flight retains its original longitudinal geometry.
export function holdFlightCoords(F,x,z){
  return F?.axis==='x'?{a:x-F.topX,c:z-F.z,run:F.bottomX-F.topX,wide:F.hz}:
    F?{a:z-F.topZ,c:x-F.x,run:F.bottomZ-F.topZ,wide:F.hx}:null;
}
export function holdFlightNear(F,x,z,side=.24,before=.23,after=.43){
  const q=holdFlightCoords(F,x,z);
  return !!q&&Math.abs(q.c)<=q.wide+side&&q.a>=-before&&q.a<=q.run+after;
}
export function holdStairLayer(p,x,z){
  const L=p?.hold?.stairs, F=holdFlightNear(L,x,z,-.075,0,.008)?L:p?.stair;
  const q=holdFlightCoords(F,x,z);
  if(!q||Math.abs(q.c)>q.wide-.075||q.a<0||q.a>q.run+.008)return null;
  const t=Math.max(0,Math.min(.999999,q.a/q.run));
  return {stage:'holdStairs',y:F.top-(F.top-F.low)*(1+Math.floor(t*F.count))/F.count};
}

const ROPE_RUNG_STEP=.29, ROPE_RUNG_INSET=.17, ROPE_RUNG_FLARE=.10;
const ropeRungX=(R,side,y,bottom)=>R.x+side*ROPE_RUNG_FLARE*(R.y-y)/Math.max(.1,R.y-bottom);

export function makeBoarding(D,berth,world){
  const {surface:S,frame:F,deckFrame:root,mesh}=D;
  const {deck,local}=S, bay=mesh.userData.walkInfo?.boardingBay;
  if(!bay)return null;
  if(berth){
    const {x,z}=berth.ashore,[ax,az]=local(x,z);
    if(!Number.isFinite(world.ground(x,z))||Math.abs(ax)>38||Math.abs(az)>42)return null;
  }
  const info=mesh.userData.walkInfo,ropeZ=bay.ropeZ??bay.z,ropeRim=bay.ropeRim??bay.rim, deckY=info.deckY(ropeZ);
  const at=(u,v,w)=>new T.Vector3(u,v,w);
  const ladders=[-1,1].map(side=>{
    const edge=info.half(ropeZ)-.29;
    let land=null;
    for(let x=edge;x>=.84;x-=.13){
      if([-.13,0,.13].every(j=>deck.layers(side*x,ropeZ+j).some(q=>q.stage==='deck'))){land=x;break;}
    }
    return land==null?null:{side,R:at(side*(ropeRim+.14),deckY+.10,ropeZ),
      L:at(side*land,deckY+.025,ropeZ)};
  });
  if(ladders.some(l=>!l))return null;
  const group=new T.Group();group.name='ship-rope-boarding-ladders';root.add(group);
  const pieces=[];
  function bar(a,b,w,h,color,board=false){
    const v=b.clone().sub(a),m=a.clone().lerp(b,.5),g=new T.BoxGeometry(w,h,v.length()+(board?-.008:.006));
    const uv=g.attributes.uv,raw=g.attributes.position;
    for(let i=0;i<uv.count;i++){
      const u=raw.getX(i),v0=raw.getZ(i);
      uv.setXY(i,(board?u:v0)*.65+a.x*.71,(board?v0:u)*1.64+a.z*.873+a.y*.516);
    }
    const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(b,a,new T.Vector3(0,1,0)));
    g.applyQuaternion(q);g.translate(...m.toArray());
    const c=new T.Color(color),arr=[];
    for(let i=0;i<g.attributes.position.count;i++)arr.push(c.r,c.g,c.b);
    g.setAttribute('color',new T.Float32BufferAttribute(arr,3));pieces.push(g);
  }
  const read=new T.Vector3(), sy=F.scaleY??F.scale;
  const sampleBottom=(L,y)=>{
    root.localToWorld(read.set(L.R.x+L.side*.10,y,L.R.z));
    const current=world.waterAtHeight?.(read.x,read.z,read.y)??world.water?.(read.x,read.z);
    const vertical=root.matrixWorld.elements[5];
    if(!Number.isFinite(current)||vertical<.1)return y;
    // Allow a small tail for the wet grab, not a second underwater flight.
    return Math.min(L.R.y-.53,Math.max(y-1.3/sy,Math.min(y+1.3/sy,y+(current-.05-read.y)/vertical)));
  };
  let vertexOffset=0;
  for(const ladder of ladders){
    const {R,side}=ladder,z=R.z,half=Math.min(.36,bay.half-.065);
    const nominal=Math.min(R.y-.53,(PHYS.seaY-.05-F.y)/sy);
    const bottom=sampleBottom(ladder,nominal),start=vertexOffset,pieceStart=pieces.length;
    for(const j of [-half,half]){
      const y=R.y, g=new T.TubeGeometry(new T.CatmullRomCurve3([
        at(R.x-side*.222,y-.027,z+j),at(R.x-side*.117,y+.012,z+j),
        at(R.x,y-.10,z+j),at(R.x+side*.04,(y+bottom)*.5,z+j),at(R.x+side*.105,bottom,z+j)
      ]),18,.038,6,false);
      const color=new T.Color(0xaf905b),colors=[];
      for(let i=0;i<g.attributes.position.count;i++)colors.push(color.r,color.g,color.b);
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));pieces.push(g);
    }
    const top=R.y-ROPE_RUNG_INSET;
    ladder.rung={top,bottom,base:bottom,step:ROPE_RUNG_STEP};
    for(let y=top;y>bottom;y-=ROPE_RUNG_STEP){
      const x=ropeRungX(R,side,y,bottom);
      bar(at(x,y,z-half-.034),at(x,y,z+half+.034),.115,.055,0x825535);
    }
    for(let i=pieceStart;i<pieces.length;i++)vertexOffset+=pieces[i].attributes.position.count;
    ladder.vertices=[start,vertexOffset];
  }
  const geo=mergeGeometries(pieces),mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.76});
  const pos=geo.attributes.position, bindY=new Float32Array(pos.count);
  for(let i=0;i<pos.count;i++)bindY[i]=pos.getY(i);
  pos.setUsage(T.DynamicDrawUsage);geo.computeBoundingSphere();geo.boundingSphere.radius+=1.3/sy;
  const waterline=()=>{
    let changed=false;
    for(const L of ladders){
      const rung=L.rung, bottom=sampleBottom(L,rung.base);
      if(Math.abs(bottom-rung.bottom)<.035/sy)continue;
      rung.bottom=bottom;
      const span=Math.max(.15,rung.top-rung.base), delta=(bottom-rung.base)/span;
      rung.step=ROPE_RUNG_STEP*(1-delta);
      const [a,b]=L.vertices;
      for(let i=a;i<b;i++)pos.setY(i,bindY[i]+Math.max(0,rung.top-bindY[i])*delta);
      changed=true;
    }
    if(changed)pos.needsUpdate=true;
  };
  weatheredBoards(mat);const obj=new T.Mesh(geo,mat);obj.receiveShadow=true;group.add(obj);
  const dist=(w,p)=>{const [x,z]=local(w.x,w.z);return Math.hypot(x-p.x,z-p.z);};
  return {ladders,ropeZ,dist,waterline,
    remove(){group.removeFromParent();geo.dispose();mat.dispose();}
  };
}

// Explicit dock boarding lands just inside the nearest usable rope top.
export function dockBoardLanding(D,W){
  const S=D?.surface;
  if(!S||!Number.isFinite(W?.x)||!Number.isFinite(W?.z))return null;
  const options=[];
  for(const rope of D.bridge?.ladders||[]){
    const {L,R,side}=rope;
    if(side!==1&&side!==-1)continue;
    const [rx,,rz]=S.global(R.x,R.y,R.z);
    const distance=Math.hypot(W.x-rx,W.z-rz);
    // Confirm a footprint on the actual main-deck layer, not on a cannon,
    // rail, lower hold, or roof. Check the closest clear inboard slot first.
    for(const inset of [.20,.34,.48,.62]){
      const x=L.x-side*inset,z=L.z;
      if(side*x<.38)break;
      const samples=[[0,0],[-.15,0],[.15,0],[0,-.15],[0,.15]];
      const deckAt=(a,b)=>S.deck.layers(a,b).find(p=>p.stage==='deck'&&Math.abs(p.y-L.y)<.20);
      const top=deckAt(x,z);
      if(!top||!samples.every(([a,b])=>{const q=deckAt(x+a,z+b);return q&&Math.abs(q.y-top.y)<.12;}))continue;
      options.push({position:S.global(x,top.y,z),yaw:D.frame.yaw-side*Math.PI/2,distance});
      break;
    }
  }
  return options.sort((a,b)=>a.distance-b.distance)[0]||null;
}

// The boarding bay defines the cut in the gunwale, but the authored plank
// sits alongside it and can extend beyond the cutout's z interval.
// Forecast a running jump against the interior lane as before. Its launch
// height and pace must not change just because real edge contact is solid.
export const boardingPlankY=(p,x)=>p.y+(p.rise||0)*Math.max(0,Math.min(1,(Math.abs(x)-p.start)/Math.max(.01,p.end-p.start)));
const plankTakeoffLane=(q,u,v)=>q&&Math.abs(u)<=q.end-.075&&Math.abs(v-q.z)<=q.hw-.12;
export const OPEN_JUMP_DECK=new Set(['deck','stairs','quarter','quarterBridge','upperStairs','helm','forecastle','plank']);
function shoreBoardSupport(D,x,z,side=null,passedSill=false,pose=null,planning=false){
  if(pose)return liveBoardSupport(D,x,z,side,passedSill,pose,planning);
  const S=D?.surface,F=D?.frame,bay=D?.mesh?.userData?.walkInfo?.boardingBay;
  if(!S||!F||!bay)return null;
  const [u,v]=S.local(x,z);
  if(side&&side*u<0&&!passedSill)return null;
  const across=passedSill||planning&&D.mesh.userData.walkInfo.overboard;
  const opening=Math.abs(v-bay.z)<=bay.half-.09&&Math.abs(u)>=Math.max(.45,bay.rim-1.75);
  let floor=null;
  for(const layer of S.deck.layers(u,v)){
    if(!OPEN_JUMP_DECK.has(layer.stage))continue;
    if(layer.stage==='plank'){
      if(planning&&!plankTakeoffLane(bay.plank,u,v))continue;
    }else if(!across&&!(layer.stage==='deck'&&opening))continue;
    if(floor===null||layer.y>floor.y)floor=layer;
  }
  return floor?{stage:floor.stage,u,v,y:S.global(u,floor.y,v)[1]}:null;
}

// A shore jumper is in world space until landing. Project onto the same
// current tilted timber that the ship draws, not its stable walk frame.
export function shoreBoardPose(D){
  const body=D?.deckFrame;
  if(!body||!D.mesh?.userData?.walkInfo?.boardingBay)return null;
  body.updateWorldMatrix(true,false);
  return body.matrixWorld.clone().invert().elements;
}
function boardProject(p,x,z,localY){
  const y=(localY-p[1]*x-p[9]*z-p[13])/p[5];
  return {y,u:p[0]*x+p[4]*y+p[8]*z+p[12],v:p[2]*x+p[6]*y+p[10]*z+p[14],localY};
}
function projectMain(U,p,x,z,v){
  let height=U.deckY(v);
  for(let i=0;i<3;i++)height=U.deckY(boardProject(p,x,z,height).v);
  return boardProject(p,x,z,height);
}
// Use the same vertical ray as deck support. On a rolling hull, testing a
// footprint at the height of the jump leaves a gap at the inboard breech.
function boardFootprint(D,p,x,z,q){
  if(!p)return q;
  return projectMain(D.mesh.userData.walkInfo,p,x,z,D.surface.local(x,z)[1]);
}
function liveBoardSupport(D,x,z,side,entered,p,planning){
  const S=D.surface,U=D.mesh.userData.walkInfo,b=U.boardingBay;
  if(!b||!Number.isFinite(p[5])||p[5]<.25)return null;
  // Cheap distant rejection before refining the curved main deck's local z.
  const [u,z0]=S.local(x,z);
  const hull=U.overboard;
  if(z0<(hull?.stern??U.z0)-2||z0>(hull?.bow??U.z1)+2||Math.abs(u)>(b.plank?.end??U.half(z0))+2)return null;
  let first=null;
  const fits=({u,v},type)=>{
    if(side&&side*u<0&&!entered)return null;
    if(type==='deck'&&!entered&&!(planning&&U.overboard)&&(Math.abs(v-b.z)>b.half-.09||Math.abs(u)<Math.max(.45,b.rim-1.75)))return null;
    return S.deck.layers(u,v).find(q=>q.stage===type);
  };
  if(b.plank){
    let at=boardProject(p,x,z,b.plank.y);
    for(let i=0;i<4;i++)at=boardProject(p,x,z,boardingPlankY(b.plank,at.u));
    if((!planning||plankTakeoffLane(b.plank,at.u,at.v))&&fits(at,'plank'))first={...at,stage:'plank'};
  }
  const at=projectMain(U,p,x,z,z0),floor=fits(at,'deck');
  if(floor&&Math.abs(floor.y-at.localY)<.002&&(!first||at.y>first.y))first={...at,stage:'deck'};
  // At the bow and stern a vertical ray can cross several floors. Refine
  // with the actual exterior height and recheck the footprint at that height
  // so a rolled roof never offers the cabin or hold underneath it.
  if((entered||planning&&hull)&&(at.v<U.z0+1||at.v>U.z1-1)){
    const r=S.deck.route,castle=U.forecastle;
    let raised=at.v<U.z0+1?r?.upper?.top??r?.lower?.top:castle?.deckY(at.v);
    for(let i=0;i<5&&Number.isFinite(raised);i++){
      const q=boardProject(p,x,z,raised);
      if(side&&side*q.u<0&&!entered)break;
      let high=null;
      for(const f of S.deck.layers(q.u,q.v))
        if(OPEN_JUMP_DECK.has(f.stage)&&(!high||f.y>high.y))high=f;
      if(!high)break;
      if(Math.abs(high.y-raised)<.002){
        if(!first||q.y>first.y)first={...q,stage:high.stage};
        break;
      }
      raised=high.y;
    }
  }
  return first;
}
// Keep world position on the exact first contact when switching to the
// stable deck-local walking frame. The standard per-frame draw transform
// takes the inverse offset straight back out, including for the camera.
export function rebaseShoreContact(D,W,hit,camera){
  if(!Number.isFinite(hit?.localY))return;
  const [x,y,z]=D.surface.global(hit.u,hit.localY,hit.v);
  camera.position.x+=x-W.x;camera.position.y+=y-W.y;camera.position.z+=z-W.z;
  W.x=x;W.y=W.body.y=W.body.last=y;W.z=z;
}
// Find a real dry-to-ship lane along the player's input before offering the
// small running jump assist. No teleport, automatic motion or solid new floor.
export function planShoreJump(D,W,world,dir,pose=null){
  if(!D?.surface||D.atSea||D.visit||!dir||!W||W.swim||W.body?.swim||W.crouch||W.slide||W.body?.climb)return null;
  const [dx,dz]=dir, S=D.surface;
  const [u]=S.local(W.x,W.z), [near]=S.local(W.x+dx,W.z+dz);
  const side=Math.sign(u);
  if(!side||-side*(near-u)*D.frame.scale<.52)return null;
  const dock=world.deckAt?.(W.x,W.z),y0=W.body?.y;
  if(!Number.isFinite(dock)||!Number.isFinite(y0)||Math.abs(y0-dock)>.25||world.blocked?.(W.x,W.z))return null;
  let leftDock=false;
  for(let d=.12;d<=4.65;d+=.12){
    const x=W.x+dx*d,z=W.z+dz*d;
    if(Number.isFinite(world.deckAt?.(x,z))&&world.blocked?.(x,z))return null;
    const nextDock=world.deckAt?.(x,z);
    if(!Number.isFinite(nextDock)||nextDock<dock-.38)leftDock=true;
    const hit=shoreBoardSupport(D,x,z,side,false,pose,true);
    if(!hit||!leftDock&&hit.y<nextDock+.22)continue;
    // At the first board, allow a little margin for feet, input ramp-up
    // and a slower render frame, while capping the lift to a short leap.
    const edge=hit.stage!=='plank'?shoreSide(D,hit.v):null;
    const rail=edge&&!edge.open?(pose?boardProject(pose,x,z,edge.top).y:S.global(hit.u,edge.top,hit.v)[1]):hit.y;
    const rise=Math.max(hit.y,rail)-y0;
    // A directly reached live moored plank can crest a little higher than
    // the static dock. Keep over-height catches confined to its real timber,
    // with the same range, clear path and bounded ballistic takeoff.
    const highTimber=rise>1.85&&hit.stage==='plank'&&pose;
    // The Sloop's open sill can be below the pier by more than 1.2 m.
    // The inward pace still needs to span the same gap in that lane.
    const lowSill=edge?.open&&hit.stage==='deck';
    if(rise>(highTimber?2.75:1.85)||rise<(lowSill?-2.1:-1.2))return null;
    const speed=Math.min(10.4,Math.max(7.6,(d+.26)/.41)+Math.max(0,rise-.72)*1.85);
    const time=(d+.25)/speed+.106;
    const vy=(rise+.16)/time+16*time;
    const height=highTimber?Math.max(2.12,rise+.24):Math.max(1.3,rise+.24,vy*vy/64);
    if(!highTimber&&height>2.12)return null;
    return {side,height,pace:{speed,dx,dz},entered:false};
  }
  return null;
}

// Use the exterior layer that will support the walker after impact. Until
// the rail is cleared, only the open bay and the real plank offer support.
export function shoreJumpContact(D,W,x,z,jump=null,pose=null){
  if(!W||W.swim||W.body?.swim||!Number.isFinite(W.body?.y))return null;
  const top=shoreBoardSupport(D,x,z,jump?.side,jump?.entered||jump?.railCleared,pose);
  if(!top)return null;
  if(W.body.y>=top.y-.06)return top;
  // The moored timber can rise between rendered frames. A previously valid
  // descending foot may still be caught by that same moving surface, not
  // by an unrelated deck or by an approach from below.
  const prev=jump?.lastSupport;
  return W.body.vy<=0&&prev&&Math.hypot(x-prev.x,z-prev.z)<.46&&W.body.y>=prev.y-.06&&
    top.y-prev.y<=.25&&prev.stage===top.stage?top:null;
}
export function shoreJumpFloor(D,W,x,z,jump=null){
  return shoreJumpContact(D,W,x,z,jump)?.y??null;
}

// World-to-live hull sample. Keeping feet at their actual world height avoids
// confusing a roll/tilt with a climb over the bulwark.
function shoreLocal(D,p,x,y,z){
  if(p)return {u:p[0]*x+p[4]*y+p[8]*z+p[12],feet:p[1]*x+p[5]*y+p[9]*z+p[13],v:p[2]*x+p[6]*y+p[10]*z+p[14]};
  const [u,v]=D.surface.local(x,z);return {u,v,feet:(y-D.frame.y)/(D.frame.scaleY??D.frame.scale)};
}
function shoreSide(D,v){
  const U=D.mesh?.userData?.walkInfo,b=U?.boardingBay,R=U?.overboard;
  if(!U?.half||!U.deckY||!b||!R?.sample||v<R.stern||v>R.bow)return null;
  const a=R.sample(v),open=Math.abs(v-b.z)<=b.half-.09;
  const half=U.forecastle&&v>=U.forecastle.start?U.forecastle.width(v):U.half(v);
  return a&&Number.isFinite(a.x+a.y)?{outer:a.x,top:open?U.deckY(v):a.y,open,walk:half-.23}:null;
}
// Collision tracking is armed by the real hull envelope, not the combat box.
// A full running leap can originate farther back than the old 5.5m boarding
// interaction radius, especially on a starter ship parked in a wide berth.
// This does not grant extra speed/height: planShoreJump still requires timber.
export function shoreBoardReach(D,W){
  const U=D?.mesh?.userData?.walkInfo,R=U?.overboard;
  if(!R||!D.surface||!W||D.atSea||D.visit)return false;
  const [u,v]=D.surface.local(W.x,W.z),z=Math.max(R.stern,Math.min(R.bow,v));
  const edge=shoreSide(D,z),plank=U.boardingBay?.plank;
  if(!edge)return false;
  const outer=plank&&Math.abs(z-plank.z)<=plank.hw+.3?Math.max(edge.outer,plank.end):edge.outer;
  const gap=Math.hypot(Math.max(0,Math.abs(u)-outer)*(D.frame.scale||1),(v-z)*(D.frame.scaleZ??D.frame.scale??1));
  const reach=Math.max(10,Math.min(30,Math.max(0,W.speed||0)*.92+2.8));
  return gap<=reach;
}
const shoreBodyPad=D=>.18/(D.frame?.scale||1);
// The walker accepts jump input just after a ledge and immediately before
// landing. Track both independently of the optional launch assist. Only an
// actual jump increments W.jumps and enables ship support.
export function updateShoreJump(prev,D,W,world,dir){
  const b=W?.body;
  if(!D?.surface||D.atSea||D.visit||!b||W.swim||b.swim||b.hop||W.ride||W.rest||W.down||b.climb)return null;
  if(prev?.D===D&&b.air){
    prev.pose=shoreBoardPose(D);
    return prev;
  }
  if(!(W.jumpQ||b.jumpBuffer>0)||!shoreBoardReach(D,W))return null;
  const dry=Number.isFinite(world.deckAt(W.x,W.z));
  if(!dry&&!(b.air&&(b.ledge||b.jumpBuffer>0||b.vy<0)))return null;
  const pose=shoreBoardPose(D);
  const assist=dry&&!b.air&&planShoreJump(D,W,world,dir,pose);
  const plan=assist||{side:Math.sign(D.surface.local(W.x,W.z)[0]),entered:false};
  return {D,plan,pose,seq:W.jumps};
}
// A horizontal step is sampled through the curved, authored bulwark. The
// open bay still admits the real plank; off-bay entry needs feet above the
// actual rail, never solely the deck's lower elevation. Allow the approach
// over short gear until there is solid, exterior landing support.
export function shoreHullSweep(D,W,x,z,px,pz,jump,pose){
  if(!Number.isFinite(px+pz)||!D?.mesh?.userData?.walkInfo?.overboard)return {blocked:false,railCleared:!!jump.railCleared};
  const y=W.body.y,pad=shoreBodyPad(D),n=Math.max(1,Math.ceil(Math.hypot(x-px,z-pz)/.11));
  let prior=shoreLocal(D,pose,px,y,pz),clear=!!jump.railCleared,airRim=false;
  for(let i=1;i<=n;i++){
    airRim=false;
    const a=px+(x-px)*i/n,b=pz+(z-pz)*i/n,q=shoreLocal(D,pose,a,y,b),edge=shoreSide(D,q.v),prevEdge=shoreSide(D,prior.v);
    if(!edge||Math.abs(q.u)>edge.outer+pad){clear=false;prior=q;continue;}
    const priorInside=!!prevEdge&&Math.abs(prior.u)<prevEdge.outer-.04;
    const toward=!prevEdge||(Math.abs(q.u)-edge.outer)<(Math.abs(prior.u)-prevEdge.outer)-1e-5;
    const support=shoreBoardSupport(D,a,b,jump.side,true,pose);
    const realPlank=support?.stage==='plank'&&y>=support.y-.06;
    // A plank outside a closed rail is not an opening in that rail.
    if(!priorInside&&q.feet<edge.top-.06&&toward){
      if(!realPlank||Math.abs(q.u)<edge.outer-.025)return {blocked:true,railCleared:clear};
    }
    if(q.feet>=edge.top-.06)clear=true;
    // After crossing a narrow bow the opposite rail is still solid. Stop
    // at the last board if the descending feet no longer clear that rail.
    if(jump.entered&&!support&&!edge.open&&!toward&&q.feet<edge.top-.06)
      return {blocked:true,railCleared:clear};
    if(!support||y<support.y-.06){
      const foot=boardFootprint(D,pose,a,b,q);
      const walk=pose?shoreSide(D,foot.v)?.walk??edge.walk:edge.walk;
      if(Math.abs(foot.u)>=walk-.04){
        // A clear airborne foot can cross the actual narrow rim strip;
        // the strip itself remains unsupported and retains solid low entry.
        // Only the incoming side may continue across this strip.
        // Keep the opposite-side landing guard to prevent overshooting.
        airRim=!edge.open&&jump.side*q.u>0&&clear&&q.feet>=edge.top-.06;
        prior=q;continue;
      }
      // A cannon's footprint can span the whole side of a compact hull.
      // Clear its top in live hull space, but never turn it into support.
      const top=!support&&clear&&!jump.entered?D.surface.deck.propTop?.(foot.u,foot.v):null;
      if(!Number.isFinite(top)||q.feet<top)return {blocked:true,railCleared:clear};
      const S=D.surface;
      if(S.crewBlocked){
        const [cx,cy,cz]=S.global(q.u,q.feet,q.v),[ax,,az]=S.global(prior.u,prior.feet,prior.v);
        if(S.crewBlocked(cx,cz,ax,az,cy))return {blocked:true,railCleared:clear};
      }
    }
    prior=q;
  }
  return {blocked:false,railCleared:clear,airRim};
}
// Recover the first real descending main-deck crossing on a long render
// frame. The walker first resolves horizontal movement and only then steps
// gravity; at 20 Hz its endpoint can be outside the boards even though the
// intervening falling foot crossed them. Use the actually accepted movement
// substeps and live deck projection, never a guessed trajectory or new floor.
export function shoreSweptLanding(D,W,jump,pose,dt,trace){
  const b=W?.body,P=trace?.points;
  if(!D?.surface||D.atSea||D.visit||!b?.air||b.vy>0||!jump?.entered||trace?.cleared!==true||
    !pose||!Number.isFinite(dt)||dt<=1/30||dt>.12||trace?.calls!==1||
    !Number.isFinite(trace.y+trace.vy)||trace.vy>0||Math.abs(b.y-trace.y)>.001||
    Math.abs(b.vy-trace.vy)>.001||!Array.isArray(P)||P.length<2||P.length>24||
    P.some(p=>!Array.isArray(p)||!Number.isFinite(p[0]+p[1]))||
    Math.hypot(P.at(-1)[0]-W.x,P.at(-1)[1]-W.z)>.001)return null;
  const n=P.length-1,at=(x,z,k)=>{const hit=shoreBoardSupport(D,x,z,jump.side,true,pose);
    if(hit?.stage!=='deck'||!Number.isFinite(hit.localY+hit.y))return null;
    const t=dt*k,y=trace.y+(trace.vy-.5*PHYS.g*t)*t;
    return {x,z,k,delta:y-hit.y,hit};
  };
  let prev=null;
  for(let i=0;i<n;i++){
    const [x,z]=P[i],[a,c]=P[i+1],steps=Math.max(1,Math.ceil(Math.hypot(a-x,c-z)/.04),Math.ceil(dt/n*180));
    for(let j=0;j<=steps;j++){
      const k=j/steps,q=at(x+(a-x)*k,z+(c-z)*k,(i+k)/n);
      if(q&&prev&&prev.delta>=0&&q.delta<=0&&q.k>prev.k&&
        Math.abs(q.hit.y-prev.hit.y)<=.08){
        // Narrow the crossing on this already-travelled segment. Refuse a
        // discontinuous floor, an under-deck arrival, or any crew contact.
        let lo=prev,hi=q,valid=true;
        for(let r=0;r<7;r++){
          const mid=at((lo.x+hi.x)*.5,(lo.z+hi.z)*.5,(lo.k+hi.k)*.5);
          if(!mid||Math.abs(mid.hit.y-lo.hit.y)>.08){valid=false;break;}
          if(mid.delta>0)lo=mid;else hi=mid;
        }
        if(valid){
          const S=D.surface,[cx,cy,cz]=S.global(hi.hit.u,hi.hit.localY,hi.hit.v),
            [u0,v0]=S.local(hi.x,hi.z),[u1,v1]=S.local(lo.x,lo.z),
            [px,,pz]=S.global(hi.hit.u+u1-u0,hi.hit.localY,hi.hit.v+v1-v0);
          if(!S.crewBlocked?.(cx,cz,px,pz,cy))return {x:hi.x,z:hi.z,support:{...hi.hit,x:hi.x,z:hi.z}};
        }
      }
      prev=q;
    }
  }
  return null;
}
// If the jump peaks over the narrow rail-to-footprint strip but never clears
// onto rendered boards, deflect outward before the next falling substep.
// This is a small horizontal collision correction, never an artificial floor,
// upward snap, or movement through the opposite side of the hull.
export function shoreAirDeflection(D,W,jump,pose,dt){
  if(!W?.body?.air||W.body.vy>0||!D?.mesh?.userData?.walkInfo?.overboard)return null;
  const y=W.body.y,q=shoreLocal(D,pose,W.x,y,W.z),edge=shoreSide(D,q.v),pad=shoreBodyPad(D);
  if(!edge||Math.abs(q.u)>edge.outer+pad||shoreJumpContact(D,W,W.x,W.z,jump,pose))return null;
  // Only a stationary foot can follow a shifting board. Rewinding even
  // a single normal step here traps a diagonal jump on the plank edge.
  const last=jump?.lastSupport;
  if(pose&&D.deckFrame&&OPEN_JUMP_DECK.has(last?.stage)&&Number.isFinite(last.u+last.v+last.localY)&&
     Math.hypot(W.x-last.x,W.z-last.z)<1e-4&&y>=last.y-.06){
    const p=D.deckFrame.localToWorld(new T.Vector3(last.u,last.localY,last.v));
    if(Math.hypot(p.x-W.x,p.z-W.z)<=.33&&Math.abs(p.y-last.y)<=.25){
      const hit=shoreJumpContact(D,W,p.x,p.z,jump,pose);
      if(hit?.stage===last.stage&&Math.abs(hit.y-p.y)<.025)
        return {x:p.x,z:p.z,support:{...hit,x:p.x,z:p.z}};
    }
  }
  const future=shoreLocal(D,pose,W.x,y+(W.body.vy-.5*PHYS.g*dt)*dt,W.z);
  // Once past the cap, test the actual gear underfoot. A short jump that
  // stops above a broad gun mount still needs to fall outside on entry.
  const foot=boardFootprint(D,pose,W.x,W.z,q);
  const prop=jump.railCleared&&!jump.entered&&jump.side*q.u>0?D.surface.deck.propTop?.(foot.u,foot.v):null;
  if(future.feet>(prop??edge.top)+.02)return null;
  const side=Math.sign(q.u)||jump.side,du=side*(edge.outer+pad+.045)-q.u;
  if(!side||(!Number.isFinite(prop)&&Math.abs(du)>1.45))return null;
  let x,z;
  if(pose){const det=pose[0]*pose[10]-pose[8]*pose[2];if(Math.abs(det)<1e-7)return null;
    x=W.x+du*pose[10]/det;z=W.z-du*pose[2]/det;
  }else [x,,z]=D.surface.global(q.u+du,q.feet,q.v);
  return Number.isFinite(x+z)?{x,z}:null;
}

export const ROPE_BOTTOM_REACH=.68;
export const ROPE_EXIT_OFFSET=.16;
const priorRopeExit=.27;

// Step off at the real bottom of the ropes. Keep the former, wider
// landing if it is what puts both feet on an authored dock.
export function ropeExitX(D,L,world){
  const I=D.mesh?.userData?.walkInfo,z=L.R.z;
  // Use the actual underlying hull width, not the narrower top rail.
  const hull=Number.isFinite(I?.half?.(z))?(I.half(z)+.12)/.90:0;
  const min=Math.max(Math.abs(L.R.x)+ROPE_EXIT_OFFSET,hull+.43/(D.frame?.scale||1));
  const wide=Math.max(min,Math.abs(L.R.x)+priorRopeExit);
  for(const q of new Set([min,wide,wide+.18,wide+.34])){
    const [x,,zz]=D.surface.global(L.side*q,0,z);
    if(Number.isFinite(world.deckAt?.(x,zz))&&!world.blocked?.(x,zz))return L.side*q;
  }
  return L.side*min;
}

// Keep the swimmer outside the real hull, not beyond an estimated maximum
// beam. At the lip and along the rope the climbing pose follows the rungs.
const ropeHull=createShipSwimHull();
function measureRopeHull(D,L){
  const [x,,z]=D.surface.global(L.R.x,L.R.y,L.R.z);
  ropeHull.prepare({mesh:D.mesh,alive:true},null,x,z);
}
export function ropeWaterLanding(D,L,world){
  const {R,side}=L,S=D.surface,F=D.frame,sy=F.scaleY??F.scale;
  const old=ropeExitX(D,L,world),limit=Math.abs(old);
  measureRopeHull(D,L);
  const test=u=>{
    const [x,,z]=S.global(side*u,0,R.z),dry=world.deckAt?.(x,z);
    const f=floorAt(world,x,z);
    const y=Number.isFinite(dry)?dry:f.floor;
    const authoredDry=Number.isFinite(dry)&&Math.abs(f.floor-dry)<.22;
    const valid=Number.isFinite(y)&&!world.blocked?.(x,z)&&
      !ropeHull.blocked(x,y,z)&&!ropeHull.blocked(x,y+.08,z);
    return {point:new T.Vector3(side*u,(y-F.y)/sy,R.z),
      dry:authoredDry,valid:valid&&(authoredDry||f.swim||f.depth>.16)};
  };
  const [oldX,,oldZ]=S.global(old,0,R.z), wantsDry=Number.isFinite(world.deckAt?.(oldX,oldZ));
  let nearest=null;
  // If reachable, keep a legitimate pier. Otherwise release as soon as
  // there is room for the whole body to swim without hitting the hull.
  for(let u=Math.abs(R.x)+.24/F.scale;u<limit;u+=.045/F.scale){
    const sample=test(u);
    if(!sample.valid)continue;
    if(sample.dry)return sample;
    nearest ||= sample;
    if(!wantsDry)return nearest;
  }
  const fallback=test(limit);
  if(fallback.valid&&fallback.dry)return fallback;
  return nearest??fallback;
}
export function wetRopeSurfaceReach(W,f,diving=false){
  return !diving&&W.swim&&!W.freeSwimming&&Number.isFinite(f?.surf)&&
    Math.abs(W.y-(f.surf-PHYS.float))<=.28;
}
export function ropeRoute(D,L,landing,down=false){
  const {R,side,rung}=L,F=D.frame,S=D.surface,sy=F.scaleY??F.scale;
  measureRopeHull(D,L);
  const fit=(y)=>{
    const grip=Math.max(rung.bottom,Math.min(rung.top,y+1.24/sy));
    const x=ropeRungX(R,side,grip,rung.bottom);
    for(const d of [.36,.41,.46,.51,.56]){
      const p=new T.Vector3(x+side*d/F.scale,y,R.z);
      if(!ropeHull.blocked(...S.global(p.x,p.y,p.z)))return p;
    }
    return new T.Vector3(side*Math.max(Math.abs(landing.point.x),Math.abs(x)+.56/F.scale),y,R.z);
  };
  const high=fit(R.y-.14/sy);
  const low=fit(Math.min(high.y-.26/sy,landing.dry?landing.point.y+.13/sy:rung.bottom-(PHYS.float-.10)/sy));
  const end=landing.point.clone();if(!landing.dry)end.y=low.y;
  return down?[L.L,high,low,end]:[low,high,L.L];
}

// Check the actual boarding mouth and travel intent. The standard generic
// ladder radius alone would also catch somebody walking past an adjacent rail.
export function ropeMouthReach(D,W,ladder,{dpad=false}={}){
  if(W.jumpQ||D.dockJump||D.deckHop||W.crouch||W.slide||W.down)return false;
  const {surface:S,frame:F}=D,{side,L}=ladder,[x,z]=S.local(W.x,W.z);
  const mouth=D.mesh?.userData.walkInfo?.boardingBay;
  // Use the walkable width of this actual opening instead of requiring
  // the player to line up at the center of a single rung.
  const wide=mouth?Math.max(0,Math.min(1,(mouth.half-.53)/.50)):0;
  const lane=mouth?Math.min(.28+.16*wide,mouth.half-(.15+.07*wide)):.25;
  const inset=(L.x-x)*side, sy=F.scaleY??F.scale;
  if(Math.abs(z-L.z)>lane||inset<-.13||inset>.075+.125*wide||Math.abs(W.y-(F.y+L.y*sy))>.33*sy)return false;
  const theta=(W.camYaw??W.yaw??0)-F.yaw;
  if(Math.sin(theta)*side<.63)return false;
  if(!dpad&&!forwardLadderWalk(W,true))return false;
  const f=dpad?1:ladderAxis(W);
  const k=W.keys||{},j=W.joy;
  const lateral=dpad?0:j?.on&&Math.hypot(j.x||0,j.y||0)>.12?j.x||0:+!!(k.KeyD||k.ArrowRight)-+!!(k.KeyA||k.ArrowLeft);
  const toward=(Math.sin(theta)*f-Math.cos(theta)*lateral)*side,
    along=Math.cos(theta)*f+Math.sin(theta)*lateral;
  if(toward/Math.hypot(f,lateral)<.65)return false;
  // At the deck's edge accept only a trajectory through the opening.
  return Math.abs(z-L.z+Math.max(0,inset)*along/toward*(F.scale/(F.scaleZ??F.scale)))<=lane;
}

// The feet can stop on the real deck edge. An intent held at that contact
// starts the downward transfer; a brush past the bay never starts climbing.
export function ropeContactHeld(D,ladder,dt){
  if(!ladder){D.ropeContact=null;return false;}
  const contact=D.ropeContact?.ladder===ladder?D.ropeContact:(D.ropeContact={ladder,held:0});
  contact.held+=Math.min(.08,Math.max(0,dt));
  if(contact.held<.18)return false;
  D.ropeContact=null;return true;
}
export const canJumpOffRopeTop=(D,W)=>!!(D&&!D.visit&&!D.scope&&W?.ride?.canJumpOffTop?.());

const easeRopeTurn=t=>{t=Math.max(0,Math.min(1,t));return t*t*(3-2*t);};
const yawDifference=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
// Wet rope boarding keeps the native route, but initially draws the rider
// where they actually swam up. Correct rung phase from that same drawn node.
export function beginWetRopeMountDraw(D,W,shown=null,waterY=null){
  if(!D?.deckFrame||!W?.swim)return null;
  const [u,v]=D.surface.local(W.x,W.z),F=D.frame;
  const stable=new T.Vector3(u,waterY??(W.y-F.y)/(F.scaleY??F.scale),v);
  const draw=D.deckFrame.worldToLocal(shown?.clone()??new T.Vector3(W.x,W.y,W.z));
  const delta=draw.clone().sub(stable);
  let age=0;
  return {draw,local(q,dt){
    age=Math.min(.36,age+Math.min(.05,dt));
    if(age>=.36){this.draw=null;return null;}
    return this.draw.copy(q).addScaledVector(delta,1-easeRopeTurn(age/.36));
  }};
}
// Hands have left the rungs at this point. Let the existing swim pose ease
// away from the last pictured rope position; never move the actual swimmer.
export function wetRopeReleaseDraw(state,feet,dt,out){
  if(!state.offset)state.offset=state.from.clone().sub(feet);
  const t=state.age/.33;
  if(t>=1){out.set(0,0,0);return false;}
  out.copy(state.offset).multiplyScalar(1-easeRopeTurn(t));
  state.age+=Math.min(.05,dt);
  return true;
}
export function climb(D,W,obj,points,yaw,done,{manual=false,down=false,abort,rope=false,faceCamera=false,jumpOffTop=false,wetMountDraw=null,wetWaterline=false,wetStartY=null,automaticUp=false}={}){
  if(W.ride)return;
  const S=D.surface,F=D.frame,[x,z]=S.local(W.x,W.z),sy=F.scaleY??F.scale;
  const path=[new T.Vector3(x,wetStartY??(W.y-F.y)/sy,z),...points.map(p=>new T.Vector3(p.x,p.y,p.z))];
  const lengths=path.slice(1).map((p,i)=>Math.max(.18,p.distanceTo(path[i])));
  const total=lengths.reduce((t,n)=>t+n,0);
  let pos=0;
  const viaDeck=jumpOffTop&&manual&&down&&rope&&S.deck?.at(x,z,(W.y-F.y)/sy);
  const launch=viaDeck?.stage==='deck'&&Math.abs(W.y-(F.y+viaDeck.y*sy))<.16
    ?{x:W.x,y:F.y+viaDeck.y*sy,z:W.z,speed:W.speed}:null;
  const ud=obj.userData;
  const ropeModel=rope&&D.bridge?.ladders?.find(L=>L.side===-Math.sign(yaw)&&L.rung);
  const wetTip=wetWaterline?ropeModel?.rung.bottom:null;
  const wetWeight=down?[0,0,0,1,1]:[0,1,0,0];
  const fitted={step:0,spacing:ROPE_RUNG_STEP*sy,reach:0};
  const targetYaw=F.yaw+yaw, startYaw=W.yaw??targetYaw, startCam=W.camYaw??startYaw, lookAtMount=W.look;
  const dir=down?-1:1, drive=ladderDrive({direction:dir,forward:down&&rope?-1:1,trackedDirection:dir});
  // Preserve mount, lip and exit timing; apply faster travel only where the
  // authored route actually moves vertically along the rungs.
  function rungSegment(at){
    let i=0;
    while(i<lengths.length-1&&at>=lengths[i])at-=lengths[i++];
    const a=path[i], b=path[i+1];
    return Math.abs(b.y-a.y)>.15&&Math.hypot(b.x-a.x,b.z-a.z)<.42;
  }
  function clear(){
    W.ride=W.ridePose=null;W.pose='idle';
    delete ud.ladderStep;delete ud.ladderSpacing;delete ud.ladderOver;delete ud.ladderRungFit;
    D.climbOff=null;
  }
  const cancelUpRecovery=()=>{if(!W.ride||!automaticUp||down||!abort)return false;clear();abort();return true;};
  D.climbOff=clear;W.ridePose='ladder';W.speed=0;W.jumpQ=false;
  W.ride=dt=>{
    if(W.jumpQ&&cancelUpRecovery())return 'done';
    let motion=manual&&!automaticUp?drive(W,rungSegment(pos)):1;
    if(manual&&pos===0&&motion<0&&ladderAxis(W)>.22)motion=0;
    pos=Math.max(0,Math.min(total,pos+Math.min(.08,Math.max(0,dt))*1.75*motion));
    let i=0,remaining=pos;
    while(i<lengths.length-1&&remaining>lengths[i])remaining-=lengths[i++];
    const blendAt=remaining/lengths[i],q=path[i].clone().lerp(path[i+1],blendAt);
    if(Number.isFinite(wetTip)){
      // Only the bottom end follows the live water line. Distance along the
      // rope and the center/top controls never advance while input is paused.
      const weight=wetWeight[i]+(wetWeight[i+1]-wetWeight[i])*blendAt;
      q.y+=(ropeModel.rung.bottom-wetTip)*weight;
    }
    [W.x,W.y,W.z]=S.global(q.x,q.y,q.z);
    if(rope){
      // Turn to the hull before passing the lip, with the camera only if
      // the player hasn't moved their look input. Reversing restores entry.
      const blend=easeRopeTurn(pos/(down?.66:.39));
      W.yaw=startYaw+yawDifference(startYaw,targetYaw)*blend;
      if(faceCamera&&W.look===lookAtMount)W.camYaw=startCam+yawDifference(startCam,targetYaw)*blend;
    }else W.yaw=targetYaw;
    const drawn=wetMountDraw?.local(q,dt)??q;
    ud.ladderStep=drawn.y/.305;ud.ladderSpacing=.305*sy;ud.ladderOver=0;
    // Only fit the visible third-person shaft grip. Keep the ride path,
    // lip transfer, first-person/VR descriptors and safe water offsets.
    if(ropeModel&&rungSegment(pos)&&Math.abs(drawn.z-ropeModel.R.z)<.19&&drawn.y<ropeModel.rung.top-.90/sy){
      const {R,side,rung}=ropeModel;
      const gripY=Math.max(rung.bottom,Math.min(rung.top,drawn.y+1.24/sy));
      const reach=(drawn.x-ropeRungX(R,side,gripY,rung.bottom))*side*F.scale;
      if(reach>.20&&reach<.68){
        fitted.spacing=(rung.step??ROPE_RUNG_STEP)*sy;
        fitted.step=(drawn.y-rung.top)/(rung.step??ROPE_RUNG_STEP);
        fitted.reach=Math.min(.535,Math.max(.255,reach));
        ud.ladderRungFit=fitted;
      }else delete ud.ladderRungFit;
    }else if(ud.ladderRungFit)delete ud.ladderRungFit;
    S.layer(W.y);
    if(motion>0&&pos===total){clear();done?.();return 'done';}
    if(motion<0&&pos===0){clear();abort?.();return 'done';}
    return 'active';
  };
  if(automaticUp&&!down&&abort)W.ride.cancelUpRecovery=cancelUpRecovery;
  if(manual)W.ride.manualLadder=true;
  if(rope)W.ride.exteriorRope=true;
  if(launch){
    // During the first hand-reach, Jump wins. Replant at most 0.30 m on
    // the same supported boards, never snap a climber up from the ladder.
    const canJump=()=>pos*F.scale<=.30&&!W.rest&&!W.down;
    W.ride.canJumpOffTop=canJump;
    W.ride.jumpOffTop=()=>{
      if(!canJump())return false;
      clear();
      Object.assign(W,launch,{air:false,vy:0,jumpQ:true,yaw:startYaw});
      if(W.look===lookAtMount)W.camYaw=startCam;
      if(W.body)Object.assign(W.body,{y:launch.y,last:launch.y,air:false,vy:0,off:0,climb:0});
      S.layer(launch.y);
      return true;
    };
  }
  return W.ride;
}


// A dry target is an authored deck with enough clear surface for both feet,
// not the texture/mesh bounds or an extension of the ship's floor.
export function dryRopeReach(W,world,dx,dz,toMouth,feetY,assistBeyond=1.9,visual=null){
  if(!world.deckAt||toMouth<0||toMouth>2.72)return null;
  const blockedFoot=(x,z,y)=>Math.abs((world.deckAt(x,z)??-1e6)-y)>.18||world.blocked(x,z);
  let sweep=toMouth+.20;
  for(let t=toMouth+.20;t<=toMouth+4.4;t+=.12){
    const y=world.deckAt(W.x+dx*t,W.z+dz*t);
    if(!Number.isFinite(y))continue;
    const reach=t+.36;
    if(t-toMouth<assistBeyond&&y-feetY<.25){
      // Ordinary short hops need no boost, but the camera still has to
      // leave the bobbing hull before touchdown. Reuse this real pier lip.
      if(visual)visual.y=y;
      return null;
    }
    // Short hops and open water need no assist, so skip a full obstacle
    // survey until there is an actual dry target. Still sweep every original
    // sample through its lip, once, even if an earlier target was too narrow.
    for(;sweep<=t;sweep+=.12)
      if(world.blocked(W.x+dx*sweep,W.z+dz*sweep))return null;
    const x=W.x+dx*reach,z=W.z+dz*reach;
    if(blockedFoot(x,z,y)||blockedFoot(x+dz*.25,z-dx*.25,y)||blockedFoot(x-dz*.25,z+dx*.25,y))continue;
    const rise=y-feetY;
    if(rise>1.78||rise< -1.85)return null;
    const speed=Math.min(9.6,Math.max(6.4,reach/.52));
    const g=32, time=reach/speed;
    if(time>.75)return null;
    // Include room for acceleration and a collision sample at the far lip;
    // otherwise the descending foot can hit the front face one step early.
    const flight=time+.085, vy=(rise+.13)/flight+g*flight*.5;
    const height=Math.max(1.10,vy*vy/(2*g));
    if(height>2.12)return null;
    return {speed,height,dx,dz,landingY:y};
  }
  return null;
}

// During a confirmed dry plank exit, leave the ship's visual frame at
// takeoff instead of carrying its bob all the way to the dry contact. This
// correction is never read by the walker, jump planner or collision sampler.
export function beginDryPlankDraw(J,W,live){
  if(!Number.isFinite(J.drawDryY))return null;
  const g=32,vy=Math.sqrt(2*g*J.jumpHeight);
  const discriminant=vy*vy+2*g*(W.y-J.drawDryY-.12);
  if(discriminant<0)return null;
  // Reach the unchanged world-space arc before even the high edge of the
  // chosen landing. Still let the start follow the actual launch frame.
  const horizon=.92*(vy+Math.sqrt(discriminant))/g;
  if(!Number.isFinite(horizon)||horizon<.25)return null;
  return {horizon,x:live.x-W.x,y:live.y-W.y,z:live.z-W.z};
}
// Short berth launches that actually clear the plank over water also leave
// the render frame before contact. Keep ordinary jumps, at-sea departures,
// swimmers and ladders out of this path. The sample just times the fade.
export function beginWetPlankDraw(J,W,world,live){
  if(!J?.drawWet||!J.crossed||!W.body.air||W.swim||Number.isFinite(world.deckAt(W.x,W.z)))return null;
  const water=world.water(W.x,W.z);
  if(!Number.isFinite(water))return null;
  const vy=W.body.vy,g=32;
  const disc=vy*vy+2*g*(W.y-water+.78);
  if(disc<0)return null;
  const horizon=Math.min(.40,.76*(vy+Math.sqrt(disc))/g);
  if(!Number.isFinite(horizon)||horizon<.14)return null;
  return {began:W.body.airT,horizon,x:live.x-W.x,y:live.y-W.y,z:live.z-W.z};
}
export function plankExitDraw(out,J,W,liveFloor=null){
  if(!J?.draw||!W.body.air)return false;
  const {began=0,horizon,x,y,z}=J.draw;
  const t=Math.min(1,Math.max(0,(W.body.airT-began)/horizon)),w=1-t*t*(3-2*t);
  out.set(W.x+x*w,W.y+y*w,W.z+z*w);
  // Don't sink into a visibly rising board during the last on-plank part of
  // the initial lift. Outside the plank no make-believe floor is introduced.
  if(Number.isFinite(liveFloor)&&!J.crossed)out.y=Math.max(out.y,liveFloor);
  return true;
}
// The preceding client build may still have its dock module cached.
export const dryPlankDraw=plankExitDraw;

// At sea the boarding rig need not be mounted. Use the same authored mouth
// as makeBoarding, including the aft offset on the largest hull.
export function isRopeDeparture(D,W){
  const U=D?.mesh?.userData?.walkInfo,b=U?.boardingBay;
  if(!b||!W||D.visit||!D.surface||!D.frame||!U.half)return false;
  const [x,z]=D.surface.local(W.x,W.z),F=D.frame;
  if(Math.abs(z-(b.ropeZ??b.z))>Math.min(.52,b.half-.09)||
    (U.half(z)-Math.abs(x))*F.scale>1.36)return false;
  const sy=F.scaleY??F.scale,y=(W.y-F.y)/sy;
  const hit=D.surface.deck.at(x,z,y);
  return hit?.stage==='deck'&&Math.abs(hit.y-y)*sy<=.26;
}

// The input ray can leave a plank through either side as well as the nose.
// Use its intersection with the real timber and the adjoining hull opening.
function boardingExit(D,W,world,x,z,deck,du,dv,aimX,aimZ,preview,outsideClear){
  const S=D.surface,F=D.frame,U=D.mesh.userData.walkInfo,b=U.boardingBay,p=b.plank;
  const sign=Math.sign(x)||1,start=sign*x,fromBoard=deck.stage==='plank';
  const sx=F.scale,sy=F.scaleY??sx,launch=W.y;
  const inOpening=v=>Math.abs(v-b.z)<=b.half-.09;
  const inBoard=(a,v)=>p&&a>=p.start-.12&&a<=p.end+1e-7&&Math.abs(v-p.z)<=p.hw-.003+1e-7;
  if(!fromBoard&&(!inOpening(z)||(b.rim-start)*sx>2.72))return null;
  if(preview)return true;
  const u=du*sign;
  const rim=b.rim;
  if(start<=rim&&u*sx<.12)return null;
  const hullT=Math.max(0,(rim-start)/Math.max(u,1e-7));
  const mouthZ=z+dv*hullT;
  const acrossBoard=inBoard(start+u*hullT,mouthZ);
  const overRail=hullT>0&&!inOpening(mouthZ)&&!acrossBoard;
  if(hullT>2.72||overRail&&(U.overboard.apertureOnly||(rim-start)*sx>1.16))return null;
  let until=hullT;
  if(acrossBoard){
    const tip=u>1e-7?(p.end-start)/u:Infinity;
    const flank=Math.abs(dv)>1e-7?(p.z+Math.sign(dv)*(p.hw-.003)-z)/dv:Infinity;
    until=Math.max(0,Math.min(tip,flank));
    // Inward jumps along the plank return to normal deck movement.
    if(!Number.isFinite(until)||start+u*until<rim-.015)return null;
  }
  if(until>3.6)return null;
  const crest=overRail?F.y+U.overboard.sample(mouthZ).y*sy:launch;
  if(crest-launch>1.75)return null;
  const lip={};
  const dry=!D.atSea&&!overRail?dryRopeReach(W,world,aimX,aimZ,until,launch,acrossBoard?1.30:1.90,lip):null;
  const support=(a,v)=>{
    const hit=S.deck.at(a,v,deck.y);
    return hit&&(hit.stage==='deck'||hit.stage==='plank')?hit:null;
  };
  const outside=(a,c)=>{
    const [q,v]=S.local(a,c),r=sign*q;
    if(inBoard(r,v))return false;
    if(inOpening(v))return r>rim+1e-7;
    return r>U.overboard.sample(Math.max(U.overboard.stern,Math.min(U.overboard.bow,v))).x+.16/sx;
  };
  const clear=(a,c,y)=>{
    if(outsideClear)return outsideClear(a,y,c);
    if(world.blocked(a,c))return false;
    const dock=world.deckAt?.(a,c),floor=Number.isFinite(dock)?dock:(world.water?.(a,c)==null?world.ground(a,c):null);
    return !Number.isFinite(floor)||y+.08>=floor;
  };
  const inner=v=>sign*(inOpening(v)?rim-.012:U.half(v)-.24);
  const edgeFloor=v=>support(inner(v),v);
  return {
    crossed:false,outX:W.x+aimX*(until+.70),outZ:W.z+aimZ*(until+.70),
    jumpHeight:Math.max(1.10,crest-launch+.40,dry?.height??0),jumpPace:dry,
    drawDryY:dry?.landingY??lip.y,drawWet:!D.atSea&&!dry,
    outside,
    onDeck(a,c){
      const hit=support(...S.local(a,c));
      return !!hit&&(!W.body?.air||W.body.y+.08>=F.y+hit.y*sy);
    },
    floor(a,c){
      const [q,v]=S.local(a,c),hit=support(q,v)??edgeFloor(v);
      return hit?F.y+hit.y*sy:launch;
    },
    permits(a,c,pa,pc){
      const feet=W.body?.y??W.y;
      if(this.crossed||outside(pa,pc))return outside(a,c)&&clear(a,c,feet);
      const [q,v]=S.local(a,c),[from,prior]=S.local(pa,pc);
      const off=outside(a,c),last=support(from,prior);
      // On a fitted plank or flush threshold, a failed surface check means
      // a real obstruction. Never substitute a nearby floor through it.
      if(!off&&(inBoard(q*sign,v)||inOpening(v)))return false;
      // A genuine outboard plank edge needs no deck underneath the free end.
      if(off&&last?.stage==='plank'&&from*sign>=rim-.03)
        return feet>=F.y+last.y*sy+.025&&clear(a,c,feet);
      // Bridge only the collision capsule inset. Cannons, masts and the
      // solid portion of the rail still block low or misdirected leaps.
      if(q*sign<inner(v)*sign||Math.abs(v-b.z)>b.half+.5)return false;
      const pad=edgeFloor(v);
      if(!pad)return false;
      const open=inOpening(v);
      const top=F.y+(open?pad.y:U.overboard.sample(v).y)*sy;
      if((!open||off)&&feet<top+.025)return false;
      return !off||clear(a,c,feet);
    },
    settle(){
      const [q,v]=S.local(W.x,W.z);
      if(this.crossed||W.body.air||support(q,v)||Math.abs(q-inner(v))*sx>.80)return;
      const hit=edgeFloor(v);
      if(!hit)return;
      [W.x,W.y,W.z]=S.global(inner(v),hit.y,v);
      W.body.y=W.body.last=W.y;
    }
  };
}

// Intentional jumps may clear the real outside rail, but never ordinary
// walking, doors, cabins, stairs, masts, or someone else's moving hull.
// Ordinary movement may leave the real open gangplank nose. The rest of the
// deck (closed rails, other layers, cannon bodies and occupied stations) keeps
// the existing collision rules. This is a fall, not a synthetic jump.
export function plankWalkOff(D,W,x,z,px,pz,clear){
  const S=D?.surface,F=D?.frame,p=D?.mesh?.userData?.walkInfo?.boardingBay?.plank;
  if(!p||D.visit&&!D.physicalGuest||D.scope||W.ride||W.rest||W.air||W.body?.air||W.swim||W.body?.swim||W.down||
     ![x,z,px,pz].every(Number.isFinite))return null;
  const [u,v]=S.local(x,z),[a,b]=S.local(px,pz),side=Math.sign(a),sy=F.scaleY??F.scale;
  const feet=W.body?.y??W.y,base=(feet-F.y)/sy;
  const inside=v=>Math.abs(v-p.z)<=p.hw-.003;
  if(!side||!inside(b)||!inside(v)||side*a<p.start-.12||side*a>p.end||side*u<=p.end)return null;
  const support=S.deck.at(a,b,base);
  if(support?.stage!=='plank'||Math.abs(support.y-base)*sy>.26||S.crewBlocked(x,z,px,pz,feet)||!clear(x,z))return null;
  const outside=(x,z)=>side*S.local(x,z)[0]>p.end;
  return {walkingExit:true,crossed:false,outX:x,outZ:z,jumpHeight:1.1,
    outside,permits:(x,z,px,pz)=>outside(px,pz)&&outside(x,z)&&clear(x,z)&&!S.crewBlocked(x,z,px,pz,feet),
    floor:(x,z)=>S.ground(x,z),onDeck:(x,z)=>!outside(x,z)};
}

export function shipRailJump(D,W,world,{preview=false,outsideClear=null}={}){
  const S=D?.surface,F=D?.frame,U=D?.mesh?.userData,P=U?.walkInfo?.overboard;
  if(!P||D.visit&&!D.physicalGuest||!W||W.air||W.body?.air||W.swim||W.body?.swim||W.ride||W.rest||W.crouch||W.slide||W.down)return null;
  const [x,z]=S.local(W.x,W.z), sy=F.scaleY??F.scale, sz=F.scaleZ??F.scale, base=(W.y-F.y)/sy;
  const deck=S.deck.at(x,z,base);
  if(!deck||!['deck','quarter','helm','forecastle','plank'].includes(deck.stage)||Math.abs(deck.y-base)*sy>.26)return null;
  const keys=W.keys||{},joy=W.joy,yaw=W.camYaw??W.yaw??0;
  const stick=joy?.on&&Math.hypot(joy.x||0,joy.y||0)>.12;
  const f=stick?-joy.y:+!!(keys.KeyW||keys.ArrowUp)-+!!(keys.KeyS||keys.ArrowDown);
  const side=stick?joy.x:+!!(keys.KeyD||keys.ArrowRight)-+!!(keys.KeyA||keys.ArrowLeft);
  const n=Math.hypot(f,side);
  if(!preview&&n<.18)return null;
  const aimX=n>=.18?(Math.sin(yaw)*f-Math.cos(yaw)*side)/n:0;
  const aimZ=n>=.18?(Math.cos(yaw)*f+Math.sin(yaw)*side)/n:0;
  const [dx,dz]=n>=.18?S.local(W.x+aimX,W.z+aimZ):[x,z];
  const dirs=[['side',Math.sign(x)||1],['cap',1],['cap',-1]];
  const sample=(u,v)=>P.sample(Math.max(P.stern,Math.min(P.bow,v)));
  const plank=U.walkInfo.boardingBay?.plank;
  const onPlank=(u,v)=>!!plank&&Math.abs(v-plank.z)<plank.hw-.10&&Math.abs(u)>=plank.start-.14;
  const open=(u,v)=>{const b=U.walkInfo.boardingBay;return !!b&&Math.abs(v-b.z)<b.half-.13;};
  if(U.walkInfo.boardingBay&&U.walkInfo.half&&(deck.stage==='plank'||deck.stage==='deck')){
    const jump=boardingExit(D,W,world,x,z,deck,dx-x,dz-z,aimX,aimZ,preview,outsideClear);
    if(jump||deck.stage==='plank')return jump;
  }
  for(const [axis,sign] of dirs){
    const isSide=axis==='side', end=sign===1?P.bow:P.stern, s=isSide?F.scale:sz, across=isSide?sz:F.scale, margin=.16/s;
    if(P.apertureOnly&&(!isSide||!open(x,z)))continue;
    if(!isSide&&(sign===1?deck.stage!=='forecastle':!['quarter','helm'].includes(deck.stage)))continue;
    const point=(u,v)=>isSide?u:v;
    const raw=(u,v)=>isSide?sign*u-(onPlank(u,v)?plank.end:open(u,v)?U.walkInfo.boardingBay.rim:sample(u,v).x):sign*(v-end);
    const bay=U.walkInfo.boardingBay;
    const outward=(dx-x)*sign, toMouth=bay?bay.rim-sign*x:Infinity;
    const projectedZ=outward>.15?z+(dz-z)*toMouth/outward:z;
    // Let a running jump begin several steps inboard of the real opening.
    // A lateral jump toward uncut rail keeps the old edge-only window.
    const plankLine=isSide&&onPlank(x,z)&&outward>.60&&
      Math.abs(z+(dz-z)*(plank.end-sign*x)/outward-plank.z)<plank.hw-.10;
    const ropeLine=isSide&&(plankLine||(deck.stage==='deck'&&open(x,z)&&open(x,projectedZ)&&outward>.60));
    const gap=-raw(x,z)*s;
    const lip=!preview&&ropeLine&&!D.atSea&&gap>=-.04&&gap<=2.72?{}:null;
    const dry=lip
      ?dryRopeReach(W,world,aimX,aimZ,Math.max(0,gap/(outward*s)),W.y,plankLine?1.30:1.9,lip)
      :null;
    // Deliberately jumping through the actual open bay can begin from
    // the same short supported runway at walking pace. No rail/prop bypass.
    const runway=ropeLine;
    if(gap<-.04||gap>(runway?2.72:1.16))continue;
    if(!preview&&((point(dx,dz)-point(x,z))*sign*s<.42))continue;
    if(preview)return true;
    // The jumping player still collides with deck props on the way to the
    // edge. Only bridge the last strip beyond the deck's capsule boundary.
    const edgeInset=.48/s, drift=.58/across;
    const landingRadius=.26/s;
    const validDeck=(u,v)=>{
      const hit=S.deck.at(u,v,base);
      return hit&&hit.stage===deck.stage&&(deck.stage==='plank'||Math.abs(hit.y-deck.y)*sy<.34)?hit:null;
    };
    const pad=(u,v)=>{
      if(isSide&&Math.abs(v-z)>drift || !isSide&&Math.abs(u-x)>drift)return false;
      // At a real rope cutout, the deck collision capsule stops inboard
      // of the visible sill. Sample on its actual deck side, not an
      // arbitrary offset from the (much wider on big hulls) outer plank.
      const p=isSide?onPlank(u,v)?plank.end-edgeInset:open(u,v)?U.walkInfo.half?.(v)-.30:sample(u,v).x-edgeInset:end*sign-edgeInset;
      if(isSide&&open(u,v)&&!Number.isFinite(p))return !!validDeck(sign*(bay.rim-.48/s),v)||!!validDeck(sign*(bay.rim-.74/s),v);
      return !!(isSide?validDeck(sign*p,v):validDeck(u,sign*p)) ||
        !!(isSide?validDeck(sign*(p-.26/s),v):validDeck(u,sign*(p-.26/s)));
    };
    if(!pad(x,z))continue;
    // Rail top is from the rendered cap (not a guessed global jump height).
    const launchY=W.y;
    const height=(u,v)=>isSide&&onPlank(u,v)?Math.max(launchY,F.y+boardingPlankY(plank,u)*sy):isSide&&open(u,v)?launchY:F.y+sample(u,isSide?v:end).y*sy;
    const h0=height(x,z);
    if(h0-launchY>1.75)continue;
    let jumpedOutside=false;
    const outside=(a,b)=>raw(...S.local(a,b))>margin;
    const clear=(a,b)=>{
      const feet=W.body?.y??W.y;
      if(outsideClear)return outsideClear(a,feet,b);
      if(world.blocked(a,b))return false;
      const deckY=world.deckAt?.(a,b);
      const floor=Number.isFinite(deckY)?deckY:(world.water?.(a,b)==null?world.ground(a,b):null);
      return !Number.isFinite(floor)||feet+.08>=floor;
    };
    const [outX,,outZ]=S.global(isSide?sign*((onPlank(x,z)?plank.end:open(x,z)?bay.rim:sample(x,z).x)+1.0/s):x,deck.y,isSide?z:end+sign*1.0/s);
    return {crossed:false,outX,outZ,
      jumpHeight:Math.max(1.10,h0-launchY+.40,dry?.height??0),
      jumpPace:dry,
      drawDryY:ropeLine?(dry?.landingY??lip?.y):null,
      drawWet:ropeLine&&!D.atSea&&!dry,
      outside,
      floor(a,b){const [u,v]=S.local(a,b),hit=validDeck(u,v);return hit?F.y+hit.y*sy:launchY;},
      onDeck(a,b){const [u,v]=S.local(a,b);return !!validDeck(u,v);},
      permits(a,b,pa,pb){
        if(outside(pa,pb))jumpedOutside=true;
        if(jumpedOutside)return outside(a,b)&&clear(a,b);
        const [u,v]=S.local(a,b),[pu,pv]=S.local(pa,pb);
        const sillSpan=isSide&&onPlank(u,v)?edgeInset:isSide&&open(u,v)?Math.max(edgeInset,Math.min(1.05/s,bay.rim-(U.walkInfo.half?.(v)??bay.rim)+.34)):edgeInset;
        if(!pad(u,v)||raw(u,v)<-sillSpan)return false;
        const cleartop=height(u,v),feet=W.body?.y??W.y;
        if((raw(u,v)>-landingRadius||raw(pu,pv)>-landingRadius)&&feet<cleartop+.025)return false;
        return !outside(a,b)||clear(a,b);
      }
    };
  }
  return null;
}
