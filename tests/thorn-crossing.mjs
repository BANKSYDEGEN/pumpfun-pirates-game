// Called by trail-walk.mjs after the actual island, decks and collision
// index are built. All navigation uses the normal game queries.
import assert from 'node:assert/strict';
import * as T from 'three';
import * as F from '../js/island/foot.js';
import {THORN_BRIDGE as B} from '../js/island/thornTrail.js';
import {buildThornBridge} from '../js/island/thornBridge.js';
import {Kit} from '../js/island/kit.js';
import {coastLayout} from '../js/dock/layout.js';
import {createCanoeHydro,createHarborDeckLookup} from '../js/dock/world.js';
import {createCanoe} from '../js/dock/canoe.js';
import {createRiverCurrent} from '../js/island/riverCurrent.js';
import {placeBody,newBody,stepBody} from '../js/onfoot/physics.js';
import {atlasPlan} from '../js/mapSurvey.js';

export async function checkThorn(foot) {
  const layout=await coastLayout(),map=F.MAP_PATHS(),toF=layout.harborToFoot,toH=layout.footToHarbor;
  const plan=atlasPlan(F,layout,foot.spots,{},[]);
  const paths=Object.fromEntries(map.areas.filter(p=>p.id.startsWith('thornwatch_')).map(p=>[p.id,p.pts]));
  const {thornwatch_trail:route,thornwatch_link:link,thornwatch_loop:ring,thornwatch_steps:gate}=paths;
  const on=(pts,[x,z])=>pts.some(([u,v])=>Math.hypot(x-u,z-v)<.001);
  assert.ok(on(map.A,route[0])&&on(map.B,route.at(-1)));
  assert.ok(on(route,link[0])&&on(ring,link.at(-1))&&on(ring,gate[0]));
  assert.deepEqual(ring[0],ring.at(-1));
  const stair=F.AREA_DECKS.find(d=>d.id==='thornwatch_1');
  assert.deepEqual(gate.at(-1),[stair.x,stair.z+stair.hl]);
  for(const p of Object.values(paths))assert.ok(plan.roads.some(([pts])=>on(pts,p[0])&&on(pts,p.at(-1))));
  assert.equal(plan.decks.filter(d=>d.id===B.id).length,1);
  const sn=Math.sin(B.yaw),cs=Math.cos(B.yaw);
  const point=(u,v=0)=>[B.ax+sn*u*B.L+cs*v,B.az+cs*u*B.L-sn*v];
  for(let i=0;i<=100;i++){
    const t=i/100,[x,z]=point(t);
    F.setLayer(B.yAt(t));
    assert.ok(Math.abs(foot.groundAt(x,z)-(B.yAt(t)+.12))<1e-5);
    for(const s of [-1,1]){
      assert.equal(foot.blocked(...point(t,s*2.3),x,z),false);
      assert.equal(foot.blocked(...point(t,s*2.69),x,z),true);
    }
    F.setLayer(null);
    assert.ok(F.H(x,z)<B.yAt(t)+.12,'exposed deck');
  }

  // Intersect the actual rendered underside, including both arch ribs,
  // cross-braces and masonry. Exclude dry ground from clearance readings.
  for(const low of [false,true]){
    const kit=new Kit(),lights=[],mat=new T.MeshBasicMaterial({side:T.DoubleSide});
    buildThornBridge(kit,lights,low);
    const mesh=kit.build({toon:mat,glow:mat},{}),ray=new T.Raycaster();
    mesh.updateMatrixWorld();
    let minimum=Infinity,probes=0;
    for(let i=0;i<=180;i++)for(const v of [-2.8,-2.46,-2.21,-1,0,1,2.21,2.46,2.8]){
      const [x,z]=point(i/180,v),surface=F.waterAt(x,z);
      if(surface==null)continue;
      ray.set(new T.Vector3(x,surface,z),new T.Vector3(0,1,0));
      const hit=ray.intersectObject(mesh,true)[0];
      assert.ok(hit);
      minimum=Math.min(minimum,hit.distance);probes++;
    }
    assert.ok(probes>450&&minimum>6.5,'minimum clearance '+minimum);
    console.log(low?'Compact':'Full',probes,'wet samples. Minimum overhead',minimum.toFixed(2),'m');
    mesh.traverse(o=>o.geometry?.dispose());mat.dispose();
  }

  const channel=map.river.filter(([x])=>x>228&&x<292);
  const bodyWorld={ground:foot.groundAt,water:F.waterAt,layer:F.setLayer};
  const deckAt=createHarborDeckLookup(layout.decks);
  const water=(x,z)=>F.waterAt(...toF(x,z));
  const sample=createRiverCurrent(map.river,F.LAKE,F.FOOT_SWIM.depth);
  const world={water,deckAt,ground:(x,z)=>foot.groundAt(...toF(x,z)),
    blocked:(x,z)=>foot.blocked(...toF(x,z)),
    canoeHydro:createCanoeHydro({FM:F,toF,foot,water,deckAt}),
    current(x,z,y,out){
      const [a,b]=toF(x,z);out.x=out.z=0;
      return sample(a,b,water(x,z)-F.H(a,b),out);
    }};
  const ship={...layout.berths[0],alive:true,_safe:true,anchor:true};
  const camera=new T.PerspectiveCamera(),controls={enabled:false};
  globalThis.addEventListener??=()=>{};
  globalThis.window??=globalThis;
  const c=createCanoe({scene:new T.Scene(),layout,world,walker:{w:{active:false}},
    pirate:{object:new T.Group()}});
  let swims=0,paddles=0;
  for(const offset of [-3,0,3])for(const order of [channel,channel.slice().reverse()]){
    const path=order.map(([x,z])=>[x,z+offset]);
    const body=newBody();placeBody(body,bodyWorld,...path[0]);
    let prev=path[0];
    for(let i=1;i<path.length;i++)for(let j=1;j<=40;j++){
      const p=path[i-1].map((v,k)=>v+(path[i][k]-v)*j/40);
      F.setLayer(body.y);
      assert.equal(foot.blocked(...p,...prev),false,'blocked swimmer at '+p);
      assert.equal(F.highBridgeAt(...p),null);
      stepBody(body,bodyWorld,...p,1/30,3.1);
      assert.ok(body.swim&&!body.air&&!body.climb,'left water at '+p);
      prev=p;swims++;
    }
    // Start a Gilly trip just outside the bridge and use the live paddling,
    // current, bow, stern and beam checks through both banks of the span.
    const [cx,cz]=toH(...path[0]);
    Object.assign(c.state,{mode:'canoe',pierTrip:true,cx,cz,cspd:0,snap:true});
    let crossed=false;
    for(const p of path.slice(1)){
      const [tx,tz]=toH(...p);
      for(let n=0;n<240;n++){
        const dx=tx-c.state.cx,dz=tz-c.state.cz;
        if(Math.hypot(dx,dz)<.45)break;
        c.state.cyaw=Math.atan2(dx,dz);
        c.tick(1/60,{s:ship,controls,joy:{on:true,x:0,y:-.9},camera});
        const [fx,fz]=toF(c.state.cx,c.state.cz);
        if(F.highBridgeAt(fx,fz,B.landing)){
          crossed=true;assert.ok(Math.abs(c.mesh.position.y-F.waterAt(fx,fz))<.55);
        }
        paddles++;
      }
      assert.ok(Math.hypot(tx-c.state.cx,tz-c.state.cz)<.45,'canoe stopped at '+p);
    }
    assert.ok(crossed);
  }
  console.log('Three lines upstream and downstream.',swims,'swim steps and',paddles,'canoe frames passed.');
}
