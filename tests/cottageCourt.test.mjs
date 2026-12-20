import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import area,{COTTAGES,COTTAGE_WALKS,WELL,WELL_RIM,clearAt,indoorOrPadAt,inCottageFork} from '../js/island/areas/cottages.js';
import {local,lamps,seats} from '../js/island/areas/cottageWalks.js';

const ctx={MATS:{toon:new T.MeshBasicMaterial({vertexColors:true}),glow:new T.MeshBasicMaterial({vertexColors:true})},
  H:(x,z)=>8+.007*(x+380)-.03*(z+136)+.009*Math.sin(z+x),
  OUT:{plain:new T.MeshBasicMaterial()}};
test('cottage court is paint-only and reaches all doors and owner gardens',()=>{
  assert.equal(area.terrain.paths.length,1);
  assert.equal(COTTAGE_WALKS.length,11);
  for(const c of COTTAGES){
    const approach=COTTAGE_WALKS.find(p=>p.id===c.id);
    assert.deepEqual(approach.pts.at(-2),local(c,0,c.frontZ+1.35));
    const garden=local(c,0,-(c.frontZ+3.95)), [x,z]=COTTAGE_WALKS.find(p=>p.id===c.id+'_garden').pts.at(-1);
    assert.ok(Math.hypot(x-garden[0],z-garden[1])<2.6);
    assert.ok(indoorOrPadAt(...garden));
  }
  for(const {pts,id} of COTTAGE_WALKS)for(let i=1;i<pts.length;i++){
    const [a,b]=pts[i-1],[u,v]=pts[i];
    for(let j=0;j<=12;j++){
      const x=a+(u-a)*j/12,z=b+(v-b)*j/12;
      assert.ok(clearAt(x,z)&&indoorOrPadAt(x,z),id);
      for(const [p,q] of [...seats,...lamps])assert.ok(Math.hypot(x-p,z-q)>1.47,id+' / street furniture');
    }
  }
  for(const point of [[-406.52,-134.13],[-404.76,-136.76],[-402.96,-139.43],[-401.11,-142.13],[-399.21,-144.86]])assert.ok(inCottageFork(...point));
});
test('player-sized well access, clear plaza ring and working coin/ripple',()=>{
  const obstacles=[],inputs=[];
  area.register({poi(){},addBox(){},addCirc:(...c)=>obstacles.push(c),INTERACT:inputs});
  assert.deepEqual(obstacles.slice(1,3),seats.map(pair=>[...pair,.55]));
  function clear(x,z){return obstacles.every(([a,b,r])=>Math.hypot(x-a,z-b)>r+.45);}
  const x=WELL.x+2.1,z=WELL.z+1.2;
  assert.ok(clear(x,z)&&Math.hypot(x-WELL_RIM.x,z-WELL_RIM.z)<inputs[0].r);
  for(let a=0;a<6.29;a+=.04)assert.ok(clear(WELL.x+3*Math.cos(a),WELL.z+3*Math.sin(a)));
  const b=area.build({...ctx,low:true});
  const coin=b.near.children.find(o=>o.geometry?.type==='CylinderGeometry');
  const ring=b.near.children.find(o=>o.geometry?.type==='RingGeometry');
  b.wish();b.tick(1);assert.ok(coin.visible&&!ring.visible);b.tick(1.92);
  assert.ok(!coin.visible&&ring.visible);b.tick(3.3);assert.ok(!coin.visible&&!ring.visible);
});
test('stepped builds retain a single cold proxy, deterministic named ranges and bounded geometry',()=>{
  for(const low of [false,true]){
    const far=area.buildFar(ctx),it=area.buildSteps({...ctx,low,farPreview:far});
    let r=it.next(),slices=0;
    while(!r.done){r=it.next();slices++;}
    assert.ok(slices>=24);assert.equal(r.value.far,far);
    const faceCounts=[], parts=new Set();
    r.value.near.traverse(o=>{
      if(!o.isMesh||!o.userData.bucket)return;
      const {position,normal,aMat,color}=o.geometry.attributes;
      for(const a of [position,normal,aMat,color]){
        assert.equal(a.count,position.count);assert.ok(a.array.every(Number.isFinite));
      }
      faceCounts.push(position.count/3);
      for(const key of o.userData.kitItems.keys())parts.add(key);
    });
    const triangles=faceCounts.reduce((a,b)=>a+b,0);
    console.log({low,slices,triangles,batches:faceCounts.length});
    assert.ok(triangles < (low?18000:41000));
    assert.equal(faceCounts.length,2);
    for(const c of COTTAGES)for(const part of ['roof','gallery','returns','stoop','masonry'])assert.ok(parts.has('court-'+c.id+'-'+part));
  }
});

import {readFileSync} from 'node:fs';
test('entering inside the load radius creates one preview, then releases both tiers on departure',()=>{
  // Exercise the real lazy scheduler in isolation from the other island areas.
  const src=readFileSync(new URL('../js/island/areas/index.js',import.meta.url),'utf8');
  const body=src.slice(src.indexOf('const dRect ='));
  let previews=0;
  const view={...area,buildFar(opts){previews++;return area.buildFar(opts);}};
  const init=Function('AREA_MODS','libAreaBuilt','gfxFlags',body.replaceAll('export ','')+'\nreturn createAreas;')([view],()=>{},{});
  for(const start of [-390,-841]){
    const root=new T.Group(),loader=init({...ctx,root,low:false});
    loader.update({x:start,z:-135},1);
    assert.equal(root.children.filter(t=>t.name==='area_cottages_far').length,1);
    for(let i=1;i<60&&!loader.loaded.length;i++)loader.update({x:-391,z:-134},i+1);
    assert.deepEqual(loader.loaded,['cottages']);
    assert.equal(root.children.length,2);
    assert.equal(root.children.filter(t=>t.visible).length,1);
    loader.update({x:-1200,z:-1200},99);
    assert.equal(root.children.length,0);
  }
  assert.equal(previews,2);
});

test('Lantern Lane LOD limits full mesh to the immediate district',()=>{
  const src=readFileSync(new URL('../js/island/areas/index.js',import.meta.url),'utf8');
  const body=src.slice(src.indexOf('const dRect ='));
  let builds=0,farPreviews=0;
  const view={...area,buildFar(opts){farPreviews++;return area.buildFar(opts);},*buildSteps(opts){builds++;return yield* area.buildSteps(opts);}};
  const init=Function('AREA_MODS','libAreaBuilt','gfxFlags',body.replaceAll('export ','')+'\nreturn createAreas;')([view],()=>{},{});
  for(const low of [false,true]){
    const startBuilds=builds,startFar=farPreviews,root=new T.Group(),loader=init({...ctx,root,low});
    // At 155m beyond the district rectangle, both tiers must still have only
    // the tiny silhouette. This position was inside the previous load radius.
    loader.update({x:-580,z:-135},1);
    assert.equal(builds,startBuilds);
    assert.equal(farPreviews,startFar+1);
    assert.equal(root.children.length,1);
    assert.ok(root.children[0].visible);
    for(let i=2;i<90&&!loader.loaded.length;i++)loader.update({x:-391,z:-134},i);
    assert.deepEqual(loader.loaded,['cottages']);
    assert.equal(builds,startBuilds+1);
    assert.equal(root.children.find(t=>t.name==='area_cottages').visible,true);
    assert.equal(root.children.find(t=>t.name==='area_cottages_far').visible,false);
    loader.update({x:-515,z:-135},99);
    assert.equal(root.children.find(t=>t.name==='area_cottages').visible,false);
    assert.equal(root.children.find(t=>t.name==='area_cottages_far').visible,true);
    loader.update({x:-391,z:-134},100);
    assert.equal(root.children.find(t=>t.name==='area_cottages').visible,true);
    assert.equal(builds,startBuilds+1);
    loader.update({x:-1200,z:-1200},101);
    assert.equal(root.children.length,0);
  }
});
