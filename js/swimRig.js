// An articulated spine per swimmer. Each texel stores the rigid transform of
// one joint in its stroke plane (cos, sin, transverse and axial translation).
// One row per instance keeps a whole school in a single draw on WebGL2.
import * as T from 'three';
import { marineForm, sharkKinds } from './marineForms.js';
import { orcaDetail } from './whaleForms.js';
import { fishForm } from './fishForms.js';

const JOINTS=8, STRIDE=JOINTS+1;
const GAIT = {
  whale:    [1.64,.46,3.1],
  blueWhale:[1.1,.38,2.87],
  orca:     [3.2,.51,3.1],
  hammerhead:[3.7,.54,4.1],
  blacktip: [5.1,.56,4.2],
  tiger:    [2.8,.48,3.6],
  dolphin:  [5.62,.56,3.3],
  shark:    [3.28,.51,3.8],
  fish:     [11.4,.58,4.2],
  eel:      [5.1,.85,7.4],
  leviathan:[3.6,.76,6.7],
};

function spine(geometry,kind,count,clock) {
  const snake=kind==='eel'||kind==='leviathan';
  const [speed,amplitude,lag]=GAIT[kind]||[8.5,.59,4.7];
  const neck=snake?.37:.16, step=(neck+.435)/(JOINTS-1);
  const data=new Float32Array(STRIDE*count*4);
  const texture=new T.DataTexture(data,STRIDE,count,T.RGBAFormat,T.FloatType);
  const origin=new Float32Array(JOINTS), gain=new Float32Array(JOINTS);
  for(let j=1;j<JOINTS;j++){
    origin[j]=neck-step*(j-.5);
    const f=j/(JOINTS-1);
    gain[j]=snake?.34+.66*f:f*(.32+.68*f);
  }
  function pose(i,seed=i*2.4,rate=speed,effort=1,bend=0) {
    // The phase travels from the shoulder to the tail. The seed belongs to
    // the swimmer, not its temporary slot after camera and depth culling.
    const phase=seed+clock.value*rate+.18*Math.sin(clock.value*1.31+seed);
    let k=i*STRIDE*4, c=1,s=0,x=0,z=0;
    data[k++]=1;data[k++]=0;data[k++]=0;data[k++]=0;
    for(let j=1;j<JOINTS;j++){
      const f=j/(JOINTS-1);
      const a=amplitude*effort*gain[j]*Math.sin(phase-lag*f)+bend*f*.18;
      const ca=Math.cos(a),sa=Math.sin(a);
      // Preserve the shared pivot exactly, including on a tight turn.
      x+=(s-sa)*origin[j];z+=(c-ca)*origin[j];
      data[k++]=c=ca;data[k++]=s=sa;data[k++]=x;data[k++]=z;
    }
    data[k++]=.022*Math.sin(phase*.5+seed)*effort;
    data[k++]=.018*bend;
    data[k++]=.96+.08*Math.sin(seed*8.1);
    data[k]=0;
  }
  for(let i=0;i<count;i++)pose(i);
  texture.needsUpdate=true;
  geometry.addEventListener('dispose',()=>texture.dispose());
  return {pose,texture,neck,step};
}

function skinShader(rig,vertical) {
  const axis=vertical?'yz':'xz';
  return `
    float joint=clamp((${rig.neck.toFixed(4)}-position.z)/${rig.step.toFixed(7)},0.0,6.99999);
    int slot=int(joint);
    vec4 bone=mix(texelFetch(swimBones,ivec2(slot,gl_InstanceID),0),
                  texelFetch(swimBones,ivec2(slot+1,gl_InstanceID),0),fract(joint));
    vec3 stroke=texelFetch(swimBones,ivec2(8,gl_InstanceID),0).xyz;
    mat2 swing=mat2(bone.x,-bone.y,bone.y,bone.x);
    objectNormal.${axis}=swing*objectNormal.${axis};
    vPigment=stroke.z;
    vRest=position;
  `;
}

function surfaceDetail(kind,low) {
  if(kind==='orca')return orcaDetail;
  if(low)return '';
  if(kind==='whale'||kind==='blueWhale')return `
    float throat=(1.0-smoothstep(-.072,-.018,vRest.y))*smoothstep(-.12,.16,vRest.z);
    float groove=atan(vRest.x, -vRest.y+.008)*31.0;
    diffuseColor.rgb*=1.0-throat*.29*pow(.5+.5*cos(groove),5.0)*(1.0-smoothstep(.7,2.9,fwidth(groove)));
    vec3 skinPatch=vRest*vec3(94.,156.,116.);
    float fleck=sin(skinPatch.x+sin(skinPatch.z))+sin(skinPatch.y+cos(skinPatch.x))+cos(skinPatch.z+skinPatch.y);
    diffuseColor.rgb+=vec3(.068,.082,.088)*smoothstep(2.24,2.86,fleck);
  `;
  if(kind==='dolphin'||sharkKinds.includes(kind))return `
    vec3 p=vRest*vec3(314.,360.,308.);
    float grain=sin(p.x+p.z)*sin(p.y+p.z*.33)*cos(p.x-p.y);
    diffuseColor.rgb*=1.0+.045*grain*(1.0-smoothstep(.55,2.6,length(fwidth(p))));
  `;
  // Staggered scale edges with a distance filter, so they disappear before
  // aliasing to a moving checkerboard when the fish is small on screen.
  return `
    vec2 scaleUV=vec2(vRest.z*47.0,vRest.y*60.0);
    float cover=vScales*(1.0-smoothstep(.16,.6,length(fwidth(scaleUV))))*
      (1.0-smoothstep(.21,.31,vRest.z))*smoothstep(-.34,-.24,vRest.z);
    scaleUV.x+=.5*mod(floor(scaleUV.y),2.0);
    vec2 cell=fract(scaleUV)-.5;
    float edge=1.0-smoothstep(.02,.13,abs(cell.x+.29-.97*cell.y*cell.y));
    diffuseColor.rgb*=1.0+cover*(.12*cell.x-.19*edge+.065);
  `;
}

// Freshwater is drawn after the translucent river. Opaque ocean animals use
// the normal scene depth buffer. A landed fish can use the same rig on deck.
export function swimMesh(kind,low,count,clock,{eyeDepth=null,immersed=null,landed=false,balanced=false}={}) {
  const vertical=['dolphin','whale','orca','blueWhale'].includes(kind), marine=vertical||sharkKinds.includes(kind);
  const g=marine?marineForm(kind,low,balanced):fishForm(kind,low,balanced);
  const rig=spine(g,kind,count,clock),fresh=!!eyeDepth;
  const mat=new T.MeshPhongMaterial({
    side:T.DoubleSide,vertexColors:true,forceSinglePass:true,
    transparent:fresh,depthWrite:true,shininess:vertical?53:32,
    specular:vertical?0x626b74:0x495662,
  });
  const program=marine?(vertical?(kind==='blueWhale'?'whale':kind):'shark'):kind==='eel'||kind==='leviathan'?'serpent':'fish';
  mat.customProgramCacheKey=()=>['marine_skin',program,low,fresh,landed].join('_');
  mat.onBeforeCompile=s=>{
    s.uniforms.swimBones={value:rig.texture};
    s.uniforms.marineTime=clock;
    s.uniforms.marineImmersed=immersed||eyeDepth||{value:0};
    const vary=(marine?'':'varying float vScales;\n')+'varying vec3 vRest, vSeaPoint; varying float vPigment;\n';
    s.vertexShader=vary+(marine?'':'attribute float scales;\n')+'attribute float fin; uniform highp sampler2D swimBones;\n'+s.vertexShader
      .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n'+skinShader(rig,vertical)+(marine?'':'vScales=scales;\n'))
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        transformed.${vertical?'yz':'xz'}=swing*transformed.${vertical?'yz':'xz'}+bone.zw;
        transformed.y+=fin*(stroke.x+sign(position.x)*stroke.y);
        vSeaPoint=(modelMatrix*instanceMatrix*vec4(transformed,1.0)).xyz;`);
    s.fragmentShader=vary+'uniform float marineTime,marineImmersed;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        diffuseColor.rgb*=vPigment;
        ${surfaceDetail(kind,low)}
        ${low||landed?'':`
          vec2 ray=vSeaPoint.xz*1.73+vSeaPoint.y*.48;
          float c0=sin(ray.x+sin(ray.y+marineTime*.71))+cos(ray.y*1.43+sin(ray.x*.88-marineTime*.55));
          float sunlight=pow(max(0.0,1.0-abs(c0)*.92),5.0);
          diffuseColor.rgb*=1.0+.29*sunlight*clamp(marineImmersed*4.0,0.,1.0);`}`)
      .replace('#include <opaque_fragment>',`
        float rim=pow(1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0),3.0);
        outgoingLight+=vec3(.052,.091,.114)*rim;
        ${fresh?`
          float up=dot(normalize(vViewPosition),(viewMatrix*vec4(0.,1.,0.,0.)).xyz);
          float above=mix(.24,.70,smoothstep(.055,.60,up))*smoothstep(-.04,.1,up);
          float under=smoothstep(.035,.16,marineImmersed);
          float alpha=mix(above,.97,under);
          diffuseColor.a*=alpha*(1.0-smoothstep(24.,49.,length(vViewPosition)));
          if(diffuseColor.a<.015) discard;`:''}
        #include <opaque_fragment>`)
      .replace('#include <fog_fragment>',T.ShaderChunk.fog_fragment.replace(/\bfogDensity\b/g,
        '(fogDensity * (1.0 - .31 * clamp(marineImmersed,0.,1.)))'));
  };
  const mesh=new T.InstancedMesh(g,mat,count);
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.userData.pose=rig.pose;
  mesh.userData.flush=()=>{rig.texture.needsUpdate=true;mesh.instanceMatrix.needsUpdate=true;};
  return mesh;
}
