import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { register } from 'node:module';

register('./helpers/threeLoader.mjs', import.meta.url);
const THREE = await import('three');
const { createEnemies } = await import('../js/island/moneyMakers/enemies.js');
const { createPillyPatrol, PATROL_SITE } = await import('../js/dock/pillyPatrol.js');
const { makePillyRaider, AI_PILLY_URL } = await import('../js/crewAiPilly.js');
const { RAIDER_RECOVERY, RAIDER_WINDUP } = await import('../js/raiderMotion.js');

function mockCanvas(t) {
  const doc = globalThis.document;
  globalThis.document = { baseURI: 'https://offline.invalid/',
    createElement: () => ({ getContext: () => ({ clearRect() {}, fillRect() {} }) }) };
  t.after(() => { globalThis.document = doc; });
}
function encounter(t, type = 'raider', tag = '', options = {}) {
  const actor = { x:0, y:0, z:1.3, alive:true }, hits = [];
  const pve = createEnemies({ root:new THREE.Group(), ground:()=>0, me:()=>actor,
    hurt:n=>hits.push(n), emitKills:false, ...options });
  const e = pve.spawn(type,0,0,{ pilly:false,tag });
  e.cool = 0;
  pve.tick(1/60);
  t.after(() => pve.clear());
  return { pve, actor, e, hits };
}

test('a cut lands once at contact across frame rates, even with a long frame', t => {
  mockCanvas(t);
  for (const step of [1/144,1/60,1/30,.095,.51]) {
    const { pve, e, hits } = encounter(t);
    assert.equal(hits.length,0);
    let elapsed = 0;
    while (elapsed < .7) {
      pve.tick(step); elapsed += step;
      assert.equal(hits.length, elapsed + 1e-9 < RAIDER_WINDUP ? 0 : 1);
    }
    assert.deepEqual(hits,[e.K.dmg]);
  }
});

test('contact checks current position, life, flinch, cover, Sanctuary and arena floor', t => {
  mockCanvas(t);
  for (const reason of ['backstep','sidestep','high','down','flinch','cover','safe','arena']) {
    let stop = false;
    const { pve, e, actor, hits } = encounter(t, reason==='safe'?'stalker':'gladiator',
      reason==='arena'?'horde':'', { insideSafe:()=>stop && reason==='safe',
        blocked:()=>stop && reason==='cover', hordeFloor:()=>!(stop && reason==='arena') });
    assert.ok(e.swing > RAIDER_RECOVERY);
    pve.tick(.135);
    if (reason==='backstep') actor.z = 3;
    if (reason==='sidestep') actor.z = -1;
    if (reason==='high') actor.y = 4;
    if (reason==='down') actor.alive = false;
    if (reason==='flinch') pve.damage(e,5,'sword');
    stop = true;
    pve.tick(.12); pve.tick(.2);
    assert.deepEqual(hits,[],reason);
  }
});

test('dying during a wind-up cancels the strike and settles before removal', t => {
  mockCanvas(t);
  const { pve, e, hits } = encounter(t);
  pve.tick(.1); pve.damage(e,999,'musket');
  assert.equal(e.swing,0);
  assert.equal(pve.damage(e,1,'musket'),false);
  pve.tick(.6);
  assert.ok(e.o.rotation.x < -1.4 && e.o.position.y > 0);
  assert.equal(pve.alive().length,0);
  pve.tick(1.1);
  assert.equal(pve.list.length,0);
  assert.deepEqual(hits,[]);
});

test('articulated skeleton plants a foot and carries the blade forward at contact', t => {
  mockCanvas(t);
  const { pve, e, actor } = encounter(t);
  const { feet, wrist, knees, torso } = e.o.userData, point = new THREE.Vector3();
  pve.tick(.15);
  assert.ok(wrist.localToWorld(point.set(0,.825,0)).z < 0);
  pve.tick(.09);
  assert.ok(wrist.localToWorld(point.set(0,.825,0)).z > 1.3);
  pve.damage(e,5,'sword'); pve.tick(.04);
  assert.ok(torso.rotation.x < 0);
  actor.z = 11;
  let flex = 0;
  for (let i=0;i<60;i++) {
    pve.tick(1/60);
    flex = Math.max(flex,knees[0].rotation.x);
    const sole = Math.min(...feet.map(ankle => ankle.getWorldPosition(point).y-.04));
    assert.ok(Math.abs(sole)<1e-6, String(sole));
  }
  assert.ok(flex>.6);
});

test('patrol keeps its longer tell, reaches contact during the swing, and can be evaded', t => {
  mockCanvas(t);
  for (const evade of [false,true]) {
    const [hx,hz] = PATROL_SITE.home;
    const actor = { x:hx+42,z:hz,y:0,alive:true }, hits = [];
    let core;
    const patrol = createPillyPatrol({sites:[PATROL_SITE],
      low:true, actor:()=>actor, hurt:n=>hits.push(n), world:{ root:new THREE.Group(),
        ground:()=>0, water:()=>null, blocked:()=>false },
      layout:{ footToHarbor:(x,z)=>[x,z],harborToFoot:(x,z)=>[x,z] },
      enemies:ctx=>{
        core=createEnemies(ctx);
        const spawn=core.spawn;
        core.spawn=(k,x,z,options)=>spawn(k,x,z,{...options,pilly:false});
        return core;
      }
    });
    patrol.tick(.04,true);
    const e = core.list[0];
    Object.assign(e,{ x:hx,z:hz,cool:0 });
    Object.assign(actor,{ x:hx,z:hz+1.3 });
    patrol.hearShot(hx,hz);
    patrol.tick(.04,true);
    assert.equal(e.wind,.48);
    for (let i=0;i<11;i++) patrol.tick(.04,true);
    assert.deepEqual(hits,[]);
    if (evade) actor.z = hz - 1.3;
    patrol.tick(.05,true);
    assert.ok(e.swing>0 && e.swing<=RAIDER_RECOVERY);
    assert.deepEqual(hits,evade ? [] : [e.K.dmg]);
    patrol.clear();
  }
});

test('real Pilly blade stays in hand on the rig and both static tiers, with zero pose drift', async t => {
  mockCanvas(t);
  const originalFetch = globalThis.fetch, progress = globalThis.ProgressEvent;
  t.after(()=>{ globalThis.fetch=originalFetch; globalThis.ProgressEvent=progress; });
  const bytes = await readFile(new URL('../'+AI_PILLY_URL, import.meta.url));
  globalThis.fetch = async req=>{
    assert.equal(req.url||String(req),document.baseURI+AI_PILLY_URL);
    return new Response(bytes);
  };
  globalThis.ProgressEvent ??= class extends Event { constructor(n,p){super(n);Object.assign(this,p);} };
  for (const low of [false,true]) for (const horde of [false,true]) {
    const a = await makePillyRaider({ low,horde });
    const v = new THREE.Vector3();
    const sample = (swing, hitT=0) => {
      a.update({ swing, dt:0, hitT, t:0 });
      const pos = a.sword.localToWorld(v.set(0,.075,0));
      assert.ok(pos.distanceTo(a.socket.position)<1e-6);
      return a.sword.localToWorld(v.set(0,.936,0)).clone();
    };
    assert.equal(!!a.hordeRadius,horde);
    assert.equal(a.hitRadius,.86,'shared forgiving land Pilly hit radius');
    const body=a.root.getObjectByName(low?'pilly-raider-lite':'pilly-raider-rig');
    for(let step=0;step<20;step++)a.update({dt:1/60,t:step/60});
    a.root.updateMatrixWorld(true);
    const bodyBox=new THREE.Box3().setFromObject(body,true);
    const extent=bodyBox.getSize(new THREE.Vector3());
    assert.ok(Math.max(Math.abs(bodyBox.min.x),Math.abs(bodyBox.max.x),Math.abs(bodyBox.min.z),Math.abs(bodyBox.max.z))<a.hitRadius,'hitbox covers the posed native body including arms');

    assert.ok(a.tris <= (low?3500:9000));
    const idle=sample(0);
    assert.ok(sample(.30).z<-.5);
    const contact=sample(RAIDER_RECOVERY);
    assert.ok(contact.z>1.15 && Math.abs(contact.x)<.28);
    assert.ok(sample(0,.14).distanceTo(idle)>.1);
    for(let i=0;i<80;i++) sample(i%2 ? .3 : .21);
    assert.ok(sample(0).distanceTo(idle)<1e-6);
    a.dispose();
  }
  // Exercise the asynchronous substitution, too. A KO during the pending
  // import must not resurrect a new body or re-enable the old swing.
  const pve = createEnemies({ root:new THREE.Group(), low:true, ground:()=>0, me:()=>null, emitKills:false });
  const live = pve.spawn('gladiator',0,0,{tag:'horde'});
  const fallback = live.o.userData.hips;
  const ko = pve.spawn('raider',3,0);
  pve.damage(ko,999,'sword');
  for (let i=0; i<100 && live.pilly?.pending; i++) await new Promise(resolve=>setTimeout(resolve,10));
  pve.tick(1/60);
  assert.equal(fallback.parent,null);
  assert.equal(live.pilly.root.parent,live.o);
  assert.equal(ko.o.userData.pilly,undefined);
  assert.ok(ko.o.userData.hips);
  pve.clear();
});
