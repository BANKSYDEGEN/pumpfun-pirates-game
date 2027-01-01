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
//   course  { course }                 steer the ship between each pair of buoys, in order (js/dock/storyCourse.js)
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
export const STEP_TYPES = ['talk', 'dig', 'wager', 'deliver', 'sell', 'fight', 'search', 'sink', 'boss', 'seagold', 'cask', 'use', 'event', 'game', 'choice', 'frags', 'course'];
// Story contacts use the world’s interaction points, including the pirate captain at Mossbeard’s Outpost.
export const NPCS = {
  mossbeard: { id: 'mossbeard', name: 'CAPTAIN MOSSBEARD', role: 'RETIRED PIRATE CAPTAIN', nft: 212, at: '^jungle_mossbeard$', letter: 'M' },
  gill: { id: 'gill', name: 'GRANDPA GILL', role: 'THE LAGOON DOCK', nft: 57, at: '^lagoon_gill$', letter: 'L' },
  vane: { id: 'vane', name: 'CAPTAIN VANE', role: "BLACKWAKE'S CAPTAIN", nft: 13, letter: 'V' },
  // [ch5] BANKSY Dec 7 12:36 PM: different characters start certain chapters, placed around the map
  wren: { id: 'wren', name: 'WIDOW WREN', role: 'THE WATERFALL', nft: 88, at: 'poi:falls', letter: 'W' },
};
export const stepOk = (s, p = {}) => { if (!s?.when) return true; const [k, v] = String(s.when).split('='); return String((p.flags || {})[k] ?? '') === v; };
export function firstStep(m, p = {}, from = 0) { for (let i = from; i < m.steps.length; i++) if (stepOk(m.steps[i], p)) return i; return m.steps.length; }

export const CHAPTERS = [
  { id: 'ch1', n: 1, title: 'THE BURIED MANIFEST', teaser: 'A lost pilot signs for a cargo six months after his funeral.',
    missions: [
      { id: 'ch1_m1', title: 'X MARKS THE SPOT', giver: 'redcoat',
        brief: 'Blackwake took the night cargo. My clerk saw the pilot sign for it. Trouble is, I carried that man’s empty coffin up the hill last winter. I hid the manifest on the beach. See what you make of his hand.',
        pass: 'There. Tom Wren always drew a little bird under his name. His widow still leaves a lamp burning at the falls.',
        steps: [
          { type: 'dig', spot: 'dig6', label: 'DIG · THE MANIFEST', clue: { kind: 'riddle', title: 'A SCRAP IN REDCOAT’S HAND',
            text: 'Leave the plaza for the west shore. Follow the boards toward the sand.<br>Where planks give way to gull tracks, look for an <b>X</b>. My book lies underneath.' },
            obj: 'Dig up <b>Redcoat’s manifest</b> on the town shore' },
          { type: 'game', game: 'chart', diff: 1, title: 'THE PILOT’S HAND', clue: { kind: 'map', title: 'THE WAXED FLYLEAF',
            text: 'A pilot signs at the end of a course. Trace the numbered buoys in order, avoiding the rocks. Bring the ship into harbor before your pencil runs out.' },
            obj: 'Trace the <b>pilot’s course</b> in the manifest' },
          { type: 'game', game: 'signals', diff: 1, at: 'poi:lighthouse', r: 9.5, title: 'ANSWER THE NIGHT WATCH', label: 'SIGNAL · FIRST WATCH',
            clue: { kind: 'note', title: 'A BIRD IN THE MARGIN', text: 'A tiny bird points to the striped light at the end of the stone causeway. Stand at its foot. Watch the lanterns and repeat the flashes to get the pilot’s name.' },
            obj: 'Return the flashes at <b>Causeway Light</b>' },
        ] },
      { id: 'ch1_m2', title: 'A FALSE TRAIL', giver: 'redcoat',
        brief: 'Someone saw us answer that light. We need a false trail. Gill can float a decoy down from the lagoon, or you can pass a fake order to the mill watch. Pick the trick you trust.',
        pass: 'They took the bait. Their runner dropped a brass tag with a number punched clean through. Ned knows those tags.',
        steps: [
          { type: 'choice', flag: 'ruse', options: [
            { label: 'FLOAT THE DECOY', value: 'float' }, { label: 'FOOL THE WATCH', value: 'watch' }],
            clue: { kind: 'map', title: 'TWO WAYS OUT', text: '<b>Water</b> · Fish up a float and run the rapids at Gill’s lagoon.<br><b>Valley</b> · Copy the lookout’s call at Gallows Rum Works.<br>Whoever you fool will recognize your trick at sea.' },
            obj: 'Choose a <b>decoy</b> or a <b>false signal</b>' },
          { type: 'game', game: 'reel', when: 'ruse=float', diff: 1, at: '^lagoon_fish$', title: 'THE CORK LINE', label: 'REEL · DECOY FLOAT',
            clue: { kind: 'note', who: 'gill', title: 'GILL’S LINE', text: 'There’s a hollow float snagged under my fishing dock in the lagoon. Keep a little bend in the line. We need the stopper intact.' },
            obj: 'Reel in the float at <b>Gill’s fishing dock</b>' },
          { type: 'game', game: 'canoe', when: 'ruse=float', diff: 1, title: 'LOOSE THE DECOY',
            clue: { kind: 'map', who: 'gill', title: 'THE LAST BEND', text: 'The false manifest is inside the cork. Steer past the boulders until the canoe reaches calm water. I’ll cut the float loose there.' },
            obj: 'Paddle the decoy <b>through the rapids</b>' },
          { type: 'game', game: 'lockpick', when: 'ruse=watch', diff: 1, at: 'poi:gallows', r: 7, title: 'THE SHUTTER BOX', label: 'PICK · SHUTTER BOX',
            clue: { kind: 'riddle', title: 'THE MILLER’S LAMP', text: 'Wind turns the sails, cane feeds the still. A brass lamp sits on a crate by the north door. Catch each pin in the bright notch to free the shutters.' },
            obj: 'Pick the lamp box at <b>Gallows Rum Works</b>' },
          { type: 'game', game: 'signals', when: 'ruse=watch', diff: 1, at: 'poi:gallows', r: 7, title: 'THE FALSE ORDER', label: 'FLASH · FALSE ORDER',
            clue: { kind: 'note', title: 'THE LOOKOUT’S CALL', text: 'The shore patrol is calling the mill. Echo the flashes from the north door and they’ll chase the wrong ship all night.' },
            obj: 'Send a false order from <b>the rum works</b>' },
        ] },
      { id: 'ch1_m3', title: 'THE BRASS TAG', giver: 'redcoat',
        brief: 'The runner’s tag fits a slot in the book. Turn it right and you’ll lift the false cover. Get the real sheet up Hill Street before they find the decoy.',
        pass: 'Twelve barrels. Twelve names. Same handwriting on both lists. Why would a pilot keep a roll of passengers on the back of a rum bill?',
        steps: [
          { type: 'game', game: 'cipher', title: 'TURN THE TAG', symbols: ['☠','⚓','☀','☾','✦','▲'], answer: ['✦','☾','⚓'],
            clue: { kind: 'note', title: 'THREE PUNCHED HOLES', text: 'Only three marks shine through the brass.<br>The <b>star</b> rises before the <b>moon</b>. The <b>anchor</b> falls after both. Set the cover in that order.' },
            obj: 'Fit the <b>three marks</b> to the brass tag' },
          { type: 'deliver', to: 'ned', item: 'THE MANIFEST', clue: { kind: 'hint', title: 'A FENCE ON HILL STREET',
            text: 'Up the cobbles past the fountain, find the beard that glows like a lantern. If you get knocked down, recover the sheet where you fell.' },
            obj: 'Keep the manifest safe on the way to <b>Neon Ned</b>' },
        ] },
      { id: 'ch1_m4', title: 'INK THAT RUNS', giver: 'ned',
        brief: 'Heat brings up the writing under the ink. The treasure trader has a spirit lamp. She’ll lend it to a customer, or I can make one if you salvage a wick from the shore.',
        pass: 'Hold it steady… “Twelve hands for the Commodore.” One name has a bird beside it. Wren was on that ship.',
        steps: [
          { type: 'choice', flag: 'lamp', options: [{ label: 'SALVAGE A WICK', value: 'wick' }, { label: 'SELL A VALUABLE', value: 'trade' }],
            clue: { kind: 'note', title: 'NED’S PRICE', text: 'Dig for a wick on the town shore for free. If you already have a valuable you want to sell, the Treasure Trader will lend us a lamp with the sale.' },
            obj: 'Choose how to <b>get a lamp</b>' },
          { type: 'game', game: 'hotcold', when: 'lamp=wick', diff: 1, at: ['^dig6$'], off: [4,0], r: 5, title: 'THE LOST WICK', label: 'PROBE · LAMP WICK',
            clue: { kind: 'note', title: 'A LAMP IN THE SAND', text: 'Try the beach where you found the manifest. Probe a few spots near the X. Warm sand means you’re closing in on the wick.' },
            obj: 'Probe the sand by the <b>town shore X</b>' },
          { type: 'sell', when: 'lamp=trade', shop: 'antiques', hint: { find: '^invshop_antiques$' },
            clue: { kind: 'note', title: 'A CUSTOMER’S PRIVILEGE', text: 'Sell a valuable at the Treasure Trader’s counter to borrow her lamp. Empty bag? Cancel this job and ask Ned for the salvage route.' },
            obj: 'Sell one valuable at the <b>Treasure Trader</b>' },
          { type: 'game', game: 'cups', diff: 1, title: 'THE HEAT TEST',
            clue: { kind: 'note', title: 'NED’S THREE COVERS', text: 'One brass cup holds the pearl that glows over a flame. Follow it through the shuffle. Its warm rim will lift the hidden ink.' },
            obj: 'Track <b>the warm pearl</b> under the cups' },
        ] },
      { id: 'ch1_m5', title: 'NIGHT RAIDERS', giver: 'ned',
        brief: 'Goldie saw a launch heading for Cannon Headland. Take out its gun before the raiders get up the cliff. Leave one of their orders readable if you can.',
        pass: 'Goldie saw their last man throw a scrap inside the ropes. He’d sooner die than let us read it.',
        steps: [
          { type: 'game', game: 'cannon', diff: 1, at: [218,222], r: 3.5, label: 'FIRE · BOARDING LAUNCH', title: 'BREAK THE BOW GUN',
            clue: { kind: 'map', who: 'goldie', title: 'THE GUN BY THE ROPES', text: 'Find the gun beside my fight pit up on Cannon Headland. Let the target cross the sight. Three hits out of five will knock out their bow gun.' },
            obj: 'Disable the launch from <b>the headland battery</b>' },
          { type: 'fight', who: 'goldie', waves: [2, 2], foe: 'boarding parties', say: 'Two made the climb. Two more are on the ropes. Stay inside the battery and I’ll hold the path.',
            clue: { kind: 'note', title: 'GOLDIE’S SHOUT', who: 'goldie', text: 'Tell me when you’re ready. Get into the roped pit, draw steel and hold through both boarding parties.' },
            obj: 'Join <b>Goldie</b> and hold off two waves' },
        ] },
      { id: 'ch1_m6', title: 'THE BLACK SPOT', giver: 'goldie',
        brief: 'That paper landed in the pit. I saw wax on the fold. If it carries a black spot, somebody in this town has one tide left to live.',
        pass: 'Redcoat’s name, in red ink. Below it, in the same cramped hand as the rum bill, someone has added a time.',
        steps: [
          { type: 'search', at: [222.6,227.4], r: 2.8, label: 'SEARCH · TORN ORDERS', find: 'A SEALED BLACK SPOT',
            clue: { kind: 'hint', title: 'INSIDE THE ROPES', text: 'Look in the dirt beside the skull painted on the fight pit floor. The paper is black with powder.' },
            obj: 'Find the <b>sealed order</b> inside the pit' },
          { type: 'game', game: 'lockpick', diff: 1, title: 'THE LEAD SEAL',
            clue: { kind: 'note', title: 'A CLERK’S TRICK', text: 'A bent pin holds each half of the lead seal. Catch both at the notch to slide the paper free without tearing the name.' },
            obj: 'Free the order from <b>its lead seal</b>' },
          { type: 'deliver', to: 'redcoat', item: 'THE BLACK SPOT',
            clue: { kind: 'note', title: 'THE BLACK SPOT', text: '“REDCOAT. NEXT TIDE.”<br>Get this to the man in the red coat on Harbor Plaza. He’ll know what to do.' },
            obj: 'Warn <b>Redcoat</b> before the next tide' },
        ] },
    ],
    end: { who: 'redcoat', title: 'CHAPTER 1 COMPLETE',
      quote: 'A black spot for me, and the <b>Commodore</b> buying sailors by the barrel. Tom Wren drew a tiny bird on my death warrant. He’s telling us where to look. Goldie can get us through the patrol.',
      banner: 'CHAPTER 2 · BLACKWAKE’S PRIZES · find Goldie on Cannon Headland' } },
  { id: 'ch2', n: 2, title: 'BLACKWAKE\'S PRIZES', teaser: 'Break the blockade and follow a missing pilot’s trail through the fleet.',
    missions: [
      { id: 'ch2_m1', title: 'BLACK SAILS', giver: 'goldie',
        brief: 'We have one tide to draw their patrol off Redcoat. The south channel cuts between the islets. Work it out on paper first. A mistake there costs less.',
        pass: 'Two patrols down. The others have turned south, leaving their pay chests drifting in open water.',
        steps: [
          { type: 'game', game: 'chart', diff: 2, title: 'THE SOUTH CHANNEL',
            clue: { kind: 'map', title: 'GOLDIE’S SOUNDINGS', text: 'Mark the buoys in order, then bring the ship home. Leave enough moves to get back around the reef.' },
            obj: 'Plot the way through <b>the reef</b>' },
          { type: 'course', course: 'blockade', clue: { kind: 'map', title: 'RUN THE BLOCKADE', text: 'Board your ship. The chart marks one pair of striped buoys at a time. Steer between each pair, past the headland and into the southern patrol. Your last gate stays cleared if you sink.' },
            obj: 'Run the <b>southern blockade</b>' },
          { type: 'sink', n: 2, clue: { kind: 'note', title: 'DRAW THEIR FIRE', text: 'Take two of Blackwake’s patrol ships out of the fight. Any hostile harbor patrol counts. Save your powder for a clean broadside.' },
            obj: 'Sink <b>two patrol ships</b>', tip: 'Look for the red ships circling the island. Harbor AI ships count.' },
        ] },
      { id: 'ch2_m2', title: 'THE PAY CHESTS', giver: 'goldie',
        brief: 'Those chests carry the purser’s receipts. You’ll want two to compare. The top sheet on every bill is a lie.',
        pass: 'Same date, same pilot, paid twice. Half to the ship and half to the keeper on the sandbar.',
        steps: [
          { type: 'game', game: 'rope', diff: 1, when: 'ruse=float', at: [218,222], r: 4, label: 'TIE · DECOY NET', title: 'RIG THE DECOY NET',
            clue: { kind: 'note', title: 'GILL’S OLD FLOAT', text: 'They still chase Gill’s cork. Lash it to a net by the battery gun so we can sweep up their chests as we pass.' },
            obj: 'Rig the <b>net</b> by the battery gun' },
          { type: 'game', game: 'signals', diff: 2, when: 'ruse=watch', at: 'poi:lighthouse', r: 9.5, label: 'FLASH · RECALL', title: 'RECALL THE PATROL',
            clue: { kind: 'note', title: 'THE MILL WATCH AGAIN', text: 'The mill watch still thinks you’re their lookout. Copy their recall signal from the striped light at the end of the stone causeway.' },
            obj: 'Relay a false recall from <b>Causeway Light</b>' },
          { type: 'seagold', n: 2, clue: { kind: 'map', title: 'GOLD ON THE SWELL', text: 'Look for gold rings where patrol ships sank. Sweep your hull across two floating chests. The dry piles on land are no use.' },
            obj: 'Scoop <b>two floating chests</b>', tip: 'Sink a patrol and run your ship over the chest before another crew does.' },
          { type: 'game', game: 'cipher', at: 'poi:lighthouse', r: 9.5, label: 'COMPARE · PAY SLIPS', title: 'THE DOUBLE ENTRY',
            symbols: ['⚓','▲','☠','☀','☾','✦'], answer: ['☀','⚓','☾'],
            clue: { kind: 'note', title: 'HELD UP TO THE LIGHT', text: 'Hold both sheets up to the striped light at the causeway.<br>Start at <b>sunrise</b> and finish at <b>moonrise</b>. The mark between them is what holds a ship still.' },
            obj: 'Compare the slips at <b>Causeway Light</b>' },
        ] },
      { id: 'ch2_m3', title: 'RUM FOR THE KEEPER', giver: 'ned',
        brief: 'The sandbar keeper drinks my rum and owes me a favor. Tie the cask down, follow the buoys and ease in close enough to trade. Lose the cask and I’ll have another.',
        pass: 'He gave us the Commodore’s colors. Then he asked how many hands we had aboard. Funny question for a man who tends a lamp.',
        steps: [
          { type: 'game', game: 'rope', diff: 2, title: 'THE CASK LASHING',
            clue: { kind: 'note', title: 'NED’S KNOT', text: 'Draw each hitch in order. A loose line and this rum will be feeding the fish before you clear the berths.' },
            obj: 'Lash down <b>the rum cask</b>' },
          { type: 'course', course: 'soundings', clue: { kind: 'map', title: 'THE KEEPER’S APPROACH', text: 'Steer between the lit buoy pairs off the west harbor. The next pair lights as you pass. The keeper will accept the cask after the final turn.' },
            obj: 'Follow the <b>sandbar approach</b>' },
          { type: 'cask', from: 'ned', to: 'sandbar_lh', r: 42, item: 'A CASK OF RUM',
            clue: { kind: 'riddle', who: 'ned', title: 'A LIGHT ON SAND', text: 'Close in on the little stone lamp on the palm-covered sandbar. Keep the hull outside the shallows. If the cask goes down now, bring a replacement from Hill Street.' },
            obj: 'Deliver the cask to <b>Sandbar Light</b>', tip: 'Look for the little tower on the sandbar off the docks.' },
        ] },
      { id: 'ch2_m4', title: 'THE COMMODORE’S COLOURS', giver: 'redcoat',
        brief: 'The keeper gave us his private signal. Flash it from the striped light to confirm which flag we’re after. Then hunt the biggest hull in the fleet.',
        pass: 'Black flag down. We searched the wreck and found twelve empty hammocks, still tied up. Someone moved the crew before the fight.',
        steps: [
          { type: 'game', game: 'signals', diff: 2, at: 'poi:lighthouse', r: 9.5, label: 'FLASH · PRIVATE CALL', title: 'HAIL THE BLACK FLAG',
            clue: { kind: 'note', title: 'THE KEEPER’S CALL', text: 'At the foot of the striped lighthouse, copy the private sequence. Watch for the reply from a ship flying black.' },
            obj: 'Challenge the flagship from <b>Causeway Light</b>' },
          { type: 'boss', clue: { kind: 'map', title: 'THE FLAGSHIP', text: 'The Commodore sails his rounds under Blackwake colors. Watch for the crown on your map when he joins the battle. Bring him down.' },
            obj: 'Sink <b>the Commodore</b> under his black flag', tip: 'Watch for the harbor announcement and the crown on the map. Wait for his next patrol if another crew sinks him.' },
          { type: 'seagold', n: 1, clue: { kind: 'note', title: 'WHAT FLOATED FREE', text: 'Catch a floating chest before the current takes it. The loose pages from the wreck collect in the same nets as the gold.' },
            obj: 'Recover <b>a chest</b> from open water', tip: 'Any floating chest counts. Sink another patrol if you missed the first one.' },
        ] },
      { id: 'ch2_m5', title: 'THE WET CHART', giver: 'goldie',
        brief: 'The wreck washed up in two places. I can make out half a bird on each scrap. The pilot wanted us to put them back together.',
        pass: 'The bird’s wing fits the bend in the valley trail. This is a land chart. Someone marched those sailors into the jungle.',
        steps: [
          { type: 'frags', parts: [
            { at: ['^dig4$'], off: [3,0], r: 6, label: 'SEARCH · NORTHWEST CAMP', find: 'THE BIRD’S WING' },
            { at: ['^dig1$'], off: [3,0], r: 6, label: 'SEARCH · WEST INLET', find: 'THE BIRD’S TAIL' }],
            clue: { kind: 'map', title: 'TWO STRIPS OF OILCLOTH', text: 'One washed up beside the X at the northwest pirate camp. The other caught on the sand by the X in the west inlet. Collect both in either order.' },
            obj: 'Recover the chart at <b>the camp and west inlet</b>' },
          { type: 'game', game: 'lockpick', diff: 2, title: 'THE PILOT’S CASE',
            clue: { kind: 'note', title: 'A WATERPROOF LINING', text: 'The second strip contains a brass tube. Ease its three pins loose before the paper dries inside it.' },
            obj: 'Open the <b>waterproof chart case</b>' },
          { type: 'deliver', to: 'ned', item: 'THE WET CHART', clue: { kind: 'riddle', title: 'WRITTEN ON THE OILCLOTH', text: 'Dry me by the brightest beard on Hill Street, where a fence trades in old maps and brass scales. Recover the chart if you fall.' },
            obj: 'Carry <b>the wet chart</b> to Neon Ned' },
        ] },
    ],
    end: { who: 'ned', title: 'CHAPTER 2 COMPLETE',
      quote: 'Tom’s scratched a skull at the end of every <b>jungle</b> trail. See the tiny bars beside it? He’s counting days. Take this to Captain Mossbeard. Ask him what’s worth guarding that long.',
      banner: 'CHAPTER 3 · THE JUNGLE CHART · find Captain Mossbeard at his outpost' } },
  // ---- CHAPTER 3 (Dec 7 2026): the jungle. Ramp 1: multi-part missions + clues that only make sense when you put TWO hints together.
  //      Mini-games: TIE THE KNOT (Hangman's Bridge), PICK THE LOCK (the ruin chest). ----
  { id: 'ch3', n: 3, title: 'THE JUNGLE CHART', teaser: 'A missing pilot’s chart leads from the town gate to the skull above the jungle.',
    missions: [
      { id: 'ch3_m1', title: 'THE CAPTAIN WHO CHARTS THE JUNGLE', giver: 'mossbeard',
        brief: 'Tom was my pilot back when I sailed under the black flag. He’d carve the same mark on his chart and the first post ashore. Find the mark and work out which way he took the crew.',
        pass: 'A skull and twelve cuts in the wood. The whole crew came this way. The last man left a page tucked under a stone.',
        steps: [
          { type: 'search', at: 'poi:gate', r: 7, label: 'SEARCH · A CARVED MARK', find: 'A SKULL CUT INTO THE POST', clue: { kind: 'riddle', title: 'TWO MARKS ON THE CHART', who: 'ned',
            text: 'The first mark: a <b>door with no house</b>.<br>The second: <b>two roads</b> leaving it, A and B.<br>Put them together and you\'ll find where the town ends<br>and Blackwake\'s trail begins. Look for a skull in the wood.' },
            obj: 'Find <b>Blackwake\'s first mark</b> where the town ends', tip: 'The town has a gate where the jungle trails start. Search its posts.' },
          { type: 'game', game: 'cipher', title: 'THE TRAIL SIGN', symbols: ['☾','⚓','☠','✦','☀','▲'], answer: ['⚓','☠','✦'],
            clue: { kind: 'riddle', title: 'THE POST AND THE CHART', text: 'The gate’s <b>skull</b> sits between two marks on Tom’s chart. The first holds a ship still. The last guides sailors on a moonless night.' },
            obj: 'Read the <b>three trail signs</b>' },
          { type: 'use', at: '^jungle_mossbeard$', npc: 'mossbeard', say: 'Clever lad. Tom hid his message in Blackwake’s own mark. Their scouts ran me off the trail and tore four pages from my log. Bring me the marks they left behind. I’ll read you the chart.',
            clue: { kind: 'note', title: 'SCRATCHED UNDER THE SKULL', text: 'Someone carved a warning under the skull.<br><b>“Beware the captain with moss in his beard. His last sail still flies where the jungle trail begins.”</b>' },
            obj: 'Find <b>the captain by the patched sail</b>', tip: 'Follow the jungle trail from the gate. Captain Mossbeard stands beside the sail at his outpost.' } ] },
      { id: 'ch3_m2', title: 'PAGES IN THE GREEN', giver: 'mossbeard',
        brief: 'Four pages from my log, scattered from Gallows Valley to the Sunken Ruins. The scouts scratched a number beside each one. Any three will do. Keep low. Blackwake posted guards at the temple.',
        pass: 'The tally under the scout’s collar fills in the gaps. Three, one, four. Those are the settings for the temple chest.',
        steps: [
          { type: 'frags', clue: { kind: 'note', title: 'MOSSBEARD\'S PAGES', who: 'mossbeard',
            text: 'One page lies on the first stretch of jungle trail. Another fell outside the temple’s east wall.<br>I lost one north of the rum works and the last on the high ledge behind the altar.<br>Look beside each page for a <b>number</b>.' },
            need: 3, parts: [{ at: '^jungle_page_0$', off: [1.4, 0], label: 'SEARCH · A SCRATCHED NUMBER', find: 'THE NUMBER 3' }, { at: '^jungle_page_1$', off: [1.4, 0], label: 'SEARCH · A SCRATCHED NUMBER', find: 'THE NUMBER 1' },
              { at: '^jungle_page_2$', off: [1.4, 0], label: 'SEARCH · A SCRATCHED NUMBER', find: 'THE NUMBER 4' }, { at: '^jungle_page_3$', off: [1.4, 0], label: 'SEARCH · A SCRATCHED NUMBER', find: 'THE NUMBER 1 AGAIN' }],
            obj: 'Find <b>Blackwake\'s marks</b> by Mossbeard\'s lost pages' },
          { type: 'event', ev: 'pfp-pve-kill', match: { kind: '^stalker$' }, n: 2, count: 'SCOUTS', clue: { kind: 'note', title: 'MOSSBEARD, SHOUTING', who: 'mossbeard',
            text: 'Blackwake’s <b>scouts</b> know you found the trail.<br>They won\'t let you walk out of the ruins with those numbers.<br>Put two of them down and they\'ll think twice.' },
            obj: 'Drive off <b>Blackwake’s scouts</b>', tip: 'Blackwake’s scouts patrol the Sunken Ruins. Your blade or musket works on them.' } ] },
      { id: 'ch3_m3', title: 'HANGMAN\'S KNOTS', giver: 'mossbeard',
        brief: 'Blackwake\'s chart crosses a gorge on a rope bridge, and they cut the knots behind them so nobody could follow. Find the bridge, and if your knots hold, follow the trail across.',
        pass: 'Holds like a sailor\'s handshake. Blackwake didn\'t count on anyone who can tie a knot.',
        steps: [
          { type: 'search', at: 'poi:bridge', r: 5, label: 'SEARCH · CUT ROPES', find: 'FRAYED KNOTS, CUT WITH A BLADE', clue: { kind: 'riddle', title: 'MOSSBEARD\'S RHYME',
            text: 'Halfway across, the river roars,<br>the planks swing and the hemp sings.<br>The hangman\'s name is on it, but nobody hangs there.<br>Look where Blackwake\'s blade bit the rope.' },
            obj: 'Find where Blackwake <b>cut the ropes</b>', tip: 'A rope bridge hangs over the gorge. Search the middle of the span.' },
          { type: 'game', game: 'rope', diff: 1, at: 'poi:bridge', r: 5, label: 'TIE THE KNOT', title: 'TIE THE BRIDGE KNOT', clue: { kind: 'note', title: 'MOSSBEARD\'S KNOT', who: 'mossbeard',
            text: 'Over, under, round and through.<br>Follow the arrows like you\'re pulling the rope yourself.<br>Miss a turn and the knot slips. It\'s only rope: try again.' },
            obj: '<b>Tie the knot</b> so the bridge holds' },
          { type: 'game', game: 'signals', diff: 2, at: 'poi:bridge', r: 7, label: 'SIGNAL · ALL CLEAR', title: 'THE FAR BANK',
            clue: { kind: 'note', title: 'TWO LANTERNS ON THE CLIFF', text: 'The bridge holds. From the middle, match the lookout’s lights before the men on the far side can cut the lashings again.' },
            obj: 'Signal <b>all clear</b> from the bridge' } ] },
      { id: 'ch3_m4', title: 'THE LOCK AND THE LINE', giver: 'mossbeard',
        brief: 'There\'s a chest in the Sunken Ruins with a lock that turns three times. Blackwake set the numbers. You set the pins. And when it\'s open, don\'t walk home. Blackwake\'s scouts leave the jungle the fast way.',
        pass: 'Look at you, flying in like a gull with a grudge.',
        steps: [
          { type: 'game', game: 'cipher', at: '^jungle_ruin_chest$', title: 'THE TEMPLE DIAL', label: 'TURN · TEMPLE DIAL',
            symbols: ['1','2','3','4','5','6'], answer: ['3','1','4'],
            clue: { kind: 'note', title: 'THE SCOUT’S TALLY', text: 'Pass through the moon gate and cross the brass bands to the chest. Three knots on the first string. A single knot on the second. The last string holds as many as both together.' },
            obj: 'Work out the <b>temple combination</b> at the ruin chest' },
          { type: 'game', game: 'lockpick', diff: 2, at: '^jungle_ruin_chest$', title: 'PICK THE RUIN CHEST', clue: { kind: 'riddle', title: 'THE THREE NUMBERS',
            text: 'Three, one, four, the pins fall in turn.<br>Cross the brass bands in the floor and watch for the darts.<br>The chest waits at the altar beneath the sun.' },
            obj: 'Cross the <b>temple traps</b> and pick the chest lock', tip: 'Enter through the moon gate and cross each brass band before reaching the altar. The roof route cannot open the chest.' },
          { type: 'event', ev: 'pfp-zip-land', n: 1, clue: { kind: 'note', title: 'INSIDE THE CHEST',
            text: 'A scrap tucked under the lid reads <b>“Ride the line down from the high place, then report to Gallows Valley.”</b><br>Blackwake’s scouts leave the jungle by <b>zipline</b>. So can you.' },
            obj: 'Leave the way Blackwake\'s scouts do: <b>ride a zipline</b>', tip: 'Look for the brass pulley on the northeast tower of Hilltop Fort. Use the launch prompt, then stay on the line until you land. Any full ride counts.' } ] },
      { id: 'ch3_m5', title: 'THE LANTERN AT GALLOWS RUM WORKS', giver: 'mossbeard',
        brief: '“Report to Gallows Valley.” I used to buy my rum there. The night watch flashes orders through the steam while the mill turns. Find Blackwake’s lantern before they light it tonight.',
        pass: 'The lantern\'s out, and the jungle\'s ours again. But that skull on the chart, matey… it\'s not a mark. It\'s a <b>mountain</b>.',
        steps: [
          { type: 'search', at: 'poi:gallows', r: 7, label: 'SEARCH · A SHUTTERED LANTERN', find: 'BLACKWAKE\'S SIGNAL LANTERN', clue: { kind: 'riddle', title: 'TWO HALVES OF A RHYME',
            text: 'The scrap reads <b>“When the mill turns late…”</b><br>I know that tune. <b>“…a brass eye sleeps on the tally crate.”</b><br>Try the north door.' },
            obj: 'Find <b>Blackwake\'s signal lantern</b>', tip: 'Find the windmill at Gallows Rum Works. Search the crate beside the north entrance.' },
          { type: 'game', game: 'signals', diff: 2, at: 'poi:gallows', r: 7, title: 'LAST WATCH', label: 'RELAY · LAST WATCH',
            clue: { kind: 'note', title: 'THE LAST REPLY', text: 'Copy the last call from the mill watch before you close the brass shutters. Their reply will name the peak they’re guarding.' },
            obj: 'Intercept <b>the mill watch</b>' },
          { type: 'talk', who: 'redcoat', say: 'A signal lamp at the rum works! Every cask that came through my gate told them where my men were posted. Well spotted, matey.', clue: { kind: 'note', title: 'MOSSBEARD\'S NOTE', who: 'mossbeard',
            text: 'Take the lantern to the captain who started all this,<br>the one in the red coat on the plaza.<br>Tell him the chart\'s skull is no mark at all.' },
            obj: 'Bring the lantern to <b>the captain in the red coat</b>' } ] },
    ],
    end: { who: 'mossbeard', title: 'CHAPTER 3 COMPLETE',
      quote: 'The skull on Blackwake\'s chart is <b>Skull Peak</b>, and under it the old <b>Golden Idol</b> sleeps on its altar. Blackwake wants it. Go and ask <b>Grandpa Gill</b> at the lagoon about the night the idol was hidden. He was there. He never talks about it sober.',
      banner: 'CHAPTER 4 · THE GOLDEN IDOL · find Gill at the lagoon' } },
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
            obj: '<b>Land Old Whiskers</b> from Gill\'s dock', tip: 'Equip your Fishing Pole in Inventory, then follow the cast prompt at Grandpa Gill\'s dock (D-pad Right on controller).' },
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
        pass: 'A false bottom and a broken pulley. They brought that idol down the mountain in a hurry.',
        steps: [
          { type: 'use', at: '^skull_idol_altar$', limit: 480, noKo: true, say: 'The key turns. The stone groans open. Inside… an empty cradle, still warm from the gold that sat there. And fresh boot-prints in the dust, Blackwake\'s hobnails. They got here first.',
            clue: { kind: 'riddle', title: 'GILL\'S WARNING', who: 'gill',
            text: 'Climb till the mountain grins at you,<br>walk into its mouth, and keep going to the back.<br>Eight turns of the glass. <b>Don\'t fall. Don\'t stop.</b>' },
            obj: 'Reach <b>the altar inside the skull</b> in time, without being knocked down', tip: 'Skull Peak has a cave you can walk into. The altar is at the very back.' },
          { type: 'game', game: 'rope', diff: 2, at: '^skull_idol_altar$', label: 'RIG · ALTAR PULLEY', title: 'THE FALSE BOTTOM',
            clue: { kind: 'note', title: 'UNDER THE CRADLE', text: 'Stay at the altar. Rig the old pulley and lift the base of the empty cradle. Fresh mud is falling through the crack.' },
            obj: 'Lift the false bottom at <b>the altar</b>' } ] },
      { id: 'ch4_m4', title: 'BOOT-PRINTS IN THE DUST', giver: 'gill',
        brief: 'Blackwake took the idol, but they left tracks. Follow them out of the cave. Then decide: run and tell Redcoat, or keep it between you and the mountain.',
        pass: 'Whatever you chose, matey, Blackwake\'s captain will hear about it. He sent word: he wants to meet you at the battery.',
        steps: [
          { type: 'search', at: '^cave$', r: 4, off: [0, -2], label: 'SEARCH · BOOT-PRINTS', find: 'HOBNAILED BOOTS, HEADING FOR THE SEA', clue: { kind: 'note', title: 'IN THE DUST', who: 'gill',
            text: 'Hobnails, heavy with gold.<br>They lead back out through the <b>mouth of the skull</b>.<br>Read them before the wind takes them.' },
            obj: 'Read the <b>boot-prints</b> at the cave mouth', tip: 'Stand between the lower teeth of Skull Peak. Search for the tracks just outside the entrance.' },
          { type: 'game', game: 'chart', diff: 2, title: 'A ROUTE IN THE DUST',
            clue: { kind: 'map', title: 'THE HEEL OF A BOOT', text: 'A sailor scratched a passage between the reefs into the dust under the boot marks. Trace the buoys to find where the idol left the island.' },
            obj: 'Reconstruct <b>the smugglers’ passage</b>' },
          { type: 'choice', flag: 'ally', clue: { kind: 'note', title: 'WHO DO YOU TELL?', who: 'gill',
            text: '<b>Tell Redcoat:</b> he\'ll want to bring his crew, and Blackwake will know you\'re his.<br><b>Keep it quiet:</b> watch from the lookout and trust nobody yet.' },
            options: [{ label: 'TELL REDCOAT', value: 'redcoat' }, { label: 'KEEP IT QUIET', value: 'alone' }], obj: 'Decide who learns about the idol' },
          { type: 'talk', when: 'ally=redcoat', who: 'redcoat', say: 'They took the idol? Then they\'ll want to sell it far from here. My crew is yours when the time comes. Remember that.',
            clue: { kind: 'note', title: 'TO THE PLAZA', text: 'Red coat, black beard, a plaza full of gossip.<br>Tell him before anyone else does.' }, obj: 'Tell <b>Redcoat</b> about the idol' },
          { type: 'search', when: 'ally=alone', at: 'poi:skullpeak', r: 8, label: 'WATCH · THE SEA', find: 'A BLACK-SAILED SLOOP, SLIPPING AWAY', clue: { kind: 'note', title: 'TRUST NOBODY',
            text: 'Stand on the lip of the cave mouth, just under the teeth.<br>From there you can see which sail is leaving the island.' }, obj: 'Watch <b>from the skull</b> where Blackwake runs' } ] },
      { id: 'ch4_m5', title: 'CAPTAIN VANE\'S DUEL', giver: 'goldie',
        brief: 'Blackwake\'s captain, <b>Vane</b>, wants you at my battery. He brought friends, and he says the duel ends when one of you can\'t stand. I\'ve seen him fight. Don\'t let it drag on.',
        pass: 'Vane went over the wall. He left his case behind with a letter addressed to Gill. Some duel that was.',
        steps: [
          { type: 'fight', who: 'goldie', waves: [2, 1], boss: { hp: 200, name: 'CAPTAIN VANE' }, limit: 240, foe: 'Captain Vane and his crew',
            say: 'There he is. Vane, in the black coat, with two of his raiders. Beat the raiders, then the captain. You\'ve got four minutes before the rest of his crew climbs up.',
            clue: { kind: 'note', title: 'A CHALLENGE, NAILED TO THE BATTERY', who: 'vane',
            text: '<b>"To the meddler with the key.<br>Come to the cannons on the headland. Bring a blade.<br>Come alone, or come with Redcoat. I\'ll beat you either way."</b>' },
            obj: 'Duel <b>Captain Vane</b> at the battery', tip: 'Goldie the lookout keeps watch at the cannon headland. Talk to her to start the duel.' },
          { type: 'game', game: 'lockpick', diff: 2, at: [224.5,231], r: 3, label: 'OPEN · VANE’S CASE', title: 'THE CAPTAIN’S CASE',
            clue: { kind: 'note', title: 'A WORN LEATHER CASE', text: 'Vane dropped a leather case on the far side of the pit. Free its three pins. Bring Gill the paper inside.' },
            obj: 'Unlock <b>Vane’s case</b> inside the ropes' } ] },
    ],
    end: { who: 'gill', title: 'CHAPTER 4 COMPLETE',
      quote: 'Vane wrote me this. “The idol is gone. You’ll find my drowned vault when you find the three who marked it.” I knew his old crew. One was Tom Wren. His wife knows what his marks mean.',
      banner: 'CHAPTER 5 · THE DROWNED VAULT · meet Wren at the falls' } },
  // ---- CHAPTER 5 (Dec 7 2026): the vault. Ramp 3: multi-location puzzles (3 fragments, any order), a symbol cipher read off the world,
  //      a timed escort (no knockdowns), mixed land + sea. Mini-games: CIPHER WHEEL, CANNON PRACTICE, HOT OR COLD. ----
  { id: 'ch5', n: 5, title: 'THE DROWNED VAULT', teaser: 'Blackwake\'s treasury lies under the island. Three people know where.',
    missions: [
      { id: 'ch5_m1', title: 'THREE WHO KNOW', giver: 'wren',
        brief: 'Vane says three people know where Blackwake\'s vault is. He\'s one. The other two were his old crew, and they hid their halves of the secret the old way: a <b>symbol</b> scratched somewhere only a sailor would sit. Find all three marks. Any order you like.',
        pass: 'An anchor, a moon and a skull. Now we need the order they go in.',
        steps: [
          { type: 'frags', clue: { kind: 'riddle', title: 'THREE PLACES A SAILOR SITS',
            text: '<b>One</b> sits where the water never stops falling.<br><b>One</b> sits in the fisherman\'s cave, behind the green water.<br><b>One</b> sits where the villagers draw their water and make their wishes.<br>Each left a symbol. Find all three, any order.' },
            parts: [{ at: 'poi:falls', r: 6, label: 'SEARCH · A SCRATCHED SYMBOL', find: 'A MOON ☾, BY THE FALLING WATER' }, { at: 'poi:lagoon_grotto', off: [1.6, 0], label: 'SEARCH · A SCRATCHED SYMBOL', find: 'AN ANCHOR ⚓, IN THE GROTTO' },
              { at: ['^cottage_well$', '^wish_fountain$', 'poi:gate'], off: [1.6, 0], label: 'SEARCH · A SCRATCHED SYMBOL', find: 'A SKULL ☠, BY THE WELL' }],
            obj: 'Find <b>three scratched symbols</b>, any order', tip: 'The waterfall, Grandpa Gill\'s grotto at the lagoon, and the village well (or the wishing fountain). You may need to swim.' },
          { type: 'game', game: 'reel', diff: 2, at: '^lagoon_fish$', title: 'THE MISSING SPINDLE', label: 'FISH · BRASS SPINDLE',
            clue: { kind: 'note', who: 'wren', title: 'A LINE IN THE WATER', text: 'Tom tied the brass spindle for Ned’s wheel to a fishing line off Gill’s dock. Work it loose without snapping the line.' },
            obj: 'Retrieve the spindle at <b>Gill’s dock</b>' } ] },
      { id: 'ch5_m2', title: 'THE CIPHER WHEEL', giver: 'ned',
        brief: 'I\'ve got an old Blackwake cipher wheel from a fence job years back. Three symbols, one order. The order\'s written in the world, if you know how to look: water falls <b>down</b>, after all.',
        pass: 'Moon, anchor, skull. The wheel clicks. It points at a cove the smugglers used, and to a trader who still keeps their ledger.',
        steps: [
          { type: 'game', game: 'cipher', diff: 2, symbols: ['☠', '⚓', '☾', '✦', '⚔', '♆'], answer: ['☾', '⚓', '☠'], title: 'NED\'S CIPHER WHEEL', clue: { kind: 'riddle', title: 'HOW THE WATER READS IT', who: 'ned',
            text: 'The moon hangs above the falls,<br>the anchor rests below the water,<br>and the skull lies deepest of all, in the ground.<br>Turn the wheel from <b>highest to lowest</b>.' },
            obj: 'Set <b>the cipher wheel</b> in the right order', tip: 'Highest to lowest: the moon (sky), then the anchor (water), then the skull (ground).' },
          { type: 'game', game: 'chart', diff: 2, title: 'A MAP INSIDE THE WHEEL',
            clue: { kind: 'map', title: 'A CHANNEL CUT IN BRASS', text: 'The rings have lined up into a tiny sea chart. Trace the buoys and make the light to read the buyer’s name in the rim.' },
            obj: 'Trace <b>the brass channel</b>' } ] },
      { id: 'ch5_m3', title: 'THE LEDGER AND THE WITNESS', giver: 'ned',
        brief: 'The trader has agreed to talk. Someone hid a key in one of her brass cups. Find it, open the book and bring the witness on the last page up the hill.',
        pass: 'He talked. The vault\'s under the smugglers\' cove, and Blackwake moves their gold by sea at night. We hit both.',
        steps: [
          { type: 'game', game: 'cups', diff: 2, at: ['^invshop_antiques$', 'poi:gate'], off: [3,0], r: 4, label: 'PLAY · TRADER’S CUPS', title: 'A KEY IN A PEARL',
            clue: { kind: 'note', title: 'OLD FAVORS', text: 'Try the brass cups just beside the Treasure Trader’s stall. If the market has moved, look by the town gate. The pearl hides the key.' },
            obj: 'Find the <b>trader’s pearl</b> near the market' },
          { type: 'game', game: 'lockpick', diff: 2, title: 'THE TRADER’S BOOK',
            clue: { kind: 'note', title: 'A HOLLOW KEY', text: 'Turn the tiny key under the clasp. Catch all three pins and read the name of the last man paid.' },
            obj: 'Free the <b>brass clasp</b>' },
          { type: 'game', game: 'rope', diff: 2, at: 'poi:bridge', r: 6, label: 'UNTIE · DESERTER', title: 'THE BOUND WITNESS',
            clue: { kind: 'map', title: 'THE BOOK’S LAST LINE', text: 'The missing witness is tied to the middle of the gorge bridge. Work his knots loose. Once he’s free, you have five minutes to get him back to Hill Street.' },
            obj: 'Free the witness on <b>the gorge bridge</b>' },
          { type: 'deliver', to: 'ned', item: 'THE DESERTER', limit: 300, noKo: true, retryFrom: 2, clue: { kind: 'note', title: 'THE LEDGER, ONE LINE',
            text: '<b>“Tell Ned I saw Wren. He’s still alive.”</b><br>He\'s terrified. Return with him to Ned on Hill Street before Blackwake finds him.<br>Five minutes. <b>If you fall or time runs out, free him at the bridge again.</b>' },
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
          { type: 'game', game: 'hotcold', diff: 2, at: 'poi:cove', r: 10, label: 'PROBE THE SAND', title: 'FIND THE VAULT DOOR', clue: { kind: 'riddle', title: 'THE DESERTER\'S DRAWING',
            text: 'Where smugglers once rowed in under the cliffs,<br>the sand eats a door every tide.<br>Probe the sand. It\'s <b>warm</b> when you\'re close.' },
            obj: 'Find <b>the vault door</b> under the sand', tip: 'Smugglers\' Cove is on the coast. Press E there to probe the sand.' },
          { type: 'search', at: 'poi:cove', r: 10, off: [2, 2], label: 'SEARCH · THE VAULT', find: 'BLACKWAKE\'S SEALED ORDERS', clue: { kind: 'note', title: 'INSIDE THE DOOR',
            text: 'Stairs, wet stone, an echo.<br>The vault is half empty, but a sealed letter sits on the last chest.<br>Grab it before the tide comes in.' },
            obj: 'Search <b>the vault</b>' },
          { type: 'game', game: 'cipher', title: 'THE WAR ORDER', symbols: ['⚓','☾','☠','✦','⚔','♆'], answer: ['⚔','☾','✦','☠'],
            clue: { kind: 'riddle', title: 'FOUR SEALS', text: 'Crossed swords open the order. The skull closes it. Between them the moon rises just before the star. Break only those four seals.' },
            obj: 'Read <b>the sealed invasion order</b>' } ] },
    ],
    end: { who: 'ned', title: 'CHAPTER 5 COMPLETE',
      quote: 'Blackwake\'s sealed orders. <b>"All crews, all ships, at the next new moon. We take the harbor."</b> Signed by Vane, and under his name, one more: <b>the Admiral</b>. Whoever that is, he\'s coming with everything they\'ve got. Get Redcoat. Get Goldie. Get Gill. We\'ll need all of them.',
      banner: 'CHAPTER 6 · BLACKWAKE\'S LAST STAND · talk to Cap\'n Redcoat' } },
  // ---- CHAPTER 6 (Dec 7 2026): the finale of the Blackwake arc. Ramp 4 (the most intricate): chained puzzles (a password from one mission
  //      opens the next), combined mechanics (canoe rapids -> swim behind the falls -> a shell game; password -> a no-knockdown run; zipline
  //      straight into a fight), a 3-phase boss, and PAYOFFS for Chapter 4's choices (flags key = blade | dice, ally = redcoat | alone).
  //      Mini-games: SHOOT THE RAPIDS, FIND THE PEARL, PICK THE LOCK (hard). ----
  { id: 'ch6', n: 6, title: 'BLACKWAKE\'S LAST STAND', teaser: 'All of Blackwake comes for the harbor. Every friend you made is needed.',
    missions: [
      { id: 'ch6_m1', title: 'RALLY THE CREW', giver: 'redcoat',
        brief: 'New moon\'s in three nights, and the <b>Admiral</b> brings every Blackwake ship he has. We need everyone you\'ve met on this island. Old Gill. Captain Mossbeard. And whoever you trust to stand next to you.',
        pass: 'That\'s a crew. A strange one, but a crew.',
        steps: [
          { type: 'use', at: '^lagoon_gill$', npc: 'gill', say: 'Blackwake took my idol and laughed about it in my own lagoon. Count me in. I know a river route nobody else remembers.',
            clue: { kind: 'note', title: 'REDCOAT\'S LIST · ONE', text: 'The old fisherman who told you the idol\'s tale.<br>He still owes Blackwake a grudge, and he still sits on his dock.' }, obj: 'Recruit <b>the old fisherman</b>' },
          { type: 'use', at: '^jungle_mossbeard$', npc: 'mossbeard', say: 'Aye, I’ll sail again. My old hands still know the muster call. Flash it from Gallows Rum Works and see how fast they come running.',
            clue: { kind: 'note', title: 'REDCOAT\'S LIST · TWO', text: 'A pirate captain traded his deck for a roof of patched sail.<br>Look for his outpost where the jungle trail begins.' }, obj: 'Recruit <b>Captain Mossbeard</b>' },
          { type: 'game', game: 'signals', diff: 3, at: 'poi:gallows', r: 7, title: 'RALLY THE WATCH', label: 'FLASH · RALLY THE CREW',
            clue: { kind: 'note', title: 'REDCOAT’S LIST · THREE', text: 'Take the watch at the north door of Gallows Rum Works. Match the lantern flashes to summon Mossbeard’s old crew.' },
            obj: 'Muster the crew from <b>Gallows Rum Works</b>' },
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
        brief: 'You have the password. Now find the man in the back room who knows what it means. Get his marked card up to Goldie on your feet, before the Admiral’s men catch you.',
        pass: 'The marked card shows the Admiral\'s plan: he lands on the battery first, by the high line. We\'ll be waiting.',
        steps: [
          { type: 'game', game: 'cipher', at: ['^casino_', 'poi:gate'], r: 6, off: [3,0], title: 'THE PASSWORD', label: 'ANSWER · DEALER’S DOOR',
            symbols: ['BLACK','RED','HIGH','TIDE','WIND','MOON'], answer: ['BLACK','TIDE'],
            clue: { kind: 'note', title: 'THE PRIVATE ROOM', who: 'ned', text: 'Check the door beside the casino tables at the Golden Doubloon on Rum Row, or the Town Gate if they’re closed. Set the smuggler’s two words. His first is the color of pitch. His second rises and falls with the sea.' },
            obj: 'Give the <b>river password</b> at the Golden Doubloon on Rum Row (or the Town Gate if closed)' },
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
          { type: 'game', game: 'cannon', diff: 2, at: [218,222], r: 4, label: 'FIRE · REINFORCEMENTS', title: 'HOLD THE LANDING',
            clue: { kind: 'note', title: 'THE NEXT BOAT', text: 'Take the headland gun beside the pit. Hit the second launch three times to cut off the vanguard’s reinforcements.' },
            obj: 'Cut off <b>the second launch</b> at the battery' },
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
        brief: 'The <b>Admiral</b> is on the battery with the last of Blackwake. Two waves, then the man himself. When he falls, open his chest and take his seal to Redcoat.',
        pass: 'Blackwake is finished. The harbor is ours.',
        steps: [
          { type: 'fight', who: 'goldie', waves: [3, 2, 1], boss: { hp: 320, name: 'THE ADMIRAL' }, limit: 420, foe: 'the last of Blackwake', say: 'This is it. Two waves, then the Admiral. Seven minutes before the tide turns. For the harbor!',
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
            { at: 'poi:lighthouse', r: 9.5, label: 'SEARCH · KEEPER’S STONE', find: 'LANTERN AND REEF MARKS' },
            { at: 'poi:gallows', r: 7, label: 'SEARCH · TALLY CRATE', find: 'ANCHOR AND MOON MARKS' },
          ], clue: { kind: 'riddle', title: 'THE KEEPER’S TWO WATCHES',
            text: 'One half lies at the foot of the harbor light.<br>The other rests where the sails turn on dry land.<br>Check the crate by the north door of Gallows Rum Works.' },
            obj: 'Recover <b>both halves of the signal slate</b>' },
          { type: 'game', game: 'cipher', at: 'poi:lighthouse', r: 9.5, symbols: ['☀', '⚓', '▲', '☾', '✦', '♆'], answer: ['☀', '▲', '⚓', '☾'],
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
            text: 'The tide route runs through Gill’s lagoon. Fish up a drift marker, then follow it to the cove.<br>The trail runs over the old gorge bridge. Repair the crossing, then search the lookout’s crate at the rum works.' },
            obj: 'Choose <b>the tide route</b> or <b>the trail route</b>' },
          { type: 'game', game: 'reel', diff: 2, when: 'armada_route=tide', at: ['^lagoon_gill$', 'poi:falls'], r: 4,
            title: 'HOOK THE DRIFT MARKER', label: 'FISH · DRIFT MARKER', clue: { kind: 'note', title: 'GILL’S TIDE ROUTE', who: 'gill',
              text: 'Where I sit on the lagoon dock, a red cork drifts against the reeds.<br>Hook the line under it and keep tension steady. The marker shows where they unload.' },
            obj: 'Fish up <b>the drift marker</b> at Gill’s dock' },
          { type: 'search', when: 'armada_route=tide', at: 'poi:cove', r: 10, label: 'SEARCH · DRIFT CACHE', find: 'THE CARGO TALLY',
            clue: { kind: 'map', title: 'ARROW ON THE CORK', text: 'The arrow points to the smugglers’ cove, to a cache by the wreck.<br>Look around the sand near the old hull.' },
            obj: 'Lift <b>the cargo tally</b> from the cove cache' },
          { type: 'game', game: 'rope', diff: 2, when: 'armada_route=trail', at: 'poi:bridge', r: 7,
            title: 'MEND THE CROSSING', label: 'TIE · BRIDGE LASHINGS', clue: { kind: 'note', title: 'MOSSBEARD’S TRAIL', who: 'mossbeard',
              text: 'Someone cut the lashings where the rope bridge spans the gorge.<br>Retie them, then follow the trail to the windmill in Gallows Valley.' },
            obj: 'Retie <b>the gorge crossing</b>' },
          { type: 'search', when: 'armada_route=trail', at: 'poi:gallows', r: 7, label: 'SEARCH · LOOKOUT’S CACHE', find: 'THE CARGO TALLY',
            clue: { kind: 'map', title: 'THE LOOKOUT’S TRACKS', text: 'See those drag marks? They end at the north door of Gallows Rum Works.<br>Lift the lid on the crate under the brass lamp. The cargo tally is inside.' },
            obj: 'Lift <b>the cargo tally</b> from the lookout’s cache' },
          { type: 'deliver', to: 'ned', item: 'THE CARGO TALLY', clue: { kind: 'note', title: 'NOT NUMBERS',
            text: 'These marks look like names. Neon Ned will know whose hand put them there.<br>Take the tally to his place on Hill Street.' },
            obj: 'Get <b>the cargo tally</b> to Neon Ned' },
        ] },
      { id: 'ch7_m3', title: 'THE LEDGER OF THE DROWNED', giver: 'ned',
        brief: "I know that hand. The Admiral's purser kept two books, one for the harbor and one for himself. Get his real ledger from the sea chest by the wreck in Smugglers’ Cove. Then check it against the manifests at the battery. I want proof before we ring any bells.",
        pass: "There’s the bird from the very first manifest. Tom Wren is keeping the roll of prisoners. He’s marked the next target. The next ship on the list is the harbor supply boat. Tonight.",
        steps: [
          { type: 'game', game: 'lockpick', diff: 3, at: 'poi:cove', r: 10, title: 'THE PURSER’S SEA CHEST', label: 'PICK · PURSER’S CHEST',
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
          { type: 'game', game: 'cipher', when: 'armada_route=trail', at: 'poi:gallows', r: 7,
            symbols: ['☀', '⚓', '▲', '☾', '✦', '♆'], answer: ['☾', '⚓', '▲', '☀'], title: 'SEND THE SAFE-WATER SIGNAL', label: 'SIGNAL · TURN BACK',
            clue: { kind: 'note', title: 'REVERSE THE FALSE LIGHT',
              text: 'Send the keeper’s watch backward. His original slate put the <b>sun</b> first and the <b>moon</b> last.<br>In the original, the <b>reef</b> came before the <b>anchor</b>.<br>The star and trident were never part of the signal.' },
            obj: 'Signal <b>turn back</b> from Gallows Rum Works' },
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
      banner: 'CHAPTER 8 · BEYOND THE FOG · meet Wren at the falls' } },
  { id: 'ch8', n: 8, title: 'BEYOND THE FOG', teaser: 'One lamp still burns at the waterfall. Bring twelve missing sailors home.',
    missions: [
      { id: 'ch8_m1', title: 'A BIRD ON THE GLASS', giver: 'wren',
        brief: 'A little bird under his name. I taught Tom to draw that bird. When the fog came in, he’d draw it on our kitchen window for our girl. There’s another one scratched into the lamp behind the falls.',
        pass: 'That was his answer. Twelve still breathing. They’re in a prison hulk off the east shore, waiting for a ship with the keeper’s flag.',
        steps: [
          { type: 'game', game: 'lockpick', diff: 2, at: ['poi:lagoon_grotto', 'poi:falls'], off: [2,0], r: 4, label: 'OPEN · GLASS LANTERN', title: 'THE FROZEN HINGE',
            clue: { kind: 'riddle', title: 'WREN’S KITCHEN WINDOW', text: 'Find the grotto behind the falling water. The little bird on the lantern faces its hinge. Ease the pins free without cracking the glass.' },
            obj: 'Open the lamp <b>behind the falls</b>' },
          { type: 'game', game: 'cipher', title: 'THE FAMILY MARK', symbols: ['☀','☾','⚓','✦','▲','☠'], answer: ['☾','✦','▲','⚓'],
            clue: { kind: 'note', title: 'A CHILD’S VERSE', text: '“The moon comes first and the anchor last.<br>The star goes just before the reef.<br>Keep the sun asleep and let the skull lie buried.”' },
            obj: 'Set the <b>four panes</b> using the verse' },
          { type: 'game', game: 'signals', diff: 3, at: 'poi:gallows', r: 7, label: 'FLASH · FAMILY MARK', title: 'ONE LIGHT IN THE FOG',
            clue: { kind: 'map', title: 'THE MILL WATCH', text: 'Set the glass in the lamp by the north door of Gallows Rum Works. Match the flashes in the fog. If Tom sees our little bird in the light, he’ll know who’s calling.' },
            obj: 'Call the prisoners from <b>Gallows Rum Works</b>' },
        ] },
      { id: 'ch8_m2', title: 'UNDER FALSE COLOURS', giver: 'ned',
        brief: 'A prison tender carries two things. A flag to get through the patrol and a release order to take men off the hulk. I can forge one. You’ll have to steal the other.',
        pass: 'A flag, a signed order, and a very short window before someone notices. The watch changes at the east bay.',
        steps: [
          { type: 'choice', flag: 'rescue', options: [{ label: 'STEAL THE FLAG', value: 'flag' }, { label: 'STEAL THE ORDER', value: 'order' }],
            clue: { kind: 'note', title: 'WHAT NED CAN COPY', text: 'Steal the real flag at the southern wreck and bluff the watch later. Steal the real order at the northern camp and expect a fight over Ned’s crooked flag.' },
            obj: 'Choose your <b>disguise</b> for the rescue' },
          { type: 'game', game: 'reel', when: 'rescue=flag', diff: 3, at: 'poi:cove', r: 10, label: 'HOOK · TENDER FLAG', title: 'THE SUNKEN HALYARD',
            clue: { kind: 'map', title: 'BENEATH THE HULK', text: 'The flag line trails in the water at the wreck in Smugglers’ Cove. Keep enough tension to lift the flag clear of the timbers.' },
            obj: 'Fish the flag from <b>the wreck in the cove</b>' },
          { type: 'game', game: 'rope', when: 'rescue=flag', diff: 3, title: 'A TENDER’S HITCH',
            clue: { kind: 'note', title: 'A DEAD GIVEAWAY', text: 'Ordinary sailors tie this flag at the head. The tender crew ties it at the foot. Follow their hitches exactly.' },
            obj: 'Rig the flag <b>tender style</b>' },
          { type: 'game', game: 'hotcold', when: 'rescue=order', diff: 2, at: ['^dig4$'], r: 6, off: [4,0], label: 'PROBE · DISPATCH BOX', title: 'THE PURSER’S STASH',
            clue: { kind: 'map', title: 'THE NORTHWEST CAMP', text: 'Probe beside the X on the northwest pirate camp beach. The purser buries a fresh dispatch box there every watch.' },
            obj: 'Probe the <b>northwest camp</b> for orders' },
          { type: 'game', game: 'lockpick', when: 'rescue=order', diff: 3, title: 'THE PURSER’S BOX',
            clue: { kind: 'note', title: 'SILENT ENTRY', text: 'Four brass pins hold the release docket. Pick them in turn. Leave the wax seal on the order intact.' },
            obj: 'Lift the <b>signed release order</b>' },
          { type: 'deliver', to: 'ned', item: 'THE STOLEN PASS', clue: { kind: 'hint', title: 'THE OTHER HALF', text: 'Take your prize to Ned on Hill Street. He’ll match the keeper’s colors and handwriting to the original.' },
            obj: 'Meet <b>Neon Ned</b> to finish the disguise' },
        ] },
      { id: 'ch8_m3', title: 'THE EMPTY COFFIN', giver: 'redcoat',
        brief: 'We buried twelve empty boxes. I want all twelve men on the quay when we get home. The boatswain keeps the keys by the east bay. Old Gill will wait for your signal.',
        pass: 'Twelve keys, twelve open irons. Tom is too weak to stand, but he’s drawn a bird on the back of your hand. Gill’s skiffs will carry everyone out to the first gate.',
        steps: [
          { type: 'game', game: 'cups', diff: 3, when: 'rescue=flag', at: ['^dig5$'], off: [3,0], r: 7, label: 'DISTRACT · BOATSWAIN', title: 'THE BOATSWAIN’S BET',
            clue: { kind: 'note', title: 'A FAMILIAR FLAG', text: 'Find the X in the east bay. The boatswain takes you for a fellow sailor. Beat him at his shell trick for a chance to lift the keys.' },
            obj: 'Outwit the <b>east bay boatswain</b>' },
          { type: 'game', game: 'cannon', diff: 3, when: 'rescue=order', at: ['^dig5$'], off: [3,0], r: 7, label: 'FIRE · PATROL LAUNCH', title: 'CUT THE ALARM LINE',
            clue: { kind: 'note', title: 'A CROOKED FLAG', text: 'The watch spotted Ned’s stitching. Set your swivel gun by the X on the east bay shore. Three hits will drive off the boatswain and leave his keys unguarded.' },
            obj: 'Stop the <b>east bay patrol</b>' },
          { type: 'game', game: 'signals', diff: 2, at: ['^dig5$'], off: [3,0], r: 7, label: 'SIGNAL · GILL’S SKIFFS', title: 'TWELVE HANDS',
            clue: { kind: 'note', title: 'GILL’S BOATS', text: 'The boatswain’s keys are yours. Echo the skiffs’ lights from the east bay shore so Gill can get the keys aboard the hulk.' },
            obj: 'Guide the skiffs from <b>the east bay</b>' },
          { type: 'game', game: 'chart', diff: 3, title: 'THE LAST BIRD',
            clue: { kind: 'map', title: 'TOM’S LAST CHART', text: 'The old pilot draws the northern passage with a piece of charcoal. Plot each buoy in turn and finish at the light. Your ship will lead them out.' },
            obj: 'Plot <b>Tom’s escape route</b>' },
        ] },
      { id: 'ch8_m4', title: 'LEAVE A LAMP BURNING', giver: 'goldie',
        brief: 'Gill has the crews aboard his skiffs. They’re waiting beyond the coast for a ship they can follow. Clear their escort, then take the line of lights home.',
        pass: 'Twelve off the hulk. Twelve home. The last sailor up the path carried a lantern with a bird cut into the glass.',
        steps: [
          { type: 'sink', n: 2, clue: { kind: 'note', title: 'BREAK THE PURSUIT', text: 'Take the helm and sink two hostile patrols. Don’t bring a tail back to Gill’s skiffs.' },
            obj: 'Sink <b>two patrol ships</b>', tip: 'Hostile harbor AI ships count. Look for red marks offshore.' },
          { type: 'course', course: 'escape', clue: { kind: 'map', title: 'THE PASSAGE HOME', text: 'Follow the gold marker to the first pair. Stay well offshore as you round the north coast. The marker shows where to meet Gill. Cross all five gates in order. Each one is a checkpoint.' },
            obj: 'Lead the skiffs through <b>five gates</b>' },
          { type: 'game', game: 'signals', diff: 2, at: 'poi:lighthouse', r: 9.5, label: 'FLASH · ALL SAFE', title: 'ALL HANDS HOME',
            clue: { kind: 'note', title: 'THE TRUE LIGHT', text: 'Return to the striped causeway tower where you first answered Tom. Relay the homecoming lights from its foot. Wren is watching from the falls.' },
            obj: 'Send <b>all safe</b> from Causeway Light' },
          { type: 'use', at: '^lagoon_gill$', npc: 'gill', say: 'I’ve counted every last boot. Tom won’t go up to the falls till he knows what to say. I told him to start with “I’m home.”',
            clue: { kind: 'note', title: 'ONE LAST COUNT', text: 'Find Grandpa Gill on the lagoon dock. Check every name against the manifest before you tell Wren.' },
            obj: 'Check the <b>crew roll</b> with Gill' },
        ] },
    ],
    end: { who: 'wren', title: 'CHAPTER 8 COMPLETE',
      quote: 'He stood in the doorway drawing that silly bird on the window. Our girl knew him before I did. You can keep the lantern, Captain. For the first time in six months, we’re going to sleep in the dark.',
      banner: 'BEYOND THE FOG · All twelve sailors are home' } },
  { id: 'ch9', n: 9, title: 'THE LAST SOUNDING', soon: true, teaser: 'Tom remembers a bell ringing somewhere beneath the waves.' },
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
  const sea = type === 'course' || type === 'sink' || type === 'seagold' || type === 'boss' || (type === 'cask' && carrying);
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

// Saves before the voyage update stored an array index. Match in-flight cargo,
// combat and puzzle objectives once, so inserted steps don't move those players.
// Removed mandatory wagers return to the new, free route or password prompt.
const oldSteps = {
  ch1_m3: [1], ch1_m5: [1], ch1_m6: [0, 2],
  ch2_m1: [2], ch2_m2: [2], ch2_m3: [2], ch2_m4: [1], ch2_m5: [0, 2],
  ch3_m1: [0, 2], ch3_m4: [1, 2], ch3_m5: [0, 2],
  ch4_m4: [0, 2, 3, 4], ch5_m3: [0, 3], ch6_m4: [0, 2],
};
export function restoreVoyage(ch) {
  const p = { ...ch, voyage: 1 };
  if (!ch.voyage && ch.cur) {
    p.s = oldSteps[ch.cur]?.[ch.s | 0] ?? (ch.s | 0);
    if (['ch1_m2', 'ch1_m4', 'ch2_m5', 'ch5_m3', 'ch6_m3'].includes(ch.cur) && !p.s) {
      Object.assign(p, { mg: 0, wager: 0, hint: false, hinted: false, kills: 0, got: [] });
    }
  }
  if ((p.done || []).includes(p.cur)) p.cur = null;
  const s = currentStep(p)?.s;
  if (s?.type === 'deliver' && !p.drop) p.carry = true;
  p.kills = ['sink', 'seagold', 'event'].includes(s?.type) ? Math.max(0, Math.min(p.kills | 0, (s.n || 1) - 1)) : 0;
  p.mg = s?.type === 'game' ? Math.max(0, Math.min(3, p.mg | 0)) : 0;
  return p;
}

// Don't count concealed paths in the tracker before a decision is made.
export function stageLabel({ m, i }, progress) {
  const visible = m.steps.filter(s => stepOk(s, progress));
  const n = visible.indexOf(m.steps[i]) + 1;
  return visible.slice(n - 1).some(s => s.type === 'choice') ? 'STEP ' + n : 'STEP ' + n + '/' + visible.length;
}

// Keep the pre-voyage snapshot readable for the previous client on rollback.
// Opening the new client is a read, not a migration write.
export const VOYAGE_SAVE_KEY = 'pfp_story_voyage_v1';
export function createVoyageStorage(store = () => globalThis.localStorage) {
  let started = false;
  function readKey(key) {
    try {
      const s = JSON.parse(store()?.getItem(key) || 'null');
      return s?.v === 1 ? s : null;
    } catch { return null; }
  }
  return {
    read() {
      const voyage = readKey(VOYAGE_SAVE_KEY);
      started = voyage?.ch?.voyage === 1;
      return started ? voyage : readKey('pfp_story_v1');
    },
    write(data, progress = true) {
      if (!started && !progress) return false;
      try {
        const storage = store();
        if (!storage) return false;
        storage.setItem(VOYAGE_SAVE_KEY, JSON.stringify({ ...data, v: 1, ch: { ...data.ch, voyage: 1 } }));
        started = true;
        return true;
      } catch { return false; }
    },
  };
}
