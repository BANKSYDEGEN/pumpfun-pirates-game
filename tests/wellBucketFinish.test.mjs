import {test} from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import * as THREE from 'three';
import {addWell} from '../js/island/areas/cottageWell.js';

// Well-local metres. Only this envelope contains the suspended pail, its
// bail, the narrow cord, and connecting hardware. The tossing arc, wall,
// water, frame, roof and surroundings remain outside it.
const inPail=([x,y,z])=>x>=-.73&&x<=-.25&&y>=1.25&&y<=2.35&&z>=-.10&&z<=.31;
function collect(tier) {
  const calls=[],triangles=[];
  const emit=(g,color,kind)=>{
    calls.push({kind,color});
    const P=g.attributes.position,N=g.attributes.normal,I=g.index?.array;
    for(let j=0;j<(I?.length??P.count);j+=3){
      const a=[];
      for(let k=0;k<3;k++){
        const i=I?I[j+k]:j+k;
        a.push([P.getX(i),P.getY(i),P.getZ(i),N.getX(i),N.getY(i),N.getZ(i)]);
      }
      assert.ok(a.every(p=>p.every(Number.isFinite)));
      // Round to 10 micrometres to avoid harmless cross-platform sin/cos ulps.
      triangles.push({a,key:JSON.stringify([kind,color,a.map(p=>p.map(v=>Math.round(v*1e5)))])});
    }
  };
  emit.at=()=>emit;
  emit.box=(w,h,d,x,y,z,c,k,ry=0,rx=0,rz=0)=>emit(
    new THREE.BoxGeometry(w,h,d).applyMatrix4(
      new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx,ry,rz,'YXZ')).setPosition(x,y,z)),c,k);
  addWell(emit,tier);
  return {calls,triangles};
}
const digest=xs=>crypto.createHash('sha256').update(xs.map(x=>x.key).sort().join('\n')).digest('hex');

test('compact well pail and complete Low visual geometry match the v1267 golden',()=>{
  const {calls,triangles}=collect('low');
  assert.equal(calls.length,44);
  assert.equal(triangles.length,773);
  assert.equal(digest(triangles),'6b41478e90ee7450a171e0b3cf67138490e1c69c0ebc177101ab325038d0a832');
});

test('High pail keeps all surrounding well triangles identical and budgeted',()=>{
  const {triangles}=collect('near');
  const outside=triangles.filter(t=>!t.a.every(inPail));
  const bucket=triangles.filter(t=>t.a.every(inPail));
  assert.equal(outside.length,2272);
  assert.equal(digest(outside),'cc417a8ab5b27109cb3782828c11a00c887abc02b5e831c5796d1da36d38c276');
  assert.equal(bucket.length,448);
  assert.equal(triangles.length,2720);
  for(const {a:[A,B,C]} of bucket) {
    const b=new THREE.Vector3(B[0]-A[0],B[1]-A[1],B[2]-A[2]);
    const c=new THREE.Vector3(C[0]-A[0],C[1]-A[1],C[2]-A[2]);
    assert.ok(b.cross(c).length()>1e-9,'degenerate pail triangle');
  }
});
