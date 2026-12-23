import test from 'node:test';
import assert from 'node:assert/strict';
import { harborTraffic, harborBotRows } from '../js/harborTraffic.js';
import { contact, resolveAll } from '../js/shipCollide.js';
import { readFileSync } from 'node:fs';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a));
const make=(x,z,yaw,len=24,beam=8,anchor=false)=>({x,z,yaw,speed:anchor?0:8,turn:0,alive:true,hull:{len,beam},anchor});
function run(bots,heading,enabled,seconds=30,dt=.05){
 let min=Infinity,ticks=0,distance=0;
 for(let t=0;t<seconds/dt;t++){
  const plans=bots.map((b,i)=>b.anchor?[b.yaw,0]:enabled?harborTraffic(b,heading(b,i,t*dt),8,bots):[heading(b,i,t*dt),1]);
  for(let i=0;i<bots.length;i++){
   const b=bots[i];if(b.anchor)continue;const [a,s]=plans[i];
   b.speed+=clamp(8*s-b.speed,-3*dt,2.2*dt);
   const rate=.62*(.35+.65*Math.min(b.speed/6,1));
   b.turn+=(clamp(wrap(a-b.yaw)*2,-1,1)-b.turn)*Math.min(1,dt*5);
   b.yaw+=b.turn*rate*dt;b.x+=Math.sin(b.yaw)*b.speed*dt;b.z+=Math.cos(b.yaw)*b.speed*dt;distance+=b.speed*dt;
  }
  for(let i=0;i<bots.length;i++)for(let j=i+1;j<bots.length;j++){
   const a=bots[i],b=bots[j];min=Math.min(min,Math.hypot(a.x-b.x,a.z-b.z));if(contact(a,b))ticks++;
  }
  resolveAll(bots,dt,{isStatic:s=>s.anchor});
 }return {min,ticks,distance,bots};
}
const scenarios=[
 ['head-on',()=>[make(0,-65,0),make(0,65,Math.PI,32,12)],(_,i)=>i?Math.PI:0],
 ['crossing',()=>[make(0,-65,0),make(-65,0,Math.PI/2)],(_,i)=>i?Math.PI/2:0],
 ['anchored',()=>[make(0,-80,0),make(0,0,Math.PI/2,36,13,true)],()=>0],
 ['angle-wrap',()=>[make(0,80,Math.PI-.01),make(0,-80,0)],(_,i)=>i?0:-Math.PI+.01],
 ['orbit',()=>Array.from({length:8},(_,i)=>{const a=i*Math.PI/4;return make(Math.sin(a)*125,Math.cos(a)*125,a+Math.PI,24+(i%3)*4,9);}),b=>{const d=Math.hypot(b.x,b.z),to=Math.atan2(-b.x,-b.z);return to+Math.PI/2-clamp((d-38)/30,-1,1)*.9;}]
];
for(const [name,start,heading] of scenarios)test(name,()=>{const secs=name==='orbit'?45:30;const a=run(start(),heading,false,secs),b=run(start(),heading,true,secs);assert.equal(b.ticks,0);assert.ok(b.min>=a.min);assert.ok(b.distance>100);if(name==='anchored')assert.deepEqual([b.bots[1].x,b.bots[1].z,b.bots[1].yaw],[0,0,Math.PI/2]);if(name!=='orbit')assert.ok(b.distance>a.distance*2);console.log(name,{before:a.ticks,after:b.ticks,min:b.min});});
test('wrapped navigation and unobstructed movement',()=>{const e=make(0,80,Math.PI-.01),o=make(0,-5,0);const p=harborTraffic(e,-Math.PI+.01,8,[e,o]);const q=harborTraffic(e,Math.PI+.01,8,[e,o]);assert.ok(Math.abs(wrap(p[0]-q[0]))<1e-8);assert.equal(p[1],q[1]);assert.deepEqual(harborTraffic(e,1.3,8,[e,make(1000,1000,0)]),[1.3,1]);});
test('silent host/proxy arrival and retained map marker, reward feedback',()=>{const src=p=>readFileSync(new URL(p,import.meta.url),'utf8');const pvp=src('../js/pvp.js'),main=src('../js/main.js'),map=src('../js/islandMap.js');assert.doesNotMatch(pvp,/THE COMMODORE!|the Commodore sails in/);assert.match(pvp,/THE COMMODORE SUNK!/);assert.match(main,/boss: !!e\.harborBoss/);assert.match(map,/SHOP_ICONS\.commodore/);assert.match(pvp,/harborBotRows\(bots.values\(\)\)/);});
test('busy-host snapshot includes Commodore without increasing cap',()=>{const regular=Array.from({length:14},(_,id)=>({alive:true,id})),boss={alive:true,harborBoss:true,id:99};const src=[...regular,boss,{alive:true,remote:true,harborBoss:true},{alive:false,harborBoss:true}];const rows=harborBotRows(src);assert.equal(rows.length,12);assert.equal(rows[0],boss);assert.deepEqual(rows.slice(1),regular.slice(0,11));assert.equal(src[14],boss);});
