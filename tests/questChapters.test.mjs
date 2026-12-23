// [chapters] BANKSY Dec 7 2026: Chapter 1 "The Buried Manifest" as DATA, episodic chapters (future = read-only "coming soon"), clue-driven steps,
// no crypto words, every mission pays the server's 1,000 + a shard, all skeleton raiders are Pilly (lazy, LOW static + baked sword).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { NPCS, stepOk, firstStep, CHAPTERS, MISSIONS, STEP_TYPES, nextMission, currentStep, advance, chapterLog, hintReady, HINT_AFTER_S, BANNED_WORDS, storyText, missionTravelHint } from '../js/dock/chapters.js';
const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');

test('chapter 1: 6 missions, every step a known type with a clue (no plain go-here), ends on a hook into chapter 2', () => {
  const c1 = CHAPTERS[0]; assert.equal(c1.title, 'THE BURIED MANIFEST'); assert.equal(c1.missions.length, 6);
  for (const m of c1.missions) { assert.match(m.id, /^[a-z0-9_]{2,40}$/, 'the edge isl_quest quest id rule'); assert.ok(m.brief && m.title && m.giver);
    for (const s of m.steps) { assert.ok(STEP_TYPES.includes(s.type), s.type); assert.ok(s.clue?.text?.length > 20, m.id + ' clue'); assert.ok(s.obj, m.id + ' objective');
      assert.ok(!/^(go to|walk to|head to)/i.test(s.obj), 'no plain go-here: ' + s.obj); } }
  const types = c1.missions.flatMap(m => m.steps.map(s => s.type));
  for (const t of ['dig', 'game', 'choice', 'deliver', 'sell', 'fight', 'search']) assert.ok(types.includes(t), t);
  assert.match(c1.end.quote, /Commodore/); assert.match(c1.end.banner, /CHAPTER 2/);
  assert.ok(new Set(MISSIONS.map(m => m.id)).size === MISSIONS.length, 'unique mission ids');
});
test('episodic: future chapters are data with soon: true and show as Coming soon in the log, never playable', () => {
  const soon = CHAPTERS.filter(c => c.soon); assert.ok(soon.length >= 1);
  assert.ok(MISSIONS.every(m => CHAPTERS.find(c => c.id === m.chapter && !c.soon)));
  const log = chapterLog({ done: [] }); assert.equal(log[0].state, 'next'); assert.equal(log[1].state, 'next'); for (const c of log.filter(c => CHAPTERS.find(x => x.id === c.id).soon)) assert.equal(c.state, 'soon');
  const all = chapterLog({ done: MISSIONS.map(m => m.id) }); assert.equal(all[0].state, 'done'); assert.equal(nextMission({ done: MISSIONS.map(m => m.id) }), null);
});
test('progress rules: start -> steps -> mission done -> next mission; the last mission closes the chapter', () => {
  let p = { done: [], cur: null, s: 0 }; assert.equal(nextMission(p).id, 'ch1_m1');
  p.cur = 'ch1_m6'; p.s = 0; assert.equal(currentStep(p).s.type, 'search');
  let r = advance(p); assert.equal(r.missionDone, false); assert.equal(currentStep(r.p).s.game, 'lockpick');
  r = advance(r.p); assert.equal(r.missionDone, false); assert.equal(currentStep(r.p).s.type, 'deliver');
  r = advance(r.p); assert.equal(r.missionDone, true); assert.equal(r.chapterDone, true); assert.equal(r.p.cur, null);
  r = advance({ done: [], cur: 'ch1_m1', s: 0 }); assert.equal(r.missionDone, false); assert.equal(currentStep(r.p).s.game, 'chart');
  r = advance(r.p); assert.equal(r.missionDone, false); assert.equal(currentStep(r.p).s.game, 'signals');
  r = advance(r.p); assert.equal(r.missionDone, true); assert.equal(r.chapterDone, false); assert.equal(nextMission(r.p).id, 'ch1_m2');
});
test('the map pin is only an optional hint after ~90 s stuck', () => {
  assert.equal(HINT_AFTER_S, 90); const t = 1e12; assert.equal(hintReady(t, t + 89000), false); assert.equal(hintReady(t, t + 90000), true); assert.equal(hintReady(0, t), false);
  const S = read('js/dock/storyMissions.js');
  assert.match(S, /if \(!force && !st\.ch\.hint\) return null;/, 'no route until the player asks for the hint');
  assert.match(S, /label: 'SHOW ON MAP'/);
});
test('pirate words only: no crypto wording anywhere in the story or the engine', () => {
  assert.ok(!BANNED_WORDS.test(storyText()), storyText().match(BANNED_WORDS)?.[0]);
  const S = read('js/dock/storyMissions.js').replace(/^\s*\/\/.*$/gm, '').replace(/\/\/ .*$/gm, '');
  assert.ok(!/\brug\b|rug pull|wallet|ledger/i.test(S), 'engine text');
});
test('rewards: 1,000 Booty with commas, no 2,500 / preview lines, gold never added locally', () => {
  const S = read('js/dock/storyMissions.js');
  assert.ok(!/2,500|preview build|not paid yet \(no|Booty <i>preview/.test(S));
  assert.ok(!/game\.gold|gold\s*\+=/.test(S), 'the server balance only');
  assert.match(S, /pay\.pay\(id, reqId\)/); assert.match(S, /payMessage\(r\)\.text/);
});
test('hooks: casino wager, treasure counter sale, KO drop; dock passes pvp + LOW', () => {
  assert.match(read('js/casino/engine.js'), /new CustomEvent\('pfp-casino-wager', \{ detail: \{ game, bet: req\.bet, mode: 'live' \} \}\)/);
  assert.match(read('js/inventory/ui.js'), /new CustomEvent\('pfp-sold', \{ detail: \{ item: s\.key, shop: mode/);
  const S = read('js/dock/storyMissions.js'); for (const e of ['pfp-casino-wager', 'pfp-sold', 'pfp-foot-ko', 'pfp-pve-kill']) assert.ok(S.includes(`'${e}'`), e);
  assert.match(S, /d\.mode !== 'live'/, 'the practice table never counts');
  const D = read('js/dock/index.js'); assert.match(D, /pvp: \(\) => ctx\.pvp\(\)/); assert.match(D, /globalThis\.PFP_PVE_LOW = LOW/);
});
test('pilly raiders: raiders and ruin scouts, lazy import only, sword socket on arm_R, LOW = static liteLow + sword, never preloaded', () => {
  const E = read('js/island/moneyMakers/enemies.js');
  assert.match(E, /import\('\.\.\/\.\.\/crewAiPilly\.js'\)/); assert.ok(!/^import[^\n]*crewAiPilly/m.test(E), 'no static import (Nov 8 crash)');
  assert.match(E, /\(kind === 'stalker' \|\| kind === 'raider' \|\| kind === 'captain' \|\| kind === 'gladiator'\) && PILLY_RAIDERS/, 'scouts + raiders + horde captains + horde gladiators are Pilly');
  const P = read('js/crewAiPilly.js'); assert.match(P, /export async function makePillyRaider/); assert.match(P, /o\.name === 'arm_R'/); assert.match(P, /T\.liteLow/);
  assert.ok(!/crewAiPilly|pet_pilly/.test(read('js/preloadList.js')), 'never in the preload list');
  assert.ok(!/crewAiPilly/.test(read('js/onfoot/pilly.js')), 'the player Pilly companion untouched');
});

test('chapter 2 (at sea): 4-6 missions, unlocks only after chapter 1, sea hooks wired, ends on the jungle chart hook', () => {
  const c2 = CHAPTERS.find(c => c.id === 'ch2'); assert.ok(!c2.soon); assert.equal(c2.title, 'BLACKWAKE\'S PRIZES');
  assert.ok(c2.missions.length >= 4 && c2.missions.length <= 6);
  for (const m of c2.missions) { assert.match(m.id, /^[a-z0-9_]{2,40}$/); for (const s of m.steps) { assert.ok(STEP_TYPES.includes(s.type)); assert.ok(s.clue?.text?.length > 20, m.id);
    assert.ok(!/^(go to|walk to|head to|sail to)/i.test(s.obj), s.obj); if (['sink', 'seagold', 'boss'].includes(s.type)) assert.ok(s.tip, m.id + ' sea steps carry a tip (no pin)'); } }
  const types = c2.missions.flatMap(m => m.steps.map(s => s.type)); for (const t of ['sink', 'seagold', 'cask', 'boss']) assert.ok(types.includes(t), t);
  assert.equal(c2.missions.find(m => m.steps.some(s => s.type === 'cask')).steps.find(s => s.type === 'cask').to, 'sandbar_lh');
  assert.match(c2.end.quote, /jungle/i); assert.match(c2.end.banner, /CHAPTER 3/);
  const ch1 = CHAPTERS[0].missions.map(m => m.id);
  assert.equal(nextMission({ done: ch1.slice(0, 5) }).id, 'ch1_m6', 'chapter 2 waits for chapter 1');
  assert.equal(nextMission({ done: ch1 }).id, 'ch2_m1');
  const r = advance({ done: ch1.slice(0,5), cur: 'ch1_m6', s: 2 }); assert.equal(r.chapterDone, true);
  const last = c2.missions.at(-1); const rr = advance({ done: [...ch1, ...c2.missions.slice(0, -1).map(m => m.id)], cur: last.id, s: last.steps.length - 1 }); assert.equal(rr.chapterDone, true);
  assert.equal(chapterLog({ done: ch1 })[1].state, 'next'); assert.equal(chapterLog({ done: ch1, cur: 'ch2_m1' })[1].state, 'current');
});
test('chapter 2 hooks: pvp.js only reports (no gold made, AI untouched); the Commodore flag is quest-only flavour', () => {
  const P = read('js/pvp.js'), S = read('js/dock/storyMissions.js');
  assert.match(P, /CustomEvent\('pfp-ship-sunk', \{ detail: \{ boss: !!isBoss \} \}\)/); assert.match(P, /CustomEvent\('pfp-sea-gold'/); assert.match(P, /CustomEvent\('pfp-ship-lost'\)/);
  assert.match(P, /globalThis\.PFP_STORY_BLACKWAKE\?\.\(\)/);
  const bw = P.slice(P.indexOf('function blackwakeFlag'), P.indexOf('function islandPatrolInit')); assert.ok(bw.length > 50); assert.ok(!/gold|hp\s*=|dmg|speed/.test(bw.replace(/'[^']*'/g, '')), 'looks only');
  for (const ev of ['pfp-ship-sunk', 'pfp-sea-gold', 'pfp-ship-lost']) assert.ok(S.includes(`addEventListener('${ev}'`), ev);
  const hooks = S.slice(S.indexOf("addEventListener('pfp-ship-sunk'"), S.indexOf('// ---------------- the script')); assert.ok(!/gold\s*\+=|game\.gold|serverGold/.test(hooks), 'no gold from the hooks');
});

// [ch3+] every playable chapter: 4-6 missions, known steps, clues, anchors that exist in the game, hooks wired, no gold from mini-games
const KNOWN_POIS = ['gate', 'bridge', 'gallows', 'falls', 'lagoon_grotto', 'skullpeak', 'cove', 'lighthouse', 'sandbar_lh'];
const SRC = ['js/island/areas/jungle.js', 'js/island/areas/lagoon.js', 'js/island/foot.js', 'js/island/areas/invShops.js', 'js/dock/layout.js', 'js/island/casino.js', 'js/island/casinoData.js', 'js/inventory/shopSpots.js', 'js/island/digSpots.js', 'js/island/areas/cottages.js', 'js/island/areas/hillRound.js'].map(p => { try { return read(p); } catch { return ''; } }).join('\n');
test('every playable chapter: 4-6 missions, clue-led steps, anchors that exist, chapters unlock in order', () => {
  const play = CHAPTERS.filter(c => !c.soon); assert.ok(play.length >= 3);
  for (const c of play) { assert.ok(c.missions.length >= 4 && c.missions.length <= 6, c.id); assert.ok(c.end?.quote && c.end?.banner, c.id + ' ends on a hook');
    for (const m of c.missions) { assert.match(m.id, /^[a-z0-9_]{2,40}$/); assert.ok(m.giver && (NPCS[m.giver] || ['redcoat', 'ned', 'goldie'].includes(m.giver)), m.id + ' giver');
      for (const s of m.steps) { assert.ok(STEP_TYPES.includes(s.type), m.id + ' ' + s.type); assert.ok(s.clue?.text?.length > 20, m.id + ' clue'); assert.ok(s.obj, m.id + ' obj');
        assert.ok(!/^(go to|walk to|head to|sail to)/i.test(s.obj.replace(/<[^>]+>/g, '')), s.obj);
        const ats = [s.at, ...(s.parts || []).map(p => p.at)].filter(a => typeof a === 'string');
        for (const a of ats) { if (a.startsWith('poi:')) assert.ok(KNOWN_POIS.includes(a.slice(4)), a); else { const root = a.replace(/[\^$]/g, '').replace(/_\d+$/, '_'); assert.ok(SRC.includes(root), m.id + ' anchor ' + a); } }
        if (['event', 'choice', 'sink', 'seagold', 'boss'].includes(s.type) || (s.type === 'game' && !s.at)) assert.ok(s.tip || s.type === 'choice' || s.type === 'game', m.id + ' needs a tip (no map pin)');
        if (s.type === 'game') assert.ok(['lockpick', 'rope', 'cannon', 'cipher', 'cups', 'dice', 'reel', 'canoe', 'hotcold', 'chart', 'signals'].includes(s.game), s.game);
        if (s.type === 'use' && s.npc) assert.ok(NPCS[s.npc], s.npc); } } }
  // in order: the first mission of each chapter only comes after every mission before it
  for (let i = 1; i < play.length; i++) { const before = play.slice(0, i).flatMap(c => c.missions.map(m => m.id));
    assert.equal(nextMission({ done: before.slice(0, -1) }).id, before.at(-1)); assert.equal(nextMission({ done: before }).id, play[i].missions[0].id); }
});
test('branches: when-steps are skipped unless the flag matches', () => {
  assert.equal(stepOk({ when: 'path=sea' }, { flags: { path: 'sea' } }), true); assert.equal(stepOk({ when: 'path=sea' }, { flags: { path: 'land' } }), false); assert.equal(stepOk({}, {}), true);
  const m = { steps: [{ type: 'choice' }, { type: 'talk', when: 'a=1' }, { type: 'talk', when: 'a=2' }, { type: 'talk' }] };
  assert.equal(firstStep(m, { flags: { a: '2' } }, 1), 2); assert.equal(firstStep(m, { flags: { a: '1' } }, 2), 3);
});
test('mini-games: lazy, pay nothing, skippable after 3 fails, pad + touch + keys', () => {
  const G = read('js/dock/miniGames.js'), S = read('js/dock/storyMissions.js');
  assert.ok(!/gold|booty|serverGold|isl_/i.test(G.replace(/\/\/.*$/gm, '')), 'no gold in mini-games'); assert.match(G, /MAX_FAILS = 3/); assert.match(G, /getGamepads/); assert.match(G, /pointerdown/); assert.match(G, /keydown/);
  assert.match(S, /import\('\.\/miniGames\.js'\)/); assert.ok(!/^import .*miniGames/m.test(S), 'lazy only');
  const SW = read('sw.js'); assert.ok(!/miniGames/.test(SW.split('\n').filter(l => !l.startsWith('//') && !/VERSION/.test(l)).join('\n')), 'not precached');
});
test('chapter 6 pays off chapter 4 choices (key + ally, both values) and hands off to playable Chapter 7', () => {
  const c6 = CHAPTERS.find(c => c.id === 'ch6'), whens = c6.missions.flatMap(m => m.steps.map(s => s.when).filter(Boolean));
  for (const w of ['key=blade', 'key=dice', 'ally=redcoat', 'ally=alone']) assert.ok(whens.includes(w), w);
  const c4 = CHAPTERS.find(c => c.id === 'ch4'), flags = c4.missions.flatMap(m => m.steps.filter(s => s.type === 'choice').map(s => s.flag)); assert.deepEqual(flags.sort(), ['ally', 'key']);
  const f = c6.missions.at(-1).steps.find(s => s.type === 'fight'); assert.equal(f.waves.length, 3); assert.ok(f.boss?.hp > 200);
  assert.ok(!CHAPTERS.find(c => c.id === 'ch7')?.soon); assert.match(c6.end.banner, /CHAPTER 7/);
  const games = CHAPTERS.filter(c => !c.soon && c.n >= 3).map(c => c.missions.flatMap(m => m.steps.filter(s => s.type === 'game').map(s => s.game)));
  for (const g of games) assert.ok(g.length >= 1, 'mini-games in every new chapter');
  assert.ok(!JSON.stringify(CHAPTERS).match(/"(reward|grant|item_id)"/), 'no item grants in data');
});


test('mission tracker gives the right travel cue for land, sea and a cask in hand', () => {
  for (const type of ['sink', 'seagold', 'boss', 'cask']) {
    assert.equal(missionTravelHint(type, true, true), 'board your ship');
    assert.equal(missionTravelHint(type, false, true), '');
  }
  for (const type of ['search', 'deliver', 'talk', 'cask', null]) {
    assert.equal(missionTravelHint(type, true), '');
    assert.equal(missionTravelHint(type, false), 'go ashore');
  }
});

test('world clue prompts recheck their range and advance exactly when the last piece is found', () => {
  const src = read('js/dock/storyMissions.js');
  const interact = src.slice(src.indexOf("if (q?.kind === 'story_step')"), src.indexOf("if (q?.kind === 'story_quest')"));
  assert.match(interact, /Math\.hypot\(W\.x - sp\.x, W\.z - sp\.z\) >= sp\.r/);
  assert.match(interact, /if \(!left\) stepDone\(\)/);
  assert.match(interact, /else if \(sp\) \{[^\n]*stepDone\(\)/);
  assert.doesNotMatch(interact, /setTimeout/);
});


test('Ghost Armada unlocks after existing missions and each route has its own tasks and payoff', () => {
  const chapter = CHAPTERS.find(c => c.id === 'ch7');
  const previous = MISSIONS.filter(m => m.chapterN < 7).map(m => m.id);
  assert.equal(previous.at(-1), 'ch6_m6');
  assert.equal(nextMission({ done: previous }).id, 'ch7_m1');

  const [, routes, ledger, finale] = chapter.missions;
  assert.equal(routes.steps[0].flag, 'armada_route');
  assert.deepEqual(routes.steps[0].options.map(o => o.value), ['tide', 'trail']);
  for (const [route, approach, landmark, endGame] of [
    ['tide', 'reel', 'poi:cove', 'canoe'],
    ['trail', 'rope', 'poi:gallows', 'cipher'],
  ]) {
    const flags = { armada_route: route };
    let p = { cur: routes.id, s: 0, done: [], flags };
    p = advance(p).p;
    assert.equal(currentStep(p).s.game, approach);
    p = advance(p).p;
    assert.equal(currentStep(p).s.at, landmark);
    p = advance(p).p;
    assert.equal(currentStep(p).s.type, 'deliver');
    assert.ok(advance(p).missionDone);
    assert.equal(finale.steps[firstStep(finale, { flags })].game, endGame);
    p = { cur: finale.id, s: firstStep(finale, { flags }), done: [], flags };
    p = advance(p).p;
    assert.equal(currentStep(p).s.type, 'search');
    p = advance(p).p;
    assert.equal(currentStep(p).s.type, 'deliver');
    assert.ok(advance(p).chapterDone);
  }
  assert.ok(ledger.steps.some(s => s.game === 'lockpick'));
  assert.ok(!CHAPTERS.find(c => c.id === 'ch8').soon);
  assert.equal(nextMission({done: [...previous, ...chapter.missions.map(m => m.id)]}).id, 'ch8_m1');
  assert.ok(CHAPTERS.find(c => c.id === 'ch9').soon);
});

test('Ghost Armada symbol wheels carry readable clues and valid combinations', () => {
  const chapter = CHAPTERS.find(c => c.id === 'ch7');
  const wheels = chapter.missions.flatMap(m => m.steps).filter(s => s.game === 'cipher');
  assert.equal(wheels.length, 2);
  for (const { clue, symbols, answer } of wheels) {
    assert.equal(answer.length, 4);
    assert.ok(answer.every(symbol => symbols.includes(symbol)));
    assert.match(clue.text, /sun/i);
    assert.match(clue.text, /moon/i);
  }
  assert.deepEqual(wheels[0].answer, wheels[1].answer.toReversed());
});
