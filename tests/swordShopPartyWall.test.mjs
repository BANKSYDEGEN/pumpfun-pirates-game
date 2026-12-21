import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
globalThis.location=new URL('http://localhost/?coast=1');
const T=await import('three');
const {GUILD_SITES,guildPoint,guildLot}=await import('../js/island/guildSites.js');
const {MAIN_GATE}=await import('../js/island/coliseum.js');
const {MAIN_ST_SHOPS}=await import('../js/island/hillShops.js');
const {buildGuildHall,beginGuildFacade}=await import('../js/island/guildFinish.js');
const {t2w}=await import('../js/island/coast.js');
const F=await import('../js/island/foot.js');
const site=GUILD_SITES.find(s=>s.id==='sword_shop');
const old=MAIN_ST_SHOPS.find(s=>s.id==='sword_shop');
const gateEdge=MAIN_GATE.lz+MAIN_GATE.w/2;
const hit=(g,x,y,z)=>new T.Raycaster(new T.Vector3(x,y,z),new T.Vector3(0,0,-1),0,2.5).intersectObject(g.children[0]).length;

test('new solid extension abuts the gate while original doorway and footprint stay fixed',()=>{
  assert.ok(Math.abs(site.lz+site.partyEdge-gateEdge+.025)<1e-6);
  assert.equal(site.w,old.w);
  assert.equal(site.d,old.d);
  assert.ok(Math.abs(guildPoint(site,site.dx,site.d/2)[0]-old.door.lx)<.005);
  assert.ok(Math.abs(guildPoint(site,site.dx,site.d/2)[1]-old.door.lz)<.005);
  const rect=[],map=[],boxes=[];
  assert.ok(guildLot('R3',map,(...x)=>boxes.push(x),rect));
  assert.ok(rect[0][2]<gateEdge);
  assert.ok(map[0].w>site.w);
  assert.equal(boxes.length,site.props.length);
});
for(const low of [false,true])test('closed seam across every rendered detail level '+low,()=>{
  const opts=[buildGuildHall(site,low,true),buildGuildHall(site,low),beginGuildFacade(site,low).step(Infinity).frontage];
  for(const g of opts){
    for(let x=site.partyEdge+.035;x<=-site.w/2+.018;x+=.045){
      for(const h of [.35,1.45,2.65,4.1,5.3,6.7,9.4,11.8]){
        const y=h; // all probes aim along the shop facade
        assert.ok(hit(g,x,y,site.d/2+1.2),'missing fill '+[g.name,x,y]);
      }
    }
    assert.equal(hit(g,site.dx,1.7+site.grade*site.dx,site.d/2+1.2),0,'entrance blocked');
    assert.ok(g.children[0].geometry.attributes.position.array.every(Number.isFinite));
  }
});
test('new solid collision matches masonry, gate center and original street remain clear',()=>{
  const atlas=new Proxy({}, {get:()=>[0,0,1,1]});
  F.buildStreet(atlas,true,[]);
  F.buildInland(atlas,true,[]);
  F.buildCoast(atlas,true,[],false);
  // Check the actual registered floor and collision path through gate on both sides.
  for(const offset of [-2,-1,0,1,2])for(let x=14.0;x<=43;x+=.25){
    const pos=t2w(x,MAIN_GATE.lz+offset),y=F.areaDeckAt(...pos);
    if(y===null)continue;
    F.setLayer(y);
    assert.ok(!F.hitCollider(...pos,.45),'gate blocked '+[x,offset]);
  }
  for(let z=gateEdge+.08;z<site.lz-site.w/2-.02;z+=.12)
    for(let x=14.4;x<22.4;x+=.25){
      const pos=t2w(x,z);
      F.setLayer(F.H(...pos));
      assert.ok(F.hitCollider(...pos,.02),'walkthrough masonry '+[x,z]);
    }
});
