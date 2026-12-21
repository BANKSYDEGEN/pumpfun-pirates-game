import * as THREE from 'three';
import { addMask } from './scubaMask.js';
import { addFin } from './scubaFins.js';
import { addPack } from './scubaPack.js';
import { harness, suitGeometry, suitMaterial } from './scubaSuit.js';
import { rig, arm, leg, eul, BONES } from './swimPose.js';

// Bind all rigid details by joint and batch by finish. Weighted vertices along
// the regulator hose move with the jaw at one end and the valve at the other.
function hardware(body, female, low, joint) {
  const bins=new Map(), color=new THREE.Color();
  function kit(bone) {
    return {add(g,hex,finish='rubber',flex=null){
      finish ||= 'rubber';
      if (!bins.has(finish)) bins.set(finish,{pos:[],norm:[],rgb:[],bone:[],weight:[],indices:[]});
      const b=bins.get(finish), base=b.pos.length/3;
      if(!g.attributes.normal) g.computeVertexNormals();
      const {position:p,normal:n}=g.attributes, idx=g.index;
      color.setHex(hex);
      for(let i=0;i<p.count;i++){
        b.pos.push(p.getX(i),p.getY(i),p.getZ(i));
        b.norm.push(n.getX(i),n.getY(i),n.getZ(i));
        b.rgb.push(color.r,color.g,color.b);
        b.bone.push(bone,joint.spine,0,0);
        const f=flex?flex(g.attributes.uv.getX(i)):1;
        b.weight.push(f,1-f,0,0);
      }
      for(let j=0;j<(idx?idx.count:p.count);j++) b.indices.push(base+(idx?idx.getX(j):j));
      g.dispose();
    }};
  }
  const head=kit(joint.head),back=kit(joint.spine);
  const mask=addMask(head,female,low), pack=addPack(back,female,low);
  harness(back,female,low);
  addFin(kit(joint.shinL),female,low,1);
  addFin(kit(joint.shinR),female,low,-1);
  const [x,y,z]=mask.hose, [u,v,w]=pack.hose;
  const arc=new THREE.CatmullRomCurve3([
    [x,y,z],[x-.058,y-.003,z],[-.229,y-.031,z-.032],[-.276,y-.068,.09],
    [-.258,.815,-.07],[female?-.25:-.179,.780,w+.015],[u-.035,v,w],[u,v,w]
  ].map(a=>new THREE.Vector3(...a)));
  head.add(new THREE.TubeGeometry(arc,low?19:38,.012,low?6:10,false),0x15202a,'rubber',
    t=>1-THREE.MathUtils.smoothstep(t,.155,.794));
  const group=new THREE.Group();
  group.name='Scuba • dive assembly';
  function attach(name,geometry,material) {
    const m=new THREE.SkinnedMesh(geometry,material);
    m.name=name;m.frustumCulled=false;m.castShadow=body.castShadow;
    m.bind(body.skeleton,body.bindMatrix);m.matrix.copy(body.matrix);
    m.matrix.decompose(m.position,m.quaternion,m.scale);group.add(m);
    return m;
  }
  const suit=suitMaterial(female,low);
  attach('Scuba • diver',suitGeometry(body.geometry,female),[body.material,suit]);
  const owned=[suit];
  for (const [type,b] of bins) {
    const g=new THREE.BufferGeometry();
    for(const [key,data,n] of [['position',b.pos,3],['normal',b.norm,3],['color',b.rgb,3],
      ['skinIndex',b.bone,4],['skinWeight',b.weight,4]]){
      g.setAttribute(key,key==='skinIndex'?new THREE.Uint16BufferAttribute(data,n):
        new THREE.Float32BufferAttribute(data,n));
    }
    g.setIndex(b.indices);
    const lens=type==='glass',metal=type==='metal';
    const mat=new THREE.MeshStandardMaterial({vertexColors:true,metalness:metal?.46:lens?.13:.045,
        roughness:metal?.27:lens?.115:.57,side:THREE.DoubleSide,transparent:lens,
        depthWrite:!lens,opacity:lens?.235:1});
    mat.name='Scuba • '+type;
    if(lens||metal){
      // Sky and water bounce for the island renderer (no environment map).
      mat.onBeforeCompile = s=>{
        s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 diveV=normalize(vViewPosition);
          vec3 diveR=reflect(-diveV,normal);
          float rim=pow(1.-max(0.,dot(diveV,normal)),3.);
          float glint=smoothstep(.91,.995,dot(diveR,normalize(vec3(-.36,.66,.67))));
          ${lens?`
            float stripe=1.-smoothstep(.032,.075,abs(diveR.x*.48+diveR.y-.52));
            outgoingLight+=vec3(.62,.89,1.)*(.16+.52*stripe+glint+rim*.65);
            diffuseColor.a+=.11*stripe+.35*glint+.4*rim;
          `:`
            outgoingLight+=diffuseColor.rgb*(.20+.18*diveR.y)
              +vec3(.98,.91,.71)*(.36*glint+.14*rim);
          `}
          #include <opaque_fragment>`);
      };
      mat.customProgramCacheKey=()=> 'dive-polish-'+type;
    }
    if(lens)mat.forceSinglePass=true;
    const mesh=attach(mat.name,g,mat);
    if(lens)mesh.castShadow=false;
    owned.push(mat);
  }
  return {group,owned,vent:mask.vent};
}

// The usual surface stroke reaches behind the head through the tanks. Hold
// the arms in front, kick from the hip and keep the mask facing forward.
function divePose(p,state,dt) {
  const {B,R,dir}=p._swRig,S=state.pose;
  const moving=p.footState==='swim' && p.footSpeed>.2, u=moving?1:0;
  state.glide+=(u-state.glide)*(1-Math.exp(-dt*8));
  const f=state.glide, s=THREE.MathUtils.clamp((p.footSpeed||0)/5.55,0,1);
  state.phase+=dt*(2.78+f*(2.64+2.8*s));
  const a=state.phase, sw=Math.sin(a), roll=.08*Math.cos(.5*a);
  eul(S,R,'root',0,0,0);
  eul(S,R,'spine',.04,roll,0);
  eul(S,R,'head',-.17-.54*f,-.65*roll,.035*sw);
  for(const side of ['L','R']){
    const ph=side==='L'?a:a+Math.PI;
    arm(S,R,dir,side,.71-.19*f,-.54+.78*f,.50+.40*f+.07*Math.cos(ph),.85-.31*f+.105*Math.sin(ph*.5));
    leg(S,R,side,-.21+.24*f+(.206+.122*f)*Math.sin(ph),
      .48-.14*f+.237*Math.sin(ph-.93),.115-.075*f);
  }
  const w=Math.min(1,state.age*6);
  for(const n of BONES)B[n].quaternion.slerp(S[n],w);
}

// Spawn in world coordinates, so bubbles rise toward the waterline even if
// the diver banks, swims off or turns. Reuse one small instance pool.
function exhaust(body, headIndex, vent, low) {
  const count=low?8:17, head=body.skeleton.bones[headIndex];
  const outlet=new THREE.Vector3(...vent).applyMatrix4(body.bindMatrix)
    .applyMatrix4(body.skeleton.boneInverses[headIndex]);
  const mat=new THREE.MeshBasicMaterial({color:0xc2faff,transparent:true,opacity:.55,depthWrite:false});
  mat.onBeforeCompile=s=>{
    s.vertexShader='varying float vEdge;varying vec3 vAir;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n vAir=normalize(normalMatrix*normal);vEdge=abs(vAir.z);');
    s.fragmentShader='varying float vEdge;varying vec3 vAir;\n'+s.fragmentShader.replace('#include <opaque_fragment>',
      'diffuseColor.a*=.05+.95*pow(1.-vEdge,1.25)+.85*smoothstep(.89,.98,dot(vAir,vec3(-.41,.62,.67)));\n#include <opaque_fragment>');
  };
  const mesh=new THREE.InstancedMesh(new THREE.SphereGeometry(1,low?7:10,low?5:7),mat,count);
  mesh.name='Scuba • exhalation';mesh.frustumCulled=false;mesh.count=0;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const inv=new THREE.Matrix4(), M=new THREE.Matrix4(), q=new THREE.Vector3();
  const particles=Array.from({length:count},(_,i)=>({p:new THREE.Vector3(),life:0,seed:i*13.73}));
  let next=0,delay=0;
  function update(dt,age) {
    mesh.updateWorldMatrix(true,false);inv.copy(mesh.matrixWorld).invert();
    delay-=dt;
    if(age%2.86<1.12 && delay<=0){
      const b=particles[next++%count];b.life=1;
      head.updateWorldMatrix(true,false);b.p.copy(outlet).applyMatrix4(head.matrixWorld);
      delay=(low?.16:.081)+.023*Math.sin(next*27.6);
    }
    let n=0;
    for(const b of particles)if(b.life>0){
      b.life=Math.max(0,b.life-.71*dt);
      b.p.x+=dt*(.078+.09*Math.sin(age*6+b.seed));
      b.p.y+=dt*(.57+.19*Math.sin(b.seed));
      b.p.z+=dt*.067*Math.cos(age*8+b.seed);
      const size=(.018+.010*Math.sin(3*b.seed))*Math.min(1,b.life*4)*(1.43-.63*b.life);
      q.copy(b.p).applyMatrix4(inv);
      M.makeScale(size,.93*size,size).setPosition(q);
      mesh.setMatrixAt(n++,M);
    }
    mesh.count=n;mesh.instanceMatrix.needsUpdate=true;
  }
  return {mesh,update,reset(){mesh.count=next=delay=0;for(const b of particles)b.life=0;}};
}

// The captain and followers use this visual-only outfit. The wardrobe stays on the
// original scene, including any asynchronous clothing changes made underwater.
export function createScubaKit(p){
  const body=p?.atlasMeshes?.find(m=>m.userData.v7 && m.isSkinnedMesh);
  if(!p?.v7||!body?.geometry?.index||!body.skeleton||!rig(p))return null;
  const joint=Object.fromEntries(body.skeleton.bones.map((b,i)=>[b.name.replace(/\./g,''),i]));
  if(['head','spine','shinL','shinR'].some(key=>joint[key]==null))return null;
  const low=p.lod==='lo';
  const {group,owned,vent}=hardware(body,p.female,low,joint);
  const air=exhaust(body,joint.head,vent,low);
  group.add(air.mesh);owned.push(air.mesh.material);
  const state={phase:0,age:0,glide:0,pose:Object.fromEntries(BONES.map(n=>[n,new THREE.Quaternion()]))};
  let active=false, wasVisible, disposed=false;
  function update(dt){
    if(!active)return;
    dt=Math.min(.10,Math.max(0,dt));state.age+=dt;
    // Followers can don the kit on shore while catching up; keep their normal
    // walking poses and don't emit underwater bubbles above the surface.
    if(p.footState==='swim'||p.footState==='tread')divePose(p,state,dt);
    if(p.scubaSubmerged)air.update(dt,state.age);else if(air.mesh.count)air.reset();
  }
  function set(on){
    if(disposed||active===on)return;
    active=on;
    if(on){
      wasVisible=p.scene.visible;
      p.scene.visible=false;p.root.add(group);
      state.age=state.phase=0;state.glide=p.footState==='swim' && p.footSpeed>.2?1:0;
      p.addPost('scuba',update,4);
    } else {
      group.removeFromParent();p.scene.visible=wasVisible;
      if(p.posts)p.posts=p.posts.filter(el=>el.fn!==update);
      air.reset();
    }
  }
  function dispose(){
    if(disposed)return;
    set(false);disposed=true;
    for(const c of group.children)c.geometry.dispose();
    air.mesh.dispose();for(const material of owned)material.dispose();
  }
  return {set,dispose};
}
