import '../helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';

const gradient={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:()=>false,add(){},remove(){},toggle(){}}}};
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
const {mountDeckSurface}=await import('../../js/dock/deckWalk.js');
const {shipRailJump,isRopeDeparture,makeBoarding}=await import('../../js/shipAccess.js');
const wet={ground:()=>-8,deckAt:()=>null,water:()=>0,blocked:()=>false,camClamp(){},layer(){},stairContact:()=>false};
function fixture(level,quality) {
  const mesh=compilePreview({hull:level,cannons:8,sails:6},{quality,flagMap:new T.Texture(),skin:pvpSkin('golden'),pvp:true});
  const frame={x:4,y:.2,z:-9,yaw:.53,scale:1,scaleY:1.01,scaleZ:1.08};
  const surface=mountDeckSurface(mesh.userData,frame,()=>pilot?.w);
  const D={surface,frame,mesh,deckFrame:new T.Group()};
  const bay=mesh.userData.walkInfo.boardingBay, P=bay.plank;
  const [bx,,bz]=surface.global(8,0,bay.z);
  const B=D.bridge=makeBoarding(D,{ashore:{x:bx,z:bz}},wet);
  let pilot,J;
  const seam=Object.create(wet);
  seam.ground=(x,z)=>J?(J.outside(x,z)?wet.ground(x,z):J.floor(x,z)):surface.ground(x,z);
  seam.blocked=(x,z,px,pz)=>J&&pilot.w.body.air?(J.outside(x,z)||J.outside(px,pz)?!J.permits(x,z,px,pz):surface.crewBlocked(x,z,px,pz)||(!J.onDeck(x,z)&&!J.permits(x,z,px,pz))):surface.blocked(x,z,px,pz);
  seam.water=(x,z)=>J&&J.outside(x,z)?wet.water(x,z):null;
  seam.layer=y=>surface.layer(y);seam.jumpHeight=()=>J?.jumpHeight;seam.jumpPace=()=>J?.jumpPace;
  pilot=createWalker({camera:new T.PerspectiveCamera(),canvas:{addEventListener(){}},world:seam,pirate:{object:new T.Group(),update(){}},low:quality==='low'});
  const dt=quality==='low'?1/30:1/60;
  function launch(u,v,side,angle){
    J=null;
    const a=surface.deck.at(u,v,P.y);
    if(!a)return 'noFloor';
    const [x,y,z]=surface.global(u,a.y,v);
    const yaw=frame.yaw+side*(Math.PI/2-angle*Math.PI/180);
    pilot.w.y=y;pilot.enter(x,z,yaw);
    const W=pilot.w;W.look=Infinity;W.keys.KeyW=true;
    J=shipRailJump(D,W,wet);
    if(D.atSea)assert.ok(!J?.jumpPace);
    if(!J)return 'noJump';
    if(!J.onDeck(x,z)||J.outside(x,z))return 'badStart';
    pilot.jump();let frames=0;
    while(frames++<100){pilot.update(dt);J.crossed||=J.outside(W.x,W.z);if(!W.body.air)break;}
    if(!J.crossed&&!W.body.air){
      J.settle?.();
      return surface.deck.at(...surface.local(W.x,W.z),(W.y-frame.y)/frame.scaleY)?.stage??'unsupported';
    }
    if(W.body.air||!W.swim)return 'stuck';
    return 'ok';
  }
  return {P,B,bay,D,launch,dispose(){B.remove();disposeShip(mesh);}};
}

for(const level of [0,1,2,3,4,5,6])for(const quality of ['low','high'])
test(quality+' hull '+level+': both long edges, corners and ladder openings are jumpable',()=>{
  const {P,B,D,launch,dispose}=fixture(level,quality);
  try{
    for(const {side,L} of B.ladders){
      const [x,y,z]=D.surface.global(L.x,L.y,L.z);
      assert.ok(isRopeDeparture(D,{x,y,z}));
      assert.ok(!isRopeDeparture({...D,visit:{}},{x,y,z}));
      assert.ok(!isRopeDeparture(D,{x,y:y-2,z}));
      for(const angle of [-45,-30,0,15,30,45]){
        D.atSea=angle===15||angle===-45;
        const end=launch(L.x,L.z,side,angle);
        // A diagonal toward a rising adjacent ramp can land on that timber.
        if(angle>=30&&end==='plank')continue;
        assert.equal(end,'ok','rope '+side+' angle '+angle);
      }
      for(const [a,v] of [[P.rim+.78,P.z],[P.rim+.77,P.z-P.hw+.03],
        [P.rim+.77,P.z+P.hw-.03],[P.end-.015,P.z-P.hw+.015],[P.end-.015,P.z+P.hw-.015]]){
        for(const angle of [-90,-65,-45,-15,0,15,45,65,90]){
          D.atSea=angle<0;
          assert.equal(launch(side*a,v,side,angle),'ok','edge '+side+' '+a+' '+v+' angle '+angle);
        }
      }
    }
  }finally{dispose();}
});

test('side exits keep real obstruction checks, live sea coordinates, and a one-way hull boundary',()=>{
  const {P,D,dispose}=fixture(6,'low');
  try{
    const S=D.surface,u=P.end-.30,v=P.z-P.hw+.02;
    const [x,y,z]=S.global(u,P.y,v),[a,,c]=S.global(u,P.y,v-.25);
    const W={x,y,z,keys:{KeyW:true},camYaw:D.frame.yaw+Math.PI,body:{air:false,y}};
    assert.equal(shipRailJump(D,{...W,keys:{}},wet),null);
    assert.equal(shipRailJump({...D,visit:{}},W,wet),null);
    const blocked=shipRailJump(D,W,{...wet,blocked:()=>true});
    W.body.y=y+.4;
    assert.ok(blocked.outside(a,c));
    assert.equal(blocked.permits(a,c,x,z),false);
    const dry=shipRailJump(D,W,{...wet,water:()=>null,ground:()=>y+.60});
    assert.equal(dry.permits(a,c,x,z),false);
    W.body.y=y+.68;
    assert.ok(dry.permits(a,c,x,z));
    D.atSea=true;
    const checks=[];
    const sea=shipRailJump(D,W,wet,{outsideClear:(...args)=>{checks.push(args);return true;}});
    assert.ok(sea.permits(a,c,x,z));
    assert.deepEqual(checks,[[a,W.body.y,c]]);
    assert.equal(sea.permits(x,z,a,c),false);
  }finally{dispose();}
});
