import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {quartersPlan,cabinLayer} from '../js/shipAccess.js';
import {CHART_STOOL_TOP,chartDeskLayout,buildChartDesk} from '../js/chartDesk.js';
import {quartersRestSpot,seatedHip} from '../js/dock/quartersRest.js';
import {createRest} from '../js/dock/bedDesk.js';
import {placeEye} from '../js/playerView.js';

const hulls=[[2.091,3.582],[2.363,3.96],[2.635,4.337],[2.892,4.584],[3.212,5.075],[3.532,5.641],[3.881,6.001]];
const route=(w,l)=>{
  const r={room:{half:w,length:l,z:-8,floor:1.4,height:2.30},door:{z:-8+l+.28,closed:false}};
  r.plan=quartersPlan(r);return r;
};
test('all seven cabin footprints have real stool/bed anchors and clear exits, even with the hatch open',()=>{
  for(const [w,l] of hulls){
    const r=route(w,l),p=r.plan,desk=chartDeskLayout(w,l);
    r.cover={visible:false};
    assert.equal(p.seat,desk.seat);
    for(const tag of ['bed','desk']){
      const q=quartersRestSpot(r,tag,.12,p.z+1.3);assert.ok(q,tag);
      for(const [dx,dz] of [[-.18,0],[.18,0],[0,-.18],[0,.18]]){
        const x=q.stand[0]+dx,z=q.stand[2]+dz;
        assert.equal(cabinLayer(r,x,z)?.stage,'room','clear walking capsule');
        assert.ok(Math.abs(x-p.opening.x)>p.opening.hx||Math.abs(z-p.opening.z)>p.opening.hz);
      }
      assert.ok(Math.abs(q.cam[0])<w-.30&&q.cam[1]<p.floor+r.room.height-.3);
      assert.ok(q.cam[2]>p.z+.35&&q.cam[2]<p.end-.4);
      assert.ok(Math.hypot(q.cam[0]-q.anchor[0],q.cam[2]-q.anchor[2])>1.24,'third-person stays off the character');
      assert.ok(q.eye[1]>p.floor+(tag==='bed'?.76:.83)&&q.eye[1]<p.floor+r.room.height-.38);
      if(tag==='desk'){
        assert.deepEqual(q.anchor,[desk.seat,p.floor+CHART_STOOL_TOP,p.z+desk.cz]);
        assert.ok(desk.seat-desk.front>=.32&&q.yaw===-Math.PI/2,'faces table, knees stay out of apron');
      }else assert.deepEqual(q.anchor,[p.bedX,p.floor+.84,p.head+1.74]);
    }
  }
});
test('stool trim top agrees with seating metadata in actual high and low geometry',()=>{
  for(const lite of [false,true]){
    const room={half:2.091,length:3.582},q=chartDeskLayout(room.half,room.length), tops=[];
    buildChartDesk({lite,box:()=>{},add:(key,g,[x,y,z]=[0,0,0])=>{
      if(key==='leather'&&x===q.seat&&z===q.cz){g.computeBoundingBox();tops.push(y+g.boundingBox.max.y);}
      g.dispose();
    }},room);
    assert.ok(tops.some(y=>Math.abs(y-CHART_STOOL_TOP)<1e-7));
  }
  assert.ok(seatedHip(true)>seatedHip(false)+.15);
});
test('GET UP restores physical floor, and first person uses provided cabin eye only in deck mode',()=>{
  const r=route(2.1,3.7),q=quartersRestSpot(r,'desk',-.12,-6.5);
  const w={active:true,y:r.plan.floor,body:{last:99,y:r.plan.floor,air:true,vy:3},keys:{}};
  const pirate={object:new T.Group()},rest=createRest({walker:{w},pirate,getOrigin:()=>({x:0,y:0,z:0})});
  const make=([x,y,z])=>({x,y,z,yaw:q.yaw});
  const seat=make(q.anchor);
  assert.ok(rest.begin('desk',{seats:[seat],cabinRest:q,stand:make(q.stand)}));
  assert.equal(w.rest,'sit');assert.equal(pirate.object.userData.cabinRest,'sit');
  assert.equal(rest.prompt().label,'GET UP');
  const d={walker:{w},pirate,viewRestEye:out=>!!out.fromArray(q.eye)};
  assert.deepEqual(placeEye(new T.Vector3(),d,null,'deck').toArray(),q.eye);
  assert.notDeepEqual(placeEye(new T.Vector3(),d,null,'foot').toArray(),q.eye);
  assert.ok(rest.end());assert.deepEqual([w.x,w.y,w.z],q.stand);
  assert.equal(w.body.y,q.stand[1]);assert.equal(w.body.last,null);assert.equal(w.body.air,false);
  assert.equal(pirate.object.userData.cabinRest,undefined);
});
