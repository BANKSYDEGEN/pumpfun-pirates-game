import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { readFileSync } from 'node:fs';
import { locatePoint } from '../js/islandGeography.js';
register('./helpers/threeLoader.mjs',import.meta.url);
const T=await import('three');
const {default:valley}=await import('../js/island/areas/rumValley.js');
const {default:jungle}=await import('../js/island/areas/jungle.js');
const {createJungleRun}=await import('../js/island/areas/jungleRun.js');
const {libAreaBuilt}=await import('../js/island/libTex.js');
const {HARBOR_MODULES}=await import('../js/preloadList.js');
const {SPAWNS,spawnsForDay}=await import('../js/island/shardSpawns.js');
const mat=new T.MeshStandardMaterial({vertexColors:true}), OUT={plain:mat,sway:mat};
function count(root) {
  let tris=0;
  root.traverse(o=>{
    if(!o.geometry)return;
    const g=o.geometry;
    tris+=(g.index?.count??g.attributes.position.count)/3;
    for(const a of Object.values(g.attributes)) assert.ok(a.array.every(Number.isFinite),o.name);
    if(g.index)assert.ok(g.index.array.every(i=>i<g.attributes.position.count),o.name);
  });
  return tris;
}
test('name plates and daily shard positions match the three places',()=>{
  for(const [x,z,title] of [[110,-315.7,'GALLOWS RUM WORKS'],[118,-342,'GALLOWS VALLEY'],[45,-454,'SUNKEN RUINS'],[8,-391.6,"MOSSBEARD'S OUTPOST"]]){
    assert.equal(locatePoint(x,z).district,title);
  }
  for(const [u,v] of [[110.5,-327],[4,-386.5],[50,-447.5]]) assert.ok(spawnsForDay("2026-12-23").some(([,x,z])=>x===u&&z===v));
  for(const [name,u,v] of [["Gallows Rum Works",110,-320],["Mossbeard’s Outpost",5.5,-386.85],["Temple Jungle, ruins",45,-454]]) assert.ok(SPAWNS.some(([n,x,z])=>n.startsWith(name)&&Math.hypot(x-u,z-v)<18));
});
test('the retired D2 mesh cannot overwrite the art or introduce a duplicate NPC',()=>{
  assert.doesNotMatch(libAreaBuilt.toString(),/d2Blender/);
  const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
  for(const name of ['mossbeard','mossbeardOutpost','rumValley','rumWorks','sunkenRuins','frontierSurface']){
    const path='js/island/areas/'+name+'.js';
    assert.ok(sw.includes(path));assert.ok(HARBOR_MODULES.includes(path));
  }
});
test('the original brass checkpoint sequence still unlocks the chest',()=>{
  const run=createJungleRun();let t=1;
  assert.equal(run.canOpen(t),false);
  for(let z=-440;z>=-467;z-=.25)run.tick({x:45,z,y:30,grounded:true},t+=.1);
  assert.equal(run.canOpen(t),true);
  run.reset();assert.equal(run.canOpen(t),false);
});
for(const low of [true,false]) {
  const ctx={H:(x,z)=>z< -430?30:z< -377?25.85:20,MATS:{toon:mat},OUT,low};
  test('works motion, batch phases and mesh bounds, low='+low,()=>{
    let phase='idle';
    const works=valley.build(ctx);
    globalThis.PFP_MM={valleyPhase:()=>phase};
    try {
      const rotor=works.near.getObjectByName('cane_mill_sails');
      const hot=works.near.getObjectByName('rum_flue_and_worm_vapour');
      const bottles=works.near.getObjectByName('finished_rum');
      let t=1;
      for(phase of ['idle','brewing','ready','idle']){
        const prev=rotor.rotation.z;
        works.tick(t+=2,{x:110,z:-316});
        assert.notEqual(rotor.rotation.z,prev);
        assert.equal(bottles.visible,phase==='ready');
        assert.equal(hot.material.uniforms.brewing.value,+(phase==='brewing'));
      }
      works.near.updateMatrixWorld(true);
      const patch=works.near.getObjectByName('court_cane_fields');
      const bounds=new T.Box3().setFromObject(patch);
      // Palms embed a root ring 6.6% of their height below the trunk.
      const floor=ctx.H(110,-320);
      assert.ok(Math.abs(bounds.min.y-(floor-.12-9.4*.066))<.03 && bounds.max.y<floor+14,JSON.stringify(bounds));
      // Each of the 178 stalks has two crossed quads. Verify the cane
      // independently so grounded palms cannot mask a floating crop.
      const {position,aCourt}=patch.geometry.attributes;
      const p=new T.Vector3();
      // Exclude other stems sharing the same wood material by binning
      // the root coordinates into planted rows and checking each cell.
      const fieldRows=[[83,-318,8,7],[132,-314,6,7],[125,-342,8,5],[84,-331,8,5]];
      const beds=new Map();
      for(const [x,z,w,h] of fieldRows)for(let r=0;r<w;r++)for(let j=0;j<h;j++)beds.set([x,z,r,j].join(),0);
      for(let i=0;i<position.count;i++) if(aCourt.getZ(i)===12) {
        p.fromBufferAttribute(position,i).applyMatrix4(patch.matrixWorld);
        if(Math.abs(p.y-(ctx.H(p.x,p.z)-.07))>.00001)continue;
        for(const [x,z,w,h] of fieldRows){
          const r=Math.round((p.x-x-.165)/1.02), j=Math.round((p.z-z-.18)/1.48);
          if(r>=0 && r<w && j>=0 && j<h) {
            const key=[x,z,r,j].join();
            beds.set(key,beds.get(key)+1);
          }
        }
      }
      for(const [cell,roots] of beds) assert.equal(roots,6,'cane roots at '+cell);
      const near=count(works.near),far=count(works.far);
      console.log({low,art:'valley',near,far});
      assert.ok(near< (low?52000:85000) && far<6000);
    } finally {works.onDispose();delete globalThis.PFP_MM;}
  });
  test('captain turns and gestures, temple and camp switch LOD, low='+low,()=>{
    const b=jungle.build(ctx),pirate=b.pirate;
    try{
      const c={x:4.9,z:-392};
      const initial=pirate.near.rotation.y;
      pirate.face(c.x,c.z);pirate.talk(1);
      for(let i=0;i<21;i++) b.tick(1+i*.05,c);
      assert.notEqual(pirate.near.rotation.y,initial);
      assert.ok(pirate.near.getObjectByName('sea_coat_sleeve').rotation.x<-.3);
      assert.equal(b.near.getObjectByName('sunken_ruins').visible,!low);
      b.tick(4,{x:45,z:-460});
      assert.equal(b.near.getObjectByName('sunken_ruins').visible,true);
      assert.equal(b.tiles.length,4);assert.equal(Object.keys(b.chests).length,4);
      const near=count(b.near),far=count(b.far);
      console.log({low,art:'outpost + temple',near,far});
      // The detailed remote facade costs more than the former flat blockout,
      // while keeping the full landmark under its original near budget.
      assert.ok(near<(low?55000:100000) && far<(low?12000:21000));
    } finally {b.onDispose();}
  });
}
