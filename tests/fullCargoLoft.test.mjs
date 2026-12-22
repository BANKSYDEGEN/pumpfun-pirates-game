import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';

// Real geometry and materials, with canvas pixel reads stubbed in Node.
const ctx = new Proxy({}, {get:(_,k) => {
  if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({addColorStop(){}});
  if (k === 'getImageData') return (_,__,w,h) => ({data:new Uint8ClampedArray(w*h*4)});
  if (k === 'measureText') return () => ({width:10});
  return () => {};
}});
globalThis.Image = class { set src(v){ queueMicrotask(()=>this.onerror?.()); } };
globalThis.document = {createElement:()=>({width:64,height:64,style:{},getContext:()=>ctx})};
const {Texture}=await import('three');
const {compilePreview,compileSkinSteps,skinBuildKey}=await import('../js/upgradeVisuals.js');
const {disposeShip,setShipDetail}=await import('../js/ships.js');
const {SKINS}=await import('../js/skins.js');
const {crewU}=await import("../js/crew.js");
const opts = {quality:'low',pvp:true,flagMap:new Texture(),skin:SKINS.find(s=>s.id==='classic')};
const {mountDeckSurface}=await import('../js/dock/deckWalk.js');
const {cargoAt}=await import('../js/shipAccess.js');
const {projectHoldWater,updateHoldWater,HOLD_MASK_SAMPLES}=await import('../js/dock/holdWater.js');
const {Vector3,Vector4,Matrix4,Object3D}=await import('three');
function route(m,fn){
 const p=m.userData.captainRoute.plan,L=p.hold.loft,F=p.stair;
 assert.ok(L&&L.b-L.a>10);
 const frame={x:282,y:1.2,z:-419,yaw:1.24,scale:1.19},W={};
 const S=mountDeckSurface(m.userData,frame,()=>W);
 let prev=S.global(F.x,F.top,p.hold.near);W.y=prev[1];let P=[F.x,p.hold.near];
 const go=(x,z,stage)=>{
  const n=Math.ceil(Math.hypot(x-P[0],z-P[1])/.055), [ox,oz]=P;
  for(let i=1;i<=n;i++){
   const [gx,,gz]=S.global(ox+(x-ox)*i/n,0,oz+(z-oz)*i/n);
   S.layer(W.y);
   assert.equal(S.blocked(gx,gz,prev[0],prev[2]),false,JSON.stringify({x,z,at:[ox+(x-ox)*i/n,oz+(z-oz)*i/n],stage,h:m.userData.len,y:(W.y-frame.y)/frame.scale}));
   W.y=S.ground(gx,gz);prev=[gx,W.y,gz];
  }
  P=[x,z];const y=(W.y-frame.y)/frame.scale;
  if(stage)assert.equal(S.deck.at(x,z,y)?.stage,stage);
 };
 go(F.x,p.hold.foot,'hold');
 const junction=F.bottomZ+.43;
 go(F.x,junction,'hold');go(-.8,junction,'hold');
 go(-.8,p.hold.chest+.45,'hold');
 go(0,p.hold.chest+.45,'hold');
 const broad=(L.a+L.b)*.5,half=cargoAt(p.hold,broad).w;
 go(0,L.b-.35,'hold');go(0,broad,'hold');go(-half+.33,broad,'hold');go(half-.33,broad,'hold');
 assert.ok(!S.deck.layers(half+.03,broad).some(t=>t.stage==='hold'));
 assert.ok(!S.deck.layers(0,L.b+.1).some(t=>t.stage==='hold'));
 go(0,broad,'hold');go(-.8,p.hold.chest+.45,'hold');go(-.8,L.a+.35,'hold');
 go(-.8,junction,'hold');go(F.x,junction,'hold');go(F.x,p.hold.foot,'hold');go(F.x,p.hold.near,'room');
 fn?.({p,L,F});
}
test('7 actual hull tiers: real cabin stair treads connect to the full fitted hold, every end and side',()=>{
 for(let hull=0;hull<7;hull++){
  const m=compilePreview({hull,cannons:hull},opts);
  try{route(m)}finally{disposeShip(m)}
 }
});
test('premium skins preserve fitted hold; rolled/scaled shader volume excludes neighboring water',()=>{
 for(const id of ['golden','diamond','midnight']){
  const skin=SKINS.find(s=>s.id===id);
  if(!skin)continue;
  const m=compilePreview({hull:6,cannons:8},{...opts,skin});
  try{route(m,({p,L})=>{
   const o=new Object3D();o.position.set(364,1.2,-371);o.rotation.set(.23,2.38,-.16,'YXZ');o.scale.setScalar(1.38);o.updateMatrixWorld();
   const u={uHold:{value:new Vector4()},uCargoLocal:{value:new Matrix4()},uCargoRange:{value:new Vector3()},uCargoHatch:{value:new Vector4()},uCargoProfile:{value:Array.from({length:HOLD_MASK_SAMPLES},()=>new Vector4())}};
   assert.ok(projectHoldWater(u,p,o.matrixWorld));
   assert.equal(u.uHold.value.z,0,'no bounding box replacing the taper');
   for(const sample of L.samples){
    const w=u.uCargoProfile.value[L.samples.indexOf(sample)],world=new Vector3(sample.w-.1,(sample.y+sample.roof)/2,sample.z).applyMatrix4(o.matrixWorld);
    const q=world.applyMatrix4(u.uCargoLocal.value);
    assert.ok(Math.abs(q.x)<w.x&&q.y>w.y&&q.y<w.z);
    const sea=new Vector3(sample.w+.3,0,sample.z).applyMatrix4(o.matrixWorld).applyMatrix4(u.uCargoLocal.value);
    assert.ok(sea.x>w.x);
   }
   updateHoldWater(u,null,null);assert.equal(u.uCargoRange.value.y,0);
  })}finally{disposeShip(m)}
 }
});
