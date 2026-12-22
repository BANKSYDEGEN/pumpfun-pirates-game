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

// Use the very dispatch that the dock passes to Walker, with stock compiled
// hull surfaces. Provider is the minimal isolated seam: no server/game/HUD.
const dockSource=readFileSync(new URL('../../js/dock/index.js',import.meta.url),'utf8');
const buildWorld=new Function('world','walker','deckWalk','shoreJump','ropeSwimGuard',
  dockSource.slice(dockSource.indexOf('  const walkWorld=Object.create(world);'),
    dockSource.indexOf('  const shipSwimHull=createShipSwimHull()'))+';return walkWorld;');

const mountFrame=new Function('THREE','mountDeckSurface','walker','crewLodOf','docking',
  dockSource.slice(dockSource.indexOf('  function accessFrame('),dockSource.indexOf('  function maintainPlank('))+
  ';return accessFrame;');


const jumpHeight=new Function('deckWalk','shoreJump',dockSource.match(/walkWorld\.jumpHeight=(.+?);/)[1].replace(/^/,'return '));
const outerDeck=new Set(['deck','stairs','quarter','quarterBridge','upperStairs','helm','forecastle','plank']);
for(const quality of ['low','high'])
for(const [level,skin] of [[0,'classic'],[1,'classic'],[2,'classic'],[3,'classic'],[4,'classic'],[5,'classic'],[6,'classic'],[6,'golden']])
test(`actual ${quality} ${TRAITS.hull[level].name} / ${skin}: roof-rail jump reaches only the clear lower deck`,()=>{
  const levels=skin==='golden'?{hull:6,cannons:8,sails:6,range:6,armor:6,reload:6}:{hull:level,cannons:level,sails:level,range:2};
  const ship=compilePreview(levels,{quality,flagMap:new T.Texture(),skin:pvpSkin(skin),pvp:true});
  try {
    const yaw=.73;
    ship.position.set(19,.22,-37);ship.rotation.y=yaw;ship.updateMatrixWorld(true);
    let walker;
    const D=mountFrame(T,mountDeckSurface,{get w(){return walker?.w;}},()=>null,{})({mesh:ship,yaw},false);
    const S=D.surface,R=S.deck.route,door=R.door.z,top=R.lower.top;
    const world=buildWorld({stairContact:()=>false},{get w(){return walker?.w;}},D,null,null);
    world.jumpHeight=jumpHeight(D,null);
    const actor=new T.Group(),camera=new T.PerspectiveCamera(),dt=quality==='low'?(skin==='golden'?.05:1/30):1/60;
    walker=createWalker({camera,canvas:{addEventListener(){}},world,pirate:{object:actor,update(){}},low:quality==='low'});
    const W=walker.w,scale=D.frame.scaleY;
    const upperWorldY=D.frame.y+top*scale;
    if(skin==='golden')assert.ok(Math.abs(scale-1.30752)<1e-6,'matches the actual max-upgrade native Golden deck');
    assert.equal(world.jumpHeight(),undefined,'no special jump height outside the qualified corridor');
    const rayDeck=(x,y,z,expectedY)=>{
      const p=D.deckFrame.localToWorld(new T.Vector3(x,y,z));
      return new T.Raycaster(p.clone().add(new T.Vector3(0,.07,0)),new T.Vector3(0,-1,0),0,.14)
        .intersectObject(ship,true).some(h=>Math.abs(h.point.y-expectedY)<.014);
    };
    const state=()=>{
      const [x,z]=S.local(W.x,W.z);
      return {x,z,q:S.deck.at(x,z,(W.body.y-D.frame.y)/scale),y:W.body.y,air:W.body.air};
    };
    const put=(x)=>{
      let z=null;
      for(let k=R.lower.toZ-1.6;k<door-.20;k+=.015){
        const q=S.deck.layers(x,k).filter(q=>outerDeck.has(q.stage)).sort((a,b)=>b.y-a.y)[0];
        if(q?.stage==='quarterBridge'&&Math.abs(q.y-top)<.001)z=k;
      }
      assert.notEqual(z,null,'stock roof has valid takeoff');
      const [wx,wy,wz]=S.global(x,top,z);
      W.y=wy;walker.enter(wx,wz,yaw);W.camYaw=W.yaw=yaw;W.look=Infinity;
      assert.equal(state().q?.stage,'quarterBridge');
      assert.ok(rayDeck(x,top,z,wy),'takeoff deck is rendered');
      return z;
    };
    const forward=down=>walker.onKey({code:'KeyW'},down);
    const land=(x,stopAtSill=false)=>{
      const z=put(x);forward(true);walker.onKey({code:'Space'},true);S.freezeJump(W.y);
      let prior=state(),crossed=false,air=0,released=false;
      for(let i=0;i<110;i++){
        walker.update(dt);
        const now=state();
        if(prior.z<door&&now.z>=door){
          assert.ok(Math.min(prior.y,now.y)>=upperWorldY+.90*scale,'feet clear the actual brass rail');
          crossed=true;
        }
        if(stopAtSill&&!released&&now.z>door+.14){
          forward(false);walker.clearPlanarMotion();released=true;
        }
        prior=now;air+=+now.air;
        if(air&&!now.air)break;
      }
      S.freezeJump(null);forward(false);walker.onKey({code:'Space'},false);
      const final=state();assert.ok(air*dt>.35&&!final.air&&!W.swim);
      return {initialZ:z,final,crossed,released};
    };
    const whole=land(0);
    if(level<2){
      assert.equal(whole.crossed,false,'compact unsupported roof span remains closed');
      assert.equal(whole.final.q?.stage,'quarterBridge');
      return;
    }
    assert.ok(whole.crossed&&whole.final.z>door+.5);
    assert.equal(whole.final.q?.stage,'deck');
    assert.ok(rayDeck(whole.final.x,whole.final.q.y,whole.final.z,actor.position.y),'feet contact the actual lower planks');
    const outer=land(.38);
    assert.equal(outer.crossed,false,'lane beside a rail post is still closed');
    assert.equal(outer.final.q?.stage,'quarterBridge');
    put(0);forward(true);for(let i=0;i<25;i++)walker.update(dt);forward(false);
    assert.ok(state().z<door-.14,'normal walking cannot cross the rail');
    const short=land(0,true);
    assert.ok(short.crossed&&short.released);
    assert.ok(short.final.z>=door+.12&&short.final.z<door+.48,'stopped above the real lower door-approach plank');
    const low=ship.userData.walkInfo.deckY(short.final.z);
    assert.ok(rayDeck(short.final.x,low,short.final.z,actor.position.y),'early lower contact has real visible plank, not a phantom layer');
    walker.onKey({code:'KeyS'},true);for(let i=0;i<14;i++)walker.update(dt);walker.onKey({code:'KeyS'},false);
    assert.ok(state().z>=door+.095-1e-7,'lower contact cannot walk back through the closed door or into the hold');
    forward(true);for(let i=0;i<20;i++)walker.update(dt);forward(false);
    assert.ok(state().z>door+.55&&state().q?.stage==='deck','release before landing does not leave the player stuck in the narrow approach');
  }finally{disposeShip(ship);}
});
