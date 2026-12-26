import './helpers/threeRegister.mjs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
const T=await import('three');
const {masonryBatch}=await import('../js/beaconSurface.js');
const {roostHouse,roostHouseBoxes,roostLockers}=await import('../js/island/areas/roostHouse.js');
const sha=s=>createHash('sha256').update(s).digest('hex');
const palette={ox:0x53151c,paint:0x9b2521,fire:0xba392d};
const digest=ts=>sha(ts.map(t=>t.key).sort().join('\n'));
function collect(low,far) {
  const calls=[],batch=masonryBatch({low,far});
  const P=new Proxy({}, {get(_,key){return (...args)=>{calls.push([key,...args]);return batch[key]?.(...args);}}});
  roostHouse(P,{low,far,palette,name:'The Red Rook'});
  const g=batch.finish(),I=g.index.array,p=g.attributes.position,entries=Object.entries(g.attributes),tri=[];
  for(let i=0;i<I.length;i+=3){
    const points=[],payload=[];
    for(let j=0;j<3;j++){
      const k=I[i+j];
      points.push([p.getX(k),p.getY(k),p.getZ(k)]);
      payload.push(entries.map(([n,a])=>[n,...Array.from(a.array.slice(k*a.itemSize,(k+1)*a.itemSize)).map(v=>Math.round(v*1e5))]));
    }
    assert.ok(points.flat().every(Number.isFinite));
    tri.push({points,key:JSON.stringify(payload)});
  }
  g.dispose();
  return {calls,tri};
}
const hardware=([x,y,z])=>Math.abs(Math.abs(x)-4.2)<=.091&&y>=.475-1e-5&&y<=.773&&z>=-5.716-.455&&z<=-5.716-.399;
test('Low and far roost house emitter and merged triangles match v1269 exactly',()=>{
  for(const [low,far,count,num,callHash,triHash] of [
    [true,false,727,6084,'6c2fa1e52bf1c7017ae2f956f0304493178fa6eaafdfe7586ea8076909f159ed','b639c3299d59f4cafebd29b3c6b9bede19d7ecdc0d3c00be01a12a286bd85a07'],
    [true,true,66,520,'50c7d6851bf285b943aaa25c606edf244509eee8cc63dbd0cb7d8602b0615d73','7d50bf1a235d38ae7e76c506abfda8952a8624302096ead14a2fed355910d6d8'],
    [false,true,66,520,'50c7d6851bf285b943aaa25c606edf244509eee8cc63dbd0cb7d8602b0615d73','7d50bf1a235d38ae7e76c506abfda8952a8624302096ead14a2fed355910d6d8']
  ]){
    const {calls,tri}=collect(low,far);
    assert.equal(calls.length,count);assert.equal(tri.length,num);
    assert.equal(sha(JSON.stringify(calls)),callHash);assert.equal(digest(tri),triHash);
  }
});
test('High latch hardware stays within the existing front envelope; every other triangle and surveyed collider remains exact',()=>{
  const {tri}=collect(false,false);
  const inScope=tri.filter(t=>t.points.every(hardware)),outside=tri.filter(t=>!t.points.every(hardware));
  assert.equal(tri.length,14250); // +178 triangles for two lockers
  assert.equal(inScope.length,258);assert.equal(outside.length,13992);
  assert.equal(digest(outside),'ef0e9c59481b46d3745504b6a4da456bf4ff4b88c71e9f414ec2d6f3bbebcd80');
  for(const {points} of inScope){
    const [a,b,c]=points.map(v=>new T.Vector3(...v));
    assert.ok(b.sub(a).cross(c.sub(a)).length()>1e-9,'zero-area hardware face');
  }
  assert.equal(sha(JSON.stringify(roostHouseBoxes)),'11d3334f07f882ccf3b3b71358b11edcc465bb83069ac45878439e1e12e9f227');
  assert.equal(sha(JSON.stringify(roostLockers)),'51782763321f2f67b88ca082a43ae0b643d7498c0f03487826a01ff86568d8f7');
});
