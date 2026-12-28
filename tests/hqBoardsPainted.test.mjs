import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
// Explicit fail-closed network guard. Only synthetic local canvas data and
// pure render/hit functions are used; no source feed, image, or socket runs.
let attempts=0;
globalThis.fetch=()=>{attempts++;throw Error('network forbidden in this test')};
globalThis.WebSocket=class{constructor(){attempts++;throw Error('socket forbidden in this test')}};
const {currentFeed}=await import('../js/pumpfun/boardkit.js');
const {BOARD_ROWS,wallGrid,wallRow,mainBoardRow,MAIN_ROW_Y0,MAIN_ROW_H,displayedBoardMint,boardRows}=await import('../js/pumpfun/boardgrid.js');
const {WALL_BOARDS,drawWallPanel}=await import('../js/pumpfun/wallboards.js');
const {drawDexPanel,dexPanelRow}=await import('../js/pumpfun/dexpanel.js');
const {drawHQBoard}=await import('../js/pumpfun/render.js');
const now=600000;
const keys=['prices','bonding','trending','callouts','dexpaid','migrated','volume'];
function fixture(){
 const row=i=>({mint:'TESTMINT'+i,symbol:'T'+i,name:'Test '+i,progress:60+i,cap:1234,change:i-3,volume:1000*i,boost:15,amount:15,seenAt:now-1000,paidAt:now-2000,mcUsd:1500,createdAt:now-3000});
 const state={prices:{SUNK:{price:.01,updated:now-1000,stale:false,change:1,cap:1000,volume:100},AHOY:{price:.02,updated:now-1000,stale:false,change:-1,cap:2000,volume:200}},details:{},trades:{},status:Object.fromEntries(keys.map(k=>[k,'Fresh source'])),updated:Object.fromEntries(keys.map(k=>[k,now-1000])),flashes:{}};
 for(const k of keys.slice(1))state[k]=Array.from({length:k==='callouts'?13:10},(_,i)=>row(i));
 return state;
}
function canvas(W=640,H=512){
 const text=[],calls={};
 const noop=()=>{};
 const ctx=new Proxy({font:'20px sans-serif',fillText(t,x,y){text.push({t:String(t),x,y,font:this.font})},measureText(t){return {width:String(t).length*(Number(this.font.match(/([\d.]+)px/)?.[1])||20)*.49}},createLinearGradient(){return {addColorStop:noop}},createRadialGradient(){return {addColorStop:noop}}},{
 get(obj,k){if(k in obj)return obj[k];return (...args)=>{calls[k]=(calls[k]||0)+1}},
 });
 return {width:W,height:H,getContext:()=>ctx,text,calls};
}
test('fresh badges reject cached, absent, stale, failed, future and malformed quote snapshots',()=>{
 const s=fixture();
 assert.equal(currentFeed(s,'prices',now,['SUNK','AHOY']),true);
 assert.equal(currentFeed(s,'trending',now),true);
 for(const bad of ['Saved snapshot · refreshing','Feed offline','Some prices failed · last good values marked stale','Loading…','Connecting to source','Refresh failed · showing last good snapshot']){
  s.status.trending=bad;assert.equal(currentFeed(s,'trending',now),false,bad);
 }
 s.status.prices='Fresh source';s.prices.AHOY.stale=true;
 assert.equal(currentFeed(s,'prices',now,['SUNK','AHOY']),false);
 assert.equal(currentFeed(s,'prices',now,['SUNK']),true);
 delete s.prices.AHOY;assert.equal(currentFeed(s,'prices',now,['SUNK','AHOY']),false);
 s.prices={};assert.equal(currentFeed(s,'prices',now),false);
 s.prices.SUNK={price:0,updated:now};assert.equal(currentFeed(s,'prices',now,['SUNK']),false);
 s.prices.SUNK={price:.01,updated:now+31000};assert.equal(currentFeed(s,'prices',now,['SUNK']),false);
 s.prices.SUNK.updated=now-310000;assert.equal(currentFeed(s,'prices',now,['SUNK']),false);
 s.updated.trending=now+31000;s.status.trending='Fresh source';assert.equal(currentFeed(s,'trending',now),false);
});
test('rendered main, wall and DEX paint all ten hit targets; footer has no target',()=>{
 const s=fixture(),main=canvas(1536,384);drawHQBoard(main,s,now);
 for(const key of ['bonding','trending','callouts']){
  const rows=boardRows(s,key,now);
  for(let i=0;i<BOARD_ROWS;i++){
   const row=mainBoardRow({y:1-(MAIN_ROW_Y0+(i+.5)*MAIN_ROW_H)/384});
   assert.equal(displayedBoardMint(main,key,row),rows[i].mint);
  }
  assert.equal(displayedBoardMint(main,key,mainBoardRow({y:1-340/384})),null);
 }
 for(const compact of [false,true]){
  const {y0,h}=wallGrid(compact);
  for(const board of WALL_BOARDS.filter(b=>!b.ours)){
   const c=canvas();drawWallPanel(c,board,s,now,compact);
   const expected=board.rows(s,now).slice(0,10).map(r=>r.mint);
   for(let i=0;i<10;i++)assert.equal(displayedBoardMint(c,board.key,wallRow({y:1-(y0+h*(i+.5))/512},compact)),expected[i]);
   assert.equal(displayedBoardMint(c,board.key,wallRow({y:1-(y0+h*10+1)/512},compact)),null);
  }
  const c=canvas();drawDexPanel(c,s,now,compact);
  for(let i=0;i<10;i++)assert.equal(displayedBoardMint(c,'dexpaid',dexPanelRow({y:1-(y0+h*(i+.5))/512},compact)),s.dexpaid[i].mint);
  assert.equal(displayedBoardMint(c,'dexpaid',dexPanelRow({y:1-(y0+h*10+1)/512},compact)),null);
 }
});
test('visible row mint immutable across a feed refresh until successful repaint; a failed paint clears click targets',()=>{
 const s=fixture(),c=canvas(),b=WALL_BOARDS.find(b=>b.key==='bonding');
 drawWallPanel(c,b,s,now);const before=displayedBoardMint(c,'bonding',0);
 s.bonding[0].mint='CHANGED';s.bonding.reverse();
 assert.equal(displayedBoardMint(c,'bonding',0),before);
 drawWallPanel(c,b,s,now+3000);assert.equal(displayedBoardMint(c,'bonding',0),s.bonding[0].mint);
 c.getContext=()=>{throw Error('canvas unavailable')};
 assert.throws(()=>drawWallPanel(c,b,s,now+6000),/canvas unavailable/);
 assert.equal(displayedBoardMint(c,'bonding',0),null);
 const main=canvas(1536,384);drawHQBoard(main,s,now);const old=displayedBoardMint(main,'callouts',0);
 s.callouts.reverse();assert.equal(displayedBoardMint(main,'callouts',0),old);
 drawHQBoard(main,s,now+2500);assert.equal(displayedBoardMint(main,'callouts',0),boardRows(s,'callouts',now+2500)[0].mint);
 const dex=canvas();drawDexPanel(dex,s,now);const was=displayedBoardMint(dex,'dexpaid',0);s.dexpaid.reverse();assert.equal(displayedBoardMint(dex,'dexpaid',0),was);
 drawDexPanel(dex,s,now+3000);assert.equal(displayedBoardMint(dex,'dexpaid',0),s.dexpaid[0].mint);
});
test('actual canvas draw omits false LIVE for all stale/cached panels and preserves live label for fresh data',()=>{
 const s=fixture(),b=WALL_BOARDS.find(b=>b.key==='bonding'),hasLive=c=>c.text.some(x=>x.t==='LIVE');
 let c=canvas();drawWallPanel(c,b,s,now);assert.ok(hasLive(c));
 s.status.bonding='Saved snapshot · refreshing';c=canvas();drawWallPanel(c,b,s,now);assert.equal(hasLive(c),false);
 c=canvas();drawWallPanel(c,b,s,now,true);assert.equal(hasLive(c),false);
 let d=canvas();drawDexPanel(d,s,now);assert.ok(hasLive(d));
 s.status.dexpaid='Feed offline';d=canvas();drawDexPanel(d,s,now);assert.equal(hasLive(d),false);
 let m=canvas(1536,384);drawHQBoard(m,s,now);assert.equal(hasLive(m),false);
 s.status.bonding='Fresh source';m=canvas(1536,384);drawHQBoard(m,s,now);assert.ok(hasLive(m));
 delete s.prices.AHOY;m=canvas(1536,384);drawHQBoard(m,s,now);assert.equal(hasLive(m),false);
 assert.equal(attempts,0);
});
