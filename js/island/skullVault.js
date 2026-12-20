// Skull Peak • the shipbreakers' treasury. Local -Z leads down the aisle.
// The pre-existing cave envelope and layered tunnel still own every seam.
import * as THREE from 'three';
import { skullTunnelFloor, SKULL_TUNNEL_LAMPS, skullExitFloor } from './skullCaveArt.js';
import { vaultMaterial, surfaces } from './skullVaultLook.js';
import { addHoard } from './skullHoard.js';
import { addRibs } from './skullRibs.js';
import { addWreck } from './skullWreck.js';
import { addReliquary } from './skullReliquary.js';
import { dressStone, torchHaze } from './skullGallery.js';

export const hallLights=[[-4,-6],[4,-6],[2.6,-11.8]];
export const galleryGround=(x,z)=>skullExitFloor?.(x,z)??skullTunnelFloor(z);

// Includes the player's radius. Use the same rules on high and low. The
// original altar collider and tunnel edges remain the responsibility of foot.
export function vaultBlocked(x,y,z,tunnels=true){
  const a=Math.abs(x);
  if(a>24||z>5.4||z< -44.6||!Number.isFinite(y))return false;
  if(z>=-12.46){
    if(y<-.65||y>2.85)return false;
    if(a>5.02&&a<6.6&&(Math.abs(z-1.5)<.82||Math.abs(z+5.98)<.82))return true;
    if(x>3.09&&x<6.48&&z< -8.46&&z> -12.13&&y<1.74)return true;
    if(a>5.22&&Math.abs(z+2.11)<.96&&y<1.45)return true;
    if(x< -5.19&&Math.abs(z+10.69)<.89&&y<1.45)return true;
    return hallLights.some(([u,v])=>(x-u)**2+(z-v)**2<.57**2);
  }
  if(!tunnels)return false;
  const h=y-galleryGround(x,z);
  if(h<-.65||h>3.24)return false;
  if(a<4.38&&z< -40.11)return true;
  return SKULL_TUNNEL_LAMPS.some(([u,v])=>(x-u)**2+(z-v)**2<.48**2);
}

// Keep the existing tunnel camera's wall limit. Only shorten its boom when
// it would pass through the stern or a new prop in front of the rock wall.
export function vaultCameraLimit(x,y,z,tx,ty,tz,limit){
  if(limit==null||limit<=0)return limit;
  const dx=tx-x,dy=ty-y,dz=tz-z;
  const n=Math.min(80,Math.ceil(Math.hypot(dx,dy,dz)*limit/.14));
  for(let i=1;i<=n;i++){
    const t=limit*i/n;
    if(vaultBlocked(x+dx*t,y+dy*t,z+dz*t))return limit*(i-1)/n;
  }
  return limit;
}

// Batch positions, normals, palette and material mask directly. Reuse indices
// where possible instead of flattening the entire scene to a triangle soup.
function batch(name,material,assemble){
  const parts=[];
  let count=0,indices=0;
  assemble((g,color,kind='rock')=>{
    if(!g.attributes.normal)g.computeVertexNormals();
    const n=g.attributes.position.count;
    parts.push([g,new THREE.Color(color),surfaces[kind]]);
    count+=n;indices+=g.index?.count??n;
  });
  const pos=new Float32Array(3*count),norm=new Float32Array(3*count);
  const tint=new Uint8Array(3*count),mask=new Uint8Array(count);
  const ix=count>65534?new Uint32Array(indices):new Uint16Array(indices);
  let a=0,b=0;
  for(const [g,c,k] of parts){
    const p=g.attributes.position,n=p.count;
    pos.set(p.array,3*a);norm.set(g.attributes.normal.array,3*a);
    mask.fill(k,a,a+n);
    const r=Math.round(c.r*255),s=Math.round(c.g*255),t=Math.round(c.b*255);
    for(let i=3*a;i<3*(a+n);i+=3){tint[i]=r;tint[i+1]=s;tint[i+2]=t;}
    if(g.index){for(const i of g.index.array)ix[b++]=i+a;}
    else for(let i=0;i<n;i++)ix[b++]=a+i;
    a+=n;g.dispose();
  }
  const g=new THREE.BufferGeometry();
  for(const [key,arr,size,normed] of [['position',pos,3],['normal',norm,3],['color',tint,3,true],['aSurface',mask,1]]){
    g.setAttribute(key,new THREE.BufferAttribute(arr,size,normed));
  }
  g.setIndex(new THREE.BufferAttribute(ix,1));
  g.computeBoundingSphere();
  const mesh=new THREE.Mesh(g,material);mesh.name=name;mesh.userData.noMerge=true;
  return mesh;
}

// The shell stays present even at long range through the two open doorways.
// Stream the heavier interior assemblies over separate approach frames.
export function createVault(low,tunnels,uTime,origin){
  const root=new THREE.Group(),shell=[],deep=[],altar=[];
  root.position.set(origin.x,origin.y,origin.z);root.rotation.y=Math.PI;
  root.name='skull_vault';root.userData.noMerge=true;
  let material,decor,wreck,haze;
  const flames=hallLights.map(([x,z])=>[x,2.73,z]);
  if(tunnels)for(const [x,z] of SKULL_TUNNEL_LAMPS)flames.push([x,galleryGround(x,z)+2.24,z]);
  return {
    root,
    collect(g,kind){
      if(kind==='hall')shell.push([g,0x79716b,'rock']);
      else if(kind==='floor')deep.push([g,0x796e62,'bed']);
      else deep.push([g,kind==='vault'?0x59514a:0x77736d,'rock']);
    },
    finish(inland){
      material=vaultMaterial(low,uTime,origin);
      // Keep all 21 sockets selectable, with the same Kit keys and positions.
      for(const o of inland?.children||[]){
        if(o.userData.visualSection!=='skull_altar')continue;
        const g=o.geometry,c=g.attributes.color,mask=new Uint8Array(c.count);
        for(let i=0;i<mask.length;i++){
          const kind=o.userData.bucket==='glow'?'ember':c.getX(i)>.59?'gold':'rock';
          mask[i]=16+surfaces[kind];
        }
        g.setAttribute('aSurface',new THREE.BufferAttribute(mask,1));
        o.material=material;altar.push(o);
      }
      root.add(batch('skull_limestone',material,emit=>{
        for(const piece of shell)emit(...piece);
        emit(new THREE.PlaneGeometry(13,17.96).rotateX(-Math.PI/2).translate(0,.035,-3.52),0x837870,'paving');
      }));
      if(deep.length)root.add(batch('skull_gallery',material,emit=>{for(const piece of deep)emit(...piece);}));
      shell.length=deep.length=0;
    },
    update(camera,all=false){
      const x=origin.x-camera.x,z=origin.z-camera.z;
      const hallDist=x*x+(z+4)**2,deepDist=x*x+(z+30)**2;
      const near=all||hallDist<125*125,below=tunnels&&(all||deepDist<95*95);
      for(const obj of altar)obj.visible=near;
      if(near&&!decor){
        decor=batch('skull_treasury',material,emit=>{
          addRibs(emit,low);addReliquary(emit,low);addHoard(emit,low);
          dressStone(emit,low,false,tunnels,flames.slice(0,3));
        });
        haze=torchHaze(flames,low,uTime);
        root.add(decor,haze);
        if(!all&&deepDist>55*55)return;
      }
      if(below&&!wreck){
        wreck=batch('skull_shipwreck',material,emit=>{
          addWreck(emit,low);dressStone(emit,low,true,tunnels,flames.slice(3));
        });
        root.add(wreck);
      }
      if(decor){decor.visible=near;haze.visible=near||below;}
      if(wreck)wreck.visible=below;
    }
  };
}
