// An articulated spine per swimmer. Each texel stores the rigid transform of
// one joint in its stroke plane (cos, sin, transverse and axial translation).
// One row per instance keeps a whole school in a single draw on WebGL2.
import * as T from 'three';
import { marineForm, sharkKinds } from './marineForms.js';
import { whiteSharkForm } from './whiteSharkForm.js';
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

function spine(geometry,kind,count,clock,surfaceOptics=false) {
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
  function pose(i,seed=i*2.4,rate=speed,effort=1,bend=0,gape=.14,override=null,surfaceY=-1e5) {
    // The phase travels from the shoulder to the tail. The seed belongs to
    // the swimmer, not its temporary slot after camera and depth culling.
    const t=clock.value;
    const pulse=.32*Math.sin(.86*t+seed)+.10*Math.sin(1.69*t-seed);
    const phase=override??(seed+t*rate+pulse);
    let k=i*STRIDE*4, c=1,s=0,x=0,z=0;
    data[k++]=1;data[k++]=0;data[k++]=0;data[k++]=0;
    for(let j=1;j<JOINTS;j++){
      const f=j/(JOINTS-1);
      const kick=phase-lag*f;
      const a=amplitude*effort*gain[j]*(Math.sin(kick)+.062*Math.sin(kick*2-.18*f))+bend*f*.18;
      const ca=Math.cos(a),sa=Math.sin(a);
      // Preserve the shared pivot exactly, including on a tight turn.
      x+=(s-sa)*origin[j];z+=(c-ca)*origin[j];
      data[k++]=c=ca;data[k++]=s=sa;data[k++]=x;data[k++]=z;
    }
    data[k++]=.022*Math.sin(phase*.5+seed)*effort;
    data[k++]=.018*bend;
    data[k++]=.96+.08*Math.sin(seed*8.1);
    // This lane is gape for every hinged/legacy rig. Opted-in marine
    // fish do not have a jaw hinge; use its existing slot for sampled Y.
    data[k]=surfaceOptics?(Number.isFinite(surfaceY)?surfaceY:-1e5):T.MathUtils.clamp(gape,0,1);
  }
  for(let i=0;i<count;i++)pose(i);
  texture.needsUpdate=true;
  geometry.addEventListener('dispose',()=>texture.dispose());
  return {pose,texture,neck,step};
}

function skinShader(rig,vertical,surfaceOptics) {
  const axis=vertical?'yz':'xz';
  return `
    float joint=clamp((${rig.neck.toFixed(4)}-position.z)/${rig.step.toFixed(7)},0.0,6.99999);
    int slot=int(joint);
    vec4 bone=mix(texelFetch(swimBones,ivec2(slot,gl_InstanceID),0),
                  texelFetch(swimBones,ivec2(slot+1,gl_InstanceID),0),fract(joint));
    ${surfaceOptics?'vec4 opticalStroke=texelFetch(swimBones,ivec2(8,gl_InstanceID),0); vec3 stroke=opticalStroke.xyz;':'vec3 stroke=texelFetch(swimBones,ivec2(8,gl_InstanceID),0).xyz;'}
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
    vec2 marks=vec2(vRest.z*110.,vRest.y*145.);
    float freckles=sin(marks.x+sin(marks.y*.7))*cos(marks.y+cos(marks.x*.67));
    float stipple=smoothstep(.907,.996,freckles)*(1.-smoothstep(.26,.93,length(fwidth(marks))));
    diffuseColor.rgb*=1.-.17*stipple;
    float mask=smoothstep(-.075,-.013,vRest.y)*(1.-smoothstep(.05,.088,vRest.y));
    vec2 track=vec2(vRest.z-.081,vRest.y-.044);
    float slash=abs(track.y+.38*track.x+.002*sin(track.x*76.));
    float scar=(1.-smoothstep(.00026,.0012+fwidth(slash),slash))*(1.-smoothstep(.023,.051,abs(track.x)));
    diffuseColor.rgb+=vec3(.06,.069,.077)*scar*mask;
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
export function swimMesh(kind,low,count,clock,{eyeDepth=null,immersed=null,landed=false,balanced=false,surfaceEye=null}={}) {
  const vertical=['dolphin','whale','orca','blueWhale'].includes(kind), marine=vertical||sharkKinds.includes(kind);
  const white=kind==='shark';
  const g=white?whiteSharkForm(low,balanced):marine?marineForm(kind,low,balanced):fishForm(kind==='bait'?'minnow':kind,low,balanced);
  if(kind==='bait'){
    const p=g.attributes.position,c=g.attributes.color;
    for(let j=0;j<p.count;j++){
      const y=p.getY(j),z=p.getZ(j);
      const light=c.getY(j);
      if(light>.052){
        const silver=.27+.73*(1-T.MathUtils.smoothstep(y,-.015,.066));
        c.setXYZ(j,.61*silver,.84*silver,silver);
        if(z<-.31)c.setXYZ(j,.13,.37,.49);
      }
      p.setX(j,p.getX(j)*.79);p.setY(j,y*.78);
    }
    g.computeVertexNormals();
  }
  const fresh=!!eyeDepth;
  // Only opted-in real saltwater schooling fish. Freshwater, landed catches,
  // all hinged jaws and large animal/breach paths keep their exact program.
  const surfaceOptics=!!surfaceEye&&!fresh&&!landed&&(kind==='fish'||kind==='snapper');
  const rig=spine(g,kind,count,clock,surfaceOptics);
  const hinged=sharkKinds.includes(kind);
  const jaw=white?`
    vMouth=step(1.,enamel);
    transformed.y+=min(enamel,.1)*(1.-vMouth)*smoothstep(.01,.38,gape);
    vec2 pivot=vec2(-.031,.282);
    transformed.yz=pivot+jawSwing*(transformed.yz-pivot);
    float forward=smoothstep(.287,.44,position.z);
    float maxilla=forward*gape*(1.-mandible);
    transformed.z+=.011*maxilla*(1.-smoothstep(.432,.5,position.z));
    transformed.y+=maxilla*(.019*smoothstep(-.051,.007,position.y)+.008);
    transformed.y-=gape*mandible*.002*forward;
  `:hinged?`
    float opening=texelFetch(swimBones,ivec2(8,gl_InstanceID),0).w;
    float arc=-.54*mandible*opening;
    vMouth=step(1.,enamel);
    transformed.y+=min(enamel,.1)*(1.-vMouth)*smoothstep(.006,.32,opening);
    float ca=cos(arc),sa=sin(arc);
    vec2 pivot=vec2(-.029,.27);
    mat2 jawSwing=mat2(ca,-sa,sa,ca);
    transformed.yz=pivot+jawSwing*(transformed.yz-pivot);
  `:'';
  const mat=new T.MeshPhongMaterial({
    side:T.DoubleSide,vertexColors:true,forceSinglePass:true,
    transparent:fresh,depthWrite:true,shininess:vertical?37:26,
    specular:vertical?0x465862:0x33434c,
  });
  // Low dolphin and both whales use the exact same axial shader, fog,
  // material flags and no surface detail. Keep their own geometry/rig
  // textures and uniforms; only remove the redundant program variant.
  const program=white?'whiteShark':marine?(vertical?(low&&kind!=='orca'?'whale':kind==='blueWhale'?'whale':kind):'shark'):kind==='eel'||kind==='leviathan'?'serpent':'fish';
  mat.customProgramCacheKey=()=>['marine9',program,low,fresh,landed].join('_')+(surfaceOptics?'_surfaceFish':'');
  mat.onBeforeCompile=s=>{
    s.uniforms.swimBones={value:rig.texture};
    s.uniforms.marineTime=clock;
    s.uniforms.marineImmersed=immersed||eyeDepth||{value:0};
    if(surfaceOptics)s.uniforms.marineSurfaceEye=surfaceEye;
    const vary=(hinged?'varying float vMouth;\n':'')+(marine?'':'varying float vScales;\n')+'varying vec3 vRest, vSeaPoint; varying float vPigment;\n'+(surfaceOptics?'varying float vMarineDepth;\n':'');
    s.vertexShader=vary+(hinged?'attribute float mandible,enamel;\n':'')+(marine?'':'attribute float scales;\n')+'attribute float fin; uniform highp sampler2D swimBones;\n'+s.vertexShader
      .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n'+skinShader(rig,vertical,surfaceOptics)+(marine?'':'vScales=scales;\n'))
      .replace('#include <defaultnormal_vertex>',white?`
        float driveJaw=texelFetch(swimBones,ivec2(8,gl_InstanceID),0).w;
        float gape=smoothstep(.15,1.,driveJaw);
        float jrot=-.572*mandible*gape;
        mat2 jawSwing=mat2(cos(jrot),-sin(jrot),sin(jrot),cos(jrot));
        objectNormal.yz=jawSwing*objectNormal.yz;
      `+'\n#include <defaultnormal_vertex>':'#include <defaultnormal_vertex>')
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        transformed.${vertical?'yz':'xz'}=swing*transformed.${vertical?'yz':'xz'}+bone.zw;
        transformed.y+=fin*(stroke.x+sign(position.x)*stroke.y);
        ${vertical?`
        // A bank propagates to the peduncle while the fluke strokes vertically.
        float behind=smoothstep(-.07,.5,-position.z);
        transformed.x+=behind*stroke.y*3.8;
        transformed.y+=stroke.x*behind*abs(position.x)*2.6;`:''}
        ${jaw}
        vSeaPoint=(modelMatrix*instanceMatrix*vec4(transformed,1.0)).xyz;${surfaceOptics?'\n        vMarineDepth=opticalStroke.w-vSeaPoint.y;':''}`);
    s.fragmentShader=vary+'uniform float marineTime,marineImmersed;\n'+(surfaceOptics?'uniform float marineSurfaceEye;\n':'')+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        diffuseColor.rgb*=vPigment;${surfaceOptics?`
        // Signed camera depth (positive below the actual surface). Preserve
        // exact original lighting once the viewer is swimming underwater.
        float marineThrough=0.;${!low?'\n        float marineVisibility=0.;':''}
        float marinePath=0.;
        float marineLight=0.;
        if (marineSurfaceEye<.085 && vMarineDepth>0.) {
          ${!low?`// Keep the original low-light transmission. Suppress excess
          // brightness from above water without imposing a new pigment.`:`// Only correct the excess low-light flash. Strong daytime light
          // leaves the authored body exactly as it was, not a teal cutout.`}
          marineLight=dot(ambientLightColor,vec3(.2126,.7152,.0722));
          #if NUM_HEMI_LIGHTS > 0
            marineLight+=.45*dot(hemisphereLights[0].skyColor,vec3(.2126,.7152,.0722));
          #endif
          #if NUM_DIR_LIGHTS > 0
            marineLight+=.12*dot(directionalLights[0].color,vec3(.2126,.7152,.0722));
          #endif
          float lowLight=1.-smoothstep(.18,.40,marineLight);
          float dryView=1.-smoothstep(-.14,.085,marineSurfaceEye);
          ${!low?`marineVisibility=dryView*smoothstep(.015,.17,vMarineDepth);
          marineThrough=marineVisibility*lowLight;`:'marineThrough=dryView*smoothstep(.015,.17,vMarineDepth)*lowLight;'}
          if(marineThrough>0.){
            float down=dot(normalize(vViewPosition),(viewMatrix*vec4(0.,1.,0.,0.)).xyz);
            marinePath=vMarineDepth*(1.+.55*(1.-clamp(down,0.,1.)));
          }
        }`:''}${surfaceOptics&&!low?'\n        vec3 marinePigment=diffuseColor.rgb;':''}
        ${surfaceDetail(kind,low)}
        ${low||landed?'':`
          vec2 ray=vSeaPoint.xz*1.73+vSeaPoint.y*.48;
          float c0=sin(ray.x+sin(ray.y+marineTime*.71))+cos(ray.y*1.43+sin(ray.x*.88-marineTime*.55));
          float sunlight=pow(max(0.0,1.0-abs(c0)*.92),5.0);
          float back=smoothstep(-.097,.09,vRest.y);
          float nearField=1.-smoothstep(.001,.009,length(fwidth(vRest)));
          vec3 grainV=vRest*vec3(325.,420.,356.);
          float grainV9=sin(grainV.z+sin(1.8*grainV.y+grainV.x))*sin(grainV.y+.77*grainV.z)*cos(1.93*grainV.x+.04*grainV.y);
          diffuseColor.rgb*=.94+.33*sunlight*clamp(marineImmersed*4.0,0.,1.0)*(.26+.74*back)
            +.072*back+.077*nearField*grainV9;
          diffuseColor.rgb+=vec3(.0,.012,.018)*back;`}${surfaceOptics&&!low?`
        if(marineThrough>0.)diffuseColor.rgb=mix(diffuseColor.rgb,marinePigment,marineThrough*smoothstep(.15,1.9,marinePath)*.24);`:''}`)
      .replace('#include <opaque_fragment>',`
        float rim=pow(1.0-clamp(dot(normal,normalize(vViewPosition)),0.0,1.0),3.0);
        outgoingLight+=vec3(.04,.087,.108)*rim;
        ${hinged||vertical?'outgoingLight+=diffuseColor.rgb*(.065+.128*(1.-smoothstep(-.055,.035,vRest.y)));':''}
        ${marine||low?'':'outgoingLight+=vScales*vec3(.032,.066,.072)*(.5+.5*sin(dot(normal,normalize(vViewPosition))*14.+vRest.z*9.));'}
        ${fresh?`
          float up=dot(normalize(vViewPosition),(viewMatrix*vec4(0.,1.,0.,0.)).xyz);
          float above=mix(.24,.70,smoothstep(.055,.60,up))*smoothstep(-.04,.1,up);
          float under=smoothstep(.035,.16,marineImmersed);
          float alpha=mix(above,.97,under);
          diffuseColor.a*=alpha*(1.0-smoothstep(24.,49.,length(vViewPosition)));
          if(diffuseColor.a<.015) discard;`:''}
        ${hinged?'outgoingLight=mix(outgoingLight,diffuseColor.rgb*(.36+.51*abs(normal.y)),vMouth);':''}${surfaceOptics?`
        if(marineThrough>0.){
          // Dusk should read as a dimly recognizable fish, not painted
          // flat water-colored polygon. Suppress only excess specular/rim
          // energy and a modest portion of warmer transmitted pigment.
          float specLoss=marineThrough*.64*(1.-exp(-.52*marinePath));
          outgoingLight=max(vec3(0.),outgoingLight-specLoss*(
            reflectedLight.directSpecular+reflectedLight.indirectSpecular+
            vec3(.04,.087,.108)*rim));
          vec3 transmission=exp(-vec3(.30,.15,.10)*marinePath);
          vec3 scatter=vec3(.13,.25,.29)*clamp(marineLight,0.,1.4);
          vec3 throughFish=outgoingLight*transmission+scatter*(1.-transmission);
          outgoingLight=mix(outgoingLight,throughFish,marineThrough*.62);
        }${!low?`
        // The existing surface gate already tracks actual local waves and
        // the displayed eye. Leave dark body values and underwater optics
        // unchanged; only dim excess transmitted brightness from above.
        if(marineVisibility>0.){
          float excess=smoothstep(.065,.30,dot(outgoingLight,vec3(.2126,.7152,.0722)));
          outgoingLight*=1.-.48*marineVisibility*smoothstep(.09,1.30,vMarineDepth)*excess;
        }`:''}`:''}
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
