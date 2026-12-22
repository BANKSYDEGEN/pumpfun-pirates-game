import assert from 'node:assert/strict';
import test from 'node:test';
import { runShipSkinSwap } from '../js/shipCompile.js';

// Drive individual animation frames without relying on timers or GPU speed.
function harness() {
  const frames = [], events = [];
  let revision = 0;
  const jobs = new Map();
  const frame = () => new Promise(resolve => frames.push(resolve));
  const tick = async () => {
    for (const f of frames.splice(0)) f();
    await new Promise(resolve => setImmediate(resolve));
  };
  const scene = {}, camera = {};
  function swap(id, fail = false) {
    const token = ++revision, lamp = {isLight:true, visible:true};
    const map = {isCanvasTexture:true, image:{width:32,height:32}};
    const mesh = {
      id, visible:true, traverse(fn){fn(lamp);},
      traverseVisible(fn){fn({material:[{visible:true,map},{visible:true,map}]});}
    };
    return runShipSkinSwap({
      frame, scene, camera, budget:0, current:()=>revision===token,
      *build(work) {
        events.push(id+' build');
        work.mesh = mesh;
        try {
          yield;
          if (fail) throw Error('failed hull');
          return mesh;
        } finally { events.push(id+' end'); }
      },
      prepare(m) { assert.equal(m,mesh); events.push(id+' gear'); },
      renderer:{
        initTexture(tex){assert.equal(tex,map); events.push(id+' upload');},
        compileAsync(m,c,s) {
          assert.equal(c,camera); assert.equal(s,scene); assert.equal(m,mesh);
          assert.equal(lamp.visible,false);
          events.push(id+' compile');
          return new Promise(resolve=>jobs.set(id,resolve));
        }
      },
      commit(m) { assert.equal(m,mesh); assert.ok(lamp.visible); events.push(id+' display'); },
      dispose(m) { assert.equal(m,mesh); assert.ok(lamp.visible); events.push(id+' dispose'); },
    });
  }
  return {events, swap, tick, jobs, cancel:()=>++revision};
}
test('burst selections only construct the final skin and upload duplicate maps once', async()=>{
  const h=harness(), one=h.swap('a'), two=h.swap('b'), three=h.swap('c');
  assert.deepEqual(h.events,[]);
  for(let i=0;i<5;i++)await h.tick();
  assert.equal(await one,null);assert.equal(await two,null);
  assert.deepEqual(h.events,['c build','c end','c gear','c upload','c compile']);
  h.jobs.get('c')();
  await h.tick();
  assert.ok(!h.events.includes('c display'));
  await h.tick();
  assert.equal((await three).id,'c');
  assert.equal(h.events.at(-1),'c display');
  assert.ok(!h.events.includes('c dispose'));
});
test('a cancelled or failed build releases the detached hull only after iterator cleanup', async()=>{
  const h=harness(), a=h.swap('a');
  await h.tick();h.cancel();await h.tick();
  assert.equal(await a,null);
  assert.deepEqual(h.events,['a build','a end','a dispose']);
  const b=assert.rejects(h.swap('b',true),/failed hull/);
  await h.tick();await h.tick();await b;
  assert.deepEqual(h.events.slice(3),['b build','b end','b dispose']);
});
test('stale compilation cannot release its material early or replace a newer ship',async()=>{
  const h=harness(), a=h.swap('a');
  for(let i=0;i<5;i++)await h.tick();
  const b=h.swap('b');
  for(let i=0;i<5;i++)await h.tick();
  assert.equal(h.jobs.size,2);
  h.jobs.get('b')();await h.tick();await h.tick();await b;
  assert.equal(h.events.at(-1),'b display');
  assert.ok(!h.events.includes('a dispose'));
  h.jobs.get('a')();assert.equal(await a,null);
  assert.deepEqual(h.events.slice(-2),['b display','a dispose']);
  assert.ok(!h.events.includes('a display'));
});
test('an upgrade or respawn between compile and display wins',async()=>{
  const h=harness(),a=h.swap('a');
  for(let i=0;i<5;i++)await h.tick();
  h.jobs.get('a')();await h.tick();h.cancel();await h.tick();
  assert.equal(await a,null);
  assert.equal(h.events.at(-1),'a dispose');
  assert.ok(!h.events.includes('a display'));
});

test('live skin entry preserves current ship, deduplicates builds, and drops stale owner/palette',async()=>{
 const {readFileSync}=await import('node:fs');
 const src=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
 const main=src.slice(src.indexOf('function rebuildPlayerShip(levels)'),src.indexOf('// Let the shop request upgrades'));
 const run=new Function('fixture',`
  let player=fixture.player,shipDressRev=0;
  const location={search:''}, scene={},camera={},renderer={compileAsync(){}},PHONE_MQ={matches:true},console={warn:fixture.warn};
  const {shipOpts,skinBuildKey,compileSkinSteps,disposeShip,runShipSkinSwap,buildPlayerShip,dressPlayerShip,clearStandardShipPaint,applyShipGear,applyMyShipPaint,getLocalGear}=fixture;
  const swapPlayerShip=m=>(player.mesh=m);
  ${main}
  return {rebuildPlayerShipSkin,rebuildPlayerShip,replacePlayer:()=>{player={mesh:{userData:{key:'new-owner'}}};return player},retint:()=>shipDressRev++};
 `);
 const callbacks=[],disposed=[],events=[];
 const player={mesh:{userData:{key:'classic'}}};let selected='silver';
 const game=run({
  player,shipOpts:()=>({skin:selected}),skinBuildKey:(_,o)=>o.skin,disposeShip:m=>disposed.push(m),
  compileSkinSteps:()=>null,runShipSkinSwap:(opts)=>{callbacks.push(opts);return Promise.resolve(null);},
  buildPlayerShip:()=>({}),dressPlayerShip:()=>events.push('dress'),
  clearStandardShipPaint:()=>events.push('clear'),applyShipGear:()=>events.push('gear'),
  applyMyShipPaint:()=>events.push('paint'),getLocalGear:()=>({}),warn:()=>assert.fail('unexpected error'),
 });
 const first=player.mesh;
 assert.equal(game.rebuildPlayerShipSkin({}),first);
 assert.equal(game.rebuildPlayerShipSkin({}),first);
 assert.equal(callbacks.length,1);
 assert.equal(callbacks[0].budget,2.5);
 assert.ok(callbacks[0].current());
 selected='classic';assert.equal(game.rebuildPlayerShipSkin({}),first);
 assert.equal(callbacks[0].current(),false,'back selection cancels detached work');
 selected='gold'; game.rebuildPlayerShipSkin({});assert.ok(callbacks[1].current());
 callbacks[1].prepare({});game.retint();
 const gold={userData:{key:'gold'}};callbacks[1].commit(gold);
 assert.equal(player.mesh,gold);assert.deepEqual(events,['dress','clear','gear','paint']);
 selected='sapphire';game.rebuildPlayerShipSkin({});assert.ok(callbacks[2].current());
 game.replacePlayer();assert.equal(callbacks[2].current(),false,'new owner cannot get an old hull');
 assert.deepEqual(disposed,[]);
});
