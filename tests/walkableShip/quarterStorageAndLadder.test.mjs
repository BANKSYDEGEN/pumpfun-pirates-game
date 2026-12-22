import '../helpers/threeRegister.mjs';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import test from 'node:test';
import assert from 'node:assert/strict';
import {cabinLayer,inHold,holdStairLayer} from '../../js/shipAccess.js';
import {projectHoldWater,clearHoldWater} from '../../js/dock/holdWater.js';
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
for(const quality of ['low','high'])for(let level=0;level<TRAITS.hull.length;level++)
  test(quality+' '+TRAITS.hull[level].name+': walkable treads with floor detour, lower cargo and fitted stern crew',()=>{
    const ship=compilePreview({hull:level,cannons:level,sails:level},{quality,flagMap:new T.Texture(),skin:pvpSkin('classic'),pvp:true});
    try{
      const r=ship.userData.captainRoute,p=r.plan,h=p.hold;
      r.door.closed=false;ship.updateMatrixWorld(true);
      if(level<3){
        assert.equal(h,null);assert.equal(p.stair,null);assert.equal(p.opening,null);
        const x=p.storage.x-.48,z=p.storage.z;
        assert.ok(cabinLayer(r,x,z),'reachable cabin sea chest');
        assert.equal(cabinLayer(r,x,z)?.stage,'room');
        const surface=mountDeckSurface(ship.userData,{x:0,y:0,z:0,yaw:0,scale:1},()=>({y:p.floor,body:{}}));
        assert.ok(surface.deck.layers(x,z).every(a=>a.stage!=='hold'&&a.stage!=='holdStairs'));
        const model=ship.getObjectByName('captain-quarters');
        const ray=new T.Raycaster(model.localToWorld(new T.Vector3(x,.08,z-p.z)),new T.Vector3(0,-1,0),0,.14);
        assert.ok(ray.intersectObject(model,true).length>0,'continuous planks under sea chest approach');
        return;
      }
      assert.ok(cabinLayer(r,h.nearX,h.near),'dry landing top');
      assert.equal(cabinLayer(r,p.opening.x,p.opening.z),null,'no floor caps the companionway');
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
      const F=p.stair,W={x:F.x,y:F.top,z:h.near,body:{}};
      const surface=mountDeckSurface(ship.userData,{x:0,y:0,z:0,yaw:0,scale:1},()=>W);
      function walk(z){
        const from=W.z;
        for(let j=1;j<=150;j++){
          const target=from+(z-from)*j/150;
          surface.layer(W.y);
          assert.ok(!surface.blocked(W.x,target,W.x,W.z),`tread step ${j} at ${target}`);
          W.z=target;W.y=surface.ground(W.x,W.z);
        }
      }
      walk(h.foot);assert.ok(Math.abs(W.y-p.low)<1e-7);assert.ok(!W.ride);
      walk(h.near);assert.ok(Math.abs(W.y-F.top)<1e-7);assert.ok(!W.ride);
      for(let j=0;j<F.count;j++){
        const z=F.topZ-(F.topZ-F.bottomZ)*(j+.5)/F.count,q=holdStairLayer(p,F.x,z);
        const ray=new T.Raycaster(model.localToWorld(new T.Vector3(F.x,q.y-p.floor+.07,z-p.z)),new T.Vector3(0,-1,0));
        assert.ok(ray.intersectObject(model,true)[0]?.distance<.12,'real shape at each tread floor');
      }
      assert.ok(F.topZ>p.z&&F.bottomZ<p.end&&F.topZ<F.bottomZ,'reversed stairs remain inside the same opening');
      // Physically turn on the new lower landing and reach the real chest,
      // without trying to walk through it or crossing a floor switch.
      for(let i=0;i<=28;i++){
        const x=F.x*(1-i/28);
        assert.ok(inHold(p,x,h.foot),'continuous lower side turn '+x);
      }
      assert.ok(inHold(p,0,h.chest-.46),'chest opens from a clear aisle');
      assert.ok(h.chest-.31>h.foot+.10,'cargo chest does not obstruct the bottom tread/turn');
      for(const side of [-1,1]){
        const from=model.localToWorld(new T.Vector3(F.x+side*(F.hx+.026),1.05,(F.topZ+F.bottomZ)*.5-p.z));
        const ray=new T.Raycaster(from,new T.Vector3(0,-1,0),0,.96);
        assert.equal(ray.intersectObject(model,true).length,0,'no handrail/post left above the hatch sides');
      }
      const old=new T.Raycaster(model.localToWorld(new T.Vector3(0,1.08,r.door.z-1.20-p.z)),new T.Vector3(0,-1,0));
      old.far=2.05;
      assert.ok(old.intersectObject(ship,true).length>0,'old doorway physically sealed');
    }finally{disposeShip(ship);}
  });

test('own chest routes to cargo storage on compact ships, wardrobe on larger ships; visitors cannot act',()=>{
  const P={alive:true},calls=[];let labels=[];
  const p={floor:2,low:-.38,z:1,end:8,inside:1.05,head:1.52,chestZ:4.92,seat:-.85,deskZ:2.35,closetX:-1.82,closetZ:7.55,crew:{x:0,z:1.62},hold:{x:0,chest:4.80}};
  const D={frame:{y:0,scale:1},surface:{deck:{route:{plan:p,door:{z:8,closed:true}}}},cabinCrew:{}};
  const go=new Function('setActs','shipRest','allowVisitors','P','deckWalk','houses','openWardrobe','leaveVisit','quartersRestPrompts',section('shipActions','holdMask')+'return shipActions;')(
    (...a)=>labels=a.filter(Boolean),{posed:false},false,()=>P,D,{openFor:id=>calls.push(['storage',id])},
    from=>calls.push(['wardrobe',from]),()=>{},({plan})=>({bed:[plan.inside,plan.head+1.02],desk:[plan.seat,plan.deskZ]}));
  globalThis.SHIP_QUARTERS_ID='ship_quarters';
  go(D,{y:p.floor},.51,p.chestZ);
  assert.equal(labels[0].label,'CHANGE CLOTHES');labels[0].fn();
  go(D,{y:p.low},0,p.hold.chest+.86);
  assert.equal(labels[0].label,'HULL STORAGE');labels[0].fn();
  assert.deepEqual(calls,[['wardrobe','hull'],['storage','ship_quarters']]);
  D.visit={id:'guest'};go(D,{y:p.low},0,p.hold.chest+.86);
  assert.deepEqual(labels.map(a=>a.label),['RETURN TO DOCK']);
  delete D.visit;p.hold=null;p.storage={x:p.inside,z:p.chestZ};
  go(D,{y:p.floor},.51,p.chestZ);
  assert.equal(labels[0].label,'HULL STORAGE');labels[0].fn();
  go(D,{y:p.floor},p.closetX+.4,p.closetZ);
  assert.equal(labels[0].label,'CHANGE CLOTHES');labels[0].fn();
  assert.deepEqual(calls.slice(-2),[['storage','ship_quarters'],['wardrobe','hull']]);
  D.visit={id:'guest'};go(D,{y:p.floor},.51,p.chestZ);
  assert.deepEqual(labels.map(a=>a.label),['RETURN TO DOCK']);assert.equal(calls.length,4);
});

test('every ship skin including replacement hulls shares the actual offset companion stairs and sealed old deck',async()=>{
  const {PVP_SKIN_TIERS,PVP_UNLOCK_SKINS}=await import('../../js/config.js');
  for(const {id} of [...PVP_SKIN_TIERS,...PVP_UNLOCK_SKINS]){
    const ship=compilePreview({hull:6,cannons:6,sails:6},{quality:'low',flagMap:new T.Texture(),skin:pvpSkin(id),pvp:true});
    try{
      ship.updateMatrixWorld(true);
      const model=ship.getObjectByName('captain-quarters'),r=ship.userData.captainRoute,p=r.plan,o=p.opening;
      const ray=(x,z)=>new T.Raycaster(model.localToWorld(new T.Vector3(x,.15,z-p.z)),new T.Vector3(0,-1,0));
      assert.ok(cabinLayer(r,p.hold.nearX,p.hold.near),id+' dry corner');
      assert.ok(inHold(p,p.hold.footX,p.hold.foot),id+' dry cargo landing');
      const q=holdStairLayer(p,o.x,o.z);
      const tread=new T.Raycaster(model.localToWorld(new T.Vector3(o.x,q.y-p.floor+.07,o.z-p.z)),new T.Vector3(0,-1,0));
      assert.ok(tread.intersectObject(model,true)[0]?.distance<.12,id+' real visible tread');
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
    assert.ok(h.side.outer+.09<=r.room.holdWidth(p.low-.045,p.stair.bottomZ+.29),'lower floor never protrudes through the hull');
    const W={x:h.footX,y:p.low,z:h.foot,body:{}};
    const frame={x:17,y:0,z:-39,yaw:1.4,scale:1};
    const D={frame,deckFrame:new T.Group(),surface:mountDeckSurface(ship.userData,frame,()=>W)};
    D.deckFrame.position.set(frame.x,frame.y,frame.z);D.deckFrame.rotation.y=frame.yaw;
    const ocean={uniforms:{uHold:{value:new T.Vector4()},uHoldSide:{value:new T.Vector4()},uHoldAxis:{value:new T.Vector2()}}};
    D.deckFrame.updateMatrixWorld(true);projectHoldWater(ocean.uniforms,p,D.deckFrame.matrixWorld);
    assert.ok(ocean.uniforms.uHoldSide.value.w>=h.side.halfZ,'outboard landing is covered at the final draw coordinates');
    assert.ok(Math.abs(ocean.uniforms.uHoldAxis.value.length()-1)<1e-7);
    clearHoldWater(ocean.uniforms);assert.equal(ocean.uniforms.uHold.value.z,0);assert.equal(ocean.uniforms.uHoldSide.value.z,0);
    for(const [x,y,z] of [[h.footX,p.low,h.foot],[p.stair.x,p.floor-.66,p.opening.z],[h.nearX,p.floor+.02,h.near]]){
      [W.x,W.y,W.z]=D.surface.global(x,y,z);
      assert.equal(isExposedFishingDeck(D,W),false,'cabin, shaft and storage are not exposed fishing decks');
    }
  }finally{disposeShip(ship);}
});
