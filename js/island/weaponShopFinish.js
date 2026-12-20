import * as THREE from 'three';

// Hill armories use these exact asset-local, wall/desk-clear standing spots.
export const ARMORY_KEEPER_STANDS = Object.freeze({
  musket_shop: { x: -2.47, z: -1.36, y: .2717, turn: .30 },
  musket_upgrades: { x: 6.48, z: -1.36, y: -.7128, turn: -.33 },
  sword_shop: { x: 3.78, z: -2.94, y: -.3908, turn: -.47 },
});

// No light/shadow/draw additions: a vertex marker drives a soft emissive fill
// in the existing Hill material, or a constant fill for these three keepers.
export function armoryFillMaterial(mat, keeper = false) {
  if (!mat || mat.userData.armoryRoomFill || !(mat.isMeshLambertMaterial || mat.isMeshToonMaterial || mat.isMeshStandardMaterial)) return mat;
  const compile = mat.onBeforeCompile, key = mat.customProgramCacheKey.bind(mat);
  // Capture the previous key before changing this hook. The default Three
  // cache-key method depends on this.onBeforeCompile's CURRENT function.
  const previousKey = key();
  mat.onBeforeCompile = function(shader, renderer) {
    compile.call(this, shader, renderer);
    if (!keeper) {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vArmoryRoomFill;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvArmoryRoomFill = max(0.0, -uv.y);');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vArmoryRoomFill;');
    }
    const amount = keeper ? '0.57' : 'vArmoryRoomFill';
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, .86, .70) * '+amount+';');
  };
  mat.customProgramCacheKey = () => previousKey + (keeper ? '_armoryKeeperFill1' : '_armoryRoomFill1');
  mat.userData.armoryRoomFill = true;
  mat.needsUpdate = true;
  return mat;
}

// All native armory UV.y data is nonnegative; the existing shader uses UV.x
// for texture-library layers. Reserve negative UV.y only for interior fill
// metadata. Use accessors for interleaved and normalized sources.
export function markArmoryFill(mesh, room) {
  const pos=mesh.geometry.getAttribute('position'), uv=mesh.geometry.getAttribute('uv');
  if (!pos || !uv || uv.count!==pos.count || !Array.isArray(room) || room.length!==4 || !room.every(Number.isFinite)) return 0;
  const [x0,z0,x1,z1] = room;
  const data=new Float32Array(pos.count*2), m=mesh.matrix.elements;
  mesh.updateMatrix();
  let changed=0;
  for (let i=0;i<pos.count;i++) {
    const a=pos.getX(i), b=pos.getY(i), c=pos.getZ(i);
    const x=m[0]*a+m[4]*b+m[8]*c+m[12], y=m[1]*a+m[5]*b+m[9]*c+m[13] + .11*x,
          z=m[2]*a+m[6]*b+m[10]*c+m[14];
    const u=uv.getX(i), v=uv.getY(i);
    data[2*i]=u;
    if (x<x0-.04 || x>x1+.04 || z<z0-.04 || z>z1+.04 || y<-.035 || y>4.34) { data[2*i+1]=v; continue; }
    // Broad warm wash, a little more on the workbench wall, with less at
    // the open threshold where the outside lighting still does most work.
    const rear=THREE.MathUtils.smoothstep(-z,-.6,2.7);
    const door=THREE.MathUtils.smoothstep(z,z1-1.0,z1);
    data[2*i+1]=-(.68 + .26*rear - .35*door);
    changed++;
  }
  if (changed) mesh.geometry.setAttribute('uv',new THREE.BufferAttribute(data,2));
  return changed;
}
