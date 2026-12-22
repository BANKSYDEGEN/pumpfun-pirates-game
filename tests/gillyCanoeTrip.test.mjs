import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {fakeDom} from './helpers/fakeDom.mjs';
const dom=fakeDom({search:'?coast=1'});
const {coastLayout}=await import('../js/dock/layout.js');
const F=await import('../js/island/foot.js');
const {createCanoeHydro,createHarborDeckLookup}=await import('../js/dock/world.js');
const {createCanoe}=await import('../js/dock/canoe.js');
const {validatedPeerCanoe}=await import('../js/onfoot/net.js');
const {GILLY_CANOE,gillyCastingPierContains,gillyCastPresentation}=await import('../js/island/areas/gillySite.js');
const {LAGOON_DOCK,lagoonDockY}=await import('../js/island/areas/lagoon.js');
const {findPortableCast,createPortableFishing}=await import('../js/dock/portableFishing.js');
const {validatePortableCast}=await import('../supabase/functions/pvp/fishing.ts');
const A=new Proxy({}, {get:()=>[0,0,1,1]});
F.buildInland(A,true,[]);
const layout=await coastLayout(),toF=layout.harborToFoot,toH=layout.footToHarbor;
const deckAt=createHarborDeckLookup(layout.decks);
const foot={waterAt:F.waterAt,setLayer:F.setLayer,groundAt:(x,z)=>F.areaDeckAt(x,z)??F.H(x,z)};
const ground=(x,z)=>Math.max(deckAt(x,z)??-Infinity,foot.groundAt(...toF(x,z)));
const water=(x,z)=>deckAt(x,z)===null?F.waterAt(...toF(x,z)):null;
const world={ground,water,deckAt,blocked:(x,z)=>F.hitCollider(...toF(x,z))};
world.canoeHydro=createCanoeHydro({FM:F,toF,foot,water,deckAt});
// Exercise the B14 / B13 trip under the physical current. coastLayout
// translates coordinates only, so the component directions are unchanged.
const {createRiverCurrent}=await import('../js/island/riverCurrent.js');
const sample=createRiverCurrent(F.MAP_PATHS().river,F.LAKE,F.FOOT_SWIM.depth);
let sawCurrent=false;
world.current=(x,z,y,out)=>{
 const [fx,fz]=toF(x,z),surface=water(x,z);
 out.x=out.z=0;
 if(surface===null||F.WATER_KIND.k!=='river'||F.WATER_KIND.mouth)return out;
 F.setLayer(y);
 try { sample(fx,fz,surface-foot.groundAt(fx,fz),out); }
 finally { F.setLayer(null); }
 if(Math.hypot(out.x,out.z)>1)sawCurrent=true;
 return out;
};
const scene=()=>new T.Scene();
const walker={w:{active:true,x:0,y:0,z:0,joy:{on:false,x:0,y:0}},freeSwim:{active:false}};
const place=(x,z,y)=>{const w=walker.w;Object.assign(w,{active:true,x,y,z,air:false,swim:false});};
const gill=toH(...GILLY_CANOE.approach);
const wolf=layout.berths.find(x=>x.id==='B1');
const berth=layout.berths.find(x=>x.id==='B14');
const berth13=layout.berths.find(x=>x.id==='B13');
const ship={x:wolf.x,z:wolf.z,yaw:wolf.yaw,anchor:true,sail:0,speed:0,alive:true,_safe:true};
const docking={mode:'docked',berth:wolf,berths:layout.berths};
test('quiet captions cover the fishing head and pier, not the shop/shore; touch keeps one button',()=>{
 assert.equal(gillyCastingPierContains(-209,-95,LAGOON_DOCK),true);
 assert.equal(gillyCastingPierContains(-205,-82,LAGOON_DOCK),true);
 assert.equal(gillyCastingPierContains(-196,-64.8,LAGOON_DOCK),false);
 assert.equal(gillyCastingPierContains(-211,-96,LAGOON_DOCK),false);
 for(const kind of ['dock','pole'])assert.equal(gillyCastPresentation(kind,false,true),'hidden');
 assert.equal(gillyCastPresentation('dock',true,true),'icon');
 assert.equal(gillyCastPresentation('pole',true,true),'hidden');
 assert.equal(gillyCastPresentation('pole',true,false),'icon');
 assert.equal(gillyCastPresentation(null,true,true),'label');
 const src=readFileSync(new URL('../js/dock/index.js',import.meta.url),'utf8');
 assert.match(src,/quiet=!storyLabel&&q.src\?\.id==='lagoon_fish'/);
 assert.match(src,/actA = a; actB = b; actC = c; actD = d;/);
 assert.match(src,/if\(icon\)btn.setAttribute\('aria-label',s.label\)/);
});
test('real canoe controller launches, paddles the surveyed river to B14, and leaves the ship docked',async()=>{
 place(gill[0],gill[1],lagoonDockY());
 const view=scene(),camera=new T.PerspectiveCamera();camera.position.set(gill[0],lagoonDockY()+3,gill[1]);
 let remoteBusy=false;
 const c=createCanoe({scene:view,layout,walker,pirate:{object:new T.Group()},world,gillyBusy:()=>remoteBusy});
 c.tick(1/60,{s:ship,camera});
 const reserve=view.getObjectByName('gilly_waiting_canoe');
 assert.ok(reserve?.visible,'working canoe is visible before boarding');
 const exactHull=reserve.children.find(o=>o.isMesh)?.geometry;
 assert.ok(exactHull && c.mesh.children.some(o=>o.geometry===exactHull),'reserve uses the working hull geometry');
 const [lx,lz]=toH(...GILLY_CANOE.launch);
 assert.ok(Math.hypot(reserve.position.x-lx,reserve.position.z-lz)<.01);
 remoteBusy=true;c.tick(1/60,{s:ship,camera});
 assert.equal(reserve.visible,false);assert.equal(c.act('boardGilly',{s:ship,walker,walkerExit(){throw Error('occupied canoe boarded');}}),false);
 remoteBusy=false;
 for(let i=0;i<64;i++)c.tick(1/60,{s:ship,camera});
 assert.ok(reserve.visible,'visible once other canoe leaves the slip');

 const prompts=()=>c.prompts({s:ship,onFoot:walker.w.active,W:walker.w,docking});
 let exits=0;const controls={enabled:true},ctx={s:ship,docking,walker,controls,
  walkerExit(){exits++;walker.w.active=false;},
  goAshoreAt(x,z,yaw){assert.ok(Number.isFinite(yaw));place(x,z,ground(x,z));}};
 assert.equal(prompts().a.tag,'boardGilly');
 assert.equal(c.act('boardGilly',ctx),true);assert.equal(c.mode,'canoe');
 assert.equal(reserve.visible,false);
 assert.ok(Math.hypot(c.mesh.position.x-lx,c.mesh.position.z-lz)<.01);
 for(let i=0;i<64;i++)c.tick(1/60,{s:ship,camera});
 assert.equal(reserve.visible,false,'no replacement overlaps an occupied slip');

 assert.equal(c.act('boardGilly',ctx),false);assert.equal(exits,1);
 assert.equal(controls.enabled,false);assert.ok(c.mesh.position.y>20);
 const gillLanding=prompts()?.a;
 assert.equal(gillLanding?.tag,'landPier');assert.match(gillLanding.label,/GILLY/);
 assert.equal(c.act('landPier',ctx),true);assert.equal(c.mode,'beached');
 assert.equal(prompts()?.a?.tag,'boardPierCanoe');
 assert.equal(c.act('boardPierCanoe',ctx),true);
 assert.equal(c.act('boardShip',ctx),false,'stale action must not teleport to remote own ship');
 const ctxFish=()=>({me:{x:c.state.cx,z:c.state.cz,y:world.canoeHydro(c.state.cx,c.state.cz)+.45,yaw:c.state.cyaw,speed:c.state.cspd,platform:'canoe'},water,ground,blocked:world.blocked,toFoot:toF,zone:()=> 'lake'});
 const target=findPortableCast(ctxFish().me,ctxFish());
 assert.ok(target);assert.equal(validatePortableCast(target.cast).ok,true,JSON.stringify(target.cast));
 const requests=[];let now=0, frame;
 const rod=createPortableFishing({context:ctxFish,eligible:()=>true,getIdentity:()=> 'test-pirate',now:()=>now,random:()=>.5,onFrame:x=>frame=x,
   request:async(action,b)=>{requests.push(action);return action==='inv_fish_bite'?{ok:true,mode:'pole',zone:b.cast.zone,platform:b.cast.platform,ticket:'fixture',rarity:'common'}:{ok:true,mode:'pole',zone:b.cast.zone,platform:b.cast.platform,item:'fish:perch',cm:32};}});
 rod.tick();await rod.press();assert.equal(rod.phase,'wait');
 now=2500;rod.tick();await rod.press();assert.equal(rod.phase,'fight');
 for(let i=0;i<1450&&rod.phase==='fight';i++){now+=10;rod.tick();const f=frame.fight;if(f&&Math.abs(f.p-f.zc)<=f.zone/2&&now/1000-f.lastPull>=.21)await rod.press();}
 assert.deepEqual(requests,['inv_fish_bite','inv_fish_land']);
 const before=[ship.x,ship.z,ship.yaw,docking.mode,docking.berth.id];
 const route=[[-212.65,-104],[-163,-111],...F.MAP_PATHS().river.filter(([x])=>x>=-161),[551,-64],[573,-75],[573,-107.9]];
 const tick=(joy)=>c.tick(1/60,{s:ship,controls,joy,camera});
 let sailed=0;
 function follow(points){
 for(const [fx,fz] of points){
  const [tx,tz]=toH(fx,fz);let hit=false;
  for(let i=0;i<1150;i++){
   const dx=tx-c.state.cx,dz=tz-c.state.cz,d=Math.hypot(dx,dz);
   if(d<.27){hit=true;break;}
   c.state.cyaw=Math.atan2(dx,dz);
   tick({on:true,x:0,y:-Math.min(.85,.2+d/4)});sailed++;
  }
  assert.ok(hit,'blocked toward '+fx+','+fz+' at '+toF(c.state.cx,c.state.cz));
 }
 for(let i=0;i<80;i++)tick({on:false});
 }
 follow(route.slice(0,1));
 assert.ok(reserve.visible,'new canoe spawns at the pier when the boarded hull clears it');
 follow(route.slice(1));
 assert.ok(sawCurrent,'sampled the flowing channel on the way to B14');
 assert.ok(sailed>2000);
 assert.ok(c.mesh.position.y<2);
 assert.match(prompts().a.label,/B14/);
 assert.equal(c.act('landPier',ctx),true);
 assert.ok(Math.hypot(walker.w.x-berth.ashore.x,walker.w.z-berth.ashore.z)<.01);
 assert.deepEqual([ship.x,ship.z,ship.yaw,docking.mode,docking.berth.id],before);
 assert.equal(c.act('boardPierCanoe',ctx),true);
 // Paddle around the seaward tip, not through the pier finger.
 follow([[615,-107.9],[617,-119],[615,-130],[573,-130]]);
 assert.match(prompts().a.label,/B13/);
 assert.equal(c.act('landPier',ctx),true);
 assert.ok(Math.hypot(walker.w.x-berth13.ashore.x,walker.w.z-berth13.ashore.z)<.01);
 assert.deepEqual([ship.x,ship.z,ship.yaw,docking.mode,docking.berth.id],before);
});


test('headset reel cue uses the same green window and strike count', async()=>{
 const {headsetFishingCue}=await import('../js/headset.js');
 const fight={p:.59,zc:.6,zone:.1,got:2,need:4,miss:1};
 assert.deepEqual(headsetFishingCue({phase:'fight',fight}),['GREEN   ·   A   Pull now','2/4 pulls   ·   2 strikes left']);
 assert.match(headsetFishingCue({phase:'fight',fight:{...fight,p:.4}})[0],/Wait/);
 assert.match(headsetFishingCue({phase:'bite'})[0],/Hook it now/);
 assert.equal(headsetFishingCue(null),null);
});

test('surface swimmer can board the waiting canoe only within reach; high lake packets verify against water',()=>{
 const g=scene(), p=new T.Group();
 const c=createCanoe({scene:g,layout,walker,pirate:{object:p},world});
 const [x,z]=toH(...GILLY_CANOE.launch),surf=world.canoeHydro(x,z);
 place(x-1.4,z,surf-F.FOOT_SWIM.float);walker.w.swim=true;
 assert.ok(surf>20);assert.equal(c.prompts({s:ship,onFoot:true,W:walker.w,docking}).a.tag,'boardGilly');
 walker.w.y-=2;
 assert.notEqual(c.prompts({s:ship,onFoot:true,W:walker.w,docking})?.a?.tag,'boardGilly');
 place(x-1.4,z,surf-F.FOOT_SWIM.float);walker.w.swim=true;
 assert.equal(c.act('boardGilly',{s:ship,walker,docking,walkerExit(){walker.w.active=false;}}),true);
 const msg=[surf+.5,0,0];
 assert.deepEqual(validatedPeerCanoe(msg,[x,z,0,0],world),msg);
 assert.equal(validatedPeerCanoe([surf+10,0,0],[x,z,0,0],world),null);
 assert.equal(validatedPeerCanoe(msg,[...toH(-350,-150),0,0],world),null);
});
