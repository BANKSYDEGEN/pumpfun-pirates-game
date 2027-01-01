// The outpost keeper shares the player rig and outfit loaders. Only instantiate
// the skinned body when approaching camp, irrespective of the jungle's large rect.
import * as THREE from 'three';

const LOOK = Object.freeze({
  body: 0, skinColor: 4, eyeColor: 3, hairColor: 8, hat: 'tricorn',
  beard: 'beard_forked', outfit: 'coat', pants: 'classic_pants', boots: 'boots_classic',
});
const uniform = { cloth: '#275746', trim: '#d6ae69' };
const sage = new THREE.Color(0xa2af91);
const rest = Math.atan2(.8, -1.2);
const delta = (a,b) => Math.atan2(Math.sin(a-b), Math.cos(a-b));
const smooth = THREE.MathUtils.smoothstep;
const speaking = u => smooth(u,0,.27)*(1-smooth(u,2.55,3.1));

function animateCaptain(p, pose, state, id) {
  // Same bind-space helpers and post-mixer layering as player emotes. Never
  // write into a cached animation clip or fight the global pirate mixer.
  const sk = pose.rig(p);
  if (!sk) return;
  const {B,R,dir} = sk, keys = ['upperarm.R','forearm.R','spine','head'];
  const targets = Object.fromEntries(keys.map(k => [k,new THREE.Quaternion()]));
  p.addPost(id, () => {
    const {t,look} = state, u=t-state.start, w=speaking(u);
    const beat = Math.sin(t*1.23);
    const sweep = smooth(u,.32,1.18)*(1-smooth(u,1.85,2.58));
    pose.eul(targets,R,'head',.024*beat+w*(.045+.08*Math.sin(6*u)),look+.034*Math.sin(t*.76),-.025*beat);
    B.head.quaternion.slerp(targets.head,.88);
    if (w<=0) return;
    pose.eul(targets,R,'spine',.065-.08*sweep,-.13*sweep,.02*beat);
    pose.arm(targets,R,dir,'R',.54+.31*sweep,-.78+.85*sweep+.06*Math.sin(7*u),.48+.25*sweep,.86-.65*sweep);
    for (let i=0;i<3;i++) B[keys[i]].quaternion.slerp(targets[keys[i]],w);
  },1);
}

function ageBeard(p) {
  // The rig and beard use the game's grey swatch. Tint the two keyed
  // tones on this instance only, leaving highlights in the braids.
  if (p._v7Tint?.v7Hair) p._v7Tint.v7Hair.value.copy(sage);
  p.items.beard.obj.traverse(o => {
    const g = o.geometry, c = g?.attributes.color;
    if (!c) return;
    const color=c.clone(), v=new THREE.Color();
    for (let i=0;i<c.count;i++) {
      v.fromBufferAttribute(c,i);
      const light=.21*v.r+.72*v.g+.07*v.b;
      if (Math.max(v.r,v.g,v.b)-Math.min(v.r,v.g,v.b)<.035 && light<.65) {
        v.copy(sage).multiplyScalar(light/.255);
        color.setXYZ(i,v.r,v.g,v.b);
      }
    }
    g.setAttribute('color',color);
  });
}

// Solve the two arm segments in the shoulder's parent frame after the
// idle mixer runs. The hammer follows the hand even during the recoil.
export function smithPose(p,pose,state){
  const rig=pose.rig(p);
  if(!rig)return;
  const {B,R,dir}=rig, actor=p.root.parent;
  const hammer=new THREE.Group(),grip=new THREE.Vector3();
  const fit=(g,c,y,z)=>{
    const mesh=new THREE.Mesh(g,new THREE.MeshStandardMaterial({
      color:c,roughness:.61,emissive:c,emissiveIntensity:.21
    }));
    mesh.position.set(0,y,z);hammer.add(mesh);return mesh;
  };
  fit(new THREE.CylinderGeometry(.029,.041,.553,9).rotateX(Math.PI/2),0x95501c,0,.144);
  const profile=[[.065,-.097],[.073,-.092],[.065,-.058],[.081,-.039],
    [.081,.038],[.061,.058],[.049,.102],[.035,.122],[0,.122]];
  fit(new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),8),0x444849,0,.379);
  const face=fit(new THREE.CylinderGeometry(.073,.068,.028,8),0xa5a096,-.105,.379);
  hammer.name='smith_hammer';actor.add(hammer);
  // A heavy hide apron curves around the belt and flares out over the knees.
  const vertices=[],colors=[],idx=[],leather=new THREE.BufferGeometry();
  for(const [y,w,z,tint] of [[.417,.23,.277,0x492213],[.435,.235,.277,0x98562a],
    [.567,.239,.269,0x723d20],[.661,.245,.284,0x8e5228],[.674,.25,.287,0x3d2014],
    [.745,.246,.287,0x472219],[.757,.237,.276,0x9b5d35],[1.127,.162,.225,0x64341d]]){
    const row=vertices.length/3;
    for(let i=0;i<=10;i++){
      const u=(i-5)*.2;
      vertices.push(u*w,y+.009*Math.cos(6*u),z-u*u*.08+.006*Math.sin(9*u));
      colors.push(...new THREE.Color(tint).multiplyScalar(.91+.16*Math.cos(i*2.73)).toArray());
      const j=row+i;
      if(row&&i)idx.push(j-12,j-11,j,j-12,j,j-1);
    }
  }
  leather.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  leather.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  leather.setIndex(idx);leather.computeVertexNormals();
  const apron=new THREE.Mesh(leather,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,emissive:0x361b0d}));
  actor.add(apron);
  // One short, deterministic fan of incandescent scale at each blow.
  const shards=new THREE.BufferGeometry(),lines=new THREE.BufferAttribute(new Float32Array(9*6),3);
  lines.setUsage(THREE.DynamicDrawUsage);shards.setAttribute('position',lines);
  const scale=new THREE.LineSegments(shards,new THREE.LineBasicMaterial({
    color:0xffb239,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,toneMapped:false
  }));
  scale.name='hammer_scale';scale.frustumCulled=false;scale.visible=false;actor.add(scale);
  state.releaseTools=()=>{
    apron.removeFromParent();leather.dispose();apron.material.dispose();
    scale.removeFromParent();shards.dispose();scale.material.dispose();
    hammer.removeFromParent();
    for(const m of hammer.children){m.geometry.dispose();m.material.dispose();}
  };
  const v=new THREE.Vector3(),aim=new THREE.Vector3(),elbow=new THREE.Vector3();
  const local=new THREE.Vector3(),q=new THREE.Quaternion();
  const S={spine:new THREE.Quaternion(),head:new THREE.Quaternion()};
  const palm=.135;
  function reachTo(side,sign,x,y,z){
    const u='upperarm.'+side,l='forearm.'+side;
    const upper=B[u],lower=B[l],length=lower.position.length();
    aim.set(x,y,z);
    upper.parent.worldToLocal(actor.localToWorld(aim));
    aim.sub(upper.position);
    const reach=THREE.MathUtils.clamp(aim.length(),Math.abs(length-palm)+.0001,length+palm-.0001);
    aim.normalize();
    const along=(length*length+reach*reach-palm*palm)/(2*reach);
    elbow.set(sign*.65,-1,-.6);
    elbow.addScaledVector(aim,-elbow.dot(aim)).normalize().multiplyScalar(Math.sqrt(Math.max(0,length*length-along*along)));
    elbow.addScaledVector(aim,along);
    q.setFromUnitVectors(dir[side],v.copy(elbow).normalize());
    upper.quaternion.copy(q).multiply(R[u]);
    local.copy(aim).multiplyScalar(reach).sub(elbow).normalize().applyQuaternion(q.copy(upper.quaternion).invert());
    q.setFromUnitVectors(v.set(sign,0,0).applyQuaternion(R[l]),local);
    lower.quaternion.copy(q).multiply(R[l]);
    lower.localToWorld(grip.set(sign*palm,0,0));actor.worldToLocal(grip);
  }
  p.addPost('anvil',()=>{
    const phase=state.t%2.8, beat=phase%1.4;
    const up=smooth(beat,.095,.819)*(1-smooth(beat,.852,1.115));
    const bounce=.168*smooth(beat,1.115,1.16)*(1-smooth(beat,1.16,1.318));
    const lift=up*(phase<1.4?.95:.78)+bounce;
    pose.eul(S,R,'spine',.104-.1*lift,.027-.082*lift,-.016*lift);
    pose.eul(S,R,'head',.24-.036*lift,-.165,0);
    for(const k in S)B[k].quaternion.copy(S[k]);
    reachTo('L',1,.306,1.066,.319);
    reachTo('R',-1,-.23-.16*lift,1.176+.225*lift,.349-.102*lift);
    hammer.position.copy(grip);
    const target=Math.asin(THREE.MathUtils.clamp((grip.y-1.175)/.379,-.72,.72));
    hammer.rotation.set(target*(1-lift)-.915*lift,-.137*lift,.037*lift);
    const age=beat-1.115;
    // Share a short reflected pulse with the apron and hammer cheeks.
    const flash=1-smooth(Math.abs(age),0,.102);
    apron.material.emissive.setRGB(.039+flash*.071,.012+flash*.019,.004);
    face.material.emissiveIntensity=.24+.49*flash;
    scale.visible=age>=-.00001 && age<.218;
    face.material.emissive.setRGB(.09,.045,.012)
      .multiplyScalar(1+23*(1-smooth(Math.abs(age),0,.093)));
    if(scale.visible){
      scale.material.opacity=1-smooth(age,.064,.238);
      for(let i=0;i<9;i++){
        const a=i*2.399+(phase>1.4?.739:0),speed=1.26+1.24*Math.abs(Math.sin(a*3.7));
        for(let j=0;j<2;j++){
          const t=Math.max(.001,age+.023-.032*j);
          lines.setXYZ(2*i+j,-.23+Math.cos(a)*speed*t,
            1.061+t*(.89+1.06*Math.abs(Math.cos(a*1.6))-4.74*t),.728+Math.sin(a)*speed*t);
        }
      }
      lines.needsUpdate=true;
    }
  },2);
}

// Warm the smith's private body material without changing any shared gear.
function forgeFill(mat){
  const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'-forge-fill';
  mat.onBeforeCompile=function(shader,renderer){
    compile.call(this,shader,renderer);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',
      'outgoingLight+=diffuseColor.rgb*vec3(.41,.258,.135);\n#include <opaque_fragment>');
  };
}
export function createMossbeard(context,MB){return createKeeper(context,MB);}
export function createKeeper({H,low},MB,uniformSpec=null) {
  const heading=uniformSpec?.yaw??rest, gear=uniformSpec?.gear??LOOK;
  // The lookout can have the V8 body's own face without a detachable beard.
  // Keep demanding every authored outfit piece before hiding the dressed proxy.
  const required=['outfit','base','boots'];
  if(gear.hat&&gear.hat!=='none')required.push('head');
  if(gear.beard&&gear.beard!=='none')required.push('beard');
  const near = new THREE.Group(), proxy = lookout(uniformSpec);
  near.name=uniformSpec?.id||'mossbeard_keeper';
  near.userData.live=near.userData.noMerge=true;
  if(uniformSpec?.name)near.userData.npc={id:uniformSpec.id,name:uniformSpec.name,role:uniformSpec.role};
  near.position.set(MB.x,H(MB.x,MB.z),MB.z);
  near.rotation.y=heading;
  near.add(proxy.root);
  const state={t:0,look:0,start:-10};
  const fullDistance = low ? 22 : 36;
  let disposed=false, started=false, ready=false, figure=null, waiting=false;
  let target=null, dt=0, last, unequip, attempts=0, retryAt=Infinity;
  function releaseFigure() {
    if (!figure) return;
    state.releaseTools?.();state.releaseTools=null;
    const p=figure.userData.v4;
    if (p && !waiting) for (const slot of Object.keys(p.items||{})) unequip?.(p,slot);
    figure.userData.dispose?.(); // unregister from tickPirates
    figure.removeFromParent();
    // Skeleton textures and garment buffers belong to this figure. Atlases
    // and the loader's source body remain shared with the crew.
    if (p && !waiting) {
      const seen=new Set();
      p.root.traverse(o => {
        for (const item of [o.skeleton,...[o.material].flat()]) {
          if (item && !seen.has(item)) { seen.add(item);item.dispose?.(); }
        }
        if (o.isMesh && !o.userData.v7) o.geometry.dispose();
      });
    }
    figure=null;ready=false;
  }
  async function load(compact=low) {
    started=true;
    const ticket=++attempts;
    // A failed GLB request can end without onReady. Allow one lean-rig
    // retry on a later near tick, even when the original request went silent.
    retryAt=uniformSpec&&ticket===1?state.t+24:Infinity;
    try {
      const [{pirateFigure},pose,items]=await Promise.all([import('../../pirates.js'),import('../../onfoot/swimPose.js'),import('../../pirateItems.js')]);
      if (disposed||ticket!==attempts) return;
      unequip=items.unequip;
      figure=pirateFigure({ worldLitWardrobe:true, low:compact, v8Display:true,ultraNear:false, height:1.84, female:false, clip:'idle', gear, gearColors:uniformSpec?.colors??uniform,
        onReady(p,dressed) {
          waiting=true;
          Promise.resolve(dressed).then(() => {
            waiting=false;
            if (disposed) return;
            // Keep the dressed proxy during partial downloads, never show a
            // bare character or a T-pose if any essential asset failed.
            if (!required.every(k=>p.items?.[k]?.obj)) {
              releaseFigure(); return;
            }
            if(!uniformSpec)ageBeard(p);
            if(uniformSpec?.smith){
              const body=new Set();
              p.root.traverse(o=>{if(o.material?.name==='v7body')body.add(o.material);});
              body.forEach(forgeFill);
            }
            if(uniformSpec?.smith)smithPose(p,pose,state);
            else animateCaptain(p,pose,state,uniformSpec?.id??'mossbeard');
            p.root.traverse(o=>{if(o.isMesh){o.castShadow=!low;o.receiveShadow=!low;}});
            p.mixer.update(.01);
            if (state.t-state.start<3) p.talk(3-(state.t-state.start));
            ready=true;retryAt=Infinity;
          }).catch(()=>{ waiting=false;releaseFigure(); });
        }
      });
      if(uniformSpec?.id)figure.name=uniformSpec.id+'_pirate';
      figure.visible=false;
      near.add(figure);
    } catch { /* the dressed lookout remains available offline */ }
  }
  return { near,
    get actor(){return ready?figure?.userData.v4:null;},
    face(x,z) {
      const dx=x-MB.x, dz=z-MB.z, d2=dx*dx+dz*dz;
      target=d2<100 && d2>.09 ? Math.atan2(dx,dz) : null;
    },
    talk(t) { state.start=Number.isFinite(t)?t:state.t;figure?.userData.v4?.talk(3.05); },
    tick(t,cam) {
      if (disposed) return;
      const d=cam?Math.hypot(cam.x-MB.x,cam.z-MB.z):0;
      state.t=t; dt=last==null?.05:Math.max(0,Math.min(.1,t-last));last=t;
      near.visible=d<(low?66:98);
      if (!near.visible) return;
      if (d<fullDistance+8 && !started && typeof document!=='undefined') load();
      if(d<fullDistance+8&&started&&!ready&&!waiting&&t>=retryAt){
        releaseFigure();load(true);
      }
      const show=ready && d<fullDistance+(figure?.visible?4:0);
      if (figure) figure.visible=show;
      proxy.root.visible=!show;
      const a=target??heading;
      const turn=delta(a,near.rotation.y);
      near.rotation.y+=THREE.MathUtils.clamp(turn*(1-Math.exp(-dt*5.6)),-dt*3,dt*3);
      state.look=THREE.MathUtils.clamp(delta(a,near.rotation.y),-.54,.54);
      if (!show) proxy.pose(t,state.look,speaking(t-state.start));
    },
    onDispose() { if (disposed) return; disposed=true; releaseFigure();proxy.dispose(); }
  };
}

// Low-cost silhouette for the middle distance, also available when the
// network is down. Bake the jacket, plumed tricorn and braids into three
// indexed parts, so even the substitute can turn, nod and hail the player.
function lookout(spec) {
  const root=new THREE.Group(), mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.87,side:THREE.DoubleSide});
  if(spec?.smith)forgeFill(mat);
  root.name=spec?.id?spec.id+'_lookout':'mossbeard_lookout';
  const coat=spec?.coat??0x265342, leather=0x402e25, felt=0x20252c, brass=0xe0ac56, skin=0xce8e64, hair=spec?.hair??0x97a88b, shadow=spec?.shadow??0x637064;
  const c=new THREE.Color(), P=[], C=[], I=[];
  function shape(rgb,x,y,z,rx,ry,rz,roll=0,n=9,hat=false) {
    const base=P.length/3, co=Math.cos(roll), si=Math.sin(roll);
    c.set(rgb);
    for(let j=0;j<=4;j++) for(let i=0;i<n;i++){
      const a=i/n*Math.PI*2, b=j*Math.PI/4, f=hat?Math.cos(3*a):0;
      const r=Math.sin(b)*(1+.21*f), u=rx*r*Math.sin(a), v=ry*Math.cos(b)+.115*Math.max(0,-f)*r;
      P.push(x+co*u-si*v,y+si*u+co*v,z+rz*r*Math.cos(a));C.push(c.r,c.g,c.b);
      if(j<4){const a0=base+j*n+i,a1=base+j*n+(i+1)%n;I.push(a0,a0+n,a1,a1,a0+n,a1+n);}
    }
  }
  function part(name,x,y,z) {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));
    g.setIndex(I);g.computeVertexNormals();
    P.length=C.length=I.length=0;
    const o=new THREE.Mesh(g,mat);o.name=name;o.position.set(x,y,z);root.add(o);return o;
  }
  for(const side of [-1,1]){
    const x=.145*side;
    shape(0x443e34,x,.46,0,.119,.3,.139);
    shape(leather,x,.216,0,.128,.2,.135);
    shape(0x302624,x,.076,.06,.126,.082,.208);
    shape(0x4d3b2c,x,.345,0,.146,.049,.149);
  }
  shape(coat,0,.84,0,.37,.4,.247);
  shape(0xe8d6ad,0,1.02,.193,.132,.188,.05);
  shape(leather,0,.805,0,.38,.077,.265);
  shape(brass,0,.809,.258,.065,.049,.019);
  for(const s of [-1,1]){
    shape(brass,.137*s,.999,.215,.026,.203,.029,-s*.31);
    shape(coat,.313*s,1.076,0,.148,.132,.163);
    shape(brass,.33*s,1.148,0,.14,.046,.173);
  }
  shape(coat,.398,.9,0,.103,.234,.128,.28);
  shape(brass,.439,.75,0,.107,.038,.125);
  shape(skin,.446,.65,.066,.092,.112,.094);
  part('coat',0,0,0);
  shape(coat,-.05,-.158,0,.107,.242,.126,-.23);
  shape(brass,-.081,-.334,0,.116,.042,.128);
  shape(skin,-.09,-.43,.067,.093,.11,.091);
  const arm=part('sea_coat_sleeve',-.351,1.085,0);
  shape(shadow,0,.051,-.097,.385,.357,.328,0,12);
  shape(skin,0,.036,.009,.352,.34,.329,0,14);
  for(const s of [-1,1]){
    shape(skin,s*.332,.002,.012,.078,.109,.069);
    shape(brass,s*.362,-.1,.039,.031,.054,.035);
    shape(0xffead8,s*.141,.062,.297,.079,.068,.026);
    shape(0x263229,s*.136,.06,.319,.046,.061,.019);
    shape(0xf7f4ef,s*.136+.016,.083,.336,.012,.013,.009);
    shape(0x52544b,s*.145,.154,.28,.11,.022,.028,s*.12);
    shape(shadow,s*.201,-.157,.163,.139,.166,.131,-s*.2);
    shape(hair,s*.097,-.236,.284,.105,.189,.088,s*.1);
    shape(brass,s*.104,-.361,.284,.076,.027,.074);
    shape(shadow,s*.091,-.075,.318,.12,.056,.056,-s*.18);
  }
  shape(skin,0,-.011,.329,.053,.045,.045);
  shape(0x94372c,0,.205,.002,.39,.091,.373);
  if(!spec?.smith){
  shape(felt,0,.36,-.013,.364,.222,.321);
  shape(felt,0,.262,.003,.504,.07,.435,0,24,true);
  shape(brass,0,.294,.003,.507,.049,.437,0,24,true);
  shape(felt,0,.31,.003,.498,.055,.426,0,24,true);
  shape(brass,0,.375,.305,.078,.083,.025);
  shape(0xb85936,.352,.496,-.057,.06,.216,.045,-.55);
  }
  const head=part('plumed_tricorn',0,1.476,0);
  return {root,pose(t,look,w){head.rotation.set(.025*Math.sin(2*t)+.085*w*Math.sin(6*t),look,.02*Math.sin(1.3*t));arm.rotation.x=-.14-w*(1.14+.18*Math.sin(5*t));},
    dispose(){for(const o of root.children)o.geometry.dispose();mat.dispose();root.removeFromParent();}};
}
