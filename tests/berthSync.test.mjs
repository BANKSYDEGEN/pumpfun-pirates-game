import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isBerthTransfer } from '../js/dock/berthSync.js';

// Harbor-frame fixtures. Original jetty 1 and a four-slot east quay.
const west = { id:'B1', x:210, z:-103.75, yaw:-Math.PI/2, away:{ x:0,z:-1 }, edge:{ x:210,z:-96 } };
const east = [-86.5,-39.5,7.5,54.5].map((z,i) => {
  const side = i%2===0 ? -1 : 1;
  return { id:'B'+(11+i), remote:true, x:1468, z, yaw:Math.PI/2,
    away:{ x:0,z:side }, edge:{ x:1468,z:z-side*16.5 } };
});
const slots = [west,{ ...west,id:'B3',z:-51.75,edge:{ x:210,z:-44 } },...east];
const packet = b => ({ x:b.x,z:Math.round(b.z*10)/10,y:Math.round(b.yaw*100)/100,
  dk:b.id,l:5,v:0,t:0,a:1 });
const old = b => ({ ...packet(b),a:true });
const move = (from,to,src={},dst={}) =>
  isBerthTransfer(slots,from.id,{ ...old(from),...src },{ ...packet(to),...dst });

test('remote berth moves work both ways, including transfers on foot',() => {
  for (const b of east) {
    assert.ok(move(west,b,{}, { ft:[1468,b.z,0,0],ds:1 }));
    assert.ok(move(b,west));
    for (const c of east) assert.equal(move(b,c),b!==c);
  }
});
test('a maximum-size Poseidon can shift outward in its original stall',() => {
  // Jetty clearance 7.75 m, lower hull half-width 11.648 m, plus 2 m gap.
  const wide = {z:-109.6};
  assert.ok(move(west,east[0],wide));
  assert.ok(move(east[1],west,{},wide));
  assert.equal(move(east[1],west,{},{z:-111}),false);
  assert.equal(move(east[1],west,{},{z:-101}),false);
});
test('unknown berths, same berth and transfers confined to the old port never bypass interpolation',() => {
  assert.equal(move(west,slots[1]),false);
  assert.equal(move(west,west),false);
  assert.equal(move(west,east[0],{},{dk:'B99'}),false);
  assert.equal(move(west,east[0],{},{dk:''}),false);
  assert.equal(isBerthTransfer(slots,'B99',old(west),packet(east[0])),false);
  assert.equal(isBerthTransfer(null,west.id,old(west),packet(east[0])),false);
});
test('reject sailing, turning, death, respawn and mismatched dock positions',() => {
  for (const change of [{x:0},{z:999},{v:.1},{v:-1},{t:.01},{a:0},{y:0},{l:4},{x:NaN},{y:Infinity},{z:null}]) {
    assert.equal(move(east[0],west,change),false);
    assert.equal(move(west,east[1],{},change),false);
  }
  assert.equal(move(west,east[0],{},{dk:east[2].id}),false);
});
test('position and heading tolerate only normal rounding or equivalent angles',() => {
  const b=east[1];
  assert.ok(move(west,b,{}, { x:b.x+.05,z:b.z-.05,y:b.yaw+Math.PI*2+.005 }));
  assert.equal(move(west,b,{}, {x:b.x+.1}),false);
  assert.equal(move(west,b,{}, {y:b.yaw+.01}),false);
});
