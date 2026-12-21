import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { fakeDom } from './helpers/fakeDom.mjs';

fakeDom();
for (const tier of ['lo', 'hi']) {
  test('entry loads only the selected weapons and reuses decoded '+tier+' models', async t => {
    const {loadWeaponModels, swordGeo, musketGeo, weaponEmpty} = await import('../js/onfoot/swords.js?stream='+tier);
    const requests = [];
    t.mock.method(GLTFLoader.prototype, 'loadAsync', async function(path) {
      const url = new URL(path);
      requests.push(url.pathname.split('/').pop());
      const buffer = await readFile(url);
      return this.parseAsync(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength), '');
    });
    const low = tier === 'lo';
    const held = musketGeo('rusty'), placeholder = held.attributes.position;
    const kit = {sword:'rusty',musket:'rusty'};
    await Promise.all([loadWeaponModels(low,kit), loadWeaponModels(low,kit)]);
    assert.deepEqual(requests.sort(), ['weapon_musket_rusty_'+tier+'.glb','weapon_sword_rusty_'+tier+'.glb']);
    assert.equal(held, musketGeo('rusty'));
    assert.notEqual(held.attributes.position, placeholder);
    assert.ok(weaponEmpty('musket','rusty','muzzle'));
    assert.ok(weaponEmpty('sword','rusty','tip'));
    await loadWeaponModels(low,{sword:'none',musket:'unknown'});
    assert.equal(requests.length,2);
    const peer = swordGeo('cutlass'), shape = peer.attributes.position;
    assert.equal(requests.length,3);
    await loadWeaponModels(low, {sword:'cutlass'});
    assert.equal(peer,swordGeo('cutlass'));
    assert.notEqual(peer.attributes.position,shape);
    assert.ok(weaponEmpty('sword','cutlass','tip'));
    await loadWeaponModels(low);
    assert.equal(requests.length,12);
    assert.equal(new Set(requests).size,12);
    assert.ok(requests.every(file=>file.endsWith('_'+tier+'.glb')));
  });
}
