import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mountDeckSurface,isExposedFishingDeck} from '../js/dock/deckWalk.js';
import {captainRoute} from '../js/captainRoute.js';
import {buildQuarters} from '../js/captainQuarters.js';
import * as T from 'three';
import {createPortableFishing} from '../js/dock/portableFishing.js';
import {padAction,BTN} from '../js/gamepad.js';

test('physical cabins and cargo holds reject fishing, roofs and helm decks above them still allow it',()=>{
 const ctx=new Proxy({},{get:()=>()=>ctx});globalThis.document={createElement:()=>({getContext:()=>ctx})};
 for(const n of [16,24,32])for(const yaw of [-.73,1.2]){
  const route=captainRoute({zAt:t=>n*(t-.5),tAt:z=>z/n+.5,deckAt:()=>1.1,beam:5.2,roomTop:4.1,upperRise:n>16?.8:0});
  buildQuarters(new T.Group(),route,{lite:n===16,shadows:false,wallAt:()=>2.38,deckY:()=>1.1,aft:route.sternZ-.07,split:route.lower.toZ});
  const frame={yaw,x:45,z:26,y:.2,scale:1.12}, W={};
  const surface=mountDeckSurface({captainRoute:route,walkInfo:{z1:n*.46,half:()=>2.3,deckY:()=>1.1,base:[]}},frame,()=>W);
  const tryFloor=(x,z,y)=>{[W.x,W.y,W.z]=surface.global(x,y,z);return isExposedFishingDeck({surface,frame},W);};
  const found=new Set();let above=false;
  for(const closed of [true,false]){
   route.door.closed=closed;
   for(let x=-2;x<2;x+=.13)for(let z=-n/2;z<n*.46;z+=.12){
     const floors=surface.deck.layers(x,z);
     let inside=false,roof=false;
     for(const {stage,y} of floors){
       const [px,py,pz]=surface.global(x,y,z),[sx,sz]=surface.local(px,pz);
       if(surface.deck.at(sx,sz,(py-frame.y)/frame.scale)?.stage!==stage)continue; // coincident layers resolve to one real floor
       if(['room','passage','hold','holdStairs','cabin'].includes(stage)){assert.equal(tryFloor(x,z,y),false,stage);inside=true;}
       else {assert.equal(tryFloor(x,z,y),true,stage);roof ||= stage==='quarter'||stage==='helm';}
       found.add(stage);
     }
     above ||= inside&&roof;
   }
  }
  for(const stage of ['room','passage','hold','holdStairs','deck','quarter'])assert.ok(found.has(stage),stage);
  assert.ok(above,'same X/Z has an indoor and an outdoor walkable floor');
 }
});

test('entering the cabin cancels a pending cast, ignores delayed receipt and all actions indoors, and can cast again outdoors',async()=>{
 let t=0,open=true,frame,clear=0,requests=[],reply;
 const me={x:0,y:2,z:0,yaw:0,speed:0,platform:'ship_deck'};
 const f=createPortableFishing({context:()=>open?{me,water:()=>0,ground:()=>-4,toFoot:(x,z)=>[x,z],zone:()=> 'sea'}:null,
   eligible:()=>true,getIdentity:()=> 'local-fixture',now:()=>t,onFrame:s=>frame=s,onClear:()=>{frame=null;clear++},
   request:(action)=>{requests.push(action);return new Promise(r=>reply=r);}});
 f.tick();assert.equal(f.label(),'CAST FISHING POLE');
 const cast=f.press();assert.equal(frame.phase,'casting');
 open=false;f.tick();assert.equal(f.label(),null);assert.equal(clear,1);assert.equal(frame,null);
 await f.press();reply({ok:true,mode:'pole',zone:'ship_deck',platform:'ship_deck',ticket:'late',rarity:'common'});await cast;
 assert.deepEqual(requests,['inv_fish_bite']);assert.equal(f.phase,'idle');
 open=true;t=5100;f.tick();assert.equal(f.label(),'CAST FISHING POLE');
 const recast=f.press();reply({ok:true,mode:'pole',zone:'ship_deck',platform:'ship_deck',ticket:'second',rarity:'common'});await recast;
 assert.equal(f.phase,'wait');
 open=false;await f.press();f.tick();assert.equal(frame,null);assert.equal(f.label(),null);
 assert.deepEqual(requests,['inv_fish_bite','inv_fish_bite']);
});

test('real prompt, controller and keyboard routes share the same context guard',()=>{
 const src=readFileSync(new URL('../js/dock/index.js',import.meta.url),'utf8');
 assert.match(src,/\|\|!isExposedFishingDeck\(deckWalk,W\)\)return null;/);
 assert.match(src,/const poleContext=label&&portableContext\(\)/);
 assert.match(src,/const canFishPole=\(\)=>[^\n]*portableContext\(\)/);
 assert.match(src,/const pole=portableRod\?\.label\(\)&&portableContext\(\)/);
 assert.equal(padAction('foot',BTN.X,{}, {fishing:false,fishingActive:false}),'promptA|promptB');
 assert.equal(padAction('foot',BTN.X,{}, {fishing:true}),'promptA|promptB');
 assert.equal(padAction('foot',BTN.RIGHT,{}, {fishing:true}),'fish');
});
