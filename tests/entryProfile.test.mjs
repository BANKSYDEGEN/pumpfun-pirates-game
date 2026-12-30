import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
import { fakeDom } from './helpers/fakeDom.mjs';

fakeDom();
globalThis.Image = class { set src(value) { queueMicrotask(() => this.onerror?.()); } };
const storage = new Map(), calls = [], signals = [];
const key = 'pfp_pvp_save_v1', wallet = 'pfp_pvp_session_v1', account = 'pfp_acct_v1';
const expires_at = new Date(Date.now()+3600000).toISOString();
globalThis.localStorage = {
  getItem: k => storage.get(k) ?? null, removeItem: k => storage.delete(k),
  setItem: (k,v) => storage.set(k,v)
};
globalThis.dispatchEvent = e => { signals.push(e.type); return true; };
const setSave = (gold,rev) => storage.set(key, JSON.stringify({profiles:{device:{gold,rev,gear:{v6legacy:1}}}}));
const flush = () => new Promise(resolve=>setImmediate(resolve));
let reply;
globalThis.fetch = async (_,opts) => {
  const req = JSON.parse(opts.body);
  calls.push(req);
  const body = await reply(req);
  return {ok:true, status:200, json:async()=>body};
};
const pv = await import('../js/pvpSave.js');
function reset() {
  calls.length = signals.length = 0;
  storage.clear();
  storage.set('pfp_pvp_dk_v1', 'a'.repeat(32));
  setSave(25,1);
  reply = () => ({gold:77,rev:2,owned:{skins:[],gear:[]}});
}

test('one guest request overlaps module startup, applying events and the latest balance only after controller readiness',async()=>{
  reset();
  const controller = Promise.withResolvers();
  const entry = await pv.loadEntryProfile(controller.promise);
  await flush();
  assert.deepEqual(calls.map(r=>r.action),['dev_sync']);
  assert.equal(calls[0].profile.gold,25);
  assert.equal(pv.readDevice().gold,25);
  assert.ok(!signals.includes('pfp-shop-sync'));
  controller.resolve();
  const r = await pv.loadProfile(entry);
  assert.equal(r.profile.gold,77);
  assert.equal(r.profile.rev,2);
  assert.equal(signals.filter(s=>s==='pfp-shop-sync').length,1);
  assert.equal(calls.length,1);
  await pv.loadProfile(entry);
  assert.equal(calls.length,2,'a second entry gets a fresh profile');
});

test('a newer save in another tab invalidates the pending guest result',async()=>{
  reset();
  const controller = Promise.withResolvers();
  const entry = await pv.loadEntryProfile(controller.promise);
  await flush();
  setSave(123,4);
  reply = () => ({gold:130,rev:5});
  controller.resolve();
  const result = await pv.loadProfile(entry);
  assert.equal(result.profile.gold,130);
  assert.deepEqual(calls.map(r=>r.profile.rev),[1,4]);
  assert.equal(signals.filter(s=>s==='pfp-shop-sync').length,1);
});

test('linking a wallet during entry never applies the guest response to it',async()=>{
  reset();
  const controller = Promise.withResolvers();
  const entry = await pv.loadEntryProfile(controller.promise);
  await flush();
  storage.set(wallet,JSON.stringify({wallet:'new',token:'session',expires_at}));
  reply = () => ({profile:{gold:85},rev:7});
  controller.resolve();
  const result = await pv.loadProfile(entry);
  assert.equal(result.wallet,'new');
  assert.equal(result.profile.gold,85);
  assert.deepEqual(calls.map(r=>r.action),['dev_sync','load']);
  assert.equal(signals.filter(s=>s==='pfp-shop-sync').length,1);
});

test('wallet and account entry retain the existing sync path and do not pre-send guest data',async()=>{
  for (const identity of [wallet,account]) {
    reset();
    storage.set(identity,JSON.stringify({wallet:'user',token:'session',expires_at}));
    // A logged-in account loads on a new page after acctLogin confirms/reloads.
    // A stale guest page must not silently adopt that identity.
    if(identity===account)await assert.rejects(pv.loadProfile(null),/Account changed/);
    const fresh = await import('../js/pvpSave.js?entry-fresh='+identity);
    await fresh.ownerReady;
    const ticket = await fresh.loadEntryProfile(Promise.resolve());
    assert.equal(ticket,null);
    assert.deepEqual(calls,[]);
    reply = () => ({profile:{gold:42},rev:3});
    await fresh.loadProfile(ticket);
    assert.deepEqual(calls.map(r=>r.action),[identity===wallet?'load':'acct_sync']);
  }
});

test('an unavailable controller never applies a half-loaded response',async()=>{
  reset();
  const controller = Promise.withResolvers();
  await pv.loadEntryProfile(controller.promise);
  await flush();
  controller.reject(new Error('unavailable'));
  await flush();
  assert.equal(pv.readDevice().gold,25);
  assert.ok(!signals.includes('pfp-shop-sync'));
});
