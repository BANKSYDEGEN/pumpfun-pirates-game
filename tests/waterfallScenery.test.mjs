import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
register('./helpers/threeLoader.mjs',import.meta.url);
const F=await import('../js/island/foot.js');
const {waterfallFX,waterfallShoulders,distantFallsVeil,farStrataIndices}=await import('../js/island/areas/lagoonArt.js');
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

test('far rock skin preserves boundaries and walkway holes with no interior T-junctions',()=>{
 const nx=13,nz=13,q=(x,z)=>z*nx+x;
 const w=new Float32Array(nx*nz).fill(1),id=new Int32Array(nx*nz).map((_,i)=>i),p=new Float32Array(nx*nz*3);
 for(let z=0;z<nz;z++)for(let x=0;x<nx;x++)p.set([x,z*.1,z],q(x,z)*3);
 const ix=farStrataIndices(w,id,p,nx,nz);assert.ok(ix.length<6*(nx-1)*(nz-1)*.59,ix.length);
 const edges=new Map();
 for(let i=0;i<ix.length;i+=3)for(let j=0;j<3;j++){
   const a=ix[i+j],b=ix[i+(j+1)%3],edge=a<b?`${a}:${b}`:`${b}:${a}`;
   edges.set(edge,(edges.get(edge)||0)+1);
 }
 for(const [e,n]of edges) {
   const [a,b]=e.split(':').map(Number),ax=a%nx,az=Math.floor(a/nx),bx=b%nx,bz=Math.floor(b/nx);
   const outside=ax===bx&&(ax===0||ax===nx-1)||az===bz&&(az===0||az===nz-1);
   assert.equal(n,outside?1:2,e);
 }
 w[q(5,5)]=0;
 const gap=farStrataIndices(w,id,p,nx,nz);
 assert.ok(!gap.includes(q(5,5)),'notch lattice vertex not restored');
 let area=0;
 for(let i=0;i<gap.length;i+=3) {
   const [a,b,c]=gap.slice(i,i+3),x=a%nx,z=Math.floor(a/nx);
   area+=((b%nx-x)*(Math.floor(c/nx)-z)-(c%nx-x)*(Math.floor(b/nx)-z))/-2;
 }
 assert.equal(area,(nx-1)*(nz-1)-4,'exact surface coverage except the existing notch');
});
