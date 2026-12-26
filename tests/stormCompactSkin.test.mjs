import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';

// Actual ship compiler; local texture/canvas stand-ins only.
const gradient={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:()=>false,add(){},remove(){},toggle(){}}}};
globalThis.location={hostname:'127.0.0.1',search:'?coast=1',href:'http://127.0.0.1'};
globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};
globalThis.window=globalThis;globalThis.fetch=async()=>{throw Error('Local geometry fixture only');};
globalThis.Image=class{set src(v){this.onerror?.();}};
const {KIT}=await import('../js/shipKit.js');KIT.ready=true;
const {compilePreview}=await import('../js/upgradeVisuals.js');
const {pvpSkin}=await import('../js/pvpSkins.js');
const {disposeShip,setShipDetail}=await import('../js/ships.js');
const {shipSeed}=await import('../assets/ships/pvp/tierLooks.js');
const {deckSurfaces}=await import('../js/dock/deckWalk.js');

for(const quality of ['low','high'])for(const hull of [0,1,2,3,4,6])test(`Storm ${quality} hull ${hull}: optional tips do not suppress fitted trim and quality-specific effects`,()=>{
  setShipDetail(quality==='low');
  const warnings=[],warn=console.warn;
  console.warn=(...args)=>{warnings.push(args);warn(...args);};
  let ship;
  try{
    ship=compilePreview({hull,cannons:8,sails:6,range:6},{quality,pvp:true,skin:pvpSkin('storm'),flagMap:new T.Texture(),light:false,shadows:false});
    const u=ship.userData,masts=u.layout.mastDefs.length,solids=[],effects=[];
    ship.traverseVisible(o=>{if(o.userData.skinPart!=='storm')return;if(o.isMesh)solids.push(o);if(o.isPoints)effects.push(o);});
    assert.equal(warnings.filter(a=>String(a[0]).includes('[skin parts]')).length,0);
    assert.equal(solids.length,masts===1?1:2,'one mast has no secondary masthead light');
    assert.equal(effects.length,quality==='low'?0:2,'High retains arcs and wake, Low adds neither');
    assert.ok(solids.every(o=>o.geometry.attributes.position.count>0),'no empty or default cube meshes');
    const strake=solids.find(o=>o.material.userData.tlStorm);
    assert.ok(strake&&strake.geometry.attributes.position.count>100);
    u.netId='storm-compact-test';strake.onBeforeRender({},null,null,strake.geometry,strake.material);
    assert.equal(u.tlSeedFor,u.netId);assert.equal(u.tlSeed,shipSeed(u));
    const bay=u.walkInfo.boardingBay,p=bay.plank,S=deckSurfaces(u);
    for(const side of [-1,1])for(const x of [p.start+.15,p.rim,p.end-.15])
      assert.ok(S.layers(side*x,p.z).some(l=>l.stage==='plank'),'both real planks remain supported');
  }finally{console.warn=warn;if(ship)disposeShip(ship);}
});
