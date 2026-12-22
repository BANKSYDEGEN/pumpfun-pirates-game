import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Use the coast's actual collision hash, height layers and world transforms.
globalThis.location={search:'?coast=1&plaza=2',hostname:'localhost'};
const F=await import('../js/island/foot.js');
const {CO,PV}=F;
const {HQ,HQ_LADDER:L,HQ_ROOF:R,HQ_COVER}=await import('../js/pumpfun/site.js');
const {hqParts,hqLadderParts}=await import('../js/pumpfun/model.js');
const {createLadders}=await import('../js/dock/ladders.js');
const {placeBody,stepBody}=await import('../js/onfoot/physics.js');
const {createHarborShelter}=await import('../js/dock/weatherShelter.js');
const {surfaceWeatherMaterial}=await import('../js/island/surfaceWeather.js');
const T=await import('three');
const town=(x,z)=>CO.toHarbor(...CO.t2w(x,z));
const layout={FM:F,CO,footToHarbor:CO.toHarbor,decks:PV.harborParts(town,CO.t2wYaw).decks};
const atlas=new Proxy({},{get:()=>[0,0,1,1]});
F.buildCoast(atlas,true,[],false);
const world={
  layer:F.setLayer,
  ground:(x,z)=>F.areaDeckAt(...CO.fromHarbor(x,z))??PV.STREET_Y,
  water:()=>null,
  blocked:(x,z)=>F.hitCollider(...CO.fromHarbor(x,z))
};
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' vs '+b);
const parts=hqParts(), hardware=hqLadderParts();
const cover=createHarborShelter({footToHarbor:CO.toHarbor,camRooms:PV.CAM_ROOMS,hillPlaces:[],hall:()=>null});

test('ceiling laps into every inner wall, roof and rungs exist on both tiers',()=>{
  const timber=parts.find(p=>p.mat===26 && p.w>25 && p.d>30 && p.y>HQ.floor+HQ.ceil);
  assert.ok(timber.x-timber.w/2<HQ.lx0+.6 && timber.x+timber.w/2>HQ.lx1-1);
  assert.ok(timber.z-timber.d/2<HQ.lz0+.6 && timber.z+timber.d/2>HQ.lz1-.6);
  const roof=parts.find(p=>p.mat===22&&p.d>30&&p.w>25);
  close(roof.y+roof.h/2,R.y);
  for(const low of [true,false]){
    const pieces=[...parts,...hardware].filter(p=>!low||!p.detail);
    const rungs=pieces.filter(p=>p.x===L.rung[0]&&p.z===L.rung[1]&&p.mat===26&&p.d===2*L.halfWidth);
    assert.ok(rungs.length>38);
    rungs.forEach((p,i)=>close(p.y,R.y-(i+1)*L.spacing));
    // Sweep the player's centre across the notch at the actual boot height.
    for(let x=L.rung[0]+.32;x>=L.land[0];x-=.025){
      const hit=pieces.find(p=>p.kind==='box'&&Math.abs(p.x-x)<p.w/2+.16&&
        Math.abs(p.z-L.rung[1])<p.d/2+.38&&p.y+p.h/2>R.y+.01&&p.y-p.h/2<R.y+1.85);
      assert.equal(hit,undefined,JSON.stringify(hit));
    }
  }
});

test('rain and snow cover meets the inner stone faces, roof and street remain outside',()=>{
  const room=cover.rooms().filter(q=>q.id===HQ.id);
  assert.equal(room.length,1);
  assert.equal(room[0],cover.hq);
  const under=(lx,y,lz)=>{
    const [x,z]=town(lx,lz), sel=cover({x,y,z});
    return sel.rooms.slice(0,sel.len).some(q=>{
      const a=x-q.x,b=z-q.z;
      return q.id===HQ.id && y>=q.y0 && y<=q.ceil && Math.abs(a*q.ux+b*q.uz)<q.hw && Math.abs(b*q.ux-a*q.uz)<q.hd;
    });
  };
  for(const x of [HQ.lx0+.6,R.lx,HQ.lx1-1])for(const z of [HQ.lz0+.6,R.lz,HQ.lz1-.6]){
    assert.ok(under(x,HQ.floor,z));
    assert.ok(under(x,HQ.floor+HQ.ceil+.005,z));
    assert.ok(!under(x,R.y,z));
  }
  assert.ok(!under(L.rung[0],HQ.floor+2,L.rung[1]));
  assert.ok(HQ_COVER.ceil<R.y);
});

test('the hall uses texture lighting and exact weather exclusion on both shader tiers',()=>{
  const render=readFileSync(new URL('../js/pumpfun/render.js',import.meta.url),'utf8');
  assert.doesNotMatch(render,/hq_night_fill|function nightFill/);
  for(const low of [true,false])for(const hq of [null,cover.hq]){
    const mat=surfaceWeatherMaterial(new T.MeshToonMaterial(),{uniforms:{}},{low,hq});
    const s={...T.ShaderLib.toon,uniforms:{}};
    mat.onBeforeCompile(s);
    assert.equal(s.fragmentShader.includes('if(inHall)exposed=0.0;'),!!hq);
    assert.equal(s.fragmentShader.includes('vec3 warm=diffuseColor.rgb'),!!hq);
    assert.doesNotMatch(s.fragmentShader,/WX_INTERIOR|WX_DETAIL/);
    mat.dispose();
  }
});

test('walk under the roof through both doors and around the top without falling into the hall',()=>{
  for(const [x,z] of [[HQ.door.lx,HQ.door.lz],[HQ.hillDoor.lx,HQ.hillDoor.lz]]){
    F.setLayer(HQ.floor);
    assert.ok(!F.hitCollider(...CO.t2w(x,z)));
    F.setLayer(R.y);
    assert.ok(F.hitCollider(...CO.t2w(x,z)));
  }
  F.setLayer(R.y);
  for(let x=HQ.lx0+3;x<=HQ.lx1-3;x+=.5)for(let z=HQ.lz0+3;z<=HQ.lz1-3;z+=.5){
    const p=CO.t2w(x,z);
    assert.ok(!F.hitCollider(...p),[x,z].join(','));
    close(F.areaDeckAt(...p),R.y);
  }
  F.setLayer(null);
  close(F.areaDeckAt(...CO.t2w(R.lx,R.lz)),HQ.floor+.06);
});

function setup(){
  const [x,z]=town(L.rung[0]+.9,L.rung[1]);
  const w={active:true,x,z,y:PV.STREET_Y,body:{},keys:{},camYaw:Math.PI,pitch:.28};
  const pirate={object:{userData:{}}};
  placeBody(w.body,world,x,z,w.y);
  const followers=[0,1].map(i=>({x:x+i,z,y:w.y,body:{}}));
  const crewF={active:true,list:[followers[0]]},petF={active:true,state:followers[1]};
  const controller=createLadders({world,layout,walker:{w},pirate,crewF,petF});
  const live=controller.list.find(q=>q.id===L.id);
  assert.ok(live?.climbable);
  close(live.landX,town(...L.land)[0]);close(live.landZ,town(...L.land)[1]);
  const frame=()=>{
    controller.tick(1/60);
    if(w.ride?.(1/60)==='done'){
      placeBody(w.body,world,w.x,w.z,w.y);
      w.y=w.body.y;
    }
  };
  const run=n=>{for(let i=0;i<n;i++)frame();};
  return {w,live,controller,run,pirate,followers};
}

for(const stick of [false,true])test((stick?'stick':'keyboard')+' climbs, hangs, walks onto the deck, and descends to dry street',()=>{
  const {w,live,controller,run,pirate,followers}=setup();
  const move=n=>{if(stick)w.joy={on:true,x:0,y:-n};else w.keys={KeyW:n>0,KeyS:n<0};};
  w.camYaw=live.climbYaw;
  move(1);run(100);
  assert.ok(w.ride && w.y>HQ.floor+3 && w.y<R.y-3);
  close(pirate.object.userData.ladderSpacing,L.spacing);
  const y=w.y;move(0);run(20);close(w.y,y);
  move(1);run(310);assert.ok(!controller.climbing);close(w.y,R.y);
  close(w.x,live.landX);close(w.z,live.landZ);
  for(let i=0;i<60;i++)stepBody(w.body,world,w.x,w.z,1/60);
  close(w.body.y,R.y);assert.ok(!w.body.air);
  for(const companion of followers)close(companion.y,R.y);
  assert.ok(!('ladderStep' in pirate.object.userData));
  move(0);run(60);
  w.camYaw=live.climbYaw+Math.PI;
  move(1);run(70);
  assert.ok(controller.climbing);
  move(-1);run(340);
  assert.ok(!controller.climbing && !w.body.swim && !world.blocked(w.x,w.z));
  close(w.y,PV.STREET_Y);
  for(const companion of followers)close(companion.y,PV.STREET_Y);
  assert.ok(Math.hypot(w.x-live.x,w.z-live.z)<1);
});

test('sideways, airborne and indoor movement cannot grab the ladder, a partial climb can reverse',()=>{
  const {w,live,controller,run}=setup();
  w.keys.KeyW=true;w.camYaw=live.climbYaw+Math.PI/2;run(3);assert.ok(!w.ride);
  w.camYaw=live.climbYaw;w.body.air=true;run(3);assert.ok(!w.ride);
  w.body.air=false;const [x,z]=[w.x,w.z];
  [w.x,w.z]=town(HQ.lx1-2,L.rung[1]);run(70);assert.ok(!w.ride);
  Object.assign(w,{x,z});run(60);assert.ok(controller.climbing);
  w.keys={KeyS:true};run(65);
  assert.ok(!w.ride&&!w.body.swim);close(w.y,PV.STREET_Y);
});

test('dry ladder rejects lateral and glancing fast approaches but keeps straight forward input',()=>{
  for(const top of [false,true])for(const mode of ['walk','strafe','diagonal','sprint','sprintAngle','stick','stickSprint','stickSprintAngle']){
    const {w,live,controller,run}=setup();
    const yaw=live.climbYaw+(top?Math.PI:0);
    if(top){
      w.x=live.landX;w.z=live.landZ;
      placeBody(w.body,world,w.x,w.z,live.yTop);w.y=w.body.y;
    }
    w.camYaw=yaw+(mode==='strafe'?Math.PI/2:mode==='diagonal'?Math.PI/4:mode.endsWith('Angle')?Math.PI/5:0);
    if(mode.startsWith('stick'))w.joy={on:true,x:0,y:mode.startsWith('stickSprint')?-1:-.72};
    else if(mode==='strafe')w.keys={KeyD:true};
    else w.keys={KeyW:true, KeyD:mode==='diagonal', ShiftLeft:mode.startsWith('sprint')};
    run(3);
    assert.equal(controller.climbing,['walk','sprint','stick','stickSprint'].includes(mode),`${top?'roof':'street'} ${mode}`);
  }
});
