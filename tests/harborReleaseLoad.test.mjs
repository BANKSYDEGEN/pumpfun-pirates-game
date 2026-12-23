import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const src = name => readFileSync(new URL('../'+name,import.meta.url),'utf8');

test('public title build id matches its service worker and is not hardwired in renderer UI',()=>{
  const meta=src('index.html').match(/<meta name="pfp-build" content="(v\d+)">/)?.[1];
  const cache=src('sw.js').match(/^const VERSION = 'pfp-(v\d+)'/m)?.[1];
  assert.ok(meta);
  assert.equal(meta,cache);
  assert.match(src('js/main.js'),/meta\[name="pfp-build"\]/);
  assert.doesNotMatch(src('js/main.js'),/GRAPHICS <small>v\d+/);
});

test('cache update reuses pinned Three.js files without reusing app code',async()=>{
  const s=src('sw.js');
  const block=s.slice(s.indexOf('    await pool(VENDOR_FILES'),s.indexOf('    const phone = isPhone();',s.indexOf('    await pool(VENDOR_FILES')));
  const oldCacheChecks=[],writes=[],network=[];
  const bundle='./vendor/three-0.165.0/build/three.module.min.js', fresh='./vendor/three-0.165.0/new.js', app='./js/boot.js', verified='./js/verified-shell.js';
  const context={VENDOR_FILES:[bundle,fresh,app,verified],shellPaths:new Set([verified]),POOL:8,
    pool:async (files,_,fn)=>{for(const f of files)await fn(f);},
    oldCaches:[{match:async u=>{oldCacheChecks.push(u);return u===bundle?{pinned:true}:null;}}],
    c:{put:async (u,v)=>writes.push([u,v]),add:async u=>network.push(u)},
  };
  await vm.runInNewContext('(async()=>{'+block+'})()',context);
  assert.deepEqual(oldCacheChecks,[bundle,fresh]);
  assert.deepEqual(writes,[[bundle,{pinned:true}]]);
  assert.deepEqual(network,[fresh,app]); // verified shell overlap is never fetched or overwritten again
});

test('Ultra keeps SMAA and the same grade without multisampling or a second grade pass',()=>{
  const main=src('js/main.js');
  assert.match(main,/composer\.addPass\(new SMAAPass\(/);
  assert.match(main,/uGrade: \{ value: ULTRA \}/);
  assert.match(main,/if \(uGrade\).*clamp\(c\.rgb,0\.0,1\.0\)/);
  assert.equal((main.match(/0\.299,0\.587,0\.114/g)||[]).length,1);
  assert.match(src('js/graphicsBudget.js'),/ultra \? 0 : 2/);
});
