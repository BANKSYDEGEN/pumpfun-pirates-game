import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './helpers/threeRegister.mjs';
globalThis.location={hostname:'localhost',search:'?coast=1',href:'http://localhost/?coast=1'};
const T=await import('three');
const FM=await import('../js/island/foot.js');
const CO=await import('../js/island/coast.js');
const {lighthouseGallery}=await import('../js/dock/lighthouseClimb.js');
const {winterSites,createWinterWonderland}=await import('../js/island/winterWonderland.js');
const {createTrimmings,winterMaterials}=await import('../js/island/winterCraft.js');
const {winterHill,HILL_CROSSINGS}=await import('../js/island/winterHill.js');
const {default:round,_hb}=await import('../js/island/areas/hillRound.js');
const {lists}=await import('../tools/perf/gen_preload.mjs');
if(!_hb.L)round.register({H:FM.H,INTERACT:[],AREA_DECKS:[],poi(){},addDeck(){},addBox(){},addCirc(){return {};}});
const tower=(x,z,h)=>({position:new T.Vector3(x,2.4,z),userData:{gallery:lighthouseGallery(h,0)}});
function options(low){
  return {CO,FM,ground:FM.H,low,parent:new T.Group(),foot:{H:FM.H,lighthouses:[
    tower(...CO.t2w(CO.MOLE.lx,CO.MOLE.lz1),20),tower(...CO.t2w(CO.ISLET.lx,CO.ISLET.lz),14),
  ]}};
}

test('all twelve canopies clear the cobbles and the Rum Row junction',()=>{
  const crossings=[];
  const art={rod(){},wreath(){},bulb(){},pool(){},bow(){},string(a,b,opt){if(opt.flags)crossings.push([a,b,opt]);}};
  for(const site of winterHill(options(false)))site.build(art);
  assert.equal(crossings.length,12);
  for(const [i,[a,b,opt]] of crossings.entries()){
    const z=HILL_CROSSINGS[i], [x,wz]=CO.t2w(6,z);
    assert.ok(z<-120||z>-110);
    assert.ok(Math.abs(a[0]-x)<1e-6 && a[2]<wz-6 && b[2]>wz+6);
    assert.ok(a[1]-opt.sag-(opt.pendant?1.52:.2)-FM.H(x,wz)>4);
    assert.equal(opt.palette,'rainbow');
  }
});

for(const low of [true,false]){
  test('both coasts, plazas, fort, town, tavern, piers and cottages stay in budget, low='+low,()=>{
    const sites=winterSites(options(low)), names=new Set(sites.map(s=>s.id));
    const materials=winterMaterials({value:0},low);
    assert.equal(names.size,sites.length);
    for(const name of ['rum-row','village-lanes','market-arcade','cottage-court','harbor-jetties','gilded-kraken',
      'causeway-lighthouse','sandbar-lighthouse','hilltop-fort','fountain-court','high-bridge','cannon-hill','winter-sailors'])assert.ok(names.has(name),name);
    let bulbs=0,tris=0;
    for(const s of sites){
      const batch=createTrimmings(low);
      s.build(batch);
      const group=batch.finish(s.id,materials);
      assert.equal(group.children.length,2);
      bulbs+=group.userData.bulbs;
      for(const mesh of group.children){
        assert.ok(mesh.isMesh && !mesh.castShadow && mesh.userData.noMerge);
        const g=mesh.geometry;
        tris+=g.index.count/3;
        const p=g.attributes.position;
        assert.ok(g.index.array.every(i=>i<p.count));
        for(const attr of Object.values(g.attributes))assert.ok(attr.count===p.count&&attr.array.every(Number.isFinite),s.id);
        for(let i=0;i<p.count;i++)assert.ok(Math.hypot(p.getX(i)-s.x,p.getZ(i)-s.z)<=s.r+.2,s.id);
        g.dispose();
      }
    }
    console.log({low,sites:sites.length,bulbs,tris});
    assert.ok(bulbs>2000 && tris<(low?65000:115000));
    materials.trim.dispose();materials.glass.dispose();
  });
  test('streaming evicts distant batches, reuses warmed ones and disposes on snow-off, low='+low,()=>{
    const opts=options(low),parent=opts.parent,art=createWinterWonderland(opts);
    const [x,z]=CO.t2w(6,-80),cam={x,z};
    for(let i=0;i<500;i++)art.update(cam,3);
    const group=parent.getObjectByName('winter_hill_quay');
    assert.ok(group?.visible);
    const mats=new Set(),geos=new Set();
    let removed=0,disposed=0;
    parent.traverse(m=>{if(m.isMesh){mats.add(m.material);geos.add(m.geometry);}});
    const krakenGlass=parent.getObjectByName("winter_gilded-kraken")?.children[1].material;
    assert.equal(mats.size,krakenGlass?3:2);
    if(krakenGlass)assert.equal(krakenGlass.fog,true);
    for(const m of mats)m.addEventListener('dispose',()=>disposed++);
    for(const g of geos)g.addEventListener('dispose',()=>removed++);
    art.update(cam,7);
    assert.equal(group.children[1].material.uniforms.uClock.value,7);
    assert.equal(parent.getObjectByName('winter_hill_quay'),group);
    const pair=winterSites(opts).find(s=>s.id==='winter-sailors');
    for(let i=0;i<100;i++)art.update(pair,7);
    const sailors=parent.getObjectByName('winter_winter-sailors');
    assert.ok(sailors?.visible);
    art.update({x:pair.x+pair.r+(low?88:126),z:pair.z},7);
    assert.equal(sailors.visible,false,'the held lantern must disappear with the captain');
    art.update({x:5000,z:5000},8);
    assert.equal(parent.children.length,0);
    assert.equal(removed,geos.size);
    art.update(cam,9);art.dispose();art.dispose();art.update(cam,10);
    assert.equal(parent.children.length,0);assert.equal(disposed,mats.size);
  });
}

test('weather-only dynamic import ignores late completion when the snow preset is cleared',async()=>{
  const {boot,harbor}=lists();
  assert.ok(![...boot,...harbor].some(path=>path.includes('/winter')));
  const world=readFileSync(new URL('../js/dock/world.js',import.meta.url),'utf8');
  const state=world.slice(world.indexOf('  let wonderland='),world.indexOf('  // ---- the main island'));
  const tick=world.slice(world.indexOf('  function tickWinterLights'),world.indexOf('  let harborLife=null'));
  let on=false,resolve,loads=0,starts=0,stops=0;
  const load=()=>{loads++;return new Promise(r=>resolve=r);};
  const {tickWinterLights:frame,setSurfaceWeather:weather}=new Function('load','isWinter','FM','layout','foot','LOW','weather','weatherShelter',
    state+tick.replace("import('../island/winterWonderland.js')",'load()')+'\nreturn {tickWinterLights,setSurfaceWeather};'
  )(load,()=>on,FM,{CO},{root:new T.Group()},true,{step(){}},{});
  frame({},0);assert.equal(loads,0);
  on=true;frame({},1);frame({},2);assert.equal(loads,1);
  on=false;resolve({createWinterWonderland:()=>{starts++;return {update(){},dispose(){stops++;}};}});
  await new Promise(r=>setImmediate(r));frame({},3);assert.equal(starts,0);
  on=true;frame({},4);frame({},5);assert.equal(starts,1);
  on=false;weather(0,false,.01);frame({},6);assert.equal(stops,1);
  on=true;frame({},7);assert.equal(starts,2);assert.equal(loads,1);
});

test('only Kraken holiday lights use a fog-aware shorter reach',()=>{
  for(const low of [true,false]){
    const o=options(low),sites=winterSites(o),site=sites.find(s=>s.id==='gilded-kraken');
    assert.deepEqual(sites.filter(s=>s.tavernLights).map(s=>s.id),[site.id]);
    const snow=createWinterWonderland(o);
    for(let i=0;i<140;i++)snow.update({x:site.x,z:site.z},0);
    const hall=o.parent.children.find(g=>g.name.includes(site.id));
    const glass=hall.children[1].material;
    let disposed=0;
    glass.addEventListener("dispose",()=>disposed++);
    assert.equal(glass.fog,true);
    assert.equal(glass.uniforms.uReach.value,low?66:114);
    // Already-built lamps are removed with a boat well offshore.
    snow.update({x:site.x+200,z:site.z},0);
    assert.equal(hall.parent,null);
    snow.dispose();
    assert.equal(disposed,1);
  }
});
