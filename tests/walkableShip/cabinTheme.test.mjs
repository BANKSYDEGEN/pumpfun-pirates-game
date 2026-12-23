import '../helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
const gradient={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:()=>false}}};
globalThis.location={hostname:'127.0.0.1',search:'',href:'http://127.0.0.1'};
globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};
globalThis.window=globalThis;globalThis.fetch=async()=>{throw Error('Local geometry fixture only.');};
globalThis.Image=class{set src(v){this.onerror?.();}};
const {KIT}=await import('../../js/shipKit.js');
KIT.ready=true; // Exercise the authored player structure; optional hero art renders procedural defaults.
const {compilePreview,TRAITS}=await import('../../js/upgradeVisuals.js');
const {pvpSkin}=await import('../../js/pvpSkins.js');
const {makeBoarding}=await import('../../js/shipAccess.js');
const {deckSurfaces,mountDeckSurface}=await import('../../js/dock/deckWalk.js');
const {disposeShip}=await import('../../js/ships.js');
const {gunList}=await import('../../js/upgrades.js');

const {crewLodOf,prepareLowerGunners,setLowerGunnersVisible,applyShipCrewRoster,setCrewQuality}=await import('../../js/crew.js');
const {cleanRoster}=await import('../../js/shipCrewRoster.js');
const options=(quality,skin='classic',pvp=true)=>({quality,ownerGunDeck:true,flagMap:new T.Texture(),skin:pvpSkin(skin),pvp});

const {applyCabinTheme,applyCabinDecor,cabinPalette,CABIN_DECOR,setCabinDecorStyle,cabinDecorStyle,cabinDecorSaved,clearCabinDecorSession}=await import('../../js/quartersFinish.js');
for(const quality of ['low','high'])test('actual seven hull records: '+quality+' matching cabin and movable chart preserve geometry and access',()=>{
 for(let h=0;h<=6;h++){
  const ship=compilePreview({hull:h},options(quality));
  try{
   const u=ship.userData,r=u.captainRoute,p=r.plan,f=ship.getObjectByName('quarters.fittings'),chart=ship.getObjectByName('quarters.chart-display'),g=f.geometry,stock=f.userData.cabinMaterial;
   assert(chart);assert.equal(chart.position.y,0);
   const S=deckSurfaces(u);
   const snapshots=[];for(let x=-p.w+.1;x<p.w;x+=.2)for(let z=p.z+.1;z<p.end;z+=.2)snapshots.push([x,z,JSON.stringify(S.layers(x,z))]);
   for(const skin of ['classic','golden','ghost','diamond','celestial','sunking','poseidon','opal']){
    assert(applyCabinTheme(ship,pvpSkin(skin),null));
    assert.notEqual(f.material,stock);assert.equal(f.geometry,g);assert.equal(f.userData.cabinMaterial,stock);
    const fake={vertexShader:'#include <begin_vertex>',fragmentShader:['#include <color_fragment>','#include <roughnessmap_fragment>','#include <metalnessmap_fragment>','#include <normal_fragment_maps>','#include <opaque_fragment>'].join('\n'),uniforms:{}};
    f.material.onBeforeCompile(fake,null);
    assert.equal(fake.uniforms.qElite.value,cabinPalette(pvpSkin(skin),null).elite);
    assert(fake.fragmentShader.includes('cabinFabric'));assert(fake.fragmentShader.includes('qShipTrim,threadGold'));
    for(const spec of CABIN_DECOR){
     assert(applyCabinDecor(ship,spec.id));
     assert.equal(chart.position.y,spec.chart);chart.geometry.computeBoundingBox();
     const b=chart.geometry.boundingBox;assert(b.max.y+spec.chart<r.room.height-.15);
     const props=ship.getObjectByName('cabin-decor-props');
     assert.equal(!!props,!!spec.crest);
     if(props){const bounds=new T.Box3();props.traverse(o=>{if(o.geometry){o.geometry.computeBoundingBox();bounds.union(o.geometry.boundingBox.clone().translate(o.position));}});assert(bounds.min.y>2.32&&bounds.max.y<r.room.height);assert(bounds.min.z>=p.l-.21);}
    }
   }
   for(const [x,z,before] of snapshots)assert.equal(JSON.stringify(S.layers(x,z)),before);
   assert(applyCabinTheme(ship,pvpSkin('classic'),{hull:'#365676',trim:'#aeb8ba',sails:'#e6dbc6'}));
   assert.equal(ship.getObjectByName('captain-quarters').userData.theme.trim.getHexString(),'aeb8ba');
  }finally{disposeShip(ship);}
 }
});
test('layout storage scoped per wallet and guest; rebuild receives stored choice',()=>{
 const a='A'.repeat(32),b='B'.repeat(32),mem=new Map(),store={getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)};
 const s=compilePreview({hull:0},options('low'));
 try{
  assert(setCabinDecorStyle(s,'gallery',a,store));assert.equal(cabinDecorSaved(a,store),'gallery');assert.equal(cabinDecorStyle(b,store),'original');
  clearCabinDecorSession();assert.equal(cabinDecorStyle(a,store),'gallery');
  assert(setCabinDecorStyle(s,'port-compass',null,store));assert.equal(cabinDecorStyle(null,store),'port-compass');assert.equal(mem.size,1);
  assert(!setCabinDecorStyle(s,'unknown',a,store));
 }finally{disposeShip(s);}
});
