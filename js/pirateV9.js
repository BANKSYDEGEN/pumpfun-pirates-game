// V9 uses the original bind skeleton and UVs. Keep the model version
// independent from the asset generation used to look up compatible gear.
import { createV8Motion as createV9Motion } from './onfoot/v8Motion.js';
import { maleV8Geometry as maleV9Geometry, femaleUltraGeometry as femaleV9Geometry } from './pirateV8Ultra.js';
export {createV9Motion,maleV9Geometry,femaleV9Geometry};
export const V9_NAME='V9 Characters';

// The compact derivative must contain real V9 body/shoulder data. It may
// omit the expensive full-detail animation layer, but a renamed old rig
// cannot pass this check.
export function v9VisualReady(p){
  if(!p?.v9||p._look!==9)return false;
  const b=p.atlasMeshes?.[0],g=b?.geometry;
  if(!g?.attributes._v8Hollow || !b.skeleton || !p._v9Body)return false;
  // The clothing mask may clone the position buffer for hair or coverage.
  // Its original points and the shoulder weights must still come from V9.
  if((g.userData.basePos||g.attributes.position)!==p._v9Body)return false;
  if(p.female)return !!(p._femaleProfile?.bare.position===p._v9Body&&g.attributes._v8Plait&&g.attributes._hairCover);
  return !!p._maleProfile&&p._maleProfile.bare.position===p._v9Body &&
    g.attributes.skinWeight===p._maleProfile.bare.skinWeight;
}
export function v9Ready(p){
  return !!(v9VisualReady(p)&&p.lod==='hi'&&!p._compactV9&&p._performance&&p.motionV9&&(p.female?p._braidMotion:p._maleMotion));
}
export function requireV9(p){
  if(!v9Ready(p))throw Error('V9 character data unavailable. A high-detail rig with facial animation and hair motion is required.');
  for(const it of Object.values(p.items||{})){
    for(const obj of [it.obj,it.decal,it.setting]){
      if(obj?.isSkinnedMesh&&obj.skeleton!==p.atlasMeshes[0].skeleton)
        throw Error('Incorrect outfit skeleton for '+it.id);
    }
  }
  return p;
}

// The arm is horizontal in bind space. Offset the pattern from the same
// rounded deltoid used by the character. The armhole takes no elbow weight
// until it reaches the forearm. Cuffs and pocket weights stay anatomical.
const smooth=(v,a,b)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t)};
export function sleeveV9(female,x,a,r,y){
  const cap=Math.cos(a),z=Math.sin(a);
  const upper=smooth(cap,-.6,.9);
  const w=1-smooth(x,female ? .19:.227,female ? .25:.288);
  const arc=Math.exp(-(((x-(female ? .143:.156))/(female ? .028:.040))**2));
  const dy=female? .005-.008*arc : .013-.017*arc-.010*Math.exp(-(((x-.198)/.032)**2));
  const lift=dy*upper*w*.70;
  const rise=y+cap*r+lift;
  const u=female?smooth(x,.091,.173):smooth(x,.119-.018*upper,.225+.006*upper);
  const bend=female?smooth(x,.187,.352):smooth(x,.244,.361);
  return {y:rise,z:z*r*(1+w*(female ? .07:.045)),arm:u*(1-bend),spine:1-u};
}
