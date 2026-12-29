import './helpers/threeRegister.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';
globalThis.location=new URL('http://localhost/?coast=1');
const {pillyStronghold:fort}=await import('../js/island/areas/pillyStronghold.js');
const X=-452,Y=6.5,Z=596;
function cabinets(){const t=[];for(const a of [-1,1])for(const b of [-1,1]){
 t.push({x:57.89*a,z:34.63*b,w:6.23,d:.834,h:b>0?2.21:2.08,wide:true,n:3,side:b});
 t.push({x:67.65*a,z:26*b,w:.852,d:8.94,h:2.01,wide:false,n:4,side:a});
 }return t;}
test('gallery cabinet collision volumes remain the original solid footprints',()=>{
 const cells=[];fort.register({poi(){},addDeck(){},addBox(...a){cells.push(a);}});
 for(const {x,z,w,d,h}of cabinets()){
  const a=cells.find(v=>Math.abs(v[0]-(X+x))<1e-6&&Math.abs(v[1]-(Z+z))<1e-6&&v[2]===w&&v[3]===d);
  assert.ok(a);assert.equal(a[5].walkTop,false);assert.equal(a[5].y1,Y+h);
 }
});
for(const low of [false,true])test('room-facing front is continuous single depth and has no duplicate overdraw (Low '+low+')',()=>{
 const a=fort.build({low}),m=a.near.getObjectByName('pilly_stronghold_masonry'),r=new T.Raycaster(),P=m.geometry.attributes.color;
 a.near.updateWorldMatrix(true,true);
 try{for(const c of cabinets()){
  const {x,z,w,d,wide,side,n}=c,L=wide?w:d,dir=wide?new T.Vector3(0,0,side):new T.Vector3(side,0,0);
  const point=(u,y)=>wide?new T.Vector3(X+x+u,Y+y,Z+z-side*d*.5):new T.Vector3(X+x-side*w*.5,Y+y,Z+z+u);
  const colors=new Set();
  for(let i=0;i<n;i++)for(const [du,y]of [[.28,.61],[.012,.77],[.31,.08]]){
   const u=-L*.5+(i+du)*L/n,p=point(u,y);
   r.set(p.clone().addScaledVector(dir,-.55),dir);r.near=.01;r.far=.75;
   const hits=r.intersectObject(m,false).filter(z=>Math.abs(z.distance-.55)<.002);
   assert.equal(hits.length,1,'continuous unique face '+JSON.stringify({c,u,y,hits:hits.length}));
   const v=hits[0].face.a;colors.add([P.getX(v),P.getY(v),P.getZ(v)].map(x=>x.toFixed(4)).join(':'));
  }
  if(!low)assert.ok(colors.size>=3,'seams and panels have distinct wood finishes');else assert.ok(colors.size<=2,'compact box retains only its top/bottom exposure colors');
 }}finally{a.onDispose();}
});
