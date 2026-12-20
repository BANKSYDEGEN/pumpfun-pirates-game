import test from 'node:test';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

const three = new URL('../vendor/three-0.165.0/build/three.module.min.js', import.meta.url);
registerHooks({ resolve(id, ctx, next) {
  return id === 'three' ? { url: three.href, shortCircuit: true } : next(id, ctx);
}});
const { skullTunnelMove, skullTunnelFloor, skullExitFloor, SKULL_EXIT_ROUTE, SKULL_TUNNEL_LAMPS, skullTunnelInside } =
  await import('../js/island/skullCaveArt.js');
const { vaultBlocked, vaultCameraLimit } = await import('../js/island/skullVault.js');
const floor = (x,z) => skullExitFloor(x,z) ?? skullTunnelFloor(z);

// Advance from the previous feet height so a bad joint cannot teleport the
// walker to a new layer. The tunnel hands collision back to the hall at its lip.
function walk(route) {
  let [px,pz] = route[0], y = floor(px,pz);
  for (const [bx,bz] of route.slice(1)) {
    const ax = px, az = pz, steps = Math.ceil(Math.hypot(bx-ax,bz-az)/.09);
    for (let i=1; i<=steps; i++) {
      const x = ax+(bx-ax)*i/steps, z = az+(bz-az)*i/steps, next = floor(x,z);
      const at = `at (${x.toFixed(2)}, ${z.toFixed(2)})`;
      const blocked = skullTunnelMove(x,y,z,px,pz);
      assert.notEqual(blocked, true, 'wall '+at);
      if (z < -12.46) assert.equal(blocked, false, 'lost tunnel '+at);
      assert.equal(vaultBlocked(x,y,z), false, 'prop '+at);
      assert.ok(Math.abs(next-y) < .05, 'step '+at);
      px=x; pz=z; y=next;
    }
  }
}

const entrance = [[0,5.5],[0,-10.4],[-2.6,-9.6],[-4.1,-11],[-4.1,-17],[-3.7,-21.8]];
const left = [[-7,-24],[-8,-28.4]];
const routes = {
  'both sides of the pillar': [...entrance,...left,[-7,-34],[0,-38.5],[6,-34],
    [6,-28],[5,-24],[1,-22.2],...entrance.toReversed()],
  'side exit': [...entrance,...left,[-11,-28.4],...SKULL_EXIT_ROUTE]
};
for (const [name,path] of Object.entries(routes)) {
  test(name+' from the entrance and back', () => { walk(path); walk(path.toReversed()); });
}

test('the pillar stops a walker approaching its eastern edge', () => {
  assert.equal(skullTunnelMove(2.7, floor(3.5,-28), -28, 3.5, -28), true);
});

test('footings, braziers, hoard and wreck only obstruct the cave layer', () => {
  for (const [x,z] of [[-5.85,1.5],[5.85,1.5],[-5.85,-5.98],[5.85,-5.98],
    [-4,-6],[4,-6],[2.6,-11.8],[4.8,-10],[0,-41]]) {
    assert.equal(vaultBlocked(x,floor(x,z),z), true, `missing prop at ${x},${z}`);
    assert.equal(vaultBlocked(x,10,z), false, `blocked hill at ${x},${z}`);
  }
  assert.equal(vaultBlocked(0,floor(0,-41),-41,false), false);
});

test('the exit ramps and the main gallery seat all lamp stands on walkable ground',()=>{
  for(const [x,z] of SKULL_TUNNEL_LAMPS){
    assert.ok(skullTunnelInside(x,z,.42));
    assert.equal(vaultBlocked(x,floor(x,z),z),true);
    assert.equal(vaultBlocked(x,floor(x,z)+6,z),false);
  }
});
test('camera stays clear of the wreck and respects shorter rock limits',()=>{
  const behind=[0,floor(0,-38)+1.42,-38,0,floor(0,-42)+2,-42];
  const hit=vaultCameraLimit(...behind,1);
  assert.ok(hit>.40&&hit<.55);
  assert.equal(vaultCameraLimit(...behind,.24),.24);
  assert.equal(vaultCameraLimit(...behind,null),null);
});
