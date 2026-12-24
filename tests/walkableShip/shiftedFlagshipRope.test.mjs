import '../helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {fakeDom} from '../helpers/fakeDom.mjs';
fakeDom({search:''});
const gradient={addColorStop(){}};
const ctx=new Proxy({}, {get:(_,k)=>k==='createLinearGradient'||k==='createRadialGradient'?()=>gradient:k==='getImageData'?()=>({data:new Uint8ClampedArray(64)}):k==='measureText'?()=>({width:4}):()=>{}});
const make=document.createElement.bind(document);document.createElement=k=>{const el=make(k);if(k==='canvas')el.getContext=()=>ctx;return el;};
globalThis.Image=class{set src(v){this.onerror?.();}};
const {KIT}=await import('../../js/shipKit.js');KIT.ready=true;
const {compilePreview}=await import('../../js/upgradeVisuals.js');
const {pvpSkin}=await import('../../js/pvpSkins.js');
const {disposeShip}=await import('../../js/ships.js');
const {makeBoarding,ropeMouthReach,ropeExitX,dockBoardLanding,ropeWaterLanding,ropeRoute}=await import('../../js/shipAccess.js');
const {mountDeckSurface}=await import('../../js/dock/deckWalk.js');
const wet={ground:()=>-24,water:()=>0,deckAt:()=>null,blocked:()=>false};
for(const quality of ['low','high'])test(quality+' flagship ropes move away from armour rib, stay inside the opening and follow their native boarding path',()=>{
  const ship=compilePreview({hull:6,cannons:8,sails:6,range:6,armor:6,reload:6},{quality,flagMap:new T.Texture(),skin:pvpSkin('diamond'),pvp:true,ownerGunDeck:true});
  try{
    const U=ship.userData,I=U.walkInfo,b=I.boardingBay,Z=U.layout.zAt;
    assert.ok(b.plank&&b.half>=1.52);
    assert.equal(b.ropeZ,b.z-.84);
    // The original authored armor hoop intersects the centre of the old
    // ladder; both uprights and outer rung ends now clear its broadest rib.
    const ribs=Array.from({length:9},(_,j)=>Z((j+1)/10));
    assert.ok(Math.min(...ribs.map(z=>Math.abs(b.z-z)))<.2);
    assert.ok(Math.min(...ribs.map(z=>Math.abs(b.ropeZ-z)))>.60);
    assert.ok(b.ropeZ-.40>b.z-b.half+.2);
    assert.ok(b.plank.z-b.plank.hw>b.ropeZ+.40);
    const frame={x:7,y:2,z:-11,yaw:.61,scale:1.2},W={body:{},keys:{KeyW:true},active:true},root=new T.Group();
    const surface=mountDeckSurface(U,frame,()=>W),D={surface,frame,mesh:ship,deckFrame:root};
    const [bx,,bz]=surface.global(7,0,b.ropeZ);
    const B=makeBoarding(D,{ashore:{x:bx,z:bz}},wet);D.bridge=B;assert.ok(B);
    try{
      for(const L of B.ladders){
        assert.equal(L.R.z,b.ropeZ);assert.equal(L.L.z,b.ropeZ);
        assert.equal(L.R.x,L.side*(b.ropeRim+.14));
        [W.x,W.y,W.z]=surface.global(L.L.x-L.side*.04,L.L.y,L.L.z);
        W.yaw=W.camYaw=frame.yaw+L.side*Math.PI/2;
        assert.equal(ropeMouthReach(D,W,L),true);
        [W.x,W.y,W.z]=surface.global(L.L.x-L.side*.04,L.L.y,b.z);
        assert.equal(ropeMouthReach(D,W,L),false,'old rib position no longer engages the rope');
        const x=ropeExitX(D,L,wet);assert.ok(x*L.side>(I.half(b.ropeZ)+.12)/.9);
        const [wx,,wz]=surface.global(x,0,L.R.z);
        assert.ok(dockBoardLanding(D,{x:wx,z:wz}));
        assert.ok(surface.deck.layers(L.L.x,L.L.z).some(q=>q.stage==='deck'));
      }
    }finally{B.remove();}
  }finally{disposeShip(ship);}
});
