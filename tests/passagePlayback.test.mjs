import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const src=readFileSync(new URL('../js/passage.js',import.meta.url),'utf8');

function scene({titleProbeOnly=false,modern=false,cores=8,memory=8,width=1545,dpr=1,phone=false,portrait=phone&&width<600,caps=null,net='4g',downlink,saveData=false,reduce=false,posterOnly=false,mp4=true,webm=true,denied=false}={}){
 let film,observe, timers=new Map(), id=0, clock=0;const media=[], events={},connectionEvents={};
 const connection={effectiveType:net,downlink,saveData,addEventListener(type,fn){connectionEvents[type]=fn;}};
 const art={appendChild(v){film=v;v.isConnected=true;}}, shell={dataset:{},querySelector(){return art;}};
 const root={dataset:{arrival:'boot'}};
 const matchMedia=q=>({matches:q.includes('reduced-motion')?reduce:q==='(orientation: portrait)'?portrait:phone,addEventListener(){}});
 const doc={documentElement:root,getElementById:()=>shell,hidden:false,
 createElement(){const classes=new Set();return {src:'',
  ...(modern ? {currentTime:0,duration:45,style:{},ahead:0,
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
  __pfpPosterOnly:posterOnly,__pfpTitleProbeOnly:titleProbeOnly,setTimeout(fn,delay=0){timers.set(++id,{fn,at:clock+delay});return id;},clearTimeout:n=>timers.delete(n),
  MutationObserver:class{constructor(fn){observe=fn}observe(){}},window:{matchMedia,MutationObserver:true,addEventListener(){}}};
 vm.runInNewContext(src,ctx);
 function advance(ms){const until=clock+ms;for(;;){const next=[...timers].filter(([,v])=>v.at<=until).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;timers.delete(next[0]);clock=next[1].at;next[1].fn();}clock=until;}
 return {shell,media,film:()=>film,stage(s){root.dataset.arrival=s;observe();},tick(){if(timers.size)advance(Math.min(...[...timers.values()].map(v=>v.at))-clock);},advance,network(type,mbps){connection.effectiveType=type;connection.downlink=mbps;connectionEvents.change?.();},hide(){doc.hidden=true;events.visibilitychange();}};
}


const url = n => 'assets/passage/flyover-'+n+'-v1424.mp4';
const ok=async()=>({supported:true,smooth:true,powerEfficient:true});
const settle=()=>new Promise(r=>setImmediate(r));
async function open(op={}) {
 const t=scene(op);t.stage('title');t.advance(450);await settle();return t;
}
function present(t){const v=t.film();v.ahead=1;v.onprogress?.();v.onplaying();v.showFrame?.();return v;}

test('boot poster, deferred ordinary landscape, and same decoder through joining',async()=>{
 const t=scene();t.advance(500);assert.deepEqual(t.media,[]);
 t.stage('title');t.advance(449);assert.deepEqual(t.media,[]);t.advance(1);await settle();
 assert.deepEqual(t.media,[url('wide')]);const v=present(t);
 t.stage('joining');t.stage('harbor');assert.equal(t.film(),v);assert.equal(t.media.length,1);
 t.stage('warp');assert.ok(v.paused);t.stage('off');assert.equal(t.film(),null);assert.equal(v.src,'');
});
test('fast Enter, constrained link, Save Data, reduced motion and poster preference never fetch',async()=>{
 const t=scene();t.stage('title');t.stage('joining');t.advance(500);assert.deepEqual(t.media,[]);
 for(const opt of [{net:'2g'},{net:'slow-2g'},{saveData:true},{reduce:true},{posterOnly:true},{downlink:1.4},{net:'3g',downlink:1.2}])assert.deepEqual((await open(opt)).media,[]);
});
test('actual 30fps desktop and handheld decode profiles',async()=>{
 for(const [op,name,wh] of [
  [{modern:true,downlink:12},'hd',[1600,900]],
  [{phone:true,width:390},'portrait',[720,1280]],
  [{phone:true,width:844},'wide',[1280,720]]
 ]){
  let query;const t=await open({...op,caps:async q=>{query=q.video;return ok();}});
  assert.equal(t.film().src,url(name));assert.deepEqual([query.width,query.height],wh);assert.equal(query.framerate,30);
  assert.equal(query.bitrate,2400000);assert.ok(query.contentType.includes(name==='hd'?'640028':'64001f'));
 }
});
test('average desktop, low-memory device, unknown link and old phone choose appropriate single source',async()=>{
 for(const [op,name] of [[{},'wide'],[{modern:true,cores:4,downlink:12,caps:ok},'wide'],
  [{phone:true,width:390},'lite'],[{phone:true,width:390,caps:async()=>({supported:true,smooth:false})},'lite'],
  [{phone:true,width:390,caps:async()=>({supported:true,smooth:true,powerEfficient:false})},'lite'],
  [{net:'3g',downlink:2.4},'lite']]) assert.equal((await open(op)).film().src,url(name));
});
test('unsupported codecs, permission refusal and decode failure retain poster safely',async()=>{
 const t=await open();const v=t.film();v.onerror();assert.equal(v.src,url('lite'));v.onerror();assert.equal(t.film(),null);
 assert.deepEqual((await open({mp4:false})).media,[]);
 const denied=await open({denied:'NotAllowedError'});assert.equal(denied.media.length,1);assert.equal(denied.film(),null);
 const baseline=await open({mp4:codec=>codec.includes('42c01f')?'probably':''});assert.deepEqual(baseline.media,[url('lite')]);
});
test('phone decode probe can time out or cancel immediately on Enter',async()=>{
 const slow=await open({phone:true,caps:()=>new Promise(()=>{})});slow.advance(100);await settle();assert.equal(slow.film().src,url('lite'));
 let resolve;const quick=await open({phone:true,caps:()=>new Promise(r=>{resolve=r})});
 quick.stage('joining');resolve(await ok());await settle();assert.deepEqual(quick.media,[]);assert.equal(quick.film(),null);
});
test('network is rechecked after capability result',async()=>{
 let resolve;const t=await open({phone:true,width:390,caps:()=>new Promise(r=>{resolve=r})});
 t.network('3g',1.4);resolve(await ok());await settle();assert.deepEqual(t.media,[]);assert.equal(t.film(),null);
});
test('HD buffer gate survives immediate Enter without restarting decoder',async()=>{
 const t=await open({modern:true,downlink:12,caps:ok});const v=t.film();v.ahead=.15;v.oncanplay();t.stage('joining');t.stage('harbor');
 assert.deepEqual(t.media,[]);v.ahead=.91;v.onprogress();assert.deepEqual(t.media,[url('hd')]);v.onplaying();assert.ok(!v.classList.contains('playing'));v.showFrame();
 assert.ok(v.classList.contains('playing'));t.stage('warp');assert.ok(v.paused);t.stage('off');assert.equal(t.film(),null);
});
test('HD bounded prime timeout and failed/hidden cancellation',async()=>{
 const t=await open({modern:true,downlink:12,caps:ok});t.advance(799);assert.equal(t.media.length,0);t.advance(1);assert.equal(t.media.length,1);
 for(const stage of ['off','warp','failed']){
  const a=await open({modern:true,downlink:12,caps:ok});a.stage(stage);a.advance(10000);assert.deepEqual(a.media,[]);
 }
 const a=await open();a.hide();assert.equal(a.film(),null);
});
test('sustained dropped frames degrade every title rendition, including ordinary desktop and portrait',async()=>{
 for(const [op,initial,next] of [
  [{modern:true,downlink:12,caps:ok},'hd','wide'],
  [{modern:true},'wide','lite'],
  [{modern:true,phone:true,width:390,caps:ok},'portrait','lite'],
  [{modern:true,phone:true,width:390},'lite',null]
 ]){
  const t=await open(op),v=present(t);assert.equal(v.src,url(initial));
  const sample=(frames,drops)=>{v.quality={totalVideoFrames:frames,droppedVideoFrames:drops};v.ontimeupdate();};
  sample(30,5);sample(60,5);sample(90,10);assert.equal(v.src,url(initial));
  v.currentTime=4.25;sample(120,16);
  if(next){assert.equal(t.film(),v);assert.equal(v.src,url(next));v.currentTime=0;v.onloadedmetadata();assert.equal(v.currentTime,4.25);}
  else assert.equal(t.film(),null);
 }
});
test('actual sustained title wait degrades ordinary source; fetch stall alone does not',async()=>{
 const t=await open({modern:true}),v=present(t);v.onstalled();t.advance(2500);assert.equal(t.media.length,1);
 v.readyState=2;v.onwaiting();t.advance(650);v.readyState=4;v.onplaying();t.advance(500);assert.equal(v.src,url('wide'));
 v.readyState=2;v.onwaiting();t.advance(750);assert.equal(v.src,url('lite'));assert.equal(t.film(),v);
});
test('entry never switches sources, slow sustained wait yields poster',async()=>{
 const t=await open(),v=present(t);t.stage('joining');t.network('3g',1.2);v.readyState=2;v.onwaiting();t.advance(1499);assert.equal(t.film(),v);
 t.advance(1);assert.equal(t.film(),null);assert.equal(t.media.length,1);
 const a=await open(),m=present(a);a.stage('joining');m.onerror();assert.equal(a.film(),null);assert.equal(a.media.length,1);
});

test('iOS title-only mode requires efficient decode even with a fine pointer, and releases on Enter',async()=>{
 for(const phone of [true,false]){
  const op={titleProbeOnly:true,phone,width:phone?390:1366};
  for(const caps of [null,async()=>{throw Error('no probe')},async()=>({...await ok(),smooth:false}),
    async()=>({...await ok(),supported:false}),async()=>({...await ok(),powerEfficient:false})]){
   assert.deepEqual((await open({...op,caps})).media,[]);
  }
  const t=await open({...op,caps:ok});
  assert.deepEqual(t.media,[url(phone?'portrait':'wide')]);
  const v=present(t);t.stage('joining');t.stage('harbor');
  assert.equal(t.film(),null);assert.equal(v.src,'');assert.ok(v.paused);
  const fallback=await open({...op,caps:ok});fallback.film().onerror();
  assert.deepEqual(fallback.media,[url(phone?'portrait':'wide'),url('lite')]);
  const noLite=await open({...op,caps:async q=>({...await ok(),powerEfficient:q.video.width!==1024})});
  noLite.film().onerror();
  assert.equal(noLite.media.length,1);assert.equal(noLite.film(),null);
 }
});
