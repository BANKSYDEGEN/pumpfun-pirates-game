import '../helpers/threeRegister.mjs';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';

const gradient={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:()=>false}}};
globalThis.location={hostname:'127.0.0.1',search:'?coast=1',href:'http://127.0.0.1'};
globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};
globalThis.window=globalThis;globalThis.fetch=async()=>{throw Error('Local geometry fixture only.');};
globalThis.Image=class{set src(v){this.onerror?.();}};
const {KIT}=await import('../../js/shipKit.js');
KIT.ready=true;
const {compilePreview}=await import('../../js/upgradeVisuals.js');
const {pvpSkin}=await import('../../js/pvpSkins.js');
const {disposeShip}=await import('../../js/ships.js');
const {createWalker}=await import('../../js/onfoot/walker.js');
const {coastLayout}=await import('../../js/dock/layout.js');
const {createHarborDeckLookup}=await import('../../js/dock/world.js');
const {parkedPose}=await import('../../js/dock/parkPose.js');
const {boardReach}=await import('../../js/hullReach.js');
const {deckSurfaces,mountDeckSurface}=await import('../../js/dock/deckWalk.js');
const {makeBoarding,planShoreJump,shoreJumpFloor}=await import('../../js/shipAccess.js');
const {createShipSwimHull}=await import('../../js/dock/shipSwimHull.js');
const dock=readFileSync(new URL('../../js/dock/index.js',import.meta.url),'utf8');
const mount=new Function('THREE','mountDeckSurface','walker','crewLodOf','docking',
  dock.slice(dock.indexOf('  function accessFrame('),dock.indexOf('  function maintainPlank('))+';return accessFrame;');
const hooks=new Function('world','get','P','moored','shoreJumpFloor','createShipSwimHull',`let deckWalk=null,onFoot=true,shoreJump=null,ropeSwimGuard=null;
const walker={get w(){return get().w;},snapCam(){get().snapCam()}};
const ctx={pvp:()=>null},ADM={},houses=null,shipHull=null;
`+dock.slice(dock.indexOf('  function shoreContact('),dock.indexOf('  walkWorld.climb=('))+
';return {world:walkWorld,updateHullContact,arm:j=>shoreJump=j,setDeck:D=>{deckWalk=D;onFoot=!D;}};');

const layout=await coastLayout(),F=layout.FM, deckAt=createHarborDeckLookup(layout.decks);
const world={deckAt,ground:(x,z)=>Math.max(deckAt(x,z)??-Infinity,F.H(...layout.harborToFoot(x,z))),
  water:(x,z)=>deckAt(x,z)===null?F.waterAt(...layout.harborToFoot(x,z)):null,
  blocked:(x,z)=>F.hitCollider?.(...layout.harborToFoot(x,z))||false,camClamp:()=>{},layer:()=>{}};
world.groundAtHeight=world.ground; world.waterAtHeight=world.water;
const flagMap=new T.Texture();
const group=new T.Group();

for(const quality of ['low','high'])for(const skin of ['classic','golden']){
 test(`${quality} ${skin}: both real planks catch a deliberate jump through the outer deck station margin`,()=>{
  const mesh=compilePreview({hull:6,cannons:8,sails:6},{quality,flagMap,skin:pvpSkin(skin),pvp:true});
  group.add(mesh);
  try{
   const ud=mesh.userData, P=ud.walkInfo.boardingBay.plank;
   const old=deckSurfaces({...ud,walkInfo:{...ud.walkInfo,plankGunObstacles:null}});
   for(const [bid,side] of [['B1',1],['B2',-1]]){
    const b=layout.berths.find(b=>b.id===bid),s={...parkedPose({mesh},b),mesh,alive:true};
    mesh.position.set(s.x,.14,s.z);mesh.rotation.y=s.yaw;mesh.updateMatrixWorld(true);
    let pilot;
    const D=mount(T,mountDeckSurface,{get w(){return pilot?.w;}},()=>null,{berth:b})(s,false), S=D.surface;
    D.bridge=makeBoarding(D,b,world);assert.ok(D.bridge);
    mesh.updateMatrixWorld(true);
    const h=hooks(world,()=>pilot,()=>s,D,shoreJumpFloor,createShipSwimHull);
    pilot=createWalker({camera:new T.PerspectiveCamera(),canvas:{addEventListener(){}},world:h.world,
      pirate:{object:new T.Group(),update(){}},low:quality==='low'});
    const z=P.z+.26, x=side*(P.rim+.62);
    assert.equal(old.layers(x,z).some(q=>q.stage==='plank'),false,'the old broad station cuts solid timber');
    assert.equal(S.deck.layers(x,z).find(q=>q.stage==='plank')?.y,P.y);
    const feet=new T.Vector3(...S.global(x,P.y,z));
    const ray=new T.Raycaster(feet.clone().add(new T.Vector3(0,1.7,0)),new T.Vector3(0,-1,0),0,1.8);
    const hit=ray.intersectObject(mesh,true).find(o=>o.object.isMesh&&!o.object.userData.outline&&o.object.material?.colorWrite!==false);
    assert.ok(hit&&Math.abs(hit.point.y-feet.y)<.008,'the first solid surface in the landing capsule is the rendered timber');
    for(const dz of [-.22,0,.22])for(const dy of [.15,.50,.95,1.43]){
     const a=new T.Vector3(...S.global(x-side*.21,P.y+dy,z+dz)),
       b=new T.Vector3(...S.global(x+side*.31,P.y+dy,z+dz)),v=b.clone().sub(a);
     const obstruction=new T.Raycaster(a,v.clone().normalize(),0,v.length()).intersectObject(mesh,true)
       .find(o=>o.object.isMesh&&!o.object.userData.outline&&o.object.material?.colorWrite!==false);
     assert.equal(obstruction,undefined,'land and torso fit between the actual timber and hardware');
    }
    for(const g of ud.gunSlots.filter(g=>g.sx===side))
      assert.equal(S.deck.layers(g.x-side*.3,g.z).some(q=>q.stage==='deck'),false,'real deck stations remain collidable');
    for(const mode of ['walk','sprint','pad']){
     const aim=s.yaw-side*Math.PI/2, dx=Math.sin(aim),dz=Math.cos(aim);
     const [lx,,lz]=S.global(side*(P.end-.18),0,z);let start;
     for(let d=.17;d<4.1;d+=.055){
      const a=lx-dx*d,c=lz-dz*d,y=deckAt(a,c);
      if(Number.isFinite(y)&&Math.abs((deckAt(a-.28*dx,c-.28*dz)??-99)-y)<.18){start=[a,c];break;}
     }
     assert.ok(start);
     h.arm(null);h.setDeck(null);D.dockJump=null;pilot.enter(...start,aim);
     const W=pilot.w;W.look=Infinity;
     assert.ok(boardReach(W,b,s)&&!W.swim);
     if(mode==='pad')W.joy={on:true,x:0,y:-.8};else W.keys.KeyW=true;
     if(mode==='sprint'){W.keys.ShiftLeft=true;W.speed=7.6;}
     const plan=planShoreJump(D,W,world,[dx,dz]); assert.ok(plan);
     h.arm({plan,D,seq:W.jumps});pilot.jump();
     const dt=quality==='low'?1/30:1/60;
     for(let i=0;i<85;i++){h.updateHullContact();pilot.update(dt);if(!W.body.air)break;}
     assert.ok(plan.entered&&!W.swim&&!W.body.air&&Math.abs(W.y-S.global(x,P.y,z)[1])<.025,
       JSON.stringify({bid,side,mode,local:S.local(W.x,W.z),y:W.y,expected:feet.y}));

    }
    D.bridge.remove();
   }
  }finally{disposeShip(mesh);mesh.removeFromParent();}
 });
}
