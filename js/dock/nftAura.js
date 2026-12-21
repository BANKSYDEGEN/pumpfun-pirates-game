// Purely cosmetic. No network-declared ownership, no lights/shadows/postprocessing.
// One shared sprite sheet/material and at most one extra draw per verified nearby pirate.
import * as THREE from 'three';
const MAX_TTL=180000, NET=/^[a-z0-9]{6,20}$/;
const ttl=n=>Math.max(0,Math.min(MAX_TTL,Number.isFinite(n)?n:0));
function makeGlow(low){
 const c=document.createElement('canvas'), n=c.width=c.height=low?64:128;
 const a=c.getContext('2d');
 if(!a)return null;
 a.scale(n/128,n/128);
 // Broad feather, open center so gold doesn't veil the pirate's face.
 a.translate(64,66);a.scale(.68,1);
 const g=a.createRadialGradient(0,0,0,0,0,63);
 g.addColorStop(0,'rgba(239,153,22,0)');g.addColorStop(.35,'rgba(247,168,38,0)');
 g.addColorStop(.66,'rgba(255,177,49,.22)');g.addColorStop(.78,'rgba(255,215,111,.30)');
 g.addColorStop(.94,'rgba(255,182,53,.055)');g.addColorStop(1,'rgba(255,163,0,0)');
 a.fillStyle=g;a.fillRect(-64,-64,128,128);
 for(const [x,y,r] of [[-38,23,2.5],[39,10,2],[31,-37,2],[-25,-47,1.6],[-38,-13,1.3],[26,44,2]]){
  const s=a.createRadialGradient(x,y,0,x,y,r*3);
  s.addColorStop(0,'rgba(255,240,168,.9)');s.addColorStop(.37,'rgba(255,199,65,.45)');s.addColorStop(1,'rgba(255,173,35,0)');
  a.fillStyle=s;a.fillRect(x-r*3,y-r*3,r*6,r*6);
 }
 const map=new THREE.CanvasTexture(c);map.colorSpace=THREE.SRGBColorSpace;
 return new THREE.SpriteMaterial({map,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:.9,toneMapped:false});
}
export function createNftAura({low=false,local,peers,net,wallet,room,enabled,showSelf=()=>true,call,now=()=>performance.now(),makeMaterial=makeGlow}){
 let key='', selfOn=true, ownUntil=0, remote=new Map(), pending=false, next=-Infinity, asked=[], epoch=0, material, ornaments=new Map();
 const far2=(low?24:42)**2;
 const hide=()=>{for(const s of ornaments.values())s.visible=false;};
 function paint(obj,allowed,camera,t){
  let s=ornaments.get(obj);
  if(!allowed||!obj?.visible||!camera||camera.position.distanceToSquared(obj.position)>far2){
   if(s)s.visible=false;return;
  }
  if(!s){
   material??=makeMaterial(low);if(!material)return;
   s=new THREE.Sprite(material);s.name='verified-pirate-nft-aura';s.position.y=1.14;s.renderOrder=2;
   obj.add(s);ornaments.set(obj,s);
  }
  const b=1+.022*Math.sin(t*.0028+(obj.id%7));
  s.scale.set(3.15*b,2.72*b,1);s.visible=true;
 }
 function reset(k){key=k;ownUntil=0;remote.clear();asked=[];next=-Infinity;epoch++;hide();}
 function tick(on,camera,t=now()){
  const id=net(), w=wallet(), region=room();
  if(!on||!NET.test(id||'')||!region||!enabled()){
   if(key)reset('');return;
  }
  const k=id+'|'+region+'|'+(w||'');
  if(k!==key)reset(k);
  const selfVisible=showSelf()!==false;
  if(selfVisible!==selfOn){selfOn=selfVisible;ownUntil=0;next=-Infinity;}
  const live=peers(), localObj=local(), current=new Set(localObj?[localObj]:[]);
  for(const [pid,p] of live){
   const obj=p?.pirate?.object;if(!obj)continue;current.add(obj);
   paint(obj,(remote.get(pid)||0)>t,camera,t);
  }
  if(localObj)paint(localObj,selfVisible&&!!w&&ownUntil>t,camera,t);
  // Detached/parked pirates cannot retain decorations or leak a mesh.
  for(const [obj,s] of ornaments)if(!current.has(obj)){s.removeFromParent();ornaments.delete(obj);}
  if(pending||next>t)return;
  const list=[];
  for(const [pid,p] of live){
   const o=p?.pirate?.object;
   if(o?.visible&&camera&&camera.position.distanceToSquared(o.position)<=far2&&NET.test(pid)&&pid!==id)list.push(pid);
   if(list.length>=8)break;
  }
  // Guests with nobody nearby have nothing to check once the sign-out clear is sent.
  if(!w&&!list.length&&!asked.length&&next!==-Infinity){next=t+30000;return;}
  asked=list;pending=true;next=t+30000;const e=epoch;
  return Promise.resolve().then(()=>call('nft_aura',{net_id:id,peers:list,...(selfVisible?{}:{showSelf:false})})).then(r=>{
   if(e!==epoch||!enabled()||wallet()!==w||room()!==region||net()!==id)return;
   if(!r?.ok){if(r?.status!==429&&selfVisible===(showSelf()!==false))next=now()+22000;return;}
   const when=now();
   if(selfVisible===(showSelf()!==false))ownUntil=selfVisible&&r.holder===true&&w?when+ttl(r.selfTtl):0;
   remote=new Map(list.map(pid=>[pid,when+ttl(r.peers?.[pid])]));
  },()=>{}).finally(()=>{pending=false;});
 }
 function clear(){reset('');for(const s of ornaments.values())s.removeFromParent();ornaments.clear();material?.map?.dispose();material?.dispose();material=null;}
 function recheck(){ownUntil=0;next=-Infinity;epoch++;}
 return {tick,clear,recheck};
}
