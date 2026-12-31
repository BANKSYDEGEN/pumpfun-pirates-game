// node --test tests/harbor-paving.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import './helpers/threeRegister.mjs';
import * as CO from '../js/island/coast.js';
import * as V from '../js/island/village.js';
import { walkY, COURT, courtY } from '../js/tavern/parcel.js';

const THREE=await import('three');
const battery=await import('../js/island/battery.js');
const {buildHarborPaving}=await import('../js/island/harborPaving.js');
const {t2w:T,w2t:L}=CO, Y=V.STREET_Y, P=V.PLAZA_EXT;
function close(a,b,e=.00005) {
  assert.ok(Number.isFinite(a) && Number.isFinite(b) && Math.abs(a-b)<e, a+' vs '+b+' tolerance '+e);
}
// Load the CPU mesh builders in isolation. Their modules also boot the full
// browser terrain or import town models, neither of which is needed here.
function section(file,from,to,bindings,result) {
  const src=readFileSync(new URL('../js/island/'+file+'.js',import.meta.url),'utf8');
  const i=src.indexOf(from),j=src.indexOf(to,i+from.length);
  assert.ok(i>=0 && j>i,'missing '+file+' section '+from);
  return Function(...Object.keys(bindings), src.slice(i,j).replaceAll('export ','')+'\nreturn '+result)(...Object.values(bindings));
}
const pathDeckY=section('foot','function pathDeckY(','// [perf-plaza]',{},'pathDeckY');
function faces(g,fn) {
  const p=g.attributes.position,n=g.attributes.normal;
  assert.ok(p.count && p.count%3===0);
  for(let i=0;i<p.count;i+=3) {
    const v=[0,1,2].map(k=>{
      const [x,z]=L(p.getX(i+k),p.getZ(i+k));
      return [x,z,p.getY(i+k)];
    });
    const center=[0,1,2].map(k=>(v[0][k]+v[1][k]+v[2][k])/3);
    assert.ok(center.every(Number.isFinite));
    fn(...center,n.getY(i),v);
  }
}
const PV={STREET_Y:Y,VILLAGE_ON:true,SLAB:{lx1:99},BOARDWALK:{lxS:-55},
  bwY:x=>2.75+Math.max(0,-55-x)*.2/121,
  JETTIES:[-150,-98,-46,6,58].map(lx=>({lx,y:2.75})),JETTY:{lz1:59}};
const {COURT_ENTRY, RB2}=await import('../js/island/areas/hillRound.js');
const STREET={x:6,z0:-58,z1:-205,half:7};
const sm=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)};
const gate={lx:14,lz:-114.761,w:9.624};
const H=(x,z)=>3+(-L(x,z)[1]-50)*.11+.07*Math.sin(.4*z)*Math.sin(.1*x);
function street(on) {
  const COLI={COLISEUM_ON:on,MAIN_GATE:gate,mainY:(x,z)=>3+(-z-50)*.11};
  let mesh,deck;
  const build=section('foot','const STREET_GRAVEL =','export function buildStreet(',{
    THREE,PV,STREET,sm,COLI,COURT_ENTRY,RB_ON:on,RBB_ON:true,worldToTown:L,townToWorld:T,G:4,X0:-940,Z0:-820,H,Htri:(x,z)=>L(x,z)[1]>=-54-1e-6?Y-.03:H(x,z)+.01,
    W:(_,g)=>mesh=g,addDeck:d=>deck=d
  },'buildStreetGravel');
  const stats=build({});
  assert.equal(stats.decks,1);
  assert.equal(stats.verts,mesh.attributes.position.count);
  return {mesh,y:(x,z)=>pathDeckY(deck,...T(x,z))};
}
test('Hill Street covers both endpoints and every triangle across its width',()=>{
  for(const on of [true,false]) {
    const {mesh,y}=street(on);
    let area=0;
    faces(mesh,(x,z,h,ny,[a,b,c])=>{
      assert.ok(ny>.25);
      close(y(x,z),h);
      area+=((b[1]-a[1])*(c[0]-a[0])-(b[0]-a[0])*(c[1]-a[1]))*.5;
    });
    const end=on?-197.75:-203.5;
    close(area,(-54-end)*15.8+(on?.1*gate.w:0),.003);
    for(const x of [-1.9,0,6,8,13.9]) {
      close(y(x,-54),Y);
      close(y(x,end),on?19.38:20.1);
      assert.equal(y(x,end-.01),null);
      assert.equal(y(x,-53.99),null);
    }
    assert.equal(y(14,-91),null);
    if(on) for(const dz of [-4,0,4]) close(y(14,gate.lz+dz),3+(-gate.lz-dz-50)*.11+.061);
  }
});
test('Rum Row, Powder and Cutlass grades agree with the village deck and meet Hill Street flush',()=>{
  const villagePaving=section('villageBuild','export function villagePaving(','export function buildVillage(h,',
    {THREE,...V},'villagePaving');
  const {y}=street(true);
  let area=0;
  faces(villagePaving(T,Y),(x,z,h,ny,[a,b,c])=>{
    assert.ok(ny>.95);
    area+=((b[1]-a[1])*(c[0]-a[0])-(b[0]-a[0])*(c[1]-a[1]))*.5;
    if(z>P.lz0) close(h,Y);
    else close(h,V.villageRoadY(x,z),.0035);
  });
  const expected=(P.lx1-P.lx0)*(P.lz1-P.lz0)+V.VILLAGE_ROADS.reduce((sum,r)=>
    sum+(Math.min(r.lx1,V.RUM_HILL_EDGE)-r.lx0)*(r.lz1-r.lz0),0);
  close(area,expected,.008);
  for(let i=0;i<=120;++i) {
    const x=V.RUM_HILL_EDGE,z=-119.2+8.6*i/120;
    close(y(x,z),V.villageRoadY(x,z));
  }
  for(const x of [-121,-116,-111,-74,-70,-61]) close(V.villageRoadY(x,P.lz0),Y);
});
for(const low of [false,true]) test('Harbor plates, tavern curve and open lane mouths, low='+low,()=>{
  const decks=[],parts=[];
  let section;
  const k={detail(id,fn){section=id;fn()},add(g,col,{mat}){parts.push({section,g,mat})}};
  buildHarborPaving({k,T,H,low,CO,PV,BT:{RAMP:{lx0:122,lx1:174,y0:2.6}},addDeck:d=>decks.push(d)});
  const y=(x,z)=>decks.map(d=>pathDeckY(d,...T(x,z))).find(Number.isFinite);
  assert.deepEqual(decks.map(d=>d.id),['kraken_frontage','fork_return_1','fork_1','fork_return_2','fork_2','fork_return_3','fork_3','fork_4','village_quay']);
  assert.equal(parts.length,3);
  let village=0,east=0,area=0;
  for(const {section,g,mat} of parts) faces(g,(x,z,h,ny,v)=>{
    if(mat!==10){
      assert.equal(mat,11);
      assert.ok(Math.abs(ny)<1e-5,'only vertical returns are separate stone');
      return;
    }
    assert.ok(ny>.99);
    if(section==='harbor_east_landing'){
      east++;
      close(h,walkY(x,z));
      const [[a,b],[c,d],[e,f]]=v;
      area+=.5*Math.abs((c-a)*(f-b)-(d-b)*(e-a));
      for(const [u,r,t] of v)close(t,walkY(u,r));
    }else{
      assert.equal(section,'harbor_village_quay');
      village++;
      close(h,y(x,z));
    }
  });
  assert.equal(east,2*COURT.length);
  assert.ok(village>80);
  close(area,34*5+4*26+42*7+23*4+4*4,.001);
  for(let i=0;i<COURT.length;i++){
    const [a,b,c,d]=COURT[i];
    for(const [e,f,g,h] of COURT.slice(i+1))
      assert.ok(e>=b || a>=f || c>=h || g>=d,'shared edge only');
  }
  for(const [x,z] of [[118,-8],[102,-24],[108,-39.1],[118,2.8],[121.9,3.5]])close(courtY(x,z),walkY(x,z));
  for(const [x,z] of [[98,-6],[118,-22],[130,-28],[118.1,-12],[107,4],[121,6],[125,-1]])assert.equal(courtY(x,z),null);
  for(const x of [-146,-145.4,-82.6,-55,-54]) {
    close(y(x,-2),Y); close(y(x,0),PV.bwY(x));
  }
  for(const z of [-22,-20,-10,-6,-3,0]) close(walkY(99,z),Y);
});

test('The first fountain step and west ramp pick up the last Hill Street station',()=>{
  const src=readFileSync(new URL('../js/island/areas/hillRound.js',import.meta.url),'utf8');
  const line=src.split('\n').find(s=>s.includes("id: 'rb_west'"));
  assert.ok(line);
  const code=line.slice(line.indexOf('h.addDeck('),line.indexOf(');')+2);
  let deck;
  Function('h','entry','CZ','WEST_HW','RBB_ON','Y',code)({addDeck:d=>deck=d},COURT_ENTRY,-84,7.9,true,20.1);
  close(deck.x-deck.hl,-442.25);
  close(deck.x+deck.hl,RB2.plaza[0]);
  const {y}=street(true);
  for(const offset of [-deck.hw,0,deck.hw]) close(deck.y,y(STREET.x+offset,-197.75));
  close(deck.y1,20.1);
});
test('Battery trim stays above the paving, with no overlap at the signal ring or lighthouse fork',()=>{
  const data=section('battery','export const BATTERY =','const near =',
    {RAMP:battery.RAMP,rampY:battery.rampY},'{BATTERY,DECK_JOIN,DECK_JOIN_HW,GATE,GUNS,FOOT,RAMP,LANDING,rampY}');
  const build=section('battery','export const BATTERY_PLAZA_LINK','// static art + colliders',
    {BATTERY:data.BATTERY,DECK_JOIN:data.DECK_JOIN,FOOT:data.FOOT,LANDING:data.LANDING,RAMP:data.RAMP,DECK_JOIN_HW:data.DECK_JOIN_HW,GUNS:data.GUNS,THREE,CO,M:()=>new THREE.Matrix4()},'buildBatteryWaymarks');
  const meshes=[];
  function grade(x,z){
    if(x<122)return CO.moleWalkY(x,z,2.75)??(x<100?2.75:2.6);
    return z>=5?21:data.rampY(x);
  }
  build({T,plazaLink:true,walkY:(x,z)=>grade(...L(x,z)),W:(_,g)=>meshes.push(g)});
  assert.equal(meshes.length,4);
  for(const mesh of meshes)faces(mesh,(x,z,h,ny,v)=>{
    for(const [u] of v)assert.ok(u>=122,'no bronze lines on the dock or landing');
  });
  let guides=0;
  faces(meshes[1],(x,z,h,ny,v)=>{
    assert.ok(ny>.9);
    close(h,grade(x,z)+.038,.0001);
    const radius=(x,z)=>Math.hypot(x-160,z-42);
    for(const [u,vz] of v)assert.ok(radius(u,vz)<=8.651 && radius(u,vz)>=7.349);
    guides++;
  });
  assert.equal(guides,64);
});
test('Compass Court courses retain staggered joints and varying stone tones',()=>{
  const pavers=section('compassCourt','const faces=','// A shared lap joint',{},'pavers');
  for(const low of [true,false]){
    const rows=new Map();
    pavers({top(a,b,z0,z1,y,c){
      assert.ok(a>=-438 && b<=-403 && z0>=-96 && z1<=-72);
      if(!rows.has(z0))rows.set(z0,new Set());
      rows.get(z0).add(c);
    }},-438,-403,-96,-72,low?12:19,low?3.5:2.5,.007);
    assert.equal(rows.size,low?12:19);
    for(const tones of rows.values())assert.ok(tones.size>=3);
  }
});
