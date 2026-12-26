import './helpers/threeRegister.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
// Record the actual canvas paint commands (native QA checks pixels separately).
globalThis.Image=class{set src(v){queueMicrotask(()=>this.onerror?.());}};
function canvas(){
 const c={width:64,height:64,style:{},ops:[],getContext(){return ctx;}};
 const ctx=new Proxy({},{get(_,k){
  if(k==='createLinearGradient'||k==='createRadialGradient')return()=>({addColorStop(){}});
  if(k==='getImageData')return (_,__,w,h)=>({data:new Uint8ClampedArray(w*h*4)});
  if(k==='measureText')return()=>({width:10});
  return (...args)=>{if(c.width===128&&c.height===128)c.ops.push([String(k),...args])};
 },set(_,k,value){if(c.width===128&&c.height===128)c.ops.push(['set',String(k),value]);return true;}});
 return c;
}
globalThis.document={createElement:canvas};
const {Texture}=await import('three');
const {compilePreview}=await import('../js/upgradeVisuals.js');
const {setShipDetail,disposeShip}=await import('../js/ships.js');
const {getSkin}=await import('../js/skins.js');await import('../js/skinLooks.js');
const originalLowMask='07bffc6eaf7289c64210d12b847825afde5c17cf5187159fbc7bf608352615f2';
const digest=ops=>createHash('sha256').update(JSON.stringify(ops)).digest('hex');
function build(quality,id,pvp,levels={}){
 setShipDetail(quality==='low');
 const ship=compilePreview(levels,{quality,pvp,skin:getSkin(id),flagMap:new Texture(),light:false,shadows:false}),maps=new Set();
 ship.traverse(o=>{const m=o.material;if(!o.geometry||m?.alphaMap?.image?.width!==128||m.alphaMap.image.height!==128||!m.alphaMap.image.ops.length)return;
   maps.add(m.alphaMap);assert.equal(m.alphaTest,.5);assert.equal(m.transparent,true);assert.equal(m.depthWrite,false);
 });
 const meta=[ship.userData.key,ship.userData.hitLen,ship.userData.len,ship.userData.sails.length];
 disposeShip(ship);return {maps,meta};
}
test('ghost sail texture is high-only, stable per tier, shared by Waves and PvP without contaminating Classic',()=>{
 const h=build('high','ghost',true),l=build('low','ghost',true);
 assert.equal(h.maps.size,1);assert.equal(l.maps.size,1);
 const [high]=h.maps,[low]=l.maps;assert.notEqual(high,low);
 assert.notEqual(digest(high.image.ops),originalLowMask);
 assert.equal(digest(low.image.ops),originalLowMask);
 const h2=build('high','ghost',false,{hull:2,sails:3}), l2=build('low','ghost',false,{hull:2,sails:3});
 assert.equal([...h2.maps][0],high);assert.equal([...l2.maps][0],low);
 assert.equal(build('high','classic',true).maps.size,0);
});
