import test from 'node:test';
import assert from 'node:assert/strict';
import {applyRoom,newRoom,viewRoom,score,discards,rollDice,STATIONS,blackjackScore} from '../supabase/functions/pvp/doubloon.js';
import {doubloonAction,transact} from '../supabase/functions/pvp/doubloonApi.js';
function table(id,count=2){
 const r=newRoom(id);
 let now=900,seed=90;
 const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
 const view=(pid)=>viewRoom(r,pid,now);
 const msg=(pid,op,more={})=>({op,round:r.round,phase:r.phase,seq:view(pid).seats.find(p=>p.me)?.seq,name:'Tester '+String(pid).slice(-1),...more});
 const send=(pid,op,more)=>applyRoom(r,pid,msg(pid,op,more),now,rand);
 const tick=(ms)=>{now+=ms;send(null,'watch');};
 const ids=Array.from({length:count},(_,i)=>'private_id'+i);
 ids.forEach(pid=>send(pid,'join'));
 function start(){ids.forEach(pid=>send(pid,'ready'));tick(6001);}
 return {r,view,msg,send,tick,ids,start};
}
test('all six stations, five simultaneous players, NPC fill and redacted spectator state',()=>{
 for(const [id,g] of Object.entries(STATIONS)){
   const {r,view,send,ids,start}=table(id,g==='bar'?3:5);start();
   assert.equal(r.seats.length,ids.length);assert.ok(!r.seats.some(x=>x.bot));
   send('overflow','join');assert.ok(!view('overflow').seats.some(x=>x.me));
   assert.ok(!JSON.stringify(view()).includes('private_id'));assert.ok(!('deck' in view()));
   if(g==='draw'){
     assert.equal(view(ids[0]).seats[1].cards.filter(x=>x!=null).length,0);
     assert.equal(view(ids[0]).seats[0].cards.filter(x=>x!=null).length,5);
     assert.throws(()=>send(ids[0],'swap',{cards:[0,0]}));assert.throws(()=>send(ids[1],'bet'));
     ids.forEach(p=>send(p,'swap',{cards:[3,4]}));send(ids[0],'bet');ids.slice(1).forEach(p=>send(p,'check'));
     send(ids[1],'fold');ids.slice(2).forEach(p=>send(p,'call'));
     assert.equal(r.phase,'show');assert.ok(view().seats[1].cards.every(x=>x===null));assert.ok(view().seats[2].cards.every(Number.isInteger));
     assert.equal(r.seats.reduce((t,p)=>t+p.chips,0),500);
   }
   if(g==='blackjack'){
     if(r.phase==='hit')assert.equal(view().dealer[1],null);
     for(const p of ids)if(r.phase==='hit'&&!view(p).seats.find(q=>q.me).done)send(p,'stay');
     assert.equal(r.phase,'show');assert.ok(view().dealer.every(Number.isInteger));
     assert.ok(blackjackScore(r.dealer)>=17);
   }
   if(g==='dice'){ids.forEach(p=>send(p,'over'));assert.equal(r.phase,'show');assert.equal(r.dice.length,2);assert.deepEqual(view(ids[0]).dice,view(ids[1]).dice);}
   if(g==='bar'){
     for(const p of ids)while(r.phase==='roll'&&!view(p).seats.find(q=>q.me).done)send(p,'roll');
     assert.equal(r.phase,'show');assert.ok(view().seats.every(p=>p.rolls<=3));
   }
 }
});
test('draw integrity and pot conservation across 1,000 hands including all NPCs',()=>{
 for(const id of ['club_draw_1','club_draw_2']){
   const t=table(id,1),p=t.ids[0];
   for(let i=0;i<500;i++){
     t.start();const r=t.r;
     const funds=()=>r.seats.reduce((n,q)=>n+q.chips,0)+r.pot;
     const n=funds();
     assert.equal(t.view().seats.filter(q=>q.bot).length,2);
     const cmd=t.msg(p,'swap',{cards:[0,1,3]});t.send(p,'swap',{cards:[0,1,3]});
     assert.throws(()=>applyRoom(r,p,cmd,t.view().now));
     assert.equal(new Set(r.seats.flatMap(q=>q.cards)).size,15);
     if(r.phase==='openBet')t.send(p,i%2?'check':'bet');
     if(r.phase==='call')t.send(p,i%3?'call':'fold');
     assert.equal(funds(),n);assert.equal(r.phase,'show');
     t.tick(6000);t.send(p,'sync');
   }
 }
});
test('server deadlines, spectator admission, stale intents, disconnect and idle recovery',()=>{
 const t=table('club_draw_1',3);t.start();
 const id=t.ids[0],other=t.ids[1],request=t.msg(id,'swap',{cards:[3]});
 t.send(id,'leave');t.send('new','join');assert.ok(!t.view('new').seats.find(p=>p.me).playing);
 assert.throws(()=>applyRoom(t.r,id,request,t.view().now));assert.throws(()=>t.send('new','bet'));
 for(let i=0;i<8;i++){t.send(other,'sync');t.tick(9000);}
 assert.equal(t.r.phase,'open');assert.equal(t.r.seats.length,1);
});
test('two simultaneous edge requests never overwrite a seat or duplicate a move',async()=>{
 let row={revision:0,body:null};
 const db={from(){
   let update,rev;
   return {select(){return this;},eq(k,v){if(k==='revision')rev=v;return this;},
     async single(){return {data:structuredClone(row)};},update(v){update=v;return this;},
     async maybeSingle(){if(rev!==row.revision)return {data:null};row=update;return {data:{revision:row.revision}};}};
 }};
 const api=(pid,op,extra={})=>transact(db,'club_draw_1',pid,{op,...extra},()=>1);
 await Promise.all(['p','q','r'].map(pid=>api(pid,'join')));
 assert.equal(row.body.seats.length,3);
 const ready={round:0,phase:'open',seq:0};const out=await Promise.all([api('p','ready',ready),api('p','ready',ready)]);
 assert.equal(out.filter(o=>o.error).length,1);assert.equal(row.body.seats[0].seq,1);
 const second=await api('q','ready',ready);assert.equal(second.error,undefined);
 assert.equal(row.body.seats[1].seq,1);assert.equal(row.body.seats[1].ready,true);
 const stale=await api('r','ready',{...ready,round:99});assert.ok(stale.error);
 const ctx={db,whoAmI:async()=>null,json:(s)=>s};
 assert.equal(await doubloonAction(ctx,{station:'club_draw_1',pid:'p'}),401);
 assert.equal(await doubloonAction(ctx,{station:'not_in_game'}),400);
});
test('three-roll bartender matches and locked dice ordering',()=>{
 const t=table('club_tap',1),pid=t.ids[0];
 for(let i=0;i<200;i++){
   t.start();assert.equal(t.r.seats[1].name,'Gulliver');
   while(t.r.phase==='roll')t.send(pid,'roll');
   for(const p of t.r.seats){assert.ok(p.rolls>0&&p.rolls<=3);assert.deepEqual(p.roll.locked,[6,5,4].slice(0,p.roll.locked.length));}
   t.tick(6000);t.send(pid,'sync');
 }
});
