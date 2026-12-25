import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {Vector3} from '../vendor/three-0.165.0/build/three.module.js';
const R=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const pvp=R('js/pvp.js'),dock=R('js/dock/index.js'),net=R('js/onfoot/net.js'),html=R('index.html');
const slice=(a,b)=>pvp.slice(pvp.indexOf(a),pvp.indexOf(b,pvp.indexOf(a)));
function fixture(){
 const peers=new Map(),calls=[];
 const run=new Function('peers','Vector3','calls',`
 const spec={on:true,harbor:true,mode:'overview',target:null,camLock:0,dist:100,connection:'empty',emptyT:0};
 const pl={x:0,z:0,yaw:0,mesh:{visible:false}},P=()=>pl,where='spec',SAIL_ALL=true,PVP_ARENA_R=250,PEER_TIMEOUT=6000,COAST_ON=false;
 const clampSail=(x,z)=>{const dx=x-810,dz=z-110,d=Math.hypot(dx,dz);return d>1250?[810+dx/d*1250,110+dz/d*1250]:[x,z];};
 const K={camera:{position:new Vector3(0,40,-80),aspect:0.7},controls:{target:new Vector3(0,0,0),maxDistance:520},dock:{world:{groundAtHeight:()=>17},fnet:{spectatorPose:()=>null,forgetSpectator:id=>calls.push(id)}}};
 const livePeers=()=>[...peers.values()],lobbyTick=()=>{},isSq=()=>false,hbSpecTick=()=>{},dropShip=()=>{},arrivals={removeQueued(){}},angWrap=x=>x,room=null;
 let hudT=10;const specHud=()=>{},renderFeed=()=>{},renderSpecBoard=()=>{},specJoin=()=>{},SPEC_WIDE_P=110,SPEC_WIDE_L=90;
 ${slice('  const specPlayers =','  function specHud()')}
 return {spec,pl,peers,panHeld,touchPan,K,specPlayers,specFollow,specCycle,specDetach,specPanStep,specTick};
 `);
 return run(peers,Vector3,calls);
}
test('empty harbor: real touch hold and keyboard can roam; complete map sail boundary applies',()=>{
 const a=fixture();a.specDetach();a.touchPan.set(1,'ArrowUp');a.specPanStep(1);assert.ok(a.spec.free.z>80);a.touchPan.clear();a.panHeld.add('KeyW');a.specPanStep(1);assert.ok(a.spec.free.z>160);for(let i=0;i<100;i++)a.specPanStep(1);assert.ok(Math.hypot(a.spec.free.x-810,a.spec.free.z-110)<=1250.001);a.panHeld.clear();a.specTick(.25,100);assert.ok(a.pl.z>10);assert.equal(a.spec.mode,'free');assert.equal(a.pl.mesh.visible,false);
});
test('captains on foot remain selectable even before a ship is drawn; follow uses foot, then ship, then free',()=>{
 const a=fixture();a.peers.set('alpha',{id:'alpha',heard:100,st:{x:-80,z:-80,a:true},specFoot:{x:30,z:12,yaw:1},k:1,d:0,K:0});
 a.peers.set('beta',{id:'beta',heard:100,st:{x:-5,z:4,a:true},ship:{x:-5,z:4,alive:true,speed:0,yaw:0},k:0,d:0,K:0});
 assert.deepEqual(a.specPlayers().map(p=>p.id),['alpha','beta']);a.specFollow('alpha');for(let i=0;i<15;i++)a.specTick(.15,120+i);assert.ok(a.pl.x>25);assert.equal(a.spec.focusY,21);assert.ok(Math.abs(a.spec.dist-24)<2);
 a.peers.get('alpha').specFoot=null;a.peers.get('alpha').ship={x:-80,z:-80,alive:true,speed:0,yaw:0};for(let i=0;i<15;i++)a.specTick(.15,150+i);assert.ok(a.pl.x<-65);assert.equal(a.spec.target,'alpha');assert.ok(Math.abs(a.spec.dist-75)<2);
 a.peers.delete('alpha');a.specTick(.1,180);assert.equal(a.spec.mode,'free');assert.equal(a.spec.target,null);assert.ok(a.spec.free.x<-65);
});
test('actual spectator route stays receive-only and streams the real world while not a player',()=>{
 assert.match(pvp,/where === 'harbor'&&!spec\.on\) window\.PFP\?\.dock\?\.onPeerState/);
 assert.match(pvp,/K\.dock\?\.fnet\?\.observeSpectator\?\.\(m,p\.specFoot\)/);
 assert.match(dock,/\n    if\(view\)try\{world\.update\(camera\.position,game\.t,game\.storm\|\|0,camera,reveal\.allow\)/);
 assert.match(dock,/if\(!view\)fnet\.clearSpectator\(\)/);
 const fn=net.slice(net.indexOf('function observeSpectator'),net.indexOf('return { peers, netState',net.indexOf('function observeSpectator')));
 assert.doesNotMatch(fn,/docking\.|onPeerState\(|send\(|rpc\(/);
 assert.match(net,/const limit=viewer\?\(low\?2:3\):SCOPE_LIMIT/);
 assert.match(html,/id="spec-pan" hidden role="group"/);
});
