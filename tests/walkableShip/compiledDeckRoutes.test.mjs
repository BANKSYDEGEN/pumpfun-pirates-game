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
const {makeBoarding}=await import('../../js/shipAccess.js');
const {deckSurfaces,mountDeckSurface}=await import('../../js/dock/deckWalk.js');
const {disposeShip}=await import('../../js/ships.js');
const {gunList}=await import('../../js/upgrades.js');

function trace(S,start,points){
 let a=start;
 for(const p of points){
  const count=Math.ceil(Math.hypot(p.x-a.x,p.z-a.z)/.075)||1;
  let prev=a.y;
  for(let i=1;i<=count;i++){
   const x=a.x+(p.x-a.x)*i/count,z=a.z+(p.z-a.z)*i/count,q=S.at(x,z,prev);
   assert.ok(q&&Math.abs(q.y-prev)<.53,JSON.stringify({a,p,x,z,prev,q,layers:S.layers(x,z)}));
   prev=q.y;
  }
  a={...p,y:prev};
 }
 return a;
}

function district(S,origin,stage){
 const step=.105, queue=[{...origin,ix:0,iz:0}],seen=new Set(['0/0']),res=[];
 for(let n=0;n<queue.length;n++){
  const p=queue[n];res.push(p);
  for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){
   const ix=p.ix+dx,iz=p.iz+dz,key=ix+'/'+iz;
   if(seen.has(key))continue;
   const x=origin.x+ix*step,z=origin.z+iz*step;
   const q=S.layers(x,z).find(q=>q.stage===stage&&Math.abs(q.y-p.y)<.5);
   if(!q)continue;
   seen.add(key);queue.push({x,z,y:q.y,ix,iz});
  }
 }
 return res;
}
function assertOpening(ship,W,{L,R,side}){
 ship.updateMatrixWorld(true);
 const meshes=[];
 ship.traverseVisible(m=>{if(m.isMesh&&!m.name.includes('outline'))meshes.push(m);});
 // Trace out from the clear deck centre to the rope. The actual merged art
 // must leave body room at shin/waist/head height, not just logical input.
 const ray=new T.Raycaster(), frame=ship.userData.body.getObjectByName("pvpLift")||ship.userData.body;
 for(const dz of [-.20,0,.20])for(const dy of [.20,.48,.72,1.03,1.29]){
   const y=W.deckY(R.z)+dy;
   const a=frame.localToWorld(new T.Vector3(L.x-side*.055,y,R.z+dz));
   const b=frame.localToWorld(new T.Vector3(R.x+side*.14,y,R.z+dz));
   ray.set(a,b.clone().sub(a).normalize());ray.far=a.distanceTo(b);
   const hit=ray.intersectObjects(meshes,false)[0];
   assert.ok(!hit,'visible blockage '+JSON.stringify({dz,dy,side,point:hit&&frame.worldToLocal(hit.point.clone()).toArray(),mesh:hit?.object?.material?.name,parents:[hit?.object?.parent?.name,hit?.object?.parent?.parent?.name],bay:W.boardingBay,near:ship.userData.gunSlots.filter(g=>g.sx===side&&Math.abs(g.z-R.z)<1.7).map(g=>[g.z,g.r])}));
 }
}
for(const quality of ['low','high'])for(let level=0;level<TRAITS.hull.length;level++){
 test(quality+' '+TRAITS.hull[level].name+' connects stern, mirrored stairs, both deck lanes and raised bow',()=>{
  const ship=compilePreview({hull:level,cannons:level,sails:level},{quality,flagMap:new T.Texture(),skin:pvpSkin('classic'),pvp:true});
  try {
   const S=deckSurfaces(ship.userData),r=S.route,C=S.castle,W=ship.userData.walkInfo;
   assert.ok(r?.plan&&C);
   if(W.aftMastFoot){
     const m=W.aftMastFoot;
     assert.ok(!S.layers(0,m.z).some(q=>q.y>=m.y-.02&&['quarter','quarterBridge','upperStairs','helm'].includes(q.stage)),'do not walk through the mast visible between flights');
   }
   if(r.upper){
     const f=r.upper,l=f.x-f.width*.5;
     assert.equal(f.width,r.upperWidth);assert.equal(f.x,0);
     for(const x of [l+.35,f.x,l+f.width-.35]){
       for(let n=0;n<f.count;n++){
         const z=f.fromZ-(n+.5)*f.tread;
         const mast=W.aftMastFoot,occluded=mast&&Math.abs(x)<mast.r+.23&&Math.abs(z-mast.z)<mast.r+.23;
         if(!occluded)assert.ok(S.layers(x,z).some(q=>q.stage==='upperStairs'&&q.y>=f.y+f.riser*(n+1)-1e-7));
       }
     }
   }
   for(const side of ['port','star']){
     const guns=gunList({cannons:ship.userData.fireGuns,mesh:ship},side);
     assert.equal(guns.length,ship.userData.fireGuns);
     assert.ok(guns.every(m=>!m.userData.boardingOpening));
   }
   if(r.upper){
     const aft=r.sternZ+.16, rearMax=r.plinthAft-.105-.23;
     const sideMin=r.upperWidth*.5+.28,sideMax=r.room.half+.14-.23;
     assert.ok(rearMax-aft>=.28 && sideMax-sideMin>=.19,'supported rear and side centre lines are walkable');
     const x=(sideMin+sideMax)*.5,z=(aft+rearMax)*.5;
     const choose=Array.from({length:15},(_,i)=>r.upper.fromZ+.13+i*.062).find(zp=>S.layers(0,zp).some(q=>q.stage==='quarter'));
     assert.ok(choose,'find clear fore crossover beside the upper stair foot');
     const start={x,z:choose,y:r.lower.top};
     const loop=[{x,z},{x:-x,z},{x:-x,z:choose},start];
     assert.ok(trace(S,start,loop));
     assert.ok(!S.layers(0,(r.plinthAft+r.upper.toZ)*.5).some(q=>q.stage==='quarter'),'plinth interior is solid');
     assert.ok(!S.layers(sideMax+.05,z).some(q=>q.stage==='quarter'),'outer guard still blocks the drop');
     assert.ok(!S.layers(0,aft-.05).some(q=>q.stage==='quarter'),'aft guard still blocks the drop');
     ship.updateMatrixWorld(true);
     const m=ship.userData.body,frame=m.getObjectByName('pvpLift')||m,meshes=[];
     ship.traverseVisible(o=>{if(o.isMesh&&!o.userData.outline)meshes.push(o);});
     const ray=new T.Raycaster();
     for(const pt of [{x,z},{x:0,z},{x:-x,z},{x:-x,z:choose},{x,z:choose}]){
       const a=frame.localToWorld(new T.Vector3(pt.x,r.lower.top+.095,pt.z));
       const b=frame.localToWorld(new T.Vector3(pt.x,r.lower.top-.12,pt.z));
       ray.set(a,b.clone().sub(a).normalize());ray.far=a.distanceTo(b);
       assert.ok(ray.intersectObjects(meshes,false).length,'actual rendered timber below each route point');
     }
   }
   const reserved=W.ropePassage;
   if(reserved){
     assert.ok(!ship.userData.gunSlots.some(s=>s.i===reserved.slot),'no cannon nor gunner left at the ladder bay');
     assert.equal(ship.userData.muzzles.port[reserved.slot].userData.boardingOpening,true);
     assert.equal(ship.userData.muzzles.star[reserved.slot].userData.boardingOpening,true);
   }
   const exit=trace(S,r.stand,r.path.slice().reverse());
   assert.ok(Math.abs(exit.y-r.path[0].y)<.25);
   for(const sign of [-1,1]){
    for(const dev of [-.24,.24]){
     const x=sign*r.lower.x+dev;
     const a={x,y:r.lower.y,z:r.lower.fromZ+.26};
     const b={x,y:r.lower.top,z:r.lower.toZ-.04};
     if(!S.layers(a.x,a.z).some(q=>q.stage==='deck'||q.stage==='stairs'))continue;
     assert.ok(Math.abs(trace(S,a,[b]).y-r.lower.top)<.30);
     assert.ok(Math.abs(trace(S,b,[a]).y-r.lower.y)<.36);
    }
   }
   if(r.lower.stairBounds)for(const side of [-1,1]){
    const f=r.lower, points=[];
    for(let i=0;i<=24;i++){
     const z=f.fromZ+.14+(f.toZ-f.fromZ-.22)*i/24;
     const [inside,outside]=f.stairBounds(z);
     const x=side*(outside-Math.min(.27,(outside-inside)*.36));
     points.push({x,z});
    }
    const origin={...points[0],y:f.y};
    const landed=trace(S,origin,points);
    assert.ok(Math.abs(landed.y-f.top)<.04,'wide outer tread leads onto real quarterdeck');
    assert.ok(Math.abs(trace(S,landed,points.slice().reverse()).y-f.y)<.30);
   }
   const walk=district(S,exit,'deck'),travel=walk.filter(p=>p.z>C.start-2.0);
   assert.ok(travel.length>0,'main deck has no path to the forecastle');
   for(const l of C.ladders){
    assert.ok(walk.some(p=>Math.hypot(p.x-l.foot.x,p.z-l.foot.z)<.74),JSON.stringify({unreachable:l.foot,walked:walk.length,maxZ:Math.max(...walk.map(p=>p.z))}));
    let q=S.at(l.top.x,l.top.z,l.top.y);
    assert.equal(q?.stage,'forecastle');
    const bow=district(S,{...l.top,y:q.y},'forecastle');
    assert.ok(bow.some(p=>p.z>C.finish-.95),'no traversable bow beyond ladder landing');
   }
   for(const sign of [-1,1])assert.ok(walk.some(p=>p.z>r.door.z+2&&p.z<C.start-.8&&p.x*sign>1),'no port/starboard deck path');
   assert.ok(!S.layers(0,C.finish+.25).some(q=>q.stage==='forecastle'),'no air walking past bow');
   for(const side of [-1,1]){
    const frame={x:0,y:0,z:0,yaw:0,scale:1},walker={};
    const surface=mountDeckSurface(ship.userData,frame,()=>walker);
    const visible=new T.Group(), D={surface,frame,deckFrame:visible,mesh:ship};
    assert.equal(makeBoarding(D,{ashore:{x:side*99,z:99}},{ground:()=>1.3}),null,'reject a remote stale transform');
    const x=side*(ship.userData.beam*.5+4.3), z=r.path[0].z+.20;
    const B=makeBoarding(D,{ashore:{x,z}},{ground:()=>1.3});
    assert.ok(B,'fitted hull keeps two reachable side ladders, without a gangway');
    assert.deepEqual(B.ladders.map(l=>l.side),[-1,1]);
    for(const l of B.ladders){
      assert.ok(surface.deck.layers(l.L.x,l.L.z).some(p=>p.stage==='deck'),'top ladder endpoint lands on actual deck');
      assert.ok(!surface.deck.layers(l.R.x,l.R.z).length,'outside rope has no invisible walk surface');
      assert.equal(Math.sign(l.R.x),l.side);
    }
    assert.equal(W.boardingBay.z,B.ropeZ);
    for(const l of B.ladders)assertOpening(ship,W,l);
    if(quality==='low'&&side===1)console.log('placement',ship.userData.hullName,
      JSON.stringify({fire:ship.userData.fireGuns,visual:ship.userData.deckGuns,slot:reserved?.slot??null,
        slotZ:reserved?.z??null,ropeZ:B.ropeZ,portX:B.ladders[1].R.x,starX:B.ladders[0].R.x}));
    const model=visible.getObjectByName('ship-rope-boarding-ladders').children[0];
    model.geometry.computeBoundingBox();
    assert.ok(model.geometry.boundingBox.min.y<0,'actual visible ladder reaches water');
    assert.ok(model.geometry.boundingBox.max.x>B.ladders[1].R.x&&model.geometry.boundingBox.min.x<B.ladders[0].R.x);
    assert.equal(visible.getObjectByName('berth-gangway'),undefined);
    assert.equal(B.plank,undefined);assert.equal(surface.deck.plank,undefined);
    B.remove();assert.equal(visible.children.length,0);
   }
   for(const f of [r.lower,r.upper].filter(Boolean)){
    for(let i=0;i<f.count;i++){
     const z=f.fromZ-f.tread*(i+.5),s=S.layers(f.x,z).find(q=>q.stage===(f===r.lower?'stairs':'upperStairs'));
     assert.ok(s&&s.y>=f.y+f.riser*(i+1)-1e-7,'stair support cannot be below the visible tread');
    }
   }
  } finally {disposeShip(ship);}
 });
}

for(const [skin,level,quality] of [['classic',0,'low'],['classic',6,'high'],['poseidon',0,'low'],['poseidon',6,'high'],['leviathan',6,'low']]){
 test(skin+' '+quality+' basket rail blocks the cut-off stern corners and sides, with spyglass access',()=>{
  const ship=compilePreview({hull:level,cannons:level,reload:6,range:6},{quality,flagMap:new T.Texture(),skin:pvpSkin(skin),pvp:true});
  try{
   ship.updateMatrixWorld(true);
   const body=ship.userData.body,deckFrame=body.getObjectByName('pvpLift')||body;
   const pt=deckFrame.getWorldPosition(new T.Vector3());
   const frame={x:pt.x,y:pt.y,z:pt.z,yaw:1.12,scale:deckFrame.getWorldScale(new T.Vector3()).x},w={body:{}};
   const S=mountDeckSurface(ship.userData,frame,()=>w),L=S.deck.lookout;
   assert.ok(L&&L.scope);
   const h=L.top;
   [w.x,w.y,w.z]=S.global(L.station.x,h,L.station.z);
   assert.equal(S.lookoutNear(w),'spyglass');assert.equal(S.blocked(w.x,w.z),false);
   const outside=(x,z)=>{const [wx,,wz]=S.global(x,h,z);assert.equal(S.blocked(wx,wz),true);};
   for(let i=0;i<64;i++){const angle=i*Math.PI/32;outside(L.radius*Math.cos(angle),L.mast+L.radius*Math.sin(angle));}
   for(const side of [-1,1]){
     outside(side*.88,L.rungZ-.06); // inside old full disk, outside actual stern chord
     outside(side*.88,L.rungZ+.05); // shoe/radius inset at the rail
   }
   const p=L.path[2];
   [w.x,w.y,w.z]=S.global(p.x,p.y,p.z);
   assert.equal(S.lookoutNear(w),'lookoutDown');
   assert.equal(S.blocked(w.x,w.z),false);
   outside(0,L.rungZ-.17); // opening is ladder-only, not a floating walking strip
  }finally{disposeShip(ship);}
 });
}

for(let tier=0;tier<7;tier++)test('maximum cannon/armor/reload preserves a clear rope bay on hull '+tier,()=>{
 const ship=compilePreview({hull:tier,cannons:8,reload:5,armor:6,sails:6,range:6},{quality:'low',flagMap:new T.Texture(),skin:pvpSkin('classic'),pvp:true});
 try{
  const U=ship.userData,frame={x:0,y:0,z:0,yaw:0,scale:1};
  const surface=mountDeckSurface(U,frame,()=>({}));
  const deckFrame=new T.Group();
  const B=makeBoarding({surface,frame,mesh:ship,deckFrame},{ashore:{x:U.beam*.5+4,z:U.captainRoute.path[0].z}},{ground:()=>1.25});
  assert.ok(B,'working ropes on the tightest gun/armor layout');for(const l of B.ladders)assertOpening(ship,U.walkInfo,l);
  B.remove();
 }finally{disposeShip(ship);}
});
test('max-cannon Golden Man-o’-War fires twelve from surviving muzzle points, never lookout gaps or rope bay',()=>{
 const ship=compilePreview({hull:6,cannons:8,sails:6,reload:5,range:6,armor:6},{quality:'high',flagMap:new T.Texture(),skin:pvpSkin('golden'),pvp:true});
 try {
  const U=ship.userData,w=U.walkInfo,slot=w.ropePassage;
  assert.ok(slot&&U.deckGuns>U.fireGuns);
  assert.equal(U.fireGuns,12);
  for(const side of ['port','star']){
   const row=U.muzzles[side],selected=gunList({cannons:U.fireGuns,mesh:ship},side);
   assert.equal(selected.length,12);
   const rope=row.find(q=>q.userData.station===slot.slot);
   assert.equal(rope,undefined);
   const gone=w.lookoutClearance.slots;
   const active=row.filter(m=>!m.userData.boardingOpening);
   assert.ok(active.every(m=>!gone.includes(m.userData.station)));
   assert.deepEqual(active.map(q=>q.userData.station),[0,1,2,5,6,7,10,11,12]);
   const expected=Array.from({length:12},(_,i)=>active[i%active.length]);
   assert.deepEqual(selected,expected,'same volley from only actual remaining barrel tips');
  }
  assert.ok(!U.gunSlots.some(s=>s.i===slot.slot));
  const frame={x:0,y:0,z:0,yaw:0,scale:1};
  const surface=mountDeckSurface(U,frame,()=>({})),visible=new T.Group();
  const B=makeBoarding({surface,frame,mesh:ship,deckFrame:visible},{ashore:{x:U.beam*.5+4.5,z:U.captainRoute.path[0].z}},{ground:()=>1.3});
  assert.ok(B&&B.ladders.length===2);
  assert.equal(B.ropeZ,slot.z);
  for(const l of B.ladders)assertOpening(ship,w,l);
  console.log('max-cannon rope placement',JSON.stringify({slot:slot.slot,z:slot.z,shots:U.fireGuns,visualSlots:U.deckGuns}));
  B.remove();
 }finally{disposeShip(ship);}
});
