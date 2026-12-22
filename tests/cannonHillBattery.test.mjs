import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
import {readFileSync} from 'node:fs';
globalThis.location=new URL('http://localhost/?coast=1');
globalThis.ProgressEvent??=class extends Event{constructor(t,o){super(t);Object.assign(this,o)}};
const T=await import('three'), B=await import('../js/island/battery.js');
const {loadBattery}=await import('../js/island/plazaShops.js');
const {createBattery}=await import('../js/dock/battery.js');
const {deckGun,gunDimensions}=await import('../js/navalGuns.js');
const F=await import('../js/island/foot.js'),{CO,PV}=F;
const {newBody,placeBody,stepBody}=await import('../js/onfoot/physics.js');
const v=()=>new T.Vector3(),eps=(a,b,e=.0001)=>assert.ok(Math.abs(a-b)<e,[a,b]);
const original=globalThis.fetch;
T.DefaultLoadingManager.setURLModifier(u=>/^assets/.test(u)?'http://localhost/'+u:u);
globalThis.fetch=async r=>{
  const u=new URL(typeof r==='string'?r:r.url);
  if(u.hostname==='localhost')return new Response(readFileSync(new URL('..'+u.pathname,import.meta.url)));
  return original(r);
};
const atlas=new Proxy({},{get:()=>[0,0,1,1]});
const root=new T.Group();
assert.ok(await loadBattery(false));
const art=B.createGuns(root,null,null,false);
for(const f of [F.buildStreet,F.buildInland,F.buildCoast])f(atlas,true,[]);
const ground=(x,z)=>{
  const [a,b]=CO.w2t(x,z);
  if(a>=90&&a<=100&&b>=0&&b<=4.8)return PV.bwY(a);
  return F.areaDeckAt(x,z)??F.mainMoleDeckAt(x,z)??F.H(x,z);
};
test('from both forks, ascend and return on centre and shoulders using the player body',()=>{
  const body=newBody(),world={ground};
  for(const route of [B.BATTERY_PLAZA_LINK,[...B.BATTERY_LIGHTHOUSE_LINK].reverse().concat([[110,0]])])
  for(const off of [-3.48,0,3.48]){
    const up=[...route,[116,off],[174,off],[180,0],...B.BATTERY_GUIDE.slice(3)];
    const path=up.concat(up.slice(0,-1).reverse());
    placeBody(body,world,...CO.t2w(...path[0]));
    for(let i=1;i<path.length;i++){
      const [a,b]=path[i-1],[u,w]=path[i],n=Math.ceil(Math.hypot(u-a,w-b)/.08);
      for(let j=1;j<=n;j++){
        const [x,z]=CO.t2w(a+(u-a)*j/n,b+(w-b)*j/n);
        assert.ok(!F.hitCollider(x,z,.45),'blocked '+CO.w2t(x,z));
        const y=body.y;
        stepBody(body,world,x,z,1/60,4.8);
        assert.ok(!body.air&&!body.swim,'airborne '+CO.w2t(x,z));
        assert.ok(Math.abs(y-body.y)<.08,'jump '+[x,z,y,body.y]);
      }
    }
  }
});
test('neutral ship casting and truck batch retain every face in both tiers',()=>{
  for(const low of [false,true]){
    const d=gunDimensions(1.18,1,.61,.505), fixed=deckGun(d,low,true), moving=deckGun(d,low,true,true);
    assert.equal(moving.material,fixed.material);
    assert.equal(moving.geometry.index.count+moving.barrel.index.count,fixed.geometry.index.count);
    moving.barrel.computeBoundingBox();eps(moving.tip,moving.barrel.boundingBox.max.x);
  }
});
test('real GLB stairs clear old paving, with walk height within half a riser at every sample',async()=>{
  for(const low of [false,true]){
    assert.ok(await loadBattery(low));
    const r=new T.Group();B.createGuns(r,null,null,low);r.updateMatrixWorld(true);
    const ray=new T.Raycaster(v(),new T.Vector3(0,-1,0),0,1.6);
    const stone=r.getObjectByName('cannon_hill_masonry'),old=r.getObjectByName('battery_static_lod0');
    for(let x=122.022;x<174;x+=.117)for(const z of [-3.45,0,3.45]){
      const [u,w]=CO.t2w(x,z),h=F.H(u,w);
      ray.ray.origin.set(u,h+.42,w);
      const hit=ray.intersectObject(stone,false)[0];
      assert.ok(hit,'missing step '+[x,z]);
      eps(hit.point.y,h,.094);
      assert.equal(ray.intersectObject(old,false).length,0,'old paving '+[x,z]);
    }
  }
});
function setup(){
  const scene=new T.Scene(),fx={muzzle(p){this.start=p},showSight(p,d){this.pos=p.clone();this.dir=d.clone()},splash(){},hit(){},smoke(){}};
  const world={footGroup:root,ground,foot:{battery:art}};
  const battery=createBattery({scene,world,layout:{interact:[],footToHarbor:(x,z)=>[x,z]},fx,camera:new T.PerspectiveCamera()});
  return {battery,fx};
}
test('original station, launch, aiming, and packet match the newly fitted visible bore',()=>{
  const {battery,fx}=setup(),barrel=art.meshes[1],m=new T.Matrix4(),reach=art.guns[0].recoil;
  assert.equal(reach,0);assert.deepEqual(battery.AIM,{yaw:.85,pitch:[-.30,.36],rest:-.02,reload:5});
  assert.deepEqual(battery.BALL,{speed:122,g:9.8,life:18});
  root.updateMatrixWorld(true);barrel.geometry.computeBoundingBox();
  for(const g of art.guns){
    eps(Math.hypot(g.lx-160,g.lz-42),15);
    eps(Math.hypot(g.slx-160,g.slz-42),11.9);eps(g.y,21);
    for(const a of [-.85,-.3,0,.3,.85])for(const pitch of [1.1,.28,-.35]){
      Object.assign(g,{cool:0,recoil:0});
      const w={x:g.sx,z:g.sz,camYaw:g.rest+a,pitch};
      for(let i=0;i<62;i++)battery.tick(1/35,{w},true);
      assert.equal(battery.manned,g.i);assert.ok(battery.showSight());
      barrel.getMatrixAt(g.i,m);
      const tip=v().set(barrel.geometry.boundingBox.max.x,0,0).applyMatrix4(m);
      eps(tip.distanceTo(fx.pos),0);
      const sin=Math.sin(g.yaw),cos=Math.cos(g.yaw),cp=Math.cos(g.pitch);
      const legacy=v().set(g.x+.15*sin,22.2,g.z+.15*cos).addScaledVector(v().set(sin*cp,Math.sin(g.pitch),cos*cp),2.45);
      eps(legacy.distanceTo(fx.pos),0);
      assert.ok(battery.fire(battery.points[g.i]));
      assert.ok(!battery.fire(battery.points[g.i]));
      eps(tip.distanceTo(battery.lastBall),0);
      eps(tip.distanceTo(fx.start),0);
      const [seq,i,yaw,xPitch]=battery.netState().bc;assert.ok(Number.isInteger(seq));
      assert.equal(i,g.i);assert.equal(yaw,Math.round(g.yaw*100));assert.equal(xPitch,Math.round(g.pitch*100));
      assert.ok(!battery.showSight());battery.clear();
    }
  }
});
test('native, compact and sailing terrain never break through the steps or cut away the upper approach',()=>{
  for(const detail of [1,2,4,8]){
    const src=F.chunkGeo(0,2,detail),p=src.attributes.position,idx=src.index.array,keep=[];
    for(let i=0;i<idx.length;i+=3){
      const v=idx[i];
      if(p.getZ(v)>20&&p.getZ(v)<110&&p.getX(v)<-628&&p.getX(v)>-691)
        keep.push(idx[i],idx[i+1],idx[i+2]);
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',p);geo.setIndex(keep);
    const land=new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide}));
    const ray=new T.Raycaster(v(),new T.Vector3(0,-1,0),0,50);
    for(let x=122.03;x<174;x+=.105)for(const z of [-3.44,0,3.44]){
      const [u,w]=CO.t2w(x,z),h=F.H(u,w);
      ray.ray.origin.set(u,30,w);
      const hit=ray.intersectObject(land,false)[0];
      assert.ok(hit,'missing '+[x,z,detail]);
      assert.ok(hit.point.y<=h+.001,'terrain rises into stair '+[x,z,detail,h,hit.point.y]);
    }
    for(const [x,z] of [[178,2],[180,11],[176,22],[169,30],[165,36]]){
      const [u,w]=CO.t2w(x,z);
      ray.ray.origin.set(u,30,w);
      const hit=ray.intersectObject(land,false)[0];
      assert.ok(hit,'no land '+[x,z,detail]);
      eps(hit.point.y,21,.05);
    }
    src.dispose();geo.dispose();land.material.dispose();
  }
});

test('no extra broadcasts, no ghost shot on join, old four-number shot replays once',()=>{
  const {battery}=setup();
  const id='c23ee6dd4e63';
  const replay=(seq)=>battery.onPeer({i:id,bc:[seq,1,-180,12]});
  replay(0);assert.equal(battery.balls,0);
  replay(1);replay(1);assert.equal(battery.balls,1);
  assert.deepEqual(battery.netState(),{});battery.clear();
});
