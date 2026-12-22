import '../helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
const gradient={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:()=>false}}};
globalThis.location={hostname:'127.0.0.1',search:'',href:'http://127.0.0.1'};
globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};
globalThis.window=globalThis;globalThis.fetch=async()=>{throw Error('Local geometry fixture only.');};
globalThis.Image=class{set src(v){this.onerror?.();}};
const {KIT}=await import('../../js/shipKit.js');
KIT.ready=true; // Exercise the authored player structure; optional hero art renders procedural defaults.
const {compilePreview,TRAITS}=await import('../../js/upgradeVisuals.js');
const {pvpSkin}=await import('../../js/pvpSkins.js');
const {makeBoarding,ropeExitX,ropeMouthReach,shipRailJump,dryRopeReach}=await import('../../js/shipAccess.js');
const {deckSurfaces,mountDeckSurface}=await import('../../js/dock/deckWalk.js');
const {disposeShip}=await import('../../js/ships.js');
const {gunList}=await import('../../js/upgrades.js');


for(const quality of ['low','high'])for(let tier=0;tier<7;tier++)test(quality+' hull '+tier+' keeps mirrored real rope exits outside the shell and any fitted plank independent',()=>{
 const ship=compilePreview({hull:tier,cannons:8,sails:6,range:6,armor:6,reload:6},{quality,flagMap:new T.Texture(),skin:pvpSkin('golden'),pvp:true});
 try{
  const U=ship.userData,I=U.walkInfo, b=I.boardingBay;
  assert.ok(b&&b.half>.55);
  const frame={x:7,y:2,z:-11,yaw:.61,scale:1.2},W={body:{},keys:{}},root=new T.Group();
  const surface=mountDeckSurface(U,frame,()=>W),D={surface,frame,mesh:ship,deckFrame:root};
  const [bx,,bz]=surface.global(7,0,b.z);
  const wet={ground:()=>-12,deckAt:()=>null,water:()=>0,blocked:()=>false};
  const B=makeBoarding(D,{ashore:{x:bx,z:bz}},wet);D.bridge=B;assert.ok(B);
  for(const L of B.ladders){
   const side=L.side,q=ropeExitX(D,L,wet),hull=(I.half(L.R.z)+.12)/.9;
   assert.ok(side*q>=hull+.43/frame.scale-.001);
   const [x,,z]=surface.global(q,0,L.R.z);
   const dry={...wet,deckAt:(a,c)=>Math.hypot(a-x,c-z)<.05?3:null};
   assert.equal(ropeExitX(D,L,dry),q);
   const p=b.plank;if(!p)continue;
   assert.ok(p.z-p.hw>=L.R.z+.43-1e-6,'plank independent of rope');
   assert.ok(p.z+p.hw<=b.z+b.half-.08,'plank fits inside physical rail gap');
   assert.ok(p.end-p.rim>=1.78,'longer proper deck plank');
   assert.ok(!b.lamp,'no detachable boarding lamp');
   for(let u=p.start-.18;u<=p.end-.09;u+=.045)assert.ok(surface.deck.at(u*side,p.z,p.y),'continuous deck-to-plank support');
   assert.equal(surface.deck.at((p.end-.10)*side,p.z,p.y)?.stage,'plank');
   assert.equal(surface.deck.at((p.end+.20)*side,p.z,p.y),null,'no ghost support beyond plank');
   [W.x,W.y,W.z]=surface.global(side*(p.end-.19),p.y,p.z);Object.assign(W,{camYaw:frame.yaw+side*Math.PI/2,keys:{KeyW:true,Space:true},jumpQ:true,speed:6});
   assert.equal(ropeMouthReach(D,W,L),false);
   const J=shipRailJump(D,W,wet);
   assert.ok(J&&J.onDeck(W.x,W.z)&&!J.outside(W.x,W.z));
   const [a,,c]=surface.global(side*(p.end+.45),p.y,p.z);
   assert.equal(J.outside(a,c),true,'departure is measured from the actual tip');
   D.atSea=true;const sea=shipRailJump(D,W,wet);assert.ok(sea&&!sea.jumpPace);D.atSea=false;
  }
  if(tier===6)assert.ok(b.plank,'flagship has permanent mirrored planks '+JSON.stringify(b));
  B.remove();
 }finally{disposeShip(ship);}
});

for(const quality of ['high','low'])test(quality+' Sun King has no urn, flame or outline over either boarding aperture',()=>{
 const ship=compilePreview({hull:6,cannons:8,sails:6,range:6,armor:6,reload:6},{quality,flagMap:new T.Texture(),skin:pvpSkin('sunking'),pvp:true});
 try {
  ship.updateMatrixWorld(true);
  const U=ship.userData,b=U.walkInfo.boardingBay,F=U.body.getObjectByName('pvpLift')||U.body;
  const pieces=[];ship.traverseVisible(o=>{if(o.isMesh&&o.userData.nsPart)pieces.push(o);});assert.ok(pieces.length);
  const pair=quality==='low'?3:5,hit=new T.Raycaster();
  const zone=(world)=>F.worldToLocal(world.clone());
  const cap=t=>U.art?.railY(t)??U.layout.shape.top(t)+.66;
  for(let i=0;i<pair;i++){
    const t=.414+i/(pair-1)*.366,z=U.layout.zAt(t),rail=cap(t);
    const x=U.layout.shape.halfW(t)*.92-.06*(rail-U.layout.shape.top(t));
    for(const side of [-1,1]){
      const a=F.localToWorld(new T.Vector3(side*x,rail+1.18,z)),v=F.localToWorld(new T.Vector3(side*x,rail+.12,z));
      hit.set(a,v.clone().sub(a).normalize());hit.far=a.distanceTo(v);
      const any=hit.intersectObjects(pieces,false).some(q=>Math.abs(zone(q.point).z-z)<.17);
      assert.equal(any,Math.abs(z-b.z)>=b.half+.23,'paired ornaments retained only where the rail is solid '+JSON.stringify({side,i,z,b}));
    }
  }
 }finally{disposeShip(ship);}
});

test('wider plank uses the real dry-lip assist at a shorter measured gap without changing rope jump behavior',()=>{
 const world={blocked:()=>false,deckAt:(x,z)=>x>=1.58&&x<=3.2&&Math.abs(z)<1?2.2:null};
 const W={x:0,z:0};
 assert.equal(dryRopeReach(W,world,1,0,.15,2),null,'legacy rope assist threshold remains');
 assert.ok(dryRopeReach(W,world,1,0,.15,2,1.3),'plank can clear the shorter verified dry lip');
 assert.equal(dryRopeReach(W,{...world,deckAt:()=>null},1,0,.15,2,1.3),null,'no fabricated pad over water');
});
