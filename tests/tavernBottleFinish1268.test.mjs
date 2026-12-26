import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {furnishings} from '../js/tavern/furniture.js';

// Low goldens from exact v1263/v1267 source. High goldens from the final
// production-post verified V4 candidate; exact baseline-versus-candidate
// audit separately proved same calls/topology/RNG, only selected colors,
// glint faces and compact bottle paper-band positions changed.
const colors={box:6,cyl:6,beam:4,ball:6,mesh:3};
const glints=new Set([0x87976e,0xb29662,0x7d9d95,0xbda16d,0xad7d65,0x849b77,0xa4a177]);
const stock=new Set([...glints,0x485a31,0x5e3d20,0x285148,0x775022,0x68392d,0x384b31,0x44472a,0xb17d46,0x995d28]);
const key=o=>crypto.createHash('sha256').update(JSON.stringify(o)).digest('hex');
const gold=[
 [11283,2808491074,'a1db91e87618c37b697b2d732878b71377f378504353f02eb8bb6ada961e2422',1591741761,'e2fd5cccd31cdd8a76bdfc70624597f6941226910cfea3b04b49936e3833d7fb'],
 [91744,3542443035,'e54858f168631cf90dfb016c8b94b55e1e6e0c0f5d0dfd882a20f5a2ed467e78',799321318,'493013a4ccc53903d521bde5a794cdb05e0cb4b17fb2375d1dba3a6b8a99875d'],
 [316982,4019129113,'d1955f25c4668724e90a7d20f8a32894d949d68d7891f4d7fc84c28dcd5f9119',3054051980,'c006467049c6cf001e4883424a8cb91e15b2c7f5bf27b5292bc74bf043f751d7'],
 [93724,2602128871,'ffbf968906ee2e4342f2abf09d28138db1026679ea9a38d2e6b81b222c433ce2',546499522,'0b1cb70ed38971976518c1600ef1fd75401c0b713f3f5b82010a6371d4b8826d'],
];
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
test('all Low tavern prop calls, color, geometry and RNG are byte-equivalent to v1267',()=>{
 for(const [seed0,rng,digest] of gold){const {seed,log}=record(true,seed0);
  assert.equal(seed,rng);assert.equal(log.length,1161);assert.equal(key(log),digest);
 }
});
test('High exact production-reviewed bottle finish and non-degenerate outward glint faces',()=>{
 for(const [seed0,,,rng,digest] of gold){const {seed,log}=record(false,seed0);
  assert.equal(seed,rng);assert.equal(log.length,1510);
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
  assert.equal(variants,7);assert.equal(changed,44);assert.equal(key(log),digest);
 }
});
