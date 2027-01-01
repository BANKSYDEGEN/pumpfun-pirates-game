// Replay the coast challenges without a renderer, network or account.
import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
import {
  par, solved, rotate, nextMove, makeWinch, makeSignal, createLog, voyage, seals
} from '../js/island/areas/coastTrials.js';
globalThis.location=new URL('http://localhost/?coast=1');

test('every winch position has a shortest hint sequence that reaches all three stops',()=>{
  // Enumerate how many forward turns were applied at each handle. For each
  // position, turning backward is cheaper when a handle has passed half way.
  const shortest=new Map();
  const distance=n=>Math.min(n,8-n);
  for(let a=0;a<8;a++)for(let b=0;b<8;b++)for(let c=0;c<8;c++){
    const state=[(a+2*c)%8,(b-a+8)%8,(c-b+8)%8];
    const cost=distance(a)+distance(b)+distance(c);
    shortest.set(state.join(),Math.min(cost,shortest.get(state.join())??Infinity));
  }
  assert.equal(shortest.size,512);
  for(const [key,cost] of shortest){
    let state=key.split(',').map(Number);
    assert.equal(par(state),cost,key);
    for(let left=cost;left>0;left--){
      const step=nextMove(state);
      assert.ok(step&&[0,1,2].includes(step[0])&&[-1,1].includes(step[1]),key);
      const next=rotate(state,...step);
      assert.equal(par(next),left-1,key);
      assert.deepEqual(rotate(next,step[0],-step[1]),state);
      state=next;
    }
    assert.ok(solved(state));
    assert.deepEqual(state,[0,0,0]);
    assert.equal(nextMove(state),null);
  }
});

test('a playable winch accepts undo, reset and hints, protects solved states and bounds retries',()=>{
  for(const source of [()=>0,()=>.999,()=>.125,()=>.375]){
    let draws=0;
    const game=makeWinch(()=>{assert.ok(++draws<=90);return source();});
    const first=game.dials;
    assert.ok(game.goal>=4&&game.goal<=7);
    assert.equal(game.goal,par(first));
    game.dials.fill(0);
    assert.deepEqual(game.dials,first);
    for(const move of [[-1,1],[3,-1],[.2,1],[0,0],[1,2]])assert.equal(game.turn(...move),false);
    assert.equal(game.count,0);
    assert.ok(game.turn(2,-1));
    assert.equal(game.count,1);
    game.undo();game.undo();
    assert.deepEqual(game.dials,first);
    assert.ok(game.turn(1,1));game.reset();
    assert.equal(game.count,0);
    assert.deepEqual(game.dials,first);
    for(let i=0;i<game.goal;i++){
      assert.equal(game.done,false);
      assert.ok(game.turn(...nextMove(game.dials)));
    }
    assert.equal(game.count,game.goal);
    assert.ok(game.done);
    game.undo();
    assert.equal(game.turn(0,-1),false);
    assert.ok(game.done);
    game.reset();
    assert.deepEqual(game.dials,first);
    assert.equal(game.count,0);
  }
});

test('a missed signal resets the attempt, preserves its sequence and permits a full retry',()=>{
  const g=makeSignal(()=>0);
  assert.equal(g.stage,'ready');
  g.listen();
  assert.equal(g.press(0),false);
  const seq=g.play();
  assert.equal(g.stage,'watch');
  assert.equal(g.press(seq[0]),false);
  g.listen();
  for(const k of [-1,4,.5,NaN,'1'])assert.equal(g.press(k),false);
  assert.equal(g.mistakes,0);
  assert.ok(g.press(seq[0]));
  assert.equal(g.hits,1);
  assert.equal(g.press((seq[1]+1)%4),false);
  assert.equal(g.stage,'retry');
  assert.equal(g.hits,0);
  assert.equal(g.mistakes,1);
  assert.equal(g.press(seq[0]),false);
  assert.deepEqual(g.play(),seq);
  g.listen();
  for(const k of seq)assert.ok(g.press(k));
  assert.equal(g.round,2);
  assert.equal(g.stage,'next');
  assert.equal(g.mistakes,1);
});

test('three rounds extend one pattern from three lamps to five and finish only once',()=>{
  for(const value of [0,.26,.57,.999]){
    const g=makeSignal(()=>value);
    let prev=[];
    for(let round=1;round<=3;round++){
      assert.equal(g.round,round);
      const seq=g.play();
      assert.equal(seq.length,round+2);
      assert.deepEqual(seq.slice(0,prev.length),prev);
      assert.ok(seq.every((k,i)=>k>=0&&k<=3&&k!==seq[i-1]));
      prev=seq.slice();
      seq.fill(-1);
      assert.deepEqual(g.play(),prev);
      g.listen();
      for(const k of prev)assert.ok(g.press(k));
      assert.equal(g.stage,round===3?'done':'next');
      assert.equal(g.press(0),false);
    }
    assert.deepEqual(g.play(),[]);
    g.listen();
    assert.equal(g.stage,'done');
    assert.equal(g.mistakes,0);
  }
});

function memory(){
  const data=new Map();
  let writes=0;
  return {
    getItem:k=>data.get(k)??null,
    setItem(k,v){data.set(k,v);writes++;},
    get writes(){return writes;}
  };
}

test('local stamps deduplicate across sessions and better unaided scores replace slower ones',()=>{
  const storage=memory(),log=createLog(storage,'mariner');
  assert.equal(new Set(seals).size,seals.length);
  assert.equal(log.stamp('unknown',1),false);
  for(const id of seals){
    assert.equal(log.stamp(id),true);
    assert.equal(log.best(id),null);
    assert.equal(log.stamp(id),false);
  }
  assert.equal(storage.writes,seals.length);
  assert.equal(log.size,seals.length);
  const key='bell_bone';
  assert.equal(log.stamp(key,11),false);
  assert.equal(log.stamp(key,7),false);
  for(const n of [7,8,-1,NaN,Infinity])assert.equal(log.stamp(key,n),false);
  assert.equal(storage.writes,seals.length+2);
  const loaded=createLog(storage,'mariner');
  assert.equal(loaded.best(key),7);
  assert.equal(loaded.size,seals.length);
  assert.ok(seals.every(loaded.has));
  assert.equal(createLog(storage,'other').size,0);
});

test('storage errors and malformed saves still permit local play, independent of profile',()=>{
  const blocked=()=>{throw Error('Storage disabled');};
  for(const backend of [null,{getItem:blocked,setItem:blocked},{getItem:()=>'{',setItem:blocked}]){
    const log=createLog(backend);
    assert.equal(log.size,0);
    assert.ok(log.stamp('cape_ember',0));
    assert.equal(log.stamp('cape_ember',3),false);
    assert.equal(log.best('cape_ember'),0);
    assert.equal(log.size,1);
  }
  const dirty=createLog({getItem:()=>JSON.stringify({done:['bad','cape_ember','cape_ember'],best:{cape_ember:-1,bell_bone:'32'}})});
  assert.equal(dirty.size,1);
  assert.equal(dirty.has('bad'),false);
  assert.equal(dirty.best('cape_ember'),null);
  assert.equal(dirty.best('bell_bone'),null);
  const descriptor=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
  try{
    Object.defineProperty(globalThis,'localStorage',{configurable:true,get:blocked});
    assert.ok(voyage('blocked-A').stamp(seals[0]));
    assert.ok(voyage('blocked-A').has(seals[0]));
    assert.equal(voyage('blocked-B').size,0);
  }finally{
    if(descriptor)Object.defineProperty(globalThis,'localStorage',descriptor);
    else delete globalThis.localStorage;
  }
});

test('coast areas stream progressively, reuse the distant model and release both scene roots',async()=>{
  const T=await import('three');
  const {coastAreas}=await import('../js/island/areas/southCoast.js');
  const {SOUTH_LIST,STATIONS,EMBER}=await import('../js/island/areas/southSites.js');
  const {capeLamps}=await import('../js/island/areas/capeEmber.js');
  assert.deepEqual(new Set(seals),new Set(SOUTH_LIST.map(s=>s.id)));
  for(const s of STATIONS){
    const a=coastAreas.find(area=>area.id===s.id);
    assert.ok(a,s.name);
    const scene=new T.Group(),far=a.buildFar();
    scene.add(far);
    const it=a.buildSteps({H:()=>s.y,low:true,farPreview:far});
    let step=it.next();
    assert.equal(step.done,false);
    for(let i=0;i<4096&&!step.done;i++)step=it.next();
    assert.ok(step.done,s.name);
    const model=step.value;
    assert.strictEqual(model.far,far);
    scene.add(model.near);
    for(const obj of [model.near,far]){
      assert.deepEqual(obj.position.toArray(),[s.x,s.y,s.z]);
      assert.ok(obj.children.length);
    }
    model.tick(1.75,new T.Vector3(s.x,s.y+1.5,s.z+3));
    if(s===EMBER){
      assert.ok(model.keeper);
      assert.ok(model.smith.near.parent===model.near);
      assert.ok(model.near.getObjectByName('coal_fire'));
      assert.ok(capeLamps.every(([x])=>x>6.55));
      const lamp=model.near.children.find(o=>o.geometry?.type==='SphereGeometry');
      assert.ok(lamp);
      for(const [i,coords] of capeLamps.entries()){
        model.lamp.flash(i);
        assert.ok(lamp.visible);
        assert.deepEqual(lamp.position.toArray(),coords.slice(0,3));
      }
      model.lamp.flash(-1);assert.equal(lamp.visible,false);
    }
    model.onDispose();
    assert.equal(scene.children.length,0);
  }
});

test('each offshore light stamps its own gallery once, including after streaming back in',async()=>{
  const {coastAreas}=await import('../js/island/areas/southCoast.js');
  const {COAST_LIGHTS,southLight}=await import('../js/island/areas/southSites.js');
  const who='coast-test-lightkeeper',log=voyage(who),messages=[];
  for(const id of seals)if(!COAST_LIGHTS.some(s=>s.id===id))log.stamp(id);
  const ctx={H:x=>x>500?7:3,low:true};
  for(const s of COAST_LIGHTS){
    const a=coastAreas.find(area=>area.id===s.id);
    const base=southLight(ctx.H,s).y,top=base+17.06;
    const me={grounded:true,y:base},api={me:()=>me,findReceiptIdentity:()=>who,toast:text=>messages.push(text)};
    const p=[s.x+2,s.z],before=messages.length;
    const b=a.build(ctx);
    a.onPlayer(p,0,api,b);
    me.y=top;me.grounded=false;a.onPlayer(p,1,api,b);
    me.grounded=true;a.onPlayer([s.x,s.z],2,api,b);
    assert.equal(log.has(s.id),false);
    a.onPlayer(p,3,api,b);a.onPlayer(p,4,api,b);
    assert.ok(log.has(s.id));
    b.onDispose();
    const revisit=a.build(ctx);
    a.onPlayer(p,5,api,revisit);revisit.onDispose();
    assert.equal(messages.length,before+1);
    assert.ok(messages.at(-1).includes(log.size+'/'+seals.length));
  }
  assert.equal(log.size,seals.length);
  assert.match(messages.at(-1),/CIRCUIT COMPLETE/);
});

test('all coastal area modules appear once in the harbor preload and offline shell',async ()=>{
  const {readFileSync}=await import('node:fs');
  const preload=readFileSync(new URL('../js/preloadList.js',import.meta.url),'utf8');
  const shell=readFileSync(new URL('../sw.js',import.meta.url),'utf8').split('const RELEASE_INTEGRITY = ')[0];
  for(const name of ['capeEmber','coastPanel','coastTrials','salvageQuay','southCoast','southSites','thornwatch']){
    const path='js/island/areas/'+name+'.js';
    for(const s of [preload,shell])assert.equal(s.split(path).length,2,path);
  }
});

test('Silas is a named, animated keeper who faces the visitor and hails once per approach',async()=>{
  const {coastAreas,keeperStyle}=await import('../js/island/areas/southCoast.js');
  const {EMBER,WATCH}=await import('../js/island/areas/southSites.js');
  const a=coastAreas.find(a=>a.id===EMBER.id);
  const model=a.build({low:true,H:()=>EMBER.y});
  const k=model.keeper,me={grounded:true,fishAllowed:true,y:EMBER.y},api={me:()=>me};
  assert.deepEqual(k.near.userData.npc,{id:'silas_wick',name:'Silas Wick',role:'Signal keeper'});
  assert.ok(k.near.userData.live);
  assert.equal(k.near.parent,model.near);
  assert.deepEqual(k.near.position.toArray(),[WATCH.x,.064,WATCH.z]);
  assert.equal(keeperStyle.gear.hat,'tricorn');
  const talk=k.talk.bind(k);let calls=0;
  k.talk=t=>{calls++;talk(t);};
  const visit=(x,z,t)=>{
    const pos=[EMBER.x+x,EMBER.z+z];
    a.onPlayer(pos,t,api,model);model.tick(t,{x:pos[0],z:pos[1]});
  };
  visit(5,0,0);me.grounded=false;visit(WATCH.x+1.8,0,1);assert.equal(calls,0);
  me.grounded=true;visit(WATCH.x+1.8,0,2);visit(WATCH.x+1.8,0,3);
  assert.ok(k.near.rotation.y<Math.PI/2);assert.equal(calls,1);
  visit(0,0,4);visit(WATCH.x+1.8,-4,5);visit(WATCH.x+1.8,-4,6);
  assert.ok(k.near.rotation.y>Math.PI/2);assert.equal(calls,2);
  model.onDispose();assert.equal(k.near.parent,null);
});
