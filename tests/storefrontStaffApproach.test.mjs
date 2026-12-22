import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { t2w } from '../js/island/coast.js';
import { CASINO_Y as Y,CASINO_HALL as H } from '../js/island/casinoData.js';
import { casinoStaffApproach,casinoFootInside,setCasinoFootProbe } from '../js/island/casinoLazy.js';
import { createGuildRow,GUILD_STAFF_RANGE } from '../js/island/guildRow.js';
import { createTradeRow,TRADE_STAFF_RANGE } from '../js/island/tradeRow.js';
globalThis.location=new URL('http://localhost/?coast=1');
for(const low of [true,false]){
 test('casino near staff is independent of the strict live-table gate '+low,t=>{
   let feet=null;
   setCasinoFootProbe(()=>feet);t.after(()=>setCasinoFootProbe(null));
   const move=(dx,dz,dy=0)=> feet=[...t2w(H.arch.lx+dx,H.arch.lz+dz),Y+dy];
   for(const [dx,dz,dy] of [[-40,0,0],[5,0,0],[-4,0,H.ceil],[-7,24,0]]){
     move(dx,dz,dy);assert.equal(casinoStaffApproach(low),false);
   }
   move(low?-15:-24,0);
   assert.equal(casinoStaffApproach(low),true);
   assert.equal(casinoFootInside(),false);
   move(2,0);
   assert.equal(casinoFootInside(),true);
 });
 test('counter staff enters before the door with unchanged room and resident caps '+low,()=>{
   const town=(h,z,dx=0)=>new T.Vector3(h.site.dx+dx,1.70,h.site.d/2+z).applyAxisAngle(new T.Vector3(0,1,0),h.anchor.rotation.y).add(h.anchor.position);
   const guild=createGuildRow(new T.Group(),low);
   const gh=guild.halls.find(h=>h.site.id==='rent_1');
   const guildCamera=town(gh,4,-25);
   let s=0;
   for(let i=0;i<350;i++)guild.update(guildCamera,s+=.025);
   assert.ok(gh.frontage?.visible);
   assert.ok(gh.crew,'guild staff mounted on frontage without entering');
   if(low)assert.ok(!gh.room?.visible,'no full room drawn at the staff-only distance');
   assert.ok(guild.halls.filter(h=>h.crew).length<=(low?1:2));
   assert.ok(guild.halls.filter(h=>h.room).length<=(low?2:3));
   const trade=createTradeRow(new T.Group(),low,0);
   const h=trade.halls[1], tradeCamera=new T.Vector3(0,1.8,6+TRADE_STAFF_RANGE[low?'low':'high']-2)
     .applyAxisAngle(new T.Vector3(0,1,0),h.anchor.rotation.y).add(h.anchor.position);
   for(let i=0;i<350;i++)trade.update(tradeCamera,s+=.025);
   assert.ok(h.room?.visible,'existing room reveal cap');
   assert.ok(h.crew,'trade staff mounted from ahead');
   assert.ok(trade.halls.filter(q=>q.crew).length<=(low?1:2));
   assert.ok(trade.halls.filter(q=>q.room).length<=(low?2:3));
   const away=new T.Vector3(5000,0,5000);
   trade.update(away,s+12);guild.update(away,s+12);
   assert.ok([...trade.halls,...guild.halls].every(q=>!q.crew));
 });
}
