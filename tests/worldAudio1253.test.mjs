import test from 'node:test';
import assert from 'node:assert/strict';
import { createAmbientLocation, shoreSeaMix } from '../js/dock/ambientLocation.js';
import { t2w,w2t } from '../js/island/coast.js';

const at = (lx,lz,y,extra={}) => {
  const [x,z]=t2w(lx,lz);
  return {on:true,onFoot:true,w:{x,z,y,active:true,speed:1.4,...extra}};
};
const fall = { id:'falls',x:-206,z:-186 };
const [dx,dz]=t2w(90,2),[px,pz]=t2w(70,2);
const layout={
  CO:true, harborToFoot:(x,z)=>[x,z], FM:{PV:{squadHall:()=>true}},
  decks:[{id:'bw2_0',x:dx,z:dz,yaw:0,hw:4,hl:3,y:2.73},{id:'plaza_slab',x:px,z:pz,yaw:0,hw:4,hl:3,y:2.73}],
};
class Param {
  constructor(value=0){this.value=value;this.events=[];}
  setTargetAtTime(v,t,tau){this.events.push({v,t,tau});}
  setValueAtTime(v){this.value=v;}
  linearRampToValueAtTime(v){this.value=v;}
  exponentialRampToValueAtTime(v){this.value=v;}
}
class Node {
  constructor(kind){this.kind=kind;this.next=[];for(const p of ['gain','frequency','Q','threshold','knee','ratio','attack','release','playbackRate','pan','detune'])this[p]=new Param();}
  connect(a){this.next.push(a);return a;}
  start(...args){this.started=args;}
  stop(...args){this.stopped=args;}
}
class AC {
  constructor(){this.currentTime=0;this.state='running';this.sampleRate=8000;this.nodes=[];this.destination=new Node('destination');}
  node(n){const x=new Node(n);this.nodes.push(x);return x;}
  createStereoPanner(){return this.node('panner');}
  createGain(){return this.node('gain');} createOscillator(){return this.node('osc');}
  createBiquadFilter(){return this.node('filter');} createBufferSource(){return this.node('source');}
  createDynamicsCompressor(){return this.node('compressor');} createConvolver(){return this.node('convolver');}
  createBuffer(n,len,s){const c=Array.from({length:n},()=>new Float32Array(len));return{duration:len/s,getChannelData:i=>c[i]};}
  decodeAudioData(b,ok){ok({duration:12.07,sample:b.sample});}
}
const requests=[];
globalThis.window={AudioContext:AC};
globalThis.document={addEventListener(){}};
globalThis.location={search:'?oldaudio=1&musicdefer=0'};
globalThis.localStorage={getItem:()=>null,setItem(){}};
globalThis.Audio=class{constructor(){this.paused=true;}setAttribute(){}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}};
globalThis.addEventListener=globalThis.removeEventListener=()=>{};
globalThis.fetch=async u=>{assert.match(u,/^\.\/assets\/audio\/[a-z0-9_]+\.mp3$/);requests.push(u);return{ok:true,arrayBuffer:async()=>({sample:u})};};
const A=await import('../js/audio.js');
const flush=()=>new Promise(r=>setImmediate(r));

test('timber pace tracks grounded movement and clears in each incompatible presentation',()=>{
 const here=createAmbientLocation(layout,{foot:{pois:[fall]}});
 assert.equal(here(at(90,2,2.73)).pace,1.4);
 for(const flag of [{air:true},{body:{air:true}},{ride:true},{swim:true},{body:{wade:true}},
  {climb:true},{body:{climb:true}},{crouch:true},{slide:true},{rest:true},{pose:'emote'}]){
   assert.equal(here(at(90,2,2.73,flag)).pace||0,0,JSON.stringify(flag));
 }
 assert.equal(here(at(70,2,2.73)).pace,0);
 assert.equal(here(at(90,2,2.73)).pace,1.4);
 assert.equal(here({...at(90,2,2.73),inHull:true}).pace||0,0);
});
test('new grounded tread remains tier-bounded, visibility/volume gated and uses no extra continuous layer',async()=>{
 A.setAudioQuality({phone:true,lite:true});A.initAudio();await flush();
 const {ctx}=A.audioDebug();
 const voices=()=>ctx.nodes.filter(n=>n.kind==='osc'||n.kind==='source').length;
 const pans=()=>ctx.nodes.filter(n=>n.kind==='panner').length;
 const deck={mode:'deck',timber:true,pace:2,seaMix:1};
 const step=(t,loc=deck,storm=0,playing=true)=>{ctx.currentTime=t;A.updateAmbient({location:loc,storm,playing});};
 const init=voices();
 for(let i=1;i<=20;i++)step(i/10,deck,i%2);
 assert.equal(voices(),init);assert.equal(pans(),0);
 assert.equal(pans(),0);
 A.setAudioQuality({phone:false,lite:false});
 let n=voices();step(2.02);assert.equal(voices()-n,3);
 step(2.04);assert.equal(voices()-n,3,'cadence drops display repeats');
 step(2.65);assert.equal(voices()-n,6);
 n=voices();step(2.66,{...deck,pace:0});step(2.67,{...deck,timber:false});assert.equal(voices(),n);
 assert.equal(pans(),2,'alternating feet reuse stereo buses');
 n=voices();document.hidden=true;step(2.7);document.hidden=false;
 assert.equal(voices(),n);
 A.setLevel('sfx',0);step(2.8);A.setLevel('sfx',.9);
 A.setMuted(true);step(2.9);A.setMuted(false);
 A.setLevel('master',0);step(3);A.setLevel('master',1);
 assert.equal(voices(),n);
 assert.equal(ctx.nodes.filter(n=>n.kind==='convolver').length,0);
 assert.equal(requests.length,0);
});
