import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const T = await import('three');
const { repairHarborNormals } = await import('../js/dock/world.js');
const { createBattery } = await import('../js/dock/battery.js');

// Isolate the pure selector from the controller's browser-only imports.
const dock = readFileSync(new URL('../js/dock/index.js', import.meta.url), 'utf8');
const start = dock.indexOf('function nearestHarborPrompt(');
const select = new Function(dock.slice(start, dock.indexOf('\n}', start)+2)+'\nreturn nearestHarborPrompt;')();

test('live prompts retain distance, tie order, elevation, visibility and quest precedence', () => {
  const W = {x:0,y:1,z:0}, door = {x:1,z:0}, zip = {x:0,z:1};
  const a = {x:2,z:0,kind:'story_step'}, b = {x:2.5,z:0,kind:'story_step'};
  const grotto = {x:0,z:0,src:{id:'lagoon_grotto',y:3,yReach:1}};
  const foot = [a,b,grotto];
  assert.equal(select(W,[door],foot,[zip]), b);
  b.used=true;
  assert.equal(select(W,[door],foot,[zip]), a);
  a.src={hidden:()=>true};
  assert.equal(select(W,[door],foot,[zip]), door);
  W.y=2;
  assert.equal(select(W,[door],foot,[zip]), grotto);
  assert.equal(select(W,[],[{x:3,z:0},{x:2.5,z:2.5}]), null);
  const distant = Array.from({length:200}, (_,i)=>({x:i+4,z:-4}));
  let count=0;
  const hypot=Math.hypot;
  try {
    Math.hypot=(x,z)=>{count++;return hypot(x,z);};
    assert.equal(select(W,distant,[door]),door);
    assert.equal(count,1);
  } finally { Math.hypot=hypot; }
});

test('shared normals are repaired once, with interleaved data, NaNs and excluded materials handled', () => {
  const root=new T.Group(), mats={toon:{},sway:{}}, shore={};
  const add=(n,mat={})=>root.add(new T.Mesh(new T.BufferGeometry().setAttribute('normal',n),mat));
  const n=new T.Float32BufferAttribute([NaN,2,0, 0,0,0, .5,.5,0],3);
  const excluded=new T.Float32BufferAttribute([0,0,0],3);
  const raw=new T.InterleavedBuffer(new Float32Array([56,0,0,0,57,0,0,1]),4);
  const packed=new T.InterleavedBufferAttribute(raw,3,1);
  let reads=0;
  const getX=packed.getX;
  packed.getX=function(i){reads++;return getX.call(this,i);};
  add(n,mats.toon);add(n);add(excluded,shore);
  for(let i=0;i<64;i++)add(packed);
  repairHarborNormals(root,mats,shore);
  assert.equal(reads,2);
  assert.deepEqual([...n.array],[0,1,0,0,1,0,.5,.5,0]);
  assert.deepEqual([...raw.array],[56,0,1,0,57,0,0,1]);
  assert.equal(n.version,1);assert.equal(raw.version,1);assert.equal(excluded.version,0);
  repairHarborNormals(root,mats,shore);
  assert.equal(n.version,1);assert.equal(raw.version,1);
});

test('battery updates its own frame and samples a lighthouse once per active tick for all cannonballs', () => {
  const scene=new T.Scene(), parent=new T.Group(), footGroup=new T.Group(), tower=new T.Group();
  scene.add(parent);parent.add(footGroup);footGroup.add(tower);
  parent.position.x=10;footGroup.position.z=9;tower.position.x=300;
  let visits=0,samples=0;
  const child=new T.Group();child.updateMatrixWorld=()=>{visits++;};footGroup.add(child);
  const sample=tower.getWorldPosition;
  tower.getWorldPosition=function(v){samples++;return sample.call(this,v);};
  const guns=Array.from({length:4},(_,i)=>({i,sx:0,sz:0,cool:0}));
  const battery={guns,pose(){},update(){},muzzle(g,p,d){p.set(0,15,0);d.set(0,0,1);}};
  const world={foot:{battery,lighthouses:[tower]},footGroup,ground:()=>-12};
  const layout={footToHarbor:(x,z)=>[x+10,z+9],interact:[]};
  const b=createBattery({scene,world,layout,camera:new T.PerspectiveCamera()});
  assert.equal(visits,0);
  b.tick(.05);assert.equal(samples,0);
  for(const point of b.points)b.fire(point);
  assert.deepEqual(b.lastBall.toArray(),[10,15,9]);
  b.tick(.05);assert.equal(samples,1);assert.equal(b.balls,4);
  assert.ok(Math.abs(b.lastBall.z-15.1)<1e-6);
  tower.position.set(0,0,9);
  b.tick(.05);assert.equal(samples,2);assert.equal(b.balls,0);
  b.clear();
});

test('remote quest visibility and shard storage lookups are skipped without caching live prompts',()=>{
 const W={x:0,y:1,z:0};
 let reads=0,hidden=true;
 const scout={kind:'story_step',x:1,z:0,src:{hidden(){reads++;return hidden;}}};
 const ordinary={x:.1,z:0};
 const distant=Array.from({length:240},(_,i)=>({x:10+i,z:15,src:{hidden(){throw Error('out-of-range lookup');}}}));
 const losing={x:1.5,z:0,src:{hidden(){throw Error('cannot win');}}};
 assert.equal(select(W,[ordinary],distant.concat(scout,losing)),ordinary);
 assert.equal(reads,1);
 hidden=false;
 assert.equal(select(W,[ordinary],distant.concat(scout,losing)),scout);
 scout.x=20;
 assert.equal(select(W,[ordinary],distant.concat(scout,losing)),ordinary);
 assert.equal(reads,2);
});

test('shared formatter agrees with native calendar boundaries, including both DST shifts',async()=>{
 const {dayKey,DAY_TZ}=await import('../js/island/moneyMakers/config.js');
 const saved=Intl.DateTimeFormat;
 let constructed=0;
 Intl.DateTimeFormat=function(...a){constructed++;return new saved(...a);};
 try{
   const sample=['2026-03-08T04:59:59.999Z','2026-03-08T05:00:00Z','2026-03-08T07:00:00Z',
    '2026-11-01T03:59:59.999Z','2026-11-01T04:00:00Z','2026-11-01T06:00:00Z',
    '2026-12-31T23:59:59.999Z','2027-01-01T05:00:00Z'].map(Date.parse);
   for(const t of sample)assert.equal(dayKey(t),new saved('en-CA',{timeZone:DAY_TZ}).format(new Date(t)));
   assert.equal(constructed,1);
   assert.throws(()=>dayKey(NaN),RangeError);
 } finally {Intl.DateTimeFormat=saved;}
});

test('High split crown retains ordinary coast normal repair without touching unsplit base meshes',()=>{
  const mats={toon:new T.MeshToonMaterial(),sway:new T.MeshToonMaterial()},shore=new T.MeshToonMaterial();
  const root=new T.Group(), original=[0,0,0, .5,.5,0, NaN,0,0, 0,0,1];
  const mesh=(parent,name,mat)=>{const n=new T.Float32BufferAttribute(original,3),o=new T.Mesh(new T.BufferGeometry().setAttribute('normal',n),mat);o.name=name;parent.add(o);return{n,o};};
  const old=new T.Group();old.name='foot_coast';root.add(old);const baseline=mesh(old,'island_toon',mats.toon.clone());
  const split=new T.Group();split.name='foot_coast';root.add(split);const ordinary=mesh(split,'island_toon',mats.toon);const crown=mesh(split,'island_toon:crown_stair',mats.toon.clone());crown.o.userData.visualSection='crown_stair';
  const regular=mesh(split,'island_other',mats.toon),sway=mesh(split,'island_sway',mats.sway),terrain=mesh(split,'island_ground',shore);
  const low=new T.Group();low.name='foot_coast';root.add(low);const unsplit=mesh(low,'island_toon',mats.toon);
  const unrelated=new T.Group();unrelated.name='not_foot_coast';root.add(unrelated);const outside=mesh(unrelated,'island_toon',mats.toon);const marker=new T.Object3D();marker.userData.visualSection='crown_stair';unrelated.add(marker);
  repairHarborNormals(root,mats,shore);
  const repaired=[0,1,0,.5,.5,0,0,1,0,0,0,1];
  for(const x of [baseline,ordinary,crown]){assert.deepEqual([...x.n.array],repaired);assert.equal(x.n.version,1);}
  for(const x of [regular,sway,terrain,unsplit,outside]){assert.deepEqual([...x.n.array],original);assert.equal(x.n.version,0);}
  assert.equal(ordinary.o.material,mats.toon);
  repairHarborNormals(root,mats,shore);for(const x of [baseline,ordinary,crown])assert.equal(x.n.version,1);
});
