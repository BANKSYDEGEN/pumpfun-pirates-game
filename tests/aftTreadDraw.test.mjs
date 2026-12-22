import assert from 'node:assert/strict';
import test from 'node:test';
import {mountDeckSurface} from '../js/dock/deckWalk.js';
const rise=.24,tread=.24;
function setup(){
  const lower={x:1.55,width:1.8,fromZ:-2,toZ:-3.2,y:1,top:2.2,count:5,tread,riser:rise};
  const point={x:0,y:1,z:.4}, route={lower,stand:point,path:[point],door:{z:-2.3,width:1.2,closed:true},upperWidth:4.8,sternZ:-6};
  const frame={x:13,y:.42,z:-32,yaw:.6,scale:1.16,scaleY:1.31,scaleZ:1.27};
  const w={speed:4,body:{}};const s=mountDeckSurface({captainRoute:route,walkInfo:{deckY:()=>1,half:()=>2.45,z1:8}},frame,()=>w);
  const place=(lx,lz,n,off=0)=>{
    const [x, y, z]=s.global(lx,1+n*rise,lz);
    Object.assign(w,{x,z,y:y+off});Object.assign(w.body,{last:y,y:y+off,off});
  };
  return {place,s,w};
}
test('draw follows real aft treads but does not mutate the physical ship actor or surface',()=>{
  const {place,s,w}=setup();
  for(const x of [1.55,-1.55])for(const off of [-.37,.37]){
    place(x,-2.12,1,off);
    const prev=JSON.stringify(w), floor=s.ground(w.x,w.z), blocked=s.blocked(w.x,w.z);
    assert.ok(Math.abs(s.aftTreadDrawY(w.x,w.z)-w.body.last)<1e-10);
    assert.equal(JSON.stringify(w),prev);assert.equal(s.ground(w.x,w.z),floor);assert.equal(s.blocked(w.x,w.z),blocked);
  }
});
test('crossing tread noses interpolates continuously in either direction',()=>{
  const {place,s,w}=setup();
  for(const direction of [-1,1]){
    const y=[];
    for(let i=0;i<=40;i++){
      const z=-2.24+direction*(i-20)*.001;
      place(1.55,z,z>-2.237?1:2,direction*.19);
      y.push(s.aftTreadDrawY(w.x,w.z));
    }
    assert.ok(y.every(Number.isFinite));
    assert.ok(y.slice(1).every((v,i)=>(v-y[i])*direction<=1e-8&&Math.abs(v-y[i])<.009));
  }
});
test('ordinary flat, idle, first-person, airborne and non-walking cabin poses keep the original draw',()=>{
  const {place,s,w}=setup();
  place(1.55,-2.12,1,-.30);
  for(const mode of ['eyeView','air','rest','ride','down','pose']){
    w[mode]=true;assert.equal(s.aftTreadDrawY(w.x,w.z),null);delete w[mode];
  }
  w.speed=0;assert.equal(s.aftTreadDrawY(w.x,w.z),null);w.speed=4;
  w.body.air=true;assert.equal(s.aftTreadDrawY(w.x,w.z),null);w.body.air=false;
  s.freezeJump(w.y);assert.equal(s.aftTreadDrawY(w.x,w.z),null);s.freezeJump(null);
  place(1.55,-2.24,2);assert.equal(s.aftTreadDrawY(w.x,w.z),null);
  place(0,3,0);assert.equal(s.aftTreadDrawY(w.x,w.z),null);
});
test('leaving the real landing releases the visual offset without an elevation snap',()=>{
  const {place,s,w}=setup();
  const shifts=[];
  for(let i=0;i<45;i++){
    // Exact lower-flight apron; the rendered deck height before the first riser.
    place(1.55,-1.945+.009*i,0,.32);
    shifts.push((s.aftTreadDrawY(w.x,w.z)??w.y)-w.y);
  }
  assert.ok(shifts[0]<-.30);assert.equal(shifts.at(-1),0);
  assert.ok(shifts.slice(1).every((v,i)=>v>=shifts[i]-1e-8&&v-shifts[i]<.016));
});
