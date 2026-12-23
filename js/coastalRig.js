// Coastal swimmers face +Z. Each instance owns one row of 3x4 joint matrices.
// Pivots are given in the undeformed mesh's coordinates, in metres.
import * as T from 'three';
import { turtleForm, turtleDetail } from './turtleForm.js';
import { stingrayForm, stingrayDetail } from './stingrayForm.js';

const {sin, cos} = Math;
const {clamp, smoothstep} = T.MathUtils;

// The trough between bouts is a long glide under a nearly extended paddle.
// Travel and the wing rig share the same cadence, even after a slot change.
export function strokeDrive(ray, t, seed) {
  const pulse=cos(t*(ray?.47:.57)+seed*1.79);
  return ray ? .69+.29*pulse : .10+.90*smoothstep(pulse,-.76,.05);
}

function skeleton(ray, capacity) {
  const count=ray?26:12, width=3*count;
  const data=new Float32Array(width*capacity*4);
  const texture=new T.DataTexture(data,width,capacity,T.RGBAFormat,T.FloatType);
  const bones=Array.from({length:count},()=>new T.Matrix4());
  const euler=new T.Euler(0,0,0,'YZX');
  let start=0;
  function joint(id,parent,x,y,z,pitch,yaw,roll) {
    const m=bones[id].makeRotationFromEuler(euler.set(pitch,yaw,roll));
    const a=m.elements;
    // T(pivot) R T(-pivot), then inherit the parent's entire movement.
    a[12]=x-a[0]*x-a[4]*y-a[8]*z;
    a[13]=y-a[1]*x-a[5]*y-a[9]*z;
    a[14]=z-a[2]*x-a[6]*y-a[10]*z;
    if(parent) m.premultiply(bones[parent]);
    let k=start+id*12;
    for(let row=0;row<3;row++){
      data[k++]=a[row];data[k++]=a[row+4];data[k++]=a[row+8];data[k++]=a[row+12];
    }
  }
  function turtleStroke(t,seed,turn,effort,speed) {
    const beat=seed+t*(2.88+.21*sin(seed))+.19*sin(t*.89+seed)+.32*sin(t*.57+seed*1.79);
    // Raise the flexible blade on recovery, then extend it for the quicker
    // power stroke. Both sides beat together. The inside flipper feathers.
    const phase=beat+.24*sin(beat), scan=sin(t*.88+seed);
    const drive=effort*(.85+.17*speed);
    joint(1,0,0,.02,.26,-.075+.068*scan,.24*turn+.08*scan,0);
    joint(2,1,0,.04,.40,.043*cos(t*1.31+seed),.15*turn+.06*sin(t*.61+seed),-.07*turn);
    for(let s=-1;s<=1;s+=2){
      const j=s>0?3:6, inside=s*turn;
      const strength=drive*(1-.21*inside);
      const angle=phase+.08*inside, recover=.5+.5*cos(angle);
      joint(j,0,.18*s,.01,.20,
        .39*strength*cos(angle)-.06,
        s*(.10-.31*strength*cos(angle)+.17*inside),
        s*(-.025+.80*strength*sin(angle)-.08*inside));
      joint(j+1,j,.39*s,-.02,.13,
        .18*strength*sin(angle-.7),
        s*(.04+.41*strength*recover),
        s*(.24*strength*sin(angle-1.28)));
      joint(j+2,j+1,.53*s,-.04,.046,
        .12*strength*cos(angle-.6),0,s*.25*strength*sin(angle-1.72));
      joint(s>0?9:10,0,.14*s,0,-.23,
        .14*scan+.19*inside,s*(.13+.11*scan)-.35*turn,s*(.12*drive*cos(angle-.7)-.17*inside));
    }
    joint(11,0,0,0,-.30,.05*scan,.10*scan+.17*turn,0);
  }
  function rayStroke(t,seed,turn,effort,speed) {
    const beat=seed+t*(3.72+.31*sin(seed))+.22*sin(t*.72+seed)+.45*sin(t*.47+seed*1.79);
    const drive=(.38+.62*effort)*(.82+.18*speed);
    for(let s=-1;s<=1;s+=2) {
      // Three adjacent leading-to-trailing chains. A travelling crest runs
      // backwards over the disc while the tips lag behind the central ridge.
      for(let row=0;row<3;row++) for(let col=0;col<3;col++){
        const j=(s>0?1:10)+3*col+row;
        const phase=beat-row*1.92-col*.57+.19*s*turn;
        const angle=(.185+.088*col)*sin(phase)*drive*(1-.16*s*turn);
        joint(j,col?j-3:0,s*(col===0?.105:col===1?.25:.46),0,.24-.24*row,
          -.055*drive*cos(phase),0,s*(angle+.027)-.037*turn);
      }
    }
    // The whip is towed. A turn reaches the tail with progressively more lag.
    for(let j=0;j<7;j++){
      const ripple=t*2.35+seed-j*.68;
      joint(19+j,j?18+j:0,0,0,-.30-j*.11,
        .036*sin(ripple)+.014,.083*turn*(1-.07*j)+.055*cos(ripple)+.027*sin(beat-j*.59),0);
    }
  }
  function pose(i,t,seed=0,turn=0,effort=strokeDrive(ray,t,seed),speed=.75){
    start=i*width*4;
    data[start]=data[start+5]=data[start+10]=1;
    (ray?rayStroke:turtleStroke)(t,seed,clamp(turn,-1,1),clamp(effort,0,1),clamp(speed,.2,1.6));
  }
  for(let i=0;i<capacity;i++)pose(i,0,i);
  texture.needsUpdate=true;
  return {pose,texture};
}

// Row vectors are stored contiguously. Construct three columns so a row
// position times a mat3x4 gives the skinned XYZ in one expression.
const vertexHeader=`
  attribute vec4 skinIndex,skinWeight;
  attribute float mark;
  varying vec3 vRest,vReef;
  varying float vMark;
  uniform highp sampler2D coastBones;
  mat3x4 coastalBone(float index) {
    int k=int(index)*3;
    return mat3x4(texelFetch(coastBones,ivec2(k,gl_InstanceID),0),
                  texelFetch(coastBones,ivec2(k+1,gl_InstanceID),0),
                  texelFetch(coastBones,ivec2(k+2,gl_InstanceID),0));
  }
`;
const vertexBlend=`
  mat3x4 joints=coastalBone(skinIndex.x)*skinWeight.x;
  if(skinWeight.y>0.)joints+=coastalBone(skinIndex.y)*skinWeight.y;
  if(skinWeight.z>0.)joints+=coastalBone(skinIndex.z)*skinWeight.z;
  if(skinWeight.w>0.)joints+=coastalBone(skinIndex.w)*skinWeight.w;
  objectNormal=normalize(vec4(objectNormal,0.)*joints);
  vRest=position;
  vMark=mark;
`;

export function coastalMesh(kind,low,capacity,balanced=false) {
  const ray=kind==='ray', g=ray?stingrayForm(low,balanced):turtleForm(low,balanced);
  const rig=skeleton(ray,capacity),clock={value:0};
  const mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,
    shininess:ray?21:30,specular:ray?0x243437:0x383b32});
  mat.customProgramCacheKey=()=>'coast9_'+kind+'_'+low;
  mat.onBeforeCompile=sh=>{
    sh.uniforms.coastBones={value:rig.texture};
    sh.uniforms.coastTime=clock;
    sh.vertexShader=vertexHeader+sh.vertexShader
      .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n'+vertexBlend)
      .replace('#include <begin_vertex>',`
        vec3 transformed=vec4(position,1.)*joints;
        vReef=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;
      `);
    sh.fragmentShader='varying vec3 vRest,vReef; varying float vMark; uniform float coastTime;\n'+sh.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        {
          ${ray?stingrayDetail:turtleDetail}
        }
        ${low?'':`
        vec2 lightPos=vReef.xz*3.48+vReef.y*.37;
        float bands=sin(lightPos.x+sin(lightPos.y+coastTime*.63))
                  +cos(lightPos.y*1.33+sin(lightPos.x*.79-coastTime*.62));
        float lightLine=pow(max(0.,1.-abs(bands)),5.);
        float topLight=smoothstep(-.06,.12,vRest.y);
        float scales=sin(dot(vRest,vec3(255.,323.,46.))+sin(vRest.z*172.))*cos(dot(vRest,vec3(21.,255.,440.)));
        float clarity=1.-smoothstep(.001,.007,length(fwidth(vRest)));
        diffuseColor.rgb*=.89+.125*topLight+(.07*scales*clarity)+.32*lightLine*(.23+.77*topLight);
        diffuseColor.b+=.016*topLight;
        `}`)
      .replace('#include <opaque_fragment>',`
        float edgeLight=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
        outgoingLight+=vec3(.025,.069,.077)*edgeLight*edgeLight*edgeLight;
        #include <opaque_fragment>`);
  };
  g.addEventListener('dispose',()=>rig.texture.dispose());
  const m=new T.InstancedMesh(g,mat,capacity);
  m.name=ray?'coastal_stingrays':'coastal_sea_turtles';
  m.frustumCulled=false;m.visible=false;m.count=0;
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  m.userData.pose=rig.pose;
  m.userData.flush=t=>{
    clock.value=t;
    rig.texture.needsUpdate=true;
    m.instanceMatrix.needsUpdate=true;
  };
  return m;
}
