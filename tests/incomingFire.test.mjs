import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createIncomingFire, shotBearing, receivedBearing } from '../js/onfoot/combatFeedback.js';

function fixture() {
  const element = () => ({
    style: {}, children: [], setAttribute() {},
    append(el) { this.children.push(el); }
  });
  const doc = { body: element(), createElement: element };
  const fire = createIncomingFire(doc);
  const slots = () => doc.body.children[0]?.children || [];
  const frame = (now, x = 0, z = -1, visible = true) => {
    fire.present({ x, z }, visible, now);
    return slots().filter(el => !el.hidden).map(el => {
      const deg = Number(el.style.transform.slice(7, -4));
      return { angle: (deg + 720) % 360, opacity: +el.style.opacity };
    });
  };
  return { fire, slots, frame };
}

test('a shooter in front, right, behind and left with a -Z camera', () => {
  const { fire, frame } = fixture();
  for (const [x,z] of [[0,-9],[5,0],[0,13],[-4,0]]) fire.hit(shotBearing(x,z), 0);
  assert.deepEqual(frame(0).map(r=>r.angle), [0,90,180,270]);
});

test('camera turns change screen bearing with no target movement or pitch bias', () => {
  const { fire, frame } = fixture();
  fire.hit(shotBearing(1,0), 0);
  assert.equal(frame(0, 0, -1)[0].angle, 90);
  assert.equal(frame(80, .01, -.01)[0].angle, 45);
  assert.equal(frame(130, 1, 0)[0].angle, 0);
  assert.equal(frame(160, 0, 1)[0].angle, 270);
  assert.equal(frame(190, -1, 0)[0].angle, 180);
});

test('stored bearing survives a stance change, legacy sword and invalid data are quiet', () => {
  const src = {x: 18, z: 50}, target = {x: 14, z: 50};
  assert.equal(receivedBearing(0, false, src, target), null);
  assert.equal(receivedBearing(0, true, src, target), 0);
  assert.equal(receivedBearing(undefined, true, src, target), 90);
  assert.equal(receivedBearing(undefined, false, src, target), null);
  assert.equal(receivedBearing(undefined, true, src, src), null);
  const { fire, slots } = fixture();
  for (const bad of [NaN, Infinity, 1.5, -1, 360, '90', null, [], {}]) {
    assert.equal(receivedBearing(bad, true, src, target), null);
    fire.hit(receivedBearing(bad, true, src, target), 10);
  }
  assert.equal(slots().length, 0);
});

test('hits around the angular seam refresh one arc, crossfire expires independently', () => {
  const { fire, slots, frame } = fixture();
  fire.hit(357, 0);
  fire.hit(180, 30);
  assert.equal(frame(710)[0].opacity, .5);
  fire.hit(3, 780);
  assert.equal(slots().length, 2);
  assert.equal(frame(850)[0].opacity, 1);
  assert.deepEqual(frame(1130).map(r=>r.angle), [177]);
  assert.ok(frame(1200)[0].opacity < 1);
  assert.deepEqual(frame(1880), []);
  fire.hit(90, 2000);
  assert.equal(slots().length, 2);
  assert.equal(frame(2000).length, 1);
  assert.equal(frame(2010, 0, 1, false).length, 0);
  assert.equal(frame(2020).length, 0);
});

test('only the four latest sectors survive, and clearing hides all four immediately', () => {
  const { fire, slots, frame } = fixture();
  for (const a of [0,60,120,180,240]) fire.hit(a, a);
  assert.equal(slots().length,4);
  assert.deepEqual(frame(250).map(s=>s.angle),[300,120,60,0]);
  fire.clear();
  assert.ok(slots().every(s=>s.hidden));
  assert.equal(frame(260).length,0);
});

test('real helm damage handler filters hull, protected, friendly, stale and god mode hits', () => {
  const src = readFileSync(new URL('../js/pvp.js',import.meta.url),'utf8');
  const start = src.indexOf('function onGunHit(');
  const end = src.indexOf('\n  // a cannonball near ME', start);
  assert.ok(start > 0 && end > start);
  const arcs = [], pl = {x:0,z:0,alive:true}, peer = {x:7,z:0};
  let friendly = false, protectedShip = false, atWheel = true;
  const ctx = {
    isNetId: () => true, myId:'local1', where:'harbor', HB_PVP_ON:true,
    isSquadMate:()=>friendly, gunBk:new Map(), P:()=>pl, footPeer:()=>peer,
    shipProtectedHarbor:()=>protectedShip, inSafeH:()=>false, me:{}, ADM:{god:false},
    SC:{SHIP_RANGE:100,GUN_HIT_MAX:40,HULL_DMG:[1,6],CAPTAIN_HP:100},
    clamp:(x,a,b)=>Math.min(b,Math.max(a,x)), localDamage(){}, ownerObj(){},
    K:{dock:{ownerAtHelm:()=>atWheel,battle:{incoming:{hit:angle=>arcs.push(angle)}}},popup(){}},
    sfx:{}, THREE:{Vector3:class {}},cap:{hp:100,at:0},receivedBearing
  };
  const onHit = Function(...Object.keys(ctx), 'return '+src.slice(start, end))(...Object.values(ctx));
  const send = (extra={}, sender='other1') => {
    ctx.gunBk.clear();
    onHit({s:'other1',t:'local1',k:'c',d:19,...extra},sender);
  };
  send({k:'h'}); send({d:0}); send({},'other2');
  friendly=true; send(); friendly=false;
  protectedShip=true; send(); protectedShip=false;
  atWheel=false; send(); atWheel=true;
  ctx.ADM.god=true; send(); ctx.ADM.god=false;
  peer.x=200; send(); peer.x=7;
  assert.deepEqual(arcs, []);
  send({bearing:315}); send();
  assert.deepEqual(arcs,[315,90]);
  assert.equal(ctx.cap.hp,62);
});

test('direction expiry and holster explicitly clear merged state rather than keeping a stale world bearing', async () => {
  const {safeMerge}=await import('../js/safe.js');
  const src=readFileSync(new URL('../js/onfoot/battle.js',import.meta.url),'utf8');
  const start=src.indexOf('function netState()');
  const end=src.indexOf('\n  // [Emerly] fight sync',start);
  assert.ok(start>0&&end>start);
  const me={onFoot:true,zone:2,hp:81,life:1,seq:2,kind:2,down:0,team:0};
  const dealt=new Map([['other1',{life:1,n:19,bearing:90,at:1}]]);let time=2;
  const run=()=>Function('crewFight','STANCES_ON','me','SWORD_IDS','MUSKET_IDS','swordId','musketId','dealt','fnet','t','return '+src.slice(start,end)+'()')(null,true,me,['rusty'],['rusty'],'rusty','rusty',dealt,{peers:new Map([['other1',{}]])},time);
  const old=run();assert.deepEqual(old.bdir,{other1:90});assert.deepEqual(old.bh,{other1:[1,19]});
  time=5;const next=run();assert.equal(next.bdir,null);
  assert.deepEqual(next.bh,old.bh);assert.equal(safeMerge({...old},next).bdir,null);
  me.onFoot=false;const leave=run();assert.equal(leave.bdir,null);
  assert.equal(safeMerge({...old},leave).bdir,null);
});
