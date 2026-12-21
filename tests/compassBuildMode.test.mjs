import test from 'node:test';
import assert from 'node:assert/strict';

await import('../tools/roundabout_blender/node/reg.mjs');
const T=await import('three');
const F=await import('../js/island/foot.js');
const {default:hill}=await import('../js/island/areas/hillRound.js');
const atlas=new Proxy({}, {get:()=>[0,0,1,1]});
F.buildStreet(atlas,true,[]);
F.buildInland(atlas,true,[]);
F.buildCoast(atlas,true,[],false);
globalThis.fetch=async()=>({ok:false,status:404});
globalThis.Image=class Image{};
document.baseURI='http://localhost/';
const ctx=new Proxy({},{
  get:(o,k)=>({measureText:()=>({width:80}),createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}}),getImageData:()=>({data:new Uint8ClampedArray(4)})}[k]||(()=>{})),
  set:()=>true
});
const old=document.createElement;
document.createElement=tag=>({...old(tag),getContext:()=>ctx});
const mat=new T.MeshBasicMaterial();
const MATS=new Proxy({}, {get:()=>mat});
// Native v867 baseline key / bounds, unchanged retaining and bridge pieces.
const expected={
  p642:[-428.119,18.306,-97.114,-427.599,19.85,-96.46],
  p700:[-419.025,12.994,-96.72,-417.843,13.744,-96.5],
  p932:[-431.55,22.7,-73.25,-430.45,22.86,-72.15],
  p991:[-287.655,25.864,-76.367,-286.452,28.098,-75.164],
  p992:[-287.797,28.098,-76.509,-286.31,28.318,-75.022]
};
for(const low of [false,true])test('replacement leaves v867 retaining and bridge Build Mode IDs and bounds intact, '+(low?'Low':'High'),()=>{
 const b=hill.build({MATS,OUT:MATS,low,H:F.H,uTime:{value:0}});
 const keys=b.near.getObjectByName('rb_struct_kit').userData.kitItems;
 assert.equal(keys.size,271);
 for(const [id,bounds] of Object.entries(expected)){
  const item=keys.get(id);
  assert.ok(item,id);
  assert.deepEqual([...item.box.min.toArray(),...item.box.max.toArray()].map(x=>+x.toFixed(3)),bounds,id);
 }
 const guide=b.near.getObjectByName('rb_climb_flush_guide').userData.kitItems;
 assert.deepEqual([...guide.keys()],['climb_guide_compass']);
});
