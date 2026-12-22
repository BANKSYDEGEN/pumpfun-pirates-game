import test from 'node:test';
import assert from 'node:assert/strict';
import { createMusic } from '../js/tavern/music.js';

const flush=()=>new Promise(r=>setImmediate(r));
class Audio extends EventTarget {
  static last;
  constructor(){super();Audio.last=this;this.state='running';this.currentTime=0;this.destination={};this.resumes=0;this.notes=0;}
  gain(){return {value:0,setTargetAtTime(){},cancelScheduledValues(){},setValueAtTime(){},linearRampToValueAtTime(){}}}
  node(){return {connect(){},disconnect(){}}}
  createGain(){return {...this.node(),gain:this.gain()}}
  createBiquadFilter(){return {...this.node(),frequency:{},Q:{}}}
  createDelay(){return {...this.node(),delayTime:{}}}
  createBuffer(ch,n,hz){return {duration:n/hz,getChannelData:()=>new Float32Array(n)}}
  createBufferSource(){return {...this.node(),playbackRate:{},start:()=>this.notes++,stop(){}}}
  transition(state){if(state!==this.state){this.state=state;this.dispatchEvent(new Event('statechange'));}}
  async resume(){this.resumes++;if(this.denied)throw Error('resume rejected');this.transition('running');}
  async suspend(){this.transition('suspended');}
  async close(){this.transition('closed');}
}
test('tavern recovers a stopped visible audio clock without resetting score or spinning on rejection',async()=>{
  const prev=globalThis.AudioContext,previousDoc=globalThis.document;
  globalThis.AudioContext=Audio;
  const doc=new EventTarget();doc.hidden=false;globalThis.document=doc;
  const score=createMusic();
  try {
    assert.equal(score.play(),true);
    const a=Audio.last;
    a.currentTime=1.7;const beat=score.beat;
    assert.ok(a.notes>0&&beat>1);
    a.transition('interrupted');a.currentTime=2.0;
    assert.equal(score.playing,true);
    assert.equal(score.beat,beat,'clock stays on the last musical beat while interrupted');
    assert.equal(a.resumes,0,'do not retry while still interrupted');
    a.denied=true;a.transition('suspended');
    await flush();await flush();
    assert.equal(a.resumes,1,'one resume request can be rejected without a loop');
    assert.equal(score.beat,beat);
    a.denied=false;assert.equal(score.play(),true);
    await flush();
    assert.equal(a.resumes,2);
    assert.equal(a.state,'running');
    a.currentTime+=.5;assert.ok(score.beat>beat);

    doc.hidden=true;doc.dispatchEvent(new Event('visibilitychange'));
    a.transition('suspended');
    await flush();assert.equal(a.resumes,2,'do not wake a hidden tab');
    doc.hidden=false;doc.dispatchEvent(new Event('visibilitychange'));
    await flush();assert.equal(a.resumes,3,'resume on return');

    score.update(0,true);
    a.transition('suspended');await flush();
    assert.equal(a.resumes,3,'global mute remains silent');
    score.update(0,false);await flush();assert.equal(a.resumes,4);

    score.pause();a.transition('suspended');await flush();
    assert.equal(a.resumes,4,'explicit pause remains silent');
    score.dispose();a.transition('running');await flush();
    assert.equal(a.resumes,4,'dispose cannot restart the sound');
  }finally{
    score.dispose();globalThis.AudioContext=prev;globalThis.document=previousDoc;
  }
});
