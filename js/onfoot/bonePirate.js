// The authored Skeleton NPC Blender export, rebound to the current pirate
// armature in bind space to retain the player's motion and gear attachments.
import * as T from 'three';
import {prestigeFinish,hideLivingCrownPad,skeletonClothMask} from './skeletonV9.js';
import {BOOT_CUT} from '../bootPeg.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const url=lod=>new URL('../../assets/pirates/skeleton_npc/skeleton_player_'+lod+'.glb',import.meta.url);
const assets={};
function original(lod) {
  return assets[lod] ??= new GLTFLoader().loadAsync(url(lod).href).then(({scene})=>{
    let mesh;
    scene.traverse(o=>{if(o.isSkinnedMesh)mesh=o;});
    if(!mesh)throw new Error('Skeleton export has no rig');
    return mesh;
  }).catch(e=>{delete assets[lod];throw e;});
}
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const key=name=>name.toLowerCase();
function binds(mesh) {
  const inv=mesh.bindMatrix.clone().invert();
  return Object.fromEntries(mesh.skeleton.bones.map((b,i)=>{
    const bind=mesh.skeleton.boneInverses[i].clone().invert().premultiply(inv);
    return [key(b.name),{i,p:vec().setFromMatrixPosition(bind)}];
  }));
}
// Axis-aligned to the source/destination bind frames, not to whichever
// animated pose the user is in. Preserve thickness independently of lengths.
function limb(a,b,c,d,width) {
  const u=b.clone().sub(a),v=d.clone().sub(c);
  const inv=1/u.length(),ratio=v.length()*inv;
  u.normalize();v.normalize();
  const q=new T.Quaternion().setFromUnitVectors(u,v);
  return (pos,out,normal=false)=>{
    out.copy(pos);if(!normal)out.sub(a);
    out.addScaledVector(u,out.dot(u)*(normal?(width/ratio-1):(ratio/width-1))).applyQuaternion(q);
    if(!normal)out.multiplyScalar(width).add(c);
    return out;
  };
}
function box(a,b,x,y,z) {
  return (s,out,normal=false)=>normal?out.set(s.x/x,s.y/y,s.z/z):
    out.set(b.x+(s.x-a.x)*x,b.y+(s.y-a.y)*y,b.z+(s.z-a.z)*z);
}
export function rebindSkeleton(source,body,female) {
  const s=binds(source),d=binds(body), transforms=[],targets=[],wrists={};
  const map=(names,target,transform)=>names.forEach(n=>{
    transforms[s[n].i]=transform;targets[s[n].i]=d[target].i;
  });
  // Skull keeps the round sculpt and empty sockets (no tint/overlays).
  // Its neck and cranium are registered against the V7/V8 accessory anchors.
  const hip=s.hips.p,head=s.head.p,dHead=d.head.p,dHip=d.root.p;
  const trunkY=(dHead.y-dHip.y)/(head.y-hip.y);
  const trunk=box(hip,dHip,female?.82:.89,trunkY,.83);
  const skull=box(head,dHead.clone().add(vec(0,.002,-.008)),.94,.94,.94);
  map(['hips'],'root',trunk);
  map(['spine02','spine01','spine','neck','leftshoulder','rightshoulder'],'spine',trunk);
  map(['head','head_end','headfront'],'head',skull);
  for (const side of ['l','r']){
    const name=side==='l'?'left':'right',sign=side==='l'?1:-1;
    const a=s[name+'arm'].p,b=s[name+'forearm'].p,c=s[name+'hand'].p;
    const A=d['upperarm'+side].p,B=d['forearm'+side].p;
    const C=vec(sign*(female?.385:.374),B.y-.012,B.z+.005);
    wrists[side]=C;
    const aArm=limb(a,b,A,B,.71),bArm=limb(b,c,B,C,.64);
    const hand=box(c,C,.60,.62,.65);
    map([name+'arm'],'upperarm'+side,aArm);
    map([name+'forearm'],'forearm'+side,bArm);
    map([name+'hand'],'forearm'+side,hand);
    const h=s[name+'upleg'].p,k=s[name+'leg'].p,f=s[name+'foot'].p;
    const H=d['thigh'+side].p,K=d['shin'+side].p;
    const F=vec(K.x,.061,f.z*.78);
    const thigh=limb(h,k,H,K,.73),shin=limb(k,f,K,F,.69);
    const foot=box(f,F,.66,.39,.73);
    map([name+'upleg'],'thigh'+side,thigh);map([name+'leg'],'shin'+side,shin);
    map([name+'foot',name+'toebase'],'shin'+side,foot);
  }
  const g=source.geometry.clone(),{position,normal,skinIndex,skinWeight}=g.attributes;
  g.setAttribute('skeletonBind',source.geometry.attributes.position.clone());
  g.deleteAttribute('tangent'); // derivatives of the original UVs fit the rebound normals
  const ix=new Uint16Array(position.count*4),weights=new Float32Array(ix.length);
  const p=vec(),n=vec(),q=vec(),r=vec(),tmp=vec();
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i); n.fromBufferAttribute(normal,i);q.set(0,0,0);r.set(0,0,0);
    let count=0,total=0;
    for(let j=0;j<4;j++){
      const weight=skinWeight.getComponent(i,j);if(weight<=0)continue;
      const a=skinIndex.getComponent(i,j),dest=targets[a],transform=transforms[a];
      if(!transform)throw new Error('Unmapped weighted Skeleton joint '+a);
      q.addScaledVector(transform(p,tmp),weight);
      r.addScaledVector(transform(n,tmp,true),weight);
      let o=i*4,k=0;
      for(;k<count&&ix[o+k]!==dest;k++){}
      if(k===count){ix[o+k]=dest;count++;}
      weights[o+k]+=weight;total+=weight;
    }
    q.multiplyScalar(1/(total||1)); r.normalize();
    position.setXYZ(i,q.x,q.y,q.z);normal.setXYZ(i,r.x,r.y,r.z);
    for(let j=0;j<count;j++)weights[i*4+j]/=total;
  }
  g.setAttribute('skinIndex',new T.BufferAttribute(ix,4));g.setAttribute('skinWeight',new T.BufferAttribute(weights,4));
  g.computeBoundingBox();g.computeBoundingSphere();
  g.userData.baseIndex=g.index;g.userData.boneWrists=wrists;g.userData.authoredSkeleton=true;
  g.setIndex(g.index.clone());
  // Hide only geometry physically replaced (pegs, hooks and solid boot shells).
  // Pants, shirts, coats and other clothes layer over the original bones.
  const coverage=new Uint8Array(g.index.count/3);
  for(let j=0;j<g.index.count;j+=3){
    let mask=0;
    for(const [side,bits] of [['l',[1,4,16]],['r',[2,8,32]]]){
      const sign=side==='l'?1:-1,xx=wrists[side].x*sign,ankle=d['shin'+side].p.y;
      const j0=g.index.getX(j),j1=g.index.getX(j+1),j2=g.index.getX(j+2);
      const arm=(position.getX(j0)+position.getX(j1)+position.getX(j2))*sign/3;
      const y=(position.getY(j0)+position.getY(j1)+position.getY(j2))/3;
      if(arm>xx-.025&&y>wrists[side].y-.145&&y<wrists[side].y+.09)mask|=bits[0];
      if(arm>.03&&y<ankle*.92)mask|=bits[1];
      if(arm>.03&&y<.065)mask|=bits[2];
    }
    coverage[j/3]=mask;
  }
  const syncPad=g.attributes._s9?hideLivingCrownPad(g):null,cloth=g.attributes._s9?skeletonClothMask(g):null;
  let previous=0, previousTop=null,previousBase=null,previousBoot=0,earrings=null,restoreEarrings=null;
  g.addEventListener('dispose',()=>restoreEarrings?.());
  g.syncWardrobe=p=>{
    syncPad?.(p);
    const i=p.items||{},next=i.ears?.obj;
    if(earrings!==next){restoreEarrings?.();earrings=next;restoreEarrings=fitEarrings(next);}
    const mask=(i.handL?1:0)|(i.handR?2:0)|(i.legL?4:0)|(i.legR?8:0)|
      (i.boots?.id&&i.boots.id!=='sandals'?48:0);
    const top=cloth?.(i.outfit,false)||null,base=cloth?.(i.base,true)||null;
    const boot=cloth&&i.boots?.id!=='sandals'?(BOOT_CUT[i.boots?.id]?.[female?'female':'male']||0):0;
    if(previous===mask&&previousTop===top&&previousBase===base&&previousBoot===boot)return;
    previous=mask;previousTop=top;previousBase=base;previousBoot=boot;

    let n=0;
    const original=g.userData.baseIndex;
    for(let s=0;s<coverage.length;s++)if(!(coverage[s]&mask)&&!top?.[s]&&!base?.[s]){
      // Solid boot shells cover both bones below the previously validated
      // footwear cut. Never remove any additional bone on a peg side.
      if(boot){const a=original.getX(s*3),b=original.getX(s*3+1),c=original.getX(s*3+2);
        const x=(position.getX(a)+position.getX(b)+position.getX(c))/3;
        if(Math.abs(x)>.012&&!(x>0?i.legL:i.legR)&&Math.max(position.getY(a),position.getY(b),position.getY(c))<boot)continue;
      }
      for(let k=0;k<3;k++)g.index.array[n++]=g.userData.baseIndex.array[s*3+k];
    }
    g.setDrawRange(0,n);g.index.needsUpdate=true;
  };
  return g;
}
// V7/V8 earrings normally mount on skin ears. The exact skull has no
// lobes, so reseat the equipped item against its cheek/temple in bind space.
function fitEarrings(obj) {
  if(!obj?.isSkinnedMesh||!obj.geometry?.attributes.position)return;
  const original=obj.geometry, fitted=original.clone(), pos=fitted.attributes.position;
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i);
    pos.setXYZ(i, x-Math.sign(x)*.025, pos.getY(i)+.024, pos.getZ(i)+.014);
  }
  fitted.computeBoundingSphere();
  obj.geometry=fitted;
  return ()=>{
    if(obj.geometry===fitted)obj.geometry=original;
    fitted.dispose();
  };
}
function teethMaterial(mat) {
  const teeth={value:0};
  mat.onBeforeCompile=shader=>{
    shader.uniforms.skeletonTeeth=teeth;
    shader.vertexShader='attribute vec3 skeletonBind; varying vec3 vSkeletonBind;\n'+
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvSkeletonBind=skeletonBind;');
    shader.fragmentShader='uniform float skeletonTeeth; varying vec3 vSkeletonBind;\n'+
      shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        if(skeletonTeeth>0.5){
          vec3 p=vSkeletonBind;
          float x=abs(p.x),a=pow(clamp(x/.09,0.,1.),2.75);
          float lower=1.215+.010*a, upper=1.274+.012*a;
          float z=.203-.66*x;
          float mask=(1.-smoothstep(.093,.103,x))*smoothstep(lower,lower+.004,p.y)*
            (1.-smoothstep(upper-.004,upper,p.y))*smoothstep(z,z+.005,p.z);
          if(skeletonTeeth<1.5)
            mask*=smoothstep(.005,.008,p.x)*(1.-smoothstep(.030,.034,p.x))*
              smoothstep(1.236,1.239,p.y)*(1.-smoothstep(1.266,1.270,p.y));
          float shade=clamp(dot(diffuseColor.rgb,vec3(.2126,.7152,.0722))*2.25,.10,1.12);
          // Gold is intentionally opt-in. The unmodified map remains ivory.
          vec3 polish=skeletonTeeth>2.5?vec3(.69,.88,.97):vec3(.89,.492,.077);
          diffuseColor.rgb=mix(diffuseColor.rgb,polish*shade,mask*.92);
        }`);
  };
  mat.customProgramCacheKey=()=>'authored-skeleton-teeth-v1';
  mat.userData.teeth=teeth;
  return teeth;
}
export async function makeBonePirate(p) {
  const body=p.atlasMeshes[0],source=p.v9&&p.lod==='hi'?await original('v9').catch(()=>original('hi')):await original(p.lod==='lo'?'lo':'hi');
  // Texture fetch/decoding is shared. The skin-changing code disposes per
  // avatar geometry/material, but never its source textures or active rig.
  const mat=source.material.clone();
  if(p.lod==='lo'){mat.normalMap=null;mat.roughnessMap=null;mat.metalnessMap=null;mat.roughness=.78;mat.metalness=0;}
  const g=rebindSkeleton(source,body,p.female), sync=g.syncWardrobe, teeth=teethMaterial(mat);
  if(g.attributes._s9)prestigeFinish(mat,p);
  g.syncWardrobe=p=>{
    sync(p);
    const id=p.items?.teeth?.id;
    teeth.value=id==='tooth_gold'?1:id==='grill_gold'?2:id==='grill_diamond'?3:0;
  };
  const mesh=new T.SkinnedMesh(g,mat);
  mesh.name=g.attributes._s9?'V9 Prestige Skeleton':'Prestige Skeleton (authored Blender skin)';
  mesh.bind(body.skeleton,body.bindMatrix);
  return mesh;
}
