import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const a = read('js/crewAiPilly.js');
const c = read('js/crew.js');
const s = read('js/ships.js');
const f = read('js/features.js');
const sw = read('sw.js');
const pre = read('js/preloadList.js');

test('AI Pilly is a pirate skin flag, separate from the paused pet', () => {
  assert.match(f, /export const AI_PILLY_CREW = true/);
  assert.match(f, /export const PILLY_ENABLED = pillyEnabledFor\(\)/);
  assert.match(f, /pillyEnabledFor = \(_env = globalThis\) => false/);
});

test('lazy shared GLB load — no static import of onfoot/pilly, no pet systems', () => {
  assert.doesNotMatch(a, /from ['"].*onfoot\/pilly/);
  assert.doesNotMatch(a, /createPillyState|followStep|PILLY_LADDER|PILLY_PRICE/);
  assert.doesNotMatch(c, /onfoot\/pilly/);
  assert.match(a, /AI_PILLY_URL = 'assets\/pirates\/items\/v7\/pet_pilly\.glb'/);
  assert.match(a, /loadAsync\(new URL\(AI_PILLY_URL, document\.baseURI\)\.href\)/);
  assert.match(a, /SkeletonUtils\.clone/);
  assert.doesNotMatch(pre, /pet_pilly|crewAiPilly|onfoot\/pilly/);
  assert.doesNotMatch(sw, /pet_pilly/);
  assert.match(sw, /js\/crewAiPilly\.js/);
});

test('true V7 retarget is documented as infeasible; clips map from crew roles onto Pilly Idle/Walk', () => {
  assert.match(a, /13 joints/);
  assert.match(a, /6 joints/);
  assert.match(a, /CLIP_MAP/);
  assert.match(a, /cannon: 'Idle'/);
  assert.match(a, /steer: 'Idle'/);
  assert.match(a, /walk: 'Walk'/);
  assert.match(a, /AI_PILLY_H_TARGET = PIRATE_STANDING_HEIGHT/);
});

test('same crew stations / LOD budget / distant fallback as native V7', () => {
  assert.match(a, /role > 2\.5/);
  assert.match(a, /role < 0\.5/);
  assert.match(a, /role > 1\.5/);
  assert.match(a, /s\.low \? 24 : 36/);
  assert.match(a, /candidates\[0\]\?\.low \? 1 : 2/);
  assert.match(a, /uNativeCrew\.value = 1/);
  assert.match(a, /AI Pilly preload failed — distant crew fallback/);
  assert.match(a, /crew-wheel-and-telescope/);
});

test('AI ships only — explicit opts.aiPilly; player/skin_* keep attachNativeCrew', () => {
  assert.equal((s.match(/aiPilly: !!opts\.aiPilly/g) || []).length, 2);
  assert.doesNotMatch(s, /aiPilly: scheme !== 'player'/);
  assert.match(c, /aiPilly && AI_PILLY_CREW\) \? attachAiPillyCrew/);
  assert.match(c, /attachNativeCrew\(lod,mesh,crew,crewLow\(\)\)/);
  assert.ok(c.split('attachNativeCrew(').length - 1 >= 2);
  const main = read('js/main.js');
  assert.match(main, /aiPilly: true/);
  assert.match(main, /enemyOpts = \(o\) =>/);
});

test('regression: player + skin_* schemes never request Pilly (near or far)', () => {
  // Root cause v565: skinBuildOpts overwrote scheme to skin_<id>, and scheme !== "player" wrongly enabled Pilly.
  const skins = read('js/skins.js');
  assert.match(skins, /const scheme = 'skin_' \+ skin\.id/);
  assert.match(s, /!!opts\.aiPilly/);
  const gate = (opts) => !!opts.aiPilly;
  assert.equal(gate({ scheme: 'player' }), false);
  assert.equal(gate({ scheme: 'skin_golden' }), false);
  assert.equal(gate({ scheme: 'skin_ghost', pvp: true }), false);
  assert.equal(gate({ scheme: 'boss', aiPilly: true }), true);
  assert.equal(gate({ scheme: 'slime', aiPilly: true }), true);
  const uv = read('js/upgradeVisuals.js');
  assert.match(uv,/addLookout\(ship, ud.body, \{ aiPilly: !!opts\.aiPilly/);
  assert.doesNotMatch(uv,/aiPilly:\s*true/);
});

test('dispose releases clones; no pet wander hooks', () => {
  assert.match(a, /states\.delete\(state\)/);
  assert.match(a, /mixer\.uncacheRoot/);
  assert.doesNotMatch(a, /followStep|makeTrail|placeBody/);
  assert.doesNotMatch(a, /function enter\(|function exit\(/);
});

test('GLB asset present and skeleton matches documented 6-bone PillRig', () => {
  const buf = readFileSync(new URL('../assets/pirates/items/v7/pet_pilly.glb', import.meta.url));
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.slice(20, 20 + jsonLen).toString('utf8'));
  const joints = (json.skins?.[0]?.joints || []).map((i) => json.nodes[i]?.name);
  assert.deepEqual(joints, ['root', 'body', 'arm_R', 'arm_L', 'foot_R', 'foot_L']);
  const anims = (json.animations || []).map((x) => x.name).sort();
  assert.deepEqual(anims, ['Idle', 'Run', 'Walk', 'Wave']);
});

test('every AI ship shows Pilly crew on every quality: cheap instanced lite crew beyond the skinned near budget', () => {
  assert.match(a, /function bakeLite\(root, cells = 0, bound = true\)/);
  assert.match(a, /new THREE\.InstancedMesh\(L\.geo, L\.mat, state\.seats\.length\)/);
  assert.match(a, /state\.low \? T\.liteLow : T\.lite/);
  assert.match(a, /MeshLambertMaterial\(\{ vertexColors: true \}\)/);
  assert.match(a, /liteLow: bakeLite\(root, 16\)/);
  assert.match(a, /o.getVertexPosition\(i, v\)/);
  assert.match(a, /T.raiderLiteLow \?\?= bakeLite\(root, 16, false\)/);
  assert.match(a, /state\.mesh\.add\(state\.far\)/);
  assert.match(a, /for \(const s of lite\)/);
  assert.doesNotMatch(a, /if \([^)]*low[^)]*\) return[^;]*far/);
  assert.match(a, /state\.far\.dispose\(\)/);
  assert.match(a, /userData\.sharedGeo = true/);
});
