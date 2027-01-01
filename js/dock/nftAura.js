// Cosmetic only. One draw per nearby, verified pirate. Shared static ribbons
// and falloff quads, with the animated skeleton supplying their positions.
import * as THREE from 'three';
import { AURA_COLORS } from '../collectionAuthority.js';
import { PRESTIGE_SILVER } from './prestigeAura.js';
import {milestoneStyle,decodePeerMilestone} from './levelAura.js';
const MAX_TTL=180000, NET=/^[a-z0-9]{6,20}$/, CHEST=1.14;
const ttl=n=>Math.max(0,Math.min(MAX_TTL,Number.isFinite(n)?n:0));

// Each row describes a source in the common bind pose. Male and female
// proportions differ, particularly at the hips, knees and elbows.
// Bone, male offset/radius, female offset/radius, loading pose, ray count.
const SOURCES=[
 ['head', [0,.266,-.053,.264], [0,.254,-.005,.26], [0,1.78,0,.41],48],
 ['head', [0,.445,-.048,.268], [0,.408,-.02,.266], [0,1.98,0,.33],38],
 ['spine',[0,.363,0,.203],     [0,.23,0,.148],      [0,1.26,0,.28],28],
 ['spine',[0,.186,0,.19],      [0,.102,0,.138],     [0,1.03,0,.25],22],
 ['root', [0,.024,0,.181],     [0,-.058,0,.15],     [0,.76,0,.24],20]
];
for(const s of [1,-1]){
 const side=s===1?'L':'R';
 SOURCES.push(
  ['upperarm'+side,[s*.036,-.006,0,.078],[s*.04,-.01,0,.056],[s*.32,1.24,0,.106],12],
  ['forearm'+side, [s*.028,0,0,.066],    [s*.028,0,0,.052], [s*.35,1.02,0,.09],10],
  ['forearm'+side, [s*.127,-.018,-.032,.076],[s*.18,.004,-.045,.065],  [s*.38,.78,0,.095],16],
  ['thigh'+side,   [0,-.094,0,.09],      [s*.016,-.112,.014,.078],[s*.12,.54,0,.12],10],
  ['shin'+side,    [s*.028,-.04,0,.093], [s*.014,-.067,0,.092],[s*.12,.34,0,.105],10],
  ['shin'+side,    [s*.054,-.164,.026,.128], [s*.038,-.25,.006,.128],[s*.12,.11,.04,.13],18]
 );
}

function makeRadianceGeometry(low,withStrands=true){
 const pos=[],strand=[],index=[],steps=low?5:9;
 // Fixed seeds keep the filaments attached through turns and pauses.
 let seed=137;
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
 for(let i=0;i<SOURCES.length;i++){
  let a=pos.length/3;
  for(const x of [-1,1])for(const y of [-1,1]){
   pos.push(x,y,i);strand.push(0,0,-1,i);
  }
  index.push(a,a+2,a+1,a+1,a+2,a+3);
  if(!withStrands)continue;
  const count=Math.round(SOURCES[i][4]*(low ? .5 : 1));
  for(let j=0;j<count;j++){
   const angle=(j+random()*.9+i*.31)*Math.PI*2/count;
   const dx=Math.cos(angle),dy=Math.sin(angle);
   const reach=(.108+.32*random()**2)*(i<5?1:.77);
   const phase=random()*Math.PI*2;
   a=pos.length/3;
   for(let k=0;k<=steps;k++){
    for(const side of [-1,1]){
     pos.push(side,k/steps,i);
     strand.push(dx,dy,reach,phase);
    }
    if(k){index.push(a,a+1,a+2,a+2,a+1,a+3);a+=2;}
   }
  }
 }
 const geo=new THREE.BufferGeometry();
 geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
 geo.setAttribute('strand',new THREE.Float32BufferAttribute(strand,4));
 geo.setIndex(index);
 // Shader positions are world space. Keep a conservative bound around the
 // actor for running, lying down and fully extended swimming strokes.
 geo.boundingSphere=new THREE.Sphere(new THREE.Vector3(),2.4);
 // Never feed packed shader coordinates into a character's bounds.
 geo.boundingBox=new THREE.Box3();
 return geo;
}

function makeGlow(){
 return new THREE.ShaderMaterial({
  uniforms:THREE.UniformsUtils.merge([THREE.UniformsLib.fog,{
   uBack:{value:0},uSource:{value:SOURCES.map(()=>new THREE.Vector4())},
   uTint:{value:new THREE.Color()},uTime:{value:0},uSilver:{value:0},uLevelStyle:{value:0}
  }]),fog:true,
  transparent:true,depthWrite:false,depthTest:true,side:THREE.DoubleSide,
  forceSinglePass:true,blending:THREE.AdditiveBlending,toneMapped:false,
  vertexShader:`
   #include <common>
   #include <logdepthbuf_pars_vertex>
   #include <fog_pars_vertex>
   uniform vec4 uSource[${SOURCES.length}];
   uniform float uTime,uBack,uLevelStyle;
   attribute vec4 strand;
   varying vec2 vUv;
   varying vec3 vGlow;
   void main(){
    vec4 source=uSource[int(position.z)];
    vec4 center=viewMatrix*vec4(source.xyz,1.);
    float r=source.w;
    float z=-center.z;
    if(z<=.38||(strand.z>=0.&&z>=12.)){gl_Position=vec4(2.,2.,2.,1.);return;}
    float pulse=.94+.06*sin(uTime*2.5+position.z*.68);
    // Let light escape to the outside, easing off where limbs overlap.
    vec2 flow=(mat3(viewMatrix)*(source.xyz-uSource[3].xyz)).xy;
    flow/=max(.20,length(flow));
    float phase=strand.w;
    vec2 delta;
    vUv=position.xy;
    if(strand.z<0.){
     float spread=.217+.60*r;
     delta=position.xy*(r+spread);
     vGlow=vec3(-r,phase,pulse*(position.z<1.5?1.24:.79));
    }else{
     float q=position.y;
     vec2 axis=strand.xy;
     vec2 perp=vec2(-axis.y,axis.x);
     float wave=uTime*(1.65+.23*sin(phase)+.18*uLevelStyle)+phase;
     float reach=strand.z*(.88+.12*sin(wave))*(1.+.026*uLevelStyle);
     float sweep=(.125+.009*uLevelStyle)*sin(5.*q-wave)+.057*sin(12.*q-1.55*wave+phase)+.023*sin(q*23.+phase);
     float width=(.008+.002*cos(phase))*(1.-.64*q)+min(.013,z*.00145);
     float outward=.26+.74*smoothstep(-.72,.11,dot(axis,flow));
     delta=axis*(r*.47+q*(reach+.53*r))+perp*(position.x*width+reach*q*sweep);
     vGlow=vec3(phase,q,(.63+.35*sin(wave))*outward*pulse*(1.-smoothstep(4.,12.,z)));
    }
    // Contain the entire effect behind the furthest joint while keeping
    // each source's own projection. A near hand must not light a far leg.
    center.xy+=delta;
    center.xy*=mix(1.,uBack/z,step(.5,-projectionMatrix[2][3]));
    center.z=-uBack;
    vGlow.z*=smoothstep(.38,1.1,z);
    vec4 mvPosition=center;
    gl_Position=projectionMatrix*center;
    #include <logdepthbuf_vertex>
    #include <fog_vertex>
   }`,
  fragmentShader:`
   #include <common>
   #include <logdepthbuf_pars_fragment>
   #include <fog_pars_fragment>
   uniform vec3 uTint;
   uniform float uTime,uSilver;
   varying vec2 vUv;
   varying vec3 vGlow;
   void main(){
    #include <logdepthbuf_fragment>
    float light,heat;
    if(vGlow.x<0.){
     float r=-vGlow.x;
     float eddy=sin(vUv.x*12.+uTime*1.4+vGlow.y)*sin(vUv.y*9.-uTime*1.2);
     float d=length(vUv)*(.99+.087*eddy);
     float falloff=exp2(-6.4*d*d)*(1.-smoothstep(.78,1.,d));
     light=(.35+1.02*r)*falloff*vGlow.z;
     heat=.24*falloff;
    }else{
     float q=vUv.y;
     float x=abs(vUv.x);
     float feather=1.-smoothstep(.0,1.,x);
     float aa=clamp(.86*fwidth(vUv.x),.30,1.);
     float core=(1.-smoothstep(.0,aa,x))*.32/aa;
     float tip=smoothstep(0.,.18,q)*(1.-smoothstep(.36,1.,q));
     float spark=1.-smoothstep(0.,.078,abs(q-fract(.47*uTime+vGlow.x)));
     light=(.23*feather+1.02*core)*tip*vGlow.z*(1.+spark*.76);
     heat=.33+.52*core;
    }
    vec3 fringe=mix(uTint*uTint,vec3(.13,.305,.62),uSilver);
    vec3 color=mix(fringe,uTint,smoothstep(.0,.42,heat));
    color=mix(color,vec3(1.),.72*smoothstep(.45,1.,heat));
    gl_FragColor=vec4(color,light);
    #include <colorspace_fragment>
    #include <fog_fragment>
   }`
 });
}

function newGlow(geometry,material){
 const mesh=new THREE.Mesh(geometry,material);
 mesh.renderOrder=2;
 mesh.raycast=()=>{};
 const sources=material.uniforms.uSource.value;
 let previous,bones;
 // Read matrices at draw time, after the last mixer, swim and deck updates.
 // The walking actor wraps its figure, while the helm uses it directly.
 mesh.onBeforeRender=(_renderer,_scene,camera)=>{
  const actor=mesh.actor;
  const pirate=actor.userData.v4||actor.children.find(hasRig)?.userData.v4;
  const skeleton=pirate?.atlasMeshes?.[0]?.skeleton;
  if(previous!==skeleton){
   previous=skeleton;
   bones=skeleton?Object.fromEntries(skeleton.bones.map(b=>[b.name.replace('.',''),b])):null;
  }
  const eye=camera.matrixWorldInverse.elements;
  let back=.1;
  const hat=pirate?.items?.head?.id;
  for(let i=0;i<SOURCES.length;i++){
   const row=SOURCES[i],bone=bones?.[row[0]],v=sources[i];
   const point=bone?row[pirate.female?2:1]:row[3];
   const m=bone?bone.matrixWorld:actor.matrixWorld;
   const e=m.elements,scale=Math.hypot(e[0],e[1],e[2]);
   const bare=i===1&&bone&&!hat;
   v.set(point[0],point[1]-(bare ? .115 : 0),point[2],1).applyMatrix4(m);
   v.w=point[3]*scale;
   back=Math.max(back,v.w+.055-(eye[2]*v.x+eye[6]*v.y+eye[10]*v.z+eye[14]));
  }
  material.uniforms.uBack.value=back;
 };
 return mesh;
}
function hasRig(child){return !!child.userData.v4;}
function fitGlow(mesh,actor,t,color,silver,style=0){
 mesh.actor=actor;
 const u=mesh.material.uniforms;
 u.uTime.value=t*.001+(actor.id%7);
 u.uTint.value.setHex(color);
 u.uSilver.value=silver?1:0;if(u.uLevelStyle)u.uLevelStyle.value=style;
 mesh.visible=true;
}
// A peripheral first-person glimmer, not an on-screen icon or a gold wash
// over the crosshair. Clip-space vertices work with both eye cameras in XR.
function viewGlow(scene){
 const geometry=new THREE.PlaneGeometry(2,2);
 const material=new THREE.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
  uniforms:{uTint:{value:new THREE.Color(AURA_COLORS.gold.rgb)},uPhase:{value:0},uStrength:{value:1}},
  vertexShader:`varying vec2 vAuraUV;
    void main(){vAuraUV=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`uniform vec3 uTint;uniform float uPhase,uStrength;varying vec2 vAuraUV;
    void main(){
      float side=smoothstep(.35,.5,abs(vAuraUV.x-.5));
      float low=1.-smoothstep(.06,.51,vAuraUV.y);
      float veil=side*low*(.22+.028*sin(uPhase))*uStrength;
      gl_FragColor=vec4(uTint,veil);
      #include <colorspace_fragment>
    }`
 });
 const m=new THREE.Mesh(geometry,material);m.name='personal-nft-aura-periphery';m.renderOrder=950;
 m.frustumCulled=false;m.visible=false;scene.add(m);return m;
}
export function createNftAura({low=false,local,peers,net,wallet,room,enabled,showSelf=()=>true,selfColor=()=> 'gold',
 signedProof=()=> 'checking',ownerPreview=()=>false,ownerPreviewColor=()=> 'gold',linkedOwnerPreview=()=>false,prestigeSelf=()=>false,levelSelf=()=>null,acceptProof=null,verifySelf=null,scene=null,call,now=()=>performance.now(),makeMaterial=makeGlow}){
 let key='', selfOn=true, ownUntil=0, remote=new Map(),remotePrestige=new Map(),remoteLevel=new Map(), pending=false,next=-Infinity,asked=[],epoch=0,geometry,haloGeometry,ornaments=new Map();
 let localGlow=null,screen=null,active=false,proofWallet='',proofNext=0,proofPending=false;
 const origin=new THREE.Vector3(),far2=(low?24:42)**2;
 const eye=new THREE.Vector3(),chest=new THREE.Vector3(),actorOrigin=new THREE.Vector3();
 function hideSelf(){if(localGlow)localGlow.visible=false;if(screen)screen.visible=false;}
 function createGlow(){
  geometry??=makeRadianceGeometry(low);
  const mat=makeMaterial(low);
  if(!mat?.uniforms?.uSource){mat?.dispose();return null;}
  return newGlow(geometry,mat);
 }
 // At this depth even the closest joint in the conservative actor bound
 // has zero ray alpha. Swap to a shared falloff-only mesh without adding
 // a draw, changing shaders or introducing an observable LOD threshold.
 function chooseGeometry(mesh,obj,camera){
  obj.getWorldPosition(actorOrigin);
  camera.updateWorldMatrix(true,false);
  actorOrigin.applyMatrix4(camera.matrixWorldInverse);
  const e=obj.matrixWorld.elements;
  const scale=Math.max(Math.hypot(e[0],e[1],e[2]),Math.hypot(e[4],e[5],e[6]),Math.hypot(e[8],e[9],e[10]));
  if(-actorOrigin.z>12+2.4*scale){
   haloGeometry??=makeRadianceGeometry(low,false);
   mesh.geometry=haloGeometry;
  }else mesh.geometry=geometry;
 }
 const hide=()=>{hideSelf();for(const s of ornaments.values())s.visible=false;};
 function closeTo(obj,camera){
  return !!obj?.visible&&!!camera&&camera.getWorldPosition(eye).distanceToSquared(obj.getWorldPosition(origin))<=far2;
 }
 function removeGlow(s){s.removeFromParent();s.actor=null;s.material.dispose();}
 function paint(obj,allowed,camera,t,silver=false,level=null){
  let s=ornaments.get(obj);
  if(!allowed||!closeTo(obj,camera)){if(s)s.visible=false;return;}
  if(!s){
   s=createGlow();if(!s)return;s.position.y=CHEST;
   obj.add(s);ornaments.set(obj,s);
  }
  s.name=level?'verified-level-aura':silver?'verified-prestige-silver-aura':'verified-pirate-nft-aura';
  chooseGeometry(s,obj,camera);fitGlow(s,obj,t,level?level.rgb:silver?PRESTIGE_SILVER:AURA_COLORS.gold.rgb,silver,level?.style||0);
 }
 function reset(k){key=k;ownUntil=0;remote.clear();remotePrestige.clear();remoteLevel.clear();asked=[];next=-Infinity;epoch++;hide();}
 function verified(w,t){const p=signedProof(w,t);return !!w&&(p==='held'||p!=='none'&&ownUntil>t);}
 function presentSelf(camera,first=false,t=now(),suppress=false){
  hideSelf();
  if(suppress||!scene||!active||!enabled())return;
  const w=wallet(), walletVerified=verified(w,t);
  const preview=ownerPreview()===true&&(!w||linkedOwnerPreview()===true&&!walletVerified);
  // An already selected NFT aura wins if both rewards are present. Otherwise
  // Prestige 1+ gains distinct, account-proven cool silver, with no perk changes.
  const selected=showSelf()?levelSelf():null,earned=milestoneStyle(selected?.milestone);
  // Explicit milestone selection overrides the ordinary NFT/legacy default;
  // an unsaved private owner preview is still private and takes precedence.
  const level=earned&&!preview&&(selected.explicit||!walletVerified&&prestigeSelf()!==true)?earned:null;
  const nft=!level&&(preview||(showSelf()&&walletVerified)),silver=!level&&!nft&&showSelf()&&prestigeSelf()===true;
  if(!nft&&!silver&&!level)return;
  const o=local();
  if(!o?.visible||!camera)return;
  const colorKey=preview?ownerPreviewColor():selfColor();
  const color=level?level.rgb:silver?PRESTIGE_SILVER:(Object.prototype.hasOwnProperty.call(AURA_COLORS,colorKey)?AURA_COLORS[colorKey]:AURA_COLORS.gold).rgb;
  if(first){
   screen??=viewGlow(scene);
   screen.material.uniforms.uTint.value.setHex(color);screen.material.uniforms.uPhase.value=t*.003;screen.material.uniforms.uStrength.value=preview?.5:1;
   screen.visible=true;return;
  }
  // An obstructed 3P lens can be inside the body even when
  // another system has to mask the avatar for one frame. Hide only the
  // local draw at that distance; signed aura state and peers remain intact.
  if(o.userData.captain){o.getWorldPosition(chest);chest.y+=CHEST;}
  else o.localToWorld(chest.set(0,CHEST,0));
  if(camera.getWorldPosition(eye).distanceToSquared(chest)<1.25**2)return;
  if(!localGlow){localGlow=createGlow();if(!localGlow)return;scene.add(localGlow);}
  localGlow.name=level?'local-verified-level-aura':silver?'local-verified-prestige-silver-aura':preview?'local-owner-aura-preview':'local-verified-pirate-aura';
  localGlow.position.copy(chest);
  chooseGeometry(localGlow,o,camera);fitGlow(localGlow,o,t,color,silver,level?.style||0);
 }
 function tick(on,camera,t=now()){
  const id=net(),w=wallet(),region=room();
  active=!!on&&enabled();
  if(!active){if(key)reset('');hideSelf();return;}
  if(w!==proofWallet){proofWallet=w;proofNext=0;ownUntil=0;hideSelf();}
  if(w&&verifySelf&&signedProof(w,t)==='checking'&&!proofPending&&t>=proofNext){
    proofPending=true;proofNext=t+25000;
    Promise.resolve().then(verifySelf).catch(()=>{}).finally(()=>{proofPending=false;});
  }
  // Local appearance can use signed wallet proof before the Harbor presence
  // record is live. Peers still use only server-marked same-copy IDs.
  const canPoll=NET.test(id||'')&&!!region;
  const k=(id||'')+'|'+(region||'')+'|'+(w||'');
  if(k!==key)reset(k);
  const selfVisible=showSelf()!==false;
  if(selfVisible!==selfOn){selfOn=selfVisible;ownUntil=0;next=-Infinity;}
  const live=peers(),localObj=local(),current=new Set(!scene&&localObj?[localObj]:[]);
  for(const [pid,p] of live){
   const obj=p?.pirate?.object;if(!obj||obj===localObj)continue;current.add(obj);
   const nft=(remote.get(pid)||0)>t,silver=!nft&&(remotePrestige.get(pid)||0)>t;
   const seen=remoteLevel.get(pid),level=seen?.until>t&&(seen.explicit||!nft&&!silver)?milestoneStyle(seen.milestone):null;
   paint(obj,!!level||nft||silver,camera,t,!level&&silver,level);
  }
  if(!scene&&localObj){
   const nft=selfVisible&&verified(w,t),silver=!nft&&selfVisible&&prestigeSelf()===true,selected=selfVisible?levelSelf():null;
   const level=selected&&(selected.explicit||!nft&&!silver)?milestoneStyle(selected.milestone):null;
   paint(localObj,!!level||nft||silver,camera,t,!level&&silver,level);
  }
  for(const [obj,s] of ornaments)if(!current.has(obj)){removeGlow(s);ornaments.delete(obj);}
  if(!canPoll||pending||next>t)return;
  const list=[];
  for(const [pid,p] of live){
   if(closeTo(p?.pirate?.object,camera)&&NET.test(pid)&&pid!==id)list.push(pid);
   if(list.length>=8)break;
  }
  if(!w&&!list.length&&!asked.length&&next!==-Infinity){next=t+30000;return;}
  asked=list;pending=true;next=t+30000;const e=epoch;
  return Promise.resolve().then(()=>call('nft_aura',{net_id:id,peers:list,...(selfVisible?{}:{showSelf:false})})).then(r=>{
   if(e!==epoch||!enabled()||wallet()!==w||room()!==region||net()!==id)return;
   if(!r?.ok){if(r?.status!==429&&selfVisible===(showSelf()!==false))next=now()+22000;return;}
   const when=now();
   if(selfVisible===(showSelf()!==false)){
    ownUntil=selfVisible&&r.holder===true&&w?when+ttl(r.selfTtl):0;
    const state=signedProof(w,when);
    if(ownUntil>when&&state!=='none'&&state!=='held')acceptProof?.(w,{nftChecked:true,nftHolder:true},when,ownUntil-when);
   }
   remote=new Map(list.map(pid=>[pid,when+ttl(r.peers?.[pid])]));
   remotePrestige=new Map(list.map(pid=>[pid,when+ttl(r.prestigePeers?.[pid])]));
   remoteLevel=new Map();for(const pid of list){const v=decodePeerMilestone(r.levelAuraPeers?.[pid]);if(v)remoteLevel.set(pid,{...v,until:when+v.ttl});}
  },()=>{}).finally(()=>{pending=false;});
 }
 function clear(){
  active=false;reset('');
  for(const s of ornaments.values())removeGlow(s);
  ornaments.clear();if(localGlow)removeGlow(localGlow);localGlow=null;
  screen?.removeFromParent();screen?.geometry.dispose();screen?.material.dispose();screen=null;
  geometry?.dispose();geometry=null;haloGeometry?.dispose();haloGeometry=null;
 }
 function recheck(){ownUntil=0;remotePrestige.clear();remoteLevel.clear();next=-Infinity;proofNext=0;epoch++;hideSelf();}
 return {tick,presentSelf,clear,recheck};
}
