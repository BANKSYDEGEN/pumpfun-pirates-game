import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import './helpers/threeRegister.mjs';
const THREE=await import('three');
globalThis.location=new URL('http://localhost/?coast=1');
const F=await import('../js/island/foot.js');
const COLI=await import('../js/island/coliseum.js');
const {default:mods,_route}=await import('../js/island/areas/route.js');
const {Kit}=await import('../js/island/kit.js');
const sm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
// Exact local revision 36 saved cell offsets; retain the raw owner's edits.
const edits={"74890":-44,"74891":-41,"74892":1,"74904":7,"75301":-25,"75302":-11,"75303":2,"75304":-5,"75305":-1,"75712":-46,"75713":-11,"75714":-35,"75715":-38,"75716":-12,"76123":-39,"76124":-9,"76125":-95,"76126":-102,"76127":-19,"76131":7,"76534":-22,"76535":10,"76536":-155,"76537":-36,"76538":-6,"76542":105,"76543":9,"76945":-4,"76946":-134,"76947":-89,"76948":-14,"77356":3,"77357":-9,"77358":-15,"77359":-1};
const source=readFileSync(new URL('../js/island/foot.js',import.meta.url),'utf8');
function section(a,b,bindings,ret){return Function(...Object.keys(bindings),source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a))).replaceAll('export ','')+'\nreturn '+ret)(...Object.values(bindings));}
const pathDeckY=section('function pathDeckY(','// [perf-plaza]',{},'pathDeckY');
test('casino corner verge follows the existing uphill road on the real walking deck with or without saved edits',()=>{
 for(const saved of [false,true]){
  F.TERRAIN.replace(saved?edits:{});
  let mesh,deck;
  const build=section('const STREET_GRAVEL =','export function buildStreet(',{...F,THREE,COLI,RB_ON:true,X0:-940,Z0:-820,G:4,sm,W:(_,g)=>mesh=g,addDeck:d=>deck=d},'buildStreetGravel');
  assert.equal(build({}).decks,1);
  for(let z=-86;z<=-74;z+=.25){
   const y=F.streetGravelY(6,z),edge=F.streetGravelY(13.8,z);
   assert.ok(Math.abs(edge-y)<.12,`crossfall ${z}: ${edge-y}`);
   const [x,wz]=F.townToWorld(13.8,z);
   assert.ok(Math.abs(pathDeckY(deck,x,wz)-y)<.15,`deck crossfall ${z}`);
  }
  // No changes to the existing cellar floor or raw terrain offsets.
  assert.ok(F.H(...F.townToWorld(18,-80))<5.32);
  assert.deepEqual(F.TERRAIN.dump(),saved?edits:{});
  mesh.dispose();
 }
 F.TERRAIN.replace({});
});
test('retire the actual second cross-course without renumbering other street props',()=>{
 const [x0,z0]=F.townToWorld(F.STREET.x,-58),[x1,z1]=F.townToWorld(F.STREET.x,F.STREET.z1),L=Math.hypot(x1-x0,z1-z0),ux=(x1-x0)/L,uz=(z1-z0)/L;
 _route.street={x0,z0,x1,z1,L,ux,uz,half:F.STREET.half,yaw:Math.atan2(ux,uz),benches:[],board:null};
 const calls=[],add=Kit.prototype.add,build=Kit.prototype.build;
 try{
  Kit.prototype.add=function(g,c,o){if(g.parameters?.width===14&&g.parameters?.depth===1.1){calls.push({pn:this.pn,town:F.worldToTown(o.m.elements[12],o.m.elements[14])})}return add.call(this,g,c,o)};
  Kit.prototype.build=function(){return new THREE.Group()};
  mods.find(m=>m.id==='route_street').build({H:F.H});
  assert.ok(calls.some(c=>Math.abs(c.town[1]+70)<.01));
  assert.ok(!calls.some(c=>Math.abs(c.town[1]+82)<.01));
  const a=calls.find(c=>Math.abs(c.town[1]+70)<.01),b=calls.find(c=>Math.abs(c.town[1]+94)<.01);
  assert.equal(b.pn-a.pn,2,'reserved slot preserves downstream editor IDs');
 }finally{Kit.prototype.add=add;Kit.prototype.build=build}
});
