import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const worker = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
const base = 'https://game.test/pirates/';
const urlOf = req => req.url || new URL(req, base).href;
const flush = () => new Promise(r => setImmediate(r));
function harness(search = '') {
  const hooks = {}, network = [], saved = new Map(), removed = [];
  const self = {
    location: new URL(base + 'sw.js' + search), navigator: {},
    addEventListener(type, cb) { hooks[type] = cb; },
    clients: { async claim() {} }, skipWaiting() {}
  };
  function makeCache() {
    const entries = new Map(), reads = [];
    return {
      entries, reads,
      async match(req, options) {
        const url = urlOf(req);
        reads.push(url);
        if (!options?.ignoreSearch) return entries.get(url)?.clone();
        const withoutSearch = s => { const u = new URL(s); u.search = ''; return u.href; };
        const hit = [...entries].find(([key]) => withoutSearch(key) === withoutSearch(url));
        return hit?.[1].clone();
      },
      async put(req, res) { entries.set(urlOf(req), res); },
      async keys() { return [...entries.keys()].map(url => ({url})); },
      async add(req) { return this.put(req, await ctx.fetch(req)); }
    };
  }
  const caches = {
    async open(name) {
      if (!saved.has(name)) saved.set(name, makeCache());
      return saved.get(name);
    },
    async keys() { return [...saved.keys()]; },
    async match(req, options) {
      for (const c of saved.values()) { const hit = await c.match(req, options); if (hit) return hit; }
    },
    async delete(k) { removed.push(k); return saved.delete(k); }
  };
  const ctx = vm.createContext({
    URL, Response, self, caches,
    async fetch(req) {
      network.push(urlOf(req));
      return new Response('fresh ' + urlOf(req));
    }
  });
  vm.runInContext(worker, ctx);
  function request(path, override = {}) {
    const work = [];
    let reply;
    hooks.fetch({
      request:{ url:urlOf(path), method:'GET', headers:{has:()=>false}, ...override },
      waitUntil(p) { work.push(p); },
      respondWith(p) { reply = p; }
    });
    return { reply, done: Promise.all(work) };
  }
  async function lifecycle(type) {
    let promise;
    hooks[type]({ waitUntil(p) { promise = p; } });
    await promise;
  }
  return { caches, ctx, network, request, removed, lifecycle,
    release:() => caches.open(vm.runInContext('VERSION', ctx)) };
}

test('overlapping title and dock requests use one transfer per GLB, texture or module', async () => {
  const h = harness();
  const files = ['assets/island/town_kit.glb', 'assets/island/nature_kit_low.glb',
    'assets/island/tex/lib_lo.ktx2', 'js/dock/world.js', 'js/dock/world.js?v=2'];
  const store = await h.release();
  let unlock;
  const gate = new Promise(resolve => { unlock = resolve; });
  const write = store.put.bind(store);
  store.put = async (...args) => { await gate; await write(...args); };
  const preloads = files.map(path => h.request(path));
  // The first reader sees its response even if Cache.put is still pending.
  for (const req of preloads) assert.equal((await req.reply).status,200);
  const readers = files.map(path => h.request(path));
  await flush();
  assert.equal(h.network.length, files.length);
  unlock();
  for (const pair of [preloads, readers]) {
    for (const [i,req] of pair.entries()) {
      await req.done;
      assert.equal(await (await req.reply).text(), 'fresh ' + urlOf(files[i]));
    }
  }
  assert.equal(h.network.length, files.length);
  assert.equal(vm.runInContext('filling.size', h.ctx), 0);
});

test('quota failure releases the barrier; an arriving player can retry, refresh and stream ranges', async () => {
  const h = harness();
  const c = await h.release(), put = c.put.bind(c);
  c.put = async (...args) => { c.put = put; throw Error('quota'); };
  const path = 'assets/island/town_kit.glb';
  const a = h.request(path), b = h.request(path);
  await Promise.all([a.done,b.done]);
  assert.equal(h.network.length,2);
  assert.equal(await (await b.reply).text(),'fresh ' + urlOf(path));
  await h.request(path).done;
  assert.equal(h.network.length,2);
  await h.request(path+'?nocache=1').reply;
  await h.request(path,{headers:{has:k=>k==='range'}}).reply;
  assert.equal(h.network.length,4);
});

test('updates migrate resident art only, prefer latest cache and refresh all app code', async () => {
  const h = harness('?m=1');
  const first = await h.caches.open('pfp-v1'), last = await h.caches.open('pfp-v2');
  const kit = './assets/island/town_kit_low.glb', hi = './assets/island/town_kit.glb';
  await first.put(kit,new Response('old'));
  await last.put(kit,new Response('newer'));
  await last.put(hi,new Response('ignored on phone'));
  await last.put('./js/main.js',new Response('old app'));
  await h.caches.open('not-our-game');
  await h.lifecycle('install');
  const current = await h.release();
  const art = c => c.reads.filter(url => url.includes('/assets/'));
  assert.deepEqual(art(first),[]);
  assert.deepEqual(art(last),[urlOf(kit)]);
  assert.deepEqual(art(current),[urlOf(kit)]);
  assert.equal(await (await current.match(kit)).text(),'newer');
  assert.equal(await current.match(hi),undefined);
  assert.equal(await (await current.match('./js/main.js')).text(),'fresh ' + urlOf('./js/main.js'));
  await h.lifecycle('activate');
  assert.deepEqual(h.removed,['pfp-v1','pfp-v2']);
});

test('storage key enumeration failure can still copy existing offline assets',async()=>{
  const h=harness(), previous=await h.caches.open('pfp-v1');
  const file='./assets/island/town_kit.glb';
  await previous.put(file,new Response('resident'));
  previous.keys=async()=>{throw Error('unavailable');};
  await h.lifecycle('install');
  assert.equal(await (await (await h.release()).match(file)).text(), 'resident');
});

test('legacy plaza and street GLBs are fetched only on request, even with offline prefill enabled', async () => {
  const h = harness('?lp=0');
  await h.lifecycle('activate');
  await flush();
  assert.ok(h.network.includes(urlOf('assets/island/town_kit.glb')));
  assert.ok(!h.network.some(u=>/\/(plaza_shops|hill_street)(_low)?\.glb$/.test(u)));
  const path='assets/island/plaza_shops.glb';
  await h.request(path).done;
  await h.request(path).done;
  assert.equal(h.network.filter(u=>u===urlOf(path)).length,1);
});


test('the installed offline shell is a navigation fallback, never a missing module/model/image response', async () => {
  const h = harness(), c = await h.release();
  await c.put('./index.html', new Response('offline shell', {headers:{'content-type':'text/html'}}));
  await c.put('./island.html', new Response('cached island', {headers:{'content-type':'text/html'}}));
  await c.put('./assets/island/resident.glb', new Response('cached mesh', {headers:{'content-type':'model/gltf-binary'}}));
  h.ctx.fetch = async () => { throw Error('offline'); };
  const cachedPage = await h.request('island.html?quality=low', {mode:'navigate'}).reply;
  assert.equal(await cachedPage.text(), 'cached island');
  const fallback = await h.request('new-page.html', {mode:'navigate'}).reply;
  assert.equal(await fallback.text(), 'offline shell');
  const resident = await h.request('assets/island/resident.glb?v=2').reply;
  assert.equal(resident.headers.get('content-type'), 'model/gltf-binary');
  assert.equal(await resident.text(), 'cached mesh');
  for (const [path,options] of [
    ['js/missing.js',{}], ['css/missing.css',{}], ['assets/missing.glb',{}],
    ['assets/missing.jpg',{}], ['assets/missing.bin',{headers:{has:k=>k==='range'}}],
    ['js/missing.js?nocache=1',{}],
  ]) {
    const reply = await h.request(path,options).reply;
    assert.equal(reply.type,'error',path);
    assert.equal(reply.status,0,path);
  }
  assert.equal(h.request('assets/first-voyage/empty-watch.mp4').reply, undefined);
});

test('offline with inaccessible caches fails cleanly and online 404 remains a 404', async () => {
  const h = harness();
  h.caches.match = async () => { throw Error('storage unavailable'); };
  h.ctx.fetch = async () => { throw Error('offline'); };
  assert.equal((await h.request('lost.html',{mode:'navigate'}).reply).type,'error');
  assert.equal((await h.request('assets/unloaded.glb').reply).type,'error');
  h.ctx.fetch = async () => new Response('not found',{status:404});
  const r=await h.request('assets/unloaded.glb').reply;
  assert.equal(r.status,404);
  assert.equal(await r.text(),'not found');
});

test('a failed optional dictionary does not block install, but a failed required script still does', async () => {
  const optional = harness(), requested = urlOf('./js/languages/ja.js');
  const ok = optional.ctx.fetch;
  optional.ctx.fetch = req => urlOf(req) === requested ? Promise.resolve(new Response(null,{status:503})) : ok(req);
  await optional.lifecycle('install');
  assert.ok(!optional.network.some(u => u.includes('/js/languages/')));
  assert.equal((await optional.request('./js/languages/ja.js').reply).status,503);
  const core=harness(), coreFetch=core.ctx.fetch;
  core.ctx.fetch=req=>urlOf(req)===urlOf('./js/keybinds.js')?Promise.resolve(new Response(null,{status:503})):coreFetch(req);
  await assert.rejects(core.lifecycle('install'),/shell.*keybinds/);
});

test('used dictionary survives a release change offline and is refreshed on the first online request',async()=>{
  const h=harness(), path='./js/languages/fr.js';
  await (await h.caches.open('pfp-v2')).put(path,new Response('previous dictionary'));
  await h.lifecycle('install');
  await h.lifecycle('activate');
  assert.deepEqual(h.removed,['pfp-v2']);
  assert.equal(await (await h.release()).match(path),undefined);
  const online=h.ctx.fetch;
  h.ctx.fetch=async()=>{throw new TypeError('offline');};
  assert.equal(await (await h.request(path).reply).text(),'previous dictionary');
  h.ctx.fetch=online;
  const fresh=h.request(path);
  assert.equal(await (await fresh.reply).text(),'fresh '+urlOf(path));
  await fresh.done;
  assert.equal(await (await (await h.release()).match(path)).text(),'fresh '+urlOf(path));
});
