import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const T=await import('three');
globalThis.location=new URL('https://localhost/?coast=1');
const {default:fort,FORT,FORT_BATTERY,fortHit,fortCameraFraction}=await import('../js/island/areas/fort.js');
const {createGuns}=await import('../js/island/battery.js');
const {createBattery}=await import('../js/dock/battery.js');
const {x,z,y,wallTop}=FORT,H=()=>20;
const V=(...p)=>new T.Vector3(...p),mat=new T.MeshStandardMaterial({vertexColors:true});
const MATS={toon:mat,plain:mat};
fort.register({H,INTERACT:[],addBox(){},addDeck(){},addCirc(){},poi(){}});
test('cover stops real firing rays at the stone and permits shots from the slots',()=>{
 for(const s of [-1,1]){
  const shot=(h,offset,dx=-1)=>fortHit([x-11.55,y+h,z+s*offset],[dx,0,0],0,10);
  assert.equal(shot(1.48,3.59),null);assert.ok(shot(.5,3.59)>0);assert.ok(shot(1.4,4.81)>0);
  assert.equal(fortHit([x-11.42,y+1.43,z+s*3.6],[0,0,-s],0,5),null);
  assert.ok(fortHit([x-4,y+1.52,z+s*2.12],[-1,0,0],0,4)>0);
  assert.equal(fortHit([x-4,y+1.52,z+s*3.25],[-1,0,0],0,4),null);
  assert.ok(fortHit([x-4,y+.68,z+s*3.25],[-1,0,0],0,4)>0);
 }
 assert.equal(fortHit([x-20,y+1.49,z],[1,0,0],0,26),null);
 assert.equal(fortCameraFraction(x,y+1.6,z,x,60,z),1);
 assert.ok(fortCameraFraction(x-9.7,y+1.62,z,x-9.7,48,z)<.5);
 assert.equal(fortHit([x+10.4,wallTop+1.4,z+3],[1,0,0],0,6),null);
 assert.ok(fortHit([x+10.4,wallTop+1.4,z+2.08],[1,0,0],0,6)>0);
});
for(const low of [true,false])test('station models, barrel travel, range checks, shot packet and reload '+low,()=>{
 const root=new T.Group(), m=fort.build({H,MATS,OUT:MATS,low});
 m.near.updateMatrixWorld(true);
 assert.ok(m.near.getObjectByName('fort_standards'));
 assert.equal(new T.Raycaster(V(x,y+1,z),V(0,1,0)).intersectObject(m.near,true).length,0);
 const art=createGuns(root,null,null,low,FORT_BATTERY);
 const scene=new T.Scene(),fx={showSight(){},hit(){},muzzle(){},smoke(){},splash(){}};
 const b=createBattery({scene,world:{footGroup:root,foot:{battery:art},ground:H},layout:{footToHarbor:(x,z)=>[x,z],interact:[]},camera:new T.PerspectiveCamera(),fx});
 assert.equal(FORT_BATTERY.length,12);
 for(const s of ['west','east','north','south'])assert.equal(FORT_BATTERY.filter(g=>g.side===s).length,3);
 for(const i of [0,1]){
   assert.equal(art.meshes[i+2].geometry,art.meshes[i].geometry);
   assert.equal(art.meshes[i+2].count,12);
 }
 for(const g of b.guns.slice(6)){
  assert.ok((g.x-x)*Math.sin(g.rest)+(g.z-z)*Math.cos(g.rest)>12);
  assert.equal(b.guns[g.i],g);
  for(const turn of [-.85,0,.85])for(const pitch of [-.3,.36]){
   const a=g.rest+turn,s=Math.sin(a),c=Math.cos(a);
   const o=V(g.x+s*.15,wallTop+1.2,g.z+c*.15),d=V(s,Math.tan(pitch),c).normalize();
   const h=new T.Raycaster(o,d,0,3.1).intersectObject(m.near,true);
   assert.equal(h.length,0,'blocked bore '+[g.i,turn,pitch,h[0]?.distance]);
   assert.ok(art.meshes[3].boundingSphere.containsPoint(o.addScaledVector(d,2.45)));
  }
  const w={x:g.sx,z:g.sz,y:wallTop,camYaw:g.rest,pitch:0},q=b.points[g.i];
  assert.equal(b.fire(q,{...w,y}),false);
  b.tick(.05,{w},true);assert.equal(b.manned,g.i);
  assert.ok(b.showSight());assert.ok(b.fire(q,w));assert.equal(b.fire(q,w),false);
  assert.equal(b.netState().bc[1],g.i);
  b.clear();
 }
});
