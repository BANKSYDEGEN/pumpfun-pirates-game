import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import './helpers/threeRegister.mjs';
const T=await import('three');
const {createFireworkShow,showSeconds}=await import('../js/island/holidayFireworks.js');
const START=100000,target=new Date(2027,0,1).getTime();
const fixture=()=>Array.from({length:6},(_,i)=>({id:'fixture'+i,x:15*i,y:5+i,z:7*i,delay:.17*i,seed:i*7,spread:23,rise:35,radius:10}));
const camera={x:0,z:0};
const tick=(show,sec,where=camera)=>show.update(START+sec*1000,.5,START,where,target-1e9);
const hash=(a,n)=>createHash('sha256').update(Buffer.from(a.buffer,a.byteOffset,n*4)).digest('hex');
const bounds=[
 [0,32,68],[.45,192,749],[2.05,390,2803],[18.47,774,5811],[22.08,675,6011],[24.999,0,476]
];
// Exact live v1291 color fingerprints, only for unaffected lanes.
const goldens={
 'newyear:true':[
  'bde47ab1efca37b1314f50e9ec1ab2283576ed4eea5cadb47ecf53a500c5f722',
  'fe297f2bf54ba88e85d6c07c24547f8d888e08e783930619428842e546401ea1'],
 'july:true':[
  '5a4a947b005fab8c2d95b3c26fe1e170cf557bca6b5cc4f6ce670de45dc2c5f5',
  'a7c8679ceb067cf174410e92e2e1a90a7e79eeb4b3f0e6bd27310cde9b2da225'],
 'july:false':[
  '5ca01181354a213892715f805a5a4ae131dfb4f046c57e93fb39eac2eeec7040',
  '6f9506023f728ed1ca8838912313af7e7b5b3be7ddaaa4132077bb91b21320cb']
};
for(const theme of ['newyear','july'])for(const low of [true,false]){
 test('original point budget, launch cadence, disposal and legacy colors '+theme+' low='+low,()=>{
  const root=new T.Group(),show=createFireworkShow(root,theme,low,fixture());
  tick(show,-1);assert.equal(root.children.length,0);tick(show,0);
  const p=root.children[0],g=p.geometry,m=p.material;
  assert.ok(p.isPoints&&m.transparent&&!m.depthWrite&&m.blending===T.AdditiveBlending&&m.premultipliedAlpha&&m.toneMapped===false);
  assert.deepEqual(Object.keys(g.attributes),['position','color']);
  assert.equal(g.attributes.position.count,low?960:8704);
  assert.equal(g.attributes.color.count,g.attributes.position.count);
  assert.match(m.vertexShader,/gl_PointSize=clamp\(595\.\/max\(8\.,-p\.z\),3\.,14\.\)/);
  const enhanced=theme==='newyear'&&!low;
  assert.equal(m.fragmentShader.includes('float hot=max(tint.r,max(tint.g,tint.b))'),enhanced);
  for(const [i,[sec,l,h]] of bounds.entries()){
   tick(show,sec);assert.equal(root.children.length,1);
   assert.equal(g.drawRange.count,low?l:h,sec+' point count');
   assert.equal(g.drawRange.start,0);
   assert.equal(p.visible,g.drawRange.count>0);
   if((i===1||i===3)&&!enhanced)assert.equal(hash(g.attributes.color.array,g.drawRange.count*3),goldens[theme+':'+low][i===1?0:1]);
   // Exact original sample centroid for the first burst, then a late finale
   // ray ensures the trajectory and gravity were not changed.
   if(i===0)assert.ok(Math.abs(g.attributes.position.getY(0)-43.85)<1e-4);
   if(i===3)assert.ok(Math.abs(g.attributes.position.getY(0)-(low?23.9209766388:15.9545526505))<1e-4);
  }
  const watched=[g,m];let disposed=0;watched.forEach(x=>x.addEventListener('dispose',()=>disposed++));
  tick(show,25);assert.equal(root.children.length,0);assert.equal(disposed,2);show.dispose();assert.equal(disposed,2);
 });
}
test('Hot colored shell heads, warmer existing trail slots, same deterministic absolute samples',()=>{
 const one=fixture().slice(0,1),root=new T.Group(),s=createFireworkShow(root,'newyear',false,one);
 const sample=()=>{const g=root.children[0].geometry,n=g.drawRange.count;return {p:g.attributes.position.array.slice(0,3*n),c:g.attributes.color.array.slice(0,3*n),n};};
 tick(s,.30);const a=sample();
 // First ray is the accent color cyan. Normalize by green so the changing
 // trail energy does not masquerade as changing hue.
 const red=i=>a.c[i*3]/a.c[i*3+1];
 assert.ok(red(0)<red(1)&&red(1)<red(2)&&red(2)<red(3),'trail warms toward amber');
 const blue=i=>a.c[i*3+2]/a.c[i*3+1];
 assert.ok(blue(0)>blue(3),'tail has less cool blue');
 tick(s,19.55);tick(s,.30);let b=sample();assert.deepEqual(a,b,'scrubbing exact stable');
 tick(s,.30,{x:6000,z:6000});assert.equal(root.children.length,0);
 tick(s,.30);assert.deepEqual(sample(),a,'late arrival/recreated buffers exact');
 s.dispose();
});
test('Absolute local midnight, shared rehearsal, nightly and unsupported themes unchanged',()=>{
 for(const phase of [.5,.9,.1]){
  assert.equal(showSeconds('newyear',1234,phase,0,target-1),-1);
  assert.equal(showSeconds('newyear',1234,phase,0,target),0);
  assert.equal(showSeconds('newyear',1234,phase,0,target+24999),24.999);
  assert.equal(showSeconds('newyear',1234,phase,0,target+25000),-1);
 }
 assert.equal(showSeconds('newyear',START+1450,.5,START,target-5e8),1.45);
 assert.equal(showSeconds('newyear',90000+1000,.8,0,target-5e8),1);
 assert.equal(showSeconds('newyear',90000+1000,.5,0,target-5e8),-1);
 assert.equal(showSeconds('july',90000+1000,.8,0,target-5e8),1);
 assert.equal(showSeconds('halloween',START+1,.8,START,target),-1);
});
