import '../helpers/threeRegister.mjs';
import test from 'node:test';import A from 'node:assert/strict';import * as T from 'three';
const gradient={addColorStop(){}},ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:()=>false}}};
globalThis.location={hostname:'127.0.0.1',search:'',href:'http://127.0.0.1'};globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};globalThis.window=globalThis;globalThis.fetch=async()=>{throw Error('Local geometry fixture only.');};globalThis.Image=class{set src(v){this.onerror?.();}};
const {KIT}=await import('../../js/shipKit.js');KIT.ready=true;
const {compilePreview}=await import('../../js/upgradeVisuals.js'),{pvpSkin}=await import('../../js/pvpSkins.js'),{disposeShip}=await import('../../js/ships.js'),{deckSurfaces}=await import('../../js/dock/deckWalk.js'),{modeStats}=await import('../../js/upgrades.js');
const flagMap=new T.Texture();
const oldKegBox=q=>Math.abs(q[0]-.62)<1e-6&&Math.abs(q[1]-1.18)<1e-6&&Math.abs(q[3]-q[2]-3.7)<1e-6;
function snap(mesh){
 const u=mesh.userData, counts={meshes:0,vertices:0,indices:0},deck=deckSurfaces(u);
 mesh.traverse(o=>{if(!o.isMesh)return;counts.meshes++;counts.vertices+=o.geometry.attributes.position?.count??0;counts.indices+=o.geometry.index?.count??0;});
 const props=u.playerDeckProps.map(q=>[...q]),hold=u.captainRoute.plan.hold,stores=hold?.stores?.map(q=>({...q}))||[],guns=u.gunSlots.map(({x,y,z,sx,i})=>[x,y,z,sx,i]);
 // Compare actual local walk supports across the central aisle. There are
 // real masts / stairs / doors; do not make their collision disappear.
 const centers=[];
 for(let z=u.walkInfo.z0+.25;z<u.walkInfo.z1-.25;z+=.23){
  const deckY=u.walkInfo.deckY(z);
  for(const x of [-1.2,-.9,-.62,0,.62,.9,1.2]){
   const q=deck.at(x,z,deckY);centers.push(q?[q.stage,Math.round(q.y*1e6)]:null);
  }
 }
 return {counts,props,stores,guns,centers};
}
for(const quality of ['low','high'])for(const max of [false,true])test(quality+' '+(max?'fully fitted':'stock')+' all six hull classes: obsolete reload-4 kegs gone, no ghost collision or unrelated part change',()=>{
 for(let hull=0;hull<=6;hull++){
  const levels=max?{hull,cannons:8,sails:6,range:6,armor:6}:{hull};
  const opts={quality,flagMap,skin:pvpSkin(hull%2?'golden':'classic'),pvp:true};
  const a=compilePreview({...levels,reload:3},opts),b=compilePreview({...levels,reload:4},opts);
  try{
   const x=snap(a),y=snap(b);
   A.equal(y.props.some(oldKegBox),false,'no invisible four-keg box hull '+hull);
   A.deepEqual(y.props,x.props,'only prior powder aisle obstacle is gone');
   A.deepEqual(y.counts,x.counts,'reload 4 visual only no longer adds the four decorative kegs');
   A.deepEqual(y.stores,x.stores,'retains real hold storage & cargo');
   A.deepEqual(y.guns,x.guns,'all cannon geometry positions retained');
   A.equal(y.centers.length,x.centers.length);
   // At equivalent local sampling locations, the previous open route can
   // never become unwalkable. The compiler independently refits the hold
   // stair opening across upgrade levels; compare the top-deck route only.
   for(let i=0;i<x.centers.length;i++)if(x.centers[i]?.[0]==='deck')A.deepEqual(y.centers[i],x.centers[i],'no loss of deck support at sample '+i+' hull '+hull);
   const aStats=modeStats({levels:{...levels,reload:3}},{base:100,mul:1,boost:true}),bStats=modeStats({levels:{...levels,reload:4}},{base:100,mul:1,boost:true});
   // Unmodified upgrade rules: these are visibly different paid levels.
   A.notDeepEqual(aStats,bStats);
  }finally{disposeShip(a);disposeShip(b);}
 }
});
