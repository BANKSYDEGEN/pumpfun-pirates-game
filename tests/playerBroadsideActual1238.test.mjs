import './helpers/threeRegister.mjs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const T=await import('three');
const gradient={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>ctx}),documentElement:{classList:{contains:()=>false}}};globalThis.location={hostname:'127.0.0.1',search:'',href:'http://127.0.0.1'};globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};globalThis.window=globalThis;globalThis.Image=class{set src(v){this.onerror?.();}};globalThis.ProgressEvent=class{constructor(_,init){Object.assign(this,init)}};document.baseURI='https://offline.invalid/';const glb=readFileSync(new URL('../assets/pirates/items/v7/pet_pilly.glb',import.meta.url));globalThis.fetch=async req=>{if(String(req.url||req).endsWith('pet_pilly.glb'))return new Response(glb,{headers:{'content-length':String(glb.length)}});throw Error('isolated geometry');};
const {KIT}=await import('../js/shipKit.js');KIT.ready=true;
const {compilePreview}=await import('../js/upgradeVisuals.js'),{pvpSkin}=await import('../js/pvpSkins.js'),{disposeShip}=await import('../js/ships.js'),{gunList,BALL_DMG}=await import('../js/upgrades.js');
const {setCrewQuality,crewFire,crewGunLaunch}=await import('../js/crew.js');
const {playerBroadsidePlan,resolvePlayerVisualMuzzle,decodePlayerVisualBroadside,playerSocketKey}=await import('../js/playerBroadside.js');
const {pillyBroadsidePlan,pillyVolley}=await import('../js/pillyBroadside.js');
const BA=await import('../js/broadsideAim.js');
const {shipRoundShotSkin}=await import('../js/fx.js');
const read=n=>readFileSync(new URL('../js/'+n+'.js',import.meta.url),'utf8');
const main=read('main'),net=read('pvp');
const part=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+1);assert(i>=0&&j>i,a);return s.slice(i,j);};
const noop=()=>{},clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),near=(a,b,e=1e-9)=>assert(a.distanceTo(b)<e);
function actor(mesh){return {mesh,x:12,y:3,z:29,yaw:.37,range:90,alive:true,cannons:mesh.userData.fireGuns,cd:{port:0,star:0},reload:2.2,speed:0,net:{kind:'player',id:'pilot'}};}
function arena(mesh){
 const scene=new T.Scene(), player=actor(mesh), balls=[], enemies=[], taps=[], sent=[];
 scene.add(mesh);mesh.position.set(player.x,player.y,player.z);mesh.rotation.y=player.yaw;mesh.userData.pfpLocalShip=true;
 const fx={roundShotMaterial:()=>new T.MeshBasicMaterial(),hideSight:noop,showSight:noop,muzzle:noop,hit:noop,smoke:noop,splash:noop,shotTrail:noop};
 const cx={THREE:T,BA,fx,scene,shipRoundShotSkin,player,camera:new T.PerspectiveCamera(),balls,enemies,gunList,playerBroadsidePlan,resolvePlayerVisualMuzzle,pillyBroadsidePlan,pillyVolley,BALL_DMG,clamp,
 dock:{on:false,canFire:()=>true},seaMapOpen:()=>false,shipLocked:()=>false,anyModalOpen:()=>false,window:{PFP_BALL_TAP:b=>taps.push({b,p:b.spawnAt.clone(),expected:b.muzzle})},document:{documentElement:{classList:{contains:()=>false}}},escorts:{list:[]},sfx:{broadside:noop,splash:noop,enemyBroadside:noop},game:{state:'playing',t:1,wave:1,mode:'pvp',shake:0},ocean:{addSplash:noop},crewFire,crewGunLaunch,playerView:null,$:()=>({style:{}}),islands:{hitBall:()=>false},pvp:{canRangeShip:()=>true,ballStep:()=>false,onLocalFire:noop,onFire:null},waveHeight:()=>-100,rnd:(a,b)=>(a+b)/2,damage:()=>{throw Error('unexpected damage during launch');}};
 const api=runInNewContext(part(main,'const ballGeo =','// ---------- enemies')+part(main,'function sideDir','function damage(')+part(main,'// ---------- cannonballs','// ---------- input')+'\n;({playerFire,fire,updateCannonSight,updateBalls,getBall,ballPool})',cx);
 cx.pvp.onFire=runInNewContext(part(net,'function onFire(shooter','function onLocalFire')+';onFire',{P:()=>player,room:{send:(key,w)=>sent.push(w)},r2:n=>Math.round(n*100)/100,myId:'pilot',where:'harbor'});
 return {cx,api,player,balls,taps,sent,scene};
}
function mesh(q,hull,cannons,skin='classic',owned=true){
 setCrewQuality(q,false);
 return compilePreview({hull,cannons,sails:cannons?6:0,range:cannons?6:0,armor:cannons?6:0},{quality:q,pvp:true,ownerGunDeck:owned,flagMap:new T.Texture(),skin:pvpSkin(skin)});
}
for(const q of ['low','high'])for(const hull of [0,1,2,3,4,5,6])for(const cannons of [0,8])test(q+' hull '+hull+' cannon '+cannons+' actual player entry/launch, both sides',()=>{
 const m=mesh(q,hull,cannons,hull===6&&cannons===8?'diamond':'classic'),a=arena(m);
 try{
  for(const side of ['port','star']){
   const plan=playerBroadsidePlan(a.player,side);assert(plan);
   const count=(m.userData.muzzles[side].filter(x=>!x.userData.boardingOpening).length+(m.userData.lowerMuzzles?.[side]?.length||0));
   assert.equal(plan.row.length,count);assert.equal(new Set(plan.row).size,count);
   a.cx.dock.canFire=()=>false;a.api.playerFire(side);assert.equal(a.balls.length,0);assert.equal(a.player.cd[side],0);
   a.cx.dock.canFire=()=>true;a.api.playerFire(side);assert.equal(a.balls.length,count);assert.equal(a.player.cd[side],a.player.reload);
   assert.equal(new Set(a.balls.map(b=>b.muzzle)).size,count);assert.equal(a.balls.filter(b=>b.playerVisualExtra).length,plan.extra.length);
   const captures=new Map(a.balls.map(b=>[b,b.muzzle]));
   for(let i=0;i<40;i++){m.position.x+=.08;m.rotation.z=.03*Math.sin(i);a.player.x=m.position.x;m.updateMatrixWorld(true);
     // Capture exact live marker position at each actual PFP_BALL_TAP.
     a.cx.window.PFP_BALL_TAP=b=>{near(b.spawnAt,captures.get(b).getWorldPosition(new T.Vector3()));a.taps.push(b);};
     a.api.updateBalls(1/60);}
   assert.equal(a.taps.length,count);assert.equal(new Set(a.taps).size,count);
   const packet=a.sent.at(-1);assert.equal(packet.b.length,plan.live.length);assert.equal(packet.playerAll===1,!!plan.extra.length);
   assert.deepEqual(Array.from(packet.b,b=>b[8]),plan.live.map(x=>x.legacyIndex));
   // Reuse the actual peer receive function with the same compiled geometry; independent peers tested separately below.
   const remote=actor(m);remote.remote=true;const remoteBalls=[];
   const recv=runInNewContext(part(net,'const fleetShotSeen=','// [cannon-snake t2437u]')+';onShot',{THREE:T,shotOwner:()=>remote,K:{getBall:a.api.getBall},gunList,balls:remoteBalls,clamp,P:()=>a.player,crewFire,sfx:a.cx.sfx,decodePlayerVisualBroadside,rippleGap:BA.rippleGap,performance,fx:a.cx.fx});
   recv(packet,'pilot');assert.equal(remoteBalls.length,count);assert.equal(remoteBalls.filter(b=>b.playerVisualExtra).length,plan.extra.length);
   assert.equal(new Set(remoteBalls.map(b=>b.muzzle)).size,count);
   if(plan.extra.length){assert.equal(decodePlayerVisualBroadside(remote,packet,'forged'),null);assert.equal(decodePlayerVisualBroadside(remote,{...packet,playerAll:2},'pilot'),null);assert.equal(decodePlayerVisualBroadside(remote,{...packet,b:[...packet.b,packet.b[0]]},'pilot'),null);const tampered={...packet,b:packet.b.map(b=>Array.from(b))};tampered.b[0][8]=99;assert.equal(decodePlayerVisualBroadside(remote,tampered,'pilot'),null);}
   console.log(q,hull,cannons,side,'physical',count,'combat',plan.live.length,'cosmetic',plan.extra.length,'legacy',gunList(a.player,side).length);
   a.balls.length=0;a.taps.length=0;
  }
 }finally{disposeShip(m);}
});
test('extra player shell cannot damage ships, shore, or old offline path; removed barrel cancels pending extra',()=>{
 const m=mesh('low',6,8,'diamond'),a=arena(m);
 try{
  a.api.playerFire('port');const extra=a.balls.find(b=>b.playerVisualExtra&&b.playerSocket.startsWith('lower:'));assert(extra);
  const target={mesh:m,x:1,z:1,alive:true,net:{kind:'bot',id:'target'}},p=new T.Vector3();
  const records={damage:0,shore:0,fx:0};
  const local=a.player,remote=actor(m);remote.net={kind:'player',id:'remote'};
  const base={P:()=>local,where:'harbor',spec:{on:false},K:{dock:{onFoot:true}},me:{dead:false,protect:0},enemies:[target],inside:s=>s===target,harborPvpCanHit:()=>true,isSq:()=>false,fx:{hit:()=>records.fx++,splash:noop},applyHit:()=>records.damage++,shoreBlast:()=>{records.shore++;return true;},HB_PVP_ON:true,inSafeH:()=>false,nameOf:()=>'',Math};
  const hit=runInNewContext(part(net,'function ballShore','const shoreBattery')+part(net,'function ballStep','// [v171] BANKSY')+';({ballStep,ballShore,shoreImpact})',base);
  for(const owner of [local,remote]){const b={...extra,owner};assert.equal(hit.ballShore(b,p,false),false);assert.equal(hit.shoreImpact(b,p),false);assert.equal(hit.ballStep(b,p),true);}
  assert.deepEqual(records,{damage:0,shore:0,fx:2});
  // Delayed visual socket no longer exists on new hull: cancel, don't spawn in water.
  const oldKey=extra.playerSocket;assert(resolvePlayerVisualMuzzle(a.player,'port',oldKey));
  const small=mesh('low',0,0);try{a.scene.remove(m);a.scene.add(small);a.player.mesh=small;assert.equal(resolvePlayerVisualMuzzle(a.player,'port',oldKey),null);a.balls.splice(0,a.balls.length,extra);extra.delay=0;a.cx.window.PFP_BALL_TAP=()=>{throw Error('absent cosmetic barrel launched');};a.api.updateBalls(1/60);assert.equal(a.balls.length,0);}finally{disposeShip(small);}
 }finally{disposeShip(m);}
});

for(const q of ['low','high'])for(const hull of [0,6])test('independent peer '+q+' hull '+hull,()=>{
 const owned=mesh(q,hull,8,hull===6?'diamond':'classic'),peer=mesh(q,hull,8,hull===6?'diamond':'classic',false),a=arena(owned),b=arena(peer);
 b.player.remote=true;
 try{
  for(const side of ['port','star']){
   a.api.playerFire(side);const packet=a.sent.at(-1),plan=playerBroadsidePlan(a.player,side),remote=playerBroadsidePlan(b.player,side);
   assert.equal(plan.row.length,remote.row.length);
   const recv=runInNewContext(part(net,'const fleetShotSeen=','// [cannon-snake t2437u]')+';onShot',{THREE:T,shotOwner:()=>b.player,K:{getBall:b.api.getBall},gunList,balls:b.balls,clamp,P:()=>a.player,crewFire,sfx:b.cx.sfx,decodePlayerVisualBroadside,rippleGap:BA.rippleGap,performance,fx:b.cx.fx});
   recv(packet,'pilot');assert.equal(b.balls.length,plan.row.length);assert.equal(new Set(b.balls.map(v=>v.muzzle)).size,plan.row.length);
   assert.deepEqual(b.balls.map(v=>playerSocketKey(v.muzzle)).sort(),plan.row.map(playerSocketKey).sort());
   for(const v of b.balls)assert(remote.row.includes(v.muzzle)&&!plan.row.includes(v.muzzle));
   const captures=new Map(b.balls.map(v=>[v,v.muzzle]));
   b.cx.window.PFP_BALL_TAP=v=>{near(v.spawnAt,captures.get(v).getWorldPosition(new T.Vector3()));b.taps.push(v);};
   for(let i=0;i<40;i++){peer.position.x+=.08;peer.rotation.z=.03*Math.sin(i);b.player.x=peer.position.x;peer.updateMatrixWorld(true);b.api.updateBalls(1/60);}
   assert.equal(b.taps.length,plan.row.length);
   b.balls.length=0;b.taps.length=0;
   recv(packet,'pilot');assert.equal(b.balls.length,plan.live.length);assert(!b.balls.some(v=>v.playerVisualExtra));b.balls.length=0;
   recv({...packet,playerAll:undefined},'pilot');assert.equal(b.balls.length,plan.live.length);assert(!b.balls.some(v=>v.playerVisualExtra));b.balls.length=0;
   console.log('independent',q,hull,side,plan.row.length,plan.live.length,plan.extra.length);
  }
 }finally{disposeShip(owned);disposeShip(peer);}
});
