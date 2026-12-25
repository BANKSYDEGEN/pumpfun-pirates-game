import test from 'node:test';import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
globalThis.location=new URL('http://localhost/?coast=1');
const {recoveryLanding,recoveryTrail,recoveryTarget,recoveryContact,recoveryRide,stepRecoveryRide,recoveryProgressClear,harborRecoveryLadder}=await import('../js/onfoot/crewRecovery.js');
const L={upOnly:true,climbable:true,kind:'mole',frame:'town',outX:0,outZ:-1,grabX:0,grabZ:-.55,faceX:0,faceZ:-.32,landX:0,landZ:1.45,yTop:2.4};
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

test('runtime dry route search is resumable and bounded; blocked openings never force a side route',()=>{
 let n=0;const blocked={...world,blocked:(x,z)=>{n++;return Math.abs(x)>.8;}};
 const state={next:0},cap={x:0,y:2.4,z:1.45};
 for(let i=0;i<20;i++){n=0;const spot=recoveryLanding(blocked,L,cap,[],state);assert.equal(spot,null);assert.ok(n<150,n);assert.equal(layer,null);}
});

test('recovery only surveyed Harbor town kinds and exact B1–B10 berth records; no Crimson/cove/lagoon/manual routes',()=>{
 for(const kind of ['mole','boardwalk','jetty_end','jetty_side'])assert.equal(harborRecoveryLadder({...L,kind}),true);
 for(const kind of ['berth_recovery','cove','lagoon','east','hq','street','unknown'])assert.equal(harborRecoveryLadder({...L,kind}),false);
 assert.equal(harborRecoveryLadder({...L,upOnly:false}),false);assert.equal(harborRecoveryLadder({...L,climbable:false}),false);
 const berth={...L,frame:'harbor',kind:'berth_recovery',berth:'B10',id:'berth_recovery_B10'};
 assert.equal(harborRecoveryLadder(berth),true);
 for(const extra of [{id:'berth_recovery_B1'},{berth:'B1'},{id:'berth_recovery_B11',berth:'B11'},{frame:'town'},{frame:'foot'},{kind:'jetty_end'},{upOnly:false},{climbable:false},{id:'berth_recovery_B10_other'},{berth:'B010'}])
   assert.equal(harborRecoveryLadder({...berth,...extra}),false,JSON.stringify(extra));
 for(const frame of ['foot','harbor',undefined])for(const kind of ['mole','boardwalk','jetty_end','jetty_side'])assert.equal(harborRecoveryLadder({...L,kind,frame}),false);
});

test('actual Harbor plaza and ten berth deck/collider survey: only authored lip then clear dry side path',async()=>{
 const {readFileSync}=await import('node:fs');
 const PV=await import('../js/island/plazaTown.js'),CO=await import('../js/island/coast.js');
 const {createHarborDeckLookup}=await import('../js/dock/world.js');
 const {ladderCatalog,mapLadders}=await import('../js/dock/ladders.js');
 const town=(lx,lz)=>CO.toHarbor(...CO.t2w(lx,lz)),foot=(x,z)=>CO.toHarbor(x,z);
 const timber=createHarborDeckLookup(PV.harborParts(town,CO.t2wYaw).decks);
 const deckAt=(x,z)=>{const [u,v]=CO.w2t(...CO.fromHarbor(x,z));return timber(x,z)??CO.moleWalkY(u,v,PV.bwY(CO.MOLE_JOIN.lx0));};
 const file=readFileSync(new URL('../assets/island/docks.glb',import.meta.url));
 const glb=JSON.parse(file.subarray(20,20+file.readUInt32LE(12)).toString()),cols=[];
 for(const n of glb.nodes){if(n.extras?.colliders)cols.push(...JSON.parse(n.extras.colliders));}
 for(const j of PV.JETTIES)for(const side of [-1,1]){cols.push(['c',j.lx+side*(PV.JETTY.w/2-.6),PV.JETTY.lz1-1,.3]);cols.push(['c',j.lx+side*(PV.JETTY.w/2+.6),PV.BOARDWALK.lz1-.6,.3]);}
 assert.ok(cols.length>80);
 const hit=(x,z)=>{
   const [u,v]=CO.w2t(...CO.fromHarbor(x,z));
   return cols.some(q=>q[0]==='b'?Math.abs(u-q[1])<q[3]/2+.45&&Math.abs(v-q[2])<q[4]/2+.45:Math.hypot(u-q[1],v-q[2])<q[3]+.45);
 };
 const survey={deckAt,blocked:hit,layer(){}};
 const map=mapLadders(ladderCatalog({PV,CO,plazaV2:true}),{town,foot}).filter(l=>['mole','boardwalk','jetty_end','jetty_side'].includes(l.kind));
 assert.equal(map.length,31);assert.equal(map.filter(l=>l.kind==='mole').length,4);
 // Exact catalogue IDs used by the four successful native route recordings.
 for(const id of ['mole_45_w','bw_87','J5_end_e','J5_side_e']){
   const L=map.find(l=>l.id===id);assert.ok(L,id);assert.equal(L.frame,'town');assert.equal(harborRecoveryLadder({...L,climbable:true}),true);
 }
 const {eastPort}=await import('../js/dock/eastPort.js');
 const east=mapLadders(eastPort(foot).ladders,{town,foot});assert.equal(east.length,6);
 for(const L of east){assert.equal(L.frame,'foot');assert.ok(L.kind==='jetty_end'||L.kind==='jetty_side');assert.equal(harborRecoveryLadder(L),false,L.id+' Crimson outside Harbor');}

 for(const L of map){
   // Registry's runtime sets climbable after resolving the authored landing.
   assert.ok(harborRecoveryLadder({...L,climbable:true}));
   const cap={x:L.landX-L.outX*2.6,y:L.yTop,z:L.landZ-L.outZ*2.6},slots=[];
   const stationary={x:L.landX,y:L.yTop,z:L.landZ};
   if(L.kind==='boardwalk')assert.equal(recoveryLanding(survey,L,stationary),null,L.id+' wait at occupied mouth');
   for(let i=0;i<3;i++){
     const spot=recoveryLanding(survey,L,cap,slots.map(q=>({...q,y:L.yTop})));assert.ok(spot,L.id+' slot '+i);
     // Fixed authored lip until pivot, then literal .08m dry collider samples.
     const dx=L.landX-L.faceX,dz=L.landZ-L.faceZ,px=spot.pivotX-L.faceX,pz=spot.pivotZ-L.faceZ;
     assert.ok(Math.abs(dx*pz-dz*px)<1e-6,L.id+' pivot on exact authored line');
     const n=Math.ceil(Math.hypot(spot.x-spot.pivotX,spot.z-spot.pivotZ)/.08);
     for(let k=0;k<=n;k++){const t=k/n,x=spot.pivotX+(spot.x-spot.pivotX)*t,z=spot.pivotZ+(spot.z-spot.pivotZ)*t;
       assert.ok(!hit(x,z),L.id+' off-authored route collision');assert.ok(Math.abs(deckAt(x,z)-L.yTop)<.16,L.id+' dry support');
     }
     slots.push(spot);
   }
 }
 // The marked near-ship recovery ladders are a distinct frame/kind shared
 // with remote Crimson. Verify exact live layout records, not just labels.
 const {coastLayout}=await import('../js/dock/layout.js'),layout=await coastLayout();
 const berthLadders=mapLadders(layout.berthRescue,{}),berthDeck=createHarborDeckLookup(layout.decks);
 const harborBerthWorld={deckAt:berthDeck,blocked:hit,layer(){}};
 assert.equal(berthLadders.length,14);
 for(const l of berthLadders){
   const berth=layout.berths.find(b=>b.id===l.berth);assert.ok(berth,l.id);
   assert.equal(harborRecoveryLadder(l),!berth.remote,l.id);
   if(berth.remote)continue;
   assert.equal(l.frame,'harbor');assert.equal(l.id,'berth_recovery_'+l.berth);
   assert.equal(berthDeck(l.landX,l.landZ),l.yTop);assert.equal(berthDeck(l.grabX,l.grabZ),null);
   const inside=(x,z)=>CO.inPoly(x,z,layout.safe.pts);
   assert.ok(inside(l.landX,l.landZ)&&inside(l.grabX,l.grabZ),l.id+' safe Harbor contact');
   for(const d of [0,2.6]){
     const cap={x:l.landX-l.outX*d,y:l.yTop,z:l.landZ-l.outZ*d},slots=[];
     for(let i=0;i<3;i++){
       const s=recoveryLanding(harborBerthWorld,l,cap,slots.map(q=>({...q,y:l.yTop})));
       assert.ok(s,l.id+' clear side slot '+i);assert.ok(inside(s.x,s.z)&&inside(s.pivotX,s.pivotZ),l.id+' safe Harbor side route');slots.push(s);
     }
   }
 }
});
