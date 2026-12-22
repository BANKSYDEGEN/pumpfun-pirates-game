import {test} from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);
const THREE=await import('three');
const {default:fort,FORT,FORT_BATTERY,GRAND,fortCameraFraction,buildFortFar}=await import('../js/island/areas/fort.js');
const H=()=>20;
function contract(){
 const decks=[],bridges=[],props=[],interactions=[];
 fort.register({H,addDeck:d=>decks.push(d),addHighBridge:d=>bridges.push(d),addBox:(...a)=>props.push(a),
   addCirc:(...a)=>props.push(a),poi(){},INTERACT:interactions});
 return {decks,bridges,props,interactions};
}
const materials={MATS:{toon:new THREE.MeshBasicMaterial()},OUT:{plain:new THREE.MeshBasicMaterial()},H};
test('grand stair replaces the War Room without taking away the chart, flag, spyglass or zipline',()=>{
 const c=contract(),by=(arr,n)=>arr.find(o=>o.id===n);
 assert.deepEqual(fort.rect,[-437,-395,-73,-31]);
 assert.deepEqual(fort.terrain.pads,[[-421,-395,-57,-31,36]]);
 assert.match(by(c.interactions,'fort_table').label,/COURTYARD CHART/);
 assert.ok(by(c.interactions,'fort_table').x<FORT.keep.x-FORT.keep.half);
 assert.deepEqual(c.interactions.slice(1).map(o=>o.id),['fort_flag','fort_spyglass']);
 assert.equal(by(c.decks,'fort_landing').y,31);
 assert.equal(by(c.decks,'fort_rampart_stair').yb,42);
 assert.equal(by(c.bridges,'fort_gate_bridge').yAt(),42);
 assert.ok(by(c.decks,'fort_zip_balc'));
 assert.ok(!c.props.some(a=>a.length===3 && a[0]===FORT.keep.x && a[1]===FORT.keep.z && a[2]===1.4));
 assert.match(fort.activate({id:'fort_table'},0,{mapSpot:()=> 'TREASURE'}),/TREASURE/);
 const stair=by(c.decks,'fort_grand_stair'),pass=by(c.decks,'fort_battery_pass');
 assert.ok(Math.abs(stair.hw*2-3.20)<1e-8);
 assert.equal(stair.prof.length,29);
 assert.equal(stair.yb,42);
 assert.ok(pass.minLayer>41&&pass.minLayer<42);
 assert.ok(pass.x-pass.hw<-417.9&&pass.x+pass.hw>-417.0);
 assert.equal(FORT_BATTERY.length,4);
 for(const g of FORT_BATTERY){
   assert.ok(g.x<g.sx&&g.sx<pass.x&&g.rest===-Math.PI/2);
   assert.ok(c.props.some(v=>v[0]===g.x&&v[1]===g.z&&v[5]?.y0===42));
 }
});
for(const low of [false,true])test('stair, headroom, cannon line and horizon budget: '+(low?'Low':'High'),()=>{
 const c=contract(),far=buildFortFar(materials);
 const b=fort.build({...materials,low,farPreview:far});assert.equal(b.far,far);
 const mesh=[];b.near.traverse(o=>{if(o.isMesh)mesh.push(o);});b.near.updateMatrixWorld(true);
 const ids=new Set(mesh.flatMap(o=>o.userData.kitItems?[...o.userData.kitItems.keys()]:[]));
 for(const part of ['fort_curtain_facings','fort_gate_voussoirs','fort_processional_court','fort_bastion_coping'])assert.ok(ids.has(part),part);
 assert.ok(!ids.has('fort_war_room_chart_suite'));
 const V=(...p)=>new THREE.Vector3(...p);
 const hit=(p,d,far)=>new THREE.Raycaster(V(...p),V(...d).normalize(),0,far).intersectObjects(mesh);
 for(const m of mesh)assert.ok(m.geometry.attributes.position.array.every(Number.isFinite),m.name);
 const G=GRAND,stair=c.decks.find(d=>d.id==='fort_grand_stair');
 for(const z of [-45.35,-44,-42.65])stair.prof.forEach((y,i)=>{
   const x=G.x0+(i+.5)*(G.x1-G.x0)/G.n;
   const down=hit([x,y+1.65,z],[0,-1,0],1.8);
   assert.ok(down[0]&&Math.abs(down[0].point.y-y)<.03,JSON.stringify({x,y,z,got:down[0]?.point.y}));
   assert.equal(hit([x,y+.05,z],[0,1,0],2.10).length,0,'clear headroom');
 });
 for(const g of FORT_BATTERY) for(const yaw of [g.rest-.12,g.rest,g.rest+.12])for(const pitch of [.075,.167]){
   const sy=Math.sin(yaw),cy=Math.cos(yaw), cp=Math.cos(pitch);
   assert.equal(hit([g.x+.15*sy,g.y+1.2,g.z+.15*cy],[sy*cp,Math.sin(pitch),cy*cp],12).length,0,JSON.stringify({g,yaw,pitch}));
 }
 const routeRays=[
   [[-427,38,-44],[1,0,0],8],
   [[-402.6,43.5,-35.4],[0,0,-1],4.9],
   [[-401.15,43.5,-44],[1,0,0],5],
 ];
 for(const [p,d,len] of routeRays)assert.equal(hit(p,d,len).length,0,JSON.stringify(p));
 const farMesh=[];far.traverse(o=>{if(o.isMesh)farMesh.push(o);});assert.equal(farMesh.length,1);
 assert.ok(farMesh[0].geometry.attributes.position.count/3<=340);
});
test('gallery floor is layer-aware and its camera guards still keep the two doorways open',()=>{
 const c=contract(),d=c.decks.filter(o=>o.id.startsWith('fort_upper_'));
 assert.ok(d.every(o=>o.y===42 && o.minLayer>41&&o.minLayer<42));
 assert.equal(c.decks.find(o=>o.id==='fort_rampart_stair').prof.length,32);
 assert.ok(!d.some(o=>Math.abs(FORT.keep.x-o.x)<o.hw&&Math.abs(FORT.keep.z-o.z)<o.hl),'stair light well');
 assert.equal(fortCameraFraction(-402.6,43.5,-35.4,-402.6,43.5,-40.3),1,'north gallery arch remains available');
 assert.equal(fortCameraFraction(-401.1,43.5,-44,-397.7,43.5,-44),1,'east gallery arch remains available');
});
