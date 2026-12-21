import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, MeshToonMaterial, ShaderLib, Vector3 } from 'three';
import { LIB_ID, LIB_U, libMaterial, setWalkFrame } from '../js/island/libTex.js';
import { islandSurface } from '../js/island/look.js';

const compile = mat => {
  const { vertexShader, fragmentShader } = ShaderLib.toon;
  const shader = { vertexShader, fragmentShader, uniforms: {} };
  mat.onBeforeCompile(shader);
  return shader;
};

test('Packed Blender lots and kit strips share one island frame, even if the frame changes after compile', () => {
  const mesh = compile(libMaterial(new MeshToonMaterial({ vertexColors:true }),false));
  const kit = compile(islandSurface(new MeshToonMaterial({ vertexColors:true }),{ low:true }));
  const projected = mesh.uniforms.uWalkFromWorld;
  assert.equal(kit.uniforms.uWalkFromWorld, projected);
  assert.equal(mesh.uniforms.uLibTile.value[LIB_ID.cobble-1],2);
  for (const program of [mesh,kit]) {
    assert.equal(program.uniforms.uLib, LIB_U.uLib);
    assert.match(program.vertexShader,/vWalkPlane\s*=\s*walkPlane\(position,/);
    assert.match(program.fragmentShader,/walkSetts\(diffuseColor\.rgb,lt\)/);
    assert.match(program.fragmentShader,/textureGrad\(uLib/);
  }
  const foot = new Matrix4().makeRotationY(.51).setPosition(37,0,199);
  try {
    setWalkFrame(foot);
    const junction = new Vector3(-640,2.73,-90);
    for (const [scale,yaw,offset] of [[7.24,0,-6.1],[43.1,Math.PI/2,5.4]]) {
      const chunk = new Matrix4().makeRotationY(yaw).scale(new Vector3(scale,scale,scale))
        .setPosition(junction.x+offset,0,junction.z);
      const packed = junction.clone().applyMatrix4(chunk.clone().invert());
      const result = packed.applyMatrix4(foot.clone().multiply(chunk)).applyMatrix4(projected.value);
      assert.ok(result.distanceTo(junction)<1e-8);
    }
    assert.equal(foot.elements[12],37);
  } finally { setWalkFrame(null); }
  assert.ok(projected.value.equals(new Matrix4()));
});

test('Legacy terrain shader separates paved core from an unpaved shoulder when the road field is present', () => {
  const road = { tex:{}, uv:{} };
  const program = compile(islandSurface(new MeshToonMaterial({ vertexColors:true }), { low:true, road }));
  assert.equal(program.uniforms.uRoad.value, road.tex);
  assert.equal(program.uniforms.uRoadUV.value, road.uv);
  assert.match(program.fragmentShader,/smoothstep\(\.429,\.571,roadField\.r\)/);
  assert.match(program.fragmentShader,/bedWeight[^;]*roadField\.g/);
  assert.match(program.fragmentShader,/walkSetts\([^;]*cobbleMap\)/);
});
