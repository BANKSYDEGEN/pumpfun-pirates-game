// One indexed batch per tower. Use the same world-scale finishes on shaped
// stones, handrails and castings. All geometry is local to the beacon.
import * as T from 'three';
import { toon } from './toon.js';
const flavors = ['stone','paint','brick','slate','wood','iron','brass','copper','window','glass','rope','light','shadow',
  'tile','cloth','plaster','marble','velvet','skin','fish','leaf','ceramic'];
const types = Object.fromEntries(flavors.map((k,i)=>[k,i]));
const to = new T.Vector3(), up = new T.Vector3(0,1,0);
const scales = new T.Vector3(), orient = new T.Quaternion(), world = new T.Matrix4(), angles = new T.Euler();
const pos = new T.Vector3(), norm = new T.Vector3(), rotation = new T.Matrix3();
const unit = new T.BoxGeometry();
const rods = new Map(), tint = new T.Color(), edge = new T.Vector3();
const vec = new T.Vector3(), end = new T.Vector3();

export function masonryBatch(d) {
  const {far,low,stone,ultra}=d;
  let size=far ? 2400 : low ? 12500 : 32000, n=0, count=0;
  let xyz=new Float32Array(size*3), normals=new Int16Array(size*3), rgb=new Uint8Array(size*3);
  let codes=new Uint8Array(size), tags=ultra?new Uint8Array(size):null, index=new Uint32Array(size*3);
  function grow(a){const b=new a.constructor(a.length*2);b.set(a);return b;}
  function alloc(k,indices){
    while(n+k>size){size*=2;xyz=grow(xyz);normals=grow(normals);rgb=grow(rgb);codes=grow(codes);if(tags)tags=grow(tags);}
    while(count+indices>index.length)index=grow(index);
  }
  function vertex(x,y,z,nx,ny,nz,code,shade){
    const j=n*3;
    xyz[j]=x;xyz[j+1]=y;xyz[j+2]=z;
    normals[j]=Math.round(nx*32767);normals[j+1]=Math.round(ny*32767);normals[j+2]=Math.round(nz*32767);
    // Contact on undersides and stone near the high water line.
    const exposure=shade*(1+.28*Math.min(0,ny))*(1-.18*Math.max(0,Math.min(1,1-y*.86)));
    rgb[j]=Math.min(255,Math.round(tint.r*exposure*255));
    rgb[j+1]=Math.min(255,Math.round(tint.g*exposure*255));
    rgb[j+2]=Math.min(255,Math.round(tint.b*exposure*255));
    codes[n]=code;
    if(tags)tags[n]=code<=2?(stone?2:1):0;
    n++;
  }
  let localUV=null;
  function face(kind,color,a,b,c,e,shade,uv){
    alloc(e?4:3,e?6:3);
    tint.set(color);
    const code=types[kind]??0, first=n;
    vec.fromArray(a);edge.fromArray(b).sub(vec);norm.fromArray(c).sub(vec);
    norm.crossVectors(edge,norm).normalize();
    if(uv?.[0]?.length===5){
      let at=0;
      for(const p of e?[a,b,c,e]:[a,b,c]){
        const smooth=uv[at++];vertex(p[0],p[1],p[2],smooth[2],smooth[3],smooth[4],code,shade);
      }
    }else for(const p of e?[a,b,c,e]:[a,b,c])vertex(p[0],p[1],p[2],norm.x,norm.y,norm.z,code,shade);
    if(uv){if(!localUV)localUV=[];localUV.push([first,uv]);}
    index[count++]=first;index[count++]=first+1;index[count++]=first+2;
    if(e){index[count++]=first;index[count++]=first+2;index[count++]=first+3;}
  }
  function add(geo,color,matrix,kind='stone',shade=1){
    const p=geo.attributes.position,nor=geo.attributes.normal,idx=geo.index,code=types[kind]??0;
    if(!nor)geo.computeVertexNormals();
    const normalsIn=geo.attributes.normal;
    alloc(p.count,idx?idx.count:p.count);
    const first=n;
    rotation.getNormalMatrix(matrix);tint.set(color);
    for(let i=0;i<p.count;i++){
      pos.fromBufferAttribute(p,i).applyMatrix4(matrix);
      norm.fromBufferAttribute(normalsIn,i).applyMatrix3(rotation).normalize();
      vertex(pos.x,pos.y,pos.z,norm.x,norm.y,norm.z,code,shade);
    }
    if(idx)for(let i=0;i<idx.count;i++)index[count++]=first+idx.array[i];
    else for(let i=0;i<p.count;i++)index[count++]=first+i;
  }
  function cyl(kind,col,a,b,ra,rb,s=0,open=false) {
    const g=new T.CylinderGeometry(rb,ra,b-a,s||(far?12:low?20:40),1,open);
    add(g,col,world.makeTranslation(0,(a+b)*.5,0),kind);
  }
  function box(kind,col,x,y,z,w,h,depth,yaw=0,rx=0,rz=0){
    orient.setFromEuler(angles.set(rx,yaw,rz,'YXZ'));
    add(unit,col,world.compose(vec.set(x,y,z),orient,scales.set(w,h,depth)),kind);
  }
  function rod(kind,col,a,b,r,sides=6,endR=r){
    vec.fromArray(a);end.fromArray(b);to.subVectors(end,vec);
    const len=to.length();if(len<1e-6)return;
    orient.setFromUnitVectors(up,to.multiplyScalar(1/len));
    let g;
    if(endR===r){
      if(!rods.has(sides))rods.set(sides,new T.CylinderGeometry(1,1,1,sides));
      g=rods.get(sides);scales.set(r,len,r);
    }else{g=new T.CylinderGeometry(endR,r,1,sides);scales.set(1,len,1);}
    add(g,col,world.compose(vec.lerp(end,.5),orient,scales),kind);
  }
  function finish() {
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(xyz.slice(0,n*3),3));
    g.setAttribute('color',new T.BufferAttribute(rgb.slice(0,n*3),3,true));
    g.setAttribute('normal',new T.BufferAttribute(normals.slice(0,n*3),3,true));
    g.setAttribute('lhKind',new T.BufferAttribute(codes.slice(0,n),1));
    if(tags)g.setAttribute('lhSurface',new T.BufferAttribute(tags.slice(0,n),1));
    g.setIndex(new T.BufferAttribute(n<65535?new Uint16Array(index.subarray(0,count)):index.slice(0,count),1));
    if(localUV)g.userData.localUV=localUV;
    g.computeBoundingSphere();return g;
  }
  return {box,cyl,add,rod,tri:(k,c,a,b,z,s=1)=>face(k,c,a,b,z,null,s),quad:(k,c,a,b,z,e,s=1,uv)=>face(k,c,a,b,z,e,s,uv),finish};
}

// A shared, repeating 256 KiB field. Its mip chain filters fine pitting at
// distance. The four channels provide coarse weathering, chips, grit and salt.
let grain;
function saltMap(){
  if(grain)return grain;
  let seed=9147;
  const data=new Uint8Array(256*256*4);
  for(let i=0;i<data.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;data[i]=seed>>>24;}
  grain=new T.DataTexture(data,256,256,T.RGBAFormat);
  grain.generateMipmaps=true;grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter;
  grain.wrapT=grain.wrapS=T.RepeatWrapping;grain.userData.shared=true;grain.needsUpdate=true;
  return grain;
}

const finishes=new Map();
export function beaconFinish({ultra,low,far,mid,gallery}){
  // Retain the compact light ramp on small phones and background sea stacks.
  const pbr=!mid&&!far&&(ultra||(!low&&!!gallery));
  const key=['coastal-light-4',+ultra,+low,+far,+!!mid,+pbr].join('-');
  if(finishes.has(key))return finishes.get(key);
  const m=pbr?new T.MeshStandardMaterial({vertexColors:true,roughness:.79}):toon(0xffffff,null,{vertexColors:true});
  m.name=key;m.userData.shared=true;
  if(mid){
    // One filtered salt/stone sample on the medium silhouette, instead
    // of three samples, mortar derivatives and a PBR normal perturbation.
    m.onBeforeCompile=s=>{
      s.uniforms.lhSalt={value:saltMap()};
      s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
        varying vec3 vLhMid; varying vec3 vLhN;`)
        .replace('#include <begin_vertex>',`#include <begin_vertex>
        vLhMid=position; vLhN=abs(normal);`);
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
        varying vec3 vLhMid; varying vec3 vLhN; uniform sampler2D lhSalt;`)
        .replace('#include <color_fragment>',`#include <color_fragment>
        vec2 cut=vLhN.y>.71?vLhMid.xz:(vLhN.x>vLhN.z?vLhMid.zy:vLhMid.xy);
        float salt=texture2D(lhSalt,cut*.055).r-.5;
        diffuseColor.rgb*=1.+salt*.17;`);
    };
    m.customProgramCacheKey=()=>key;
  }else if(!far){
    m.onBeforeCompile=s=>{
      s.uniforms??={};s.uniforms.lhSalt={value:saltMap()};
      s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
        attribute float lhKind; varying vec4 vLhWall; varying vec4 vLhFace;
        ${ultra?'attribute float lhSurface;':''}`)
        .replace('#include <begin_vertex>',`#include <begin_vertex>
          vLhWall = vec4(position, ${ultra?'lhSurface':'1.0'});
          vLhFace = vec4(normal,lhKind);`);
      s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
        varying vec4 vLhWall; varying vec4 vLhFace; uniform sampler2D lhSalt;`)
        .replace('#include <color_fragment>',`#include <color_fragment>
        vec3 lp = vLhWall.xyz;
        float kind = vLhFace.w;
        vec3 ln = abs(vLhFace.xyz);
        float distFade = 1.-smoothstep(30.,100.,length(vViewPosition));
        float stone = 1.-step(3.5,kind);
        float wash = 1.-step(.4,abs(kind-1.));
        float wood = 1.-step(.4,abs(kind-4.));
        float casting = step(4.5,kind)*(1.-step(7.5,kind));
        float brass = 1.-step(.4,abs(kind-6.));
        float pane = step(7.5,kind)*(1.-step(9.5,kind));
        float glow = 1.-step(.45,abs(kind-11.));
        vec2 cut = ln.y>.71?lp.xz:(ln.x>ln.z?lp.zy:lp.xy);
        vec2 grainDir=mix(vec2(1.),vec2(1.9,.165),wood);
        vec4 pit=texture2D(lhSalt,cut*grainDir*.46)-.5;
        vec4 crust=texture2D(lhSalt,(cut*grainDir+pit.zy*.021)*.033)-.5;
        vec4 run=texture2D(lhSalt,cut*vec2(.034,.0025)+.003*crust.rg)-.5;
        float streak=smoothstep(.07,.5,run.y+.24*crust.x);
        float grit=dot(pit,vec4(.13,.16,.14,.1))+.29*crust.r+.12*crust.b;
        float arc=atan(lp.z,lp.x+.00001)*.15915494;
        vec2 wall=vec2(arc*31.,lp.y*2.76);
        wall.x+=mod(floor(wall.y),2.)*.5;
        vec2 joint=abs(fract(wall+crust.xy*.022)-.5);
        float aa=clamp(1.55*length(fwidth(lp)),.013,.32);
        float mortar = smoothstep(.465-aa,.49,max(joint.x,joint.y))*(1.-smoothstep(.1,.30,aa));
        float damp=1.-smoothstep(.18,2.18,lp.y+.73*crust.g+.8*run.x);
        vec3 base=diffuseColor.rgb;
        base*=1.+grit*(.82+.46*wood+.36*stone)-streak*(.21*stone+.14*casting)-.15*mortar*wash;
        base*=mix(vec3(1.),vec3(.60,.69,.57),damp*stone);
        float chips=smoothstep(.27,.51,crust.r+pit.b*.31+run.x*.23);
        base=mix(base,vec3(.50,.37,.245),chips*wash*.53);
        base=mix(base,vec3(.116,.24,.182),chips*casting*.33);
        base+=vec3(.045,.033,.017)*brass;
        diffuseColor.rgb=mix(diffuseColor.rgb,max(vec3(.002),base),distFade);
        float heightLh=(grit*.0031+crust.r*.003-streak*.0016-.0035*mortar*wash)*distFade;
        `)
        .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
          totalEmissiveRadiance+=vec3(1.,.55,.20)*(glow*1.6+pane*.13);
        `);
      if(pbr){
        s.fragmentShader=s.fragmentShader
          .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
            roughnessFactor=clamp(.84-.4*casting-.12*brass-.54*pane-.18*wood-.17*damp+grit*.23,.18,.97);`)
          .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
            metalnessFactor=(.28+.23*brass)*casting*(1.-chips);`)
          .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
            vec3 pu=dFdx(-vViewPosition),pv=dFdy(-vViewPosition);
            vec3 bu=cross(pv,normal),bv=cross(normal,pu);
            float areaLh=dot(pu,bu);
            vec3 bevel=bu*dFdx(heightLh)+bv*dFdy(heightLh);
            normal=normalize(normal-sign(areaLh)*bevel/max(.000003,abs(areaLh)));
          `);
      }
    };
    m.customProgramCacheKey=()=>key;
  }
  finishes.set(key,m);return m;
}
