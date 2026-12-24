import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const src=readFileSync(new URL('../js/passage.js',import.meta.url),'utf8');

function scene({width=1545,dpr=1,phone=false,portrait=phone&&width<600,caps=null,net='4g',downlink,saveData=false,reduce=false,posterOnly=false,mp4=true,webm=true,denied=false}={}){
 let film,observe, timers=new Map(), id=0;const media=[], events={};
 const art={appendChild(v){film=v;}}, shell={dataset:{},querySelector(){return art;}};
 const root={dataset:{arrival:'boot'}};
 const matchMedia=q=>({matches:q.includes('reduced-motion')?reduce:q==='(orientation: portrait)'?portrait:phone,addEventListener(){}});
 const doc={documentElement:root,getElementById:()=>shell,hidden:false,
 createElement(){const classes=new Set();return {src:'',paused:true,readyState:4,
  classList:{add:s=>classes.add(s),remove:s=>classes.delete(s),contains:s=>classes.has(s)},
  canPlayType:t=>t.includes('mp4')?(mp4?'maybe':''):(webm?'probably':''),
  setAttribute(){},removeAttribute(){this.src=''},load(){},remove(){film=null},
  play(){this.paused=false;media.push(this.src);return denied?Promise.reject(Object.assign(Error('not allowed'),{name:typeof denied==='string'?denied:'Error'})):Promise.resolve()},pause(){this.paused=true;this.onpause?.();}};},
 addEventListener(type,fn){events[type]=fn}};
 const ctx={document:doc,navigator:{connection:{effectiveType:net,downlink,saveData},mediaCapabilities:caps&&{decodingInfo:caps}},matchMedia,innerWidth:width,devicePixelRatio:dpr,
  __pfpPosterOnly:posterOnly,setTimeout(fn){timers.set(++id,fn);return id;},clearTimeout:n=>timers.delete(n),
  MutationObserver:class{constructor(fn){observe=fn}observe(){}},window:{matchMedia,MutationObserver:true,addEventListener(){}}};
 vm.runInNewContext(src,ctx);
 return {shell,media,film:()=>film,stage(s){root.dataset.arrival=s;observe();},tick(){const todo=[...timers.values()];timers.clear();todo.forEach(f=>f());},hide(){doc.hidden=true;events.visibilitychange();}};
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
