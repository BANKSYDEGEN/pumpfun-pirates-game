import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {toHarbor,toLocal,clipBoom,hit,indoors,doors} from '../js/tavern/layout.js';
import {tavernCameraNear,tavernLensWalls} from '../js/tavern/cameraLens.js';
const cam=(aspect=21/9,near=.5)=>new T.PerspectiveCamera(55,aspect,near,9000);
const point=(x,y,z)=>{const [hx,hz]=toHarbor(x,z);return new T.Vector3(hx,y+2.9,hz)};
function pose(camera,x,z,deg,d,y=1.5,pitch=0){
  const p=point(x,y,z),a=deg*Math.PI/180,cp=Math.cos(pitch),q=point(x+d*Math.cos(a)*cp,y+.2+d*Math.sin(pitch),z+d*Math.sin(a)*cp);
  clipBoom(q,p.x,p.y,p.z);camera.position.copy(q);camera.lookAt(p);return camera;
}
test('render fit fixes only projected opaque walls; intentional hall windows differ from solid proxy',()=>{
  for(const aspect of [16/9,21/9,390/740]){
    const c=cam(aspect);
    for(const [x,z,deg,d] of [[6,12,7,3.8],[6,12,5,3.8],[14,8.5,0,3.8],[20.5,7.5,0,3.8]]){
      pose(c,x,z,deg,d);assert.equal(tavernCameraNear(c,true),.5);
    }
    pose(c,6,12,7,3.8);assert.ok(tavernCameraNear(c,false)<=.5);
    if(aspect>1)assert.ok(tavernCameraNear(c,false)<.5,'proxy has continuous real infill');
    for(const [x,z,deg,d] of [[7.3,12,7,3.8],[8.1,12,7,3.8],[6,12,7,7],[6,12,7,12.8]]){
      pose(c,x,z,deg,d);assert.ok(aspect<1?tavernCameraNear(c,true)===.5:tavernCameraNear(c,true)<.5);
    }
  }
  const c=cam();for(const p of [[0,1.6,0],[17,1.6,8.5],[22,1.6,3],[0,1.5,14],[0,1.5,30],[-17,1.5,0],[9,14,12.5]]){
    c.position.copy(point(...p));c.lookAt(point(0,1.6,0));assert.equal(tavernCameraNear(c),.5);
  }
  c.position.copy(point(10.4,1.6,12.5));c.lookAt(point(10.4,1.6,0));assert.equal(tavernCameraNear(c),.5,'rays looking into clear hall do not reach behind camera');
});
test('all three orbit presets, projected near-plane sampling and moving doorway sweep preserve original boom/feet',()=>{
  const boxes=tavernLensWalls(true).flatMap(g=>g.boxes),c=cam(),v=new T.Vector3();let samples=0,changed=0,minimumCases=0,centerInJamb=0;
  for(const aspect of [16/9,21/9,390/740])for(const d of [3.8,7,12.8])for(const z of [11,11.4,11.8,12,12.2])for(let x=2;x<=12;x+=.25)for(const deg of [-6,0,5,7,9,12]){
    if(hit(x,z,.31,.78))continue;c.aspect=aspect;c.near=.5;c.updateProjectionMatrix();pose(c,x,z,deg,d);
    const near=tavernCameraNear(c,true),[cx,cz]=toLocal(c.position.x,c.position.z),cy=c.position.y-2.9;
    assert.ok(near>=.085&&near<=.5);if(near<.5)changed++;
    if(!indoors(cx,cz)) {assert.equal(near,.5);continue;}
    const centerInside=boxes.some(q=>cx>q[0]&&cx<q[1]&&cy>q[2]&&cy<q[3]&&cz>q[4]&&cz<q[5]);
    if(centerInside){
      assert.equal(near,.5,'preserve the existing view if the camera itself is already inside a decorative jamb');
      assert.equal(z,11);assert.equal(deg,-6);assert.equal(d,7);assert.equal(x,8);centerInJamb++;continue;
    }
    if(near===.085){
      minimumCases++;
      // The old boom can already enter the wide decorative patio jamb.
      // A render lens cannot repair that existing center-in-mesh case;
      // record rather than falsely certifying or changing the patio route.
      assert.equal(z,11);assert.equal(deg,-6);assert.equal(d,7);assert.ok(x===7.75||x===8);
    }
    c.near=near;c.updateProjectionMatrix();const p=c.projectionMatrix.elements;
    // Exact near-plane corners + face grid, in the actual tavern frame.
    for(const a of [-1,0,1])for(const b of [-1,0,1]){
      v.set((p[8]+a)*near/Math.abs(p[0]),(p[9]+b)*near/Math.abs(p[5]),-near).applyQuaternion(c.quaternion);
      v.set(cx+v.z,cy+v.y,cz-v.x);samples++;
      if(near>.08500001)assert.ok(!boxes.some(q=>v.x>q[0]+1e-7&&v.x<q[1]-1e-7&&v.y>q[2]+1e-7&&v.y<q[3]-1e-7&&v.z>q[4]+1e-7&&v.z<q[5]-1e-7),`near plane cut ${x},${z},${deg},${d},${aspect}`);
    }
  }
  assert.ok(samples>50000&&changed>100);assert.equal(minimumCases,3);assert.equal(centerInJamb,3,'known existing patio jamb center case remains outside this lens-only fix');
  for(const door of doors){const dx=Math.sin(door.yaw),dz=Math.cos(door.yaw);for(const d of [3.8,7,12.8])for(let a=-1.5;a<=1.5;a+=.1){
    const p=point(door.x+dx*a,1.5,door.z+dz*a);c.near=.5;c.updateProjectionMatrix();c.position.copy(p);c.lookAt(point(door.x-dx*3,1.5,door.z-dz*3));
    assert.equal(tavernCameraNear(c,true),.5,'real open doorway centre remains clear');
  }}
});
test('existing production world method merges old lens and actual hall/proxy; existing render restoration guards modes',()=>{
  const src=readFileSync(new URL('../js/dock/world.js',import.meta.url),'utf8'),start=src.indexOf('indoorCameraNear(camera){'),end=src.indexOf(', isCaveView',start);
  const extract=new Function('indoorWalls','tavernRoot','tavernCameraNear',`return ({${src.slice(start,end)}}).indoorCameraNear;`);
  const camera=pose(cam(),6,12,7,7);const root={children:[{name:'The Gilded Kraken',visible:true}]},prior={near:()=>.5};
  const near=extract(prior,root,tavernCameraNear);assert.equal(near(camera),tavernCameraNear(camera,true));
  root.children[0].visible=false;assert.equal(near(camera),tavernCameraNear(camera,false));
  assert.equal(extract({near:()=>.18},root,tavernCameraNear)(camera),.18);
  assert.equal(extract({near:()=>.5},null,tavernCameraNear)(camera),.5);
  const pv=readFileSync(new URL('../js/playerView.js',import.meta.url),'utf8'),f=pv.slice(pv.indexOf('  function beforeDraw(){'),pv.indexOf('  return { begin,apply'));
  root.children[0].visible=true;let d={onFoot:true,world:{indoorCameraNear:near}},mode='foot';
  const v=new Function('dock','viewMode','camera','ctx','spectating','lensGuard','scene','player','stations','hands','mode','original','rotation',`let applied=false,thirdNear=null,oldActor=null,hiddenShovel=null,wasVisible=false;${f}\nreturn {beforeDraw,restore};`)(()=>d,()=>mode,camera,{disabled:()=>false},()=>false,()=>false,null,null,null,null,'foot',null,null);
  const p=camera.projectionMatrix.toArray();v.beforeDraw();assert.ok(camera.near<.5);v.restore();assert.equal(camera.near,.5);assert.deepEqual(camera.projectionMatrix.toArray(),p);
  for(const change of [()=>{d.onFoot=false},()=>{d.onFoot=true;d.inHull=true},()=>{d.inHull=false;d.posed=true},()=>{d.posed=false;d.viewSuspended=true},()=>{d.viewSuspended=false;mode='deck'}]){change();v.beforeDraw();assert.equal(camera.near,.5);v.restore();}
});
