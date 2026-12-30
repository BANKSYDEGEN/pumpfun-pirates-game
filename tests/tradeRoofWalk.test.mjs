import test from 'node:test';
import assert from 'node:assert/strict';
import {fixture} from './helpers/bridgeFootFixture.mjs';
const low=process.env.TOP_HIGH!=='1';
const {T,F,floor}=fixture(low);
const CO=await import('../js/island/coast.js');
const {TRADE_SITES,TRADE_Z}=await import('../js/island/tradeConfig.js');
const {STREET_Y}=await import('../js/island/plazaTown.js');
const {TRADE_ROOF_SURVEYS,createTradeRoofWalk}=await import('../js/island/tradeRoofWalk.js');
const {masonryBatch}=await import('../js/beaconSurface.js');
const {createWalker}=await import('../js/onfoot/walker.js');
const {ledgeMantle}=await import('../js/dock/ledgeMantle.js');
const {ADM}=await import('../js/adminState.js');
const walk=createTradeRoofWalk({CO,streetY:STREET_Y,toF:CO.fromHarbor});
const mat=new T.MeshBasicMaterial({side:T.DoubleSide});
const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
const pos=(s,x,z)=>CO.toHarbor(...CO.t2w(s.lx+x,TRADE_Z+z));
function meshFor(site,far){
 const P=masonryBatch({low:low||far,far});
 P.sign=()=>{};P.lamp=()=>{};
 site.build(P,{low,far:false,facade:far,facadeHigh:far&&!low});
 const mesh=new T.Mesh(P.finish(),mat);mesh.updateMatrixWorld(true);
 return mesh;
}
test('four active trade roofs match original actual facade and detail mesh surfaces',()=>{
 let n=0;
 for(const s of TRADE_SITES){
   const r=TRADE_ROOF_SURVEYS[s.id],near=meshFor(s,false),far=meshFor(s,true);
   const failures=[];
   for(const u of [-.90,-.77,-.55,-.29,-.09,.09,.29,.55,.77,.90])for(const v of [.06,.19,.33,.49,.66,.79,.91]){
     const x=u*r.x,z=r.back+(r.front-r.back)*v,h=r.at(x,z);
     if(h==null)continue;
     ray.ray.origin.set(x,30,z);
     const a=ray.intersectObject(near)[0]?.point.y,b=ray.intersectObject(far)[0]?.point.y;
     if(Math.abs(a-h)>.14||Math.abs(b-h)>.14)failures.push([x.toFixed(2),z.toFixed(2),h.toFixed(3),a?.toFixed(3),b?.toFixed(3)]);
     const [hx,hz]=pos(s,x,z);
     assert.ok(Math.abs(walk.floor(hx,hz,STREET_Y+h)-(STREET_Y+h))<.001);
     assert.equal(walk.block(hx,hz,STREET_Y+h),false);
     assert.equal(walk.floor(hx,hz,STREET_Y),null);
     n++;
   }
   console.log(s.id,'profile misses',failures.length,failures.slice(0,10));
   assert.equal(failures.length,0);
   near.geometry.dispose();far.geometry.dispose();
 }
 assert.ok(n>265);
});
test('actual trade hall geometry allows 5x deck reach and preserves ground store door collision',()=>{
 let layer=null;
 const world={
  layer(y){layer=y;floor.setLayer(y);},
  ground(x,z){return walk.floor(x,z,layer)??floor.groundAt(...CO.fromHarbor(x,z));},
  water(x,z){return floor.waterAt(...CO.fromHarbor(x,z));},
  blocked(x,z,px,pz){return walk.block(x,z,layer,px,pz)??floor.blocked(...CO.fromHarbor(x,z),...(px==null?[]:CO.fromHarbor(px,pz)));},
  jumpCeiling(x,z,y){return walk.ceiling(x,z,y)??floor.jumpCeiling(...CO.fromHarbor(x,z),y);},
  mantleBuffer:.34
 };
 world.mantle=ledgeMantle({...world,toF:CO.fromHarbor,at:walk.at,getLayer:()=>layer,
   clearance:(x,y,z)=>(world.jumpCeiling(x,z,y)??Infinity)>y+1.78});
 const scene=new T.Scene(),object=new T.Group();scene.add(object);
 const walker=createWalker({canvas:document.createElement('canvas'),camera:new T.PerspectiveCamera(),world,pirate:{object,update(){}},low});
 ADM.jumpMul=5;
 let climbed=0;
 try {
  for(const s of TRADE_SITES){
   const r=TRADE_ROOF_SURVEYS[s.id];
   // Reach the real outer roof slope where an unboosted body cannot.
   outer:for(const side of [-1,1])for(const u of [-.78,-.53,0,.53,.78]){
    const localX=u*r.x,localZ=side>0?r.front+.56:r.back-.56,[x,z]=pos(s,localX,localZ);
    walker.enter(x,z,side>0?CO.t2wYaw(0)+Math.PI:CO.t2wYaw(0));
    const w=walker.w;
    if(w.swim||world.blocked(x,z)||w.y+7.15+2.08<STREET_Y+r.eave)continue;
    w.keys.KeyW=true;walker.jump();
    for(let i=0;i<36;i++)walker.update(1/60);
    walker.jump();
    for(let i=0;i<90;i++){
      walker.update(1/60);
      const h=walk.floor(w.x,w.z,w.y);
      if(!w.body.air&&h!==null&&Math.abs(w.y-h)<.03){climbed++;w.keys.KeyW=false;console.log('mantled',s.id);break outer;}
    }
   }
   // The old entrance still functions and a boosted jump inside cannot
   // teleport through its original ceiling, independently of roof state.
   const left=s.id==='outfit_store'?-5:0;
   const [hx,hz]=pos(s,left,5.9);
   world.layer(STREET_Y);assert.equal(world.blocked(hx,hz),false,s.id+' door');
   const inside=pos(s,left,2.1);
   walker.enter(...inside,0);
   walker.jump();let peak=walker.w.y;
   for(let i=0;i<85;i++){walker.update(1/60);peak=Math.max(peak,walker.w.y);}
   const ceiling=walk.ceiling(...inside,STREET_Y);
   assert.ok(peak+1.76<=ceiling+.025,s.id+' ceiling');
   assert.ok(walker.w.y<STREET_Y+.10);
   // Once on a legitimately reached high roof, an ordinary player can
   // move and jump without falling through its slope.
   const u=-r.x*.53,v=r.back+(r.front-r.back)*.25,[rx,rz]=pos(s,u,v),height=STREET_Y+r.at(u,v);
   walker.enter(rx,rz,0);const w=walker.w;
   Object.assign(w,{y:height,air:false,swim:false,vy:0,look:Infinity});
   Object.assign(w.body,{y:height,last:height,air:false,swim:false,wade:0,vy:0,off:0});
   ADM.jumpMul=1;walker.jump();
   for(let i=0;i<65;i++)walker.update(1/60);
   assert.ok(!w.body.air&&Math.abs(w.y-height)<.035,s.id+' normal rooftop landing');
   const out=new T.Vector3(rx,height-.25,rz+1);
   walk.clip(out,rx,height+1.5,rz);
   assert.ok(out.y>=height-.01,s.id+' roof camera');
   ADM.jumpMul=5;
  }
 }finally{ADM.jumpMul=1;world.layer(null);}
 assert.ok(climbed>=3,'actual 5x attainable trade roofs '+climbed);
});

test('legacy GLB switch has no new roof and active roof prompts remain height-gated',async()=>{
 const legacy=createTradeRoofWalk({CO,streetY:STREET_Y,toF:CO.fromHarbor,enabled:false});
 const [x,z]=pos(TRADE_SITES[1],0,0);
 assert.equal(legacy.floor(x,z,40),null);
 assert.equal(legacy.block(x,z,40),null);
 assert.equal(legacy.ceiling(x,z,STREET_Y),null);
 const {readFileSync}=await import('node:fs');
 const source=readFileSync(new URL('../js/dock/world.js',import.meta.url),'utf8');
 const body=source.slice(source.indexOf('  function roofWalkAt('),source.indexOf('  const stats = ',source.indexOf('  function roofWalkAt(')));
 const roofWalkAt=new Function('tavernRoot','tavernRoofFloor','FM','toF','tradeRoof',body+'return roofWalkAt;')(false,()=>null,F,CO.fromHarbor,walk);
 for(const s of TRADE_SITES){
   const r=TRADE_ROOF_SURVEYS[s.id],u=r.x*.5,v=-1,[x,z]=pos(s,u,v),y=STREET_Y+r.at(u,v);
   assert.equal(roofWalkAt(x,z,y),true,s.id+' roof blocked prompt');
   assert.equal(roofWalkAt(x,z,STREET_Y),false,s.id+' real ground prompt');
 }
});
