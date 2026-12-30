import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {order, PITCH, stopAngle, displayedKeys} from '../js/casino/slotCabinet.js';
import {names, iconUrl, finishes, finishFor, neighbor} from '../js/casino/slotMarks.js';
import {SLOT_SYMBOLS,SLOT_PAYS,SLOT_PAIR,MIN_BET,slotsMult} from '../js/casino/engine.js';
import {cabinetPose,stationPoint} from '../js/island/table3d.js';
import {CASINO_TABLES,CASINO_WING_TABLES} from '../js/island/casinoData.js';
import {CLUB_SLOTS,RISE,slotFace} from '../js/island/casinoClub.js';

test('all original receipt keys map exactly to drum angles and themed marks',()=>{
  assert.deepEqual(new Set(order),new Set(SLOT_SYMBOLS));
  assert.equal(names.seven,'Skull');
  assert.equal(names.chest,'Ship');
  assert.equal(names.skull,'Emerald');
  assert.equal(new Set(SLOT_SYMBOLS.map(iconUrl)).size,7);
  for(const k of SLOT_SYMBOLS){
    assert.equal(displayedKeys([{rotation:{x:stopAngle(k)}}])[0],k);
    assert.equal(displayedKeys([{rotation:{x:stopAngle(k)+14*PITCH}}])[0],k);
  }
});
test('all 10 cabinets stay at the existing station feet, raised club floor, and face their interaction',()=>{
  const all=[...CASINO_TABLES,...CASINO_WING_TABLES,...CLUB_SLOTS].filter(x=>x.game==='slots');
  assert.equal(all.length,10);
  for(const station of all){
    const raised=CLUB_SLOTS.includes(station)?RISE:0;
    const pose=cabinetPose({id:station.id,station,p:['slots',0,0,0,raised]});
    assert.deepEqual([pose.x,pose.z],stationPoint(station));
    assert.equal(pose.y,raised);
    const [x,z]=stationPoint({at:station.e});
    const d=Math.hypot(x-pose.x,z-pose.z);
    assert.ok(d>=1.2);
    assert.ok(Math.abs((x-pose.x)/d-Math.sin(pose.yaw))<1e-9);
    assert.ok(Math.abs((z-pose.z)/d-Math.cos(pose.yaw))<1e-9);
  }
});
test('3D slot visuals are still reached solely through the existing client with an explicit control',()=>{
  const source=readFileSync(new URL('../js/casino/ui.js',import.meta.url),'utf8');
  assert.match(source,/const res = await call\('slots', \{ bet, choice: null \}\)/);
  assert.match(source,/if \(S.busy \|\| ov.classList.contains\('wait3d'\)/);
  assert.doesNotMatch(source,/onTap:\s*slSpin/);
});

test('every bank has distinct cabinet names, non-winning idle lines and matching prompts',()=>{
  const all=[...CASINO_TABLES,...CASINO_WING_TABLES,...CLUB_SLOTS].filter(t=>t.game==='slots');
  assert.deepEqual(CLUB_SLOTS.map(q=>slotFace(q.id)),['CORAL','PEARL','EMERALD']);
  for(const line of [all.slice(1,4),all.slice(4,7),CLUB_SLOTS]){
    assert.equal(new Set(line.map(q=>slotFace(q.id))).size,3);
  }
  const gallery=['house_slot_0',...CLUB_SLOTS.map(q=>q.id),'house_slot_1'];
  assert.equal(new Set(gallery.map(slotFace)).size,5);
  assert.equal(new Set(gallery.map(q=>finishFor(q).idle.join('/'))).size,5);
  for(const {id,title,label} of all){
    assert.equal(title,slotFace(id)+' TREASURE SLOTS');
    assert.equal(label,'E · '+title);
    assert.equal(finishFor(id),finishes[slotFace(id)]);
    const {idle}=finishFor(id);
    assert.equal(new Set(idle).size,3);
    assert.deepEqual(displayedKeys(idle.map(k=>({rotation:{x:stopAngle(k)}}))),idle);
  }
});
test('the flat display shows the same upper and lower symbols as the real drums at every stop',()=>{
  for(const k of SLOT_SYMBOLS)for(const d of [-1,1]){
    const adjacent=displayedKeys([{rotation:{x:stopAngle(k)-d*PITCH}}])[0];
    assert.equal(neighbor(k,d),adjacent);
  }
});

// Execute the production show/slView and 3D spin/feed handlers with a tiny
// synthetic DOM and reduced-motion clock. No casino requests or balances.
test('reopened physical cabinets never present previous captain results as the current spin',()=>{
  const ui=readFileSync(new URL('../js/casino/ui.js',import.meta.url),'utf8');
  const tables=readFileSync(new URL('../js/island/table3d.js',import.meta.url),'utf8');
  const part=(src,start,end)=>{
    const a=src.indexOf(start),b=src.indexOf(end,a);
    assert.ok(a>=0&&b>a,start);return src.slice(a,b);
  };
  const S={game:'slots',lastCabinet:null,lastReels:null,busy:false},fel={innerHTML:'',querySelector:()=>({})};
  const node=()=>({querySelector:()=>({}),removeAttribute(){}});
  const q=(k)=>k==='felt'?fel:node();
  const ov={dataset:{},style:{setProperty(){}},classList:{contains:()=>threeD}};
  let station='casino_slots',threeD=true;
  const render=new Function('S','q','ov','slotNames','slotFace','finishFor','neighbor','slotsMult','SLOT_PAYS','SLOT_PAIR','MIN_BET','lastCasinoStation',`
    const slotIcon=k=>k,slSpin=()=>{},funds=()=>100,bets=()=>{};
    const clearEffects=()=>{},stopBlackjackTimer=()=>{},err=()=>{},paintGold=()=>{};
    const GAME_ICON={slots:''},TITLES={slots:'TREASURE SLOTS'},RULES={slots:''};
    ${part(ui,'  function slView(','  async function slSpin(')}
    const VIEWS={slots:()=>slView()};
    ${part(ui,'  function show(game)','  // [v667] resolves')}
    return {show,slView};
  `)(S,q,ov,names,slotFace,finishFor,neighbor,slotsMult,SLOT_PAYS,SLOT_PAIR,MIN_BET,()=>station);
  const TMap=new Map();
  const physical=new Function('TABLES','order','stopAngle','PITCH','displayedKeys',`
    const performance={now:()=>1000},globalThis={matchMedia:()=>({matches:true})};
    const setTimeout=fn=>fn(),settledIn=()=>0,reelEase=()=>1;
    const FEED={since:0,mine:new Map(),skew:0};
    ${part(tables,'function buildSlots(T)','// Guests use').replaceAll('export ','')}
    ${part(tables,'export function playOn(','// ---------- the bystander feed').replaceAll('export ','')}
    ${part(tables,'export function applyFeed(','// ---------- the table view').replaceAll('export ','')}
    return {buildSlots,playOn,applyFeed};
  `)(TMap,order,stopAngle,PITCH,displayedKeys);
  for(const id of ['casino_slots','casino_slots_2']){
    const reels=finishFor(id).idle.map(k=>({rotation:{x:stopAngle(k)},updateMatrix(){}}));
    const T={group:{userData:{treasure:{reels,lever:{rotation:{x:0},updateMatrix(){}}}}},say(){}};
    physical.buildSlots(T);TMap.set(id,T);
  }
  const neutral=()=>assert.match(fel.innerHTML,/The centre row is the only payline\./);
  const own=()=>assert.match(fel.innerHTML,/Centre line: Crown · Crown · Crown · 10× return/);
  const A='casino_slots',B='casino_slots_2',crowns=['crown','crown','crown'];
  const result=()=>{physical.playOn(station,'slots',{reels:crowns,outcome:'win'});S.lastReels=crowns;render.slView(crowns);own();};
  // First personal result, then a spectator feed while that cabinet is closed.
  render.show('slots');result();
  const spectator=['seven','chest','anchor'];
  assert.equal(physical.applyFeed([{table:A,game:'slots',at:10000,detail:{reels:spectator},outcome:'loss',n:'Guest'}],10000),1);
  assert.deepEqual(TMap.get(A).reelSyms(),spectator);
  render.show('slots');neutral();
  assert.deepEqual(TMap.get(A).reelSyms(),spectator,'opening leaves the physical cabinet unchanged');
  assert.doesNotMatch(fel.innerHTML,/Centre line:|cas-reel win/);
  // Same receipt stays visible when freshly delivered; A -> B -> A is neutral.
  result();
  station=B;render.show('slots');neutral();
  station=A;render.show('slots');neutral();
  assert.deepEqual(TMap.get(A).reelSyms(),crowns);
  result();
  threeD=false;render.show('slots');own(); // flat-only repeat retains its own result
  assert.match(ui,/classList.add\('wait3d'\)[\s\S]*?show\(game\);/,'real open sets the 3D wait state before show');
});
