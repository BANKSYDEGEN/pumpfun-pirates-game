// [ground-lowres] terrain under streets / floors is cut on every quality; hill-shop doors stay at grade.
import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const root = new URL('..', import.meta.url).pathname;
const src = (f) => readFileSync(root + f, 'utf8');

describe('paveCover / urban terrain cut', () => {
  it('keeps the village on by default', () => {
    assert.match(src('js/island/village.js'), /export const VILLAGE_DEFAULT = true/);
  });

  it('hooks paveCover into the height fill and keeps urban chunks on a 4 m LOD', () => {
    const foot = src('js/island/foot.js');
    assert.match(foot, /import \{ paveCover, PAVE_TOWN_BB \} from '\.\/paveCover\.js'/);
    assert.match(foot, /h = paveCover\(lx, lz, h\)/);
    assert.match(foot, /Hg\[q\] = paveCover\(/);
    assert.match(foot, /if \(c\.urban && lv > 1\) lv = 1/);
    assert.match(foot, /townAdaptive=step===1&&urban, fine=step/);
    assert.match(foot, /protectedFloor\|\|cross>\.36/);
    assert.match(foot, /g = \(to - groundAt\(x - ux \* e, z - uz \* e\)\) \/ e/);
  });

  it('cuts dock-plaza hills instead of only filling holes', () => {
    const plaza = src('js/island/plazaTown.js');
    assert.match(plaza, /h \* \(1 - w\) \+ \(STREET_Y - 0\.04\) \* w/);
    assert.doesNotMatch(plaza, /Math\.max\(h, STREET_Y - 0\.04\)/);
  });

  it('paveCover only lowers, keeps Hill Street doors at grade, and sinks HQ / plaza hills', async () => {
    await import(pathToFileURL(root + 'tests/helpers/threeRegister.mjs').href);
    globalThis.location = { hostname: '127.0.0.1', href: 'http://127.0.0.1/', search: '', protocol: 'http:', host: '127.0.0.1', pathname: '/' };
    const FM = await import(pathToFileURL(root + 'js/island/foot.js').href);
    const PC = await import(pathToFileURL(root + 'js/island/paveCover.js').href);
    const HS = await import(pathToFileURL(root + 'js/island/hillShops.js').href);
    const V = await import(pathToFileURL(root + 'js/island/village.js').href);
    assert.equal(V.VILLAGE_ON, true);
    const { H, townToWorld } = FM;

    // outside the town bbox: unchanged
    assert.equal(PC.paveCover(999, 999, 12), 12);

    // HQ back board: hillside must sit under the 2.73 floor
    const hqBack = PC.paveCover(-18.5, -63, 20);
    assert.ok(hqBack <= 2.73, `HQ back cover ${hqBack} should be <= 2.73`);
    const [hx, hz] = townToWorld(-18.5, -63);
    assert.ok(H(hx, hz) < 2.73, `HQ back H ${H(hx, hz)} should be under the floor`);

    // dock plaza: a hill at the slab is cut
    const plaza = PC.paveCover(-10, -20, 8);
    assert.ok(plaza <= 2.73, `plaza cover ${plaza} should be <= STREET_Y`);

    // hill shop doors stay at street grade (not dragged down to HQ / the plaza)
    const rent1 = HS.RENTABLE_SHOPS.find((s) => s.id === 'rent_1');
    const d = rent1.door;
    const [dx, dz] = townToWorld(d.lx, d.lz);
    const dh = H(dx, dz) - rent1.doorY;
    assert.ok(Math.abs(dh) < 0.08 || dh < 0 && dh > -0.08, `rent_1 door H-doorY=${dh} (H=${H(dx, dz)}, doorY=${rent1.doorY})`);

    // never raises
    assert.ok(PC.paveCover(-18.5, -63, 1.0) <= 1.0);
  });
});
