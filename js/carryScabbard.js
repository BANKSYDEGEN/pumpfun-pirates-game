import * as T from 'three';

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
