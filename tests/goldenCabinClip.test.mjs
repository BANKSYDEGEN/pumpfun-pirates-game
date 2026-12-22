import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
const gradient={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:()=>false}}};
globalThis.location={hostname:'127.0.0.1',search:'',href:'http://127.0.0.1'};
globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};
globalThis.window=globalThis;globalThis.fetch=async()=>{throw Error('Local fixture only.');};
globalThis.Image=class{set src(v){this.onerror?.();}};
const {KIT}=await import('../js/shipKit.js');
const {compilePreview}=await import('../js/upgradeVisuals.js');
const {pvpSkin}=await import('../js/pvpSkins.js');
const {disposeShip}=await import('../js/ships.js');
for(const ready of [false,true])for(let tier=0;tier<7;tier++){
  test(`Golden ${ready?'kit':'fallback'} tier ${tier} limits the trim mask to actual interior camera and exterior hull parts`,()=>{
    KIT.ready=ready;
    const build=skin=>compilePreview({hull:tier,cannons:8,sails:6,armor:6},{quality:ready?'high':'low',flagMap:new T.Texture(),skin:pvpSkin(skin),pvp:true});
    const ship=build('golden'),classic=build('classic');
    try{
      ship.updateMatrixWorld(true);
      const U=ship.userData,r=U.captainRoute.room,L=U.body.getObjectByName('pvpLift');
      const masked=[];ship.traverse(o=>{if(o.userData.goldenCabinMasked)masked.push(o);});
      assert.ok(masked.length&&masked.length<22);
      classic.traverse(o=>assert.ok(!o.userData.goldenCabinMasked));
      L.getObjectByName('captain-quarters').traverse(o=>assert.ok(!o.userData.goldenCabinMasked));
      assert.ok(masked.every(o=>!o.userData.waterMask&&o.geometry?.attributes.position));
      const mesh=masked[0], shader={
        uniforms:{},vertexShader:'#include <common>\n#include <begin_vertex>\n#include <project_vertex>',
        fragmentShader:'#include <common>\n#include <clipping_planes_fragment>'
      };
      mesh.material.onBeforeCompile(shader,{});
      assert.match(shader.vertexShader,/vGoldenCabinPoint = transformed/);
      assert.match(shader.fragmentShader,/uGoldenCabinInterior > .5/);
      assert.match(shader.fragmentShader,/discard/);
      assert.equal(shader.uniforms.uGoldenCabinBounds.value.x,r.half+.115);
      const cam=new T.PerspectiveCamera(),renderer={info:{render:{frame:1}}};
      const turn=(x,y,z)=>{
        cam.position.copy(L.localToWorld(new T.Vector3(x,y,z)));
        mesh.onBeforeRender(renderer,null,cam);
        renderer.info.render.frame++;
        return shader.uniforms.uGoldenCabinInterior.value;
      };
      assert.equal(turn(0,r.floor+1.2,r.z+r.length*.5),1);
      assert.equal(turn(r.half+2,r.floor+1.2,r.z+r.length*.5),0);
      assert.equal(turn(0,r.floor+r.height+1,r.z+r.length*.5),0);
      assert.equal(turn(0,r.floor+1.2,r.z+r.length+1),0);
      assert.deepEqual(ship.userData.muzzles.port.map(a=>a.position.toArray()),classic.userData.muzzles.port.map(a=>a.position.toArray()));
    }finally{disposeShip(ship);disposeShip(classic);}
  });
}
