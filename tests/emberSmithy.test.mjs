import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';

globalThis.location={hostname:'localhost',search:'?coast=1',href:'http://localhost/?coast=1'};
const F=await import('../js/island/foot.js');
const {EMBER:s}=await import('../js/island/areas/southSites.js');
const {createIndoorWalls}=await import('../js/dock/indoorWalls.js');
const {createHarborShelter}=await import('../js/dock/weatherShelter.js');
const {forgePrompt,atForge}=await import('../js/inventory/forgePosition.js');
const identity=(x,z)=>[x,z];
const path=F.MAP_PATHS().areas.find(p=>p.id==='ember_smithy').pts;
F.buildInland(new Proxy({},{get:()=>[0,0,1,1]}),true,[]);

test('both swings meet the billet, rebound, shed scale and release their props',async()=>{
  const {smithPose}=await import('../js/island/areas/mossbeard.js');
  const pose=await import('../js/onfoot/swimPose.js');
  const actor=new T.Group(),root=new T.Group(),state={t:0};
  actor.position.set(129.56,7.002,516.292);actor.add(root);
  const bones=Object.fromEntries(pose.BONES.map(key=>{
    const b=new T.Bone();b.name=key;root.add(b);return [key,b];
  }));
  bones.spine.position.y=.79;
  for(const side of ['R','L']){
    const upper=bones['upperarm.'+side],lower=bones['forearm.'+side],sign=side==='R'?-1:1;
    bones.spine.add(upper);upper.add(lower);
    upper.position.set(.23*sign,.319,0);lower.position.x=.217*sign;
  }
  let step;
  smithPose({root,scene:root,addPost:(id,fn)=>{step=fn;}},pose,state);
  const h=actor.getObjectByName('smith_hammer'),sparks=actor.getObjectByName('hammer_scale');
  const faceAt=t=>{
    state.t=t;step();
    return h.localToWorld(new T.Vector3(0,-.119,.379));
  };
  for(const offset of [0,1.4]){
    // Alternate full blows with shorter finishing taps.
    const height=faceAt(offset+.817).y-(s.y+1.119);
    assert.ok(offset===0?height>.49:height>.38&&height<.46);
    assert.ok(!sparks.visible);
    const hit=faceAt(offset+1.115);
    assert.ok(Math.abs(hit.y-(s.y+1.119))<.003);
    assert.ok(Math.hypot(hit.x-129.33,hit.z-517.02)<.044);
    let prev=hit;
    for(let frame=1;frame<=84;frame++){
      const point=faceAt(offset+1.115+frame/60);
      assert.ok(point.distanceTo(prev)<.095);
      if(frame===3)assert.ok(sparks.visible&&point.y>hit.y+.049);
      if(frame===16)assert.ok(!sparks.visible);
      prev=point;
    }
  }
  state.releaseTools();assert.deepEqual(actor.children,[root]);
});

function walk(points,sample=()=>{}){
  let [a,b]=points[0],h=F.areaDeckAt(a,b)??F.H(a,b);
  try{
    for(let i=1;i<points.length;i++){
      const [x,z]=points[i-1],[u,v]=points[i],steps=Math.ceil(Math.hypot(u-x,v-z)*4);
      for(let j=1;j<=steps;j++){
        const X=x+(u-x)*j/steps,Z=z+(v-z)*j/steps;
        const y=F.areaDeckAt(X,Z)??F.H(X,Z);
        F.setLayer(h);
        assert.ok(!F.hitCollider(X,Z,.45,a,b),'blocked '+[X,Z]);
        assert.ok(Math.abs(y-h)<.125,'step '+[X,Z,y-h]);
        sample(X,Z);
        a=X;b=Z;h=y;
      }
    }
  }finally{F.setLayer(null);}
  return {x:a,z:b,y:h};
}
test('Doubloon Trail connects all the way through the smithy door on both terrain tiers',()=>{
  const [x,z]=path[0];
  assert.ok(F.TRAILS.B.some(([a,b])=>Math.hypot(a-x,b-z)<.035));
  for(const low of [false,true]){
    const {data,width}=F.roadMask(low).tex.image,step=low?1.5:1;
    const paint=(a,b)=>data[2*(Math.round((a+940)/step)+width*Math.round((b+820)/step))];
    walk(path,(a,b)=>assert.ok(paint(a,b)>127,'missing cobbles '+[a,b]));
    assert.equal(paint(136,532),0);
  }
  for(const x of [130.6,132,133.4])walk([[x,524],[x,519]]);
});
test('dry foundation, solid walls and clear approaches to Silas and the anvil',()=>{
  for(let x=s.x-6.5;x<=s.x+6.5;x+=.5)for(let z=s.z-4.75;z<s.z+5.9;z+=.5){
    const y=F.areaDeckAt(x,z);
    assert.equal(y,s.y+.062);
    assert.ok(F.H(x,z)<y);
  }
  for(const [x,z] of [[125.65,516],[138.35,516],[132,511.38],[136,520.91],[128,520.91]])
    assert.ok(F.hitCollider(x,z,.45),'missing wall '+[x,z]);
  const signal=F.INTERACT.find(p=>p.id===s.id);
  const q=forgePrompt({site:s,active:true,toHarbor:identity});
  assert.ok(signal.x-signal.r>s.x+8);
  walk([[s.x+7.6,524],[s.x+7.6,511]]);
  const talk=walk([[132,524],[signal.x,524],[signal.x,signal.z]]);
  const craft=walk([path.at(-1),[130,q.z],[q.x,q.z]]);
  walk([[132,520],[132,515],[135,515]]);
  assert.ok(F.hitCollider(132,513,.45));
  assert.ok(F.hitCollider(129.33,517.02,.45));
  assert.ok(F.hitCollider(127.87,516.13,.45));
  assert.ok(!atForge({x:127.73,y:6.94,z:518.34},q));
  assert.ok(atForge(craft,q));
  assert.ok(!atForge(talk,q));
  assert.ok(Math.hypot(craft.x-signal.x,craft.z-signal.z)>signal.r);
});
test('camera passes through door, stops at walls, and weather follows the rotated harbor frame',()=>{
  const clip=createIndoorWalls({toF:identity,kit:()=>null});
  const v=(x,z)=>new T.Vector3(x,s.y+2,z);
  assert.equal(clip(v(132,525),132,s.y+1.6,519).z,525);
  assert.equal(clip(v(132,519),132,s.y+1.6,525).z,519);
  assert.ok(clip(v(136,525),136,s.y+1.6,519).z<520.91);
  assert.ok(clip(v(142,519),132,s.y+1.6,519).x<138.35);
  const shelter=createHarborShelter({footToHarbor:(x,z)=>[-z,x],camRooms:[],hillPlaces:[],hall:()=>null});
  const r=shelter.rooms().find(r=>r.id===s.id);
  assert.deepEqual([r.x,r.z,r.ux,r.uz],[-s.z-.19,s.x,0,1]);
  assert.ok(r.y0<s.y&&r.ceil>s.y+4.5&&r.hw>=6.55&&r.hd>5.5);
});
