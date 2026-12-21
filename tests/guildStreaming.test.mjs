import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
globalThis.location=new URL('http://localhost/?coast=1');
const T=await import('three');
const {createGuildRow}=await import('../js/island/guildRow.js');
const {buildGuildHall,beginGuildHall}=await import('../js/island/guildFinish.js');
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
    assert.ok(row.halls.every(q=>q.shell.visible!==!!q.room?.visible));
    peak=Math.max(peak,row.halls.filter(q=>q.room).length);
   }
   const c=new T.Vector3(h.site.dx,1.8,h.site.d/2-.8).applyAxisAngle(new T.Vector3(0,1,0),h.anchor.rotation.y).add(h.anchor.position);
   row.update(c,t+=.1);
   assert.ok(h.room?.visible,h.site.id);
   for(let i=0;i<100;i++)row.update(new T.Vector3(9000,10,9000),t+=.1);
   assert.ok(row.halls.every(q=>!q.room&&!q.crew&&q.shell.visible));
  }
  assert.ok(peak<=(low?2:3),peak);
 });
}
