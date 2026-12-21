import * as THREE from 'three';
import coarse from './skullCarvingCoarse.js';
import { addDentition } from './skullDentition.js';
import { addSconces } from './skullSconces.js';
import { gateLimestone } from './skullWeathering.js';
import { addButtresses, beaconFlames } from './skullButtresses.js';

// Packed local space, in metres. 11 bytes per vertex, then 16-bit indices.
// Channels store the signed position, normal, diffuse occlusion and skylight.
export function decodeCarving(text){
  const bytes=Uint8Array.from(atob(text),c=>c.charCodeAt(0)),r=new DataView(bytes.buffer);
  const n=r.getUint32(0,true),tri=r.getUint32(4,true);
  if(n>=65536||8+11*n+6*tri!==r.byteLength)throw Error('Invalid Skull Peak model');
  const p=new Float32Array(3*n),a=new Float32Array(3*n),light=new Uint8Array(3*n),ix=new Uint16Array(tri*3);
  let k=8;
  for(let i=0;i<n;i++,k+=11){
    for(let j=0;j<3;j++){
      p[3*i+j]=r.getInt16(k+j*2,true)/1800+(j===1?16:0);
      a[3*i+j]=(bytes[k+6+j]-128)/127;
    }
    light[3*i]=bytes[k+9];light[3*i+1]=bytes[k+10];
  }
  for(let i=0;i<ix.length;i++,k+=2)ix[i]=r.getUint16(k,true);
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(p,3));
  g.setAttribute('normal',new THREE.BufferAttribute(a,3));g.normalizeNormals();
  g.setAttribute('aWeather',new THREE.BufferAttribute(light,3,true));
  const tint=new Uint8Array([166,139,96]),rgb=new Uint8Array(n*3);
  for(let i=0;i<n;i++)rgb.set(tint,i*3);
  g.setAttribute('color',new THREE.BufferAttribute(rgb,3,true));
  g.setIndex(new THREE.BufferAttribute(ix,1));g.computeBoundingSphere();
  return g;
}

const surfaces={tooth:1,rock:2,bronze:3,iron:4,ember:5,rope:6,wood:7,cloth:8};
function dressing(low,index){
  const parts=[];let size=0,count=0;
  function emit(g,color,kind,solid=false){
    if(solid)index?.add(g,true);
    if(!g.attributes.normal)g.computeVertexNormals();
    parts.push([g,new THREE.Color(color),surfaces[kind]]);
    size+=g.attributes.position.count;count+=g.index?.count??g.attributes.position.count;
  }
  addDentition((g,c,k)=>emit(g,c,k,true),low);
  addButtresses(emit,low);
  addSconces(emit,low);
  const pos=new Float32Array(size*3),norm=new Float32Array(size*3),tint=new Uint8Array(size*3);
  const info=new Uint8Array(size*3),ix=size>65534?new Uint32Array(count):new Uint16Array(count);
  let u=0,v=0;
  for(const [g,c,k] of parts){
    const p=g.attributes.position;
    pos.set(p.array,3*u);norm.set(g.attributes.normal.array,3*u);
    const rgb=c.toArray().map(x=>Math.round(x*255));
    for(let j=0;j<p.count;j++){
      const i=(u+j)*3;tint.set(rgb,i);info[i]=info[i+1]=255;info[i+2]=k;
    }
    if(g.index){for(const i of g.index.array)ix[v++]=i+u;}
    else for(let i=0;i<p.count;i++)ix[v++]=i+u;
    u+=p.count;g.dispose();
  }
  const g=new THREE.BufferGeometry();
  for(const [id,data] of [['position',pos],['normal',norm],['color',tint],['aWeather',info]]){
    g.setAttribute(id,new THREE.BufferAttribute(data,3,data instanceof Uint8Array));
  }
  g.setIndex(new THREE.BufferAttribute(ix,1));g.computeBoundingSphere();
  return g;
}

export function createSkullGate(low,origin,uTime,rockIndex){
  const group=new THREE.Group();
  group.position.set(origin.x,origin.y,origin.z);group.rotation.y=Math.PI;
  group.name='skull_peak_portal';group.userData.noMerge=true;
  const mat=gateLimestone(low,uTime);
  // A single closed collision surface is shared across graphical tiers.
  // Never rebuild collision or change the floor under a character on stream-in.
  const skull=new THREE.Mesh(decodeCarving(coarse),mat);
  rockIndex?.add(skull.geometry,true);
  const base=new THREE.Mesh(dressing(low,rockIndex),mat);
  const fire=beaconFlames(uTime,low);
  for(const [o,name] of [[skull,'skull_bone'],[base,'skull_jaw'],[fire,'skull_beacons']]){
    o.name=name;o.userData.noMerge=true;o.receiveShadow=o!==fire;group.add(o);
  }
  // The same arch / jaw silhouette at sailing distance, without the
  // dense High-only teeth, stonework and fittings. Never index this visual
  // proxy for physics: the original base keeps its exact collision surface.
  const remoteBase=low?null:new THREE.Mesh(dressing(true,null),mat);
  if(remoteBase){remoteBase.name='skull_jaw_far';remoteBase.userData.noMerge=true;
    remoteBase.receiveShadow=true;group.add(remoteBase);base.visible=false;}
  let loading=null, fine=null, wantsFine=false;
  function showDetail(){
    skull.visible=!(fine&&wantsFine);
    if(fine)fine.visible=wantsFine;
    if(remoteBase){remoteBase.visible=!wantsFine;base.visible=wantsFine;}
  }
  function detail(){
    if(low)return;
    wantsFine=true;
    showDetail();
    return loading??=import('./skullCarvingFine.js').then(({default:source})=>{
      fine=new THREE.Mesh(decodeCarving(source),mat);
      fine.name='skull_bone_detail';fine.userData.noMerge=true;
      fine.receiveShadow=true;group.add(fine);
      // A camera may have departed during the import.
      showDetail();
    }).catch(e=>console.warn('Skull Peak kept its base mesh',e));
  }
  return {group,detail,update(cam,all,t=uTime.value){
    uTime.value=t;
    const d=(cam.x-origin.x)**2+(cam.z-origin.z)**2;
    if(!low){
      // Use the fine carving when approaching; switch back to the exact
      // coarse collision sculpt after leaving. Hysteresis avoids thrashing.
      if(all||d<(wantsFine?220:180)**2)detail();
      else if(wantsFine){wantsFine=false;showDetail();}
    }
    fire.visible=all||d<95*95;
  }};
}
