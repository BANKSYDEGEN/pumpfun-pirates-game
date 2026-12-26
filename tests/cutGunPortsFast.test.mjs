import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const T=await import('three');
const {cutGunPorts}=await import('../js/gunDeck.js');

// Frozen pre-optimization polygon clipping for differential boundary coverage.
function referenceCut(geometry,guns,dy=0,dz=0){
  if(!guns?.length)return geometry;
  const A=geometry.attributes, ids=geometry.index?.array, n=ids?.length??A.position.count;
  const positions=Array.from(A.position.array),uv=Array.from(A.uv.array),normals=Array.from(A.normal.array),out=[];
  const sample=i=>[A.position.getX(i),A.position.getY(i),A.position.getZ(i),A.uv.getX(i),A.uv.getY(i),A.normal.getX(i),A.normal.getY(i),A.normal.getZ(i)];
  const split=(poly,k,v,dir)=>{let inside=[],outside=[];for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],d=(a[k]-v)*dir,e=(b[k]-v)*dir,yes=d>=0;
    (yes?inside:outside).push(a);
    if(yes!==(e>=0)){const t=d/(d-e),p=a.map((x,j)=>x+(b[j]-x)*t);inside.push(p);outside.push(p);}
  }return [inside,outside]};
  const emit=poly=>{if(poly.length<3)return;const ix=positions.length/3;for(const v of poly){positions.push(...v.slice(0,3));uv.push(...v.slice(3,5));normals.push(...v.slice(5));}for(let j=1;j<poly.length-1;j++)out.push(ix,ix+j,ix+j+1)};
  for(let i=0;i<n;i+=3){
    let original=[ids?ids[i]:i,ids?ids[i+1]:i+1,ids?ids[i+2]:i+2], polys=[original.map(sample)],modified=false;
    for(const g of guns){
      const z=g.z-dz,y=g.portY-dy,zh=g.portHalf,yh=g.portHalfY;
      const next=[];
      for(let poly of polys){
        if(poly.every(v=>v[2]<=z-zh)||poly.every(v=>v[2]>=z+zh)||poly.every(v=>v[1]<=y-yh)||poly.every(v=>v[1]>=y+yh)){next.push(poly);continue;}
        // Preserve every polygon outside the four window planes.
        modified=true;
        for(const [k,v,dir] of [[2,z-zh,1],[2,z+zh,-1],[1,y-yh,1],[1,y+yh,-1]]){
          const [inside,outside]=split(poly,k,v,dir);if(outside.length>=3)next.push(outside);poly=inside;if(poly.length<3)break;
        }
      }
      polys=next;if(!polys.length)break;
    }
    if(modified)polys.forEach(emit);else out.push(...original);
  }
  const geo=new T.BufferGeometry();geo.userData={...geometry.userData};geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));geo.setIndex(out);geometry.dispose();return geo;
}
function geometry(points,index){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
  g.setAttribute('uv',new T.Float32BufferAttribute(points.flatMap((_,i)=>[i*.023,i*.013]),2));
  g.setAttribute('normal',new T.Float32BufferAttribute(points.flatMap((_,i)=>[i*.03,-.75,.25]),3));
  if(index)g.setIndex(index);
  g.userData={visual:'port clipping'};
  return g;
}
function compare(g,ports,dy=0,dz=0){
  const x=referenceCut(g.clone(),ports,dy,dz),y=cutGunPorts(g.clone(),ports,dy,dz);
  assert.deepEqual(y.index.array,x.index.array);
  assert.equal(y.index.array.constructor,x.index.array.constructor);
  for(const k of ['position','uv','normal']){
    assert.deepEqual(y.attributes[k].array,x.attributes[k].array);
  }
  assert.deepEqual(y.userData,x.userData);
  x.dispose();y.dispose();g.dispose();
}
test('inclusive visual port plane boundaries, shifted apertures and overlapping windows retain exact bits',()=>{
  const ports=[{z:0,portY:0,portHalf:1,portHalfY:1},{z:.75,portY:.2,portHalf:.75,portHalfY:.5}];
  const p=[
    [0,-1,-2],[1,0,-1],[2,1,-1], // touches lower Z plane
    [0,-1,1],[1,0,1],[2,1,2], // touches upper Z plane
    [0,-2,-1],[1,-1,0],[2,-1,1], // touches lower Y plane
    [0,1,-1],[1,1,0],[2,2,1], // touches upper Y plane
    [0,-1,-1],[1,1,-1],[2,1,1], // exact corners
    [0,-1.00000012,-1.00000012],[1,1.00000012,1.00000012],[2,0,0],
    [0,-2,-2],[1,2,2],[2,1,-2],
    [0,0,0],[1,0,0],[2,0,0], // degenerate entirely inside
    [0,4,4],[1,4,5],[2,5,4]
  ];
  for(const index of [null,p.map((_,i)=>i).reverse()])for(const [dy,dz] of [[0,0],[.2,.75],[-.25,-.5]])compare(geometry(p,index),ports,dy,dz);
  const untouched=geometry(p,null);assert.equal(cutGunPorts(untouched,[]),untouched);untouched.dispose();
});
test('deterministic 4000 randomly arranged indexed/nonindexed triangles equal old polygon bytes',()=>{
  let state=1;const rnd=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const p=Array.from({length:12000},()=>[(rnd()-.5)*9,(rnd()-.5)*9,(rnd()-.5)*24]);
  const ports=Array.from({length:9},(_,i)=>({z:i-4,portY:rnd()-.5,portHalf:.4+rnd()*.6,portHalfY:.5+rnd()}));
  for(const index of [null,p.map((_,i)=>i).reverse()])compare(geometry(p,index),ports,.1,.15);
});
