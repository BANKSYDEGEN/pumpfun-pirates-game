import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import * as THREE from 'three';
import {addCrew,addLookout,setCrewGear,setLocalCrewGearWhenReady,applyShipCrewRoster} from '../js/crew.js';
function ship(){const root=new THREE.Scene(),body=new THREE.Group(),guns=Array.from({length:16},(_,i)=>({x:i%2?1:-1,y:0,z:i,sx:i%2?1:-1,i:Math.floor(i/2)}));root.add(body);const lod=addCrew(body,{guns,helm:{x:0,y:0,z:5}});body.add(lod);addLookout(body,body,{at:{x:0,y:7,z:0}});return {root,body,lod,mesh:lod.children[0]};}
const chunks={uniformEmpty:true,gear:{},colors:null};
test('owner crew wardrobe stages one seat per frame then publishes identical full-ship geometry',async()=>{
 const a=ship(),b=ship(),original=b.mesh.geometry;let frames=0;
 setCrewGear(a.body,chunks,'same');
 assert.equal(await setLocalCrewGearWhenReady(b.body,chunks,'same',()=>true,async()=>{frames++;assert.equal(b.mesh.geometry,original);}),true);
 assert.equal(frames,b.lod.userData.seats.length+1);
 assert.equal(b.lod.userData.gearTag,'same');
 assert.deepEqual(b.mesh.geometry.index.array,a.mesh.geometry.index.array);
 for(const k of Object.keys(a.mesh.geometry.attributes))assert.deepEqual(b.mesh.geometry.attributes[k].array,a.mesh.geometry.attributes[k].array,k);
});
test('closing/reverting/new roster invalidates old crew wardrobe work without swapping partial geometry',async()=>{
 const a=ship(),old=a.mesh.geometry;let n=0,valid=true;
 assert.equal(await setLocalCrewGearWhenReady(a.body,chunks,'old',()=>valid,async()=>{if(++n===3)valid=false;}),false);
 assert.equal(old,a.mesh.geometry);assert.notEqual(a.lod.userData.gearTag,'old');
 n=0;assert.equal(await setLocalCrewGearWhenReady(a.body,chunks,'obsolete',()=>true,async()=>{if(++n===3)applyShipCrewRoster(a.body,{'port:1':'mara'});}),false);
 assert.notEqual(a.lod.userData.gearTag,'obsolete');
 assert.equal(await setLocalCrewGearWhenReady(a.body,chunks,'latest',()=>true,async()=>{}),true);
 assert.equal(a.lod.userData.gearTag,'latest');
});
test('release invalidates active preview before input unlock and checks validity at each awaited boundary',()=>{
 const s=readFileSync(new URL('../js/gearThumbs.js',import.meta.url),'utf8'),p=readFileSync(new URL('../js/gearColorPicker.js',import.meta.url),'utf8'),shop=readFileSync(new URL('../js/islandShop.js',import.meta.url),'utf8');
 assert.match(s,/jobCurrent = job => job.epoch === workEpoch/);
 const r=s.slice(s.indexOf('async function renderOne'),s.indexOf('function sharedStill'));
 assert.ok((r.match(/if\(!current\(\)\)return null/g)||[]).length>=4);
 assert.match(p,/previewActive:\(\)=>id===serial&&root.isConnected/);
 assert.match(s,/\+\+workEpoch/);
 assert.match(s,/requestAnimationFrame\(\(\) => requestAnimationFrame\(finish\)\)/);
 const close=shop.slice(shop.indexOf('export function closeShop()'));
 assert.ok(close.indexOf('releaseGearPreviews()')<close.indexOf("classList.remove('shop-open')"));
});
