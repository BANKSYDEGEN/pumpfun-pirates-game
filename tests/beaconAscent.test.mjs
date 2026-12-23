import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';

// Use the production coast, tower anchors and foot-to-harbor transform.
globalThis.location = {search:'?coast=1',href:'http://localhost/?coast=1'};
const { Raycaster, Vector3 } = await import('three');
const F = await import('../js/island/foot.js');
const { buildLighthouse } = await import('../js/lighthouseKit.js');
const { lighthouseWalks } = await import('../js/dock/lighthouseClimb.js');
const { createLadders } = await import('../js/dock/ladders.js');
const { newBody, placeBody, stepBody } = await import('../js/onfoot/physics.js');
const CO = F.CO, atlas = new Proxy({}, { get: () => [0,0,1,1] });
F.buildInland(atlas,true,[]);
F.buildCoast(atlas,true,[],false);
const towers = F.LIGHTHOUSES.map(({id,opts,x,y,z})=>{
  const tower=buildLighthouse({...opts,low:true});
  tower.name='lighthouse_'+id;
  tower.position.set(x-CO.HC[0],y,z-CO.HC[1]);
  tower.updateMatrixWorld(true);
  return tower;
});
const stairs=lighthouseWalks(towers);
let layer=null;
const surface=(x,z)=>stairs.surface(x,z,layer);
const world={
  layer:y=>{layer=y;},
  ground(x,z){
    const pos=CO.fromHarbor(x,z);
    return surface(x,z)?.y ?? F.mainMoleDeckAt(...pos) ?? F.H(...pos);
  },
  water:(x,z)=>surface(x,z)?null:F.waterAt(...CO.fromHarbor(x,z)),
  blocked:(x,z,px,pz)=>stairs.blocked(x,z,px,pz,layer) ?? F.hitCollider(...CO.fromHarbor(x,z)),
};

// Run the player's height solver from the previous frame, never teleport to
// the expected tread. Include the entire descent and both dry transitions.
for(const id of ['lighthouse','sandbar_lh','southstar_lh','crimson_lh'])test(id+' climbs from shore, circles the lantern and walks back down',()=>{
  const walk=stairs.byId(id), tower=towers.find(t=>t.name==='lighthouse_'+id);
  const {x,z}=tower.position, d=tower.userData.gallery;
  const at=(a,r)=>({x:x+r*Math.cos(a+d.yaw),z:z-r*Math.sin(a+d.yaw)});
  const landing=at(0,d.baseLand+.44), flight=[];
  for(let r=d.baseLand+.44;r>d.runR;r-=.12)flight.push(at(0,r));
  for(let i=0;i<=d.steps*6;i++)flight.push(walk.point(i/(d.steps*6)));
  const lap=Array.from({length:160},(_,i)=>at((i+1)*Math.PI/80,d.topLand));
  const body=newBody();
  placeBody(body,world,landing.x,landing.z);
  const start=body.y;
  let prev=landing;
  const move=p=>{
    const dist=Math.hypot(p.x-prev.x,p.z-prev.z);
    if(dist<1e-7)return;
    world.layer(body.y);
    assert.equal(world.blocked(p.x,p.z,prev.x,prev.z),false,'blocked at '+[p.x,body.y,p.z]);
    stepBody(body,world,p.x,p.z,dist/4.2,4.2);
    assert.equal(body.air||body.swim,false,'lost footing at '+[p.x,body.y,p.z]);
    if(p.y!=null)assert.ok(Math.abs(body.last-p.y)<.24,'wrong winding at '+[p.x,body.last,p.z]);
    prev=p;
  };
  flight.forEach(move);
  lap.forEach(move);
  assert.ok(walk.deck(prev.x,prev.z,body.y));
  assert.ok(Math.abs(body.y-walk.top.y)<.001);
  for(const r of [d.lanternR-.01,d.railR+.18]){
    const a=at(Math.PI,d.topLand),b=at(Math.PI,r);
    assert.equal(walk.blocked(b.x,b.z,a.x,a.z,body.y),true);
  }
  flight.reverse().forEach(move);
  stepBody(body,world,landing.x,landing.z,.25);
  assert.ok(Math.abs(body.y-start)<.015);
});

test('each rendered step supports the walk path and leaves room for a standing pirate',()=>{
  const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0),0,2.08);
  for(const tower of towers){
    const walk=stairs.byId(tower.name.slice('lighthouse_'.length));
    const mesh=tower.getObjectByName('lh_body'), {steps}=tower.userData.gallery;
    for(let i=0;i<steps;i++){
      const p=walk.point((i+.5)/steps);
      ray.ray.origin.set(p.x,p.y+1.85,p.z);
      const hit=ray.intersectObject(mesh,false)[0];
      assert.ok(hit,tower.name+' missing tread '+i);
      const floor=walk.surface(p.x,p.z,p.y).y;
      assert.ok(Math.abs(hit.point.y-floor)<.025,tower.name+' vertical mismatch on tread '+i);
    }
  }
});

test('all four causeway ladders automatically lift a swimmer to a dry, unblocked landing',()=>{
  const w={active:true,camYaw:0,body:newBody()};
  const ladders=createLadders({world,walker:{w},pirate:{object:{userData:{}}},
    layout:{CO,footToHarbor:CO.toHarbor,decks:[{id:'jetty_J1'}]}});
  const stations=ladders.list.filter(l=>l.kind==='mole');
  assert.equal(stations.length,4);
  for(const l of stations){
    Object.assign(w,{x:l.grabX,y:CO.FOOT_SWIM.seaY-CO.FOOT_SWIM.float,z:l.grabZ,camYaw:l.climbYaw,keys:{KeyW:true}});
    w.body.swim=true;
    for(let i=0;i<60&&!w.ride;i++)ladders.tick(1/60);
    assert.ok(w.ride,l.id);w.keys={};
    for(let i=0;i<240&&w.ride;i++)w.ride(1/60);
    assert.equal(ladders.state.last,l.id);
    placeBody(w.body,world,w.x,w.z,w.y);
    assert.equal(w.body.swim,false);
    assert.equal(w.body.y,l.yTop);
    assert.equal(world.blocked(w.x,w.z),false);
  }
});

for(const id of ['southstar_lh','crimson_lh'])test(id+' uses Sandbar geometry with a clear swim-to-stair approach',()=>{
  const tower=towers.find(t=>t.name==='lighthouse_'+id),d=tower.userData.gallery;
  const ref=towers.find(t=>t.name==='lighthouse_sandbar_lh').userData.gallery;
  for(const field of ['steps','turns','topLand','baseLand','floor','railR','runR','bodyR'])assert.equal(d[field],ref[field]);
  const {x,z}=tower.position,body=newBody();
  const at=r=>[x+r*Math.cos(d.yaw),z-r*Math.sin(d.yaw)];
  let prev=at(58);
  layer=null;
  placeBody(body,world,...prev);
  assert.ok(body.swim,'must start swimming');
  for(let i=1;i<=520;i++){
    const p=at(58-i*.1);
    world.layer(body.y);
    assert.equal(world.blocked(...p,...prev),false,'obstacle at '+CO.fromHarbor(...p));
    stepBody(body,world,...p,1/42,4.2);
    prev=p;
  }
  assert.ok(!body.air&&!body.swim);
  const support=stairs.surface(...prev,body.y);
  assert.equal(support?.kind,'approach');
  assert.ok(Math.abs(body.y-support.y)<.05);
});

test('all gallery anchors follow the harbor transform before the first render',async ()=>{
  const {Group}=await import('three');
  const harbor=new Group();harbor.position.set(71,0,-46);harbor.rotation.y=.41;
  for(const t of towers)harbor.add(t);
  try{
    const fresh=lighthouseWalks(towers);
    for(const t of towers){
      const id=t.name.slice('lighthouse_'.length),g=t.userData.gallery;
      const world=t.position.clone().add(new Vector3(Math.cos(g.yaw)*g.topLand,g.floor,-Math.sin(g.yaw)*g.topLand)).applyQuaternion(harbor.quaternion).add(harbor.position);
      const top=fresh.byId(id).top;
      assert.ok(world.distanceTo(new Vector3(top.x,top.y,top.z))<1e-5,id);
    }
  }finally{
    for(const t of towers){harbor.remove(t);t.updateMatrixWorld(true);}
  }
});
