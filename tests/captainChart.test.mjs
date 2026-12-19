import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import { createCaptainChart, chartDrySegment, chartRouteLabel, drawChartRoute, CHART_NODES, CHART_WALKS, CHART_LANDMARKS } from '../js/captainChart.js';
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const none=()=>null;
const identity=(x,z)=>[x,z];
const make=(extra={})=>createCaptainChart({world:{ground:()=>4,water:none,blocked:()=>false},townToFoot:identity,footToHarbor:identity,...extra});
const foot=([x,z],extra={})=>({foot:true,x,z,y:4,...extra});

test('the chart follows existing junctions both ways and never points straight across water',()=>{
  const c=make();
  const start=c.pins[3], end=c.pins[2];
  const path=c.current(end,foot([start.x,start.z])), back=c.current(start,foot([end.x,end.z]));
  assert.equal(path.state,'walk');assert.equal(back.state,'walk');
  assert.ok(path.points.some(p=>d(p,[108,2])<1e-6));
  assert.deepEqual(path.points,back.points.slice().reverse());
  assert.ok(path.metres>d([start.x,start.z],[end.x,end.z])*1.4);
  assert.equal(c.current(end,foot([end.x,end.z])).state,'arrived');
});

test('real-time checks do not route from boats, other levels, off the chart, water or newly blocked edges',()=>{
  let rev=0, wall=false, wet=false;
  const world={ground:()=>4,water:(x,z)=>wet&&z>51&&z<58?4.1:null,blocked:(x,z)=>wall&&z>30&&z<32};
  const c=make({world,revision:()=>rev}),pin=c.pins[2], from=foot(CHART_NODES[0]);
  assert.equal(c.current(pin,from).state,'walk');
  assert.equal(c.current(pin,{...from,foot:false}).state,'sail');
  assert.match(chartRouteLabel(c.current(pin,{...from,foot:false})),/No charted sail route yet/);
  assert.equal(c.current(pin,{...from,y:19}).state,'unavailable');
  assert.equal(c.current(pin,{...from,chartWalk:false}).state,'unavailable');
  assert.equal(c.current(pin,foot([-5,-20])).state,'unavailable');
  assert.equal(c.current({id:'unmapped'},from).state,'unmapped');
  wall=true;rev++;assert.equal(c.current(pin,from).state,'unavailable');
  wall=false;wet=true;rev++;assert.equal(c.current(pin,from).state,'unavailable');
  assert.ok(!chartDrySegment(world,[108,45],[108,67]));
});

test('the pin and route share one 2D transform without fake joins or any stored locations',()=>{
  const toFoot=(x,z)=>[-z+44,x-27], toHarbor=(x,z)=>[x+19,z-13], c=make({townToFoot:toFoot,footToHarbor:toHarbor});
  const dest=c.pins[2], here=toHarbor(...toFoot(...CHART_NODES[0]));
  assert.deepEqual([dest.x,dest.z],toFoot(...CHART_NODES[CHART_LANDMARKS[2].node]));
  const route=c.current(dest,foot(here));
  assert.deepEqual(route.points.at(-1),toHarbor(dest.x,dest.z));
  assert.ok(CHART_WALKS.every(e=>e.length===2));
  let calls=0;const ctx=new Proxy({}, {get:(o,k)=>o[k]??(()=>{if(k==='stroke')calls++;})});
  assert.ok(drawChartRoute(ctx,route,identity));
  assert.equal(calls,2);
  assert.equal(drawChartRoute(ctx,c.current(dest,{...foot(here),foot:false}),identity),false);
  const src=readFileSync(new URL('../js/captainChart.js',import.meta.url),'utf8');
  assert.doesNotMatch(src,/localStorage|sessionStorage|\bfetch\b|WebSocket/);
});
