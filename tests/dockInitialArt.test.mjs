import './helpers/threeRegister.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import { fakeDom } from './helpers/fakeDom.mjs';
const {doc} = fakeDom();
const create = doc.createElement;
doc.createElement = tag => {
  const el = create(tag);
  if (tag === 'canvas') el.getContext = () => new Proxy({}, { get: (_,k) =>
    k === 'getImageData' ? (_,__,w,h) => ({ data:new Uint8ClampedArray(w*h*4) }) :
    k === 'createLinearGradient' ? () => ({addColorStop(){}}) : () => {} });
  return el;
};
const T = await import('three');
const { PirateGLB } = await import('../js/pirateGLB.js');
const { createFollowers } = await import('../js/onfoot/followers.js');
const { createCanoe, makeCanoeMesh } = await import('../js/dock/canoe.js');

function followerScene(t, low, extra = {}) {
  let requested = 0;
  const walker = {w:{x:12,y:6,z:2,yaw:0,jumps:0}};
  const scene = new T.Scene();
  const world = {ground:()=>6,blocked:()=>false};
  const old = PirateGLB.create;
  PirateGLB.create = () => { requested++; return new Promise(()=>{}); };
  t.after(()=>{ PirateGLB.create = old; });
  const team = createFollowers({scene,world,walker,low,stageLocal:true,...extra});
  return {scene,walker,team,requests:()=>requested};
}
for (const low of [true,false]) {
  test('no walking crew cloned before mooring, one addition every other tick on '+(low?'low':'high'), t=>{
    const {team,requests,scene,walker} = followerScene(t,low);
    const n = low ? 2 : 3;
    assert.equal(requests(),0);
    assert.equal(scene.getObjectByName('pirate'),undefined);
    for (let i=1; i<=8; i++) {
      team.prepareNext();
      assert.equal(requests(),Math.min(n,Math.ceil(i/2)));
      assert.ok(team.list.every(c=>!c.p.object.visible));
    }
    team.enter();
    assert.equal(team.list.length,n);
    assert.ok(team.list.every(c=>c.p.object.visible&&c.x===walker.w.x));
    team.exit(); team.enter();
    assert.equal(requests(),n);
    team.dispose(); team.prepareNext();
    assert.equal(requests(),n);
    assert.equal(scene.getObjectByName('pirate'),undefined);
  });
}

test('a captain stepping ashore immediately gets subsequent crew at the current position',t=>{
  const {team,walker,requests}=followerScene(t,true);
  team.enter();
  team.prepareNext();
  assert.equal(requests(),1);
  walker.w.x=44;
  team.prepareNext();team.prepareNext();
  assert.equal(team.list[1].x,44);
  assert.equal(team.list[1].y,6);
  assert.ok(team.list[1].p.object.visible);
  team.dispose();
});

test('disposing during staging cancels remaining clones', t=>{
  const {team,requests}=followerScene(t,false);
  team.prepareNext();
  team.dispose();
  for(let i=0;i<8;i++)team.prepareNext();
  assert.equal(requests(),1);
});

test('remote callers still receive their normal crew immediately',t=>{
  const {team,requests}=followerScene(t,false,{count:2,gearOf:()=>({})});
  assert.equal(requests(),2);
  team.prepareNext();
  assert.equal(requests(),2);
  team.dispose();
});

function boat() {
  const scene = new T.Scene(), walker={w:{}};
  const layout={FM:{H:()=>-6},harborToFoot:(x,z)=>[x,z]};
  return createCanoe({scene,walker,layout,world:{ground:()=>-6},pirate:{object:new T.Group()}});
}
function signature(root) {
  const out=[];
  root.traverse(o=>{
    if (o.isMesh) out.push([o.name,o.material.name,o.geometry.attributes.position.count,o.geometry.index?.count,o.geometry.attributes.uv?.count]);
  });
  return out;
}

test('hidden canoe keeps an empty root at the dock, offshore anchor progressively prepares the same complete boat',()=>{
  const c=boat(), root=c.mesh;
  const s={alive:true,anchor:true,_safe:true};
  for(let i=0;i<10;i++)c.tick(.016,{s});
  assert.deepEqual(signature(root),[]);
  assert.equal(c.hullCap(),null);
  s._safe=false;
  c.tick(.016,{s});
  assert.equal(root.children.length,0);
  for(let i=0;i<10;i++)c.tick(.016,{s});
  assert.equal(c.mesh,root);
  assert.equal(root.visible,false);
  assert.deepEqual(signature(root),signature(makeCanoeMesh()));
});

test('tutorial jumps can interrupt preparation and reveal the complete boat exactly once',()=>{
  const c=boat();
  c.tick(.016,{s:{alive:true,anchor:true,_safe:false}});
  c.tutPlace(10,-24,0);
  const expected=signature(makeCanoeMesh());
  assert.equal(c.mesh.visible,true);
  assert.deepEqual(signature(c.mesh),expected);
  c.tutPlace(20,-24,0);
  assert.deepEqual(signature(c.mesh),expected);
  assert.ok(c.mesh.getObjectByName('padR')&&c.mesh.getObjectByName('padL'));
});

test('desktop plaza requests overlap terrain, with existing serial, mobile and bandwidth limits',async()=>{
  const {readFileSync}=await import('node:fs');
  const {runInNewContext}=await import('node:vm');
  const dock=readFileSync(new URL('../js/dock/index.js',import.meta.url),'utf8');
  const warm=dock.slice(dock.indexOf('  const appleTouch ='),dock.indexOf('  const pirate0 ='));
  assert.ok(dock.indexOf('plazaShopsReady(LOW, renderer)')<dock.indexOf('await coastLayout()'));
  function run({ua='', mobile=false, net={}, search='', memory=8, console=false}={}) {
    const calls=[],load=name=>(low,renderer)=>{calls.push(name);return Promise.resolve();};
    runInNewContext(warm,{navigator:{userAgent:ua,deviceMemory:memory,connection:net},
      location:{search},URLSearchParams,mobileDev:mobile,LOW:mobile,CONSOLE:console,renderer:{},
      loadTownKit:load('town'),loadNatureKit:load('nature'),plazaShopsReady:load('plaza')});
    return calls;
  }
  assert.deepEqual(run(),['town','nature','plaza']);
  assert.deepEqual(run({search:'?nature=0'}),['town','plaza']);
  assert.deepEqual(run({search:'?parworld=0'}),[]);
  assert.deepEqual(run({ua:'iPhone',mobile:true}),[]);
  for(const opts of [{mobile:true},{memory:2},{console:true},{net:{saveData:true}},{net:{effectiveType:'3g'}}]) {
    assert.deepEqual(run(opts),['town','nature']);
  }
});

test('one admission shares a coast survey, subsequent worlds get fresh mutable data', async () => {
  const {prepareDockLayout, coastLayout} = await import('../js/dock/layout.js');
  const pending = prepareDockLayout();
  assert.equal(prepareDockLayout(), pending);
  const layout = await pending;
  assert.equal(coastLayout(), pending);
  const next = await coastLayout();
  for (const key of ['interact', 'berths', 'shipCircles', 'decks']) {
    assert.notEqual(next[key], layout[key]);
    assert.deepEqual(next[key], layout[key]);
  }

  // Compare the optimized coast survey against the original in world space.
  const height = (x,z) => layout.FM.H(...layout.harborToFoot(x,z));
  const land = (x,z) => height(x,z) > -0.8;
  const expected = [];
  for (let x=-480; x<=560; x+=8) for (let z=-480; z<=480; z+=8) {
    if (Math.hypot(x,z)>560 || !land(x,z)) continue;
    if (land(x+8,z) && land(x-8,z) && land(x,z+8) && land(x,z-8)) continue;
    expected.push({x,z,r:8*.78,h:Math.max(4,height(x,z)+6)});
  }
  assert.ok(expected.length);
  assert.deepEqual(layout.shipCircles.filter(c=>c.r===8*.78 && !c.pier),expected);
});

test('dock atlas reuses title art and standalone worlds keep the image and font load', async () => {
  const { readFileSync } = await import('node:fs');
  const { runInNewContext } = await import('node:vm');
  const world = readFileSync(new URL('../js/dock/world.js',import.meta.url),'utf8');
  const art = world.slice(world.indexOf('  const skullP ='),world.indexOf('  const atlas = makeAtlas(skull);'));
  const requests = [];
  const load = skullImg => runInNewContext(`(async()=>{${art} return skull;})()`, {
    skullImg, PAR:false,
    Image:class { set src(path) { requests.push(path); this.onload(); } },
    document:{fonts:{load(font){ requests.push(font); }}}
  });
  const ready = {};
  assert.equal(await load(ready), ready);
  assert.deepEqual(requests, []);
  assert.ok(await load(null));
  assert.deepEqual(requests, ['assets/skull_transparent.png','40px "Just Another Hand"']);
});
