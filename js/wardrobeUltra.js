// Ultra-only finishing pass. Use the real cached skull image and authored
// meshes/fits, with no new item IDs, body masks, texture atlases or draw calls.
import {Vector4} from 'three';
import {gfxFlags} from './phoneMode.js';

export function ultraOutfitter(p){
  return !!(p?.v7&&p.v9&&p.lod==='hi'&&!p.forCrew&&gfxFlags.ultra&&!gfxFlags.compact&&!gfxFlags.phoneMode);
}
const tops=new Set(['shirt','cloth_tshirt','cloth_tank','cloth_singlet']);
// Reuse the original cloth projection, not a new draw/mesh or fake logo.
// Reduced in-world actors keep their current shaders. One isolated shop
// mannequin can show the pattern even when the preview uses compact V9.
export const v9FittingRoom=(p)=>!!(p?.v7&&p.v9&&!p.forCrew&&(p.localWardrobe||p.wardrobePreview));
export const v9BadgeSurface=(p,id)=>v9FittingRoom(p)&&p.lod==='hi'&&
  (id==='privateer_skull'||id==='privateer_sash')&&!gfxFlags.phoneMode&&!gfxFlags.compact;
export function finishUltraWardrobe(p, def, material, texture) {
  if(!material||material.userData.wardrobeUltra)return;
  const id=def.id, full=ultraOutfitter(p)&&material.isMeshToonMaterial;
  const shirt=tops.has(id)&&v9FittingRoom(p)&&(p.wardrobePreview||p.lod==='hi'&&!gfxFlags.phoneMode&&!gfxFlags.compact);
  const badge=v9BadgeSurface(p,id)&&material.isMeshToonMaterial;
  if(!full&&!shirt&&!badge)return;
  const kind=tops.has(id)?1:id==='privateer_skull'?4:id==='privateer_sash'?5:
    full&&(id==='suit'||id==='cloth_coat'||id.startsWith('privateer_')&&def.slot==='outfit')?2:
    full&&def.slot==='cape'?3:0;
  if(!kind)return;
  material.userData.wardrobeUltra=true;
  const before=material.onBeforeCompile,key=material.customProgramCacheKey();
  material.onBeforeCompile=function(sh,r){
    before.call(this,sh,r);
    sh.uniforms.outfitterMark={value:texture()};
    sh.uniforms.outfitterData={value:new Vector4(kind,p.female?.645:.57,p.female?.92:1,p.female?1:0)};
    sh.vertexShader='varying vec3 vOutfitterP;\n'+sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vOutfitterP=position;');
    sh.fragmentShader='varying vec3 vOutfitterP; uniform sampler2D outfitterMark; uniform vec4 outfitterData;\n'+sh.fragmentShader;
    sh.fragmentShader=sh.fragmentShader.replace('#include <opaque_fragment>',`
      {
        vec3 oP=vOutfitterP;
        float oK=outfitterData.x, oW=outfitterData.y,oS=outfitterData.z,oF=outfitterData.w;
        vec2 oUv=vec2(-2.);
        if(oK==1. && oP.z>.065){
          oUv=(oP.xy-vec2(mix(.077,.062,oF),oW+.092))/.049+.5;
        }else if(oK==2.){
          // Fine jacquard over existing cloth weave, filtered by pixel footprint.
          vec2 oCell=vec2(oP.x+.65*oP.z,oP.y)*vec2(158.,196.);
          float oFade=1.-smoothstep(.5,3.,max(fwidth(oCell.x),fwidth(oCell.y)));
          float oLattice=1.-smoothstep(.02,.23,abs(cos(oCell.x)+cos(oCell.y)));
          float oFlower=pow(abs(cos(oCell.x*.5)*cos(oCell.y*.5)),5.);
          outgoingLight*=1.+(.035*oLattice+.045*oFlower-.021)*oFade;
          if(oP.z<-.04)oUv=(vec2(-oP.x,oP.y)-vec2(.09,oW+.092))/.072+.5;
        }else if(oK==4.){
          float oZ=mix(-.018,.003,oF)+.379*oS;
          if(abs(oP.z-oZ)<.003)
            oUv=vec2(oP.x,(oP.y-mix(1.157,1.198,oF))-.144*oS)/(.115*oS)+.5;
        }else if(oK==5.){
          if(abs(oP.z-.210)<.0025)
            oUv=vec2(oP.x,oP.y-oW-.021)/(.060*mix(1.,.93,oF))+.5;
        }
        #ifdef USE_MAP
        if(oK==3.){
          vec2 oCape=vec2(abs(vMapUv.x-.5)-.368,.724-vMapUv.y);
          oUv=oCape/vec2(.118,.11)+.5;
        }
        #endif
        if(all(greaterThanEqual(oUv,vec2(0.)))&&all(lessThanEqual(oUv,vec2(1.)))){
          float oA=texture2D(outfitterMark,oUv).a;
          vec3 oInk=oK==1.&&dot(diffuseColor.rgb,vec3(.22,.65,.13))>.44?vec3(.028,.026,.039):vec3(.96,.76,.43);
          outgoingLight=mix(outgoingLight,oInk,oA*.93);
        }
      }
      #include <opaque_fragment>`);
  };
  material.customProgramCacheKey=()=>key+'|wardrobe-ultra-v1';
}
