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

const {crewLodOf,prepareLowerGunners,setLowerGunnersVisible,applyShipCrewRoster,setCrewQuality}=await import('../../js/crew.js');
const {cleanRoster}=await import('../../js/shipCrewRoster.js');
const options=(quality,skin='classic',pvp=true)=>({quality,ownerGunDeck:true,flagMap:new T.Texture(),skin:pvpSkin(skin),pvp});

const {cargoControl,commandBulkhead,advanceBulkhead}=await import('../../js/gunDeck.js');
const {cargoAt,cargoFloor}=await import('../../js/shipAccess.js');

function inspect(ship,hull,cannons){
  const u=ship.userData,p=u.captainRoute.plan,h=p.hold,F=p.stair;
  if(hull<3){
    assert.equal(h,null);assert.equal(F,null);assert.equal(p.opening,null);assert.ok(p.storage);
    const lod=crewLodOf(u.body),seats=lod.userData.seats;
    assert.equal(seats.filter(c=>c.info[0]===1).length,0);
    assert.equal(seats.filter(c=>c.info[0]===0).length,u.gunSlots.length);
    assert.equal(lod.userData.lowerSeats,undefined);assert.equal(u.showLowerBattery,null);
    assert.equal(prepareLowerGunners(u.body),false);assert.equal(setLowerGunnersVisible(u.body,true),false);
    assert.equal(u.walkInfo.n,0);assert.deepEqual(u.walkLanes,[]);
    for(const side of ['star','port']){
      const volley=gunList({mesh:ship,cannons:u.fireGuns},side);
      assert.equal(volley.length,u.fireGuns);
    }
    return;
  }
  const L=h.stairs,d=h.bulkhead;
  const key='hull '+hull+' cannons '+cannons;
  if(L)assert.ok(L.axis==='x'&&L.topX<-1.5&&L.bottomX>L.topX&&Math.abs(L.bottomX)<.85,key+' transverse starboard to central hold');
  else assert.ok(!u.walkInfo.boardingBay.plank,key+' old companionway only to preserve rope arrival');
  const frame={x:193,y:1.3,z:-44,yaw:1.23,scale:1.22,scaleY:1.38,scaleZ:1.09};
  const W={body:{},keys:{},yaw:1.23};
  const S=mountDeckSurface(u,frame,()=>W,crewLodOf(u.body)?.userData.seats);
  const deck=(x,z)=>S.deck.layers(x,z).some(t=>t.stage==='deck');
  if(L)assert.ok(deck(L.topX-.10,L.z),key+' stair head');
  assert.ok(deck(0,u.lookoutRoute.mast-1.02),key+' spyglass');
  if(L)assert.equal(cargoControl(h,0,L.top,L.z-1.02),null);
  const upper=u.gunSlots.filter(g=>g.sx>0),lod=crewLodOf(u.body),seats=[...lod.userData.seats];
  assert.equal(seats.some(c=>c.lower),false);
  assert.equal(u.body.getObjectByName('owned-interior-decorative-guns'),undefined);
  let attempts=0;
  assert.equal(setLowerGunnersVisible(u.body,true),false);
  while(!prepareLowerGunners(u.body))assert.ok(++attempts<28);
  const layer=lod.userData.lowerPrep.lower;
  assert.equal(layer.visible,false);assert.notEqual(layer,lod);
  assert.equal(u.body.getObjectByName('owned-lower-gunners'),layer);
  const own=layer.userData.nativeV7;
  assert.deepEqual(lod.userData.seats,seats);
  seats.push(...own.seats);
  assert.equal(setLowerGunnersVisible(u.body,true),true);
  assert.equal(layer.visible,true);
  setLowerGunnersVisible(u.body,false);assert.equal(layer.visible,false);
  assert.ok(u.showLowerBattery(true));
  const decorative=u.body.getObjectByName('owned-interior-decorative-guns');
  assert.equal(decorative.count,h.guns.length*2);
  u.showLowerBattery(false);assert.equal(decorative.visible,false);
  assert.ok(h.guns.length>=2&&h.guns.length===upper.length,key+' guns '+h.guns.length);
  assert.equal(seats.filter(c=>c.lower).length,h.guns.length*2);
  for(const [i,g] of h.guns.entries()){
    assert.ok(g.axis>=.39&&g.axis+.22<cargoAt(h,g.z).roof,key);
    assert.equal(cargoFloor(p,g.x,g.z),null);
    assert.equal(cargoFloor(p,-g.x,g.z),null);
    assert.equal(g.z,upper[i].z,key+' aligned');
    assert.equal(g.i,upper[i].i);
    for(const sx of [-1,1]){
      const gunner=seats.find(c=>c.lower&&c.info[1]===sx&&c.info[3]===g.i);
      assert.ok(gunner&&gunner.pose==='cannon'&&gunner.info[0]===0);
      assert.deepEqual(gunner.o,[sx*g.gx,g.y,g.z]);
      assert.ok(seats.some(c=>!c.lower&&c.info[0]===0&&c.info[1]===sx&&c.info[3]===g.i));
      assert.equal(cargoFloor(p,sx*g.gx,g.z),null);
    }
  }
  for(const side of ['star','port']){
    const volley=gunList({mesh:ship,cannons:u.fireGuns},side);
    assert.equal(volley.length,u.fireGuns);
    assert.ok(volley.every(m=>u.muzzles[side].includes(m)&&!m.userData.lowerGun&&!m.userData.boardingOpening));
  }
  // Real deck movement at each tread, including dismounts. No scripted ride.
  const move=(x,z)=>{
    const [a,,b]=S.global(x,0,z);
    S.layer(W.y);
    assert.equal(S.blocked(a,b,W.x,W.z),false,key+' blocked at '+[x,z,(W.y-frame.y)/frame.scaleY]);
    W.x=a;W.z=b;W.y=W.body.last=W.body.y=S.ground(a,b);
    return S.deck.at(x,z,(W.y-frame.y)/frame.scaleY);
  };
  let foot,footX; if(L){
  const head=L.topX-.105;foot=L.z;footX=L.bottomX+.15;
  // Require a continuous path between the two entrances, including the
  // collision radius of the gunner at the edge of the spyglass clearing.
  const mast=u.lookoutRoute.mast,queue=[[0,0]],seen=new Set();
  let reached=false;
  for(let k=0;k<queue.length;k++){
    const [i,j]=queue[k],a=head+i*.055,b=L.z+j*.055;
    if(Math.abs(a)<.09&&Math.abs(b-mast+1.02)<.09){reached=true;break}
    for(const [di,dj] of [[1,0],[0,-1],[-1,0],[0,1]]){
      const x=a+.055*di,z=b+.055*dj,id=(i+di)*500+j+dj;
      if(x>2.0||x<-u.walkInfo.half(z)||Math.abs(z-mast)>4.4||seen.has(id))continue;
      seen.add(id);
      const [wx,wy,wz]=S.global(x,L.top,z),[px,,pz]=S.global(a,L.top,b);
      if(deck(x,z)&&!S.crewBlocked(wx,wz,px,pz,wy))queue.push([i+di,j+dj]);
    }
  }
  assert.ok(reached,key+' spyglass to stair approach');
  [W.x,W.y,W.z]=S.global(head,L.top,L.z);
  assert.equal(move(head,L.z).stage,'deck');
  const steps=Math.ceil((footX-head)/.04);
  for(const down of [true,false]){
    for(let i=1;i<=steps;i++){
      const x=down?head+(footX-head)*i/steps:footX-(footX-head)*i/steps;
      const q=move(x,L.z);
      if(x>L.topX&&x<L.bottomX){
        assert.equal(q.stage,'holdStairs');
        assert.ok(S.stairContact(W.x,W.z,W.y));
        assert.ok(!deck(x,L.z));
      }
    }
    assert.equal(S.deck.at(down?footX:head,L.z,down?L.low:L.top).stage,down?'hold':'deck');
    if(down){
      for(let k=1;k<=48;k++)move(footX*(1-k/48),foot);
      for(let k=1;k<=48;k++)move(footX*k/48,foot);
    }
  }
  }else{
    // The original cabin flight, both descending and ascending, still
    // serves a dry cargo hold with a real stair landing.
    foot=F.bottomZ+.13;footX=F.x;
    const a=F.topZ+.05;
    [W.x,W.y,W.z]=S.global(F.x,F.top,a);
    for(let i=1;i<=64;i++){
      const z=a+(foot-a)*i/64; const q=move(F.x,z);
      assert.ok(q.stage==='holdStairs'||q.stage==='hold',key+' cabin flight '+z);
    }
    assert.equal(S.deck.at(F.x,foot,F.low).stage,'hold');
    for(let i=1;i<=64;i++){
      const z=foot+(a-foot)*i/64; const q=move(F.x,z);
      assert.ok(q.stage==='holdStairs'||q.stage==='hold',key+' return cabin flight '+z);
    }
  }
  const pass=()=>S.deck.at(0,d.z,d.y)?.stage==='hold';
  assert.ok(d.locked&&d.closed&&!pass());
  assert.equal(commandBulkhead(d,false,d.z+1),'UNLOCK STORAGE FIRST');
  commandBulkhead(d,true,d.z+1);
  commandBulkhead(d,false,d.z+1);
  advanceBulkhead(d,.15);assert.ok(!pass());
  advanceBulkhead(d,.25);assert.ok(pass());
  assert.ok(d.leaves.length===2&&d.leaves.every(t=>Math.abs(t.mesh.position.x)>.69));
  assert.equal(commandBulkhead(d,true,d.z),'STEP CLEAR OF THE DOOR');
  assert.equal(cargoFloor(p,.64,d.z),null);
  const visit=(x,z,tx,tz)=>{
    const n=Math.ceil(Math.hypot(tx-x,tz-z)/.048);
    for(let i=0;i<=n;i++){
      const a=x+(tx-x)*i/n,b=z+(tz-z)*i/n;
      assert.ok(cargoFloor(p,a,b)!=null,key+' blocked '+[a,b]);
    }
  };
  visit(F.x,h.foot,0,h.foot);
  visit(0,h.foot,0,h.fore-.345);
  visit(0,h.foot,h.x+.87,h.chest);
  assert.equal(cargoControl(h,h.x+.87,p.low,h.chest),'chest');
  assert.equal(cargoFloor(p,h.x,h.chest),null);
  assert.equal(cargoFloor(p,0,h.chest),p.low);
  assert.equal(cargoControl(h,0,p.low,h.chest),null,key+' old chest prompt');
  visit(0,foot,footX,foot);
  for(const side of [-1,1])assert.equal(cargoControl(h,0,d.y,d.z+side*.83),'door');
  commandBulkhead(d,true,d.z-1);
  assert.ok(!pass()&&d.locked&&d.closed);
  advanceBulkhead(d,.4);assert.ok(d.leaves.every(t=>!t.mesh.position.x));
}
for(let hull=0;hull<7;hull++)test('protected cargo, walkable stairs and aligned V8 battery, hull '+hull,()=>{
  for(let cannons=0;cannons<=8;cannons++){
    const ship=compilePreview({hull,cannons,sails:cannons%2?6:hull,range:6,armor:5,reload:6},options('low'));
    try{inspect(ship,hull,cannons)}finally{disposeShip(ship)}
  }
});
for(const quality of ['low','high'])for(let hull=0;hull<7;hull++)test(quality+' owned hull '+hull+' minimal upgrades and high maximum cannon geometry',()=>{
 for(const cannons of quality==='high'?[0,8]:[0]){
  const ship=compilePreview({hull,cannons},options(quality));
  try{inspect(ship,hull,cannons)}finally{disposeShip(ship)}
 }
});
test('cabin cache keeps lock, stair plan, and moving leaves private to each hull',()=>{
  const ships=['golden','diamond'].map(s=>compilePreview({hull:6,cannons:8,sails:6,range:6},options('high',s)));
  try{
    const [a,b]=ships.map(s=>s.userData.captainRoute.plan.hold);
    assert.notEqual(a.bulkhead,b.bulkhead);
    assert.notEqual(a.stairs,b.stairs);
    a.bulkhead.closed=false;advanceBulkhead(a.bulkhead,.42);
    assert.ok(b.bulkhead.closed&&b.bulkhead.slide===0&&b.bulkhead.leaves.every(t=>!t.mesh.position.x));
  }finally{ships.forEach(disposeShip)}
});

test('compact roster keeps saved deckhands for larger hulls without moving cannons or changing purchases',()=>{
  setCrewQuality('high');
  const ships=[0,3].map(hull=>compilePreview({hull},options('high','golden')));
  const saved=cleanRoster({'deck:1':'mara','port:1':'rowan'});
  try{
    for(const ship of ships){
      const body=ship.userData.body;assert.equal(applyShipCrewRoster(body,saved),true);
      const seats=crewLodOf(body).userData.seats;
      assert.equal(seats.find(s=>s.info[0]===0&&s.info[1]===1)?.lookV,38);
      if(ship.userData.levels.hull<3)assert.ok(!seats.some(s=>s.info[0]===1));
      else assert.equal(seats.find(s=>s.info[0]===1)?.lookV,34);
    }
    assert.deepEqual(saved,{'deck:1':'mara','port:1':'rowan'});
  }finally{ships.forEach(disposeShip);}
});
