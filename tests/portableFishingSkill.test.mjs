import test from 'node:test';import assert from 'node:assert/strict';
import {createPortableFishing} from '../js/dock/portableFishing.js';
import {TIERS,STRIKES} from '../js/island/areas/fishTune.js';
import {padAction,BTN} from '../js/gamepad.js';
const ctx={me:{x:-205,z:-70,y:21,yaw:Math.PI,speed:0,platform:'shore'},water:(x,z)=>z<-73?20:null,ground:()=>19,blocked:()=>false,toFoot:(x,z)=>[x,z],zone:()=> 'lake'};
function game(tier='common',landOk=true){
 let t=0,enabled=true,identity='test',state,caught=[],requests=[],c=ctx;
 const f=createPortableFishing({context:()=>c,eligible:()=>enabled,getIdentity:()=>identity,now:()=>t,random:()=>.5,onFrame:s=>state=s,onCatch:x=>caught.push(x),request:async(action,b)=>{requests.push({action,b});return action==='inv_fish_bite'?{ok:true,mode:'pole',zone:b.cast.zone,platform:b.cast.platform,ticket:'signed',rarity:tier}:landOk?{ok:true,mode:'pole',zone:b.cast.zone,platform:b.cast.platform,item:'fish:perch',cm:32}:{ok:false};}});
 const advance=(dt)=>{t+=dt;f.tick();};return {f,advance,caught,requests,state:()=>state,now:()=>t,async hook(){f.tick();await f.press();advance(2500);assert.equal(f.phase,'bite');await f.press();assert.equal(f.phase,'fight');},move(){c={...ctx,me:{...ctx.me,x:ctx.me.x+2}};},swap(){identity='new';}};
}
for(const tier of Object.keys(TIERS))test(tier+' uses dock rarity pull count, no award before successful skill',async()=>{
 const g=game(tier);await g.hook();const n=TIERS[tier].pulls;
 assert.equal(g.state().fight.need,n);assert.equal(g.requests.length,1);
 for(let i=0;i<1450&&g.f.phase==='fight';i++){g.advance(10);const f=g.state()?.fight;if(f&&Math.abs(f.p-f.zc)<=f.zone/2&&g.now()/1000-f.lastPull>=.21){if(f.got<n-1)assert.equal(g.requests.length,1);await g.f.press();}}
 assert.equal(g.requests.length,2);assert.equal(g.caught.length,1);assert.equal(g.requests[0].b.cast.sessionId,g.requests[1].b.cast.sessionId);
});
test('three bad pulls snap and cannot trigger server landing; repeated presses do not add strike',async()=>{
 const g=game();await g.hook();
 for(let m=0;m<STRIKES;m++){for(let i=0;i<1000;i++){g.advance(10);const f=g.state().fight;if(Math.abs(f.p-f.zc)>f.zone/2&&g.now()/1000-f.lastPull>=.21)break;}await g.f.press();await g.f.press();}
 assert.equal(g.f.phase,'idle');assert.equal(g.requests.length,1);assert.equal(g.caught.length,0);
});
test('missed hook, movement and identity switch discard ticket without landing',async()=>{
 let g=game();g.f.tick();await g.f.press();g.advance(2500);g.advance(1700);assert.equal(g.f.phase,'idle');assert.equal(g.requests.length,1);
 for(const cancel of ['move','swap']) {g=game();await g.hook();g[cancel]();g.advance(15);assert.equal(g.f.phase,'idle');assert.equal(g.requests.length,1);}
});
test('fight expiry and denied landing do not invent a catch',async()=>{
 let g=game();await g.hook();g.advance(15000);assert.equal(g.f.phase,'idle');assert.equal(g.requests.length,1);
 g=game('common',false);await g.hook();for(let i=0;i<1450&&g.f.phase==='fight';i++){g.advance(10);const f=g.state()?.fight;if(f&&Math.abs(f.p-f.zc)<=f.zone/2&&g.now()/1000-f.lastPull>=.21)await g.f.press();}assert.equal(g.requests.length,2);assert.equal(g.caught.length,0);
});
test('D-pad Right fishes; face buttons, anchor and crouch retain their mappings',()=>{
 for(const mode of ['foot','sea']){assert.equal(padAction(mode,BTN.RIGHT,{}, {fishing:true}),'fish');assert.equal(padAction(mode,BTN.RIGHT,{}, {fishingActive:true}),'fish');for(const button of [BTN.X,BTN.A,BTN.R3,BTN.LEFT,BTN.RT,BTN.LT])assert.equal(padAction(mode,button,{}, {fishing:true,fishingActive:true}),padAction(mode,button,{},{}));assert.notEqual(padAction(mode,BTN.RIGHT,{}, {}),'fish');}
});
