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
const {disposeShip,updateShipRudder}=await import('../../js/ships.js');
const {createWalker}=await import('../../js/onfoot/walker.js');
const {coastLayout}=await import('../../js/dock/layout.js');
const {createHarborDeckLookup}=await import('../../js/dock/world.js');
const {parkedPose}=await import('../../js/dock/parkPose.js');
const {boardReach}=await import('../../js/hullReach.js');
const {deckSurfaces,mountDeckSurface}=await import('../../js/dock/deckWalk.js');
const {makeBoarding,planShoreJump,shoreJumpContact,shoreHullSweep,shoreAirDeflection,shoreSweptLanding,shoreBoardPose,rebaseShoreContact,shipRailJump,plankWalkOff,boardingPlankY,beginDryPlankDraw,beginWetPlankDraw,plankExitDraw}=await import('../../js/shipAccess.js');
const {createShipSwimHull}=await import('../../js/dock/shipSwimHull.js');
const dock=readFileSync(new URL('../../js/dock/index.js',import.meta.url),'utf8');
const {deckCrewContacts}=await import('../../js/crew.js');
const mount=new Function('deckCrewContacts','THREE','mountDeckSurface','walker','crewLodOf','docking',
  dock.slice(dock.indexOf('  function accessFrame('),dock.indexOf('  function maintainPlank('))+';return accessFrame;').bind(null,deckCrewContacts);
const hooks=new Function('plankWalkOff','THREE','world','get','P','moored','shoreJumpContact','shoreHullSweep','shoreAirDeflection','shoreSweptLanding','createShipSwimHull',`let deckWalk=null,onFoot=true,shoreJump=null,ropeSwimGuard=null;
const walker={get w(){return get().w;},snapCam(){get().snapCam()}};
const currentBoarding=D=>!!D&&D===moored;
const liveShipPoint=(D,x,y,z)=>{const [a,b]=D.surface.local(x,z);return D.deckFrame.localToWorld(new THREE.Vector3(a,(y-D.frame.y)/(D.frame.scaleY??D.frame.scale),b));};
const game={t:0},lastHitT=-Infinity,HULL_COMBAT_LOCK_S=10,coastContacts={blocked:()=>false};
const ctx={pvp:()=>null},ADM={},houses=null,shipHull=null,zip=null,ladders=null,crewF=null;
`+dock.slice(dock.indexOf('  function shoreContact('),dock.indexOf('  walkWorld.climb=('))+
';return {world:walkWorld,updateHullContact,contact:shoreContactHit,armed:()=>shoreJump,arm:j=>shoreJump=j,setDeck:D=>{deckWalk=D;onFoot=!D;}};').bind(null,plankWalkOff,T);

const layout=await coastLayout(),F=layout.FM, deckAt=createHarborDeckLookup(layout.decks);
const world={deckAt,ground:(x,z)=>Math.max(deckAt(x,z)??-Infinity,F.H(...layout.harborToFoot(x,z))),
  water:(x,z)=>deckAt(x,z)===null?F.waterAt(...layout.harborToFoot(x,z)):null,
  stairContact:()=>false,stairContinuity:()=>false,blocked:(x,z)=>F.hitCollider?.(...layout.harborToFoot(x,z))||false,camClamp:()=>{},layer:()=>{}};
world.groundAtHeight=world.ground; world.waterAtHeight=world.water;
const flagMap=new T.Texture();
const group=new T.Group();

for(const quality of ['low','high'])for(const skin of ['classic','golden','opal']){
 test(`${quality} ${skin}: both real planks catch a deliberate jump through the outer deck station margin`,()=>{
  const mesh=compilePreview({hull:6,cannons:8,sails:6},{quality,flagMap,skin:pvpSkin(skin),pvp:true});
  group.add(mesh);
  try{
   const ud=mesh.userData, P=ud.walkInfo.boardingBay.plank;
   // The shifted cannon station no longer overlaps this plank on all
   // hulls. Use a deliberate obstruction to exercise the negative case.
   const obstruction=deckSurfaces({...ud,walkInfo:{...ud.walkInfo,plankGunObstacles:
     [-1,1].map(sign=>{const x=sign*(P.rim+.62);return [x-.08,x+.08,P.z+.18,P.z+.34];})}});
   for(const [bid,side] of [['B1',1],['B2',-1]]){
    const b=layout.berths.find(b=>b.id===bid),s={...parkedPose({mesh},b),mesh,alive:true};
    mesh.position.set(s.x,.14,s.z);mesh.rotation.y=s.yaw;mesh.updateMatrixWorld(true);
    let pilot;
    const D=mount(T,mountDeckSurface,{get w(){return pilot?.w;}},()=>null,{berth:b})(s,false), S=D.surface;
    D.bridge=makeBoarding(D,b,world);assert.ok(D.bridge);
    mesh.updateMatrixWorld(true);
    const h=hooks(world,()=>pilot,()=>s,D,shoreJumpContact,shoreHullSweep,shoreAirDeflection,shoreSweptLanding,createShipSwimHull);
    pilot=createWalker({camera:new T.PerspectiveCamera(),canvas:{addEventListener(){}},world:h.world,
      pirate:{object:new T.Group(),update(){}},low:quality==='low'});
    const z=P.z+.26, x=side*(P.rim+.62);
    assert.equal(obstruction.layers(x,z).some(q=>q.stage==='plank'),false,'a cannon blocking the landing still excludes that footprint');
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
     const landed=h.contact(W.x,W.z);
     assert.ok(landed&&(plan.entered||landed.stage==='plank')&&!W.swim&&!W.body.air&&Math.abs(W.y-S.global(x,P.y,z)[1])<.025,
       JSON.stringify({bid,side,mode,local:S.local(W.x,W.z),y:W.y,expected:feet.y}));

    }
    D.bridge.remove();
   }
  }finally{disposeShip(mesh);mesh.removeFromParent();}
 });
}


const {waveHeight,stepSeaWeather}=await import('../../js/ocean.js');
const main=readFileSync(new URL('../../js/main.js',import.meta.url),'utf8');
const game={t:0};
const floatShip=new Function('game','waveHeight','updateShipRudder',
  main.slice(main.indexOf('const HULL_LIFT ='),main.indexOf('function moveShip('))+';return floatShip;')(game,waveHeight,updateShipRudder);

for(const quality of ['low','high'])for(const skin of ['classic','golden','opal'])
test(`${quality} ${skin}: an aged mooring lands on both live planks without moving world feet or camera at handoff`,()=>{
 const dt=quality==='low'?1/30:1/60;
 const mesh=compilePreview({hull:6,cannons:8,sails:6},{quality,flagMap,skin:pvpSkin(skin),pvp:true});
 group.add(mesh);
 try{for(const [bid,side] of [['B1',1],['B2',-1]]){
  const berth=layout.berths.find(b=>b.id===bid),P=mesh.userData.walkInfo.boardingBay.plank;
  const s={...parkedPose({mesh},berth),mesh,alive:true,anchor:true,_safe:true,speed:0,y:0,pitch:0,roll:0};
  const bob=()=>{game.t+=dt;floatShip(s,dt);mesh.updateMatrixWorld(true);};
  stepSeaWeather(0,null);game.t=14;
  for(let i=0;i<60;i++)bob();
  let pilot;
  const D=mount(T,mountDeckSurface,{get w(){return pilot?.w;}},()=>null,{berth})(s,false),S=D.surface;
  const until=game.t+2.4;while(game.t<until)bob();
  const camera=new T.PerspectiveCamera(),h=hooks(world,()=>pilot,()=>s,D,shoreJumpContact,shoreHullSweep,shoreAirDeflection,shoreSweptLanding,createShipSwimHull);
  pilot=createWalker({camera,canvas:{addEventListener(){}},world:h.world,pirate:{object:new T.Group(),update(){}},low:quality==='low'});
  const W=pilot.w,z=P.z+(skin==='opal'?.08:.18), aim=s.yaw-side*Math.PI/2+(skin==='opal'?.06*side:0),dx=Math.sin(aim),dz=Math.cos(aim);
  const [lx,,lz]=S.global(side*(P.end-.18),0,z);let start;
  for(let d=.17;d<4.1;d+=.055){
   const x=lx-dx*d,z=lz-dz*d,y=deckAt(x,z);
   if(Number.isFinite(y)&&Math.abs((deckAt(x-.28*dx,z-.28*dz)??-99)-y)<.18){start=[x,z];break;}
  }
  assert.ok(start);
  pilot.enter(...start,aim);W.eyeView=true;W.look=Infinity;
  pilot.onKey({code:'KeyW'},true);
  const pose=shoreBoardPose(D),plan=planShoreJump(D,W,world,[dx,dz],pose);
  assert.ok(plan,'real timber is reachable from this dry lane');
  h.arm({D,seq:W.jumps,plan,pose});
  pilot.onKey({code:'Space'},true);
  let n=0;while(n++<90){
   bob();h.armed().pose=shoreBoardPose(D);h.updateHullContact();pilot.update(dt);
   if(!W.body.air)break;
  }
  pilot.onKey({code:'Space'},false);pilot.onKey({code:'KeyW'},false);
  const landed=h.contact(W.x,W.z),before=new T.Vector3(W.x,W.y,W.z),oldCam=camera.position.clone();
  assert.ok(landed&&(plan.entered||landed.stage==='plank')&&!W.swim&&!W.body.air&&Math.abs(before.y-landed.y)<.005);
  const oldGhost=S.global(landed.u,landed.localY,landed.v)[1];
  assert.ok(Math.abs(oldGhost-before.y)>.10,'test actually distinguishes the old frozen mooring floor');
  const ray=new T.Raycaster(before.clone().add(new T.Vector3(0,.14,0)),new T.Vector3(0,-1,0),0,.28);
  const hit=ray.intersectObject(mesh,true).find(q=>q.object.isMesh&&!q.object.userData.outline&&q.object.material?.colorWrite!==false);
  assert.ok(hit&&Math.abs(hit.point.y-before.y)<.005,'first visible surface is the exact timber');
  // Near misses cannot use imaginary support or climb up from underneath.
  const under={body:{y:before.y-.18}}, clear={body:{y:before.y+1}};
  assert.equal(shoreJumpContact(D,under,before.x,before.z,plan,h.armed().pose),null);
  const out=D.deckFrame.localToWorld(new T.Vector3(side*(P.end+.22),P.y,z));
  assert.equal(shoreJumpContact(D,clear,out.x,out.z,{side},h.armed().pose),null);
  const uncut=D.deckFrame.localToWorld(new T.Vector3(side*(P.rim+.3),P.y,P.z+P.hw+.20));
  assert.equal(shoreJumpContact(D,clear,uncut.x,uncut.z,{side},h.armed().pose),null);
  rebaseShoreContact(D,W,landed,camera);h.arm(null);h.setDeck(D);
  const at=()=>{const [x,z]=S.local(W.x,W.z);return D.deckFrame.localToWorld(new T.Vector3(x,(W.y-D.frame.y)/D.frame.scaleY,z));};
  const actual=at(),body=new T.Vector3(W.x,W.y,W.z);
  assert.ok(actual.distanceTo(before)<1e-7,'no visual foot jump when moving into the deck frame');
  assert.ok(camera.position.clone().add(actual.clone().sub(body)).distanceTo(oldCam)<1e-7,'no eye jump');
  assert.ok(Math.abs(h.world.ground(W.x,W.z)-W.y)<.005&&W.body.last===W.y,'stable deck keeps real contact after rebase');
  W.camYaw=aim;pilot.onKey({code:'KeyW'},true);
  const startLocal=S.local(W.x,W.z)[0];
  for(let i=0;i<(quality==='low'?5:10);i++){bob();pilot.update(dt);assert.ok(!W.air&&!W.swim);}
  assert.ok((startLocal-S.local(W.x,W.z)[0])*side>.2,'can keep walking inboard');
  pilot.onKey({code:'KeyW'},false);
 }}finally{disposeShip(mesh);mesh.removeFromParent();}
});


for(const quality of ['low','high'])for(const skin of ['classic','golden','opal'])
test(`${quality} ${skin}: jump off both planks without a dry touchdown camera or feet snap`,()=>{
 const dt=quality==='low'?1/30:1/60;
 const mesh=compilePreview({hull:6,cannons:8,sails:6},{quality,flagMap,skin:pvpSkin(skin),pvp:true});
 group.add(mesh);
 try{for(const [bid,side,time] of [['B1',1,0],['B1',1,49],['B2',-1,49],['B2',-1,14]]){
  const berth=layout.berths.find(b=>b.id===bid),P=mesh.userData.walkInfo.boardingBay.plank;
  function run(apply){
   const s={...parkedPose({mesh},berth),mesh,alive:true,anchor:true,_safe:true,speed:0,y:0,pitch:0,roll:0};
   const bob=()=>{game.t+=dt;floatShip(s,dt);mesh.updateMatrixWorld(true);};
   stepSeaWeather(0,null);game.t=time;
   for(let i=0;i<60;i++)bob();
   let pilot;
   const D=mount(T,mountDeckSurface,{get w(){return pilot?.w;}},()=>null,{berth})(s,false),S=D.surface;
   const until=game.t+2.4;while(game.t<until)bob();
   const camera=new T.PerspectiveCamera(),h=hooks(world,()=>pilot,()=>s,D,shoreJumpContact,shoreHullSweep,shoreAirDeflection,shoreSweptLanding,createShipSwimHull);
   pilot=createWalker({camera,canvas:{addEventListener(){}},world:h.world,pirate:{object:new T.Group(),update(){}},low:quality==='low'});
   const W=pilot.w, [sx,sy,sz]=S.global(side*(P.end-.34),P.y,P.z+.18);
   const aim=s.yaw+side*Math.PI/2;
   h.setDeck(D);W.y=sy;pilot.enter(sx,sz,aim);W.eyeView=true;W.look=Infinity;
   pilot.onKey({code:'KeyW'},true);
   const J=shipRailJump(D,W,world);assert.ok(J);
   const live=(y=W.y)=>{
    const [x,z]=S.local(W.x,W.z);
    return D.deckFrame.localToWorld(new T.Vector3(x,(y-D.frame.y)/D.frame.scaleY,z));
   };
   D.dockJump=J;
   if(apply)J.draw=beginDryPlankDraw(J,W,live());
   pilot.onKey({code:'Space'},true);
   let trace=[],feet=[],eyes=[],gaps=[],max=0,air=0;
   for(let i=0;i<90;i++){
    bob();pilot.update(dt);J.crossed||=J.outside(W.x,W.z);
    const worldFeet=new T.Vector3(W.x,W.y,W.z),land=J.crossed&&!W.body.air;
    const draw=land?worldFeet.clone():live();
    const floor=!J.crossed&&J.onDeck(W.x,W.z)?live(J.floor(W.x,W.z)).y:null;
    if(apply)plankExitDraw(draw,J,W,floor);
    if(Number.isFinite(floor))gaps.push(draw.y-floor);
    if(feet.length)max=Math.max(max,draw.y-feet.at(-1).y);
    feet.push(draw);
    eyes.push(camera.position.clone().add(draw.clone().sub(worldFeet)));
    trace.push([W.x,W.y,W.z,W.body.air,camera.position.y,worldFeet.y]);air+=+W.body.air;
    if(!W.body.air)break;
   }
   pilot.onKey({code:'KeyW'},false);pilot.onKey({code:'Space'},false);
   assert.ok(air>8&&!W.body.air);
   const dry=Number.isFinite(deckAt(W.x,W.z))&&!W.swim;
   return {trace,feet,eyes,gaps,dry,hasDraw:!!J.draw};
  }
  const parent=run(false),fixed=run(true);
  assert.deepEqual(fixed.trace,parent.trace,'same physical trajectory and relative camera');
  assert.equal(fixed.dry,parent.dry);
  if(!fixed.dry){
   assert.equal(fixed.hasDraw,false,'short jumps into water keep the existing visual path');
   assert.deepEqual(fixed.feet,parent.feet);
   assert.deepEqual(fixed.eyes,parent.eyes);
   continue;
  }
  assert.ok(fixed.hasDraw);
  assert.ok(Math.min(...fixed.gaps)>-.002,'feet never sink into visible timber during takeoff');
  const [before,after]=fixed.trace.slice(-2);
  const last=(rows)=>rows.at(-1).y-rows.at(-2).y;
  assert.ok(Math.abs(last(fixed.feet)-(after[5]-before[5]))<1e-7,'feet end smoothly at physical ground');
  assert.ok(Math.abs(last(fixed.eyes)-(after[4]-before[4]))<1e-7,'eye ends smoothly at physical ground');
  const [x,z]=[after[0],after[2]];
  assert.ok(Math.abs(deckAt(x,z)-fixed.feet.at(-1).y)<.01,'feet land on real authored berth elevation');
 }}finally{disposeShip(mesh);mesh.removeFromParent();}
});

test('only an airborne moored-plank exit over real water takes on the wet render fade',()=>{
 const W={x:5,y:2,z:7,swim:false,body:{air:true,airT:.2,vy:-2.4}},J={drawWet:true,crossed:true};
 const live=new T.Vector3(5.12,4.1,6.85),out=new T.Vector3(),deep={deckAt:()=>null,water:()=>.2};
 assert.equal(beginWetPlankDraw({...J,crossed:false},W,deep,live),null);
 assert.equal(beginWetPlankDraw({...J,drawWet:false},W,deep,live),null);
 assert.equal(beginWetPlankDraw(J,W,{...deep,deckAt:()=>2.9},live),null);
 assert.equal(beginWetPlankDraw(J,W,{...deep,water:()=>null},live),null);
 assert.equal(beginWetPlankDraw(J,{...W,swim:true},deep,live),null);
 J.draw=beginWetPlankDraw(J,W,deep,live);assert.ok(J.draw);
 assert.ok(plankExitDraw(out,J,W));
 assert.ok(out.distanceTo(live)<1e-9,'leave the last hull-drawn pose without a pop');
 const w0={...W,body:{...W.body}};
 W.body.airT+=J.draw.horizon*.5;
 assert.ok(plankExitDraw(out,J,W));
 assert.ok(Math.abs(out.y-(live.y+w0.y)/2)<1e-9,'ease the render offset only');
 W.body.airT+=J.draw.horizon*.5+.001;
 assert.ok(plankExitDraw(out,J,W));
 assert.ok(out.distanceTo(new T.Vector3(w0.x,w0.y,w0.z))<1e-9,'reach the swimmer frame before splash');
 assert.deepEqual([W.x,W.y,W.z,W.body.vy,W.body.air],[w0.x,w0.y,w0.z,w0.body.vy,w0.body.air],'no Walker state change');
});

test('visible gangplank edges and nose are solid, without catching outside or below the real timber',()=>{
  for(const quality of ['low','high'])for(const skin of ['classic','golden','opal']){
    const mesh=compilePreview({hull:6,cannons:8,sails:6},{quality,flagMap,skin:pvpSkin(skin),pvp:true});group.add(mesh);
    try{
      const P=mesh.userData.walkInfo.boardingBay.plank;
      for(const [id,side] of [['B1',1],['B2',-1]]){
        const b=layout.berths.find(x=>x.id===id),s={...parkedPose({mesh},b),mesh,alive:true,anchor:true,_safe:true,speed:0,pitch:0,roll:0,y:0};
        game.t=14;const dt=quality==='low'?1/30:1/60;for(let i=0;i<60;i++){game.t+=dt;floatShip(s,dt);}
        let pilot;const D=mount(T,mountDeckSurface,{get w(){return pilot?.w;}},()=>null,{berth:b})(s,false),S=D.surface;
        D.bridge=makeBoarding(D,b,world);assert.ok(D.bridge);
        mesh.updateMatrixWorld(true);
        const pose=shoreBoardPose(D);
        for(const [u,v] of [[P.end-.16,P.z+P.hw-.044],[P.end-.16,P.z-P.hw+.044],[P.end-.016,P.z]]){
          const point=D.deckFrame.localToWorld(new T.Vector3(side*u,P.y,v));
          const ray=new T.Raycaster(point.clone().add(new T.Vector3(0,.34,0)),new T.Vector3(0,-1,0),0,.42);
          const hit=ray.intersectObject(mesh,true).find(q=>q.object.isMesh&&!q.object.userData.outline&&q.object.material?.colorWrite!==false);
          assert.ok(hit&&Math.abs(hit.point.y-point.y)<(u>P.end-.03?.016:.005),[id,quality,skin,u,v,hit?.point.y,point.y]);
          const W={swim:false,body:{y:point.y+.3}};
          assert.equal(shoreJumpContact(D,W,point.x,point.z,{side},pose)?.stage,'plank');
          W.body.y=point.y-.18;assert.equal(shoreJumpContact(D,W,point.x,point.z,{side},pose),null);
        }
        for(const [u,v] of [[P.end-.16,P.z+P.hw+.026],[P.end-.16,P.z-P.hw-.026],[P.end+.031,P.z]]){
          const point=D.deckFrame.localToWorld(new T.Vector3(side*u,P.y,v));
          assert.equal(shoreJumpContact(D,{swim:false,body:{y:point.y+.3}},point.x,point.z,{side},pose),null);
        }
        D.bridge.remove();
      }
    }finally{disposeShip(mesh);mesh.removeFromParent();}
  }
});

test('Golden B7 at a high crest gets only a proven dry-to-live-timber takeoff',()=>{
  const quality='low',dt=1/30,mesh=compilePreview({hull:6,cannons:8,sails:6},{quality,flagMap,skin:pvpSkin('golden'),pvp:true});
  try{
    group.add(mesh);
    const b=layout.berths.find(x=>x.id==='B7'),s={...parkedPose({mesh},b),mesh,alive:true,anchor:true,_safe:true,speed:0,pitch:0,roll:0,y:0};
    game.t=14;stepSeaWeather(0,null);
    const advance=()=>{game.t+=dt;floatShip(s,dt);mesh.updateMatrixWorld(true);};
    for(let i=0;i<60;i++)advance();
    let pilot;
    const D=mount(T,mountDeckSurface,{get w(){return pilot?.w;}},()=>null,{berth:b})(s,false),S=D.surface,t=game.t;
    while(game.t<t+2.4)advance();
    D.bridge=makeBoarding(D,b,world);
    const h=hooks(world,()=>pilot,()=>s,D,shoreJumpContact,shoreHullSweep,shoreAirDeflection,shoreSweptLanding,createShipSwimHull),camera=new T.PerspectiveCamera();
    pilot=createWalker({camera,canvas:{addEventListener(){}},world:h.world,pirate:{object:new T.Group(),update(){}},low:true});
    const P=mesh.userData.walkInfo.boardingBay.plank,yaw=s.yaw-Math.PI/2,dir=[Math.sin(yaw),Math.cos(yaw)];
    const [x,,z]=S.global(P.end-.18,0,P.z+.18);let start;
    for(let d=.17;d<4.1;d+=.055){
      const a=x-dir[0]*d,c=z-dir[1]*d,y=deckAt(a,c);
      if(Number.isFinite(y)&&Math.abs((deckAt(a-.28*dir[0],c-.28*dir[1])??-99)-y)<.18){start=[a,c];break;}
    }
    assert.ok(start);
    pilot.enter(...start,yaw);const W=pilot.w;W.eyeView=true;W.look=Infinity;
    assert.ok(boardReach(W,b,s));
    const pose=shoreBoardPose(D),plan=planShoreJump(D,W,world,dir,pose);
    const rise=D.deckFrame.localToWorld(new T.Vector3(P.end,P.y,P.z)).y-W.y;
    assert.ok(rise>2.32,'this live timber exceeds the old fixed jump ceiling');
    assert.ok(plan?.pace&&plan.height>rise&&plan.height<=rise+.28&&plan.height<=2.99);
    const tooHigh=pose.slice();tooHigh[13]-=1;
    assert.equal(planShoreJump(D,W,world,dir,tooHigh),null,'a plank beyond the crest allowance gets no boost');
    assert.equal(planShoreJump({...D,atSea:true},W,world,dir,pose),null);
    assert.equal(planShoreJump({...D,visit:true},W,world,dir,pose),null);
    assert.equal(planShoreJump(D,{...W,swim:true},world,dir,pose),null);
    assert.equal(planShoreJump(D,W,world,[0,1],pose),null);
    assert.equal(planShoreJump(D,W,{...world,blocked:()=>true},dir,pose),null);
    assert.equal(planShoreJump(D,W,world,null,pose),null);
    h.arm({D,seq:W.jumps,plan,pose});
    pilot.onKey({code:'KeyW'},true);pilot.onKey({code:'Space'},true);
    for(let i=0;i<62;i++){
      advance();h.armed().pose=shoreBoardPose(D);h.updateHullContact();pilot.update(dt);
      if(!W.body.air)break;
    }
    pilot.onKey({code:'KeyW'},false);pilot.onKey({code:'Space'},false);
    const hit=h.contact(W.x,W.z);
    assert.ok(plan.entered&&hit&&!W.body.air&&!W.swim&&Math.abs(W.y-hit.y)<.004);
    const draw=D.deckFrame.localToWorld(new T.Vector3(hit.u,hit.localY,hit.v));
    const ray=new T.Raycaster(draw.clone().add(new T.Vector3(0,.14,0)),new T.Vector3(0,-1,0),0,.28);
    const wood=ray.intersectObject(mesh,true).find(q=>q.object.isMesh&&!q.object.userData.outline&&q.object.material?.colorWrite!==false);
    assert.ok(wood&&Math.abs(wood.point.y-draw.y)<.005);
    D.bridge.remove();
  }finally{disposeShip(mesh);mesh.removeFromParent();}
});

for(const quality of ['low','high'])for(const skin of ['diamond','opal'])test(quality+' '+skin+' actual fitted ship planks permit an ordinary outward walk on both sides; closed rails and crew retain collision',()=>{
  let fitted=0, exits=0;
  for(let hull=0;hull<=6;hull++){
    const mesh=compilePreview({hull,cannons:8,sails:6,armor:6},{quality,flagMap,skin:pvpSkin(skin),pvp:true});
    group.add(mesh);
    try{
      const p=mesh.userData.walkInfo.boardingBay.plank;if(!p)continue;fitted++;
      for(const [bid,side] of [['B1',1],['B2',-1]])for(const wet of [false,true]){
        const b=layout.berths.find(q=>q.id===bid),s={...parkedPose({mesh},b),mesh,alive:true};
        mesh.position.set(s.x,.14,s.z);mesh.rotation.y=s.yaw;mesh.updateMatrixWorld(true);
        let pilot;
        const D=mount(T,mountDeckSurface,{get w(){return pilot?.w;}},()=>null,{berth:b})(s,wet),S=D.surface;
        // Exact production walker and its extracted actual dock collision hooks,
        // backed by deterministic lower dry floor or wet water after the edge.
        const localWorld={...world,deckAt:()=>wet?null:0,groundAtHeight:()=>wet?-8:0,waterAtHeight:()=>wet?0:null,ground:()=>wet?-8:0,water:()=>wet?0:null,blocked:()=>false};
        const h=hooks(localWorld,()=>pilot,()=>s,D,shoreJumpContact,shoreHullSweep,shoreAirDeflection,shoreSweptLanding,createShipSwimHull);
        pilot=createWalker({camera:new T.PerspectiveCamera(),canvas:{addEventListener(){}},world:h.world,
          pirate:{object:new T.Group(),update(){}},low:quality==='low'});
        const [x,y,z]=S.global(side*(p.end-.18),boardingPlankY(p,p.end-.18),p.z), W=pilot.w;
        W.y=W.body.y=y;h.setDeck(D);pilot.enter(x,z,s.yaw+side*Math.PI/2);W.y=W.body.y=W.body.last=y;
        const [nx,,nz]=S.global(side*(p.end+.08),p.y,p.z);
        assert.ok(S.blocked(nx,nz,x,z),'baseline boundary blocked'); // exact pre-patch collision
        const [bx,,bz]=S.global(side*(p.end+.08),p.y,p.z+p.hw+.15);
        assert.equal(plankWalkOff(D,W,bx,bz,x,z,()=>true),null,'not a nose crossing');
        assert.equal(plankWalkOff({...D,visit:{}},W,nx,nz,x,z,()=>true),null);
        assert.equal(plankWalkOff(D,W,nx,nz,x,z,()=>false),null,'external wall/raised ledge');
        const orig=S.crewBlocked;S.crewBlocked=()=>true;
        assert.equal(plankWalkOff(D,W,nx,nz,x,z,()=>true),null,'real crew body still obstructs');S.crewBlocked=orig;
        pilot.onKey({code:'KeyW'},true);
        for(let i=0;i<90&&!D.dockJump?.outside(W.x,W.z);i++)pilot.update(1/60);
        pilot.onKey({code:'KeyW'},false);
        assert.ok(D.dockJump?.walkingExit&&D.dockJump.outside(W.x,W.z),[hull,quality,side,wet,W.x,W.z,S.local(W.x,W.z)]);
        assert.equal(W.jumps,0,'no synthetic jump');assert.ok(W.body.air,'gravity starts the descent');
        const [u,v]=S.local(W.x,W.z),live=D.deckFrame.localToWorld(new T.Vector3(u,(W.y-D.frame.y)/(D.frame.scaleY??D.frame.scale),v));
        W.x=live.x;W.z=live.z;W.y=W.body.y=live.y;W.body.last=null;h.setDeck(null);
        for(let i=0;i<180&&W.body.air;i++)pilot.update(1/60);
        assert.equal(W.body.air,false);assert.equal(W.body.swim,wet);
        exits++;
      }
    }finally{disposeShip(mesh);mesh.removeFromParent();}
  }
  assert.ok(fitted>=1&&exits===fitted*4);console.log('ordinary gangplank exits',quality,fitted,exits);
});
