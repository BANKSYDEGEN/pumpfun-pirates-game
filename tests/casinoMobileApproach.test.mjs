import test from 'node:test';
import { register } from 'node:module';
import assert from 'node:assert/strict';
import * as THREE from '../vendor/three-0.165.0/build/three.module.min.js';
import { setTimeout as sleep } from 'node:timers/promises';
register('./helpers/threeLoader.mjs',import.meta.url);
const {casinoFootInside,setCasinoFootProbe,lazyCasinoState,lazyCasinoTables,ensureCasinoTables}=await import('../js/island/casinoLazy.js');
const {t2w}=await import('../js/island/coast.js');
const {CASINO_HALL:H,CASINO_WING:W,CASINO_Y:Y}=await import('../js/island/casinoData.js');

test('actual foot position gates low-tier casino jobs; explicit ensure drains exactly once',async t=>{
  let feet;
  setCasinoFootProbe(()=>feet);
  t.after(()=>setCasinoFootProbe(null));
  assert.equal(casinoFootInside(),false);
  feet=[...t2w(H.arch.lx-0.2,H.lz),Y]; assert.equal(casinoFootInside(),false);
  feet=[...t2w(H.arch.lx+1,H.lz),Y]; assert.equal(casinoFootInside(),true);
  feet=[...t2w((H.inner.lx1+W.inner.lx0)/2,H.lz),Y]; assert.equal(casinoFootInside(),true);
  feet=[...t2w(W.inner.lx0+3,H.lz),Y]; assert.equal(casinoFootInside(),true);

  feet=[...t2w(H.arch.lx+2,H.lz),Y+H.ceil]; assert.equal(casinoFootInside(),false,'roof cannot trigger interior jobs');
  feet=[...t2w(H.arch.lx+2,H.lz),Y+.48]; assert.equal(casinoFootInside(),true,'small threshold steps count');
  const queue=[];
  const raf=globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame=fn=>queue.push(fn);
  t.after(()=>{globalThis.requestAnimationFrame=raf;});
  const hall=new THREE.Group(),S=lazyCasinoTables({low:true},hall);
  const hook=hall.getObjectByName('casino_lazy_hook'),[x,z]=t2w(H.arch.lx+2,H.lz),camera={position:new THREE.Vector3(x,3,z)};
  let made=0;
  const mods={W:{liveWheelJobs:()=>[()=>made++],liveTables:()=>[],setLiveTablesVisible(){}},
    T:{tables3dJobs:()=>Array.from({length:5},()=>()=>made++),tables3d:()=>[],setTables3dVisible(){}}};
  S.mods=mods;S.modsP=Promise.resolve(mods);
  feet=[...t2w(H.arch.lx-25,H.lz),Y];
  await sleep(260);hook.onBeforeRender(null,null,camera);
  assert.equal(lazyCasinoState().inside,false);assert.equal(queue.length,0);assert.equal(made,0);
  feet=[...t2w(H.arch.lx+2,H.lz),Y];
  await sleep(260);hook.onBeforeRender(null,null,camera);await Promise.resolve();
  assert.equal(queue.length,1);assert.equal(lazyCasinoState().queued,6);
  assert.equal(await ensureCasinoTables(),true);assert.equal(made,6);assert.equal(queue.length,1,'no extra scheduled callbacks during explicit drain');
  queue.shift()();await sleep(15);
  assert.equal(made,6);assert.equal(queue.length,0);assert.equal(lazyCasinoState().builtCount,6);
});


test('mobile approach preloads decor and explicit play waits for the first roulette assets', async t => {
  const [x,z]=t2w(H.arch.lx,H.lz), camera={position:new THREE.Vector3(x,3,z)};
  let feet, resolveDecor, made=0, loads=0, warms=0;
  setCasinoFootProbe(()=>feet);
  t.after(()=>setCasinoFootProbe(null));
  const ready=new Promise(resolve=>resolveDecor=resolve);
  const hall=new THREE.Group(), K={low:true,warmDecor:()=>{warms++;}};
  const S=lazyCasinoTables(K,hall,()=>{if (!K.decorReady) {loads++;K.decorReady=ready;} return K.decorReady;});
  const hook=hall.getObjectByName('casino_lazy_hook');
  const mods={W:{liveWheelJobs:()=>{assert.ok(K.kit?.felts);return [()=>made++];},liveTables:()=>[],setLiveTablesVisible(){}},
    T:{tables3dJobs:()=>[],tables3d:()=>[],setTables3dVisible(){}}};
  S.mods=mods;S.modsP=Promise.resolve(mods);
  feet=[...t2w(H.arch.lx-15,H.lz),Y]; await sleep(260);hook.onBeforeRender(null,null,camera);assert.equal(loads,0);assert.equal(warms,1);
  feet=[...t2w(H.arch.lx-3,H.lz),Y]; await sleep(260);hook.onBeforeRender(null,null,camera);assert.equal(warms,1);assert.equal(loads,1);
  assert.equal(S.inside,false);assert.equal(S.approaching,true);assert.equal(K.allowLiveTables(),false);assert.equal(made,0);
  const play=ensureCasinoTables();await sleep(5);assert.equal(made,0);
  K.kit={felts:{roulette:{}}};resolveDecor();
  assert.equal(await play,true);assert.equal(made,1);assert.equal(loads,1);
});
