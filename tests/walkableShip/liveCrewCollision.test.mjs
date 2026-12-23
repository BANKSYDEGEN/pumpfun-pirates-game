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
const {deckSurfaces,mountDeckSurface,stationaryGunners,crewStationBlocks,crewBodyBlocks}=await import('../../js/dock/deckWalk.js');
const {disposeShip}=await import('../../js/ships.js');
const {gunList}=await import('../../js/upgrades.js');

const {crewLodOf,deckCrewContacts,setCrewQuality,prepareLowerGunners,setLowerGunnersVisible}=await import('../../js/crew.js');


const levels=tier=>({hull:tier,cannons:8,sails:6,reload:5,range:6,armor:6});
function search(S,contacts,start,targets,frame){
 const delta=.14,queue=[start],visited=new Set(),reached=new Set();
 for(let i=0;i<queue.length&&i<50000;i++){
  const [x,y,z]=queue[i],key=[x,y,z].map(a=>Math.round(a/delta)).join(':');if(visited.has(key))continue;visited.add(key);
  for(const [n,t] of targets)if(Math.abs(y-t.y)<.42&&Math.hypot(x-t.x,z-t.z)<.62)reached.add(n);
  if(reached.size===targets.length)break;
  for(const [dx,dz] of [[delta,0],[-delta,0],[0,delta],[0,-delta]]){
   const next=S.deck.at(x+dx,z+dz,y);if(!next||Math.abs(next.y-y)>.52)continue;
   if(crewBodyBlocks(contacts(),x+dx,y,z+dz,x,z,frame.scale,frame.scaleY,frame.scaleZ))continue;
   queue.push([x+dx,next.y,z+dz]);
  }
 }
 return {missing:targets.filter(([n])=>!reached.has(n)).map(([n])=>n),visited:visited.size};
}
for(const quality of ['low','high'])for(let tier=0;tier<7;tier++)test(`${quality} hull ${tier} deck crew contacts, ladder, cabin, helm`,()=>{
 setCrewQuality(quality,quality==='low');
 const ship=compilePreview(levels(tier),{quality,ownerGunDeck:true,flagMap:new T.Texture(),skin:pvpSkin('golden'),pvp:true});
 try{
  const U=ship.userData,frame={x:-20,y:1.9,z:31,yaw:.88,scale:1.15,scaleY:1.2,scaleZ:1.1},W={body:{y:0}},lod=crewLodOf(U.body),u=lod.children[0].material.uniforms;
  u.uCapOff.value=1;
  const contacts=deckCrewContacts(U.body),S=mountDeckSurface(U,frame,()=>W,lod.userData.seats,contacts),B=makeBoarding({surface:S,frame,mesh:ship,deckFrame:U.body},{ashore:{x:-20,z:31}},{ground:()=>2});
  assert.ok(B);const roof=S.deck.route,base=S.deck.lookout.path[0],targets=[['mast',base],['cabin',roof.path[0]],['helm',roof.stand]];
  if(roof.plan?.hold?.stairs){const L=roof.plan.hold.stairs;targets.push(['hold entrance',{x:L.topX-.1,y:L.top,z:L.z}]);}
  for(const t of [0,7.31,21.4]){
   u.uT.value=t;const list=contacts();assert.ok(list.length>=6);assert.ok(list.every(c=>c.role!==3));
   for(const c of list){const [x,y,z]=S.global(c.x,c.y,c.z),[px,,pz]=S.global(c.x+.8,c.y,c.z);W.body.y=y;assert.ok(S.crewBlocked(x,z,px,pz),'body stops');W.body.y=y-2.5;assert.equal(S.crewBlocked(x,z,px,pz),false,'no cross deck');}
   for(const {L} of B.ladders){const result=search(S,contacts,[L.x,L.y,L.z],targets,frame);assert.deepEqual(result.missing,[],JSON.stringify({quality,tier,t,result}));}
  }
  if(lod.userData.lowerSeats){let count=0;while(!prepareLowerGunners(U.body))assert.ok(count++<36);assert.ok(setLowerGunnersVisible(U.body,true));const cs=contacts();assert.equal(cs.filter(c=>c.seat.lower).length,lod.userData.lowerSeats.length);const L=roof.plan.hold.stairs,h=roof.plan.hold;
   if(L){h.bulkhead.closed=false;h.bulkhead.slide=1;
    const lowerResult=search(S,contacts,[L.topX-.1,L.top,L.z],[['hold',{x:L.bottomX+.25,y:roof.plan.low,z:L.z}],['storage',{x:h.x+.88,y:roof.plan.low,z:h.chest}]],frame);
    assert.deepEqual(lowerResult.missing,[],JSON.stringify({quality,tier,lowerResult}));
   }
   assert.ok(setLowerGunnersVisible(U.body,false));assert.ok(contacts().every(c=>!c.seat.lower));}
  B.remove();
 }finally{disposeShip(ship);}
});
test('body sweep, alternate route, cross layer and overlap escape',()=>{
 const list=[{x:0,y:0,z:0,hopX:0,hopZ:0,size:1}];
 assert.ok(crewBodyBlocks(list,1,0,0,-1,0));assert.equal(crewBodyBlocks(list,1,0,.42,-1,.42),false);
 assert.equal(crewBodyBlocks(list,.2,0,0,0,0),false);assert.ok(crewBodyBlocks(list,.1,0,0,.2,0));assert.equal(crewBodyBlocks(list,0,2,0,-1,0),false);
});
