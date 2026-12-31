import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {graphicsChoices,supportedGraphicsChoice} from '../js/phoneMode.js';
const read=file=>readFileSync(new URL('../js/'+file,import.meta.url),'utf8');
const boot=read('boot.js'),passage=read('passage.js');
const devices=[
 {name:'android capable portrait',ua:'Mozilla/5.0 (Linux; Android 14; Pixel 8)',mobile:true,phone:true,mem:8,cores:8,portrait:true},
 {name:'android capable landscape',ua:'Mozilla/5.0 (Linux; Android 14; Pixel 8)',mobile:true,phone:true,mem:8,cores:8,portrait:false},
 {name:'android 4GB',ua:'Mozilla/5.0 (Linux; Android 12)',mobile:true,phone:true,mem:4,cores:8,portrait:true},
 {name:'android unknown memory',ua:'Mozilla/5.0 (Linux; Android 14)',mobile:true,phone:true,mem:undefined,cores:8,portrait:true},
 {name:'iPhone legacy',ua:'Mozilla/5.0 (iPhone; CPU iPhone OS 15_7 like Mac OS X)',mobile:true,phone:true,mem:undefined,cores:4,portrait:true},
 {name:'iPhone recent unknown memory',titleProbe:true,ua:'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X)',mobile:true,phone:true,mem:undefined,cores:8,portrait:true},
 {name:'Mac touch iPad unknown memory',ua:'Mozilla/5.0 (Macintosh; Intel Mac OS X)',mobile:true,phone:true,mem:undefined,cores:8,portrait:false,touch:5},
 {name:'desktop ultra',ua:'Mozilla/5.0 Windows NT 10.0',mobile:false,phone:false,mem:8,cores:16,portrait:false},
 {name:'desktop low-memory',ua:'Mozilla/5.0 Windows NT 10.0',mobile:false,phone:false,mem:2,cores:4,portrait:false},
 {name:'Xbox',ua:'Mozilla/5.0 Xbox Series',mobile:false,phone:false,mem:8,cores:8,portrait:false,consoleKind:'xbox'}
];
async function run(d,query,saved,flags={}){
 const links=[],requests=[],timers=new Map();let next=0,time=0,observer;
 const schedule=(fn,delay)=>{let id=++next;timers.set(id,{fn,at:time+delay});return id};
 const clear=id=>timers.delete(id);
 const root={dataset:{arrival:'title'},classList:{add(){},contains(){return false}}};
 const art={appendChild(v){v.isConnected=true},querySelector(){return null}},shell={dataset:{},querySelector(){return art}};
 const media=q=>({matches:q.includes('reduced-motion')?!!flags.reduced:q.includes('pointer: coarse')||q.includes('orientation: portrait')?(q.includes('pointer: coarse')?d.phone||d.portrait&&q.includes('orientation: portrait'):d.portrait):false,addEventListener(){}});
 const doc={documentElement:root,head:{appendChild(l){links.push(l.href)}},hidden:false,readyState:'complete',getElementById(id){return id==='arrival-montage'?shell:null},querySelector(){return null},addEventListener(){},createElement(name){
  if(name==='canvas')return{addEventListener(){},getContext(){return {getExtension(){return null}}}};
  if(name==='video'){let src;return {isConnected:false,paused:false,readyState:4,classList:{add(){},remove(){}},canPlayType(){return 'probably'},setAttribute(){},removeAttribute(){},set src(v){src=v;requests.push(v)},get src(){return src},play(){return Promise.resolve()},pause(){},load(){},remove(){this.isConnected=false}};}
  return {};
 }};
 const ctx={document:doc,location:{hostname:'localhost',search:query==null?'':'?quality='+encodeURIComponent(query)},URLSearchParams,navigator:{userAgent:d.ua,maxTouchPoints:d.touch??(d.phone?1:0),deviceMemory:d.mem,hardwareConcurrency:d.cores,connection:{saveData:!!flags.saveData,effectiveType:'4g',downlink:10,addEventListener(){}},mediaCapabilities:{decodingInfo:()=>Promise.resolve({supported:true,smooth:true,powerEfficient:true})}},localStorage:{getItem(){if(flags.storageThrows)throw Error('disabled');return saved}},sessionStorage:{getItem(){return flags.safe?JSON.stringify({n:1,ts:Date.now()}):null}},matchMedia:media,MutationObserver:class{constructor(fn){observer=fn}observe(){}},setTimeout:schedule,clearTimeout:clear,innerWidth:d.portrait?393:1440,devicePixelRatio:d.phone?3:1,addEventListener(){},console,Date,Promise};
 ctx.window=ctx;
 vm.createContext(ctx);vm.runInContext(boot,ctx);vm.runInContext(passage,ctx);
 // Simulate fast Enter before the 450ms decoder trigger when requested.
 if(flags.fast){root.dataset.arrival='joining';observer()}
 for(;;){const q=[...timers.entries()].filter(([i,t])=>t.at<=600).sort((a,b)=>a[1].at-b[1].at)[0];if(!q)break;const [id,t]=q;timers.delete(id);time=t.at;t.fn();for(let i=0;i<8;i++)await Promise.resolve()}
 for(let i=0;i<8;i++)await Promise.resolve();
 return {posterOnly:ctx.__pfpPosterOnly,links,requests,quality:shell.dataset.passageQuality};
}
test('optional title media uses supported phone graphic preference in 360 combinations',async()=>{
 let tested=0;const values=[null,'low','high','ultra','auto','bogus'];
 for(const d of devices)for(const q of values)for(const saved of values){
  const caps={mobile:d.mobile,deviceMemory:d.mem,ua:d.ua,consoleKind:d.consoleKind??''};
  const pref=supportedGraphicsChoice(q,d.mobile,caps)??supportedGraphicsChoice(saved,d.mobile,caps);
  const r=await run(d,q,saved);const capable=(d.mem>=8||d.titleProbe)&&d.cores>=6;const wantPoster=d.phone&&(!capable||pref==='low');
  assert.equal(r.posterOnly,wantPoster,d.name+' q='+q+' saved='+saved);
  assert.equal(r.requests.length,wantPoster?0:1,d.name+' actual passage src assignment');
  if(!wantPoster)assert.equal(r.requests[0],'assets/passage/flyover-'+(d.portrait?'portrait':'wide')+'-v1424.mp4');
  tested++;
 }
 assert.equal(tested,360);
});
test('unsupported Ultra shared link respects saved phone Low and seven compact hints',async()=>{
 for(const d of devices.slice(0,2)){
  const r=await run(d,'ultra','low');
  assert.equal(r.requests.length,0);
  assert.equal(r.links.length,7);
  assert.ok(r.links.every(x=>/_lo\./.test(x)));
  assert.equal((await run(d,'high','low')).requests.length,1);
  assert.equal((await run(d,'auto','low')).requests.length,1);
 }
});
test('recovery, reduced motion, SaveData and short Enter do not start title media',async()=>{
 for(const flags of [{safe:true},{saveData:true},{reduced:true},{fast:true}]){
  assert.equal((await run(devices[0],'auto','low',flags)).requests.length,0);
 }
});

test('iOS title playback respects Low, limited hardware, recovery and fast entry',async()=>{
 const phone=devices.find(d=>d.titleProbe);
 const ipad={...devices.find(d=>d.touch),ua:'Mozilla/5.0 (Macintosh; Intel Mac OS X) Version/18.0 Mobile/15E148 Safari/604.1'};
 for(const d of [phone,ipad]){
  assert.equal((await run(d,'auto',null)).requests.length,1);
  assert.equal((await run(d,'ultra','low')).requests.length,0);
  for(const flags of [{safe:true},{saveData:true},{reduced:true},{fast:true}]){
   assert.equal((await run(d,'auto',null,flags)).requests.length,0);
  }
  for(const extra of [{cores:4},{cores:undefined},{mem:4},{ua:d.ua.replace('18','16')}]){
   assert.equal((await run({...d,...extra},'auto',null)).requests.length,0);
  }
 }
});
