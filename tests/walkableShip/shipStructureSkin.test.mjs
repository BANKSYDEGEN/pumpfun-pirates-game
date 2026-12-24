import '../helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
const grad={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>grad:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:()=>false}}};
globalThis.location={hostname:'127.0.0.1',search:'',href:'http://127.0.0.1'};
globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};
globalThis.window=globalThis;globalThis.fetch=async()=>{throw Error('Local geometry fixture only.');};
globalThis.Image=class{set src(v){this.onerror?.();}};
const {KIT}=await import('../../js/shipKit.js');
KIT.ready=true;
const {compilePreview}=await import('../../js/upgradeVisuals.js');
const {pvpSkin}=await import('../../js/pvpSkins.js');
const {disposeShip}=await import('../../js/ships.js');
const {applyCabinTheme,cabinPalette}=await import('../../js/quartersFinish.js');
const fake=()=>({vertexShader:'#include <begin_vertex>',fragmentShader:['#include <color_fragment>','#include <roughnessmap_fragment>','#include <metalnessmap_fragment>','#include <normal_fragment_maps>','#include <opaque_fragment>'].join('\n'),uniforms:{}});
const selectors=mesh=>{
  const uv=mesh.geometry.attributes.uv,pos=mesh.geometry.attributes.position;
  const counts={wood:0,floor:0,lowerWood:0,lowerFloor:0,stockWood:0,metal:0};
  for(let i=0;i<uv.count;i++){
    const kind=Math.floor(uv.getX(i)/2);
    if(kind===10){counts.wood++;if(pos.getY(i)<-.2)counts.lowerWood++;}
    if(kind===16){counts.floor++;if(pos.getY(i)<-.2)counts.lowerFloor++;}
    if(kind===0)counts.stockWood++;
    if(kind===1)counts.metal++;
    assert.ok([0,1,2,3,4,5,6,7,8,9,10,16].includes(kind));
  }
  return counts;
};
for(const q of ['low','high'])test(q+' compact and max: structural wood skin follows selected vessel; moving leaves, metalwork and furniture preserved',()=>{
  for(const hull of [0,6]){
    const build=skin=>compilePreview({hull},{quality:q,ownerGunDeck:true,pvp:true,flagMap:new T.Texture(),skin:pvpSkin(skin)});
    const ship=build('classic'), other=build('opal');
    try{
      const fitting=ship.getObjectByName('quarters.fittings'),f=fitting.geometry;
      const c=selectors(fitting);assert(c.wood&&c.floor&&c.metal&&c.stockWood);
      if(hull===6)assert(c.lowerFloor&&c.lowerWood);
      const names=['portLeaf','starboardLeaf','store.left','store.right'];
      const leaves=names.map(n=>ship.getObjectByName(n)).filter(Boolean);
      assert.equal(leaves.length,hull===6?4:2);
      for(const leaf of leaves){const n=selectors(leaf);assert(n.wood&&n.metal);assert.equal(n.stockWood,0);assert.equal(leaf.material,leaf.userData.cabinMaterial);}
      const otherFitting=other.getObjectByName('quarters.fittings');
      assert.equal(otherFitting.geometry,f);
      const otherFake=fake();otherFitting.material.onBeforeCompile(otherFake,null);
      assert.equal(otherFake.uniforms.qShipFilm.value,2);
      for(const id of ['midnight','diamond','opal','celestial','ghost','classic']){
        const skin=pvpSkin(id),theme=cabinPalette(skin,null);
        assert(applyCabinTheme(ship,skin,null));
        assert.equal(fitting.geometry,f);
        const shader=fake();fitting.material.onBeforeCompile(shader,null);
        assert.equal(shader.uniforms.qStructureOn.value,Number(theme.structure));
        assert.equal(shader.uniforms.qShipFilm.value,theme.film);
        assert.equal(shader.uniforms.qShipBoards.value.getHex(),theme.boards.getHex());
        assert.equal(shader.uniforms.qShipDeck.value.getHex(),theme.deck.getHex());
        assert(shader.vertexShader.includes('qStructure=step(10.,encoded)'));
        assert(shader.fragmentShader.includes('if(qStructureOn>.5 && qStructure>.5)'));
        for(const leaf of leaves){
          assert.equal(leaf.material===leaf.userData.cabinMaterial,id==='classic');
          assert.equal(leaf.geometry,other.getObjectByName(leaf.name).geometry);
        }
        assert.equal(otherFake.uniforms.qShipFilm.value,2);
      }
      assert.equal(ship.getObjectByName('quarters.glass').material,ship.getObjectByName('quarters.glass').userData.cabinMaterial);
    }finally{disposeShip(ship);disposeShip(other);}
  }
});
