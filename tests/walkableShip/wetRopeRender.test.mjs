import '../helpers/threeRegister.mjs';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
const T=await import('three');
const {beginWetRopeMountDraw,wetRopeReleaseDraw,climb}=await import('../../js/shipAccess.js');
const shape=()=>new T.Vector3(3.18,-.5,.02);

test('wet mount keeps the real starting position and advances the exact same physical ride',()=>{
 function run(fix){
  const F={x:0,y:0,z:0,scale:1,scaleY:1,scaleZ:1,yaw:0};
  const S={local:(x,z)=>[x,z],global:(x,y,z)=>[x,y,z],layer(){}};
  const deckFrame=new T.Group();deckFrame.position.y=1.92;deckFrame.rotation.set(.03,0,-.065);
  const R=new T.Vector3(3,3.7,0),L=new T.Vector3(2.76,3.68,0),rug={top:3.54,bottom:-1};
  const D={frame:F,surface:S,deckFrame,bridge:{ladders:[{side:1,R,L,rung:rug}]}};
  const W={x:3.35,y:.2,z:.02,yaw:-Math.PI/2,camYaw:-Math.PI/2,look:Infinity,keys:{KeyW:true},swim:true,body:{}};
  assert.equal(beginWetRopeMountDraw(D,{...W,swim:false}),null);
  const mount=fix?beginWetRopeMountDraw(D,W):null;
  if(mount)assert.ok(deckFrame.localToWorld(mount.draw.clone()).distanceTo(new T.Vector3(W.x,W.y,W.z))<1e-9);
  const shown=new T.Vector3(W.x+.12,W.y+2.2,W.z-.14);
  const regrab=beginWetRopeMountDraw(D,W,shown);
  assert.ok(deckFrame.localToWorld(regrab.draw.clone()).distanceTo(shown)<1e-9,'turning back uses the still-visible prior rope pose');
  const actor=new T.Group();
  const a=new T.Vector3(3.35,R.y,0);
  climb(D,W,actor,[new T.Vector3(a.x,W.y,a.z),a,R,L],-Math.PI/2,null,{manual:true,rope:true,wetMountDraw:mount});
  const trace=[],pose=[];let i=0;
  for(;W.ride&&i<245;i++){
   W.ride(1/60);trace.push([W.x,W.y,W.z,W.yaw,W.camYaw,!!W.ride]);
   if(actor.userData.ladderRungFit){
    const feet=mount?.draw?.y??W.y,fit=actor.userData.ladderRungFit;
    assert.ok(Math.abs(fit.step*.29+rug.top-feet)<1e-9,'hand phase follows the visible rung');
    pose.push({i,fit:{...fit}});
   }
  }
  assert.ok(i<245);
  assert.equal(mount?.draw??null,null);
  return {trace,pose};
 }
 const stock=run(false),fit=run(true);
 assert.deepEqual(fit.trace,stock.trace);
 assert.deepEqual(fit.pose.filter(o=>o.i>=23),stock.pose.filter(o=>o.i>=23));
 assert.ok(fit.pose.filter(o=>o.i>=23).length>20,'preserved normal shaft grips');
});

test('post-rope water handoff reaches world swimming pose without mutating that pose',()=>{
 const feet=shape(),prev=new T.Vector3(3.05,2.43,.19),state={from:prev.clone(),age:0},out=new T.Vector3();
 assert.equal(wetRopeReleaseDraw(state,feet,1/60,out),true);
 assert.ok(feet.clone().add(out).distanceTo(prev)<1e-10);
 for(let i=0;i<24;i++)wetRopeReleaseDraw(state,feet,1/60,out);
 assert.equal(out.lengthSq(),0);
 assert.deepEqual(feet,shape(),'no change to actual swimmer foot placement');
 const source=readFileSync(new URL('../../js/playerView.js',import.meta.url),'utf8');
 assert.doesNotMatch(source.slice(source.indexOf('  function ray('),source.indexOf('  const lensGuard')),/viewWetRopeEye/);
 assert.match(source,/mode==='foot'&&!vrNow\)d\.viewWetRopeEye\?\.\(camera\.position\)/,'only the flat-screen displayed eye gets the handoff offset');
 const begin=source.indexOf('    camera.position.copy(pos);',source.indexOf('  function apply(){'));
 const end=source.indexOf('    camera.rotation.set',begin);
 const origin=source.slice(source.indexOf('  function storeEyeOrigin('), source.indexOf('  function ray('))+';storeEyeOrigin(d);';
 const displayed=new Function('camera','pos','mode','vrNow','d','eyeRay','ropeAim',source.slice(begin,end)+origin);
 const camera={position:new T.Vector3()},pos=new T.Vector3(1,2,3),ray={origin:[]},ropeAim=new T.Vector3();
 displayed(camera,pos,'foot',false,{viewWetRopeEye(v){v.y+=2.2;}},ray,ropeAim);
 assert.deepEqual(ray.origin,[1,2,3],'the actual render apply cannot change physical aim origin');
 assert.ok(Math.abs(camera.position.y-4.2)<1e-9);
 displayed(camera,pos,'deck',false,{viewWetRopeAim(p,out){return out.copy(p).add(new T.Vector3(0,1.92,0));}},ray,ropeAim);
 assert.deepEqual(ray.origin,[1,3.92,3],'the deck aim retains the stock hull-frame reference during a wet grab');
 assert.equal(camera.position.y,2);
});


test('rope draw cleanup does not subtract from positions that have since been reset',()=>{
 const source=readFileSync(new URL('../../js/dock/index.js',import.meta.url),'utf8');
 const undo=new Function('wetRopeDrawOffset','camera','pirate','wetRopeRelease',
   source.slice(source.indexOf('  function undoWetRopeDraw('),source.indexOf('  function clearPlank('))+
   ';undoWetRopeDraw();return wetRopeRelease;');
 const off=new T.Vector3(.14,2.42,-.04), rawFeet=new T.Vector3(8,0,4),rawEye=new T.Vector3(8,1.55,4);
 const pose={applied:true,drawn:rawFeet.clone().add(off),eye:rawEye.clone().add(off)};
 const camera={position:pose.eye.clone()},pirate={object:{position:pose.drawn.clone()}};
 assert.equal(undo(off.clone(),camera,pirate,pose),pose);
 assert.ok(camera.position.distanceTo(rawEye)<1e-10);
 assert.ok(pirate.object.position.distanceTo(rawFeet)<1e-10);
 const reset=new T.Vector3(11,4,22);
 camera.position.copy(reset);pirate.object.position.copy(reset);pose.applied=true;
 assert.equal(undo(off.clone(),camera,pirate,pose),null);
 assert.deepEqual(camera.position,reset);
 assert.deepEqual(pirate.object.position,reset);
});


test('switching to XR during release cannot carry a flat-screen camera offset',()=>{
 const source=readFileSync(new URL('../../js/dock/index.js',import.meta.url),'utf8');
 const from=source.indexOf('    if(wetRopeRelease){',source.indexOf('  function cameraHook('));
 const to=source.indexOf('    if(deckWalk) {',from);
 const apply=new Function('onFoot','deckWalk','walker','renderer','wetRopeRelease','wetRopeReleaseDraw',
   'pirate','dt','wetRopeDrawOffset','camera','THREE',source.slice(from,to)+';return wetRopeRelease;');
 const camera={position:new T.Vector3(1,2,3)},pirate={object:{position:new T.Vector3(1,.8,3)}};
 const offset=new T.Vector3(),xr={xr:{isPresenting:true}},W={swim:true},state={age:.1,from:new T.Vector3(1,3,3)};
 const next=apply(true,null,{w:W},xr,state,()=>{throw Error('XR consumed a flat-screen correction');},pirate,.016,offset,camera,T);
 assert.equal(next,null);
 assert.equal(offset.lengthSq(),0);
 assert.deepEqual(camera.position,new T.Vector3(1,2,3));
});
