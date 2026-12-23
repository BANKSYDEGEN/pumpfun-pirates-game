// Voice-driven face motion. Analyze the already-authorized WebRTC audio locally.
// No recognition, recording, message or server changes. Only two transient
// scalar controls (opening, spread) reach an avatar's face shader.
const sources = new Set();
const LOCAL = 'local';
export const LOCAL_VOICE_FACE = LOCAL;
export function registerVoiceFaceSource(read) {
  sources.add(read); return () => sources.delete(read);
}
export function voiceFaceFor(key) {
  if (!key) return null;
  let best = null;
  for (const read of sources) {
    try { const v = read(key); if(v && v.open > 0 && (!best || v.open > best.open)) best = v; } catch {}
  }
  return best;
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export function speechControls(samples, spectrum, sampleRate) {
  let sum = 0;
  for(let i=0;i<samples.length;i++){const x=(samples[i]-128)/128;sum+=x*x;}
  const rms=Math.sqrt(sum/(samples.length||1));
  // Low-level mic noise/dead tracks naturally close the lips. A soft
  // compression avoids a permanently wide jaw on louder microphones.
  const open=clamp((rms-.019)/.115,0,1);
  if(!open)return null;
  let low=0,high=0;
  const hz=sampleRate/(spectrum.length*2);
  for(let i=1;i<spectrum.length;i++){
    const f=i*hz;if(f<180||f>4500)continue;
    const energy=spectrum[i]*spectrum[i];if(f<1050)low+=energy;else high+=energy;
  }
  // Audio-driven vowel-like rounding/spread, not claimed phoneme recognition.
  const spread=clamp((high/(low+high||1)-.43)*2.2,-.82,.82);
  return {open,spread};
}
export function liveAudioTrack(stream, sending = false) {
  return !!stream?.getAudioTracks?.().some(t=>t.readyState==='live'&&!t.muted&&(!sending||t.enabled));
}
export function makeVoiceFaceMeter(ac, source, {owned=false, analyser=null, now=()=>performance.now()}={}) {
  if(!ac||!source)return null;
  let a=analyser;
  try{if(!a){a=ac.createAnalyser();a.fftSize=512;a.smoothingTimeConstant=.3;source.connect(a);}}catch{return null;}
  const time=new Uint8Array(a.fftSize), bins=new Uint8Array(a.frequencyBinCount);
  let last=-Infinity, value=null, disposed=false;
  return {
    read(){if(disposed||ac.state!=='running')return null;
      const t=now();if(t-last<32)return value;last=t;
      try{a.getByteTimeDomainData(time);a.getByteFrequencyData(bins);value=speechControls(time,bins,ac.sampleRate);}catch{value=null;}
      return value;
    },
    dispose(){if(disposed)return;disposed=true;value=null;
      try{if(!analyser)source.disconnect(a);}catch{}if(owned)try{source.disconnect();}catch{}
      // Reusable analysis buffers are cleared on teardown, never retained as history.
      time.fill(0);bins.fill(0);
    }
  };
}
export function meterStream(ac, stream) {
  if(!ac||!stream)return null;
  try {const src=ac.createMediaStreamSource(stream);const meter=makeVoiceFaceMeter(ac,src,{owned:true});if(!meter)src.disconnect();return meter;}catch{return null;}
}
