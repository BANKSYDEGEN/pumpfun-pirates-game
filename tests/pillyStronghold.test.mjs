import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';

globalThis.location=new URL("https://offline.invalid/?coast=1");
const T=await import('three'), F=await import('../js/island/foot.js');
const {pillyStronghold:fort,strongholdHit}=await import('../js/island/areas/pillyStronghold.js');
const {pointInPoly}=await import('../js/island/safeZones.js');
const {createEnemies}=await import('../js/island/moneyMakers/enemies.js');
const {createPillyPatrol,patrolLane}=await import('../js/dock/pillyPatrol.js');
const {STRONGHOLD_SITES:sites,ALL_PATROL_SITES}=await import('../js/dock/pillySites.js');
const {createPatrolRewards}=await import('../js/dock/pillyRewards.js');
const {rollIds,spotById,validIds}=await import('../js/island/digSpots.js');
const {describeTreasure}=await import('../js/dock/treasure.js');
const atlas=new Proxy({},{get:()=>[0,0,1,1]});
F.buildStreet(atlas,true,[]);F.buildInland(atlas,true,[]);F.buildCoast(atlas,true,[],false);
const open=(x,z)=>F.waterAt(x,z)==null&&!F.hitCollider(x,z,.65)&&F.areaDeckAt(x,z)==null&&!pointInPoly(x,z);
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('all three camps have four walkable, stable, non-safe lanes',()=>{
  assert.deepEqual(ALL_PATROL_SITES.flatMap(s=>s.stops.map((_,i)=>s.firstId+i)),Array.from({length:52},(_,i)=>i));
  assert.equal(sites.length,3);
  for(const s of sites)for(const q of s.stops){
    const legs=patrolLane(s.home,q,s.leash);
    for(let i=0;i<legs.length;i++)for(let j=0;j<=12;j++){
      const [x,z]=legs[i].map((a,k)=>a+(legs[(i+1)%4][k]-a)*j/12);
      assert.ok(open(x,z),[s.label,x,z]);assert.ok(Math.abs(F.H(x,z)-6.5)<.03);
    }
  }
});
test('four approaches connect to the dig and keep the seven other Pilly Island sites accessible',()=>{
  const todo=[[-452,596]],seen=new Set(['-452,596']);
  for(let i=0;i<todo.length;i++){
    const [x,z]=todo[i];
    for(const [u,v] of [[x-1,z],[x+1,z],[x,z-1],[x,z+1]]){
      if(u< -570||u> -220||v<490||v>684||seen.has(u+','+v)||!open(u,v)||Math.abs(F.H(u,v)-F.H(x,z))>.62)continue;
      todo.push([u,v]);seen.add(u+','+v);
    }
  }
  for(const p of [[-452,546],[-452,642],[-532,596],[-373,596],[-452,564],[-452,628],[-517,596],[-387,596]])assert.ok(seen.has(p.join(',')),p);
  for(const i of [16,17,21,22,25,26,27,28]){
    const {x,z}=spotById('dig'+i);assert.ok(seen.has(x+','+z),'dig'+i);
  }
  assert.ok(open(-452,596));
  assert.ok(F.FOOT_POIS.some(p=>p.id==='pilly_stronghold'&&p.x===-452&&p.z===596));
  assert.ok(F.FOOT_POIS.some(p=>p.id==='dig28'&&p.x===-452&&p.z===596));
});
test('walls, towers and cargo block shots, north gate and dig are open',()=>{
  for(const x of [-495,-458,-390]){
    assert.ok(strongholdHit([x,7.8,550],[0,0,1],.1,33)>0,x);
    // Sample the actual seaward skin. The previous z=564 sample is now
    // on the walkable gallery floor, inside the curtain and corner room.
    assert.equal(F.hitCollider(x,x===-390?560.48:562.36,.45),true,x);
    assert.equal(F.hitCollider(x,564,.45),false,x);
  }
  assert.equal(strongholdHit([-452,7.8,550],[0,0,1],.1,48),null);
  assert.ok(strongholdHit([-452,12,550],[0,0,1],.1,48)>0);
  assert.ok(strongholdHit([-474,7.8,596],[0,0,1],.1,25)>0);
  assert.equal(strongholdHit([-452,7.8,596],[0,0,-1],.2,50),null);
});
for(const low of [true,false]){
  test('all 12 logical garrison slots stream within device budgets and clear offshore, low='+low,async()=>{
    const saved={document:globalThis.document,fetch:globalThis.fetch,ProgressEvent:globalThis.ProgressEvent};
    globalThis.document={baseURI:'https://offline.invalid/',createElement:()=>({getContext:()=>({clearRect(){},fillRect(){}})})};
    globalThis.ProgressEvent??=class extends Event{constructor(name,props){super(name);Object.assign(this,props)}};
    globalThis.fetch=async req=>{
      assert.equal(req.url??String(req),'https://offline.invalid/assets/pirates/items/v7/pet_pilly.glb');
      const bytes=readFileSync(new URL('../assets/pirates/items/v7/pet_pilly.glb',import.meta.url));
      return new Response(bytes,{headers:{'content-length':String(bytes.length)}});
    };
    try{
      const p={x:-452,z:561,y:6.5,alive:true},cores=[];
      const patrol=createPillyPatrol({world:{root:new T.Group(),ground:F.H,water:F.waterAt,deckAt:F.areaDeckAt,blocked:(x,z)=>F.hitCollider(x,z,.45),rayTrees:strongholdHit},
        layout:{footToHarbor:(x,z)=>[x,z],harborToFoot:(x,z)=>[x,z]},actor:()=>p,low,hurt:()=>{},
        enemies:ctx=>{const c=createEnemies(ctx);cores.push(c);return c;}});
      const active=()=>cores.flatMap(c=>c.list);
      const seen=new Set(),cap=low?4:8;
      for(const px of [-496,-452,-408]){
        p.x=px;p.z=561;p.y=F.H(p.x,p.z);
        for(let j=0;j<130;j++){patrol.tick(.05,true);assert.ok(active().length<=cap);for(const e of active())seen.add(e.spawnId);}
        for(let i=0;i<200&&active().some(e=>e.pilly?.pending);i++)await new Promise(r=>setTimeout(r,10));
        assert.equal(active().filter(e=>e.pilly?.root?.parent===e.o).length,active().length);
      }
      assert.deepEqual([...seen].sort((a,b)=>a-b),Array.from({length:12},(_,i)=>40+i));
      p.x=-452;p.z=596;p.y=F.H(p.x,p.z);
      for(let j=0;j<108;j++)patrol.tick(.05,true);
      assert.ok(active().some(e=>e.alertUntil>0),'treasury guards aggro on sight');
      assert.ok(active().length<=cap);
      p.z=420;patrol.tick(.05,true);assert.equal(active().length,0);
    }finally{Object.assign(globalThis,saved);}
  });
  test('streamed fort and far silhouette have finite geometry, low='+low,()=>{
    const it=fort.buildSteps({low});let stage;do{stage=it.next();}while(!stage.done);
    const b=stage.value;
    assert.ok(b.near.userData.signs.includes('TREASURY'));
    for(const g of [b.near,b.far]){
      assert.deepEqual(g.position.toArray(),[-452,6.5,596]);
      assert.ok(g.children.length<=4);
      assert.ok(g.children[0].geometry.attributes.position.array.every(Number.isFinite));
    }
    assert.ok(b.near.children[0].geometry.attributes.position.count>b.far.children[0].geometry.attributes.position.count);
    b.onDispose();
  });
}
test('only earned charts point to dig28, with an exact gate bearing and an active server ID',()=>{
  assert.equal(rollIds().includes('dig28'),false);assert.ok(validIds().includes('dig28'));
  const d=describeTreasure({spot:'dig28',source:'stronghold',tier:'legendary'},spotById('dig28'));
  assert.ok(d.clue.includes('32 m S of the north gate'));assert.match(d.source,/Pilly Island/);
  const sql=read('supabase/migrations/20261223091000_bell_bone_stronghold.sql');
  assert.ok(sql.includes(sites.map(s=>'['+s.home+']').join(',')));
  assert.ok(sql.includes("if hp_left=0 and p_spawn>=40")&&sql.includes("interval '5 minutes'"));
  assert.ok(sql.includes('progress>=4')&&sql.includes('before insert on public.pvp_maps'));
});
test('a confirmed chart refreshes the manifest once, including on a retry',async()=>{
  const seen=[],msg=[];
  const r=createPatrolRewards({call:async()=>({ok:true,dead:true,hp:0,delta:50,fort_chart:'legendary'}),onChart:t=>seen.push(t),notify:t=>msg.push(t)});
  const e={encounter:'garrison'};
  await r.hit(e,{spawn:45});await r.hit(e,{spawn:45});
  assert.deepEqual(seen,['legendary']);assert.match(msg[0],/LEGENDARY TREASURY MAP/);
});
test('actual Edge chest routine adds one tier bonus, stacks duplicates and keeps holder multipliers',async()=>{
  // Avoid importing network-only Deno wallet dependencies from the shop library.
  const js=stripTypeScriptTypes(read('supabase/functions/pvp/chest.ts'))
    .replace(/import\s*\{\s*SHOP_ITEMS,\s*GEAR_SLOTS\s*\}\s*from\s*"\.\/lib.ts";/,'const SHOP_ITEMS={},GEAR_SLOTS={};')
    .replace('"./invCatalog.ts"',JSON.stringify(new URL('../supabase/functions/pvp/invCatalog.ts',import.meta.url).href));
  const {chestItems}=await import('data:text/javascript;base64,'+Buffer.from(js).toString('base64'));
  for(const holder of [false,true])for(const tier of ['common','rare','legendary'])for(let i=0;i<40;i++){
    const base=chestItems('map'+i,tier,holder,true,true,true);
    const fort=chestItems('map'+i,tier,holder,true,true,true,true);
    const want=new Map(base.map(({item,qty})=>[item,qty]));
    if(tier!=='common'){
      const key=tier==='rare'?'val:diamond':'val:crown_jewel';
      want.set(key,(want.get(key)||0)+(holder?2:1));
    }
    assert.deepEqual(new Map(fort.map(({item,qty})=>[item,qty])),want);
  }
});

const fortDecks=()=>F.AREA_DECKS.filter(d=>d.id?.startsWith('pilly_fort_'));
const court=6.5, rampart=court+7.2;
function sampleWalk(points,feet,condition){
  let prev=null;
  try{
    for(const [x,z] of points){
      F.setLayer(feet);
      const u=x-452,v=z+596,contact={y:null};
      const y=F.areaDeckAt(u,v,contact)??F.H(u,v);
      assert.ok(!F.hitCollider(u,v,.45,prev?.[0],prev?.[1]),'collision at '+[x,z,feet]);
      assert.ok(Math.abs(feet-y)<.26,'unexpected floor change at '+[x,z,feet,y]);
      condition(y,x,z,contact);feet=y;prev=[u,v];
    }
    return feet;
  }finally{F.setLayer(null);}
}
test('four stairways meet the wall in both directions, across all 32 treads',()=>{
  const flights=fortDecks().filter(d=>d.exactContact);
  assert.equal(flights.length,4);
  for(const d of flights){
    const b=Math.sign(d.z-596);
    for(const offset of [-1.88,0,1.88]){
      const path=Array.from({length:183},(_,i)=>[d.x+452+offset,b*(12.8+i*.1)]);
      const tops=new Set();
      const check=(y,x,z,c)=>{if(c.y!==null)tops.add(c.y.toFixed(3));};
      assert.equal(sampleWalk(path,court,check),rampart);
      assert.equal(tops.size,32);
      assert.equal(sampleWalk(path.reverse(),rampart,check),court);
    }
  }
});
test('walk the complete circuit in either direction above four open ground routes',()=>{
  const points=[];
  for(const a of [-1,1]){
    for(let i=0;i<630;i++)points.push([a*(63-i/5),a*30.25]);
    for(let i=0;i<303;i++)points.push([-a*63,a*(30.25-i/5)]);
  }
  for(const route of [points,[...points].reverse()]){
    sampleWalk(route,rampart,(y,x,z)=>assert.equal(y,rampart,'drop at '+[x,z]));
  }
  for(const b of [-1,1])for(const offset of [-2,0,2]){
    for(const route of [
      Array.from({length:71},(_,i)=>[offset,b*(38-i*.2)]),
      Array.from({length:71},(_,i)=>[b*(71-i*.2),offset]),
    ])sampleWalk(route,court,y=>assert.equal(y,court));
  }
});
test('Pilly Island has four bastions, a clear sign, upper cover and no ghost gate floors',()=>{
  assert.equal(fortDecks().filter(d=>d.id.includes('bastion')).length,4);
  const b=fort.build({low:true});
  assert.equal(b.near.userData.signs.filter(s=>s==='PILLY ISLAND').length,4);
  b.onDispose();
  try{
    F.setLayer(rampart);
    assert.equal(F.hitCollider(-452,596-33.6),true);
    assert.equal(F.hitCollider(-452+58,596-34.72),true);
    assert.equal(F.hitCollider(-452+58,596-32.92),false);
    assert.equal(F.hitCollider(-452+66.1,596-33.1),true);
    assert.equal(F.areaDeckAt(-452,596-31),rampart);
    F.setLayer(court);
    assert.equal(F.areaDeckAt(-452,596-31),null);
    assert.equal(F.hitCollider(-452,596-31),false);
    assert.ok(strongholdHit([-452+31,court+1,596],[0,0,1],.1,27)>0);
    assert.ok(strongholdHit([-452,rampart+.5,596-30.25],[0,0,-1],.1,12)>0);
  }finally{F.setLayer(null);}
});

test('raised merlons and moving gun barrels provide solid cover without closing firing gaps',async()=>{
  const {createGuns}=await import('../js/island/battery.js');const {PILLY_BATTERY}=await import('../js/island/areas/pillyStronghold.js');const T=await import('three');
  const art=createGuns(new T.Group(),null,null,true,[],PILLY_BATTERY);
  const t=i=>106*((i+.5)/Math.floor(106/2.75)-.5);
  try{
    F.setLayer(rampart+1.1);
    assert.equal(F.hitCollider(-452+t(29),596-33.63,.35),true,'solid merlon');
    assert.equal(F.hitCollider(-452+(t(29)+t(30))/2,596-33.63,.35),false,'open crenel');
    const shot=strongholdHit([-452+58,rampart+1.5,596-40],[0,0,1],.1,12);
    assert.ok(shot>2.3&&shot<3.8,'north cannon muzzle should be the first cover: '+shot);
    const g=art.guns.find(g=>g.pilly&&g.x===-452+58&&g.z===596-34.72);
    g.yaw=g.rest+.8;art.pose(g);const moved=strongholdHit([-452+58,rampart+1.5,596-40],[0,0,1],.1,12);
    assert.ok(moved===null||moved>shot+.5,'cover follows the swivelling barrel: '+moved);
  }finally{F.setLayer(null);}
});

test('fort reward hint follows existing server flags and population, never implies unavailable guards',async()=>{
 const {applyPopulationWorld}=await import('../js/worldPopulation.js');
 const prev=globalThis.window;
 try{
   const ctx=fort.build({low:true}),toast=[];
   globalThis.window={PFP_INV_FLAGS:{bell_stronghold:false,island_gold:true}};
   const step=()=>{ctx.player([-452,545],{toast:s=>toast.push(s)});ctx.player([-452,596],{toast:s=>toast.push(s)});};
   step();assert.equal(toast.at(-1),'PILLY ISLAND · FORT');
   globalThis.window.PFP_INV_FLAGS={bell_stronghold:true,island_gold:false};step();assert.equal(toast.at(-1),'PILLY ISLAND · FORT');
   globalThis.window.PFP_INV_FLAGS={bell_stronghold:true,island_gold:true};applyPopulationWorld({'!pop_land_pilly':{enabled:false}});step();assert.equal(toast.at(-1),'PILLY ISLAND · FORT');
   applyPopulationWorld({});step();assert.match(toast.at(-1),/Defeat 4 different guards/);
   ctx.onDispose();
 }finally{applyPopulationWorld({});globalThis.window=prev;}
});
