// A small surveyed flat -17.4 m sea tile isolates this feature from land streaming.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as T from 'three';
import {DEEP_TREASURE_SITES,chestXZ} from '../js/dock/deepTreasure.js';
import {createCoastalWrecks} from '../js/seaLife.js';
import {DEEP_TREASURE_SITE_MAP} from '../supabase/functions/pvp/deepTreasure.ts';
globalThis.location={search:'?coast=1'};
const CO=await import('../js/island/coast.js');
const terrain={X0:-940,Z0:-820,G:4,NX:410,NZ:400,CH:80,rev:1};
const FM={TERRAIN:terrain,CO:{COAST_ON:true},FOOT_SWIM:{seaY:.05},waterAt:(x,z,tag)=>{tag.k='sea';return .05}};
function tile(root,q){
 const i=Math.floor((q.x+940)/320),j=Math.floor((q.z+820)/320),data=[];
 for(let z=80*j;z<=80*(j+1);z++)for(let x=80*i;x<=Math.min(410,80*(i+1));x++)data.push(x*4-940,-17.4,z*4-820);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(data,3));
 const m=new T.Mesh(g);m.name='chunk_'+i+'_'+j;root.add(m);return m;
}
test('stream, recover, unload all eight, preserve validated harbor positions',async()=>{
 const root=new T.Group(),site=createCoastalWrecks({footRoot:root,FM,quality:'low'});
 let t=1,claimed='';site.setRecovered(id=>id===claimed);
 for(const q of DEEP_TREASURE_SITES){
  const m=tile(root,q),[x,z]=chestXZ(q),cam={x:x+9*Math.sin(q.yaw),y:-15,z:z+9*Math.cos(q.yaw)};
  site.update(cam,++t);assert.equal(site.treasure()?.id,q.id);
  for(let i=0;i<160&&!root.getObjectByName('dive_'+q.id);i++)await new Promise(r=>setTimeout(r,20));
  site.update(cam,++t);
  const g=root.getObjectByName('dive_'+q.id);
  assert(g?.visible,q.id);assert.equal(root.children.filter(c=>c.name.startsWith('dive_')).length,1);
  assert.equal(root.getObjectByName('coastal_sunken_wreck').visible,false);
  const a=site.treasure(),db=DEEP_TREASURE_SITE_MAP.get(q.id),[hx,hz]=CO.toHarbor(a.x,a.z);
  assert(Math.hypot(hx-db.chestX,hz-db.chestZ,a.y-db.chestY)<.05);
  assert(!site.diveBlocked(x,-15,z));assert(site.floor(x,z)>-16.5);
  claimed=q.id;
  for(let i=0;i<16;i++)site.update(cam,t+=.1);
  assert(g.getObjectByName('Strongbox lid').rotation.x< -1.5);
  site.update({x:x+200,z,y:-4},++t);assert.equal(site.treasure(),null);
  assert.equal(g.parent,null);root.remove(m);m.geometry.dispose();m.material.dispose();
 }
});
test('rollback flag leaves stock chest and geometry',async()=>{
 globalThis.location.search='?divegardens=0';
 const root=new T.Group(),site=createCoastalWrecks({footRoot:root,FM,quality:'high'}),q=DEEP_TREASURE_SITES[0];
 tile(root,q);site.update({x:q.x,y:-14,z:q.z},1);
 assert(site.treasure());assert(root.getObjectByName('coastal_sunken_wreck').visible);
});
