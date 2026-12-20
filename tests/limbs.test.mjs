import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { fitLimbs } from '../js/limbFit.js';
import { bootKeep, bootHides, BOOT5 } from '../js/bootPeg.js';

const bones=['thighR','shinR','thighL','shinL'].map(name=>({name}));
const body={skeleton:{bones}};

for (const female of [false,true]) for (const lod of ['hi','lo']) {
  const p={female,lod,v7:true};
  test((female?'female ':'male ')+lod+' hook fits preserve gold recolouring and the selected wrist',()=>{
    for (const sign of [-1,1]) {
      const side=sign>0 ? 'L' : 'R';
      const id='hook_'+side.toLowerCase();
      // Stand-in for the rolled cuff and a steel blade on the forearm.
      const g=new THREE.CylinderGeometry(.042,.042,.16,8,5);
      g.rotateZ(Math.PI/2).translate(.45*sign,.74,0);
      const count=g.attributes.position.count;
      g.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(3*count).fill(.55),3));
      const m=new THREE.Mesh(g);
      const [cut]=fitLimbs(p,id,m,body);
      assert.equal(cut.arm,side);
      assert.equal(fitLimbs(p,id,m,body),undefined);
      const {position:P,color:C}=g.attributes;
      let inner=Infinity,outer=0;
      for (let i=0;i<count;i++) {
        const x=sign*P.getX(i);
        inner=Math.min(inner,x);
        outer=Math.max(outer,x);
        assert.ok(C.getZ(i)>.25 && C.getZ(i)-C.getX(i)<.12);
      }
      assert.ok(inner>.27 && inner<(female ? .32 : .34));
      assert.ok(outer>.50 && outer<.58);
    }
  });
  test((female?'female ':'male ')+lod+' peg fittings have solid caps and leave the opposite boot',()=>{
    const pos=new THREE.Float32BufferAttribute([-.12,0,0,-.13,0,0,-.13,.1,0,.12,0,0,.13,0,0,.13,.1,0],3);
    const a=new THREE.Vector3(),b=a.clone(),c=a.clone();
    for (const side of ['l','r']) {
      const left=side==='l';
      assert.deepEqual(bootKeep(pos,[0,1,2,3,4,5],left,!left),left?[0,1,2]:[3,4,5]);
      const hide=BOOT5('boots_classic')[+female];
      assert.equal(bootHides(hide,left ? .12 : -.12,.09,female,left,!left),false);
      assert.equal(bootHides(hide,left ? -.12 : .12,.09,female,left,!left),true);
      for (const kind of ['peg','peg_kraken','peg_gold','peg_ghost']) {
        const g=new THREE.BufferGeometry(), m=new THREE.Mesh(g);
        const id=kind+'_'+side;
        const [cut]=fitLimbs(p,id,m,body);
        assert.equal(cut.leg5,side.toUpperCase());
        assert.equal(fitLimbs(p,id,m,body),undefined);
        const P=g.attributes.position, idx=g.index.array;
        for (let i=0;i<idx.length;i+=3) {
          a.fromBufferAttribute(P,idx[i]);
          b.fromBufferAttribute(P,idx[i+1]).sub(a);
          c.fromBufferAttribute(P,idx[i+2]).sub(a);
          assert.ok(b.cross(c).lengthSq()>1e-20,id+' has a collapsed triangle');
        }
      }
    }
  });
}
