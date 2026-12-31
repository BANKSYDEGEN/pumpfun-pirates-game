import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
globalThis.location=new URL('http://localhost/?coast=1');
const T=await import('three');
const F=await import('../js/island/foot.js');
const {COURT_ENTRY,RB2}=await import('../js/island/areas/hillRound.js');
const {buildCourtEntry}=await import('../js/island/compassCourt.js');
const {GUILD_SITES,guildPoint}=await import('../js/island/guildSites.js');
const {MAIN_ST_SHOPS}=await import('../js/island/hillShops.js');
const {CLUB_ROOMS}=await import('../js/island/casinoClub.js');
const {buildGuildHall,beginGuildFacade}=await import('../js/island/guildFinish.js');
const {newBody,placeBody,stepBody}=await import('../js/onfoot/physics.js');
const old=MAIN_ST_SHOPS.find(s=>s.id==='musket_shop');
const shop=GUILD_SITES.find(s=>s.id===old.id);
const casino=CLUB_ROOMS.find(s=>s.id==='casino_club').rect;
const near=(a,b,tol=.0001)=>assert.ok(Number.isFinite(a)&&Math.abs(a-b)<tol,a+' vs '+b);
const atlas=new Proxy({},{get:()=>[0,0,1,1]});
F.buildStreet(atlas,true,[]);
F.buildInland(atlas,true,[]);
F.buildCoast(atlas,true,[],false);

test('the gunsmith gains a walkable bay without moving either service desk or door',()=>{
  near(shop.lz-shop.w/2,old.interior.lz0-.5);
  near(shop.lz+shop.w/2,casino.lz0+.025);
  near(shop.y+shop.dx*shop.grade,old.doorY,.001);
  near(guildPoint(shop,shop.dx,shop.d/2)[1],old.door.lz);
  for(const [i,x] of [-2.6,2.6].entries())
    near(guildPoint(shop,shop.props[5+2*i][0],0)[1],old.door.lz+x);
  const at=(lx,lz)=>F.townToWorld(lx,lz);
  for(let lz=old.door.lz;lz<casino.lz0-2;lz+=.1){
    const p=at(shop.lx,lz),y=F.areaDeckAt(...p);
    near(y,shop.y+shop.grade*(lz-shop.lz)+.025);
    F.setLayer(y);
    assert.ok(!F.hitCollider(...p,.4),'blocked shop aisle '+lz);
  }
  for(let lx=14.1;lx<22.9;lx+=.15)
    assert.ok(F.hitCollider(...at(lx,casino.lz0-.2),.025),'missing shop wall '+lx);
  F.setLayer(null);
});

for(const low of [true,false])test('casino party wall covers the full facade at all detail levels, low='+low,()=>{
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,0,-1),0,2.5);
  for(const hall of [buildGuildHall(shop,low,true),buildGuildHall(shop,low),
      beginGuildFacade(shop,low).step(Infinity).frontage]){
    for(let x=old.interior.lz1-shop.lz+.45;x<=casino.lz0-shop.lz;x+=.05){
      for(const y of [.3,1.6,3.9,5.7,7,9,11]){
        ray.ray.origin.set(x,y,shop.d/2+1.2);
        assert.ok(ray.intersectObject(hall.children[0]).length,'facade opening '+[x,y]);
      }
    }
    ray.ray.origin.set(shop.dx,1.75,shop.d/2+1.2);
    assert.equal(ray.intersectObject(hall.children[0]).length,0);
  }
});

test('the plaza, last houses, castle turn and former planter sites share one floor',()=>{
  const [west]=RB2.plaza;
  near(west,F.townToWorld(14,-199.25)[0]);
  for(const z of [-95,-93,-90.1,-84,-77.9,-74.4,-71.3,-68.1,-66.9]){
    for(let x=west+.05;x<-436.1;x+=.13){
      near(F.areaDeckAt(x,z),RB2.y);
      assert.ok(F.Htri(x,z)<RB2.y);
    }
  }
  F.setLayer(RB2.y);
  for(const z of [-90.1,-77.9])assert.ok(!F.hitCollider(-438,z,.45));
  F.setLayer(null);
});

test('walk and sprint both ways over the landing, with tread contact on Low and High',()=>{
  const {x,run,y,rise}=COURT_ENTRY;
  const world={ground:(u,v)=>F.areaDeckAt(u,v)??F.streetGravelY(...F.worldToTown(u,v)),layer:F.setLayer};
  near(world.ground(x,-84),y);
  near(world.ground(x+run,-84),y+rise);
  for(const low of [true,false]){
    const meshes=[];
    buildCourtEntry({add(g,c,{m}){meshes.push(new T.Mesh(g.applyMatrix4(m)));}},COURT_ENTRY,-84,7.9,low);
    const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
    for(const offset of [-6.1,-.835,0,.917,5.8])for(let station=.0037;station<run;station+=.012){
      const u=x+station,v=-84+offset;
      ray.ray.origin.set(u,22,v);
      const hits=ray.intersectObjects(meshes);
      assert.equal(hits.length,1,'entry at '+[u,v]);
      near(hits[0].point.y,world.ground(u,v),.091);
    }
  }
  for(const z of [-89,-84,-79])for(const dir of [-1,1])for(const speed of [4,9.6]){
    const body=newBody(),start=dir>0?-447:-435;
    placeBody(body,world,start,z);
    for(let s=0;s<12;s+=speed/60){
      const u=start+s*dir;
      assert.ok(!F.hitCollider(u,z,.45),'blocked at '+[u,z]);
      assert.notEqual(stepBody(body,world,u,z,1/60,speed),'fall');
    }
    assert.equal(body.air,false);
  }
});

test('lower cobbles land flush on the flat quay and cover the terrain',()=>{
  for(let lx=-1.9;lx<=13.9;lx+=.13){
    near(F.streetGravelY(lx,-54),F.PV.STREET_Y);
    for(let lz=-54;lz>=-58;lz-=.1)
      assert.ok(F.Htri(...F.townToWorld(lx,lz))<F.streetGravelY(lx,lz));
  }
});
