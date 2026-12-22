import * as T from 'three';
import {weaponSections} from './carryFit.js';
// 11 octagonal bands, leather with a brass throat and chape baked into one
// draw. Square-enough corners keep the actual metal blade inside both edges.
const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.75,metalness:.12});
const cache=new WeakMap(),sides=[[-1,-.72],[-.72,-1],[.72,-1],[1,-.72],[1,.72],[.72,1],[-.72,1],[-1,.72]];
export function scabbardFor(m){
  const source=m.userData.forge?m.getObjectByName('legendarySwordOrn')?.geometry:m.geometry;
  if(!source?.attributes.position)return null;
  const p=source.attributes.position, prior=cache.get(p);if(prior)return prior;
  if(!source.boundingBox)source.computeBoundingBox();
  const lo=.109,hi=source.boundingBox.max.y+.013,n=10;
  if(hi-lo<.22)return null;
  const env=weaponSections(m,'sword',lo,hi,n),pos=[],col=[],idx=[];
  const leather=new T.Color(0x3d2924),metal=new T.Color(0xb5894c),seam=new T.Color(0x745245);
  for(let j=0;j<=n;j++){
    const a=env[Math.max(0,j-1)],b=env[Math.min(n-1,j)];
    let x0=Math.min(a.x0,b.x0),x1=Math.max(a.x1,b.x1),z0=Math.min(a.z0,b.z0),z1=Math.max(a.z1,b.z1);
    if(!Number.isFinite(x0)){x0=-.015;x1=.015;z0=-.045;z1=-.015;}
    const cx=(x0+x1)/2,cz=(z0+z1)/2,rx=(x1-x0)*.5+.022,rz=(z1-z0)*.5+.018;
    for(let i=0;i<8;i++){
      const [x,z]=sides[i],c=j<=1||j>=n-1?metal:i===2||i===6?seam:leather;
      pos.push(cx+x*rx,lo+(hi-lo)*j/n,cz+z*rz);col.push(c.r,c.g,c.b);
      if(j<n){const a=j*8+i,b=j*8+(i+1)%8;idx.push(a,a+8,b,b,a+8,b+8);}
      if(j===n&&i>0&&i<7)idx.push(j*8,j*8+i+1,j*8+i);
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();cache.set(p,g);return g;
}
export function setScabbard(st){
  const sword=st.sword;
  if(st.holstered){
    if(!st.sheath){st.sheath=new T.Mesh(undefined,mat);st.sheath.name='captain-leather-scabbard';st.sheath.userData.carry=true;}
    if(st.sheath.parent!==sword)sword.add(st.sheath);
    const g=scabbardFor(sword);
    if(g)st.sheath.geometry=g;
    st.sheath.visible=!!g;
  }else if(st.sheath)st.sheath.visible=false;
}

// The sling is two small leather keepers, cropped to the actual clearance
// between the worn coat and the gun. Never applied to the held weapon.
const slingMat=new T.MeshStandardMaterial({color:0x472e22,roughness:.86});
export function setSlingKeepers(st,contacts){
  const m=st.musket;
  if(!st.keepers&&contacts.length){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(48),3));
    g.setIndex([0,1,2,1,3,2, 4,6,5,5,6,7, 0,4,1,1,4,5,2,3,6,3,7,6,0,2,4,2,6,4,1,5,3,3,5,7,
      8,9,10,9,11,10,12,14,13,13,14,15,8,12,9,9,12,13,10,11,14,11,15,14,8,10,12,10,14,12,9,13,11,11,13,15]);
    st.keepers=new T.Mesh(g,slingMat);st.keepers.name='carry-leather-sling';
    st.keepers.userData.carry=true;m.add(st.keepers);
  }
  const o=st.keepers;if(!o)return;
  if(!contacts.length){o.visible=false;return;}
  const P=o.geometry.attributes.position;
  for(let i=0;i<2;i++){
    const c=contacts[i]||contacts[0],w=i ? .025 : .030;
    // Deep end touches the jacket while the outer pad wraps around the
    // wood. A shallow diagonal absorbs crosswise lateral differences.
    let j=i*8;
    for(const side of [0,1])for(const z of [-w,w])for(const y of [-.012,.012])
      P.setXYZ(j++,side?-.003:-c.depth,side?y:c.cross+y,(side?c.z:c.az??c.z)+z);
  }
  P.needsUpdate=true;o.geometry.computeVertexNormals();o.geometry.computeBoundingSphere();o.visible=true;
}
