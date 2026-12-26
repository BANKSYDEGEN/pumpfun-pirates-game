import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {crewSlingRoute,CARRY,placeCarryNow} from '../js/carryWeapons.js';
import {weaponSections,displayedGunSpan} from '../js/carryFit.js';
import {musketGeo,musketMuzzle,MUSKET_IDS} from '../js/onfoot/swords.js';
import {decorateMusket} from '../js/onfoot/weaponDecor.js';
import {decodeWeaponLook} from '../js/onfoot/weaponLook.js';
function mount(id,width,height){
 const root=new T.Bone(),spine=new T.Bone();spine.name='spine';spine.position.y=.52*height;root.name='root';root.add(spine);
 const g=new T.BoxGeometry(width,height,.24).translate(0,height/2,0),P=g.attributes.position;
 const indices=new Uint16Array(P.count*4),weights=new Float32Array(P.count*4);for(let i=0;i<P.count;i++)weights[4*i]=1;
 g.setAttribute('skinIndex',new T.BufferAttribute(indices,4));g.setAttribute('skinWeight',new T.BufferAttribute(weights,4));g.computeBoundingBox();
 const body=new T.SkinnedMesh(g,new T.MeshBasicMaterial()),parent=new T.Group();parent.add(body,root);parent.updateMatrixWorld(true);body.bind(new T.Skeleton([root,spine]));
 const musket=new T.Mesh(musketGeo(id));musket.userData.id=id;spine.add(musket);decorateMusket(musket,id,decodeWeaponLook(511));parent.updateMatrixWorld(true);
 return{body,musket,spine,parent};
}
test('all ten actual gold/fully attached stowed weapon art IDs use the same crew anatomy-relative center and angle',()=>{
 for(const id of MUSKET_IDS){
  let seen=[];
  for(const [W,H] of [[.36,1.3969998874],[.44,1.3995289712]]){
   const {body,musket,spine,parent}=mount(id,W,H),bb=body.geometry.boundingBox,st={body,musket,crew:true};
   const [lo,hi]=displayedGunSpan(musket,musket.userData.forge?.muzzle?.[2]||musketMuzzle(id).z),s=CARRY.musket.scale*H/1.75,len=(hi-lo)*s;
   const {dir,butt}=crewSlingRoute(bb,H,len),mock={carry:st},forge=musket.userData.forge,identity=musket.geometry;
   assert.equal(placeCarryNow(mock)[0],musket);parent.updateMatrixWorld(true);
   const a=musket.localToWorld(new T.Vector3(0,0,lo)),b=musket.localToWorld(new T.Vector3(0,0,hi)),delta=b.clone().sub(a);
   assert.ok(Math.abs((a.y+b.y)/2/H-.50)<.00001,id+' center');
   assert.ok(Math.abs((a.x+b.x)/H)<.00001,id+' centered spinal mount');
   assert.ok(Math.abs(Math.atan2(-delta.x,delta.y)-1.17)<.00001,id+' angle');
   assert.ok(Math.abs(a.x-butt.x)<.00001&&Math.abs(a.y-butt.y)<.00001);
   assert.ok(Math.abs(dir.length()-1)<1e-10);
   assert.ok(b.y/H<.655,id+' upper muzzle no longer intersects head height');
   assert.ok(musket.parent===spine&&musket.visible&&musket.userData.forge===forge&&musket.geometry===identity,'same weapon identity and spine parent');
   assert.ok(musket.children.some(o=>o.name==='legendaryMusketOrn'));
   assert.equal(musket.children.filter(o=>o.userData.gunacc).length,4);
   seen.push([a.x/H,a.y/H,b.x/H,b.y/H]);
  }
  for(let i=0;i<4;i++)assert.ok(Math.abs(seen[0][i]-seen[1][i])<.00001,id+' gender/height normalized');
 }
});
