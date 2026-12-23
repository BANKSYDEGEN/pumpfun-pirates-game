import test from 'node:test';
import assert from 'node:assert/strict';
import {createVoiceChat} from '../js/voiceChat.js';

function fixture() {
  const captures=[],calls=[];let defer=null;
  const create=()=>{const track={kind:'audio',enabled:true,readyState:'live',stop(){this.readyState='ended';}};captures.push(track);return {getAudioTracks:()=>[track],getTracks:()=>[track]};};
  Object.defineProperty(globalThis,'RTCPeerConnection',{configurable:true,value:class{}});
  Object.defineProperty(globalThis,'navigator',{configurable:true,value:{onLine:true,mediaDevices:{getUserMedia(){calls.push('mic');return defer?new Promise(r=>{defer.resolve=()=>r(create());}):Promise.resolve(create());}}}});
  const sent=[];const room={open:true,on(){return this;},send(...args){sent.push(args);}};
  const p={active:true,where:'harbor',spectating:false,myId:'tester1',harborInstance:'hb-1',hb:{copy:1,n:1,s:0,gen:1,lastSeat:performance.now()},room:null,peers:new Map()};
  const vc=createVoiceChat({pvp:()=>p});vc.tick();
  return {vc,p,room,sent,calls,captures,delay(){defer={};return defer;}};
}
test('confirmed solo Harbor permits explicit ready mic without opening a peer or sending audio',async()=>{
 const {vc,p,room,calls,captures,sent}=fixture();assert.equal(vc.micOn,false);assert.equal(calls.length,0);
 await vc.setMic(true);assert.equal(vc.micOn,true);assert.equal(captures[0].enabled,false);assert.equal(vc.links,0);assert.equal(sent.length,0);
 p.hb.n=2;p.room=room;vc.tick();assert.equal(captures[0].enabled,true);
 room.open=false;vc.tick();assert.equal(captures[0].enabled,false);
 room.open=true;vc.tick();assert.equal(captures[0].enabled,true);
 p.hb.n=1;p.room=null;vc.tick();assert.equal(vc.micOn,true);assert.equal(captures[0].enabled,false);assert.equal(captures[0].readyState,'live');
 await vc.setMic(false);assert.equal(vc.micOn,false);assert.equal(captures[0].readyState,'ended');assert.equal(captures[0].enabled,false);
});
test('stale, unconfirmed, offline, spectator or changed seat cannot activate or retain mic',async()=>{
 const {vc,p,calls,captures}=fixture();p.hb.lastSeat=performance.now()-18000;await vc.setMic(true);assert.equal(calls.length,0);
 p.hb.lastSeat=performance.now();p.hb.copy=0;await vc.setMic(true);assert.equal(calls.length,0);p.hb.copy=1;p.spectating=true;await vc.setMic(true);assert.equal(calls.length,0);p.spectating=false;navigator.onLine=false;await vc.setMic(true);assert.equal(calls.length,0);navigator.onLine=true;
 await vc.setMic(true);assert.equal(vc.micOn,true);p.harborInstance='hb-2';p.hb.gen++;vc.tick();assert.equal(vc.micOn,false);assert.equal(captures[0].readyState,'ended');
 await vc.setMic(true);p.hb.lastSeat=performance.now()-18000;vc.tick();assert.equal(vc.micOn,false);assert.equal(captures[1].readyState,'ended');
});
test('late browser permission response after server switch, voice OFF or reset stops the granted track',async()=>{
 for(const invalidate of [(f)=>{f.p.harborInstance='hb-2';f.p.hb.gen++;f.vc.tick();},(f)=>f.vc.setOn(false),(f)=>f.vc.resetMic()]){
  const f=fixture();const d=f.delay();const pending=f.vc.setMic(true);invalidate(f);d.resolve();await pending;
  assert.equal(f.vc.micOn,false);assert.equal(f.captures[0].enabled,false);assert.equal(f.captures[0].readyState,'ended');assert.equal(f.sent.length,0);
 }
});
