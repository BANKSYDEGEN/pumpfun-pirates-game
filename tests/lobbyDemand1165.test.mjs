import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {lobbyDemandMs} from '../js/pollScale.js';
const base={state:'harbor',where:'harbor',hub:true,hubOpen:false};
test('closed hub and Waves do not poll invisible arena information; open hub and legacy UI keep cadence',()=>{
 assert.equal(lobbyDemandMs(base),0);
 assert.equal(lobbyDemandMs({...base,hubOpen:true}),15000);
 assert.equal(lobbyDemandMs({...base,hubOpen:true,waves:true}),0);
 assert.equal(lobbyDemandMs({...base,hub:false}),15000);
 assert.equal(lobbyDemandMs({...base,hubOpen:true,hidden:true}),0);
 assert.equal(lobbyDemandMs({...base,hubOpen:true,spectating:true}),0);
 assert.equal(lobbyDemandMs({...base,hubOpen:true,cardHidden:true}),0);
 for(const state of ['queue','offer'])assert.equal(lobbyDemandMs({...base,state,hidden:true,waves:true}),3000);
 assert.equal(lobbyDemandMs({...base,where:'arena'}),10000);
 assert.equal(lobbyDemandMs({...base,where:'spec'}),10000);
});
test('actual lobbyTick: no hidden-idle call, immediate fresh count on open, no duplicate inflight, unchanged queue/arena flow',async()=>{
 let clock=100000;const classes=new Set(['hb-hub']);
 const card={classList:{contains:k=>classes.has(k)}};
 const pvp=readFileSync(new URL('../js/pvp.js',import.meta.url),'utf8'),start=pvp.indexOf('  function lobbyTick(dt)'),end=pvp.indexOf('  // ---------------- AFK:',start);
 const calls=[],pending=[];
 const lob={state:'harbor',lastPoll:0,known:true,busy:false};
 const ctx={lobbyDemandMs,LOBBY_HARBOR_MS:15000,performance:{now:()=>clock},$:(id)=>id==='pvp-harbor'?card:null,
 document:{hidden:false},spec:{on:false,harbor:false},harborTab:'battle',where:'harbor',lob,netGate:{wait:()=>0},active:true,
 showOffer(){},harborUi(){},toHarbor(){},lobbyCall(op){calls.push(op);return new Promise(resolve=>pending.push(resolve));}};
 const tick=vm.runInNewContext(pvp.slice(start,end)+';lobbyTick',ctx);
 const done=async(state='harbor')=>{pending.shift()({state});await new Promise(r=>setImmediate(r))};
 tick(0);assert.equal(calls.length,0);
 classes.add('hb-modal-open');tick(0);assert.deepEqual(calls,['poll']);assert.equal(lob.known,false);
 clock+=30000;tick(0);assert.equal(calls.length,1);await done();tick(0);assert.equal(calls.length,2);await done();
 classes.delete('hb-modal-open');clock+=60000;tick(0);assert.equal(calls.length,2);
 lob.state='queue';tick(0);assert.equal(calls.length,3);await done('queue');clock+=2999;tick(0);assert.equal(calls.length,3);clock++;tick(0);assert.equal(calls.length,4);await done('queue');
 lob.state='harbor';ctx.where='arena';clock+=10000;tick(0);assert.equal(calls.length,5);await done('play');
});
test('14 idle captains avoid 3360 hourly read-only arena count requests without reducing Harbor leases',()=>{
 let closed=0,visible=0;
 for(let i=0;i<60*60/15;i++)for(let n=0;n<14;n++){
  if(lobbyDemandMs(base))closed++;
  if(lobbyDemandMs({...base,hubOpen:true}))visible++;
 }
 assert.equal(closed,0);assert.equal(visible,3360);
 const source=readFileSync(new URL('../js/pvp.js',import.meta.url),'utf8');
 assert.match(source,/hbTick\(now\)/);
 assert.match(source,/now - hb\.beatAt < HARBOR_NET\.beat \* 1000/);
})
