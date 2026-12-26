import '../helpers/threeRegister.mjs';
import {readFileSync} from 'node:fs';
const T=await import('three');
import test from 'node:test';
import assert from 'node:assert/strict';
const gradient={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
const classes=new Set();
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:k=>classes.has(k),add:(...xs)=>xs.forEach(x=>classes.add(x))}}};
globalThis.location={hostname:'127.0.0.1',search:'',href:'http://127.0.0.1'};
globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};
globalThis.window=globalThis;globalThis.fetch=async()=>{throw Error('Local geometry fixture only.');};
globalThis.Image=class{set src(v){this.onerror?.();}};
const {KIT}=await import('../../js/shipKit.js');
KIT.ready=true;
const {compilePreview,TRAITS}=await import('../../js/upgradeVisuals.js');
const {pvpSkin}=await import('../../js/pvpSkins.js');
const {disposeShip}=await import('../../js/ships.js');
const {deckCrewContacts}=await import('../../js/crew.js');
const {mountDeckSurface,isExposedFishingDeck}=await import('../../js/dock/deckWalk.js');
const {createWalker}=await import('../../js/onfoot/walker.js');
const {holdStairLayer,plankWalkOff}=await import('../../js/shipAccess.js');

// Use the very dispatch that the dock passes to Walker, with stock compiled
// hull surfaces. Provider is the minimal isolated seam: no server/game/HUD.
const dockSource=readFileSync(new URL('../../js/dock/index.js',import.meta.url),'utf8');
const buildWorld=new Function('plankWalkOff','world','walker','deckWalk','shoreJump','ropeSwimGuard',
  'const game={t:1000},lastHitT=-Infinity,HULL_COMBAT_LOCK_S=30;'+dockSource.slice(dockSource.indexOf('  const walkWorld=Object.create(world);'),
    dockSource.indexOf('  const shipSwimHull=createShipSwimHull()'))+';return walkWorld;').bind(null,plankWalkOff);

const mountFrame=new Function('THREE','mountDeckSurface','walker','crewLodOf','docking','deckCrewContacts',
  dockSource.slice(dockSource.indexOf('  function accessFrame('),dockSource.indexOf('  function maintainPlank('))+
  ';return accessFrame;');

for(const quality of ['low','high'])
for(const [level,skin] of [[0,'classic'],[1,'classic'],[2,'classic'],[3,'classic'],[4,'classic'],[5,'classic'],[6,'classic'],[6,'golden']])
test(`native ${quality} ${TRAITS.hull[level].name} / ${skin}: cabin storage or lower companionway according to hull class`,()=>{
  const ship=compilePreview({hull:level,cannons:level,sails:level},{quality,flagMap:new T.Texture(),skin:pvpSkin(skin),pvp:true});
  try {
    const yaw=.73;
    ship.rotation.y=yaw;ship.position.set(19,.22,-37);ship.updateMatrixWorld(true);
    const body=ship.userData.body.getObjectByName('pvpLift')||ship.userData.body;
    const {x,y,z}=body.getWorldPosition(new T.Vector3());
    const scale=body.getWorldScale(new T.Vector3());
    const r=ship.userData.captainRoute,p=r.plan,h=p.hold,F=p.stair;
    let walker;
    const D=mountFrame(T,mountDeckSurface,{get w(){return walker?.w;}},()=>null,{},deckCrewContacts)({mesh:ship,yaw},false);
    const {frame}=D;
    assert.equal(frame.scale,scale.x);

    const S=D.surface;
    const groundWorld={stairContact:(x,z,floor)=>x===12&&z===15&&floor===9};
    const world=buildWorld(groundWorld,{get w(){return walker?.w;}},D,null,null);
    const camera=new T.PerspectiveCamera(), actor=new T.Group();
    walker=createWalker({camera,canvas:{addEventListener(){}},world,pirate:{object:actor,update(){}},low:quality==='low'});
    const W=walker.w, dt=quality==='low'?1/30:1/60;
    if(level<3){
      assert.equal(h,null);assert.equal(F,null);assert.ok(p.storage);
      r.door.closed=false;
      const tx=p.storage.x-.48,tz=p.storage.z;
      const [ax,ay,az]=S.global(tx,p.floor,tz-.54);
      W.y=ay;walker.enter(ax,az,yaw);
      walker.onKey({code:'KeyW'},true);
      let steps=0;
      while(S.local(W.x,W.z)[1]<tz-.05&&steps++<100){
        walker.update(dt);assert.ok(!W.air&&!W.swim&&!W.ride);
      }
      walker.onKey({code:'KeyW'},false);
      assert.ok(steps<100,'walk to cabin chest on real continuous deck');
      assert.ok(Math.abs(S.local(W.x,W.z)[1]-tz)<.16);
      assert.equal(S.deck.at(...S.local(W.x,W.z),p.floor)?.stage,'room');
      return;
    }
    const [ax,ay,az]=S.global(F.x,F.top,h.near);
    W.y=ay;walker.enter(ax,az,yaw);
    const model=ship.getObjectByName('captain-quarters');
    const tread=()=>{
      const [u,v]=S.local(W.x,W.z), q=holdStairLayer(p,u,v);
      if(!q)return null;
      const target=body.localToWorld(new T.Vector3(u,q.y,v));
      const ray=new T.Raycaster(target.clone().add(new T.Vector3(0,.075,0)),new T.Vector3(0,-1,0),0,.15);
      const hit=ray.intersectObject(model,true).find(h=>Math.abs(h.point.y-target.y)<.006);
      if(!hit)return null;
      return hit.point.y;
    };
    for(const [direction,target,expectedFloor] of [[1,h.foot,F.low],[-1,h.near,F.top]]){
      W.camYaw=W.yaw=yaw+(direction<0?Math.PI:0);
      walker.onKey({code:'KeyW'},true);
      let steps=0, samples=0, gap=0;
      while(direction*(S.local(W.x,W.z)[1]-target)<-.042&&steps++<110){
        walker.update(dt);
        assert.ok(!W.air&&!W.swim&&!W.ride,'walks on a solid tread throughout');
        const hit=tread();
        if(hit!==null){samples++;gap=Math.max(gap,Math.abs(W.y-hit));}
      }
      walker.onKey({code:'KeyW'},false); for(let i=0;i<18;i++)walker.update(dt);
      assert.ok(steps<110&&samples>=12,`traversed the complete flight: ${steps} frames, ${samples} actual tread rays`);
      assert.ok(gap<.012,`tread clearance error ${gap.toFixed(5)} m, direction ${direction}`);
      assert.ok(Math.abs(W.body.last-(frame.y+expectedFloor*scale.y))<.005,'lands on the intended floor');
    }
    const mid=F.bottomZ-(F.bottomZ-F.topZ)*.35;
    const stair=holdStairLayer(p,F.x,mid), [sx,sy,sz]=S.global(F.x,stair.y,mid);
    assert.equal(world.stairContact(sx,sz,sy),true);
    assert.equal(world.stairContact(sx,sz,sy+.35),false,'no snap to another layer');
    D.visit={};
    assert.equal(world.stairContact(sx,sz,sy),false,'visitor does not acquire hold contact');
    const [tx,,tz]=S.global(F.x,F.top,F.topZ+.06);
    assert.equal(world.blocked(tx,tz,ax,az),true, "visitor lower hold boundary is unchanged");
    delete D.visit;
    D.dockJump={};
    assert.equal(world.stairContact(sx,sz,sy),false,'dock jump landing remains in its own floor resolver');
    delete D.dockJump;
    S.freezeJump(ay);
    assert.equal(world.stairContact(sx,sz,sy),false,'ordinary jump retains its takeoff floor');
    S.freezeJump(null);
    assert.equal(buildWorld(groundWorld,{w:W},null,null,null).stairContact(12,15,9),true,'shore contact preserved');
  }finally {disposeShip(ship);}
});

const {makeBoarding,climb,shipRailJump}=await import('../../js/shipAccess.js');
const {updateHoldWater,HOLD_MASK_SAMPLES}=await import('../../js/dock/holdWater.js');
const livePoint=new Function('THREE',
  dockSource.slice(dockSource.indexOf('  function liveShipPoint('),dockSource.indexOf('  function stopDeckWalk('))+
  ';return liveShipPoint;')(T);

for(const quality of ['low','high'])test(`native ${quality} Golden: real deck, mirrored planks and rope ladders use the same frame as camera`,()=>{
  const ship=compilePreview({hull:6,cannons:8,sails:6},{quality,flagMap:new T.Texture(),skin:pvpSkin('golden'),pvp:true});
  try{
    const yaw=-1.13; ship.rotation.y=yaw;ship.position.set(-36,.62,72);ship.updateMatrixWorld(true);
    let W={body:{},keys:{}};
    const D=mountFrame(T,mountDeckSurface,{get w(){return W;}},()=>null,{},deckCrewContacts)({mesh:ship,yaw},false), S=D.surface;
    const pilot=createWalker({camera:new T.PerspectiveCamera(),canvas:{addEventListener(){}},world:S,
      pirate:{object:new T.Group(),update(){}},low:quality==='low'});
    W=pilot.w;
    const root=D.deckFrame, actual=(x,y,z)=>root.localToWorld(new T.Vector3(x,y,z));
    const realPosition=(x,y,z)=>actual(x,y,z).distanceTo(new T.Vector3(...S.global(x,y,z)));
    assert.ok(realPosition(-1,2,-6)<1e-6,'stable yaw frame matches all three authored scale axes');
    const route=S.deck.route, h=route.plan.hold, plen=ship.userData.walkInfo.boardingBay.plank;
    const [bx,,bz]=S.global(8,0,plen.z);
    const wet={ground:()=>-12,deckAt:()=>null,water:()=>0,blocked:()=>false};
    const B=D.bridge=makeBoarding(D,{ashore:{x:bx,z:bz}},wet);assert.ok(B);
    try{
      ship.updateMatrixWorld(true);
      for(const L of B.ladders){
        const side=L.side;
        const pos=actual(side*(plen.end-.26),plen.y,plen.z);
        const ray=new T.Raycaster(pos.clone().add(new T.Vector3(0,.08,0)),new T.Vector3(0,-1,0),0,.12);
        const hit=ray.intersectObject(ship,true).find(q=>Math.abs(q.point.y-pos.y)<.008);
        assert.ok(hit,'ray sees real permanent plank ahead of the rope');
        W.y=pos.y;assert.ok(Math.abs(S.ground(pos.x,pos.z)-hit.point.y)<.008);
        assert.equal(S.deck.at(...S.local(pos.x,pos.z),plen.y)?.stage,'plank');
        const launch=actual(side*(plen.start-.20),plen.y,plen.z);
        W.y=launch.y;pilot.enter(launch.x,launch.z,yaw+side*Math.PI/2);
        pilot.onKey({code:'KeyW'},true);
        const dt=quality==='low'?1/30:1/60;
        for(let i=0;i<120&&side*S.local(W.x,W.z)[0]<plen.end-.25;i++)pilot.update(dt);
        pilot.onKey({code:'KeyW'},false);
        assert.ok(side*S.local(W.x,W.z)[0]>=plen.end-.25&&!W.air&&!W.swim,
          'native walker crosses directly from ship deck to the real plank');
        [W.x,W.y,W.z]=pos.toArray();W.camYaw=yaw+side*Math.PI/2;W.keys.KeyW=true;
        const J=shipRailJump(D,W,wet);
        assert.ok(J?.onDeck(pos.x,pos.z));assert.ok(Math.abs(J.floor(pos.x,pos.z)-hit.point.y)<.008);
        const over=actual(side*(plen.end+.18),plen.y,plen.z);
        assert.ok(J.outside(over.x,over.z));
        const rope=actual(L.R.x,L.R.y-1,L.R.z);
        [W.x,W.y,W.z]=rope.toArray();
        const rider=new T.Group();
        assert.ok(climb(D,W,rider,[L.R,L.L],-side*Math.PI/2));
        const ladderMesh=D.deckFrame.getObjectByName('ship-rope-boarding-ladders');
        const a=actual(L.R.x-side*.3,L.R.y-.46,L.R.z), b=actual(L.R.x+side*.3,L.R.y-.46,L.R.z);
        assert.ok(new T.Raycaster(a,b.clone().sub(a).normalize(),0,a.distanceTo(b)).intersectObject(ladderMesh,true).length>0,'rider is next to real rope rung');
        for(let i=0;W.ride&&i<200;i++)W.ride(1/60);
        assert.ok(!W.ride,'rope control reached visible deck landing');
        assert.ok(actual(L.L.x,L.L.y,L.L.z).distanceTo(new T.Vector3(W.x,W.y,W.z))<1e-6);
        const landing=S.deck.at(L.L.x,L.L.z,L.L.y);
        assert.ok(isExposedFishingDeck(D,W),'same corrected deck layer drives exposed-deck checks');
        assert.equal(landing.stage,'deck');
        const feet=actual(L.L.x,landing.y,L.L.z);
        const deckRay=new T.Raycaster(feet.clone().add(new T.Vector3(0,.09,0)),new T.Vector3(0,-1,0),0,.18);
        assert.ok(deckRay.intersectObject(ship,true).some(q=>Math.abs(q.point.y-feet.y)<.06),'visible deck beneath rope exit');
      }
      const hold=actual(h.footX,route.plan.low,h.foot);
      [W.x,W.y,W.z]=hold.toArray();
      const eye=hold.clone().add(new T.Vector3(0,1.5,0));
      const far=actual(h.footX+7,route.plan.low+1.5/D.frame.scaleY,h.foot);
      const camera=far.clone();
      S.camClamp(camera,eye.x,eye.y,eye.z);
      const wallRay=new T.Raycaster(far,eye.clone().sub(far).normalize(),0,far.distanceTo(eye));
      const wall=wallRay.intersectObject(ship,true)[0];
      assert.ok(wall&&camera.distanceTo(eye)<wall.point.distanceTo(eye),
        'chase camera stops inside visible hull side');
      const u={
        uHold:{value:new T.Vector4()},uHoldSide:{value:new T.Vector4()},uHoldAxis:{value:new T.Vector2()},
        uCargoRange:{value:new T.Vector3()},uCargoLocal:{value:new T.Matrix4()},
        uCargoProfile:{value:Array.from({length:HOLD_MASK_SAMPLES},()=>new T.Vector4())},
        uCargoHatch:{value:new T.Vector4()}
      };
      updateHoldWater(u,D,W);
      assert.ok(u.uCargoRange.value.y>0,'real lower hold uses its existing narrow water mask');
      assert.ok(hold.clone().applyMatrix4(u.uCargoLocal.value).distanceTo(new T.Vector3(h.footX,route.plan.low,h.foot))<1e-6);
      assert.equal(isExposedFishingDeck(D,W),false,'cargo floor does not become the deck');
      [W.x,W.y,W.z]=actual(0,route.door.y,route.door.z+.50).toArray();
      updateHoldWater(u,D,W);
      assert.equal(u.uCargoRange.value.y,0,'no hold mask on exposed approach');
      [W.x,W.y,W.z]=hold.toArray();
      const originalCamera=camera.clone(), localFoot=new T.Vector3(h.footX,route.plan.low,h.foot);
      ship.position.y+=.44;ship.rotation.set(.021,yaw+.28,-.032,'YXZ');ship.updateMatrixWorld(true);
      const shifted=livePoint(D,W.x,W.y,W.z);
      assert.ok(root.localToWorld(localFoot).distanceTo(shifted)<1e-6,'live actor projection applies hull pose once');
      updateHoldWater(u,D,W);
      assert.ok(u.uCargoRange.value.y>0&&shifted.clone().applyMatrix4(u.uCargoLocal.value)
        .distanceTo(new T.Vector3(h.footX,route.plan.low,h.foot))<1e-6,'water mask follows live hull pose');
      camera.add(shifted.clone().sub(hold));
      assert.ok(camera.clone().sub(shifted).distanceTo(originalCamera.sub(hold))<1e-6,'chase camera retains its walk-frame offset during buoyancy');
    }finally{B.remove();}
  }finally{disposeShip(ship);}
});

const visitDoor=new Function('walker','deckWalk','visitorShip','game','lastHitT','HULL_COMBAT_LOCK_S',
  dockSource.slice(dockSource.indexOf('  function useDoor('),dockSource.indexOf('  function restAt('))+
  ';return useDoor;');

for(const quality of ['low','high'])test(`native ${quality} invited Golden visitor walks through the correct cabin doorway but not into cargo`,()=>{
  const ship=compilePreview({hull:6,cannons:8,sails:6},{quality,flagMap:new T.Texture(),skin:pvpSkin('golden'),pvp:true});
  try{
    const yaw=.57;ship.position.set(13,.38,33);ship.rotation.y=yaw;ship.updateMatrixWorld(true);
    let walker;
    const D=mountFrame(T,mountDeckSurface,{get w(){return walker?.w;}},()=>null,{},deckCrewContacts)({mesh:ship,yaw},false);
    D.visit={id:'fixture-captain',b:{id:'fixture-berth'}};
    const S=D.surface,r=S.deck.route,p=r.plan;
    const world=buildWorld({}, {get w(){return walker?.w;}},D,null,null);
    walker=createWalker({camera:new T.PerspectiveCamera(),canvas:{addEventListener(){}},world,
      pirate:{object:new T.Group(),update(){}},low:quality==='low'});
    const W=walker.w, dt=quality==='low'?1/30:1/60;
    const [x,y,z]=S.start;
    W.y=y;walker.enter(x,z,yaw+Math.PI);
    walker.onKey({code:'KeyW'},true);
    for(let i=0;i<25;i++)walker.update(dt);
    walker.onKey({code:'KeyW'},false);
    assert.ok(S.local(W.x,W.z)[1]>r.door.z+.30,'closed door blocks visiting walker');
    const toggle=visitDoor(walker,D,()=>({mesh:ship}),{t:100},0,5);
    toggle();assert.equal(r.door.closed,false);
    walker.onKey({code:'KeyW'},true);
    for(let i=0;i<100&&S.local(W.x,W.z)[1]>p.end-.46;i++)walker.update(dt);
    walker.onKey({code:'KeyW'},false);
    const [u,v]=S.local(W.x,W.z);
    assert.equal(S.deck.at(u,v,p.floor)?.stage,'room','open door leads to the native room surface');
    const [tx,,tz]=S.global(p.stair.x,p.stair.top,p.stair.topZ+.06);
    assert.ok(world.blocked(tx,tz,W.x,W.z),'no change to captain-only companionway');
  }finally{disposeShip(ship);}
});
