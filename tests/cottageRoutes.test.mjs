import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { cottageCamera, installCottageStill } from '../js/dock/cottageView.js';

globalThis.Image = class { set src(v) { queueMicrotask(() => this.onerror?.()); } };
globalThis.location = new URL('http://127.0.0.1/');
globalThis.addEventListener = () => {};
globalThis.window = globalThis;
globalThis.fetch = async () => { throw new Error('offline'); };
const { createHouses } = await import('../js/dock/houses.js');

// Supply the plaque canvas and storage panel controls during construction.
// Build each room via the game's headless geometry path after that.
function fixture() {
  const noop=()=>{};
  const el={
    appendChild:noop, addEventListener:noop, setAttribute:noop, removeAttribute:noop,
    querySelector:()=>el, querySelectorAll:()=>[], replaceChildren:noop,
    classList:{add:noop,remove:noop},
    getContext:()=>({fillRect:noop,strokeRect:noop,beginPath:noop,arc:noop,fill:noop,
      fillText:noop,measureText:()=>({width:150})}),
  };
  globalThis.document={body:el,head:el,documentElement:el,createElement:()=>el,getElementById:()=>null};
  const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera();
  const w={active:true,camHook:noop}, world={ground:()=>2,water:()=>1,stand:()=>2,blocked:()=>false};
  const pirate={object:new THREE.Group()}, opened=[];
  const houses=createHouses({
    scene, world, walker:{w}, camera, pirate, low:true, fnet:{peers:new Map()},
    layout:{footToHarbor:(x,z)=>[x,z]}, openWardrobe:room=>opened.push(room),
  });
  delete document.createElement;
  return {scene,camera,w,world,houses,opened,noop};
}
function makeStill() {
  const g=new THREE.Group();
  g.name='mm_rum_still';
  return g;
}

// Flood-fill on the controller's actual collision query, from the entrance.
// Use a ten-centimetre grid and accept only the nearest accessible samples.
function reachable(world, origin, U) {
  const seen=new Set(), q=[[0,Math.round((U.D/2-1.55)*10)]];
  const key=(x,z)=>x*1024+z;
  for (let i=0;i<q.length;i++) {
    const [x,z]=q[i], k=key(x,z);
    if (seen.has(k) || Math.abs(x)>=5*U.W || Math.abs(z)>=5*U.D) continue;
    if (world.blocked(origin.x+x/10,origin.z+z/10)) continue;
    seen.add(k);
    q.push([x+1,z],[x-1,z],[x,z+1],[x,z-1]);
  }
  return p=>seen.has(key(Math.round(p.x*10),Math.round(p.z*10)));
}

for(const tier of ['cozy','captain','manor']) test(tier+' cottage routes, actual prompts, rest, camera, wardrobe and exit',()=>{
  const {scene,camera,w,world,houses,opened,noop}=fixture();
  const door=houses.doors[0];
  houses._forceOwn(door.id).tier=tier;
  houses.enterHouse(door);
  const room=scene.getObjectByName('house_interior'), U=room.userData, origin=room.position;
  // Reducing the distance to the back wall must not bypass a side wall.
  const edge=origin.x+U.W/2-.55;
  assert.equal(world.blocked(edge+.12,origin.z,edge-.05,origin.z+.1),true);
  assert.equal(world.blocked(edge+.12,origin.z),true);
  const {rest,spots,stillAnchor}=U;
  const prompt=()=>houses.prompts({onFoot:true,W:w})?.tag;
  const wardrobe=room.getObjectByName('hs_wardrobe');
  const frame=U.colliders.find(c=>c.top===2.83);
  assert.ok(wardrobe && frame);
  assert.equal(wardrobe.position.x,rest.wardrobe.prop.x);
  assert.equal(wardrobe.position.z,rest.wardrobe.prop.z);
  assert.ok(Math.abs(wardrobe.position.x-frame.x)+wardrobe.scale.x/2<=frame.w/2);
  assert.ok(Math.abs(wardrobe.position.z-frame.z)+wardrobe.scale.z/2<=frame.d/2);
  assert.equal(prompt(),'exit');
  assert.equal(houses.netState().ih,1);
  assert.equal(world.ground(w.x,w.z),origin.y+.14);
  assert.equal(world.water(w.x,w.z),null);
  assert.equal(world.blocked(origin.x+stillAnchor.x,origin.z+stillAnchor.z),false);
  assert.equal(spots.still,undefined);
  // Production is now at Gallows Rum Works, not the cottage. The
  // former still alcove stays clear of a stale mesh, prompt or blocker.
  assert.equal(room.getObjectByName('mm_rum_still'),undefined);
  w.x=origin.x+stillAnchor.prompt.x; w.z=origin.z+stillAnchor.prompt.z;
  assert.notEqual(prompt(),'still');
  assert.equal(houses.act('still'),undefined);
  const canReach=reachable(world,origin,U);
  const targets=[
    ['exit',spots.exit],['chest',spots.chest],
    ['bed',rest.bed.stand], ...rest.desk.seats.map(s=>['desk',s.stand]),
    ['wardrobe',rest.wardrobe],['cottageChart',{x:0,z:U.D/2-4.35}],
  ];
  for (const [tag,p] of targets) {
    w.x=origin.x+p.x; w.z=origin.z+p.z;
    assert.ok(!world.blocked(w.x,w.z),tag+' usable');
    assert.ok(canReach(p),tag+' reachable from entrance');
    assert.equal(prompt(),tag);
    if (tag==='desk' || tag==='bed') {
      assert.ok(houses.act(tag));
      assert.equal(prompt(),'getup');
      w.camHook();
      assert.ok(camera.position.distanceTo(new THREE.Vector3(w.x,w.y+1,w.z))>1);
      const focus=houses.rest.focus();
      for(const pitch of [-.45,.16,.65]) for(let n=0;n<24;n++) {
        const lens=cottageCamera(U,origin,focus,n*Math.PI/12,pitch,4.4);
        assert.ok(Math.hypot(lens.x-focus.x,lens.y-focus.y-focus.look,lens.z-focus.z)>1);
        assert.ok(!U.colliders.some(c=>Math.abs(lens.x-origin.x-c.x)<c.w/2 &&
          Math.abs(lens.z-origin.z-c.z)<c.d/2 && lens.y-origin.y<c.top));
      }
      assert.ok(houses.act('getup'));
      assert.equal(w.x,origin.x+p.x);
      assert.equal(w.z,origin.z+p.z);
    }
    if (tag==='wardrobe') { houses.act(tag);assert.deepEqual(opened,['cabin']); }
    if (tag==='cottageChart') {
      assert.ok(houses.act(tag));
      const chart=room.getObjectByName('hs_decor_chart');
      assert.ok(chart.visible && chart.position.x<0);
      assert.ok(houses.act(tag));
      assert.ok(chart.position.x>0);
      assert.ok(houses.act('cottageChartStow'));
      assert.ok(!chart.visible);
    }
  }
  const edgeX=U.W/2-.56, edgeZ=U.D/2-.56;
  const samples=[...targets.map(t=>t[1]), {x:0,z:0},{x:0,z:edgeZ},{x:edgeX,z:0},{x:-edgeX,z:-edgeZ}];
  for (const p of samples) {
    if (world.blocked(origin.x+p.x,origin.z+p.z)) continue;
    for(const h of [.14,2.45]) for(const pitch of [-.45,.16,.65]) for(let n=0;n<24;n++){
      const f={x:origin.x+p.x,y:origin.y+h,z:origin.z+p.z,look:1.35,up:1.7,dMin:4.2,dMax:4.8};
      const lens=cottageCamera(U,origin,f,n*Math.PI/12,pitch,4.4);
      assert.ok(Math.abs(lens.x-origin.x)<=U.W/2-.46);
      assert.ok(Math.abs(lens.z-origin.z)<=U.D/2-.46);
      assert.ok(lens.y-origin.y>.9 && lens.y-origin.y<U.H-.5);
      assert.ok(Math.hypot(lens.x-f.x,lens.y-f.y-f.look,lens.z-f.z)>1,'camera clears head');
      for(const c of U.colliders) {
        assert.ok(Math.abs(lens.x-origin.x-c.x)>c.w/2 || Math.abs(lens.z-origin.z-c.z)>c.d/2 ||
          lens.y-origin.y>c.top,'camera clears furniture');
      }
    }
  }
  houses.exitHouse();
  assert.equal(houses.inHouse,false);
  assert.equal(w.camHook,noop);
  assert.equal(scene.getObjectByName('house_interior'),undefined);
  assert.equal(world.water(w.x,w.z),1);
  delete globalThis.PFP_MM;
  delete globalThis.document;
});

test('still placement accepts a pre-reserved corner and never adds a blocker if disabled',()=>{
  const room=new THREE.Group();
  room.userData={W:10,D:9,spots:{},colliders:[{x:4.3,z:-2.9,w:1.3,d:2}]};
  assert.throws(()=>installCottageStill(room,()=>{throw new Error('unavailable');}),/unavailable/);
  assert.equal(room.userData.spots.still,undefined);
  assert.equal(room.userData.colliders.length,1);
  installCottageStill(room,makeStill);
  assert.equal(room.userData.colliders.length,1);
  assert.ok(room.userData.spots.still.z<0);
});
