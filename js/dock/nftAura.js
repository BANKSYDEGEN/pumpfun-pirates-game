// Purely cosmetic. No network-declared ownership, no lights/shadows/postprocessing.
// One shared sprite texture and at most one extra draw per verified nearby pirate.
import * as THREE from 'three';
import { AURA_COLORS } from '../collectionAuthority.js';
import { PRESTIGE_SILVER } from './prestigeAura.js';
const MAX_TTL=180000, NET=/^[a-z0-9]{6,20}$/, CHEST=1.14;
const ttl=n=>Math.max(0,Math.min(MAX_TTL,Number.isFinite(n)?n:0));
function makeGlow(low){
 const c=document.createElement('canvas'), n=c.width=c.height=low?64:128;
 const a=c.getContext('2d');
 if(!a)return null;
 a.scale(n/128,n/128);
 // Two soft vertical washes, not an orbital band. Keep the middle
 // near-transparent so the pirate's face and outfit sit in front.
 function plume(x,y,sx,sy,peak){
  a.save();a.translate(x,y);a.scale(sx,sy);
  const g=a.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,`rgba(255,255,255,${peak})`);
  g.addColorStop(.44,`rgba(255,255,255,${peak*.48})`);
  g.addColorStop(1,'rgba(255,255,255,0)');
  a.fillStyle=g;a.fillRect(-1,-1,2,2);a.restore();
 }
 for(const [x,y,sx,sy,peak] of [[43,73,22,40,.25],[85,73,22,40,.25],[48,53,19,28,.18],[80,53,19,28,.18],[64,51,25,24,.09]])plume(x,y,sx,sy,peak);
 // Fixed short flecks have a gentle flame-like direction. Their only
 // animation is the existing sub-pixel breathing of the shared sprite.
 for(const [x,y,r,v] of [[37,91,1.15,.52],[43,75,1.1,.60],[39,66,.85,.48],[47,55,1.2,.58],[49,48,.8,.46],[89,93,1.15,.56],[92,77,1.1,.52],[86,69,1.1,.60],[85,56,.8,.45],[78,45,1.15,.51],[54,37,.7,.32]]){
  plume(x,y,r*2.2,r*4,v*.57);
  plume(x,y,r*.75,r*2.1,v);
 }
 const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
 return new THREE.SpriteMaterial({color:AURA_COLORS.gold.rgb,map,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.9,toneMapped:false});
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
 signedProof=()=> 'checking',ownerPreview=()=>false,prestigeSelf=()=>false,acceptProof=null,verifySelf=null,scene=null,call,now=()=>performance.now(),makeMaterial=makeGlow}){
 let key='', selfOn=true, ownUntil=0, remote=new Map(),remotePrestige=new Map(), pending=false,next=-Infinity,asked=[],epoch=0,material,ornaments=new Map();
 let localSprite=null,localMat=null,ownerMat=null,screen=null,active=false,proofWallet='',proofNext=0,proofPending=false;
 const origin=new THREE.Vector3(),far2=(low?24:42)**2;
 const axis=new THREE.Vector3(),view=new THREE.Quaternion(),eye=new THREE.Vector3(),chest=new THREE.Vector3();
 function hideSelf(){if(localSprite)localSprite.visible=false;if(screen)screen.visible=false;}
 const hide=()=>{hideSelf();for(const s of ornaments.values())s.visible=false;};
 function closeTo(obj,camera){
  return !!obj?.visible&&!!camera&&camera.position.distanceToSquared(obj.getWorldPosition(origin))<=far2;
 }
 function fitGlow(s,obj,camera,t){
  // The local sprite lives in the scene. Peers inherit their chest offset
  // from the pirate directly, and closeTo has refreshed their world matrix.
  if(s===localSprite){
   if(obj.userData.captain){
    obj.getWorldPosition(s.position);s.position.y+=CHEST;
   }else obj.localToWorld(s.position.set(0,CHEST,0));
  }
  axis.setFromMatrixColumn(obj.matrixWorld,1).normalize();
  if(obj.userData.captain)axis.set(0,1,0); // keep the helm's world-height offset
  const pulse=1+.022*Math.sin(t*.0028+(obj.id%7));
  let angle=0,height=2.25,width=1.91;
  if(axis.y<.9999){
   // A sprite faces the camera even when its parent pitches forward. Align
   // its plumes with the visible body and shorten them when viewed end-on.
   axis.applyQuaternion(camera.getWorldQuaternion(view).invert());
   const span=Math.hypot(axis.x,axis.y);
   angle=span>.001?Math.atan2(-axis.x,axis.y):0;
   height=1.25+span;
   width+=.4*(1-span); // keep the edges visible around the scuba tank
  }
  s.material.rotation=angle;
  s.scale.set(width*pulse,height*pulse,1);
 }
 function removeGlow(s){s.removeFromParent();s.material.dispose();}
 function paint(obj,allowed,camera,t,silver=false){
  let s=ornaments.get(obj);
  if(!allowed||!closeTo(obj,camera)){if(s)s.visible=false;return;}
  if(!s){
   material??=makeMaterial(low);if(!material)return;
   // Rotation belongs to the material. Swimmers can face different ways.
   s=new THREE.Sprite(material.clone());s.name='verified-pirate-nft-aura';s.position.y=CHEST;s.renderOrder=2;
   obj.add(s);ornaments.set(obj,s);
  }
  s.name=silver?'verified-prestige-silver-aura':'verified-pirate-nft-aura';s.material.color.setHex(silver?PRESTIGE_SILVER:AURA_COLORS.gold.rgb);fitGlow(s,obj,camera,t);s.visible=true;
 }
 function reset(k){key=k;ownUntil=0;remote.clear();remotePrestige.clear();asked=[];next=-Infinity;epoch++;hide();}
 function verified(w,t){const p=signedProof(w,t);return !!w&&(p==='held'||p!=='none'&&ownUntil>t);}
 function presentSelf(camera,first=false,t=now(),suppress=false){
  hideSelf();
  if(suppress||!scene||!active||!enabled())return;
  const w=wallet(), preview=!w&&ownerPreview()===true;
  // An already selected NFT aura wins if both rewards are present. Otherwise
  // Prestige 1+ gains distinct, account-proven cool silver, with no perk changes.
  const nft=preview||(showSelf()&&verified(w,t)),silver=!nft&&showSelf()&&prestigeSelf()===true;
  if(!nft&&!silver)return;
  const o=local();
  if(!o?.visible||!camera)return;
  const colorKey=preview?'gold':selfColor();
  const color=silver?PRESTIGE_SILVER:(Object.prototype.hasOwnProperty.call(AURA_COLORS,colorKey)?AURA_COLORS[colorKey]:AURA_COLORS.gold).rgb;
  if(first){
   screen??=viewGlow(scene);
   screen.material.uniforms.uTint.value.setHex(color);screen.material.uniforms.uPhase.value=t*.003;screen.material.uniforms.uStrength.value=preview?.5:1;
   screen.visible=true;return;
  }
  // An obstructed 3P lens can be inside the body's sprite even when
  // another system has to mask the avatar for one frame. Hide only the
  // local draw at that distance; signed aura state and peers remain intact.
  if(o.userData.captain){o.getWorldPosition(chest);chest.y+=CHEST;}
  else o.localToWorld(chest.set(0,CHEST,0));
  if(camera.getWorldPosition(eye).distanceToSquared(chest)<1.25**2)return;
  // The local captain is always relevant, even at the wider default helm zoom.
  if(preview){ownerMat??=makeGlow(low);if(!ownerMat)return;}
  else if(!localMat){material??=makeMaterial(low);if(!material)return;localMat=material.clone();}
  const tint=preview?ownerMat:localMat;
  if(!localSprite){
   localSprite=new THREE.Sprite(tint);localSprite.renderOrder=2;scene.add(localSprite);
  }
  localSprite.name=silver?'local-verified-prestige-silver-aura':preview?'local-owner-aura-preview':'local-verified-pirate-aura';
  localSprite.material=tint;tint.color.setHex(color);
  fitGlow(localSprite,o,camera,t);
  localSprite.visible=true;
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
   const nft=(remote.get(pid)||0)>t,silver=!nft&&(remotePrestige.get(pid)||0)>t;paint(obj,nft||silver,camera,t,silver);
  }
  if(!scene&&localObj){const nft=selfVisible&&verified(w,t),silver=!nft&&selfVisible&&prestigeSelf()===true;paint(localObj,nft||silver,camera,t,silver);}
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
  },()=>{}).finally(()=>{pending=false;});
 }
 function clear(){
  active=false;reset('');
  for(const s of ornaments.values())removeGlow(s);
  ornaments.clear();localSprite?.removeFromParent();localSprite=null;localMat?.dispose();localMat=null;ownerMat?.map?.dispose();ownerMat?.dispose();ownerMat=null;
  screen?.removeFromParent();screen?.geometry.dispose();screen?.material.dispose();screen=null;
  material?.map?.dispose();material?.dispose();material=null;
 }
 function recheck(){ownUntil=0;remotePrestige.clear();next=-Infinity;proofNext=0;epoch++;hideSelf();}
 return {tick,presentSelf,clear,recheck};
}
