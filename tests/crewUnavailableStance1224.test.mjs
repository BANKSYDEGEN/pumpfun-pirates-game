import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {readFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
register('./helpers/threeLoader.mjs',import.meta.url);
const root=process.env.PFP_BASE?pathToFileURL(process.env.PFP_BASE+'/'):new URL('../',import.meta.url);
const tier=process.env.PFP_CREW_UNAVAILABLE_TIER;
const {createCrewFight}=await import(new URL('js/onfoot/crewFight.js',root));
if(!tier){
 for(const quality of ['low','high'])test(quality+' actual native local skirmish actor resumes normal follow while airborne and rejoins same fight',()=>{
  const out=execFileSync(process.execPath,[fileURLToPath(import.meta.url)],{env:{...process.env,PFP_CREW_UNAVAILABLE_TIER:quality},encoding:'utf8'});
  assert.match(out,/native excluded actor/);console.log(out.trim().split('\n').find(s=>s.includes('native excluded actor')));
 });
 test('only already-excluded members of own native skirmish retire its stale stance',()=>{
  const unit=(x,z)=>({x,z,y:0,yaw:0,speed:0,body:{},p:{object:{visible:true,userData:{},rotation:{x:0}}}});
  function fixture({owner='me',nativeStance=true}={}){
   let t=0;const mine=[unit(1,0),unit(1,2),unit(1,-2)],foe=[unit(2,0),unit(2,2),unit(2,-2)],caps={[owner]:unit(0,0),rival:unit(4,0)};const crews={[owner]:mine,rival:foe};
   const cf=createCrewFight({crewOf:id=>crews[id],captainOf:id=>caps[id],now:()=>t,nativeStance,walkBlocked:()=>false});
   cf.engage(owner,'sword','rival',t);
   const tick=()=>{t+=.05;cf.tick(.05,t);};tick();return {cf,mine,foe,crews,tick};
  }
  for(const mode of ['air','swim','climb','zip','shoreDead','spectating','hidden','departed','canoeSeat']){
   const f=fixture(),c=f.mine[1],pose=c.skirmishPose;assert.equal(c.fight,'sword');assert.ok(pose?.skirmish);
   const restore=mode==='hidden'?(c.p.object.visible=false,()=>c.p.object.visible=true):mode==='departed'?(f.crews.me=[f.mine[0],f.mine[2]],()=>f.crews.me=f.mine):mode==='canoeSeat'?(c.p.object.userData.canoeSeat=true,()=>delete c.p.object.userData.canoeSeat):
    ['air','swim','climb'].includes(mode)?(c.body[mode]=true,()=>delete c.body[mode]):(c[mode]=true,()=>delete c[mode]);
   const before=[c.x,c.z,c.y,c.speed,f.cf.hpOf(c)],log=f.cf.log.length;
   f.tick();
   assert.deepEqual([c.x,c.z,c.y,c.speed,f.cf.hpOf(c)],before,mode+' excluded actor position and HP unchanged by combat tick');
   assert.equal(c.fight,null,mode);assert.equal(c.skirmishPose,null,mode);
   assert.ok(f.cf.active&&f.cf.wire().cm===2);assert.ok(f.mine[0].fight==='sword'&&f.mine[2].fight==='sword');
   assert.ok(f.cf.log.slice(log).every(e=>e.victim&&f.foe.includes(e.victim)));
   restore();f.tick();assert.equal(c.fight,'sword');assert.ok(c.skirmishPose?.skirmish);assert.notEqual(c.skirmishPose,pose);
   f.cf.clear();assert.equal(c.skirmishPose,null);assert.equal(c.fight,null);
  }
  // This independently owned PVE stance is never cleared by the local
  // native skirmish cleanup, even on an unavailable actor.
  const pve=fixture(),c=pve.mine[1];c.shoreFight=true;c.fight='gun';c.shoreAim=.41;c.shoreStrike=.21;c.body.air=true;
  pve.tick();assert.equal(c.shoreFight,true);assert.equal(c.fight,'gun');assert.equal(c.shoreAim,.41);assert.equal(c.shoreStrike,.21);assert.equal(c.skirmishPose,null);
  // Existing remote, legacy and ordinary eligible actor behavior is not changed.
  for(const opt of [{owner:'peer'},{nativeStance:false}]){
   const f=fixture(opt),q=f.mine[1],pose=q.skirmishPose;q.body.air=true;f.tick();assert.equal(q.fight,'sword');assert.equal(q.skirmishPose,pose);assert.equal(f.mine[0].fight,'sword');
  }
 });
}else await run(tier==='low');
async function run(low){
 const T=await import('three'),{GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js'),{MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js');
 const {nodeDraco}=await import('./helpers/armDraco.mjs'),{fakeDom}=await import('./helpers/fakeDom.mjs');
 const {doc}=fakeDom();doc.baseURI='file:///';globalThis.self=globalThis;
 const create=doc.createElement;doc.createElement=tag=>{const el=create(tag);if(tag==='canvas')el.getContext=()=>new Proxy({}, {get:(_,k)=>k==='getImageData'?(_,__,w,h)=>({data:new Uint8ClampedArray(w*h*4)}):k==='createLinearGradient'?()=>({addColorStop(){}}):()=>{}});return el;};
 globalThis.Image=class{set src(s){queueMicrotask(()=>this.onload?.())}};
 GLTFLoader.prototype.loadAsync=async url=>{const src=readFileSync(new URL(new URL(url,'file:///').pathname.slice(1),root));const loader=new GLTFLoader().setDRACOLoader(nodeDraco).setMeshoptDecoder(MeshoptDecoder);loader.register(()=>({name:'geom',loadMaterial:()=>Promise.resolve(new T.MeshBasicMaterial())}));return loader.parseAsync(src.buffer.slice(src.byteOffset,src.byteOffset+src.byteLength),'');};
 T.TextureLoader.prototype.load=()=>new T.Texture();
 const {createFollowers}=await import(new URL('js/onfoot/followers.js',root)),{jumpBody}=await import(new URL('js/onfoot/physics.js',root)),{gfxFlags}=await import(new URL('js/phoneMode.js',root)),{setCrewLoadout}=await import(new URL('js/crewLoadout.js',root));
 Object.assign(gfxFlags,{ultra:false,compact:low,phoneMode:low,nativeTex:!low});setCrewLoadout({crewhat:'none',crewoutfit:'shirtless',crewpants:'classic_pants',crewboots:'boots_classic'});
 const W={x:0,y:0,z:0,yaw:0,jumps:0,speed:0},world={ground:()=>0,water:()=>null,deckAt:()=>null,blocked:()=>false};
 const scene=new T.Scene(),mirrors=[];
 const team=createFollowers({scene,world,walker:{w:W},low,stageLocal:true,shoreRoster:{health:()=>100},lookSeedOf:i=>i,mirror:(o,dt,suppress,fight,shore)=>{mirrors.push({uuid:o.uuid,suppress,fight,shore:!!shore});return false}});
 for(let i=0;i<5;i++)team.prepareNext();
 for(let i=0;i<200&&!team.list.every(c=>c.p.viewLook.v4?.gearKey);i++)await new Promise(r=>setImmediate(r));
 assert.ok(team.list.every(c=>c.p.viewLook.v4?.gearKey&&c.p.viewLook.v4.v7));team.enter(true);for(let i=0;i<12;i++)team.update(.05);
 const crew=team.list,cap=W,foe={x:0,y:0,z:-5},rival=crew.map(c=>({x:c.x+1.1,y:0,z:c.z,p:{object:new T.Group()},yaw:0,speed:0}));
 let t=0;const cf=createCrewFight({crewOf:id=>id==='me'?crew:rival,captainOf:id=>id==='me'?cap:foe,walkBlocked:world.blocked,now:()=>t,nativeStance:true});
 cf.engage('me','sword','rival',t);for(let i=0;i<4;i++){team.update(.05);t+=.05;cf.tick(.05,t);}
 const target=crew[1],old={x:target.x,z:target.z,rig:target.p.viewLook.v4,wrapper:target.p.object,pose:target.skirmishPose};
 assert.equal(target.fight,'sword');assert.ok(old.pose?.skirmish);assert.ok(jumpBody(target.body,.8));
 let last=[target.x,target.z],steps=0,airTravel=0,first=0,stale=0;const samples=[];
 for(let i=0;i<10;i++){
  team.update(.05);t+=.05;cf.tick(.05,t);
  const m=mirrors.findLast(m=>m.uuid===target.p.object.uuid);
  const a={others:crew.filter(c=>c!==target).map(c=>({x:c.x,z:c.z,y:c.y,fight:c.fight,pose:{...c.skirmishPose},hp:cf.hpOf(c)})),rivalHp:rival.map(c=>cf.hpOf(c)),
   log:cf.log.map(q=>({t:q.t,kind:q.kind,i:q.i,target:q.target,victim:rival.indexOf(q.victim)})),y:target.y,hp:cf.hpOf(target),air:target.body.air};samples.push(a);
  const step=Math.hypot(target.x-last[0],target.z-last[1]);last=[target.x,target.z];steps=Math.max(steps,step);
  assert.equal(target.p.viewLook.v4,old.rig);assert.equal(target.p.object,old.wrapper);assert.ok(cf.active);
  assert.equal(a.hp,100);assert.ok(step<.25);assert.ok(!world.blocked(target.x,target.z));
  if(a.air){first++;airTravel+=step;if(target.fight||target.skirmishPose)stale++;
   if(i>0){assert.equal(m.fight,0);assert.equal(m.shore,false);}
  }else{assert.equal(target.fight,'sword');assert.ok(target.skirmishPose?.skirmish);assert.notEqual(target.skirmishPose,old.pose);}
 }
 const path=createHash('sha256').update(JSON.stringify(samples)).digest('hex');
 console.log('native excluded actor',low?'Low':'High','air frames',first,'stale',stale,'travel',airTravel,'max step',steps,'other poses HP/hits exact SHA',path);
 assert.equal(path,'ba2b6859d74255ddb4b2292fdf4f55ee4b7f776e849de69a7f38f58ba4d2cfd9');assert.equal(first,8);assert.equal(stale,0);assert.ok(airTravel>1);
 cf.clear();assert.equal(target.fight,null);assert.equal(target.skirmishPose,null);team.dispose();
}
