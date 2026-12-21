// Pilly as an on-foot body. Decode the actual model only when this skin is
// selected. Its six joints are rigid parts. Rebind those parts to the active
// pirate instead of ticking a second mixer or loading the companion feature.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

let model;
function load() {
  return model ||= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(new URL('assets/pirates/items/v7/pet_pilly.glb', document.baseURI).href)
    .then(g => g.scene).catch(e => { model = null; throw e; });
}

const V = THREE.Vector3, M = THREE.Matrix4, smooth = THREE.MathUtils.smoothstep;
const up = new V(0,1,0);
const emerald = new THREE.Color(0x239746), leather = new THREE.Color(0x372338);
const brass = new THREE.Color(0xe9ad53), sole = new THREE.Color(0x163044);

export async function makeCapsulePirate(p, source = null) {
  const body = p.atlasMeshes[0], rig = body.skeleton;
  // Bind matrices stay fixed even when switching skins in midair. Distances
  // below are in world metres until the last conversion to pirate bind units.
  const scale = p.root.scale.x, bones = {};
  rig.bones.forEach((b,i) => {
    const matrix = rig.boneInverses[i].clone().invert();
    const point = new V().setFromMatrixPosition(matrix).multiplyScalar(scale);
    bones[b.name.replace(/[^a-zA-Z]/g,'')] = { i, matrix, point };
  });
  // Ignore live root Y (the ground solver can add a per-frame slope offset).
  const origin = p.female ? 0 : -.0021*scale;
  const pos=[], normal=[], colors=[], joints=[], weights=[], index=[], blink=[], speech=[];
  const face = p.lod !== 'lo' && p._v7Tint?.v7Face?.value;
  function vertex(v,n,c,bone,other=bone,w=0) {
    pos.push(v.x/scale,v.y/scale,v.z/scale);
    normal.push(n.x,n.y,n.z);
    colors.push(c.r,c.g,c.b);
    joints.push(bone.i,other.i,0,0);
    weights.push(1-w,w,0,0);
  }
  // The source gloves are the original rounded arm ends. Centre them on
  // the same two forearm sockets as battle.js, including the hook-hand swap.
  const parts = {};
  for (const s of [-1,1]) {
    const side = s<0 ? 'R' : 'L';
    const hand = bones['forearm'+side], knee = bones['shin'+side];
    const grip = new V(s*.15/scale,0,0).applyMatrix4(hand.matrix).multiplyScalar(scale);
    parts['arm_'+side] = { bone:hand, center:grip, pivot:new V(s*.3865,.440,.040), size:new V(.96,1.09,1.03) };
    parts['foot_'+side] = { bone:knee, center:new V(knee.point.x,-origin,.044), pivot:new V(s*.145,-.010, .010), size:new V(1.30,1.44,1.64) };
  }

  source ||= await load();
  source.updateMatrixWorld(true);
  const v = new V(), n = new V(), delta = new V();
  source.traverse(o => {
    if (!o.isSkinnedMesh) return;
    const g = o.geometry, a = g.attributes, start = pos.length/3;
    // The packed model's integer coordinates have an offset and a scale
    // in the inverse binds. Decode each rigid piece in its rest frame.
    const pieces = o.skeleton.bones.map((b,i) => {
      const m = new M().multiplyMatrices(b.matrixWorld,o.skeleton.boneInverses[i]).multiply(o.bindMatrix);
      return { part:parts[b.name], m, linear:new THREE.Matrix3().setFromMatrix4(m) };
    });
    const morph = (target,key,i,linear) => {
      const attr = g.morphAttributes.position?.[o.morphTargetDictionary?.[key]];
      if (attr) delta.fromBufferAttribute(attr,i).applyMatrix3(linear);
      else delta.set(0,0,0);
      target.push(delta.x*1.13/scale,delta.y*1.36/scale,delta.z*.91/scale);
    };
    for (let i=0;i<a.position.count;i++) {
      const { part,m,linear } = pieces[a.skinIndex.getX(i)];
      v.fromBufferAttribute(a.position,i).applyMatrix4(m);
      n.fromBufferAttribute(a.normal,i).transformDirection(m);
      if (part) {
        v.sub(part.pivot).multiply(part.size).add(part.center);
        vertex(v,n.divide(part.size).normalize(),o.material.color,part.bone);
      } else {
        // Taper the lower green half so elbows, barrel and blade clear the
        // capsule on both shoulder widths. The whole face rides the head.
        const y=v.y, t=smooth(y,.29,.61), w=smooth(y,.32,.59);
        const taper=p.female ? .36 : .31, x=1.13-taper*(1-t), z=.91-.20*(1-t);
        // Inverse-transpose of the taper also accounts for the curved
        // shoulder, where x and z scale change with height.
        const u=(y-.29)/.32, slope=u>0 && u<1 ? 6*u*(1-u)/.32 : 0;
        n.x/=x; n.z/=z;
        n.y=(n.y-slope*(v.x*taper*n.x+v.z*.20*n.z))/1.36;
        n.normalize();
        v.set(v.x*x,1.75-origin+(y-1.085)*1.36,v.z*z-.101);
        vertex(v,n,o.material.color,bones.spine,bones.head,w);
      }
      if (face) { morph(blink,'Blink',i,linear); morph(speech,'Open',i,linear); }
    }
    for (let j=0;j<(g.index?.count ?? a.position.count);j++) index.push(start+(g.index ? g.index.getX(j) : j));
  });

  // Short overlapping sleeves keep the original stubby gloves and boots
  // connected throughout the larger pirate range of motion.
  const q = new THREE.Quaternion(), axis = new V(), mid = new V();
  const segments = p.lod === 'lo' ? 8 : 12;
  function tube(bone,a,b,r,R,c,rounded=false,depth=1) {
    axis.subVectors(b,a);
    const length=axis.length();
    if(length<1e-5) return;
    q.setFromUnitVectors(up,axis.normalize()); mid.lerpVectors(a,b,.5);
    const g = rounded ? new THREE.CapsuleGeometry(r,length,3,segments) :
      new THREE.CylinderGeometry(R,r,length,segments);
    const offset=pos.length/3, attr=g.attributes;
    for(let i=0;i<attr.position.count;i++) {
      v.fromBufferAttribute(attr.position,i); v.z*=depth; v.applyQuaternion(q).add(mid);
      n.fromBufferAttribute(attr.normal,i); n.z/=depth; n.normalize().applyQuaternion(q);
      vertex(v,n,c,bone);
    }
    for(const i of g.index.array) index.push(i+offset);
    g.dispose();
  }
  for(const s of [-1,1]) {
    const side=s<0?'R':'L', arm=bones['upperarm'+side], hand=bones['forearm'+side];
    const thigh=bones['thigh'+side], shin=bones['shin'+side], foot=parts['foot_'+side].center;
    const wrist=t=>hand.point.clone().lerp(parts['arm_'+side].center,t);
    tube(arm,arm.point,hand.point,.064,.064,emerald,true);
    tube(hand,hand.point,wrist(.60),.057,.057,emerald,true);
    tube(hand,wrist(.13),wrist(.47),.069,.078,leather);
    tube(hand,wrist(.32),wrist(.45),.078,.082,brass);
    tube(thigh,thigh.point,shin.point,.076,.076,emerald,true);
    tube(shin,shin.point,foot.clone().add(new V(0,.12,0)),.071,.071,emerald,true);
    const boot=y=>new V(foot.x,foot.y+y,foot.z-.022);
    tube(shin,boot(.115),boot(.242),.093,.087,leather,false,1.1);
    tube(shin,boot(.213),boot(.256),.097,.104,sole);
    tube(shin,boot(.217),boot(.233),.102,.105,brass);
    const toe=y=>new V(foot.x,foot.y+y,foot.z+.003);
    tube(shin,toe(.000),toe(.021),.094,.102,sole,false,1.46);
    tube(shin,toe(.021),toe(.043),.102,.097,leather,false,1.46);
  }
  const geo = new THREE.BufferGeometry();
  geo.setIndex(index);
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(joints,4));
  geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));
  if (face) {
    geo.morphTargetsRelative=true;
    geo.morphAttributes.position=[blink,speech].map(a=>{
      const data=new Float32Array(pos.length); data.set(a);
      return new THREE.BufferAttribute(data,3);
    });
  }
  const mat = new THREE.MeshPhongMaterial({vertexColors:true,specular:0x363b42,shininess:46});
  const mesh = new THREE.SkinnedMesh(geo,mat);
  mesh.name='Pilly Pirate';
  mesh.bind(rig,body.bindMatrix);
  mesh.frustumCulled=false;
  if (face) mesh.onBeforeRender = () => {
    mesh.morphTargetInfluences[0]=face.x;
    mesh.morphTargetInfluences[1]=face.y;
  };
  return mesh;
}
