// node --test tests/stormhuntBoard.test.mjs — engine colliders + read-only screen binding.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
const root = new URL('..', import.meta.url);
const run = qs => JSON.parse(execFileSync(process.execPath, ['--import', './reg.mjs', 'board_check.mjs'], {
  cwd: new URL('tools/roundabout_blender/node/', root), env: { ...process.env, QS: qs }, encoding: 'utf8'
}).trim().split('\n').pop());
const on = run('?coast=1');
test('the single Ship Shop wall board is reachable with the real player radius; backing stays solid', () => {
  assert.equal(on.length,1);
  for (const b of on) {
    assert.equal(b.pathHits, 0, b.id + ' approach blocked');
    assert.equal(b.promptHit, false, b.id + ' prompt blocked');
    assert.equal(b.backingSolid, true, b.id + ' backing no longer solid');
    assert.ok(Math.abs(Math.hypot(b.approach.lx - b.anchor.lx, b.approach.lz - b.anchor.lz) - 2.6) < .001);
    assert.equal(b.prompt.kind, b.id);
  }
});
test('wall mount covers the side span without blocking the walk-up or extending beyond the pilasters', () => {
  assert.equal(on[0].anchor.wall,true);
  assert.equal(on[0].anchor.lx,14.82);
  assert.equal(on[0].anchor.lz,-36);
  const foot=readFileSync(new URL('js/island/foot.js',root),'utf8');
  const metres=+(/PLAZA_BOARD = \{ w:([\d.]+)/.exec(foot)?.[1]||0);
  assert.ok(metres>10.5&&metres+.20<11.04);
});
test('coliseum=0 keeps the surviving board at the original quay anchor and a clear prompt', () => {
  const off=run('?coast=1&coliseum=0');
  assert.equal(off.length,1);
  assert.equal(off[0].anchor.lx,22);assert.equal(off[0].anchor.lz,-12);
  assert.equal(off[0].anchor.yaw,0);assert.equal(off[0].approach.lz,-9.4);
  assert.equal(off[0].promptHit,false);
});
test('frame, live screen and collision use shared yaw (no stale hard-coded transform)', () => {
  const foot = readFileSync(new URL('js/island/foot.js', root), 'utf8');
  const plaza = readFileSync(new URL('js/dock/plaza.js', root), 'utf8');
  const coli = readFileSync(new URL('js/island/coliseum.js', root), 'utf8');
  assert.match(foot, /at\(P\.arena\.lx,P\.arena\.lz,P\.arena\.yaw/);
  assert.match(foot, /addBox\(x,z,PLAZA_BOARD\.w\+\.2,\.34,CO\.t2wYaw\(P\.arena\.yaw\)\)/);
  assert.match(plaza, /yaw=CO\.t2wYaw\(q\.yaw\)/);
  assert.match(coli, /BOARD_POIS = CO\.PLAZA_POIS\.filter/);
  assert.doesNotMatch(plaza, /q\.lz === -36/);
});
test('Storm Hunt screen and full panel retain the read-only all-time leaderboard path', () => {
  const plaza = readFileSync(new URL('js/dock/plaza.js', root), 'utf8');
  assert.match(plaza, /leaderboard\.getTop\(n,'all'\)/);
  assert.match(plaza, /boardRead\(b\.id,10\)/);
  assert.match(plaza, /boardRead\(id,50\)/);
  assert.doesNotMatch(plaza, /leaderboard\.submit|method:\s*['"](?:POST|DELETE|PATCH)/);
});
