import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {t2w,toHarbor,fromHarbor,w2t} from '../js/island/coast.js';
import {CASINO_HALL as H,CASINO_Y as Y} from '../js/island/casinoData.js';
import {LIFT} from '../js/island/casinoClub.js';
import {createIndoorWalls,casinoCameraBoxes} from '../js/dock/indoorWalls.js';
const point=(x,y,z)=>new T.Vector3(...(function(){const [a,b]=toHarbor(...t2w(H.lx-z,H.lz+x));return [a,Y+y,b]})());
const local=v=>{const [a,b]=w2t(...fromHarbor(v.x,v.z));return [b-H.lz,v.y-Y,H.lx-a]};
function kit(low,club){
  const p=readFileSync(new URL('../assets/island/casino_hall'+(low?'_low':'')+'.glb',import.meta.url));
  const gl=JSON.parse(p.subarray(20,p.readUInt32LE(12)+20));
  const x=gl.nodes.find(n=>n.name==='casino_hall').extras;
  const K={lods:[{}],colliders:JSON.parse(x.colliders),footprint:JSON.parse(x.footprint),wing:JSON.parse(x.wing),club};
  if(club){
    K.colliders=K.colliders.filter(q=>!(q[1]===-8.075&&q[4]===14.6)&&!(q[1]===-7.725&&q[4]===26.35));
    K.colliders.push(['b',-7.725,-27.745,.65,11.61],['b',-8.075,7.02,.65,.56]);
    K.footprint.ceil+=LIFT;K.wing.ceil+=LIFT;
  }
  return K;
}
for(const low of [false,true])for(const club of [false,true]){
 test('camera blocks actual '+(low?'Low':'High')+' '+(club?'club':'base')+' outer walls and roof, preserves doorway',()=>{
    const K=kit(low,club),clip=createIndoorWalls({toF:fromHarbor,kit:()=>K,rooms:()=>[]});
    const cast=(a,b)=>{const p=point(...a),q=point(...b);clip(q,p.x,p.y,p.z);return local(q)};
    assert.ok(cast([5,1.5,0],[16,4,0])[0]<7.8,'hall east wall');
    assert.ok(cast([5,1.5,-14],[16,4,-14])[0]<7.4,'wing east wall');
    assert.ok(cast([0,1.5,-30],[0,4,-40])[2]>-32.9,'wing rear wall');
    assert.ok(cast([0,1.5,0],[0,17,0])[1]<K.footprint.ceil-.25,'hall ceiling');
    assert.ok(cast([0,1.5,-17],[0,16,-17])[1]<K.wing.ceil-.25,'wing ceiling');
    assert.ok(cast([0,1.5,5.9],[0,1.5,9])[2]>8.9,'open street entrance');
    assert.ok(cast([1.9,1.5,5.9],[7,2.9,10])[2]<9.0,'diagonal near jamb');
    assert.ok(cast([0,1.5,-5.9],[0,1.5,-10])[2]<-9.9,'open hall to wing');
    if(club){
      assert.ok(cast([-27,4.2,0],[-35,4.2,0])[0]>-31.33,'bar west wall');
      assert.ok(cast([-15,4.2,-17],[-24,4.2,-17])[0]>-20.1,'gallery west wall');
      assert.ok(cast([-18,4.2,-20],[-18,4.2,-26])[2]>-21.95,'gallery rear wall');
      assert.ok(cast([-9.5,4,-3],[1,4,-3])[0]>.9,'open side between club and hall');
    }else assert.ok(cast([-5,1.5,0],[-15,4,0])[0]>-7.8,'closed side wall');
    const boxCount=casinoCameraBoxes(K).length;
    assert.ok(boxCount>=9&&boxCount<=96);
 });
}
test('building wall sweep is no-op far from actual casino and does not clamp absent kit',()=>{
 const K=kit(false,true),clip=createIndoorWalls({toF:fromHarbor,kit:()=>K,rooms:()=>[]});
 const a=point(0,1.5,100),b=point(0,6,114),v=b.clone();
 clip(v,a.x,a.y,a.z);assert.deepEqual(v.toArray(),b.toArray());
 const none=createIndoorWalls({toF:fromHarbor,kit:()=>null,rooms:()=>[]}),p=point(5,1.5,0),q=point(16,4,0),copy=q.clone();
 none(q,p.x,p.y,p.z);assert.deepEqual(q.toArray(),copy.toArray());
});
test('all three zoom distances retain near-plane corners outside masonry',()=>{
  const K=kit(false,true),clip=createIndoorWalls({toF:fromHarbor,kit:()=>K,rooms:()=>[]});
  const boxes=casinoCameraBoxes(K),camera=new T.PerspectiveCamera(55,16/9,.5,9000);
  const hits=([x,y,z])=>boxes.some(q=>x>q[0]+1e-4&&x<q[1]-1e-4&&y>q[2]+1e-4&&y<q[3]-1e-4&&z>q[4]+1e-4&&z<q[5]-1e-4);
  let count=0,changed=0;
  for(const [x,z,y] of [[7.3,0,1.5],[7,0,1.5],[6.9,-17,1.5],[0,-32.4,1.5],[-30.8,0,4.3],[-19.65,-17,4.3],[1.9,6.1,1.5],[0,0,1.5]]){
    const a=point(x,y,z);
    assert.ok(!hits(local(a)));
    for(let i=0;i<36;i++)for(const pitch of [-.35,.28,.8,1.1])for(const d of [3.2,3.8,7,12.8,14]){
      count++;const ang=i*Math.PI/18,q=point(x+d*Math.sin(ang)*Math.cos(pitch),y+.2+d*Math.sin(pitch),z+d*Math.cos(ang)*Math.cos(pitch));
      clip(q,a.x,a.y,a.z);
      camera.position.copy(q);camera.lookAt(a);camera.updateMatrixWorld(true);camera.near=.5;
      const near=clip.near(camera);if(near<.499)changed++;
      camera.near=near;camera.updateProjectionMatrix();
      const samples=[[-1,-1],[1,-1],[-1,1],[1,1],[0,0]].map(([x,y])=>local(new T.Vector3(x,y,-1).unproject(camera)));
      assert.ok(!hits(local(q))&&!samples.some(hits),JSON.stringify({x,z,y,i,pitch,d,near,cam:local(q),nearHits:samples.filter(hits)}));
    }
  }
  assert.equal(count,5760);assert.ok(changed>500);
});
test('opening the club invalidates cached geometry and the first club frame needs no old hall entry',()=>{
  const K=kit(true,false),clip=createIndoorWalls({toF:fromHarbor,kit:()=>K});
  const cast=(a,b)=>{const p=point(...a),q=point(...b);clip(q,p.x,p.y,p.z);return local(q)};
  assert.ok(cast([-5,1.5,0],[-15,4,0])[0]>-7.8);
  const next=kit(true,true);
  Object.assign(K,next);
  assert.ok(cast([-9.5,4,-3],[1,4,-3])[0]>.9);
  assert.ok(cast([-27,4.2,0],[-35,4.2,0])[0]>-31.33);
  const first=createIndoorWalls({toF:fromHarbor,kit:()=>K});
  const p=point(-27,4.2,0),q=point(-35,4.2,0);
  first(q,p.x,p.y,p.z);assert.ok(local(q)[0]>-31.33);
});
test('only the rendered foot lens may change; restore retains standard gameplay projection',()=>{
  const src=readFileSync(new URL('../js/playerView.js',import.meta.url),'utf8');
  const f=src.slice(src.indexOf('  function beforeDraw(){'),src.indexOf('  return { begin,apply'));
  let d={onFoot:true,walker:{active:true},world:{indoorCameraNear:()=>.18}},mode='foot';
  const camera=new T.PerspectiveCamera(55,1.7,.5,9000);
  const vm=new Function('dock','viewMode','camera','ctx','spectating','lensGuard','scene','player','stations','hands','mode','original','rotation',
    'let applied=false,thirdNear=null,oldActor=null,hiddenShovel=null,wasVisible=false;'+f+'\nreturn {beforeDraw,restore};')(
    ()=>d,()=>mode,camera,{disabled:()=>false},()=>false,()=>false,null,null,null,null,'foot',null,null);
  vm.beforeDraw();assert.equal(camera.near,.18);vm.restore();assert.equal(camera.near,.5);
  // Camera restoration is in main's existing try/finally even if drawGameFrame throws.
  const main=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
  assert.match(main,/playerView\.beforeDraw\(\);[\s\S]*?finally\s*\{\s*playerView\.restore\(\);\s*\}/);
  d.onFoot=false;vm.beforeDraw();assert.equal(camera.near,.5);vm.restore();
  d.onFoot=true;d.viewSuspended=true;vm.beforeDraw();assert.equal(camera.near,.5);vm.restore();
  d.viewSuspended=false;mode='deck';vm.beforeDraw();assert.equal(camera.near,.5);vm.restore();
  mode='foot';d.world.indoorCameraNear=()=>.5;vm.beforeDraw();assert.equal(camera.near,.5);vm.restore();
});
test('the continuous High Seas arch keeps its curved aperture and solid spandrel',()=>{
  const K=kit(false,true),clip=createIndoorWalls({toF:fromHarbor,kit:()=>K});
  const cast=(a,b)=>{const p=point(...a),q=point(...b);clip(q,p.x,p.y,p.z);return local(q)};
  for(let i=-5;i<=5;i++){
    const h=4.69-1.51*(i/6)**2-.22*(i/6)**8;
    for(const sign of [-1,1]){
      assert.ok(Math.abs(cast([i,h-.62,-6.95-sign*1.7],[i,h-.62,-6.95+sign*1.7])[2]-(-6.95+sign*1.7))<.001);
      assert.ok(Math.abs(cast([i,h+.32,-6.95-sign*1.7],[i,h+.32,-6.95+sign*1.7])[2]-(-6.95+sign*1.7))>.4);
    }
  }
  // An eye standing on the bar's upper deck can't put the orbit under
  // its physical planks; the horizontal staircase mouth remains separate.
  assert.ok(cast([-25,4.1,0],[-25,1.5,0])[1]>2.85);
});
