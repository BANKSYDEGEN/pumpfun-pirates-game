// Geometry and stream integration using the production Three build.
import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
globalThis.location = new URL('http://localhost/?coast=1');
const T=await import('three');
const { GUILD_SITES:sites }=await import('../js/island/guildSites.js');
const { guildEvents,guildFixtures }=await import('../js/island/guildEvents.js');
const { buildGuildHall,newRangeTarget }=await import('../js/island/guildFinish.js');
const { createGuildRow }=await import('../js/island/guildRow.js');

function validate(m){
  const g=m.geometry, {position:p,normal:n,lhKind:k}=g.attributes;
  assert.ok(g.index.count>0);
  for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite),m.name);
  assert.ok(k.array.every(x=>x>=0&&x<=21));
  assert.ok(g.index.array.every(i=>i<p.count));
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  for(let i=0;i<g.index.count;i+=3){
    a.fromBufferAttribute(p,g.index.getX(i));b.fromBufferAttribute(p,g.index.getX(i+1));c.fromBufferAttribute(p,g.index.getX(i+2));
    if(!b.sub(a).cross(c.sub(a)).lengthSq())assert.fail(m.name+' degenerate triangle '+(i/3));
  }
  for(let i=0;i<n.count;i++){
    if(a.fromBufferAttribute(n,i).length()<.985)assert.fail(m.name+' normal '+i);
  }
  return g.index.count/3;
}
for(const s of sites)test(s.label+' has three intact LODs, visible signs and pirate crests',()=>{
  const tris=[];
  for(const [low,far] of [[false,false],[true,false],[true,true]]){
    const room=buildGuildHall(s,low,far),m=room.children[0];
    tris.push(validate(m));
    if(far){
      const ray=new T.Raycaster(new T.Vector3(s.dx,1.69+s.dx*s.grade,s.d/2+1.4),new T.Vector3(0,0,-1),0,2.2);
      assert.equal(ray.intersectObject(m).length,0,'distant facade blocks the entrance');
      assert.ok(room.userData.signs.includes(s.label));
      continue;
    }
    assert.ok(room.userData.signs.includes(s.label));
    assert.ok(room.userData.crests>=2);
    for(const key of ['aCourt','aLamp','aGust'])assert.equal(m.geometry.attributes[key].count,m.geometry.attributes.position.count);
    assert.ok(m.geometry.attributes.aLamp.array.some(x=>x>0));
    if(s.id==='range')assert.ok(m.geometry.attributes.aGust.array.some(x=>x>0));
    if(s.id==='sword_shop')assert.ok(m.geometry.attributes.aGust.array.some(x=>x<0));
    const ray=new T.Raycaster(new T.Vector3(s.dx,1.69+s.dx*s.grade,s.d/2+1.4),new T.Vector3(0,0,-1),0,2.2);
    assert.equal(ray.intersectObject(m).length,0,'facade blocks the entrance');
  }
  assert.ok(tris[0]>tris[1]&&tris[1]>tris[2],JSON.stringify(tris));
  assert.ok(tris[0]<29000&&tris[1]<14000&&tris[2]<1600,JSON.stringify(tris));
});
test('the range target aligns with the live 2.4 m hinge and 1.35 m hit center',()=>{
  for(const low of [true,false]){
    const t=newRangeTarget(low);validate(t);
    t.geometry.computeBoundingBox();
    const {min,max}=t.geometry.boundingBox;
    assert.ok(min.y< -1.75&&max.y>=0&&max.y<.10);
    const ray=new T.Raycaster(new T.Vector3(0,-1.05,1),new T.Vector3(0,0,-1));
    assert.ok(ray.intersectObject(t).length);
  }
});
test('event changes survive lazy assembly and repeated contracts are stable',()=>{
  const g=new T.Group();
  guildEvents.gong.rotation.z=.32;
  const sync=guildFixtures(g,sites.find(s=>s.id==='rent_16'),true);
  assert.equal(g.children[0].rotation.z,.32);
  sync(.3);assert.ok(g.children[0].rotation.z<0);
  sync(4);assert.equal(g.children[0].rotation.z,0);
  guildEvents.gong.rotation.z=0;sync();
  assert.equal(g.children[0].rotation.z,0);
  const rows=[{name:'Test',pot:10}];guildEvents.setPosters(rows);
  const n=guildEvents.revision;
  guildEvents.setPosters([...rows]);assert.equal(n,guildEvents.revision);
  rows[0].pot=35;guildEvents.setPosters(rows);assert.equal(n+1,guildEvents.revision);
  guildEvents.setPosters([]);
});
test('one room per frame, original door markers and a stable skyline',()=>{
  const root=new T.Group(),row=createGuildRow(root,true);
  assert.equal(row.halls.length,9);
  for(const h of row.halls){
    assert.ok(h.shell.visible&&!h.room);
    if(h.site.empty)assert.ok(root.getObjectByName(h.site.empty));
  }
  const cam=row.halls[0].anchor.position.clone();
  row.update(cam,0);
  assert.equal(row.halls.filter(h=>h.room).length,1);
  row.update(cam,.1,true);
  const rooms=new Set(row.halls.map(h=>h.room));assert.equal(rooms.size,9);
  row.update(new T.Vector3(12000,10,3000),.25);
  assert.ok(row.halls.every(h=>!h.room.visible&&h.shell.visible));
  row.update(cam,.35,true);
  assert.ok(row.halls.every(h=>h.room.visible&&!h.shell.visible&&rooms.has(h.room)));
});
