// Both playable towers share a survey with the character controller. The
// offshore silhouettes are still scenery on the original solid sea stacks.
import * as T from 'three';
import { gfxFlags } from './phoneMode.js';
import { lighthouseGallery } from './dock/lighthouseClimb.js';
import { buildBeaconArchitecture } from './beaconArchitecture.js';
import { buildBeaconStairs } from './beaconStairs.js';
import { masonryBatch, beaconFinish } from './beaconSurface.js';
import { lighthouseLight, tickLighthouse as turnLight } from './beaconOptics.js';
export { lighthouseLight, triggerLighthouseHit } from './beaconOptics.js';

function rockLanding(P,d,o) {
  const r=o.baseR||d.R0+6, h=o.baseH||7;
  // One ledge sits on the sea stack. Use its authored flat top for the hut.
  const outcrop=new T.IcosahedronGeometry(1,d.mid||d.far||d.low?1:2),p=outcrop.attributes.position;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),y=p.getY(i);
    const k=.977+.062*Math.sin(7*x+4*y+(o.seed??7))+.054*Math.sin(9*z-2*x);
    p.setXYZ(i,x*k*r,(Math.min(.46,y*k)-.46)*h,z*k*r);
  }
  outcrop.computeVertexNormals();
  P.add(outcrop,0x645f58,new T.Matrix4(),'slate');
  if(o.hut){
    const a=d.yaw+.9, x=Math.cos(a)*(d.R0+2.18), z=-Math.sin(a)*(d.R0+2.18);
    P.box('stone',0xcfc2a6,x,1.13,z,2.55,2.36,3.08,a);
    P.box('copper',0x4e706a,x,2.44,z,3.02,.21,3.47,a,0,.21);
    P.box('wood',0x473024,x+1.28*Math.cos(a),.98,z-1.28*Math.sin(a),.12,1.94,.97,a);
  }
}

const glass=new T.MeshPhongMaterial({color:0x9dd4df,specular:0xe2ffff,shininess:67,
  transparent:true,opacity:.17,depthWrite:false,side:T.FrontSide});
glass.userData.shared=true;

function masonry(d,o){
  const P=masonryBatch(d);
  if(o.base==='rock')rockLanding(P,d,o);
  const top=buildBeaconArchitecture(P,d);
  buildBeaconStairs(P,d);
  const body=new T.Mesh(P.finish(),beaconFinish(d));
  body.name=d.far?'lh_horizon':d.mid?'lh_mid':'lh_body';
  // Shadow maps only need the detailed near tower. The two lower tiers
  // keep their colored structure, rather than submitting another 26k tris.
  body.castShadow=body.receiveShadow=!d.far&&!d.mid&&!d.low;
  return {body,top};
}
export function buildLighthouse(o={}){
  const height=o.height||18, stone=o.style==='stone', yaw=o.yaw||0,low=!!o.low;
  const y0=o.base==='apron'?1.2:0,R0=.16*height+.2,R1=.66*R0,RL=R1*.82,Rg=R1+1.05;
  const gallery=o.sandWalk?lighthouseGallery(height,yaw,{rise:y0,entryY:o.sandWalk.entryY})
    :o.climbable?lighthouseGallery(height,yaw):null;
  const floor=gallery?.floor??(height+1.86+y0);
  const d={height,stone,yaw,low,y0,R0,R1,RL,Rg,gallery,floor,ultra:!low&&!!gfxFlags.ultra,far:false};
  const root=new T.Group();root.name='lighthouse';
  // The towers on isolated sea stacks are scenery, not climbable. Their
  // medium mesh is already the closest useful level of detail.
  const scenery=!gallery&&o.base==='rock';
  const {body,top}=masonry(scenery?{...d,mid:true,low:true,ultra:false}:d,o);
  body.name='lh_body';root.add(body);
  if(gallery){
    const mid=masonry({...d,mid:true,low:true,ultra:false},o).body;
    mid.visible=false;root.add(mid);
  }
  if(gallery||o.base==='rock'){
    const proxy=masonry({...d,far:true},o).body;
    proxy.visible=false;root.add(proxy);
    if(gallery)root.userData.gallery=gallery;
  }
  const lensY=floor+1.85;
  if(!low&&!scenery){
    const pane=new T.Mesh(new T.CylinderGeometry(RL-.03,RL-.03,2.30,24,1,true),glass);
    pane.name='lh_glass';pane.position.y=lensY;pane.renderOrder=3;root.add(pane);
  }
  const light=lighthouseLight({lensR:RL*.55,lensH:1.61,light:o.light,low,stone,detailed:!!gallery});
  light.position.y=lensY;root.add(light);
  root.userData.lensY=lensY;root.userData.top=top;root.userData.low=low;
  root.userData.R=Math.max(R0+1.3,o.base==='rock'?(o.baseR||R0+6):o.base==='apron'?(o.baseR||R0+4)+1:0);
  return root;
}
// Larger detail ranges for both playable lighthouses and offshore scenery.
export const BEACON_BODY_RANGE=Object.freeze({low:Object.freeze({near:34,far:110}),high:Object.freeze({near:50,far:175})});
const focus=new T.Vector3();
const lods=new WeakMap();
function cachedLod(host){
  if(lods.has(host))return lods.get(host);
  const v={near:host.getObjectByName('lh_body'),mid:host.getObjectByName('lh_mid'),
    far:host.getObjectByName('lh_horizon'),pane:host.getObjectByName('lh_glass'),tier:0};
  v.nearShadow=!!v.near?.castShadow;
  lods.set(host,v);return v;
}
export function tickLighthouse(root,t,cam,storm=0,dimness=0){
  if(!root)return;
  const host=root.name==='lh_light'?root.parent:root;
  const camera=cam?.isCamera?cam.position:cam;
  if(camera && host){
    const q=cachedLod(host);
    if(q.near&&q.far){
      host.getWorldPosition(focus);
      // Distance to the vertical axis, not the base: a pirate standing
      // at the lantern is always close even on the taller tower.
      const dx=focus.x-camera.x,dz=focus.z-camera.z;
      const dy=Math.max(0,focus.y-camera.y,camera.y-focus.y-(host.userData.top||25));
      const dist2=dx*dx+dy*dy+dz*dz;
      const bias=Math.max(.6,gfxFlags.lodBias||1), low=host.userData.low;
      const range=BEACON_BODY_RANGE[low?'low':'high'];
      const near=range.near/bias, far=range.far/bias;
      // Four- and six-metre hysteresis windows prevent toggling while
      // walking along a threshold. Never draw more than one body.
      const a=near+(q.tier===0?4:-4),b=far+(q.tier===2?-6:6);
      const tier=q.mid&&dist2<a*a?0:dist2<b*b?(q.mid?1:0):2;
      // The newly-visible body adds no extra long-range shadow work. Keep
      // close shadow coverage unchanged, including climbed gallery views.
      q.near.castShadow=q.nearShadow&&dist2<((33/bias)+4)**2;
      if(tier!==q.tier||q.near.visible!==(tier===0)){
        q.near.visible=tier===0;
        if(q.mid)q.mid.visible=tier===1;
        q.far.visible=tier===2;
        if(q.pane)q.pane.visible=tier===0;
        q.tier=tier;
      }
    }
  }
  turnLight(root,t,cam,storm,dimness);
}
