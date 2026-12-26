import test from 'node:test';
import assert from 'node:assert/strict';
import {createPortableFishing} from '../js/dock/portableFishing.js';
const moved='CANOE MOVED · CAST FROM STILL WATER';
function fixture({platform='canoe',delay=false}={}){
 let clock=0,identity='fixture',allowed=true,closed=false,respond=null,frame;
 const context={me:{x:0,y:20.45,z:0,yaw:Math.PI/2,speed:0,platform},water:()=>20,ground:()=>17.5,blocked:()=>false,toFoot:(x,z)=>[x,z],zone:()=> 'river'};
 const out={calls:[],toasts:[],clears:0,signals:[]};
 let rod=createPortableFishing({context:()=>closed?null:context,eligible:()=>allowed,getIdentity:()=>identity,now:()=>clock,random:()=>.5,onFrame:f=>frame=f,onClear:()=>out.clears++,onSignal:s=>out.signals.push(s),toast:(t,ms)=>out.toasts.push([t,ms]),
 request:(action,body)=>{out.calls.push(action);const reply={ok:true,mode:'pole',zone:body.cast.zone,platform:body.cast.platform,ticket:'fixture',rarity:'common'};return delay?new Promise(r=>respond=()=>r(reply)):Promise.resolve(reply);}});
 return {rod,context,out,get frame(){return frame},advance(x,ms=1000){clock=ms;context.me.x=x},revoke(){allowed=false},switchIdentity(){identity='other'},close(){closed=true},reply(){respond()}};
}
test('sole horizontal canoe movement cancels at existing threshold and explains it once',async()=>{
 const f=fixture();await f.rod.press();assert.equal(f.rod.phase,'wait');
 f.advance(1.149);f.rod.tick();assert.equal(f.rod.phase,'wait');assert.deepEqual(f.out.toasts,[]);
 f.advance(1.15,1010);f.rod.tick();assert.equal(f.rod.phase,'idle');assert.deepEqual(f.out.toasts,[[moved,2300]]);
 f.advance(2,2000);f.rod.tick();assert.deepEqual(f.out.toasts,[[moved,2300]]);assert.deepEqual(f.out.calls,['inv_fish_bite']);assert.equal(f.out.clears,1);
});
test('other invalidations and shore drift remain silent',async()=>{
 for(const invalidate of [f=>f.revoke(),f=>f.switchIdentity(),f=>f.close(),f=>{f.context.me.armed=true},f=>{f.context.me.speed=.4},f=>{f.context.me.moving=true},f=>{f.context.me.swimming=true},f=>{f.context.me.submerged=true},f=>{f.context.me.y+=2},f=>{f.context.me.platform='shore'}]){
  const f=fixture();await f.rod.press();f.advance(1.3);invalidate(f);f.rod.tick();assert.equal(f.rod.phase,'idle');assert.deepEqual(f.out.toasts,[]);assert.equal(f.out.clears,1);
 }
 const f=fixture({platform:'shore'});await f.rod.press();f.advance(1.3);f.rod.tick();assert.equal(f.rod.phase,'idle');assert.deepEqual(f.out.toasts,[]);
});
test('drift arriving before or after pending bite reply cannot duplicate feedback or resume cast',async()=>{
 for(const tickBeforeReply of [true,false]){
  const f=fixture({delay:true});const p=f.rod.press();f.advance(1.3);if(tickBeforeReply)f.rod.tick();f.reply();await p;assert.equal(f.rod.phase,'idle');assert.equal(f.out.clears,1);assert.deepEqual(f.out.calls,['inv_fish_bite']);assert.deepEqual(f.out.toasts,[[moved,2300]]);
 }
});
test('pending land receipt invalidation never gives the drift warning, and never resumes',async()=>{
 const f=fixture({delay:true});const bite=f.rod.press();f.reply();await bite;f.advance(0,2500);f.rod.tick();await f.rod.press();
 let land=null;
 for(let i=1;i<1450&&f.rod.phase==='fight';i++){
  const ms=2500+i*10;f.advance(0,ms);f.rod.tick();const q=f.frame.fight;
  if(q&&Math.abs(q.p-q.zc)<=q.zone/2&&ms/1000-q.lastPull>=.21){
   const p=f.rod.press();if(f.rod.phase==='landing'){land=p;break;}await p;
  }
 }
 assert.ok(land,'confirmed bite led to pending landing');f.advance(1.3,5000);f.rod.tick();assert.equal(f.rod.phase,'idle');f.reply();await land;assert.equal(f.rod.phase,'idle');assert.deepEqual(f.out.toasts,[]);assert.deepEqual(f.out.calls,['inv_fish_bite','inv_fish_land']);
});
