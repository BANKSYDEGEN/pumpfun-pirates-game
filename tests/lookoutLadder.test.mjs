import assert from 'node:assert/strict';
import {lookoutRoute} from '../js/lookoutRoute.js';
import {mountDeckSurface} from '../js/dock/deckWalk.js';
const mk=(x,y,z)=>({x,y,z});
const lookup=lookoutRoute({mast:7.1,floor:0,top:12,tower:true,scope:true});
const [a,b,c,d]=lookup.path;
const route={lower:{x:3,fromZ:1,toZ:0,width:2,y:0,top:1},path:[mk(0,0,2)],stand:mk(0,1,0),door:{z:1,width:2},helm:mk(0,1,-1),sternZ:-2,upperWidth:8};
const meta={captainRoute:route,walkInfo:{deckY:()=>0,half:()=>5,z1:11},lookoutRoute:lookup};
const prior=.932;
const close=(a,b,eps=.00001)=>assert.ok(Math.abs(a-b)<eps,[a,b].join(' != '));
let n=0;
for(const down of [false,true])for(const scale of [.6,1,2])for(const dt of [1/60,1/25])for(const count of [0,1,2,3]){
 const frame={x:20,y:5,z:-18,yaw:1.3,scale};
 const o={userData:{swimK:prior}},w={body:{air:false,swim:false}};
 const s=mountDeckSurface(meta,frame,()=>w);
 const base=down?c:a;[w.x,w.y,w.z]=s.global(base.x,base.y,base.z);
 const home=[w.x,w.y,w.z];const stop=s.lookoutRide(w,o,down);
 assert.equal(typeof stop,'function');
 const tick=(secs)=>{for(let i=0;i<Math.ceil(secs/dt);i++){if(!w.ride)break;w.ride(dt);}};
 assert.equal(s.lookoutNear(w),null);
 tick(2);
 assert.equal(w.ridePose,'ladder');assert.notEqual(o.userData.swimK,prior);
 for(let k=0;k<count;k++){
  const y=w.y,swim=o.userData.swimK,dir=(down?-1:1)*((k%2===0)?-1:1);
  assert.ok(stop.reverse());close(w.y,y);close(o.userData.swimK,swim);
  tick(.25);assert.ok(dir*(w.y-y)>0);
  close(Math.abs(w.y-y)/scale,Math.ceil(.25/dt)*dt*1.8,.02);
 }
 tick(20);assert.equal(w.ride,null);assert.equal(w.ridePose,null);assert.equal(w.pose,'idle');
 assert.equal(o.userData.swimK,prior);assert.equal(stop.reverse(),false);
 const end=count%2?home:s.global(...(down?[a.x,a.y,a.z]:[d.x,d.y,d.z]));
 [w.x,w.y,w.z].forEach((v,i)=>close(v,end[i]));
 n++;
}
for(const phase of [0,.1,2,6.75]){
 const o={userData:{}},w={body:{air:false,swim:false}};
 const s=mountDeckSurface(meta,{x:0,y:0,z:0,scale:1,yaw:0},()=>w);
 [w.x,w.y,w.z]=s.global(a.x,a.y,a.z);
 let stop=s.lookoutRide(w,o,false);for(let i=0;i<phase*60;i++)w.ride(1/60);
 stop();assert.equal(w.ride,null);assert.equal(w.pose,'idle');assert.equal(o.userData.swimK,undefined);
}
console.log(n+' native ride cases: up/down, 3 scales, 25/60Hz, zero/one/two/three reversals; exact prior path, limbs and endpoint restore; 4 cancellation phases.');

// Movement at the shared live gate in either camera, not a direct forced ride.
for(const scale of [.6,1,2])for(const yaw of [-2.5,.75,2.4]){
 const w={body:{},keys:{},joy:{on:false}},frame={x:11,y:3,z:62,scale,yaw};
 const s=mountDeckSurface(meta,frame,()=>w);
 function put(x,z,y,facing=0,keys={KeyW:true},joy={on:false},extra={}){
   Object.assign(w,{keys,joy,camYaw:yaw+facing,air:false,jumpQ:false,slide:false,body:{}},extra);
   [w.x,w.y,w.z]=s.global(x,y,z);
 }
 put(0,a.z-.2,a.y);assert.ok(s.lookoutCanMount(w,false),'centered forward ascent');
 put(.34,a.z-.2,a.y,-.32,{KeyW:true},undefined,{pitch:.61});assert.ok(s.lookoutCanMount(w,false),'slightly off centre looking down still mounts');
 put(0,a.z-.68,a.y);assert.ok(!s.lookoutCanMount(w,false),'no early capture');
 for(const side of [-1,1]){
   put(side*.41,a.z-.2,a.y,-side*.9);assert.ok(!s.lookoutCanMount(w,false),'no side approach catch');
   put(side*.18,a.z-.13,a.y,-side*Math.PI*.5);assert.ok(!s.lookoutCanMount(w,false),'no tangential pass catch');
   put(0,a.z-.18,a.y,0,{KeyW:true,[side<0?'KeyA':'KeyD']:true});assert.ok(!s.lookoutCanMount(w,false),'no diagonal strafe catch');
 }
 put(0,a.z-.18,a.y,0,{KeyW:true,ShiftLeft:true});assert.ok(!s.lookoutCanMount(w,false),'no sprint mount');
 put(0,a.z-.18,a.y,0,{KeyW:true,Space:true},undefined,{jumpQ:true});assert.ok(!s.lookoutCanMount(w,false),'jump wins');
 put(0,a.z-.18,a.y,0,{}, {on:true,x:0,y:-.65});assert.ok(s.lookoutCanMount(w,false),'normal analog walk (pad or touch)');
 put(0,a.z-.18,a.y,0,{}, {on:true,x:0,y:-1});assert.ok(s.lookoutCanMount(w,false),'full forward analog deliberately mounts bottom');
 put(0,a.z-.18,a.y,0,{}, {on:true,x:.63,y:-.42});assert.ok(!s.lookoutCanMount(w,false),'analog sideways stays on deck');
 put(0,c.z+.23,c.y,Math.PI);assert.ok(s.lookoutCanMount(w,true),'top forward descent preserved');
 put(0,c.z+.23,c.y,Math.PI,{KeyW:true,ShiftLeft:true});assert.ok(!s.lookoutCanMount(w,true),'top sprint stays off rungs');
 put(0,c.z+.23,c.y,Math.PI,{KeyW:true,KeyA:true});assert.ok(!s.lookoutCanMount(w,true),'top diagonal strafe stays on platform');
 put(0,c.z+.23,c.y,Math.PI,{}, {on:true,x:.40,y:-.52});assert.ok(!s.lookoutCanMount(w,true),'top lateral stick stays on platform');
 put(0,c.z+.23,c.y,Math.PI,{}, {on:true,x:.12,y:-.65},{pitch:.61});assert.ok(s.lookoutCanMount(w,true),'deliberate walk looking down keeps descent');
 put(0,c.z+.23,c.y,Math.PI,{}, {on:true,x:0,y:-1},{pitch:.28});assert.ok(!s.lookoutCanMount(w,true),'normal sprint does not capture');
 put(0,c.z+.23,c.y,Math.PI,{}, {on:true,x:0,y:-1},{pitch:.61});assert.ok(s.lookoutCanMount(w,true),'explicit downward full stick descent');
 put(0,c.z+.23,c.y,Math.PI,{}, {on:true,x:0,y:-1},{pitch:.479});assert.ok(!s.lookoutCanMount(w,true),'just below explicit down-look threshold');
 put(0,c.z+.23,c.y,Math.PI,{}, {on:true,x:0,y:-1},{pitch:.48});assert.ok(s.lookoutCanMount(w,true),'at explicit down-look threshold');
 put(0,c.z+.23,c.y,Math.PI+.57,{}, {on:true,x:0,y:-1},{pitch:.61});assert.ok(s.lookoutCanMount(w,true),'aligned just within full-stick approach cone');
 put(0,c.z+.23,c.y,Math.PI+.58,{}, {on:true,x:0,y:-1},{pitch:.61});assert.ok(!s.lookoutCanMount(w,true),'outside stricter full-stick approach cone');
 put(0,c.z+.23,c.y,Math.PI+.70,{}, {on:true,x:0,y:-1},{pitch:.61});assert.ok(!s.lookoutCanMount(w,true),'down-facing diagonal sprint does not capture');
 put(0,c.z+.23,c.y,Math.PI,{KeyW:true,ShiftLeft:true},undefined,{pitch:.61});assert.ok(!s.lookoutCanMount(w,true),'down-facing keyboard sprint does not capture');
 put(0,c.z+.23,c.y,Math.PI*.5);assert.ok(!s.lookoutCanMount(w,true),'top tangential stays off rungs');
}
