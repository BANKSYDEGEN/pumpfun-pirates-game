import test from 'node:test';
import assert from 'node:assert/strict';
await import('../tools/roundabout_blender/node/reg.mjs');
const T=await import('three');
const C=await import('../js/island/coliseum.js');
const {Kit}=await import('../js/island/kit.js');
const {t2w}=await import('../js/island/coast.js');

for (const low of [true,false]) test('finite textured arena, clear hall and deck registration, low='+low,()=>{
  const k=new Kit(), decks=[], boxes=[];
  C.buildArt({
    k,low,F:[],C:{},T:t2w,H:()=>8.5,
    W:(kit,g,c,mat,m)=>kit.add(g,c,{mat,m,outline:false}),
    box:(...a)=>new T.BoxGeometry(...a),cyl:(...a)=>new T.CylinderGeometry(...a),
    addBox:(x,z,w,d,yaw)=>boxes.push({x,z,w,d,c:Math.cos(yaw),s:Math.sin(yaw)}),
    addCirc(){},addDeck:d=>decks.push(d)
  });
  const r=k.build({toon:new T.MeshBasicMaterial()},{});
  const custom=r.children.filter(m=>m.userData.visualSection?.startsWith('coliseum_'));
  assert.equal(custom.length,5);
  let count=0;
  for(const m of custom){
    const g=m.geometry;
    assert.ok(m.userData.noMerge && Number.isFinite(g.boundingSphere.radius),m.name);
    assert.ok(m.material.isMeshStandardMaterial);
    assert.ok(g.attributes.position.array.every(Number.isFinite),m.name);
    assert.ok(g.attributes.normal.array.every(Number.isFinite),m.name);
    if(/seal|mark/.test(m.name))assert.equal(g.attributes.position.count,g.attributes.uv.count);
    count+=g.attributes.position.count/3;
  }
  console.log({low,triangles:count,arenaDrawGroups:custom.length,deckCount:decks.length});
  const hall=decks.find(d=>d.id==='coli_main');
  assert.ok(hall);
  assert.ok(decks.filter(d=>d.id?.startsWith('coli_stand_')).length>0);
  assert.equal(C.COLISEUM_CREW_SEATS.length,24);
  for(let i=0;i<=290;i++)for(const z0 of [-2,-1,0,1,2]){
    const lx=C.MAIN_GATE.lx+i/10,lz=C.MAIN_GATE.lz+z0;
    const [x,z]=t2w(lx,lz);
    assert.ok(Math.abs(hall.yAtO(i/10,-z0)-C.mainY(lx,lz))<.001);
    for(const b of boxes){
      const u=Math.abs((x-b.x)*b.c-(z-b.z)*b.s)-b.w*.5;
      const v=Math.abs((x-b.x)*b.s+(z-b.z)*b.c)-b.d*.5;
      if(u<.45&&v<.45)assert.ok(Math.hypot(Math.max(0,u),Math.max(0,v))>=.45);
    }
  }
});
