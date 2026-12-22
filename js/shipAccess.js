import {ladderAxis,ladderDrive} from './ladderMotion.js';
import { chartDeskLayout, CHART_STOOL_TOP } from './chartDesk.js';
import { joineryMap } from './quartersFinish.js';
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

// All dimensions are in the same metres as captainRoute, including on stretched ships.
export function quartersPlan(r){
  const {half:w,length:l,z,floor}=r.room, d=r.door;
  const head=.24+Math.min(.55,Math.max(0,l-3.25)*.18);
  const foot=head+2.13, width=Math.min(1.22,w-.68);
  const {front,cz,seat}=chartDeskLayout(w,l);
  const deskZ=z+cz;
  const end=z+l, holdZ=d.z-1.20;
  // A brass-railed companion stair enters at the forward (clock) wall,
  // descending toward the stern. Compact cabins fit the stair alongside
  // the existing berth rather than cutting through its mattress or drawers.
  const low=floor-2.38, top=floor+.02, topZ=end-.46, bottomZ=topZ-2.52;
  const hx=l<5.95?.35:.445, inside=w-.02-width;
  const x=Math.min(w-.67,(w+.89)*.5,l<5.95?inside-hx-.045:Infinity);
  const opening={x,z:(topZ+bottomZ)/2,hx,hz:(topZ-bottomZ)/2};
  const stair={x,hx,topZ,bottomZ,top,low,count:13};
  // Cargo cellar under the stairs is still part of the same hold. The
  // short outboard aisle turns into the centre storage lane at the foot.
  const aft=Math.min(holdZ-2.22,bottomZ-.76),fore=holdZ+2.22;
  const side={inner:1.285,outer:Math.max(1.285,x+hx+.09),halfZ:(topZ-aft)*.5,z:(topZ+aft)*.5};
  const hold={x:0,z:holdZ,aft,fore,chest:holdZ-1.64,side,
    nearX:x,near:topZ+.10,mouth:topZ,footX:x,foot:bottomZ-.32};


  return {w,l,z,floor,end,head:z+head,bedX:w-.02-width/2,inside:w-.02-width,
    chestZ:z+foot+Math.max(.08,Math.min(.35,(l-foot)/2)),front,deskZ,
    seat,seatTop:CHART_STOOL_TOP,closetX:-w+.43,closetZ:end-.45,
    hatch:topZ,opening,low,stair,
    // Keep the bedside stand and stern crew clear of the new railing.
    wakeX:Math.min(.12,x-hx-.27),
    // Crew greet the captain from the stern window, facing into the room.
    crew:{x:z+.62>bottomZ-.19?Math.min(.04,x-hx-.24):.04,y:floor,z:z+.62,yaw:.15},
    hold};
}
export function fitOut({box,add,lite},room,door){
  const p=quartersPlan({room,door}),x=p.closetX,z=p.l-.45;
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
    add('walnut',new T.CylinderGeometry(.157,.184,.067,20),[0,.93,.268]);
    add('brass',new T.CylinderGeometry(.022,.047,.229,12),[0,1.07,.268]);
    for(let j=0;j<5;j++)add('brass',new T.TorusGeometry(.217-j*.012,.008,6,36),[0,1.202,.268],[j*.68,.26+j*.33,j*.48]);
    add('gilding',new T.SphereGeometry(.061,14,9),[0,1.202,.268]);
    for(const side of [-1,1]){
      const x=side*p.w*.708,y=room.height-.68,z=Math.min(1.84,p.l*.4);
      add('iron',new T.CylinderGeometry(.012,.012,.36,7),[x,y+.35,z]);
      add('candle',new T.CylinderGeometry(.072,.075,.242,10),[x,y,z]);
      add('brass',new T.CylinderGeometry(.031,.134,.105,12),[x,y+.196,z]);
      for(const t of [-1,1]){
        add('brass',new T.CylinderGeometry(.117,.117,.036,12),[x,y+t*.13,z]);
        for(const k of [-1,1])box('iron',x+t*.066,y,z+k*.066,.014,.248,.014);
      }
      for(let j=0;j<3;j++){
        const u=side*(.36+j*.144),height=.162+(j%2)*.071;
        add(j%2?'leather':'green',new T.CylinderGeometry(.046,.055,height,10),[u,.898+height*.5,.22]);
        add('brass',new T.CylinderGeometry(.019,.029,.058,8),[u,.919+height,.22]);
        add('parchment',new T.CylinderGeometry(.054,.055,.063,10),[u,.962,.22]);
      }
    }
  }
  // Perch, domed cage, ring and feed cup on a bracket beside the wardrobe.
  const cx=x+.23,cz=z-.59;
  box('teak',cx,1.16,cz,.56,.065,.64);
  for(const y of [1.22,1.72])add('brass',new T.CylinderGeometry(.24,.24,.045,16),[cx,y,cz]);
  for(let i=0,n=lite?8:16;i<n;i++){
    const a=i*2*Math.PI/n;
    box('brass',cx+.218*Math.cos(a),1.47,cz+.218*Math.sin(a),.013,.5,.013);
  }
  add('brass',new T.SphereGeometry(.217,12,5,0,Math.PI*2,0,Math.PI/2),[cx,1.73,cz]);
  add('iron',new T.TorusGeometry(.058,.012,5,12),[cx,1.98,cz]);
  box('teak',cx,1.38,cz,.435,.032,.032);
  add('brass',new T.CylinderGeometry(.063,.046,.08,8),[cx+.1,1.28,cz+.096]);
  const o=p.opening,h=p.hold.z-p.z;
  const [aft,fore]=[p.hold.aft-p.z,p.hold.fore-p.z];
  const mid=(aft+fore)/2,span=fore-aft;
  const low=p.low-p.floor;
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
    for(const t of [-1,1]){
      const crate=h+(t<0&&s>0?-1.08:t*1.67);
      box('teak',s*.89,low+.35,crate,.64,.7,.72);
      for(const y of [.08,.61])box('iron',s*.89,low+y,crate,.66,.048,.735);
    }
  }
  // Use the exact tread bounds shared with the collision layer. Timber
  // nosings and turned rail caps are merged into the cabin's existing batch.
  const F=p.stair, rise=(F.top-F.low)/F.count, run=(F.topZ-F.bottomZ)/F.count;
  const A=F.bottomZ-p.z, B=F.topZ-p.z, sh=B-A;
  for(let i=0;i<F.count;i++){
    const z=B-(i+.5)*run, y=F.top-p.floor-(i+1)*rise;
    box('teak',F.x,y-.047,z,2*F.hx,.094,run+.008);
    box('walnut',F.x,y+rise*.5-.012,z+run*.5-.024,2*F.hx,.94*rise,.050);
    box('brass',F.x,y-.007,z-run*.5+.024,2*F.hx-.08,.014,.043);
  }
  const railY=.71;
  for(const side of [-1,1]){
    const x=F.x+side*(F.hx+.026);
    box('ebony',x,railY,(A+B)/2,.075,.078,sh+.07);
    box('teak',x,railY+.043,(A+B)/2,.103,.04,sh+.09);
    for(let i=0;i<=4;i++){
      const z=A+sh*i/4;
      box('walnut',x,.35,z,.064,.70,.063);
      box('brass',x,.745,z,.082,.041,.082);
    }
    box('walnut',x,low*.5-.11,(A+B)/2,.062,.094,Math.hypot(sh,F.top-F.low),[-Math.atan2(F.top-F.low,sh),0,0]);
  }
  box('ebony',F.x,railY,A-.025,2*F.hx+.095,.078,.074);
  box('teak',F.x,railY+.044,A-.025,2*F.hx+.11,.04,.10);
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
export function cutDeck(g,{x,z,hx,hz}){
  const pos=[],uv=[],idx=[],a=g.attributes.position,t=g.attributes.uv;
  const mix=(x,y,k)=>x+(y-x)*k;
  for(let i=0;i<a.count-2;i+=2){
    const a0=a.getZ(i),a1=a.getZ(i+2);
    const splits=[a0,...[z-hz,z+hz].filter(k=>k>a0&&k<a1),a1];
    for(let j=1;j<splits.length;j++){
      const l=splits[j-1],r=splits[j],hole=Math.abs((l+r)/2-z)<hz;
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
  const f=p.stair,dx=Math.abs(x-f.x);
  if(dx<f.hx+.17&&z>f.bottomZ-.13&&z<f.topZ-.015)return null;
  if(dx<f.hx+.13&&z>=f.topZ-.015&&z<=f.topZ+.17)return {stage:'room',y:f.top};
  if(x>p.inside-.27&&z>p.head-.28&&z<p.chestZ+.55)return null;
  if(x<p.front+.29&&z<p.deskZ+1.36)return null;
  if(Math.hypot(x-p.seat,z-p.deskZ)<.44)return null;
  if(x<p.closetX+.77&&z>p.closetZ-1.08)return null;
  return {stage:'room',y:p.floor+.02};
}
export function inHold(p,x,z){
  const h=p.hold;
  if(!h)return false;
  const F=p.stair;
  if(z>=h.aft+.19&&z<=F.bottomZ+.10&&x>=-.54&&x<=F.x+F.hx-.15)return true;
  if(z<F.topZ&&z>F.bottomZ+.08&&Math.abs(x-F.x)<F.hx-.14)return false;
  return Math.abs(x)<.95&&z>h.aft+.26&&z<h.z+1.85&&
    !(Math.abs(x)<.58&&Math.abs(z-h.chest)<.31)&&
    !(Math.abs(x)>.29&&Math.abs(z-h.z)>1.02)&&
    !(Math.abs(x)<.76&&Math.abs(z-h.z-.47)<.29);
}

// Accommodate the walking capsule but don't add unwitnessed invisible floor
// beyond the tread. A new level is chosen by the walker's actual feet.
export function holdStairLayer(p,x,z){
  const F=p?.stair;if(!F||Math.abs(x-F.x)>F.hx-.13||z>F.topZ-.014||z<F.bottomZ-.018)return null;
  const t=Math.max(0,Math.min(.999999,(F.topZ-z)/(F.topZ-F.bottomZ)));
  return {stage:'holdStairs',y:F.top-(F.top-F.low)*(1+Math.floor(t*F.count))/F.count};
}
export function holdRailBlocks(p,x,z,px,pz,from,to){
  const F=p?.stair;if(!F||!from||!to||!Number.isFinite(px)||!Number.isFinite(pz))return false;
  const on=q=>q.stage==='holdStairs';
  if(on(from)===on(to))return false;
  const other=on(from)?to:from, oz=on(from)?z:pz;
  if(other.stage==='hold') return oz>F.bottomZ+.025;
  if(['room','passage'].includes(other.stage))return oz<F.topZ-.04;
  return true;
}

export function makeBoarding(D,berth,world){
  const {surface:S,frame:F,deckFrame:root,mesh}=D;
  const {deck,local}=S, bay=mesh.userData.walkInfo?.boardingBay;
  if(!bay)return null;
  const {x,z}=berth.ashore,[ax,az]=local(x,z);
  if(!Number.isFinite(world.ground(x,z))||Math.abs(ax)>38||Math.abs(az)>42)return null;
  const info=mesh.userData.walkInfo,ropeZ=bay.z, deckY=info.deckY(ropeZ);
  const at=(u,v,w)=>new T.Vector3(u,v,w);
  const ladders=[-1,1].map(side=>{
    const edge=info.half(ropeZ)-.29;
    let land=null;
    for(let x=edge;x>=.84;x-=.13){
      if([-.13,0,.13].every(j=>deck.layers(side*x,ropeZ+j).some(q=>q.stage==='deck'))){land=x;break;}
    }
    return land==null?null:{side,R:at(side*(bay.rim+.14),deckY+.10,ropeZ),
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
  const bottom=(-F.y-.82)/F.scale;
  for(const ladder of ladders){
    const {R,side}=ladder,z=R.z,half=Math.min(.36,bay.half-.065);
    for(const j of [-half,half]){
      const y=R.y, g=new T.TubeGeometry(new T.CatmullRomCurve3([
        at(R.x-side*.222,y-.027,z+j),at(R.x-side*.117,y+.012,z+j),
        at(R.x,y-.10,z+j),at(R.x+side*.04,(y+bottom)*.5,z+j),at(R.x+side*.105,bottom,z+j)
      ]),18,.038,6,false);
      const color=new T.Color(0xaf905b),colors=[];
      for(let i=0;i<g.attributes.position.count;i++)colors.push(color.r,color.g,color.b);
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));pieces.push(g);
    }
    for(let y=R.y-.17;y>bottom;y-=.29){
      const dx=side*.10*(R.y-y)/Math.max(.1,R.y-bottom);
      bar(at(R.x+dx,y,z-half-.034),at(R.x+dx,y,z+half+.034),.115,.055,0x825535);
    }
  }
  const geo=mergeGeometries(pieces),mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.76});
  weatheredBoards(mat);const obj=new T.Mesh(geo,mat);obj.receiveShadow=true;group.add(obj);
  const dist=(w,p)=>{const [x,z]=local(w.x,w.z);return Math.hypot(x-p.x,z-p.z);};
  return {ladders,ropeZ,dist,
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

// Only a real dry-shore jump can use this landing surface. A plank or the
// clear inboard bay must be underneath the feet; neither the hull walls,
// rails, cannons nor a lower hold can be used as a shortcut.
export function shoreJumpFloor(D,W,x,z){
  const S=D?.surface,F=D?.frame,bay=D?.mesh?.userData?.walkInfo?.boardingBay;
  if(!S||!F||!bay||!W||W.swim||W.body?.swim||!Number.isFinite(W.body?.y))return null;
  const [u,v]=S.local(x,z), side=Math.sign(u);
  if(!side||Math.abs(v-bay.z)>bay.half-.12||Math.abs(u)<Math.max(.45,bay.rim-1.75))return null;
  const layer=S.deck.layers(u,v).find(q=>q.stage==='plank'||q.stage==='deck');
  if(!layer)return null;
  const y=S.global(u,layer.y,v)[1];
  return W.body.y>=y-.06?y:null;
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

// Check the actual boarding mouth and travel intent. The standard generic
// ladder radius alone would also catch somebody walking past an adjacent rail.
export function ropeMouthReach(D,W,ladder,{dpad=false}={}){
  if(W.jumpQ||D.dockJump||D.deckHop||W.crouch||W.slide||W.down)return false;
  const {surface:S,frame:F}=D,{side,L}=ladder,[x,z]=S.local(W.x,W.z);
  const mouth=D.mesh?.userData.walkInfo?.boardingBay;
  const lane=mouth?Math.min(.28,mouth.half-.15):.25;
  const inset=(L.x-x)*side;
  if(Math.abs(z-L.z)>lane||inset<-.13||inset>.075||Math.abs(W.y-(F.y+L.y*F.scale))>.33*F.scale)return false;
  const theta=(W.camYaw??W.yaw??0)-F.yaw;
  if(Math.sin(theta)*side<.63)return false;
  const f=dpad?1:ladderAxis(W);
  if(f<.22)return false;
  const k=W.keys||{},j=W.joy;
  const lateral=dpad?0:j?.on&&Math.hypot(j.x||0,j.y||0)>.12?j.x||0:+!!(k.KeyD||k.ArrowRight)-+!!(k.KeyA||k.ArrowLeft);
  return (Math.sin(theta)*f-Math.cos(theta)*lateral)*side/Math.hypot(f,lateral)>=.65;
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
export function climb(D,W,obj,points,yaw,done,{manual=false,down=false,abort,rope=false,faceCamera=false,jumpOffTop=false}={}){
  if(W.ride)return;
  const S=D.surface,F=D.frame,[x,z]=S.local(W.x,W.z);
  const path=[new T.Vector3(x,(W.y-F.y)/F.scale,z),...points.map(p=>new T.Vector3(p.x,p.y,p.z))];
  const lengths=path.slice(1).map((p,i)=>Math.max(.18,p.distanceTo(path[i])));
  const total=lengths.reduce((t,n)=>t+n,0);
  let pos=0;
  const viaDeck=jumpOffTop&&manual&&down&&rope&&S.deck?.at(x,z,(W.y-F.y)/F.scale);
  const launch=viaDeck?.stage==='deck'&&Math.abs(W.y-(F.y+viaDeck.y*F.scale))<.16
    ?{x:W.x,y:F.y+viaDeck.y*F.scale,z:W.z,speed:W.speed}:null;
  const ud=obj.userData;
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
    delete ud.ladderStep;delete ud.ladderSpacing;delete ud.ladderOver;
    D.climbOff=null;
  }
  D.climbOff=clear;W.ridePose='ladder';W.speed=0;W.jumpQ=false;
  W.ride=dt=>{
    let motion=manual?drive(W,rungSegment(pos)):1;
    if(manual&&pos===0&&motion<0&&ladderAxis(W)>.22)motion=0;
    pos=Math.max(0,Math.min(total,pos+Math.min(.08,Math.max(0,dt))*1.75*motion));
    let i=0,remaining=pos;
    while(i<lengths.length-1&&remaining>lengths[i])remaining-=lengths[i++];
    const q=path[i].clone().lerp(path[i+1],remaining/lengths[i]);
    [W.x,W.y,W.z]=S.global(q.x,q.y,q.z);
    if(rope){
      // Turn to the hull before passing the lip, with the camera only if
      // the player hasn't moved their look input. Reversing restores entry.
      const blend=easeRopeTurn(pos/(down?.66:.39));
      W.yaw=startYaw+yawDifference(startYaw,targetYaw)*blend;
      if(faceCamera&&W.look===lookAtMount)W.camYaw=startCam+yawDifference(startCam,targetYaw)*blend;
    }else W.yaw=targetYaw;
    ud.ladderStep=q.y/.305;ud.ladderSpacing=.305*F.scale;ud.ladderOver=0;
    S.layer(W.y);
    if(motion>0&&pos===total){clear();done?.();return 'done';}
    if(motion<0&&pos===0){clear();abort?.();return 'done';}
    return 'active';
  };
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
export function dryRopeReach(W,world,dx,dz,toMouth,feetY){
  if(!world.deckAt||toMouth<0||toMouth>2.72)return null;
  const probe=(t,side=0)=>[W.x+dx*t-dz*side,W.z+dz*t+dx*side];
  for(let t=toMouth+.20;t<=toMouth+4.4;t+=.12){
    const a=probe(t), y=world.deckAt(...a);
    // First obstacle really is a blocker. Do not place a target through it.
    if(world.blocked(...a))return null;
    if(!Number.isFinite(y))continue;
    const reach=t+.36;
    if(t-toMouth<1.9)return null; // a normal short hop is already sufficient
    const feet=[probe(reach),probe(reach,-.25),probe(reach,.25)];
    if(feet.some(p=>Math.abs((world.deckAt(...p)??-1e6)-y)>.18||world.blocked(...p)))continue;
    const rise=y-feetY;
    if(rise>1.05||rise< -1.85)return null;
    const speed=Math.min(9.6,Math.max(6.4,reach/.52));
    const g=32, time=reach/speed;
    if(time>.75)return null;
    // Include room for acceleration and a collision sample at the far lip;
    // otherwise the descending foot can hit the front face one step early.
    const flight=time+.085, vy=(rise+.13)/flight+g*flight*.5;
    const height=Math.max(1.10,vy*vy/(2*g));
    if(height>1.72)return null;
    return {speed,height,dx,dz};
  }
  return null;
}

// Intentional jumps may clear the real outside rail, but never ordinary
// walking, doors, cabins, stairs, masts, or someone else's moving hull.
export function shipRailJump(D,W,world,{preview=false,outsideClear=null}={}){
  const S=D?.surface,F=D?.frame,U=D?.mesh?.userData,P=U?.walkInfo?.overboard;
  if(!P||D.visit||!W||W.air||W.body?.air||W.swim||W.body?.swim||W.ride||W.rest||W.crouch||W.slide||W.down)return null;
  const [x,z]=S.local(W.x,W.z), s=F.scale, base=(W.y-F.y)/s;
  const deck=S.deck.at(x,z,base);
  if(!deck||!['deck','quarter','helm','forecastle','plank'].includes(deck.stage)||Math.abs(deck.y-base)*s>.26)return null;
  const keys=W.keys||{},joy=W.joy,yaw=W.camYaw??W.yaw??0;
  const stick=joy?.on&&Math.hypot(joy.x||0,joy.y||0)>.12;
  const f=stick?-joy.y:+!!(keys.KeyW||keys.ArrowUp)-+!!(keys.KeyS||keys.ArrowDown);
  const side=stick?joy.x:+!!(keys.KeyD||keys.ArrowRight)-+!!(keys.KeyA||keys.ArrowLeft);
  const n=Math.hypot(f,side);
  if(!preview&&n<.18)return null;
  const [dx,dz]=n>.18?S.local(W.x+(Math.sin(yaw)*f-Math.cos(yaw)*side)/n,W.z+(Math.cos(yaw)*f+Math.sin(yaw)*side)/n):[x,z];
  const dirs=[['side',Math.sign(x)||1],['cap',1],['cap',-1]], margin=.16/s;
  const sample=(u,v)=>P.sample(Math.max(P.stern,Math.min(P.bow,v)));
  const plank=U.walkInfo.boardingBay?.plank;
  const onPlank=(u,v)=>!!plank&&Math.abs(v-plank.z)<plank.hw-.10&&Math.abs(u)>=plank.start-.14;
  const open=(u,v)=>{const b=U.walkInfo.boardingBay;return !!b&&Math.abs(v-b.z)<b.half-.13;};
  for(const [axis,sign] of dirs){
    const isSide=axis==='side', end=sign===1?P.bow:P.stern;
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
    const dry=!preview&&ropeLine&&!D.atSea&&gap>=-.04&&gap<=2.72
      ?dryRopeReach(W,world,(Math.sin(yaw)*f-Math.cos(yaw)*side)/n,(Math.cos(yaw)*f+Math.sin(yaw)*side)/n,Math.max(0,gap/(outward*s)),W.y)
      :null;
    const runway=ropeLine&&(dry||(W.speed||0)>4.5);
    if(gap<-.04||gap>(runway?2.72:1.16))continue;
    if(!preview&&((point(dx,dz)-point(x,z))*sign*s<.42))continue;
    if(preview)return true;
    // The jumping player still collides with deck props on the way to the
    // edge. Only bridge the last strip beyond the deck's capsule boundary.
    const edgeInset=.48/s, drift=.58/s;
    const landingRadius=.26/s;
    const validDeck=(u,v)=>{
      const hit=S.deck.at(u,v,base);
      return hit&&hit.stage===deck.stage&&Math.abs(hit.y-deck.y)*s<.34?hit:null;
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
    const height=(u,v)=>isSide&&(onPlank(u,v)||open(u,v))?launchY: F.y+sample(u,isSide?v:end).y*s;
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
      outside,
      floor(a,b){const [u,v]=S.local(a,b),hit=validDeck(u,v);return hit?F.y+hit.y*s:launchY;},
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
