import test from 'node:test';import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
const {recoveryLanding,recoveryTrail,recoveryTarget,recoveryContact,recoveryRide,stepRecoveryRide,recoveryProgressClear}=await import('../js/onfoot/crewRecovery.js');
const L={upOnly:true,climbable:true,kind:'mole',outX:0,outZ:-1,grabX:0,grabZ:-.55,faceX:0,faceZ:-.32,landX:0,landZ:1.45,yTop:2.4};
let layer=null;
const world={layer:y=>layer=y,blocked:(x,z)=>z<0&&layer===2.4||Math.abs(x)>2.5,deckAt:(x,z)=>z>=0&&Math.abs(x)<2.5?2.4:null,groundAtHeight:(x,z,y)=>z>=0&&y>1?2.4:-6,waterAtHeight:(x,z,y)=>z>=0&&y>1?null:0};
test('bounded real wet breadcrumbs are followed forward; no snap or dry target',()=>{
 const path=recoveryTrail(world,L,[[0,-.5],[0,-1.5],[1,-2.5],[1,-3.5]]);
 assert.deepEqual(path,[[1,-3.5],[1,-2.5],[0,-1.5],[0,-.5]]);
 const st={cursor:-1},c={x:1,z:-3.6};assert.deepEqual(recoveryTarget(path,st,c,L),[1,-2.5]);
 c.z=-2.5;assert.deepEqual(recoveryTarget(path,st,c,L),[0,-1.5]);
 c.x=0;c.z=-1.5;assert.deepEqual(recoveryTarget(path,st,c,L),[0,-.5]);
 c.z=-.5;assert.deepEqual(recoveryTarget(path,st,c,L),[0,-.55]);
});
test('actual authored wet contact and one existing continuous ride reaches supported clear slot',()=>{
 const captain={x:0,y:2.4,z:1.45},c={x:0,y:-.6,z:-1,body:{swim:true,air:false}};
 assert.equal(recoveryContact(world,L,c),true);
 assert.equal(recoveryContact(world,L,{...c,x:2}),false);assert.equal(recoveryContact(world,L,{...c,body:{...c.body,air:true}}),false);
 const a=recoveryLanding(world,L,captain);assert.ok(a);assert.ok(Math.hypot(a.x-captain.x,a.z-captain.z)>.82);assert.equal(layer,null);
 const b=recoveryLanding(world,L,captain,[{...a,y:2.4}]);assert.ok(b);assert.ok(Math.hypot(a.x-b.x,a.z-b.z)>.82);assert.equal(layer,null);
 const ride=recoveryRide(L,c,a),points=[];for(let i=0;i<200;i++){const p=stepRecoveryRide(ride,.033);points.push(p);if(p.k===1)break;}
 assert.equal(points.at(-1).k,1);assert.deepEqual([points.at(-1).x,points.at(-1).y,points.at(-1).z],[a.x,2.4,a.z]);
 assert.ok(points.length>30);for(let i=1;i<points.length;i++)assert.ok(Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y,points[i].z-points[i-1].z)<.3);
});
test('no unsupported landing or collision bypass; restore world layer',()=>{
 assert.equal(recoveryLanding({...world,blocked:()=>true},L,{x:0,y:2.4,z:1.45}),null);assert.equal(layer,null);
 assert.equal(recoveryLanding({...world,deckAt:()=>null,groundAtHeight:()=>-4},L,{x:0,y:2.4,z:1.45}),null);assert.equal(layer,null);
});

test('moving captain near top stops crossing but not movement away from a close body',()=>{
 const c={x:0,y:2.4,z:.2},p={x:.9,y:2.4,z:1.3};
 assert.equal(recoveryProgressClear(c,p,L,[{x:.45,y:2.4,z:.75}]),false);
 assert.equal(recoveryProgressClear(c,p,L,[{x:-.2,y:2.4,z:.2}]),true);
 assert.equal(recoveryProgressClear(c,{...p,y:.5},L,[{x:.45,y:2.4,z:.75}]),true);
});
