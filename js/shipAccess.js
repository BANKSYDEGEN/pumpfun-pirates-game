import {ladderStep} from './ladderMotion.js';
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
  const front=-w+.12+Math.min(.99,.8+.12*(w-1.68));
  const deskZ=z+Math.min(.72,l*.124)+Math.min(2.26,l*.56)/2;
  const end=z+l, hatch=d.z-1.20;
  return {w,l,z,floor,end,head:z+head,bedX:w-.02-width/2,inside:w-.02-width,
    chestZ:z+foot+Math.max(.08,Math.min(.35,(l-foot)/2)),front,deskZ,
    seat:Math.min(front+.136,-.815),closetX:-w+.43,closetZ:end-.45,
    hatch,low:floor-2.38};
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
  // Crew dye rack on the forward bulkhead.
  box('ebony',1.12,1.11,p.l-.21,.72,.066,.25);
  for(let i=0;i<3;i++){
    const a=.91+i*.21;
    box(['red','paint','ivory'][i],a,1.26,p.l-.21,.15,.22,.14);
    box('brass',a,1.4,p.l-.21,.084,.064,.08);
  }
  const h=p.hatch-p.z;
  const low=p.low-p.floor;
  box('floor',0,low-.04,h,2.72,.08,4.44);
  for(const s of [-1,1]){
    box('walnut',s*1.36,low/2,h,.08,-low,4.5);
    box('teak',0,low/2,h+s*2.22,2.76,-low,.09);
    for(let i=-2;i<=2;i++)box('ebony',s*1.28,low/2,h+i*.97,.095,-low,.09);
    for(let i=0;i<3;i++)box('teak',s*1.27,low+.36+i*.71,h,.06,.085,4.41);
    box('teak',s*.45,low/2,h+.47,.072,-low,.08);
    box('brass',s*.535,.022,h,.07,.04,1.24);
    box('candle',s*1.18,-.54,h-1.33,.1,.28,.115);
    for(const y of [-.7,-.38])box('brass',s*1.18,y,h-1.33,.16,.045,.165);
    for(const t of [-1,1]){
      box('teak',s*.89,low+.35,h+t*1.67,.64,.7,.72);
      for(const y of [.08,.61])box('iron',s*.89,low+y,h+t*1.67,.66,.048,.735);
    }
  }
  for(let i=1;i<=7;i++)box('teak',0,-i*.31,h+.47,.9,.065,.095);
}
// Split each crossing deck strip at both edges of the companion hatch.
export function cutDeck(g,z){
  const pos=[],uv=[],idx=[],a=g.attributes.position,t=g.attributes.uv;
  const mix=(x,y,k)=>x+(y-x)*k;
  for(let i=0;i<a.count-2;i+=2){
    const a0=a.getZ(i),a1=a.getZ(i+2);
    const splits=[a0,...[z-.59,z+.59].filter(k=>k>a0&&k<a1),a1];
    for(let j=1;j<splits.length;j++){
      const l=splits[j-1],r=splits[j],hole=Math.abs((l+r)/2-z)<.59;
      for(const side of hole?[1,-1]:[0]){
        const offset=pos.length/3;
        for(const b of [l,r]){
          const k=(b-a0)/(a1-a0),w=mix(a.getX(i),a.getX(i+2),k);
          for(const x of [side<0?-.51:w,side>0?.51:-w]){
            pos.push(x,mix(a.getY(i),a.getY(i+2),k),b);
            uv.push(mix(t.getX(i),t.getX(i+2),k),x/1.4);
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
  if(x>p.inside-.27&&z>p.head-.28&&z<p.chestZ+.55)return null;
  if(x<p.front+.29&&z<p.deskZ+1.36)return null;
  if(Math.hypot(x-p.seat,z-p.deskZ)<.44)return null;
  if(x<p.closetX+.77&&z>p.closetZ-1.08)return null;
  return {stage:'room',y:p.floor+.02};
}
export function inHold(p,x,z){
  return Math.abs(x)<.95&&Math.abs(z-p.hatch)<1.85&&
    !(Math.abs(x)>.29&&Math.abs(z-p.hatch)>1.02)&&
    !(Math.abs(x)<.76&&Math.abs(z-p.hatch-.47)<.29);
}

export function makeBoarding(D,berth,world){
  const {surface:S,frame:F,deckFrame:root,mesh}=D;
  const {deck,local,global}=S, info=mesh.userData.walkInfo;
  const {x,z}=berth.ashore,[ax,az]=local(x,z),side=Math.sign(ax)||1;
  const y=(world.ground(x,z)-F.y)/F.scale;
  const start=deck.route.door.z+.96;
  if(!Number.isFinite(y)||Math.abs(ax)>38||Math.abs(az)>42)return null;
  // Choose a clear transverse landing with access to the foot of the stairs.
  let best=null;
  for(let n=0;n<75;n++){
    const b=start+n*.10;
    if(b>=info.z1-.5)break;
    const edge=info.half(b)/.9+.39;
    if(Math.abs(ax)<=edge+.25)continue;
    const clear=(u,v)=>deck.layers(u,v).some(a=>a.stage==='deck');
    if(![1,-1].every(s=>[-.24,0,.24].every(j=>clear(s*1.09,b+j))))continue;
    let score=n*.07+Math.abs(b-az)*.1;
    if(info.ropePassage&&Math.abs(b-info.ropePassage.z)<1.2)score+=36;
    // Prefer a landing with a connected fore-and-aft aisle, even on big gun tiers.
    for(let k=0;k<n;k++){
      if(!clear(side*1.09,start+k*.1))score+=3;
      if(!clear(-side*1.09,start+k*.1))score+=3;
    }
    for(const g of mesh.userData.gunSlots||[])if(Math.abs(g.z-b)<.68+g.r)score+=8;
    if(!best||score<best.score)best={score,b,edge};
  }
  if(!best)return null;
  const {b}=best;
  const at=(u,v,w)=>new T.Vector3(u,v,w);
  const ropeLand=(s,z)=>{
    if(z>=info.z1-.24)return null;
    // Upgraded racks and the mortar can occupy the default aisle. Land in
    // the cleared cannon bay itself, then use whatever clear inboard aisle
    // the particular hull still has rather than relocating the ladder.
    const room=info.half(z)-.33;
    const candidates=[1.09,.86,1.32,1.55,1.77,2.00,2.21,2.44,2.65,2.87,3.10,3.31,3.55,3.77];
    const x=candidates.find(x=>x<room&&[0,-.13,.13].every(j=>deck.layers(s*x,z+j).some(q=>q.stage==='deck')));
    return x==null?null:s*x;
  };
  const ropeFits=z=>[-1,1].every(s=>ropeLand(s,z)!=null);
  const spare=info.ropePassage?.z;
  const ropeZ=Number.isFinite(spare)&&ropeFits(spare)?spare:
    [b+1.18,b-1.18,b+.84,b-.84,b+.54,b-.54,b].find(ropeFits)??b;
  const ropeEdge=info.half(ropeZ)/.9+.39;
  const ladders=[-1,1].map(side=>({side,R:at(side*ropeEdge,info.deckY(ropeZ)+1.55,ropeZ),
    L:at(ropeLand(side,ropeZ)??side*1.09,info.deckY(ropeZ)+.025,ropeZ)}));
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
    const {R,L,side}=ladder,z=R.z;
    for(const j of [-.39,.39]){
      const y=R.y, g=new T.TubeGeometry(new T.CatmullRomCurve3([
        at(L.x,y+.49,z+j),at(R.x-side*.21,y+.57,z+j),at(R.x,y+.35,z+j),
        at(R.x,y,z+j),at(R.x+side*.04,(y+bottom)*.53,z+j),at(R.x+side*.105,bottom,z+j)
      ]),18,.038,6,false);
      const color=new T.Color(0xaf905b),colors=[];
      for(let i=0;i<g.attributes.position.count;i++)colors.push(color.r,color.g,color.b);
      g.setAttribute('color',new T.Float32BufferAttribute(colors,3));pieces.push(g);
    }
    for(let y=R.y-.17;y>bottom;y-=.29){
      const dx=side*.10*(R.y-y)/Math.max(.1,R.y-bottom);
      bar(at(R.x+dx,y,z-.42),at(R.x+dx,y,z+.42),.13,.059,0x825535);
    }
  }
  const geo=mergeGeometries(pieces),mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.76});
  weatheredBoards(mat);const obj=new T.Mesh(geo,mat);obj.receiveShadow=true;group.add(obj);
  const dist=(w,p)=>{const [x,z]=local(w.x,w.z);return Math.hypot(x-p.x,z-p.z);};
  return {ladders,ropeZ,dist,
    remove(){group.removeFromParent();geo.dispose();mat.dispose();}
  };
}

export function climb(D,W,obj,points,yaw,done,{manual=false,down=false,abort}={}){
  if(W.ride)return;
  const S=D.surface,F=D.frame,[x,z]=S.local(W.x,W.z);
  const path=[new T.Vector3(x,(W.y-F.y)/F.scale,z),...points.map(p=>new T.Vector3(p.x,p.y,p.z))];
  const lengths=path.slice(1).map((p,i)=>Math.max(.18,p.distanceTo(path[i])));
  const total=lengths.reduce((t,n)=>t+n,0);
  let pos=0;
  const ud=obj.userData;
  function clear(){
    W.ride=W.ridePose=null;W.pose='idle';
    delete ud.ladderStep;delete ud.ladderSpacing;delete ud.ladderOver;
    D.climbOff=null;
  }
  D.climbOff=clear;W.ridePose='ladder';W.speed=0;W.jumpQ=false;
  W.ride=dt=>{
    const dir=down?-1:1,motion=manual?ladderStep(W,dir)*dir:1;
    pos=Math.max(0,Math.min(total,pos+Math.min(.08,Math.max(0,dt))*1.75*motion));
    let i=0,remaining=pos;
    while(i<lengths.length-1&&remaining>lengths[i])remaining-=lengths[i++];
    const q=path[i].clone().lerp(path[i+1],remaining/lengths[i]);
    [W.x,W.y,W.z]=S.global(q.x,q.y,q.z);
    W.yaw=F.yaw+yaw;ud.ladderStep=q.y/.305;ud.ladderSpacing=.305*F.scale;ud.ladderOver=0;
    S.layer(W.y);
    if(motion>0&&pos===total){clear();done?.();return 'done';}
    if(motion<0&&pos===0){clear();abort?.();return 'done';}
    return 'active';
  };
  if(manual)W.ride.manualLadder=true;
  return W.ride;
}
