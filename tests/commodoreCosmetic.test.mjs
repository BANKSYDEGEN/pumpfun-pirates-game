import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const gradient={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:()=>false}}};
globalThis.location={hostname:'127.0.0.1',search:'',href:'http://127.0.0.1'};
globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};
globalThis.window=globalThis;globalThis.fetch=async()=>{throw Error('Offline geometry fixture');};
globalThis.Image=class{set src(v){this.onerror?.();}};
const T=await import('three');
const {KIT}=await import('../js/shipKit.js');KIT.ready=true;
const {gfxFlags}=await import('../js/phoneMode.js');
const {compilePreview}=await import('../js/upgradeVisuals.js');
const {pvpSkin}=await import('../js/pvpSkins.js');
const {buildShip,disposeShip,makePillTexture,stretchFor,SCHEMES,setShipDetail}=await import('../js/ships.js');
const {COMMODORE}=await import('../assets/ships/pvp/unlockSkins.js');
const {commodoreCloth}=await import('../js/commodoreCloth.js');
const legacy=process.env.COMMODORE_BASE?pathToFileURL(resolve(process.env.COMMODORE_BASE,'js/')+'/'):null;
const original=legacy?{
 ships:await import(new URL('ships.js',legacy)),
 visual:await import(new URL('upgradeVisuals.js',legacy)),
 skins:await import(new URL('pvpSkins.js',legacy)),
 kit:await import(new URL('shipKit.js',legacy)),
}:null;
if(original)original.kit.KIT.ready=true;
const dims=s=>['len','baseLen','beam','depth','hitLen','deckY'].map(k=>s.userData[k]);
const vec=o=>o.position.toArray();
const guns=s=>['port','star'].map(k=>s.userData.muzzles[k].map(vec));
const station=s=>s.userData.anchors.map(o=>[o.role,o.index,o.side,...o.pos.toArray()]);
const collision=s=>{
 const u=s.userData,p=u.captainRoute?.plan,w=u.walkInfo;
 return JSON.stringify({dims:dims(s),guns:guns(s),stations:station(s),slots:u.gunSlots,obs:w?.obs,base:w?.base,door:u.captainRoute?.door?.z,opening:p?.opening,stairs:p?.hold?.stairs,lower:u.lowerMuzzles?.port?.map(vec)});
};
const src=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
test('new Commodore maps shared by Harbor NPC and existing owned unlock, no unlock/price change or Storm palette mutation',()=>{
 assert.equal(COMMODORE.id,'commodore');assert.equal(COMMODORE.price,0);assert.deepEqual(COMMODORE.unlock,{type:'harborBossKills',count:100});
 const opts=COMMODORE.shipOpts();assert.equal(opts.scheme,'commodore');assert.equal(opts.boss,true);
 assert.equal(opts.mainSailMap,commodoreCloth());assert.equal(opts.flagMap,commodoreCloth(true));
 assert.equal(opts.mainSailMap.name,'Commodore course');assert.equal(opts.flagMap.name,'Commodore standard');
 assert.equal(SCHEMES.boss.wood,0x4a3226);assert.equal(SCHEMES.boss.trim,0x4ee37a);
 assert.equal(SCHEMES.commodore.wood,0x123c34);assert.equal(SCHEMES.commodore.trim,0xe4ad53);
 assert.match(src,/const harborCommodore=big&&type==='boss'&&game.mode==='pvp'/);
 assert.match(src,/scheme: harborCommodore\?'commodore':big \? 'boss'/);
 assert.match(src,/mainSailMap:harborCommodore\?commodoreCloth\(\):null,flagMap:harborCommodore\?commodoreCloth\(true\):pillTex/);
 assert.equal(COMMODORE.parts.steel,0x1b534b);
});
test('compact canvas keeps memory lower while flag role stays unchanged',()=>{
 const old={...gfxFlags};try{
  gfxFlags.compact=false;gfxFlags.phoneMode=false;const main=commodoreCloth(),flag=commodoreCloth(true);
  assert.equal(main.image.width,1024);assert.equal(main.image.height,512);assert.equal(flag.image.width,512);
  gfxFlags.compact=true;gfxFlags.phoneMode=true;const small=commodoreCloth();
  assert.equal(small.image.width,512);assert.equal(small.image.height,256);assert.equal(commodoreCloth(true).image.width,512);
  assert.equal(commodoreCloth(),small);
 }finally{Object.assign(gfxFlags,old);}
});
for(const quality of ['low','high'])test('all seven owned Commodore hull records keep exact existing collision and muzzle geometry '+quality,()=>{
 setShipDetail(quality==='low');original?.ships.setShipDetail(quality==='low');
 for(let hull=0;hull<=6;hull++){
  const lv={hull,cannons:Math.min(hull,6),sails:hull,range:hull,armor:hull,reload:hull,rudder:hull},opt={quality,pvp:true,ownerGunDeck:true,flagMap:new T.Texture()};
  const actual=compilePreview(lv,{...opt,skin:pvpSkin('commodore')});
  let before=null;
  try{
   assert.equal(actual.userData.buildOpts.scheme,'commodore');assert.equal(actual.userData.buildOpts.boss,true);
   assert.equal(actual.userData.buildOpts.mainSailMap,commodoreCloth());assert.equal(actual.userData.buildOpts.flagMap,commodoreCloth(true));
   assert.equal(actual.userData.buildOpts.kitArt,null); // do not import geometry-changing raw installer
   if(original){before=original.visual.compilePreview(lv,{...opt,skin:original.skins.pvpSkin('commodore')});assert.equal(collision(actual),collision(before),'same collision and stations at tier '+hull);}
  }finally{disposeShip(actual);if(before)original.ships.disposeShip(before);}
 }
});
test('legacy Harbor boss skin is same geometry as stock boss, same size/gun refit combinations',()=>{
 for(const cannonsPerSide of [4,5,6,7]){
  const opt={len:19,beam:6,depth:2.8,boss:true,masts:3,aiPilly:true,hitLen:19,stretch:stretchFor(cannonsPerSide,19,1.5),lookout:true,cannonsPerSide,flagScale:1.45};
  const stock=buildShip({...opt,scheme:'boss',flagMap:makePillTexture()}),updated=buildShip({...opt,scheme:'commodore',mainSailMap:commodoreCloth(),flagMap:commodoreCloth(true)});
  try{assert.equal(collision(stock),collision(updated));assert.equal(updated.userData.buildOpts.flagMap,commodoreCloth(true));}
  finally{disposeShip(stock);disposeShip(updated);}
 }
});
