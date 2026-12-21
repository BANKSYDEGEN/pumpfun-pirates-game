import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);
const {Kit}=await import('../js/island/kit.js');
const {gillTimber}=await import('../js/island/areas/lagoonDock.js');
const {default:lagoon}=await import('../js/island/areas/lagoon.js');
const DOCK={x:-205,z0:-63,z1:-97,hw:1.6},DOCK_Y=22.62,GILL={x:-199.5,z:-61.5},LAKE={y:20};
test('Low, High and far pier share deck, open cast tip and retained off-path landing',()=>{
 for(const [low,far] of [[false,false],[true,false],[true,true]]){
   const k=new Kit(), art=gillTimber(k,{DOCK,DOCK_Y,GILL,H:()=>20,LAKE,low,far});
   const g=k.b.get('toon');
   assert.equal(k.out.length,0,'no inverted silhouette applied to working pier');
   assert.equal(k.b.size,1);
   assert.ok(g.reduce((n,x)=>n+x.attributes.position.count/3,0)<(far?900:4250));
   for(const z of [-63.08,-66,-80,-95.8,-96.8])assert.ok(g.some(x=>{
     const b=x.boundingBox;
     return b.min.x<-205.1&&b.max.x>-204.9&&b.min.z<z&&b.max.z>z&&Math.abs(b.max.y-DOCK_Y)<.04;
   }),'support along center '+z);
   assert.equal(art.lamps.length,far?0:2);
   if(!far)assert.ok(art.sign.x-DOCK.x>DOCK.hw,'sign is outside the walkway');
 }
});
test('cast and journal remain fixed, the outfitter prompt sits inside its own shop',()=>{
 const decks=[],pois=[],circs=[],INTERACT=[];
 lagoon.register({addBox(){},H:()=>22.62,poi:(...p)=>pois.push(p),addDeck:d=>decks.push(d),addCirc:(...p)=>circs.push(p),INTERACT});
 assert.deepEqual(decks[0],{id:'lagoon_dock',x:-205,z:-80,hw:1.6,hl:17.5,yaw:0,y:22.72});
 assert.ok(circs.some(([x,z,r])=>x===-199.5&&z===-61.5&&r===.6));
 assert.deepEqual(INTERACT.map(({id,x,z,r})=>[id,x,z,r]),[['lagoon_fish',-205,-95.8,2.6],['lagoon_gill',-199.5,-60.1,2.6],['lagoon_gilly_shop',-196,-64.8,1.8],['lagoon_grotto',-206,-195,2.6]]);
});

test('the new shop interaction still dispatches the fishing gear vendor', async()=>{
 const previous=globalThis.openShop;
 let request;
 try{
   globalThis.openShop=args=>{request=args;return true;};
   assert.equal(await lagoon.activate({id:'lagoon_gilly_shop'},0,{},{}),null);
   assert.deepEqual(request,{vendor:'gilly',tab:'gear',slot:'scuba',item:'scuba:scuba_kit',from:'island'});
   globalThis.openShop=()=>false;
   assert.match(await lagoon.activate({id:'lagoon_gilly_shop'},0,{},{}),/UNAVAILABLE/);
 }finally{
   if(previous===undefined)delete globalThis.openShop;
   else globalThis.openShop=previous;
 }
});
