import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {patchCrewGunnerOrigins} from '../js/ships.js';
import {readFileSync} from 'node:fs';

function legacy(O,I,slots){
  const key=(sx,i)=>`${sx>0?1:-1}:${i}`,M=new Map(slots.map(g=>[key(g.sx,g.i),g]));
  for(let v=0;v<I.count;v++)if(I.getX(v)===0){
    const g=M.get(key(I.getY(v),Math.round(I.getW(v))));
    if(g&&Math.abs(O.getY(v)-g.y)<.01){O.setX(v,g.gx);O.setZ(v,g.gz);}
  }
}
function check(slots,origin,info){
  const O=new T.Float32BufferAttribute(origin,3),I=new T.Float32BufferAttribute(info,4),base=O.clone(),candidate=O.clone();
  const before=I.array.slice();
  legacy(base,I,slots);patchCrewGunnerOrigins(candidate,I,slots);
  assert.deepEqual(candidate.array,base.array);assert.deepEqual(I.array,before);
  assert.equal(candidate.version,base.version);
  return candidate;
}
test('dense side/station lookup preserves exact role, rounded station, duplicate priority and lower-deck y guard',()=>{
  const slots=[{sx:1,i:0,y:3,gx:10,gz:11},{sx:1,i:0,y:3,gx:12,gz:13},{sx:-1,i:0,y:3,gx:-10,gz:-11},{sx:1,i:63,y:2,gx:4,gz:5}];
  const rows=[
    [0,1,0,0,3],[0,-1,0,.48,3],[0,1,0,-.4,3],[0,0,0,0,3],[0,1,0,0,2],
    [0,1,0,62.7,2],[0,1,0,63.5,2],[1,1,0,0,3],[2,1,0,0,3],[0,1,0,NaN,3],
    [0,1,0,Infinity,3],[0,1,0,-Infinity,3],[0,1,0,.5,3],[0,1,0,0,3.01],[0,1,0,0,2.999],
  ];
  const o=rows.flatMap(r=>[1,r[4],2]),i=rows.flatMap(r=>r.slice(0,4)),out=check(slots,o,i);
  assert.deepEqual([...out.array.slice(0,12)],[12,3,13,-10,3,-11,12,3,13,-10,3,-11]);
  assert.deepEqual([...out.array.slice(12,18)],[1,2,2,4,2,5]);
});
test('unusual station key fallback preserves original string equality, including numeric text/NaN/outliers',()=>{
 const slots=[
   {sx:1,i:'1',y:3,gx:7,gz:8},{sx:-1,i:-2,y:3,gx:-7,gz:-8},
   {sx:1,i:NaN,y:3,gx:11,gz:12},{sx:1,i:Infinity,y:3,gx:13,gz:14},{sx:1,i:80,y:3,gx:15,gz:16},
   {sx:1,i:1.5,y:3,gx:17,gz:18}
 ];
 const rows=[[0,1,0,1],[0,-1,0,-2],[0,1,0,NaN],[0,1,0,Infinity],[0,1,0,80],[0,1,0,1.5]];
 const out=check(slots,rows.flatMap(()=>[1,3,2]),rows.flat());
 assert.deepEqual([...out.array],[7,3,8,-7,3,-8,11,3,12,13,3,14,15,3,16,1,3,2]);
});
test('production placeCrew keeps seat mutation and needsUpdate outside the origin-only helper',()=>{
 const src=readFileSync(new URL('../js/ships.js',import.meta.url),'utf8');
 const place=src.slice(src.indexOf('export function placeCrew('),src.indexOf('export const relaneCrew'));
 assert.match(place,/for \(const c of seats\).*c\.o = \[g\.gx, c\.o\[1\], g\.gz\]/);
 assert.match(place,/patchCrewGunnerOrigins\(O,I,S\);\s*O\.needsUpdate = true/);
 assert.match(place,/setWalkLanes\(u\.body, lanes\)/);
});
