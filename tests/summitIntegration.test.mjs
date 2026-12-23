import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
register('./helpers/threeLoader.mjs', import.meta.url);
const T=await import('three');
globalThis.location={search:'?coast=1'};
const F=await import('../js/island/foot.js');
const { SUMMIT }=await import('../js/island/summit.js');
const { waterfallFX,distantHeadwater }=await import('../js/island/areas/cascade.js');
const { buildSummitDetails,buildSummitBridge }=await import('../js/island/areas/summitDetails.js');
const { default:lagoon }=await import('../js/island/areas/lagoon.js');
const { createZipline }=await import('../js/dock/zipline.js');

function validate(root){
  let count=0;
  root.traverse(o=>{
    if(!o.geometry)return;
    const {attributes,index}=o.geometry;
    for(const a of Object.values(attributes)) assert.ok(a.array.every(Number.isFinite),o.name);
    if(index)assert.ok(index.array.every(i=>i<attributes.position.count),o.name);
    count+=(index?.count??attributes.position.count)/3;
  });
  return count;
}

test('lagoon registration supplies a continuous deck with height-scoped rails and dry approaches',()=>{
  const decks=[],boxes=[],interact=[],pois=[];
  lagoon.register({H:F.H, INTERACT:interact, poi(...p){pois.push(p)},addCirc(){},
    addBox(...args){boxes.push(args)},addDeck(d){decks.push(d)}});
  const d=decks.find(x=>x.id==='zip_summit_pad');
  assert.ok(d&&d.hw>=2 && d.hl>=13);
  assert.ok(d.minLayer>SUMMIT.y && d.minLayer<SUMMIT.landingY);
  const rails=boxes.filter(b=>b[5]?.y0>=d.y-.01);
  assert.equal(rails.length,2);
  const above=new T.Raycaster();
  for(const low of [false,true]) {
    const bridge=buildSummitBridge(F.H,low);
    bridge.updateMatrixWorld(true);
    assert.ok(validate(bridge)>100);
    const planks=low?32:63;
    for(let i=0;i<planks;i++) {
      const v=d.hl*((2*i+1)/planks-1);
      const x=d.x+v*Math.sin(d.yaw),z=d.z+v*Math.cos(d.yaw);
      above.set(new T.Vector3(x,d.y+2,z),new T.Vector3(0,-1,0));
      const hits=above.intersectObject(bridge);
      // Sample the middle of each plank, clear of the gaps at the joints.
      assert.ok(hits.length,'missing bridge plank '+i);
      assert.ok(Math.abs(hits[0].point.y-d.y)<.09);
    }
    for(const end of [-1,1]){
      const x=d.x+end*(d.hl+.08)*Math.sin(d.yaw),z=d.z+end*(d.hl+.08)*Math.cos(d.yaw);
      assert.ok(Math.abs(d.y-F.H(x,z))<.56);
      assert.equal(F.waterAt(x,z),null);
    }
    assert.ok(validate(buildSummitDetails({H:F.H,low}))<(low?17000:46000));
  }
  assert.ok(pois.some(([id,,x,z])=>id==='lagoon_grotto'&&x===-206&&z===-195),'story location');
  assert.ok(!interact.some(i=>i.id==='lagoon_grotto'),'no pickup prompt');
});

test('both surface LODs meet the falling sheet and follow the river weather and clock',()=>{
  for(const low of [false,true]){
    const uTime={value:2},ocean={uStorm:{value:.37},uSun:{value:new T.Vector3(.2,.4,.6)}};
    const {grp,mats}=waterfallFX({H:F.waterfallHeight,LAKE:F.LAKE,low,uTime,ocean});
    for(const mat of mats) {
      assert.equal(mat.uniforms.uTime,uTime);
      assert.equal(mat.uniforms.uStorm,ocean.uStorm);
      assert.equal(mat.uniforms.uSun,ocean.uSun);
    }
    const lip=name=>{
      const p=grp.getObjectByName(name).geometry.attributes.position;
      const row=[];
      for(let i=0;i<p.count;i++)if(Math.abs(p.getZ(i)-SUMMIT.lipZ)<1e-4)
        row.push([p.getX(i),p.getY(i)]);
      return row;
    };
    const basin=lip('summit_lake'),crest=lip('lagoon_falls_veil');
    assert.ok(crest.length>=13);
    assert.deepEqual(crest,basin);
    assert.ok(validate(grp)<(low?9000:26000));
    assert.ok(validate(distantHeadwater(F.H))>60);
  }
});

test('ride each cable in both directions and dismount on dry land',()=>{
  for(const id of ['castle_waterfall','waterfall_skull']) for(const end of ['A','B']) {
    const w={active:true,keys:{},drags:new Set(),camYaw:0,body:{}};
    const world={ground:F.H};
    const layout={FM:F,footToHarbor:(x,z)=>[x,z],decks:[]};
    const ride=createZipline({scene:new T.Scene(),layout,world,walker:{w},low:end==='A'});
    assert.equal(ride.spots.length,4);
    const spot=ride.spots.find(s=>s.lineId===id&&s.end===end);
    Object.assign(w,{x:spot.x,z:spot.z,y:F.H(spot.x,spot.z)});
    assert.ok(ride.start(spot));
    let frames=0;
    while(ride.riding&&frames++<5400){
      w.ride(1/60);
      assert.ok([w.x,w.y,w.z].every(Number.isFinite));
    }
    assert.ok(!ride.riding);
    const destination=ride.spots.find(s=>s.lineId===id&&s.end!==end);
    assert.ok(Math.hypot(w.x-destination.x,w.z-destination.z)<7);
    assert.equal(F.waterAt(w.x,w.z),null);
    if(destination.id.endsWith('_wf'))assert.ok(Math.abs(w.y-SUMMIT.landingY)<.36);
  }
});
