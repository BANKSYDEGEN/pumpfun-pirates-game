import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);
globalThis.location={search:'?coast=1'};
const T=await import('three');
const F=await import('../js/island/foot.js');
const {AREA_MODS,createAreas}=await import('../js/island/areas/index.js');
const {summitNature,buildSummitDetails}=await import('../js/island/areas/summitDetails.js');
const {waterfallFX}=await import('../js/island/areas/cascade.js');
const {SUMMIT}=await import('../js/island/summit.js');
const {gfxFlags}=await import('../js/phoneMode.js');
function tris(g) { let n=0;g.traverse(o=>{if(o.geometry)n+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3});return n; }
function meshDump(g){const out=[];g.traverse(o=>{if(o.geometry)out.push([o.name,Array.from(o.geometry.attributes.position.array),Array.from(o.geometry.index.array)])});return out;}
test('actual area streamer uses one cheap far bridge, stages close detail, reuses and cleans the same proxy',()=>{
  const prev=AREA_MODS.splice(0,AREA_MODS.length,summitNature),bias=gfxFlags.lodBias;gfxFlags.lodBias=1;
  try{
    for(const low of [false,true]){
      const root=new T.Group(),s=createAreas({root,MATS:{},OUT:{},H:F.H,low,uTime:{value:0}});
      const far={x:-370,z:SUMMIT.z,y:20};s.update(far,0);
      const proxy=root.getObjectByName('zip_station_connector_far');
      assert.ok(proxy?.visible);assert.equal(tris(proxy),372);assert.equal(proxy.children.length,1);assert.deepEqual(s.loaded,[]);
      const near={x:SUMMIT.x,y:SUMMIT.landingY,z:SUMMIT.z};
      for(let i=0;i<10;i++)s.update(near,i/60);
      const detail=root.getObjectByName('summit_nature');
      assert.ok(detail?.visible);assert.deepEqual(s.loaded,['waterfall_summit']);assert.equal(proxy.visible,false);
      assert.equal(root.children.filter(o=>o.name===proxy.name).length,1);
      assert.deepEqual(meshDump(detail),meshDump(buildSummitDetails({H:F.H,low})));
      s.update(far,1);assert.equal(detail.visible,false);assert.ok(proxy.visible);
      s.update(near,2);assert.equal(root.getObjectByName('summit_nature'),detail);assert.equal(detail.visible,true);
      let cleared=0;proxy.traverse(o=>o.geometry?.addEventListener('dispose',()=>cleared++));
      s.update({x:-1000,z:SUMMIT.z,y:20},3);assert.equal(cleared,1);assert.deepEqual(s.loaded,[]);
    }
  }finally{AREA_MODS.splice(0,AREA_MODS.length,...prev);gfxFlags.lodBias=bias;}
});
test('crest rock clusters are absent at every tier, including an edited summit height',()=>{
 for(const low of [false,true])for(const H of [F.waterfallHeight,(x,z)=>F.waterfallHeight(x,z)-3]){
  const fx=waterfallFX({H,LAKE:F.LAKE,low});
  assert.equal(fx.grp.getObjectByName('summit_basalt'),undefined);
  assert.equal(fx.grp.getObjectByName('summit_basalt_high'),undefined);
  assert.equal(fx.updateStone,undefined,'no later camera approach can recreate the stones');
  const water=fx.grp.getObjectByName('summit_lake'),veil=fx.grp.getObjectByName('lagoon_falls_veil');
  assert.ok(water?.geometry.index.count>0 && veil?.geometry.index.count>0);
  assert.ok(fx.grp.getObjectByName('lagoon_falls_rings'));
  assert.ok(fx.grp.getObjectByName('lagoon_falls_spray'));
  assert.ok(low?!fx.grp.getObjectByName('lagoon_falls_braids'):!!fx.grp.getObjectByName('lagoon_falls_braids'));
 }
});

test('remote summit launch uses renderer-native LOD with unchanged landing anchors',async()=>{
 const {createZipline}=await import('../js/dock/zipline.js');
 for(const low of [false,true]){
  const scene=new T.Scene(),w={active:true,keys:{},drags:new Set(),camYaw:0,body:{}};
  const ride=createZipline({scene,world:{ground:F.H},layout:{FM:F,footToHarbor:(x,z)=>[x,z],decks:[]},walker:{w},low});
  const lods=ride.group.children.filter(o=>o.isLOD);
  assert.equal(lods.length,4);
  const camera=new T.PerspectiveCamera();
  scene.updateMatrixWorld(true);
  for(const lod of lods){
   const [fine,far]=lod.levels.map(x=>x.object);
   assert.ok(tris(far)<300&&tris(fine)>1000, lod.name+' '+tris(far)+' / '+tris(fine));
   camera.position.copy(lod.position).add(new T.Vector3(0,0,150));camera.updateMatrixWorld(true);lod.update(camera);
   assert.equal(far.visible,true);assert.equal(fine.visible,false);
   camera.position.copy(lod.position).add(new T.Vector3(0,2,5));camera.updateMatrixWorld(true);lod.update(camera);
   assert.equal(far.visible,false);assert.equal(fine.visible,true);
  }
  assert.equal(ride.spots.length,4);
 }
});

test('native full inland registrations keep shore-loop centre clear, bridge rails solid and swimming clear below',async()=>{
 const {summitPath}=await import('../js/island/summit.js');
 F.buildInland(new Proxy({}, {get:()=>[0,0,1,1]}),true,[]);
 const d=F.AREA_DECKS.find(d=>d.id==='zip_summit_pad');
 assert.ok(d);
 try {
  for(const [x,z] of summitPath){F.setLayer(F.H(x,z));assert.equal(F.hitCollider(x,z),false);}
  for(const a of [-2.06,0,2.06]){
   const x=d.x+a*d.c,z=d.z-a*d.s;
   F.setLayer(d.y);assert.equal(F.hitCollider(x,z),a!==0);assert.equal(F.areaDeckAt(x,z),d.y);
   F.setLayer(65.5);assert.equal(F.hitCollider(x,z),false);assert.equal(F.areaDeckAt(x,z),null);assert.ok(F.waterAt(x,z)>65.5);
  }
 } finally {F.setLayer(null);}
});
