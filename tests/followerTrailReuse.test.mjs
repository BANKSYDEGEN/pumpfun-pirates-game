import test from 'node:test';
import assert from 'node:assert/strict';
import {makeTrail,followStep} from '../js/onfoot/followPath.js';
function original(step,n){
 const trail=[],point=[0,0];
 return {trail,push(x,z){const h=trail[0];if(!h||Math.hypot(x-h[0],z-h[1])>=step){trail.unshift([x,z]);if(trail.length>n)trail.pop();}},
 clear(){trail.length=0;},
 at(d,x,z){let prevX=x,prevZ=z,acc=0;
  for(const [qx,qz] of trail){const s=Math.hypot(qx-prevX,qz-prevZ);if(acc+s>=d){const f=(d-acc)/Math.max(1e-3,s);point[0]=prevX+(qx-prevX)*f;point[1]=prevZ+(qz-prevZ)*f;return point;}acc+=s;prevX=qx;prevZ=qz;}
  point[0]=prevX;point[1]=prevZ;return point;},
 ahead(x,z){let m=0,md=1e9;for(let q=0;q<trail.length;q++){const e=(trail[q][0]-x)**2+(trail[q][1]-z)**2;if(e<md){md=e;m=q;}}return trail[Math.max(0,m-1)];}};
}
test('cached lengths preserve exact signed, overlapping, truncated, and cleared route samples',()=>{
 for(const [step,n] of [[.8,64],[.6,48],[1,1],[1,0],[0,24]]){
  const a=original(step,n),b=makeTrail(step,n);
  for(let j=0;j<490;j++){
   if(j%107===0){a.clear();b.clear();}
   const x=Math.cos(j*.17)*20-44,z=Math.sin(j*.09)*17;
   a.push(x,z);b.push(x,z);assert.deepEqual(a.trail,b.trail);
   for(const d of [-1,0,.3,.8,2.4,4,5.6,10,75])assert.deepEqual(a.at(d,x+.01,z-.09),b.at(d,x+.01,z-.09));
   assert.deepEqual(a.ahead(x*.5,z*.5),b.ahead(x*.5,z*.5));
  }
 }
});
test('same actual on-foot followStep state for long curved path and skipped updates',()=>{
 const a=original(.8,64),b=makeTrail(.8,64);
 const c={x:0,z:0,yaw:0,speed:0,stuck:0,idleT:0,look:0},d={...c};
 const opts={move(m,dx,dz){m.x+=dx;m.z+=dz;return 1;},ko(x,z){return x>20&&z>9?[19,8]:null;}};
 const ra=Math.random;Math.random=()=>.375;
 try{for(let i=0;i<550;i++){
    const o={x:Math.sin(i*.015)*45,z:Math.cos(i*.013)*35,yaw:i*.01};
    a.push(o.x,o.z);b.push(o.x,o.z);
    if(i%7===0)continue;
    assert.equal(followStep(c,o,.025,{...opts,trail:a,back:5.6,side:1.1}),followStep(d,o,.025,{...opts,trail:b,back:5.6,side:1.1}));
    assert.deepEqual(c,d);
 }}finally{Math.random=ra;}
});
