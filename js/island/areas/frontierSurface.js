// Reuse the island’s existing detailed atlas and its compact tier. The northern
// landmarks supply UVs in metres, including cylindrical and bent timber unwraps.
import * as T from 'three';
import { FINISH, finishMaterial } from '../courtFinish.js';

const layers = {stone:FINISH.cliff, wood:FINISH.teak, rope:FINISH.canvas,
  metal:FINISH.brass, cloth:FINISH.canvas, moss:FINISH.grass, roof:FINISH.roof};
const materials = new Map();
export function surface(kind, low) {
  const layer = layers[kind] ?? FINISH.lime;
  const key = kind + (low ? '_compact' : '_full');
  if (materials.has(key)) return materials.get(key);
  const metal = kind === 'metal';
  const base = new T.MeshStandardMaterial({vertexColors:true, side:T.DoubleSide,
    roughness:metal ? .39 : kind === 'wood' ? .74 : .91,
    metalness:metal ? .37 : .015});
  const mat = finishMaterial(base, !!low);
  const apply = mat.onBeforeCompile;
  mat.onBeforeCompile = function(shader, renderer) {
    apply.call(this,shader,renderer);
    shader.vertexShader = shader.vertexShader.replace('attribute vec3 aCourt;', '')
      .replace('vCourt=aCourt;', 'vCourt=vec3(uv,'+layer+'.0);');
  };
  mat.customProgramCacheKey = ()=>'frontier_v1_'+key;
  mat.name = 'frontier_'+key;
  materials.set(key,mat);
  return mat;
}
