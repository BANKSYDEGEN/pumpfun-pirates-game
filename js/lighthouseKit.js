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
  const outcrop=new T.IcosahedronGeometry(1,d.low?1:2),p=outcrop.attributes.position;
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
  body.name=d.far?'lh_horizon':'lh_body';
  body.castShadow=body.receiveShadow=!d.far&&!d.low;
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
  const {body,top}=masonry(d,o);root.add(body);
  if(gallery||o.base==='rock'){
    const proxy=masonry({...d,far:true},o).body;
    proxy.visible=false;root.add(proxy);
    if(gallery)root.userData.gallery=gallery;
  }
  const lensY=floor+1.85;
  if(!low){
    const pane=new T.Mesh(new T.CylinderGeometry(RL-.03,RL-.03,2.30,24,1,true),glass);
    pane.name='lh_glass';pane.position.y=lensY;pane.renderOrder=3;root.add(pane);
  }
  const light=lighthouseLight({lensR:RL*.55,lensH:1.61,light:o.light,low,stone,detailed:!!gallery});
  light.position.y=lensY;root.add(light);
  root.userData.lensY=lensY;root.userData.top=top;
  root.userData.R=Math.max(R0+1.3,o.base==='rock'?(o.baseR||R0+6):o.base==='apron'?(o.baseR||R0+4)+1:0);
  return root;
}
const focus=new T.Vector3();
export function tickLighthouse(root,t,cam,storm=0,dimness=0){
  if(!root)return;
  const host=root.name==='lh_light'?root.parent:root;
  const camera=cam?.isCamera?cam.position:cam;
  if(camera && host){
    const near=host.getObjectByName('lh_body'),far=host.getObjectByName('lh_horizon');
    if(near&&far){
      host.getWorldPosition(focus);
      const pane=host.getObjectByName('lh_glass');
      const threshold=(pane?122:79)/Math.max(.6,gfxFlags.lodBias||1)+(near.visible?8:-8);
      const close=focus.distanceToSquared(camera)<threshold*threshold;
      near.visible=close;far.visible=!close;
      if(pane)pane.visible=close;
    }
  }
  turnLight(root,t,cam,storm,dimness);
}
