import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
import {readFileSync} from 'node:fs';
globalThis.location=new URL('http://localhost/?coast=1');
const T=await import('three');
const {buildGuildHall}=await import('../js/island/guildFinish.js');
const {capeEmber,capeBoxes}=await import('../js/island/areas/capeEmber.js');
const {EMBER}=await import('../js/island/areas/southSites.js');
const {coastAreas,keeperStyle}=await import('../js/island/areas/southCoast.js');
const {forgePrompt,EMBER_FORGE}=await import('../js/inventory/forgePosition.js');
test('blacksmith visible on actual production near/high/low/far models, signal props unchanged',()=>{
 const tris=[];
 for(const [low,far] of [[false,false],[true,false],[true,true]]){
  const g=buildGuildHall({id:'cape_ember',dress:(P,_,opts)=>capeEmber(P,opts)},low,far);
  assert.ok(g.userData.signs.includes('BLACKSMITH'));assert.ok(g.userData.signs.includes('CAPE EMBER'));
  const mesh=g.children[0],p=mesh.geometry.attributes.position;
  assert.ok(mesh.geometry.index.count>0);assert.ok(mesh.geometry.index.array.every(i=>i<p.count));
  for(const a of Object.values(mesh.geometry.attributes))assert.ok(a.array.every(Number.isFinite));
  tris.push(mesh.geometry.index.count/3);
  // Actual rendered forge can be seen from front at waist height, but the
  // central approach to Silas is unobstructed by smith props.
  const hitForge=new T.Raycaster(new T.Vector3(EMBER_FORGE.benchX-.53,.82,2.75),new T.Vector3(0,0,-1),0,2);
  assert.ok(hitForge.intersectObject(mesh).length);
  const center=new T.Raycaster(new T.Vector3(0,1,3.2),new T.Vector3(0,0,-1),0,2.2);
  assert.equal(center.intersectObject(mesh).length,0);
 }
 assert.ok(tris[0]>tris[1]&&tris[1]>tris[2],JSON.stringify(tris));
 console.log('Cape Ember actual LOD triangles high/low/far',tris);
});
test('registers original Cape Ember signal ID and coordinates independently of forge',()=>{
 const st=coastAreas.find(a=>a.id===EMBER.id),decks=[],h={INTERACT:[],poi(){},addBox(){},addCirc(){},addDeck(d){decks.push(d);}};
 st.register(h);assert.equal(h.INTERACT.length,1);
 assert.deepEqual(decks.map(d=>d.id),['ember_floor','ember_sill']);
 assert.ok(decks.every(d=>d.y>=EMBER.y));
 const q=h.INTERACT[0];assert.equal(q.id,'cape_ember');assert.equal(q.area,'cape_ember');assert.equal(q.z,EMBER.z+1.85);assert.equal(q.x,EMBER.x);assert.match(q.label,/SILAS WICK.*SIGNAL DRILL/);
 assert.equal(keeperStyle.id,'silas_wick');
 const forge=forgePrompt({site:EMBER,active:true,toHarbor:(x,z)=>[x,z]});
 assert.ok(Math.hypot(q.x-forge.x,q.z-forge.z)>q.r+forge.r);
 // Existing story route uses the exact signal and report-back interaction ID.
 const src=readFileSync(new URL('../js/dock/voyageRules.js',import.meta.url),'utf8');
 assert.match(src,/\['signal','Silas Wick · Cape Ember'.*'cape_ember'\]/);
 assert.match(src,/\['report','Silas Wick · Cape Ember'.*'cape_ember'\]/);
 assert.match(src,/e\.station==='cape_ember'/);
 const old=readFileSync(new URL('../js/island/areas/capeEmber.js',import.meta.url),'utf8');
 assert.ok(old.includes('CAPE EMBER'));
 const bench=capeBoxes.find(b=>b[0]===EMBER_FORGE.benchX);assert.deepEqual(bench.slice(0,4),[EMBER_FORGE.benchX,EMBER_FORGE.benchZ,EMBER_FORGE.w,EMBER_FORGE.d]);
});
