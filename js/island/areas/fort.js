import { dressDistrict } from '../courtFinish.js';
import { formatGoldAmount } from '../../goldFormat.js';
import { COLISEUM_ON } from '../coliseum.js';
import { buildCastleAscent, buildCastleSilhouette } from '../castleAscent.js';
const ZIP_ON = !(typeof location !== 'undefined' && /[?&]zipline=0(&|$)/.test(location.search)); // [v309] castle zipline embrasure
import * as THREE from 'three';
import { Kit, M, walkSlab, box, cyl, ball, hash, sm, W, C, store, today } from './common.js';
import { AREA_GOLD_ON, PENDING } from './flags.js';
import { FLAG_DAILY, HOLDER_DAILY_GOLD } from '../../config.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
// Crown Citadel. Coordinates are in the island's foot frame. The approach,
// standing positions, rendered embrasures and cover tests share this plan.
import { SUMMIT, fortBalcony } from '../summit.js';
export const FORT_WALKIN=true;
export const FORT=Object.freeze({x:-408,z:-44,y:36,half:13,wall:4.1,wallTop:44,gateHW:2});
const F=FORT, X0=F.x-F.half, X1=F.x+F.half, Z0=F.z-F.half, Z1=F.z+F.half;
const WT=F.wallTop, Y=F.y, base=22, inner=F.half-F.wall;
const {PI,sin,cos,abs}=Math, sides=[-1,1];
const ZIP_YAW=Math.atan2(SUMMIT.castle[0]-X1,SUMMIT.castle[1]-Z0);
const CHART={x:F.x+7.52,z:F.z+2.85}, MAST = { x: F.x + 7.36, z: F.z - 3.18 };
const turns=[-PI/2,PI,PI/2,0], bearings=['west','north','east','south'];
const place=(a,u,r)=>[F.x+u*cos(a)+r*sin(a),F.z-u*sin(a)+r*cos(a)];
const towers=sides.flatMap(s=>sides.map(t=>({
  x:F.x+s*13,z:F.z+t*13,s,t,az:Math.atan2(s,t),zip:s===1&&t===-1
})));
export const FORT_BATTERY=Object.freeze(turns.flatMap((rest,j)=>[-6,0,6].map((u,k)=>{
  const [x,z]=place(rest,u,12.04),[sx,sz]=place(rest,u,10.54);
  return Object.freeze({i:6+3*j+k,side:bearings[j],x,z,y:WT,sx,sz,rest,roof:true});
})));
export const FORT_OPTICS=towers.filter(t=>!t.zip).map(({x,z,s,t,az},i)=>({
  id:i?('fort_spyglass_'+(t<0?'n':'s')+(s<0?'w':'e')):'fort_spyglass',
  area:'hilltop_fort',kind:'spyglass',x,z,r:2.6,y:WT,yReach:1.05,
  scopeFloor:WT,scopeYaw:az,scopePitch:-.035,scopeEye:1.63,
  scopeX:.95*sin(az),scopeZ:.95*cos(az),label:'USE SPYGLASS'
}));
export const FORT_GALLERY_COVER=Object.freeze({
  x0:X0-.3,x1:F.x-inner,z0:F.z-5.4,z1:F.z+5.4,wellX:X0-1,
  wellZ0:F.z,wellZ1:F.z,y0:Y-.12,ceil:Y+3.25
});
// Keep the courtyard edge in place and key every tread into the curtain.
// The visible stone, exact foot contact and shot volumes use the same width.
const stairInside=6.29, stairOutside=inner+.01;
const stairs=sides.map((s,j)=>({
  id:j?'fort_rampart_stair':'fort_grand_stair',x:F.x-.15,z:F.z+s*(stairOutside+stairInside)/2,
  hw:(stairOutside-stairInside)/2,hl:6.73,yaw:PI/2,exactContact:true,treadOverhang:.008,y:Y,ya:Y,yb:WT,
  prof:Array.from({length:40},(_,i)=>Y+(WT-Y)*(i+1)/40)
}));

// The narrowest slot is wider than a standing body. Low lips stop movement
// but let musket fire pass. Higher teeth and the gun carriages break sight.
const solids=[],caps=[],teeth=[],ledges=[];
function solid(kind,x,z,w,d,y0,y1,a=0,body=true){
  const b={kind,x,z,w,d,y0,y1,a,body,c:cos(a),s:sin(a),hx:w/2,hz:d/2};
  solids.push(b);
  if(kind==='tooth'||kind==='lip')caps.push(b);
  if(['cheek','screen','return','crate','table'].includes(kind))ledges.push(b);
  if(kind==='tooth')teeth.push(b);
  return b;
}
const block=(k,x,z,w,d,lo,hi,body=true)=>solid(k,F.x+x,F.z+z,w,d,lo,hi,0,body);
for(const a of turns){
  const wall=(k,u,v,w,d,lo,hi,body=true)=>solid(k,...place(a,u,v),w,d,lo,hi,a,body);
  if(a!==turns[0])wall('wall',0,10.95,a===PI/2?17.8:26,F.wall,base,WT);
  // Each gap leaves room for the casting through the whole training arc.
  for(const u of [-6,0,6])wall('lip',u,12.755,3.36,.49,WT,WT+.34);
  for(const s of sides){
    for(const u of [2.08,3.92,8.08])wall('tooth',u*s,12.72,.8,.56,WT,WT+2.08);
    wall('lip',3*s,12.72,1.04,.56,WT,WT+.82);
    wall('lip',8.99*s,12.72,1.02,.56,WT,WT+.82);
    // Short shoulders facing the courtyard, with return space at the corners.
    if(a===PI/2 || a===-PI/2){
      wall('return',3.55*s,9.08,2.9,.36,WT,WT+1.04);
      wall('return',1.71*s,9.08,.78,.36,WT,WT+1.86);
    }
  }
}
for(const s of sides){
  block('wall',-10.95,s*7.15,4.1,3.5,base,WT,true);
  // The open backs of both casemates face the court. Front and side
  // windows give independent lines down the approach and across the arch.
  block('chamber',-11.13,s*3.7,4.46,3.4,base,Y,false);
  block('chamber',-11.13,s*3.7,4.46,3.4,Y+3.24,WT);
  block('chamber',-11.13,s*5.14,4.46,.52,Y,Y+3.24);
  for(const u of [2.35,4.83])block('jamb',-13.03,s*u,.66,.70,Y,Y+3.24);
  block('sill',-13.03,s*3.59,.66,1.78,Y,Y+.80);
  block('lintel',-13.03,s*3.59,.66,1.78,Y+2.25,Y+3.24);
  block('jamb',-9.47,s*2.26,1.14,.52,Y,Y+3.24);
  block('sill',-11.37,s*2.26,2.66,.52,Y,Y+.84);
  block('lintel',-11.37,s*2.26,2.66,.52,Y+2.33,Y+3.24);
  // Staggered firing steps just inside; keep the entire stair axis open.
  block('screen',-6.58,s*2.12,.78,1.22,Y,Y+1.93);
  block('screen',-6.58,s*3.44,.78,1.42,Y,Y+.87);
  block('screen',-5.62,s*3.87,1.14,.56,Y,Y+1.32);
  block('landing',7.74,s*7.55,2.32,2.7,base,WT);
  block('return',7.86,s*6.32,2.08,.24,WT,WT+.88);
  block('crate',4.78,s*5.14,1.75,1.45,Y,Y+1.58);
  block('crate',3.39,s*5.34,.94,.99,Y,Y+.9);
}
// Extruded arched passage. Sample the curved soffit in narrow strips for hits.
for(let i=0;i<24;i++){
  const z=(i+.5)/6-2;
  block('vault',-11.13,z,4.46,1/6,Y+2.94+1.86*Math.sqrt(1-z*z/4),WT);
}
block('table',CHART.x-F.x,CHART.z-F.z,1.25,2.24,Y,Y+1.06);
block('mast',MAST.x-F.x,MAST.z-F.z,.78,.78,Y,Y+.48);
for(const d of stairs)for(let i=0;i<d.prof.length;i++){
  const run=d.hl*2/d.prof.length,x=d.x-d.hl+(i+.5)*run;
  solid('step',x,d.z,run,d.hw*2,Y,d.prof[i],0,false);
  solid('cheek',x,F.z+Math.sign(d.z-F.z)*(stairInside+.07),run,.21,Y,d.prof[i]+.8);
}
for(const t of towers){
  // The drum blocks bodies and shots up to the platform, never across it.
  for(let j=0;j<4;j++)solid('drum',t.x,t.z,2*3.6*sin(PI/8),2*3.6*cos(PI/8),base,WT,j*PI/4);
  // Open the two mouths into the rampart and the diagonal zip landing.
  for(let j=-9;j<=9;j++){
    if(ZIP_ON&&t.zip&&abs(j)<=2)continue;
    const a=t.az+j*PI/12;
    const tooth=abs(j)<9 && abs(j)%2===1 && (abs(j)>1 || t.zip);
    const h=tooth?2.36:abs(j)<=1?.49:.94;
    solid(tooth?'tooth':'lip',t.x+3.29*sin(a),t.z+3.29*cos(a),.87,.57,WT,WT+h,a);
  }
}
for(const g of FORT_BATTERY)solid('gun',g.x,g.z,1.3,1.32,WT,WT+1.42,g.rest);
for(const q of FORT_OPTICS)solid('tripod',q.x,q.z,.52,.52,WT,WT+1.45);

function inside(b,x,z,pad){
  const dx=x-b.x,dz=z-b.z;
  return abs(dx*b.c-dz*b.s)<b.hx+pad && abs(dx*b.s+dz*b.c)<b.hz+pad;
}
export function fortMantleFloor(x,z,y){
  if(y==null||y<Y+.70||y>WT+5||abs(x-F.x)>17||abs(z-F.z)>17)return null;
  let v=null;
  if(y>=WT)for(const b of caps)if(y>=b.y1-.055&&inside(b,x,z,.008))v=Math.max(v??WT,b.y1);
  // When a jump clears a low wall, land on the coping instead of falling
  // through it and becoming trapped in its body collider.
  if(abs(x-F.x)<10&&abs(z-F.z)<9)
    for(const b of ledges)if(y>=b.y1-.025&&inside(b,x,z,.008))v=Math.max(v??Y,b.y1);
  return v;
}
export function fortJumpCeiling(x,z,y){
  if(x<X0-.36||x>F.x-inner||y<Y-1||y>=WT-.62)return null;
  const u=abs(z-F.z);
  if(u>5.4)return null;
  if(u>=2)return Y+3.24;
  if(abs(x-X0-.19)<.35)return Y+2.84;
  return Y+2.94+1.86*Math.sqrt(1-u*u/4);
}
export function fortMantleMerlon(x,z,y,r){
  if(y==null||y<WT-.3||y>WT+2.36||abs(x-F.x)>17||abs(z-F.z)>17)return false;
  return teeth.some(b=>y<b.y1-.008&&inside(b,x,z,Math.min(.29,r)));
}
export function fortWestSillY(z){
  return caps.find(b=>b.a===-PI/2&&abs(z-b.z)<=b.hx)?.y1??WT;
}
// Local slab test, no render dependency. Use the same ray parameter as the
// tree, firing-range and tower tests (it can be horizontal or normalized).
export function fortHit(o,d,min,max,pad=0){
  const [x,y,z]=o,[dx,dy,dz]=d;
  if(Math.min(x,x+dx*max)>X1+4||Math.max(x,x+dx*max)<X0-4||
     Math.min(z,z+dz*max)>Z1+4||Math.max(z,z+dz*max)<Z0-4||
     Math.min(y,y+dy*max)>WT+3||Math.max(y,y+dy*max)<base)return null;
  let best=max;
  for(const b of solids){
    const u=x-b.x,v=z-b.z;
    let start=min,end=best;
    for(let j=0;j<3;j++){
      const m=j===0?u*b.c-v*b.s:j===1?y-(b.y0+b.y1)*.5:u*b.s+v*b.c;
      const n=j===0?dx*b.c-dz*b.s:j===1?dy:dx*b.s+dz*b.c;
      const h=(j===0?b.hx:j===1?(b.y1-b.y0)*.5:b.hz)+pad;
      if(abs(n)<1e-9){if(abs(m)>h){end=-1;break;}continue;}
      const t=-m/n,r=h/abs(n);
      start=Math.max(start,t-r);end=Math.min(end,t+r);
      if(end<start)break;
    }
    if(start<=end)best=start;
  }
  return best<max?best:null;
}
export function fortCameraFraction(x,y,z,bx,by,bz){
  if(abs(x-F.x)>22||abs(z-F.z)>22||y<base||y>WT+6)return 1;
  const f=fortHit([x,y,z],[bx-x,by-y,bz-z],.001,1,.075);
  return f==null?1:Math.max(.025,f-.012);
}

// Begin the uphill flight at the end of hillRound.CASTLE. The old 0.4 m
// overlap put a raised tread across the side entrance from the Coliseum.
const LEG1 = { x: -434, z0: COLISEUM_ON ? -63.6 : -72, z1: -46.5, hw: 2.0, y1: 31 }, LAND = { x: -434, z: -44, hw: 2.5 }, LEG2 = { z: -44, x0: -431.5, x1: X0 + 2.5, hw: F.gateHW }; // runs on through the gate arch onto the yard (covers the cut edge)
let P1 = [], P2 = [], Y20 = 20, approach;
const stepProf = (H, ax, az, bx, bz, y0, y1, n) => { const p = []; for (let k = 0; k < n; k++) { const u = (k + 0.5) / n; p.push(Math.max(y0 + (y1 - y0) * (k + 1) / n, H(ax + (bx - ax) * u, az + (bz - az) * u) + 0.04)); }
  for (let k = 1; k < n; k++) p[k] = Math.max(p[k], p[k - 1]); return p; };
// [hilltop] BANKSY 10:11 PM "Flag must be the PUMPFUN PIRATES flag": the project's Jolly Roger (assets/skull_transparent.png on black, the
// same art as the ships' flags), one shared material; a plain black cloth until the image loads (and in node tests)
let PFP_FLAG = null;
export function pfpFlagMaterial() { if (PFP_FLAG) return PFP_FLAG;
  PFP_FLAG = new THREE.MeshBasicMaterial({ color: 0x111111, side: THREE.DoubleSide }); PFP_FLAG.userData.shared = true;
  if (typeof document !== 'undefined' && typeof Image !== 'undefined') { const img = new Image(); img.onload = () => { const c = document.createElement('canvas'); c.width = 512; c.height = 340; const g = c.getContext('2d');
    g.fillStyle = '#0b0b0b'; g.fillRect(0, 0, 512, 340); const sc = Math.min(512 * 0.8 / img.width, 340 * 0.8 / img.height), w = img.width * sc, hh = img.height * sc; g.drawImage(img, (512 - w) / 2, (340 - hh) / 2, w, hh);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; PFP_FLAG.map = t; PFP_FLAG.color.set(0xffffff); PFP_FLAG.needsUpdate = true; }; img.src = 'assets/skull_transparent.png'; }
  return PFP_FLAG; }

// [castle-flag-daily] holder claim day = America/Indiana/Indianapolis (matches pvp_holder_claim / pvpSave.indyDay)
export const indyDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Indiana/Indianapolis' }).format(new Date());
export function untilIndyMidnight(now = Date.now()) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Indiana/Indianapolis', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).formatToParts(new Date(now));
  const g = (t) => +parts.find(p => p.type === t).value;
  let h = g('hour'); if (h === 24) h = 0; // some engines report 24:00
  const leftMin = Math.max(0, (23 - h) * 60 + (59 - g('minute')));
  const hh = Math.floor(leftMin / 60), mm = leftMin % 60;
  return hh > 0 ? `${hh}h ${mm}m` : `${mm}m`;
}
export function markFortFlagRaised() { store.upd(o => { o.fortFlag = indyDay(); }); }
export function fortFlagIsUp() { return store.get().fortFlag === indyDay() || store.get().fortFlag === today(); }
// The middle range has its own cheaper stonework, including the same
// firing gaps and stair silhouette. It never allocates the close-up kit.
function gateVault(segments){
  const vault=new THREE.Shape();
  vault.moveTo(-2,WT);
  for(let i=0;i<=segments;i++){
    const a=PI*i/segments;
    vault.lineTo(-2*cos(a),Y+2.94+1.86*sin(a));
  }
  vault.lineTo(2,WT);vault.closePath();
  return new THREE.ExtrudeGeometry(vault,{depth:4.46,bevelEnabled:false});
}
function buildFortMiddle(MATS,OUT,low){
  const k=new Kit(),group=new THREE.Group(),plates=[];
  group.name='fort_middle';
  const add=(g,c,m,tag=21)=>k.add(g,c,{m,mat:tag,outline:false});
  const B=(x,y,z,w,h,d,c,a=0,pitch=0)=>add(box(w,h,d),c,M(x,y,z,a,pitch));
  const brand=(x,y,z,w,a)=>{
    const g=new THREE.PlaneGeometry(w,w*340/512);g.applyMatrix4(M(x,y,z,a));plates.push(g);
  };
  for(const b of solids){
    if(!['wall','tooth','lip','screen','jamb','sill','lintel','chamber','landing','return'].includes(b.kind))continue;
    const {x,z,w,d,y0,y1,a}=b;
    B(x,(y0+y1)/2,z,w,y1-y0,d,b.kind==='tooth'?0xc1b299:stone,a);
  }
  B(F.x,Y-.09,F.z,17.8,.2,17.8,0x9b917f);
  for(const d of stairs){
    const len=Math.hypot(WT-Y,2*d.hl);
    B(d.x,(WT+Y)/2-.18,d.z,2*d.hw,.38,len,light,PI/2,-Math.atan2(WT-Y,2*d.hl));
  }
  for(const t of towers){
    const {x,z,az,s}=t,h=WT-base;
    add(cyl(3.55,3.99,h,low?12:18),stone,M(x,base+h/2,z));
    add(cyl(3.75,3.59,.95,low?12:18),light,M(x,WT-.46,z));
    const forward=(r,y)=>[x+r*sin(az),y,z+r*cos(az)];
    B(...forward(3.76,WT-4.22),2.52,5.18,.09,black,az);
    brand(...forward(3.84,WT-3.68),2.12,az);
    B(x+3.29*s,WT+4.34,z,.119,4.1,.119,oak);
    brand(x+3.29*s+.68,WT+5.44,z+1.055,2.54,-1);
  }
  for(const a of turns){
    const [x,z]=place(a,0,a===-PI/2?13.4:13.04);
    B(x,WT-.45,z,19.3,.69,.33,light,a);
  }
  for(const g of FORT_BATTERY){
    // One simple carriage and barrel. Both hide on the frame the real
    // moving batches appear, including when a near build needed extra frames.
    B(g.x,WT+.45,g.z,1.24,.9,1.6,oak,g.rest);
    add(cyl(.20,.26,3.13,6),iron,M(g.x+1.02*sin(g.rest),WT+1.2,g.z+1.02*cos(g.rest),g.rest,PI/2),30);
  }
  add(gateVault(10),stone,M(F.x-8.9,0,F.z,-PI/2));
  for(let i=0;i<9;i++){
    const a=PI*(i+.5)/9;
    B(X0-.54,Y+2.94+2.09*sin(a),F.z+2.22*cos(a),.37,.51,.79,light,0,PI/2-a);
  }
  for(const s of sides){
    B(X0-.49,Y+4.74,F.z+s*3.64,.17,3.44,1.85,black);
    brand(X0-.61,Y+4.88,F.z+s*3.64,1.58,-PI/2);
    B(X0-.52,Y+1.55,F.z+s*2.26,.35,3.43,.55,light);
  }
  brand(X0-.65,Y+6.1,F.z,2.46,-PI/2);
  B(MAST.x,Y+6.5,MAST.z,.24,13,.24,oak);
  if(fortFlagIsUp())brand(MAST.x+1.46,Y+11.5,MAST.z,2.81,0);
  buildCastleSilhouette(k,LEG1,LAND,LEG2,Y20,X0,Y);
  const logo=new THREE.Mesh(mergeGeometries(plates),pfpFlagMaterial());
  logo.name='fort_middle_colours';plates.forEach(g=>g.dispose());
  group.add(k.build(MATS,OUT),logo);
  dressDistrict(group,low,'fort');
  return group;
}
function compactStair(k){
  function run(x,z,a,len,y0,y1,w){
    const g=box(w,8,len).applyMatrix4(new THREE.Matrix4().makeShear(0,0,0,0,0,(y1-y0)/len));
    k.add(g,light,{m:M(x,(y0+y1)/2-4,z,a),mat:21,outline:false});
  }
  run(LEG1.x,(LEG1.z0+LEG1.z1)/2,0,LEG1.z1-LEG1.z0,Y20,31,4.5);
  run(LAND.x,LAND.z,0,5,31,31,5.2);
  run((LEG2.x0+X0)/2,LEG2.z,PI/2,X0-LEG2.x0,31,Y,4.5);
}
export function buildFortFar({MATS,OUT,low=false}){
  const far=new THREE.Group(),k=new Kit();
  far.name='area_fort_far';
  const prism=(g,c,m,faces)=>{
    if(faces)g.setIndex(faces.flatMap(i=>Array.from({length:6},(_,j)=>g.index.getX(i*6+j))));
    k.add(g,c,{m,mat:21,outline:false});
  };
  for(let j=0;j<4;j++){
    const a=turns[j],spans=j?[[0,26,base]]:[[-7.5,11,base],[7.5,11,base],[0,4,Y+4.12]];
    for(const [u,w,l] of spans){
      const [x,z]=place(a,u,10.95),h=WT+.95-l;
      prism(box(w,h,4.1),0xb0a393,M(x,l+h/2,z,a),l>Y?[2,3,4,5]:[2,4,5]);
    }
    for(const u of [-6,0,6]){
      const [x,z]=place(a,u,13.36);
      prism(box(.44,.44,2.62),iron,M(x,WT+1.2,z,a),[0,1,2,4]);
    }
  }
  for(const t of towers){
    const h=WT+2.31-base,g=cyl(3.67,4.08,h,8);
    g.setIndex(Array.from(g.index.array).slice(0,72));
    prism(g,0xa79b88,M(t.x,base+h/2,t.z));
    prism(box(.13,4.02,.13),oak,M(t.x+t.s*3.29,WT+4.32,t.z),[0,1,4,5]);
    prism(box(2.54,1.68,.04),black,M(t.x+t.s*3.29+.68,WT+5.44,t.z+1.055,-1),[4,5]);
  }
  prism(box(.26,13,.26),oak,M(MAST.x,Y+6.5,MAST.z),[0,1,4,5]);
  compactStair(k);
  const sky=k.build(MATS,OUT);sky.name='fort_horizon';far.add(sky);
  let mid;
  // Use distance to the same footprint as the full area, with a 22 m
  // return band to prevent flicker as ships bob at the changeover.
  far.selectRange=(distance)=>{
    const useMiddle=distance<(low?340:490)+(mid?.visible?22:0);
    if(useMiddle&&!mid){mid=buildFortMiddle(MATS,OUT,low);far.add(mid);}
    sky.visible=!useMiddle;
    if(mid)mid.visible=useMiddle;
  };
  return far;
}

const A={ashlar:21,trim:22,cobble:25,wood:26,iron:30,cloth:32};
const art=(k,g,c,m,mat)=>k.add(g,c,{m,mat,outline:false});
const FOOT_STONE=0x8a8072,SALT_EDGE=0xe1d2b7,stone=0xb3a99a,light=0xd1c2aa,
      slate=0x605e5a,iron=0x292725,brass=0xc38942,glint=0xedc579,oak=0x78482c,
      pitch=0x241f1b,black=0x121316,red=0x802b22,patina=0x41645e;
function rockTint(p,i){
  const w=hash(i*.37,3);
  return p.y<-.12?0x8c8171:w>.96?0xbaaf9d:stone;
}
function* stonework(k,near,low){
  const hi=!low, n=low?24:40;
  const B=(x,y,z,w,h,d,c=stone,a=0,m=A.ashlar,rx=0,rz=0)=>art(k,box(w,h,d),c,M(x,y,z,a,rx,rz),m);
  const R=(x,y,z,top,bottom,h,c,s=n,a=0,m=A.trim,rx=0,rz=0)=>art(k,cyl(top,bottom,h,s),c,M(x,y,z,a,rx,rz),m);
  const bevel=(x,y,z,w,h,d,c,a=0,f=.038)=>art(k,walkSlab(w,h,d,0,hi?f:0),c,M(x,y,z,a),A.trim);
  const fixtures=[];
  // Each crest uses the ship's skull texture. The four standards and the
  // keystone are joined into one mesh, independent of the daily live flag.
  function crest(x,y,z,w,a,fold=false){
    const g=new THREE.PlaneGeometry(w,w*340/512,fold?12:1,fold?5:1),p=g.attributes.position;
    if(fold)for(let i=0;i<p.count;i++){
      const u=p.getX(i),v=p.getY(i);
      p.setZ(i,.049*sin(u*6.6+v*.42)+.033*cos(u*4.1-v*.34));
    }
    g.applyMatrix4(M(x,y,z,a));fixtures.push(g);
  }
  const band=(a,u,v,y,w,h,d,c,m=A.trim)=>{const [x,z]=place(a,u,v);B(x,y,z,w,h,d,c,a,m);};
  function lantern(x,y,z){
    R(x,y,z,.123,.13,.41,0xffcf75,6,0,0);
    for(const s of sides)R(x,y+s*.226,z,.16,.16,.066,iron,8,0,A.iron);
    R(x,y+.327,z,.045,.19,.14,patina,8,0,A.iron);
    if(hi)for(const u of sides)for(const v of sides)B(x+.086*u,y,z+.086*v,.023,.43,.023,iron,0,A.iron);
  }
  function crate(b){
    const {x,z,w,d,y1}=b,h=y1-Y;
    if(hi){
      // Dress only the original central crate body. The producer's recessed
      // plank palette is used on its actual six faces. Keep this one editor
      // slot, identical extents and origin, and every old corner, rail,
      // strap and brace slot below (do not replace them with merged IDs).
      const p=[],col=[],indices=[],W=w-.052,H=h-.038,D=d-.052;
      const palette=[0xaa7040,0x895032,0xb5804b,0x915b34,0x9c683d,0x805333,0xa96b3d,0x9c5c32,0xb7794a];
      const rand=i=>{const u=sin(i*23.293+87.32)*5271.71;return u-Math.floor(u)};
      const key=Math.floor(rand(x*.661+z*2.13)*773);
      const quad=(ink,points,shade=1)=>{
        const i=p.length/3,c=new THREE.Color(ink).multiplyScalar(shade);
        for(const v of points){p.push(...v);col.push(c.r,c.g,c.b);}
        indices.push(i,i+1,i+2,i,i+2,i+3);
      };
      const boards=(point,L,span,N,seed)=>{
        const l=-span/2,r=span/2,step=span/N,gap=.0036;
        const tile=(a,b,ink,shade)=>quad(ink,[point(-L/2,a),point(L/2,a),point(L/2,b),point(-L/2,b)],shade);
        for(let j=0;j<N;j++){
          const a=l+j*step,b=j===N-1?r:a+step;
          const index=key+seed+j,t=end=>rand(index+end);
          tile(a,j===N-1?b:b-gap,palette[index%palette.length],.82+.23*t(0));
          if(j<N-1)tile(b-gap,b,0x332215,1);
        }
      };
      const n=Math.min(9,Math.max(4,Math.round(H/.227)));
      for(const s of sides){
        boards((u,v)=>[u*s,v,s*D/2],W,H,n,s>0?1:3);
        boards((u,v)=>[s*W/2,v,-u*s],D,H,n,s>0?5:7);
      }
      boards((u,v)=>[u,H/2,-v],W,D,6,11);
      quad(0x473426,[[-W/2,-H/2,-D/2],[W/2,-H/2,-D/2],[W/2,-H/2,D/2],[-W/2,-H/2,D/2]]);
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
      g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
      g.setIndex(indices);g.computeVertexNormals();
      k.add(g,0xffffff,{m:M(x,Y+h*.5,z),mat:A.wood,outline:false,keepPaint:true});
    }else B(x,Y+h*.5,z,w-.052,h-.038,d-.052,oak,0,A.wood);
    for(const s of sides){
      for(const v of sides){
        B(x+s*(w/2-.065),Y+h/2,z+v*(d/2-.06),.137,h,.128,0x55351f,0,A.wood);
        B(x,Y+h/2+s*(h/2-.07),z+v*(d/2-.036),w,.132,.094,0x996236,0,A.wood);
        if(hi)B(x+s*(w/2-.024),Y+h/2+v*(h/2-.2),z,.052,.091,d+.024,iron,0,A.iron);
      }
      B(x+s*(w/2-.017),Y+h/2,z,.055,.112,Math.hypot(h-.26,d-.17),0xa57545,0,A.wood,-s*Math.atan2(h-.26,d-.17));
    }
  }
  // Load-bearing volumes, broken at all the same openings as collision.
  for(const b of solids){
    const {x,z,w,d,y0:l,y1:t,kind,a}=b,h=t-l;
    if(kind==='crate'){crate(b);continue;}
    if(['tripod','gun','vault','drum','mast','table'].includes(kind))continue;
    if(['lip','tooth','return','screen','sill','cheek'].includes(kind)){
      const cap=kind==='cheek'?.105:kind==='tooth'?.195:.14;
      B(x,(l+t-cap)/2,z,w-.007,h-cap,d,kind==='cheek'?FOOT_STONE:stone,a);
      bevel(x,t-cap/2,z,w+(kind==='cheek'?-.002:.044),cap,d+.072,light,a,.026);
      if(hi&&h>1.7&&kind!=='cheek'){
        B(x,t-cap-.066,z,w+.021,.096,d+.035,FOOT_STONE,a,A.trim);
        B(x,l+.211,z,w+.028,.422,d+.034,0x827970,a);
      }
    }else if(kind==='step'){
      B(x,(Y+t-.105)/2,z,w,h-.105,d,FOOT_STONE);
      bevel(x,t-.0525,z,w+.013,.105,d,light,0,.012);
    }else{
      B(x,(l+t)/2,z,w,h,d,kind==='lintel'?light:rockTint,a);
    }
  }
  yield;
  // Deep string courses and corbels. Drip edges project over the wall;
  // the spans either side of the portal stop clear of its two gun loops.
  for(const a of turns){
    const west=a===turns[0];
    const lengths=west?[[-7.27,3.71],[7.27,3.71]]:[[0,19.22]];
    for(const [u,w] of lengths){
      for(const [y,h,d,c] of [[-1.5,3.7,.25,FOOT_STONE],[.47,.26,.38,light],[.7,.14,.26,slate]]){
        band(a,u,13.018,Y+y,w,h,d,c);
      }
      for(const s of west?[0]:[-1,1]){
        const t=u+s*5.22;
        band(a,t,13.15,Y+2.89,1.07,6.37,.47,0x9c9180,A.ashlar);
        band(a,t,13.28,Y+.11,1.42,2.6,.65,FOOT_STONE);
        for(const h of [1.38,5.7])band(a,t,13.23,Y+h,1.47,.25,.59,light);
        if(hi)for(let j=0;j<8;j++)band(a,t,13.376,Y+1.69+j*.511,1.1+(j%2)*.078,.494,.097,j%3?0xc1b39d:light);
      }
    }
    for(const [y,h,d,c] of [[-1.13,.19,.34,FOOT_STONE],[-.93,.22,.47,light],[-.38,.12,.45,slate],[-.17,.27,.56,SALT_EDGE]]){
      band(a,0,west?13.38:13.03,WT+y,19.56,h,d,c);
    }
    for(let j=-8;j<=8;j++){
      if(west&&abs(j)<2)continue;
      band(a,j*1.08,west?13.44:13.09,WT-.635,.44,.54,.47,0xb5a792);
      if(hi)band(a,j*1.08,west?13.44:13.09,WT-.462,.54,.145,.58,light);
    }
    // The gun run has a clear rear lane. Recesses and brass run-out
    // marks sit below the wheels and are never used as interaction pads.
    for(const u of [-6,0,6]){
      for(const s of sides){
        band(a,u+.925*s,11.97,WT+.014,.12,.028,1.98,slate);
        if(hi)for(const r of [11.1,11.87,12.75])band(a,u+.925*s,r,WT+.033,.13,.02,.071,brass,A.iron);
      }
      band(a,u,10.99,WT+.014,1.89,.027,.103,FOOT_STONE);
    }
    for(const s of sides)band(a,0,10.84+s*1.76,WT+.011,17.82,.022,.30,light);
    if(!west)for(const s of sides){
      band(a,s*3.75,13.06,Y+3.76,.35,1.65,.145,black);
      for(const u of sides)band(a,s*3.75+u*.27,13.10,Y+3.76,.21,1.68,.21,light);
      for(const v of sides)band(a,s*3.75,13.13,Y+3.76+v*.92,.97,.19,.32,light);
    }
    yield;
  }

  // Each corner is a battered drum with a belted stone plinth, continuous
  // machicolation collar and cut coping, open to both adjoining curtains.
  for(const t of towers){
    const {x,z,az}=t;
    R(x,(base+WT-.46)/2,z,3.48,3.92,WT-.46-base,rockTint,n,0,A.ashlar);
    for(const [y,r,q,h,c] of [[Y-.52,3.86,4.05,1.72,FOOT_STONE],[Y+.418,3.77,3.94,.23,light],
      [Y+.67,3.72,3.74,.18,slate],[WT-1.46,3.64,3.56,.23,light],[WT-.65,3.72,3.61,.27,FOOT_STONE],
      [WT-.404,3.79,3.72,.222,light],[WT-.226,3.73,3.7,.137,slate],[WT-.069,3.66,3.79,.18,SALT_EDGE]])
      R(x,y,z,r,q,h,c);
    const mount=(u,r,y,w,h,d,c,tag=A.trim)=>B(x+u*cos(az)+r*sin(az),y,z-u*sin(az)+r*cos(az),w,h,d,c,az,tag);
    for(let i=-9;i<=9;i++){
      const a=az+i*PI/12,p=(r,y,w,h,d,c)=>B(x+r*sin(a),y,z+r*cos(a),w,h,d,c,a);
      p(3.535,WT-1.06,.45,.68,.38,0xb3a58c);
      if(hi)p(3.57,WT-.84,.53,.18,.47,light);
      if(abs(i)===4||abs(i)===8){
        p(3.617,Y+2.73,.27,1.42,.13,0x201f1c);
        for(const h of [1.925,3.54])p(3.61,Y+h,.73,.196,.24,light);
        if(hi)for(const s of sides)B(x+3.6*sin(a)+.232*s*cos(a),Y+2.73,z+3.6*cos(a)-.232*s*sin(a),.19,1.51,.175,light,a,A.trim);
      }
    }
    // Black standards edged with claret and brass. Their tails hang free
    // below the skull panel, well beneath the optics and cable.
    mount(0,3.84,WT-1.61,3.13,.115,.128,brass,A.iron);
    mount(0,3.74,WT-4.19,2.52,5.05,.068,black,A.cloth);
    for(const s of sides){
      mount(1.18*s,3.79,WT-4.22,.143,5.05,.028,red,A.cloth);
      mount(1.064*s,3.81,WT-4.22,.051,5.05,.028,glint,A.iron);
      mount(1.379*s,3.67,WT-1.61,.15,.25,.52,iron,A.iron);
    }
    for(let i=-4;i<=4;i++){
      const h=.73-.14*abs(i);
      mount(i*.278,3.74,WT-6.71-h/2,.278,h,.068,black,A.cloth);
    }
    crest(x+3.873*sin(az),WT-3.68,z+3.873*cos(az),2.12,az,true);
    // A folded standard on the outer merlon leaves the diagonal open.
    const pole=x+3.29*t.s;
    R(pole,WT+4.32,z,.045,.088,4.17,oak,8,0,A.wood);
    for(const h of [2.49,4.56,6.34])R(pole,WT+h,z,.11,.11,.114,brass,8,0,A.iron);
    R(pole,WT+6.59,z,.008,.122,.42,glint,6,0,A.iron);
    const cloth=new THREE.PlaneGeometry(2.58,1.71,low?6:14,low?2:5);
    const pts=cloth.attributes.position;
    for(let j=0;j<pts.count;j++){
      const u=pts.getX(j)+1.29,v=pts.getY(j);
      pts.setXYZ(j,u,v-.095*u+.059*sin(u*4.21),(.12*sin(u*4.12+v*.48)+.065*sin(u*7.4+v*.7))*Math.min(u,1));
    }
    cloth.applyMatrix4(M(pole,WT+5.54,z,-1));fixtures.push(cloth);
    if(!t.zip){
      for(const s of sides){
        const a=az+s*5*PI/12;
        lantern(x+3.29*sin(a),WT+2.64,z+3.29*cos(a));
      }
    }
    yield;
  }

  // The arch is solid all the way through the passage. Extrude a curved
  // soffit instead of stretching square lintels across the upper reveal.
  const arch=gateVault(24);
  art(k,arch,0x978a78,M(F.x-8.9,0,F.z,-PI/2),A.ashlar);
  function archRing(x,deep,ax,ay,h,rise,trim,count){
    for(let i=0;i<count;i++){
      const a=(i+.016)*PI/count,b=(i+.984)*PI/count;
      const key=i===(count-1)/2;
      const p=(a,t)=>[(ax+t)*cos(a),h+(ay+t)*sin(a)];
      const f=trim+(key?.049:0),q=new THREE.Shape();
      q.moveTo(...p(a,0));q.lineTo(...p(a,f));q.lineTo(...p(b,f));q.lineTo(...p(b,0));q.closePath();
      const g=new THREE.ExtrudeGeometry(q,{depth:deep+(key?.12:0),bevelEnabled:hi,bevelSegments:1,bevelThickness:.015,bevelSize:.012});
      art(k,g,key?SALT_EDGE:i%3?light:0xb8a78e,M(x,rise,F.z,-PI/2),A.trim);
    }
  }
  archRing(X0-.318,.412,2,1.86,2.94,Y,.52,17);
  archRing(F.x-8.74,.22,2.025,1.89,2.94,Y,.33,13);
  for(const s of sides){
    for(let i=0;i<8;i++){
      B(X0-.54,Y-1.062+i*.539,F.z+s*2.27,.39,.526,.53+(i%2)*.047,i%3?light:0xb9ac98,0,A.trim);
    }
    B(X0-.55,Y+2.93,F.z+s*2.26,.62,.228,.73,SALT_EDGE,0,A.trim);
    // Buttressed flanks with an open gun loop and a sheltered rear exit.
    B(X0-.18,Y+2.98,F.z+s*5.16,.94,7.06,.70,0x988973);
    for(const y of [.44,2.56,5.96])B(X0-.33,Y+y,F.z+s*5.16,1,.24,.93,light,0,A.trim);
    for(const y of [.76,2.32])B(X0-.43,Y+y,F.z+s*3.59,.26,.15,2.06,SALT_EDGE,0,A.trim);
    for(const v of sides)B(X0-.42,Y+1.54,F.z+s*3.59+.991*v,.216,1.54,.21,light,0,A.trim);
    B(X0-.413,Y+4.74,F.z+s*3.64,.15,3.44,1.84,black,0,A.cloth);
    for(const v of sides)B(X0-.5,Y+4.74,F.z+s*3.64+.84*v,.057,3.44,.058,brass,0,A.iron);
    for(const v of sides)B(X0-.515,Y+4.74,F.z+s*3.64+.761*v,.031,3.4,.09,red,0,A.cloth);
    B(X0-.51,Y+6.45,F.z+s*3.64,.19,.15,2.21,brass,0,A.iron);
    crest(X0-.52,Y+4.88,F.z+s*3.64,1.58,-PI/2);
    B(X0-.89,Y+2.46,F.z+s*2.28,.67,.09,.083,iron,0,A.iron);
    lantern(X0-1.12,Y+2.77,F.z+s*2.28);
    lantern(F.x-8.71,Y+2.54,F.z+s*4.91);
    for(const v of sides)B(F.x-10.88,Y+3.06,F.z+s*3.61+v*1.037,3.72,.22,.17,oak,0,A.wood);
  }
  // Raised iron teeth above the open walkway.
  for(let i=-6;i<=6;i++){
    const z=F.z+.279*i,h=.7+.72*cos(i*.213);
    B(X0+.19,Y+3.12+h/2,z,.101,h,.083,iron,0,A.iron);
    R(X0+.19,Y+2.981,z,.093,.003,.281,iron,4,0,A.iron);
    if(hi)R(X0+.19,Y+3.4,z,.072,.072,.062,brass,6,0,A.iron);
  }
  B(X0+.19,Y+3.38,F.z,.139,.114,3.97,iron,0,A.iron);
  for(const x of [X0-.56,F.x-8.78]){
    const a=x<X0?-PI/2:PI/2,f=sin(a);
    B(x,Y+6.144,F.z,.313,1.51,2.54,pitch,0,A.wood);
    for(const s of sides){
      B(x+.173*f,Y+6.144+s*.757,F.z,.14,.095,2.71,brass,0,A.iron);
      B(x+.173*f,Y+6.144,F.z+s*1.255,.14,1.55,.104,brass,0,A.iron);
    }
    crest(x+.24*f,Y+6.144,F.z,2.18,a);
  }
  yield;
  // Broad open flagstone court. The wheel inlay is flush with the paving.
  B(F.x,Y-.098,F.z,17.8,.22,17.8,0xafa28d,0,A.cobble);
  // Flat transition between the end of the approach and the yard.
  B(F.x-9.71,Y-.055,F.z,1.62,.145,4.04,0xb1a490,0,A.cobble);
  for(const s of sides){
    B(F.x,Y+.017,F.z+s*5.76,17.8,.021,.32,light,0,A.trim);
    B(F.x+s*8.45,Y+.017,F.z,.33,.021,11.18,light,0,A.trim);
    B(X0+1.24,Y-.04,F.z+s*3.65,4.25,.12,3.21,0x958a75,0,A.cobble);
    // Stone supports below the wall deck, and striped stair nosings.
    for(let i=0;i<7;i++){
      const x=F.x-7.62+i*2.54,z=F.z+s*8.855;
      B(x,Y+4,z,.6,7.96,.15,0x9c9080);
      B(x,Y+7.51,z,.81,.44,.273,light,0,A.trim);
    }
    for(const r of [0,1,2,3]){
      const x=F.x+8.82,z=F.z+s*(.68+2.5*r);
      B(x,Y+4,z,.183,7.96,.57,0x938976);
      B(x,Y+7.49,z,.34,.41,.85,light,0,A.trim);
    }
  }
  for(const a of turns){
    if(a!==-PI/2){
      band(a,0,8.83,WT-.17,17.6,.31,.43,light);
      band(a,0,8.809,WT-.42,17.58,.194,.21,slate);
    }
  }
  const ring=(r,w,y,c)=>art(k,new THREE.RingGeometry(r-w,r,low?32:64),c,M(F.x,y,F.z,0,-PI/2),A.trim);
  ring(3.61,.39,Y+.024,slate);ring(3.52,.043,Y+.029,glint);
  ring(3.26,.061,Y+.029,brass);ring(2.15,.041,Y+.026,FOOT_STONE);
  for(let i=0;i<16;i++){
    const a=i*PI/8,r=i%2===0?(i%4===0?3.19:2.74):1.87;
    const tri=(v,c)=>{
      const p=new THREE.BufferGeometry(),q=[[0,0],[.29*v,.78],[0,r]];
      if(v<0)q.reverse();
      p.setAttribute('position',new THREE.Float32BufferAttribute(q.flatMap(([u,z])=>[u,0,-z]),3));p.computeVertexNormals();
      art(k,p,c,M(F.x,Y+.034,F.z,a),A.trim);
    };
    tri(-1,0x37474a);tri(1,0xe0c08d);
  }
  R(F.x,Y+.036,F.z,.33,.33,.012,brass,16);
  // Working chart table and the daily flag stay out of the sightline.
  B(CHART.x,Y+.97,CHART.z,1.25,.17,2.24,oak,0,A.wood);
  for(const s of sides)for(const v of sides)
    B(CHART.x+s*.475,Y+.46,CHART.z+v*.89,.14,.92,.14,pitch,0,A.wood);
  B(CHART.x,Y+1.064,CHART.z,.96,.018,1.56,0xffdfa5,.07,A.cloth);
  for(let i=0;i<7;i++)R(CHART.x+.26*sin(i*2),Y+1.079,CHART.z+.535*cos(i*1.1),.051+i*.012,.066,.011,patina,6);
  for(const s of sides)R(CHART.x,Y+1.111,CHART.z+.747*s,.058,.058,1,light,7,0,A.cloth,0,PI/2);
  R(MAST.x,Y+.25,MAST.z,.39,.54,.47,slate,10);
  for(const u of [.56,1.75,8.91,12.73])R(MAST.x,Y+u,MAST.z,.194,.194,.143,brass,10,0,A.iron);
  for(const q of FORT_OPTICS){
    k.at(M(q.x,WT,q.z,q.scopeYaw-PI),()=>{
      for(const a of [0,2*PI/3,4*PI/3]){
        R(.289*sin(a),.659,.289*cos(a),.047,.079,1.35,oak,7,a,A.wood,-.34);
        R(.497*sin(a),.08,.497*cos(a),.077,.087,.14,brass,7,a,A.iron,-.34);
      }
      R(0,1.30,0,.175,.21,.17,iron,10,0,A.iron);
      R(0,1.446,0,.074,.081,.25,brass,8,0,A.iron);
      const lens=(u,w,r,t,c)=>R(0,q.scopeEye+(.95-u)*Math.tan(q.scopePitch),-u,r,t,w,c,low?10:16,0,A.iron,PI/2-q.scopePitch);
      lens(.309,1.22,.143,.087,brass);lens(-.413,.275,.088,.069,iron);
      for(const u of [-.51,-.26,.13,.51,.77,.95])lens(u,u===.95?.12:.055,.132+.049*u,.132+.049*u,u===.95?brass:glint);
      lens(.516,.38,.138,.132,0x582d1a);lens(1.011,.012,.143,.143,0x203f49);
    });
  }
  const standards=mergeGeometries(fixtures);
  const flags=new THREE.Mesh(standards,pfpFlagMaterial());flags.name='fort_standards';
  near.add(flags);
  fixtures.forEach(g=>g.dispose());
  yield;
}

// Render-only rocky footing on the steep outer crown. Do not paint the yard or approach floor.
export function fortRidgeRock(x,z,h,slope) {
  if (h < 17.5 || h > 36.05 || slope < .28 || Math.abs(x-F.x)>31 || Math.abs(z-F.z)>26) return 0;
  const ring=Math.max(Math.abs(x-F.x),Math.abs(z-F.z)*1.12);
  return .81*sm(11.5,17,ring)*(1-sm(23,31,ring))*sm(17.5,26,h)*sm(.28,.70,slope);
}
export default {
  id: 'hilltop_fort', name: 'Hilltop Fort', rect: [-437, X1, -73, Z1],
  // The outer grid vertices behind the gate towers used to project
  // through the final steps. Lower only those shoulders of the hillside.
  terrain: { pads: [[X0, X1, Z0, Z1, F.y]], paths: [], cuts: [...(COLISEUM_ON ? [[-434,-77,20.1,-434,LEG1.z0,20.1,4],[-434,LEG1.z0,20.1,-434,-46.5,31,2.4],[-424,-48,35.12,-424,-40,35.12,.5]] : []), [LEG2.x0 - 1, LEG2.z, LEG1.y1, -427, LEG2.z, LEG1.y1 + (F.y - LEG1.y1) * 4.5 / (LEG2.x1 - LEG2.x0), LEG2.hw]] }, // leg 2 cut into the knoll: one even grade (0.45), no steep last metres
  register(h) {
    const { H } = h; Y20 = COLISEUM_ON ? 20.1 : H(LEG1.x, LEG1.z0);
    // the fort stair (2 legs + landing): treads of ~0.2 m
    const L1 = LEG1.z1 - LEG1.z0; P1 = stepProf(H, LEG1.x, LEG1.z0, LEG1.x, LEG1.z1, Y20, LEG1.y1, Math.ceil((LEG1.y1 - Y20) / 0.21));
    const firstFlight = { id: 'fort_stair_1', exactContact: true, treadApron: COLISEUM_ON?F.y:null, treadBevel: COLISEUM_ON&&!h.low, x: LEG1.x, z: (LEG1.z0 + LEG1.z1) / 2, hw: LEG1.hw, hl: L1 / 2, yaw: 0, y: P1[0], prof: P1, ya: Y20, yb: LEG1.y1 };
    h.addDeck(firstFlight);
    const turnDeck = { id: 'fort_landing', x: LAND.x, z: LAND.z, hw: LAND.hw, hl: LAND.hw, yaw: 0, y: LEG1.y1 };
    h.addDeck(turnDeck);
    const L2 = LEG2.x1 - LEG2.x0; P2 = stepProf(H, LEG2.x0, LEG2.z, LEG2.x1, LEG2.z, LEG1.y1, LEG1.y1 + (F.y - LEG1.y1) * (LEG2.x1 - LEG2.x0) / (X0 - LEG2.x0), Math.ceil((F.y - LEG1.y1) / 0.21 * (LEG2.x1 - LEG2.x0) / (X0 - LEG2.x0))).map(y => Math.min(y, F.y)); // reaches the yard level AT the gate line, flat through the arch
    const gateFlight = { id: 'fort_stair_2', exactContact: true, treadApron: COLISEUM_ON?F.y:null, treadBevel: COLISEUM_ON&&!h.low, x: (LEG2.x0 + LEG2.x1) / 2, z: LEG2.z, hw: LEG2.hw, hl: L2 / 2, yaw: Math.PI / 2, y: P2[0], prof: P2, ya: LEG1.y1, yb: F.y };
    h.addDeck(gateFlight);
    approach = [firstFlight, turnDeck, gateFlight];
    // stair parapets (colliders): leg 1 both sides, the landing's west + north edges, leg 2 both sides
    // Two treads per visible stone. Keep the same long editor boxes but
    // let a jumping body pass over each stone at its own elevation.
    const stairGuard=(profile,first,along)=>({
      walkTop:true,y0:-100,y1:profile.at(-1)+1,
      copingY(x,z){
        const index=first+2*Math.floor((along(x,z)*profile.length-first+.5)/2);
        return profile[Math.max(first,Math.min(profile.length-1,index))]+1;
      }
    });
    const firstGuard=stairGuard(P1,3,(_,z)=>(z-LEG1.z0)/L1);
    for(const side of [-1,1])h.addBox(LEG1.x+side*(LEG1.hw+.3),(LEG1.z0+3+LEG1.z1)/2,.5,L1-3,0,firstGuard);
    // The visible cheeks start at tread 3, ahead of the older continuous
    // guards. Cover only their missing lower sections with the real footprint
    // and height, leaving the open bottom approach and old collider IDs alone.
    { const d = L1 / P1.length;
      for (let i = 3; i < P1.length; i += 2) {
        const z = LEG1.z0 + (i + 0.5) * d;
        if (z - d - 0.025 >= LEG1.z0 + 3) break;
        for (const side of [-1,1]) h.addBox(LEG1.x + side * (LEG1.hw + 0.3), z, 0.5, 2 * d + 0.05, 0, { y0:P1[i], y1:P1[i] + 1,walkTop:true });
      }
    }
    const corner={y0:-100,y1:P1.at(-1)+1,walkTop:true};
    h.addBox(LAND.x - LAND.hw - 0.3, LAND.z, 0.5, LAND.hw * 2 + 0.6, 0,corner);
    h.addBox(LAND.x, LAND.z + LAND.hw + 0.3, LAND.hw * 2 + 0.6, 0.5, 0,corner);
    const gateGuard=stairGuard(P2,0,x=>(x-LEG2.x0)/L2);
    for (const s of [-1, 1]) h.addBox((LEG2.x0 + X0) / 2, LEG2.z + s * (LEG2.hw + 0.3), X0 - LEG2.x0, 0.5, 0,gateGuard);
    // The rampart above the gate and guard rooms is a suspended floor.
    // Restrict it to the high layer so the gunner above the arch still collides
    // with the gun and defenders below can walk through the same coordinates.
    for(let j=0;j<4;j++){
      const a=turns[j], [x,z]=place(a,0,10.95);
      h.addDeck({id:'fort_wall_'+bearings[j],x,z,yaw:a,hw:13,hl:2.05,y:WT,...(j?{}:{minLayer:WT-.62})});
    }
    h.addDeck({id:'fort_court',x:F.x,z:F.z,hw:8.9,hl:8.9,y:Y});
    for(const s of sides){
      h.addDeck({id:'fort_guard_'+s,x:F.x-11.13,z:F.z+s*3.7,hw:2.23,hl:1.7,y:Y});
      h.addDeck({id:'fort_landing_'+s,x:F.x+7.74,z:F.z+s*7.55,hw:1.16,hl:1.35,y:WT});
    }
    for(const d of stairs)h.addDeck({...d});
    for(const t of towers)h.addDeck({id:'fort_tower_'+t.s+t.t,x:t.x,z:t.z,r:3.6,y:WT});
    if(ZIP_ON){
      const a=ZIP_YAW,ox=sin(a),oz=cos(a);
      const {front,back,run,half,radius,post}=fortBalcony;
      const mid=radius+(front-back-run)/2;
      h.addDeck({id:'fort_zip_balc',x:X1+ox*mid,z:Z0+oz*mid,yaw:a,hw:half,hl:(front+back+run)/2,y:WT});
      for(const s of sides)h.addBox(X1+ox*3.45+s*oz*post,Z0+oz*3.45-s*ox*post,.22,2.50,a,{y0:WT,y1:WT+1.12});
    }
    for(const b of solids)if(b.body){
      // The body radius reaches the landing while feet are still on the
      // penultimate riser. Leave the last two rises to the step solver.
      const y1=b.kind==='landing'?b.y1-.41:b.y1;
      h.addBox(b.x,b.z,b.w,b.d,b.a,{y0:b.y0,y1,fortBody:true,
        walkTop:caps.includes(b)||ledges.includes(b)});
    }
    h.poi('fort','Hilltop Fort',F.x,F.z,{clear:22});
    h.poi('fort_stair','Fort stair',LEG1.x,(LEG1.z0+LEG1.z1)/2,{clear:6});
    h.INTERACT.push(
      {id:'fort_table',area:'hilltop_fort',x:CHART.x-1.15,z:CHART.z,r:1.55,label:'COURTYARD CHART'},
      {id: 'fort_flag',area:'hilltop_fort',x:MAST.x-1.1,z:MAST.z,r:1.98,label:'RAISE THE COLOURS'},
      ...FORT_OPTICS.map(q=>({...q}))
    );
  },

  buildFar: buildFortFar,
  farShowFloor: 780, retainBeyond: 24, // [harbor-skyline] keep this one very cheap proxy readable on Phone Auto
  // Keep direct spawns inside the fort synchronous. Normal approaches
  // build off-scene while the existing skyline stays visible.
  immediateRadius: 18,
  build(ctx) {
    const steps = this.buildSteps(ctx);
    let r;
    do { r = steps.next(); } while (!r.done);
    return r.value;
  },
  *buildSteps({ MATS, OUT, low, H, farPreview }) {
    const k = new Kit(), near = new THREE.Group(), far = farPreview || buildFortFar({ MATS, OUT, low }); near.name = 'area_fort';
    const Y = F.y;
    if (COLISEUM_ON && approach) {
      k.detail('fort_castle_ascent', () => buildCastleAscent(k, H, low, approach));
    } else {
      // stair legs: one masonry block per tread (top = the tread you stand on, down to the lowest ground under it) + parapets
      // One exposed top plane per tread. The masonry keys into the coping
      // below that plane; only the coping's top is at the registered y.
      // Keep the lip across the flight, never along it into an adjoining tread.
      const tread = (x,z,w,d,top,run='landing') => {
        const bodyTop=top-.079;
        const lo=Math.min(bodyTop-.04,H(x-w/2,z-d/2)-.6,H(x+w/2,z+d/2)-.6,H(x,z)-.6);
        art(k,box(w,bodyTop-lo,d),FOOT_STONE,M(x,(bodyTop+lo)/2,z),A.ashlar);
        // Through the arch the last steps share the flat y=36 yard pad.
        // Raise only that rendered coping, without moving the walking height.
        const capTop=run==='x' && top>=Y-1e-6 ? top+.025 : top;
        art(k,box(w+(run==='z'?.1:0),.12,d+(run==='x'?.1:0)),SALT_EDGE,M(x,capTop-.06,z),A.trim);
      };
      // The cheek stones abut at their seams instead of overlapping on the
      // same plane. Keep the existing small extension at each free end only.
      const cheekSpan = (center, d, i, first, n) => {
        const before = i === first ? .025 : 0, after = i + 2 >= n ? .025 : 0;
        return [center + (after-before) / 2, 2 * d + before + after];
      };
      { const L = LEG1.z1 - LEG1.z0, n = P1.length; for (let i = 0; i < n; i++) tread(LEG1.x, LEG1.z0 + (i + 0.5) * L / n, LEG1.hw * 2, L / n, P1[i], 'z');
        for (const s of [-1, 1]) for (let i = 3; i < n; i += 2) { const [z, span] = cheekSpan(LEG1.z0 + (i + 0.5) * L / n, L / n, i, 3, n), y = P1[i]; W(k, box(0.5, 1.0, span), 0xb3a186, M(LEG1.x + s * (LEG1.hw + 0.3), y + 0.5, z), i % 6 === 3); } }
      { const y = P1[P1.length - 1]; tread(LAND.x, LAND.z, LAND.hw * 2, LAND.hw * 2, y); W(k, box(0.5, 1.0, LAND.hw * 2 + 0.6), 0xb3a186, M(LAND.x - LAND.hw - 0.3, y + 0.5, LAND.z)); W(k, box(LAND.hw * 2 + 0.6, 1.0, 0.5), 0xb3a186, M(LAND.x, y + 0.5, LAND.z + LAND.hw + 0.3));
        // a lamp on the landing + a TO THE FORT fingerboard
        if(!COLISEUM_ON) { W(k, cyl(0.1, 0.13, 3.2, 6), C.IRON, M(LAND.x - LAND.hw - 0.3, y + 2.6, LAND.z + LAND.hw + 0.3)); W(k, box(0.5, 0.6, 0.5), 0xffd27a, M(LAND.x - LAND.hw - 0.3, y + 4.3, LAND.z + LAND.hw + 0.3), false); }
        W(k, cyl(0.08, 0.1, 2.4, 5), C.WOOD_D, M(LAND.x + 1.6, y + 1.2, LAND.z - 1.6)); W(k, box(1.6, 0.5, 0.08), C.WOOD, M(LAND.x + 2.3, y + 2.2, LAND.z - 1.6), false);
      }
      { const L = LEG2.x1 - LEG2.x0, n = P2.length; for (let i = 0; i < n; i++) tread(LEG2.x0 + (i + 0.5) * L / n, LEG2.z, L / n, LEG2.hw * 2, P2[i], 'x');
        for (const s of [-1, 1]) for (let i = 0; i < n; i += 2) { const [x, span] = cheekSpan(LEG2.x0 + (i + 0.5) * L / n, L / n, i, 0, n), y = P2[i]; W(k, box(span, 1.0, 0.5), 0xb3a186, M(x, y + 0.5, LEG2.z + s * (LEG2.hw + 0.3)), i % 6 === 0); } }
    }
    yield;
    yield* stonework(k,near,low);
    near.add(k.build(MATS, OUT));
    // the flag mast: the pirate flag goes up when you RAISE THE COLOURS (today, local)
    const mast = new Kit(); W(mast, cyl(0.14, 0.18, 13, 6), C.WOOD_D, M(MAST.x, Y + 6.5, MAST.z)); W(mast, ball(0.28, 6, 4), C.GOLD, M(MAST.x, Y + 13.2, MAST.z), false); near.add(mast.build(MATS, OUT));
    const flag = new THREE.Group(); { const fm = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 1.85), pfpFlagMaterial()); fm.position.set(1.45, 0, 0); fm.name = 'fort_pfp_flag'; flag.add(fm); }   // [hilltop] the Pumpfun Pirates flag
    flag.rotation.y=Math.PI; flag.name = 'fort_flag_live'; flag.userData.live = true; /* [flagfix] opt.js freezeStatic froze this group's matrix (v304), so the raise never showed */ flag.position.set(MAST.x, Y + 3.4, MAST.z); near.add(flag);
    const up = () => fortFlagIsUp(); let fy = up() ? 11.5 : 3.4, fyT = fy; flag.position.y = Y + fy;
    dressDistrict(near,low,'fort');
    return { near, far, flag, raise() { fyT = 11.5; }, lower() { fy = fyT = 3.4; flag.position.y = Y + fy; }, snapUp() { fy = fyT = 11.5; flag.position.y = Y + fy; }, tick(t) { if (fortFlagIsUp()) fyT = 11.5; /* [castle-flag-daily] claimed today → climb / stay up */ const dt = 1 / 60; if (Math.abs(fyT - fy) > 0.01) { fy += Math.sign(fyT - fy) * Math.min(Math.abs(fyT - fy), 3 * dt); flag.position.y = Y + fy; } flag.rotation.y = Math.PI + Math.sin(t * 1.3) * 0.15; } };
  },
  label(q) {
    if (q.id !== 'fort_flag') return null;
    if (!FLAG_DAILY) return fortFlagIsUp() ? 'THE COLOURS ARE FLYING' : 'RAISE THE COLOURS';
    // [castle-flag-daily] holder status comes from dock areaApi.holder() (set each frame / on interact)
    const h = (typeof globalThis !== 'undefined' && globalThis.__pfpFlagDailyHolder) || null;
    if (h && h.on && h.claimed) return `COME BACK TOMORROW · ${untilIndyMidnight()}`;
    if (h && h.on && !h.claimed) return `RAISE THE COLOURS · +${formatGoldAmount(HOLDER_DAILY_GOLD)} Booty`;
    return fortFlagIsUp() ? 'THE COLOURS ARE FLYING' : 'RAISE THE COLOURS';
  },
  activate(q, t, api, b) {
    if (q.id === 'fort_flag') {
      if (FLAG_DAILY) return flagDailyActivate(api, b);
      const first = !fortFlagIsUp(); store.upd(o => { o.fortFlag = indyDay(); o.fortFlags = (o.fortFlags || 0) + (first ? 1 : 0); }); b?.raise();
      return first ? `THE JOLLY ROGER FLIES OVER THE FORT!<br><small>raised ${store.get().fortFlags} day${store.get().fortFlags > 1 ? 's' : ''} · come back tomorrow</small>` : 'THE COLOURS ARE ALREADY FLYING<br><small>come back tomorrow</small>';
    }
    if (q.id === 'fort_table') { const m = api?.mapSpot?.() || null;
      return `THE COURTYARD CHART<br><small>${m ? 'your treasure map: X marks ' + m : 'an old chart of the island: the cove, the lagoon falls, the jungle temple…'}<br>"Held by the Brethren since the Siege of the Skull: the guns guard every wall, the stair faces the town."${AREA_GOLD_ON ? '' : ''}</small>`; }
    if (q.kind === 'spyglass') return null; // [v252] handled in dock/index.js interact() (local optical view)
    return null;
  },
};
export const _fortPending = PENDING;

// [castle-flag-daily] raise the mast + call the existing holder_claim (server unchanged). Returns a toast string or a Promise of one.
function flagDailyActivate(api, b) {
  const h = api?.holder?.() || (typeof globalThis !== 'undefined' && globalThis.__pfpFlagDailyHolder) || null;
  const left = untilIndyMidnight();
  // already claimed today → flag stays / goes up, no second payout
  if (h && h.on && h.claimed) { markFortFlagRaised(); b?.raise(); return `COME BACK TOMORROW<br><small>daily Booty already claimed · resets in ${left}</small>`; }
  // holder, not claimed → raise + server claim
  if (h && h.on && !h.claimed && api?.claimDaily) {
    b?.raise(); markFortFlagRaised();
    const pending = api.claimDaily();
    return Promise.resolve(pending).then((r) => {
      const g = (r && r.gold) | 0;
      store.upd(o => { o.fortFlags = (o.fortFlags || 0) + 1; });
      return `THE JOLLY ROGER FLIES · +${formatGoldAmount(g || HOLDER_DAILY_GOLD)} daily Booty!<br><small>come back tomorrow · resets in ${untilIndyMidnight()}</small>`;
    }).catch((e) => {
      if (e?.status === 409) { markFortFlagRaised(); b?.raise(); return `COME BACK TOMORROW<br><small>already claimed · resets in ${untilIndyMidnight()}</small>`; }
      if (e?.status === 403) return 'HOLDER YOUR WALLET<br><small>hold $SUNK or $AHOY to claim daily Booty</small>';
      return `COULD NOT CLAIM<br><small>${String(e?.message || e).slice(0, 80)}</small>`;
    });
  }
  // not a holder (or holder status not ready): cosmetic raise only, point them at the perk
  const first = !fortFlagIsUp(); markFortFlagRaised(); if (first) store.upd(o => { o.fortFlags = (o.fortFlags || 0) + 1; }); b?.raise();
  if (!h || !h.on) return `THE JOLLY ROGER FLIES OVER THE FORT!<br><small>holders of $SUNK / $AHOY claim +${formatGoldAmount(HOLDER_DAILY_GOLD)} Booty here once a day</small>`;
  return first ? `THE JOLLY ROGER FLIES OVER THE FORT!<br><small>come back tomorrow</small>` : `COME BACK TOMORROW<br><small>resets in ${left}</small>`;
}

