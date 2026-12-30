import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './helpers/bridgeFootFixture.mjs';
const low=process.env.TOP_HIGH!=='1';
const {T,F,floor}=fixture(low);
const {VILLAGE_LOTS,lotFrame,floorOf}=await import('../js/island/village.js');
const {villageHouse,houseGeometry,houseRoofSurvey}=await import('../js/island/townHouses.js');
const CO=await import('../js/island/coast.js');
const {createWalker}=await import('../js/onfoot/walker.js');
const {ADM}=await import('../js/adminState.js');
const {createTavernExterior}=await import('../js/tavern/exterior.js');
const {tavernRoofAt,tavernRoofFloor,tavernRoofBlock,tavernRoofCeiling,toHarbor,hit,clipBoom}=await import('../js/tavern/layout.js');
const near=(a,b,e=.035)=>assert.ok(Math.abs(a-b)<=e,`${a} <> ${b}`);
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
function top(o,x,z){ray.ray.origin.set(x,100,z);return ray.intersectObject(o,true)[0]?.point.y;}
test('all 23 village roofs match the actual near/low roof geometry and preserve body footprint',()=>{
 let n=0;
 for(const lot of VILLAGE_LOTS.filter(x=>!x.usa)){
   const spec=villageHouse(lot),p=houseRoofSurvey(spec),f=lotFrame(lot),[bx,bz]=CO.t2w(f.cx,f.cz),a=CO.t2wYaw(f.yaw),cs=Math.cos(a),sn=Math.sin(a),y=floorOf(lot);
   const o=F.MAP_BOXES().find(o=>o.copingY&&Math.abs(o.x-bx)<.001&&Math.abs(o.z-bz)<.001);
   assert.ok(o,'roof registered '+lot.n);
   const g=houseGeometry(spec,low),mesh=new T.Mesh(g,mat);
   mesh.updateMatrixWorld(true);
   for(const u of [-.41,-.22,0,.21,.41])for(const v of [-.42,-.23,.02,.20,.42]){
     const x=spec.w*u,z=spec.d*v,expected=top(mesh,x,z),pred=p.at(x,z);
     near(pred,expected,.06);
     const fx=bx+cs*x+sn*z,fz=bz-sn*x+cs*z;
     near(F.topY(o,fx,fz),y+pred);
     floor.setLayer(y+pred);
     assert.equal(floor.blocked(fx,fz),false,'roof not solid side '+lot.n);
     near(floor.groundAt(fx,fz),y+pred);
     floor.setLayer(y+.01);assert.ok(floor.blocked(fx,fz),'sealed body '+lot.n);
     n++;
   }
   g.dispose();
 }
 floor.setLayer(null);assert.equal(n,575);
});
test('real tavern near proxy slopes, ridge, cross gables and ceiling',()=>{
 const root=new T.Group(),f=createTavernExterior(root,{mats:{toon:mat,glow:mat},out:{}});
 root.updateMatrixWorld(true);
 let n=0;
 for(const u of [-15,-12,-8,-4,-2,0,2,4,8,12,15])for(const v of [-12,-6,-2,4,7,10,12]){
   // Cupola traces are excluded as physically blocked, not a walking floor.
   if(Math.hypot(u,v-1)<2.1)continue;
   const h=tavernRoofAt(u,v);
   near(h,2.9+top(f,u,v),.07);n++;
   const [x,z]=toHarbor(u,v);
   assert.equal(tavernRoofFloor(x,z,h),h);
   assert.equal(tavernRoofBlock(x,z,h),false);
   assert.equal(tavernRoofFloor(x,z,h-1.8),null);
   if(Math.abs(u)<14.8)assert.ok(tavernRoofCeiling(x,z,h-2)<h);
 }
 assert.ok(n>65);
});
test('actual village roof route uses physically reachable 5x second-jump mantle, not clipping through walls',async()=>{
 const {ledgeMantle}=await import('../js/dock/ledgeMantle.js');
 let layer=null;
 const world={ground:floor.groundAt,water:floor.waterAt,blocked:floor.blocked,layer:y=>{layer=y;floor.setLayer(y);},jumpCeiling:floor.jumpCeiling,mantleBuffer:.34};
 world.mantle=ledgeMantle({...world,getLayer:()=>layer,toF:(x,z)=>[x,z],at:F.climbTopAt,
   clearance:(x,y,z)=>(floor.jumpCeiling(x,z,y)??Infinity)>y+1.78});
 const scene=new T.Scene(),obj=new T.Group();scene.add(obj);
 const walker=createWalker({camera:new T.PerspectiveCamera(),canvas:document.createElement('canvas'),world,pirate:{object:obj,update(){}},low});
 let landed=0;
 ADM.jumpMul=5;
 try{
   for(const lot of VILLAGE_LOTS.filter(x=>!x.usa)){
     const spec=villageHouse(lot),f=lotFrame(lot),a=CO.t2wYaw(f.yaw),[bx,bz]=CO.t2w(f.cx,f.cz),cs=Math.cos(a),sn=Math.sin(a);
     let success=false;
     for(const side of [-1,1])for(const u of [-.34,0,.34]){
       if(success)continue;
       const d=spec.d*.5+1.05,x=bx+cs*u*spec.w+sn*d*side,z=bz-sn*u*spec.w+cs*d*side,heading=side>0?a+Math.PI:a;
       walker.enter(x,z,heading);const w=walker.w;
       if(w.swim||floor.blocked(x,z)||w.y+7.15+2.08<floorOf(lot)+spec.h+.10)continue;
       w.keys.KeyW=true;walker.jump();
       for(let i=0;i<36;i++)walker.update(1/60);
       walker.jump();
       let climbed=false;
       for(let i=0;i<105;i++){
         walker.update(1/60);
         climbed ||= !!w.ride?.mantle;
         const roof=F.climbTopAt(w.x,w.z,w.y);
         if(!w.body.air&&roof?.copingY&&Math.abs(w.y-F.topY(roof,w.x,w.z))<.03){success=true;w.keys.KeyW=false;break;}
       }
       if(success){
         assert.ok(climbed,'deliberate second jump grips actual roof');
         assert.equal(w.body.air,false);
         assert.ok(w.y>floorOf(lot)+spec.h);landed++;
       }
     }
   }
   assert.ok(landed>0,'actual supported roof climbs: '+landed);console.log('actual village rooftop mantles',landed);
 }finally{ADM.jumpMul=1;floor.setLayer(null);}
});
test('5x walker clears the actual tavern eave, lands on roof, walks uphill, cannot jump through from inside',()=>{
 let level=null;
 const world={
   layer(y){level=y;floor.setLayer(y);},
   ground(x,z){return tavernRoofFloor(x,z,level)??floor.groundAt(...CO.fromHarbor(x,z));},
   water(x,z){return floor.waterAt(...CO.fromHarbor(x,z));},
   blocked(x,z,px,pz){return tavernRoofBlock(x,z,level,px,pz)??(hit(z-178,274-x)||floor.blocked(...CO.fromHarbor(x,z),...(px==null?[]:CO.fromHarbor(px,pz))));},
   jumpCeiling(x,z,y){return tavernRoofCeiling(x,z,y)??floor.jumpCeiling(...CO.fromHarbor(x,z),y);}
 };
 const scene=new T.Scene(),obj=new T.Group();scene.add(obj);
 const walker=createWalker({camera:new T.PerspectiveCamera(),canvas:document.createElement('canvas'),world,pirate:{object:obj,update(){}},low});
 ADM.jumpMul=5;
 try{
   let landed=false;
   for(const sign of [-1,1])for(const v of [-8,-5,4,11]){
     if(landed)break;
     const [x,z]=toHarbor(sign*17.25,v);
     walker.enter(x,z,sign>0?Math.PI:0);const w=walker.w;
     if(w.air||w.swim||w.y+7.15<(tavernRoofAt(sign*15.9,v)??Infinity))continue;
     w.keys.KeyW=true;walker.jump();
     for(let i=0;i<105;i++){
       walker.update(1/60);
       const roof=tavernRoofFloor(w.x,w.z,w.y);
       if(!w.body.air&&roof!==null&&Math.abs(w.y-roof)<.03){landed=true;break;}
     }
     if(landed){
       const before=w.y;for(let i=0;i<37;i++)walker.update(1/60);
       assert.ok(w.y>before+.25&&!w.body.air);
       const q=new T.Vector3(w.x+1,w.y+3,w.z);
       const p=q.clone();clipBoom(q,w.x,w.y+1.5,w.z);assert.ok(q.distanceTo(p)<.01,'above-roof orbit remains open');
     }
   }
   assert.ok(landed,'boosted roof landing');
   // A jump inside the room never changes the floor or enters the roof slab.
   const [x,z]=toHarbor(-9,5);walker.enter(x,z,0);walker.jump();
   let peak=walker.w.y;
   for(let i=0;i<105;i++){walker.update(1/60);peak=Math.max(peak,walker.w.y);}
   assert.ok(peak+1.76<=tavernRoofCeiling(x,z,2.9)+.02);
   assert.ok(walker.w.y<5&&!walker.w.body.air);
 }finally{ADM.jumpMul=1;world.layer(null);}
});

test('height aware roof interaction gate rejects ground prompts only at real surveyed roofs',async()=>{
 const {readFileSync}=await import('node:fs');
 const s=readFileSync(new URL('../js/dock/world.js',import.meta.url),'utf8');
 const body=s.slice(s.indexOf('  function roofWalkAt('),s.indexOf('  const stats = ',s.indexOf('  function roofWalkAt(')));
 const roofWalkAt=new Function('tavernRoot','tavernRoofFloor','FM','toF','tradeRoof',body+'return roofWalkAt;')(true,tavernRoofFloor,F,CO.fromHarbor,{floor:()=>null});
 const [tx,tz]=toHarbor(-10,4),h=tavernRoofAt(-10,4);
 assert.equal(roofWalkAt(tx,tz,h),true);
 assert.equal(roofWalkAt(tx,tz,2.9),false);
 for(const lot of VILLAGE_LOTS.filter(o=>!o.usa)){
   const f=lotFrame(lot),[fx,fz]=CO.t2w(f.cx,f.cz),[x,z]=CO.toHarbor(fx,fz);
   const o=F.MAP_BOXES().find(o=>o.roofWalk&&Math.abs(o.x-fx)<.01&&Math.abs(o.z-fz)<.01);
   assert.ok(o);const y=F.topY(o,fx,fz);
   assert.equal(roofWalkAt(x,z,y),true);
   assert.equal(roofWalkAt(x,z,floorOf(lot)),false);
 }
 const dock=readFileSync(new URL('../js/dock/index.js',import.meta.url),'utf8');
 const ashore=dock.slice(dock.indexOf('  function tavernAshore()'),dock.indexOf('  function tavernStillNeeded()'));
 const available=new Function('walker','tavernPresent','tavernRoofFloor',ashore+'return tavernAshore;')({w:{x:tx,z:tz,y:h,body:{air:false}}},()=>true,tavernRoofFloor);
 assert.equal(available(),false);
 const groundAvailable=new Function('walker','tavernPresent','tavernRoofFloor',ashore+'return tavernAshore;')({w:{x:tx,z:tz,y:2.9,body:{air:false}}},()=>true,tavernRoofFloor);
 assert.equal(groundAvailable(),true);
 assert.match(dock,/else if\(world\.roofWalkAt\?\.\(W\.x,W\.z,W\.y\)\)/);
});
