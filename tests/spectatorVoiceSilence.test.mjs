import test from 'node:test';import assert from 'node:assert/strict';
import {createVoiceChat} from '../js/voiceChat.js';
import {createSocial} from '../js/social.js';
const flush=()=>new Promise(r=>setImmediate(r));
function fixture(){
 const tracks=[],pcs=[],audio=[],signals=[],handlers=new Map();let request=null,captures=0;
 class PC{constructor(){this.connectionState='connected';this.iceGatheringState='complete';this.signalingState='stable';pcs.push(this);}addTransceiver(){}addTrack(){}getTransceivers(){return [];}async setRemoteDescription(){}async setLocalDescription(){this.localDescription={sdp:'test'};}async createAnswer(){return{type:'answer',sdp:'test'}}async createOffer(){return{type:'offer',sdp:'test'}}close(){this.connectionState='closed';}}
 class Audio{constructor(){this.paused=true;this.muted=false;this.style={};audio.push(this);}setAttribute(){}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}remove(){this.removed=true;}}
 Object.defineProperty(globalThis,'RTCPeerConnection',{configurable:true,value:PC});Object.defineProperty(globalThis,'Audio',{configurable:true,value:Audio});
 function media(){const t={kind:'audio',enabled:true,readyState:'live',stop(){this.readyState='ended'}};tracks.push(t);return{getTracks:()=>[t],getAudioTracks:()=>[t]};}
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{onLine:true,mediaDevices:{getUserMedia(){captures++;return request?new Promise(r=>request.resolve=()=>r(media())):Promise.resolve(media());}}}});
 const room={open:true,on(k,fn){handlers.set(k,fn);return this;},send(...a){signals.push(a);}};
 const p={active:true,spectating:false,where:'harbor',myId:'testcaptain',name:'CAPTAIN',harborInstance:'hb1',hb:{copy:1,n:2,gen:1,lastSeat:performance.now()},room,peers:new Map([['friend1',{name:'MATE',heard:performance.now(),st:{x:1,z:1}}]]),party:{code:'ABCDE',room,mates:new Map([['friend1',{n:'MATE'}]])}};
 globalThis.window={PFP:{player:{x:0,z:0}}};
 return{p,room,tracks,pcs,audio,signals,handlers,media,captures:()=>captures,delay(){request={};return request;}};
}
test('proximity: an already playing peer stream is removed synchronously; stale offer and ontrack cannot revive voice',async()=>{
 const f=fixture(),vc=createVoiceChat({pvp:()=>f.p});vc.tick();await vc.setMic(true);
 f.handlers.get('vc_offer')({to:f.p.myId,s:'test'},'friend1');await flush();
 assert.equal(vc.links,1);const c=vc._links.get('friend1'),oldTrack=c.pc.ontrack;oldTrack({streams:[f.media()]});assert.equal(c.audio.paused,false);
 f.p.spectating=true;vc.suspendForSpectator();assert.equal(vc.links,0);assert.equal(c.pc.connectionState,'closed');assert.equal(c.audio.srcObject,null);assert.equal(c.audio.paused,true);assert.equal(f.tracks[0].readyState,'ended');assert.equal(f.tracks[0].enabled,false);
 const before=f.pcs.length,n=f.signals.length;oldTrack({streams:[f.media()]});f.handlers.get('vc_offer')({to:f.p.myId,s:'test'},'friend1');vc.tick();await vc.setMic(true);await flush();
 assert.equal(vc.links,0);assert.equal(f.pcs.length,before);assert.equal(f.signals.length,n);assert.equal(f.captures(),1);assert.equal(c.audio.srcObject,null);
});
test('squad: already-connected voice and microphone stop, new signals cannot reopen while viewing',async()=>{
 const f=fixture(),soc=createSocial({pvp:()=>f.p});soc.voice.setOn(true);await flush();await soc.onSig({k:'o',f:'friend1',to:f.p.myId,s:'test'});
 const c=soc.voice._pcs.get('friend1');assert.ok(c);const late=c.pc.ontrack;late({streams:[f.media()]});assert.equal(c.audio.paused,false);
 f.p.spectating=true;soc.voice.suspendForSpectator();assert.equal(soc.voice.links,0);assert.equal(c.pc.connectionState,'closed');assert.equal(c.audio.srcObject,null);assert.equal(c.audio.paused,true);assert.equal(f.tracks[0].readyState,'ended');assert.equal(f.tracks[0].enabled,false);
 const before=f.pcs.length,n=f.signals.length;await soc.onSig({k:'o',f:'friend1',to:f.p.myId,s:'test'});soc.voice.tick();late({streams:[f.media()]});assert.equal(f.pcs.length,before);assert.equal(f.signals.length,n);assert.equal(f.captures(),1);assert.equal(c.audio.srcObject,null);assert.equal(soc.voice.on,true);soc.destroy();
});
test('squad late browser permission cannot revive a voice session after spectate even if the old squad reappears',async()=>{
 const f=fixture(),soc=createSocial({pvp:()=>f.p});const d=f.delay();soc.voice.setOn(true);assert.equal(f.captures(),1);
 f.p.spectating=true;soc.voice.suspendForSpectator();f.p.spectating=false;d.resolve();await flush();assert.equal(f.tracks[0].readyState,'ended');assert.equal(f.tracks[0].enabled,false);assert.equal(soc.voice.links,0);soc.destroy();
});
