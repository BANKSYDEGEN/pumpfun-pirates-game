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
const {deckSurfaces,mountDeckSurface,stationaryGunners,crewStationBlocks}=await import('../../js/dock/deckWalk.js');
const {disposeShip}=await import('../../js/ships.js');
const {gunList}=await import('../../js/upgrades.js');

const {crewLodOf}=await import('../../js/crew.js');

const levels=tier=>({hull:tier,cannons:8,sails:6,reload:5,range:6,armor:6});
for (const ready of [false,true]) for(let tier=0;tier<7;tier++)
 test(`crew contact and open ladder routes: ${ready?'authored':'fallback'} tier ${tier}`,()=>{
  KIT.ready=ready;
  const ship=compilePreview(levels(tier),{quality:'high',flagMap:new T.Texture(),skin:pvpSkin('golden'),pvp:true});
  try{
   const U=ship.userData,seats=crewLodOf(U.body)?.userData.seats,gun=stationaryGunners(seats,U.lookoutRoute,U.walkInfo.half);
   assert.equal(gun.length,2,'two real mast-side crew anchors, not invisible aisle obstacles');
   const frame={x:-20,y:1.9,z:31,yaw:.88,scale:1.15},W={body:{y:0}};
   const S=mountDeckSurface(U,frame,()=>W,seats),B=makeBoarding({surface:S,frame,mesh:ship,deckFrame:U.body},{ashore:{x:-20,z:31}},{ground:()=>2});
   assert.ok(B);
   const live=S.deck.lookout?.path?.[0];assert.ok(live);
   for(const side of [-1,1]){
    const [[sx,sy,sz]]=gun.filter(g=>g[0]*side>0).sort((a,b)=>Math.hypot(a[0]-live.x,a[2]-live.z)-Math.hypot(b[0]-live.x,b[2]-live.z)).slice(0,1);
    const [x,y,z]=S.global(sx,sy,sz),[px,,pz]=S.global(sx-side*.7,sy,sz);W.body.y=y;
    assert.ok(S.crewBlocked(x,z,px,pz),'mast-side gunner is solid from normal approach');
    assert.equal(crewStationBlocks([[sx,sy,sz]],sx-side*.33,sy,sz,sx,sz),false,'escape overlaps');
    W.body.y=y-2.5;assert.equal(S.crewBlocked(x,z,px,pz),false,'no phantom below the deck');
    const L=B.ladders.find(x=>x.side===side).L;
    const start=[L.x,L.z],visited=new Set(),queue=[start],delta=.14;
    const dist=(a,b)=>Math.hypot(a-live.x,b-live.z);
    let reached=false;
    for(let i=0;i<queue.length&&i<30000;i++){
     const [a,b]=queue[i],k=`${Math.round(a/delta)},${Math.round(b/delta)}`;if(visited.has(k))continue;visited.add(k);
     if(dist(a,b)<.70){reached=true;break;}
     for(const [vx,vz] of [[delta,0],[-delta,0],[0,delta],[0,-delta]]){
      const next=S.deck.at(a+vx,b+vz,L.y);
      if(next?.stage!=='deck'||Math.abs(next.y-L.y)>.5)continue;
      if(crewStationBlocks(gun,a+vx,next.y,b+vz,a,b))continue;
      queue.push([a+vx,b+vz]);
     }
    }
    assert.equal(reached,true,'real mast ladder remains reachable from each rope entrance');
   }
   B.remove();
  }finally{disposeShip(ship);}
 });
