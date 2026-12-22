import * as THREE from 'three';
import { berthSignPost, BERTH_SIGN } from './berthSigns.js';
import { M } from '../island/kit.js';

const WIDTH=1.42, DEPTH=.62;
export function berthPaintStand(berth){
  const p=berthSignPost(berth);
  if(!p||!berth.out)return null;
  // Shoreward of the existing number marker, never at the hull-side landing.
  const {out}=berth,n=Math.hypot(out.x,out.z);
  if(!n)return null;
  const shore=berth.remote?2.50:2.66;
  return {id:berth.id,x:p.x-shore*out.x/n,z:p.z-shore*out.z/n,
    y:p.y-BERTH_SIGN.y,nx:p.nx,nz:p.nz,yaw:Math.atan2(p.nx,p.nz)};
}

const delta=(p,x,z)=>[(x-p.x)*p.nz-(z-p.z)*p.nx,(x-p.x)*p.nx+(z-p.z)*p.nz];
export function paintStandReach(p,walker,berth,mode){
  if(!p||!walker||mode!=='docked'||berth?.id!==p.id||walker.swim||walker.ride||
    !Number.isFinite(walker.y)||Math.abs(walker.y-p.y)>.55)return false;
  const [u,v]=delta(p,walker.x,walker.z);
  return Math.abs(u)<1.10&&v>=.33&&v<=1.64;
}
export function paintStandBlocked(p,x,z,layer){
  if(Math.abs(layer-p.y)>1.25||Math.abs(x-p.x)>1||Math.abs(z-p.z)>1)return false;
  const [u,v]=delta(p,x,z);
  return Math.abs(u)<WIDTH/2+.15&&Math.abs(v)<DEPTH/2+.15;
}

export function addPaintStands({root,kit,berths}){
  const stands=new Map();
  for(const berth of berths){const p=berthPaintStand(berth);if(p)stands.set(p.id,p);}
  if(!stands.size)return stands;
  const navy=0x203640, wood=0x735137, brass=0xb68a4a;
  for(const p of stands.values())kit.at(M(p.x,p.y,p.z,p.yaw),()=>{
    const box=(w,h,d,x,y,z,c,angle=0)=>kit.add(new THREE.BoxGeometry(w,h,d),c,{m:M(x,y,z,angle),outline:false});
    const tin=(r0,r1,h,x,y,z,c)=>kit.add(new THREE.CylinderGeometry(r0,r1,h,8),c,{m:M(x,y,z,0),outline:false});
    for(const x of [-.53,.53]) {
      box(.13,.84,.49,x,.42,0,navy);box(.19,.07,.53,x,.035,0,brass);
      box(.08,.62,.08,x,1.12,-.24,wood);
    }
    box(WIDTH,.095,DEPTH,0,.865,0,wood);
    box(1.28,.055,.045,0,.84,.325,brass);
    box(1.18,.34,.07,0,1.34,-.238,wood);
    box(1.14,.30,.018,0,1.34,-.195,navy);
    box(1.12,.06,.45,0,.31,0,wood);
    for(const [x,z,c] of [[-.36,.07,0x28546c],[0,.14,0x963b32],[.36,.04,0xd7b687]]) {
      tin(.142,.107,.20,x,1.013,z,0x554338);
      tin(.147,.143,.038,x,1.108,z,brass);
      tin(.127,.127,.014,x,1.13,z,c);
    }
    box(.06,.038,.32,.20,.925,-.13,0x96623a,-.4);
    box(.10,.044,.117,.12,.928,-.25,0xd0ba91,-.4);
  });
  const c=document.createElement('canvas');c.width=256;c.height=64;
  const g=c.getContext('2d');
  g.fillStyle='#1a303d';g.fillRect(0,0,256,64);g.strokeStyle='#c69c54';g.lineWidth=3;g.strokeRect(3,3,250,58);
  g.fillStyle='#f1d193';g.textAlign='center';g.textBaseline='middle';g.font='bold 29px Georgia,serif';g.font='bold 25px Georgia,serif';g.fillText('WORK ON SHIP',128,33);
  const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
  const signs=new THREE.InstancedMesh(new THREE.PlaneGeometry(1.11,.278),new THREE.MeshBasicMaterial({map}),stands.size);
  signs.name='ship_paint_stand_signs';
  let i=0;for(const p of stands.values())signs.setMatrixAt(i++,M(p.x-p.nx*.182,p.y+1.34,p.z-p.nz*.182,p.yaw));
  signs.computeBoundingSphere();root.add(signs);
  return stands;
}
