import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
globalThis.location=new URL('https://offline.invalid/?coast=1');
const T=await import('three');
const {createGuns}=await import('../js/island/battery.js');
const {PILLY_BATTERY:stations,pillyStronghold:fort,fortStandards,strongholdHit}=await import('../js/island/areas/pillyStronghold.js');
const {FORT_BATTERY:citadel}=await import('../js/island/areas/fort.js');
const {createBattery,shotRecent,BATTERY_GUNS}=await import('../js/dock/battery.js');
const F=await import('../js/island/foot.js');
const atlas=new Proxy({},{get:()=>[0,0,1,1]});
F.buildStreet(atlas,true,[]);F.buildInland(atlas,true,[]);F.buildCoast(atlas,true,[],false);
const v=()=>new T.Vector3(),eps=(a,b,e=1e-4)=>assert.ok(Math.abs(a-b)<e,[a,b]);
const toH=(x,z)=>[x+890,z+150];
function setup(low=false,extra={}){
  const root=new T.Group(),scene=new T.Scene();
  scene.add(root);root.position.set(890,0,150);
  const art=createGuns(root,null,null,low,citadel,stations);
  const layout={interact:[],footToHarbor:toH};
  const world={footGroup:root,ground:(x,z)=>F.H(x-890,z-150),foot:{battery:art}};
  const fx={fired:0,muzzle(p){this.start=p;this.fired++;},showSight(p,d){this.pos=p.clone();this.dir=d.clone();},hit(){},smoke(){},splash(){}};
  const battery=createBattery({scene,world,layout,fx,camera:new T.PerspectiveCamera(),myId:()=>'a7755c0ffee0',...extra});
  return {root,art,layout,world,fx,battery,scene};
}
const stand=g=>({x:g.sx+890,z:g.sz+150,y:g.y,camYaw:g.rest,pitch:.28});
test('existing network indices stay put and eight clear rampart stations use the same gun casting',()=>{
  const {battery:b,art,layout}=setup();
  assert.equal(citadel.length,12);assert.equal(stations.length,8);assert.equal(art.guns.length,26);
  assert.deepEqual(art.guns.map(g=>g.i),Array.from({length:26},(_,k)=>k));
  assert.ok(art.guns.slice(0,18).every(g=>!g.pilly));
  assert.deepEqual(art.islandBatch.map(m=>m.count),[8,8]);
  for(let i=0;i<2;i++){
    assert.equal(art.islandBatch[i].geometry,art.meshes[i].geometry);
    assert.equal(art.islandBatch[i].material,art.meshes[i].material);
  }
  assert.equal(layout.interact.length,26);
  try{
    for(const g of art.guns.slice(18)){
      assert.ok(g.pilly&&g.roof);F.setLayer(g.y);
      assert.ok(F.hitCollider(g.x,g.z));assert.ok(!F.hitCollider(g.sx,g.sz,.65));
      eps(F.areaDeckAt(g.sx,g.sz),g.y);
      assert.deepEqual(BATTERY_GUNS[g.i],{x:g.sx+890,z:g.sz+150});
      const w=stand(g),q=b.points[g.i];
      assert.equal(b.fire(q,{...w,y:w.y-7.2}),false);
      assert.equal(b.fire(q,{...w,x:w.x+5}),false);
    }
  }finally{F.setLayer(null);}
});
for(const low of [true,false])test('aim, actual muzzle, cooldown, clear gunports and player packets on all eight, low='+low,()=>{
  const {battery:b,art,fx}=setup(low),barrel=art.islandBatch[1],mat=new T.Matrix4();
  barrel.geometry.computeBoundingBox();
  for(const g of art.guns.slice(18)){
    for(const angle of [-.85,0,.85])for(const pitch of [-.3,.36]){
      Object.assign(g,{yaw:g.rest+angle,pitch,recoil:0,cool:0});art.pose(g);
      const p=v(),d=v();art.muzzle(g,p,d);
      const o=[g.x+.15*Math.sin(g.yaw),g.y+1.2,g.z+.15*Math.cos(g.yaw)];
      assert.equal(strongholdHit(o,d.toArray(),1.09,3.3,g),null,'clipped bore '+[g.i,angle,pitch]);
    }
    const w=stand(g);
    for(let i=0;i<70;i++)b.tick(1/35,{w},true);
    assert.equal(b.manned,g.i);assert.ok(b.showSight());
    barrel.getMatrixAt(g.i-18,mat);
    const tip=v().set(barrel.geometry.boundingBox.max.x,0,0).applyMatrix4(mat).add(new T.Vector3(890,0,150));
    eps(fx.pos.distanceTo(tip),0);
    assert.ok(b.fire(b.points[g.i],w));assert.equal(g.cool,2);assert.equal(g.recoil,1);
    eps(fx.start.distanceTo(tip),0);eps(b.lastBall.distanceTo(tip),0);
    assert.equal(b.fire(b.points[g.i],w),false);
    assert.equal(b.netState().bc[1],g.i);assert.ok(shotRecent('a7755c0ffee0',g.i));
    b.clear();
    for(let i=0;i<59;i++)b.tick(1/30,{w},true);
    assert.ok(g.cool>0);assert.equal(b.fire(b.points[g.i],w),false);
    for(let i=0;i<2;i++)b.tick(1/30,{w},true);
    assert.equal(g.cool,0);assert.ok(b.fire(b.points[g.i],w));b.clear();
  }
});
test('a protected landing consumes no shot, no reload and no packet. Peer replay stays visual',()=>{
  let protectedArea=true,hits=0;
  const {battery:b,art,fx}=setup(true,{roofProtected:()=>protectedArea,hitShip:()=>{hits++;return true;}});
  const g=art.guns[25],w=stand(g),q=b.points[25];
  for(let i=0;i<50;i++)b.tick(.04,{w},true);
  assert.equal(b.fire(q,w),false);assert.equal(g.cool,0);assert.deepEqual(b.netState(),{});assert.equal(fx.fired,0);
  protectedArea=false;
  const replay=seq=>b.onPeer({i:'c23ee6dd4e63',bc:[seq,25,157,2]});
  replay(1);replay(2);replay(2);assert.equal(fx.fired,1);
  b.tick(.1,null,false);assert.equal(hits,0);assert.ok(shotRecent('c23ee6dd4e63',25));
  b.clear();g.cool=0;assert.ok(b.fire(q,w));b.tick(.1,null,false);assert.equal(hits,1);
});
test('nine waving standards and four gate banners share the patrol ship texture',async()=>{
  const old=globalThis.document;
  const draw=new Proxy({},{get:(t,k)=>t[k]??(()=>{})});
  const {makePillTexture}=await import('../js/ships.js');
  try{
    globalThis.document={createElement:()=>({getContext:()=>draw})};
    const tex=makePillTexture();assert.equal(tex.image.width,512);assert.equal(tex.image.height,340);
    const far=fort.buildFar(),m=far.getObjectByName('pilly_fleet_colours');
    assert.ok(m);assert.equal(m.material.map,tex);assert.equal(fortStandards().length,9);
    assert.equal(m.geometry.attributes.position.count,9*22+4*4);
    const shader={uniforms:{},vertexShader:'#include <begin_vertex>'};
    m.material.onBeforeCompile(shader);assert.ok(shader.vertexShader.includes('flyTime'));
    assert.ok(!shader.vertexShader.includes('\\n'));assert.equal(m.material.side,T.DoubleSide);
  }finally{globalThis.document=old;}
});
