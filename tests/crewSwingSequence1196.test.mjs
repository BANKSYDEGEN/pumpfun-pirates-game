import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
const root=process.env.PFP_BASE?pathToFileURL(process.env.PFP_BASE+'/'):new URL('../',import.meta.url);
const from=x=>import(new URL(x,root).href);
const {createShoreCrewCombat,SHORE_CREW}=await from('js/onfoot/shoreCrew.js');
const {createCrewFight,CF}=await from('js/onfoot/crewFight.js');
const unit=(x,z,slot)=>({x,z,y:0,yaw:0,speed:0,shoreSlot:slot,body:{},p:{object:{visible:true,userData:{},rotation:{x:0}}}});
function shoreFixture(){
 const p=unit(0,0),crew=[unit(-2,0,0),unit(0,2,1),unit(2,0,2)],foes=[unit(-3,0),unit(0,3),unit(3,0)],marks=[],shots=[];
 const world={ground:()=>0,water:()=>null,blocked:()=>false,rayTrees:()=>null};
 let now=0,weapon=1,safe=false;const F={list:crew,hurtShore:()=>true};
 const targets=foes.map((actor,i)=>({actor,hit:(c,n)=>{marks.push([now,c.shoreSlot,i,n]);return true;},shoot:c=>{shots.push([now,c.shoreSlot,i]);return true;}}));
 const combat=createShoreCrewCombat({world,followers:()=>F,player:()=>p,enabled:()=>true,safe:()=>safe,weapon:()=>weapon,targets:()=>targets});
 function run(frames){for(let k=0;k<frames;k++){now++;combat.tick(.05);}}
 return {crew,foes,marks,shots,combat,run,now:()=>now,setWeapon:w=>weapon=w,setSafe:v=>safe=v};
}
function commitTrace(f,frames=160){
 const prior=[0,0,0],starts=[[],[],[]],last=[1,1,1],stable=[];
 for(let k=0;k<frames;k++){
  f.run(1);
  for(let i=0;i<3;i++){
   const c=f.crew[i],wind=c.shoreWind||0,seq=c.shoreSwingSeq??1;
   if(wind&&!prior[i]){starts[i].push({frame:f.now(),seq});last[i]=seq;}
   if(wind||c.shoreStrike){stable.push(seq===last[i]);}
   prior[i]=wind;
  }
 }
 return {starts,stable,marks:f.marks};
}
test('actual human PvE sword windup alternates authored visual cuts per stable slot, no altered contacts',()=>{
 const f=shoreFixture(),trace=commitTrace(f);
 console.log('shore trace',JSON.stringify(trace.starts),JSON.stringify(trace.marks));
 assert.ok(trace.stable.every(Boolean),'never change sequence during windup or follow-through');
 for(let i=0;i<3;i++){
  assert.ok(trace.starts[i].length>=3);
  assert.equal(trace.starts[i][0].seq,i%2+1);
  for(let j=1;j<trace.starts[i].length;j++)assert.equal(trace.starts[i][j].seq,3-trace.starts[i][j-1].seq);
 }
 assert.ok(f.marks.every(([frame,i,j,n])=>i===j&&n===12));
 const before=f.marks.length,seq=f.crew.map(c=>c.shoreSwingSeq);
 f.combat.command('regroup');f.run(24);assert.equal(f.marks.length,before);assert.deepEqual(f.crew.map(c=>c.shoreSwingSeq),seq);
 // Existing switch to gun does not advance sword sequence.
 f.combat.command('attack');f.setWeapon(2);
 for(let i=0;i<3;i++){f.foes[i].x=f.crew[i].x+(i===0?-6:i===2?6:0);f.foes[i].z=f.crew[i].z+(i===1?6:0);}
 f.run(60);assert.ok(f.shots.length>0);assert.deepEqual(f.crew.map(c=>c.shoreSwingSeq),seq);
});
test('accepted cosmetic crew-vs-crew slashes alternate per slot; rejected strikes and musket never change it/wire',()=>{
 const mine=[unit(-2,0,0),unit(0,2,1),unit(2,0,2)],theirs=[unit(-3,0,0),unit(0,3,1),unit(3,0,2)];
 const cap={me:unit(0,0),rival:unit(0,4)};let tick=0;
 const crews={me:mine,rival:theirs},rows=[[],[],[]];let legal=true;
 const fight=createCrewFight({crewOf:id=>crews[id]||[],captainOf:id=>cap[id],nativeStance:true,strikeClear:()=>legal,now:()=>tick*.05});
 fight.engage('me','sword','rival');
 for(let i=0;i<56;i++){tick++;const start=fight.log.length;fight.tick(.05,tick*.05);for(const l of fight.log.slice(start))rows[l.i].push([tick,mine[l.i].skirmishPose.shoreSwingSeq??1]);}
 console.log('cosmetic trace',JSON.stringify(rows),JSON.stringify(fight.log.map(x=>[x.t,x.kind,x.i,x.target])));
 assert.deepEqual(fight.wire(),{cm:2,ct:'rival'});
 for(let i=0;i<3;i++){
  assert.ok(rows[i].length>=3);
  assert.equal(rows[i][0][1],i%2+1);
  for(let j=1;j<rows[i].length;j++)assert.equal(rows[i][j][1],3-rows[i][j-1][1]);
 }
 const seq=mine.map(c=>c.skirmishPose.shoreSwingSeq),log=fight.log.length;
 legal=false;for(let j=0;j<22;j++){tick++;fight.tick(.05,tick*.05);}
 assert.equal(fight.log.length,log);assert.deepEqual(mine.map(c=>c.skirmishPose.shoreSwingSeq),seq);
 legal=true;fight.setMode('me','gun');for(let j=0;j<12;j++){tick++;fight.tick(.05,tick*.05);}
 assert.ok(fight.log.slice(log).every(x=>x.kind==='shot'));
 assert.deepEqual(fight.wire(),{cm:1,ct:'rival'});
 assert.ok(mine.every(c=>c.skirmishPose.shoreSwingSeq==null));
});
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
test('actual native V9 follower adapter renders both legal authored cuts, same guard/hit clock and real sword attachment',async t=>{
 const oldSelf=globalThis.self,oldImage=globalThis.Image,oldPath=globalThis.Path2D,oldStore=globalThis.localStorage,oldFetch=globalThis.fetch;
 t.after(()=>{for(const [k,v]of Object.entries({self:oldSelf,Image:oldImage,Path2D:oldPath,localStorage:oldStore,fetch:oldFetch})){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}});
 const dom=fakeDom({search:'?tps=0&opt=0'});
 dom.doc.baseURI='file:///';const create=dom.doc.createElement.bind(dom.doc);
 dom.doc.createElement=(name)=>{const e=create(name);if(name==='canvas')e.getContext=()=>context;return e;};
 globalThis.self=globalThis;globalThis.Path2D=class{};globalThis.Image=class{set src(v){queueMicrotask(()=>this.onload?.());}};
 globalThis.localStorage={getItem:()=>null,setItem(){},removeItem(){}};
 globalThis.fetch=async()=>{throw Error('offline fixture: no network');};
 t.mock.method(GLTFLoader.prototype,'loadAsync',geometryOnly);t.mock.method(T.TextureLoader.prototype,'load',()=>new T.Texture());
 const {PirateGLB}=await from('js/pirateGLB.js'),{gfxFlags}=await from('js/phoneMode.js'),{createBattle,ARENA}=await from('js/onfoot/battle.js'),{loadWeaponModels,SWORD_IDS,MUSKET_IDS}=await from('js/onfoot/swords.js');
 const flags={...gfxFlags};t.after(()=>Object.assign(gfxFlags,flags));
 const scene=new T.Scene(),world={ground:()=>0},layout={footToHarbor:(x,z)=>[x,z],harborToFoot:(x,z)=>[x,z],interact:[]};
 const battle=createBattle({scene,world,layout,walker:{w:{x:0,y:0,z:0}},fnet:{peers:new Map()},camera:new T.PerspectiveCamera(),low:true});
 const f=shoreFixture(),trace=commitTrace(f);const realSeqs=trace.starts[0].slice(0,2).map(x=>x.seq);
 for(const low of [true,false]){
  Object.assign(gfxFlags,{ultra:!low,nativeTex:!low,compact:low,phoneMode:low});
  await loadWeaponModels(low);
  for(const female of [false,true]){
   const p=await PirateGLB.create({female,body:'v9',lod:low?'lo':'hi'});assert.equal(p.characterVersion,9);
   const obj=new T.Group(),fig=new T.Group();fig.name='pirate-v4';fig.userData.v4=p;fig.add(p.root);obj.add(fig);scene.add(obj);obj.userData.gear={carrySword:SWORD_IDS[0],carryMusket:MUSKET_IDS[0]};
   p.play('idle');p.update(.05);p.footState='idle';p.footSpeed=0;
   for(const hand of ['L','R']){
    obj.userData.gear.carryHand=hand;
    const arm=p.scene.getObjectByName('forearm'+hand)||p.scene.getObjectByName('forearm.'+hand);assert.ok(arm);
    const hp=battle.me.hp,seq=battle.me.seq;
    const sample=(s,which)=>{
      // Remote cosmetic adapter uses same native code and explicit carry
      // hand; the local combat samples above supply the committed seq.
      const st=s<=ARENA.sword.hitAt/ARENA.sword.dur?
        {shoreWind:.55*(1-s*ARENA.sword.dur/ARENA.sword.hitAt),shoreDraw:.55}:{shoreStrike:.31*(1-(s*ARENA.sword.dur-ARENA.sword.hitAt)/(ARENA.sword.dur-ARENA.sword.hitAt))};
      if(Math.abs(s-ARENA.sword.hitAt/ARENA.sword.dur)<1e-9){st.shoreWind=0;st.shoreStrike=.31;}
      if(s===1)st.shoreStrike=1e-8;
      assert.ok(battle.followerStance(obj,1,.1,null,false,{...st,shoreSwingSeq:which,remote:true}));
      assert.ok(battle.followerWeaponReady(obj,'sword'));p.update(0);obj.updateMatrixWorld(true);
      const held=arm.children.find(q=>q.isMesh&&q.visible);assert.ok(held,'real drawn sword attached to chosen forearm');
      return arm.getWorldQuaternion(new T.Quaternion());
    };
    const guardA=sample(0,realSeqs[0]),guardB=sample(0,realSeqs[1]);
    const windA=sample(.28,realSeqs[0]),windB=sample(.28,realSeqs[1]);
    const hitA=sample(ARENA.sword.hitAt/ARENA.sword.dur,realSeqs[0]),hitB=sample(ARENA.sword.hitAt/ARENA.sword.dur,realSeqs[1]);
    const endA=sample(1,realSeqs[0]),endB=sample(1,realSeqs[1]);
    console.log('native',JSON.stringify({low,female,hand,seqs:realSeqs,guard:guardA.angleTo(guardB),wind:windA.angleTo(windB),hit:hitA.angleTo(hitB),end:endA.angleTo(endB)}));
    assert.ok(guardA.angleTo(guardB)<.005&&endA.angleTo(endB)<.005,'same guard endpoints');
    assert.ok(windA.angleTo(windB)>.4,'visible distinct native windup');
    assert.ok(hitA.angleTo(hitB)<.5,'same mid-contact phase, close authored blade orientation');
    assert.equal(battle.me.hp,hp);assert.equal(battle.me.seq,seq);
   }
   obj.removeFromParent();p.mixer?.stopAllAction();
  }
 }
});
