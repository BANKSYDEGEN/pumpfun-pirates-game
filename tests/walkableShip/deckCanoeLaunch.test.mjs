import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {BTN,padAction,resolve} from '../../js/gamepad.js';
import {fakeDom} from '../helpers/fakeDom.mjs';
const dom=fakeDom({search:''});
const gradient={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
const make=document.createElement.bind(document);document.createElement=k=>{const el=make(k);if(k==='canvas')el.getContext=()=>ctx;return el;};
globalThis.Image=class{set src(v){this.onerror?.();}};
const {KIT}=await import('../../js/shipKit.js');
KIT.ready=true;
const {compilePreview}=await import('../../js/upgradeVisuals.js');
const {pvpSkin}=await import('../../js/pvpSkins.js');
const {disposeShip}=await import('../../js/ships.js');
const {shipRailJump}=await import('../../js/shipAccess.js');
const {mountDeckSurface,deckCanoeSites,nearDeckCanoeSite}=await import('../../js/dock/deckWalk.js');
const {createCanoe}=await import('../../js/dock/canoe.js');
const {hullDist}=await import('../../js/hullReach.js');
const wet={ground:()=>-25,water:()=>0,deckAt:()=>null,blocked:()=>false};
const layout={FM:{H:()=>-25,FOOT_SWIM:{depth:1.25,float:1.12}},harborToFoot:(x,z)=>[x,z]};
for(const quality of ['low','high'])for(let tier=0;tier<7;tier++)test(quality+' hull '+tier+' actual mirrored deck point lower, jump, swim aboard and stow',()=>{
 const ship=compilePreview({hull:tier,cannons:8,sails:6,range:6,armor:6,reload:6},{quality,flagMap:new T.Texture(),skin:pvpSkin('golden'),pvp:true,ownerGunDeck:true});
 const scene=new T.Scene();scene.add(ship);
 ship.position.set(1200,0,400);ship.rotation.y=.61;ship.updateMatrixWorld(true);
 const U=ship.userData,deckFrame=U.body.getObjectByName('pvpLift')||U.body;
 const p=deckFrame.getWorldPosition(new T.Vector3()),scale=deckFrame.getWorldScale(new T.Vector3());
 const frame={x:p.x,y:p.y,z:p.z,yaw:.61,scale:scale.x,scaleY:scale.y,scaleZ:scale.z},W={active:true,body:{},keys:{}};
 const surface=mountDeckSurface(U,frame,()=>W),D={surface,frame,mesh:ship,deckFrame,atSea:true};
 const s={x:1200,z:400,yaw:.61,alive:true,sinking:0,anchor:true,speed:0,sail:0,turn:0,mesh:ship};
 const docking={mode:'sea',berths:[]};
 const pirate={object:new T.Group(),update(){}},walker={w:W};
 const canoe=createCanoe({scene,layout,walker,pirate,world:wet,waveY:()=>0,low:quality==='low'});
 try{
  const sites=deckCanoeSites(U,surface.deck);assert.equal(sites.length,2);
  for(const site of sites){
   [W.x,W.y,W.z]=surface.global(site.x,site.y,site.z);
   Object.assign(W,{camYaw:frame.yaw+site.side*Math.PI/2,keys:{KeyW:true,Space:true},jumpQ:true,speed:6,swim:false});
   assert.equal(nearDeckCanoeSite(D,W)?.side,site.side);
   assert.equal(nearDeckCanoeSite({...D,visit:true},W),null);
   assert.equal(nearDeckCanoeSite(D,{...W,y:W.y-3}),null);
   assert.equal(nearDeckCanoeSite(D,{...W,air:true}),null);
   assert.equal(resolve(padAction('foot',BTN.Y,{}, {deckMotion:true,prompt:[true,true]}),{prompt:[true,true]}),'promptA');
   assert.equal(padAction('foot',BTN.A,{}, {deckMotion:true,prompt:[true,true]}),'jump');
   // Confirm the last portion of the authored deck/plank approach is continuous
   // in the actual support heights, including compact hulls' angled planks.
   const plank=U.walkInfo.boardingBay.plank;
   if(plank){
    let prev=surface.deck.at(site.side*(plank.start-.08),site.z,plank.y);
    assert.ok(prev,'approach starts on real supported floor');
    for(let a=plank.start;a<Math.abs(site.x);a+=.05){
      const next=surface.deck.at(site.side*a,site.z,prev.y);
      assert.ok(next&&Math.abs(next.y-prev.y)<.52,'reachable continuous boarding plank');
      prev=next;
    }
   }
   const q=deckFrame.localToWorld(new T.Vector3(site.x,site.y,site.z));
   const request={x:q.x,z:q.z,side:site.side};
   const pos=canoe.deckLaunchSpot(s,docking,request);assert.ok(pos,JSON.stringify({tier,quality,site,scale,beam:U.beam}));
   assert.equal(canoe.prompts({s,onFoot:false,W,docking}),null);
   assert.equal(canoe.launchFromDeck({...s,anchor:false},docking,request),false);
   assert.equal(canoe.launchFromDeck({...s,speed:1},docking,request),false);
   assert.equal(canoe.launchFromDeck({...s,sinking:1},docking,request),false);
   assert.equal(canoe.launchFromDeck(s,{...docking,berths:[{x:s.x,z:s.z}]},request),false);
   wet.blocked=()=>true;assert.equal(canoe.launchFromDeck(s,docking,request),false);wet.blocked=()=>false;
   assert.equal(canoe.launchFromDeck(s,{...docking,mode:'docked'},request),false);
   const old=[W.x,W.y,W.z];
   assert.equal(canoe.launchFromDeck(s,docking,request),true);
   assert.deepEqual([W.x,W.y,W.z],old);assert.equal(canoe.mode,'afloat');assert.equal(canoe.mesh.visible,true);
   assert.ok(hullDist(s,canoe.state.cx,canoe.state.cz)>1);
   assert.equal(canoe.launchFromDeck(s,docking,request),false);
   const J=shipRailJump(D,W,wet,{outsideClear:()=>true});assert.ok(J,JSON.stringify({tier,quality,site,scale}));
   assert.ok(J.outside(J.outX,J.outZ),'actual plank launch exits ship');
   assert.equal(canoe.stowDeckLaunch(s),true);assert.equal(canoe.mode,'sea');
   assert.ok(canoe.launchFromDeck(s,docking,request));
   // Native water boarding uses current hull reach and actual float depth.
   W.x=canoe.state.cx;W.z=canoe.state.cz;W.y=-1.12;W.swim=true;
   assert.equal(canoe.prompts({s,onFoot:true,W,docking})?.a?.tag,'boardCanoeWater');
   assert.equal(canoe.act('boardCanoeWater',{s,docking,walker,walkerExit(){W.active=false;}}),true);
   assert.equal(canoe.mode,'canoe');assert.equal(canoe.stowDeckLaunch(s),false);
   canoe.clearAll(s);W.active=true;
  }
 }finally{disposeShip(ship);}
});
