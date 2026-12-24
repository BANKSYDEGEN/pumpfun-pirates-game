import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);
globalThis.location=new URL('http://localhost/?coast=1&meadow=1');
const T=await import('three'),F=await import('../js/island/foot.js');
const {gfxFlags}=await import('../js/phoneMode.js');gfxFlags.meadow=true;
const {renderedTreeGround}=await import('../js/island/forestHorizon.js');
const ctx=new Proxy({measureText:s=>({width:10*s.length}),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})},{get:(t,k)=>t[k]??(()=>ctx)});
function el(){return {style:{},getContext:()=>ctx,addEventListener(){}};}
globalThis.Image=class {addEventListener(){}};globalThis.document={baseURI:location.href,createElement:el,createElementNS:el};globalThis.addEventListener=()=>{};
globalThis.fetch=()=>new Promise(()=>{}); // all unrelated native art requests remain offline
test('actual High terrain: lazy rooted meadow, exclusions, paint revision, body-centred XR and hide on exit',async()=>{
 const scene=new T.Scene(),mat=new T.MeshLambertMaterial(),MATS=new Proxy({},{get:()=>mat}),renderer={isWebGLRenderer:true,xr:{isPresenting:false}};
 const floor=F.createFoot({scene,MATS,OUT:MATS,low:false,atlas:{R:new Proxy({},{get:()=>[0,0,1,1]})},uTime:{value:0},uWaves:{value:0},decorHulls:false,renderer});
 const x=-110,z=20,w=new T.Vector3(x,F.H(x,z),z),cam=w.clone().add(new T.Vector3(0,1.7,3));let t=0;
 function tick(n,opts={walker:w}){for(let i=0;i<n;i++)floor.update(cam,t+=.016,opts);}
 tick(3,{});assert.equal(scene.getObjectByName('island_meadow'),undefined);
 assert.equal(F.meadowGroundAllowed(x,z),true);
 tick(20);assert.equal(scene.getObjectByName('island_meadow'),undefined);
 const flower=scene.getObjectByName('foot_flowers');assert.ok(flower?.visible);flower.onAfterRender();
 tick(3);assert.equal(scene.getObjectByName('island_meadow'),undefined);
 tick(1);await import('../js/island/meadow.js');await new Promise(r=>setImmediate(r));tick(100);
 const m=scene.getObjectByName('island_meadow');assert.ok(m?.visible);
 assert.ok(m.count>20&&m.count<=225);
 assert.equal(m.material,scene.getObjectByName('foot_flowers').material);
 const matrix=new T.Matrix4(),pos=new T.Vector3(),quat=new T.Quaternion(),scale=new T.Vector3();
 const roots=()=>Array.from({length:m.count},(_,i)=>{m.getMatrixAt(i,matrix);matrix.decompose(pos,quat,scale);return pos.clone();});
 for(const p of roots()){
   assert.equal(F.meadowGroundAllowed(p.x,p.z),true);
   assert.equal(F.waterAt(p.x,p.z,{}),null);assert.equal(F.onWalkway(p.x,p.z,.65),false);
   const {X0,Z0,G,CH}=F.TERRAIN,chunk=scene.getObjectByName('chunk_'+Math.floor((p.x-X0)/(CH*G))+'_'+Math.floor((p.z-Z0)/(CH*G)));
   assert.ok(chunk?.visible);assert.ok(Math.abs(p.y+.018-renderedTreeGround(chunk.geometry,p.x,p.z))<.0001);
 }
 const before=roots().map(p=>p.toArray());cam.x+=1;cam.z-=2;tick(10);
 assert.deepEqual(roots().map(p=>p.toArray()),before);
 const [i,j]=F.TERRAIN.cell(x,z),q=F.TERRAIN.IDX(i,j);
 F.TERRAIN.paint([[q,[6,1]]]);assert.equal(F.meadowGroundAllowed(x,z),false);tick(1);assert.equal(m.visible,false);
 F.TERRAIN.paint([[q,null]]);tick(160);
 F.applyAdminColliders({'!col_meadow_fixture':{s:'cyl',x,z,r:1.5,y0:w.y-1,y1:w.y+4}});
 tick(1);assert.equal(F.meadowGroundAllowed(x,z),false);assert.equal(m.visible,false);
 F.applyAdminColliders({});tick(160);
 renderer.xr.isPresenting=true;tick(1);assert.equal(m.visible,false);flower.onAfterRender();tick(80);assert.ok(m.count<=121);
 assert.equal(F.meadowGroundAllowed(F.LAKE.x,F.LAKE.z),false);
 assert.equal(F.meadowGroundAllowed(20,-82),false);
 gfxFlags.meadow=false;tick(1);assert.equal(m.visible,false);assert.equal(m.count,0);
 gfxFlags.meadow=true;tick(160);assert.ok(m.count>0);tick(1,{});assert.equal(m.visible,false);assert.equal(m.count,0);
 renderer.xr.isPresenting=false;const spot=new T.Vector3(-568,F.H(-568,-244.6),-244.6);
 assert.ok(F.meadowGroundAllowed(spot.x,spot.z));
 cam.copy(spot).add(new T.Vector3(0,1.7,3));tick(80,{walker:spot});
 assert.ok(m.visible&&m.count>20);for(const p of roots())assert.ok(Math.hypot(p.x-spot.x,p.z-spot.z)<5);
 console.log('actual map local field passed, initial body',w.toArray(),'post-XR cap',121);
});
