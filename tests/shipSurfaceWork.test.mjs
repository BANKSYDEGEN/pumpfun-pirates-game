import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3} from 'three';
import {deckSurfaces} from '../js/dock/deckWalk.js';
import {createShipSwimHull} from '../js/dock/shipSwimHull.js';

test('repeated deck queries share geometry, not the selected level or door state',()=>{
  let samples=0;
  const route={
    lower:{x:1.6,y:2,top:3.25,fromZ:.9,toZ:-.6,width:1},
    helm:{x:0,z:-1.5},stand:{x:0,y:3.25,z:-1},door:{closed:true,width:1,z:.15},
    path:[{x:0,y:2,z:.6}],upperWidth:4,sternZ:-7,
    plan:{floor:2,z:-6,end:0,w:2,inside:1.5,front:-1.5,stair:{x:1,hx:.3,topZ:-2,bottomZ:-1}}
  };
  const deck=deckSurfaces({captainRoute:route,walkInfo:{deckY:()=>{samples++;return 2;},
    half:()=>3,z1:12,base:[[1,1.5,3,4]]}});
  for(let i=0;i<6;i++){
    const q=deck.at(0,2,2);
    assert.deepEqual(q,{stage:'deck',y:2});
    q.y=-1;
  }
  assert.equal(samples,1);
  assert.equal(deck.at(0,-3,2).stage,'room');
  assert.equal(deck.at(0,-3,3.25).stage,'quarter');
  assert.equal(deck.at(0,.15,2),null);
  route.door.closed=false;
  assert.equal(deck.at(0,.15,2).stage,'passage');
  route.door.closed=true;
  assert.equal(deck.at(0,.15,2),null);
  assert.equal(deck.at(.85,2.85,2),null);
  assert.equal(deck.at(.82,2.82,2).stage,'deck');
});

// Reference the original camera rule, sampling the full fleet at every step.
function fullSweep(hull,eye,out){
  if(hull.blocked(...eye.toArray(),false))return;
  const d=out.clone().sub(eye), n=Math.max(1,Math.ceil(d.length()/.16));
  for(let i=1;i<=n;i++){
    const point=eye.clone().addScaledVector(d,i/n);
    if(hull.blocked(...point.toArray(),false)){
      out.copy(eye).addScaledVector(d,(i-1)/n);return;
    }
  }
}

test('inclined fleet camera and swimmer agree with full hull scans, skipping off-ray profiles',t=>{
  const scene=new Group(), fleet=new Map(), h=createShipSwimHull(), full=createShipSwimHull();
  let probes=0, reference=0;
  const info={maxReach:22,z0:-13,z1:13,maxHalfWidth:3.4,
    tAt:z=>{probes++;return (z+13)/26;},
    rim:t=>2+((t-.47)*2)**2,shape:{halfW:t=>3.4*(1-.6*t**5),keel:()=>-2.6}};
  const unbounded={...info,maxHalfWidth:undefined,tAt:z=>{reference++;return (z+13)/26;}};
  const others=new Map();
  for(let i=0;i<14;i++){
    const x=(i%7-3)*8.7,z=i<7?-17:17;
    const mesh=new Group();mesh.position.set(x,-.1,z);
    mesh.rotation.set(.045,Math.PI*(i%2)+.18,Math.sin(i)*.14);
    mesh.scale.set(1+i*.008,1,1.02);
    const twin=mesh.clone();scene.add(mesh,twin);
    mesh.userData.swimHull=info;twin.userData.swimHull=unbounded;
    fleet.set(i,{ship:{mesh,x,z,alive:true}});
    others.set(i,{ship:{mesh:twin,x,z,alive:true}});
  }
  let clipped=0;
  for(let i=0;i<360;i++){
    const x=Math.sin(i*.03)*5,z=Math.cos(i*.04)*3;
    h.prepare(null,fleet,x,z);full.prepare(null,others,x,z);
    const eye=new Vector3(x,1.02,z),out=new Vector3(x+6*Math.cos(i*.3),1.45+Math.sin(i*.15),z+6*Math.sin(i*.3));
    const ref=out.clone();
    fullSweep(full,eye,ref);
    if(!out.equals(ref))clipped++;
    h.clampCamera(out,x,eye.y,z);
    assert.deepEqual(out,ref);
  }
  t.diagnostic(JSON.stringify({clipped,probes,reference}));
  assert.ok(clipped>0&&clipped<360);
  assert.ok(probes<reference*.2);
  for(let i=0;i<450;i++){
    const x=Math.sin(i*.24)*8,y=-3+Math.cos(i*.45)*4,z=Math.cos(i*.13)*12;
    assert.equal(h.blocked(x,y,z),full.blocked(x,y,z));
    assert.equal(h.blocksMove(x,y,z,x+.05,z-.08),full.blocksMove(x,y,z,x+.05,z-.08));
  }
});
