import test from 'node:test';
import assert from 'node:assert/strict';
await import('../tools/roundabout_blender/node/reg.mjs');
const {coastLayout}=await import('../js/dock/layout.js');
const {createDocking}=await import('../js/dock/docking.js');
const {berthSignPost}=await import('../js/dock/berthSigns.js');
const {berthLabel}=await import('../js/dock/berthLabels.js');
const {boardReach}=await import('../js/hullReach.js');
const {mapDocks}=await import('../js/mapLandmarks.js');
const {recallAt,remoteOn}=await import('../js/dock/eastPort.js');
const {isBerthTransfer}=await import('../js/dock/berthSync.js');
const layout=await coastLayout(),all=layout.berths,east=all.filter(b=>b.remote),west=all.filter(b=>!b.remote);
const D=()=>createDocking({berths:all,myId:'B'});
const ship=()=>({alive:true,speed:0,turn:0,x:0,z:0,yaw:0,sail:0,mesh:{userData:{beam:23.30,hitLen:29.818}}});
const packet=(b,s)=>({a:1,dk:b.id,l:3,x:+s.x.toFixed(1),z:+s.z.toFixed(1),v:0,t:0,y:+s.yaw.toFixed(2)});
test('western numbering, original spawns and eastern map entries',()=>{
 assert.equal(west.length,10);assert.deepEqual(east.map(b=>berthLabel(b)),['B11','B12','B13','B14']);
 const d=D();assert.equal(berthLabel(d.spawnPick()),'B1');
 for(const b of west)d.onPeer(b.id,b.id);
 assert.equal(d.spawnPick(),null);
 assert.equal(mapDocks(layout).filter(p=>p.label.includes('CRIMSON WHARF')).length,2);
 assert.equal(layout.east.ladders.length,6);
 assert.equal(new Set(all.map(b=>b.id)).size,all.length);
});
test('max fleet fits at once with yards, bowsprits, lower hulls and stern galleries clear',()=>{
 let highest=-999;
 for(const b of east){
   const d=D(),s=ship();d.moor(s,b);
   assert.equal(s.z,b.z);assert.equal(s.x,b.x);
   for(const other of east)if(b!==other)assert.ok(Math.abs(b.z-other.z)>=47);
   const [X,Z]=layout.harborToFoot(s.x,s.z);
   assert.ok(X-34.49>535+8);
   for(let dx=-35;dx<=42;dx++)for(let dz=-18;dz<=18;dz++){
     const h=layout.FM.H(X+dx,Z+dz);highest=Math.max(highest,h);
     assert.ok(h< -6);
   }
   for(const c of layout.east.circles) {
     const side=Math.max(0,Math.abs(c.z-s.z)-11.65);
     const longitudinal=Math.max(0,s.x-34.49-c.x,c.x-s.x-41.54);
     assert.ok(Math.hypot(side,longitudinal)>c.r);
   }
   const sign=berthSignPost(b);assert(sign);assert(boardReach(sign,b,s));assert(boardReach(b.ashore,b,s));
   assert(Math.abs(sign.x-b.ashore.x+2)<1e-5);
 }
 console.log('Minimum surveyed water depth within full ship footprints',-highest);
});
test('every berth admits inbound, outbound and sideways arrivals offshore and aligned approaches inside',()=>{
 let samples=0;
 for(const b of east)for(const [dx,dz,ang]of [[120,-19,-Math.PI/2],[105,19,0],[100,0,Math.PI/2],[29,0,-Math.PI/2],[16,0,Math.PI/2]]){
   const d=D(),s=ship();s.x=b.x+dx;s.z=b.z+dz;s.yaw=ang;s.speed=6.9;
   assert.equal(d.query(s).reason,'fast');s.speed=2;assert.equal(d.query(s).berth,b);
   assert.equal(d.begin(s,b),true);
   for(const mode of ['in','out']){
     for(let i=0;d.mode===mode&&i<750;i++){
       d.tick(s,1/60);samples++;
       const co=Math.abs(Math.cos(s.yaw)),si=Math.abs(Math.sin(s.yaw));
       const minx=s.x-(Math.sin(s.yaw)>0?34.49:41.54)*si-17.8*co;
       const hw=17.8*si+41.54*co;
       if(minx<=b.x+41.54)for(const other of east)if(other!==b)assert.ok(Math.abs(s.z-other.z)>hw+17.8);
       // Low-height hull only. The tips of the yards pass above the deck rails.
       if(minx<=b.x+31)assert.ok(Math.abs(s.z-b.z)+11.65*si+41.54*co<16.5);
       assert.ok(minx>b.x-43);
     }
     if(mode==='in'){
       assert.equal(d.mode,'docked');assert.equal(b.x,s.x);assert.equal(b.z,s.z);assert.ok(s.anchor);
       assert(d.setSail(s));s.anchor=false;
     }else{assert.equal(d.mode,'sea');assert.ok(Math.abs(s.x-b.x-96)<1e-7);assert.ok(Math.abs(s.z-b.z)<1e-7)}
   }
 }
 console.log('Checked approach and departure frames',samples);
});
test('transfers work in either direction for every pair, including the largest lower-hull offset',()=>{
 for(const here of west)for(const there of east){
  const s=ship(),d=D();d.moor(s,here);
  for(const [a,b] of [[here,there],[there,here]]){
    const old=packet(a,s);assert.equal(d.moveTo(s,b),true);assert(!d.isFree(b));assert(d.isFree(a));
    assert.equal(d.berth,b);assert.ok(isBerthTransfer(all,a.id,old,packet(b,s)));
  }
 }
});
test('a taken berth cannot be moved into, local fullness never redirects a recall across the island',()=>{
 const s=ship(),d=D(),w=east[0].ashore;
 d.moor(s,west[0]);d.onPeer('captain',east[0].id);assert.equal(d.moveTo(s,east[0]),false);
 assert.equal(d.berth,west[0]);assert.ok(recallAt(d,w).target.remote);
 d.release();assert.equal(d.canMoveTo(east[1]),false);
 for(const b of east)d.onPeer('at'+b.id,b.id);
 Object.assign(s,{x:east[0].x+105,z:east[0].z,yaw:0});
 assert.equal(d.query(s).reason,'full');assert.equal(recallAt(d,w).target,null);
 assert.equal(d.begin(s,east[0]),false);assert.equal(d.mode,'sea');
});
test('simultaneous claims roll back to the prior berth, and a lost glide never switches across a pier',()=>{
 const d=D(),s=ship();d.moor(s,west[0]);d.moveTo(s,east[1]);
 assert.equal(d.onPeer('A',east[1].id,1).moveLost,west[0]);
 d.release();const q=east[2];
 Object.assign(s,{x:q.x+116,z:q.z,yaw:0});
 assert(d.begin(s,q));d.tick(s,.5);assert.equal(d.onPeer('Q',q.id,0).eastBusy,q);assert.equal(d.mode,'sea');
});
test('fallback switches disable remote slots and decks',async()=>{
 const orig=location.search;
 try{for(const flag of ['eastport','sailall']){location.search='?coast=1&'+flag+'=0';assert.equal(remoteOn(),false);assert.equal((await coastLayout()).berths.length,10)}}finally{location.search=orig}
});

test('the same standard open-berth move action covers both harbors, with no separate transfer UI', async()=>{
 const {readFileSync}=await import('node:fs');
 const dock=readFileSync('js/dock/index.js','utf8'),canoe=readFileSync('js/dock/canoe.js','utf8');
 assert.match(dock,/for \(const b of layout\.berths\) \{ if \(!docking\.canMoveTo\(b\)\) continue/);
 assert.match(dock,/MOVE SHIP HERE · \$\{berthLabel\(mb\)\}/);
 assert.match(dock,/function moveShipTo\(b\) \{ if \(!docking\.moveTo\(P\(\), b\)\)/);
 assert.doesNotMatch(dock,/label:\s*['"`][^'"`]*TRANSFER SHIP/i);
 assert.doesNotMatch(canoe,/recallEast|RETURN SHIP TO '\s*\+\s*berthLabel/);
});
test('two captains on separate docking states converge after concurrent normal moves to the same wharf berth',()=>{
 const a=createDocking({berths:all,myId:'A'}),b=createDocking({berths:all,myId:'B'}),as=ship(),bs=ship(),target=east[0];
 a.moor(as,west[0]);b.moor(bs,west[1]);a.st.spawnAt=b.st.spawnAt=0;
 a.onPeer('B',b.berth.id,0);b.onPeer('A',a.berth.id,0);
 assert(a.moveTo(as,target));assert(b.moveTo(bs,target));
 assert.equal(a.onPeer('B',b.berth.id,1),null);
 const lost=b.onPeer('A',a.berth.id,1);assert.equal(lost.moveLost,west[1]);b.moor(bs,lost.moveLost);
 a.onPeer('B',b.berth.id,1);b.onPeer('A',a.berth.id,1);
 assert.equal(a.berth,target);assert.equal(b.berth,west[1]);assert(!b.canMoveTo(target));assert(a.isFree(west[0]));
});
test('distant quay keeps geometry bounded; low and high retain the same four draw buckets',async()=>{
 const {eastQuay,eastQuayDistant}=await import('../js/island/eastQuay.js'), {Texture}=await import('three');
 const count=g=>{let tris=0,draw=0;g.traverse(o=>{if(o.isMesh){tris+=o.geometry.index.count/3;draw++}});return {tris,draw}};
 for(const [label,g,max,draws] of [['far',eastQuayDistant(),1000,1],['low',eastQuay({low:true,texture:new Texture(),skull:new Texture()}),16000,4],['high',eastQuay({texture:new Texture(),skull:new Texture()}),43000,4]]){
  const c=count(g);assert(c.tris<=max,label+' triangles');assert.equal(c.draw,draws);console.log(label,c);
 }
});
