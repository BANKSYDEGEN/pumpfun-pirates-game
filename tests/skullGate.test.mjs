import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
const three=new URL('../vendor/three-0.165.0/build/three.module.min.js',import.meta.url);
const hook=registerHooks({resolve(id,ctx,next){
  return id==='three'?{url:three.href,shortCircuit:true,format:'module'}:next(id,ctx);
}});
const {createSkullGate,decodeCarving}=await import('../js/island/skullGate.js');
const {makeSkullRockIndex}=await import('../js/island/skullCaveArt.js');
const {addDentition}=await import('../js/island/skullDentition.js');
const {addButtresses}=await import('../js/island/skullButtresses.js');
const {addSconces}=await import('../js/island/skullSconces.js');
hook.deregister();

function closed(g){
  const n=g.attributes.position.count,p=g.attributes.position.array;
  const ix=g.index?.array;
  assert.ok(ix&&ix.length>0&&ix.length%3===0);
  const directed=new Set();let volume=0;
  for(let j=0;j<ix.length;j+=3){
    for(let k=0;k<3;k++){
      const a=ix[j+k],b=ix[j+(k+1)%3];
      assert.ok(a<n&&b<n&&a!==b);
      assert.ok(!directed.has(a*n+b),'duplicate or inverted edge');
      directed.add(a*n+b);
    }
    const a=3*ix[j],b=3*ix[j+1],c=3*ix[j+2];
    volume+=p[a]*(p[b+1]*p[c+2]-p[b+2]*p[c+1])
      +p[a+1]*(p[b+2]*p[c]-p[b]*p[c+2])+p[a+2]*(p[b]*p[c+1]-p[b+1]*p[c]);
  }
  for(const edge of directed)assert.ok(directed.has((edge%n)*n+Math.floor(edge/n)),'open edge');
  assert.ok(volume>0,'reversed volume');
  return volume/6;
}
const origin={x:90,y:108.673,z:188};
for(const low of [true,false]){
 const label=low?'coarse':'fine';
 test(label+' skull has a closed cranium, open spaces in both orbits and a solid rear',async()=>{
   const data=await import(low?'../js/island/skullCarvingCoarse.js':'../js/island/skullCarvingFine.js');
   const g=decodeCarving(data.default),vol=closed(g);
   assert.ok(vol>7550&&vol<7870);
   for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite));
   const index=makeSkullRockIndex();index.add(g,true);
   for(const x of [-5,5]){
     assert.ok(!index.contains(x,16.85,6));
     assert.ok(index.contains(x,16.85,-3));
     assert.ok(index.contains(x,22,6));
   }
   assert.ok(index.contains(0,24,-5));
   assert.ok(index.top(0,-2,36)>30);
   assert.equal(index.overlaps(0,10,0,5.8),false);
   console.log(label,g.index.count/3,'skull triangles, volume',vol.toFixed(2));
 });
 test(label+' teeth meet the arch and both fire bowls sit clear of it',()=>{
   let teeth=0,braziers=0;
   addDentition((g,c,kind)=>{
     assert.equal(kind,'tooth');closed(g);teeth++;
     const a=g.attributes.position;
     let high=0;
     for(let i=0;i<a.count;i++){
       const x=a.getX(i),y=a.getY(i),z=a.getZ(i);
       high=Math.max(high,y);
       if(Math.abs(x)<3)assert.ok(y>3.35+2.42*Math.sqrt(1-x*x/9));
       assert.ok(Math.abs(x)>=6.5||z>=6.15);
     }
     assert.ok(high>7.56);
   },low);
   assert.equal(teeth,14);
   addSconces((g,c,kind)=>{
     if(kind==='ember')braziers++;
     const a=g.attributes.position;
     for(let i=0;i<a.count;i++){
       assert.ok(Math.abs(a.getX(i))>4.8&&a.getY(i)>1.31&&a.getY(i)<4.01);
     }
   },low);
   assert.ok(braziers>=2);
 });
 test(label+' approach, walk-through clearance and both jambs',async()=>{
   const index=makeSkullRockIndex();
   const gate=createSkullGate(low,origin,{value:0},index);
   const samples=[];
   function check(){
     for(let j=0;j<=72;j++){
       const z=5+j*.1;
       for(let k=-13;k<=13;k++){
         const x=k*.2;
         assert.ok(!index.overlaps(x,z,.035,3.26),'blocked doorway '+[x,z]);
       }
       if(z>=6.45&&z<7.68)for(const side of [-1,1]){
         assert.ok(index.overlaps(4*side,z,.06,1.64),'missing pillar '+[side,z]);
       }
     }
     for(let u=0;u<=50;u++){
       const x=-2.2*u/50,z=8+3.7*u/50;
       for(const margin of [-1,0,1])assert.ok(!index.overlaps(x+margin,z,-.14,1.77));
     }
     for(const side of [-1,1])for(let z=-12;z<5.35;z+=.6){
       assert.ok(!index.overlaps(side*6.26,z,.035,5.33),'entered original room');
     }
     samples.push(index.top(2,.5,35));
   }
   check();await gate.detail();check();
   assert.equal(samples[0],samples[1]);
   const [skull,base,fire]=gate.group.children;
   assert.equal(skull.geometry.index.count/3,7200);
   const fine=gate.group.getObjectByName('skull_bone_detail');
   assert.equal(skull.visible,low);
   if(!low){assert.equal(fine.geometry.index.count/3,23000);assert.equal(fine.visible,true);}
   const visibleTris=()=>gate.group.children.filter(o=>o.visible).reduce((n,o)=>n+o.geometry.index.count/3,0);
   assert.equal(base.material,skull.material);
   const nearTriangles=visibleTris();
   gate.update({x:-400,z:40},false);assert.equal(fire.visible,false);
   assert.equal(skull.visible,true);
   if(!low){assert.equal(fine.visible,false);assert.ok(nearTriangles-visibleTris()>=15800);}
   gate.update(origin,false);assert.equal(fire.visible,true);
   assert.equal(visibleTris(),nearTriangles);
   if(!low){assert.equal(skull.visible,false);assert.equal(fine.visible,true);assert.equal(gate.group.getObjectByName('skull_bone_detail'),fine);}
   for(const g of [base.geometry,fire.geometry]){
     for(const a of Object.values(g.attributes)){
       assert.ok(a.array.every(Number.isFinite));
       assert.equal(a.count,g.attributes.position.count);
     }
   }
   console.log(label,'total triangles',gate.group.children.reduce((n,o)=>n+o.geometry.index.count/3,0));
 });
 test(label+' portal and solid rock stay outside the interior',()=>{
   addButtresses((g,c,k,solid)=>{
     if(!solid)return;
     const a=g.attributes.position;
     for(let j=0;j<a.count;j++){
       const x=Math.abs(a.getX(j)),y=a.getY(j),z=a.getZ(j);
       assert.ok(x>=6.5||z>=6.01,'inside the room');
       assert.ok(z<12,'outside the rock collision index');
       assert.ok(y>3.35||x>3,'inside the doorway');
     }
   },low);
 });
}
test('full offline cache coverage',()=>{
 const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8');
 for(const stem of ['Gate','CarvingFine','CarvingCoarse','Weathering','Sconces','Dentition','Buttresses']){
   assert.ok(sw.includes('./js/island/skull'+stem+'.js'));
 }
});

// A measured rear-approach seam: a synthetic terrain shelf at y=22 allowed a
// walker up to the shared coarse collider. The streamed fine skin must not
// protrude behind it at the point which previously overlapped the foot.
test('fine rear cranium clears the shared collider on an edited terrain shelf',async()=>{
 const coarse=makeSkullRockIndex(),fine=makeSkullRockIndex();
 for(const [index,name] of [[coarse,'Coarse'],[fine,'Fine']]){
  const {default:data}=await import('../js/island/skullCarving'+name+'.js');
  index.add(decodeCarving(data),true);
 }
 const x=-4,z=-13.320075757575296,y=22.024070285461903;
 assert.equal(coarse.contains(x,y+.12,z),false);
 assert.equal(fine.contains(x,y+.12,z),false);
 assert.equal(fine.contains(x,y+1.46,z),false);
});
