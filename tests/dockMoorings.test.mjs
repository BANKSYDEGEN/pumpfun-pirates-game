import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {loadDocks} from '../js/island/plazaShops.js';
import * as PV from '../js/island/plazaTown.js';
import {gfxFlags} from '../js/phoneMode.js';
import {berthRecoveryLadders, ladderCatalog} from '../js/dock/ladders.js';
import {berthSignPost} from '../js/dock/berthSigns.js';

const root = new URL('https://test.invalid/');
globalThis.ProgressEvent ??= class extends Event { constructor(type, init){ super(type); Object.assign(this,init); } };
T.DefaultLoadingManager.setURLModifier(u=>new URL(u,root).href);
globalThis.fetch = async req=>{
  const url=new URL(req.url||req);
  assert.equal(url.origin,root.origin);
  assert.match(url.pathname,/^\/assets\/island\/docks(_low)?\.glb$/);
  return new Response(readFileSync(new URL('..'+url.pathname,import.meta.url)));
};

// Test the actual packed assets through the game loader, including the far
// model on desktop. Check the deck, not just the absence of collision.
for(const low of [false,true]) test('clear, continuous pier decks and boardwalk on '+(low?'Low':'High'), async t=>{
  const wasUltra=gfxFlags.ultra;
  t.after(()=>{gfxFlags.ultra=wasUltra;});
  gfxFlags.ultra=!low;
  const kit=await loadDocks(low);
  assert.equal(kit.chunks.length,17);
  const boardwalk=kit.chunks.filter(c=>c.name.startsWith('dock_bw'));
  const rails=boardwalk.flatMap(c=>c.colliders);
  assert.equal(rails.filter(q=>q[0]==='b').length,0,'the runtime guard replaces closed rails');
  assert.equal(rails.filter(q=>q[0]==='c'&&q[3]===.3).length,10);
  assert.equal(rails.length,10);
  const down=new T.Vector3(0,-1,0);
  for(const c of kit.chunks){
    const j=PV.JETTIES.find(j=>c.name==='dock_'+j.id);
    if(j) assert.deepEqual(c.colliders,[]);
    assert.equal(c.lods.length,low?1:2);
    for(const lod of c.lods){
      lod.updateMatrixWorld(true);
      const timber=lod.children.find(m=>m.material.name==='dock_wood');
      assert.ok(timber);
      assert.ok(lod.name.endsWith('LOD0') ? timber.material.isMeshPhongMaterial : timber.material.isMeshToonMaterial);
      const floor=(x,z,y)=>{
        const ray=new T.Raycaster(new T.Vector3(x-c.lx,y+1.4,z-c.lz),down,0,1.55);
        const hit=ray.intersectObject(lod,true)[0];
        assert.ok(hit && Math.abs(hit.point.y-y)<.03,lod.name+' '+[x,z,y]);
        assert.equal(hit.object.material.name,'dock_wood');
      };
      // No former rung, stile, eyelet or closed guard left at any opening.
      for(const L of ladderCatalog({PV}).filter(L=>j ? L.jetty===j.id : L.kind==='boardwalk')){
        const [x,z]=L.rung,[ox,oz]=L.out;
        for(const u of [-.25,0,.25]){
          const ray=new T.Raycaster(new T.Vector3(x-c.lx+oz*u,L.yTop+1.22,z-c.lz-ox*u),down,0,4);
          assert.equal(ray.intersectObject(lod,true).length,0,lod.name+' '+L.id+' duplicate');
        }
        if(!j){
          for(const u of [-.25,0,.25]){
            const eye=new T.Raycaster(new T.Vector3(x-c.lx+u,L.yTop+1.24,8.2-c.lz),down,0,1.15);
            assert.equal(eye.intersectObject(lod,true).length,0,lod.name+' old grips');
          }
          const ray=new T.Raycaster(new T.Vector3(x-c.lx,L.yTop+1.24,7.8-c.lz),down,0,1.19);
          assert.equal(ray.intersectObject(lod,true).length,0,lod.name+' orphan guard');
        }
      }
      if(j){
        for(const side of [-1,1]){
          for(const z of [19,27,35,51]) floor(j.lx+side*5.5,z,j.y);
          for(const z of [17,24,40,56]) floor(j.lx+side*4.6,z,j.y);
        }
        assert.equal(lod.children.filter(m=>m.material===kit.mats.solid).length,0,'no legacy iron grips');
      } else {
        for(const m of lod.children.filter(m=>m.material===kit.mats.solid)){
          const point=new T.Vector3();
          for(const index of m.geometry.index.array){
            point.fromBufferAttribute(m.geometry.attributes.position,index).applyMatrix4(m.matrixWorld);
            const z=point.z+c.lz;
            assert.ok(z<6.6||z>7.56,'no boardwalk iron or rope below the rail');
          }
        }
      }
    }
  }
});

test('the ten boarding positions still have signs and water recovery',()=>{
  const {berths}=PV.harborParts((x,z)=>[x,z],y=>y);
  const recovery=berthRecoveryLadders(berths);
  assert.equal(berths.length,10);
  assert.equal(recovery.length,10);
  for(const b of berths){
    const ladder=recovery.find(L=>L.berth===b.id);
    assert.deepEqual(ladder.land,[b.ashore.x,b.ashore.z]);
    assert.equal(berthSignPost(b).z,PV.BERTH_WORKSHOP_LZ);
  }
});
