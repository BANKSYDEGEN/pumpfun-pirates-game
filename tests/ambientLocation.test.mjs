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
test('only the actual hall room, deck surface, and nearby falls influence their matching layers',()=>{
  const here=createAmbientLocation(layout,{foot:{pois:[fall]}});
  assert.equal(here(at(12.8,-71,5.5)).shelter,0,'outdoor approach stays outdoors');
  assert.ok(here(at(15.3,-71,5.5)).shelter>.05 && here(at(15.3,-71,5.5)).shelter<.6,'room threshold blends');
  assert.equal(here(at(19,-71,5.5)).shelter,1);
  assert.equal(here(at(19,-71,14)).shelter,0,'roof is not the interior');
  assert.equal(here(at(90,2,2.73)).timber,true);
  assert.equal(here(at(90,2,2.73,{speed:0})).mode,'deck','steady shore mix, no idle creak');
  assert.equal(here(at(90,2,2.73,{speed:0})).timber,false);
  assert.equal(here(at(90,2,5.2)).timber,false,'not several metres above the deck');
  assert.equal(here(at(70,2,2.73)).timber,false,'stone plaza is not timber');
  const atFall=(x,y)=>({on:true,onFoot:true,w:{active:true,x,z:fall.z,y}});
  assert.equal(here(atFall(fall.x,20)).fall,1);
  assert.ok(here(atFall(fall.x+40,20)).fall>.2 && here(atFall(fall.x+40,20)).fall<.7);
  assert.equal(here(atFall(fall.x+58,20)).fall,0);
  assert.equal(here(atFall(fall.x,120)).fall,0,'too high above the falls');
  assert.equal(here({...at(13,0,2),canoeing:true}).mode,'canoe');
  assert.equal(here({...at(13,0,2),inHull:true}).shelter,1);
  assert.equal(here({...at(13,0,2),inHouse:true}).shelter,1);
  assert.equal(here({...at(13,0,2),on:false}).mode,'sea');
});

test('ship, dock and air over the pier share the same surf level; inland distance tapers smoothly and no modes stick',()=>{
  const l={...layout,FM:{...layout.FM,coastSD:(x,z)=>{const [lx,lz]=w2t(x,z);return lz;}}};
  const here=createAmbientLocation(l,{foot:{pois:[fall]}});
  const dock=at(90,2,2.73), ship={...dock,onFoot:false};
  assert.equal(here(ship).seaMix,1);
  assert.equal(here(dock).seaMix,1);
  assert.equal(here(at(90,2,5.2,{air:true})).seaMix,1);
  assert.equal(here(at(70,-1,2.73)).seaMix,1,'stone promenade also shares ocean gain');
  const values=[0,-8,-30,-55,-90,-128,-200].map(lz=>here(at(70,lz,11)).seaMix);
  assert.equal(values[0],1);assert.equal(values[1],1);assert.equal(values.at(-1),.2);
  assert.ok(values.every((v,i)=>!i||v<=values[i-1]));
  assert.ok(values[2]>values[3]&&values[3]>values[4]);
  assert.equal(shoreSeaMix(-8.001)> .99999,true);
  assert.equal(here(dock).seaMix,1,'return to dock restores full sea');
  assert.equal(here({...dock,inHouse:true}).seaMix,0);
  assert.equal(here({...dock,inHull:true}).seaMix,0);
  assert.equal(here(at(90,2,0,{swim:true})).seaMix,.39);
});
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
  createGain(){return this.node('gain');} createOscillator(){return this.node('osc');}
  createBiquadFilter(){return this.node('filter');} createBufferSource(){return this.node('source');}
  createDynamicsCompressor(){return this.node('compressor');} createConvolver(){return this.node('convolver');}
  createBuffer(n,len,s){const c=Array.from({length:n},()=>new Float32Array(len));return{duration:len/s,getChannelData:i=>c[i]};}
  decodeAudioData(b,ok){ok({duration:12.07,sample:b.sample});}
}
const requests=[];
globalThis.window={AudioContext:AC};
globalThis.document={addEventListener(){}};
globalThis.location={search:'?musicdefer=0'};
globalThis.localStorage={getItem:()=>null,setItem(){}};
globalThis.Audio=class{constructor(){this.paused=true;}setAttribute(){}play(){this.paused=false;return Promise.resolve();}pause(){this.paused=true;}};
globalThis.addEventListener=globalThis.removeEventListener=()=>{};
globalThis.fetch=async u=>{assert.match(u,/^\.\/assets\/audio\/[a-z0-9_]+\.mp3$/);requests.push(u);return{ok:true,arrayBuffer:async()=>({sample:u})};};
const A=await import('../js/audio.js');
const flush=()=>new Promise(r=>setImmediate(r));
test('Low mixes the existing recording smoothly across zones with no new looping voices or timber transients',async()=>{
  A.setAudioQuality({phone:true,lite:true});A.initAudio();await flush();
  const {ctx,master}=A.audioDebug();
  const baseFilters=ctx.nodes.filter(n=>n.kind==='filter').length;
  const srcs=()=>ctx.nodes.filter(n=>n.kind==='source'&&n.loop);
  const update=(t,l,playing=false)=>{ctx.currentTime=t;A.updateAmbient({location:l,playing,hpFrac:1});};
  update(1,{mode:'land',fall:0});
  const source=srcs().find(n=>n.buffer.sample?.endsWith('/amb_sea.mp3')), [f]=source.next, [g]=f.next;
  const [sea]=srcs(), seaGain=sea.next[0].next[0];
  const sway=ctx.nodes.find(n=>n.kind==='gain'&&n.next.includes(seaGain.gain));
  const last=p=>p.events.at(-1);
  assert.ok(last(g.gain).v>0,'walking on land keeps a soft outdoor bed (no silence while walking)');
  const landBed=last(g.gain).v, LAND_CHECK=.2;
  assert.ok(last(sway.gain).v>0&&last(sway.gain).v<=.05*LAND_CHECK,'swell modulation follows the quiet land bed');
  update(2,{mode:'land',fall:.44});
  const mid=last(g.gain);
  update(3,{mode:'land',fall:1});
  const near=last(g.gain);
  assert.ok(mid.v>0&&near.v>mid.v);
  assert.ok(near.tau>.35&&last(f.frequency).v<2300,'smooth, filtered wash near falls');
  update(4,{mode:'inside',shelter:1});
  assert.equal(last(g.gain).v,0,'shelter cuts recording');
  update(5,{mode:'sea'});
  assert.equal(last(f.frequency).v,18500,'open water restores normal sea EQ');
  assert.ok(last(g.gain).v>near.v);
  const n=g.gain.events.length;
  for(let i=1;i<=24;i++)update(5+i*.004,{mode:'sea'});
  assert.equal(g.gain.events.length,n,'no new gain scheduling per display frame');
  const count=ctx.nodes.length;
  for(let i=0;i<=25;i++)update(6+i,{mode:'deck',timber:true},true);
  assert.equal(ctx.nodes.length,count,'no Low one-shot nodes added while crossing docks');
  assert.equal(srcs().length,3,'same two legacy synth buses and one existing recording; no extra loop');
  assert.equal(ctx.nodes.filter(n=>n.kind==='filter').length,baseFilters+1);
  assert.ok(last(g.gain).v>0,'quiet shoreline wash on timber');
  assert.ok(landBed<last(g.gain).v,'land bed stays quieter than the timber boardwalk');
  assert.equal(requests.filter(u=>u.endsWith('/amb_sea.mp3')).length,1);
  A.setLevel('sfx',0);
  assert.equal(last(g.next[0].gain).v,0,'same SFX level controls ambient bus');
  A.setMuted(true);
  assert.equal(last(master.gain).v,0,'same master mute');
});


test('moored sea/dock transfer preserves the exact gain, EQ, graph and settings; inland fades then returns',()=>{
  A.setMuted(false);A.setLevel('sfx',.9);
  const {ctx,master}=A.audioDebug();
  const srcs=ctx.nodes.filter(n=>n.kind==='source'&&n.loop),rec=srcs.find(n=>n.buffer.sample?.endsWith('/amb_sea.mp3'));
  const [filter]=rec.next,[gain]=filter.next,[sea]=srcs,seaGain=sea.next[0].next[0];
  const last=p=>p.events.at(-1);
  const read=()=>[last(gain.gain).v,last(seaGain.gain).v,last(filter.frequency).v];
  const update=(t,location)=>{ctx.currentTime=t;A.updateAmbient({speed:0,sail:0,location,playing:true,hpFrac:1});};
  update(36,{mode:'sea',seaMix:1});const moored=read();
  update(37,{mode:'deck',seaMix:1});assert.deepEqual(read(),moored);
  update(38,{mode:'land',seaMix:1});assert.deepEqual(read(),moored);
  update(39,{mode:'land',seaMix:.6});const midway=read();assert.ok(midway[0]<moored[0]&&midway[2]<moored[2]);
  update(40,{mode:'land',seaMix:.2});const inland=read();assert.ok(inland[0]>0&&inland[0]<midway[0]&&inland[2]<midway[2]);
  update(41,{mode:'deck',seaMix:1});assert.deepEqual(read(),moored);
  assert.equal(A.audioDebug().ctx,ctx);assert.equal(A.audioDebug().master,master);assert.deepEqual(ctx.nodes.filter(n=>n.kind==='source'&&n.loop),srcs);
  assert.ok(last(gain.gain).tau>.35);
  update(42,{mode:'inside',seaMix:0,shelter:1});assert.equal(last(gain.gain).v,0);
  A.setLevel('sfx',.2);assert.ok(Math.abs(last(gain.next[0].gain).v-.22)<1e-9);
});
