import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './helpers/bridgeFootFixture.mjs';

for(const low of [true,false])test('Cove hearth retains the six saved stone IDs, original detail ID and geometry budget ('+(low?'Low':'High')+')',()=>{
 const {F,T,scene}=fixture(low),g=scene.getObjectByName('foot_pois'),items=g.userData.kitItems;
 const first=low?314:396;
 const keys=Array.from({length:6},(_,i)=>'p'+(first+i));
 const stone=keys.map(k=>items.get(k));
 const fire=items.get('smugglers-hearth');
 const count=i=>i.ranges.reduce((s,[m,a,n])=>s+n/3,0);
 assert.ok(stone.every(Boolean));assert.ok(fire);
 assert.ok(stone.every(i=>count(i)===80));
 assert.equal(count(fire),96);
 const center=new T.Vector3(304.23,F.H(304.23,261.73),261.73);
 for(const [i,v] of stone.entries()){
  const b=v.box.getCenter(new T.Vector3());
  assert.ok(Math.hypot(b.x-center.x,b.z-center.z)<1.08);
  assert.ok(Math.abs(Math.hypot(b.x-center.x,b.z-center.z)-.729)<.1);
 }
 assert.ok(items.has('p'+(first+6)));
 const expected=new Set(low?[2]:[0,2]),materials=new Set();
 for(const [m,a,n] of fire.ranges){assert.equal(m.name,'island_toon');const attr=m.geometry.attributes.aMat;for(let j=a;j<a+n;j++)materials.add(attr.getX(j));}
 assert.deepEqual(materials,expected);
 for(let a=0;a<Math.PI*2;a+=Math.PI/4){const x=center.x+2*Math.cos(a),z=center.z+2*Math.sin(a);F.setLayer(F.H(x,z));assert.equal(F.waterAt(x,z),null);assert.equal(F.hitCollider(x,z,.48),false);}
 F.setLayer(null);
});
