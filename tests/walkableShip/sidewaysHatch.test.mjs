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
const {mountDeckSurface,isExposedFishingDeck}=await import('../../js/dock/deckWalk.js');
const {createWalker}=await import('../../js/onfoot/walker.js');
const {holdStairLayer}=await import('../../js/shipAccess.js');

// Use the very dispatch that the dock passes to Walker, with stock compiled
// hull surfaces. Provider is the minimal isolated seam: no server/game/HUD.
const dockSource=readFileSync(new URL('../../js/dock/index.js',import.meta.url),'utf8');
const buildWorld=new Function('world','walker','deckWalk','shoreJump','ropeSwimGuard',
  dockSource.slice(dockSource.indexOf('  const walkWorld=Object.create(world);'),
    dockSource.indexOf('  const shipSwimHull=createShipSwimHull()'))+';return walkWorld;');

const mountFrame=new Function('THREE','mountDeckSurface','walker','crewLodOf','docking',
  dockSource.slice(dockSource.indexOf('  function accessFrame('),dockSource.indexOf('  function maintainPlank('))+
  ';return accessFrame;');


const {updateHoldWater,HOLD_MASK_SAMPLES}=await import('../../js/dock/holdWater.js');
const {cargoFloor}=await import('../../js/shipAccess.js');
const {crewLodOf}=await import('../../js/crew.js');
function waterUniforms(){return {uHold:{value:new T.Vector4()},uHoldSide:{value:new T.Vector4()},uHoldAxis:{value:new T.Vector2()},uCargoRange:{value:new T.Vector3()},uCargoLocal:{value:new T.Matrix4()},uCargoProfile:{value:Array.from({length:HOLD_MASK_SAMPLES},()=>new T.Vector4())},uCargoHatch:{value:new T.Vector4()},uCargoHatch2:{value:new T.Vector4()}};}
for(const quality of ['low','high'])for(const heavy of [false,true])test(quality+' '+(heavy?'fitted':'stock')+' native sideways staircase: each hull, deck to bottom and back with exact tread feet',()=>{
 for(let hull=0;hull<=6;hull++){
 const levels=heavy?{hull,cannons:8,sails:6,reload:6,armor:6,range:6}:{hull};
 const ship=compilePreview(levels,{quality,flagMap:new T.Texture(),skin:pvpSkin(heavy?'golden':'classic'),pvp:true});
 try{
 const p=ship.userData.captainRoute.plan,L=p.hold?.stairs;
 if(hull<3){assert.equal(p.hold,null);assert.equal(L,undefined);assert.ok(p.storage);continue;}
 assert.ok(L&&L.axis==='x', 'actual transverse flight hull '+hull);
 const yaw=.73;ship.rotation.y=yaw;ship.position.set(19,.22,-37);ship.updateMatrixWorld(true);
 let pilot;const D=mountFrame(T,mountDeckSurface,{get w(){return pilot?.w;}},crewLodOf,{})({mesh:ship,yaw},false),S=D.surface;
 const root=D.deckFrame,model=ship.getObjectByName('captain-quarters'),camera=new T.PerspectiveCamera(),actor=new T.Group();
 pilot=createWalker({camera,canvas:{addEventListener(){}},world:S,pirate:{object:actor,update(){}},low:quality==='low'});const W=pilot.w;
 const dt=quality==='low'?1/30:1/60,head=L.topX-.25,foot=L.bottomX+.32;
 assert.equal(S.deck.at(head,L.z,L.top)?.stage,'deck','top standing space hull '+hull);
 assert.equal(S.deck.at(foot,L.z,L.low)?.stage,'hold','bottom central landing hull '+hull);
 assert.ok(cargoFloor(p,foot,L.z)!==null);
 // Every center tread is real wood, no guardrails above the hatch.
 for(let i=0;i<L.count;i++){
  const x=L.topX+(i+.5)*(L.bottomX-L.topX)/L.count,q=holdStairLayer(p,x,L.z);
  assert.equal(q.stage,'holdStairs');assert.ok(!S.deck.layers(x,L.z).some(e=>e.stage==='deck'));
  const pt=root.localToWorld(new T.Vector3(x,q.y,L.z)),ray=new T.Raycaster(pt.clone().add(new T.Vector3(0,.07,0)),new T.Vector3(0,-1,0),0,.14);
  assert.ok(ray.intersectObject(model,true).some(h=>Math.abs(h.point.y-pt.y)<.007),'visible tread hull '+hull+' '+i);
 }
 const u=waterUniforms();
 for(const eye of [false,true]){
  const start=S.global(head,L.top,L.z);W.y=start[1];pilot.enter(start[0],start[2],yaw+Math.PI/2);W.eyeView=eye;
  updateHoldWater(u,D,W);assert.ok(u.uCargoRange.value.y>0,'deck hatch viewport projects real dry cargo volume');
  assert.deepEqual(u.uCargoHatch2.value.toArray(),[L.x,L.hx+.018,L.z-L.hz-.009,L.z+L.hz+.02]);
  for(const [dir,end,floor] of [[1,foot,L.low],[-1,head,L.top]]){
   W.camYaw=W.yaw=yaw+dir*Math.PI/2;W.look=Infinity;
   pilot.onKey({code:'KeyW'},true);let frames=0,samples=0,gap=0;
   while(dir*(S.local(W.x,W.z)[0]-end)<-.035&&frames++<180){
    pilot.update(dt);assert.ok(!W.air&&!W.swim&&!W.ride,'walk, not fall/splash hull '+hull);
    const [x,z]=S.local(W.x,W.z),q=holdStairLayer(p,x,z);
    if(q){samples++;gap=Math.max(gap,Math.abs(actor.position.y-S.global(x,q.y,z)[1]));}
   }
   pilot.onKey({code:'KeyW'},false);for(let i=0;i<10;i++)pilot.update(dt);
   assert.ok(frames<180&&samples>=8,JSON.stringify({hull,heavy,eye,dir,frames,samples,local:S.local(W.x,W.z),want:end,body:W.body.last,top:L.top,low:L.low}));
   assert.ok(gap<.025,JSON.stringify({hull,heavy,eye,dir,gap}));
   assert.ok(Math.abs(W.body.last-S.global(end,floor,L.z)[1])<.04);
  }
 }
 }finally{disposeShip(ship);}
 }
});

test('every paid cannon row on each actual cargo hull keeps a viable transverse flight and lower exit',()=>{
 for(let hull=3;hull<=6;hull++)for(let cannons=0;cannons<=8;cannons++){
  const mesh=compilePreview({hull,cannons,sails:cannons%2?6:hull,range:6,armor:5,reload:6},{quality:'low',flagMap:new T.Texture(),skin:pvpSkin('classic'),pvp:true});
  try{
    const p=mesh.userData.captainRoute.plan,L=p.hold.stairs;
    assert.equal(L?.axis,'x',JSON.stringify({hull,cannons}));
    const W={body:{}},frame={x:0,y:0,z:0,yaw:0,scale:1},S=mountDeckSurface(mesh.userData,frame,()=>W,crewLodOf(mesh.userData.body)?.userData.seats);
    const head=L.topX-.22,foot=L.bottomX+.3;
    assert.equal(S.deck.at(head,L.z,L.top)?.stage,'deck',JSON.stringify({hull,cannons,head:L}));
    assert.equal(S.deck.at(foot,L.z,L.low)?.stage,'hold',JSON.stringify({hull,cannons,foot:L}));
    [W.x,W.y,W.z]=S.global(head,L.top,L.z);
    for(let i=0;i<90;i++){
      const x=head+(foot-head)*(i+1)/90;
      S.layer(W.y);assert.equal(S.blocked(x,L.z,W.x,W.z),false,JSON.stringify({hull,cannons,x,z:L.z}));
      W.x=x;W.z=L.z;W.y=W.body.last=W.body.y=S.ground(x,L.z);
    }
  }finally{disposeShip(mesh);}
 }
});
