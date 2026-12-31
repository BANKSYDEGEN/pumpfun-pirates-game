import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import * as PV from '../js/island/plazaTown.js';
import {ladderCatalog} from '../js/dock/ladders.js';
import {berthSignPost} from '../js/dock/berthSigns.js';
import {berthPaintStand,paintStandBlocked,paintStandReach} from '../js/dock/paintStand.js';
const h=PV.harborParts((x,z)=>[x,z],a=>a), stands=h.berths.map(berthPaintStand);
for(const low of [true,false])test('actual '+(low?'Low':'High')+' dock art and prop survey clear all ten new workbenches',async()=>{
 const file=await readFile(new URL('../assets/island/docks'+(low?'_low':'')+'.glb',import.meta.url));
 const root=(await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength),'')).scene;
 root.updateMatrixWorld(true);
 for(const j of PV.JETTIES){
  const C=root.getObjectByName('dock_'+j.id);
  assert.ok(C,j.id);
  const posts=stands.filter(p=>Math.abs(p.x-j.lx)<6);
  assert.equal(posts.length,2);
  for(const p of posts){
   assert.equal(p.z,PV.BERTH_WORKSHOP_LZ);
   assert.ok(p.z-1.15>PV.BOARDWALK.lz1);
   const ladder=ladderCatalog({PV}).find(L=>L.kind==='jetty_side'&&L.jetty===j.id&&Math.sign(L.land[0]-j.lx)===Math.sign(p.x-j.lx));
   assert.ok(ladder.land[1]-p.z>3.2);
   assert.ok(Math.abs(p.y-j.y)<1e-6);
   const berth=h.berths.find(b=>b.id===p.id);
   const approach={x:p.x+p.nx,z:p.z+p.nz,y:p.y};
   assert.ok(paintStandReach(p,approach,berth,'docked'));
   assert.equal(berthSignPost(berth).x,p.x);
   const fixtureRows=JSON.parse(C.userData.colliders);
   for(const c of fixtureRows){
    // Existing tiny berth plaque is at 17m; all other authored props lie clear.
    const radius=c[0]==='c'?c[3]:Math.hypot(c[3]/2,c[4]/2);
    assert.ok(Math.hypot(c[1]-p.x,c[2]-p.z)>radius+1.4,JSON.stringify({berth:p.id,c}));
   }
   for(const lod of C.children){
    // Ray to actual visible deck mesh at each front/back corner + approach.
    // A rail, crate or lamp occupying the proposed spot would hit first above the deck.
    for(const dx of [-.35,.35,1*p.nx])for(const dz of [-.95,0,.95]){
     const hits=new T.Raycaster(new T.Vector3(p.x+dx,p.y+3.4,p.z+dz),new T.Vector3(0,-1,0),0,4).intersectObject(lod,true);
     assert.ok(hits.length,JSON.stringify({berth:p.id,lod:lod.name,dx,dz}));
     assert.ok(Math.abs(hits[0].point.y-p.y)<.09,JSON.stringify({berth:p.id,lod:lod.name,dx,dz,y:hits[0].point.y,expected:p.y}));
    }
   }
   // Walk from the inner ladder to the centre, then directly to boardwalk;
   // neither opposed workstation footprint nor the new prop traps the route.
   for(let i=0;i<=100;i++){
    const x=ladder.land[0]+(j.lx-ladder.land[0])*i/100;
    assert.ok(stands.every(s=>!paintStandBlocked(s,x,ladder.land[1],p.y)));
    const z=ladder.land[1]+(PV.BOARDWALK.lz1-.7-ladder.land[1])*i/100;
    assert.ok(stands.every(s=>!paintStandBlocked(s,j.lx,z,p.y)));
   }
  }
 }
});
