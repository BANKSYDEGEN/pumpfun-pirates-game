// [chapters] BANKSY Dec 7 2026 2:21-2:26 AM: "Top priority is getting quests ready" · "We will release more chapters over time" · "Make all skeleton
// raiders pilly". The story is DATA: a new chapter = a new entry in CHAPTERS (no code). Pure rules, no three / DOM (tests import this file).
// Pirate theme only (BANKSY Nov 29: "Don't make it crypto related just make it pirate things"). Rival crew: the BLACKWAKE RAIDERS.
// Every step is a clue (riddle / note / torn map / NPC hint), a hidden object or an activity. No plain "go here": the map pin is an OPTIONAL hint
// that unlocks after HINT_AFTER_S seconds on the same step.
// Step types (the engine in js/dock/storyMissions.js):
//   talk    { who }                     talk to a contact
//   dig     { spot }                    dig at a world.footInteract dig spot (local dig, no server dig)
//   wager   { need }                    wager `need` Booty in total at the casino tables (event 'pfp-casino-wager', live server tables only)
//   deliver { to, item }                carry `item` to contact `to`; KO'd on the way = you drop it where you fell (search there to pick it back up)
//   sell    { shop }                    sell any item at that shop counter (event 'pfp-sold' { shop })
//   fight   { who, n }                  talk to `who`, then beat n Blackwake raiders (Pilly raiders) in the battery pit; KO / leaving = retry
//   search  { at: [x, z], r, label }    a hidden object in the world (harbor frame): E to pick it up
//   sink    { n }                       [ch2] sink n harbor AI ships yourself (event 'pfp-ship-sunk' from pvp.js countBotKill)
//   boss    { }                         [ch2] sink the Commodore (event 'pfp-ship-sunk' { boss: true }); he flies a black Blackwake flag while this step is on
//   seagold { n }                       [ch2] scoop n chests of floating sea gold with your hull (event 'pfp-sea-gold', land piles don't count)
//   cask    { from, to, item, r }       [ch2] carry `item` (by ship or on foot) within r m of the lighthouse `to` (a FM.LIGHTHOUSES id); your ship
//                                       sinks = the cask is lost ('pfp-ship-lost'): talk to `from` for another
// Sea steps can't route a pin to a moving ship: after HINT_AFTER_S they offer a spoken `tip` instead.
// Every mission = 1,000 Booty from the server (pvp isl_quest, the live edge's fixed QUEST_BOOTY) + 1 idol shard (2 a day, the server's cap).
export const HINT_AFTER_S = 90;
export const STEP_TYPES = ['talk', 'dig', 'wager', 'deliver', 'sell', 'fight', 'search', 'sink', 'boss', 'seagold', 'cask'];

export const CHAPTERS = [
  { id: 'ch1', n: 1, title: 'THE BURIED MANIFEST', teaser: 'The Blackwake Raiders robbed Cap\'n Redcoat. They missed his manifest.',
    missions: [
      { id: 'ch1_m1', title: 'X MARKS THE SPOT', giver: 'redcoat',
        brief: 'Ahoy, fresh blood. The <b>Blackwake Raiders</b> boarded my stash last night: rum, coin, the lot. They missed the one thing that matters, my <b>cargo manifest</b>. It says which of their ships carries every prize they took. I buried it before they reached me. I\'ll not say where out loud. Read this.',
        pass: 'That\'s my manifest, mud and all. Good digging, matey.',
        steps: [
          { type: 'dig', spot: 'dig6', label: 'DIG · THE MANIFEST', clue: { kind: 'riddle', title: 'A SCRAP IN REDCOAT\'S HAND',
            text: 'Where the big hulls sleep with their bellies to the south,<br>and the gulls fight over fish heads,<br>an X in the sand keeps my secret.<br>Dig where the boards end and the beach begins.' },
            obj: 'Solve Redcoat\'s riddle and <b>dig</b> where it points' } ] },
      { id: 'ch1_m2', title: 'LOOK LIKE A REGULAR', giver: 'redcoat',
        brief: 'Blackwake has eyes on this plaza. Walk that manifest straight to my fence and they\'ll jump you. So you\'re going to look like any other fool with gold in his pocket first.',
        pass: 'Lookouts lost interest. Nobody watches a pirate losing at dice.',
        steps: [
          { type: 'wager', need: 500, clue: { kind: 'note', title: 'REDCOAT\'S NOTE',
            text: 'Go where the dice rattle and the doubloons sing.<br>Wager <b>500 Booty</b> at the tables, win or lose.<br>Then slip out like you never had a care.' },
            obj: 'Wager at the tables like a regular', hint: { find: '^casino_' } } ] },
      { id: 'ch1_m3', title: 'SPECIAL DELIVERY', giver: 'redcoat',
        brief: 'Now the manifest goes to <b>Neon Ned</b>, my fence. He reads ship marks like you read a tavern menu. Don\'t get knocked down on the way. If you drop it, go back and pick it up before someone else does.',
        pass: 'Redcoat\'s manifest? Oh, this is beautiful. Every Blackwake prize, every hull, in ink.',
        steps: [
          { type: 'deliver', to: 'ned', item: 'THE MANIFEST', clue: { kind: 'hint', title: 'REDCOAT\'S DIRECTIONS',
            text: 'Climb the cobbles past the stone that never stops splashing.<br>The fence keeps shop by the old maps and the brass scales.<br>Look for a beard that glows like a lantern.' },
            obj: 'Carry the manifest to the <b>fence</b> · don\'t get knocked down' } ] },
      { id: 'ch1_m4', title: 'THE FENCE\'S PRICE', giver: 'ned',
        brief: 'Reading Blackwake\'s marks takes special ink, and special ink costs coin. Sell something shiny at the trader\'s counter. Any valuable will do. No valuables? The sea coughs them up: fish, dive or crack a crate.',
        pass: 'That\'ll buy the ink. Give me a moment with this manifest.',
        steps: [
          { type: 'sell', shop: 'antiques', clue: { kind: 'note', title: 'NED\'S PRICE',
            text: 'The counter with the old maps and the brass scales buys treasure.<br>Sell it <b>any valuable</b>.<br>Ned gets the ink money, you get the rest.' },
            obj: 'Sell any valuable at the <b>treasure counter</b>', hint: { find: '^invshop_antiques$' } } ] },
      { id: 'ch1_m5', title: 'NIGHT RAIDERS', giver: 'ned',
        brief: 'Bad news: you were followed. Blackwake sent raiders to take the manifest back, and my lookout <b>Goldie</b> has spotted them climbing the cliff. Get up there and help her hold.',
        pass: 'Ha! Sent them rolling back down the cliff. Nice blade work.',
        steps: [
          { type: 'fight', who: 'goldie', n: 3, clue: { kind: 'map', title: 'A TORN MAP PIECE',
            text: 'Ned\'s scribble on a torn corner of a chart:<br>"Goldie keeps watch where the old guns stare out to sea,<br>high on the headland. Follow the cannon smoke."' },
            obj: 'Find Ned\'s lookout and <b>hold the battery</b>' } ] },
      { id: 'ch1_m6', title: 'THE BLACK SPOT', giver: 'goldie',
        brief: 'One of those raiders dropped something in the dirt before he went over. I saw it flutter down inside the ropes. Find it.',
        pass: '...',
        steps: [
          { type: 'search', at: [222.6, 227.4], r: 2.4, label: 'SEARCH · WHAT THE RAIDER DROPPED', find: 'A BLACK SPOT', clue: { kind: 'hint', title: 'GOLDIE',
            text: 'It came down inside the ropes, near the old skull painted on the floor.<br>Something small and dark. Search the pit.' },
            obj: 'Search the pit for what the raider dropped' },
          { type: 'deliver', to: 'redcoat', item: 'THE BLACK SPOT', clue: { kind: 'note', title: 'THE BLACK SPOT',
            text: 'A scrap of paper, blacked with soot.<br>On the back, in red: <b>"REDCOAT. NEXT TIDE."</b><br>Redcoat needs to see this.' },
            obj: 'Bring the black spot to <b>Redcoat</b>' } ] },
    ],
    // the chapter closes on this card (Redcoat) and the hook into the next chapter
    end: { who: 'redcoat', title: 'CHAPTER 1 COMPLETE',
      quote: 'A black spot. Blackwake\'s calling me out. And Ned\'s read the manifest: every prize they took from me sits in one hold, the <b>Commodore</b>\'s. The Commodore flies Blackwake colours now. Next tide, matey, we take it all back.',
      banner: 'CHAPTER 2 · BLACKWAKE\'S PRIZES · talk to Cap\'n Redcoat' } },
  // ---- CHAPTER 2 (Dec 7 2026): at sea. Harbor AI + the Commodore behave exactly as before; the only quest flavour is his black flag. ----
  { id: 'ch2', n: 2, title: 'BLACKWAKE\'S PRIZES', teaser: 'Sink Blackwake\'s ships, scoop their gold and take on the Commodore.',
    missions: [
      { id: 'ch2_m1', title: 'BLACK SAILS', giver: 'redcoat',
        brief: 'Ned read the manifest. Every prize the <b>Blackwake Raiders</b> took is riding in the holds of their ships, and those ships prowl my harbor dressed up as honest traders. Time to send a few of them to the bottom.',
        pass: 'Three hulls on the seabed. Blackwake will feel that by morning.',
        steps: [
          { type: 'sink', n: 3, clue: { kind: 'riddle', title: 'REDCOAT\'S OLD SEA SONG',
            text: 'They fly no colours you would salute,<br>they prowl where the anchors drop.<br>Three hulls to the crabs, me hearty,<br>and the gulls will tell you when to stop.' },
            obj: 'Send <b>3 Blackwake ships</b> to the bottom', tip: 'Take your ship out past the docks. Any ship that fires on you is crewed by Blackwake.' } ] },
      { id: 'ch2_m2', title: 'SCOOP THE SPILL', giver: 'redcoat',
        brief: 'When a Blackwake hull goes down, the coin in her hold floats up in chests. Fish it out before the gulls and the other crews do.',
        pass: 'Wet coin spends the same as dry. Ned\'s impressed, and Ned is never impressed.',
        steps: [
          { type: 'seagold', n: 3, clue: { kind: 'note', title: 'NED\'S NOTE', who: 'ned',
            text: 'Gold floats, if you\'re quick.<br>Watch the waves for a soft golden ring<br>and run your hull right over it.<br>Three chests and I\'ll know you\'re serious.' },
            obj: 'Scoop <b>3 chests of sea gold</b> with your ship', tip: 'Sink a ship, then sail over the glowing chest it leaves behind.' } ] },
      { id: 'ch2_m3', title: 'RUM FOR THE KEEPER', giver: 'ned',
        brief: 'The keeper of the little light on the sand owes me favours and drinks like a fish. He watches every sail that passes. Bring him a cask of my best and he\'ll tell you where the Commodore drops anchor.',
        pass: 'The keeper\'s word came back on the tide: the Commodore has turned his coat. He flies Blackwake\'s black flag now.',
        steps: [
          { type: 'cask', from: 'ned', to: 'sandbar_lh', r: 30, item: 'A CASK OF RUM', clue: { kind: 'riddle', title: 'NED\'S DIRECTIONS', who: 'ned',
            text: 'Sail to the lamp that stands on sand,<br>where the water\'s too shallow for a proper ship to sleep.<br>Its door looks back at the docks.<br>Bring the cask close enough to smell the smoke.' },
            obj: 'Run <b>the rum cask</b> to the keeper of the lamp', tip: 'The keeper\'s lamp is a short stone tower out on the sand, just off the docks.' } ] },
      { id: 'ch2_m4', title: 'THE COMMODORE\'S COLOURS', giver: 'redcoat',
        brief: 'So it\'s true. The <b>Commodore</b> turned his coat. He sails his rounds of the island like he owns it, and now he flies a black flag with Blackwake\'s mark. Sink him.',
        pass: 'Down he goes, black flag and all! Every prize in that hold is back in the sea where honest pirates can fish it.',
        steps: [
          { type: 'boss', clue: { kind: 'map', title: 'THE KEEPER\'S SIGNAL',
            text: 'He comes every few turns of the glass,<br>big as a church and twice as loud,<br>a black flag where his colours should be.<br>Bring friends, or bring a lot of cannonballs.' },
            obj: 'Sink <b>the Commodore</b> under his black flag', tip: 'Stay out at sea. A banner tells the whole harbor when the Commodore sails in.' } ] },
      { id: 'ch2_m5', title: 'THE WET CHART', giver: 'redcoat',
        brief: 'Something floated up from the Commodore\'s wreck, wrapped in oilcloth. A chart, I\'d bet my beard. Fish it out and get it to Ned before Blackwake\'s rowboats find it.',
        pass: 'Blackwake\'s own chart. And it\'s no sea chart at all.',
        steps: [
          { type: 'seagold', n: 1, clue: { kind: 'note', title: 'REDCOAT\'S NOTE',
            text: 'Oilcloth floats with the coin.<br>Haul up the next chest you find on the waves:<br>the chart will be tangled in it.' },
            obj: 'Haul <b>a chest</b> out of the sea', tip: 'Any floating chest will do. The chart is tangled in the netting.' },
          { type: 'deliver', to: 'ned', item: 'THE WET CHART', clue: { kind: 'riddle', title: 'WRITTEN ON THE OILCLOTH',
            text: 'Dry me by the brightest beard on the hill,<br>where a fence trades in old maps and brass scales.' },
            obj: 'Bring <b>the wet chart</b> to the one who reads ship marks' } ] },
    ],
    end: { who: 'ned', title: 'CHAPTER 2 COMPLETE',
      quote: 'Look here. This isn\'t a sea chart, it\'s a land chart. Blackwake marked trails through the <b>jungle</b>, out to the far ends of the island, and every trail ends in the same little skull. They\'re hunting something bigger than our gold. Get some sleep, matey. We follow this chart next.',
      banner: 'CHAPTER 3 · THE JUNGLE CHART · coming soon' } },
  { id: 'ch3', n: 3, title: 'THE JUNGLE CHART', soon: true, teaser: 'A captured chart leads to the far ends of the island.' },
  { id: 'ch4', n: 4, title: 'THE GOLDEN IDOL', soon: true, teaser: 'Blackwake wants the idol too. Skull Peak decides who gets it.' },
];

// ---- pure rules ----
export const playable = () => CHAPTERS.filter(c => !c.soon && Array.isArray(c.missions) && c.missions.length);
export const MISSIONS = playable().flatMap(c => c.missions.map((m, i) => ({ ...m, chapter: c.id, chapterN: c.n, chapterTitle: c.title, i, last: i === c.missions.length - 1 })));
export const missionIndex = (id) => MISSIONS.findIndex(m => m.id === id);
// p = progress { done: [mission ids], cur: mission id | null, s: step index }
export function nextMission(p = {}) { const done = new Set(p.done || []); return MISSIONS.find(m => !done.has(m.id)) || null; }
export function currentStep(p = {}) { const m = MISSIONS.find(x => x.id === p.cur); if (!m) return null; const s = m.steps[p.s | 0]; return s ? { m, s, i: p.s | 0 } : null; }
// advance after a step completes: { p, missionDone, chapterDone }
export function advance(p = {}) { const m = MISSIONS.find(x => x.id === p.cur); if (!m) return { p, missionDone: false, chapterDone: false };
  const s = (p.s | 0) + 1; if (s < m.steps.length) return { p: { ...p, s }, missionDone: false, chapterDone: false };
  const done = [...new Set([...(p.done || []), m.id])]; return { p: { ...p, done, cur: null, s: 0 }, missionDone: true, chapterDone: m.last, mission: m }; }
export function chapterLog(p = {}) { const done = new Set(p.done || []);
  return CHAPTERS.map(c => { if (c.soon || !c.missions?.length) return { id: c.id, n: c.n, title: c.title, teaser: c.teaser, state: 'soon' };
    const n = c.missions.filter(m => done.has(m.id)).length; return { id: c.id, n: c.n, title: c.title, teaser: c.teaser, state: n === c.missions.length ? 'done' : n || p.cur?.startsWith?.(c.id + '_') ? 'current' : 'next', doneN: n, total: c.missions.length }; }); }
// a step is "stuck" (the optional map pin may be offered) after HINT_AFTER_S seconds on it
export const hintReady = (since, now) => !!since && now - since >= HINT_AFTER_S * 1000;
// guard: nothing crypto in the story text (BANKSY Nov 29)
export const BANNED_WORDS = /\b(rug|rugs|rugged|rug pull\w*|wallet\w*|crypto|token\w*|memecoin\w*|pump\.fun|solana|nft)\b/i;
export function storyText() { const out = []; for (const c of CHAPTERS) { out.push(c.title, c.teaser); if (c.end) out.push(c.end.quote, c.end.title, c.end.banner);
  for (const m of c.missions || []) { out.push(m.title, m.brief, m.pass); for (const s of m.steps) out.push(s.obj, s.label || '', s.clue?.title || '', s.clue?.text || '', s.item || '', s.find || '', s.tip || ''); } } return out.join('\n'); }
