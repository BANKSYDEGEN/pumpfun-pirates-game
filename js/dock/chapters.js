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
// [ch3+] generic, data-driven steps (BANKSY 2:57 AM "Make them more intricate as go on" · "Could add mini games too"):
//   use     { at: 'id regex', npc, say }  press E on an existing spot (an NPC, a chest, an altar). With `say` the story card answers (npc = a
//                                       story NPC id below) and the spot's own action is skipped; without it the spot's normal action runs too
//   event   { ev, match: { key: 'regex' }, n }  n matching window events from a game feature (fishing, stalker kills, a zipline ride, …)
//   game    { game, diff, at }          a mini-game (js/dock/miniGames.js): at = an id regex (E on that spot), 'poi:<id>' or [x, z] (a story
//                                       spot there), none = PLAY from the clue card. Pays nothing; 3 fails = SKIP (+1:00 on the chapter clock)
//   choice  { flag, options: [{ label, value, say }] }  a branch: sets flags[flag] = value; later steps with when: 'flag=value' only run on that branch
//   frags   { parts: [{ at, label, find }] }  collect every part, in any order (one story spot moves to the nearest part left)
// any step: when: 'flag=value' (skipped unless the flag matches) · limit: seconds (too slow = the step restarts) · noKo: true (knocked down =
// the step restarts) · at for search may also be 'poi:<id>' or an id regex. Fights may carry waves: [3, 2] + boss: { hp, name } (phases).
export const STEP_TYPES = ['talk', 'dig', 'wager', 'deliver', 'sell', 'fight', 'search', 'sink', 'boss', 'seagold', 'cask', 'use', 'event', 'game', 'choice', 'frags'];
// story-only NPCs (no new figure in the world: they live on existing spots, e.g. Old Mossbeard's camp, Grandpa Gill's dock). Portrait = an NFT.
export const NPCS = {
  mossbeard: { id: 'mossbeard', name: 'OLD MOSSBEARD', role: 'THE JUNGLE TRAILHEAD', nft: 212, at: '^jungle_mossbeard$', letter: 'M' },
  gill: { id: 'gill', name: 'GRANDPA GILL', role: 'THE LAGOON DOCK', nft: 57, at: '^lagoon_gill$', letter: 'L' },
  vane: { id: 'vane', name: 'CAPTAIN VANE', role: "BLACKWAKE'S CAPTAIN", nft: 13, letter: 'V' },
  // [ch5] BANKSY Dec 7 12:36 PM: different characters start certain chapters, placed around the map
  wren: { id: 'wren', name: 'WIDOW WREN', role: 'THE WATERFALL', nft: 88, at: 'poi:falls', letter: 'W' },
};
export const stepOk = (s, p = {}) => { if (!s?.when) return true; const [k, v] = String(s.when).split('='); return String((p.flags || {})[k] ?? '') === v; };
export function firstStep(m, p = {}, from = 0) { for (let i = from; i < m.steps.length; i++) if (stepOk(m.steps[i], p)) return i; return m.steps.length; }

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
      { id: 'ch2_m1', title: 'BLACK SAILS', giver: 'goldie',
        brief: 'Ned read the manifest. Every prize the <b>Blackwake Raiders</b> took is riding in the holds of their ships, and those ships prowl my harbor dressed up as honest traders. Time to send a few of them to the bottom.',
        pass: 'Three hulls on the seabed. Blackwake will feel that by morning.',
        steps: [
          { type: 'sink', n: 3, clue: { kind: 'riddle', title: 'REDCOAT\'S OLD SEA SONG',
            text: 'They fly no colours you would salute,<br>they prowl where the anchors drop.<br>Three hulls to the crabs, me hearty,<br>and the gulls will tell you when to stop.' },
            obj: 'Send <b>3 Blackwake ships</b> to the bottom', tip: 'Take your ship out past the docks. Any ship that fires on you is crewed by Blackwake.' } ] },
      { id: 'ch2_m2', title: 'SCOOP THE SPILL', giver: 'goldie',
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
      { id: 'ch2_m5', title: 'THE WET CHART', giver: 'goldie',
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
      banner: 'CHAPTER 3 · THE JUNGLE CHART · talk to Cap\'n Redcoat' } },
  // ---- CHAPTER 3 (Dec 7 2026): the jungle. Ramp 1: multi-part missions + clues that only make sense when you put TWO hints together.
  //      Mini-games: TIE THE KNOT (Hangman's Bridge), PICK THE LOCK (the ruin chest). ----
  { id: 'ch3', n: 3, title: 'THE JUNGLE CHART', teaser: 'A captured chart leads to the far ends of the island.',
    missions: [
      { id: 'ch3_m1', title: 'THE MAN WHO DRAWS TRAILS', giver: 'mossbeard',
        brief: 'Blackwake\'s chart is drawn by a careful hand, but the ink stops at the edge of town. Somebody out there knows these trails better than Blackwake does. Find where their first mark is cut, then find the man who can read it.',
        pass: 'Mossbeard\'s in. Says he walked these trails before Blackwake could spell "jungle".',
        steps: [
          { type: 'search', at: 'poi:gate', r: 4, label: 'SEARCH · A CARVED MARK', find: 'A SKULL CUT INTO THE POST', clue: { kind: 'riddle', title: 'TWO MARKS ON THE CHART', who: 'ned',
            text: 'The first mark: a <b>door with no house</b>.<br>The second: <b>two roads</b> leaving it, A and B.<br>Put them together and you\'ll find where the town ends<br>and Blackwake\'s trail begins. Look for a skull in the wood.' },
            obj: 'Find <b>Blackwake\'s first mark</b> where the town ends', tip: 'The town has a gate where the jungle trails start. Search its posts.' },
          { type: 'use', at: '^jungle_mossbeard$', npc: 'mossbeard', say: 'A skull on the gate post, eh? That\'s Blackwake\'s trail mark. I lost four journal pages on that trail when their scouts chased me off. Find me what they wrote over my pages, and I\'ll read you their chart.',
            clue: { kind: 'note', title: 'SCRATCHED UNDER THE SKULL', text: 'Under the skull, someone scratched a warning:<br><b>"Mind the old man with moss in his beard.<br>He camps where the trail is born, by a cold fire."</b>' },
            obj: 'Find the old man <b>who camps where the trail is born</b>', tip: 'Follow the jungle trail from the gate. Old Mossbeard camps by the trailhead.' } ] },
      { id: 'ch3_m2', title: 'PAGES IN THE GREEN', giver: 'mossbeard',
        brief: 'My four pages are still out on the trail, pinned where I dropped them. Blackwake\'s scouts marked every one. Bring me three of their marks, any order, and keep low. Blackwake left scouts in the temple ruins to guard his trail.',
        pass: 'Three marks, three numbers: 3, 1, 4. That\'s no map. That\'s a <b>lock</b>.',
        steps: [
          { type: 'frags', clue: { kind: 'note', title: 'MOSSBEARD\'S PAGES', who: 'mossbeard',
            text: 'Page one hangs where the trail first climbs.<br>Page two sleeps by the toppled stone face.<br>Pages three and four are deeper, where the vines eat the walls.<br>Blackwake left a <b>number</b> scratched beside each one.' },
            need: 3, parts: [{ at: '^jungle_page_0$', off: [1.4, 0], label: 'SEARCH · A SCRATCHED NUMBER', find: 'THE NUMBER 3' }, { at: '^jungle_page_1$', off: [1.4, 0], label: 'SEARCH · A SCRATCHED NUMBER', find: 'THE NUMBER 1' },
              { at: '^jungle_page_2$', off: [1.4, 0], label: 'SEARCH · A SCRATCHED NUMBER', find: 'THE NUMBER 4' }, { at: '^jungle_page_3$', off: [1.4, 0], label: 'SEARCH · A SCRATCHED NUMBER', find: 'THE NUMBER 1 AGAIN' }],
            obj: 'Find <b>Blackwake\'s marks</b> by Mossbeard\'s lost pages' },
          { type: 'event', ev: 'pfp-pve-kill', match: { kind: '^stalker$' }, n: 2, count: 'SCOUTS', clue: { kind: 'note', title: 'MOSSBEARD, SHOUTING', who: 'mossbeard',
            text: 'Blackwake’s <b>scouts</b> know you found the trail.<br>They won\'t let you walk out of the ruins with those numbers.<br>Put two of them down and they\'ll think twice.' },
            obj: 'Drive off the <b>Blackwake’s scouts</b>', tip: 'Blackwake’s scouts patrol the temple ruins. Your blade or musket works on them.' } ] },
      { id: 'ch3_m3', title: 'HANGMAN\'S KNOTS', giver: 'mossbeard',
        brief: 'Blackwake\'s chart crosses a gorge on a rope bridge, and they cut the knots behind them so nobody could follow. Find the bridge, and if your knots hold, follow the trail across.',
        pass: 'Holds like a sailor\'s handshake. Blackwake didn\'t count on anyone who can tie a knot.',
        steps: [
          { type: 'search', at: 'poi:bridge', r: 5, label: 'SEARCH · CUT ROPES', find: 'FRAYED KNOTS, CUT WITH A BLADE', clue: { kind: 'riddle', title: 'MOSSBEARD\'S RHYME',
            text: 'The ground falls away and the river roars,<br>the planks swing and the hemp sings.<br>The hangman\'s name is on it, but nobody hangs there.<br>Look where Blackwake\'s blade bit the rope.' },
            obj: 'Find where Blackwake <b>cut the ropes</b>', tip: 'A rope bridge hangs over the gorge. Search its ends.' },
          { type: 'game', game: 'rope', diff: 1, at: 'poi:bridge', r: 5, label: 'TIE THE KNOT', title: 'TIE THE BRIDGE KNOT', clue: { kind: 'note', title: 'MOSSBEARD\'S KNOT', who: 'mossbeard',
            text: 'Over, under, round and through.<br>Follow the arrows like you\'re pulling the rope yourself.<br>Miss a turn and the knot slips. It\'s only rope: try again.' },
            obj: '<b>Tie the knot</b> so the bridge holds' } ] },
      { id: 'ch3_m4', title: 'THE LOCK AND THE LINE', giver: 'mossbeard',
        brief: 'Three, one, four. There\'s a chest in the ruins with a lock that turns three times. Blackwake set the numbers. You set the pins. And when it\'s open, don\'t walk home. Blackwake\'s scouts leave the jungle the fast way.',
        pass: 'Look at you, flying in like a gull with a grudge.',
        steps: [
          { type: 'game', game: 'lockpick', diff: 1, at: '^jungle_ruin_chest$', title: 'PICK THE RUIN CHEST', clue: { kind: 'riddle', title: 'THE THREE NUMBERS',
            text: 'Three, one, four, the pins fall in turn.<br>Cross the brass bands in the floor and watch for the darts.<br>The chest waits under the stone that once wore gold.' },
            obj: 'Cross the <b>temple traps</b> and pick the chest lock', tip: 'Use the stone doorway and cross each brass band before reaching the altar. The roof route cannot open the chest.' },
          { type: 'event', ev: 'pfp-zip-land', n: 1, clue: { kind: 'note', title: 'INSIDE THE CHEST',
            text: 'No gold. Just a scrap: <b>"Scouts don\'t walk. Ride the line down from the high place, then report to Gallows."</b><br>Blackwake leaves the jungle on a <b>zipline</b>. So can you.' },
            obj: 'Leave the way Blackwake\'s scouts do: <b>ride a zipline</b>', tip: 'Look for the brass pulley on the northeast tower of Hilltop Fort. Use the launch prompt, then stay on the line until you land. Any full ride counts.' } ] },
      { id: 'ch3_m5', title: 'THE LANTERN ON GALLOWS HILL', giver: 'mossbeard',
        brief: '"Report to Gallows." Blackwake\'s scouts signal from the old ruins on the hill where pirates were hanged. Find their lantern before it\'s lit tonight.',
        pass: 'The lantern\'s out, and the jungle\'s ours again. But that skull on the chart, matey… it\'s not a mark. It\'s a <b>mountain</b>.',
        steps: [
          { type: 'search', at: 'poi:gallows', r: 6, label: 'SEARCH · A SHUTTERED LANTERN', find: 'BLACKWAKE\'S SIGNAL LANTERN', clue: { kind: 'riddle', title: 'TWO HALVES OF A RHYME',
            text: 'From the scout\'s scrap: <b>"Where the rope once did its work…"</b><br>From Mossbeard\'s memory: <b>"…and the ruins look down on the town."</b><br>Put them together. The lantern waits at the top.' },
            obj: 'Find <b>Blackwake\'s signal lantern</b>', tip: 'Gallows Hill has old ruins on top. Search them.' },
          { type: 'talk', who: 'redcoat', say: 'A signal lantern on Gallows Hill. They\'ve been watching my plaza from up there the whole time. Well done, matey.', clue: { kind: 'note', title: 'MOSSBEARD\'S NOTE', who: 'mossbeard',
            text: 'Take the lantern to the captain who started all this,<br>the one in the red coat on the plaza.<br>Tell him the chart\'s skull is no mark at all.' },
            obj: 'Bring the lantern to <b>the captain in the red coat</b>' } ] },
    ],
    end: { who: 'mossbeard', title: 'CHAPTER 3 COMPLETE',
      quote: 'The skull on Blackwake\'s chart is <b>Skull Peak</b>, and under it the old <b>Golden Idol</b> sleeps on its altar. Blackwake wants it. Go and ask <b>Grandpa Gill</b> at the lagoon about the night the idol was hidden. He was there. He never talks about it sober.',
      banner: 'CHAPTER 4 · THE GOLDEN IDOL · talk to Cap\'n Redcoat' } },
  // ---- CHAPTER 4 (Dec 7 2026): the idol. Ramp 2: BRANCHES (two ways to finish a mission, your choice is remembered for later chapters) +
  //      timed / no-knockdown challenges. Mini-games: REEL IT IN (Gill's lagoon), HIGH OR LOW (the dice branch). The idol here is STORY ONLY:
  //      nothing grants the inventory Golden Idol (that stays the 21-shard altar forge). ----
  { id: 'ch4', n: 4, title: 'THE GOLDEN IDOL', teaser: 'Blackwake wants the idol too. Skull Peak decides who gets it.',
    missions: [
      { id: 'ch4_m1', title: 'A TALE FOR A FISH', giver: 'gill',
        brief: 'You want the story of the idol? Hah. Every fool wants the story. I\'ll tell it to the one who lands <b>Old Whiskers</b>, the fish that\'s been stealing my bait for thirty years. My dock, my rules.',
        pass: 'Look at the size of him! Fine, fine. Sit down. I\'ll tell it once.',
        steps: [
          { type: 'game', game: 'reel', diff: 1, at: '^lagoon_fish$', title: 'LAND OLD WHISKERS', clue: { kind: 'riddle', title: 'GILL\'S FISHING RHYME', who: 'gill',
            text: 'Cast where the planks run out over the green water,<br>where my chair waits and my bait goes missing.<br>When he bites, don\'t yank. <b>Hold, ease, hold.</b>' },
            obj: '<b>Land Old Whiskers</b> from Gill\'s dock', tip: 'Press E where you cast a line on Grandpa Gill\'s dock at the lagoon.' },
          { type: 'use', at: '^lagoon_gill$', npc: 'gill', say: 'Forty years back, the old crew hid the <b>Golden Idol</b> under Skull Peak and locked the altar with a <b>key</b>. Then they cursed themselves to guard it. The cursed captains still walk the Coliseum, and one of them carries that key. Blackwake knows it too.',
            clue: { kind: 'note', title: 'GILL, WAVING', who: 'gill', text: 'Bring that fish here, then.<br>Gill keeps his promises, and he keeps his stories behind his teeth until he gets paid.' },
            obj: 'Hear <b>Grandpa Gill\'s tale</b>' } ] },
      { id: 'ch4_m2', title: 'THE CURSED KEY', giver: 'gill',
        brief: 'Two ways to get that key, and I\'ve seen both done. Fight the cursed captain who carries it, or win it off the old dice-ghost who guards his purse. Steel or luck. Your choice, and choices get remembered on this island.',
        pass: 'An iron key, cold as a grave. That opens the altar under the skull.',
        steps: [
          { type: 'choice', flag: 'key', clue: { kind: 'note', title: 'STEEL OR LUCK', who: 'gill',
            text: '<b>Steel:</b> the cursed captains rise in the Coliseum when the horde comes. Put one down and take his key.<br><b>Luck:</b> the dice-ghost plays high or low with anyone foolish enough to sit with him.' },
            options: [{ label: 'STEEL', value: 'blade', say: 'Ha! A fighter. Take a good blade into the Coliseum and wait for the horde.' }, { label: 'LUCK', value: 'dice', say: 'A gambler. The ghost cheats, mind. Watch the die, not his face.' }],
            obj: 'Choose: <b>steel</b> or <b>luck</b>' },
          { type: 'event', when: 'key=blade', ev: 'pfp-pve-kill', match: { kind: '^captain$' }, n: 1, count: 'CURSED CAPTAINS', clue: { kind: 'riddle', title: 'STEEL', who: 'gill',
            text: 'Where the crowd once roared for blood and sand,<br>the dead come back in waves.<br>The ones in the captains\' coats come last.<br>One of them is carrying my key.' },
            obj: 'Defeat a <b>cursed captain</b> for his key', tip: 'Cursed captains come in the later waves of the Coliseum horde. Start the horde in the Coliseum and survive.' },
          { type: 'game', when: 'key=dice', game: 'dice', diff: 2, title: 'THE DICE-GHOST', clue: { kind: 'note', title: 'LUCK', who: 'gill',
            text: 'He rolls, you call it: <b>higher</b> or <b>lower</b>.<br>Three right in a row and he pays out his key.<br>Lose and he laughs, and you sit down again.' },
            obj: 'Beat the <b>dice-ghost</b> at high or low' } ] },
      { id: 'ch4_m3', title: 'RUN FOR THE SKULL', giver: 'gill',
        brief: 'Blackwake heard you got the key. Their scouts are already climbing to the skull. Get to the altar before they do, and don\'t you dare get knocked down on the way: a cursed key goes cold if it hits the dirt.',
        pass: 'You beat them up the mountain. Now, let\'s see what that key opens.',
        steps: [
          { type: 'use', at: '^skull_idol_altar$', limit: 480, noKo: true, say: 'The key turns. The stone groans open. Inside… an empty cradle, still warm from the gold that sat there. And fresh boot-prints in the dust, Blackwake\'s hobnails. They got here first.',
            clue: { kind: 'riddle', title: 'GILL\'S WARNING', who: 'gill',
            text: 'Climb till the mountain grins at you,<br>walk into its mouth, and keep going to the back.<br>Eight turns of the glass. <b>Don\'t fall. Don\'t stop.</b>' },
            obj: 'Reach <b>the altar inside the skull</b> in time, without being knocked down', tip: 'Skull Peak has a cave you can walk into. The altar is at the very back.' } ] },
      { id: 'ch4_m4', title: 'BOOT-PRINTS IN THE DUST', giver: 'gill',
        brief: 'Blackwake took the idol, but they left tracks. Follow them out of the cave. Then decide: run and tell Redcoat, or keep it between you and the mountain.',
        pass: 'Whatever you chose, matey, Blackwake\'s captain will hear about it. He sent word: he wants to meet you at the battery.',
        steps: [
          { type: 'search', at: '^cave$', r: 4, off: [0, -2], label: 'SEARCH · BOOT-PRINTS', find: 'HOBNAILED BOOTS, HEADING FOR THE SEA', clue: { kind: 'note', title: 'IN THE DUST', who: 'gill',
            text: 'Hobnails, heavy with gold.<br>They lead back out through the <b>mouth of the skull</b>.<br>Read them before the wind takes them.' },
            obj: 'Read the <b>boot-prints</b> at the cave mouth', tip: 'Stand between the lower teeth of Skull Peak. Search by the entrance before heading to the altar.' },
          { type: 'choice', flag: 'ally', clue: { kind: 'note', title: 'WHO DO YOU TELL?', who: 'gill',
            text: '<b>Tell Redcoat:</b> he\'ll want to bring his crew, and Blackwake will know you\'re his.<br><b>Keep it quiet:</b> watch from the lookout and trust nobody yet.' },
            options: [{ label: 'TELL REDCOAT', value: 'redcoat' }, { label: 'KEEP IT QUIET', value: 'alone' }], obj: 'Decide who learns about the idol' },
          { type: 'talk', when: 'ally=redcoat', who: 'redcoat', say: 'They took the idol? Then they\'ll want to sell it far from here. My crew is yours when the time comes. Remember that.',
            clue: { kind: 'note', title: 'TO THE PLAZA', text: 'Red coat, black beard, a plaza full of gossip.<br>Tell him before anyone else does.' }, obj: 'Tell <b>Redcoat</b> about the idol' },
          { type: 'search', when: 'ally=alone', at: 'poi:skullpeak', r: 8, label: 'WATCH · THE SEA', find: 'A BLACK-SAILED SLOOP, SLIPPING AWAY', clue: { kind: 'note', title: 'TRUST NOBODY',
            text: 'From the top of the skull you can see every sail on the water.<br>Find a quiet spot up there and watch where Blackwake runs.' }, obj: 'Watch <b>from the skull</b> where Blackwake runs' } ] },
      { id: 'ch4_m5', title: 'CAPTAIN VANE\'S DUEL', giver: 'goldie',
        brief: 'Blackwake\'s captain, <b>Vane</b>, wants you at my battery. He brought friends, and he says the duel ends when one of you can\'t stand. I\'ve seen him fight. Don\'t let it drag on.',
        pass: 'Vane went over the wall and into the sea. He dropped something on the way down.',
        steps: [
          { type: 'fight', who: 'goldie', waves: [2, 1], boss: { hp: 200, name: 'CAPTAIN VANE' }, limit: 240, foe: 'Captain Vane and his crew',
            say: 'There he is. Vane, in the black coat, with two of his raiders. Beat the raiders, then the captain. You\'ve got four minutes before the rest of his crew climbs up.',
            clue: { kind: 'note', title: 'A CHALLENGE, NAILED TO THE BATTERY', who: 'vane',
            text: '<b>"To the meddler with the key.<br>Come to the cannons on the headland. Bring a blade.<br>Come alone, or come with Redcoat. I\'ll beat you either way."</b>' },
            obj: 'Duel <b>Captain Vane</b> at the battery', tip: 'Goldie the lookout keeps watch at the cannon headland. Talk to her to start the duel.' } ] },
    ],
    end: { who: 'gill', title: 'CHAPTER 4 COMPLETE',
      quote: 'You fight well, for a meddler. But the idol\'s already gone. The Commodore was only a decoy. Blackwake\'s real treasury is a <b>drowned vault</b> somewhere under this island, and only three people know where. I\'m one. Good luck finding the other two.',
      banner: 'CHAPTER 5 · THE DROWNED VAULT · talk to Cap\'n Redcoat' } },
  // ---- CHAPTER 5 (Dec 7 2026): the vault. Ramp 3: multi-location puzzles (3 fragments, any order), a symbol cipher read off the world,
  //      an escort on a clock (no knockdowns), mixed land + sea. Mini-games: CIPHER WHEEL, CANNON PRACTICE, HOT OR COLD. ----
  { id: 'ch5', n: 5, title: 'THE DROWNED VAULT', teaser: 'Blackwake\'s treasury lies under the island. Three people know where.',
    missions: [
      { id: 'ch5_m1', title: 'THREE WHO KNOW', giver: 'wren',
        brief: 'Vane says three people know where Blackwake\'s vault is. He\'s one. The other two were his old crew, and they hid their halves of the secret the old way: a <b>symbol</b> scratched somewhere only a sailor would sit. Find all three marks. Any order you like.',
        pass: 'An anchor, a moon and a skull. Now we need the order they go in.',
        steps: [
          { type: 'frags', clue: { kind: 'riddle', title: 'THREE PLACES A SAILOR SITS',
            text: '<b>One</b> sits where the water never stops falling.<br><b>One</b> sits in the fisherman\'s cave, behind the green water.<br><b>One</b> sits where the villagers draw their water and make their wishes.<br>Each left a symbol. Find all three, any order.' },
            parts: [{ at: 'poi:falls', r: 6, label: 'SEARCH · A SCRATCHED SYMBOL', find: 'A MOON ☾, BY THE FALLING WATER' }, { at: '^lagoon_grotto$', off: [1.6, 0], label: 'SEARCH · A SCRATCHED SYMBOL', find: 'AN ANCHOR ⚓, IN THE GROTTO' },
              { at: ['^cottage_well$', '^wish_fountain$', 'poi:gate'], off: [1.6, 0], label: 'SEARCH · A SCRATCHED SYMBOL', find: 'A SKULL ☠, BY THE WELL' }],
            obj: 'Find <b>three scratched symbols</b>, any order', tip: 'The waterfall, Grandpa Gill\'s grotto at the lagoon, and the village well (or the wishing fountain). You may need to swim.' } ] },
      { id: 'ch5_m2', title: 'THE CIPHER WHEEL', giver: 'ned',
        brief: 'I\'ve got an old Blackwake cipher wheel from a fence job years back. Three symbols, one order. The order\'s written in the world, if you know how to look: water falls <b>down</b>, after all.',
        pass: 'Moon, anchor, skull. The wheel clicks. It points at a cove the smugglers used, and to a trader who still keeps their ledger.',
        steps: [
          { type: 'game', game: 'cipher', diff: 2, symbols: ['☠', '⚓', '☾', '✦', '⚔', '♆'], answer: ['☾', '⚓', '☠'], title: 'NED\'S CIPHER WHEEL', clue: { kind: 'riddle', title: 'HOW THE WATER READS IT', who: 'ned',
            text: 'The moon hangs above the falls,<br>the anchor rests below the water,<br>and the skull lies deepest of all, in the ground.<br>Turn the wheel from <b>highest to lowest</b>.' },
            obj: 'Set <b>the cipher wheel</b> in the right order', tip: 'Highest to lowest: the moon (sky), then the anchor (water), then the skull (ground).' } ] },
      { id: 'ch5_m3', title: 'THE LEDGER AND THE WITNESS', giver: 'ned',
        brief: 'The Treasure Trader keeps Blackwake\'s ledger under the counter. She\'ll only open it for a customer. Sell her something shiny. Then there\'s a witness hiding in her back room, a Blackwake deserter. Get him to me alive and on his feet.',
        pass: 'He talked. The vault\'s under the smugglers\' cove, and Blackwake moves their gold by sea at night. We hit both.',
        steps: [
          { type: 'sell', shop: 'antiques', clue: { kind: 'note', title: 'NED\'S NOTE', who: 'ned',
            text: 'The trader who buys <b>old gold and odd treasure</b> keeps her stall near the market.<br>Sell her anything. While she counts, read the ledger.' },
            obj: 'Sell something to <b>the treasure trader</b>', hint: { find: '^invshop_antiques$' } },
          { type: 'deliver', to: 'ned', item: 'THE DESERTER', limit: 300, noKo: true, clue: { kind: 'note', title: 'THE LEDGER, ONE LINE',
            text: '<b>"Paid: one deserter, to keep quiet. Hidden: the back room."</b><br>He\'s terrified. Walk him to the fence on the hill before Blackwake finds him.<br>Five minutes. <b>If you get knocked down, he bolts.</b>' },
            obj: 'Escort <b>the deserter</b> to the fence, without getting knocked down' } ] },
      { id: 'ch5_m4', title: 'GUNS ON THE HEADLAND', giver: 'goldie',
        brief: 'Blackwake moves the vault gold by sea, in little gun-sloops. First, get your eye in on my battery. Then take your ship out and sink two of their sloops, and fish out whatever they drop.',
        pass: 'Two sloops down and their gold in your hold. Now they\'ll have to empty the vault in a hurry. Let\'s be there when they do.',
        steps: [
          { type: 'game', game: 'cannon', diff: 2, at: [218, 222], r: 3.5, label: 'FIRE THE BATTERY GUN', title: 'CANNON PRACTICE', clue: { kind: 'note', title: 'GOLDIE\'S ORDERS', who: 'goldie',
            text: 'The battery gun on my headland, by the fight pit.<br>Three hits on the target hulk from five shots,<br>or I\'m not letting you near a real one.' },
            obj: 'Hit the target with <b>the battery gun</b>' },
          { type: 'sink', n: 2, clue: { kind: 'riddle', title: 'GOLDIE\'S SPYGLASS', who: 'goldie',
            text: 'Low hulls, quick sails, guns on the rail.<br>They hug the island coming round to the cove.<br>Two of them to the bottom.' },
            obj: 'Sink <b>2 Blackwake sloops</b>', tip: 'Any harbor AI ship counts. Get your ship out to sea.' },
          { type: 'seagold', n: 1, clue: { kind: 'note', title: 'GOLDIE', who: 'goldie', text: 'They\'re carrying vault gold.<br>Fish one chest out of the water before it sinks.' },
            obj: 'Scoop <b>a chest</b> from a sunk sloop', tip: 'Sail over the glowing chest a sunk ship leaves.' } ] },
      { id: 'ch5_m5', title: 'THE DROWNED VAULT', giver: 'ned',
        brief: 'The deserter drew it in the dirt: the vault door is buried under the sand of the smugglers\' cove, and the sand moves with every tide. You\'ll have to feel your way to it.',
        pass: 'The vault\'s open… and half empty. Blackwake moved the best of it already. But they left their orders behind.',
        steps: [
          { type: 'game', game: 'hotcold', diff: 2, at: 'poi:cove', r: 7, label: 'PROBE THE SAND', title: 'FIND THE VAULT DOOR', clue: { kind: 'riddle', title: 'THE DESERTER\'S DRAWING',
            text: 'Where smugglers once rowed in under the cliffs,<br>the sand eats a door every tide.<br>Probe the sand. It\'s <b>warm</b> when you\'re close.' },
            obj: 'Find <b>the vault door</b> under the sand', tip: 'Smugglers\' Cove is on the coast. Press E there to probe the sand.' },
          { type: 'search', at: 'poi:cove', r: 7, off: [2, 2], label: 'SEARCH · THE VAULT', find: 'BLACKWAKE\'S SEALED ORDERS', clue: { kind: 'note', title: 'INSIDE THE DOOR',
            text: 'Stairs, wet stone, an echo.<br>The vault is half empty, but a sealed letter sits on the last chest.<br>Grab it before the tide comes in.' },
            obj: 'Search <b>the vault</b>' } ] },
    ],
    end: { who: 'ned', title: 'CHAPTER 5 COMPLETE',
      quote: 'Blackwake\'s sealed orders. <b>"All crews, all ships, at the next new moon. We take the harbor."</b> Signed by Vane, and under his name, one more: <b>the Admiral</b>. Whoever that is, he\'s coming with everything they\'ve got. Get Redcoat. Get Goldie. Get Gill. We\'ll need all of them.',
      banner: 'CHAPTER 6 · BLACKWAKE\'S LAST STAND · talk to Cap\'n Redcoat' } },
  // ---- CHAPTER 6 (Dec 7 2026): the finale of the Blackwake arc. Ramp 4 (the most intricate): chained puzzles (a password from one mission
  //      opens the next), combined mechanics (canoe rapids -> swim behind the falls -> a shell game; wager -> a no-knockdown run; zipline
  //      straight into a fight), a 3-phase boss, and PAYOFFS for Chapter 4's choices (flags key = blade | dice, ally = redcoat | alone).
  //      Mini-games: SHOOT THE RAPIDS, FIND THE PEARL, PICK THE LOCK (hard). ----
  { id: 'ch6', n: 6, title: 'BLACKWAKE\'S LAST STAND', teaser: 'All of Blackwake comes for the harbor. Every friend you made is needed.',
    missions: [
      { id: 'ch6_m1', title: 'RALLY THE CREW', giver: 'redcoat',
        brief: 'New moon\'s in three nights, and the <b>Admiral</b> brings every Blackwake ship he has. We need everyone you\'ve met on this island. Old Gill. Old Mossbeard. And whoever you trust to stand next to you.',
        pass: 'That\'s a crew. A strange one, but a crew.',
        steps: [
          { type: 'use', at: '^lagoon_gill$', npc: 'gill', say: 'Blackwake took my idol and laughed about it in my own lagoon. Count me in. I know a river route nobody else remembers.',
            clue: { kind: 'note', title: 'REDCOAT\'S LIST · ONE', text: 'The old fisherman who told you the idol\'s tale.<br>He still owes Blackwake a grudge, and he still sits on his dock.' }, obj: 'Recruit <b>the old fisherman</b>' },
          { type: 'use', at: '^jungle_mossbeard$', npc: 'mossbeard', say: 'Ha! The trails are mine again thanks to you. I\'ll light the signal fires on Gallows when their sails show.',
            clue: { kind: 'note', title: 'REDCOAT\'S LIST · TWO', text: 'The trail man with moss in his beard.<br>He knows every path Blackwake will use to sneak in.' }, obj: 'Recruit <b>the trail man</b>' },
          { type: 'event', ev: 'pfp-crew', n: 1, clue: { kind: 'note', title: 'REDCOAT\'S LIST · THREE',
            text: 'Your own crew. Pick who sails and fights at your side,<br>and set them up for a long night.' }, obj: 'Set up <b>your own crew</b>', tip: 'Open your crew (the crew room or your crew loadout) and change who you bring along.' },
          { type: 'talk', when: 'ally=redcoat', who: 'redcoat', say: 'You told me about the idol when you could have kept it. My crew stands with you, every gun of it. That\'s a promise kept.',
            clue: { kind: 'note', title: 'AN OLD PROMISE', text: 'Redcoat said his crew would be yours when the time came.<br>The time came. Go and remind him.' }, obj: 'Remind <b>Redcoat</b> of his promise' },
          { type: 'talk', when: 'ally=alone', who: 'redcoat', say: 'You kept the idol from me. I\'d be lying if I said that didn\'t sting. But Blackwake\'s worse. My crew will fight. Just don\'t expect them early.',
            clue: { kind: 'note', title: 'A COLD SHOULDER', text: 'You kept the idol secret from Redcoat.<br>He\'ll still need convincing. Go and talk to him.' }, obj: 'Win back <b>Redcoat</b>' } ] },
      { id: 'ch6_m2', title: 'THE RIVER ROUTE', giver: 'gill',
        brief: 'Blackwake keeps a smuggler behind the waterfall, the one who knows the Admiral\'s <b>password</b>. You get there by the river, through the rocks, then you swim. Then you play his silly game, because he never talks to anyone who loses.',
        pass: 'The password is <b>"BLACK TIDE"</b>. That opens the Admiral\'s table.',
        steps: [
          { type: 'game', game: 'canoe', diff: 2, title: 'SHOOT THE RAPIDS', clue: { kind: 'map', title: 'GILL\'S RIVER MAP', who: 'gill',
            text: 'Left of the first boulder, right of the second,<br>and never, ever stop paddling.<br>When the water goes calm, you\'re there.' }, obj: '<b>Shoot the rapids</b> by canoe' },
          { type: 'search', at: 'poi:falls', r: 7, off: [0, -3], label: 'SEARCH · BEHIND THE FALLS', find: 'A SMUGGLER\'S HIDEOUT', clue: { kind: 'riddle', title: 'WHERE THE RIVER ENDS',
            text: 'The water falls like a curtain.<br>Swim into the pool and look for the dry stone behind it.<br>The smuggler hates visitors.' }, obj: 'Find the hideout <b>behind the falling water</b>', tip: 'Swim into the waterfall pool and search right behind the falls.' },
          { type: 'game', game: 'cups', diff: 2, title: 'THE SMUGGLER\'S PEARL', clue: { kind: 'note', title: 'THE SMUGGLER',
            text: '<b>"You want a password? Find my pearl.<br>Three cups. I move them fast. Don\'t blink."</b>' }, obj: 'Find <b>the smuggler\'s pearl</b>' } ] },
      { id: 'ch6_m3', title: 'THE ADMIRAL\'S TABLE', giver: 'ned',
        brief: 'The password gets you into the high-roller room, where the Admiral\'s dealer runs a table. Bet big so he takes you seriously. He\'ll slip you the Admiral\'s marked card. Then walk it to Goldie, fast and on your feet: half the casino works for Blackwake.',
        pass: 'The marked card shows the Admiral\'s plan: he lands on the battery first, by the high line. We\'ll be waiting.',
        steps: [
          { type: 'wager', need: 1000, clue: { kind: 'note', title: '"BLACK TIDE"', who: 'ned',
            text: 'Say the password at the door where the dice rattle,<br>then wager <b>1,000 Booty</b> at the tables, win or lose.<br>The dealer watches the big spenders.' }, obj: 'Wager like a high-roller at the tables', hint: { find: '^casino_' } },
          { type: 'game', when: 'key=blade', game: 'lockpick', diff: 1, title: 'THE DEALER\'S STRONGBOX', clue: { kind: 'note', title: 'THE CURSED KEY REMEMBERS', who: 'ned',
            text: 'Your cursed captain\'s key fits the dealer\'s strongbox. Almost.<br>A little jiggle and the marked card is yours.' }, obj: 'Open <b>the dealer\'s strongbox</b>' },
          { type: 'game', when: 'key=dice', game: 'dice', diff: 3, title: 'THE DICE-GHOST AGAIN', clue: { kind: 'note', title: 'AN OLD FRIEND', who: 'ned',
            text: 'The Admiral\'s dealer is the <b>dice-ghost</b>, and he remembers you.<br>Beat him at high or low one more time and he\'ll slip you the card. Out of respect.' }, obj: 'Beat <b>the dice-ghost</b> once more' },
          { type: 'deliver', to: 'goldie', item: 'THE MARKED CARD', limit: 420, noKo: true, clue: { kind: 'note', title: 'OUT THE BACK DOOR',
            text: 'Blackwake\'s people are watching the door.<br>Get the card to the lookout on the cannon headland.<br>Seven minutes. <b>Knocked down = they snatch it.</b>' }, obj: 'Get the card to <b>the lookout</b>, on your feet' } ] },
      { id: 'ch6_m4', title: 'DOWN THE HIGH LINE', giver: 'goldie',
        brief: 'The Admiral\'s vanguard lands on my battery from the high line. We hit them the same way: you come down a zipline right on top of them, then hold the pit through two waves.',
        pass: 'Vanguard\'s broken. Now the big one. His flagship is coming round the island.',
        steps: [
          { type: 'event', ev: 'pfp-zip-land', n: 1, limit: 600, clue: { kind: 'riddle', title: 'GOLDIE\'S SIGNAL',
            text: 'From the high ground, ride the line down,<br>and come out swinging.<br>Ten minutes before they\'re dug in.' }, obj: '<b>Ride a zipline</b> down into the fight', tip: 'Ride any zipline to the end, then get to Goldie\'s battery.' },
          { type: 'fight', who: 'goldie', waves: [3, 3], foe: 'the Admiral\'s vanguard', say: 'Here they come! Two waves of them. Hold the pit!',
            clue: { kind: 'note', title: 'HOLD THE PIT', who: 'goldie', text: 'You landed. Now get to the fight pit on the headland and tell me when you\'re ready.<br>Two waves. Don\'t leave the battery.' },
            obj: 'Hold <b>the battery pit</b> through two waves', tip: 'Talk to Goldie at the cannon headland to start the fight.' } ] },
      { id: 'ch6_m5', title: 'THE ADMIRAL\'S FLAGSHIP', giver: 'redcoat',
        brief: 'The Admiral sails the Commodore\'s old hull now, under Blackwake\'s black flag. Clear his two escorts, then sink the flagship.',
        pass: 'The flagship\'s burning! The Admiral got off in a boat and he\'s rowing for the battery. One last fight.',
        steps: [
          { type: 'sink', n: 2, clue: { kind: 'note', title: 'BROADSIDES', text: 'Two escorts ride ahead of the flagship.<br>Send them to the bottom first.' }, obj: 'Sink <b>2 escorts</b>', tip: 'Any harbor AI ship counts. Get your ship out to sea.' },
          { type: 'boss', clue: { kind: 'map', title: 'THE BLACK FLAG',
            text: 'The biggest hull on the water,<br>with Blackwake\'s black flag at the masthead.<br>When the banner calls him in, go for his guns.' }, obj: 'Sink <b>the Admiral\'s flagship</b>', tip: 'Stay out at sea. A banner tells everyone when the Commodore\'s hull sails in.' },
          { type: 'talk', when: 'ally=redcoat', who: 'redcoat', say: 'My crew fired the first broadside, just like I promised. Now finish it, matey.', clue: { kind: 'note', title: 'A FRIEND\'S GUNS', text: 'Redcoat\'s crew covered you the whole fight.<br>Go and thank him on the plaza.' }, obj: 'Thank <b>Redcoat</b>' },
          { type: 'talk', when: 'ally=alone', who: 'goldie', say: 'Redcoat\'s crew came late, like he said they would. You did most of that alone. Now finish it.', clue: { kind: 'note', title: 'ALONE AT SEA', text: 'You fought most of it alone.<br>Goldie watched it all from the headland. Report to her.' }, obj: 'Report to <b>the lookout</b>' } ] },
      { id: 'ch6_m6', title: 'BLACKWAKE\'S LAST STAND', giver: 'goldie',
        brief: 'The <b>Admiral</b> is on the battery with the last of Blackwake. Three waves, and then the man himself. When he falls, open his chest and take his seal to Redcoat.',
        pass: 'Blackwake is finished. The harbor is ours.',
        steps: [
          { type: 'fight', who: 'goldie', waves: [3, 2, 1], boss: { hp: 320, name: 'THE ADMIRAL' }, limit: 420, foe: 'the last of Blackwake', say: 'This is it. Three waves, then the Admiral. Seven minutes before the tide turns. For the harbor!',
            clue: { kind: 'riddle', title: 'THE LAST STAND', who: 'goldie', text: 'Where you first fought for the manifest,<br>you fight for everything.<br>Raiders, then raiders, then the man in the gold coat.' },
            obj: 'Defeat <b>the Admiral</b> and his crew', tip: 'Talk to Goldie at the cannon headland to start the fight.' },
          { type: 'game', game: 'lockpick', diff: 3, at: [224.5, 231], r: 3, label: 'PICK THE ADMIRAL\'S CHEST', title: 'THE ADMIRAL\'S CHEST', clue: { kind: 'note', title: 'A HEAVY CHEST',
            text: 'The Admiral dropped his sea-chest by the pit.<br>Four pins, each faster than the last.' }, obj: 'Open <b>the Admiral\'s chest</b>' },
          { type: 'deliver', to: 'redcoat', item: 'THE ADMIRAL\'S SEAL', clue: { kind: 'note', title: 'INSIDE THE CHEST',
            text: 'No idol. Just a heavy seal with a crest nobody here has ever seen:<br>a <b>ship with no crew</b>, sailing on a sea of fog.<br>Redcoat needs to see this.' }, obj: 'Bring <b>the Admiral\'s seal</b> to Redcoat' } ] },
    ],
    end: { who: 'redcoat', title: 'CHAPTER 6 COMPLETE',
      quote: 'Blackwake\'s done, and the harbor sleeps easy tonight. But this seal… a ship with no crew on a sea of fog. The old sailors call them the <b>Ghost Armada</b>. The Admiral wasn\'t the top of the ladder, matey. He was taking orders from somebody out there, past the fog. And that somebody will want the idol back.',
      banner: 'CHAPTER 7 · THE GHOST ARMADA · talk to Widow Wren' } },
  // Chapter 7 is appended: no earlier mission IDs or step indices change.
  { id: 'ch7', n: 7, title: 'THE GHOST ARMADA',
    teaser: 'A false light sends ships onto the rocks. Follow the wreck trail and find out who profits when the harbor calls them ghosts.',
    missions: [
      { id: 'ch7_m1', title: 'THE LIGHT THAT LIED', giver: 'wren',
        brief: "My husband's wreck never made sense. The light gave him clear water, but he struck the reef. Last night, a second lantern answered the harbor light. Find the two halves of the keeper's signal slate before somebody sends another crew onto the rocks.",
        pass: "The slate names the two signals. One marks safe water. One offers the wreck to whoever gets there first. Those ghosts have a salvage crew.",
        steps: [
          { type: 'frags', need: 2, parts: [
            { at: 'poi:lighthouse', r: 5, label: 'SEARCH · KEEPER’S STONE', find: 'LANTERN AND REEF MARKS' },
            { at: 'poi:gallows', r: 6, label: 'SEARCH · SIGNAL RUINS', find: 'ANCHOR AND MOON MARKS' },
          ], clue: { kind: 'riddle', title: 'THE KEEPER’S TWO WATCHES',
            text: 'One half stayed where the harbor light looks out to sea.<br>The other went where they used to hang smugglers.<br>Look at the foot of the light and among the hilltop ruins. Take both.' },
            obj: 'Recover <b>both halves of the signal slate</b>' },
          { type: 'game', game: 'cipher', at: 'poi:lighthouse', r: 5, symbols: ['☀', '⚓', '▲', '☾', '✦', '♆'], answer: ['☀', '▲', '⚓', '☾'],
            title: 'THE KEEPER’S SIGNAL WHEEL', label: 'DECODE · SIGNAL WHEEL', clue: { kind: 'note', title: 'THE SLATE, PUT TOGETHER',
              text: 'The star and trident are scratches, not signal marks.<br>The <b>sun</b> opens the watch and the <b>moon</b> closes it.<br>The <b>reef</b> must be sighted before the <b>anchor</b> can drop.' },
            obj: 'Decode <b>the false lighthouse signal</b>' },
          { type: 'deliver', to: 'redcoat', item: 'THE KEEPER’S SLATE', clue: { kind: 'note', title: 'TWO LIGHTS, ONE REEF',
            text: 'The false signal is not a warning. It is an order to salvage.<br>Show Redcoat at Harbor Plaza before the next ship comes in.' },
            obj: 'Bring <b>the decoded slate</b> to Redcoat' },
        ] },
      { id: 'ch7_m2', title: 'THE WRECKERS’ TRAIL', giver: 'redcoat',
        brief: "If they're stripping ships in the cove, they're carrying the cargo somewhere. We can follow Gill's water route or take the old rope crossing and watch their lookout. Your call. Either way, get hold of the same cargo tally.",
        pass: "Not a tally of cargo. A list of people. Every name on it supposedly drowned, yet the last entry records them moving inland yesterday.",
        steps: [
          { type: 'choice', flag: 'armada_route', options: [
            { label: 'FOLLOW GILL’S TIDE', value: 'tide' },
            { label: 'TAKE THE ROPE CROSSING', value: 'trail' },
          ], clue: { kind: 'note', title: 'TIDE OR TRAIL',
            text: 'The tide route runs through Gill’s lagoon. Fish up a drift marker, then follow it to the cove.<br>The trail runs over the old gorge bridge. Repair the crossing, then search the lookout.' },
            obj: 'Choose <b>the tide route</b> or <b>the trail route</b>' },
          { type: 'game', game: 'reel', diff: 2, when: 'armada_route=tide', at: ['^lagoon_gill$', 'poi:falls'], r: 4,
            title: 'HOOK THE DRIFT MARKER', label: 'FISH · DRIFT MARKER', clue: { kind: 'note', title: 'GILL’S TIDE ROUTE', who: 'gill',
              text: 'Where I sit on the lagoon dock, a red cork drifts against the reeds.<br>Hook the line under it and keep tension steady. The marker shows where they unload.' },
            obj: 'Fish up <b>the drift marker</b> at Gill’s dock' },
          { type: 'search', when: 'armada_route=tide', at: 'poi:cove', r: 7, label: 'SEARCH · DRIFT CACHE', find: 'THE CARGO TALLY',
            clue: { kind: 'map', title: 'ARROW ON THE CORK', text: 'The arrow points to the smugglers’ cove, to a cache by the wreck.<br>Look around the sand near the old hull.' },
            obj: 'Lift <b>the cargo tally</b> from the cove cache' },
          { type: 'game', game: 'rope', diff: 2, when: 'armada_route=trail', at: 'poi:bridge', r: 7,
            title: 'MEND THE CROSSING', label: 'TIE · BRIDGE LASHINGS', clue: { kind: 'note', title: 'MOSSBEARD’S TRAIL', who: 'mossbeard',
              text: 'Someone cut the lashings where the rope bridge spans the gorge.<br>Retie them, then look for the watch at the old gallows.' },
            obj: 'Retie <b>the gorge crossing</b>' },
          { type: 'search', when: 'armada_route=trail', at: 'poi:gallows', r: 6, label: 'SEARCH · LOOKOUT’S CACHE', find: 'THE CARGO TALLY',
            clue: { kind: 'map', title: 'THE LOOKOUT’S TRACKS', text: 'The lookout dragged a crate into the hilltop ruins near the old gallows.<br>The tally is inside the crate. No need to wait for the lookout.' },
            obj: 'Lift <b>the cargo tally</b> from the lookout’s cache' },
          { type: 'deliver', to: 'ned', item: 'THE CARGO TALLY', clue: { kind: 'note', title: 'NOT NUMBERS',
            text: 'These marks look like names. Neon Ned will know whose hand put them there.<br>Take the tally to his place on Hill Street.' },
            obj: 'Get <b>the cargo tally</b> to Neon Ned' },
        ] },
      { id: 'ch7_m3', title: 'THE LEDGER OF THE DROWNED', giver: 'ned',
        brief: "I know that hand. The Admiral's purser kept two books, one for the harbor and one for himself. Get his real ledger from the sea chest at the caves. Then check it against the manifests at the battery. I want proof before we ring any bells.",
        pass: "The captain's orders don't say to kill the crews. They say to hold them until somebody pays for them. The next ship on the list is the harbor supply boat. Tonight.",
        steps: [
          { type: 'game', game: 'lockpick', diff: 3, at: 'poi:cove', r: 7, title: 'THE PURSER’S SEA CHEST', label: 'PICK · PURSER’S CHEST',
            clue: { kind: 'riddle', title: 'THE PURSER’S HIDING PLACE',
              text: 'Find the shore where a ship lies on its side and smugglers used to unload.<br>The chest is near the hulk. Pick its four pins before the tide climbs.' },
            obj: 'Open <b>the purser’s sea chest</b> in the cove' },
          { type: 'search', at: [219.5, 212], r: 7, label: 'SEARCH · BATTERY MANIFESTS', find: 'THE SUPPLY BOAT’S ENTRY',
            clue: { kind: 'note', title: 'MATCH THE TWO BOOKS', who: 'goldie',
              text: 'Goldie keeps the harbor’s arrival manifests beside her station on Cannon Headland.<br>Find the next arrival and look for the same name in the purser’s book.' },
            obj: 'Match <b>the ledger</b> to Goldie’s manifests' },
          { type: 'talk', who: 'goldie', say: 'The supply boat. There’ll be sailors and barrels of fresh water aboard, and no guns to speak of. Get me a clear signal and I can turn her around.',
            clue: { kind: 'note', title: 'TONIGHT’S ARRIVAL', text: 'Stay on Cannon Headland. Tell Goldie which boat is in danger before she signals it into the harbor.' },
            obj: 'Warn <b>Goldie</b> about the supply boat' },
        ] },
      { id: 'ch7_m4', title: 'LET THE HARBOR SEE', giver: 'goldie',
        brief: "The fake light is already burning. Use the route you learned to get the real warning through. Then bring the signed order back to Redcoat, so the harbor knows who to watch for next time.",
        pass: "The supply boat saw the warning and turned. These orders name the keeper who sold the signal. They also give us coordinates for where those crewmen are being held.",
        steps: [
          { type: 'game', game: 'canoe', diff: 2, when: 'armada_route=tide', at: ['^lagoon_gill$', 'poi:falls'], r: 4,
            title: 'RUN THE WARNING DOWNRIVER', label: 'PADDLE · WARNING RUN', clue: { kind: 'map', title: 'GILL’S SHORT CUT', who: 'gill',
              text: 'The same water that carried the wreckers’ marker will carry your warning.<br>Use my canoe and steer through the rocks before they see you.' },
            obj: 'Run <b>Gill’s river route</b> with the warning' },
          { type: 'game', game: 'cipher', when: 'armada_route=trail', at: 'poi:gallows', r: 6,
            symbols: ['☀', '⚓', '▲', '☾', '✦', '♆'], answer: ['☾', '⚓', '▲', '☀'], title: 'SEND THE SAFE-WATER SIGNAL', label: 'SIGNAL · TURN BACK',
            clue: { kind: 'note', title: 'REVERSE THE FALSE LIGHT',
              text: 'Send the keeper’s watch backward. His original slate put the <b>sun</b> first and the <b>moon</b> last.<br>In the original, the <b>reef</b> came before the <b>anchor</b>.<br>The star and trident were never part of the signal.' },
            obj: 'Signal <b>turn back</b> from the old lookout' },
          // Remains index 2 and a search. Existing deliveries and completed chapters stay valid.
          { type: 'search', at: 'poi:lighthouse', r: 6, label: 'SEARCH · KEEPER’S ORDERS', find: 'THE SIGNED WRECK ORDER',
            gallery: true, finding: { flag: 'armada_wreck_note', title: 'THE RED WRECK MARKER',
              gallery: 'The real lamp sweeps the safe channel. The red buoy off the causeway marks the wreckers’ drop, not a safe passage. The keeper signed the order on the signal table.',
              shore: 'The tide copy marks the red wreck buoy off the causeway. It is a wreckers’ drop, not safe passage. The keeper signed the order.' },
            clue: { kind: 'note', title: 'THE SIGNAL FAILS',
              text: 'Follow the stone causeway to the striped lighthouse. Climb the outside stairs to the lantern gallery.<br>Look past the sweeping beam for the <b>red wreck buoy</b>, then check the keeper’s signal table.' },
            obj: 'Read <b>the keeper’s orders</b> at the lighthouse gallery' },
          { type: 'deliver', to: 'redcoat', item: 'THE SIGNED WRECK ORDER', clue: { kind: 'note', title: 'SOMETHING TO SHOW THE HARBOR',
            text: 'The ships are safe tonight. The names of the people who took the crews are on this order.<br>Bring it to Redcoat in the plaza.' },
            obj: 'Bring <b>the signed order</b> to Redcoat' },
        ] },
    ],
    end: { who: 'redcoat', title: 'CHAPTER 7 COMPLETE',
      quote: "You kept a ship off the reef, and now we know where they take the people they steal. But the order says the holding port is behind the fog, and they move their prisoners on the next spring tide. We'll need a ship the watch doesn't recognize.",
      banner: 'CHAPTER 8 · BEYOND THE FOG · coming soon' } },
  { id: 'ch8', n: 8, title: 'BEYOND THE FOG', soon: true, teaser: 'The captured crews are still alive. Follow the signed order to the Armada’s hidden port.' },
];

// ---- pure rules ----
export const playable = () => CHAPTERS.filter(c => !c.soon && Array.isArray(c.missions) && c.missions.length);
export const MISSIONS = playable().flatMap(c => c.missions.map((m, i) => ({ ...m, chapter: c.id, chapterN: c.n, chapterTitle: c.title, i, last: i === c.missions.length - 1 })));
export const missionIndex = (id) => MISSIONS.findIndex(m => m.id === id);
// p = progress { done: [mission ids], cur: mission id | null, s: step index }
export function nextMission(p = {}) { const done = new Set(p.done || []); return MISSIONS.find(m => !done.has(m.id)) || null; }
export function currentStep(p = {}) { const m = MISSIONS.find(x => x.id === p.cur); if (!m) return null; const s = m.steps[p.s | 0]; return s ? { m, s, i: p.s | 0 } : null; }
// Keep the tracker from sending a captain ashore during a naval objective.
export function missionTravelHint(type, foot, carrying = false) {
  const sea = type === 'sink' || type === 'seagold' || type === 'boss' || (type === 'cask' && carrying);
  return sea ? (foot ? 'board your ship' : '') : (foot ? '' : 'go ashore');
}
// advance after a step completes: { p, missionDone, chapterDone }
export function advance(p = {}) { const m = MISSIONS.find(x => x.id === p.cur); if (!m) return { p, missionDone: false, chapterDone: false };
  const s = firstStep(m, p, (p.s | 0) + 1); if (s < m.steps.length) return { p: { ...p, s }, missionDone: false, chapterDone: false };
  const done = [...new Set([...(p.done || []), m.id])]; return { p: { ...p, done, cur: null, s: 0 }, missionDone: true, chapterDone: m.last, mission: m }; }
export function chapterLog(p = {}) { const done = new Set(p.done || []);
  return CHAPTERS.map(c => { if (c.soon || !c.missions?.length) return { id: c.id, n: c.n, title: c.title, teaser: c.teaser, state: 'soon' };
    const n = c.missions.filter(m => done.has(m.id)).length; return { id: c.id, n: c.n, title: c.title, teaser: c.teaser, state: n === c.missions.length ? 'done' : n || p.cur?.startsWith?.(c.id + '_') ? 'current' : 'next', doneN: n, total: c.missions.length }; }); }
// a step is "stuck" (the optional map pin may be offered) after HINT_AFTER_S seconds on it
export const hintReady = (since, now) => !!since && now - since >= HINT_AFTER_S * 1000;
// guard: nothing crypto in the story text (BANKSY Nov 29)
export const BANNED_WORDS = /\b(rug|rugs|rugged|rug pull\w*|wallet\w*|crypto|token\w*|memecoin\w*|pump\.fun|solana|nft)\b/i;
export function storyText() { const out = []; for (const c of CHAPTERS) { out.push(c.title, c.teaser); if (c.end) out.push(c.end.quote, c.end.title, c.end.banner);
  for (const m of c.missions || []) { out.push(m.title, m.brief, m.pass); for (const s of m.steps) out.push(s.obj, s.label || '', s.clue?.title || '', s.clue?.text || '', s.item || '', s.find || '', s.tip || '', s.say || '', s.label || '', ...(s.options || []).flatMap(o => [o.label, o.say || '']), ...(s.parts || []).flatMap(o => [o.label || '', o.find || ''])); } } return out.join('\n'); }
