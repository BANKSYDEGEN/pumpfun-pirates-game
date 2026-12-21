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
 const c=createCanoe({scene:scene(),layout,walker,pirate:{object:new T.Group()},world});
 const prompts=()=>c.prompts({s:ship,onFoot:walker.w.active,W:walker.w,docking});
 let exits=0;const controls={enabled:true},ctx={s:ship,docking,walker,controls,
  walkerExit(){exits++;walker.w.active=false;},
  goAshoreAt(x,z,yaw){assert.ok(Number.isFinite(yaw));place(x,z,ground(x,z));}};
 assert.equal(prompts().a.tag,'boardGilly');
 assert.equal(c.act('boardGilly',ctx),true);assert.equal(c.mode,'canoe');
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
 const route=[[-163,-111],...F.MAP_PATHS().river.filter(([x])=>x>=-161),[551,-64],[573,-75],[573,-107.9]];
 const tick=(joy)=>c.tick(1/60,{s:ship,controls,joy});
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
 follow(route);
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
