// A catadioptric lantern. The annular prisms, twin bull's-eye lenses and
// brass carriage share one indexed mesh and rotate about the same spindle.
// The haze and the glare each use a single additive pass, with depth testing.
import * as THREE from 'three';

const SPIN = .55, HIT_MS = 6000, HIT_SPIN = 9.2;
const optics = new Map(), beams = new Map(), privateMaterials = new WeakSet();
const TAU = Math.PI * 2;
const overloads = new WeakSet(), opticNodes=new WeakMap();
function nodes(g){
  let n=opticNodes.get(g);if(n)return n;
  n={rot:g.getObjectByName('lh_rot'),lens:g.getObjectByName('lh_lens'),
    beam:g.getObjectByName('lh_beam'),halo:g.getObjectByName('lh_halo')};
  opticNodes.set(g,n);return n;
}
const hotGold = new THREE.Color(0xffdd55), hotRed = new THREE.Color(0xff4411);
const flash = new THREE.Color(), focus = new THREE.Vector3();
const warm = new THREE.Color(1, .69, .33), pearl = new THREE.Color(1, .86, .58);

function fresnel(r,h,low,far) {
  const key = [r,h,low,far].join('/');
  if (optics.has(key)) return optics.get(key);
  const pos=[], col=[], idx=[], glass=[], c=new THREE.Color();
  // Turn a section on the vertical axis (0) or either beam axis (+1,-1).
  function lathe(axis,profile,n) {
    let prev=-1;
    for(const [radius,y,rgb,f=0] of profile) {
      const row=pos.length/3;
      c.setHex(rgb);
      for(let j=0;j<n;j++){
        const a=TAU*j/n, u=radius*Math.cos(a), v=radius*Math.sin(a);
        if(axis)pos.push(axis*y,u,axis*v);
        else pos.push(u,y,-v);
        // Warm reflected light on the inside of the bronze cages.
        const shade=f?1:.77+.23*Math.cos(a*3-.3);
        col.push(c.r*shade,c.g*shade,c.b*shade);glass.push(f);
        if(prev<0)continue;
        const k=(j+1)%n;
        idx.push(prev+j,prev+k,row+j,prev+k,row+k,row+j);
      }
      prev=row;
    }
  }
  const deep=0x452613, gold=0xc68135, rim=0xffd584, bright=0xfffada;
  // Center bearings connect the rotating carriage to the sills of the
  // lantern room. The window opening is one lens height / 0.70.
  const bearing=h*.725;
  if(far){
    lathe(0,[[r*.22,-bearing,gold],[r*.22,bearing,deep]],5);
  } else {
    for(const sign of [-1,1]){
      const profile=[[r*.24,h*.49,deep],[r*.245,h*.532,rim],[r*.14,h*.561,gold],
        [r*.125,h*.66,deep],[r*.29,h*.684,rim],[r*.32,bearing,deep]];
      if(sign<0)profile.reverse();
      lathe(0,profile.map(([rad,y,colour])=>[rad,y*sign,colour]),low?7:10);
    }
  }
  if (far) {
    lathe(0,[[0,-h*.47,gold],[r*.8,-h*.47,gold],[r*.85,-h*.34,bright,1],
      [r*.85,h*.34,bright,1],[r*.8,h*.47,gold],[0,h*.47,gold]],8);
  } else {
    const n=low?12:22, ribs=low?5:9, height=h*.86, drum=r*.59;
    const sleeve=[[0,-h*.5,deep],[r*.72,-h*.5,gold],[r*.74,-h*.46,rim],
      [r*.67,-height*.5,deep]];
    for(let i=0;i<ribs;i++) {
      const y=height*(i/ribs-.5);
      sleeve.push([drum,y,0xe08a2e,.56],[drum+.075,y+height*.36/ribs,bright,1],
        [drum+.035,y+height*.89/ribs,0xffce67,.84]);
    }
    sleeve.push([r*.68,height*.5,deep],[r*.74,h*.46,rim],[r*.72,h*.5,gold],[0,h*.5,deep]);
    lathe(0,sleeve,n);
    const radius=Math.min(h*.46,r*.86), rings=low?3:6;
    for(const s of [-1,1]){
      const shell=[[0,r*.28,deep],[radius*.78,r*.30,deep],[radius*.98,r*.56,gold],
        [radius*.96,r*.79,deep],[radius,r*.84,rim],[radius,r*.90,gold],
        [radius*.89,r*.90,rim],[radius*.87,r*.84,deep]];
      // A sawtooth cross section preserves crisp concentric highlights
      // even from the gallery, without a second layer of blended glass.
      for(let i=rings;i>0;i--) {
        const a=i/rings, b=(i-1)/rings;
        const x=r*(.86+.115*(1-a*a));
        shell.push([radius*(.22+.64*a),x,0xe89732,.68],
          [radius*(.22+.64*a-.18/rings),x+.047,bright,1],
          [radius*(.22+.64*b),x+.075,0xffdc78,.91]);
      }
      shell.push([radius*.2,r*1.06,0xffffdb,1],[0,r*1.1,0xfffffd,1]);
      lathe(s,shell,n);
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(col,3));
  g.setAttribute('prism',new THREE.Float32BufferAttribute(glass,1));
  g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
  optics.set(key,g);
  return g;
}

// A material subclass preserves the shader hook on Object3D material clones.
// Optical glass stays legible even if scene lighting is switched off.
class LampGlass extends THREE.MeshBasicMaterial {
  constructor() { super({vertexColors:true,fog:false,toneMapped:false}); }
  customProgramCacheKey(){return 'beacon-prisms-v1';}
  onBeforeCompile(shader){
    shader.vertexShader='attribute float prism; varying vec2 vOptic;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>',`#include <begin_vertex>
      vec3 glintNormal=normalize(normalMatrix*normal);
      vec3 eye=normalize(-(modelViewMatrix*vec4(position,1.)).xyz);
      float shine=max(0.,dot(reflect(-eye,glintNormal),normalize(vec3(-.45,.61,.65))));
      vOptic=vec2(prism,pow(shine,12.));`);
    shader.fragmentShader='varying vec2 vOptic;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>',`#include <color_fragment>
      diffuseColor.rgb*=1.+.45*vOptic.x*vOptic.x;
      diffuseColor.rgb+=vec3(1.,.83,.54)*vOptic.y*(.6-.3*vOptic.x);`);
  }
}

// Slightly depressed, divergent shafts. Open ends avoid a bright disk at
// either end. A full-volume mesh bounds all haze work to visible fragments.
function shaft(low,far=false) {
  const n=far?8:low?12:24,bands=far?3:4,key=n+"/"+bands;
  if(beams.has(key))return beams.get(key);
  const p=[],idx=[],uv=[];
  for(const s of [-1,1]) {
    const first=p.length/3;
    for(let i=0;i<=bands;i++){
      const t=(i/bands)**2, x=.74+149.26*t, r=.43+11.57*t;
      for(let j=0;j<n;j++){
        const a=j*TAU/n;
        p.push(s*x,r*Math.cos(a)-4.2*t,s*r*Math.sin(a));
        uv.push(t,s);
        if(!i)continue;
        const b=first+(i-1)*n, k=(j+1)%n;
        idx.push(b+j,b+k,b+n+j,b+k,b+n+k,b+n+j);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);geo.computeVertexNormals();geo.computeBoundingSphere();
  beams.set(key,geo);return geo;
}

function mist(stone,low) {
  const m=new THREE.ShaderMaterial({
    uniforms:{uCol:{value:(stone?pearl:warm).clone()},uOp:{value:.24},
      uTime:{value:0},uSpray:{value:0},uFine:{value:1}},
    vertexShader:`varying vec3 vN, vEye; varying vec2 vPath;
      void main(){
        vec4 eye=modelViewMatrix*vec4(position,1.);
        vEye=-eye.xyz; vN=normalMatrix*normal; vPath=vec2(uv.x,position.y);
        gl_Position=projectionMatrix*eye;
      }`,
    fragmentShader:`uniform vec3 uCol; uniform float uOp,uTime,uSpray,uFine;
      varying vec3 vN,vEye; varying vec2 vPath;
      void main(){
        float t=clamp(vPath.x,0.,1.);
        float d=dot(normalize(vN),normalize(vEye));
        // The integral through a circular section falls off at its edges.
        float edge=d*d;
        float core=edge*edge; core*=core;
        float axial=(1.-t)*(1.-t)*smoothstep(0.,.014,t);
        float glint=core*(1.-t);
        float haze=1.;
        ${low?'':`if(uFine>.01){float spray=sin(t*47.+vPath.y*1.2-uTime*.89)
                 *sin(t*13.-vPath.y*.64+uTime*.47);
          haze+=(.09+.16*uSpray)*spray*uFine;}`}
        float alpha=uOp*(.29*edge+.45*glint)*axial*haze;
        alpha*=smoothstep(.08,7.,dot(vEye,vEye));
        gl_FragColor=vec4(mix(uCol,vec3(1.,.96,.79),glint*.38),alpha);
        #include <colorspace_fragment>
      }`,
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    side:THREE.DoubleSide,fog:false,toneMapped:false
  });
  // Both faces accumulate the same way, so one submission suffices.
  m.forceSinglePass=true;
  return m;
}

let haloTex;
function glowTexture() {
  if(haloTex)return haloTex;
  const side=96,data=new Uint8Array(side*side*4);
  for(let i=0;i<side*side;i++){
    const x=((i%side)+.5)*2/side-1, y=(Math.floor(i/side)+.5)*2/side-1;
    const d=Math.hypot(x,y), a=Math.max(0,1-d);
    const light=.64*a**4+.33*Math.exp(-52*d*d)+.03*a*a;
    data.set([255,255,255,Math.round(255*light)],4*i);
  }
  haloTex=new THREE.DataTexture(data,side,side);
  haloTex.minFilter=haloTex.magFilter=THREE.LinearFilter;haloTex.needsUpdate=true;
  return haloTex;
}

export function lighthouseLight(o={}) {
  const g=new THREE.Group(), rot=new THREE.Group(), low=!!o.low, stone=!!o.stone;
  g.name='lh_light';rot.name='lh_rot';rot.userData.noFreeze=true;g.add(rot);
  const r=o.lensR||.9, h=o.lensH||1.6;
  Object.assign(g.userData,{stone,low,r,h});
  const lens=new THREE.Mesh(fresnel(r,h,low,false),new LampGlass());
  lens.material.color.setHex(stone?0xfaffff:0xfff1dd);
  lens.name='lh_lens';rot.add(lens);
  const beam=new THREE.Mesh(shaft(low),mist(stone,low));
  // The swept bounding sphere contains both 150 m shafts; the renderer
  // can reject off-screen shafts safely.
  beam.name='lh_beam';beam.renderOrder=4;rot.add(beam);
  const halo=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTexture(),color:stone?0xffe9bf:0xffc879,
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    fog:false,toneMapped:false,opacity:.6}));
  halo.name='lh_halo';halo.renderOrder=5;
  halo.userData.noFreeze=true;halo.userData.hs=5*r+3;
  halo.scale.setScalar(halo.userData.hs);g.add(halo);
  if(o.light&&!low)g.add(new THREE.PointLight(stone?0xffdcaa:0xffc670,14,60,1.6));
  privateMaterials.add(g);
  return g;
}

// Object3D.clone shares materials. Detach a copy on first use, before
// writing weather uniforms or overload colors. All textures remain shared.
function isolate(g,firstHit=false) {
  // A source group may still have copies that have not ticked yet.
  if(firstHit&&!overloads.has(g))overloads.add(g);
  else if(privateMaterials.has(g))return;
  for(const name of ['lh_lens','lh_beam','lh_halo']){
    const o=g.getObjectByName(name);
    if(o)o.material=o.material.clone();
  }
  privateMaterials.add(g);
}

export function triggerLighthouseHit(root,nowMs=performance.now()) {
  if(!root)return false;
  const g=root.name==='lh_light'?root:root.getObjectByName('lh_light');
  if(!g)return false;
  const host=root===g?(g.parent||g):root;
  isolate(g,true);
  host.userData.hitUntil=nowMs+HIT_MS;
  host.userData.hitAt=nowMs;
  return true;
}

// cam is a world-space position. A forward sweep grows the glare only
// when the observer is also at the beam's height, never on the steps below.
export function tickLighthouse(root,t,cam,storm=0,dimness=0) {
  const g=root&&(root.name==='lh_light'?root:root.getObjectByName('lh_light'));
  if(!g)return;
  isolate(g);
  const host=root===g?(g.parent||g):root, now=performance.now();
  const hit=(host.userData.hitUntil||0)>now;
  const pulse=hit?.55+.45*Math.sin(now*.028):0;
  const a=t*(hit?HIT_SPIN:SPIN)+(host.userData.phase||root.userData.phase||0);
  const {rot,lens,beam,halo}=nodes(g);
  rot.rotation.y=a;
  if(!rot.matrixAutoUpdate)rot.updateMatrix();
  g.getWorldPosition(focus);
  const camera=cam?.isCamera?cam.position:cam;
  const dx=(camera?.x??focus.x)-focus.x,dy=(camera?.y??focus.y)-focus.y,dz=(camera?.z??focus.z)-focus.z;
  const dist=Math.sqrt(dx*dx+dy*dy+dz*dz), m=g.matrixWorld.elements;
  const c=Math.cos(a),s=Math.sin(a),x=m[0]*c-m[8]*s,y=m[1]*c-m[9]*s,z=m[2]*c-m[10]*s;
  const facing=Math.min(1,Math.abs((dx*x+dy*y+dz*z)/Math.max(.0001,dist*Math.sqrt(x*x+y*y+z*z))));
  const face=facing**30;
  const {low,stone,r,h}=g.userData;
  // Fresnel rings are sub-pixel well before the silhouette changes tier.
  // Keep the complete optic at gallery distance, then the mobile optic
  // and finally the same warm glowing horizon drum.
  const old=lens.userData.tier??0;
  const near=dist<30+(old===0?4:-4);
  const far=dist>(low?44:58)+(old===2?-5:5);
  const tier=far?2:low||near?0:1;
  if(tier!==old){
    lens.geometry=fresnel(r,h,low||tier===1,tier===2);
    lens.userData.tier=tier;lens.userData.far=tier===2;
  }
  const beamFar=dist>122+(beam.userData.far?-12:12);
  const beamMid=dist>60+(beam.userData.mid?-6:6);
  if(!!beam.userData.far!==beamFar||!!beam.userData.mid!==beamMid){
    beam.geometry=shaft(low||beamMid,beamFar);
    beam.userData.far=beamFar;beam.userData.mid=beamMid;
  }
  storm=THREE.MathUtils.clamp(storm,0,1);
  dimness=THREE.MathUtils.clamp(dimness,0,1);
  const uniforms=beam.material.uniforms;
  uniforms.uTime.value=t;uniforms.uSpray.value=storm;
  uniforms.uFine.value=1.-THREE.MathUtils.smoothstep(dist,55,110);
  if(hit){
    flash.copy(hotGold).lerp(hotRed,.35+.65*pulse);
    lens.material.color.copy(flash).multiplyScalar(1.6+pulse);
    uniforms.uCol.value.copy(flash);uniforms.uOp.value=.55+.35*pulse;
    halo.material.color.copy(flash);
  } else {
    lens.material.color.setHex(stone?0xfaffff:0xfff1dd);
    uniforms.uCol.value.copy(stone?pearl:warm);uniforms.uOp.value=.24+.10*storm+.07*dimness;
    halo.material.color.setHex(stone?0xffe9bf:0xffc879);
  }
  halo.scale.setScalar(halo.userData.hs*(1+1.3*face)*(hit?1.55+pulse*.9:1));
  halo.material.opacity=(.5+.18*storm+.18*dimness+.35*face)*THREE.MathUtils.smoothstep(dist,1.1,6);
  if(!halo.matrixAutoUpdate)halo.updateMatrix();
}
