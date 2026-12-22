import '../helpers/threeRegister.mjs';
import {readFileSync} from 'node:fs';
const T=await import('three');
import test from 'node:test';
import assert from 'node:assert/strict';
const gradient={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:()=>false}}};
globalThis.location={hostname:'127.0.0.1',search:'',href:'http://127.0.0.1'};
globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};
globalThis.window=globalThis;globalThis.fetch=async()=>{throw Error('Local geometry fixture only.');};
globalThis.Image=class{set src(v){this.onerror?.();}};
const {KIT}=await import('../../js/shipKit.js');
KIT.ready=true;
const {compilePreview,TRAITS}=await import('../../js/upgradeVisuals.js');
const {pvpSkin}=await import('../../js/pvpSkins.js');
const {disposeShip}=await import('../../js/ships.js');
const {mountDeckSurface}=await import('../../js/dock/deckWalk.js');
const {createWalker}=await import('../../js/onfoot/walker.js');
const {holdStairLayer}=await import('../../js/shipAccess.js');

// Use the very dispatch that the dock passes to Walker, with stock compiled
// hull surfaces. Provider is the minimal isolated seam: no server/game/HUD.
const dockSource=readFileSync(new URL('../../js/dock/index.js',import.meta.url),'utf8');
const buildWorld=new Function('world','walker','deckWalk','shoreJump','ropeSwimGuard',
  dockSource.slice(dockSource.indexOf('  const walkWorld=Object.create(world);'),
    dockSource.indexOf('  const shipSwimHull=createShipSwimHull()'))+';return walkWorld;');

for(const quality of ['low','high'])
for(const [level,skin] of [[0,'classic'],[1,'classic'],[2,'classic'],[3,'classic'],[4,'classic'],[5,'classic'],[6,'classic'],[6,'golden']])
test(`native ${quality} ${TRAITS.hull[level].name} / ${skin}: down to hold and back up on the visible companionway`,()=>{
  const ship=compilePreview({hull:level,cannons:level,sails:level},{quality,flagMap:new T.Texture(),skin:pvpSkin(skin),pvp:true});
  try {
    const yaw=.73;
    ship.rotation.y=yaw;ship.position.set(19,.22,-37);ship.updateMatrixWorld(true);
    const body=ship.userData.body.getObjectByName('pvpLift')||ship.userData.body;
    const {x,y,z}=body.getWorldPosition(new T.Vector3());
    const scale=body.getWorldScale(new T.Vector3());
    const frame={x,y,z,yaw,scale:scale.x};
    const uniform=Math.abs(scale.x-scale.y)<1e-6&&Math.abs(scale.x-scale.z)<1e-6;
    const r=ship.userData.captainRoute,p=r.plan,h=p.hold,F=p.stair;
    let walker;
    const D={frame,surface:mountDeckSurface(ship.userData,frame,()=>walker?.w)};
    const S=D.surface;
    const groundWorld={stairContact:(x,z,floor)=>x===12&&z===15&&floor===9};
    const world=buildWorld(groundWorld,{get w(){return walker?.w;}},D,null,null);
    const camera=new T.PerspectiveCamera(), actor=new T.Group();
    walker=createWalker({camera,canvas:{addEventListener(){}},world,pirate:{object:actor,update(){}},low:quality==='low'});
    const W=walker.w, dt=quality==='low'?1/30:1/60;
    const [ax,ay,az]=S.global(F.x,F.top,h.near);
    W.y=ay;walker.enter(ax,az,yaw);
    const model=ship.getObjectByName('captain-quarters');
    // Replacement hulls can scale each axis differently. Find their real
    // tread in its rendered frame separately from the existing uniform
    // collision frame. This regression does not change ship access scaling.
    const tread=()=>{
      const [u,v]=S.local(W.x,W.z), q=holdStairLayer(p,u,v);
      if(!q)return null;
      const target=body.localToWorld(new T.Vector3(u,q.y,v));
      const ray=new T.Raycaster(target.clone().add(new T.Vector3(0,.075,0)),new T.Vector3(0,-1,0),0,.15);
      const hit=ray.intersectObject(model,true).find(h=>Math.abs(h.point.y-target.y)<.006);
      if(!hit)return null;
      return uniform?hit.point.y:S.global(u,q.y,v)[1];
    };
    for(const [direction,target,expectedFloor] of [[1,h.foot,F.low],[-1,h.near,F.top]]){
      W.camYaw=W.yaw=yaw+(direction<0?Math.PI:0);
      walker.onKey({code:'KeyW'},true);
      let steps=0, samples=0, gap=0;
      while(direction*(S.local(W.x,W.z)[1]-target)<-.042&&steps++<110){
        walker.update(dt);
        assert.ok(!W.air&&!W.swim&&!W.ride,'walks on a solid tread throughout');
        const hit=tread();
        if(hit!==null){samples++;gap=Math.max(gap,Math.abs(actor.position.y-hit));}
      }
      walker.onKey({code:'KeyW'},false); for(let i=0;i<18;i++)walker.update(dt);
      assert.ok(steps<110&&samples>=12,`traversed the complete flight: ${steps} frames, ${samples} actual tread rays`);
      assert.ok(gap<.012,`tread clearance error ${gap.toFixed(5)} m, direction ${direction}`);
      assert.ok(Math.abs(W.body.last-(frame.y+expectedFloor*frame.scale))<.005,'lands on the intended floor');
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
