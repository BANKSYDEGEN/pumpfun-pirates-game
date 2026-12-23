import test from 'node:test';import assert from 'node:assert/strict';import {register}from'node:module';register('./helpers/threeLoader.mjs',import.meta.url);
globalThis.location=new URL('http://localhost/?coast=1');const F=await import('../js/island/foot.js'),t=F.TERRAIN;
test('east shoulder grades blend away from the ledge while preserving the edit datum',()=>{
 let sharp=0,maxLap=0,maxStep=0;
 for(let z=192;z<=228;z+=4)for(let x=96;x<=108;x+=4){const h=F.H(x,z),adj=[F.H(x-4,z),F.H(x+4,z),F.H(x,z-4),F.H(x,z+4)];const lap=Math.abs(h-adj.reduce((a,b)=>a+b,0)/4);if(lap>2.5)sharp++;maxLap=Math.max(maxLap,lap);maxStep=Math.max(maxStep,...adj.map(v=>Math.abs(v-h)/4));}
 assert.ok(sharp<=7,`sharp station count ${sharp}`);assert.ok(maxLap<5.8,`curvature ${maxLap}`);assert.ok(maxStep<5.0,`slope ${maxStep}`);
 const q=t.IDX(...t.cell(104,192)),authored=F.H(104,192),base=t.base(q);
 try{t.set([[q,3.3]]);assert.ok(Math.abs(F.H(104,192)-base-3.3)<.001);}finally{t.set([[q,0]]);}assert.ok(Math.abs(F.H(104,192)-authored)<.001);
});
