import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.location=new URL('http://localhost/?coast=1');
const {coastLayout}=await import('../js/dock/layout.js');
const {createAmbientLocation,shoreSeaMix}=await import('../js/dock/ambientLocation.js');
const layout=await coastLayout(),F=layout.FM;
const here=createAmbientLocation(layout,{foot:{pois:[]}});
const at=(x,z,y,extra={})=>{const [a,b]=layout.footToHarbor(x,z);return{on:true,onFoot:true,w:{x:a,z:b,y,active:true,...extra}};};
test('actual current Harbor berth landings, midair and moored helm have full ocean bed at all 14 berths',()=>{
 assert.equal(layout.berths.length,14);
 for(const b of layout.berths){
  const [x,z]=layout.harborToFoot(b.ashore.x,b.ashore.z);
  const land=at(x,z,2.907),boat={...land,onFoot:false};
  assert.equal(here(boat).seaMix,1,b.id);
  assert.equal(here(land).seaMix,1,b.id);
  assert.equal(here(at(x,z,4.5,{air:true})).seaMix,1,b.id);
 }
});
test('real authored coastline gives full shore bed, continuous intermediate inland levels, quiet farther land, and full dock return',()=>{
 const values=[];
 for(const x of [-680,-650,-620,-590,-560,-530,-500,-470,-440,-410,-380,-350]){
  const z=-244.6,y=F.H(x,z),distance=F.coastSD(x,z);
  const a={...here(at(x,z,y))};
  assert.equal(a.seaMix,shoreSeaMix(distance));
  values.push({x,z,distance,sea:a.seaMix});
 }
 assert.equal(values[0].sea,1);
 assert.ok(values.some(a=>a.sea>.2&&a.sea<1));
 assert.ok(values.some(a=>a.sea===.2));
 const dock=layout.berths[0].ashore,[x,z]=layout.harborToFoot(dock.x,dock.z);
 assert.equal(here(at(x,z,2.907)).seaMix,1);
 console.log(JSON.stringify(values));
});
