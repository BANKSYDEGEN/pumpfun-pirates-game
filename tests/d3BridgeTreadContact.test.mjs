import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture,params} from './helpers/bridgeFootFixture.mjs';
import RopeBridge,{RB} from '../js/island/areas/ropeBridge.js';
import {createWalker} from '../js/onfoot/walker.js';

for(const low of [true,false])test(`D3 native near apron and treads support feet, ${low?'Low':'High'}`,()=>{
  const {T,F,floor}=fixture(low),art=RopeBridge.build({...params,low,H:F.H});
  art.near.updateMatrixWorld(true);
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,.55);
  let count=0,max=0;
  for(const [a,b] of [[RB.s1,RB.zS],[RB.zN,RB.n1]])for(let z=a+.025;z<b;z+=.10)for(const x of [14.9,15.5,16,16.5,17.1]){
    const contact={}, y=floor.groundAt(x,z,contact);
    ray.ray.origin.set(x,y+.2,z);
    const rendered=ray.intersectObject(art.near,true)[0]?.point.y;
    assert.ok(Number.isFinite(rendered),`missing native deck at ${x},${z}`);
    max=Math.max(max,Math.abs(y-rendered));count++;
  }
  assert.ok(count>=3300&&max<.015,`max native feet mismatch: ${max} over ${count} samples`);
  // Match the Harbor adapter's resolved contact descriptor. The nominal
  // route probing/props/shore support still uses the same graded deck.
  const trace=(start,end,x,contactEnabled)=>{
    const contact={y:null};
    const world={ground:(x,z)=>{contact.y=null;return floor.groundAt(x,z,contactEnabled?contact:null);},
      stand:floor.groundAt,water:floor.waterAt,blocked:floor.blocked,layer:floor.setLayer,
      stairContact:(_x,_z,y)=>contact.y!==null&&Math.abs(contact.y-y)<.001};
    const camera=new T.PerspectiveCamera(), obj=new T.Group();
    const walker=createWalker({camera,canvas:document.createElement('canvas'),world,pirate:{object:obj,update(){}},low,touch:low,canExplore:()=>true});
    const {w}=walker;
    walker.enter(x,start,end>start?0:Math.PI);
    w.camYaw=end>start?0:Math.PI;w.keys.KeyW=true;
    const z=[];
    for(let i=0;i<1800&&Math.abs(end-w.z)>.11;i++){
      walker.update(1/60);
      assert.ok(!w.swim&&!w.air&&Number.isFinite(w.y),JSON.stringify({x,z:w.z,y:w.y}));
      z.push(w.z);
    }
    assert.ok(Math.abs(end-w.z)<.11,`did not reach bridge approach ${end}: ${w.z}`);
    return z;
  };
  for(const lane of [15,16,17])for(const dir of [1,-1]){
    const [start,end]=dir===1?[-149.8,-45.2]:[-45.2,-149.8];
    assert.deepEqual(trace(start,end,lane,true),trace(start,end,lane,false));
  }
  const water=floor.waterAt(16,-82);
  assert.ok(Number.isFinite(water));
  floor.setLayer(water-.25);
  try {
    const c={y:null}, y=floor.groundAt(16,-82,c);
    assert.equal(y,floor.groundAt(16,-82));
    assert.ok(y<water);
    assert.equal(c.y,null);
  } finally { floor.setLayer(null); }
});
