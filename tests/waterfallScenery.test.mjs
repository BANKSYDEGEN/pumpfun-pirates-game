import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);
const F=await import('../js/island/foot.js');
const {waterfallFX,waterfallShoulders,distantFallsVeil}=await import('../js/island/areas/lagoonArt.js');
const {zipLines}=await import('../js/dock/zipline.js');

test('new cliff-rock shoulder silhouettes stay outside cavern throat and within very small geometry budgets',()=>{
 for(const low of [true,false]){
   const m=waterfallShoulders(F.waterfallHeight,F.LAKE,low),P=m.attributes.position;
   const tri=P.count/3;assert.ok(low?tri<=144&&tri>120:tri<=400&&tri>320);
   for(let i=0;i<P.count;i++){
     const [x,y,z]=[P.getX(i),P.getY(i),P.getZ(i)];
     assert.ok([x,y,z].every(Number.isFinite));
     assert.ok(x<-218.2||x>-195);
     assert.ok(y>=F.LAKE.y-.001&&y<79);
   }
 }
});
test('same animated waterfall silhouette seeds far rendition; front curtain stays outside the grotto entrance',()=>{
 for(const low of [true,false]){
   const t={value:12}, w=waterfallFX({H:F.waterfallHeight,LAKE:F.LAKE,low,uTime:t});
   const veil=w.grp.getObjectByName('lagoon_falls_veil');
   assert.ok(veil.material.forceSinglePass);
   const far=distantFallsVeil(veil.geometry,t);
   assert.equal(far.geometry.index.count/3,256);
   assert.equal(far.material.uniforms.uTime,t);
   const P=veil.geometry.attributes.position;
   const crest=Math.max(...Array.from({length:P.count},(_,i)=>P.getY(i)));
   assert.ok(crest>60&&crest<80,'the visible sheet reaches the shoulder rather than starting mid-cliff');
   for(let i=0;i<P.count;i++){
     if(P.getY(i)<28)assert.ok(P.getZ(i)>-187.8,'visible veil remains outside chest alcove');
   }
 }
});
test('zipline routes still sample the named two bidirectional runs and exact cable endpoint curve',()=>{
 const z=zipLines(F);
 for(const line of [z.skullLine,z.castleLine]){
   assert.ok(line.L>40&&line.L<500);
   assert.ok(line.A.every(Number.isFinite)&&line.B.every(Number.isFinite));
   assert.ok(line.y(.5)<(line.y(0)+line.y(1))/2,'visible sag stays on the ride curve');
 }
 assert.equal(z.skullLine.id,'waterfall_skull');assert.equal(z.castleLine.id,'castle_waterfall');
});
