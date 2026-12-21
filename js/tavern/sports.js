// Non-wagering local table games. The physics state drives real scene
// meshes at the tavern furniture; no separate renderer or canvas.
import * as T from 'three';
import {pool,dart} from './layout.js';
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
// The physical pocket centers are x=±1.836, z=±1.000, the felt top is 1.026;
// the board's existing 1.35 m circular texture has scoring radius 234/640.
export const TABLE_SCALE=3.672/(A-L),FELT_Y=1.027,BOARD_SCALE=1.35/640,FACE_X=-14.45,FACE_Y=1.72;
const BR=R*TABLE_SCALE,up=new T.Vector3(0,1,0),Y=new T.Vector3(0,1,0);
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
  g.beginPath();g.arc(x,32,11.2,0,TAU);g.fillStyle='#fff7e5';g.fill();
  g.fillStyle='#181a1d';g.font='bold 14px Arial';g.textAlign='center';g.textBaseline='middle';g.fillText(String(id),x,33);
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2;return tex;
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
 const shadowGeo=new T.CircleGeometry(BR*1.07,12);shadowGeo.rotateX(-PI/2);
 const shadows=new T.InstancedMesh(shadowGeo,new T.MeshBasicMaterial({color:0x031d1c,transparent:true,opacity:.38,depthWrite:false}),10);
 const dummy=new T.Object3D();shadows.name='pool-ball-contact';shadows.frustumCulled=false;poolGroup.add(shadows);
 const cue=new T.Group();cue.name='pool-live-cue';poolGroup.add(cue);
 function cylinder(group,r1,r2,length,mat,y){const m=new T.Mesh(new T.CylinderGeometry(r1,r2,length,low?7:10),mat);m.position.y=y;group.add(m);return m}
 cylinder(cue,.010,.019,1.19,light(0xc38347),-.595);
 cylinder(cue,.019,.020,.43,light(0x4b2118),-1.006);
 cylinder(cue,.011,.011,.04,light(0x326c84),.02);
 const lineGeo=new T.BufferGeometry();lineGeo.setAttribute('position',new T.BufferAttribute(new Float32Array(6),3).setUsage(T.DynamicDrawUsage));
 const aimLine=new T.Line(lineGeo,new T.LineDashedMaterial({color:0xffe9ae,dashSize:.065,gapSize:.042,transparent:true,opacity:.86,depthTest:true}));aimLine.frustumCulled=false;poolGroup.add(aimLine);
 const ghostGeo=new T.RingGeometry(BR*.91,BR*1.08,low?14:22);ghostGeo.rotateX(-PI/2);
 const ghost=new T.Mesh(ghostGeo,new T.MeshBasicMaterial({color:0xffe9ae,transparent:true,opacity:.88,depthWrite:false,side:T.DoubleSide}));poolGroup.add(ghost);
 const arrowGeo=new T.BufferGeometry();arrowGeo.setAttribute('position',new T.BufferAttribute(new Float32Array(6),3).setUsage(T.DynamicDrawUsage));
 const arrow=new T.Line(arrowGeo,new T.LineBasicMaterial({color:0x91f4dc,transparent:true,opacity:.84}));arrow.frustumCulled=false;poolGroup.add(arrow);
 function segment(mesh,a,b){const arr=mesh.geometry.attributes.position;arr.setXYZ(0,a.x,a.y,a.z);arr.setXYZ(1,b.x,b.y,b.z);arr.needsUpdate=true;if(mesh===aimLine)mesh.computeLineDistances()}
 // Darts built in +Y (tip at origin, tail at a negative y), with brass
 // barrels, black shafts, and two intersecting physical feather planes.
 const dartParts=Array.from({length:3},(_,i)=>{
  const d=new T.Group();d.name='tavern-thrown-dart-'+i;d.visible=false;dartsGroup.add(d);
  cylinder(d,.0005,.007,.047,light(0xc3c9cc,{metalness:.75}),-.0235);
  cylinder(d,.014,.014,.078,light(0xcba359,{metalness:.68}),-.086);
  cylinder(d,.005,.005,.072,light(0x353743),-.161);
  const finMat=light(0xffbe4d,{side:T.DoubleSide,emissive:0x4c2000,emissiveIntensity:.12});
  const fg=new T.BufferGeometry();fg.setAttribute('position',new T.Float32BufferAttribute([0,-.16,0,-.033,-.221,0,-.023,-.278,0,.023,-.278,0,.033,-.221,0],3));fg.setIndex([0,1,2,0,2,3,0,3,4]);fg.computeVertexNormals();
  for(const angle of [0,PI/2]){const fin=new T.Mesh(fg,finMat);fin.rotation.y=angle;d.add(fin)}
  d.userData.fin=finMat;
  return d;
 });
 const sight=new T.Group();sight.name='tavern-dart-aim';dartsGroup.add(sight);
 const retMat=new T.MeshBasicMaterial({color:0x83ffe7,transparent:true,opacity:.94,depthWrite:false,side:T.DoubleSide});
 const retRing=new T.Mesh(new T.RingGeometry(.027,.033,24),retMat);retRing.rotation.y=PI/2;sight.add(retRing);
 for(const a of [0,PI/2,PI,PI*1.5]){
  const m=new T.Mesh(new T.BoxGeometry(.002,.022,.005),retMat);m.position.set(0,Math.cos(a)*.041,Math.sin(a)*.041);m.rotation.x=a;sight.add(m);
 }
 const v=new T.Vector3(),axis=new T.Vector3(),q=new T.Quaternion(),start=new T.Vector3(),end=new T.Vector3(),travel=new T.Vector3();
 let active='',dirty=true;
 function drawPool(s,now,over,playing){
  for(const b of s.balls){
   const m=balls[b.id],p=poolPoint(b.x,b.y);let sink=1;
   if(b.out){if(m.userData.sunkAt===undefined)m.userData.sunkAt=now;sink=clamp((now-m.userData.sunkAt)/.24,0,1);p.y-=sink*.17}
   else {m.userData.sunkAt=undefined;sink=0;}
   m.visible=sink<1;
   const last=m.userData.last;
   if(last&&m.visible){const dx=p.x-last.x,dz=p.z-last.z,d=len(dx,dz);if(d>1e-7&&d<.3){axis.set(dz,0,-dx).normalize();q.setFromAxisAngle(axis,d/BR);m.quaternion.premultiply(q)}}
   m.userData.last=p.clone();m.position.copy(p);
   dummy.position.set(p.x,FELT_Y+.002,p.z);dummy.scale.setScalar(m.visible&&!b.out?1:0);dummy.updateMatrix();shadows.setMatrixAt(b.id,dummy.matrix);
  }
  shadows.instanceMatrix.needsUpdate=true;
  const show=playing&&!s.shot&&!over;
  aimLine.visible=ghost.visible=cue.visible=show;arrow.visible=false;
  if(show){
   const a=aimTrace(s),c=poolPoint(a.cue.x,a.cue.y),end=poolPoint(a.x,a.y,FELT_Y+.013);
   const f=poolPoint(a.cue.x,a.cue.y,FELT_Y+.013);segment(aimLine,f,end);ghost.position.copy(end);
   if(a.hit){const bp=poolPoint(a.hit.x,a.hit.y,FELT_Y+.018);v.subVectors(bp,end);v.y=0;v.normalize();segment(arrow,bp,bp.clone().addScaledVector(v,.34));arrow.visible=true;}
   cue.position.copy(c);cue.position.y=FELT_Y+BR;
   v.set(a.dx,0,a.dy).normalize();cue.position.addScaledVector(v,-BR-.016-(s.power||0)*.19);
   cue.quaternion.setFromUnitVectors(Y,v);
  }
  dirty=false;
 }
 function drawDarts(s,now,over,ret,cam){
  sight.visible=!over&&!s.hold;
  if(sight.visible)sight.position.copy(boardPoint(ret.x,ret.y,.006));
  for(let i=0;i<3;i++){
   const m=dartParts[i],b=s.darts[i];m.visible=!!b;if(!b)continue;
   end.copy(boardPoint(b.x,b.y,.008));
   const f=clamp((now-b.at)/.35,0,1);
   // Flight starts in front of the board (not on its art) and follows a
   // short ballistic arc down onto the exact scored segment.
   start.copy(boardPoint(MID,MID,1.7));start.y-=.28;start.z+=.14;
   travel.lerpVectors(start,end,f);travel.y+=.19*Math.sin(f*PI);
   m.position.copy(travel);
   v.subVectors(end,start);v.y+=.19*PI*Math.cos(f*PI);v.normalize();m.quaternion.setFromUnitVectors(Y,v);
   m.userData.fin.color.setHex(b.id?0x62dbd8:0xf6bd53);
  }
 }
 function resetBalls(){for(const m of balls){m.quaternion.identity();m.userData.last=null;m.userData.sunkAt=undefined}dirty=true}
 function idle(){active='';dartsGroup.visible=false;poolGroup.visible=true;resetBalls();drawPool({balls:rack()},0,false,false)}
 idle();
 return {
  root,open(kind){active=kind;dartsGroup.visible=kind==='darts';resetBalls();root.visible=true},
  update(kind,s,now,over,ret,cam){if(kind==='pool')drawPool(s,now,over,true);else drawDarts(s,now,over,ret,cam)},
  reset(kind,s){resetBalls();if(kind==='pool')drawPool(s,0,false,true);else{for(const b of dartParts)b.visible=false;sight.visible=true}},
  close:idle,visibility(d){root.visible=!!active||d<42},
  dispose(){root.removeFromParent();const gs=new Set(),ms=new Set(),ts=new Set();root.traverse(o=>{if(o.geometry)gs.add(o.geometry);if(o.material)ms.add(o.material)});for(const m of ms){if(m.map)ts.add(m.map);m.dispose()}for(const t of ts)t.dispose();for(const g of gs)g.dispose();shadows.dispose()},
 };
}

// Match the casino's native table view: the existing main camera is moved
// to the actual furniture and returned to the walk controller on exit.
function tableView({parent,camera,walker,pirate,kind,insets}){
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
  if(kind==='pool'){
   const portrait=asp<.88,a=portrait?PI/2:1.31;
   const dist=portrait?Math.max(4.34/(2*t*gap),2.62/(2*t*asp*.94)):Math.max(2.65/(2*t*gap*Math.sin(a)),4.34/(2*t*asp*.94));
   parent.localToWorld(target.set(pool[0],FELT_Y,pool[1]));
   parent.localToWorld(eye.set(pool[0],FELT_Y+dist*Math.sin(a),pool[1]+dist*Math.cos(a)));
   if(portrait)dummy.up.set(1,0,0).transformDirection(parent.matrixWorld);else dummy.up.copy(up);
   n=Math.max(near,dist-1.7); // roof and table lamp cannot obstruct the felt
  }else{
   const dist=Math.max(1.55/(2*t*gap),1.55/(2*t*asp*.92));
   parent.localToWorld(target.set(FACE_X,FACE_Y,dart[1]));
   parent.localToWorld(eye.set(FACE_X+dist,FACE_Y+.015,dart[1]+dist*.045));
   dummy.up.copy(up);n=Math.max(near,dist-1.42);
  }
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
header{top:max(7px,env(safe-area-inset-top));background:linear-gradient(125deg,#0a2634f2,#061c25f2);padding:9px 12px;border:1px solid #d9ac6888;border-radius:11px;box-shadow:0 5px 18px #0009}
footer{bottom:max(8px,env(safe-area-inset-bottom));align-items:center}
.row,.bar{display:flex;justify-content:space-between;align-items:center;gap:7px}
h2{font:normal 23px/1 Georgia,serif;margin:0}small{display:block;font:700 9px/1.2 system-ui;letter-spacing:.17em;text-transform:uppercase;color:var(--gold)}
.tabs{display:flex;border:1px solid #95bdb74d;border-radius:8px;overflow:hidden;margin-left:auto}
button{font:700 13px/1 system-ui;color:#fff2ce;background:#102c38;border:1px solid #90b2b075;min-height:39px;padding:9px 12px;border-radius:8px;cursor:pointer;touch-action:manipulation;white-space:nowrap}
button:hover,button:focus-visible{outline:1px solid var(--gold)}button:disabled{opacity:.45;pointer-events:none}.tabs button{border:0;border-radius:0;min-height:35px}button.on,.action{background:linear-gradient(#ffe8af,#e3b464);color:#241b16;border-color:#f6d99f}#leave{font-size:20px;width:39px;padding:0}
.side{flex:1;border:1px solid #87aba84d;border-radius:7px;padding:5px 8px;display:flex;justify-content:space-between;align-items:center;min-width:0}.side strong{font-size:12px}.side i{font:600 9px system-ui;color:#a7c8c3;display:block;white-space:nowrap}.side span{font:22px Georgia;color:var(--gold)}.side.other span{color:var(--mint)}.side.up{border-color:var(--gold);background:#dcb36c23}.side.other.up{border-color:var(--mint);background:#5cc2b41c}#rule{text-align:center;font-size:10px;color:#d7e8de;white-space:nowrap}#rule small{font-size:9px}
#banner{border:1px solid #e7ba728a;background:#142b33ed;padding:7px 15px;border-radius:9px;max-width:100%;text-align:center;box-shadow:0 3px 15px #0009;color:#ffe1a8}#banner:empty{display:none}
.controls{display:flex;flex-direction:column;gap:6px;width:100%;padding:9px 12px;background:#081f29ef;border:1px solid #d9ac6888;border-radius:11px;box-shadow:0 4px 18px #0009}.meter{height:6px;background:#43545a;border-radius:6px;overflow:hidden}#meter{height:100%;width:0;background:linear-gradient(90deg,#87d1a4,#ffd27f,#ec8042);border-radius:6px}.controls .row{gap:7px}#help{font-size:12px;font-weight:500;color:#d7e3da;line-height:1.25}#help strong{display:block;color:#ffdf9e}.controls button{min-width:72px}#reset{color:var(--gold)}.action{font-size:14px}
@media(max-width:500px){header,footer{width:calc(100vw - 12px)}header{padding:8px;gap:5px}h2{font-size:20px}.tabs button{font-size:11px;padding:8px}.side strong{font-size:11px}.side i{font-size:8px}#rule{font-size:9px}.row{gap:5px}.controls{padding:8px}button{min-height:44px}.tabs button{min-height:40px}.controls button{min-width:62px;padding:8px}#help{font-size:11px}}
@media(max-height:490px){header{padding:5px 9px;gap:4px}header small,.side i{display:none}h2{font-size:18px}.side{padding:2px 6px}.side span{font-size:18px}.tabs button{min-height:30px;padding:5px 10px}#leave{min-height:33px}.controls{padding:5px 8px}.controls button{min-height:36px}#help strong{display:inline;margin-right:4px}.controls .row{gap:5px}footer{gap:3px}#banner{padding:3px 8px;font-size:11px}header,footer{width:min(560px,calc(100vw - 10px))}}
`;
export function createSports({cue=()=>{},onClose=()=>{},onOpen=()=>{},parent,low=false,camera,canvas,walker,pirate}={}){
 const visual=parent?createField(parent,low):null;
 let kind=null,host,shadow,frame,prevFocus,signal,field,view,solo=true,side,score,over,s;
 let last=0,now=0,lastSound=-1,noticeEnd=0,pending=null,gesture=null,padPrev=null;
 const $=id=>shadow.getElementById(id),isPool=()=>kind==='pool',rival=()=>side===1&&solo,
       person=j=>j===0?solo?'You':'Player 1':solo?'House':'Player 2';
 const tell=(text,sec=1.5)=>{$('banner').textContent=text;noticeEnd=now+sec};
 function later(sec,fn){pending={due:now+sec,fn}}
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
   a?'<strong>Pull back on the felt</strong> Release to shoot · Arrows/Space or stick/A':
   '<strong>Hold to aim</strong> Release to throw · Space/A · '+(s.round>3?'One dart each.':'Three darts per turn.');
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
  if(!rival())return;
  if(isPool()){
    const shot=computer(s);if(!shot)return;
    s.angle=shot.angle;s.power=shot.power;
    later(1.12,()=>strike());
  }else{
    const n=targetOrder.indexOf([20,19,18,20,20][Math.floor(Math.random()*5)]),a=n*TAU/20;
    s.target={x:MID+144*Math.sin(a)+(Math.random()+Math.random()-1)*104,y:MID-144*Math.cos(a)+(Math.random()+Math.random()-1)*103};
    later(.9,()=>throwDart(reticle()));
  }
 }
 function reset(){
  now=last=noticeEnd=0;pending=null;gesture=null;score=[0,0];side=0;over=false;lastSound=-1;
  s=isPool()?{balls:rack(),angle:0,power:0,shot:false,contact:false,pots:[],knock:0,remain:0}:
   {round:1,darts:[],calls:[[],[]],target:{x:MID,y:MID},hold:false};
  for(const [id,val] of [['solo',solo],['duo',!solo]]){$(id).classList.toggle('on',val);$(id).setAttribute('aria-pressed',String(val))}
  $('meter').style.width='0%';tell('');scores();visual.reset(kind,s);
 }
 function strike(){
  if(s.shot||over)return;
  const b=s.balls[0];
  b.vx=950*s.power*Math.cos(s.angle);b.vy=950*s.power*Math.sin(s.angle);
  s.power=0;s.shot=true;s.contact=false;s.pots=[];s.knock=0;s.remain=0;
  $('meter').style.width='0%';tell('');cue('step');scores();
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
  s.angle=0;turn();
 }
 function reticle(){
  const a=rival()?16:11;
  return {x:s.target.x+a*Math.sin(now*2.26+.1)+4*Math.sin(now*4.1),y:s.target.y+a*Math.cos(now*3.6)+4*Math.sin(now*5.26)};
 }
 function throwDart(q){
  if(over||s.hold)return;
  const [v,label]=dartPoints(q.x,q.y);
  s.hold=true;s.darts.push({...q,id:side,at:now});scores();
  later(.35,()=>{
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
  if(!p){padPrev=null;return}
  const flags=[!!p.buttons[0]?.pressed,!!p.buttons[1]?.pressed];
  if(!padPrev){padPrev=flags;return}
  const press=flags.map((v,i)=>v&&!padPrev[i]);padPrev=flags;
  if(press[1]){close();return}
  if(busy()||gesture)return;
  const axis=(n,neg,pos)=>{const a=p.axes[n]||0;return (p.buttons[pos]?.pressed?1:0)-(p.buttons[neg]?.pressed?1:0)+(Math.abs(a)>.20?Math.sign(a)*(Math.abs(a)-.2)/.8:0)};
  const dx=clamp(axis(0,14,15),-1,1),dy=clamp(axis(1,12,13),-1,1);
  if(isPool()){
   s.angle+=dx*dt*1.85;
   if(dy){s.power=clamp((s.power||.45)-dy*dt*.65,.09,1);$('meter').style.width=(100*s.power)+'%'}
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
  visual.update(kind,s,now,over,isPool()?null:reticle(),camera);
  frame=requestAnimationFrame(draw);
 }
 function spot(e){return rayPick(e,kind,parent,camera,canvas)}
 function busy(){return over||rival()||s.hold||s.shot}
 function move(e){
  if(busy()||!gesture||e.pointerId!==gesture.id)return;
  const point=spot(e);if(!point)return;const [x,y]=point;
  if(isPool()){
   const u=gesture.x-x,v=gesture.y-y;
   if(len(u,v)>.5)s.angle=Math.atan2(v,u);
   s.power=clamp(len(u,v)/181,0,1);
   $('meter').style.width=(100*s.power)+'%';
  }else s.target={x:clamp(x,30,610),y:clamp(y,30,610)};
 }
 function down(e){
  if(e.button!==0||busy()||gesture)return;
  const p=spot(e);if(!p)return;
  e.preventDefault();try{field.setPointerCapture(e.pointerId)}catch{}
  const [x,y]=p;gesture={x,y,id:e.pointerId};move(e);
 }
 function up(e){
  if(!gesture||e.pointerId!==gesture.id)return;
  move(e);gesture=null;
  if(busy())return;
  if(!isPool()){throwDart(reticle());return}
  if(s.power>=.053)strike();
  else{
   // Tap the felt to point the cue; pull/release or Strike to play.
   const p=spot(e),b=s.balls[0];
   if(p&&len(p[0]-b.x,p[1]-b.y)>10){s.angle=Math.atan2(p[1]-b.y,p[0]-b.x);s.power=.62;$('meter').style.width='62%';tell('Aim set · Pull or strike',1)}
   else {s.power=0;$('meter').style.width='0%';tell('Pull farther to strike',1)}
  }
 }
 function cancel(e){
  if(!gesture||e.pointerId!==gesture.id)return;
  gesture=null;if(isPool()){s.power=0;$('meter').style.width='0%'}
 }
 function act(){
  if(busy()||gesture)return;
  if(isPool()){s.power=s.power||.62;strike()}else throwDart(reticle());
 }
 function keys(e){
  if(e.altKey||e.metaKey||e.ctrlKey)return;
  e.stopImmediatePropagation();
  if(e.type==='keyup')return;
  if(e.key==='Escape'){e.preventDefault();close();return}
  if(e.key==='Tab')return;
  if((e.key==='Enter'||e.code==='Space')&&shadow.activeElement?.tagName==='BUTTON')return;
  e.preventDefault();if(busy()||gesture)return;
  const dx=(e.key==='ArrowRight')-(e.key==='ArrowLeft'),dy=(e.key==='ArrowDown')-(e.key==='ArrowUp');
  const trigger=!e.repeat&&(e.key==='Enter'||e.code==='Space');
  if(isPool()){
   s.angle+=dx*(e.shiftKey?.005:.04);
   if(dy)s.power=clamp((s.power||.45)-dy*.06,.09,1);
   $('meter').style.width=(s.power*100)+'%';
  }else{
   s.target.x=clamp(s.target.x+dx*8,30,610);s.target.y=clamp(s.target.y+dy*8,30,610);
  }
  if(trigger)act();
 }
 function close(){
  if(!host)return;
  const before=kind;
  signal.abort();cancelAnimationFrame(frame);host.remove();visual.close();view?.exit();view=null;
  host=kind=shadow=field=pending=gesture=s=null;
  if(prevFocus?.isConnected)prevFocus.focus?.({preventScroll:true});prevFocus=null;
  onClose(before);
 }
 function open(type){
  if(!visual||!camera||!walker?.w||!canvas||!['pool','darts'].includes(type))return false;
  if(host)close();kind=type;padPrev=null;prevFocus=document.activeElement;host=document.createElement('div');host.dataset.tavernSports=kind;
  shadow=host.attachShadow({mode:'open'});signal=new AbortController();
  const scorePanel=i=>'<div class="side '+(i?'other':'')+'" id="seat'+i+'"><div><strong></strong><i></i></div><span></span></div>';
  shadow.innerHTML='<style>'+css+'</style><div role="dialog" aria-label="'+(isPool()?'Pool':'Darts')+'" aria-modal="true"><div id="aimField" tabindex="0" aria-label="Aim on the real tavern '+(isPool()?'pool table':'dart board')+'"></div><header><div class="row"><div><small>Gilded Kraken · Live table</small><h2>'+(isPool()?'Pocket Pool':'Pub Darts')+'</h2></div><div class="tabs"><button id="solo">vs CPU</button><button id="duo">2 players</button></div><button id="leave" aria-label="Exit game">×</button></div><div class="bar">'+scorePanel(0)+'<div id="rule"></div>'+scorePanel(1)+'</div></header><footer><div id="banner" role="status"></div><div class="controls">'+(isPool()?'<div class="meter"><div id="meter"></div></div>':'<div id="meter" hidden></div>')+'<div class="row"><div id="help"></div><button id="reset"></button><button id="action" class="action"></button></div></div></footer></div>';
  document.body.append(host);field=$('aimField');
  try{
   $('leave').onclick=close;
   $('solo').onclick=()=>{if(!solo){solo=true;reset()}field.focus({preventScroll:true})};
   $('duo').onclick=()=>{if(solo){solo=false;reset()}field.focus({preventScroll:true})};
   $('reset').onclick=()=>{reset();field.focus({preventScroll:true})};
   $('action').onclick=()=>{act();field.focus({preventScroll:true})};
   field.onpointerdown=down;field.onpointermove=move;field.onpointerup=up;field.onlostpointercapture=field.onpointercancel=cancel;
   host.oncontextmenu=e=>e.preventDefault();
   for(const ev of ['pointerdown','pointerup','pointermove','touchstart','touchmove','touchend','mousedown','mouseup','click','wheel','contextmenu'])host.addEventListener(ev,e=>e.stopPropagation(),{signal:signal.signal});
   for(const ev of ['keydown','keyup'])window.addEventListener(ev,keys,{capture:true,signal:signal.signal});
   onOpen(type);visual.open(type);reset();
   view=tableView({parent,camera,walker,pirate,kind,insets:()=>[shadow.querySelector('header').offsetHeight+10,shadow.querySelector('.controls').offsetHeight+10]});
   if(!view){close();return false}
   window.addEventListener('resize',view.goal,{signal:signal.signal});
   field.focus({preventScroll:true});frame=requestAnimationFrame(draw);return true;
  }catch(error){close();console.warn('[tavern sports]',error);return false}
 }
 return {open,close,updateVisibility:d=>visual?.visibility(d),dispose(){close();visual?.dispose()},get active(){return !!host},get kind(){return kind}};
}
