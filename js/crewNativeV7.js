import {gunPoseAge} from './crewGunPose.js';
import {deckPatrolMotion} from './crewPatrolMotion.js';
import { crewPropGeometry } from './crewProps.js';
import { PIRATE_STANDING_HEIGHT, deckStature, deckInverseAxes, compensateDeckBasis } from './crewScale.js';
// Near deck crew use the EXACT player V7 GLBs, native materials/face rig and full skeletal clips.
// Skeleton palettes are instanced per wardrobe/sex: shared full geometry, <= one draw per native mesh.
import * as THREE from 'three';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { PirateGLB, PIRATE_GLB } from './pirateGLB.js';
import { applyGear, normalizeGear, SKIN_SWATCHES, HAIR_SWATCHES, EYE_SWATCHES } from './pirateGear.js';
import { fitCrewTemplate } from './pirateItems.js';
import { crewFemale, crewAppearance, GENERIC_CREW_STYLES } from './crewV4.js';
import { pillyDeckRange } from './crewAiPilly.js';
import { crewLookScore,easeCrewLook } from './crewAttention.js';
const templates = new Map(), states = new Set(), scenes = new WeakSet();
const rows = new THREE.InstancedBufferAttribute(Float32Array.from({length:256},(_,i)=>i),1);
const cameraP=new THREE.Vector3(), worldP=new THREE.Vector3(), pos=new THREE.Vector3(), scale=new THREE.Vector3(), quat=new THREE.Quaternion(), Y=new THREE.Vector3(0,1,0), mat=new THREE.Matrix4(), normalise=new THREE.Matrix4();
const deckInverse=new THREE.Vector3();
const headInverseQ=new THREE.Quaternion(),headParentQ=new THREE.Quaternion(), headDelta=new THREE.Quaternion(), headEuler=new THREE.Euler(0,0,0,'YXZ');
const attentionInv=new THREE.Matrix4(),attentionLocal=new THREE.Vector3();
const attentionTarget={x:0,y:0,z:0,mode:'none',activity:0};
function targetFor(state){
 const watch=state.scene?.userData?.deckAttention;
 if(!watch)return null;
 if(watch.mode==='helm'){
  const stand=watch.stand;
  if(!state.owned||!stand)return null;
  attentionLocal.set(stand.x,stand.y+1.12,stand.z);
 }else{
  if(attentionLocal.setFromMatrixPosition(state.group.matrixWorld).distanceToSquared(watch.pos)>37**2)return null;
  attentionInv.copy(state.group.matrixWorld).invert();attentionLocal.copy(watch.pos).applyMatrix4(attentionInv);
 }
 attentionTarget.x=attentionLocal.x;attentionTarget.y=attentionLocal.y;attentionTarget.z=attentionLocal.z;
 attentionTarget.mode=watch.mode;attentionTarget.activity=watch.activity;return attentionTarget;
}
function rankAttention(state,target,t){
 if(!target){state.headTargets?.clear();state.headMode='';return;}
 if(state.headMode===target.mode&&t>=state.headAt&&t-state.headAt<(state.low?.13:.095))return;
 state.headMode=target.mode;state.headAt=t;
 const candidates=state.headCandidates||=[];candidates.length=0;
 for(const b of state.batches)for(const a of b.actors)if(a.head){
  const p=a.motion.x==null?a.initialMotion:a.motion;
  a.lookScore=crewLookScore(p,target,a.seat.info[0]);if(Number.isFinite(a.lookScore))candidates.push(a);
 }
 candidates.sort((a,b)=>a.lookScore-b.lookScore);
 const active=state.headTargets||=new Set();active.clear();
 for(let i=0,n=Math.min(state.low?3:7,candidates.length);i<n;i++)active.add(candidates[i]);
}
function applyCrewHead(a,p,target,t,dt,u,state){
 if(!a.head)return false;
 const role=a.seat.info[0],ph=a.seat.info[2],platform=(t+ph*10)%10;
 // A working gunner, braced crew and lookout using the spyglass keep
 // the authored eyeline. Their pose resumes from the original mixer pose.
 const hit=t-u.uHit.value;
 const busy=(role===0&&p.at>0&&p.at<2.6)||(role===2&&platform>4.5&&platform<9.2)||(hit>=0&&hit<1.18);
 const point=!busy&&target&&state.headTargets?.has(a)&&crewLookScore(p,target,role)<Infinity?target:null;
 const idle=state.owned&&state.scene?.userData?.deckAttention&&role===0&&(a.seat.v%(state.low?9:7)===0);
 if(!point&&!idle&&!a.look.yaw&&!a.look.pitch&&!a.look.roll&&!a.lookY&&!a.lookX&&!a.lookR)return false;
 const g=easeCrewLook(a.look,a.seat,p,point,t,dt,busy,idle);
 // Only a few visible actors update at once. Quantising avoids rewriting
 // stationary palettes for subpixel changes, notably on Low devices.
 const q=state.low?.018:.011,y=Math.round(g.yaw/q),x=Math.round(g.pitch/q),r=Math.round(g.roll/q);
 const changed=y!==a.lookY||x!==a.lookX||r!==a.lookR;
 a.lookY=y;a.lookX=x;a.lookR=r;
 return changed;
}
function writeCrewHead(a,quant){
 a.head.parent.getWorldQuaternion(headParentQ);
 headDelta.setFromEuler(headEuler.set(a.lookX*quant,a.lookY*quant,a.lookR*quant));
 a.head.quaternion.copy(headInverseQ.copy(headParentQ).invert().multiply(headDelta).multiply(headParentQ).multiply(a.baseHead));
}
const candidates=[],frustum=new THREE.Frustum(),viewMatrix=new THREE.Matrix4(),sphere=new THREE.Sphere(new THREE.Vector3(),35);
const hash = i => ((Math.sin(i*127.1+311.7)*43758.5453)%1+1)%1;
const smooth=(a,b,v)=>{const t=THREE.MathUtils.clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
// Stable free colour choices only. Hair/tattoo/eye SHAPES remain the stock V7 geometry/paint.
export {crewAppearance};
const tint=new THREE.Color();
function writeAppearance(data,offset,seat){const look=crewAppearance(seat.lookV ?? seat.v, seat.cap);for(const [i,list,key]of [[0,SKIN_SWATCHES,'skinColor'],[1,HAIR_SWATCHES,'hairColor'],[2,EYE_SWATCHES,'eyeColor']]){tint.set(list[look[key]-1][1]);data.set([tint.r,tint.g,tint.b,1],offset+i*4);}}
async function template(female,low,gear,colors){
 const nativeGear=normalizeGear({...gear,skinColor:0,hairColor:0,eyeColor:0,body:female?1:0});const key=JSON.stringify([female,low,nativeGear,colors]);if(templates.has(key))return templates.get(key);
 const progress={phase:'body'}; const promise=(async()=>{const p=await PirateGLB.create({female,lod:low?'lo':'hi'}); // canonical player URLs, no crew derivatives
  if(!p.v7)throw new Error('Native V7 asset unavailable: refusing a legacy body as V7');p.root.updateMatrixWorld(true);const box=p.copyStandingBounds(new THREE.Box3()),k=PIRATE_STANDING_HEIGHT/(box.max.y-box.min.y);progress.phase='wardrobe';await fitCrewTemplate(p, () => applyGear(p,nativeGear,colors));
  // Capture the holstered equipment with the station rig before batching.
  if(nativeGear.carryCrew===1&&(p.carry?.sword||p.carry?.musket)){try{const{placeCarryNow}=await import('./carryWeapons.js');placeCarryNow(p);}catch(e){console.warn('[crew] native carry place',e);}}
  progress.phase='bounds';p.root.updateMatrixWorld(true);
  // The optional crown filler reads as a solid bill/halo on a posed deck
  // crew. Mount only the actual crown over the pirate's own sculpted hair.
  const crownFill=p.items?.head?.id==='crown'?p.items.head.hairPad:null;
  const meshes=[];p.root.traverse(o=>{if(o.isMesh&&o!==crownFill&&o.parent!==crownFill){const path=[];for(let n=o;n!==p.root;n=n.parent)path.unshift(n.parent.children.indexOf(n));const g=new THREE.InstancedBufferGeometry();for(const [n,a]of Object.entries(o.geometry.attributes))g.setAttribute(n,a);g.setIndex(o.geometry.index);for(const group of o.geometry.groups)g.addGroup(group.start,group.count,group.materialIndex);g.setDrawRange(o.geometry.drawRange.start,o.geometry.drawRange.count);g.setAttribute('crewBoneRow',rows);meshes.push({source:o,path,g,bind:o.bindMatrix?.clone()||new THREE.Matrix4(),inverse:o.bindMatrixInverse?.clone()||new THREE.Matrix4(),local:o.matrixWorld.clone()});}});
  progress.phase='done';return {p,meshes,k,y0:box.min.y,source:PIRATE_GLB[female?'female':'male'][low?'lo':'hi']};})().catch(e=>{templates.delete(key);throw e;});promise.progress=progress;templates.set(key,promise);return promise;
}
// Low player wardrobe is intentionally unlit; only its ship-crew clone
// uses the same cheap sun and hemisphere terms as the distant crew batch.
// The official ordinary Privateer badge uses the existing deck-light branch too.
const deckWardrobe = m => m.isMeshBasicMaterial && (m.name === 'item_lo' || m.name === 'pirate_gear_lo' || (m.name==='skull_decal' && m.userData.deckLitCrest===true));
function nativeMaterial(source,palette,width,height,bind,inverse,skinned=true,deck=null){
 if(Array.isArray(source))return source.map(m=>nativeMaterial(m,palette,width,height,bind,inverse,skinned,deck));
 const m=source.clone(),compile=source.onBeforeCompile,key=source.customProgramCacheKey.bind(source);if(skinned)m.defines={...m.defines,USE_SKINNING:''}; const lightGear=deck && deckWardrobe(source);
 m.onBeforeCompile=(s,r)=>{compile.call(m,s,r);Object.assign(s.uniforms,{bindMatrix:{value:bind},bindMatrixInverse:{value:inverse},crewBones:{value:palette},crewBoneSize:{value:new THREE.Vector2(width,height)}});
  if(lightGear){
   for(const k of ['uDeckLight','uDeckKeyDir','uDeckKey','uDeckUp','uDeckSky','uDeckGround'])s.uniforms[k]=deck[k];
   s.vertexShader='varying vec3 vCrewGearNormal;\n'+s.vertexShader
     .replace('#if defined ( USE_ENVMAP ) || defined ( USE_SKINNING )','#if 1')
     .replace('#include <defaultnormal_vertex>','#include <defaultnormal_vertex>\n vCrewGearNormal = normalize(transformedNormal);');
   s.fragmentShader=`varying vec3 vCrewGearNormal;
     uniform float uDeckLight;
     uniform vec3 uDeckKeyDir, uDeckKey, uDeckUp, uDeckSky, uDeckGround;
     `+s.fragmentShader.replace('#include <opaque_fragment>',`
      if (uDeckLight > .5) {
        vec3 deckN = normalize(vCrewGearNormal);
        if (!gl_FrontFacing) deckN = -deckN;
        vec3 deckFill = mix(uDeckGround,uDeckSky,dot(deckN,uDeckUp)*.5+.5);
        outgoingLight *= (deckFill + uDeckKey * max(0.,dot(deckN,uDeckKeyDir))) * .318309886;
      }
      #include <opaque_fragment>`);
  }
  if(source.name==='v7body'){
   const declarations='varying vec3 v7Skin; varying vec3 v7Hair; varying vec3 v7Iris; varying vec3 v7On;\n';
   // Rigid hair pads follow the actor's head via their instance matrix.
   // They still read the seat's dye even though they use no skinning chunk.
   if(!skinned)s.vertexShader='uniform sampler2D crewBones; uniform vec2 crewBoneSize; attribute float crewBoneRow;\n'+s.vertexShader;
   for(const name of ['v7Skin','v7Hair','v7Iris','v7On'])s.fragmentShader=s.fragmentShader.replace('uniform vec3 '+name+';','varying vec3 '+name+';');
   s.vertexShader=declarations+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
    float lookY=(crewBoneRow+.5)/crewBoneSize.y;
    vec4 skinLook=texture2D(crewBones,vec2((crewBoneSize.x-2.5)/crewBoneSize.x,lookY));
    vec4 hairLook=texture2D(crewBones,vec2((crewBoneSize.x-1.5)/crewBoneSize.x,lookY));
    vec4 irisLook=texture2D(crewBones,vec2((crewBoneSize.x-.5)/crewBoneSize.x,lookY));
    v7Skin=skinLook.rgb;v7Hair=hairLook.rgb;v7Iris=irisLook.rgb;v7On=vec3(skinLook.a,hairLook.a,irisLook.a);`);
  }
  s.vertexShader=s.vertexShader.replace(skinned?'#include <skinning_pars_vertex>':'/* no crew skin */',`uniform mat4 bindMatrix,bindMatrixInverse; uniform sampler2D crewBones; uniform vec2 crewBoneSize; attribute float crewBoneRow;
  mat4 getBoneMatrix(const in float i){float x=i*4.0;float y=(crewBoneRow+.5)/crewBoneSize.y;return mat4(texture2D(crewBones,vec2((x+.5)/crewBoneSize.x,y)),texture2D(crewBones,vec2((x+1.5)/crewBoneSize.x,y)),texture2D(crewBones,vec2((x+2.5)/crewBoneSize.x,y)),texture2D(crewBones,vec2((x+3.5)/crewBoneSize.x,y)));}`)
   .replace('vFwd7 = normalize(normalMatrix * fw7);','vFwd7 = normalize(normalMatrix * mat3(instanceMatrix) * fw7);');};
 m.customProgramCacheKey=()=>key()+'-native-v7-crew-palettes-look2-'+skinned+(lightGear?'-deck-light':'');return m;
}
// Props borrow the merged seat attributes. Long-range geometry owns a
// smaller copy plus a sync closure over the original. Drop both as soon as
// the original is replaced, even if this ship never enters either LOD again.
function dropProps(state) {
 if (state.props) {
  state.props.removeFromParent();
  state.props.geometry.dispose();
  state.props=null;
 }
 state.propsSource=null;
}
function releaseViews(state) {
 state.viewSource?.removeEventListener('dispose',state.releaseViews);
 state.viewSource=null;
 dropProps(state);
 if (state.long) {
  state.outer.geometry.dispose();
  state.outer.geometry=new THREE.BufferGeometry();
  state.outer.visible=false;
  state.long=null;
 }
}
function watchSource(state) {
 const source=state.mesh.geometry;
 if (state.viewSource!==source) {
  if (state.viewSource) releaseViews(state);
  state.viewSource=source;
  source.addEventListener('dispose',state.releaseViews);
 }
 return source;
}
function clear(state,keepProps=false) {
 state.mesh.visible=true;
 if(!keepProps)dropProps(state);
 for (const b of state.batches) {
  b.palette.dispose();
  for (const o of b.draws) {
   for (const m of [].concat(o.material)) m.dispose();
   o.dispose();
  }
  for (const a of b.actors) {
   a.mixer.stopAllAction();
   a.mixer.uncacheRoot(a.root);
   a.skeleton.dispose();
  }
 }
 state.group.clear();
 // The wheel/telescope view only borrows the current merged source.
 // Preserve it on warm eviction/rebuild to avoid disposing its shared
 // attributes (and forcing a merged-buffer reupload) on repeated zoom.
 if(keepProps&&state.props)state.group.add(state.props);
 state.batches=[];
 state.ready=false;
 state.headMode='';
 state.headTargets?.clear();
 if (state.headCandidates) state.headCandidates.length=0;
}
function cloneRig(root){const saved=[];root.traverse(o=>{saved.push([o,o.userData]);o.userData={};});try{return SkeletonUtils.clone(root);}finally{for(const [o,data]of saved)o.userData=data;}}
async function populate(state,gear=null,colors=null){const ticket=++state.ticket;state.error=null;const sets=new Map();
 for(const seat of state.seats){const female=crewFemale(seat.lookV ?? seat.v),g=gear||GENERIC_CREW_STYLES[0],key=JSON.stringify([female,g]);if(!sets.has(key))sets.set(key,{female,g,seats:[]});sets.get(key).seats.push(seat);}
 const entries=await Promise.all([...sets.values()].map(async s=>({...s,T:await template(s.female,state.low,s.g,colors)})));if(state.disposed||ticket!==state.ticket)return;
 // The player may have switched ships, turned away, or hidden the tab.
 if(state.scene?.userData?.helmTransition||((!state.wanted||!attached(state))&&!(state.hiddenWarm&&attached(state,true)))||document.hidden){state.dirty=true;return;}
 clear(state,state.viewSource===state.mesh.geometry);
 for(const entry of entries){const T=entry.T,actors=entry.seats.map(seat=>{const root=cloneRig(T.p.root),parts=T.meshes.map(part=>part.path.reduce((o,i)=>o.children[i],root)),body=parts.find(o=>o.isSkinnedMesh),mixer=new THREE.AnimationMixer(root);const head=body.skeleton.bones.find(b=>b.name.toLowerCase()==='head');
 return {seat,root,parts,mixer,skeleton:body.skeleton,motion:{},clip:'',action:null,
  head,baseHead:head?.quaternion.clone(),look:{yaw:0,pitch:0,roll:0},lookY:0,lookX:0,lookR:0,
  initialMotion:{x:seat.o[0],y:seat.o[1],z:seat.o[2],yaw:seat.info[0]===0?seat.info[1]*Math.PI/2:0,hidden:seat.cap}};});
  const width=actors[0].skeleton.bones.length*4+3,height=actors.length,data=new Float32Array(width*height*4),palette=new THREE.DataTexture(data,width,height,THREE.RGBAFormat,THREE.FloatType);palette.needsUpdate=true;for(let i=0;i<actors.length;i++)writeAppearance(data,i*width*4+width*4-12,actors[i].seat);
  const draws=T.meshes.map(part=>{const mesh=new THREE.InstancedMesh(part.g,nativeMaterial(part.source.material,palette,width,height,part.bind,part.inverse,part.source.isSkinnedMesh,state.mesh.material.uniforms),height);mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=false;mesh.userData.sharedGeo=true;mesh.userData.nativeV7Crew={source:T.source,triangles:(part.g.index?.count||part.g.attributes.position.count)/3,instances:height};const usesDeckLight=[].concat(part.source.material).some(deckWardrobe);
   mesh.onBeforeRender=(r,s,c)=>{state.scene=s;register(s);if(usesDeckLight)state.mesh.onBeforeRender(r,s,c);};state.group.add(mesh);return mesh;});
  state.batches.push({T,actors,palette,data,draws,stride:width*4});}
 state.appliedGear=gear;state.appliedColors=colors;state.appliedTicket=ticket;state.ready=true;state.evicted=false;
}
export function moveCrewSeat(actor,u,t,patrolContact=false,exactGun=true){actor.motion.patrolClock=0;const c=actor.seat,[role,sx,ph,span]=c.info;let x=c.o[0],y=c.o[1],z=c.o[2],yaw=0,clip='idle',at=t+ph*3;
 if(role>2.5)clip='steer';else if(role<.5){yaw=sx*Math.PI/2;const age=gunPoseAge(u,t,sx,span,exactGun);clip='cannon';at=age>=0&&age<2.6?age:0;}
 else if(role>1.5){const tt=t+ph*10,v=tt%10,cyc=Math.floor(tt/10),th=ph*Math.PI*2+(cyc+smooth(0,4,v))*1.75,face=smooth(3.9,4.6,v)*(1-smooth(9.2,9.9,v));x+=Math.cos(th)*sx;z+=Math.sin(th)*sx;yaw=THREE.MathUtils.lerp(-th,Math.PI/2-th,face);clip=v<4?'walk':'idle';}
 else {const patrol=deckPatrolMotion(actor.motion,t,ph,span,z);z=patrol.z;yaw=patrol.yaw;if(span>.05){clip='walk';at+=patrol.patrolClock;}const A=u.uDk.value,B=u.uDk2.value;if(B.z>.5&&span>=0){const f=z<A.y?.25+(z-A.x)/A.z:.72+(z-A.y)/A.w,q=(f-.47)*2;y=B.x*(.5+.5*q*q)-B.y;}}
 if(role===1&&c.followPose){const f=c.followPose;x=f.x;y=f.y;z=f.z;yaw=f.yaw;clip=f.speed>.12?'walk':'idle';at=t+ph*3;actor.motion.patrolClock=0;}
 const p=actor.motion;p.x=x;p.y=y;p.z=z;p.yaw=yaw;p.clip=clip;p.at=at;p.hidden=(c.cap&&u.uCapOff.value>.5)||(role===1&&u.uShoreAway?.value>.5&&!(patrolContact&&u.uShoreAway.value===2))|| (role===1&&span<0);p.size=deckStature(role,ph);return p;
}
// Absolute-time deck clips spend most of their time on the exact first
// cannon keyframe. Keep that sample and the static station matrices instead
// of re-evaluating every bone, garment and instance for every render pass.
export function updateNativeCrew(state,t,dt,frame){
 const u=state.mesh.material.uniforms,target=targetFor(state);
 rankAttention(state,target,t);
 deckInverseAxes(state.group?.matrixWorld||state.mesh.matrixWorld,deckInverse);
 for(const b of state.batches){
  if(b.T.faceFrame!==frame){b.T.faceFrame=frame;b.T.p._faceTick(dt);}
  let paletteDirty=false;
  const dirty=b.dirtyMatrices||(b.dirtyMatrices=new Uint8Array(b.draws.length));dirty.fill(0);
  for(let i=0;i<b.actors.length;i++){
   const a=b.actors[i],p=moveCrewSeat(a,u,t);
   // A transferred deckhand's hidden instance is already collapsed. Freeze
   // its unused skin palette; the persistent walking rig owns the animation.
   if(p.hidden&&a.seat.info[0]===1&&a.lastTransform?.k===1e-7)continue;
   const clip=b.T.p.clips[p.clip]||b.T.p.clips.idle;
   const clipChanged=a.clip!==p.clip;
   if(clipChanged){a.mixer.stopAllAction();a.action=a.mixer.clipAction(clip);a.action.play();a.clip=p.clip;}
   const time=p.clip==='cannon'?THREE.MathUtils.clamp(p.at,0,Math.max(0,clip.duration-.001)):THREE.MathUtils.euclideanModulo(p.at,Math.max(.001,clip.duration));
   const aimChanged=applyCrewHead(a,p,target,t,dt,u,state),clipPose=clipChanged||a.poseTime!==time;
   const poseChanged=clipPose||aimChanged;
   if(poseChanged){
    if(clipPose){
     if(a.head)a.head.quaternion.copy(a.baseHead);
     a.action.time=time;a.mixer.update(0);
     if(a.head)a.baseHead.copy(a.head.quaternion);
    }
    if(a.head){
     if(a.lookY||a.lookX||a.lookR)writeCrewHead(a,state.low?.018:.011);
     else a.head.quaternion.copy(a.baseHead);
    }
    a.root.updateMatrixWorld(true);a.skeleton.update();
    b.data.set(a.skeleton.boneMatrices,i*b.stride);a.poseTime=time;paletteDirty=true;
   }
   const k=p.hidden?1e-7:b.T.k*p.size;
   const q=a.lastTransform;
   const moved=!q||q.x!==p.x||q.y!==p.y||q.z!==p.z||q.yaw!==p.yaw||q.k!==k||q.sx!==deckInverse.x||q.sy!==deckInverse.y||q.sz!==deckInverse.z;
   if(!moved&&!poseChanged)continue;
   const next=a.lastTransform ||= {};
   next.x=p.x;next.y=p.y;next.z=p.z;next.yaw=p.yaw;next.k=k;next.sx=deckInverse.x;next.sy=deckInverse.y;next.sz=deckInverse.z;
   pos.set(p.x,p.y,p.z);quat.setFromAxisAngle(Y,p.yaw);scale.setScalar(k);mat.compose(pos,quat,scale);compensateDeckBasis(mat,deckInverse);
   normalise.makeTranslation(0,-b.T.y0,0);mat.multiply(normalise);
   for(let j=0;j<b.draws.length;j++){
    const part=b.T.meshes[j],skin=part.source.isSkinnedMesh;
    // Skinned meshes use the palette for local motion; only rigid gear
    // needs a rewritten matrix when a bone changes at a fixed station.
    if(!moved&&skin)continue;
    const M=worldMatrix.copy(mat).multiply(skin?part.local:a.parts[j].matrixWorld);
    b.draws[j].setMatrixAt(i,M);dirty[j]=1;
   }
  }
  if(paletteDirty)b.palette.needsUpdate=true;
  for(let j=0;j<b.draws.length;j++)if(dirty[j])b.draws[j].instanceMatrix.needsUpdate=true;
 }
}
const worldMatrix=new THREE.Matrix4();
function showProps(state){const source=watchSource(state);if(state.propsSource!==source||!state.props){state.props?.geometry.dispose();state.props?.removeFromParent();const g=crewPropGeometry(source);state.props=new THREE.Mesh(g,state.mesh.material);state.props.name='crew-wheel-and-telescope';state.props.onBeforeRender=(...args)=>state.mesh.onBeforeRender.apply(state.mesh,args);state.props.frustumCulled=false;state.propsSource=source;state.group.add(state.props);}state.mesh.visible=false;}
// Farther than the original deck limit, cluster the already dressed, baked
// crew: keep each station, body part, texture slot and broad colour band
// separate. No new rigs, textures or shaders. Retain a source vertex for
// each cluster so in-place recolouring and station edits can be refreshed.
export function compactLongCrew(source, step=.10) {
 const A=source.attributes,P=A.position,I=A.aInfo,O=A.aOrigin,K=A.aPart,C=A.color,U=A.uv;
 const remap=new Int32Array(P.count).fill(-1),pick=[],indices=[],maps=[],other=new Map(),tintMaps=[],tintOther=new Map();
 const orig=O.array,info=I.array,pp=P.array,cc=C.array,uv=U.array,part=K.array;
 const inv=1/step,cell=v=>Math.round(v*inv)+64,shade=v=>Math.round(v*5);
 let last=-1,ox,oy,oz,i0,i1,i2,i3;
 for(let i=0;i<P.count;i++){
  const j=i*3,k=i*4,px=orig[j],py=orig[j+1],pz=orig[j+2],a0=info[k],a1=info[k+1],a2=info[k+2],a3=info[k+3];
  if(last<0||px!==ox||py!==oy||pz!==oz||a0!==i0||a1!==i1||a2!==i2||a3!==i3){
   last=i;ox=px;oy=py;oz=pz;i0=a0;i1=a1;i2=a2;i3=a3;
   for(const m of maps)m?.clear();other.clear();for(const m of tintMaps)m?.clear();tintOther.clear();
  }
  if(part[i]>=4.5)continue; // telescope / wheel are below useful pixel size
  const slot=uv[i*2]<-.5?-1:Math.floor(uv[i*2]*.5);
  if((slot===5||slot===6)&&(source.userData.crewPaintSlots&(1<<(slot-5)))){remap[i]=pick.length;pick.push(i);continue;} // Retain exact alpha mask UVs.
  const x=cell(pp[j]),y=cell(pp[j+1]),z=cell(pp[j+2]),r=shade(cc[j]),g=shade(cc[j+1]),b=shade(cc[j+2]);
  // All normal crew materials/coordinates fit these packed integer fields.
  // Rare outliers retain an exact string key rather than wrapping.
  const tintSlot=source.userData.crewTintMask&&slot>=7&&slot<=11;let key,map=tintSlot?tintOther:other;const tables=tintSlot?tintMaps:maps;
  const band=part[i]*8+slot+1;
  // The low 30 bits encode three cells and three colour bands;
  // partition modest integral high fields so Number keys stay small.
  // Outliers still use the old exact key, including strings.
  if(x>=0&&x<128&&y>=0&&y<128&&z>=0&&z<128&&r>=0&&r<8&&g>=0&&g<8&&b>=0&&b<8){
   if(Number.isInteger(band)&&band>=0&&band<64){
    key=(x<<23)|(y<<16)|(z<<9)|(r<<6)|(g<<3)|b;
    map=tables[band]||(tables[band]=new Map());
   }else{
    const packed=((((((part[i]*8+slot+1)*128+x)*128+y)*128+z)*8+r)*8+g)*8+b;
    const high=Math.floor(packed/1073741824);
    if(high>=0&&high<64){key=packed-high*1073741824;map=tables[high]||(tables[high]=new Map());}
    else key=packed;
   }
  }else key=[part[i],slot,x,y,z,r,g,b].join(',');
  let id=map.get(key);
  if(id===undefined){id=pick.length;map.set(key,id);pick.push(i);}
  remap[i]=id;
 }
 // Unique triangles preserve winding. Every rotated key begins with
 // its minimum vertex, so its small neighbour list can be checked
 // directly without allocating a large Set of packed numeric keys.
 const ix=source.index.array,n=pick.length,heads=new Uint32Array(n),counts=new Uint8Array(n),next=[],ys=[],zs=[],crowded=new Map();
 let invalid=null;
 // A pathological high-valence vertex keeps a bounded list walk.
 // Ordinary crew triangles need only a few comparisons per vertex.
 for(let i=0;i<ix.length;i+=3){
  const a=remap[ix[i]],b=remap[ix[i+1]],c=remap[ix[i+2]];
  if(a<0||b<0||c<0||a===b||b===c||c===a)continue;
  const x=Math.min(a,b,c),y=x===a?b:x===b?c:a,z=x===a?c:x===b?a:b;
  // Foreign geometry with an incomplete/bad index keeps the old
  // exceptional key behaviour; canonical merged crew never takes it.
  if(!(x>=0)){
   const key=n<200000?(x*n+y)*n+z:x+','+y+','+z;
   if(!invalid)invalid=new Set();if(invalid.has(key))continue;
   invalid.add(key);indices.push(a,b,c);continue;
  }
  if(counts[x]===32){
   let pairs=crowded.get(x);
   if(!pairs){
    pairs=new Set();
    for(let link=heads[x];link;link=next[link-1])pairs.add(ys[link-1]+','+zs[link-1]);
    crowded.set(x,pairs);
   }
   const pair=y+','+z;if(pairs.has(pair))continue;pairs.add(pair);
  }else{
   let link=heads[x];
   while(link&&(ys[link-1]!==y||zs[link-1]!==z))link=next[link-1];
   if(link)continue;
   ys.push(y);zs.push(z);next.push(heads[x]);heads[x]=next.length;counts[x]++;
  }
  indices.push(a,b,c);
 }
 const geometry=new THREE.BufferGeometry(),versions={};
 function sync(){
  for(const [name,attr] of Object.entries(source.attributes)){
   if(versions[name]===attr.version)continue;
   let dst=geometry.getAttribute(name);
   if(!dst){dst=new THREE.BufferAttribute(new attr.array.constructor(pick.length*attr.itemSize),attr.itemSize,attr.normalized);geometry.setAttribute(name,dst);}
   for(let i=0;i<pick.length;i++)for(let j=0;j<attr.itemSize;j++)dst.array[i*attr.itemSize+j]=attr.array[pick[i]*attr.itemSize+j];
   dst.needsUpdate=true;versions[name]=attr.version;
  }
 }
 sync();geometry.setIndex(indices);geometry.boundingSphere=source.boundingSphere?.clone()||null;
 return {geometry,source,sync};
}
// Low includes all phones, even when their menu selects High. Retain the
// v1192 bake there: the faster desktop key partition increased gross
// transient JS allocations in the measured Low compiler fixtures.
function compactLongCrewLegacy(source, step=.10) {
 const A=source.attributes,P=A.position,I=A.aInfo,O=A.aOrigin,K=A.aPart,C=A.color,U=A.uv;
 const remap=new Int32Array(P.count).fill(-1),pick=[],indices=[],map=new Map(),tintMap=new Map();
 const orig=O.array,info=I.array,pp=P.array,cc=C.array,uv=U.array,part=K.array;
 const inv=1/step,cell=v=>Math.round(v*inv)+64,shade=v=>Math.round(v*5);
 let last=-1;
 for(let i=0;i<P.count;i++){
  const j=i*3,k=i*4;
  if(last<0||orig[j]!==orig[last*3]||orig[j+1]!==orig[last*3+1]||orig[j+2]!==orig[last*3+2]||info[k]!==info[last*4]||info[k+1]!==info[last*4+1]||info[k+2]!==info[last*4+2]||info[k+3]!==info[last*4+3]){last=i;map.clear();tintMap.clear();}
  if(part[i]>=4.5)continue; // telescope / wheel are below useful pixel size
  const slot=uv[i*2]<-.5?-1:Math.floor(uv[i*2]*.5);
  if((slot===5||slot===6)&&(source.userData.crewPaintSlots&(1<<(slot-5)))){remap[i]=pick.length;pick.push(i);continue;} // Retain exact alpha mask UVs.
  const x=cell(pp[j]),y=cell(pp[j+1]),z=cell(pp[j+2]),r=shade(cc[j]),g=shade(cc[j+1]),b=shade(cc[j+2]);
  // All normal crew materials/coordinates fit these packed integer fields.
  // Rare outliers retain an exact string key rather than wrapping.
  const key=x>=0&&x<128&&y>=0&&y<128&&z>=0&&z<128&&r>=0&&r<8&&g>=0&&g<8&&b>=0&&b<8
   ? ((((((part[i]*8+slot+1)*128+x)*128+y)*128+z)*8+r)*8+g)*8+b
   : [part[i],slot,x,y,z,r,g,b].join(',');
  const table=source.userData.crewTintMask&&slot>=7&&slot<=11?tintMap:map;let id=table.get(key);
  if(id===undefined){id=pick.length;table.set(key,id);pick.push(i);}
  remap[i]=id;
 }
 const unique=new Set(),ix=source.index.array,n=pick.length;
 for(let i=0;i<ix.length;i+=3){
  const a=remap[ix[i]],b=remap[ix[i+1]],c=remap[ix[i+2]];
  if(a<0||b<0||c<0||a===b||b===c||c===a)continue;
  const x=Math.min(a,b,c),y=x===a?b:x===b?c:a,z=x===a?c:x===b?a:b;
  const key=n<200000?(x*n+y)*n+z:x+','+y+','+z;
  if(unique.has(key))continue;unique.add(key);indices.push(a,b,c);
 }
 const geometry=new THREE.BufferGeometry(),versions={};
 function sync(){
  for(const [name,attr] of Object.entries(source.attributes)){
   if(versions[name]===attr.version)continue;
   let dst=geometry.getAttribute(name);
   if(!dst){dst=new THREE.BufferAttribute(new attr.array.constructor(pick.length*attr.itemSize),attr.itemSize,attr.normalized);geometry.setAttribute(name,dst);}
   for(let i=0;i<pick.length;i++)for(let j=0;j<attr.itemSize;j++)dst.array[i*attr.itemSize+j]=attr.array[pick[i]*attr.itemSize+j];
   dst.needsUpdate=true;versions[name]=attr.version;
  }
 }
 sync();geometry.setIndex(indices);geometry.boundingSphere=source.boundingSphere?.clone()||null;
 return {geometry,source,sync};
}
export function compactLongCrewForDetail(source,low){
 return low?compactLongCrewLegacy(source):compactLongCrew(source);
}
function showLongCrew(s){
 const source=watchSource(s);
 if(s.long?.source!==source){s.outer.geometry.dispose();s.long=compactLongCrewForDetail(source,s.low);s.outer.geometry=s.long.geometry;}
 else s.long.sync();
 s.outer.material=s.mesh.material;s.outer.visible=true;s.mesh.visible=false;
}
// Source skins are shared, but one full skeleton, palette and set of draws
// per seat are expensive. Keep the animated merged crew until a visible
// deck actually wins a native slot. Detached previews never request one.
function attached(s,allowHiddenLod=false) {
 let node=s.lod;
 while(node && node!==s.scene) {
  if(!node.visible&&!(allowHiddenLod&&node===s.lod))return false;
  node=node.parent;
 }
 return !!node&&node.visible;
}
function requestDetail(s) {
 s.pending=true;
 const start=()=>{
  if(s.disposed||s.scene?.userData?.helmTransition||!s.wanted||!attached(s)||document.hidden){s.pending=false;return;}
  s.dirty=false;
  populate(s,s.gear,s.colors).catch(e=>{
   if(!s.disposed&&!s.dirty){
    s.error=String(e.stack||e);
    // A transient failure should not permanently strand a crew on the merged LOD.
    s.dirty=true;
    s.retryAfter=performance.now()/1000+15;
    console.warn('[crew] merged crew retained',e);
   }
  }).finally(()=>{s.pending=false;});
 };
 if(globalThis.requestIdleCallback)globalThis.requestIdleCallback(start,{timeout:180});
 else setTimeout(start,0);
}
function register(scene){
 if(scenes.has(scene))return;
 scenes.add(scene);
 const previous=scene.onBeforeRender;
 let last=0;
 const warmLow=[],warmHigh=[],warmLists=[[warmLow,1],[warmHigh,2]];
 scene.onBeforeRender=function(renderer,sc,camera,...args){
  previous?.call(this,renderer,sc,camera,...args);
  camera.getWorldPosition(cameraP);
  frustum.setFromProjectionMatrix(viewMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  candidates.length=0;
  const cut=scene.userData?.helmTransition===true;
  let bakedLong=false;
  for(const s of states){
   if(s.disposed||s.scene!==scene)continue;
   s.wasNear=s.wanted;s.wanted=false;
   let root=s.lod,seen=true,owned=false;
   for(;root.parent;root=root.parent){
    if(!root.visible)seen=false;
    if(root.userData.pfpLocalShip)owned=true;
   }
   s.owned=root===scene&&owned;
   if(root!==scene||!seen)continue;
   s.lod.update(camera);
   worldP.setFromMatrixPosition(s.group.matrixWorld);
   s.distance=worldP.distanceToSquared(cameraP);
   sphere.center.copy(worldP);
   if(!s.coveredBy?.visible&&s.distance<(s.low?24:36)**2&&frustum.intersectsSphere(sphere))candidates.push(s);
   s.group.visible=false;
   s.outer.visible=false;
   s.mesh.material.uniforms.uNativeCrew.value=0;
   if(s.mesh.visible&&s.distance>=(s.originalRange*camera.zoom)**2&&frustum.intersectsSphere(sphere)){
    const needsBake=s.long?.source!==s.mesh.geometry;
    if(!needsBake||(!cut&&!bakedLong)){showLongCrew(s);bakedLong ||= needsBake;}else s.mesh.visible=false;
   }
  }
  candidates.sort((a,b)=>a.distance-b.distance);
  const now=performance.now()/1000,dt=Math.min(.05,Math.max(0,now-last));last=now;
  const limit=Math.min(candidates.length,candidates[0]?.low?1:2);
  warmLow.length=warmHigh.length=0;
  for(let i=0;i<limit;i++){
   const s=candidates[i];s.wanted=true;s.lastNear=now;
   if(!s.wasNear)s.nearSince=now;
  }
  // Render selection was bounded, but every previously visited deck kept
  // its complete skeletal actors, palette texture and material instances.
  // Keep the player ship and currently selected decks; retain just the
  // latest one/two other remote rigs for quick zoom reversals. No change
  // to merged or long-distance crew geometry, gear or station identity.
  for(const s of states){
   if(s.disposed||s.scene!==scene||s.wanted||s.owned||!s.batches.length)continue;
   (s.low?warmLow:warmHigh).push(s);
  }
  for(const [warm,keep] of warmLists){
   // No new rig allocation/eviction on the protected helm camera cut.
   if(cut||warm.length<=keep)continue;
   warm.sort((a,b)=>(b.lastNear||0)-(a.lastNear||0));
   for(let i=keep;i<warm.length;i++){
    const s=warm[i],visible=s.mesh.visible;
    clear(s,true);s.mesh.visible=visible;s.group.visible=false;
    s.dirty=true;s.evicted=true;
   }
  }
  let requested=false;
  for(let i=0;i<limit;i++){
   const s=candidates[i];
   // Never churn evicted native rigs during a rapid camera sweep. The
   // original animated merged crew remains until selection settles.
   if(!cut&&s.dirty&&!s.pending&&!requested&&now>=(s.retryAfter||0)&&(!s.evicted||now-s.nearSince>=.35)){
    requestDetail(s);requested=true;
   }
   if(!s.ready)continue;
   // Retain the merged deck crew until the new owner's batches are ready.
   if(s.owned&&scene.userData?.allowHarborArt?.(s.group,s.batches)===false)continue;
   s.group.visible=true;
   s.mesh.material.uniforms.uNativeCrew.value=1;
   showProps(s);
   updateNativeCrew(s,s.mesh.material.uniforms.uT.value,dt,renderer.info.render.frame);
   s.group.updateMatrixWorld(true);
  }
 };
}
export function attachNativeCrew(lod,mesh,seats,low){if(typeof document==='undefined')return null;const group=new THREE.Group();group.name='canonical-v7-deck-crew';group.visible=false;lod.add(group);
 const outer=new THREE.Mesh(new THREE.BufferGeometry(),mesh.material);outer.name='native-pirate-long-crew';outer.visible=false;outer.frustumCulled=false;outer.userData.sharedGeo=true;lod.add(outer);
 const originalRange=lod.levels[1].distance;lod.levels[1].distance=pillyDeckRange(originalRange);
 const state={group,outer,originalRange,mesh,seats,low,batches:[],ticket:0,ready:false,disposed:false,scene:null};state.lod=lod;lod.autoUpdate=false;states.add(state);group.userData.nativeV7State=state;group.userData.sharedGeo=true;
 state.releaseViews=()=>releaseViews(state);
 group.userData.dispose=()=>{state.disposed=true;state.ticket++;state.releaseViews();clear(state);state.outer.geometry.dispose();state.outer.visible=false;state.long=null;states.delete(state);};const old=mesh.onBeforeRender;mesh.onBeforeRender=function(r,s,c,...args){old?.call(this,r,s,c,...args);state.scene=s;register(s);};outer.onBeforeRender=(...args)=>mesh.onBeforeRender.apply(mesh,args);
 // Gear changes and new lookout seats invalidate any in-flight rig. Only
 // the latest gear is read when the deck receives its next render slot.
 state.dirty=true;
 state.setGear=(gear,colors)=>{
  if(!state.disposed){
   state.ticket++;
   // The previous rig cannot be drawn after this ticket changes. Avoid
   // holding it until this deck next wins a near-detail slot.
   if (state.batches.length) clear(state);
   state.gear=gear;state.colors=colors;
   state.ready=false;state.dirty=true;state.retryAfter=0;
   group.visible=false;mesh.visible=true;
   mesh.material.uniforms.uNativeCrew.value=0;
  }
  return Promise.resolve();
 };
 return state;
}

export const nativeCrewDiagnostics=()=>({templates:[...templates].map(([key,p])=>({key,phase:p.progress.phase})),states:[...states].map(s=>({error:s.error,ready:s.ready,ticket:s.ticket,disposed:s.disposed,batches:s.batches.length}))});

// Optional owner-only hidden prep; visibility and native slot priority remain separate.
export function prewarmHiddenNativeCrew(state,scene){
 if(!state||!scene||state.disposed||state.ready||state.pending||!state.dirty||performance.now()/1000<(state.retryAfter||0)||!attached({...state,scene},true)||document.hidden)return false;
 state.scene=scene;register(scene);state.pending=true;state.hiddenWarm=true;
 const run=()=>{
  if(state.disposed||scene.userData?.helmTransition||document.hidden||!attached(state,true)){state.pending=false;state.hiddenWarm=false;return;}
  state.dirty=false;
  populate(state,state.gear,state.colors).catch(e=>{state.error=String(e.stack||e);state.dirty=true;state.retryAfter=performance.now()/1000+15;}).finally(()=>{state.pending=false;state.hiddenWarm=false;});
 };
 if(globalThis.requestIdleCallback)globalThis.requestIdleCallback(run,{timeout:180});else setTimeout(run,0);
 return true;
}
