import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
globalThis.location=new URL('http://localhost/?coast=1');
const T=await import('three');
const {createGuildRow}=await import('../js/island/guildRow.js');
const {buildGuildHall,beginGuildHall,beginGuildFacade,beginGuildInterior}=await import('../js/island/guildFinish.js');
const {GUILD_SITES}=await import('../js/island/guildSites.js');
for(const low of [true,false]){
 test('budgeted detail geometry exact '+low,()=>{
  for(const s of GUILD_SITES){
   const a=buildGuildHall(s,low).children[0].geometry;
   const job=beginGuildHall(s,low);
   let b=null;while(!b)b=job.step(.1);
   const g=b.children[0].geometry;
   for(const k of Object.keys(a.attributes))assert.deepEqual(a.attributes[k].array,g.attributes[k].array,s.id+' '+k);
   assert.deepEqual(a.index.array,g.index.array,s.id);
   const far=buildGuildHall(s,low,true);assert.ok(far.userData.signs.includes(s.label),s.id);
   assert.ok(far.children[0].geometry.attributes.aCourt);
  }
 });
 test('near/far and all entrances, room bounded, shell survives, eviction restores '+low,()=>{
  const row=createGuildRow(new T.Group(),low);
  let t=0, peak=0;
  for(const h of [...row.halls,...row.halls]){
   for(let i=100;i>=0;i--){
    const c=new T.Vector3(h.site.dx,1.8,h.site.d/2+i*.3);
    c.applyAxisAngle(new T.Vector3(0,1,0),h.anchor.rotation.y).add(h.anchor.position);
    row.update(c,t+=.1);
    assert.ok(row.halls.every(q=>q.shell.visible!==!!(q.room?.visible||q.frontage?.visible)));
    peak=Math.max(peak,row.halls.filter(q=>q.room).length);
   }
   const c=new T.Vector3(h.site.dx,1.8,h.site.d/2-.8).applyAxisAngle(new T.Vector3(0,1,0),h.anchor.rotation.y).add(h.anchor.position);
   row.update(c,t+=.1);
   assert.ok(h.room?.visible,h.site.id);
   for(let i=0;i<100;i++)row.update(new T.Vector3(9000,10,9000),t+=.1);
   assert.ok(row.halls.every(q=>!q.room&&!q.crew&&!q.frontage&&!q.display&&q.shell.visible));
  }
  assert.ok(peak<=(low?2:3),peak);
 });
}

for(const low of [true,false])test('all Hill Street storefronts persist independently of room selection '+low,()=>{
 const row=createGuildRow(new T.Group(),low), ids=['rent_2','rent_3','rent_4','pet'];
 const shops=ids.map(id=>row.halls.find(h=>h.site.id===id));
 let t=0;
 const camera=(h,z)=>new T.Vector3(0,1.8,z).applyAxisAngle(new T.Vector3(0,1,0),h.anchor.rotation.y).add(h.anchor.position);
 function tick(cam,n=100){for(let i=0;i<n;i++)row.update(cam,t+=.016);}
 // Same side of Hill Street; every neighbor near enough to see is upgraded.
 tick(camera(shops[1],shops[1].site.d/2+6),300);
 for(const h of shops.slice(0,3)){
   assert.ok(h.frontage?.visible,h.site.id);
   assert.ok(h.frontage.userData.signs.includes(h.site.label));
   assert.ok(h.frontage.children[0].geometry.attributes.aCourt);
 }
 const stable=new Map(shops.slice(0,3).map(h=>[h,h.frontage]));
 for(const h of shops.slice(0,3)){
   tick(camera(h,h.site.d/2+2),180);
   assert.ok(h.frontage.visible);
   for(const [q,front] of stable)assert.equal(q.frontage,front,'same facade as neighboring room streams');
   assert.ok(row.halls.filter(q=>q.room?.visible).length<=(low?1:2));
   assert.ok(row.halls.filter(q=>q.room).length<=(low?2:3));
   assert.ok(shops.slice(0,3).every(q=>q.frontage.visible&&!q.shell.visible&&q.display.visible!==!!q.room?.visible));
 }
 // Pet frontage is present well before the camera is beside the doorway.
 tick(camera(shops[3],shops[3].site.d/2+20),250);
 assert.ok(shops[3].frontage?.visible&&shops[3].display?.visible);
 assert.ok(shops[3].frontage.userData.signs.includes('PET SHOP'));
});

test('persistent frontage plus detail partitions original Low geometry exactly, proxy is cheaper and door open',()=>{
 for(const site of GUILD_SITES.filter(s=>s.id!=='range')){
  const {frontage,display}=beginGuildFacade(site,true).step(Infinity), room=beginGuildInterior(site,true).step(Infinity);
  const full=buildGuildHall(site,true);
  const triangles=o=>o.children[0].geometry.index.count/3;
  assert.equal(triangles(frontage)+triangles(room),triangles(full),site.id+' no duplicate triangles');
  assert.ok(triangles(display)<triangles(room)*.55,site.id+' proxy budget');
  assert.ok(frontage.userData.signs.includes(site.label));
  const ray=new T.Raycaster(new T.Vector3(site.dx,1.69+site.dx*site.grade,site.d/2+1.4),new T.Vector3(0,0,-1),0,2.2);
  assert.equal(ray.intersectObject(frontage.children[0]).length,0,site.id+' door');
 }
});
