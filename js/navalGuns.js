// Ship-local scenery. The gun row, collision reservation and firing events
// belong to the hull, so a higher tier changes the fitted model, never the count.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { addCarriage } from './gunCarriage.js';

// The profile begins at the cascabel, narrows towards the muzzle and turns
// back inside the bore. Axial fractions and radii are independent so that
// increasing the length of a gun does not produce an oversized round breech.
const casting = [
  [0,.008],[.004,.186],[.016,.258],[.034,.27],[.051,.174],[.065,.177],
  [.070,.36],[.082,.55],[.112,.83],[.131,.94],[.14,1.02],[.158,1.02],[.165,.97],
  [.277,.923],[.281,.97],[.296,.97],[.301,.92],[.418,.86],[.425,.918],[.446,.918],[.452,.84],
  [.548,.773],[.555,.813],[.568,.814],[.574,.752],[.872,.614],[.884,.623],[.936,.734],
  [.957,.76],[.963,.71],[.976,.725],[.981,.775],[.995,.775],[1,.748],[1,.459],
  [.989,.425],[.787,.418],[.770,.008]
];
export const CANNON=casting.map(([u,r])=>[r*.171,1.53*u-.31]);
const lightCasting=casting.filter((_,i)=>[0,2,4,6,8,10,12,17,18,20,24,25,28,32,33,34,35,36,37].includes(i));
export const CANNON_LOW=lightCasting.map(([u,r])=>[r*.171,1.53*u-.31]);
const hues={oak:0x855132,walnut:0x573421,iron:0x454344,black:0x171716,brass:0xb69257,rope:0xac905e,bore:0x090906};
const kinds={oak:0,walnut:0,iron:1,black:1,brass:2,rope:3,bore:4};
const meshes=new Map(),materials=new Map();
function finish(lite){
  if(materials.has(lite))return materials.get(lite);
  const m=new THREE.MeshStandardMaterial({name:'naval-iron',vertexColors:true,roughness:.52,metalness:.18});
  m.customProgramCacheKey=()=>lite?'gun-deck-lo':'gun-deck';
  // Continuous shading, with exposed edges, cooler sky on the top of the
  // casting and oxidised iron below. A ship uses a single batched material.
  m.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 gLocal;varying float gKind;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ngLocal=position;gKind=floor(uv.x*.5);');
    s.fragmentShader=`
      varying vec3 gLocal;
      varying float gKind;
      float gunHash(vec3 p){
        p=fract(p*vec3(.1099,.1371,.1643));
        p+=dot(p,p.zxy+25.3);
        return fract((p.x+p.z)*p.y);
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      float iron=step(.5,gKind)*(1.-step(2.5,gKind));
      float detailFade=1.-smoothstep(.004,.034,length(fwidth(gLocal)));
      float pits=gunHash(floor(gLocal*440.));
      float scale=gunHash(floor(gLocal*111.));
      float x=gLocal.x, y=gLocal.y, z=gLocal.z;
      float fibre=.5+.5*sin(570.*y+25.*sin(z*3.1)+9.*sin(x*2.2+y*14.)+sin(x*8.46));
      diffuseColor.rgb*=mix(.90,.68+.29*pits+.16*scale+(1.-iron)*.16*fibre,detailFade);
      if(gKind>3.5)diffuseColor.rgb*=.21;
    `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=mix(.78,.37+.19*scale,iron);
    `).replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
      metalnessFactor=iron*.56;
    `).replace('#include <opaque_fragment>',`
      vec3 skyDir=inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
      float frost=smoothstep(-.22,.38,skyDir.y);
      float grazing=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),4.);
      vec3 gleam=mix(vec3(.023,.014,.009),vec3(.11,.135,.157),frost)*(.46+.56*grazing);
      gleam+=vec3(.17,.154,.136)*exp(-abs(skyDir.y-.11)*20.);
      if(gKind>1.5)gleam*=vec3(1.57,1.15,.62);
      outgoingLight+=iron*gleam*mix(.86,.64+.38*pits,detailFade);
      #include <opaque_fragment>`);
  };
  materials.set(lite,m);return m;
}

export function gunDimensions(cs,bigS,inset,gR) {
  const front=-.35+1.22*1.25*cs+(bigS ? .05 : 0);
  return {rear:-inset,front,axis:bigS ? .60 : .55,width:Math.min(gR,.505),
    r:Math.min(.239,.181+.037*Math.max(cs-1,bigS-1,0)+.014*(cs-1))};
}

// Make a source once per hull/tier/quality shape. Parts clones it into the
// existing hull batches, so no gear attachment owns the shared source.
export function deckGun(d,lite,gold,articulated=false){
  const id=[d.rear,d.front,d.r,d.width,d.axis,lite,gold,articulated].join(',');
  if(meshes.has(id))return meshes.get(id);
  const {rear,front,axis,r,width}=d;
  const span=front-rear, tau=Math.PI/2, zero=[0,0,0];
  const pieces=[], unit=new THREE.BoxGeometry(1,1,1);
  const mat=new THREE.Matrix4(),rot=new THREE.Quaternion(),e=new THREE.Euler();
  function add(key,src,p=zero,angles=zero,scale=[1,1,1]){
    const g=src.clone();
    g.applyMatrix4(mat.compose(new THREE.Vector3(...p),rot.setFromEuler(e.set(...angles)),new THREE.Vector3(...scale)));
    const n=g.attributes.position.count,c=new THREE.Color(hues[key]),rgb=new Float32Array(n*3);
    if(!g.index)g.setIndex(Array.from({length:n},(_,i)=>i));
    if(!g.attributes.normal)g.computeVertexNormals();
    if(!g.attributes.uv)g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(2*n),2));
    for(let i=0;i<n;i++){
      const v=g.attributes.position.getY(i);
      const dark=key==='iron'&&src.userData.casting&&g.attributes.position.getX(i)<front-.006 &&
         Math.hypot(v-axis,g.attributes.position.getZ(i))<.45*r && g.attributes.position.getX(i)>front-.25*span;
      const b=(dark ? .024 : 1)*(.61+.39*Math.max(0,Math.min(1,v/.53)));
      rgb[3*i]=c.r*b;rgb[3*i+1]=c.g*b;rgb[3*i+2]=c.b*b;
      g.attributes.uv.setX(i,2*(dark?4:kinds[key])+.5);
    }
    g.setAttribute('color',new THREE.BufferAttribute(rgb,3));pieces.push(g);
  }
  const box=(key,x,y,z,w,h,d,a=zero)=>add(key,unit,[x,y,z],a,[w,h,d]);
  const lathe=(profile,n)=>new THREE.LatheGeometry(profile.map(([u,R])=>new THREE.Vector2(R*r,u*span)),n);
  const main=lathe(lite?lightCasting:casting,lite?10:20);
  main.userData.casting=true;
  add('iron',main,[rear,axis,0],[0,0,-tau]);
  const center=rear+.39*span;
  add('iron',new THREE.CylinderGeometry(.28*r,.28*r,1.62*width,lite?6:12),[center,axis,0],[tau,0,0]);
  // A dark throat inside the muzzle and small chased edges on premium guns.
  add('bore',new THREE.CircleGeometry(.42*r,lite?10:20),[front-.193*span,axis,0],[0,tau,0]);
  if(gold)for(const [f,h] of [[.15,1.027],[.436,.924],[.984,.784]]){
    add('brass',new THREE.CylinderGeometry(h*r,h*r,.014,lite?10:20,1,true),[rear+f*span,axis,0],[0,0,-tau]);
  }
  if(!lite){
    const x=rear+.213*span;
    box('iron',x,axis+.95*r,0,.10,.027,.074);
    add('black',new THREE.CylinderGeometry(.012,.013,.013,9),[x,axis+.95*r+.014,0]);
    box('black',front-.081,axis+.74*r,0,.046,.034,.017);
    for(const side of [-1,1]) {
      add('brass',new THREE.CylinderGeometry(.016,.022,.013,7),[center,axis,side*.811*width],[side*tau,0,0]);
    }
  }
  // Fort guns rotate the identical casting around its trunnions. Keep the
  // ship batch unchanged, without copying or splitting it on any hull.
  const barrel=articulated ? mergeGeometries(pieces.splice(0),false) : null;
  addCarriage({box,add,lite},d);
  const geometry=mergeGeometries(pieces,false);
  if(!geometry)throw Error('Incompatible carriage geometry');
  geometry.computeBoundingBox();
  const result={geometry,material:finish(lite)};
  if(articulated){
    result.barrel=barrel.translate(-center,-axis,0);
    result.geometry.translate(-center,0,0);
    result.tip=front-center;
    result.axis=axis;
  }
  if(meshes.size>=12)meshes.delete(meshes.keys().next().value);
  meshes.set(id,result);return result;
}

// Port linings follow the run of the sides. Each lid pivots above the
// opening and clears both the muzzle swell and the line of fire.
export function framePorts(parts,K,stations,shape,zAt,tAt,lite) {
  const cube=new THREE.BoxGeometry(1,1,1), hinge=new THREE.CylinderGeometry(.026,.026,.162,8);
  const foot=new THREE.CylinderGeometry(.016,.016,.013,6);
  for(const t of stations) for(const side of [-1,1]){
    const z=zAt(t), y=shape.top(t), beam=h=>.92*shape.halfW(tAt(z+h));
    const yaw=Math.atan2(side*(beam(.38)-beam(-.38)),.76);
    const cos=Math.cos(yaw),sin=Math.sin(yaw);
    const at=(d,v,w)=>[side*beam(0)+side*d*cos+w*sin,y+v,z-side*d*sin+w*cos];
    const block=(mat,d,v,w,a,b,c,tilt=0)=>parts.add(mat,cube,at(d,v,w),[0,yaw,side*tilt],[a,b,c]);
    // Splayed jambs, bed sill and lintel. The dark returns shade the
    // cut edges of the shell even on unarmoured hulls.
    const span=.876/cos;
    for(const s of [-1,1]){
      const q=s*.405/cos;
      block(K.mast,.018,.098,q,.13,.775,.075);
      if(!lite)block(K.dark,.024,.094,q-s*.043,.145,.726,.014);
    }
    block(K.mast,.032,-.26,0,.19,.091,span);
    block(K.mast,-.006,.508,0,.148,.098,span);
    block(K.dark,.055,-.206,0,.147,.02,.746/cos);
    // A gunport lid built from three boards with two forged strap hinges.
    const angle=.106, depth=lite?1:3, len=.675;
    const lid=(mat,u,h,w,a,b,c)=>block(mat,.084+u*Math.cos(angle)-h*Math.sin(angle),
      .488+u*Math.sin(angle)+h*Math.cos(angle),w,a,b,c,angle);
    for(let i=0;i<depth;i++)lid(K.lid||K.mast,(i+.5)*len/depth,0,0,len/depth-.003,.054,span-.058);
    lid(K.mast,len-.012,0,0,.032,.065,span-.05);
    for(const s of [-1,1]){
      const w=s*.269;
      lid(K.iron,.288,-.032,w,.556,.013,.045);
      if(lite)continue;
      parts.add(K.iron,hinge,at(.084,.488,w),[Math.PI/2,0,-yaw]);
      for(const u of [.086,.509]){
        const d=.084+u*Math.cos(angle)+.042*Math.sin(angle);
        const h=.488+u*Math.sin(angle)-.042*Math.cos(angle);
        parts.add(K.dark,foot,at(d,h,w),[0,yaw,side*angle]);
      }
    }
  }
}
