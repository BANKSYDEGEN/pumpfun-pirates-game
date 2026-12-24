// Winter dressing for the existing plaza. Four draws for the complete tree.
// All motion lives in the lamp shaders, driven by one shared event clock.
import * as THREE from 'three';
import { addFir, firRadius, loadFirMap, woodwork } from './holidayFir.js';
import { addParcels } from './holidayParcels.js';
import { addFinial } from './holidayFinial.js';

export const HARBOR_HOLIDAY_SITE = Object.freeze({ lx:6, lz:-12.4, revealR:230 });
const V=THREE.Vector3, TAU=Math.PI*2;
const seed=i=>{const n=Math.sin(i*12.9898+91.13)*43758.5453;return n-Math.floor(n);};
const GLASS=[0xb30f22,0xe6ad45,0xa31a27,0x1a7870,0xe3ded1,0xcb1630,0xefa74c,0x752436];
const LAMPS=[0xffbd58,0xffe3a0,0xff5234,0xffd987,0x68d9ab,0xffcd63,0xffefc5,0xe9402c,0xffc16c];

// Pack authored geometry, spheres and fittings directly into indexed arrays.
// Reusing unit meshes avoids cloning or merging hundreds of small objects.
function batch(lamps=false){
  const p=[],n=[],c=[],f=[],ix=[],tint=new THREE.Color();
  let far=0;
  function put(g,colour,metal=0,rough=.67,emission=0,at=null,s=1,sy=s){
    const offset=p.length/3, {position,normal,color}=g.attributes;
    tint.setHex(colour);
    for(let i=0;i<position.count;i++){
      p.push((at?.x||0)+position.getX(i)*s,(at?.y||0)+position.getY(i)*sy,(at?.z||0)+position.getZ(i)*s);
      n.push(normal.getX(i),normal.getY(i)*s/sy,normal.getZ(i));
      if(color)c.push(tint.r*color.getX(i),tint.g*color.getY(i),tint.b*color.getZ(i));
      else c.push(tint.r,tint.g,tint.b);
      if(lamps)f.push(metal);else f.push(metal,rough,emission);
    }
    const I=g.index;
    for(let k=0,N=I?I.count:position.count;k<N;k++)ix.push(offset+(I?I.getX(k):k));
  }
  function mesh(name,material){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));
    g.setAttribute(lamps?'aBlink':'aFinish',new THREE.Float32BufferAttribute(f,lamps?1:3));
    g.setIndex(ix);g.userData.far=far;
    const o=new THREE.Mesh(g,material);o.name=name;return o;
  }
  return {put,mesh,mark:()=>{far=ix.length;}};
}

// One material gives wood, satin, lacquer and brass separate finishes.
// A sky strip and a warm window reflection keep baubles legible when the
// harbor renderer runs without an environment cubemap.
function surfaces(){
  const m=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide});
  m.customProgramCacheKey=()=> 'harbor-fir-fittings-v2';
  m.onBeforeCompile=sh=>{
    sh.vertexShader='attribute vec3 aFinish; varying vec3 vFinish; varying vec3 vWood; varying vec3 vEtch;\n'+sh.vertexShader.replace(
      '#include <begin_vertex>','#include <begin_vertex>\nvFinish=aFinish; vWood=position; vEtch=normal;');
    sh.fragmentShader='varying vec3 vFinish;varying vec3 vWood; varying vec3 vEtch;\n'+sh.fragmentShader.replace(
      '#include <metalnessmap_fragment>','float metalnessFactor=vFinish.x;').replace(
      '#include <roughnessmap_fragment>','float roughnessFactor=vFinish.y;').replace(
      '#include <opaque_fragment>',`
        outgoingLight += diffuseColor.rgb*(.09+vFinish.z);
        if(vFinish.y>.83){
          // Rough, fluted spruce bark with a finer layer of broken scales.
          vec3 p=vWood;
          float seam=sin(107.*p.x+53.*p.z+4.*sin(p.y*6.+p.x*17.))+sin(p.z*177.-p.x*126.+p.y*11.);
          float chips=fract(sin(dot(floor(p*vec3(116.,28.,119.)),vec3(12.76,3.25,33.69)))*1658.);
          float nearDetail=1.-smoothstep(4.,15.,length(vViewPosition));
          outgoingLight*=mix(.92,.85+.26*seam+.53*(chips-.5),nearDetail);
        }
        if(vFinish.x>.07){
          vec3 viewDir=normalize(vViewPosition);
          vec3 wr=inverseTransformDirection(reflect(-viewDir,normal),viewMatrix);
          float sky=smoothstep(-.12,.2,wr.y);
          float spec=pow(max(dot(wr,normalize(vec3(-.4,.79,.55))),0.),76.);
          float fres=pow(1.-clamp(dot(normal,viewDir),0.,1.),3.);
          vec3 env=mix(vec3(.07,.055,.04),vec3(.63,.79,1.),sky);
          env+=vec3(.39,.42,.47)*smoothstep(.03,.55,-wr.y);
          if(vFinish.y<.23){
            // Small warm window reflections in the silvered glass.
            float az=atan(wr.x,wr.z);
            float cells=cos(az*24.);
            float windows=smoothstep(.08,.40,cells)*(1.-smoothstep(.029,.051,abs(wr.y+.09)));
            env+=vec3(1.65,1.09,.48)*windows*(.51+.42*cos(az*5.));
            float glint=max(0.,dot(wr,normalize(vec3(.25,.56,.79))));
            env+=vec3(.96,.81,.59)*pow(glint,96.);
            if(vFinish.z>.14){
              vec3 ng=normalize(vEtch);
              float lineWidth=abs(abs(ng.y)-.29-.060*cos(atan(ng.x,ng.z)*10.));
              float line=1.-smoothstep(.009,.022,lineWidth);
              outgoingLight+=vec3(.79,.43,.104)*line;
            }
          }
          vec3 coat=mix(diffuseColor.rgb,vec3(.9,.95,1.),.05+.27*fres);
          outgoingLight+=(coat*env+vec3(1.,.92,.8)*spec*2.)*vFinish.x*(1.16-vFinish.y);
        }
        #include <opaque_fragment>`);
  };
  return m;
}

const pulse=`
  float lamp(float i,float time){
    float a=.5+.5*sin(time*(1.42+.35*sin(i*31.))+.65*i);
    float b=.5+.5*sin(i*18.+time*2.18);
    return i>20. ? .945+.055*cos(time*1.7) : .61+.28*a+.53*b*b*b*b;
  }
`;
function bulbs(phase){
  const m=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false});
  m.customProgramCacheKey=()=> 'harbor-fir-lights-v2';
  m.onBeforeCompile=sh=>{
    sh.uniforms.uHolidayTime=phase;
    sh.vertexShader='attribute float aBlink; varying float vLamp; varying float vShell; uniform float uHolidayTime;\n'+pulse+
      sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvLamp=lamp(aBlink,uHolidayTime); vShell=aBlink>20.?1.:max(.0,dot(normalize(normalMatrix*normal),normalize(-(modelViewMatrix*vec4(position,1.)).xyz)));');
    sh.fragmentShader='varying float vLamp;varying float vShell;\n'+sh.fragmentShader.replace('#include <color_fragment>',
      '#include <color_fragment>\ndiffuseColor.rgb*=mix(.72,1.41,vShell)*vLamp;diffuseColor.rgb+=vec3(.94,.64,.23)*smoothstep(.50,.99,vShell)*vLamp;');
  };
  return m;
}

// Soft light spill is batched with a feathered contact shadow. A zero alpha
// emissive pixel adds light through premultiplied blending without sorting.
function spill(phase){
  const p=[],uv=[],rgb=[],data=[],idx=[],tint=new THREE.Color();
  function dot(at,r,colour,blink,power){
    const n=p.length/3;tint.setHex(colour);
    for(const [x,y] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
      p.push(at.x,at.y,at.z);uv.push(x,y);rgb.push(tint.r,tint.g,tint.b);
      data.push(r,blink,power);
    }
    idx.push(n,n+1,n+2,n+1,n+3,n+2);
  }
  dot(new V(0,.036,0),3.43,0,-1,.57);
  function mesh(){
    const g=new THREE.BufferGeometry();
    for(const [name,a,k] of [['position',p,3],['uv',uv,2],['color',rgb,3],['aLight',data,3]])
      g.setAttribute(name,new THREE.Float32BufferAttribute(a,k));
    g.setIndex(idx);
    g.boundingSphere=new THREE.Sphere(new V(0,6.45,0),8.7);
    const m=new THREE.ShaderMaterial({
      transparent:true,premultipliedAlpha:true,depthWrite:false,toneMapped:false,
      vertexColors:true,side:THREE.DoubleSide,uniforms:{uHolidayTime:phase},
      vertexShader:pulse+`
        attribute vec3 aLight;uniform float uHolidayTime;
        varying vec2 vUV;varying vec3 vTint;varying vec2 vGlow;
        void main(){
          vUV=uv;vTint=color;
          vec4 v=modelViewMatrix*vec4(position,1.);
          float phase=aLight.y;
          if(phase<0.){
            v=modelViewMatrix*vec4(position+vec3(uv.x,0.,uv.y)*aLight.x,1.);
          }else{
            v.xy+=uv*aLight.x;
            v.z+=min(.085,-v.z*.018);
          }
          gl_Position=projectionMatrix*v;
          vGlow=vec2(phase,aLight.z*lamp(phase,uHolidayTime));
        }`,
      fragmentShader:`
        varying vec2 vUV;varying vec3 vTint;varying vec2 vGlow;
        void main(){
          float d=dot(vUV,vUV);
          if(d>1.)discard;
          if(vGlow.x<0.){
            gl_FragColor=vec4(0.,0.,0.,.54*(1.-smoothstep(.025,1.,d)));
          }else{
            float beam=1.-sqrt(d);
            float halo=beam*beam/(1.+10.*d);
            float star=max(0.,1.-min(abs(vUV.x),abs(vUV.y))*33.);
            gl_FragColor=vec4(vTint*vGlow.y*(halo+.28*star*star*beam*beam),0.);
          }
        }`
    });
    const o=new THREE.Mesh(g,m);o.name='harbor_fir_soft_light';return o;
  }
  return {dot,mesh};
}

function baubles(solid,wood,tips,low,lights){
  const sphere=new THREE.SphereGeometry(1,low?7:11,low?5:8);
  const cap=new THREE.CylinderGeometry(.79,1,1,low?5:8);
  const taken=[];
  for(const [i,b] of tips.entries()){
    if(b.level===0||b.level>15||b.rnd<(low?.63:.42))continue;
    const radius=(.108+.066*seed(i+2))*(1-.021*b.level);
    const hook=b.head.clone(), drop=.077+.126*seed(i+17);
    const ball=hook.clone();ball.y-=drop+radius;
    const touches=()=>lights.some(v=>v.distanceToSquared(ball)<(radius+.106)**2);
    if(touches())ball.y-=.126;
    if(touches())ball.y-=.113;
    if(touches()||taken.some(v=>v.distanceToSquared(ball)<.40))continue;
    taken.push(ball);
    const pin=ball.clone();pin.y+=radius*1.02;
    wood.taper([hook,pin],[.007,.007],0xc09552,3,0);
    solid.put(sphere,GLASS[i%GLASS.length],.63,.17,(i%4===2?.156:.067),ball,radius);
    solid.put(cap,0xf5c868,.73,.29,0,pin,radius*.29,radius*.31);
  }
}

function garland(solid,lit,glow,wood,low){
  const p=[],r=[],lights=[],count=low?116:176, turns=6.66;
  const bulb=new THREE.SphereGeometry(1,low?5:7,low?3:5);
  const socket=new THREE.CylinderGeometry(.81,1,1,5,1,true);
  // One wire winds around the greenery. Allocate lamps by circumference
  // so spacing does not collapse as the spiral approaches the star.
  for(let i=0;i<count;i++){
    const u=i/(count-1),t=(1-Math.sqrt(1-.96*u))/.8;
    const a=t*TAU*turns+.35;
    const y=1.81+t*8.94-(.09+.065*(1-t))*(.5-.5*Math.cos(5*a+.8))+.036*Math.sin(3*a);
    const radius=firRadius(y)*1.012+.055+.085*Math.sin(4*a+.32)*(1-t);
    const v=new V(Math.sin(a)*radius,y,Math.cos(a)*radius);
    p.push(v);r.push(.012);
    const b=v.clone();b.y-=.059;lights.push(b);
    const colour=LAMPS[(i+Math.floor(5*t))%LAMPS.length],phase=16*t;
    const scale=(low?.055:.048)+(i%6===0?.013:0);
    if(!low){const seat=v.clone();seat.y-=.012;solid.put(socket,0x635541,.32,.48,0,seat,.027,.045);}
    lit.put(bulb,colour,phase,0,0,b,scale,scale*1.19);
    glow.dot(b,scale*6.25,colour,phase,.51);
  }
  wood.taper(p,r,0x253127,low?3:4,0);
  for(const side of [-1,1])glow.dot(new V(side*.078,11.83,side*.384),1.03,0xffce68,32,.39);
  return lights;
}

function* makeTree(low){
  const phase={value:0},group=new THREE.Group();
  group.name='harbor_christmas_tree';
  const solid=batch(),lit=batch(true),glow=spill(phase);
  const wood=woodwork(solid.put);
  const {tips,mesh}=yield* addFir(group,solid.put,wood,low);
  yield;
  addFinial(solid.put,lit.put,low);
  lit.mark();
  addParcels(solid.put,low);
  yield;
  const lights=garland(solid,lit,glow,wood,low);
  // The expensive spheres fall below two to three pixels at long range.
  // Preserve the trunk and trim, and keep the lit strand via its soft lights.
  yield;
  wood.finish();
  yield;
  solid.mark();
  const hooks=woodwork(solid.put);
  baubles(solid,hooks,tips,low,lights);
  hooks.finish();
  yield;
  group.add(solid.mesh('harbor_christmas_evergreen_and_gifts',surfaces()));
  yield;
  group.add(lit.mesh('harbor_christmas_light_garland',bulbs(phase)),glow.mesh());
  for(const o of group.children){
    o.userData.noMerge=true;o.castShadow=false;o.receiveShadow=false;
    o.updateMatrix();o.matrixAutoUpdate=false;
  }
  loadFirMap(mesh.material,low);
  return {group,phase};
}

/** Lazily attach to the Foot scene only while the existing winter event is running. */
export function attachHarborHolidayTree({ parent, x, z, yaw, groundY, low, isWinter }) {
  let tree=null,building=null;
  // The dock updater provides the scheduling. No RAF or timer survives a
  // removed scene. In a browser, break construction at branch whorls and
  // batch boundaries. Offline exporters may complete synchronously.
  const sliced=typeof requestAnimationFrame==='function';
  return (cam, time, allowArt) => {
    if(!isWinter()){
      building=null;
      if(tree){
        tree.group.removeFromParent();
        for(const m of tree.group.children){m.geometry.dispose();m.material.dispose();}
        tree=null;
      }
      return;
    }
    const distance=(cam.x-x)**2+(cam.z-z)**2;
    const inside=distance<HARBOR_HOLIDAY_SITE.revealR**2;
    if(!inside){if(tree)tree.group.visible=false;return;}
    if(!tree){
      const y=groundY();
      if(!Number.isFinite(y))return;
      if(!building)building=makeTree(low);
      const deadline=sliced?performance.now()+3:0;
      let step;
      do {
        step=building.next();
      }while(!step.done && (!sliced || performance.now()<deadline));
      if(!step.done)return;
      tree=step.value;building=null;
      tree.group.position.set(x,y,z);
      tree.group.rotation.y=yaw;
      tree.group.updateMatrix();tree.group.matrixAutoUpdate=false;
      parent.add(tree.group);
    }
    const far=distance>((low?52:78)+(tree.far?-3:0))**2;
    if(tree.far!==far){
      for(const o of tree.group.children){
        const g=o.geometry;
        if(g.userData.far)g.setDrawRange(0,far?g.userData.far:g.index.count);
      }
      tree.far=far;
    }
    tree.group.visible=allowArt?.(tree.group)??true;
    tree.phase.value=time;
  };
}
