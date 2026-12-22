import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
globalThis.location={search:'?coast=1&plaza=2',hostname:'localhost'};
const F=await import('../js/island/foot.js');
const {buildVillageArt}=await import('../js/island/villageBuild.js');
const {VILLAGE_LOTS,lotFrame,USA_HALL,floorOf}=await import('../js/island/village.js');
const {newBody,placeBody,stepBody}=await import('../js/onfoot/physics.js');
const atlas=new Proxy({},{get:()=>[0,0,1,1]});
const lot=VILLAGE_LOTS.find(x=>x.usa),f=lotFrame(lot),hall=floorOf(lot)+.12,plaza=F.PV.STREET_Y;
const at=(l,o)=>{
 const u=-f.w/2-.1-l, v=USA_HALL.side.v+o;
 return F.CO.t2w(f.cx+u*Math.cos(f.yaw)+v*Math.sin(f.yaw),f.cz-u*Math.sin(f.yaw)+v*Math.cos(f.yaw));
};
const L=USA_HALL.side.steps*USA_HALL.side.run;
for(const low of [true,false])test((low?'Low':'High')+' USA250 side stairs have exact boot contact with unchanged graded support and walk in both directions',()=>{
 F.buildCoast(atlas,low,[],false);
 const mat=new T.MeshBasicMaterial(),maps=new Proxy({},{get:()=>mat});
 const {group}=buildVillageArt(maps,maps,{low,sync:true});
 const surfaces=group.children.filter(x=>/^village_q\d$/.test(x.name)).flatMap(x=>x.children.filter(m=>m.isMesh));
 try {
  for(const lane of [-1.8,0,1.8]){
   for(let i=0;i<25;i++){
    const l=L*(i+.5)/25,[x,z]=at(l,lane);
    F.setLayer(hall);
    const hit=new T.Raycaster(new T.Vector3(x,hall+.4,z),new T.Vector3(0,-1,0),0,2).intersectObjects(surfaces,false)[0];
    const contact={y:null};
    assert.ok(hit&&Math.abs(F.areaDeckAt(x,z,contact)-hit.point.y)<.001);
    assert.ok(contact.y!=null);
    const smooth=l<.05?hall:hall+(plaza-hall)*l/L;
    assert.ok(Math.abs(F.areaDeckAt(x,z)-smooth)<.001);
    assert.equal(F.hitCollider(x,z),false);
   }
   for(const reverse of [false,true])for(const [hz,speed] of [[30,4.2],[60,8.5]]){
    const contact={y:null};
    const world={layer:F.setLayer,ground(x,z){contact.y=null;return F.areaDeckAt(x,z,contact)??F.H(x,z);},water:()=>null,
      stairContact:(_x,_z,h)=>contact.y!=null&&Math.abs(contact.y-h)<.001};
    const b=newBody(),src=reverse?L+.38:-.37,dst=reverse?-.37:L+.38,n=Math.ceil(Math.abs(dst-src)/speed*hz);
    placeBody(b,world,...at(src,lane),reverse?plaza:hall);
    assert.ok(Math.abs(b.y-(reverse?plaza:hall))<.001);
    for(let i=1;i<=n;i++){
     const l=src+(dst-src)*i/n,p=at(l,lane);
     F.setLayer(b.y);
     assert.equal(F.hitCollider(...p),false);
     assert.notEqual(stepBody(b,world,...p,1/hz,speed),'fall');
     assert.ok(!b.air&&!b.swim);
     if(l>=0&&l<=L){assert.ok(contact.y!=null);assert.ok(Math.abs(b.y-contact.y)<.001);}
    }
    for(let i=0;i<hz;i++)stepBody(b,world,...at(dst,lane),1/hz);
    assert.ok(Math.abs(b.y-(reverse?hall:plaza))<.001,'ends settle on the original plateau heights');
   }
  }
 } finally {
  F.setLayer(null);
  group.traverse(x=>{if(x.isMesh)x.geometry.dispose();});
  mat.dispose();
 }
});
