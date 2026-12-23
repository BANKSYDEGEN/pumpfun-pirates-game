import './helpers/threeRegister.mjs';
import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const T=await import('three'),{TOWERS,RISE,towerFloor,rookScope}=await import('../js/island/areas/roostSite.js'),{rookHeightCode,validatedRookHeight}=await import('../js/onfoot/net.js'),{isNetId}=await import('../js/safe.js');
const blue=TOWERS.find(t=>t.side==='blue'),yellow=TOWERS.find(t=>t.side==='yellow'),world={rookPoseFloor:(x,z,y)=>towerFloor(x,z,y,{}),ground:()=>blue.y,groundAtHeight:()=>blue.y};
test('Yellow defaults to Blue; real gallery height hint, impossible height rejected',()=>{
 assert.equal(rookScope(yellow).scopeTarget,blue.id);
 const ft=[blue.x+6,blue.z,0,0],y=blue.y+RISE,code=rookHeightCode({y},ft,world);
 assert.ok(code);assert.ok(Math.abs(validatedRookHeight(code,ft,world)-y)<.012);
 assert.equal(rookHeightCode({y,air:true},ft,world),0);
 assert.equal(validatedRookHeight(code+100,ft,world),null);
 assert.equal(validatedRookHeight(code,[10000,10000,0,0],world),null);
 assert.equal(validatedRookHeight(0,ft,world),null);
});
test('scope draws the extra real same-room player poses without creating combat targets; releases on exit',()=>{
 const src=readFileSync(new URL('../js/onfoot/net.js',import.meta.url),'utf8');let models=0,disposed=0,target=null;
 const scope={THREE:T,isNetId,validatedRookHeight,rookHeightCode,WSYNC_ON:false,skinName:()=> 'pirate',cleanWire:()=>'',knownGearSkin:()=>true,gearFromWire:()=>({}),applyGear(){},waterFX:()=>({update(){}}),arrivals:{add(){},remove(){}},loadPirate:()=>{models++;const object=new T.Group();return{object,update(){},dispose(){disposed++;object.removeFromParent();}}}};
 const factory=Function(...Object.keys(scope),src.slice(src.indexOf('export function createFootNet')).replace('export function','return function'))(...Object.values(scope));
 const scene=new T.Scene(),f=factory({scene,low:true,world,docking:{onPeer(){},dropPeer(){}},maxPeers:0,scopeTarget:()=>target});
 for(let i=0;i<7;i++){const ft=[blue.x+6,blue.z+i*.3,0,0];f.onPeerState({i:'player0'+i,ft,rh:rookHeightCode({y:blue.y+RISE},ft,world)});}
 f.onPeerState({i:'player99',ft:[blue.x+300,blue.z,0,0]});
 f.tick(.016);assert.equal(models,0);
 target={x:blue.x,z:blue.z};for(let i=1;i<=7;i++){f.tick(.016);assert.equal(models,i);}
 assert.equal(f.peers.size,0);assert.equal(scene.children.length,7);assert.ok(scene.children.every(o=>o.visible&&Math.abs(o.position.y-blue.y-RISE)<.02));
 target=null;f.tick(.016);assert.ok(scene.children.every(o=>!o.visible));for(let i=0;i<8;i++)f.tick(.016);
 assert.equal(disposed,7);assert.equal(scene.children.length,0);
 f.clear();assert.equal(f.peers.size,0);
});
