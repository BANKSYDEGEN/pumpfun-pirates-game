import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
globalThis.location={hostname:'localhost',search:'?coast=1',href:'http://localhost/?coast=1'};
const {coastLayout}=await import('../js/dock/layout.js');
const {dockLadderGeometry}=await import('../js/island/dockLadder.js');
const {createLadders,ladderCatalog}=await import('../js/dock/ladders.js');
const {LADDER,LANDING_Y}=await import('../js/island/areas/gillySite.js');
const layout=await coastLayout(),PV=layout.FM.PV,CO=layout.CO;
const lagoon={...LADDER,y:LANDING_Y};
const catalog=ladderCatalog({PV,CO,lagoon});
const all=[...catalog,...layout.east.ladders,...layout.berthRescue];
const water=L=>L.kind==='lagoon'?20.05:L.kind==='cove'?CO.SWIM_COVE.y:CO.FOOT_SWIM.seaY;

test('every dock has the same grip, rung pitch, clear throat and submerged heel',()=>{
  assert.equal(all.length,53);
  assert.equal(new Set(all.map(l=>l.id)).size,53);
  const material=new T.MeshBasicMaterial();
  for(const L of all){
    const level=water(L),g=dockLadderGeometry([L],level),mesh=new T.Mesh(g,material);
    const [x,z]=L.rung,[a,b]=L.out;
    g.computeBoundingBox();
    assert.ok(g.boundingBox.min.y<level-1,L.id);
    assert.ok(Math.abs(g.boundingBox.max.y-L.yTop-.786)<.001,L.id);
    const ray=new T.Raycaster();
    function hits(h){
      ray.set(new T.Vector3(x+a,h,z+b),new T.Vector3(-a,0,-b));
      ray.far=1.12;
      return ray.intersectObject(mesh).length;
    }
    for(let h=L.yTop-.21;h>=level-.98;h-=.32){
      assert.ok(hits(h),L.id+' missing step at '+h);
      assert.equal(hits(h+.16),0,L.id+' extra rung');
    }
    for(const u of [-.42,0,.42]){
      ray.set(new T.Vector3(x+b*u-a*.245,L.yTop+1,z-a*u-b*.245),new T.Vector3(0,-1,0));
      ray.far=1;
      assert.equal(!!ray.intersectObject(mesh).length,u!==0,L.id+' opening');
    }
    g.dispose();
  }
  material.dispose();
});

test('the guard follows all seven openings without closing any of them',()=>{
  const spans=PV.boardwalkRailSpans(catalog);
  const covered=x=>spans.some(([a,b])=>a<=x&&x<=b);
  for(const L of catalog.filter(l=>l.kind==='boardwalk')){
    const x=L.rung[0];
    for(const i of [-1,1]){
      assert.ok(!covered(x+i*.69),L.id);
      assert.ok(covered(x+i*.86),L.id);
    }
  }
});

test('deliberate swim to every station drives matching crew and player phases all the way to the authored deck',()=>{
  for(const L of all){
    const y=water(L),ground=()=>L.yTop;
    const world={ground,water:()=>y,layer(){},blocked:()=>false};
    const w={active:true,ride:null,keys:{KeyW:true},joy:{on:false},body:{air:false,swim:true,wade:0},drags:new Map()};
    let pose;
    const userData={},crewF={queueRecoveryLadder(l,p){pose=p;return true;}};
    const driver=createLadders({world,layout,walker:{w},pirate:{object:{userData}},lagoon,crewF});
    const s=driver.list.find(q=>q.id===L.id);
    assert.ok(s?.upOnly&&s.climbable,L.id);
    Object.assign(w,{x:s.grabX,z:s.grabZ,camYaw:s.climbYaw,y:y-1.12});
    driver.tick(1/60);
    assert.ok(w.ride,L.id);
    assert.deepEqual(pose,{datum:L.yTop-.21,spacing:.32});
    w.keys={};
    let frames=0;
    while(w.ride&&frames++<250){
      w.ride(1/60);
      if(!w.ride)break;
      assert.equal(userData.ladderSpacing,.32);
      if(!userData.ladderOver) assert.ok(Math.abs(userData.ladderStep-(Math.min(w.y,s.yTop)-pose.datum)/.32)<1e-5);
    }
    assert.equal(w.ride,null,L.id);
    assert.deepEqual([w.x,w.y,w.z],[s.landX,s.yTop,s.landZ],L.id);
  }
});
