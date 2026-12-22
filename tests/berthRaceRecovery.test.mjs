import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDocking} from '../js/dock/docking.js';
import {isBerthTransfer} from '../js/dock/berthSync.js';

const b=(id,z,remote=false)=>({id,x:remote?1468:210,z,yaw:remote?Math.PI/2:-Math.PI/2,len:34,beam:11,remote});
const west=[b('B10',-110),b('B9',-64),b('B8',25)];
const east=[b('B11',-86.5,true),b('B12',-39.5,true)];
const berths=[...west,...east],ship=()=>({x:210,z:0,yaw:-Math.PI/2,speed:0,alive:true});
const d=(myId)=>createDocking({myId,berths});
const markOld=x=>{x.st.spawnAt=performance.now()-7000;};
const packet=(berth,ds)=>({x:berth.x,z:berth.z,y:Math.round(berth.yaw*100)/100,dk:berth.id,l:8,v:0,t:0,a:1,ds});

test('same-bound manual glides settle as fresh claims and converge',()=>{
  const a=d('aaaaaa'),z=d('zzzzzz'),as=ship(),zs=ship();
  for (const [dx,s] of [[a,as],[z,zs]]) {
    assert.equal(dx.begin(s,west[0]),true);
    assert.equal(dx.tick(s,10),'docked');
    assert.equal(dx.fresh(),true);
    assert.equal(s.anchor,true);
  }
  assert.equal(a.onPeer('zzzzzz',west[0].id,1),null);
  const {spawnMoved}=z.onPeer('aaaaaa',west[0].id,1);
  assert.equal(spawnMoved,west[1]);
  z.moor(zs,spawnMoved);
  assert.notEqual(as.z,zs.z);
  assert.equal(a.onPeer('zzzzzz',spawnMoved.id,1),null);
});

test('late packets still settle settled duplicates; a new contender does not displace an established berth',()=>{
  const a=d('aaaaaa'),z=d('zzzzzz');a.moor(ship(),west[0]);z.moor(ship(),west[0]);markOld(a);markOld(z);
  assert.equal(a.onPeer('zzzzzz',west[0].id,0),null);
  assert.equal(z.onPeer('aaaaaa',west[0].id,0).spawnMoved,west[1]);
  assert.equal(z.onPeer('000000',west[0].id,1),null);
  assert.equal(z.onPeer('zzzzzz',west[0].id,0),null,'own packet is never a competing lease');
});

test('manual begin refuses a berth occupied between query and button press',()=>{
  const a=d('aaaaaa'),s=ship();s.z=west[0].z+5;
  assert.equal(a.query(s).berth,west[0]);
  a.onPeer('zzzzzz',west[0].id,1);
  assert.equal(a.begin(s,west[0]),false);
  assert.equal(a.mode,'sea');
  a.onPeer('zzzzzz','');
  assert.equal(a.begin(s,west[0]),true);
});

test('rapid recovery can choose a second fallback if the first became occupied',()=>{
  const z=d('zzzzzz'),s=ship();z.moor(s,west[0]);
  const r=z.onPeer('aaaaaa',west[0].id,1);assert.equal(r.spawnMoved,west[1]);z.moor(s,r.spawnMoved);
  const r2=z.onPeer('bbbbbb',west[1].id,0);assert.equal(r2.spawnMoved,west[2]);z.moor(s,r2.spawnMoved);
  assert.equal(s.z,west[2].z);
});

test('east conflicts use local remote berths or hold offshore if full',()=>{
  const z=d('zzzzzz');z.moor(ship(),east[0]);markOld(z);
  assert.equal(z.onPeer('aaaaaa',east[0].id,0).spawnMoved,east[1]);
  z.onPeer('bbbbbb',east[1].id,0);
  assert.equal(z.onPeer('aaaaaa',east[0].id,0).spawnMoved,null);
});

test('remote recovery snaps between verified stationary main-Harbor berths only',()=>{
  const prev={...packet(west[0],1),a:true};
  assert.equal(isBerthTransfer(berths,west[0].id,prev,packet(west[1],1)),true);
  for (const change of [{ds:0},{x:160},{v:.5},{l:9},{t:.2},{a:0},{y:0},{dk:'B12'}])
    assert.equal(isBerthTransfer(berths,west[0].id,prev,{...packet(west[1],1),...change}),false);
  assert.equal(isBerthTransfer(berths,west[0].id,{...prev,z:0},packet(west[1],1)),false);
});

test('packet integration applies spawn corrections synchronously, not a cancelable shore fade; deferred avatar replays are visual only',()=>{
  const dock=readFileSync(new URL('../js/dock/index.js',import.meta.url),'utf8');
  const handler=dock.slice(dock.indexOf('    if (r && r.spawnMoved !== undefined)'), dock.indexOf('  const CREW_EMOTE'));
  assert.match(handler,/docking\.moor\(s,b\)/);
  assert.doesNotMatch(handler,/fadeTo\(|!docking\.fresh\(\)|\|\|\s*onFoot/);
  const foot=readFileSync(new URL('../js/onfoot/net.js',import.meta.url),'utf8');
  assert.match(foot,/!spawning && typeof m\.dk === 'string' \? docking\.onPeer/);
  assert.match(foot,/drop\(id, forgetBerth=true\) \{ if\(forgetBerth\)docking\.dropPeer/);
});
