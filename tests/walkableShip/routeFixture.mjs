import '../helpers/threeRegister.mjs';
import {readFileSync} from 'node:fs';
const source=readFileSync(new URL('../../js/dock/index.js',import.meta.url),'utf8');
Object.assign(globalThis,{createCrewRoomDisplay:()=>new T.Group(),dressCabinCrew(){},useDoor(){},toggleAccess(){},holdLadder(){},restAt(){}});
const shipActions=new Function('setActs','shipRest',source.slice(source.indexOf('  function shipActions('),source.indexOf('  function holdMask('))+';return shipActions;');
import assert from 'node:assert/strict';
import * as T from 'three';
import {captainRoute} from '../../js/captainRoute.js';
import {buildQuarters} from '../../js/captainQuarters.js';
import {mountDeckSurface} from '../../js/dock/deckWalk.js';
import {makeBoarding,climb,cutDeck} from '../../js/shipAccess.js';
import {lookoutRoute,focusLookoutSpyglass,applyLookoutProjection} from '../../js/lookoutRoute.js';
const testGeo=new T.BufferGeometry();
testGeo.setAttribute('position',new T.Float32BufferAttribute([2,0,-2,-2,0,-2,2,0,2,-2,0,2],3));
testGeo.setAttribute('uv',new T.Float32BufferAttribute([0,1,0,-1,1,1,1,-1],2));
testGeo.setIndex([0,1,2,1,3,2]);cutDeck(testGeo,0);
const deckMesh=new T.Mesh(testGeo,new T.MeshBasicMaterial({side:T.DoubleSide}));
const hit=x=>new T.Raycaster(new T.Vector3(x,1,0),new T.Vector3(0,-1,0)).intersectObject(deckMesh).length;
assert(!hit(0)&&hit(.7));
const ctx=new Proxy({},{get:()=>()=>ctx});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
for(const n of [16,24,32])for(const side of [-1,1])for(const eyeView of [true,false]){
 const r=captainRoute({zAt:t=>n*(t-.5),tAt:z=>z/n+.5,deckAt:()=>1.1,beam:5.2,roomTop:4.1,upperRise:n>16?.8:0});
 const root=new T.Group();
 buildQuarters(root,r,{lite:n===16,shadows:false,wallAt:()=>2.38,deckY:()=>1.1,aft:r.sternZ-.07,split:r.lower.toZ});
 assert.equal(r.leaves.length,2);assert(r.plan.l>2.8);assert(r.cover);
 root.traverse(o=>{if(o.geometry)assert(o.geometry.attributes.position.array.every(Number.isFinite));});
 const W={body:{},eyeView},frame={yaw:side*.73,x:45,z:26,y:.2,scale:1.12};
 const mast=r.door.z+n*.18;
 const lookout=lookoutRoute({mast,floor:1.1,top:12,tower:n>20,scope:true}),path=lookout.path;
  const meta={captainRoute:r,walkInfo:{z1:n*.3,half:()=>2.3,deckY:()=>1.1,base:[[-.58,.58,mast-.58,mast+.58]]},
 lookoutRoute:lookout};
 const S=mountDeckSurface(meta,frame,()=>W),D={surface:S,frame,deckFrame:root,mesh:{userData:meta}};
 const [x,y,z]=S.global(8*side,.72,0);
 const B=makeBoarding(D,{ashore:{x,z}},{ground:()=>y});assert(B);
 const set=p=>{[W.x,W.y,W.z]=S.global(p.x,p.y,p.z);S.layer(W.y);};
 const walk=(...points)=>{
   for(const dest of points){
     const [x,z]=S.local(W.x,W.z),steps=Math.max(1,Math.ceil(Math.hypot(x-dest.x,z-dest.z)/.045));
     for(let i=1;i<=steps;i++){
       const a=x+(dest.x-x)*i/steps,b=z+(dest.z-z)*i/steps;
       const [xx,,zz]=S.global(a,0,b);
       if(S.blocked(xx,zz))throw Error(JSON.stringify({n,side,a,b,dest,prev:(W.y-frame.y)/frame.scale,layers:S.deck.layers(a,b)}));
       W.x=xx;W.z=zz;W.y=S.ground(xx,zz);S.layer(W.y);
       if(!eyeView){const v=new T.Vector3(xx+1,W.y+3,zz+2);S.camClamp(v,xx,W.y+1.45,zz);assert(v.toArray().every(Number.isFinite));}
     }
   }
 };
 set(B.A);walk(B.B,B.C,r.path[0]);
 const p=r.plan,d=r.door,h={x:0,z:p.hatch,y:p.floor},lo={...h,y:p.low};
 assert(!S.deck.layers(0,d.z).some(q=>q.stage==='passage'));
 d.closed=false;walk(h,{x:0,z:p.head+.8},h);
 const found=new Set();
 const actions=shipActions((...a)=>a.forEach(q=>q&&found.add(q.label)),{posed:false});
 for(let x=-p.w;x<=p.w;x+=.07)for(let z=p.z;z<p.end;z+=.07){
   if(!S.deck.layers(x,z).some(v=>v.stage==='room'))continue;
   actions(D,W,x,z);
 }
 for(const key of ['HULL STORAGE','PARROT CAGE','SIT AT DESK','LIE IN BED','CHANGE CLOTHES','CREW COLORS'])assert(found.has(key),key+' missing on '+n);
 const obj=new T.Group();
 function finish(){let i=0;while(W.ride&&i++<900)W.ride(1/60);assert(!W.ride);}
 climb(D,W,obj,[lo],0);finish();walk({x:0,z:p.hatch-1.45},lo);
 climb(D,W,obj,[h],0);finish();walk(...r.path);assert(S.nearHelm());
 walk(...r.path.slice().reverse(),path[0]);assert.equal(S.lookoutNear(W),'lookoutUp');
 assert(S.lookoutRide(W,obj,false));finish();S.layer(W.y);
 assert.equal(S.lookoutNear(W),'spyglass');
 const cam=new T.PerspectiveCamera(68,1,.05,500);
 const old=focusLookoutSpyglass(cam,frame.scale);assert.equal(cam.fov,20);
 applyLookoutProjection(cam,old.base.fov,old.base.near);assert.equal(cam.fov,68);
 walk(path[2]);assert(S.lookoutRide(W,obj,true));finish();S.layer(W.y);
 walk(r.path[0],B.C,B.B,B.A);assert(B.dock(W));
 set({...B.R,y:-.3});climb(D,W,obj,[B.R],side*Math.PI/2);finish();walk(B.L,r.path[0]);B.remove();
 console.log('OK',n,side,eyeView?'eye':'chase');
}
// Exercise the dock's actual invitation logic with two simulated peers.
{
 const peer={dk:'north',ship:{alive:true,mesh:{visible:true,userData:{captainRoute:{plan:{}}}}}};
 const peers=new Map([['captain',peer]]),clock={t:100,now(){return this.t}};
 const b={id:'north',ashore:{x:0,z:0}};
 const q=new Function('ctx','performance','layout',`
 let onFoot=true,houses=null,shipHull=null;
 `+source.slice(source.indexOf('  let allowVisitors='),source.indexOf('  function leaveVisit('))+
 'return {receiveCabin,visitorShip,nearbyVisit};')({pvp:()=>({peers})},clock,{berths:[b]});
 const msg={i:'captain',dk:'north',cqVisit:1};
 assert(!q.visitorShip('captain',b));q.receiveCabin(msg);
 assert.equal(q.visitorShip('captain',b),peer.ship);
 assert.equal(q.nearbyVisit({x:0,z:0}).label,'VISIT SHIP');
 assert(!q.nearbyVisit({x:20,z:0}));
 assert(!q.visitorShip('captain',{id:'south'}));assert(!q.visitorShip('other',b));
 q.receiveCabin({...msg,cqVisit:0});assert(!q.visitorShip('captain',b));
 q.receiveCabin(msg);clock.t+=3600;assert(!q.visitorShip('captain',b));
 q.receiveCabin(msg);peer.dk='';assert(!q.visitorShip('captain',b));
 peer.dk='north';peer.ship.sinking=true;assert(!q.visitorShip('captain',b));
 Object.assign(globalThis,{leaveVisit(){},useDoor(){},toggleAccess(){}});
 const mock=new Function('shipRest','setActs',source.slice(source.indexOf('  function shipActions('),source.indexOf('  function holdMask('))+';return shipActions;');
 let buttons;const actions=mock({posed:false},(...a)=>buttons=a.filter(Boolean).map(k=>k.label));
 const D={visit:true,frame:{y:0,scale:1},surface:{deck:{route:{door:{z:0,closed:true},plan:{floor:1.5}}}}};
 actions(D,{y:1.5},0,.8);assert.deepEqual(buttons,['OPEN QUARTERS','RETURN TO DOCK']);
 actions(D,{y:1.5},0,-4);assert.deepEqual(buttons,['RETURN TO DOCK']);
 D.visit=false;
 const owner=new Function('setActs','shipRest','allowVisitors',source.slice(source.indexOf('  function shipActions('),source.indexOf('  function holdMask('))+';return shipActions;');
 for(const allowed of [true,false]){
 const menu=owner((...a)=>buttons=a.filter(Boolean).map(k=>k.label),{posed:false},allowed);
 menu(D,{y:1.5},0,.8);assert.equal(buttons[1],allowed?'LOCK QUARTERS':'UNLOCK QUARTERS');
 }
 console.log('Captain / visitor checks passed');
}
