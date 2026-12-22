// Non-wagering local table games. The physics state drives real scene
// meshes at the tavern furniture; no separate renderer or canvas.
import * as T from 'three';
import {pool,dart,POOL_FELT,poolHeight} from './layout.js';
import {eyeHeight} from '../playerView.js';
const TAU=Math.PI*2, PI=Math.PI, clamp=(x,l,h)=>Math.max(l,Math.min(h,x)), len=Math.hypot;
const W=960,H=566,R=13,L=58,U=56,A=W-L,B=H-U,HALF=H/2;
const holes=[[L,U],[W/2,U-6],[A,U],[A,B],[W/2,B+6],[L,B]];
const targetOrder=[20,1,18,4,13,6,10,15,2,17,3,19,7,16,8,11,14,9,12,5];
const shade=['#fff7d6','#f4b510','#236ed9','#df3035','#7441aa','#fb7921','#027c64','#992233','#171921','#f2bc07'];
const unit=(x,y)=>{let s=len(x,y)||1;return [x/s,y/s]};
const between=(o,p,q)=>{const dx=q.x-p.x,dy=q.y-p.y,t=clamp(((o.x-p.x)*dx+(o.y-p.y)*dy)/(dx*dx+dy*dy||1),0,1);return len(o.x-p.x-t*dx,o.y-p.y-t*dy)};
export function rack(){
 const balls=[{x:260,y:HALF}],order=[1,4,5,2,9,3,6,7,8];
 for(let i=0;i<5;i++){
  const n=3-Math.abs(i-2);
  for(let j=0;j<n;j++)balls[order.shift()]={x:638+(i-2)*22.8,y:HALF+(2*j-n+1)*13.13};
 }
 return balls.map((b,id)=>({...b,id,vx:0,vy:0,out:false}));
}
function respot(b,balls){
 for(let j=0;j<14;j++)for(let k=0;k<26;k++){
  const x=b.id?638+(k%2?-1:1)*Math.ceil(k*.5)*27:260+(k%2?-1:1)*Math.ceil(k*.5)*27;
  const y=HALF+(j%2?-1:1)*Math.ceil(j*.5)*27;
  if(x<L+R||x>A-R||y<U+R||y>B-R)continue;
  if(!balls.some(q=>q!==b&&!q.out&&len(q.x-x,q.y-y)<R*2+.02)){Object.assign(b,{x,y,vx:0,vy:0,out:false});return;}
 }
}
export function roll(s,dt){
 let moving=false;
 for(const b of s.balls){
  if(b.out)continue;
  b.x+=b.vx*dt;b.y+=b.vy*dt;
  if(holes.some(([x,y])=>len(b.x-x,b.y-y)<(x===480?24:26))){
    b.out=true; b.vx=b.vy=0;s.pots.push(b);continue;
  }
  if((b.x<L+R&&b.vx<0)||(b.x>A-R&&b.vx>0)){b.vx*=-.82;s.knock=Math.max(s.knock,Math.abs(b.vx));}
  if((b.y<U+R&&b.vy<0)||(b.y>B-R&&b.vy>0)){b.vy*=-.82;s.knock=Math.max(s.knock,Math.abs(b.vy));}
  b.x=clamp(b.x,L+R,A-R);b.y=clamp(b.y,U+R,B-R);
  const v=len(b.vx,b.vy),k=v>.01?Math.max(0,1-(64+.24*v)*dt/v):0;
  b.vx*=k;b.vy*=k;
 }
 // Resolve the equal-mass contacts twice, including multi-ball break impacts.
 for(let pass=0;pass<2;pass++)for(const a of s.balls){
  if(a.out)continue;
  for(let j=a.id+1;j<s.balls.length;j++){
   const b=s.balls[j];if(b.out)continue;
   const dx=b.x-a.x,dy=b.y-a.y,ds=dx*dx+dy*dy;if(ds>=4*R*R)continue;
   const d=Math.sqrt(ds),nx=d>1e-6?dx/d:1,ny=d>1e-6?dy/d:0,sep=(2*R-d)*.5;
   a.x-=sep*nx;a.y-=sep*ny;b.x+=sep*nx;b.y+=sep*ny;
   const closing=(a.vx-b.vx)*nx+(a.vy-b.vy)*ny;
   if(closing<=0)continue;
   if(!a.id)s.contact=true;
   const step=closing*.974;s.knock=Math.max(s.knock,step);
   a.vx-=step*nx;a.vy-=step*ny;b.vx+=step*nx;b.vy+=step*ny;
  }
 }
 for(const b of s.balls)if(!b.out&&len(b.vx,b.vy)>.1)moving=true;
 return moving;
}
function computer(s){
 const cue=s.balls[0];
 let best=-1e9,pick=null;
 for(const b of s.balls){
  if(b.out||!b.id)continue;
  const gap=(p,q)=>!s.balls.some(o=>!o.out&&o.id&&o!==b&&between(o,p,q)<2*R-.1);
  const [fx,fy]=unit(b.x-cue.x,b.y-cue.y),d=len(b.x-cue.x,b.y-cue.y);
  if(!pick)pick={angle:Math.atan2(fy,fx),power:.78};
  for(const [x,y] of holes){
   const [ax,ay]=unit(x-b.x,y-b.y),dist=len(x-b.x,y-b.y);
   const ghost={x:b.x-ax*2*R,y:b.y-ay*2*R};
   if(ghost.x<L+R||ghost.x>A-R||ghost.y<U+R||ghost.y>B-R)continue;
   const dot=fx*ax+fy*ay;
   if(dot<.28||!gap(cue,ghost)||!gap(b,{x,y}))continue;
   const value=dot*460-dist*.44-d*.36+Math.random()*64;
   if(value>best){
    best=value;
    pick={angle:Math.atan2(ghost.y-cue.y,ghost.x-cue.x)+(Math.random()-.5)*.018,
     power:clamp((Math.sqrt(165*(d+dist/dot))+130)/950,.4,.9)};
   }
  }
 }
 return pick;
}
const MID=320,BOARD_R=234;
export function dartPoints(x,y){
 const r=len(x-MID,y-MID)/BOARD_R*170;
 if(r>170)return [0,'Miss'];
 if(r<=6.35)return [50,'Bullseye'];
 if(r<=15.9)return [25,'Outer bull'];
 const i=Math.round(Math.atan2(x-MID,MID-y)*20/TAU),n=targetOrder[(i+20)%20];
 return r>=162?[n*2,'Double '+n]:r>=99&&r<=107?[n*3,'Triple '+n]:[n,'Single '+n];
}

// Table physics coordinates match the dimensions of furnishings.poolRoom.
// The physical pocket centers are x=±1.836, z=±1.000, felt height comes from the shared furniture profile;
// the board's existing 1.35 m circular texture has scoring radius 234/640.
export const TABLE_SCALE=3.672/(A-L),FELT_Y=POOL_FELT,BOARD_SCALE=1.35/640,FACE_X=-14.45,FACE_Y=1.72;
const BR=R*TABLE_SCALE,up=new T.Vector3(0,1,0),Y=new T.Vector3(0,1,0);
const DEFAULT_POWER=.62,STROKE=.095,FLIGHT=.35;
export const THROW_LINE = FACE_X + 2.37;
const WALK_KEYS = new Set(['KeyW','KeyA','KeyS','KeyD']);
// Eye ray uses the same coordinate frame as the physical table under a
// rotated tavern root. Keeper of input/grounding remains the on-foot walker.
export function tableAim(kind, position, direction, cue) {
 const [x,y,z]=position,[dx,dy,dz]=direction;
 if(!Number.isFinite(x+y+z+dx+dy+dz))return {hint:'Look toward the table'};
 if(kind==='pool'){
  if(!cue||cue.out)return {hint:'Wait for the cue ball'};
  const [cx,cz]=poolCoords({x,z});
  const t=(FELT_Y+BR-y)/dy;
  if(dy>=-.001||t<=0||t>7)return {hint:'Look down at the felt'};
  const [ax,az]=poolCoords({x:x+t*dx,z:z+t*dz});
  if(ax<L-R||ax>A+R||az<U-R||az>B+R)return {hint:'Aim on the felt'};
  const a=ax-cue.x,b=az-cue.y,g=len(a,b);
  if(g<8)return {hint:'Aim past the cue ball'};
  const u=cue.x-cx,v=cue.y-cz,d=len(u,v);
  if(d*TABLE_SCALE>4.8)return {hint:'Step closer to the cue ball'};
  if((a*u+b*v)<.33*g*d)return {hint:'Walk behind the shot line'};
  return {angle:Math.atan2(b,a)};
 }
 if(x<THROW_LINE-.05||x>THROW_LINE+1.28||Math.abs(z-dart[1])>1.05)
  return {hint:'Stand just behind the brass throw line'};
 const t=(FACE_X-x)/dx;
 if(dx>=-.001||t<=0||t>8)return {hint:'Face the dartboard'};
 const [u,v]=boardCoords({y:y+t*dy,z:z+t*dz});
 if(u<30||u>610||v<30||v>610)return {hint:'Aim at the dartboard'};
 return {x:u,y:v,origin:[x+.19*dx+.13*dz,y-.26,z+.19*dz-.13*dx]};
}
export const poolPoint=(x,y,height=FELT_Y+BR)=>new T.Vector3(pool[0]+(x-W/2)*TABLE_SCALE,height,pool[1]+(y-H/2)*TABLE_SCALE);
export const boardPoint=(x,y,depth=0)=>new T.Vector3(FACE_X+depth,FACE_Y+(MID-y)*BOARD_SCALE,dart[1]-(x-MID)*BOARD_SCALE);
export function poolCoords(p){return [(p.x-pool[0])/TABLE_SCALE+W/2,(p.z-pool[1])/TABLE_SCALE+H/2]}
export function boardCoords(p){return [MID+(dart[1]-p.z)/BOARD_SCALE,MID+(FACE_Y-p.y)/BOARD_SCALE]}
const light=(c,props={})=>new T.MeshStandardMaterial({color:c,roughness:.36,metalness:.04,...props});
function sphereTexture(id){
 const c=document.createElement('canvas');c.width=128;c.height=64;
 const g=c.getContext('2d');g.fillStyle=id===9?'#ffeed2':shade[id];g.fillRect(0,0,128,64);
 if(id===9){g.fillStyle=shade[id];g.fillRect(0,18,128,28)}
 if(id)for(const x of [32,96]){
  g.beginPath();g.arc(x,32,12,0,TAU);g.fillStyle='#fff7e5';g.fill();
  g.lineWidth=.9;g.strokeStyle='#342312';g.stroke();
  g.fillStyle='#181a1d';g.font='bold 18px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(String(id),x,32);
  if(id===6||id===9)g.fillRect(x-4.5,39.5,9,1.4);
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;return tex;
}
// Turn a piece on the local Y axis. All collars, grip bands and the tapered
// shaft share one draw call. Each row is [height, radius, finish] in mm.
function turned(profile,low,metalness){
 const rows=profile.map(([h,r])=>new T.Vector2(r*.001,h*.001));
 const g=new T.LatheGeometry(rows,low?8:14),rgb=[];
 const palette=profile.map(([,,c])=>new T.Color(c));
 for(let i=0;i<g.attributes.position.count;i++)palette[i%rows.length].toArray(rgb,3*i);
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
 return new T.Mesh(g,light(0xffffff,{vertexColors:true,metalness,roughness:.27}));
}
function sightMap(){
 const c=document.createElement('canvas');c.width=c.height=128;
 const g=c.getContext('2d');g.translate(64,64);
 // Dark keyline keeps the fine centre mark visible on pale scoring beds.
 for(const [color,w] of [['#07171c',10],['#a1ffef',5]]){
  g.strokeStyle=color;g.lineWidth=w;g.beginPath();g.arc(0,0,31,0,TAU);
  for(let i=0;i<4;i++){g.moveTo(24,0);g.lineTo(54,0);g.rotate(PI/2)}
  g.stroke();g.beginPath();g.arc(0,0,w*.65,0,TAU);g.fillStyle=color;g.fill();
 }
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t;
}
function aimTrace(s){
 const cue=s.balls[0],dx=Math.cos(s.angle),dy=Math.sin(s.angle);
 const edge=(a,d,lo,hi)=>Math.abs(d)<1e-6?Infinity:((d>0?hi:lo)-a)/d;
 let t=Math.min(edge(cue.x,dx,L+R,A-R),edge(cue.y,dy,U+R,B-R)),hit=null;
 for(const b of s.balls){
  if(!b.id||b.out)continue;
  const a=b.x-cue.x,k=b.y-cue.y,h=a*dx+k*dy,d=a*dy-k*dx;
  if(h<=0||Math.abs(d)>=2*R)continue;
  const p=Math.max(0,h-Math.sqrt(4*R*R-d*d));
  if(p<t){t=p;hit=b}
 }
 return {cue,x:cue.x+dx*t,y:cue.y+dy*t,hit,dx,dy};
}
function createField(parent,low){
 // Small reusable set of meshes; none cast dynamic shadows. One instanced
 // soft contact shadow batch, 10 textured spheres, one cue and 3 darts.
 const root=new T.Group();root.name='tavern-live-sports';parent.add(root);
 const poolGroup=new T.Group(),dartsGroup=new T.Group();poolGroup.name='tavern-live-pool';dartsGroup.name='tavern-live-darts';root.add(poolGroup,dartsGroup);
 const sphere=new T.SphereGeometry(BR,low?12:20,low?8:14);
 const balls=Array.from({length:10},(_,id)=>{
  const m=new T.Mesh(sphere,light(0xffffff,{map:sphereTexture(id),emissive:shade[id],emissiveIntensity:.09,roughness:.26}));
  m.name='pool-ball-'+id;poolGroup.add(m);m.userData.last=null;return m;
 });
 const shadowGeo=new T.PlaneGeometry(BR*2.82,BR*2.82);shadowGeo.rotateX(-PI/2);
 const patch=document.createElement('canvas');patch.width=patch.height=48;
 const ctx=patch.getContext('2d'),fade=ctx.createRadialGradient(24,24,0,24,24,24);
 fade.addColorStop(0,'#000e');fade.addColorStop(.62,'#0009');fade.addColorStop(1,'#0000');
 ctx.fillStyle=fade;ctx.fillRect(0,0,48,48);
 const shadows=new T.InstancedMesh(shadowGeo,new T.MeshBasicMaterial({map:new T.CanvasTexture(patch),transparent:true,opacity:.82,depthWrite:false}),10);
 const dummy=new T.Object3D();shadows.name='pool-ball-contact';shadows.frustumCulled=false;poolGroup.add(shadows);
 const gold=0xffca6d,teal=0x10615f,ebony=0x241219;
 const cue=turned([
  [-1260,0,ebony],[-1259,19,ebony],[-1245,21,ebony],[-1244,21,gold],[-1227,21,gold],
  [-1226,21,ebony],[-1150,20,ebony],[-1149,20,gold],[-1141,20,gold],[-1140,20,teal],
  [-845,18,teal],[-844,18,gold],[-825,18,gold],[-824,18,ebony],[-735,17,ebony],
  [-734,17,gold],[-721,17,gold],[-720,17,0xae5925],[-47,10,0xffda8f],
  [-46,10,ebony],[-39,10,ebony],[-38,10,0xfff2ca],[-13,10,0xfff2ca],
  [-12,10,0x298bbd],[-2,10,0x298bbd],[0,0,0x298bbd]
 ],low,.14);
 cue.name='pool-live-cue';poolGroup.add(cue);
 const lineGeo=new T.BufferGeometry();lineGeo.setAttribute('position',new T.BufferAttribute(new Float32Array(6),3).setUsage(T.DynamicDrawUsage));
 const aimLine=new T.Line(lineGeo,new T.LineDashedMaterial({color:0xffe9ae,dashSize:.065,gapSize:.042,transparent:true,opacity:.86,depthTest:true}));aimLine.frustumCulled=false;poolGroup.add(aimLine);
 const ghostGeo=new T.RingGeometry(BR*.91,BR*1.08,low?14:22);ghostGeo.rotateX(-PI/2);
 const ghost=new T.Mesh(ghostGeo,new T.MeshBasicMaterial({color:0xffe9ae,transparent:true,opacity:.88,depthWrite:false,side:T.DoubleSide}));poolGroup.add(ghost);
 const arrowGeo=new T.BufferGeometry();arrowGeo.setAttribute('position',new T.BufferAttribute(new Float32Array(6),3).setUsage(T.DynamicDrawUsage));
 const arrow=new T.Line(arrowGeo,new T.LineBasicMaterial({color:0x91f4dc,transparent:true,opacity:.84}));arrow.frustumCulled=false;poolGroup.add(arrow);
 const distances=new T.Float32BufferAttribute([0,0],1).setUsage(T.DynamicDrawUsage);
 lineGeo.setAttribute('lineDistance',distances);
 function segment(mesh,a,b){
  const arr=mesh.geometry.attributes.position;
  arr.setXYZ(0,a.x,a.y,a.z);arr.setXYZ(1,b.x,b.y,b.z);arr.needsUpdate=true;
  if(mesh===aimLine){distances.setX(1,a.distanceTo(b));distances.needsUpdate=true}
 }
 // Darts built in +Y (tip at origin, tail at a negative y), with brass
 // barrels, black shafts, and two intersecting physical feather planes.
 const barrel=turned([
  [-206,0,ebony],[-205,5,teal],[-130,5,teal],[-127,10,ebony],[-120,14,gold],
  ...[-116,-101,-86,-71].flatMap(h=>[[h,14,gold],[h+1,13,ebony],[h+6,13,ebony],[h+7,14,gold]]),
  [-53,14,gold],[-46,6,gold],[-45,6,0xb8cbd0],[0,0,0xe5efff]
 ],low,.42);
 const dartParts=Array.from({length:3},(_,i)=>{
  const d=new T.Group();d.name='tavern-thrown-dart-'+i;d.visible=false;dartsGroup.add(d);
  d.add(barrel.clone());
  const finMat=light(0xffbe4d,{side:T.DoubleSide,emissive:0x4c2000,emissiveIntensity:.12});
  const fg=new T.BufferGeometry();fg.setAttribute('position',new T.Float32BufferAttribute([0,-.16,0,-.033,-.221,0,-.023,-.278,0,.023,-.278,0,.033,-.221,0],3));fg.setIndex([0,1,2,0,2,3,0,3,4]);fg.computeVertexNormals();
  for(const angle of [0,PI/2]){const fin=new T.Mesh(fg,finMat);fin.rotation.y=angle;d.add(fin)}
  d.userData.fin=finMat;
  return d;
 });
 // Grounded oche is only shown while this sport is active in first person.
 const lineMark=new T.Mesh(new T.PlaneGeometry(.065,2.11),new T.MeshBasicMaterial({
  color:0xeab66c,transparent:true,opacity:.82,depthWrite:false
 }));
 lineMark.name='tavern-throw-line';lineMark.rotation.x=-PI/2;
 lineMark.position.set(THROW_LINE,.012,dart[1]);lineMark.visible=false;dartsGroup.add(lineMark);
 const sight=new T.Mesh(new T.PlaneGeometry(.122,.122),new T.MeshBasicMaterial({
  map:sightMap(),transparent:true,depthWrite:false,depthTest:false,toneMapped:false
 }));
 sight.rotation.y=PI/2;sight.name='tavern-dart-aim';sight.renderOrder=5;dartsGroup.add(sight);
 const v=new T.Vector3(),axis=new T.Vector3(),q=new T.Quaternion(),start=new T.Vector3(),end=new T.Vector3(),travel=new T.Vector3();
 let active='';
 function drawPool(s,now,over,playing){
  let shadowDirty=false;const stored=shadows.instanceMatrix.array,shadowY=Math.fround(FELT_Y+.002);
  for(const b of s.balls){
   const m=balls[b.id],p=m.position,last=m.userData.last;
   let x=b.x,y=b.y,sink=0;
   if(b.out){
    if(m.userData.sunkAt===undefined){
     m.userData.sunkAt=now;
     m.userData.pocket=holes.find(([u,v])=>len(u-x,v-y)<26);
    }
    sink=clamp((now-m.userData.sunkAt)/.24,0,1);
    if(m.userData.pocket){
     const [u,v]=m.userData.pocket,f=1-(1-sink)**3;
     x+=(u-x)*f;y+=(v-y)*f;
    }
   }else m.userData.sunkAt=undefined;
   m.visible=sink<1;
   p.set(pool[0]+(x-W/2)*TABLE_SCALE,FELT_Y+BR-sink*sink*poolHeight(.22),pool[1]+(y-H/2)*TABLE_SCALE);
   if(last&&m.visible){const dx=p.x-last.x,dz=p.z-last.z,d=len(dx,dz);if(d>1e-7&&d<.3){axis.set(dz,0,-dx).normalize();q.setFromAxisAngle(axis,d/BR);m.quaternion.premultiply(q)}}
   if(last)last.copy(p);else m.userData.last=p.clone();
   const size=m.visible&&!b.out?1:0,base=b.id*16;
   // Leave the already-uploaded contact shadow alone until a stored value changes.
   if(stored[base]!==size||stored[base+12]!==Math.fround(p.x)||stored[base+13]!==shadowY||stored[base+14]!==Math.fround(p.z)){
    dummy.position.set(p.x,FELT_Y+.002,p.z);dummy.scale.setScalar(size);dummy.updateMatrix();shadows.setMatrixAt(b.id,dummy.matrix);shadowDirty=true;
   }
  }
  if(shadowDirty)shadows.instanceMatrix.needsUpdate=true;
  const show=playing&&!s.shot&&!over&&(!s.world||s.auto||s.ready||s.hold);
  aimLine.visible=ghost.visible=show&&!s.hold;cue.visible=show;arrow.visible=false;
  if(show){
   const a=aimTrace(s);
   if(!s.hold){
    const f=poolPoint(a.cue.x,a.cue.y,FELT_Y+.013);
    end.copy(poolPoint(a.x,a.y,FELT_Y+.013));segment(aimLine,f,end);ghost.position.copy(end);
    if(a.hit){
     const bp=poolPoint(a.hit.x,a.hit.y,FELT_Y+.018);
     v.subVectors(bp,end);v.y=0;v.normalize();
     segment(arrow,bp,bp.clone().addScaledVector(v,.34));arrow.visible=true;
    }
   }
   // Raise the butt near a cushion, then accelerate the tip into the ball.
   const rail=(x,dx,lo,hi)=>Math.abs(dx)<1e-6?Infinity:(x-(dx>0?lo:hi))/dx;
   const room=TABLE_SCALE*Math.min(rail(a.cue.x,a.dx,L,A),rail(a.cue.y,a.dy,U,B));
   const tilt=clamp(.048/Math.max(.09,room),.085,.52);
   const travel=s.hold?clamp((now-s.windup)/STROKE,0,1):0;
   const power=s.power||DEFAULT_POWER;
   v.set(a.dx,-tilt,a.dy).normalize();
   cue.position.copy(balls[0].position).addScaledVector(v,-BR-(.018+power*.19)*(1-travel*travel));
   cue.quaternion.setFromUnitVectors(Y,v);
   return a.hit?.id||0;
  }
 }
 function drawDarts(s,now,over,ret,cam){
  lineMark.visible=!!s.world;
  sight.visible=!over&&!s.hold&&(!s.world||s.auto||s.ready);
  if(sight.visible)sight.position.copy(boardPoint(ret.x,ret.y,.006));
  for(let i=0;i<3;i++){
   const m=dartParts[i],b=s.darts[i];m.visible=!!b;if(!b)continue;
   end.copy(boardPoint(b.x,b.y,.008));
   const f=clamp((now-b.at)/FLIGHT,0,1);
   // Flight starts in front of the board (not on its art) and follows a
   // short ballistic arc down onto the exact scored segment.
   if(b.origin)start.fromArray(b.origin);
   else {start.copy(boardPoint(MID,MID,1.7));start.y-=.28;start.z+=.14;}
   travel.lerpVectors(start,end,f);travel.y+=.76*f*(1-f);
   m.position.copy(travel);
   const elapsed=Math.max(0,now-b.at-FLIGHT);
   v.subVectors(end,start);v.y+=.76*(1-2*f)+.15*Math.sin(74*elapsed)*Math.exp(-17*elapsed);
   v.normalize();m.quaternion.setFromUnitVectors(Y,v);
   m.userData.fin.color.setHex(b.id?0x62dbd8:0xf6bd53);
  }
 }
 function resetBalls(){for(const m of balls){m.rotation.set(-PI/2,0,0);m.userData.last=null;m.userData.sunkAt=undefined}}
 function idle(){active='';dartsGroup.visible=false;poolGroup.visible=true;resetBalls();drawPool({balls:rack()},0,false,false)}
 idle();
 return {
  root,open(kind){active=kind;dartsGroup.visible=kind==='darts';resetBalls();root.visible=true},
  update(kind,s,now,over,ret,cam){if(kind==='pool')return drawPool(s,now,over,true);else drawDarts(s,now,over,ret,cam)},
  reset(kind,s){resetBalls();if(kind==='pool')drawPool(s,0,false,true);else{for(const b of dartParts)b.visible=false;sight.visible=true}},
  close:idle,visibility(d){root.visible=!!active||d<42},
  dispose(){root.removeFromParent();const gs=new Set(),ms=new Set(),ts=new Set();root.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.material)ms.add(o.material)});for(const m of ms){if(m.map)ts.add(m.map);m.dispose()}for(const t of ts)t.dispose();for(const g of gs)g.dispose();shadows.dispose()},
 };
}

// Match the casino's native table view: the existing main camera is moved
// to the actual furniture and returned to the walk controller on exit.
function tableView({parent,camera,walker,pirate,insets}){
 const w=walker?.w;if(!camera||!w||!parent)return null;
 const prev=w.camHook,near=camera.near,body=pirate?.object,bodyVis=body?.visible;
 const dummy=new T.PerspectiveCamera(),target=new T.Vector3(),eye=new T.Vector3(),dir=new T.Vector3(),right=new T.Vector3();
 let alive=true;
 function goal(){
  parent.updateWorldMatrix(true,false);
  const asp=camera.aspect||Math.max(.2,innerWidth/innerHeight),vh=innerHeight||700;
  const t=Math.tan(T.MathUtils.degToRad(camera.fov||55)*.5);
  const gap=Math.max(.45,1-2*Math.max(...insets())/vh);
  let n=near;
  const dist=Math.max(1.55/(2*t*gap),1.55/(2*t*asp*.92));
  parent.localToWorld(target.set(FACE_X,FACE_Y,dart[1]));
  parent.localToWorld(eye.set(FACE_X+dist,FACE_Y+.015,dart[1]+dist*.045));
  dummy.up.copy(up);n=Math.max(near,dist-1.42);
  dummy.position.copy(eye);dummy.lookAt(target);
  camera.position.copy(eye);camera.quaternion.copy(dummy.quaternion);
  if(Math.abs(camera.near-n)>.001){camera.near=n;camera.updateProjectionMatrix()}
  camera.updateMatrixWorld(true);
 }
 const hook=()=>{if(!alive)return;goal()};
 w.camHook=hook; if(body)body.visible=false;goal();
 return {goal,exit(){if(!alive)return;alive=false;if(w.camHook===hook)w.camHook=prev||null;camera.near=near;camera.updateProjectionMatrix();if(body)body.visible=bodyVis;walker.snapCam?.()}};
}
function rayPick(e,kind,parent,camera,canvas){
 const rect=canvas?.getBoundingClientRect?.();if(!rect?.width||!rect.height)return null;
 const ray=new T.Raycaster(),p=new T.Vector3();
 ray.setFromCamera({x:2*(e.clientX-rect.left)/rect.width-1,y:1-2*(e.clientY-rect.top)/rect.height},camera);
 parent.updateWorldMatrix(true,false);
 const inverse=new T.Matrix4().copy(parent.matrixWorld).invert();
 ray.ray.applyMatrix4(inverse);
 const plane=kind==='pool'?new T.Plane(new T.Vector3(0,1,0),-FELT_Y):new T.Plane(new T.Vector3(1,0,0),-FACE_X);
 if(!ray.ray.intersectPlane(plane,p))return null;
 return kind==='pool'?poolCoords(p):boardCoords(p)
}
const css=`
:host{all:initial;position:fixed;inset:0;z-index:2147483090;color:#fff3d7;font:600 14px/1.3 system-ui,sans-serif;user-select:none;touch-action:none;pointer-events:none;--gold:#f3cc83;--mint:#94e4d2}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
#aimField{position:absolute;inset:0;pointer-events:auto;touch-action:none;cursor:crosshair;outline:none}
header,footer{position:absolute;left:50%;transform:translateX(-50%);width:min(600px,calc(100vw - 14px));pointer-events:auto;display:flex;flex-direction:column;gap:7px}
header{top:max(7px,env(safe-area-inset-top));background:var(--chrome-hud,#101e29e8);padding:9px 12px;border:1px solid var(--chrome-line,#8a704c);border-radius:11px;box-shadow:0 5px 18px #0009}
footer{bottom:max(8px,env(safe-area-inset-bottom));align-items:center}
.row,.bar{display:flex;justify-content:space-between;align-items:center;gap:7px}
h2{font:normal 23px/1 Georgia,serif;margin:0}small{display:block;font:700 9px/1.2 system-ui;letter-spacing:.17em;text-transform:uppercase;color:var(--gold)}
.tabs{display:flex;border:1px solid #95bdb74d;border-radius:8px;overflow:hidden;margin-left:auto}
button{font:700 13px/1 system-ui;color:var(--action-ink,#fff2ce);background:var(--action-fill,#102c38);border:1px solid var(--action-line,#90b2b075);min-height:39px;padding:9px 12px;border-radius:var(--action-radius,9px);cursor:pointer;touch-action:manipulation;white-space:nowrap}
button:hover:not(:disabled){filter:brightness(1.13)}button:focus-visible{outline:2px solid var(--action-focus,var(--gold));outline-offset:2px}button:disabled{opacity:.45;pointer-events:none}.tabs button{border:0;border-radius:0;min-height:35px}button.on,.action{background:linear-gradient(#ffe8af,#e3b464);color:#241b16;border-color:#f6d99f}#leave{font-size:20px;width:39px;padding:0}
.side{flex:1;border:1px solid #87aba84d;border-radius:7px;padding:5px 8px;display:flex;justify-content:space-between;align-items:center;min-width:0}.side strong{font-size:12px}.side i{font:600 9px system-ui;color:#a7c8c3;display:block;white-space:nowrap}.side span{font:22px Georgia;color:var(--gold)}.side.other span{color:var(--mint)}.side.up{border-color:var(--gold);background:#dcb36c23}.side.other.up{border-color:var(--mint);background:#5cc2b41c}#rule{text-align:center;font-size:10px;color:#d7e8de;white-space:nowrap}#rule small{font-size:9px}
#banner{border:1px solid #e7ba728a;background:#142b33ed;padding:7px 15px;border-radius:9px;max-width:100%;text-align:center;box-shadow:0 3px 15px #0009;color:#ffe1a8}#banner:empty{display:none}
.controls{display:flex;flex-direction:column;gap:6px;width:100%;padding:9px 12px;background:var(--chrome-hud,#101e29e8);border:1px solid var(--chrome-line,#8a704c);border-radius:11px;box-shadow:0 4px 18px #0009}
.meter{display:flex;align-items:center;gap:10px;line-height:1;color:var(--gold);font-size:12px;font-variant-numeric:tabular-nums}
#meter{flex:1;min-width:0;height:26px;margin:0;cursor:ew-resize;touch-action:none;accent-color:var(--gold)}
#meter:disabled{opacity:.58;cursor:default}
#power{min-width:36px;text-align:right}
#aim{color:var(--mint)}
#step{display:none}
:host([data-world]) header,:host([data-world]) footer{width:min(490px,calc(100vw - 12px))}
:host([data-world]) #aimField{cursor:grab}
:host([data-world]) #aimField:active{cursor:grabbing}
:host([data-world]) #aimField::after{content:'';position:absolute;left:50%;top:50%;width:8px;height:8px;transform:translate(-50%,-50%);border:1px solid #ffdb89;border-radius:50%;box-shadow:0 0 0 1px #071015;pointer-events:none}
@media(pointer:coarse){
 :host([data-world]) #step{position:absolute;display:grid;place-items:center;pointer-events:auto;touch-action:none;left:max(0px,env(safe-area-inset-left));bottom:calc(100% + 8px);width:94px;height:94px;border:1px solid #dfbf8597;border-radius:50%;background:#091c258f;color:#ffe7b1;font-size:10px;letter-spacing:.12em;text-transform:uppercase}
 :host([data-world]) #step span{position:absolute;display:grid;place-items:center;width:42px;height:42px;border-radius:50%;border:1px solid #d1b07ca0;background:#253d42dc;transform:translate(var(--sx,0px),var(--sy,0px))}
}
@media(pointer:coarse) and (max-height:490px){:host([data-world]) #step{width:84px;height:84px}}

.controls .row #help{flex:1}
header,.controls{border-color:#cc9e5c;box-shadow:inset 0 0 0 3px #081d22,inset 0 0 0 4px #f8d48730,0 4px 18px #0008}
header{background:linear-gradient(110deg,#123f40f7,#081d24fb 64%)}
.side.up strong::before{content:'◆';font-size:.7em;color:var(--gold);margin-right:.4em;vertical-align:middle}
.side.other.up strong::before{color:var(--mint)}
@media(max-height:490px){.meter{height:18px}.controls{gap:4px}}
@media(max-width:370px){header .row small{letter-spacing:.1em;font-size:8px}.side i{letter-spacing:-.015em}}
.controls .row{gap:7px}#help{font-size:12px;font-weight:500;color:#d7e3da;line-height:1.25}#help strong{display:block;color:#ffdf9e}.controls button{min-width:72px}#reset{color:var(--gold)}.action{font-size:14px}
@media(max-width:500px){header,footer{width:calc(100vw - 12px)}header{padding:8px;gap:5px}h2{font-size:20px}.tabs button{font-size:11px;padding:8px}.side strong{font-size:11px}.side i{font-size:8px}#rule{font-size:9px}.row{gap:5px}.controls{padding:8px}button{min-height:44px}.tabs button{min-height:40px}.controls button{min-width:62px;padding:8px}#help{font-size:11px}}
@media(max-height:490px){header{padding:5px 9px;gap:4px}header small,.side i{display:none}h2{font-size:18px}.side{padding:2px 6px}.side span{font-size:18px}.tabs button{min-height:30px;padding:5px 10px}#leave{min-height:33px}.controls{padding:5px 8px}.controls button{min-height:36px}#help strong{display:inline;margin-right:4px}.controls .row{gap:5px}footer{gap:3px}#banner{padding:3px 8px;font-size:11px}header,footer{width:min(560px,calc(100vw - 10px))}}
`;
export const poolShotEye=({poolAssist,rival,over,rolling})=>!!poolAssist&&!rival&&!over&&!rolling;
export function createSports({cue=()=>{},onClose=()=>{},onOpen=()=>{},parent,low=false,camera,canvas,walker,pirate}={}){
 const visual=parent?createField(parent,low):null;
 let kind=null,host,shadow,frame,prevFocus,signal,field,view,solo=true,side,score,over,s;
 let last=0,now=0,lastSound=-1,noticeEnd=0,pending=null,gesture=null,padPrev=null;
 let worldMode=false,poolAssist=false,shotEye=false,orbit=null,stepId=null,stepOrigin=null,touchX=0,touchY=0,padX=0,padY=0;
 const walk=walker?.w;
 const inv=new T.Matrix4(),rayO=new T.Vector3(),rayD=new T.Vector3();
 const look=(dx,dy)=>{
  walk.camYaw-=dx;walk.pitch=clamp(walk.pitch+dy,-1.18,1.30);
  walk.look=performance.now();
 };
 function releaseWalk(){
  stepId=stepOrigin=null;touchX=touchY=padX=padY=0;gesture=null;
  for(const k of WALK_KEYS)walk.keys[k]=false;
  walk.joy.on=false;walk.joy.x=walk.joy.y=0;walk.jumpQ=false;
 }
 // Own only a temporary request to playerView, never change the saved
 // perspective setting. Return the old orbit after the stroke has landed.
 function syncPoolEye(){
  if(!poolAssist)return;
  const need=poolShotEye({poolAssist,rival:rival(),over,rolling:s?.shot});
  if(need===shotEye)return;
  shotEye=need;
  if(!need){restoreOrbit();return}
  orbit={yaw:walk.camYaw,pitch:walk.pitch};
  const cueBall=s?.balls?.[0];
  if(!cueBall)return;
  const felt=parent.localToWorld(poolPoint(cueBall.x,cueBall.y));
  const dx=felt.x-walk.x,dz=felt.z-walk.z,h=len(dx,dz);
  if(h>.14){
   // Look a little past the cue ball so the line can be steered immediately.
   walk.camYaw=Math.atan2(dx,dz);
   walk.pitch=clamp(Math.atan2(eyeHeight(walk)-felt.y,h+.46),-.15,1.22);
  }
  walk.look=performance.now();
 }
 function restoreOrbit(){
  if(!orbit)return;
  walk.camYaw=orbit.yaw;walk.pitch=orbit.pitch;walk.look=performance.now();orbit=null;
 }
 function readWorldAim(){
  const eye=walk.eyeRay;
  if(!eye)return {hint:'Look toward the table'};
  // world is rigid, so a normalized transformed direction keeps physical units.
  parent.updateWorldMatrix(true,false);
  inv.copy(parent.matrixWorld).invert();
  rayO.fromArray(eye.origin).applyMatrix4(inv);
  rayD.fromArray(eye.direction).transformDirection(inv);
  return tableAim(kind,rayO.toArray(),rayD.toArray(),s.balls?.[0]);
 }
 function updateWorldAim(){
  if(!worldMode||busy())return;
  const a=readWorldAim();
  s.ready=!a.hint;s.hint=a.hint;
  if(s.ready){if(isPool())s.angle=a.angle;else s.target=a;}
 }
 const $=id=>shadow.getElementById(id),isPool=()=>kind==='pool',rival=()=>side===1&&solo,
       person=j=>j===0?solo?'You':'Player 1':solo?'House':'Player 2';
 const tell=(text,sec=1.5)=>{$('banner').textContent=text;noticeEnd=now+sec};
 function later(sec,fn){pending={due:now+sec,fn}}
 function power(value){
  s.power=value;
  const n=Math.round(value*100);
  $('meter').value=n;$('power').textContent=n+'%';
 }
 function scores(){
  const a=isPool();
  for(let j=0;j<2;j++){
   const el=$('seat'+j);el.classList.toggle('up',side===j);
   el.querySelector('strong').textContent=person(j);
   el.querySelector('span').textContent=score[j];
   el.querySelector('i').textContent=over?side===j?'Winner':'Final':a?side===j?'On the cue':'Waiting':
    s.calls[j].length?s.calls[j].join(' · '):side===j?(s.round>3?'1 throw':'3 throws'):'Waiting';
  }
  $('rule').innerHTML=a?'<small>Race to 5</small>One per ball':'<small>Round '+Math.min(3,s.round)+' / 3</small>'+(s.round>3?'Shootout':'High score');
  $('help').innerHTML=over?'<strong>Match over</strong> Start another round or close the table.':
   rival()?'<strong>House turn</strong> Watch the '+(a?'shot.':'throw.'):
   a?s.shot||s.hold?'<strong>Shot in play</strong> '+person(side):
   worldMode?'<strong id="aim"></strong> Walk to line up the cue · Look to aim':
   '<strong>Tap to aim · <span id="aim"></span></strong> Pull and release or use Strike':
   s.hold?'<strong>Dart '+s.darts.length+'</strong> '+person(side):
   worldMode?'<strong>Dart '+(s.darts.length+1)+' · <span id="aim"></span></strong> Look to aim from the throw line':
   '<strong>Dart '+(s.darts.length+1)+' · <span id="aim"></span></strong> Hold to aim, release to throw';
  if(a)$('meter').disabled=!!busy();
  $('reset').textContent=over?'Play again':a?'Re-rack':'Restart';
  $('action').textContent=a?'Strike':'Throw';$('action').disabled=over||rival()||!!s.shot||!!s.hold;
 }
 function finish(){
  over=true;pending=null;side=score[0]>score[1]?0:1;scores();
  tell((solo&&side===0?'You win':person(side)+' wins')+'  ·  '+score[0]+' – '+score[1],Infinity);
  cue(solo&&side===1?'clap':'win');
 }
 function turn(){
  scores();
  s.auto=rival();if(!s.auto)return;
  if(isPool()){
    const shot=computer(s);if(!shot)return;
    s.angle=shot.angle;power(shot.power);
    later(1.12,()=>strike());
  }else{
    const n=targetOrder.indexOf([20,19,18,20,20][Math.floor(Math.random()*5)]),a=n*TAU/20;
    s.target={x:MID+144*Math.sin(a)+(Math.random()+Math.random()-1)*104,y:MID-144*Math.cos(a)+(Math.random()+Math.random()-1)*103};
    later(.9,()=>throwDart(reticle()));
  }
 }
 function reset(){
  now=last=noticeEnd=0;pending=null;gesture=null;score=[0,0];side=0;over=false;lastSound=-1;
  s=isPool()?{balls:rack(),angle:0,power:DEFAULT_POWER,shot:false,hold:false,contact:false,pots:[],knock:0,remain:0}:
   {round:1,darts:[],calls:[[],[]],target:{x:MID,y:MID},hold:false};
  for(const [id,val] of [['solo',solo],['duo',!solo]]){$(id).classList.toggle('on',val);$(id).setAttribute('aria-pressed',String(val))}
  s.world=worldMode;s.auto=false;s.ready=false;
  if(isPool())power(DEFAULT_POWER);
  syncPoolEye();updateWorldAim();tell('');scores();visual.reset(kind,s);
 }
 function strike(){
  if(s.shot||s.hold||over)return;
  s.hold=true;s.windup=now;tell('');scores();
  later(STROKE,()=>{
   const b=s.balls[0];
   b.vx=950*s.power*Math.cos(s.angle);b.vy=950*s.power*Math.sin(s.angle);
   s.hold=false;s.shot=true;s.contact=false;s.pots=[];s.knock=0;s.remain=0;
   cue('step');
  });
 }
 function settle(){
  s.shot=false;const foul=s.balls[0].out||!s.contact,qty=s.pots.length,who=side;
  if(foul){
    const scratch=s.balls[0].out;
    for(const b of s.pots)respot(b,s.balls);
    if(!scratch)respot(s.balls[0],s.balls);
    side=1-side;tell((scratch?'Scratch':'Missed every ball')+' · '+person(side)+(solo&&side===0?' shoot':' shoots'));cue('miss');
  }else if(qty){
    score[who]+=qty;
    if(score[who]>=5){finish();return}
    cue('cheers');tell('+'+qty+'  ·  '+(solo&&side===0?'Shoot again':person(side)+' goes again'));
  }else{
    side=1-side;tell(solo&&side===0?'Your shot':person(side)+' to shoot',.83);
  }
  s.angle=0;power(DEFAULT_POWER);turn();
 }
 function reticle(){
  const a=rival()?16:11;
  // Shoulder sway is subtle in the eye view; the marker and scored hit
  // still use one sample. Keep the overhead/House challenge unchanged.
  const k=worldMode && !rival() ? .48 : 1;
  return {x:s.target.x+k*(a*Math.sin(now*2.26+.1)+4*Math.sin(now*4.1)),
   y:s.target.y+k*(a*Math.cos(now*3.6)+4*Math.sin(now*5.26)),origin:s.target.origin};
 }
 function throwDart(q){
  if(over||s.hold)return;
  const [v,label]=dartPoints(q.x,q.y);
  s.hold=true;s.darts.push({...q,id:side,at:now});scores();
  later(FLIGHT,()=>{
   cue(v>=40?'cheers':v?'step':'miss');s.calls[side].push(v);score[side]+=v;
   tell(v?label+'  ·  +'+v:label,.76);scores();
   const limit=s.round>3?1:3;
   later(s.darts.length===limit?.78:.24,()=>{
    s.hold=false;
    if(s.darts.length===limit){
     if(side===1&&s.round>=3&&score[0]!==score[1]){finish();return}
     if(side===1){s.round++;s.calls=[[],[]]}
     side=1-side;s.darts=[];s.target={x:MID,y:MID};
     tell(s.round>3?'Tie · One dart each':(solo&&side===0?'Your turn':person(side)+' to throw'),.8);
    }
    turn();
   });
  });
 }
 function padTick(dt){
  const p=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.connected);
  if(!p){padPrev=null;padX=padY=0;return}
  const flags=[!!p.buttons[0]?.pressed,!!p.buttons[1]?.pressed];
  if(!padPrev){padPrev=flags;return}
  const press=flags.map((v,i)=>v&&!padPrev[i]);padPrev=flags;
  if(press[1]){close();return}
  const axis=(n,neg,pos)=>{const a=p.axes[n]||0;return (p.buttons[pos]?.pressed?1:0)-(p.buttons[neg]?.pressed?1:0)+(Math.abs(a)>.20?Math.sign(a)*(Math.abs(a)-.2)/.8:0)};
  const dx=clamp(axis(0,14,15),-1,1),dy=clamp(axis(1,12,13),-1,1);
  if(worldMode){
   padX=dx;padY=dy;
   const axisLook=n=>{const a=p.axes[n]||0;return Math.abs(a)>.20?Math.sign(a)*(Math.abs(a)-.2)/.8:0};
   look(axisLook(2)*dt*2.35,axisLook(3)*dt*1.65);
   if(isPool()&&!busy()){
    const k=(p.buttons[5]?.pressed?1:0)-(p.buttons[4]?.pressed?1:0);
    if(k)power(clamp(s.power+k*dt*.64,.06,1));
   }
   if(press[0])act();
   return;
  }
  if(busy()||gesture)return;
  if(isPool()){
   s.angle+=dx*dt*1.85;
   if(dy)power(clamp(s.power-dy*dt*.65,.06,1));
  }else{s.target.x=clamp(s.target.x+dx*dt*220,30,610);s.target.y=clamp(s.target.y+dy*dt*220,30,610)}
  if(press[0])act();
 }
 function draw(ts){
  if(!host)return;
  const dt=last?clamp((ts-last)/1000,0,.085):0;last=ts;
  if(document.hidden){frame=requestAnimationFrame(draw);return}
  now+=dt;padTick(dt);if(!host)return;
  if(now>noticeEnd&&noticeEnd){$('banner').textContent='';noticeEnd=0}
  if(pending&&now>=pending.due){const f=pending.fn;pending=null;f()}
  if(isPool()&&s.shot){
    s.remain+=dt;const n=s.pots.length;
    while(s.remain>=1/180){s.remain-=1/180;if(!roll(s,1/180)){settle();break}}
    if(s.pots.length>n)cue('clap');
    else if(s.knock>90&&now-lastSound>.17){cue('step');lastSound=now}
    s.knock=0;
  }
  syncPoolEye();updateWorldAim();
  const action=$('action');
  const disabled=!!busy()||(worldMode&&!s.ready);
  if(action.disabled!==disabled)action.disabled=disabled;
  const ret=isPool()?null:reticle();
  const target=visual.update(kind,s,now,over,ret,camera);
  const aim=$('aim');
  if(aim){
   const hint=worldMode&&!s.ready?s.hint||'Look toward the table':
    isPool()?(target?'Line on ball '+target:'Line to cushion'):
    (()=>{const [value,label]=dartPoints(ret.x,ret.y);return label+(value?' · '+value+' pts':'')})();
   if(aim.textContent!==hint)aim.textContent=hint;
  }
  frame=requestAnimationFrame(draw);
 }
 function spot(e){return rayPick(e,kind,parent,camera,canvas)}
 function busy(){return over||rival()||s.hold||s.shot}
 function move(e){
  if(!gesture||e.pointerId!==gesture.id)return;
  if(worldMode){
   const k=e.pointerType==='mouse'?.004:.006;
   look((e.clientX-gesture.x)*k,(e.clientY-gesture.y)*k);
   gesture.x=e.clientX;gesture.y=e.clientY;
   return;
  }
  if(busy())return;
  const point=spot(e);if(!point)return;const [x,y]=point;
  if(isPool()){
   const u=gesture.x-x,v=gesture.y-y;
   if(len(u,v)>.5)s.angle=Math.atan2(v,u);
   gesture.pull=clamp(len(u,v)/181,0,1);
   power(gesture.pull>=.053?gesture.pull:gesture.power);
  }else s.target={x:clamp(x,30,610),y:clamp(y,30,610)};
 }
 function down(e){
  if(e.button!==0||gesture)return;
  if(worldMode){
   e.preventDefault();
   try{field.setPointerCapture(e.pointerId)}catch{}
   gesture={x:e.clientX,y:e.clientY,id:e.pointerId};
   return;
  }
  if(busy())return;
  const p=spot(e);if(!p)return;
  e.preventDefault();try{field.setPointerCapture(e.pointerId)}catch{}
  const [x,y]=p;gesture={x,y,id:e.pointerId,power:s.power,angle:s.angle};move(e);
 }
 function up(e){
  if(!gesture||e.pointerId!==gesture.id)return;
  move(e);const {pull,angle}=gesture;gesture=null;
  if(worldMode||busy())return;
  if(!isPool()){throwDart(reticle());return}
  if(pull>=.053)strike();
  else{
   // Tap the felt to point the cue; pull/release or Strike to play.
   const p=spot(e),b=s.balls[0];
   if(p&&len(p[0]-b.x,p[1]-b.y)>10){s.angle=Math.atan2(p[1]-b.y,p[0]-b.x);tell('Aim set · Pull or strike',1)}
   else {s.angle=angle;tell('Pull farther to strike',1)}
  }
 }
 function cancel(e){
  if(!gesture||e.pointerId!==gesture.id)return;
  if(isPool()&&!worldMode){s.angle=gesture.angle;power(gesture.power)}gesture=null;
 }
 function act(){
  if(busy()||gesture)return;
  updateWorldAim();
  if(worldMode&&!s.ready){tell(s.hint,1.25);return}
  if(isPool())strike();else throwDart(reticle());
 }
 function keys(e){
  if(e.altKey||e.metaKey||e.ctrlKey){
   // A modifier can be pressed after walking starts. Honor that key release
   // without absorbing browser shortcuts or starting a modified movement key.
   if(worldMode&&e.type==='keyup'&&WALK_KEYS.has(e.code))walk.keys[e.code]=false;
   return;
  }
  e.stopImmediatePropagation();
  if(worldMode&&WALK_KEYS.has(e.code)){
   if(shadow.activeElement?.tagName!=='INPUT'||e.type==='keyup')walk.keys[e.code]=e.type==='keydown';
   e.preventDefault();return;
  }
  if(e.type==='keyup')return;
  if(e.key==='Escape'){e.preventDefault();close();return}
  if(e.key==='Tab'){
   const controls=[...shadow.querySelectorAll('#aimField,button:not(:disabled),input:not(:disabled)')].filter(node=>node.getClientRects().length);
   const i=controls.indexOf(shadow.activeElement);
   if(i<0||i===(e.shiftKey?0:controls.length-1)){
    e.preventDefault();controls[e.shiftKey?controls.length-1:0]?.focus({preventScroll:true});
   }
   return;
  }
  if(shadow.activeElement?.id==='meter'&&e.key.startsWith('Arrow'))return;
  if((e.key==='Enter'||e.code==='Space')&&shadow.activeElement?.tagName==='BUTTON')return;
  e.preventDefault();if(busy()||gesture)return;
  const dx=(e.key==='ArrowRight')-(e.key==='ArrowLeft'),dy=(e.key==='ArrowDown')-(e.key==='ArrowUp');
  const trigger=!e.repeat&&(e.key==='Enter'||e.code==='Space');
  if(worldMode){
   if(dx||dy){const k=e.shiftKey?.012:.046;look(-dx*k,dy*k)}
   if(isPool()&&(e.code==='BracketLeft'||e.code==='BracketRight'))
    power(clamp(s.power+(e.code==='BracketRight'?.06:-.06),.06,1));
   if(trigger)act();
   return;
  }
  if(isPool()){
   s.angle+=dx*(e.shiftKey?.005:.04);
   if(dy)power(clamp(s.power-dy*.06,.06,1));
  }else{
   s.target.x=clamp(s.target.x+dx*8,30,610);s.target.y=clamp(s.target.y+dy*8,30,610);
  }
  if(trigger)act();
 }
 function close(){
  if(!host)return;
  const before=kind;
  signal.abort();cancelAnimationFrame(frame);if(worldMode)releaseWalk();restoreOrbit();shotEye=poolAssist=worldMode=false;host.remove();visual.close();view?.exit();view=null;
  host=kind=shadow=field=pending=gesture=s=null;
  if(prevFocus?.isConnected)prevFocus.focus?.({preventScroll:true});prevFocus=null;
  onClose(before);
 }
 function open(type){
  if(!visual||!camera||!walk||walk.eyeRay?.immersive||!canvas||!['pool','darts'].includes(type))return false;
  if(host)close();kind=type;padPrev=null;prevFocus=document.activeElement;
  poolAssist=type==='pool'&&!walk.eyeView;
  worldMode=type==='pool'||!!walk.eyeView;
  host=document.createElement('div');host.dataset.tavernSports=kind;
  if(worldMode){
   host.dataset.world='1';releaseWalk();
   if(document.pointerLockElement===canvas)document.exitPointerLock?.();
  }
  shadow=host.attachShadow({mode:'open'});signal=new AbortController();
  const scorePanel=i=>'<div class="side '+(i?'other':'')+'" id="seat'+i+'"><div><strong></strong><i></i></div><span></span></div>';
  shadow.innerHTML='<style>'+css+'</style><div role="dialog" aria-label="'+(isPool()?'Pool':'Darts')+'" aria-modal="true"><div id="aimField" tabindex="0" aria-label="Aim on the real tavern '+(isPool()?'pool table':'dart board')+'"></div>'+'<header><div class="row"><div><small>The Gilded Kraken</small><h2>'+(isPool()?'Pocket Pool':'Pub Darts')+'</h2></div><div class="tabs"><button id="solo">vs CPU</button><button id="duo">2 players</button></div><button id="leave" aria-label="Exit game">×</button></div><div class="bar">'+scorePanel(0)+'<div id="rule"></div>'+scorePanel(1)+'</div></header><footer>'+(worldMode?'<div id="step" aria-label="Walk: drag to move"><span>Walk</span></div>':'')+'<div id="banner" role="status"></div><div class="controls">'+(isPool()?'<label class="meter">Power<input type="range" id="meter" min="5" max="100" aria-label="Shot power"><output id="power" for="meter"></output></label>':'')+'<div class="row"><div id="help"></div><button id="reset"></button><button id="action" class="action"></button></div></div></footer></div>';
  document.body.append(host);field=$('aimField');
  try{
   $('leave').onclick=close;
   if(isPool()){
    $('meter').oninput=e=>{if(!busy()&&!gesture)power(Number(e.target.value)/100)};
    $('meter').onpointerup=()=>field.focus({preventScroll:true});
   }
   $('solo').onclick=()=>{if(!solo){solo=true;reset()}field.focus({preventScroll:true})};
   $('duo').onclick=()=>{if(solo){solo=false;reset()}field.focus({preventScroll:true})};
   $('reset').onclick=()=>{reset();field.focus({preventScroll:true})};
   $('action').onclick=()=>{act();field.focus({preventScroll:true})};
   field.onpointerdown=down;field.onpointermove=move;field.onpointerup=up;field.onlostpointercapture=field.onpointercancel=cancel;
   host.oncontextmenu=e=>e.preventDefault();
   for(const ev of ['pointerdown','pointerup','pointermove','touchstart','touchmove','touchend','mousedown','mouseup','click','wheel','contextmenu'])host.addEventListener(ev,e=>e.stopPropagation(),{signal:signal.signal});
   for(const ev of ['keydown','keyup'])window.addEventListener(ev,keys,{capture:true,signal:signal.signal});
   onOpen(type,worldMode);visual.open(type);reset();
   if(worldMode){
    const step=$('step'),knob=step.firstElementChild;
    const moveTouch=e=>{
     if(e.pointerId!==stepId)return;
     const x=(e.clientX-stepOrigin[0])/33,y=(e.clientY-stepOrigin[1])/33,m=Math.max(1,len(x,y));
     touchX=x/m;touchY=y/m;
     knob.style.setProperty('--sx',touchX*25+'px');knob.style.setProperty('--sy',touchY*25+'px');
    };
    const resetTouch=e=>{
     if(e.pointerId!==stepId)return;
     stepId=stepOrigin=null;touchX=touchY=0;
     knob.style.setProperty('--sx','0px');knob.style.setProperty('--sy','0px');
    };
    step.onpointerdown=e=>{
     if(stepId!==null)return;
     e.preventDefault();stepId=e.pointerId;stepOrigin=[e.clientX,e.clientY];
     try{step.setPointerCapture(e.pointerId)}catch{}
    };
    step.onpointermove=moveTouch;
    step.onpointerup=step.onpointercancel=step.onlostpointercapture=resetTouch;
    window.addEventListener('blur',()=>{
     resetTouch({pointerId:stepId});releaseWalk();
    },{signal:signal.signal});
    field.focus({preventScroll:true});frame=requestAnimationFrame(draw);return true;
   }
   view=tableView({parent,camera,walker,pirate,insets:()=>[shadow.querySelector('header').getBoundingClientRect().bottom+3,innerHeight-shadow.querySelector('.controls').getBoundingClientRect().top+3]});
   if(!view){close();return false}
   window.addEventListener('resize',view.goal,{signal:signal.signal});
   field.focus({preventScroll:true});frame=requestAnimationFrame(draw);return true;
  }catch(error){close();console.warn('[tavern sports]',error);return false}
 }
 function moveWalker(){
  if(!worldMode)return;
  const k=walk.keys;
  const kx=Number(!!k.KeyD)-Number(!!k.KeyA),ky=Number(!!k.KeyS)-Number(!!k.KeyW);
  const x=stepId!==null?touchX:kx||ky?kx:padX,y=stepId!==null?touchY:kx||ky?ky:padY;
  const h=len(x,y),speed=.60/Math.max(1,h);
  walk.joy.on=h>.19;walk.joy.x=speed*x;walk.joy.y=speed*y;
  walk.jumpQ=false;
 }
 function checkDistance(x,z){
  if(!worldMode)return;
  const p=isPool()?pool:dart;
  if(len(x-p[0],z-p[1])>(isPool()?5.6:5.9))close();
 }
 return {open,close,moveWalker,checkDistance,updateVisibility:d=>visual?.visibility(d),dispose(){close();visual?.dispose()},get active(){return !!host},get worldMode(){return worldMode},get poolShotEye(){return shotEye},get kind(){return kind}};
}
