import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {toHarbor,toLocal,clipBoom,hit,doors,indoors} from '../js/tavern/layout.js';
import {clipTavernJambs,tavernJambSolids,tavernCameraNear} from '../js/tavern/cameraLens.js';
import {walkY,PARCEL} from '../js/tavern/parcel.js';
import {createWalker} from '../js/onfoot/walker.js';
import {El,fakeDom} from './helpers/fakeDom.mjs';
const point=(x,y,z)=>{const [hx,hz]=toHarbor(x,z);return new T.Vector3(hx,y+2.9,hz);};
const local=q=>{const [x,z]=toLocal(q.x,q.z);return new T.Vector3(x,q.y-2.9,z);};
const cam=aspect=>new T.PerspectiveCamera(55,aspect,.5,9000);
function oldPose(x,z,deg,d,pitch=0){
  const a=deg*Math.PI/180,cp=Math.cos(pitch),p=point(x,1.5,z),q=point(x+d*Math.cos(a)*cp,1.7+d*Math.sin(pitch),z+d*Math.sin(a)*cp);
  clipBoom(q,p.x,p.y,p.z);return [p,q];
}
const cut=(p,q,detail=true)=>clipTavernJambs(q,p.x,p.y,p.z,detail);
const box3=q=>new T.Box3(new T.Vector3(q[0],q[2],q[4]),new T.Vector3(q[1],q[3],q[5]));
const detailed=tavernJambSolids(true).map(box3),proxy=tavernJambSolids(false).map(box3);
// Independent ray/box check: the reverse ray gives the exit, so a tangent
// which never traverses the solid is not mistaken for real penetration.
const fwd=new T.Ray(),rev=new T.Ray(),dir=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),mid=new T.Vector3();
function realContact(p,q,boxes){
  dir.subVectors(q,p);const len=dir.length();if(len<1e-9)return false;dir.multiplyScalar(1/len);
  if(boxes.some(v=>v.containsPoint(p)))return false;
  fwd.set(p,dir);rev.set(q,dir.clone().negate());
  for(const v of boxes){
    if(v.containsPoint(q))return true;
    if(!fwd.intersectBox(v,a)||a.distanceTo(p)>len+1e-8||!rev.intersectBox(v,b)||b.distanceTo(q)>len+1e-8)continue;
    mid.addVectors(a,b).multiplyScalar(.5);
    if(mid.x>v.min.x+1e-8&&mid.x<v.max.x-1e-8&&mid.y>v.min.y+1e-8&&mid.y<v.max.y-1e-8&&mid.z>v.min.z+1e-8&&mid.z<v.max.z-1e-8)return true;
  }
  return false;
}
test('exact snapped patio jamb case clears actual post with ordinary lens; former safe poses exact',()=>{
  const [p,q]=oldPose(8,11,-6,7),old=local(q);assert.ok(old.distanceTo(new T.Vector3(14.9616532676,1.7,10.2683007571))<1e-7);
  assert.ok(detailed.some(v=>v.containsPoint(old)));cut(p,q);const fixed=local(q);
  assert.ok(fixed.distanceTo(new T.Vector3(14.545,1.6880300483,10.3120927802))<1e-7);
  assert.ok(!detailed.some(v=>v.containsPoint(fixed)));assert.ok(!realContact(local(p),fixed,detailed));
  const c=cam(21/9);c.position.copy(q);c.lookAt(p);assert.equal(tavernCameraNear(c,true),.5);
  const after=q.clone();cut(p,q);assert.ok(after.equals(q),'rechecking the interpolated or corrected pose is idempotent');
  for(const [x,z,deg,d] of [[6,12,7,3.8],[6,12,5,3.8],[7.3,12,7,3.8],[8.1,12,7,3.8],[6,12,7,7],[6,12,7,12.8],[14,8.5,0,3.8],[20.5,7.5,0,3.8],[0,11.7,90,7],[-13,0,180,7],[-10,-11,270,7]]){
    const [p,q]=oldPose(x,z,deg,d),v=q.clone();cut(p,q);assert.ok(v.equals(q),'prior approved opaque-wall/patio/entrance pose changed');
  }
  for(const detail of [false,true]){
    const p=point(15,1.5,10.5),q=point(10,1.7,10.5),prior=q.clone();cut(p,q,detail);assert.ok(q.equals(prior),'unexpected pivot inside jamb must allow escape unchanged');
    const t=point(14.725,1.5,9.6),u=point(14.725,1.5,11.5),priorU=u.clone();cut(t,u,detail);assert.ok(u.equals(priorU),'mathematical tangent outside solid must not twitch');
  }
});
test('all four door jambs in both hall/proxy have selective center-ray correction only, safe near corners and no new contacts',()=>{
  assert.equal(detailed.length,64);assert.equal(proxy.length,40);
  const c=cam(21/9),v=new T.Vector3();let count=0,changed=0,projected=0,inside=0,outside=0;const counts={};
  for(const door of doors){const nx=Math.sin(door.yaw),nz=Math.cos(door.yaw),tx=Math.cos(door.yaw),tz=-Math.sin(door.yaw);counts[door.name]=0;
    for(const sign of [-1,1])for(const n of [-3,-1.8,-.9,.9,1.8,3])for(const offset of [-.8,-.5,0,.5,.8]){
      const x=door.x+nx*n+tx*(sign*door.w/2+offset),z=door.z+nz*n+tz*(sign*door.w/2+offset);if(hit(x,z,.31,.78))continue;
      for(let deg=0;deg<360;deg+=15)for(const d of [3.8,7,12.8])for(const pitch of [0,.37]){
        count++;const [p,q]=oldPose(x,z,deg,d,pitch),prior=q.clone(),P=local(p),old=local(q);cut(p,q);const fixed=local(q);
        if(q.equals(prior)){assert.ok(!realContact(P,old,detailed),'unhandled real center-ray contact');continue;}
        changed++;counts[door.name]++;assert.ok(realContact(P,old,detailed),'changed valid nonintersecting orbit');
        assert.ok(!realContact(P,fixed,detailed),'new center path still contacts jamb');
        assert.ok(fixed.distanceTo(P)<=old.distanceTo(P));
        // Radial pullback only: no camera angle/yaw, or requested zoom edit.
        assert.ok(new T.Vector3().subVectors(old,P).cross(new T.Vector3().subVectors(fixed,P)).length()<1e-8);
        const again=q.clone();cut(p,q);assert.ok(again.equals(q),'repeat correction can jitter');
        if(indoors(fixed.x,fixed.z))inside++;else outside++;
        for(const aspect of [16/9,21/9,390/740]){
          c.aspect=aspect;c.near=.5;c.updateProjectionMatrix();c.position.copy(q);c.lookAt(p);c.near=tavernCameraNear(c);c.updateProjectionMatrix();const m=c.projectionMatrix.elements;
          for(const a of [-1,0,1])for(const b of [-1,0,1]){
            v.set((m[8]+a)*c.near/Math.abs(m[0]),(m[9]+b)*c.near/Math.abs(m[5]),-c.near).applyQuaternion(c.quaternion);
            v.set(fixed.x+v.z,fixed.y+v.y,fixed.z-v.x);projected++;assert.ok(!detailed.some(B=>B.containsPoint(v)),'projected jamb hole after camera correction');
          }
        }
      }
    }
    // Proxy and detailed actual post share precise center location. A
    // direct center crossing of either jamb hits in both representations.
    for(const s of [-1,1])for(const detail of [false,true]){
      const x=door.x+tx*s*door.w/2,z=door.z+tz*s*door.w/2,p=point(x-nx*2,1.7,z-nz*2),q=point(x+nx*2,1.7,z+nz*2),B=detail?detailed:proxy;
      assert.ok(realContact(local(p),local(q),B));cut(p,q,detail);assert.ok(!realContact(local(p),local(q),B));
    }
  }
  assert.equal(count,29664);assert.equal(changed,570);assert.deepEqual(counts,{'CANNON HILL':138,'HARBOR PLAZA':130,COLISEUM:130,'LANTERN PATIO':172});
  assert.equal(inside,290);assert.equal(outside,280);assert.equal(projected,15390);
});
function mount(detail){
  const {doc}=fakeDom();globalThis.MutationObserver=class{observe(){}};const create=doc.createElement;doc.createElement=(tag)=>{const e=create(tag);e.querySelectorAll=s=>s==='i'?['','','',''].map(className=>Object.assign(new El('i',doc),{className})):[];return e;};
  const camera=cam(21/9),canvas=doc.createElement('canvas'),avatar=new T.Group();
  const world={ground:(hx,hz)=>{const [x,z]=toLocal(hx,hz);return walkY(PARCEL.lx+x,PARCEL.lz+z)??PARCEL.y;},blocked:(hx,hz)=>hit(...toLocal(hx,hz)),camClamp:(out,hx,hy,hz)=>{clipBoom(out,hx,hy,hz);if(detail)clipTavernJambs(out,hx,hy,hz,true);return out;}};
  return {camera,walker:createWalker({camera,canvas,world,pirate:{object:avatar,update(){}},touch:false,low:true})};
}
function walk(door,dist,detail){
  const {camera,walker}=mount(detail),w=walker.w,dx=Math.sin(door.yaw),dz=Math.cos(door.yaw),[hx,hz]=toHarbor(door.x+dx*.9,door.z+dz*.9),yaw=Math.atan2(dz,-dx);
  walker.enter(hx,hz,yaw);w.camYaw=yaw;w.pitch=0;w.dist=dist;walker.snapCam();const trace=[];
  for(const [key,steps] of [['KeyW',60],['KeyS',105]]){w.keys[key]=true;for(let i=0;i<steps;i++){w.look=performance.now();walker.update(1/60);if(i%6===0)trace.push({feet:[w.x,w.y,w.z],cam:camera.position.toArray(),zoom:w.dist});}w.keys[key]=false;}
  return trace;
}
test('real Walker smoothing rechecks actual center but open doors/movement/zoom stay exact',()=>{
  for(const door of doors)for(const dist of [3.8,7,12.8])assert.deepEqual(walk(door,dist,true),walk(door,dist,false),door.name+' '+dist);
  const {walker,camera}=mount(true),w=walker.w,[hx,hz]=toHarbor(8,11);walker.enter(hx,hz,Math.PI+6*Math.PI/180);w.camYaw=Math.PI+6*Math.PI/180;w.pitch=0;w.dist=7;walker.snapCam();
  const p=point(8,1.5,11);assert.ok(!realContact(local(p),local(camera.position),detailed));
  // The displayed interpolation can begin from a stale camera beyond the
  // jamb; actual followCam must recheck it on every frame, not only target.
  camera.position.copy(point(16,1.7,10.15));
  for(let i=0;i<60;i++){w.look=performance.now();walker.update(1/60);assert.ok(!realContact(local(p),local(camera.position),detailed),`eased camera crosses post frame ${i}`);assert.equal(w.dist,7);}
  const source=readFileSync(new URL('../js/dock/world.js',import.meta.url),'utf8');assert.match(source,/tavernBoom\(out,hx,hy,hz\);\s*clipTavernJambs\(out,hx,hy,hz,/);
});
