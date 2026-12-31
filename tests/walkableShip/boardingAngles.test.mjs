import '../helpers/threeRegister.mjs';
import {readFileSync} from 'node:fs';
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
const {coastLayout}=await import('../../js/dock/layout.js');
const {createHarborDeckLookup}=await import('../../js/dock/world.js');
const {parkedPose}=await import('../../js/dock/parkPose.js');
const {boardReach}=await import('../../js/hullReach.js');
const {moveDir}=await import('../../js/dock/ladders.js');
const {mountDeckSurface}=await import('../../js/dock/deckWalk.js');
const {createShipSwimHull}=await import('../../js/dock/shipSwimHull.js');
const {deckCrewContacts}=await import('../../js/crew.js');
const {shoreJumpContact,shoreHullSweep,shoreAirDeflection,shoreSweptLanding,updateShoreJump,shoreBoardReach,shoreBoardPose,planShoreJump}=await import('../../js/shipAccess.js');
const source=readFileSync(new URL('../../js/dock/index.js',import.meta.url),'utf8');
// Same real dock hooks as nativeGangplankLanding. No stand-in hull collider.
const mount=new Function('deckCrewContacts','THREE','mountDeckSurface','walker','crewLodOf','docking',
  source.slice(source.indexOf('  function accessFrame('),source.indexOf('  function maintainPlank('))+';return accessFrame;');
const bind=new Function('world','get','P','moored','shoreJumpContact','shoreHullSweep','shoreAirDeflection','shoreSweptLanding','createShipSwimHull',`
  let deckWalk=null,onFoot=true,shoreJump=null,ropeSwimGuard=null;
  const walker={get w(){return get().w;},snapCam(){get().snapCam()}};
  const game={t:0},lastHitT=-Infinity,HULL_COMBAT_LOCK_S=10,coastContacts={blocked:()=>false};
  const ctx={pvp:()=>null},ADM={},houses=null,shipHull=null,zip=null,ladders=null,crewF=null;
`+source.slice(source.indexOf('  function shoreContact('),source.indexOf('  walkWorld.climb=('))+`
  return {world:walkWorld,updateHullContact,contact:shoreContactHit,arm:j=>shoreJump=j};
`);
const layout=await coastLayout(), F=layout.FM, deckAt=createHarborDeckLookup(layout.decks);
const world={
  deckAt,
  ground:(x,z)=>Math.max(deckAt(x,z)??-Infinity,F.H(...layout.harborToFoot(x,z))),
  water:(x,z)=>deckAt(x,z)===null?F.waterAt(...layout.harborToFoot(x,z)):null,
  blocked:(x,z)=>F.hitCollider?.(...layout.harborToFoot(x,z))||false,
  camClamp(){},layer(){},stairContact:()=>false,stairContinuity:()=>false
};
world.groundAtHeight=world.ground;
world.waterAtHeight=world.water;
const flagMap=new T.Texture(),group=new T.Group();
function launchPoint(S,side,rail,v,yaw){
  const [a,,b]=S.global(side*(rail.sample(v).x-.18),0,v);
  const dx=Math.sin(yaw),dz=Math.cos(yaw);
  // A diagonal toward the bow or stern can have no real pier behind it.
  for(let d=.35;d<6.8;d+=.055){
    const x=a-dx*d,z=b-dz*d,y=deckAt(x,z);
    if(Number.isFinite(y)&&!world.blocked(x,z)&&Math.abs((deckAt(x-.28*dx,z-.28*dz)??-99)-y)<.18)return [x,z];
  }
}
// Exercise the actual input gate, including a press within the walker's
// 85 ms ledge grace. A mock that always sets shoreJump misses the fault.
const stop=source.indexOf('      if((moored?.bridge||guestApproach?.bridge)&&!walker.w.air&&!walker.w.jumpQ)');
const begin=source.lastIndexOf('      {\n        const W=walker.w',stop);
assert.ok(begin>0&&stop>begin);
const getTrack=new Function('boardReach','moveDir','shoreBoardReach','shoreBoardPose','planShoreJump','updateShoreJump',`
  const houses=null, shipHull=null, anyModalOpen=()=>false,guestApproach=null,maintainGuestApproach=()=>{};
  return function track(shoreJump,moored,walker,world,s,docking,dt){
  const currentBoarding=D=>!!D&&D===moored;
  ${source.slice(begin,stop)}
  return shoreJump;
  };
`);
const track=getTrack(boardReach,moveDir,shoreBoardReach,shoreBoardPose,planShoreJump,updateShoreJump);
function checkClosedRail(D,side){
  const U=D.mesh.userData.walkInfo,R=U.overboard,B=U.boardingBay,pose=shoreBoardPose(D);
  // Select a bare patch of the real main deck aft of the ladder, away from
  // cannon stations. The same diagonal must fail below the cap and clear above it.
  let v=B.z-B.half-.8;
  while(v>U.z0&&!D.surface.deck.layers(side*(U.half(v)-.24),v).some(l=>l.stage==='deck'))v-=.03;
  assert.ok(v>U.z0,'could not locate an exposed, unobstructed patch of deck');
  const [x,y,z]=D.surface.global(side*(U.half(v)-.24),U.deckY(v),v);
  for(const dv of [-.48,0,.48]){
    const [px,,pz]=D.surface.global(side*(R.sample(v+dv).x+.48),0,v+dv);
    const shot=height=>shoreHullSweep(D,{body:{y:height}},x,z,px,pz,{side},pose);
    assert.ok(shot(y+.16).blocked,'a low jump must not penetrate the side');
    const cap=Math.max(R.sample(v+dv).y,R.sample(v+dv*.5).y,R.sample(v).y);
    const high=shot(D.surface.global(0,cap+.18,v)[1]);
    assert.ok(!high.blocked&&high.railCleared,'a high jump should clear the rail');
    const jump={side,railCleared:true};
    assert.equal(shoreJumpContact(D,{body:{y:y+.16}},x,z,jump,pose)?.stage,'deck');
    assert.equal(shoreJumpContact(D,{body:{y:y-.18}},x,z,jump,pose),null);
  }
}
function survey(mesh,berth,side,low,hull){
  const s={...parkedPose({mesh},berth),mesh,alive:true};
  mesh.position.set(s.x,.14,s.z);mesh.rotation.set(0,s.yaw,0);mesh.updateMatrixWorld(true);
  let pilot,sweptContacts=0;
  const D=mount(deckCrewContacts,T,mountDeckSurface,{get w(){return pilot?.w;}},()=>null,{berth})(s,false);
  const checkedSweep=(D,W,J,pose,dt,trace)=>{
    const hit=shoreSweptLanding(D,W,J,pose,dt,trace);
    if(hit){
      sweptContacts++;
      // Exercise the exact real contact, not a stand-in walking surface.
      assert.equal(shoreSweptLanding(D,W,J,pose,1/60,trace),null);
      assert.equal(shoreSweptLanding(D,W,J,pose,dt,{...trace,cleared:false}),null);
      assert.equal(shoreSweptLanding(D,W,{...J,entered:false},pose,dt,trace),null);
      assert.equal(shoreSweptLanding(D,W,J,pose,dt,{...trace,calls:2}),null);
      assert.equal(shoreSweptLanding(D,{...W,x:W.x+1},J,pose,dt,trace),null);
      assert.equal(shoreSweptLanding(D,{...W,body:{...W.body,vy:1}},J,pose,dt,trace),null);
      assert.equal(shoreSweptLanding({...D,atSea:true},W,J,pose,dt,trace),null);
      assert.equal(shoreSweptLanding({...D,visit:true},W,J,pose,dt,trace),null);
    }
    return hit;
  };
  const h=bind(world,()=>pilot,()=>s,D,shoreJumpContact,shoreHullSweep,shoreAirDeflection,checkedSweep,createShipSwimHull);
  pilot=createWalker({camera:new T.PerspectiveCamera(),canvas:{addEventListener(){}},world:h.world,
    pirate:{object:new T.Group(),update(){}},low});
  const W=pilot.w,U=mesh.userData.walkInfo,R=U.overboard,B=U.boardingBay,P=B.plank;
  checkClosedRail(D,side);
  const stations=[P.z+P.hw-.015,P.z-P.hw+.015,B.ropeZ,B.z-B.half-.36,0,R.stern+.3,R.bow-.3];
  const report={deck:0,plank:0,swim:0,late:0,dock:0,inside:0};
  const foot=new T.Vector3();
  for(const [fps,heave] of [[20,-.3],[60,1.1]])for(const deg of [-62,-32,0,32,62])for(const v of stations){
    const aim=s.yaw-side*(Math.PI/2-deg*Math.PI/180),dt=1/fps;
    const start=launchPoint(D.surface,side,R,v,aim);
    if(!start)continue;
    for(const late of [false,true]){
      const tag=()=>JSON.stringify({berth:berth.id,deg,fps,v,late,foot});
      const seq=W.jumps;
      mesh.position.y=heave;mesh.rotation.set(0,s.yaw,0);
      let j=h.arm(null);
      function tick(n){
        mesh.position.y=heave+.1*Math.sin(n*dt*5);
        mesh.rotation.z=.024*Math.sin(n*dt*4);
        mesh.rotation.x=.019*Math.cos(n*dt*3.5);
        j=h.arm(track(j,D,pilot,world,s,{berth},dt));
        h.updateHullContact();
        pilot.update(dt);
      }
      pilot.enter(...start,aim);W.eyeView=true;W.look=Infinity;
      pilot.onKey({code:'KeyW'},true);pilot.onKey({code:'ShiftLeft'},true);
      if(late){
        for(let i=0;i<20&&!W.air;i++)tick(0);
        assert.ok(W.body.ledge&&!Number.isFinite(deckAt(W.x,W.z)),tag());
        report.late++;
      }
      pilot.onKey({code:'Space'},true);
      let penetration=false;
      for(let n=1;n<=fps*1.5;n++){
        tick(n);
        D.deckFrame.worldToLocal(foot.set(W.x,W.y,W.z));
        if(foot.z>=R.stern&&foot.z<=R.bow&&Math.abs(foot.x)<R.sample(foot.z).x-.04&&
            foot.y<U.deckY(foot.z)-.07&&!W.swim){
          if(!penetration)report.inside++;
          report.firstFailure??=tag();
          penetration=true;
        }
        if(!W.body.air)break;
      }
      pilot.onKey({code:'Space'},false);pilot.onKey({code:'KeyW'},false);pilot.onKey({code:'ShiftLeft'},false);
      assert.equal(W.jumps,seq+1,tag());
      assert.ok(!W.body.air,tag());
      const mustLand=hull===0&&fps===20&&deg===32&&Math.abs(v)<.001&&late;
      if(mustLand)assert.ok(!W.swim,tag());
      if(W.swim){report.swim++;continue;}
      const hit=j&&h.contact(W.x,W.z);
      if(mustLand)assert.equal(hit?.stage,'deck',tag());
      if(!hit){assert.ok(Math.abs(deckAt(W.x,W.z)-W.y)<.01,tag());report.dock++;continue;}
      assert.ok((j.plan.entered||hit.stage==='plank')&&Math.abs(hit.y-W.y)<.01,tag());
      assert.ok(D.surface.deck.layers(hit.u,hit.v).some(q=>q.stage===hit.stage&&Math.abs(q.y-hit.localY)<.01),tag());
      report[hit.stage==='plank'?'plank':'deck']++;
    }
  }
  assert.equal(sweptContacts,hull===0?1:0);
  return report;
}
for(const hull of [0,1,2,3,4,5,6])test('oblique dock jumps and ledge grace on both sides, hull '+hull,t=>{
  const low=hull%2===0;
  const mesh=compilePreview({hull,cannons:8,sails:6},{quality:low?'low':'high',flagMap,skin:pvpSkin(low?'classic':'golden'),pvp:true});
  group.add(mesh);
  try{
    const rows=[];
    for(const [bid,side] of [['B2',-1],['B1',1]]){
      const r=survey(mesh,layout.berths.find(b=>b.id===bid),side,low,hull);
      t.diagnostic(bid+' '+JSON.stringify(r));
      rows.push(r);
    }
    for (const r of rows) {
      assert.equal(r.inside,0,r.firstFailure);
      assert.ok(r.late>=30&&r.deck>0&&r.plank>0&&r.swim>0);
      assert.equal(r.deck+r.plank+r.swim+r.dock,r.late*2);
    }
  }finally{disposeShip(mesh);mesh.removeFromParent();}
});
