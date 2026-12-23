import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './helpers/bridgeFootFixture.mjs';
const {terrainProbeGeometry}=await import('../js/island/forestHorizon.js');
const {mouths}=await import('../js/island/skullDescent.js');
const low=process.env.PIRATES_TEST_PORTAL_TIER!=='high';
const {F,T,floor,scene}=fixture(low),{G,X0,Z0,CH,IDX}=F.TERRAIN;
const {aP,aGain}=floor.flames.geometry.attributes;
const scratch=new T.BufferGeometry(),surface=new T.Mesh(scratch,new T.MeshBasicMaterial());
const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,1500);
const chunk=(x,z)=>scene.getObjectByName('chunk_'+Math.floor((x-X0)/(G*CH))+'_'+Math.floor((z-Z0)/(G*CH)));
function height(geo,x,z){
 surface.geometry=terrainProbeGeometry(geo,x,z,scratch);
 ray.ray.origin.set(x,1000,z);return ray.intersectObject(surface,false)[0]?.point.y;
}
function update(x,z){
 for(let i=0;i<12;i++)floor.update(new T.Vector3(x,15,z),i/30);
}
test('both moved portal lamps reseat on visible ground through streaming LOD changes',()=>{
 for(const [x,z] of [[13,475.4],[172,385.5]]){
  const i=Array.from({length:aP.count},(_,i)=>i).find(i=>Math.abs(aP.getX(i)-x)<.001&&Math.abs(aP.getZ(i)-z)<.001);
  assert.ok(Number.isInteger(i),'original flame slot retained');
  let near;
  const cx=X0+(Math.floor((x-X0)/(G*CH))+.5)*G*CH,cz=Z0+(Math.floor((z-Z0)/(G*CH))+.5)*G*CH;
  for(const [dx,dz] of [[0,0],[cx-x+(low?-560:-650),cz-z],[0,0]]){
   update(x+dx,z+dz);
   const mesh=chunk(x,z);assert.ok(mesh.visible&&mesh.geometry.index.count>0);
   const h=Math.min(...[[0,0],[-.12,-.12],[.12,-.12],[-.12,.12],[.12,.12]].map(([a,b])=>height(mesh.geometry,x+a,z+b)));
   assert.ok(Number.isFinite(h));assert.ok(aGain.getX(i)>0);
   // Shader flame sits 2.85m over post base; base is buried 8cm.
   assert.ok(Math.abs(aP.getY(i)-(h-.08+2.85))<.002,'floating lamp');
   if(!dx)near=mesh.geometry.index.count;else assert.notEqual(mesh.geometry.index.count,near,'actually switched LOD');
   console.log('lamp',low,x,z,dx,mesh.geometry.index.count,h,aP.getY(i));
  }
 }
});
test('live terrain-editor deltas keep the portal crown and regenerated mesh synchronized',()=>{
 for(const m of mouths){
  update(m.x,m.z);
  const d=3,s=2,x=m.x+m.into*d,z=m.z+s;
  const [i,j]=F.TERRAIN.cell(m.x+4*m.into,m.z+4),q=IDX(i,j),oldBase=F.TERRAIN.base(q);
  const orig=F.SKULL_DESCENT.crown(x,z),initial=height(chunk(x,z).geometry,x,z);
  assert.ok(Math.abs(initial-orig)<.002);
  F.TERRAIN.set([[q,.35]]);
  try{
   assert.equal(F.TERRAIN.dump()[q],35);
   const edited=F.SKULL_DESCENT.crown(x,z);
   assert.notEqual(edited,orig,'saved height edit applied');
   assert.ok(Math.abs(height(chunk(x,z).geometry,x,z)-edited)<.002);
   assert.equal(F.TERRAIN.base(q),oldBase);
  }finally{F.TERRAIN.set([[q,0]]);}
  assert.ok(!(q in F.TERRAIN.dump()));
  assert.ok(Math.abs(F.SKULL_DESCENT.crown(x,z)-orig)<.002);
  assert.ok(Math.abs(height(chunk(x,z).geometry,x,z)-orig)<.002);
 }
});

test('camera boom stays above visible terrain on both outer approaches at three zooms',async()=>{
 const {createWalker}=await import('../js/onfoot/walker.js');
 const camera=new T.PerspectiveCamera(),world={ground:floor.groundAt,stand:floor.groundAt,water:floor.waterAt,blocked:floor.blocked,layer:floor.setLayer,
  camClamp(out,hx,hy,hz){const t=F.skullTunnelCam(hx,hy,hz,out.x,out.y,out.z);if(t!=null&&t<1)out.set(hx+(out.x-hx)*t,hy+(out.y-hy)*t,hz+(out.z-hz)*t);}};
 const walker=createWalker({camera,canvas:{style:{},addEventListener(){}},world,pirate:{object:new T.Group(),update(){}},touch:low,low,canExplore:()=>true});
 let min=Infinity,count=0;
 for(const m of mouths){
  update(m.x,m.z);
  for(const off of [2,3,4,5,6,7])for(const dist of [3.2,7,14])for(const angle of [-.35,0,.35]){
   const x=m.x-off*m.into,z=m.z;walker.enter(x,z,Math.PI/2*m.into+angle);
   walker.w.dist=dist;walker.snapCam();
   const c=camera.position,h=walker.w.y+1.5;
   for(let i=0;i<=30;i++){
    const t=i/30,u=x+(c.x-x)*t,v=z+(c.z-z)*t,y=h+(c.y-h)*t;
    const g=height(chunk(u,v).geometry,u,v);
    assert.ok(Number.isFinite(g));min=Math.min(min,y-g);count++;
    assert.ok(y-g>.10,[m.name,off,dist,angle,t,y-g].join(','));
   }
  }
 }
 console.log('camera samples',low,count,min);
});
