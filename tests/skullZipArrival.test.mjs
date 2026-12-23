import assert from 'node:assert/strict';
import test from 'node:test';
import {fixture} from './helpers/bridgeFootFixture.mjs';
import {createZipline} from '../js/dock/zipline.js';
import {createHarborDeckLookup} from '../js/dock/world.js';
import {createWalker} from '../js/onfoot/walker.js';

for(const low of [true,false])test(`every zip arrives on visible planks and walks away ${low?'Low':'High'}`,t=>{
  const {F,T,floor,scene}=fixture(low),layout={FM:F,decks:[],footToHarbor:(x,z)=>[x,z]};
  let layer=null;
  const deckAt=createHarborDeckLookup(layout.decks,()=>layer);
  let ms=15000;
  t.mock.method(performance,'now',()=>ms);
  t.mock.method(Math,'random',()=>.5);
  const world={ground:(x,z)=>Math.max(floor.groundAt(x,z),deckAt(x,z)??-Infinity),
    blocked:(x,z,...from)=>deckAt.railHit(x,z)||floor.blocked(x,z,...from),layer:y=>{layer=y;floor.setLayer(y);},foot:floor,registerZipLanding:deckAt.addDeck,water:(x,z)=>deckAt(x,z)!==null?null:floor.waterAt(x,z)};
  world.stand=(x,z)=>{const g=world.ground(x,z),s=world.water(x,z);return s!==null&&s-g>F.FOOT_SWIM.depth?s-F.FOOT_SWIM.float:g;};
  const actor={object:new T.Group(),update(){}},walker=createWalker({camera:new T.PerspectiveCamera(),canvas:{addEventListener(){}},world,pirate:actor,low,touch:low}),w=walker.w;
  const crew={list:[0,1,2].map(()=>({x:0,y:0,z:0,body:{},p:{object:new T.Group()}}))};
  const zip=createZipline({scene,world,layout,walker,crew,low});
  assert.equal(layout.decks.length,4);
  assert.equal(layout.decks.filter(d=>deckAt(d.x,d.z)!==null).length,4,'all landings must register after indexing');
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,4),group=scene.getObjectByName('zipline');
  group.updateMatrixWorld(true);
  for(const deck of layout.decks){
    const p=deck.landing;
    const at=(u,v)=>[deck.x+(v-p.center)*Math.sin(deck.yaw)+u*Math.cos(deck.yaw),
      deck.z+(v-p.center)*Math.cos(deck.yaw)-u*Math.sin(deck.yaw)];
    const near=group.getObjectByName('zip_station_'+p.site+'_lod').levels[0].object;
    near.traverse(o=>{
      if(o.geometry)for(const a of Object.values(o.geometry.attributes))assert.ok(a.array.every(Number.isFinite));
    });
    world.layer(deck.y-5);
    assert.equal(deckAt(...at(0,0)),null,'do not lift a walker from underneath');
    world.layer(deck.y);
    assert.equal(deckAt.railHit(...at(p.post,0)),true);
    for(const u of [-.6,0,.6]){
      let previous=deck.y;
      for(let i=0;i<=72;i++){
        const v=p.front-.02-(p.front+p.back+p.run-.04)*i/72;
        const [x,z]=at(u,v),y=deckAt(x,z);
        assert.ok(y!==null&&!world.blocked(x,z),p.site+' blocked aisle '+u+' / '+v);
        ray.ray.origin.set(x,y+.45,z);
        const hit=ray.intersectObject(near,true).find(h=>h.normal?.y>.68);
        assert.ok(hit && Math.abs(hit.point.y-y)<.016,p.site+' support mismatch '+[u,v,y,hit?.point.y]);
        assert.ok(Math.abs(previous-y)<.035,'no sudden step on the ramp');
        previous=y;
      }
      const end=at(u,-p.back-p.run-.015);
      assert.ok(Math.abs(world.ground(...end)-previous)<.08,'apron must meet local grade');
    }
    world.layer(null);
  }
  for(const line of zip.lines){
    for(const fromA of [true,false]){
      for(let i=0;i<=140;i++){
        const t=i*.025/line.Z.L, pos=line.P(fromA?t:1-t);
        const ground=world.ground(pos.x,pos.z),deck=deckAt(pos.x,pos.z);
        const top=Math.max(ground,deck??-Infinity,F.Htri(pos.x,pos.z));
        assert.ok(pos.y-zip.ZIP.hang-zip.ZIP.bob>top+.012,line.id+' approach clips deck or ridge');
      }
    }
  }
  for(const path of F.MAP_PATHS().areas.filter(p=>['wf_hill_trail','wf_lakeside_walk'].includes(p.id))){
    for(let i=1;i<path.pts.length;i++){
      const [x,z]=path.pts[i-1],[a,b]=path.pts[i];
      for(let j=0;j<=30;j++)assert.equal(deckAt.railHit(x+(a-x)*j/30,z+(b-z)*j/30),false,path.id);
    }
  }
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
    for(const c of crew.list){
      assert.equal(c.y,deckAt(c.x,c.z));
      assert.ok(!world.blocked(c.x,c.z)&&Math.hypot(c.x-x,c.z-z)>.67,'clear crew slot');
    }
    {
      assert.ok(min>-.015,`${spot.id} landing clips visible stone/wood by ${min}`);
      assert.ok(Math.abs(margin())<.015,'visible planks and final foot support agree');
      assert.ok(maxStep<.08,'arrival blends instead of moving the player instantly');
      assert.notEqual(deckAt(x,z),null,'land on actual deck footprint');
      const exitYaw=yaw;
      w.keys.KeyW=true;w.camYaw=exitYaw;
      let minOff=Infinity;
      for(let i=0;i<42;i++){
        const prev=w.y;update();minOff=Math.min(minOff,margin());
        assert.ok(!w.air&&!w.swim&&Math.abs(prev-w.y)<.06,spot.id+' walked off a lip');
      }
      w.keys.KeyW=false;
      assert.ok(Math.hypot(w.x-x,w.z-z)>2.5&&!w.air&&!w.swim);
      assert.ok(minOff>-.025,'walk-away must clear the visible apron');
    }
    walker.exit();ms+=3000;
  }
});
