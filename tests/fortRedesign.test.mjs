import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import fort, { FORT, buildFortFar } from '../js/island/areas/fort.js';

const H=()=>20;
function contract(){
 const decks=[],bridges=[],props=[],interactions=[];
 fort.register({H,addDeck:d=>decks.push(d),addHighBridge:d=>bridges.push(d),addBox:(...a)=>props.push(a),
   addCirc:(...a)=>props.push(a),poi(){},INTERACT:interactions});
 return {decks,bridges,props,interactions};
}
const materials = { MATS:{toon:new THREE.MeshBasicMaterial()},OUT:{plain:new THREE.MeshBasicMaterial()},H };
const decoration=['fort_curtain_facings','fort_gate_voussoirs','fort_processional_court','fort_war_room_chart_suite','fort_bastion_coping'];

test('castle makeover keeps the stairs, bridge, courtyard and original interaction anchors',()=>{
 const c=contract(),by=(arr,n)=>arr.find(o=>o.id===n);
 assert.deepEqual(fort.rect,[-437,-395,-73,-31]);
 assert.deepEqual(fort.terrain.pads,[[-421,-395,-57,-31,36]]);
 assert.deepEqual(c.interactions.map(o=>[o.id,+o.x.toFixed(2),+o.z.toFixed(2)]),[
  ['fort_table',-406.8,-44],['fort_flag',-412.8,-50],['fort_spyglass',-394.7,-30.7],
 ]);
 assert.equal(by(c.decks,'fort_landing').y,31);
 assert.equal(by(c.decks,'fort_rampart_stair').yb,42);
 assert.equal(by(c.bridges,'fort_gate_bridge').yAt(),42);
 assert.ok(by(c.decks,'fort_zip_balc'));
 assert.ok(c.props.some(a=>a.length===3 && a[0]===FORT.keep.x && a[1]===FORT.keep.z && a[2]===1.4));
});
for(const low of [false,true])test(`authored castle dresses the entire route and stays open on ${low?'Low':'High'}`,()=>{
 contract();
 const far=buildFortFar(materials);
 const b=fort.build({...materials,low,farPreview:far});assert.equal(b.far,far);
 const mesh=[];b.near.traverse(o=>{if(o.isMesh)mesh.push(o);});
 const ids=new Set(mesh.flatMap(o=>o.userData.kitItems?[...o.userData.kitItems.keys()]:[]));
 for(const part of decoration)assert.ok(ids.has(part),part);
 for(const m of mesh)for(const p of m.geometry.attributes.position.array)assert.ok(Number.isFinite(p));
 const rays=[
  {p:[-427,38,-44],d:[1,0,0],len:8},
  {p:[-412,38,-44],d:[1,0,0],len:5.4},
  {p:[-407.1,39.2,-47.8],d:[0,1,0],len:13},
 ];
 b.near.updateMatrixWorld(true);
 for(const {p,d,len} of rays){
  const ray=new THREE.Raycaster(new THREE.Vector3(...p),new THREE.Vector3(...d),0,len);
  assert.equal(ray.intersectObjects(mesh).length,0,JSON.stringify(p));
 }
 const farMesh=[];far.traverse(o=>{if(o.isMesh)farMesh.push(o);});
 assert.equal(farMesh.length,1);
 assert.ok(farMesh[0].geometry.attributes.position.count/3<=340);
});
