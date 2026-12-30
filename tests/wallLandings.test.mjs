import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './helpers/bridgeFootFixture.mjs';

const low=process.env.TOP_HIGH!=='1';
const {T,F,floor,HB,HR}=fixture(low);
const {createWalker}=await import('../js/onfoot/walker.js');
const {createLandingSeparation}=await import('../js/dock/world.js');
const {ledgeMantle}=await import('../js/dock/ledgeMantle.js');
const {THORN_BRIDGE}=await import('../js/island/thornTrail.js');
const {THORN}=await import('../js/island/areas/southSites.js');
let level=null;
const id=(x,z)=>[x,z];
const layer=y=>{level=y;floor.setLayer(y);};
const contact={y:null};
function ground(x,z){contact.y=null;return floor.groundAt(x,z,contact);}
const world={ground,layer,water:floor.waterAt,blocked:floor.blocked,jumpCeiling:floor.jumpCeiling,
  stairContact:(x,z,y)=>contact.y!=null&&Math.abs(contact.y-y)<.001,
  shoreMotionAllowed:()=>true,mantleBuffer:.24};
const opts={...world,toF:id,toH:id,getLayer:()=>level,separateWalls:F.separateWalls};
world.separateLanding=createLandingSeparation(opts);
world.mantle=ledgeMantle({...opts,at:F.climbTopAt,clearance:(x,y,z)=>(floor.jumpCeiling(x,z,y)??Infinity)>y+1.78});
const walker=createWalker({camera:new T.PerspectiveCamera(),canvas:document.createElement('canvas'),world,
  pirate:{object:new T.Group(),update(){}},low,touch:low});
const w=walker.w;
function query(y,fn){
  const before=level;
  try{layer(y);return fn();}finally{layer(before);}
}
function start(x,z,y,yaw,air=false){
  walker.enter(x,z,yaw);
  Object.assign(w,{y,air,swim:false,look:Infinity});
  Object.assign(w.body,{y,air,vy:air?-1:0,last:air?null:y,swim:false,wade:0,off:0});
}
const tick=(fps,t)=>{for(let i=0;i<Math.round(t*fps);i++)walker.update(1/fps);};
const near=(a,b,e=.015)=>assert.ok(Math.abs(a-b)<e,`${a} expected ${b}`);
function clear(label){
  assert.equal(level,null);
  assert.ok(!w.body.air&&!w.body.swim,label);
  assert.equal(query(w.y,()=>world.blocked(w.x,w.z)),false,label+' '+[w.x,w.y,w.z]);
}
const X=-452,Z=596,Y=13.7;
for(const fps of [20,30,60,120]){
  test('Pilly fort short jump, lip landing and full drop at '+fps+' Hz',()=>{
    for(const sign of [-1,1])for(const t of [.25,.28,.30,.33,.35,.37,.40,.43,.45,.50,.65]){
      start(X+20,Z+sign*29.2,Y,sign>0?Math.PI:0);
      w.keys.KeyW=true;walker.jump();tick(fps,t);
      w.keys.KeyW=false;tick(fps,1.5);
      const label='jump '+sign+' '+t;
      clear(label);
      assert.ok([6.5,Y,Y+.91].some(h=>Math.abs(w.y-h)<.015),label);
      if(t>=.50)near(w.y,6.5);
      if(w.y<Y){
        const prev=w.z;
        w.keys.KeyW=true;tick(fps,.4);
        assert.ok(sign*(prev-w.z)>.8,label);
      }
    }
  });
  test('Pilly merlon takes the second jump and releases back into gravity at '+fps+' Hz',()=>{
    const x=X+106*((29+.5)/38-.5);
    start(x,Z+32.52,Y,0);
    w.keys.KeyW=true;walker.jump();tick(fps,.1);walker.jump();
    for(let i=0;i<fps*.28&&!w.ride;i++)walker.update(1/fps);
    assert.ok(w.ride?.mantle);
    w.keys.KeyW=false;tick(fps,.95);clear('merlon');near(w.y,Y+1.86);
    w.keys.KeyW=true;tick(fps,1.2);w.keys.KeyW=false;tick(fps,.55);
    clear('outside');near(w.y,6.5);assert.ok(w.z>Z+34.45);
  });
}
test('inside corners push clear on both axes, without crossing either wall',()=>{
  for(const a of [-1,1])for(const b of [-1,1]){
    start(X+a*52.91,Z+b*27.88,Y+1.4,0,true);
    tick(30,1.4);clear('corner');
    assert.ok(a*(w.x-X)<=52.55&&b*(w.z-Z)<=27.55);
    near(w.y,6.5);
  }
});
test('old stuck positions can back out, never continue through a thin wall',()=>{
  query(Y,()=>{
    const x=X+20;
    assert.equal(floor.blocked(x,Z+28.3,x,Z+28.2),true);
    assert.equal(floor.blocked(x,Z+28.1,x,Z+28.2),false);
    assert.equal(floor.blocked(x,Z+28.8,x,Z+28.6),false);
    assert.equal(floor.blocked(x,Z+28.5,x,Z+28.6),true);
    assert.equal(floor.blocked(x,Z+28.6),true);
  });
  query(6.5,()=>{
    assert.equal(floor.blocked(X,Z+31),false,'under the gate');
    assert.equal(floor.blocked(X+20,Z+31),false,'covered passage');
    assert.equal(floor.blocked(X+20,Z+33.6),true,'solid outer curtain');
    assert.equal(floor.blocked(X+14,Z+28.4),true,'pier between doorways');
    assert.equal(floor.blocked(X+20,Z+33.3,X+20,Z+33.2),true,'pushing into outer curtain');
    assert.equal(floor.blocked(X+20,Z+33.1,X+20,Z+33.2),false,'backing into passage');
  });
});
test('exposed box faces across the map permit retreat and reject further entry',t=>{
  let count=0;
  for(const o of F.MAP_BOXES()){
    if(o.off||o.sup||o.grade)continue;
    const wide=o.hx>o.hz;
    for(const side of [-1,1]){
      const nx=side*(wide?o.s:o.c),nz=side*(wide?o.c:-o.s),extent=wide?o.hz:o.hx;
      const point=d=>[o.x+nx*(extent+d),o.z+nz*(extent+d)];
      const [x,z]=point(.25);
      const y=Number.isFinite(o.y1)?F.topY(o,x,z)-.14:F.H(x,z);
      if(!Number.isFinite(y))continue;
      query(y,()=>{
        if(F.hitCollider(...point(.475))||!F.hitCollider(x,z))return;
        assert.equal(F.hitCollider(...point(.44),.45,x,z),false,'retreat '+[x,z]);
        assert.ok(F.hitCollider(...point(.08),.45,x,z),'inward '+[x,z]);
        count++;
      });
    }
  }
  t.diagnostic(count+' exposed faces');
  assert.ok(count>2900);
});
test('rotated building wall recovery respects the original face and adjacent solids',()=>{
  const roofs=F.MAP_BOXES().filter(o=>!o.off&&!o.sup&&o.grade&&!o.shed&&Math.abs(o.s)>.05);
  let cases=0;
  for(const roof of roofs){
    const body=F.MAP_BOXES().find(o=>o.x===roof.x&&o.z===roof.z&&!o.walkTop&&!o.off&&!o.sup&&o.y1<=roof.eave);
    if(!body)continue;
    for(const side of [-1,1]){
      const point=d=>[body.x+side*body.c*(body.hx+d),body.z-side*body.s*(body.hx+d)];
      const y=body.y1-2.3;
      query(y,()=>{
        if(F.hitCollider(...point(.49)))return;
        assert.ok(F.hitCollider(...point(.20)));
        assert.ok(F.hitCollider(...point(.10),.45,...point(.20)));
        assert.equal(F.hitCollider(...point(.33),.45,...point(.20)),false);
        const p=F.separateWalls(...point(.20),y);
        assert.ok(p);near(p.x,point(.452)[0]);near(p.z,point(.452)[1]);cases++;
      });
    }
  }
  assert.ok(cases>=2,'tested actual building faces '+cases);
});
for(const [name,B] of [['D3',F.BRIDGE],['high',HB],['Thornwatch',THORN_BRIDGE]]){
  test(name+' bridge rails hold a walk, clear a jump and leave the lower route open',()=>{
    const u=.5,s=Math.sin(B.yaw),c=Math.cos(B.yaw);
    const at=d=>[B.ax+B.L*u*s+d*c,B.az+B.L*u*c-d*s];
    const y=(B.yAt?B.yAt(u):B.deckY-B.sag)+.12;
    for(const sign of [-1,1]){
      const inner=at(sign*(B.half-.08)),edge=at(sign*(B.half+.12));
      query(y,()=>assert.ok(floor.blocked(...edge,...inner)));
      query(y+1.39,()=>assert.equal(floor.blocked(...edge,...inner),false));
      query(y-4,()=>assert.ok(ground(...at(0))<y-2));
      // A short jump ending just inside the rail settles back on the span.
      for(let i=1;i<=22;i++){
        start(...at(sign*(B.half+i*.01)),y+1.65,0,true);
        tick(60,.5);clear('rail '+name+' '+i);
      }
      start(...at(sign*(B.half-.64)),y,Math.atan2(sign*c,-sign*s));
      w.keys.KeyW=true;w.keys.ShiftLeft=true;walker.jump();tick(60,.65);
      const dist=((w.x-B.ax)*c-(w.z-B.az)*s)*sign;
      assert.ok(dist>B.half+.6,[dist,B.half]);
      tick(60,.22);assert.ok(w.y<y-.3,'drop beyond '+name);
    }
  });
}
test('all 32 visible Thornwatch treads have exact support and pass both directions',()=>{
  const x=THORN.x+5.4;
  for(let j=0;j<32;j++){
    const y=THORN.y+6.4*(32-j)/32,z=THORN.z+(j+.5)*10/32;
    query(y,()=>{
      near(ground(x,z),y);near(contact.y,y);
      for(const dir of [-1,1])assert.equal(floor.blocked(x,z,x,z+dir*.2),false);
    });
  }
});
test('the spatial grid and full scan agree on every registered deck centre and both stair ends',()=>{
  const saved=F.DG.on;
  let checks=0;
  try{
    for(const d of F.AREA_DECKS){
      if(d.off||!Number.isFinite(d.x)||!Number.isFinite(d.y))continue;
      const read=(x,z,on)=>{
        F.DG.on=on;
        const c={y:null};
        return [F.areaDeckAt(x,z,c),c.y];
      };
      for(const v of d.hl?[-.99,0,.99]:[0]){
        const l=v*(d.hl||0),x=d.x+l*d.s,z=d.z+l*d.c;
        query(d.y,()=>assert.deepEqual(read(x,z,true),read(x,z,false)));
        checks++;
      }
    }
    assert.ok(checks>200);
  }finally{F.DG.on=saved;}
});
test('Pilly Island edge sweep settles on clear ground or a load-bearing cap',t=>{
  let count=0;
  for(const o of F.MAP_BOXES()){
    if(!o.walkTop||o.off||o.sup||Math.abs(o.x-X)>72||Math.abs(o.z-Z)>40)continue;
    const wide=o.hx>o.hz;
    for(const side of [-1,1])for(const margin of [-.025,.07,.28,.445]){
      const x=wide?o.x:o.x+side*(o.hx+margin),z=wide?o.z+side*(o.hz+margin):o.z;
      const h=F.topY(o,x,z)+.28;
      if(query(h,()=>floor.blocked(x,z)))continue;
      start(x,z,h,0,true);tick(30,1.35);clear('fall from '+[x,z,h]);count++;
      assert.ok(Math.hypot(w.x-x,w.z-z)<.9,'no long recovery jump');
    }
  }
  t.diagnostic(count+' local drops');
  assert.ok(count>=1800);
});
test('fort, Crown and curved stair guards use the height of the local flight',()=>{
  const guards=F.MAP_BOXES().filter(o=>o.copingY&&!o.off&&!o.sup);
  assert.ok(guards.length>12);
  const stair=guards.find(o=>o.hz>5&&Math.abs(o.x+436.3)<.01);
  const h=F.topY(stair,stair.x,stair.z);
  assert.ok(h<stair.y1-1);
  query(h-.3,()=>assert.ok(F.hitCollider(stair.x,stair.z)));
  query(h+.1,()=>assert.ok(!F.hitCollider(stair.x,stair.z)));
  for(const o of guards){
    const height=F.topY(o,o.x,o.z);
    assert.ok(Number.isFinite(height)&&height<=o.y1+.001);
  }
  assert.ok(HR.CLIMB.L>0);
});
test('vertical recovery never moves through an added blocker, and refuses deep or wide unresolved overlaps',()=>{
  const x=X+20,z=Z+28.2,y=Y-.03;
  query(y,()=>{
    assert.ok(F.hitCollider(x,z));
    const p=F.separateWalls(x,z,y);
    assert.ok(p);assert.ok(Math.hypot(p.x-x,p.z-z)<=.87);
    assert.equal(F.hitCollider(p.x,p.z),false);
    // Place an owner-created solid at the beginning of the proposed
    // retreat. Even though the correction itself is small, this is
    // independent of the built-in wall and may not be crossed.
    F.applyAdminColliders({'!col_landing_recovery_fixture':{s:'box',x,z,w:.08,d:.08,yaw:0,y0:y-1,y1:y+4}});
    try{assert.equal(F.separateWalls(x,z,y),null);}finally{F.applyAdminColliders({});}
    // Built-in curtain midpoint is a deep overlap, not a side-margin
    // recovery. Never teleport through the two-meter solid wall.
    assert.equal(F.separateWalls(X+20,Z+31,6.5),null);
  });
});
test('world-specific collision and footing veto a recovery even when its endpoint is clear',()=>{
 let active=null;
 const make=(withMiddle)=>createLandingSeparation({
  separateWalls:()=>({x:.65,z:0}),toF:id,toH:id,
  ground:()=>2,water:()=>null,layer:y=>{active=y},getLayer:()=>active,
  blocked:(x,z,px,pz)=>px===undefined?x===0:withMiddle&&x>.2&&x<.4
 });
 assert.equal(make(true)(0,0,2,false),null);
 assert.equal(active,null);
 assert.deepEqual(make(false)(0,0,2,false),{x:.65,z:0,floor:2});
 assert.equal(active,null);
});

test('actual Pilly merlon: second jump still grips after releasing movement',()=>{
  const x=X+106*((29+.5)/38-.5);
  for(const f of [30,60,120]){
    const priorJumps=w.jumps;
    start(x,Z+32.52,Y,0);
    w.keys.KeyW=true;walker.jump();tick(f,.1);
    w.keys.KeyW=false;walker.jump();
    for(let i=0;i<f*.34&&!w.ride;i++)walker.update(1/f);
    assert.ok(w.ride?.mantle,'neutral press '+f);
    tick(f,.95);clear('neutral merlon');near(w.y,Y+1.86);
    assert.equal(w.jumps,priorJumps+1);
  }
});

test('5x admin jump: early second press on actual Pilly merlon with neutral stick',async()=>{
  const {ADM}=await import('../js/adminState.js');
  const x=X+106*((29+.5)/38-.5);
  ADM.jumpMul=5;
  try {
    for(const fps of [20,30,60,120]){
      start(x,Z+32.52,Y,0);
      const prior=w.jumps;w.keys.KeyW=true;
      walker.jump();tick(fps,.05);w.keys.KeyW=false;walker.jump();
      for(let i=0;i<fps*.34&&!w.ride;i++)walker.update(1/fps);
      assert.ok(w.ride?.mantle,'boosted press '+fps);
      tick(fps,.95);clear('boosted merlon');near(w.y,Y+1.86);
      assert.equal(w.jumps,prior+1);
    }
  } finally {ADM.jumpMul=1;}
});

test('actual Crown Citadel coping uses generic wall retry, not only indexed props',async()=>{
  const {FORT,fortMantleFloor,fortCameraFraction}=await import('../js/island/areas/fort.js');
  const {readFileSync}=await import('node:fs');
  const src=readFileSync(new URL('../js/dock/world.js',import.meta.url),'utf8');
  const code=src.slice(src.indexOf('  function mantle('),src.indexOf('  // A companion can fly'));
  // The same actual generic planner, map ground, collisions, and fort occlusion.
  // Non-applicable deck and indoor room checks are empty in open fort ramparts.
  const make=new Function('grab','ground','water','foot','fortCameraFraction','fortMantleFloor','blocked','toF','set','let lhLayer=null; const layer=h=>{lhLayer=h;set(h);}; const weatherShelter={rooms:()=>[]}; const deckAt=()=>null;'+code+'return mantle;');
  const indexed=world.mantle;
  world.mantle=make(indexed,ground,world.water,floor,fortCameraFraction,fortMantleFloor,world.blocked,id,layer);
  const previous=w.jumps;
  try {
    for(const fps of [30,60,120]){
      const x=FORT.x+FORT.half-1.1,z=FORT.z-2.08;
      start(x,z,FORT.wallTop,Math.PI/2);
      w.keys.KeyW=true;walker.jump();tick(fps,1/fps);walker.jump();
      for(let i=0;i<fps*.36&&!w.ride;i++)walker.update(1/fps);
      assert.ok(w.ride?.mantle,'Crown merlon '+fps+' '+[w.x,w.y,w.z]);
      w.keys.KeyW=false;tick(fps,.95);
      near(w.y,FORT.wallTop+2.08);
    }
    assert.equal(w.jumps,previous+3);
  } finally {world.mantle=indexed;}
});

test('actual 2.7m Pilly crate accepts 5x second press above old 1.48m cutoff',async()=>{
  const {ADM}=await import('../js/adminState.js');
  const o=F.MAP_BOXES().find(o=>o.walkTop&&o.x===-507&&o.z===580);
  assert.ok(o);
  const y0=6.5,dx=o.s,dz=o.c;
  ADM.jumpMul=5;
  try{
    for(const fps of [30,60,120]){
      const x=o.x-dx*(o.hz+1),z=o.z-dz*(o.hz+1);
      start(x,z,y0,Math.atan2(dx,dz));
      const prior=w.jumps;w.keys.KeyW=true;walker.jump();tick(fps,.10);
      assert.ok(w.y>y0+1.48);
      walker.jump();
      for(let i=0;i<fps*.34&&!w.ride;i++)walker.update(1/fps);
      assert.ok(w.ride?.mantle,'boosted crate '+fps+' '+[w.x,w.y,w.z]);
      w.keys.KeyW=false;tick(fps,.95);clear('boosted crate');
      near(w.y,F.topY(o,w.x,w.z));assert.equal(w.jumps,prior+1);
    }
  }finally{ADM.jumpMul=1;}
});
