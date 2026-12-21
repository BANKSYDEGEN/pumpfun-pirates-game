import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { BUILD_VERSION } from '../js/buildVersion.js';
import { lists } from '../tools/perf/gen_preload.mjs';

const src = path => readFileSync(new URL('../'+path, import.meta.url), 'utf8');
const worker = src('sw.js'), html = src('index.html'), main = src('js/main.js');
const origin = 'https://example.test';

function workerHarness() {
  const handlers = {}, network = [], timers = [], writes = [];
  const cache = {
    match: async req => req.url?.endsWith('miss.js') ? null : { via: 'cache' },
    put: async req => { writes.push(req.url || req); },
    add: async () => {},
  };
  const self = {
    location: new URL(origin + '/sw.js?m=1'), navigator: {},
    addEventListener: (type, handler) => { handlers[type] = handler; },
    skipWaiting() {},
  };
  const ctx = vm.createContext({
    URL, self, caches: { open: async () => cache, keys: async () => [] },
    setTimeout(fn, time) { timers.push(time); fn(); },
    fetch: async (req, opts) => {
      network.push([req.url || req, opts]);
      return { via: 'network', status: 200, ok: true, clone() { return this; } };
    },
  });
  vm.runInContext(worker, ctx);
  async function get(path, options={}) {
    let reply;
    const work = [];
    handlers.fetch({
      request: { method:'GET', url:new URL(path,origin).href, headers:{has:()=>false}, ...options },
      respondWith(p) { reply = p; }, waitUntil(p) { work.push(p); },
    });
    const result = await reply;
    await Promise.all(work);
    return result?.via;
  }
  return { get, network, timers, writes, handlers, ctx };
}

test('a warm boot and harbor graph do not schedule a second download of each module', async () => {
  const { get, network, timers, ctx } = workerHarness();
  const open = ctx.caches.open;
  let opens = 0;
  ctx.caches.open = key => { opens++; return open(key); };
  const { boot, harbor } = lists();
  await Promise.all([...boot, ...harbor, 'css/style.css', 'assets/ships/kit/player_kit.glb'].map(async path => {
    assert.equal(await get(path), 'cache', path);
  }));
  assert.equal(opens, 1);
  assert.equal(network.length, 0);
  assert.equal(timers.length, 0);
});

test('release updates, cache misses, range requests and API bypass remain available', async () => {
  const { get, network, writes } = workerHarness();
  assert.equal(await get('index.html', {mode:'navigate'}), 'network');
  assert.equal(await get('js/main.js?nocache=1'), 'network');
  assert.equal(await get('sw.js'), 'network');
  assert.equal(await get('assets/a.mp3',{ headers:{ has: key => key === 'range' } }), 'network');
  assert.equal(await get('js/miss.js'), 'network');
  assert.equal(await get('https://example.supabase.co/functions/v1/pvp'), undefined);
  assert.equal(await get('rest/v1/profiles'), undefined);
  assert.equal(network.length, 5);
  assert.ok(writes.includes(origin+'/js/miss.js'));
  assert.ok(worker.includes("const VERSION = 'pfp-" + BUILD_VERSION + "'"));
  assert.ok(html.includes('<meta name="pfp-build" content="'+BUILD_VERSION+'">'));
});

test('phone install yields bandwidth to game requests and still fills its release cache', async () => {
  const { handlers, network, ctx, writes } = workerHarness();
  let install;
  handlers.install({waitUntil(p){install=p;}});
  await install;
  assert.equal(network.length, vm.runInContext('SHELL.length',ctx));
  assert.equal(writes.length, network.length);
  assert.ok(network.every(([,opts])=>opts.priority==='low' && opts.cache==='no-cache'));
});

test('entry hints cover real dependency branches only, deduplicate and respect opt-outs', () => {
  const links = [], { harbor } = lists();
  const code = main.slice(main.indexOf('const harborHints'), main.indexOf('let dock = null, dockLoading'));
  const context = vm.createContext({
    URL, location:{search:''}, navigator:{connection:{}}, DOCK_ON:true, dock:null, dockLoading:false,
    document:{ createElement:()=>({}), head:{appendChild:link=>links.push(link)} },
  });
  vm.runInContext(code.replace('import.meta.url', JSON.stringify(origin+'/js/main.js')), context);
  for (const connection of [{saveData:true},{effectiveType:'slow-2g'},{effectiveType:'3g'}]) {
    context.navigator.connection=connection;
    context.warmDockEntry();
  }
  context.navigator.connection={};
  context.location.search='?prefetch=0';
  context.warmDockEntry();
  assert.equal(links.length,0);
  context.location.search='';
  context.warmDockEntry();
  context.warmDockEntry();
  assert.ok(links.length>0 && links.length<=6);
  assert.equal(links.length,new Set(links.map(l=>l.href)).size);
  for(const link of links) {
    assert.equal(link.rel,'modulepreload');
    assert.ok(harbor.includes(new URL(link.href).pathname.slice(1)));
  }
});

test('title GLBs are preloaded once, with the same request mode as the crew loader', () => {
  const paths = [...src('js/crewV4.js').matchAll(/'(assets\/pirates\/pirate_\w+_crew\.glb)'/g)].map(m=>m[1]);
  assert.equal(paths.length,2);
  for (const path of paths) assert.equal(html.split('href="'+path+'" as="fetch" crossorigin').length, 2);
});

test('a cache-open failure uses the network and the next read shares a recovered cache', async () => {
  const { get, network, ctx } = workerHarness();
  const open = ctx.caches.open;
  let tries = 0;
  ctx.caches.open = async key => {
    if (++tries === 1) throw new Error('storage unavailable');
    return open(key);
  };
  assert.equal(await get('js/main.js'), 'network');
  assert.equal(await get('js/dock/world.js'), 'cache');
  assert.equal(await get('js/island/foot.js'), 'cache');
  assert.equal(tries, 2);
  assert.equal(network.length, 1);
});
