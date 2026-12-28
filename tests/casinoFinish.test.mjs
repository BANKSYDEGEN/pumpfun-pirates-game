import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {buildDoubloon} from '../js/island/casinoArt.js';
import {STAIRS, RISE, BANK, CLUB_ACTORS, CLUB_SLOTS} from '../js/island/casinoClub.js';
import {addTables3d, tables3d} from '../js/island/table3d.js';

for(const low of [false,true])test((low?'Low':'High')+' exposes one cap on each margin of all 36 treads',()=>{
  const hall=buildDoubloon(low,()=>false);
  hall.updateMatrixWorld(true);
  const shell=hall.getObjectByName('Doubloon shell');
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,.101);
  for(const [l,r,b,f] of STAIRS)for(let i=0;i<18;i++){
    const w=(r-l)/18,y=RISE*(i+.5)/18;
    for(const side of [-1,1])for(const t of [.17,.48,.83]){
      ray.ray.origin.set(r-(i+t)*w,y+.1,(b+f)/2+side*.946);
      const hits=ray.intersectObject(shell,false);
      assert.equal(hits.length,1,'duplicate or missing cap on '+[b,i,side,t]);
      assert.ok(Math.abs(hits[0].point.y-y)<1e-5);
    }
  }
});

test('two guest cabinets share hardware, but only the three player stations register in the gallery',()=>{
  const ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    measureText:()=>({width:10})},{get:(o,k)=>o[k]??(()=>ctx)});
  const previous=[globalThis.document,globalThis.Image,globalThis.performance];
  try{
    globalThis.document={createElement:()=>({getContext:()=>ctx})};
    globalThis.Image=class {};
    const parent=new T.Group();
    let now=0,inside=false;
    globalThis.performance={now:()=>now};
    const jobs=addTables3d({club:true,low:false,allowLiveTables:()=>inside,placements:[['slots',...BANK,0,RISE]]},parent,{jobs:true});
    for(const run of jobs)run();
    const bank=parent.getObjectByName('Treasure bank');
    const cabinets=bank.children.filter(o=>o.userData.treasure);
    assert.equal(cabinets.length,5);
    for(const part of bank.children.filter(o=>o.isInstancedMesh))assert.equal(part.count,5);
    for(const root of cabinets){
      assert.equal(root.position.y,RISE);
      assert.ok(Math.abs(root.position.z-BANK[1])<.001);
      assert.equal(root.userData.treasure.reels[1].geometry,cabinets[0].userData.treasure.reels[1].geometry);
    }
    assert.deepEqual(cabinets.slice(3).map(o=>o.position.x),CLUB_ACTORS.filter(a=>a[4]===4).map(a=>a[0]));
    assert.deepEqual(tables3d().map(t=>t.id).sort(),CLUB_SLOTS.map(t=>t.id).sort());
    const guest=cabinets[3],reels=guest.userData.treasure.reels,render=reels[1].onBeforeRender;
    const start=reels.map(r=>r.rotation.x);
    now=10000;render();assert.deepEqual(reels.map(r=>r.rotation.x),start,'outside cannot advance guest');
    inside=true;render();now+=860;render();
    assert.notDeepEqual(reels.map(r=>r.rotation.x),start,'visible guest cabinet animates locally');
    inside=false;const paused=reels.map(r=>r.rotation.x);now+=250;render();
    assert.deepEqual(reels.map(r=>r.rotation.x),paused,'hidden guest remains paused');
    assert.deepEqual(tables3d().map(t=>t.id).sort(),CLUB_SLOTS.map(t=>t.id).sort());
  }finally{
    [globalThis.document,globalThis.Image,globalThis.performance]=previous;
  }
});
