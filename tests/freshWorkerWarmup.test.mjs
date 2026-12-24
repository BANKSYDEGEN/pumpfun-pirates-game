import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
const block=source.slice(source.indexOf("if ('serviceWorker' in navigator"),source.indexOf('// [Raul] ship upgrades: SHOP button'));
assert.ok(block.includes('scheduleFresh')&&block.includes('watchReleaseUpdate'));
function fixture({controller=false,legacy=false,ready='complete',idle=true,cancelIdle=true}={}){
 let now=0,id=0;
 const timers=new Map(),reg=[],ev=new Map(),de=new Map();
 const add=(m,k,fn,opt)=>{if(!m.has(k))m.set(k,[]);m.get(k).push({fn,once:opt?.once});};
 const remove=(m,k,fn)=>m.set(k,(m.get(k)||[]).filter(x=>x.fn!==fn));
 const emit=(m,k,e={})=>{const rows=m.get(k)||[];m.set(k,rows.filter(x=>!x.once));for(const {fn} of rows)fn(e)};
 const timer=(fn,delay=0)=>{const i=++id;timers.set(i,{at:now+delay,fn});return i};
 const c={
  navigator:{serviceWorker:{controller:controller?{}:null,register:async u=>{reg.push({u,t:now});return null},getRegistration:async()=>null}},
  location:{protocol:'https:',hostname:'example.test',search:legacy?'?loadperf=0':''},
  isMobile:false,game:{state:'title'},document:{hidden:false,readyState:ready,documentElement:{dataset:{arrival:'title'},classList:{contains:()=>true}},addEventListener:(...x)=>add(de,...x),removeEventListener:(...x)=>remove(de,...x)},
  pvpJoinPending:false,dockLoading:false,arrivalHardFailed:false,entryPending:()=>['joining','harbor'].includes(c.document.documentElement.dataset.arrival),
  performance:{now:()=>now},window:{},setTimeout:timer,clearTimeout:id=>timers.delete(id),
  addEventListener:(...x)=>add(ev,...x),removeEventListener:(...x)=>remove(ev,...x),console:{log(){},warn(){}},watchReleaseUpdate(){}
 };
 if(idle)c.window.requestIdleCallback=fn=>timer(fn,1);
 if(idle&&cancelIdle)c.window.cancelIdleCallback=id=>timers.delete(id);
 runInNewContext(block,c);
 return {reg,c,ev,de,emit:(k,e)=>emit(ev,k,e),doc:(k,e)=>emit(de,k,e),
  advance(t){for(;;){const [i,x]=[...timers].sort(([,a],[,b])=>a.at-b.at)[0]||[];if(!x||x.at>t)break;now=x.at;timers.delete(i);x.fn();}now=t;},
  enter(){c.pvpJoinPending=true;c.game.state='playing';c.document.documentElement.dataset.arrival='harbor';c.dockLoading=true;},
  playable(){c.pvpJoinPending=false;c.dockLoading=false;c.window.__pfpPlayable=true;c.document.documentElement.dataset.arrival='warp';emit(ev,'pfp-playable');}
 };
}
test('fresh idle title registers once, but quick Enter never starts install before ready + six seconds',()=>{
 const title=fixture();title.advance(19999);assert.equal(title.reg.length,0);title.advance(20001);assert.equal(title.reg.length,1);
 title.emit('pfp-playable');title.doc('visibilitychange');title.emit('pageshow',{persisted:true});title.advance(60000);assert.equal(title.reg.length,1);
 assert.equal((title.ev.get('pagehide')||[]).length,0);assert.equal((title.ev.get('pageshow')||[]).length,0);
 assert.equal((title.de.get('visibilitychange')||[]).length,1,'only returning update maintenance remains');
 const f=fixture();f.advance(1000);f.enter();f.advance(25000);assert.equal(f.reg.length,0);
 f.playable();f.advance(30999);assert.equal(f.reg.length,0);f.advance(31001);assert.equal(f.reg.length,1);
});
test('failed/retry stage and late document load cannot start shell work before actual play',()=>{
 const f=fixture({ready:'loading'});f.advance(500);f.enter();f.advance(1000);f.emit('load');
 f.advance(21000);f.c.arrivalHardFailed=true;f.c.document.documentElement.dataset.arrival='failed';f.c.pvpJoinPending=false;f.c.dockLoading=false;
 f.advance(40000);assert.equal(f.reg.length,0);
 f.c.arrivalHardFailed=false;f.enter();f.advance(45000);assert.equal(f.reg.length,0);f.playable();
 f.emit('load');f.advance(50999);assert.equal(f.reg.length,0);f.advance(51001);assert.equal(f.reg.length,1);
});
test('hidden or pagehide cancels old timeout and uncancelable idle callback; pageshow schedules cleanly',()=>{
 const f=fixture({cancelIdle:false});f.advance(20000);
 // The idle callback is queued at +1; epoch cancels even without cancelIdleCallback.
 f.c.document.hidden=true;f.doc('visibilitychange');f.advance(20002);assert.equal(f.reg.length,0);
 f.c.document.hidden=false;f.doc('visibilitychange');f.advance(39999);f.emit('pagehide');f.advance(50000);assert.equal(f.reg.length,0);
 f.emit('pageshow',{persisted:true});f.advance(70001);assert.equal(f.reg.length,1);f.emit('pageshow',{persisted:true});f.advance(100000);assert.equal(f.reg.length,1);
});
test('timeout fallback, existing controller and explicit loadperf=0 keep normal paths',()=>{
 const f=fixture({idle:false});f.advance(1000);f.enter();f.advance(21000);assert.equal(f.reg.length,0);f.playable();f.advance(27002);assert.equal(f.reg.length,1);
 for(const opts of [{controller:true},{legacy:true}]){const v=fixture(opts);assert.equal(v.reg.length,1);assert.match(v.reg[0].u,opts.legacy?/lp=0/:/sw\.js$/);}
});
