import test from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';

class Param {
  setTargetAtTime() {} setValueAtTime() {} exponentialRampToValueAtTime() {} linearRampToValueAtTime() {}
}
class Node {
  constructor() {
    for (const key of ['threshold','knee','ratio','attack','release','frequency','Q','gain','playbackRate','pan','detune']) this[key] = new Param();
  }
  connect(n) { return n; }
  start() {} stop() {}
}
class AC {
  state='running'; currentTime=0; sampleRate=8000; destination=new Node(); convolvers=0;
  createGain() { return new Node(); }
  createDynamicsCompressor() { return new Node(); }
  createBufferSource() { return new Node(); }
  createOscillator() { return new Node(); }
  createBiquadFilter() { return new Node(); }
  createConvolver() { this.convolvers++; return new Node(); }
  createWaveShaper() { return new Node(); }
  createBuffer(n,len,sr) { const d = new Float32Array(len); return {duration:len/sr, getChannelData:()=>d}; }
  decodeAudioData(_bytes, done) { done(this.createBuffer(1,512,8000)); }
  async suspend() { this.state='suspended'; }
  async resume() { this.state='running'; }
}
let seq=0;
const flush=()=>new Promise(r=>setImmediate(r));
async function fixture(search='') {
  const idle=[], events={}, requests=[], held=[], cover={style:{display:'flex'}};
  globalThis.window={AudioContext:AC, requestIdleCallback:fn=>idle.push(fn)};
  globalThis.document={getElementById:id=>id==='dk-cover'?cover:null, addEventListener:(k,fn)=>events[k]=fn};
  globalThis.localStorage={getItem:()=>null, setItem(){}};
  globalThis.Audio=class {paused=true; setAttribute(){} async play(){this.paused=false;} pause(){this.paused=true;}};
  globalThis.addEventListener=globalThis.removeEventListener=()=>{};
  globalThis.location={search};
  globalThis.fetch=(url,opts)=>{
    requests.push({url,priority:opts.priority});
    return new Promise(r=>held.push(()=>r({ok:true,arrayBuffer:async()=>new ArrayBuffer(8)})));
  };
  const audio=await import('../js/audio.js?entry='+seq++);
  const release=async()=>{held.splice(0).forEach(done=>done());await flush();};
  const paint=(playing=true)=>audio.updateAmbient({playing,location:{mode:'land'}});
  const tick=()=>idle.shift()?.();
  return {audio, idle, events, requests, held, cover, release, paint, tick};
}

test('a gesture unlocks sound without fetching the recording catalog or building cannon reverb during entry',async()=>{
  const {audio, idle, requests, held, cover, release, paint, tick}=await fixture();
  audio.initAudio(); audio.initAudio();
  assert.ok(audio.audioState().running);
  paint(false);
  window.__pfpPlayable=true;
  paint(); paint();
  assert.equal(audio.audioDebug().ctx.convolvers,0);
  assert.equal(requests.length+idle.length,0);
  cover.style.display='none';
  paint(); paint();
  assert.equal(idle.length,1);
  assert.equal(requests.length,0);
  tick();
  assert.deepEqual(requests.map(r=>r.url.split('/').pop()),['music_shanty.mp3','amb_sea.mp3']);
  audio.sfx.thunder(); audio.sfx.thunder();
  assert.equal(held.length,2);
  await release(); tick();
  assert.match(requests[2].url,/thunder_1\.mp3$/);
  while (held.length || idle.length) {
    assert.ok(held.length<=2);
    await release(); tick();
  }
  const {loaded,want}=audio.audioDebug();
  assert.equal(loaded.length,want);
  assert.ok(!requests.some(r=>/\/(vo_|npc\/|captains\/)/.test(r.url)));
  assert.equal(new Set(requests.map(r=>r.url)).size,want);
  assert.ok(requests.every(r=>r.priority==='low' && statSync(new URL('../'+r.url,import.meta.url)).size>0));
});

test('mobile uses a single download and resumes after mute, background and volume changes',async()=>{
  const {audio, idle, events, requests, held, cover, release, paint, tick}=await fixture();
  audio.setAudioQuality({phone:true});
  audio.setLevel('music',0);
  audio.initAudio(); cover.style.display='none';
  paint(); audio.setMuted(true); tick();
  assert.equal(requests.length,0);
  audio.setMuted(false); tick();
  assert.equal(held.length,1);
  assert.match(requests[0].url,/amb_sea\.mp3$/);
  document.hidden=true; events.visibilitychange(); await release();
  assert.equal(idle.length,0);
  document.hidden=false; events.visibilitychange(); tick();
  assert.equal(held.length,1);
  audio.setLevel('sfx',0); await release();
  assert.equal(idle.length,0);
  audio.setLevel('music',1); tick();
  assert.equal(held.length,1);
  assert.match(requests.at(-1).url,/music_shanty\.mp3$/);
  await release();
  assert.equal(idle.length,0);
});

test('synth mode loads no recordings and only constructs one reverb when shots begin',async()=>{
  const {audio, idle, requests, cover, paint}=await fixture('?oldaudio=1&musicdefer=0');
  audio.initAudio(); cover.style.display='none'; paint();
  const {ctx}=audio.audioDebug();
  assert.equal(ctx.convolvers,0);
  audio.sfx.cannon(); audio.sfx.cannon();
  assert.equal(ctx.convolvers,1);
  assert.equal(idle.length+requests.length,0);
});

test('story bell uses one original isolated strike and respects mute, background, volume and audio suspension',async()=>{
 const {audio,requests}=await fixture();
 audio.initAudio();
 const context=audio.audioDebug().ctx,original=context.createOscillator.bind(context),freq=[];
 context.createOscillator=()=>{const node=original();node.frequency.setValueAtTime=x=>freq.push(x);return node;};
 audio.sfx.mercyBell(false);assert.deepEqual(freq,[698.46,698.46*2.037,698.46*2.73,698.46*4.1]);
 audio.sfx.mercyBell(true);assert.deepEqual(freq.slice(4),[523.25,523.25*2.037,523.25*2.73,523.25*4.1]);
 document.hidden=true;audio.sfx.mercyBell();document.hidden=false;
 audio.setLevel('sfx',0);audio.sfx.mercyBell();audio.setLevel('sfx',1);
 audio.setLevel('master',0);audio.sfx.mercyBell();audio.setLevel('master',1);
 audio.setMuted(true);audio.sfx.mercyBell();audio.setMuted(false);
 await context.suspend();audio.sfx.mercyBell();assert.equal(freq.length,8);assert.equal(requests.length,0);
});
