import '../helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';

const grad={addColorStop(){}};
const gfx=new Proxy({},{get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>grad:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>gfx}),documentElement:{classList:{contains:()=>false}}};
globalThis.location={hostname:'127.0.0.1',search:'?coast=1',href:'http://127.0.0.1/?coast=1'};
globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};
globalThis.window=globalThis;globalThis.fetch=async()=>{throw Error('Loopback geometry fixture only');};
globalThis.Image=class{set src(v){this.onerror?.();}};
const {KIT}=await import('../../js/shipKit.js');
KIT.ready=true;
const {compilePreview}=await import('../../js/upgradeVisuals.js'),
 {pvpSkin}=await import('../../js/pvpSkins.js'),{disposeShip}=await import('../../js/ships.js'),
 {mountDeckSurface}=await import('../../js/dock/deckWalk.js'),{climb,makeBoarding,ropeExitX}=await import('../../js/shipAccess.js'),
 {swimPose}=await import('../../js/onfoot/swimPose.js'),{coastLayout}=await import('../../js/dock/layout.js'),
 {createHarborDeckLookup}=await import('../../js/dock/world.js');

function serveRig(actor,sex,quality){
 const raw=readFileSync(new URL(`../../assets/pirates/pirate_${sex}_v7_${quality==='low'?'lo':'hi'}.glb`,import.meta.url));
 const gl=JSON.parse(raw.toString('utf8',20,20+raw.readUInt32LE(12)));
 const nodes=gl.nodes.map(n=>{const b=new T.Bone();b.name=n.name;if(n.translation)b.position.fromArray(n.translation);if(n.rotation)b.quaternion.fromArray(n.rotation);return b;});
 gl.nodes.forEach((n,i)=>n.children?.forEach(c=>nodes[i].add(nodes[c])));
 const rig=nodes[14];rig.scale.setScalar(1.25);actor.add(rig);
 return {root:rig,scene:rig};
}

for(const quality of ['low','high'])test(`exterior rope fits authored hands to the visible rungs without moving the ride · ${quality}`,async()=>{
 const layout=await coastLayout(), berth=layout.berths.find(b=>b.id==='B10'),deckAt=createHarborDeckLookup(layout.decks);
 const world={ground:(x,z)=>Math.max(layout.FM.H(...layout.harborToFoot(x,z)),deckAt(x,z)??-Infinity),deckAt,blocked:()=>false};
 let baseline=[], fitted=[], routes=0;
 for(const [tier,skin] of [...Array.from({length:7},(_,i)=>[i,'classic']),[6,'golden']]){
   const mesh=compilePreview({hull:tier,cannons:8,sails:6,range:6,armor:6,reload:6},{pvp:true,quality,skin:pvpSkin(skin),flagMap:new T.Texture()});
   mesh.position.set(berth.x,.22,berth.z);mesh.rotation.y=berth.yaw;mesh.updateMatrixWorld(true);
   const deckFrame=mesh.userData.body.getObjectByName('pvpLift')||mesh.userData.body;
   const p=deckFrame.getWorldPosition(new T.Vector3()),scale=deckFrame.getWorldScale(new T.Vector3());
   const frame={x:p.x,y:p.y,z:p.z,yaw:berth.yaw,scale:scale.x,scaleY:scale.y,scaleZ:scale.z};
   const W={body:{},look:Infinity,keys:{KeyW:true}},surface=mountDeckSurface(mesh.userData,frame,()=>W);
   const D={mesh,deckFrame,frame,surface,bridge:makeBoarding({mesh,deckFrame,frame,surface},berth,world)};
   assert.equal(D.bridge?.ladders.length,2);
   const ropeArt=deckFrame.getObjectByName('ship-rope-boarding-ladders');
   for(const L of D.bridge.ladders){
     const datum=L.rung??{top:L.R.y-.17,bottom:(-frame.y-.82)/frame.scale};
     const a=L.R.clone();a.x=ropeExitX(D,L,world);
     const bottom=(-.56-frame.y)/frame.scaleY;
     const top=datum.top;
     const far=surface.global(L.R.x+L.side*.5,top,L.R.z),near=surface.global(L.R.x-L.side*.5,top,L.R.z);
     const r=new T.Raycaster(new T.Vector3(...far),new T.Vector3(...near).sub(new T.Vector3(...far)).normalize(),0,frame.scale);
     mesh.updateMatrixWorld(true);assert.ok(r.intersectObject(ropeArt,true).length>0);
     for(const sex of ['male','female'])for(const down of [false,true]){
       function ride(mode){
         const actor=new T.Group(),rig=serveRig(actor,sex,quality);
         const atBottom=new T.Vector3(a.x,bottom,a.z),begin=down?L.L:atBottom;
         [W.x,W.y,W.z]=surface.global(begin.x,begin.y,begin.z);
         W.yaw=W.camYaw=frame.yaw-L.side*Math.PI/2;let completed=false;
         const path=down?[L.L,a,atBottom]:[atBottom,a,L.R,L.L],steps=[];
         const datum0=L.rung;
         if(!mode)delete L.rung;
         climb(D,W,actor,path,-L.side*Math.PI/2,()=>completed=true,{manual:true,rope:true,down});
         try {
           for(let i=0;i<400&&!completed;i++){
             W.ride?.(1/60);actor.position.set(W.x,W.y,W.z);actor.rotation.y=W.yaw;
             steps.push([W.x,W.y,W.z,W.yaw,W.ridePose,actor.userData.ladderStep,actor.userData.ladderSpacing]);
             swimPose(rig,'ladder',1/60,0,0,actor.userData);rig.post();actor.updateMatrixWorld(true);
             const q=(W.y-frame.y)/frame.scaleY;
             if(q<bottom+.36||q>top-.97||!Number.isFinite(actor.userData.ladderStep))continue;
             if(mode)assert.ok(actor.userData.ladderRungFit);
             const {B}=rig._swRig,pose=rig._sw;
             for(const side of ['L','R']){
               const shoulder=B['upperarm.'+side],fore=B['forearm.'+side];
               const base=(B.root.position.y+B.spine.position.y+Math.cos(.125)*shoulder.position.y-Math.sin(.125)*shoulder.position.z)*1.25;
               const phase=((pose.rung+base/pose.spacing+(side==='L'?0:1)+.5)%2+2)%2;
               if(phase<=.12||phase>=.88)continue; // other hand is intentionally in transfer
               const tip=fore.localToWorld(new T.Vector3(side==='L'?.15:-.15,0,0));
               assert.ok(tip.distanceTo(shoulder.getWorldPosition(new T.Vector3()))<=(fore.position.length()+.15)*1.25+.001);
               const [x,z]=surface.local(tip.x,tip.z),y=(tip.y-frame.y)/frame.scaleY;
               const rungY=top-Math.round((top-y)/.29)*.29;
               const rungX=L.R.x+L.side*.10*(L.R.y-rungY)/Math.max(.1,L.R.y-datum.bottom);
               const hz=Math.min(.36,mesh.userData.walkInfo.boardingBay.half-.065)+.034;
               const dy=Math.abs(y-rungY)*frame.scaleY;
               const d=Math.hypot((x-rungX)*frame.scale,dy,Math.max(0,Math.abs(z-L.R.z)-hz)*frame.scaleZ);
               (mode?fitted:baseline).push([d,dy]);
             }
           }
           assert.ok(completed&&W.ride===null);
           assert.equal(actor.userData.ladderRungFit,undefined);
           return steps;
         }finally{if(datum0)L.rung=datum0;}
       }
       assert.deepEqual(ride(true),ride(false),'same physical ride and same 1P/VR pose descriptors');
       routes++;
     }
   }
   D.bridge.remove();disposeShip(mesh);
 }
 const mean=(a,j)=>a.reduce((s,v)=>s+v[j],0)/a.length;
 assert.equal(routes,64);
 assert.ok(fitted.length>1000);
 assert.ok(mean(fitted,0)<.054&&mean(fitted,0)<mean(baseline,0)*.40);
 assert.ok(mean(fitted,1)<.013&&mean(fitted,1)<mean(baseline,1)*.18);
 assert.ok(Math.max(...fitted.map(p=>p[0]))<.113);
});
