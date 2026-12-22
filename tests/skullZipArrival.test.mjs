import assert from 'node:assert/strict';
import test from 'node:test';
import {fixture} from './helpers/bridgeFootFixture.mjs';
import {createZipline} from '../js/dock/zipline.js';
import {createHarborDeckLookup} from '../js/dock/world.js';
import {createWalker} from '../js/onfoot/walker.js';

for(const low of [true,false])test(`actual Skull zip arrives on visible planks and walks away ${low?'Low':'High'}`,t=>{
  const {F,T,floor,scene}=fixture(low),layout={FM:F,decks:[],footToHarbor:(x,z)=>[x,z]};
  const deckAt=createHarborDeckLookup(layout.decks);
  let ms=15000;
  t.mock.method(performance,'now',()=>ms);
  t.mock.method(Math,'random',()=>.5);
  const world={ground:(x,z)=>Math.max(floor.groundAt(x,z),deckAt(x,z)??-Infinity),
    blocked:floor.blocked,layer:floor.setLayer,foot:floor,registerSkullZipLanding:deckAt.addDeck,water:(x,z)=>deckAt(x,z)!==null?null:floor.waterAt(x,z)};
  world.stand=(x,z)=>{const g=world.ground(x,z),s=world.water(x,z);return s!==null&&s-g>F.FOOT_SWIM.depth?s-F.FOOT_SWIM.float:g;};
  const actor={object:new T.Group(),update(){}},walker=createWalker({camera:new T.PerspectiveCamera(),canvas:{addEventListener(){}},world,pirate:actor,low,touch:low}),w=walker.w;
  const crew={list:[0,1,2].map(()=>({x:0,y:0,z:0,body:{},p:{object:new T.Group()}}))};
  const zip=createZipline({scene,world,layout,walker,crew,low});
  assert.equal(layout.decks.length,4);
  assert.equal(layout.decks.filter(d=>deckAt(d.x,d.z)!==null).length,1,'actual world order: only stock Skull landing is added after indexing');
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,4),group=scene.getObjectByName('zipline');
  group.updateMatrixWorld(true);
  const expected={zip_skull_wf:[1400,1412],zip_skull:[1880,1905],zip_castle:[765,780],zip_castle_wf:[870,900]};
  function margin(){
    const y=w.y+.8;ray.ray.origin.set(w.x,y,w.z);
    const hit=ray.intersectObject(group,true).find(h=>h.point.y<y&&h.normal?.y>.65);
    return w.y-Math.max(F.Htri(w.x,w.z),hit?.point.y??-Infinity);
  }
  const update=()=>{ms+=1000/60;walker.update(1/60);};
  for(const spot of zip.spots){
    const line=zip.lines.find(l=>l.id===spot.lineId),ahead=spot.end==='A', yaw=line.yawAB+(ahead?0:Math.PI);
    w.y=world.ground(spot.x,spot.z);walker.enter(spot.x,spot.z,yaw);w.look=Infinity;
    for(const c of crew.list)Object.assign(c,{x:w.x,y:w.y,z:w.z});
    assert.equal(zip.start(spot),true);
    let n=0,min=Infinity,slide=0,prior=null,maxStep=0;
    while(zip.riding&&n++<2700){
      const ph=zip.state.ph;
      if(ph==='slide')slide++;
      update();
      if(ph==='lower'){
        min=Math.min(min,margin());
        if(prior)maxStep=Math.max(maxStep,Math.hypot(w.x-prior[0],w.y-prior[1],w.z-prior[2]));
        prior=[w.x,w.y,w.z];
      }
    }
    assert.equal(zip.riding,false);assert.ok(slide>650);
    assert.ok(n>=expected[spot.id][0]&&n<=expected[spot.id][1],`${spot.id}: ${n} frames`);
    assert.ok(!w.air&&!w.swim);
    assert.ok(crew.list.every(c=>!c.zip&&Number.isFinite(c.y)&&!c.body.air));
    const x=w.x,z=w.z;
    if(spot.id==='zip_skull_wf'){
      assert.ok(min>-.015,`Skull landing clips visible stone/wood by ${min}`);
      assert.ok(Math.abs(margin())<.015,'visible planks and final foot support agree');
      assert.ok(maxStep<.08,'arrival blends instead of moving the player instantly');
      assert.notEqual(deckAt(x,z),null,'land on actual deck footprint');
      const exitYaw=line.yawAB;
      w.keys.KeyW=true;w.camYaw=exitYaw;
      let minOff=Infinity;
      for(let i=0;i<42;i++){update();minOff=Math.min(minOff,margin());}
      w.keys.KeyW=false;
      assert.ok(Math.hypot(w.x-x,w.z-z)>2.5&&!w.air&&!w.swim);
      assert.ok(minOff>-.13,'walk-away crosses only the existing low threshold, not stair geometry');
    }
    walker.exit();ms+=3000;
  }
});
