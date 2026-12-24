import './helpers/threeRegister.mjs';
// Run from the game root with node --test tests/cannon-flight-integration.mjs
// Exercise the actual scene functions with isolated ships and an in-memory
// room. No game boot, browser globals, live account or remote requests.
import {readFileSync,existsSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';
import { shipShotPalette } from '../js/shipPaint.js';
const { shipRoundShotSkin }=await import('../js/fx.js');
import * as BA from '../js/broadsideAim.js';
import {gunList,BALL_DMG} from '../js/upgrades.js';
const vendor = ['three.module.min.js','three.module.js'].map(f=>new URL('../vendor/three-0.165.0/build/'+f,import.meta.url)).find(p=>existsSync(p));
const THREE=await import(vendor.href);
const read=name=>readFileSync(new URL('../js/'+name+'.js',import.meta.url),'utf8');
const main=read('main'), net=read('pvp');
const part=(txt,a,b)=>{
  const i=txt.indexOf(a),j=txt.indexOf(b,i+1);
  assert.ok(i>=0&&j>i,'Missing game section '+a);return txt.slice(i,j);
};
const noop=()=>{}, clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function fxScene(q='low') {
  const scene=new THREE.Scene();
  const FX=runInNewContext(read('fx').replace(/^import .*$/gm,'').replace('export class FX','class FX').replace('export function shipRoundShotSkin','function shipRoundShotSkin')+'\nFX',
    {THREE,waveHeight:()=>0,toonRamp:()=>null,shipShotPalette});
  const fx=new FX(scene,q);
  fx.setScale(400,680,1);
  return {fx,scene};
}
function hull(scene,x=0){
  const mesh=new THREE.Group();mesh.position.x=x;scene.add(mesh);
  const muzzles={port:[],star:[]};
  for(const side of ['port','star'])for(const z of [-4.5,-1.5,1.5,4.5]){
    const m=new THREE.Object3D();m.position.set(side==='port'?3.5:-3.5,2.2,z);
    mesh.add(m);muzzles[side].push(m);
  }
  mesh.userData={muzzles,beam:5,hitLen:16,len:16,deckY:2.6};
  return {mesh,x,y:0,z:0,yaw:0,range:90,alive:true,cannons:4,cd:{port:0,star:0},reload:2.2,speed:0};
}
function range(actual){
  const {scene,fx}=fxScene(), player=hull(scene), enemy=hull(scene,65), balls=[], enemies=[enemy];
  if(actual){
    scene.remove(player.mesh);scene.add(actual);player.mesh=actual;player.cannons=actual.userData.fireGuns;
    actual.position.set(12,3,29);actual.rotation.y=player.yaw=.37;
    player.x=12;player.z=29;
  }
  const camera=new THREE.PerspectiveCamera();camera.lookAt(1,0,0);
  const ctx={THREE,BA,fx,scene,shipRoundShotSkin,player,camera,balls,enemies,gunList,BALL_DMG,clamp,
    dock:{on:false,canFire:()=>true},seaMapOpen:()=>false,shipLocked:()=>false,
    anyModalOpen:()=>false,window:{},document:{documentElement:{classList:{contains:()=>false}}},
    escorts:{list:[]},sfx:{broadside:noop,splash:noop,enemyBroadside:noop},
    game:{state:'playing',t:1,wave:1,mode:'waves',shake:0},ocean:{addSplash:noop},
    crewFire:noop,playerView:null,$:()=>({style:{}}),islands:{hitBall:()=>false},
    pvp:{canRangeShip:()=>true,ballStep:()=>false,onLocalFire:noop,onFire:noop},
    waveHeight:()=>0,rnd:(a,b)=>(a+b)/2,hits:0,damage:()=>ctx.hits++};
  const src=part(main,'const ballGeo =','// ---------- enemies')+
    part(main,'function sideDir','function damage(')+part(main,'// ---------- cannonballs','// ---------- input');
  const api=runInNewContext(src+'\n;({playerFire,fire,updateCannonSight,updateBalls,getBall,ballPool})',ctx);
  return {ctx,player,enemy,balls,fx,...api};
}
test('real gun row, ripple, aligned hit, cleanup and safe harbor gate',()=>{
  const r=range(), {ctx,fx,player,balls}=r;
  ctx.dock.canFire=()=>false;r.playerFire('port');assert.equal(player.cd.port,0);assert.equal(balls.length,0);
  ctx.dock.canFire=()=>true;r.updateCannonSight();assert.ok(fx.sight.visible);
  ctx.anyModalOpen=()=>true;r.updateCannonSight();assert.equal(fx.sight.visible,false);
  ctx.anyModalOpen=()=>false;r.updateCannonSight();assert.equal(fx.sight.visible,true);
  const attr=fx.sight.geometry.attributes.position;
  r.playerFire('port');r.updateCannonSight();assert.equal(fx.sight.visible,false);
  assert.equal(balls.length,4);assert.equal(player.cd.port,2.2);
  const v=balls[0].v;
  const t=(attr.getX(5)-3.5)/v.x;
  assert.ok(Math.abs(attr.getY(5)-(2.2+v.y*t-10*t*t))<1e-5);
  for(const b of balls){assert.ok(v.equals(b.v));assert.equal(b.mesh.visible,false)}
  r.updateBalls(.01);assert.equal(balls.filter(b=>b.mesh.visible).length,1);
  assert.equal(balls[0].mesh.position.x,3.5);
  for(let i=0;i<140;i++){r.updateBalls(1/60);fx.update(1/60,i/60)}
  assert.equal(ctx.hits,4);assert.equal(balls.length,0);assert.equal(r.ballPool.length,4);
  r.playerFire('star');assert.equal(r.ballPool.length,0);assert.ok(balls.every(b=>b.v.x<0&&!b.mesh.visible));
});
test('a rock cuts the guide short and an obstructed ship cannot pull a shot',()=>{
  const r=range();r.enemy.z=7;
  r.ctx.islands.hitBall=p=>p.x>19&&p.x<28;
  r.updateCannonSight();const g=r.fx.sight.geometry;
  assert.ok(g.drawRange.count>0 && g.attributes.position.getX(g.drawRange.count-1)<19);
  r.playerFire('port');assert.equal(r.balls[0].v.z,0);
  for(let i=0;i<90;i++)r.updateBalls(1/30);
  assert.equal(r.ctx.hits,0);assert.equal(r.balls.length,0);
});
test('harbor, squad, protected and free-for-all ranging permissions',()=>{
  const c={spec:{on:false},K:{dock:{invuln:s=>s.safe}},where:'harbor',P:()=>null,
    HB_PVP_ON:true,isSquadMate:id=>id==='friend',shipIdOf:s=>s.net.id,
    isSq:()=>false,myId:'self',sqCanHit:(a,b)=>b==='foe'};
  const check=runInNewContext(part(net,'function shipProtectedHarbor','function ballStep')+';canRangeShip',c);
  const s={alive:true,net:{kind:'player',id:'friend'}};
  assert.equal(check(s),false);s.net.id='foe';assert.equal(check(s),true);
  for(const prop of ['prot','_unmanned','safe'])assert.equal(check({...s,[prop]:true}),false);
  c.HB_PVP_ON=false;assert.equal(check(s),false);
  assert.equal(check({...s,net:{kind:'bot'}}),true);
  c.where='arena';c.isSq=()=>true;assert.equal(check(s),true);
  s.net.id='friend';assert.equal(check(s),false);c.isSq=()=>false;assert.equal(check(s),true);
});
test('send and replay a volley with the current PvP packet and no later steering',()=>{
  const a=range(), b=range();let packet;
  a.ctx.game.mode=b.ctx.game.mode='pvp';a.enemy.z=6;a.enemy.speed=10;
  const sender=runInNewContext(part(net,'function onFire(shooter','function onLocalFire')+';onFire',
    {P:()=>a.player,room:{send:(key,w)=>{packet=w}},r2:n=>Math.round(n*100)/100,myId:'pirate',where:'arena'});
  a.ctx.pvp.onFire=sender;a.playerFire('port');
  assert.equal(packet.b.length,4);assert.ok(packet.b.every(row=>row.length===9));
  const owner=hull(b.ctx.scene);owner.net={kind:'player'};
  const recv=runInNewContext(part(net,'function onShot(m)','// [cannon-snake t2437u]')+';onShot',
    {THREE,shotOwner:()=>owner,K:{getBall:b.getBall},gunList,balls:b.balls,clamp,P:()=>b.player,crewFire:noop,sfx:b.ctx.sfx});
  recv(packet);assert.equal(b.balls.length,4);
  a.enemy.z=-60; b.enemy.z=120;
  for(let i=0;i<38;i++){a.updateBalls(1/60);b.updateBalls(1/60)}
  for(let i=0;i<4;i++){
    assert.equal(b.balls[i].visual,true);
    assert.ok(a.balls[i].mesh.position.distanceTo(b.balls[i].mesh.position)<.02);
    assert.equal(a.balls[i].v.z,a.balls[0].v.z);
  }
});
test('shore aim follows the barrel and drops out on firing, cooldown and clear',()=>{
  const {scene,fx}=fxScene(),camera=new THREE.PerspectiveCamera(),footGroup=new THREE.Group();
  const gun={i:0,sx:0,sz:0,yaw:0,pitch:.12,rest:0,cool:0};
  const world={footGroup,ground:()=>-100,foot:{battery:{guns:[gun],update:noop,pose:noop,
    muzzle(g,p,d){p.set(0,21,1);d.set(0,Math.sin(g.pitch),Math.cos(g.pitch))}}}};
  const create=runInNewContext(read('dock/battery').replace(/^import .*$/gm,'').replaceAll('export ','')+';createBattery',
    {THREE,stepShot:BA.stepShot,AIM0:{reload:5},waveHeight:()=>0,isNetId:()=>true});
  const battery=create({scene,world,fx,camera,layout:{footToHarbor:()=>[0,0],interact:[]}});
  const walker={w:{x:0,z:0,camYaw:0,pitch:0}};
  assert.equal(battery.showSight(),false);battery.tick(.01,walker,true);
  assert.ok(battery.showSight());const a=fx.sight.geometry.attributes.position;
  const t=(a.getZ(6)-1)/(122*Math.cos(gun.pitch));
  assert.ok(Math.abs(a.getY(6)-(21+122*Math.sin(gun.pitch)*t-4.9*t*t))<.0001);
  assert.ok(battery.fire({gun:0}));assert.equal(battery.fire({gun:0}),false);
  assert.equal(battery.showSight(),false);assert.equal(battery.netState().bc.length,4);
  for(let i=0;i<20;i++)battery.tick(.025,walker,true);
  assert.ok(Math.abs(battery.lastBall.y-(21+61*Math.sin(.12)-4.9*.25))<1e-6);
  assert.ok(fx.soft.n>0);battery.clear();assert.equal(battery.balls,0);
});
test('particle spacing is frame independent and drawn after water with depth tests',()=>{
  for(const quality of ['low','high']){
    const counts=[];
    for(const hz of [20,60,144]){
      const {fx}=fxScene(quality),b={v:{x:48,y:12,z:1}},p=new THREE.Vector3();
      for(let k=0;k<hz;k++){BA.stepShot(p,b.v,1/hz);fx.shotTrail(b,p,1/hz,20)}
      counts.push(fx.soft.n);
      for(const obj of [fx.sight,fx.soft.points,fx.glow.points]){
        assert.ok(obj.renderOrder>2);assert.ok(obj.material.depthTest);assert.equal(obj.material.depthWrite,false);
      }
      fx.update(.5,1);assert.equal(fx.soft.n,0);
    }
    assert.equal(Math.max(...counts),Math.min(...counts));
  }
});

const gradient={addColorStop(){}};
const sample=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
globalThis.document={createElement:()=>({getContext:()=>sample}),documentElement:{classList:{contains:()=>false}}};
globalThis.location={hostname:'127.0.0.1',search:'',href:'http://127.0.0.1'};
globalThis.localStorage={getItem:()=>null};globalThis.addEventListener=()=>{};
globalThis.window=globalThis;globalThis.fetch=async()=>{throw Error('Offline fixture only.');};
globalThis.Image=class{set src(v){this.onerror?.();}};
const {KIT}=await import('../js/shipKit.js');
const {compilePreview}=await import('../js/upgradeVisuals.js');
const {pvpSkin}=await import('../js/pvpSkins.js');
const {disposeShip}=await import('../js/ships.js');
for (const ready of [false,true]) for(let tier=0;tier<7;tier++)for(const side of ['port','star']){
  test(`max tier ${tier} ${ready?'authored':'cold procedural'} ${side}: the actual transformed barrels fire, not the rope bay`,()=>{
    KIT.ready=ready;
    const mesh=compilePreview({hull:tier,cannons:8,reload:5,armor:6,sails:6,range:6},{quality:'low',flagMap:new THREE.Texture(),skin:pvpSkin('classic'),pvp:true});
    try{
      const r=range(mesh), row=gunList(r.player,side);
      const {player,balls,ctx}=r;
      const rope=mesh.userData.walkInfo?.ropePassage;
      assert.equal(row.length,player.cannons);
      assert.ok(row.every(m=>!m.userData.boardingOpening));
      if(rope)assert.ok(!row.includes(mesh.userData.muzzles[side][rope.slot]));
      const captured=new Map();
      ctx.window.PFP_BALL_TAP=b=>{
        const i=b.gi;
        assert.ok(b.spawnAt.distanceTo(row[i].getWorldPosition(new THREE.Vector3()))<1e-9);
        captured.set(i,b);
      };
      r.playerFire(side);assert.equal(balls.length,row.length);
      assert.equal(player.cd[side],player.reload);
      assert.ok(balls.every(b=>b.muzzle===row[b.gi]));
      for(let i=0;i<33;i++){mesh.position.x+=.08;player.x=mesh.position.x;mesh.rotation.z=.03*Math.sin(i);r.updateBalls(1/60);}
      assert.equal(captured.size,row.length);
      const first=captured.get(0), v=first.v.clone(), p=first.mesh.position.clone();
      r.updateBalls(1/60);
      if(balls.includes(first)){
        assert.ok(Math.abs(first.mesh.position.y-(p.y+v.y/60-10/3600))<1e-8);
        assert.equal(first.v.x,v.x);assert.equal(first.v.z,v.z);
      }
    }finally{disposeShip(mesh);}
  });
}
