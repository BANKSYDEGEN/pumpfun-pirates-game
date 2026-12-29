import * as T from 'three';
import { M } from './kit.js';
import { SWIM_COVE as cove, t2w, t2wYaw, coveQ } from './coast.js';

// Town coordinates, in metres. The first and last cuts are square to
// the decks they meet. The walkway widens through the last corner.
const J=cove.jetty;
const line=[
  [-166.5,2.95,0],[-168.1,3.03,-2.4],[-173.45,3.10,-8.20],
  [-176.86,3.12,-12.54],[-179.33,3.18,-17.5],[-180.8,3.43,-23],
  [-182,3.49,-29],[-183.35,3.64,-35],[-184.76,3.87,-40],
  [-186.10,3.97,-42.97],[-187.84,4.01,-44.9],[-190,3.96,-45.87],
  [-191.45,3.83,-46],[J.lx0,J.y,J.lz]
];
const mix=(a,b,t)=>a.map((x,i)=>x+(b[i]-x)*t);
function crossCut([x,y,z],i){
  const a=line[Math.max(0,i-1)],b=line[Math.min(line.length-1,i+1)];
  const dx=i===0?0:b[0]-a[0],dz=b[2]-a[2],d=Math.hypot(dx,dz);
  const w=i===line.length-1?J.hw:i===0?2.06:i>=9?1.60:1.51;
  return [-1,1].map(s=>[x+s*w*dz/d,y,z-s*w*dx/d]);
}
const cuts=line.map(crossCut);
// Public chart silhouette of the real supported walkway, using the exact
// edge cuts shared by timberWalk and boardwalkAt. No hidden points.
export function swimCoveWalkPolygon(){
  return [...cuts.map(c=>c[0]),...cuts.slice().reverse().map(c=>c[1])].map(([x,,z])=>[x,z]);
}
const beds=[];
function plane(a,b,c){
  const dx=b[0]-a[0],dz=b[2]-a[2],ex=c[0]-a[0],ez=c[2]-a[2],inv=1/(dx*ez-ex*dz);
  beds.push([a,dx,dz,ex,ez,inv,b[1]-a[1],c[1]-a[1]]);
}
for(let i=1;i<cuts.length;i++){
  const [a,b]=cuts[i-1],[c,d]=cuts[i];
  plane(a,b,c);plane(b,d,c);
}
export function boardwalkAt(x,z){
  if(x< J.lx0-.001||x> -164.4||z>0||z< -48)return null;
  for(const [a,dx,dz,ex,ez,inv,h,k] of beds){
    const u=x-a[0],v=z-a[2],s=(u*ez-v*ex)*inv,t=(v*dx-u*dz)*inv;
    if(s>=-.00001&&t>=-.00001&&s+t<=1.00001)return a[1]+s*h+t*k;
  }
  return null;
}
export function shoreClear(x,z){
  if(x< -304||x> -160||z>8||z< -76)return false;
  if(coveQ(x,z)<1.105 || (x>=J.board.lx1-2&&x<=J.lx0+3&&Math.abs(z-J.lz)<4))return true;
  if(z> -5.3 || (Math.abs(x+205.14)<5.4&&z> -14.4) ||
     (Math.abs(x+229.81)<5.5&&z> -14.4) || (Math.abs(x+281.59)<5.6&&z> -21))return true;
  if(x< -199)return false;
  for(let i=1;i<line.length;i++){
    const [a,,b]=line[i-1],u=line[i][0]-a,v=line[i][2]-b;
    const t=Math.max(0,Math.min(1,((x-a)*u+(z-b)*v)/(u*u+v*v)));
    if((x-a-u*t)**2+(z-b-v*t)**2<15.21)return true;
  }
  return false;
}

const oak=0x9b7759, cut=0xb59470, dark=0x564133, tar=0x273637, flax=0xd3b17a;
const cream=0xf4e2b7, sea=0x21676a, red=0xb8442d, brass=0xc6974c;
const boards=[0x997357,0x9e7a5c,0xa78262,0x927457,0xb18a65,0x977255,0xa48161];
const tc=i=>boards[(i*31+Math.floor(i/5)*4)%boards.length];
const up=new T.Vector3(0,1,0);
function tools(k,low){
  // The old playable jetty uses the native wood surface. Reuse it on
  // newly added walking faces and small supports on Low only,
  // instead of paying the additional library projection across the deck.
  const draw=(g,c,m,mat=26)=>k.add(g,c,{m,mat:low&&(mat===26||mat===27||mat===28)?2:mat,outline:false});
  const box=(x,y,z,w,h,d,c,mat=26,ry=0,rx=0,rz=0)=>draw(new T.BoxGeometry(w,h,d),c,M(x,y,z,ry,rx,rz),mat);
  const pole=(x,y,z,r,h,c,mat=28,n=low?4:6)=>draw(new T.CylinderGeometry(r,r*1.03,h,n),c,M(x,y,z),mat);
  const bar=(a,b,r,col,mat=26,square=false)=>{
    const axis=new T.Vector3().fromArray(b).sub(new T.Vector3().fromArray(a)),len=axis.length();
    const m=new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(up,axis.normalize()));
    draw(square?new T.BoxGeometry(r,len,r):new T.CylinderGeometry(r,r,len,low?3:4,1,true),col,m.setPosition(...mix(a,b,.5)),mat);
  };
  const rope=(a,b,sag=.15,r=.034)=>{
    let p=a;
    for(let i=1,n=low?2:3;i<=n;i++){
      const t=i/n,q=mix(a,b,t);q[1]-=4*t*(1-t)*sag;
      bar(p,q,r,flax,12);p=q;
    }
  };
  const plank=(x,y,z,w,d,c)=>draw(new T.PlaneGeometry(w,d),c,M(x,y,z,0,-Math.PI/2,0),27);
  const lamp=(x,y,z,h=1.8)=>{
    pole(x,y+h*.5,z,.099,h,dark);
    box(x,y+h+.02,z,.31,.12,.31,tar,0);
    k.add(new T.BoxGeometry(.225,.34,.225),0xffd792,{m:M(x,y+h+.25,z),bucket:'glow',mat:0,outline:false});
    draw(new T.CylinderGeometry(.065,.24,.15,4),tar,M(x,y+h+.49,z,Math.PI/4),0);
    if(!low)for(const s of [-1,1])for(const u of [-1,1])box(x+s*.108,y+h+.245,z+u*.106,.024,.35,.024,tar,0);
  };
  function lifeRing(x,y,z,angle=0,r=.37){
    const g=new T.TorusGeometry(r,r*.245,low?3:4,low?10:14);
    draw(g,p=>Math.floor((Math.atan2(p.y,p.x)+Math.PI*2+.35)*4/Math.PI)%2?red:cream,M(x,y,z,angle),0);
    if(!low)draw(new T.TorusGeometry(r*1.35,.021,4,24),flax,M(x,y,z,angle),12);
  }
  return {draw,box,pole,bar,rope,lamp,lifeRing,plank};
}

// Compact fitted structural walk: one timber surface per strip and simple
// anchored side beams. The authored triangle planes are shared with the
// deck query; no dense post ornaments or second overlapping caulk surfaces.
function timberWalk(k,H,low,A){
  const {bar,pole,draw,lamp,rope}=A,pos=[],colors=[];
  const offset=([x,y,z],h)=>[x,y+h,z];
  function face(a,b,c,d,col){const dx=b[0]-a[0],dz=b[2]-a[2],ex=c[0]-a[0],ez=c[2]-a[2];for(const v of dz*ex-dx*ez>0?[a,b,c,b,d,c]:[a,c,b,c,d,b]){pos.push(...v);colors.push(col);}}
  let q=0;for(let i=1;i<cuts.length;i++){
    const [a,b]=cuts[i-1],[c,d]=cuts[i],len=Math.hypot(...line[i].map((v,j)=>v-line[i-1][j]));
    const point=(t,j,h=0)=>offset(mix(j?b:a,j?d:c,t),h),n=Math.max(2,Math.ceil(len/(low?.73:.59)));
    for(let j=0;j<n;j++)face(point(j/n,0),point(j/n,1),point((j+1)/n,0),point((j+1)/n,1),tc(q++));
    for(const j of [0,1]){
      const st=point(0,j),en=point(1,j);
      bar(offset(st,-.13),offset(en,-.13),.22,dark,26,true);
      if(i===1){const [x,y,z]=st;pole(x,y+.25,z,.107,.8,oak);}
      const [x,y,z]=en,base=Math.min(y-.29,H(...t2w(x,z))-.19);
      pole(x,(base+y+.82)*.5,z,.112,y+.82-base,dark);
      rope(offset(st,.72),offset(en,.72),.12,.033);
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.computeVertexNormals();draw(g,(_,i)=>colors[i],M(),27);
  for(const i of [0,7,12]){const [x,y,z]=cuts[i][0];lamp(x,y,z,1.58);}
}
// Compact platform and 20-cm staircase. Real return ladder and the board
// heel/tip stay exactly in the shared collision/contact query.
export function swimJetty(k,at,H,low,linked){
  const A=tools(k,low),{box,bar,pole,lamp,rope,lifeRing,draw,plank}=A,D=J.tower;
  k.visualSection('west_cove',()=>{
    if(linked)k.detail('west_cove_walk',()=>at(0,0,0,()=>timberWalk(k,H,low,A),0));
    k.detail('swim_jetty',()=>at(0,J.lz,0,()=>{
      const support=(x,y,z)=>{const bottom=Math.min(y-.43,H(...t2w(x,J.lz+z))-.37);pole(x,(y+bottom-.1)*.5,z,.15,y-.1-bottom,dark);};
      const pier=(start,end,y,w,n)=>{const l=start-end,x=(start+end)*.5;box(x,y-.125,0,l,.23,w*2,dark);for(let i=0;i<n;i++)plank(start-l*(i+.5)/n,y,0,l/n-.009,w*2,tc(i));};
      pier(J.lx0,J.lx1,J.y,J.hw,low?20:27);pier(D.lx0,D.lx1,D.y,D.hw,low?7:10);
      for(const x of [-195,-201,-207,-211.7])for(const t of [-1,1])support(x,J.y,t*.96);
      for(const x of [-216.32,-219,-221.68])for(const t of [-1,1])support(x,D.y,t*1.50);
      for(const t of [-1,1]){
        bar([-219,3.48,t*1.50],[-216.32,D.y-.20,t*1.50],.158,oak,26,true);
        bar([-219,3.48,t*1.50],[-221.68,D.y-.20,t*1.50],.158,oak,26,true);
      }
      const n=J.steps.length+1,depth=(J.lx1-D.lx0)/n;
      for(let i=0;i<n;i++){const y=i?J.steps[i-1]:J.y,x=J.lx1-(i+.5)*depth;box(x,y-.062,0,depth-.008,.124,J.hw*2,tc(i),27);}
      for(const s of [-1,1]){
        const z=s*1.10;
        bar([J.lx1,J.y-.30,z],[D.lx0,D.y-.20,z],.23,dark,26,true);
        bar([J.lx1,J.y+.95,z],[D.lx0,D.y+.95,z],.12,cut,26,true);
        for(const i of [0,4,7,10])pole(J.lx1-i*depth,J.y+.5+i*.2,z,.075,1,sea,0);
        const guard=s*1.69;
        bar([D.lx0,D.y+.95,guard],[D.lx1,D.y+.95,guard],.134,cut,26,true);
        bar([D.lx1,D.y+.95,guard],[D.lx1,D.y+.95,s*.60],.134,cut,26,true);
        for(const x of [D.lx0,-219,D.lx1])pole(x,D.y+.50,guard,.086,1.04,sea,0);
        pole(D.lx1,D.y+.50,s*.60,.086,1.04,sea,0);
        if(s>0)lifeRing(-219.08,5.90,1.87);
        const x=-209.7+s*.39;
        bar([x,1.32,-1.359],[x,4.025,-1.359],.051,brass,0);
        bar([x,4.025,-1.359],[x,4.189,-1.18],.051,brass,0);
        bar([x,4.189,-1.18],[x,J.y,-.968],.051,brass,0);
      }
      for(let y=1.46;y<J.y;y+=.345)box(-209.7,y,-1.362,.812,.074,.145,oak);
      lamp(-216.23,D.y-.18,1.816,1.76);
      const w=J.board.hw*2,y=D.y,tip=J.board.lx1,heel=J.board.heel;
      box(heel-.19,y+.028,0,.203,.061,w+.132,tar,0);box(D.lx1+.15,y+.028,0,.203,.061,w+.132,tar,0);
      for(const s of [-1,1])bar([D.lx1+.32,y-.406,s*.318],[D.lx1-.46,y-.086,s*.318],.119,sea,0,true);
      box((tip+heel)/2,y+.072,0,heel-tip,.066,w,cream,0);
      for(const s of [-1,1])box((tip+heel)/2,y+.063,s*(w*.5+.002),heel-tip,.091,.021,sea,0);
      box(tip+.208,y+.112,0,.361,.016,w-.04,sea,0);
    },0));
  });
  // Draw this one opaque wood section before terrain and water. Its
  // real depth then rejects covered terrain pixels without a new pass.
  const previous=k.finishBeds;k.finishBeds=group=>{
    previous?.(group);
    for(const o of group.children)if(o.userData.visualSection==='west_cove'&&o.userData.bucket==='toon')o.renderOrder=-1;
  };
  // Preserve downstream saved coast piece numbers from the replaced jetty.
  k.pn+=36;
}

// Existing hut shells/roof/shutters stay in their original visual targets;
// just fit the actual porch apron, short bridge, and striped canvas shade.
export function beachPorch(k,low,H,addDeck,x,z,angle,w,d,b,tint){
  const {box,pole,bar,draw,plank}=tools(k,low),hw=w/2,hz=d/2,side=hw+.72,fore=hz+1.93,back=-hz-.71,oldFore=hz+.8,floor=b+.134;
  const c=Math.cos(angle),s=Math.sin(angle),at=(u,v)=>t2w(x+c*u+s*v,z-s*u+c*v);
  const footprint=(u,v,W,L)=>{const [X,Z]=at(u,v);addDeck({x:X,z:Z,y:floor,hw:W*.5,hl:L*.5,yaw:t2wYaw(angle)});};
  const pile=(u,v,y)=>{const bed=Math.min(y-.43,H(...at(u,v))-.25);pole(u,(bed+y)*.5,v,.13,y-bed,dark);};
  const extend=fore-oldFore;
  box(0,floor-.11,(fore+oldFore)/2,side*2,.20,extend,dark);
  for(let i=0,n=Math.ceil(extend/.4);i<n;i++)plank(0,floor,oldFore+(i+.5)*extend/n,side*2,extend/n-.009,tc(i));
  for(const t of [-1,1])pile(t*(side-.21),fore-.22,floor-.11);
  footprint(0,(fore+back)/2,side*2,fore-back);
  // Simple, readable awning. The player bridge remains uncluttered.
  const n=low?3:5,wd=(w+.56)/n;
  for(let i=0;i<n;i++){
    const u=(i-(n-1)/2)*wd,paint=i%2?tint:cream;
    box(u,b+2.75,hz+.95,wd,.06,1.47,paint,0,0,.22);
    if(!low)box(u,b+2.495,hz+1.659,wd,.19,.052,paint,0);
  }
  for(const t of [-1,1]){
    const u=t*(hw+.10)-(angle!==0&&t>0?.45:0);
    box(u,b+1.36,hz+1.45,.14,2.45,.14,cream,0);
    if(!low){
      bar([u,b+2.124,hz+1.45],[u*.81,b+2.535,hz+1.45],.097,cut,26,true);
      bar([u,b+2.124,hz+1.45],[u,b+2.666,hz+.862],.097,cut,26,true);
    }
  }
  const bridge=(u,v,width,length,alongX)=>{if(length<=0)return;
    box(u,floor-.104,v,alongX?length:width,.19,alongX?width:length,dark);
    const n=Math.ceil(length/(low?.7:.55));for(let i=0;i<n;i++){const a=(i+.5)*length/n-length/2;plank(u+(alongX?a:0),floor,v+(alongX?0:a),alongX?length/n-.009:width,alongX?width:length/n-.009,tc(i));}
    footprint(u,v,alongX?length:width,alongX?width:length);
    for(const t of [-1,1]){const off=t*(width*.5-.12),a=length*.5-.16;for(const j of [-1,1]){const px=u+(alongX?j*a:off),pz=v+(alongX?off:j*a);pile(px,pz,floor-.08);pole(px,floor+.38,pz,.085,.80,sea,0);}const p=alongX?[u-a,floor+.75,v+off]:[u+off,floor+.75,v-a],q=alongX?[u+a,floor+.75,v+off]:[u+off,floor+.75,v+a];bar(p,q,.055,oak,26,true);}
  };
  if(angle===0){const len=-2-z-fore;bridge(0,fore+len*.5,2.26,len,false);}else{const span=z-6-side;bridge(side+span/2,fore-1.075,2.15,span,true);}
}
