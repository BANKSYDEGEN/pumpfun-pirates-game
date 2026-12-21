import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';

globalThis.location = new URL('http://localhost/?coast=1');
const F = await import('../js/island/foot.js');
const BA = await import('../js/island/battleAreas.js');
const { GUILD_SITES } = await import('../js/island/guildSites.js');
const { RENTABLE_SHOPS, MAIN_ST_SHOPS } = await import('../js/island/hillShops.js');
const { PET_SHOP, PET_STORE } = await import('../js/pumpfun/site.js');
const { coastLayout } = await import('../js/dock/layout.js');

// Run the same three collision builders as createFoot. Starting without the
// old Hill GLBs catches solid fallback houses and duplicated legacy furniture.
const atlas = new Proxy({}, { get: () => [0, 0, 1, 1] });
F.buildStreet(atlas, true, []);
F.buildInland(atlas, true, []);
F.buildCoast(atlas, true, [], false);
const layout = await coastLayout();
const { CO } = F;
const radius = .45;
const sites = new Map(GUILD_SITES.map(s => [s.id,s]));
const town = (s,x,z) => [
  s.lx + x*Math.cos(s.yaw) + z*Math.sin(s.yaw),
  s.lz - x*Math.sin(s.yaw) + z*Math.cos(s.yaw)
];
function local(s,[lx,lz]) {
  const x = lx-s.lx, z = lz-s.lz;
  return [x*Math.cos(s.yaw)-z*Math.sin(s.yaw), x*Math.sin(s.yaw)+z*Math.cos(s.yaw)];
}
const near = (p,q) => Math.hypot(p[0]-q[0],p[1]-q[1]) < .015;
const fmt = p => p.map(n=>n.toFixed(2)).join(', ');

// Build the customer positions independently of the replacement art.
// The off-center weapon lots have a different origin from their interiors.
const stops = new Map();
const add = (id,label,p) => {
  if(!stops.has(id)) stops.set(id,[]);
  stops.get(id).push([label,p]);
};
for (const r of BA.MAIN_ST_SHOPS) {
  assert.ok(r.fixCounter);
  add(r.slot === 'musket'?'musket_shop':'sword_shop',r.tab,town(r,...r.door));
}
// moneyMakers/index.js uses the back wall + 1.5 m for inShop(), then
// advances toward the door. The contraband buyer uses the stand itself.
for(const [id,label,offset] of [
  ['rent_2','Wanted Board',1.6],['rent_3','Rum',1.4],
  ['rent_4','Harbor Fence',0],['rent_16','Fight Master',1.6]
]) {
  const s=RENTABLE_SHOPS.find(q=>q.id===id);
  const f=Math.sign(Math.sin(s.facing));
  const back=f>0?s.interior.lx0:s.interior.lx1;
  add(id,label,[back+f*(1.5+offset),s.lz]);
}
const antiques=F.INTERACT.find(q=>q.id==='invshop_antiques');
const pet=layout.interact.find(q=>q.id===PET_SHOP.id);
add('rent_1','Treasure Trader',CO.w2t(antiques.x,antiques.z));
add('pet','Pet Shop',CO.w2t(...layout.harborToFoot(pet.x,pet.z)));

function ground([lx,lz]) {
  const p=CO.t2w(lx,lz);
  const deck=F.areaDeckAt(...p);
  if(deck!==null)return deck;
  const h=F.H(...p),blend=BA.onPath(lx,lz);
  return blend>0?h+(F.Htri(...p)-h)*blend:h;
}
function clear(pos,height=ground(pos)) {
  const p=CO.t2w(...pos);
  F.setLayer(height);
  return !F.hitCollider(...p,radius) && F.waterAt(...p)===null;
}
function walk(a,b,label) {
  const dist=Math.hypot(a[0]-b[0],a[1]-b[1]);
  const steps=Math.max(1,Math.ceil(dist/.10));
  let y=ground(a),deck=F.areaDeckAt(...CO.t2w(...a));
  for(let i=0;i<=steps;i++){
    const p=[a[0]+(b[0]-a[0])*i/steps,a[1]+(b[1]-a[1])*i/steps];
    const h=ground(p),nextDeck=F.areaDeckAt(...CO.t2w(...p));
    assert.ok(clear(p,h),label+' blocked at town '+fmt(p));
    const allowed=deck!==null||nextDeck!==null ? .35 : F.WALK_RULES.slope*dist/steps;
    assert.ok(Math.abs(h-y)<=allowed+1e-5,label+' floor step at town '+fmt(p));
    y=h;deck=nextDeck;
  }
}

// Flood only the inside and enter via the real doorway. A gap in an outer
// wall must never allow an otherwise sealed counter to pass this check.
// Four neighbors prevent cutting diagonally through a corner.
function reachable(s) {
  const step=.125, cols=Math.floor(s.w/step)+3;
  const index=(x,z)=>x+cols*z;
  const pos=(x,z)=>town(s,x*step,z*step);
  const start=[Math.round(s.dx/step),Math.round((s.d/2-1.1)/step)];
  walk(town(s,s.dx,s.d/2),pos(...start),s.id);
  const todo=[start],seen=new Set([index(...start)]);
  const dirs=[[1,0],[0,1],[-1,0],[0,-1]];
  for(const [x,z] of todo){
    const h=ground(pos(x,z));
    for(const [u,v] of dirs) {
      const a=x+u,b=z+v,k=index(a,b);
      if(Math.abs(a*step)>s.w/2-.46 || Math.abs(b*step)>s.d/2-.46 || seen.has(k))continue;
      const next=pos(a,b),height=ground(next);
      if(!clear(next,height)||Math.abs(height-h)>.35)continue;
      seen.add(k);todo.push([a,b]);
    }
  }
  return (label,target)=>{
    const [x,z]=local(s,target);
    const point=[Math.round(x/step),Math.round(z/step)];
    assert.ok(Math.abs(x)<s.w/2&&Math.abs(z)<s.d/2,label+' outside '+s.id);
    assert.ok(seen.has(index(...point)),label+' unreachable at local '+fmt([x,z]));
    walk(pos(...point),target,label);
    const floor=s.y+(s.grade||0)*x;
    assert.ok(Math.abs(ground(target)-floor)<.13,label+' floor differs at town '+fmt(target));
  };
}

function checkSolids(s) {
  for(const [x,z] of s.props) {
    const p=CO.t2w(...town(s,x,z));
    F.setLayer(s.y+s.grade*x);
    assert.ok(F.hitCollider(...p,.02),s.id+' missing solid at local '+fmt([x,z]));
  }
}

test('the shop row retains nine destinations and separate weapon prompts',()=>{
  assert.equal(sites.size,9);
  assert.equal(stops.size,8);
  assert.equal(pet.vendor,'pets');
  assert.match(antiques.label,/SELL TREASURE/);
  const gun=stops.get('musket_shop');
  assert.deepEqual(gun.map(([label])=>label).sort(),['muskets','muskupg']);
  const [[,a],[,b]]=gun;
  assert.ok(Math.hypot(a[0]-b[0],a[1]-b[1])>4.8);
});

for(const [id,points] of stops)test(id+' connects Hill Street to its original customer positions',()=>{
  const s=sites.get(id);
  const lot=[...MAIN_ST_SHOPS,...RENTABLE_SHOPS].find(r=>r.id===id);
  const door=id==='pet'?[PET_STORE.x1,PET_STORE.door.lz]:[lot.door.lx,lot.door.lz];
  assert.ok(near(town(s,s.dx,s.d/2),door),id+' doorway moved');
  walk([F.STREET.x,door[1]],door,id);
  const visit=reachable(s);
  for(const [name,p] of points) visit(name,p);
  for(const side of [-1,1])visit(id+' side aisle',town(s,side*1.25,0));
  checkSolids(s);
});

test('cottage path reaches all three firing positions and their walk-through gaps',()=>{
  const s=sites.get('range'), R=BA.RANGE;
  const path=BA.RANGE_COTTAGE_PATH.map(([x,z])=>[x,z]);
  for(let i=1;i<path.length;i++)walk(path[i-1],path[i],'Cottage Lane');
  assert.ok(near(town(s,0,s.d/2),BA.RANGE_GATE));
  const visit=reachable(s);
  for(const x of R.lanes) {
    const shoot=BA.rangeTown(x,R.line+1.15);
    visit('firing lane',shoot);
    assert.ok(BA.inRange(...shoot,.3));
    const end=BA.rangeTown(x,R.lz0-2);
    const max=Math.hypot(end[0]-shoot[0],end[1]-shoot[1]);
    const distance=BA.rangeBackstopDistance(...shoot,...end,max);
    assert.ok(Math.abs(distance-(R.line+1.15-BA.RANGE_BACK()))<1e-4);
    assert.ok(F.hitCollider(...CO.t2w(...BA.rangeTown(x,BA.RANGE_BACK()))));
    assert.ok(F.hitCollider(...CO.t2w(...BA.rangeTown(x,R.line))));
  }
  for(let i=1;i<R.lanes.length;i++){
    const x=(R.lanes[i-1]+R.lanes[i])/2;
    const gap=BA.rangeTown(x,R.targetLz+4.5);
    visit('yard gap',gap);
    walk(BA.rangeTown(x,R.line+1.15),gap,'yard gap');
  }
  // The respawn strips in onfoot/battle.js include the ends nearest the
  // powder racks (red team) and the target posts (blue team).
  for(const [team,x,z,spread] of [
    ['red',R.divider+4,R.lz1-2.5,2],['blue',R.lx1-5,R.lz0+5,1.5],
    ['solo',R.gate[0],R.lz1-2.5,2]
  ]){
    const label=team+' spawn';
    visit(label,BA.rangeTown(x,z));
    walk(BA.rangeTown(x-spread,z),BA.rangeTown(x+spread,z),label);
  }
  checkSolids(s);
});
