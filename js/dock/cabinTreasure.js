import * as THREE from 'three';
export const DOUBLOON_KEY='isl:barnacled_doubloons';
// Display only an actual confirmed inventory snapshot. The treasure stays in
// the bag; display is not a new item, a stock reservation, or a currency grant.
export function confirmedDoubloonCount(receipt){
 const n=receipt?.stock?.[DOUBLOON_KEY];
 return receipt?.ok===true&&Number.isSafeInteger(n)&&n>=0?Math.min(n,10000):null;
}
const NAME='cabin-doubloon-display';
export function clearDoubloonDisplay(room){
 const old=room?.getObjectByName?.(NAME);
 if(!old)return;
 old.removeFromParent();
 const geo=new Set(),mat=new Set();old.traverse(o=>{if(o.geometry)geo.add(o.geometry);if(o.material)mat.add(o.material);});
 geo.forEach(g=>g.dispose());mat.forEach(m=>m.dispose());
}
// The forward wall above the armory bookcase is out of the doorway, table,
// navigation routes and collision volume; this is a shallow wall plaque.
export function showDoubloonDisplay(room,count,low=false){
 if(!room||room.userData?.disposed||!Number.isSafeInteger(count)||count<0)return false;
 const shown=Math.min(12,count),old=room.getObjectByName(NAME);
 if(old?.userData?.shown===shown)return true;
 clearDoubloonDisplay(room);
 if(!shown)return true;
 const D=room.userData?.D;if(!Number.isFinite(D))return false;
 const root=new THREE.Group();root.name=NAME;root.userData.shown=shown;
 // Interior forward bulkhead faces -Z. Surface extents 0.82m x 0.59m.
 root.position.set(-2.78,3.25,D*.5-.085);root.rotation.y=Math.PI;
 const wood=new THREE.MeshStandardMaterial({color:0x382018,roughness:.82});
 const brass=new THREE.MeshStandardMaterial({color:0xae7131,roughness:.49,metalness:.66});
 const gold=new THREE.MeshStandardMaterial({color:0xe5b452,roughness:.44,metalness:.72});
 function mesh(g,m,x,y,z){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);root.add(o);return o;}
 mesh(new THREE.BoxGeometry(.82,.59,.055),wood,0,0,0);
 for(const side of [-1,1]){
  mesh(new THREE.BoxGeometry(.82,.028,.038),brass,0,side*.286,.036);
  mesh(new THREE.BoxGeometry(.028,.555,.038),brass,side*.396,0,.036);
 }
 const rim=new THREE.CylinderGeometry(.071,.071,.016,low?12:20);rim.rotateX(Math.PI*.5);
 const face=new THREE.CylinderGeometry(.058,.058,.006,low?12:18);face.rotateX(Math.PI*.5);
 const seal=new THREE.TorusGeometry(.027,.004,low?4:6,low?10:18);
 for(let i=0;i<shown;i++){
  const col=i%4,row=Math.floor(i/4),x=(col-1.5)*.174,y=(1-row)*.17,z=.054;
  mesh(rim,brass,x,y,z);mesh(face,gold,x,y,z+.011);mesh(seal,brass,x,y,z+.015);
  const mark=mesh(new THREE.BoxGeometry(.006,.031,.005),brass,x,y,z+.018);mark.rotation.z=(i%3-1)*.12;
 }
 room.add(root);return true;
}
// Async entry and later inventory refreshes must remain tied to the same room
// and the same captain. Identity changes, exits and superseded reads clear.
export function createCabinTreasure({room,active,load,low=false}){
 let epoch=0,proof=null;
 function clear(){epoch++;proof=null;clearDoubloonDisplay(room());}
 function current(){return !proof||(proof.room===room()&&active()&&proof.same());}
 async function refresh(){
  const target=room(),ticket=++epoch;
  if(!target||!active())return false;
  const r=await Promise.resolve().then(load).catch(()=>null);
  if(ticket!==epoch||target!==room()||!active()||!r?.same?.()||!Number.isSafeInteger(r.count)||r.count<0){if(ticket===epoch)clear();return false;}
  proof={room:target,same:r.same};return showDoubloonDisplay(target,r.count,low);
 }
 function fromInventory(count,same){
  const target=room();if(!target||!active()||!same?.()||!Number.isSafeInteger(count)||count<0)return false;
  epoch++;proof={room:target,same};return showDoubloonDisplay(target,count,low);
 }
 function tick(){if(!current())clear();}
 return {refresh,fromInventory,clear,tick};
}
