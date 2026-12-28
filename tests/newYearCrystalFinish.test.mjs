import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import './helpers/threeRegister.mjs';
import {createPlaza} from '../js/island/holidayPlaza.js';
import {ballState,newYearTarget} from '../js/holidayCalendar.js';
const tau=2*Math.PI;
function plaza(low){
  const prior=globalThis.document;
  const ctx=new Proxy({createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]??(()=>{})});
  globalThis.document={createElement:()=>({getContext:()=>ctx})};
  try{return createPlaza('newyear',low);}
  finally{if(prior===undefined)delete globalThis.document;else globalThis.document=prior;}
}
function snapshot(group){
  const parts={};let tris=0,verts=0,draws=0;
  group.traverse(o=>{if(!o.isMesh)return;draws++;const g=o.geometry,h=createHash('sha256');
    for(const a of Object.values(g.attributes)){
      assert.ok(a.array.every(Number.isFinite),o.name);
      h.update(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength));
    }
    if(g.index)h.update(Buffer.from(g.index.array.buffer,g.index.array.byteOffset,g.index.array.byteLength));
    parts[o.name]=h.digest('hex');tris+=(g.index?.count??g.attributes.position.count)/3;verts+=g.attributes.position.count;
  });return {parts,tris,verts,draws};
}
const oldHighStation={winter_plaza_trim:'6c14ae4d0897f3a228db06bee9482d6f3b597c5cc0b0f6ed1f66663017c2e0a3',winter_plaza_lamps:'cc488b9fa7bd85298ea2b285fd5aa88be6d4ac0866d447de98835337a92ef513',newyear_clock:'4011a5f469aca638f237e3e9083fab895e6b7fb84d459cb4474d6e2c50625936'};
test('High changes only globe, Low whole plaza geometry/material class/legacy lamp count unchanged',()=>{
  const low=plaza(true),high=plaza(false);
  try{
    const l=snapshot(low.group),h=snapshot(high.group),ball=high.group.getObjectByName('newyear_ball');
    assert.deepEqual(l,{parts:{winter_plaza_trim:'fb7e3b900261de3eee85a33d70f3e94715c83d7050facafeca42290290f55333',winter_plaza_lamps:'d6fc9f47724299db59fbf10dc8868e2b84efb384c239a0941450adc176917765',winter_crystal_trim:'cba510255d8da8cc9dd3e107389e28813583d899834f405d304ae458b0deb848',winter_crystal_lamps:'d459af8f075b8ffb53be2cf09aa3e6da4ee40af3848933402cd327e56a177e6d',newyear_clock:'4011a5f469aca638f237e3e9083fab895e6b7fb84d459cb4474d6e2c50625936'},tris:2864,verts:3948,draws:5});
    const lb=low.group.getObjectByName('newyear_ball');assert.equal(lb.children[0].material.type,'MeshBasicMaterial');assert.equal(lb.children[1].material.type,'ShaderMaterial');
    assert.equal(lb.children[1].geometry.attributes.position.count/4,56);assert.equal(low.group.getObjectByName('newyear_faceted_globe'),undefined);
    for(const [name,hash] of Object.entries(oldHighStation))assert.equal(h.parts[name],hash);
    const b=snapshot(ball);assert.equal(b.tris,2384);assert.equal(b.draws,3);assert.ok(b.verts<9984);
    assert.equal(ball.getObjectByName('winter_crystal_lamps').geometry.attributes.position.count/4,136);
    assert.equal(h.draws,6);assert.ok(h.tris<14254);
  }finally{low.dispose();high.dispose();}
});
test('new facet texcoords and deterministic seed are bounded per triangle and material fog/depth safe',()=>{
  const p=plaza(false);
  try{
    const o=p.group.getObjectByName('newyear_faceted_globe'),g=o.geometry,{position,cell,spark}=g.attributes;
    assert.ok(o.isMesh&&o.userData.noMerge&&o.material.isShaderMaterial&&o.material.fog&&!o.material.transparent&&o.material.depthWrite&&o.material.depthTest);
    assert.ok(!g.index);assert.equal(position.count,3840);assert.equal(cell.count,3840);assert.equal(spark.count,3840);
    for(let k=0;k<position.count;k+=3){
      assert.deepEqual(Array.from(cell.array.slice(k*2,(k+3)*2)),[1,0,0,1,0,0]);
      assert.equal(spark.array[k],spark.array[k+1]);assert.equal(spark.array[k],spark.array[k+2]);assert.ok(spark.array[k]>=0&&spark.array[k]<1);
      for(let j=k;j<k+3;j++)assert.ok(Math.abs(Math.hypot(position.getX(j),position.getY(j),position.getZ(j))-1.862)<1e-5);
    }
    assert.match(o.material.fragmentShader,/fwidth\(edge\)/);assert.match(o.material.fragmentShader,/#include <fog_fragment>/);
  }finally{p.dispose();}
});
test('unchanged carriage trajectory and rotation at local midnight, rehearsal, late join; cosmetic phase periodic; owned resources once',()=>{
  const p=plaza(false),ball=p.group.getObjectByName('newyear_ball'),o=p.group.getObjectByName('newyear_faceted_globe'),u=o.material.uniforms;
  const target=new Date(2027,0,1).getTime(),period=36000,shared=period*123456;
  for(const rehearsal of [0,shared+30000])for(const dt of [-120,-60,-59.9,-30,-1,0,.5,1,24.9,25,86400]){
    const local=target+1000*dt,now=shared+dt*1000, state=ballState(rehearsal?newYearTarget(local)+(now-rehearsal):local,newYearTarget(local));
    p.update(0,now,rehearsal,{x:2,z:4},local);
    assert.ok(Math.abs(ball.position.y-(16.46-9.60*state.drop))<1e-9);
    assert.equal(ball.rotation.y,(now%60000)*tau/30000);
    assert.ok(u.clock.value>=0&&u.clock.value<tau);
    assert.equal(u.midnight.value,state.celebrating?Math.min(1,-2*state.seconds,25+state.seconds):0);
  }
  const local=target-120000;p.update(0,shared-1,0,{},local);const a=u.clock.value;
  p.update(0,shared,0,{},local);const b=u.clock.value;
  assert.ok(Math.abs(Math.sin(13*a+.37)-Math.sin(13*b+.37))<.003);
  assert.ok(Math.abs(Math.cos(-7*a+.37)-Math.cos(-7*b+.37))<.002);
  const lamp=ball.getObjectByName('winter_crystal_lamps'),trim=ball.getObjectByName('winter_crystal_trim'),clock=p.group.getObjectByName('newyear_clock');
  const owned=[o.geometry,o.material,lamp.geometry,lamp.material,trim.geometry,trim.material,clock.geometry,clock.material,clock.material.map],counts=owned.map(()=>0);
  owned.forEach((x,i)=>x.addEventListener('dispose',()=>counts[i]++));p.dispose();assert.deepEqual(counts,counts.map(()=>1));
});
