import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { arrivalQueue } from '../js/dock/remoteWork.js';

const baseline = process.env.PFP_EXPIRY_BASELINE === '1';
const code = readFileSync(new URL('../js/pvp.js', import.meta.url), 'utf8');
const body = code.slice(code.indexOf('  function showPeer('),code.indexOf('  function lvFrom('));
const expiration = ['update(dt)', 'specTick(dt, now)'].map(name => {
  const index = code.indexOf('  function '+name);
  assert.ok(index>=0);
  const line = code.slice(index).match(/^    for \(const \[id, p\] of peers\) if \(now - p.heard > PEER_TIMEOUT\).*$/m)?.[0];
  assert.ok(line,name);
  return [name,Function('now','peers','arrivals','dropShip','PEER_TIMEOUT',line)];
});

function fixture(expire, maxWarm=1) {
  let now=10, turns=0;
  const frames=[],peers=new Map(),ships=new Set(),enemies=[],closed=[],disposed=[],warm=[],starts=[],attempts=[],dropped=[];
  const arrivals=arrivalQueue(fn=>frames.push(fn),()=>now,maxWarm,3);
  const noop=()=>{};
  function disposeShip(mesh) {
    assert.ok(closed.includes(mesh),'compiler closed before disposal');
    assert.ok(!disposed.includes(mesh),'no duplicate disposal');
    disposed.push(mesh);
  }
  const scene={add(mesh){ships.add(mesh);mesh.parent=true;},remove(mesh){ships.delete(mesh);mesh.parent=null;}};
  function dropShip(obj) {
    dropped.push(obj);obj._dropped=true;
    const i=enemies.indexOf(obj);if(i>=0)enemies.splice(i,1);
    if(obj.mesh){scene.remove(obj.mesh);disposeShip(obj.mesh);}
  }
  const scope={
    K:{disposeShip,warmShip:mesh=>new Promise(resolve=>warm.push({mesh,resolve}))},
    enemies,peers,SHIP_WARM:true,PEER_TIMEOUT:6000,requestAnimationFrame:noop,performance:{now:()=>now},scene,
    compilePreview:()=>assert.fail('sync build'),shipOptsFor:skin=>skin,
    *compileRemoteSteps(level,skin,work){
      const mesh=work.mesh={skin,position:{set:noop,copy:noop},quaternion:{copy:noop},userData:{}};
      starts.push(mesh);
      try{for(let i=0;i<6;i++){now+=2;yield;}return mesh;}finally{closed.push(mesh);}
    },
    hbPaint:noop,applyShipGear:noop,attachCaptain:noop,setDeckCrewAway:noop,makeBar:e=>e.nameEl={},syncCrewGear:noop,later:fn=>fn()
  };
  const buildPeer=Function(...Object.keys(scope),body+';return buildPeer;')(...Object.values(scope));
  function add(id,skin,heard=now) {
    const p={id,heard,buildToken:0,key:'',want:skin,sk:skin,st:{x:10,z:20,y:0,h:40,m:100,a:true}};
    peers.set(id,p);arrivals.add(p,()=>{attempts.push(p);return buildPeer(p);},()=>0,true);return p;
  }
  function turn(){assert.equal(frames.length,1);now+=16;turns++;frames.shift()();}
  function pumpUntil(pred){for(let i=0;i<100&&!pred();i++){assert.ok(frames.length,'expected pending frame');turn();}assert.ok(pred());}
  async function resolveWarm(){await Promise.resolve();assert.equal(warm.length,1);warm.shift().resolve();await new Promise(r=>setImmediate(r));}
  function age(){now+=6001;}
  function expired(){expire(now,peers,arrivals,dropShip,6000);}
  return {add,turn,pumpUntil,resolveWarm,age,expired,frames,peers,ships,enemies,closed,disposed,starts,attempts,dropped,arrivals,warm,get now(){return now;},get turns(){return turns;}};
}

for(const [name,expire] of expiration){
  test(name+' same-ID rejoin skips obsolete queued hulls, preserves other work, and completes all nine fresh hulls',async t=>{
    const f=fixture(expire);
    const busy=f.add(99,'busy');
    f.pumpUntil(()=>busy.ship);
    await Promise.resolve();assert.equal(f.warm.length,1);
    const old=Array.from({length:9},(_,i)=>f.add(i,'old'+i));
    f.age();busy.heard=f.now; // blocker still valid, old entries silent
    const other={kind:'walker'};let walker=0;f.arrivals.add(other,()=>walker++,()=>40,false);
    f.expired();
    assert.equal(f.peers.size,1);assert.equal(f.peers.get(99),busy);
    const fresh=old.map((p,i)=>f.add(p.id,'fresh'+i));
    f.pumpUntil(()=>walker===1);
    assert.equal(f.arrivals.size,baseline?18:9,'queued hull work while slot busy');
    await f.resolveWarm();
    const released=f.turns;
    f.pumpUntil(()=>f.starts.length===2);
    assert.equal(f.turns-released,baseline?10:1,'first fresh geometry start');
    assert.equal(f.attempts.filter(p=>old.includes(p)).length,baseline?9:0);
    for(const p of fresh){f.pumpUntil(()=>p.ship);await f.resolveWarm();}
    assert.equal(f.starts.length,10);
    assert.equal(f.ships.size,10);
    assert.equal(f.enemies.length,10);
    assert.equal(f.arrivals.size,0);
    assert.ok(fresh.every(p=>p.ship.mesh.visible));
    t.diagnostic(JSON.stringify({freshStarts:9,obsoleteAttempts:baseline?9:0,firstFreshTurn:baseline?10:1}));
  });
  test(name+' active partial hull expires without synchronously closing or disposing geometry',()=>{
    const f=fixture(expire),old=f.add(1,'old');
    f.turn();assert.equal(f.starts.length,1);assert.equal(f.closed.length,0);
    f.age();f.expired();assert.equal(f.peers.size,0);
    assert.equal(f.closed.length,0);assert.equal(f.disposed.length,0);
    const fresh=f.add(1,'fresh');f.turn();
    assert.equal(f.closed.length,1);assert.equal(f.disposed.length,1);
    assert.equal(f.disposed[0],f.starts[0]);
    assert.equal(f.peers.get(1),fresh);assert.equal(f.starts.length,1);
    f.turn();assert.equal(f.starts.length,2);
    f.arrivals.remove(fresh);assert.equal(f.disposed.length,2);
  });
  test(name+' in-flight warm slot retains its lifecycle, expired mesh not resurrected',async()=>{
    const f=fixture(expire),old=f.add(1,'old');
    f.pumpUntil(()=>old.ship);
    const oldMesh=old.ship.mesh;
    await Promise.resolve();assert.equal(f.warm.length,1);assert.equal(oldMesh.visible,false);
    f.age();f.expired();
    assert.equal(f.disposed.length,1);assert.equal(f.disposed[0],oldMesh);
    const fresh=f.add(1,'fresh');f.turn();assert.equal(f.starts.length,1);
    await f.resolveWarm();assert.equal(f.ships.size,0);
    f.pumpUntil(()=>fresh.ship);await f.resolveWarm();
    assert.equal(f.ships.size,1);assert.equal(f.enemies.length,1);
    assert.equal(fresh.ship.mesh.visible,true);assert.equal(f.disposed.length,1);
    assert.equal(f.arrivals.size,0);assert.equal(f.peers.get(1),fresh);
  });
  test(name+' exact timeout boundary and unrelated keyed task unchanged',()=>{
    const f=fixture(expire);
    const edge=f.add(1,'edge',f.now-6000),expired=f.add(2,'expired',f.now-6001);
    const other={};let calls=0;
    f.arrivals.add(other,()=>calls++,()=>-100,false);
    f.expired();assert.equal(f.peers.get(1),edge);assert.equal(f.peers.has(2),false);
    assert.equal(f.arrivals.size,baseline?3:2);
    f.turn();assert.equal(calls,1);
    f.arrivals.remove(edge);if(baseline){assert.equal(f.arrivals.size,1);f.turn();assert.equal(f.attempts.includes(expired),true);}assert.equal(f.arrivals.size,0);
    assert.equal(f.attempts.includes(expired),baseline);
  });
}
