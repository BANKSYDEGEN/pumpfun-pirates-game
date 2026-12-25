import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { arrivalQueue, mooredStep } from '../js/dock/remoteWork.js';

const code = readFileSync(new URL('../js/pvp.js', import.meta.url),'utf8');
const body = code.slice(code.indexOf('  function showPeer('),code.indexOf('  function lvFrom('));

test('14 distant moorings retain every sample without synchronizing their wave, sail and skin updates', t => {
  for (const low of [true,false]) {
    let d=300;
    const fleet=Array.from({length:14},(_,i)=>({
      x:300+i,z:0,net:{kind:'player'},mesh:{position:{distanceToSquared:()=>d*d}},
      alive:true,anchor:true,_safe:true,speed:0,turn:0,elapsed:0,count:0
    }));
    function tick(dt,track=false) {
      let n=0;
      for(const e of fleet){
        const elapsed=mooredStep(e,dt,{},true,low);
        if(elapsed){e.elapsed+=elapsed;n++;if(track)e.count++;}
      }
      return n;
    }
    assert.equal(tick(1/60),14);
    for(let i=1;i<60;i++)tick(1/60);
    const samples=Array.from({length:120},()=>tick(1/60,true));
    const peak=Math.max(...samples);
    assert.ok(peak <= (low?3:4));
    for(const e of fleet){
      assert.equal(e.count,low?20:30);
      assert.ok(Math.abs(e.elapsed+e._visualDt-3)<1e-6);
    }
    t.diagnostic(JSON.stringify({low,frames:120,peak,total:samples.reduce((a,b)=>a+b)}));
    d=25;
    assert.equal(tick(1/60),14);
    d=300;
    assert.ok(tick(1/60)<14);
    assert.equal(tick(.11),14);
    assert.ok(tick(1/60)<14);
    for(const e of fleet)e.anchor=false;
    assert.equal(tick(1/60),14);
  }
});

function setup() {
  const frames=[], disposed=[], closed=[], ships=new Set(), enemies=[], peers=new Map(), warming=[];
  let time=1;
  const arrivals=arrivalQueue(cb=>frames.push(cb),()=>time,1,3);
  const noop=()=>{};
  const scope={
    K:{disposeShip(mesh){assert.ok(closed.includes(mesh));disposed.push(mesh);},
       warmShip:()=>new Promise(resolve=>warming.push(resolve))},
    enemies,peers,SHIP_WARM:true,PEER_TIMEOUT:6000,requestAnimationFrame:noop,
    performance:{now:()=>time},
    scene:{add(mesh){ships.add(mesh);mesh.parent=true;}, remove(mesh){ships.delete(mesh);mesh.parent=null;}},
    compilePreview:()=>assert.fail('synchronous build'),shipOptsFor:skin=>skin,
    *compileRemoteSteps(levels,skin,work){
      const mesh=work.mesh={skin,position:{set:noop,copy:noop},quaternion:{copy:noop}};
      try{
        for(let i=0;i<6;i++){time+=2;yield;}
        return mesh;
      }finally{closed.push(mesh);}
    },
    hbPaint:noop,setDeckCrewAway:noop,applyShipGear:(mesh,gear)=>{mesh.gear=gear;},attachCaptain:noop,
    makeBar:e=>e.nameEl={},syncCrewGear:noop,later:fn=>fn()
  };
  const buildPeer=Function(...Object.keys(scope),body+';return buildPeer;')(...Object.values(scope));
  function enqueue(p,skin){
    p.want=p.sk=skin;
    peers.set(p.id,p);
    arrivals.add(p,()=>buildPeer(p),()=>p.id,true);
  }
  const peer=id=>({id,heard:time,buildToken:0,key:'',st:{x:10,z:20,y:0,h:40,m:100,a:true},captain:{gear:'blue'}});
  const frame=()=>{assert.equal(frames.length,1);frames.shift()();};
  const settle=async()=>{await Promise.resolve();assert.equal(warming.length,1);warming.shift()();await new Promise(r=>setImmediate(r));};
  return {arrivals,enqueue,peer,peers,frame,settle,ships,disposed,enemies,frames};
}

test('hull stages retain the existing mesh, use the latest pose and gear, retire superseded builds and free the queue',async()=>{
  const h=setup(),p=h.peer(1);
  h.enqueue(p,'classic');
  h.frame();assert.equal(h.ships.size,0);
  p.st={...p.st,x:31};
  p.captain.gear='jade';
  h.frame();h.frame();assert.equal(h.enemies.length,0);
  h.frame();assert.equal(h.enemies.length,1);
  assert.equal(p.ship.x,31);assert.equal(p.ship.mesh.gear,'jade');
  assert.equal(p.ship.mesh.visible,false);
  await h.settle();const first=p.ship.mesh;
  assert.ok(first.visible);
  h.enqueue(p,'gold');h.frame();h.frame();
  assert.equal(p.ship.mesh,first);
  h.enqueue(p,'silver');
  assert.deepEqual(h.disposed.map(m=>m.skin),['gold']);
  for(let i=0;i<4;i++)h.frame();
  assert.equal(p.ship.mesh,first);assert.ok(first.visible);
  await h.settle();
  assert.equal(p.ship.mesh.skin,'silver');assert.equal(h.ships.size,1);
  assert.deepEqual(h.disposed.map(m=>m.skin),['gold','classic']);
  h.enqueue(p,'gold');h.frame();
  p.want=p.key;h.arrivals.remove(p);
  assert.equal(p.building,'');assert.equal(h.disposed.length,3);
  h.frame();assert.equal(h.frames.length,0);
  const q=h.peer(2);
  h.enqueue(q,'bronze');h.frame();h.peers.delete(q.id);h.frame();
  assert.equal(h.disposed.at(-1).skin,'bronze');
  assert.equal(h.ships.size,1);assert.equal(h.arrivals.size,0);
});

test('shader wait allows a walker to start and holds all other partial hulls until the phone slot is free', async()=>{
  const h=setup();
  for(let i=0;i<14;i++)h.enqueue(h.peer(i),'skin'+i);
  let walkers=0;
  h.arrivals.add('walker',()=>walkers++,()=>40);
  for(let i=0;i<4;i++)h.frame();
  h.frame();assert.equal(walkers,1);assert.equal(h.enemies.length,1);
  h.frame();assert.equal(h.frames.length,0);
  await h.settle();
  for(let i=1;i<14;i++){
    for(let j=0;j<4;j++)h.frame();
    await h.settle();
  }
  assert.equal(h.enemies.length,14);assert.equal(h.ships.size,14);
  assert.ok([...h.ships].every(mesh=>mesh.visible));
  assert.equal(h.frames.length,0);
});
