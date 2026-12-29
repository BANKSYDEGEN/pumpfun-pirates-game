import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {furnishings} from '../js/tavern/furniture.js';
import {casks} from '../js/tavern/layout.js';

// Exact v1354 baseline prop-call digests, excluding only authored cask
// shells and decorative stave seams intentionally refitted in v1355.
// The original RNG seed, every other prop, and bottle/glint geometry still
// have to match byte-for-byte. The cask geometry has its own focused test.
const colors={box:6,cyl:6,beam:4,ball:6,mesh:3};
const glints=new Set([0x87976e,0xb29662,0x7d9d95,0xbda16d,0xad7d65,0x849b77,0xa4a177]);
const stock=new Set([...glints,0x485a31,0x5e3d20,0x285148,0x775022,0x68392d,0x384b31,0x44472a,0xb17d46,0x995d28]);
const key=o=>crypto.createHash('sha256').update(JSON.stringify(o)).digest('hex');
const gold=[
 [11283,2808491074,'eefa24c9f22b79b06ef3130524424903078e856841bb2960ed55f671f6b8b04a',1591741761,'cbb01db9049eb245bfa2c4322b5c7a4ec21a5fccf412992b47a84c77a039215a'],
 [91744,3542443035,'c463de442a0467213e0dcdc0c0f89068ca806f891a651d890a69565ba26d05c3',799321318,'b0274d7a715a6a2708e4058b0252d3f3e8fc51dea2aab3a2c3b8364f189280d2'],
 [316982,4019129113,'c7fe9ab98be0f069d36081f2c4dffd38abb3168dc27c60ddf6253bc8767ed556',3054051980,'b6dcf24e239abac05ebdd221c88975baba35e36abff5e1e6bab9f3b770594b13'],
 [93724,2602128871,'d73fd148c50ce82eaabaa9fc3c10d2cdf86ae30bf979df88de4b4fd7b1035a02',546499522,'b5a870e965c6af2948a2268f948e74fbe2133e1f542cd21e9e12352c80d86bc5']
];
function caskShell(e,low){
 const q=e.geom,near=(p,x,z)=>Math.hypot(p[0]-x,p[2]-z)<=.62&&p[1]>=.007&&p[1]<=1.322;
 if(e.name==='cyl')return casks.some(([x,z])=>q[0]===x&&q[2]===z&&(q[1]===.34||q[1]===.995));
 if(e.name==='beam')return !low&&casks.some(([x,z])=>near(q[0],x,z)&&near(q[1],x,z)&&((q[0][1]===.015&&q[1][1]===.675)||(q[0][1]===.675&&q[1][1]===1.32))&&q[2]===.012&&q[3]===.01);
 if(e.name==='mesh'&&q[3]==='wood'&&[55,105,336].includes(q[0].length/3))return casks.some(([x,z])=>{for(let i=0;i<q[0].length;i+=3)if(!near(q[0].slice(i,i+3),x,z))return false;return true;});
 return false;
}
function record(low,seed0){
 let seed=seed0,log=[];
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 const hooks=Object.fromEntries(Object.entries(colors).map(([name,c])=>[name,(...a)=>{
  if(a[c+1]!=='dial')rand();
  log.push({name,c:a[c],geom:a.filter((_,i)=>i!==c)});
 }]));
 furnishings({...hooks,low,rand});
 return {seed,log};
}
test('all other Low tavern prop calls, color, geometry and RNG match the prior live build',()=>{
 for(const [seed0,rng,digest] of gold){const {seed,log}=record(true,seed0);
  assert.equal(seed,rng);assert.equal(log.length,1154);const unchanged=log.filter(e=>!caskShell(e,true));assert.equal(unchanged.length,1147);assert.equal(key(unchanged),digest);
 }
});
test('High exact production-reviewed bottle finish and non-degenerate outward glint faces',()=>{
 for(const [seed0,,,rng,digest] of gold){const {seed,log}=record(false,seed0);
  assert.equal(seed,rng);assert.equal(log.length,1314);const unchanged=log.filter(e=>!caskShell(e,false));assert.equal(unchanged.length,1300);
  let changed=0,variants=0;
  log.forEach(e=>{
   if(stock.has(e.c))changed++;
   if(e.name==='mesh'&&glints.has(e.c)){
    const [pos,ix,uv]=e.geom;variants++;
    assert.ok(pos.every(Number.isFinite)&&uv.every(Number.isFinite));
    for(let j=0;j<ix.length;j+=3){const [a,b,c]=ix.slice(j,j+3).map(i=>pos.slice(i*3,i*3+3));
     const u=b.map((x,k)=>x-a[k]),v=c.map((x,k)=>x-a[k]);
     const normalX=u[1]*v[2]-u[2]*v[1];
     assert.ok(Math.hypot(normalX,u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])>1e-7);
     assert.ok(normalX<0,'reflection is backfacing/culls from patron-side -X');
    }
    return [e.name,'glint',ix,pos.length,uv.length];
   }

  });
  assert.equal(variants,7);assert.equal(changed,44);assert.equal(key(unchanged),digest);
 }
});
