import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { fitHeadwear } from '../js/headwearFit.js';

function hatMesh(points) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(points.map(() => .5), 3));
  g.setAttribute('normal', new T.Float32BufferAttribute(points.map((_,i) => i%3===1 ? 1 : 0), 3));
  return new T.Mesh(g);
}

for (const female of [false, true]) for (const lod of ['hi', 'lo']) {
  const rig = {v7:true, warp:{}, female, lod};
  const body = hatMesh([.01,1.1,.2]);
  const tag = (female ? 'female ' : 'male ') + lod;
  test(tag + ' headwear and emblem stay registered without accumulating a second fit', () => {
    const pts = [.01,1.31,.26, -.04,1.27,.28, 0,1.25,.27];
    for (const id of ['hat_bicorne','hat_bandana','hat_tricorn','crown','crown_imperial','mask_luchador','helmet_hq']) {
      const hat = hatMesh(pts), decal = hatMesh(pts);
      const P = hat.geometry.attributes.position;
      fitHeadwear(rig, id, hat, body, decal);
      assert.ok(hat.userData.fittedHeadwear);
      assert.ok(P.array.every(Number.isFinite));
      assert.deepEqual(P.array, decal.geometry.attributes.position.array);
      const fitted = P.array.slice();
      fitHeadwear(rig, id, hat, body, decal);
      assert.deepEqual(P.array, fitted);
      assert.deepEqual(decal.geometry.attributes.position.array, fitted);
    }
    assert.equal(body.geometry.attributes.position.getY(0), Math.fround(1.1));
  });
  test(tag + ' winter hats close both poles even on rippled wool', () => {
    for (const id of ['santa_hat','elf_hat']) {
      const pom = id === 'elf_hat' ? 16 : 14, n = lod === 'hi' ? 32 : 16;
      const pts = [], indices = [];
      for (let j=0; j<pom+9; j++) for (let i=0; i<n; i++) {
        const a=2*Math.PI*i/n, r=j<pom ? .24 : .05*Math.sin(Math.PI*(j-pom)/8);
        pts.push((j<pom ? 0 : .29)+r*Math.cos(a), 1.19+.01*j+.002*Math.sin(5*a), r*Math.sin(a));
        const k=j*n+i, l=j*n+(i+1)%n;
        if (j && j!==pom) indices.push(k-n,k,l,l,l-n,k-n);
      }
      const m=hatMesh(pts), g=m.geometry;
      g.setIndex(indices);
      fitHeadwear(rig,id,m,body);
      const {position:P,normal:N}=g.attributes;
      assert.equal(g.index.count, indices.length);
      assert.ok(N.array.every(Number.isFinite));
      for (const j of [pom, pom+8]) for (let i=1; i<n; i++) {
        const a=new T.Vector3().fromBufferAttribute(P,j*n+i);
        assert.ok(a.equals(new T.Vector3().fromBufferAttribute(P,j*n)));
        const normal=new T.Vector3().fromBufferAttribute(N,j*n+i);
        assert.ok(normal.equals(new T.Vector3().fromBufferAttribute(N,j*n)));
        assert.ok(Math.abs(normal.length()-1)<1e-5);
      }
    }
  });
}
