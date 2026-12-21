import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createHash} from 'node:crypto';
import {createRuins} from '../js/island/areas/sunkenRuins.js';
import * as F from '../js/island/foot.js';
import jungle from '../js/island/areas/jungle.js';
const hashes=[
 ['2996cd7d0a050b2d0e39f3ab52b80a9b86d41d3f2db11fd3c4f84e05215a0032','37b1b6798d82a9c8a6a9951b7c9da2d483dab5eda5b341b437f3058a26393981','b503ca4127f71d79ca38fa1ff60b9e9dca948677847bd4c739e008d113182676','19249ef7731e647f244159ba9455f46b1fd84a21bed9b52b6b424206930b9da1'],
 ['518d0e133dd6eb8d19098f2c78d136c25036c93427446abd42666361a73db7ad','73155d860801310139a93b299093c299aee430fd8b7c2d4713d7f83566fdf6fa', '55add399366a965c5eafc63f796e597f7ee654a289d308556c3aa87b8b35a997','bf70f705f870bbaa06700dac79ee656f3b837e1029f28a9cf69387356cbb1dd5']
];
const count=g=>g.children.reduce((n,m)=>n+m.geometry.index.count/3,0);
for(const low of [true,false])test('compact ruins preserves real stone silhouette and materials, no near geometry changed '+low,()=>{
 const r=createRuins({H:F.H,low});
 const {near,far}=r;assert.equal(far.children.length,4);
 for(const [i,m] of near.children.entries()){
  const h=createHash('sha256');for(const a of [m.geometry.index,...Object.values(m.geometry.attributes)])h.update(Buffer.from(a.array.buffer));
  assert.equal(h.digest('hex'),hashes[low?0:1][i],m.name);
  const a=m.geometry,b=far.children[i].geometry;a.computeBoundingBox();b.computeBoundingBox();
  assert.equal(m.material,far.children[i].material);
  assert.ok(b.index.count>0&&b.index.count<a.index.count);
  for(const plane of ['min','max'])assert.ok(a.boundingBox[plane].distanceTo(b.boundingBox[plane])<.31,m.name+' '+plane);
 }
 assert.ok(count(far)<count(near)*.63);
 assert.equal(far.children.every(m=>!m.castShadow),true);
 r.onDispose();
});
test('the two retired block heads have neither old gameplay colliders nor moved editor colliders',()=>{
 const a=new Proxy({}, {get:()=>[0,0,1,1]});F.buildInland(a,true,[]);
 const ids=F.obstacleIds();
 const old=[[72.6,-362.2],[65.4,-352.2]];
 const q=n=>Math.round(n*10).toString(36);
 const edits={};
 for(const [i,[x,z]] of old.entries()){
  const k='ob_c_'+q(x)+'_'+q(z);
  assert.equal(ids.has(k),false);
  edits['!cmod_'+k]={s:'cyl',x:150+i*3,z:-350,r:1.4};
 }
 try{
  F.applyAdminColliders(edits);
  assert.equal(F.ADMIN_COL.cols.filter(c=>c.id.startsWith('!cmod')).length,0);
 }finally{F.applyAdminColliders({})}
 const log={circs:[],retired:[]};
 jungle.register({addCirc:(...a)=>log.circs.push(a),retireRockCirc:(...a)=>log.retired.push(a),addBox(){},poi(){},INTERACT:[]});
 assert.deepEqual(log.retired,old);
 assert.equal(log.circs.filter(([x,z])=>old.some(p=>p[0]===x&&p[1]===z)).length,0);
});
