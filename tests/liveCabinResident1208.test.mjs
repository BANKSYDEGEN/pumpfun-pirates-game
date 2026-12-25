import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const ctx=new Proxy({}, {get:(_,k)=>k==='createRadialGradient'||k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const {Group}=await import('three');
const {buildQuarters}=await import('../js/captainQuarters.js');
const {disposeShip}=await import('../js/ships.js');
function quarters(wall,lite=true,doorZ=-1.25) {
 const ship=new Group(),route={lower:{top:4.1},door:{z:doorZ,y:1.23,height:2.34}};
 buildQuarters(ship,route,{lite,shadows:false,wallAt:()=>wall,deckY:()=>1.2,aft:-8,split:-3.2});
 const meshes=[];ship.getObjectByName('captain-quarters').traverse(o=>{if(o.isMesh)meshes.push(o)});
 return {ship,route,meshes,geos:meshes.map(o=>o.geometry)};
}
function signature(geos){
 const h=createHash('sha256');
 for(const g of geos){
  for(const [k,a] of Object.entries(g.attributes)){h.update(k);h.update(Buffer.from(a.array.buffer,a.array.byteOffset,a.array.byteLength));}
  const a=g.index.array; h.update(Buffer.from(a.buffer,a.byteOffset,a.byteLength));
 }
 return h.digest('hex');
}
test('10 resident ships across four cabin layouts reuse exact immutable geometry, with independent doors and routes', t=>{
 for(const lite of [true,false]){
  const ships=[],distinct=new Set(),seen=new Map(),hashes=new Map();
  const layouts=[2.11,2.37,2.58,2.8,2.11,2.37,2.58,2.8,2.11,2.58];
  try{
   for(const w of layouts){
    const a=quarters(w,lite);ships.push(a);distinct.add(a.geos[0]);const sig=signature(a.geos);
    if(!seen.has(w)){seen.set(w,a);hashes.set(w,sig);}
    const same=seen.get(w);
    assert.equal(sig,hashes.get(w));
    assert.equal(a.geos.length,same.geos.length);
    for(let i=0;i<a.geos.length;i++)assert.equal(a.geos[i],same.geos[i]);
    if(a!==same){
     assert.notEqual(a.route,same.route);
     assert.notEqual(a.route.room.windows,same.route.room.windows);
     assert.notEqual(a.route.leaves[0].hinge,same.route.leaves[0].hinge);
     same.route.leaves[0].hinge.rotation.y=.3;assert.equal(a.route.leaves[0].hinge.rotation.y,0);
    }
   }
   assert.equal(distinct.size,4);
   t.diagnostic(JSON.stringify({lite,ships:ships.length,layoutBuffers:distinct.size,uniqueHashes:[...hashes.values()]}));
  }finally{for(const a of ships)disposeShip(a.ship);}
 }
});
test('evicted resident cabin re-enters cache safely and last release frees all buffers exactly once',()=>{
 const a=quarters(3.12),b=quarters(3.21),c=quarters(3.32); // A evicted but live
 let disposed=0;
 for(const g of a.geos)g.addEventListener('dispose',()=>disposed++);
 const twin=quarters(3.12);
 assert.equal(a.geos[0],twin.geos[0]);
 // re-evict A
 const d=quarters(3.43),e=quarters(3.54);
 disposeShip(a.ship);disposeShip(a.ship);assert.equal(disposed,0);
 disposeShip(twin.ship);assert.equal(disposed,a.geos.length);
 const re=quarters(3.12);assert.notEqual(re.geos[0],a.geos[0]);assert.equal(signature(re.geos),signature(a.geos));
 for(const q of [b,c,d,e,re])disposeShip(q.ship);
});
