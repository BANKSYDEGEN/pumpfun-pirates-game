import '../helpers/threeRegister.mjs';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import test from 'node:test';
import assert from 'node:assert/strict';
import {cabinLayer,inHold,climb} from '../../js/shipAccess.js';
import {ladderGrab} from '../../js/ladderMotion.js';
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
const {mountDeckSurface}=await import('../../js/dock/deckWalk.js');
const {disposeShip}=await import('../../js/ships.js');

const source=readFileSync(new URL('../../js/dock/index.js',import.meta.url),'utf8');
const section=(a,b)=>source.slice(source.indexOf('  function '+a+'('),source.indexOf('  function '+b+'('));
const makeLadder=new Function('deckWalk','walker','THREE','LADDERS_ON','ladderGrab','climb','pirate',section('holdLadder','shipActions')+'return holdLadder;');

for(const quality of ['low','high'])for(let level=0;level<TRAITS.hull.length;level++)
  test(quality+' '+TRAITS.hull[level].name+': present open well with floor detour, real rungs, lower cargo and fitted stern crew',()=>{
    const ship=compilePreview({hull:level,cannons:level,sails:level},{quality,flagMap:new T.Texture(),skin:pvpSkin('classic'),pvp:true});
    try{
      const r=ship.userData.captainRoute,p=r.plan,h=p.hold;
      r.door.closed=false;ship.updateMatrixWorld(true);
      assert.ok(cabinLayer(r,h.nearX,h.near),'dry landing top');
      assert.ok(cabinLayer(r,p.opening.x,h.mouth),'closed see-through grate keeps the relocated landing dry');
      assert.ok(inHold(p,h.footX,h.foot),'lower landing is dry and walkable');
      assert.ok(!inHold(p,0,h.chest),'wood storage chest is solid');
      assert.ok(cabinLayer(r,p.crew.x,p.crew.z),'local player rig stands on physical stern floor');
      assert.ok(Math.cos(p.crew.yaw)>.9&&p.crew.z-p.z<.72,'faces bow, from stern window');
      const Q=[[0,r.door.z+.15,0,0]],step=.092,seen=new Set(['0/0']);
      for(let i=0;i<Q.length;i++){
        const [x,z,ix,iz]=Q[i];
        if(Math.hypot(x-h.nearX,z-h.near)<.25)break;
        for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
          const j=ix+dx,k=iz+dz,key=j+'/'+k;if(seen.has(key))continue;seen.add(key);
          const a=x+dx*step,b=z+dz*step;
          if(cabinLayer(r,a,b))Q.push([a,b,j,k]);
        }
      }
      assert.ok(Q.some(([x,z])=>Math.hypot(x-h.nearX,z-h.near)<.25),'physical doorway connects around the hatch to the safe aisle');
      const model=ship.getObjectByName('captain-quarters');
      const W={x:h.nearX,y:p.floor+.02,z:h.near,yaw:Math.PI/2,camYaw:Math.PI/2,keys:{KeyS:true},body:{}};
      const frame={x:0,y:0,z:0,yaw:0,scale:1},D={frame,surface:mountDeckSurface(ship.userData,frame,()=>W)};
      const ladder=makeLadder(D,{w:W},T,true,ladderGrab,climb,{object:new T.Group()});
      assert.ok(ladder(true));assert.equal(r.cover.visible,false);for(let i=0;i<46;i++)W.ride(.02);
      assert.ok(W.y<p.floor-.35,'hold down descends');
      const before=W.y;W.keys.KeyS=false;for(let i=0;i<24;i++)W.ride(.02);assert.equal(W.y,before);
      W.keys.KeyW=true;for(let i=0;i<8;i++)W.ride(.02);assert.ok(W.y>before,'up reverses mid-ladder');
      W.keys.KeyS=true;W.keys.KeyW=false;
      for(let i=0;i<400&&W.ride;i++)W.ride(.02);
      assert.ok(Math.abs(W.y-p.low)<1e-7);assert.ok(Math.abs(W.z-h.foot)<1e-7);assert.ok(Math.abs(W.x-h.footX)<1e-7);
      W.keys.KeyS=false;W.keys.KeyW=true;assert.ok(ladder(false));
      for(let i=0;i<400&&W.ride;i++)W.ride(.02);
      assert.ok(Math.abs(W.y-(p.floor+.02))<1e-7);assert.ok(Math.abs(W.z-h.near)<1e-7);assert.ok(Math.abs(W.x-h.nearX)<1e-7);
      const shaft=new T.Raycaster(model.localToWorld(new T.Vector3(p.opening.x,.17,p.hatch-p.z)),new T.Vector3(0,-1,0));
      const hits=shaft.intersectObject(ship,true).filter(hit=>hit.object!==r.cover);
      assert.ok(hits.length&&hits[0].distance>2.30,'no carpet, plank or overlap sealing the physical shaft: '+JSON.stringify(hits.slice(0,2).map(q=>[q.distance,q.object.name])));
      assert.ok(h.mouth>p.z&&h.mouth<p.end&&h.mouthX>.62,'inside the clock wall, not door center');
      const old=new T.Raycaster(model.localToWorld(new T.Vector3(0,1.08,r.door.z-1.20-p.z)),new T.Vector3(0,-1,0));
      old.far=2.05;
      assert.ok(old.intersectObject(ship,true).some(hit=>hit.object!==r.cover),'old doorway physically sealed');
    }finally{disposeShip(ship);}
  });

test('own foot-of-bed chest routes to wardrobe; only the lower cargo chest routes to storage and visitors cannot act',()=>{
  const P={alive:true},calls=[];let labels=[];
  const p={floor:2,low:-.38,z:1,end:8,inside:1.05,head:1.52,chestZ:4.92,seat:-.85,deskZ:2.35,closetX:-1.82,closetZ:7.55,crew:{x:0,z:1.62},hold:{x:0,chest:4.80}};
  const D={frame:{y:0,scale:1},surface:{deck:{route:{plan:p,door:{z:8,closed:true}}}},cabinCrew:{}};
  const go=new Function('setActs','shipRest','allowVisitors','P','deckWalk','houses','openWardrobe','leaveVisit',section('shipActions','holdMask')+'return shipActions;')(
    (...a)=>labels=a.filter(Boolean),{posed:false},false,()=>P,D,{openFor:id=>calls.push(['storage',id])},
    from=>calls.push(['wardrobe',from]),()=>{});
  globalThis.SHIP_QUARTERS_ID='ship_quarters';
  go(D,{y:p.floor},.51,p.chestZ);
  assert.equal(labels[0].label,'CHANGE CLOTHES');labels[0].fn();
  go(D,{y:p.low},0,p.hold.chest+.86);
  assert.equal(labels[0].label,'HULL STORAGE');labels[0].fn();
  assert.deepEqual(calls,[['wardrobe','hull'],['storage','ship_quarters']]);
  D.visit={id:'guest'};go(D,{y:p.low},0,p.hold.chest+.86);
  assert.deepEqual(labels.map(a=>a.label),['RETURN TO DOCK']);
});

test('every ship skin including replacement hulls shares the actual offset shaft and sealed old deck',async()=>{
  const {PVP_SKIN_TIERS,PVP_UNLOCK_SKINS}=await import('../../js/config.js');
  for(const {id} of [...PVP_SKIN_TIERS,...PVP_UNLOCK_SKINS]){
    const ship=compilePreview({hull:6,cannons:6,sails:6},{quality:'low',flagMap:new T.Texture(),skin:pvpSkin(id),pvp:true});
    try{
      ship.updateMatrixWorld(true);
      const model=ship.getObjectByName('captain-quarters'),r=ship.userData.captainRoute,p=r.plan,o=p.opening;
      const ray=(x,z)=>new T.Raycaster(model.localToWorld(new T.Vector3(x,.15,z-p.z)),new T.Vector3(0,-1,0));
      assert.ok(cabinLayer(r,p.hold.nearX,p.hold.near),id+' dry corner');
      assert.ok(inHold(p,p.hold.footX,p.hold.foot),id+' dry cargo landing');
      assert.ok(ray(o.x,o.z).intersectObject(ship,true).filter(h=>h.object!==r.cover)[0]?.distance>2.30,id+' real open shaft');
      assert.ok(ray(0,r.door.z-1.20).intersectObject(ship,true)[0]?.distance<.8,id+' newly sealed threshold');
    }finally{disposeShip(ship);}
  }
});

test('window cargo branch fits within the hull and has its own narrow water mask; fishing stays outside',async()=>{
  const {isExposedFishingDeck}=await import('../../js/dock/deckWalk.js');
  const ship=compilePreview({hull:6,cannons:8,sails:6},{quality:'high',flagMap:new T.Texture(),skin:pvpSkin('golden'),pvp:true});
  try{
    const r=ship.userData.captainRoute,p=r.plan,h=p.hold;
    assert.ok(p.opening.x>2.40&&h.side.outer>1.40,'wide hull places the real hatch by the clock');
    assert.ok(h.side.outer+.09<=r.room.holdWidth(p.low-.045,p.hatch-.35),'lower floor never protrudes through the hull');
    const W={x:h.footX,y:p.low,z:h.foot,body:{}};
    const frame={x:17,y:0,z:-39,yaw:1.4,scale:1};
    const D={frame,deckFrame:new T.Group(),surface:mountDeckSurface(ship.userData,frame,()=>W)};
    D.deckFrame.position.set(frame.x,frame.y,frame.z);D.deckFrame.rotation.y=frame.yaw;
    const ocean={uniforms:{uHold:{value:new T.Vector4()},uHoldSide:{value:new T.Vector4()},uHoldAxis:{value:new T.Vector2()}}};
    const mask=new Function('ocean','THREE',source.slice(source.indexOf('  function holdMask('),source.indexOf('  const walkWorld='))+'return holdMask;')(ocean,T);
    mask(D);
    assert.ok(Math.abs(ocean.uniforms.uHoldSide.value.w-.365)<1e-7,'corner-only width, not a broad hole in the ocean');
    assert.ok(Math.abs(ocean.uniforms.uHoldAxis.value.length()-1)<1e-7);
    mask(null);assert.equal(ocean.uniforms.uHold.value.z,0);assert.equal(ocean.uniforms.uHoldSide.value.z,0);
    for(const [x,y,z] of [[h.footX,p.low,h.foot],[h.mouthX,p.floor-.66,h.mouth],[h.nearX,p.floor+.02,h.near]]){
      [W.x,W.y,W.z]=D.surface.global(x,y,z);
      assert.equal(isExposedFishingDeck(D,W),false,'cabin, shaft and storage are not exposed fishing decks');
    }
  }finally{disposeShip(ship);}
});
