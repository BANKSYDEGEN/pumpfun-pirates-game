import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const {npcUltraEnabled,selectNpcUltra,NPC_ULTRA_DETAIL,npcV9Budget}=await import('../js/npc/ultraNpcDetail.js');
test('desktop High/Ultra qualify at 2/4 actor cap; phone/compact never request extra rig',()=>{
 assert.equal(npcUltraEnabled({ultra:true,phoneMode:false,compact:false}),true);
 assert.equal(npcUltraEnabled({nativeTex:true,phoneMode:false,compact:false}),true);
 assert.equal(npcV9Budget({nativeTex:true}),2);assert.equal(npcV9Budget({ultra:true}),4);
 for(const f of [{ultra:false},{ultra:true,phoneMode:true},{ultra:true,compact:true},{nativeTex:true,phoneMode:true},{nativeTex:true,compact:true}])assert.equal(npcUltraEnabled(f),false);
});
test('bounded nearest budget, retain with hysteresis, hidden/far cannot consume slot and pending counts',()=>{
 const rows=[{id:'hidden',distance:Infinity,high:true},{id:'far',distance:24,high:true},{id:'held',distance:18,high:true},{id:'pending',distance:14.5,pendingHigh:true},
  ...[1,3,5,7,9,11,13,14.5].map(distance=>({id:String(distance),distance}))];
 assert.equal(NPC_ULTRA_DETAIL.max,4);
 assert.deepEqual(selectNpcUltra(rows).map(e=>e.id),['1','3','5','7']);
 assert.deepEqual(selectNpcUltra(rows.filter(e=>e.distance>=13)).map(e=>e.id),['pending','13','held']);
});
test('global Ultra budget waits until arrival and limits actual promotions/demotions',async t=>{
 const THREE=await import('three');
 const {registerNpcUltra,tickNpcUltra,npcUltraDiagnostics}=await import('../js/npc/ultraNpcDetail.js');
 const {gfxFlags}=await import('../js/phoneMode.js');
 const before={...gfxFlags},doc=globalThis.document;
 globalThis.document={hidden:false,documentElement:{dataset:{arrival:'joining'}}};
 Object.assign(gfxFlags,{ultra:true,phoneMode:false,compact:false});
 t.after(()=>{Object.assign(gfxFlags,before);if(doc===undefined)delete globalThis.document;else globalThis.document=doc;});
 const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(),events=[],stops=[];
 for(let i=0;i<7;i++){const root=new THREE.Group();root.name='actor'+i;root.position.x=i*2;scene.add(root);
   stops.push(registerNpcUltra(root,async(high,valid)=>{if(!valid())return false;events.push([i,high]);return true;}));}
 t.after(()=>stops.forEach(f=>f?.()));
 let now=100;t.mock.method(performance,'now',()=>now);
 const tick=async(time)=>{now=time;tickNpcUltra(cam);await new Promise(r=>setImmediate(r));};
 await tick(100);await tick(2100);assert.equal(events.length,0);
 document.documentElement.dataset.arrival='off';await tick(2200);await tick(3000);assert.equal(events.length,0);
 for(const time of [3800,4050,4300,4800,5300,5800])await tick(time);
 assert.equal(events.filter(x=>x[1]).length,4);assert.equal(npcUltraDiagnostics().high,4);
 cam.position.x=50;for(const time of [6300,6800,7300,7800,8300])await tick(time);
 assert.equal(npcUltraDiagnostics().high,0);assert.equal(events.filter(x=>!x[1]).length,4);
});
