import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {seabedUniforms,openSeabedGeometry,createOpenSeabed,seabedSun,diveFloorLight} from '../js/dive/seabedLight.js';
import {createUnderwaterLook, makeGodRays} from '../js/dock/underwaterLook.js';
const fake={TERRAIN:{X0:0,Z0:0,G:4,NX:160,NZ:160,CH:80,rev:0},H:(x,z)=>-15-Math.min(3,Math.max(0,x/200))};
test('local open seabed only fills skipped and out-of-grid terrain; samples original H, no land or collider changes',()=>{
 const existing=new Set(['0,0']),g=openSeabedGeometry(fake,existing,310,120,false);
 assert.ok(g&&g.index.count>0&&g.index.count<=4608*3);
 const P=g.attributes.position,ix=g.index.array;
 for(let i=0;i<P.count;i++)assert.ok(Math.abs(P.getY(i)-(fake.H(P.getX(i),P.getZ(i))-.018))<.00001);
 for(let i=0;i<ix.length;i+=3){const x=(P.getX(ix[i])+P.getX(ix[i+1])+P.getX(ix[i+2]))/3,z=(P.getZ(ix[i])+P.getZ(ix[i+1])+P.getZ(ix[i+2]))/3;assert.ok(x>=320||x<0||z>=320||z<0);}
 assert.equal(openSeabedGeometry(fake,existing,160,160,false),null);
 const outside=openSeabedGeometry(fake,existing,810,810,true);assert.ok(outside.index.count>0&&outside.index.count<g.index.count*2);
 const root=new T.Group(),chunk=new T.Mesh(new T.BufferGeometry(),new T.MeshLambertMaterial());chunk.name='chunk_0_0';root.add(chunk);
 const update=createOpenSeabed(fake,root,true),mesh=update(315,150);assert.equal(mesh.visible,false);assert.equal(mesh.material,chunk.material);assert.equal(update(317,155),mesh);
 const geo=mesh.geometry;fake.TERRAIN.rev++;assert.equal(update(317,155),mesh);assert.notEqual(mesh.geometry,geo);
 assert.equal(root.children.length,2);
 g.dispose();outside.dispose();mesh.geometry.dispose();
});
test('shaft mesh is one draw on each tier, surface anchored, no luminous rays at night or when above sea; floor state restored',()=>{
 const low=makeGodRays(true),high=makeGodRays(false);
 assert.ok(low.isMesh&&high.isMesh);assert.equal(low.material.forceSinglePass,true);
 assert.equal(high.material.depthWrite,false);assert.ok(high.material.depthTest);
 assert.equal(low.geometry.attributes.position.count,300);assert.equal(high.geometry.attributes.position.count,588);
 const scene=new T.Scene(),sky=new T.Mesh(new T.SphereGeometry(),new T.ShaderMaterial({uniforms:{uSunVis:{value:1},uSunDir:{value:new T.Vector3(.4,.8,.4)}}}));
 scene.background=new T.Color(0x88bbee);scene.fog=new T.FogExp2(0x24414d,.004);
 const hemi=new T.HemisphereLight(0xffffff,0x336699,1.5),sun=new T.DirectionalLight(0xffffff,1.5),ocean=new T.Mesh(new T.PlaneGeometry(),new T.ShaderMaterial()),floor=new T.Mesh();floor.visible=false;
 const camera=new T.PerspectiveCamera();camera.position.set(19,-12,-3);
 const look=createUnderwaterLook({scene,sky,hemi,sun,ocean,quality:'low'});
 const group=scene.getObjectByName('underwater_atmosphere'),rays=group.getObjectByName('underwater_god_rays');
 const sample={kind:'sea',depth:12,surface:0,floor};
 look.draw(sample,camera,.12,()=>{
   scene.updateMatrixWorld(true);
   assert.ok(floor.visible&&rays.visible&&group.visible);
   assert.equal(rays.getWorldPosition(new T.Vector3()).y,0);
   assert.ok(seabedUniforms.uDiveParams.value.x>.8&&seabedUniforms.uDiveParams.value.z===1);
 });
 assert.equal(floor.visible,false);assert.equal(group.visible,false);assert.equal(seabedUniforms.uDiveParams.value.x,0);
 sky.material.uniforms.uSunVis.value=0;
 look.draw(sample,camera,.12,()=>{assert.equal(rays.visible,false);assert.equal(seabedUniforms.uDiveParams.value.z,0);});
 assert.throws(()=>look.draw(sample,camera,.12,()=>{throw Error('render');}),/render/);
 assert.equal(seabedUniforms.uDiveParams.value.x,0);assert.equal(floor.visible,false);
 look.draw(null,camera,.12,()=>{assert.equal(group.visible,false);assert.equal(floor.visible,false);});
 assert.equal(seabedSun(sky,sun).day,0);
 assert.ok(diveFloorLight(true).includes('sd<40.'));assert.ok(!diveFloorLight(true).includes('web+=.39'));assert.ok(diveFloorLight(false).includes('web+=.39'));
});
