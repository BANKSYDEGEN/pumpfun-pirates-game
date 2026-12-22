// Original tavern tunes. Each row is a bar of eighth notes in scale degrees.
// A dash ties the preceding note, a dot rests, v is the low fifth and 0 the low seventh.
// Compound time gives the dancers two dotted-quarter footfalls per bar.
const tunes=[
 {title:'Lantern Reel',bpm:106,beats:2,divide:3,tonic:62,scale:[0,2,3,5,7,9,10],
  harmony:'Dm C G Dm F C Am Dm Dm G C Am F G C Dm',
  melody:[
   '1-3532','01-230','4-6654','3-21-v',
   '3458-7','5-4732','25-432','1--.0v',
   '8-59-8','6-4546','7-9874','5--.75',
   '8-5378','969654','7-4230','1---.0'
  ]},
 {title:'Copper & Salt',bpm:116,beats:4,divide:2,tonic:55,scale:[0,2,4,5,7,9,11],
  harmony:'G C G D Em C D G C G Am D Em C D G',
  melody:[
   '35-32-13','4-64-31-','3-27-513','2---.012',
   '3-565-36','8-64-314','229-7654','3-21--.5',
   '6-685-64','3-587-53','424689-8','7--9-765',
   '3-568-79','8-61-464','5-270-42','1----v12'
  ]},
 {title:'Home on the Tide',bpm:95,beats:3,divide:2,tonic:57,scale:[0,2,3,5,7,8,10],
  harmony:'Am Em F C Dm Am Em Am F G C Am Dm C G Am',
  melody:[
   '1--235','2---v0','3-461-','0---32',
   '4--568','5-3-12','0--2-0','1---.5',
   '6--858','7--942','3--570','8-5-32',
   '4-6986','5--320','4-20-2','1---.v'
  ]}
];
const chords={
 Dm:[38,57,62,65],Am:[33,57,60,64],Em:[40,55,59,64],
 C:[36,55,60,64],G:[31,55,59,62],F:[41,57,60,65],D:[38,57,62,66]
};
for(const t of tunes)t.bank=t.harmony.split(' ').map(k=>chords[k]);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const freq=m=>440*2**((m-69)/12);
const roots={pluck:57,bass:38,bow:65,pipe:65,glass:81,drop:59,kick:39,wood:66,clap:65,brush:69};
const durations={pluck:1.18,bass:1.32,bow:3.15,pipe:3.15,glass:.78,drop:.155,kick:.30,wood:.065,clap:.162,brush:.13};

// A small deterministic sample bank. Make a new instrument only when it first sounds.
// The sustained voices have a pitch scoop, vibrato, breath and independent harmonic motion.
function sample(ctx,key){
 const rate=24000,b=ctx.createBuffer(1,Math.ceil(rate*durations[key]),rate),data=b.getChannelData(0);
 const pitch=freq(roots[key]),s=Math.sin,tau=2*Math.PI;
 let brown=0,old=0,phase=0,seed=29;
 for(let i=0;i<data.length;i++){
  const t=i/rate,n=(seed=Math.imul(seed,16807)>>>0)/2147483648-1;
  brown=.72*brown+.28*n;
  const air=n-old;old=n;
  let y=0;
  if(key==='pipe'||key==='bow'){
   const pipe=key==='pipe',v=s(31*t+.25*s(9*t))*Math.min(1,t*6),a=1-Math.exp(-t*(pipe?80:45));
   phase+=tau*pitch/rate*(1+.0038*v-.016*Math.exp(-t*65)+.00075*n);
   const fundamental=s(phase);
   y=pipe?.59*fundamental+.122*s(2*phase)+.036*s(3*phase)+.044*brown
    : .42*fundamental+.224*s(2*phase+.3)+.14*s(3*phase)+.105*s(4*phase+.7)+.082*s(5*phase)+.038*s(6*phase)+.034*s(7*phase)+.02*n;
   y*=a*(.88+.055*s(16*t)+.023*v+.13*Math.exp(-8*t));
  }else if(key==='pluck'||key==='bass'){
   const p=tau*pitch*t,deep=key==='bass',x=t*(deep?1:1.18);
   y=.58*s(p)*Math.exp(-3*x)+.21*s(2.001*p)*Math.exp(-5.9*x)
    +.13*s(3.006*p)*Math.exp(-8*x)+.084*s(5.015*p)*Math.exp(-13*x)
    +.052*s(7.03*p)*Math.exp(-21*x)+.04*s(8.05*p)*Math.exp(-32*x)+.15*brown*Math.exp(-119*t);
   y*=Math.min(1,t*520);
  }else if(key==='kick'){
   phase+=tau*(76+118*Math.exp(-52*t))/rate;
   y=(.77*s(phase)+.117*s(2.1*phase)+.28*brown*Math.exp(-50*t))*Math.exp(-15*t);
  }else if(key==='wood'){
   y=(.4*s(3350*t)+.24*s(5680*t)+.17*s(8340*t)+.32*n)*Math.exp(-64*t);
  }else if(key==='brush'){
   y=.44*air*Math.exp(-30*t);
  }else if(key==='clap'){
   const x=t<.025?t%.009:t-.025;
   y=(n*.37+brown*.25)*Math.exp(-x*(t<.025?183:29));
  }else if(key==='glass'){
   const p=tau*pitch*t;
   y=.40*s(p)*Math.exp(-5.4*t)+.20*s(p*2.69)*Math.exp(-8.6*t)+.058*s(p*4.14)*Math.exp(-24*t);
  }else{
   phase+=tau*pitch/rate*(.67+.67*Math.min(1,t*16));
   y=(.48*s(phase)+.16*s(1.52*phase)+.14*brown)*Math.min(1,t*190)*Math.exp(-30*t);
  }
  data[i]=y*Math.min(1,(data.length-i)/180);
 }
 return b;
}

export function createMusic(){
 const doc=globalThis.document;
 let ctx=null,master,room,scoreBus,fx,interval=0,idle=0,resuming=null,disposed=false;
 let track=0,playing=false,running=false,epoch=0,offset=0,tick=0;
 let near=1,gain=1,muted=false;
 const samples=new Map();
 const tune=()=>tunes[track];
 const beat=()=>running?Math.max(offset,(ctx.currentTime-epoch)*tune().bpm/60):offset;
 const level=()=>muted||doc?.hidden?0:near*gain;
 function volume(node,value,seconds=.031){
   const p=node.gain,now=ctx.currentTime;
   p.cancelScheduledValues(now);p.setTargetAtTime(value,now,seconds);
 }
 function group(parent,n=1){const g=ctx.createGain();g.gain.value=n;g.connect(parent);return g}
 function requestResume(){
   if(!ctx||ctx.state==='running'||ctx.state==='closed'||resuming)return;
   const current=ctx;
   // One asynchronous resume at a time. A rejected resume (autoplay policy,
   // or a continuing OS interruption) waits for another gesture/state change.
   try{
     const attempt=current.resume();
     resuming=Promise.resolve(attempt).then(()=>{
       if(ctx!==current||disposed)return;
       resuming=null;sync(false);
     },()=>{
       if(ctx===current)resuming=null;
     });
   }catch{}
 }
 function audioState(){
   if(disposed||!ctx)return;
   if(ctx.state!=='running')stop(); // preserve the beat while its clock is stopped
   sync();
 }
 function unlock(){
   if(disposed||doc?.hidden||(!ctx&&globalThis.navigator?.userActivation?.hasBeenActive===false))return false;
   const WebAudio=globalThis.AudioContext||globalThis.webkitAudioContext;
   if(!WebAudio)return false;
   if(!ctx){
    try{
     ctx=new WebAudio({latencyHint:'interactive'});
     const soft=ctx.createBiquadFilter();soft.type='lowpass';soft.frequency.value=5700;soft.Q.value=.52;soft.connect(ctx.destination);
     master=group(soft,level()*.58);room=group(master,.94);fx=group(room,.83);
     // Short, dark reflected sound from the wood ceiling and the rear wall.
     for(const [t,a] of [[.047,.125],[.103,.074],[.159,.043]]){
       const d=ctx.createDelay(.2);d.delayTime.value=t;room.connect(d);d.connect(group(master,a));
     }
     ctx.addEventListener('statechange',audioState);
    }catch{ctx?.close?.().catch(()=>{});ctx=null;return false}
   }
   clearTimeout(idle);idle=0;
   requestResume();
   return true;
 }
 function release(ms){
   clearTimeout(idle);
   if(!ctx||running)return;
   idle=setTimeout(()=>{idle=0;if(!running&&ctx?.state==='running')ctx.suspend().catch(()=>{})},ms);
 }
 function note(bus,key,midi,t,len,g){
   if(!samples.has(key))samples.set(key,sample(ctx,key));
   const buf=samples.get(key),src=ctx.createBufferSource(),env=ctx.createGain(),r=2**((midi-roots[key])/12);
   src.buffer=buf;src.playbackRate.value=r;src.connect(env);env.connect(bus);
   const a=env.gain,end=t+Math.min(len,buf.duration/r);
   a.setValueAtTime(0,t);a.linearRampToValueAtTime(g,t+.002);
   a.setValueAtTime(g,Math.max(t+.003,end-Math.min(len*.26,.072)));
   a.linearRampToValueAtTime(0,end);
   src.start(t);src.stop(end+.003);
 }
 function band(i,t,unit){
  const song=tune(),count=song.divide,barTicks=song.beats*count;
  const bar=Math.floor(i/barTicks),k=i%barTicks,b=bar%16,phase=Math.floor(bar/8)%4;
  const step=k%count,pulse=Math.floor(k/count),waltz=track===2,jig=track===0;
  const line=song.melody[b],ch=song.bank[b],lead=phase===0||phase===3?'bow':'pipe';
  const n=(key,midi,at,len,g)=>note(scoreBus,key,midi,t+at,len,g);
  const chime=line[k];
  if(chime!=='.'&&chime!=='-'){
    const deg=chime==='v'?-3:Number(chime)-1;
    const pitch=song.tonic+song.scale[(deg+7)%7]+12*Math.floor(deg/7);
    let l=1;while(line[k+l]==='-')l++;
    const dur=(l-(step?.105:.041))*unit,accent=step===0?1:.81;
    const ornament=l>1&&bar%4===2&&k===0;
    if(ornament)n(lead,pitch+2,0,.071,.16);
    const dt=(ornament?.052:0)+.006+.003*Math.sin(i*12);
    n(lead,pitch,dt,dur-dt,(lead==='bow'?.41:.275)*accent);
    if(phase===3&&l>1)n('pluck',pitch-12,dt+.006,dur,.15);
  }
  if(!step){
    const bass=pulse===0||(!jig&&pulse===2&&!waltz);
    if(bass||jig){
      const root=ch[0]+(pulse>0&&b%4!==3?7:0);
      n('bass',root,0,unit*count*1.76,.38);
      if(!waltz||phase>0)n('kick',36+(pulse?3:0),.003,.29,pulse?.135:.224);
    }
    if(!bass){
      for(let j=1;j<4;j++)n('pluck',ch[j]+.014*j,.008*j,.39,waltz?.145:.157);
      n('wood',63+(bar%3),.006,.08,.119);
      if(phase===3&&!waltz)n('clap',65,.013,.13,.133);
    }
  }else if(step===count-1){
    if(!waltz||phase!==0)n('brush',66+.37*(bar%5),.006,.11,phase===3?.135:.085);
    const j=1+((bar+pulse)%3);
    n('pluck',ch[j],.008,unit*1.64,.125);
    if(jig&&pulse===0)n('pluck',ch[2],.017,unit*1.34,.085);
    if(b%4===3&&k===barTicks-1)n('wood',70,.014,.06,.092);
  }
 }
 function schedule(){
   if(!running)return;
   const now=ctx.currentTime,s=tune(),unit=60/(s.bpm*s.divide);
   // Do not catch up with a burst after a blocked or backgrounded tab.
   tick=Math.max(tick,Math.ceil((now-epoch-.024)/unit));
   while(epoch+tick*unit<now+.225){
     const swing=track===1&&tick%2?.115*unit:0;
     band(tick,Math.max(now+.002,epoch+tick*unit+swing),unit);
     tick++;
   }
 }
 function stop(){
   if(!running)return;
   offset=beat();running=false;clearInterval(interval);
   const bus=scoreBus;scoreBus=null;volume(bus,0,.018);
   setTimeout(()=>bus.disconnect(),195);release(330);
 }
 function sync(mayResume=true){
   if(disposed||!ctx)return;
   const vol=level();volume(master,.58*vol);
   if(!playing||vol<.002){stop();if(!idle&&ctx.state==='running')release(330);return}
   if(ctx.state!=='running'){
     if(mayResume&&ctx.state==='suspended'){
       clearTimeout(idle);idle=0;requestResume();
     }
     return;
   }
   if(running)return;
   clearTimeout(idle);idle=0;
   const t=tune();
   for(const key of ['pluck','bass','bow','kick'])if(!samples.has(key))samples.set(key,sample(ctx,key));
   scoreBus=group(room,.78);tick=Math.ceil(offset*t.divide-.0001);
   epoch=ctx.currentTime+.046-offset*60/t.bpm;
   running=true;schedule();interval=setInterval(schedule,75);
 }
 function play(){if(!unlock())return false;playing=true;sync();if(!running)release(310);return true}
 function pause(){playing=false;stop()}
 function next(){pause();track=(track+1)%tunes.length;offset=0;return play()}
 function update(distance,gameMuted=false,masterVolume=1){
   const x=clamp(((Number.isFinite(distance)?distance:Infinity)-12)/31,0,1);
   const value=Math.round((1-x*x*(3-2*x))*1000)/1000,v=clamp(Number.isFinite(masterVolume)?masterVolume:1,0,1);
   if(value===near&&v===gain&&muted===!!gameMuted)return;
   near=value;gain=v;muted=!!gameMuted;sync();
 }
 function cue(name){
   if(!level()||!unlock())return false;
   const now=ctx.currentTime+.01;
   const sound=(key,n,t,g,len=.76)=>note(fx,key,n,now+t,len,g);
   switch(name){
    case 'drink':
     [52,48,60,56].forEach((p,i)=>sound('drop',p,i*.105,.345));
     sound('wood',48,.54,.18);sound('glass',65,.542,.077);break;
    case 'cheers':
     sound('glass',77,0,.3);sound('glass',83,.046,.22);sound('glass',74,.15,.17);
     for(let i=0;i<4;i++)sound('clap',59+i,.23+i*.079,.13);break;
    case 'dice':
     [0,.054,.116,.16,.212,.292,.39,.475].forEach((dt,i)=>sound('wood',68+Math.random()*10,dt,.36-i*.024));break;
    case 'win':[62,66,69,74].forEach((p,i)=>{sound('pluck',p,i*.079,.31);sound('glass',p+7,i*.079+.012,.111)});break;
    case 'miss':sound('pluck',48,0,.28);sound('pluck',43,.125,.27);break;
    case 'clap':sound('clap',64,0,.44);sound('clap',61,.019,.23);break;
    case 'step':sound('kick',42,0,.23);sound('wood',52,.008,.2);break;
    default: release(320);return false;
   }
   release(1750);return true;
 }
 function dispose(){
   if(disposed)return;
   pause();disposed=true;clearTimeout(idle);
   doc?.removeEventListener('visibilitychange',sync);samples.clear();
   if(ctx){const c=ctx;volume(master,0,.013);c.removeEventListener('statechange',audioState);ctx=null;resuming=null;setTimeout(()=>c.close().catch(()=>{}),125)}
 }
 doc?.addEventListener('visibilitychange',sync);
 return {play,pause,next,update,cue,dispose,get playing(){return playing},get title(){return tune().title},get beat(){return beat()},get bpm(){return tune().bpm}};
}
