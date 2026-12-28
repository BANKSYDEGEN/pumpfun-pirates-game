import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const src=readFileSync(new URL('../js/passage.js',import.meta.url),'utf8');

function scene({modern=false,cores=8,memory=8,width=1545,dpr=1,phone=false,portrait=phone&&width<600,caps=null,net='4g',downlink,saveData=false,reduce=false,posterOnly=false,mp4=true,webm=true,denied=false}={}){
 let film,observe, timers=new Map(), id=0, clock=0;const media=[], events={},connectionEvents={};
 const connection={effectiveType:net,downlink,saveData,addEventListener(type,fn){connectionEvents[type]=fn;}};
 const art={appendChild(v){film=v;v.isConnected=true;}}, shell={dataset:{},querySelector(){return art;}};
 const root={dataset:{arrival:'boot'}};
 const matchMedia=q=>({matches:q.includes('reduced-motion')?reduce:q==='(orientation: portrait)'?portrait:phone,addEventListener(){}});
 const doc={documentElement:root,getElementById:()=>shell,hidden:false,
 createElement(){const classes=new Set();return {src:'',
  ...(modern ? {currentTime:0,duration:41.25,style:{},ahead:0,
    requestVideoFrameCallback(fn){this.showFrame=fn;},
    buffered:{length:1,start:()=>0,end:()=>film.currentTime+film.ahead},
    quality:{totalVideoFrames:0,droppedVideoFrames:0},
    getVideoPlaybackQuality(){return this.quality;}
  } : {}),paused:true,readyState:4,isConnected:false,
  classList:{add:s=>classes.add(s),remove:s=>classes.delete(s),contains:s=>classes.has(s)},
  canPlayType:t=>t.includes('mp4')?(typeof mp4==='function'?mp4(t):mp4?'maybe':''):(webm?'probably':''),
  setAttribute(){},removeAttribute(){this.src=''},load(){},remove(){film=null;this.isConnected=false},
  play(){this.paused=false;media.push(this.src);return denied?Promise.reject(Object.assign(Error('not allowed'),{name:typeof denied==='string'?denied:'Error'})):Promise.resolve()},pause(){this.paused=true;this.onpause?.();}};},
 addEventListener(type,fn){events[type]=fn}};
 const ctx={document:doc,navigator:{connection,hardwareConcurrency:cores,deviceMemory:memory,mediaCapabilities:caps&&{decodingInfo:caps}},matchMedia,innerWidth:width,devicePixelRatio:dpr,
  __pfpPosterOnly:posterOnly,setTimeout(fn,delay=0){timers.set(++id,{fn,at:clock+delay});return id;},clearTimeout:n=>timers.delete(n),
  MutationObserver:class{constructor(fn){observe=fn}observe(){}},window:{matchMedia,MutationObserver:true,addEventListener(){}}};
 vm.runInNewContext(src,ctx);
 function advance(ms){const until=clock+ms;for(;;){const next=[...timers].filter(([,v])=>v.at<=until).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;timers.delete(next[0]);clock=next[1].at;next[1].fn();}clock=until;}
 return {shell,media,film:()=>film,stage(s){root.dataset.arrival=s;observe();},tick(){if(timers.size)advance(Math.min(...[...timers.values()].map(v=>v.at))-clock);},advance,network(type,mbps){connection.effectiveType=type;connection.downlink=mbps;connectionEvents.change?.();},hide(){doc.hidden=true;events.visibilitychange();}};
}

test('poster on boot, a deferred wide or compact montage only after title ready',()=>{
 for(const [op,variant] of [[{},'wide'],[{width:900,dpr:2},'wide'],[{phone:true,width:390,dpr:3},'portrait'],[{phone:true,width:844,dpr:2},'compact'],[{net:'3g'},'compact'],[{downlink:1.4},'compact']]){
  const t=scene(op); t.tick(); assert.equal(t.media.length,0);
  t.stage('title'); assert.equal(t.media.length,0); t.tick();
  assert.equal(t.shell.dataset.passageQuality,variant==='portrait'?'compact':variant);assert.equal(t.media[0],'assets/passage/montage-'+((op.net==='3g'||op.downlink<2.5||op.phone)?'':'sharp-')+variant+'.mp4');
  const v=t.film();v.onplaying();assert.ok(v.classList.contains('playing'));
  t.stage('joining'); t.stage('harbor'); assert.equal(t.media.length,1);
  assert.equal(t.film(),v,'same decoder through entry');
  assert.ok(!v.paused);v.onwaiting();assert.ok(v.classList.contains('playing'));
  t.stage('warp');assert.equal(t.film(),v);assert.ok(v.paused,'release decoder while preserving dissolve frame');
  t.stage('off');assert.equal(t.film(),null);assert.equal(v.src,'');assert.ok(v.paused);
 }
});
test('instant Enter skips new decoder; 2G, Save Data, reduced motion and legacy phones stay poster-only',()=>{
 const quick=scene();quick.stage('title');quick.stage('joining');quick.tick();assert.deepEqual(quick.media,[]);
 for(const opt of [{net:'2g'},{saveData:true},{reduce:true},{posterOnly:true}]){
  const x=scene(opt);x.stage('title');x.tick();assert.deepEqual(x.media,[]);
 }
});
test('codec error or blocked autoplay falls back once then leaves the static poster',async()=>{
 const t=scene();t.stage('title');t.tick();let v=t.film();v.onerror();
 assert.equal(t.media.at(-1),'assets/passage/montage-wide.mp4');v.onerror();assert.equal(t.media.at(-1),'assets/passage/montage-compact.webm');v.onerror();assert.equal(t.film(),null);
 const noH264=scene({mp4:false});noH264.stage('title');noH264.tick();assert.deepEqual(noH264.media,['assets/passage/montage-compact.webm']);
 const denied=scene({denied:true});denied.stage('title');denied.tick();await new Promise(r=>setImmediate(r));
 assert.deepEqual(denied.media,['assets/passage/montage-sharp-wide.mp4','assets/passage/montage-wide.mp4','assets/passage/montage-compact.webm']);assert.equal(denied.film(),null);
 const blocked=scene({denied:'NotAllowedError'});blocked.stage('title');blocked.tick();await new Promise(r=>setImmediate(r));assert.equal(blocked.media.length,1);assert.equal(blocked.film(),null,'permission denial never retries codec');
});
test('hidden tabs release media; returning to title restarts only a single video',()=>{
 const t=scene();t.stage('title');t.tick();t.hide();assert.equal(t.film(),null);
 const returnTitle=scene();returnTitle.stage('title');returnTitle.tick();returnTitle.stage('off');returnTitle.stage('title');returnTitle.tick();
 assert.equal(returnTitle.media.length,2);assert.ok(returnTitle.film());
});

test('prefer sharp H264, do not query a slow media capability on the entry path',()=>{
 let calls=0;
 const t=scene({caps:()=>{calls++;return new Promise(()=>{});}});
 t.stage('title');t.tick();assert.deepEqual(t.media,['assets/passage/montage-sharp-wide.mp4']);assert.equal(calls,0);
 t.stage('joining');t.stage('harbor');assert.equal(t.media.length,1);
});
test('phone sharp requires exact smooth power-efficient decoder; Enter cancels probe',async()=>{
 for(const [portrait,width,height,bitrate,variant] of [[true,480,854,736379,'portrait'],[false,960,480,860012,'compact']]){
  for(const [info,sharp] of [[{supported:true,smooth:true,powerEfficient:true},true],[{supported:true,smooth:false,powerEfficient:true},false],[{supported:true,smooth:true,powerEfficient:false},false],[null,false]]){
   let query;
   const t=scene({phone:true,portrait,width:portrait?390:844,caps:async q=>{query=q;return info;}});
   t.stage('title');t.tick();await new Promise(r=>setImmediate(r));
   assert.deepEqual([query.video.width,query.video.height,query.video.bitrate,query.video.framerate],[width,height,bitrate,24]);
   assert.equal(t.media[0],'assets/passage/montage-'+(sharp?'sharp-':'')+variant+'.mp4');
  }
 }
 const slow=scene({phone:true,caps:()=>new Promise(()=>{})});slow.stage('title');slow.tick();slow.tick();
 await new Promise(r=>setImmediate(r));assert.deepEqual(slow.media,['assets/passage/montage-compact.mp4']);
 const fast=scene({phone:true,caps:()=>new Promise(()=>{})});fast.stage('title');fast.tick();fast.stage('joining');fast.tick();
 await new Promise(r=>setImmediate(r));assert.deepEqual(fast.media,[]);assert.equal(fast.film(),null);
 const fail=scene({phone:true,caps:async()=>{throw Error('unsupported');}});fail.stage('title');fail.tick();
 await new Promise(r=>setImmediate(r));assert.deepEqual(fail.media,['assets/passage/montage-compact.mp4']);
});
test('hard failure releases video immediately and loading presentation hides the regular progress card',()=>{
 const t=scene();t.stage('title');t.tick();t.stage('harbor');t.stage('failed');assert.equal(t.film(),null);
 const css=readFileSync(new URL('../css/style.css',import.meta.url),'utf8');
 assert.match(css,/html\[data-arrival="joining"\] #arrival-status,html\[data-arrival="harbor"\] #arrival-status \{ display:none; \}/);
 const main=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
 assert.match(main,/if\(elapsed>=30\)mountArrivalRecovery/);
 assert.match(main,/arrivalState\('failed'\);mountArrivalRecovery\(true,step\)/);
});


test('sharp playback buffering before entry then 3G downgrade releases once after 1500ms; no fallback download',()=>{
 const t=scene();t.stage('title');t.tick();const v=t.film();v.onplaying();v.readyState=2;v.onwaiting();
 t.network('3g',1.2);t.advance(4000);assert.equal(t.film(),v,'title remains video even on slow link');
 t.stage('joining');t.advance(1499);assert.equal(t.film(),v,'transient wait preserves last painted frame');
 t.stage('harbor');t.advance(1);assert.equal(t.film(),null);assert.equal(v.src,'');assert.equal(v.paused,true);assert.equal(v.onerror,null);
 assert.deepEqual(t.media,['assets/passage/montage-sharp-wide.mp4']);t.network('4g',8);t.stage('off');t.stage('title');t.advance(6000);assert.equal(t.media.length,1,'abandoned montage never downloads second rendition on this page');
});
test('degrade after Join begins or initial 3G waits, bounded on real buffering and not before clock deadline',()=>{
 for(const s of [scene(),scene({net:'3g',downlink:1.2})]){
  s.stage('title');s.tick();const v=s.film();v.onplaying();s.stage('joining');s.network('4g',1.2);v.readyState=2;v.onwaiting();
  s.advance(1499);assert.equal(s.film(),v);s.advance(1);assert.equal(s.film(),null);assert.equal(s.media.length,1);
 }
});
test('degraded link playing and fetch-stalled with buffered frames keeps commercial uninterrupted until warp',()=>{
 const t=scene();t.stage('title');t.tick();const v=t.film();v.onplaying();t.stage('joining');t.network('3g',1.2);v.onstalled();
 t.advance(8000);assert.equal(t.film(),v);assert.equal(v.paused,false);assert.equal(t.media.length,1);
 t.stage('harbor');t.stage('warp');assert.equal(t.film(),v);assert.equal(v.paused,true);t.stage('off');assert.equal(t.film(),null);
});
test('recovered playback, restored network, warp and visibility cancel pending abandonment',()=>{
 for(const recover of ['playing','network','warp','hidden']){
  const t=scene();t.stage('title');t.tick();const v=t.film();v.onplaying();t.stage('joining');t.network('3g',1.2);v.readyState=2;v.onwaiting();t.advance(1200);
  if(recover==='playing'){v.readyState=4;v.onplaying();}if(recover==='network')t.network('4g',10);
  if(recover==='warp')t.stage('warp');if(recover==='hidden')t.hide();
  t.advance(600);assert.equal(t.film(),recover==='hidden'?null:v);assert.equal(t.media.length,1);
  if(recover==='playing'){v.readyState=2;v.onwaiting();t.advance(1499);assert.equal(t.film(),v);t.advance(1);assert.equal(t.film(),null,'separate wait gets a fresh bounded window');}
 }
});
test('a pre-decode low-readyState source or hard codec error at entry yields without a second download',()=>{
 const early=scene();early.stage('title');early.tick();const v=early.film();v.readyState=1;early.network('3g',1.2);early.stage('joining');early.advance(1500);assert.equal(early.film(),null);assert.equal(early.media.length,1);
 const error=scene();error.stage('title');error.tick();error.stage('joining');error.film().onerror();assert.equal(error.film(),null);assert.equal(error.media.length,1);
});

test('browser that only decodes H264 Level 2.2 skips unsupported wide source before downloading',()=>{
 const levels=[];const t=scene({mp4:codec=>{levels.push(codec);return codec.includes('640016')?'probably':''}});
 t.stage('title');t.tick();assert.deepEqual(t.media,['assets/passage/montage-compact.mp4']);
 assert.ok(levels.every(x=>x.includes('avc1.6400')));
});

test('exact codec levels preserve normal source selection on desktop and handset',async()=>{
 for(const [op,expected] of [[{},'sharp-wide'],[{width:900},'sharp-compact'],[{net:'3g'},'compact'],[{phone:true,width:390},'portrait']]){
  const seen=[];const t=scene({...op,mp4:codec=>{seen.push(codec);return 'probably'}});
  t.stage('title');t.tick();await new Promise(r=>setImmediate(r));assert.deepEqual(t.media,['assets/passage/montage-'+expected+'.mp4']);
  assert.ok(seen.every(x=>['video/mp4; codecs="avc1.64001f"','video/mp4; codecs="avc1.640016"','video/mp4; codecs="avc1.640015"'].includes(x)));
 }
});

test('phone decoder probe rechecks connection before fetching any source',async()=>{
 for(const portrait of [true,false])for(const downgrade of [false,true]) {
  let resolve;
  const t=scene({phone:true,portrait,width:portrait?390:844,downlink:8,caps:()=>new Promise(r=>{resolve=r})});
  t.stage('title');t.tick();assert.equal(t.media.length,0);
  if(downgrade)t.network('3g',1.2);
  resolve({supported:true,smooth:true,powerEfficient:true});
  await new Promise(r=>setImmediate(r));
  const variant=portrait?'portrait':'compact';
  assert.deepEqual(t.media,['assets/passage/montage-'+(downgrade?'':'sharp-')+variant+'.mp4']);
  t.stage('joining');t.stage('harbor');assert.equal(t.media.length,1);
 }
 let recoverCap;
 const recovered=scene({phone:true,width:390,downlink:8,caps:()=>new Promise(r=>{recoverCap=r})});
 recovered.stage('title');recovered.tick();recovered.network('3g',1.2);recovered.network('4g',8);
 recoverCap({supported:true,smooth:true,powerEfficient:true});
 await new Promise(r=>setImmediate(r));assert.deepEqual(recovered.media,['assets/passage/montage-sharp-portrait.mp4']);
});

const smoothHD=async()=>({supported:true,smooth:true,powerEfficient:true});
const settle=()=>new Promise(resolve=>setImmediate(resolve));
async function openReel(op={}){
 const t=scene({modern:true,caps:smoothHD,downlink:12,...op});
 t.stage('title');t.advance(450);await settle();
 return t;
}
function present(t){
 const v=t.film();v.ahead=1;v.onprogress?.();v.onplaying();v.showFrame();
 return v;
}
test('HD uses physical display needs, exact decoding support and network headroom',async()=>{
 for(const [op,expected,w,h,bitrate,codec] of [
  [{},'wide',1920,960,2200000,'640028'],
  [{phone:true,width:844,dpr:2},'compact',1280,640,2200000,'64001f'],
  [{phone:true,width:390,dpr:3},'portrait',720,1280,1700000,'64001f']
 ]){
  const queries=[];
  const t=await openReel({...op,caps:async q=>{queries.push(q.video);return smoothHD();}});
  assert.equal(queries.length,1);
  const p=queries[0];assert.deepEqual([p.width,p.height,p.bitrate,p.framerate],[w,h,bitrate,24]);
  assert.ok(p.contentType.includes(codec));assert.ok(t.film().src.endsWith('montage-hd-'+expected+'.mp4'));
  assert.equal(t.film().preload,'auto');assert.deepEqual(t.media,[]);
 }
 for(const [op,expected] of [
  [{downlink:9},'sharp-wide'],[{downlink:undefined},'sharp-wide'],[{cores:4},'sharp-wide'],[{memory:4},'sharp-wide'],
  [{caps:async()=>({supported:true,smooth:false})},'sharp-wide'],
  [{phone:true,width:390,dpr:3,caps:async()=>({supported:true,smooth:true,powerEfficient:false})},'portrait'],
  [{net:'3g'},'compact'],[{width:860},'sharp-compact']
 ])assert.equal((await openReel(op)).film().src,'assets/passage/montage-'+expected+'.mp4');
});
test('buffer gate survives Enter without duplicate play, then reveals a composited frame',async()=>{
 const t=await openReel(),v=t.film();
 v.ahead=.16;v.oncanplay();t.stage('joining');t.stage('harbor');t.advance(250);
 assert.deepEqual(t.media,[]);v.ahead=.91;v.onprogress();
 assert.deepEqual(t.media,[v.src]);v.onplaying();assert.ok(!v.classList.contains('playing'));
 v.showFrame();assert.ok(v.classList.contains('playing'));
 v.onwaiting();t.advance(4000);assert.equal(t.media.length,1);assert.equal(t.film(),v);
 t.stage('warp');assert.equal(v.paused,true);t.stage('off');assert.equal(t.film(),null);
});
test('bounded startup, cancelled timers, quick Enter and obsolete callbacks',async()=>{
 const t=await openReel();t.advance(799);assert.deepEqual(t.media,[]);t.advance(1);assert.equal(t.media.length,1);
 for(const stage of ['off','warp','failed']){
  const a=await openReel();a.stage(stage);a.advance(10000);assert.deepEqual(a.media,[]);
 }
 const u=await openReel(),v=u.film();v.ahead=1;v.onprogress?.();v.onplaying();u.hide();v.showFrame();
 assert.ok(!v.classList.contains('playing'));assert.equal(u.film(),null);
 let complete;
 const probe=await openReel({caps:()=>new Promise(res=>{complete=res})});
 probe.stage('joining');complete(await smoothHD());await settle();probe.advance(2000);
 assert.equal(probe.film(),null);assert.deepEqual(probe.media,[]);
});
test('only sustained HD loss steps down, retaining position and the same element',async()=>{
 const t=await openReel(),v=present(t);
 const sample=(frames,drops)=>{v.quality={totalVideoFrames:frames,droppedVideoFrames:drops};v.ontimeupdate();};
 sample(24,4);sample(48,4);sample(72,8);assert.ok(v.src.includes('-hd-'));
 v.currentTime=4.25;sample(96,13);assert.equal(t.film(),v);assert.ok(v.src.endsWith('montage-sharp-wide.mp4'));
 v.currentTime=0;v.onloadedmetadata();assert.equal(v.currentTime,4.25);
 present(t);t.advance(2000);assert.equal(t.media.length,2);
});
test('only a sustained empty HD buffer on title triggers downshift, never a fetch stall or a join',async()=>{
 const t=await openReel(),v=present(t);
 v.onstalled();t.advance(3000);assert.equal(t.media.length,1);
 v.readyState=2;v.onwaiting();t.advance(660);v.readyState=4;v.onplaying();t.advance(600);assert.equal(t.media.length,1);
 v.readyState=2;v.onwaiting();t.advance(750);assert.ok(v.src.endsWith('montage-sharp-wide.mp4'));
 const j=await openReel(),movie=present(j);movie.readyState=2;movie.onwaiting();j.stage('joining');j.advance(5000);
 assert.ok(movie.src.endsWith('montage-hd-wide.mp4'));assert.equal(j.media.length,1);
});
test('probe timeout and bandwidth changes cannot start a speculative HD download',async()=>{
 const t=await openReel({caps:()=>new Promise(()=>{})});
 t.advance(100);await settle();assert.ok(t.film().src.endsWith('montage-sharp-wide.mp4'));
 let complete;const u=await openReel({caps:()=>new Promise(res=>{complete=res})});
 u.network('3g',1.1);complete(await smoothHD());await settle();assert.ok(u.film().src.endsWith('montage-compact.mp4'));
});
