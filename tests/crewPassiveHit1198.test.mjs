import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
const root=process.env.PFP_BASE?pathToFileURL(process.env.PFP_BASE+'/'):new URL('../',import.meta.url);
const from=x=>import(new URL(x,root).href);
// Native geometry-only local V9 rigs, actual production battle adapter.
// Geometry uses authored GLB/skeleton/clip buffers; textures are deliberately
// omitted because this test concerns pose joints, not browser shading.
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {nodeDraco} from './helpers/armDraco.mjs';
import {fakeDom} from './helpers/fakeDom.mjs';
const context=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop(){}}):k==='getImageData'?(_,__,w,h)=>({data:new Uint8ClampedArray(w*h*4)}):k==='measureText'?()=>({width:4}):()=>{}});
async function geometryOnly(url){
 const u=new URL(url,'file:///'),path=u.pathname.includes('/workspace/')?u:new URL(u.pathname.slice(1),root),raw=readFileSync(path);
 const loader=new GLTFLoader().setDRACOLoader(nodeDraco).setMeshoptDecoder(MeshoptDecoder);
 loader.register(()=>({name:'geometryTest',loadMaterial:()=>Promise.resolve(new T.MeshBasicMaterial())}));
 return loader.parseAsync(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength),'');
}
const {createCrewFight,createCrewSkirmishHud,CF}=await from('js/onfoot/crewFight.js');
const unit=(x,z,slot)=>({x,z,y:0,yaw:0,speed:0,shoreSlot:slot,body:{},p:{object:new T.Group()}});
test('passive native human defenders visually react to accepted cosmetic hits without new rig, draw, or real HP changes',async t=>{
 const oldSelf=globalThis.self,oldImage=globalThis.Image,oldPath=globalThis.Path2D,oldStore=globalThis.localStorage,oldFetch=globalThis.fetch;
 t.after(()=>{for(const [k,v]of Object.entries({self:oldSelf,Image:oldImage,Path2D:oldPath,localStorage:oldStore,fetch:oldFetch})){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}});
 const dom=fakeDom({search:'?tps=0&opt=0'});dom.doc.baseURI='file:///';const create=dom.doc.createElement.bind(dom.doc);
 let text=[],loads=0;
 const ctx=new Proxy({}, {get:(_,k)=>k==='fillText'?s=>text.push(s):context[k]});
 dom.doc.createElement=(name)=>{const e=create(name);if(name==='canvas')e.getContext=()=>ctx;return e;};
 globalThis.self=globalThis;globalThis.Path2D=class{};globalThis.Image=class{set src(v){queueMicrotask(()=>this.onload?.());}};
 globalThis.localStorage={getItem:()=>null,setItem(){},removeItem(){}};
 globalThis.fetch=async()=>{throw Error('offline fixture: no network');};
 t.mock.method(GLTFLoader.prototype,'loadAsync',u=>{loads++;return geometryOnly(u);});t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture());
 const {PirateGLB}=await from('js/pirateGLB.js'),{gfxFlags}=await from('js/phoneMode.js'),{createBattle}=await from('js/onfoot/battle.js'),{loadWeaponModels,SWORD_IDS,MUSKET_IDS}=await from('js/onfoot/swords.js'),hudFn=await from('js/island/moneyMakers/pillyHud.js');
 const flags={...gfxFlags};t.after(()=>Object.assign(gfxFlags,flags));
 const scene=new T.Scene(),world={ground:()=>0},layout={footToHarbor:(x,z)=>[x,z],harborToFoot:(x,z)=>[x,z],interact:[]};
 const battle=createBattle({scene,world,layout,walker:{w:{x:0,y:0,z:0}},fnet:{peers:new Map()},camera:new T.PerspectiveCamera(),low:true});
 const measures=[];
 for(const low of [true,false]){
  Object.assign(gfxFlags,{ultra:!low,nativeTex:!low,compact:low,phoneMode:low});await loadWeaponModels(low);
  const a=unit(1,0,0),b=unit(2,0,0),caps={me:unit(0,0),rival:unit(3,0)},crews={me:[a],rival:[b]};
  for(const [i,c] of [a,b].entries()){
   const actor=await PirateGLB.create({female:!!i,body:'v9',lod:low?'lo':'hi'});assert.equal(actor.characterVersion,9);
   const fig=new T.Group();fig.name='pirate-v4';fig.userData.v4=actor;fig.add(actor.root);c.p.object.add(fig);scene.add(c.p.object);
   c.p.object.position.set(c.x,0,c.z);c.p.object.userData.gear={carrySword:SWORD_IDS[0],carryMusket:MUSKET_IDS[0]};c.fig=fig;c.actor=actor;
   actor.play('idle');actor.update(.05);actor.footState='idle';actor.footSpeed=0;
   // Existing real roster health remains independent of cosmetic strips.
   c.healthHud={hp:77,bar:{visible:false}};
  }
  b.p.object.updateMatrixWorld(true);const baseFig=b.fig.rotation.clone(),baseRoot=b.p.object.matrixWorld.clone(),startLoads=loads;
  let now=0,legal=true,trace=[],muzzles=[],hits=[],times=[];
  const hud=createCrewSkirmishHud(hudFn),realHit=hud.hit;hud.hit=(c,hp,max,prior,ally)=>{hits.push([now,c===b?'b':'a',hp,max,prior,ally]);realHit(c,hp,max,prior,ally);};
  const fight=createCrewFight({crewOf:id=>crews[id]||[],captainOf:id=>caps[id],nativeStance:true,healthHud:hud,strikeClear:()=>legal,now:()=>now,
   weaponReady:(c,mode)=>battle.followerWeaponReady(c.p.object,mode),muzzleOf:c=>{const v=battle.followerMuzzle(c.p.object);muzzles.push([now,c===b?'b':'a',c.fig.rotation.x,c.fig.rotation.z,v?.toArray()]);return v;}});
  function frame(dt=.05){
   now+=dt;
   for(const c of [a,b]){
    battle.followerStance(c.p.object,c.fight==='gun'?2:c.fight==='sword'?1:0,dt,null,false,c.skirmishPose||null);
    c.actor.update(dt);c.p.object.updateMatrixWorld(true);
   }
   const tickStart=performance.now();fight.tick(dt,now);times.push(performance.now()-tickStart);
   trace.push([now,fight.hpOf(a),fight.hpOf(b),fight.koOf(a),fight.koOf(b),a.x,a.z,b.x,b.z,a.fight??null,b.fight??null,a.skirmishPose?.shoreFlinch??null,b.skirmishPose?.shoreFlinch??null,fight.wire()]);
  }
  const engage=(attacker='me',mode='sword',target='rival')=>assert.ok(fight.engage(attacker,mode,target,now));
  const nextHit=()=>{const before=hits.length;for(let i=0;i<32&&hits.length===before;i++)frame();assert.ok(hits.length>before);};
  const restore=()=>Math.abs(b.fig.rotation.x-baseFig.x)<1e-7&&Math.abs(b.fig.rotation.z-baseFig.z)<1e-7;
  try{
   // Active attacker / passive never-armed defender. The real adapter has
   // never attached a battle wrapper to b.
   engage();nextHit();const firstTime=times.at(-1),firstCount=b.p.object.children.length;
   assert.equal(b.actor.__btWrapped,undefined);assert.equal(b.fight,undefined);
   assert.equal(fight.hpOf(b),80);assert.equal(b.healthHud.hp,77);assert.equal(firstCount,2,'figure + existing text-free health strip only');
   frame();const peak=Math.hypot(b.fig.rotation.x-baseFig.x,b.fig.rotation.z-baseFig.z);
   b.p.object.updateMatrixWorld(true);assert.ok(b.p.object.matrixWorld.equals(baseRoot),'collision root transform unchanged');
   assert.equal(b.actor.__btWrapped,undefined);assert.equal(loads,startLoads);
   for(let i=0;i<5;i++)frame();assert.ok(restore(),'lean restores on elapsed time');fight.clear();
   engage();nextHit();frame();const stillReacting=Math.abs(b.fig.rotation.x-baseFig.x);
   // Immediate active re-entry: no extra weapon created for passive hit,
   // existing legal gun pose only attaches when the fighter actually draws.
   engage('rival','gun','me');frame();assert.ok(restore());
   for(let i=0;i<15;i++)frame();assert.ok(muzzles.some(row=>row[1]==='b'));assert.ok(muzzles.filter(row=>row[1]==='b').every(row=>row[2]===baseFig.x&&row[3]===baseFig.z));
   assert.equal(loads,startLoads);
   fight.clear();
   // Since this victim now has a cached native gun rig, a passive lean
   // still restores without changing weapon/real HP.
   engage();nextHit();frame();crews.rival=[];frame();assert.ok(restore());crews.rival=[b];fight.clear();
   engage();nextHit();frame();fight.clear();assert.ok(restore());
   engage();nextHit();frame();b.shoreDead=true;frame();assert.ok(restore());b.shoreDead=false;fight.clear();
   // Denied attack cannot create a hit or lean.
   legal=false;const priorHits=hits.length;engage();for(let i=0;i<18;i++)frame();assert.equal(hits.length,priorHits);assert.ok(restore());fight.clear();legal=true;
   // Repeated accepted hits preserve the existing cosmetic KO lifecycle.
   engage();for(let i=0;i<100;i++)frame();assert.ok(fight.koOf(b)>0);assert.ok(restore());fight.clear();assert.ok(restore());
   // No label on either HUD, no captain/real roster changes.
   assert.equal(b.healthHud.hp,77);assert.equal(text.filter(s=>s==='80'||s==='60'||s==='40'||s==='20').length,0);
   measures.push({low,peak,stillReacting,firstTime,frameMedian:times.slice().sort((u,v)=>u-v)[Math.floor(times.length/2)]});
   console.log('trace '+JSON.stringify({low,trace,hits,muzzles,loads:startLoads,afterLoads:loads}));
  }finally{fight.clear();for(const c of [a,b]){c.p.object.removeFromParent();c.actor.mixer?.stopAllAction();}}
 }
 console.log('metrics '+JSON.stringify(measures));
 for(const m of measures)assert.ok(m.peak>.08&&m.stillReacting>.06,'passive visible hit reaction');
});

// Two existing cosmetic attackers may legitimately hit the same passive
// victim inside its .2s visual reaction. A repeated hit must not accumulate
// tilt, and no visual effect may survive the encounter or disappear cleanup.
test('fresh hit during passive lean restarts only visual reaction, exactly restores nonzero authored rotation',()=>{
 const a=unit(1,0,0),b=unit(2,0,0),d=unit(2,1,0),caps={me:unit(0,0),rival:unit(3,0),extra:unit(2,2)},crews={me:[a],rival:[b],extra:[d]};
 const fig=new T.Group();fig.name='pirate-v4';fig.userData.v4={};fig.rotation.set(.032,.023,-.047);b.p.object.add(fig);const initial=fig.rotation.clone();
 const root=b.p.object.rotation.clone(),fight=createCrewFight({crewOf:id=>crews[id]||[],captainOf:id=>caps[id],nativeStance:true});
 let now=0;const frame=()=>{now+=.05;fight.tick(.05,now);},restored=()=>fig.rotation.equals(initial);
 fight.engage('me','sword','rival',now);frame();frame();const first=fig.rotation.x-initial.x;
 fight.engage('extra','sword','rival',now);frame();frame();const second=fig.rotation.x-initial.x;
 assert.equal(fight.hpOf(b),60);assert.equal(fight.log.length,2);assert.ok(b.p.object.rotation.equals(root));
 for(let i=0;i<5;i++)frame();assert.ok(restored(),'restores exact nonzero authored orientation after overlap');
 fight.clear();fight.engage('me','sword','rival',now);frame();frame();crews.rival=[];frame();assert.ok(restored());
 assert.ok(first<-.06&&Math.abs(first-second)<1e-7,'same envelope restarts, never accumulates');
});
