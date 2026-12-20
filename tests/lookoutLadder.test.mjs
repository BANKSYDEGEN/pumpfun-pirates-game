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
