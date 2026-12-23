// node --test tests/harborSeaStacks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import './helpers/threeRegister.mjs';
const {createIslands} = await import('../js/props.js');

// Use the game's geometry and collision code. Only canvas painting needs a stub.
function islandsFor(quality) {
  const ctx = {
    fillRect() {}, beginPath() {}, ellipse() {}, fill() {}, stroke() {}, moveTo() {}, lineTo() {},
    createRadialGradient() { return {addColorStop() {}}; }
  };
  const previous = globalThis.document;
  globalThis.document = {createElement: () => ({getContext: () => ctx})};
  try { return createIslands(quality); }
  finally {
    if (previous === undefined) delete globalThis.document;
    else globalThis.document = previous;
  }
}

for (const quality of ['low', 'high']) {
  test('Harbor clears bare stacks and their physics across mode changes, ' + quality, () => {
    const sea = islandsFor(quality);
    // Former fixed placements, then grid cells inside and beyond the sailing boundary.
    const sites = [[-118,488], [-470,150], [-360,-340], [70,-490],
                   [1444,310], [1442,864], [1988,-257], [1882,913], [2404,-262]];
    const pos = {x:1988, z:-257};
    const circle = {x:50, z:30, r:10, h:6};
    const dock = {circles:[circle], bound:circle};
    const harbor = {clearR:1350, island:[dock], land:(x,z) => x === 80 && z === 90};
    for (let round = 0; round < 2; round++) {
      sea.update(0, pos);
      assert.equal(sea.isFree(pos.x, pos.z), false);
      assert.ok(sea.group.children.some(o => !o.getObjectByName('lighthouse')));
      sea.setHarbor(harbor);
      for (const [x,z] of sites) {
        const ship = {x, z, yaw:0, speed:10};
        sea.update(1, ship);
        assert.ok(sea.group.children.every(o => o.getObjectByName('lighthouse')));
        assert.ok(sea.isFree(x,z));
        assert.deepEqual(sea.freeSpot(x,z), [x,z]);
        assert.equal(sea.collide(ship, 1/60), false);
        assert.equal(sea.avoid(ship), null);
        assert.equal(sea.hitBall({x,y:1,z}), false);
      }
      assert.equal(sea.isFree(50,30), false);
      assert.equal(sea.hitBall({x:80, y:1, z:90}), true);
      const lights = sea.lighthousesIn(1450,1550,1300,1450);
      assert.equal(lights.length, 1);
      sea.update(2, lights[0]);
      assert.ok(sea.group.getObjectByName('lighthouse'));
      assert.equal(sea.isFree(lights[0].x, lights[0].z), false);
      sea.setHarbor(null);
    }
  });
}
