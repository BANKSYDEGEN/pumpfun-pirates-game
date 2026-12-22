// Node 24. No network connections, accounts, or API keys are used.
// Run from the patched tree with an optional pre-patch project directory.
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';
let time=0;
Object.defineProperty(globalThis,'performance',{value:{now:()=>time},configurable:true});
const load = async root => {
  const base=pathToFileURL(resolve(root,'js')+'/');
  const {Batcher}=await import(new URL('transport.js',base));
  const {HARBOR_NET}=await import(new URL('config.js',base));
  return {Batcher,HARBOR_NET};
};
function simulate({Batcher,HARBOR_NET}, n, mode) {
  time=0;
  const peers=[], states=[], seen=new Map();
  let reads=0, sends=0, received=0, bytes=0, longest=0, shots=0;
  for(let i=0;i<n;i++){
    const id='peer'+String(i).padStart(3,'0');
    const peer=new Batcher(id,HARBOR_NET,msg=>{
      sends++;
      const raw=JSON.stringify(msg); bytes+=Buffer.byteLength(raw);
      const last=seen.get(id);
      if(last!=null)longest=Math.max(longest,time-last);
      seen.set(id,time);
      for(const remote of peers)if(remote!==peer)remote.receive(JSON.parse(raw));
      return true;
    });
    peer.stop();
    peer.on('s',()=>received++);
    peer.on('shot',()=>shots++);
    const s={i:id,n:id,l:2,x:7*i,z:12,y:0,v:0,t:0,h:100,m:100,a:1,p:0,
      bt:0,lv:[3,3,4,2,1,4],sk:'classic',pc:'',k:0,d:0,g:0,K:0,D:0,bK:0,bD:0,
      gr:'sample',ec:1,hj:1,ft:'',fp:0,ds:0,dk:'B'+(i+1),ai:0,um:1};
    const moving=mode==='sailing'||mode==='volley'||(mode==='mixed'&&i%2);
    if(moving){s.v=4;s.dk='';s.um=0;}
    states.push(s);
    peer.setState(()=>{reads++;return {...s};});
    peers.push(peer);
  }
  for(const p of peers)p.send('hello',{}, {now:true});
  for(time=50;time<=72000;time+=50){
    if(time===12050){sends=received=bytes=reads=longest=shots=0;}
    for(let i=0;i<n;i++){
      if(states[i].v)states[i].x+=.2;
      peers[i].tick();
      if(mode==='volley'&&time%10000===500)peers[i].send('shot',{i},{now:true});
    }
  }
  assert.equal(received,sends*(n-1));
  if(mode==='volley')assert.equal(shots,6*n*(n-1));
  assert.ok(longest<6000);
  return {players:n,mode,sends,deliveries:received,msgSec:(sends+received)/60,bytes,reads,maxGapMs:longest};
}
const after=await load('.');
const before=process.argv[2] ? await load(process.argv[2]) : null;
const report=[];
for(const n of [8,14]) for(const mode of ['idle','mixed','sailing','volley']){
  const a=simulate(after,n,mode);
  const b=before && simulate(before,n,mode);
  if(b) {
    if(mode==='idle'||mode==='mixed') assert.ok(a.sends<b.sends);
    if(mode==='sailing')assert.equal(a.sends,b.sends);
    assert.ok(a.bytes<b.bytes);
  }
  report.push({before:b,after:a});
}
console.log(JSON.stringify(report,null,2));
