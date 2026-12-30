// PUMPFUN PIRATES service worker: caches the app shell + pinned three.js CDN modules for offline play.
// Bump VERSION whenever you change any file so phones pick up the update.
const VERSION = 'pfp-v1409'; // Wanted board contracts and captain-scoped progress tracking
// prev: const VERSION = 'pfp-v841'; // Fleet Intelligence historical player directory (owner-only, read-only)
// prev: const VERSION = 'pfp-v840'; // Rebuild the fleet and add docked deck walking.
// prev: const VERSION = 'pfp-v826'; // Crystal-clear tropical water, seabed caustics, and visible coastal marine life
// prev: const VERSION = 'pfp-v825'; // Optimize phone VRAM/crashes and PC+phone FPS
// prev: const VERSION = 'pfp-v823'; // Harbor Plaza's winter tree and grounded cottage lanterns
// prev: const VERSION = 'pfp-v793'; // Smoother desktop wave glint and real shallow bathymetry
// prev: const VERSION = 'pfp-v787'; // Open-ocean waves and sky reflections
// prev: const VERSION = 'pfp-v786'; // Relight Skull Cave and fit its hillside traversal
// prev: const VERSION = 'pfp-v785'; // Calm lake optics and terrain-following shore foam
// prev: const VERSION = 'pfp-v784'; // Keep a soft outdoor ambient bed while walking on land (was silent inland since v713)
// prev: const VERSION = 'pfp-v783'; // Optimize mobile loading/VRAM and PC+mobile FPS
// prev: const VERSION = 'pfp-v772'; // Underwater reefs and fish off Coral Swim Cove
// prev: const VERSION = 'pfp-v701'; // Plaza–Cannon Hill–lighthouse route and walk-in cameras
// prev: const VERSION = 'pfp-v700'; // Gallows Hinterland patrols and landmark/interior polish
// prev: const VERSION = 'pfp-v699'; // Shared Ultra ocean and ship timber finish
// prev: const VERSION = 'pfp-v698'; // Compact mobile presets and exclusive controller minigame input
// prev: const VERSION = 'pfp-v697'; // Waterfront, marketplace, Cannon Hill and rain hiss removal
// prev: const VERSION = 'pfp-v696'; // Faster Harbor entry and foliage budget
// prev: const VERSION = 'pfp-v695'; // Tree cover, clear zipline corridors and precise V8 tattoo preservation
// prev: const VERSION = 'pfp-v694'; // Ghost Armada, V8 pirate finish and clothing coverage
// prev: const VERSION = 'pfp-v693'; // Ultra water, shoreline schools and surface materials
// prev: const VERSION = 'pfp-v692'; // Winter event controls and free holiday hats
// prev: const VERSION = 'pfp-v691'; // Harbor paths, shops, wildlife, lighting and coastal water
// prev: const VERSION = 'pfp-v690'; // [v690] top-left Missions box shrink toggle: a gold ▾ at the right of the box shrinks it to a one-line 📜 MISSIONS ▸ pill; tap the pill to expand; remembered in localStorage pfp_missions_shrunk_v1; tapping the open box still opens the mission menu [BANKSY t3087u t3088u]
// prev: const VERSION = 'pfp-v689'; // [v689] easy accounts: ENTER GAME goes straight into the Harbor with no name card; new pirates get a unique default name from the pirate list (server name_check + rename); harbor tutorial step: open PROFILE to pick your name + set a password; PROFILE: CHANGE PIRATE NAME + CHANGE PASSWORD form always shown; guests get a NOT SAVED pill, a PROFILE save callout and one dismissible Save your progress pill after a milestone [BANKSY t3081u t3082u t3083u t3084u t3085u]
// prev: const VERSION = 'pfp-v688'; // [v688] refresh never auto-loads into the game: PC + phone always land on the title screen after a tab refresh / F5 / pull-to-refresh / SW-update reload and wait for ENTER GAME; the saved Harbor spot is used only after that click (BANKSY t3080u)
// prev: const VERSION = 'pfp-v687'; // [v687] ship skin change lag: a new skin's ship is shader-compiled with its own stern lantern light hidden, so it compiles for the scene's real light count and no longer recompiles on the frame it is swapped in (BANKSY t3079u)
// prev: const VERSION = 'pfp-v686'; // [v686] sync fix: server gold credits (sales, quests, digs, Storm Hunt, holder claim) bump shop_rev; a stale save with an older rev can't wipe them; after a sale the client re-bases gold + rev; on sync a newer server rev with higher gold is adopted [BANKSY t3079s11130]
// prev: const VERSION = 'pfp-v684'; // [v684] Storm Hunt pays 10% of the run's score as Booty (100,000 score = 10,000 Booty), on a normal finish and when you return to harbor early with the score so far; holder/owner 2x and pet Gold Find still apply on top; no per-run or daily cap; end screen shows the score x 10% payout and an early return shows a +Booty banner; one payout per run (BANKSY t3064u t3065u)
// prev: const VERSION = 'pfp-v683'; // [v683] HQ board headers: checkered racing-flag strips removed from both ends, clean gold header all the way across (BANKSY t3074u). Earlier: HQ token boards redesigned as a Vegas sportsbook / racetrack tote board: obsidian LED lanes, glowing gold header strips with emerald LIVE badge, gold/silver/bronze post badges, bigger rounded-square token art, heavy condensed Barlow Condensed Black ticker font with dark outline, emerald/crimson odds pills, neon bonding bars, bigger main-board lanes and price tape; no DexScreener text on boards; board textures anisotropy 16
// prev: const VERSION = 'pfp-v682'; // [v682] matte 3D blackjack cards: card faces/backs switch from unlit full-bright MeshBasic to a matte MeshStandardMaterial (roughness 0.96, metalness 0, envMapIntensity 0.18, emissiveMap = card texture at 0.62, base color 0x8c8c8c) and faces use warm ivory #e2dccb stock with darker suit/rank ink, so casino lights and desktop bloom no longer make the cards glare
// prev: const VERSION = 'pfp-v681'; // [v681] HQ board headers: checkered racing-flag strips removed from both ends, clean gold header all the way across (BANKSY t3074u). Earlier: HQ token boards redesigned as a Vegas sportsbook / racetrack tote board: obsidian LED lanes, glowing gold header strips with emerald LIVE badge, gold/silver/bronze post badges, bigger rounded-square token art, heavy condensed Barlow Condensed Black ticker font with dark outline, emerald/crimson odds pills, neon bonding bars, bigger main-board lanes and price tape; no DexScreener text on boards; board textures anisotropy 16
// prev: const VERSION = 'pfp-v680'; // [v680] dock lag: step-ashore warm-up also draws YOUR walking pirate + shore crew + pet and builds the ashore terrain LODs / foliage (and runs at the GO ASHORE press if the berth was not warmed yet); terrain LOD builds capped at one new chunk geometry per frame; foliage refill reuses scratch arrays; grass refill skips noise on paved dock / town cells. Other players in/out: remote ships attach gear + captain before compileAsync, skin/upgrade rebuilds keep the old ship until the new one is compiled, at most one new remote ship per frame; on-foot peers going aboard are parked (hidden) ~20 s and reused when they step off again, freed one per frame; at most one new on-foot peer per frame
// prev: const VERSION = 'pfp-v679'; // [v679] proximity voice chat: WebRTC peer-to-peer voice with nearby pirates (signalled over the room link), distance volume, on-screen mic button (starts muted, V toggles), map-page per-player mutes, Settings PROXIMITY CHAT on/off
// prev: const VERSION = 'pfp-v678'; // [v678] minimap nametags: other real players' names shown at their dots on the minimap (on foot, harbor sailing + arena radar, full island map); bold cream / squad light green with dark outline + pill, trimmed, kept inside the ring
// prev: const VERSION = 'pfp-v677'; // [v677] your ship no longer shows twice: another session of your own pirate (same name, other network id: reload / second device or tab) is not drawn as a peer ship; stray local ship meshes swept on rebuild. Solo/Squads lobby: supabaseNet.lobby p_prefix uses prefix (was undefined pfx -> SEAS ARE CROWDED)
// prev: const VERSION = 'pfp-v676'; // [v676] one profile: LINK WALLET saves the wallet on your profile instead of switching to a wallet save; PROFILE password, change password and LOG IN are real forms with a username so phones / browsers offer to save the password
// prev: const VERSION = 'pfp-v675'; // [v675] token images: HQ boards and the HQ panel show real token logos from pump.fun's public image CDN (images.pump.fun, CORS-clean), keyed by mint
// prev: const VERSION = 'pfp-v674'; // [v674] mobile crash: on phones the harbor tutorial no longer flies the camera through the whole town (each town step stays at the ship with the map pin), and the tutorial camera never builds the 3D casino tables (headless iPhone through the tutorial: JS heap peak 563 -> 429 MB, GL buffers 187 -> 97 MB, textures 271 -> 208 MB)
// prev: const VERSION = 'pfp-v673'; // [v673] roulette bets are sent while betting is open again; casino bet cap removed (balance only), same chip tapped again adds it
// prev: const VERSION = 'pfp-v672'; // [v672] blackjack, dice and slots bet up to 25,000 Booty like live roulette (chips 10..25K); leaving a cottage never keeps the indoor camera
// prev: const VERSION = 'pfp-v671'; // [v671] roulette loss: the real Booty follows the server at once (a save / sync during the spin no longer carries the pre-bet gold and refunds the lost stake); REBET button removed; the E prompt is hidden while seated at a casino table
// prev: const VERSION = 'pfp-v670'; // [v670] casino dealers stepped 0.6 m back behind their tables; casino on phone portrait: zoomed out so the whole table fits (roulette wheel + felt, blackjack, dice) and the slots 3D lever is fully visible
// prev: const VERSION = 'pfp-v669'; // [v669] casino: no 2D panel at all while playing (small see-through buttons only, top-left HUD is the only Booty and drops/rises for every game), 3D cards/dice/chips move again, real 3D slot lever, roulette chips stay while in flight, open tabs reload once on a new version
// prev: const VERSION = 'pfp-v668'; // [v668] casino: never a 2D game (a short SETTING UP THE TABLE label until the 3D table is ready); live roulette tables no longer vanish 20 s after you sit down (chips stayed, board swapped), the top-left Booty drops with every chip, the phone camera shows the wheel while it spins, the ball only ever slows (rim, spiral, 1-3 shrinking hops into the winning pocket); 3D blackjack/dice/slots show only the controls (no 2D cards/dice/reels)
// prev: const VERSION = 'pfp-v667'; // [v667] the casino tables open in 3D again (phone and PC): the 3D tables are built lazily and opening one right after walking in found none yet and showed the flat panel; now the table waits for them to be built (blackjack, dice, slots and live roulette)
// prev: const VERSION = 'pfp-v666'; // [v666] casino open hardening: if the casino screen fails to load (half-updated phone cache / dropped connection) it retries once with a fresh copy and, if it still can't open, the toast now says why; 'table is closed' says which mode answered
// prev: const VERSION = 'pfp-v665'; // [v665] TREASURE SLOTS on the 3D machines: the reels slow down, run a little past the pay line and settle back onto the result; your Booty and the result only change once the last reel has stopped
// prev: const VERSION = 'pfp-v664'; // [v664] DEAD MAN'S DICE on the 3D tub: your chips sit on the box you bet until the dice stop; the dice are thrown to the far wall, bounce back and roll to rest on the rolled faces; the sum, the result and your Booty only change once they are still
// prev: const VERSION = 'pfp-v663'; // [v663] BLACKJACK on the 3D table: your chips sit in the betting circle until the hand is over (lost chips go to the dealer, wins are paid next to them); cards come out of the shoe in the real order and turn over as they land, the dealer turns the hole card and draws one at a time; the result, the totals and your Booty only change once every card has landed; other players' hands show on the tables
// prev: const VERSION = 'pfp-v662'; // [v662] lag fix 2: no freeze stepping off the ship: the ashore view (deck-crew near LOD, battle-area rings, cottage plaques, island meshes / textures) is drawn once ahead of time into a 1x1 corner (under the harbor loading cover + right after you moor) so the first on-foot frame compiles no shaders (~0.55-1.25 s -> ~0.1 s at 4x CPU); the hill-round plaza area builds in small steps across frames (was one ~0.65 s frame)
// prev: const VERSION = 'pfp-v661'; // [v661] lag fix: the on-foot island areas (hill round, fort, route, ...) build at most ONE per frame instead of every area in range in a single frame (was a ~1.2 s freeze at 4x CPU when going back aboard / moving between the ship and the island)
// prev: const VERSION = 'pfp-v660'; // [v660] NO TABLE LIMITS are live (edge pvp v103 + DB debit clip 10M): a roulette bet is no longer split into 25K pieces, only the Booty balance limits it; the casino bystander feed (casino_feed) is live so other players' blackjack / dice / slots plays show on the 3D tables
// prev: const VERSION = 'pfp-v659'; // [v659] the gilded crown baked on the roulette 10 is removed (HIGH / desktop table kit); the working 3D casino tables (live roulette x3, blackjack, dice, slots, chips, felt textures, live polling) are built only when the player enters the casino, one table per frame, and paused 20 s after leaving
// prev: const VERSION = 'pfp-v658'; // [v658] LIVE ROULETTE: bet chips stay on the felt through NO MORE BETS, the roll and the winning number, losers slide off toward the dealer in the reward phase (all 3 live tables); Booty drops as each chip is placed (+ rollback if rejected) and a win shows +X when paid; ball back to the original v654 motion with a brief 1-3 hop pocket bounce that settles on the server number; the winning number is revealed only after the ball settles; no table limits on the client (only the Booty balance); felt labels fitted inside their boxes.
// prev: const VERSION = 'pfp-v657'; // [v657] ROULETTE BALL PHYSICS (BANKSY t2928u 'make it natural'): the ball is a real simulation seeded by the round: outer track with rolling friction + drag (speed decays smoothly), it sinks down the curved wall as it slows, rolls down the cone, glances off the diamond deflectors, drops on the spinning pocket ring and hops across the frets in damped parabolas until it rattles to rest, in the server's pocket, never steered or teleported (a tiny wheel-phase tweak picks which precomputed path). Path sampled at 120 Hz, same for everyone. The wheel spins up and slows smoothly and keeps turning; the ball rolls (seam visible). All 3 live tables.
// prev: const VERSION = 'pfp-v656'; // [v656] EVERY CASINO TABLE IS A PLAYABLE 3D TABLE (BANKSY): press E at any blackjack table, dice tub or slot machine in the hall or the High Seas room and the camera goes over the real table; cards are dealt from the shoe onto the felt, the dice are thrown down the tub and land on the rolled faces, the reels spin in the machine window and stop on the result (server-decided, Booty only); tap the table = deal / roll / spin. The decorative cards, chips and dice baked into those tables are gone. The two High Seas roulette tables join the shared live round. Others see your plays once the casino feed server part is deployed.
// prev: const VERSION = 'pfp-v655'; // [v655] LIVE ROULETTE polish (BANKSY t2922u): the decorative chip stacks baked into the roulette tables are removed (only real bets show); bets are 3D stacks of one chip per chip placed, each chip the colour of its denomination (10 grey, 100 green, 500 purple, 1K red, 5K blue, 25K gold), sized like the old decorative chips (radius 0.045), with a thin player-coloured ring under each stack; stacks capped at 12 chips and set side by side when several players share a spot. The ball now spins like real roulette: wheel one way, ball the other way fast on the outer track, slowing and spiralling in, dropping off, hopping across 3-6 pockets (seeded by the round) and settling in the server's winning pocket, then riding with the wheel
// prev: const VERSION = 'pfp-v654'; // [v654] LIVE ROULETTE is a PHYSICAL TABLE (BANKSY t2919u, like Rob Run): the casino hall's main roulette table now has the printed 157-spot felt, a turning pocket ring + ball that lands in the server's number for everyone in the hall, everyone's chips as 3D stacks in their colour, the dolly on the winning number and a sign above the table (phase + countdown, last numbers, who is betting). Press E and the camera flies over the real table (top-down on a phone in portrait, angled on a wide screen): tap the 3D felt to place chips (raycast), HUD for chips / timer / clear / rebet, Esc or X returns the normal camera. The pop-up is only the fallback (island viewer, ?livepopup=1). Booty only, server decides (needs the pvp casino_table_* part, not deployed yet: until then the sign says OPENS SOON). Fix: chips on the straight 0 had no anchor
// prev: const VERSION = 'pfp-v653'; // [v653] LIVE ROULETTE (BANKSY t2911u/t2912u, like Rob Run): the casino hall's roulette table is one shared European wheel for everyone. 43 s rounds (bets 20 s, rolling 15, dolly 5, reward 3), 157-spot felt (straight 35:1 ... even money 1:1), everyone's chips with names, last numbers, chips 10..25K, Booty only, server decides and pays (pvp casino_table_bet / casino_table_state). Until that server part is live the table says OPENS SOON and offers the classic Buccaneer Roulette. ?liveroulette=0 = classic, ?livewheel=0 = no 3D wheel
// prev: const VERSION = 'pfp-v652'; // [v652] Cannonballs launch from just OUTSIDE the hull on the fired side (pushed out past the half-beam if a barrel tip / stale muzzle sits on deck) and always leave that side (inward velocity turned straight out of the gunports); NaN / expired balls cleaned up; null-muzzle safe. Same-arc original volley from v651 unchanged
// prev: const VERSION = 'pfp-v651'; // [v651] Ship targeting back to the ORIGINAL Storm Hunt aim (a7115e6f) for every ship: lock the nearest ship within ~43° of the broadside, full lead, fire straight at it, no homing / intercept; every ball in a volley flies the SAME arc (one velocity, parallel from each current muzzle; no per-gun fan, jitter or speed spread)
// prev: const VERSION = 'pfp-v650'; // [v650] Prestige confirm: ARE YOU SURE? You will lose all Booty, items, clothes and properties. Keep: prestige skins, pets, paid items. Accepted prestige resets quests to Chapter 1, sets Booty to 0, removes cottages (ship quarters kept), wipes gold/loot bag items and gold-bought clothes; prestige skins and pets kept. Quest idol shards can pay again after prestige (server prestige level in the once-key).
// prev: const VERSION = 'pfp-v649'; // [v649] Coliseum horde fights spawn Pilly: the Skeleton Gladiators (and the Cursed Captains, Pilly since v622) wear the same Pilly raider body + sword as the cove / story raiders (lazy import, shared template; LOW / phones the one shared ~3k-tri static Pilly); waves, counts, payouts unchanged; horde UI text says PILLY HORDE; jungle stalkers unchanged
// prev: const VERSION = 'pfp-v648'; // [v648] The gold Pirate King crown covers the whole scalp inside the ring with a hair-textured lid (follows the skull, just inside the band and under his strands; body hair material + tight tiled hair-only UVs so dye/NFT follow; head-bone parent; NFT mesh untouched); no skin shows between the points from high-front, front, top or side-back in idle/walk/jump/swim; forehead below the band stays skin; player + crew, hi + lo; women and imperial unchanged; shop thumbs re-baked
// prev: const VERSION = 'pfp-v647'; // [v647] The gold Pirate King crown's male front hairline patch is actually visible: a hair-textured fill in the bare skin V between the front points (body hair material + tight hair-only UVs so dye/NFT follow, head-bone parent, NFT mesh untouched); only while the gold crown is on; women and imperial unchanged
// prev: const VERSION = 'pfp-v646'; // [v646] The gold Pirate King crown fills the bare skin wedge at his front hairline (between the front points, just above the band) with a small hair-textured patch: body hair material and UVs, parented to the head bone, dye and locked NFT hair follow, NFT mesh untouched; only while the gold crown is on; imperial unchanged
// prev: const VERSION = 'pfp-v645'; // [v645] The gold Pirate King crown sits on the pirate's REAL hair: the inner velvet cap is dropped so skull-top hair (and dyed / locked NFT hair) shows through; her gap under the rim is filled with a hair-textured pad (body hair material + UVs, hair mesh untouched); imperial purple crown unchanged; shop thumbs re-baked
// prev: const VERSION = 'pfp-v644'; // [v644] Crew wearing a crown no longer throw on every bake (crown velvet colour read a HAIR list removed 11-08: deck + shore crew bakes failed and retried)
// prev: const VERSION = 'pfp-v643'; // [v643] The gold crown's inside on men (and women) is the wearer's hair colour: default and locked NFT hair are sampled from the live V7 hair texture, picker swatches still apply; imperial purple velvet unchanged, beards unchanged
// prev: VERSION = 'pfp-v642'; // [v642] Quest cards drop the fine print; quest idol shards have no daily cap (qst_ spots); return to the giver to start the next quest or close a chapter; chapters start with different characters around the map; one bold gold '!' on the minimap and island map for the next-quest spot (clamped to the edge as an arrow)
// prev: const VERSION = 'pfp-v641'; // [v641] Phones: the title screen waits for your ENTER GAME tap again (a crash reload no longer drops you straight into the Harbor, so you can copy the CA, log in or pick graphics); the saved Harbor spot is used on that tap. PC unchanged
// prev: const VERSION = 'pfp-v640'; // [v640] Controller on-screen keyboard when picking a pirate name or typing a password (pad only; hides on touch or a real keyboard)
// prev: VERSION = 'pfp-v639'; // [v639] Her braid hangs OVER the back of coats, suits and capes (rigid push + reskin to head / spine / hips): no more shredded strands through the coat, no braid inside the body in swim / cannon / jump; look unchanged
// prev: VERSION = 'pfp-v638'; // [v638] Quest Booty for guests too (device-key save, no sign-in wording) and no daily limit on quest Booty (idol shards keep the server's 2/day, never block the pay)
// prev: const VERSION = 'pfp-v637'; // [v637] Swim-pose skin slivers under shirts/tanks/coats gone (edge triangles under a cloth band drop), royal/captain capes lose the dark outline blotches (both sexes), cape thumbs re-baked
// prev: VERSION = 'pfp-v636'; // [v636] Shirts/tanks hide covered skin right down to the hem, and all pants hide skin under the cloth down to the hems (fixes knee/hem pokes, crew breeches)
// prev: VERSION = 'pfp-v635'; // [v635] Her wrestling singlet closed up to her chest (cloth-covered skin only) and at the leg cuffs, seat by the braid ties no longer pokes through
// prev: const VERSION = 'pfp-v634'; // [v634] Her capes rebuilt from his V7 capes: collar on her shoulders, gold cord on her chest (no longer floating in front of her bust), his cape cloth motion; her cape thumbs re-baked
// prev: const VERSION = 'pfp-v633'; // [v633] Her boots rebuilt: every female boot / buckle shoe is now his textured leather boot (stitched cuffs, soles, buckles) fitted to her legs at her rim height, no shin poke; her boot thumbs re-baked
// prev: const VERSION = 'pfp-v632'; // [v632] Clothes batch 2d: cloth cover test is a real ray along the skin normal (no see-through under open coats / cropped hems), her shirt / t-shirt / coat / suit closed too
// prev: const VERSION = 'pfp-v631'; // [v631] Controller sea loop: at sea Y / △ = ANCHOR & CANOE and A / ✕ = ANCHOR & HULL from any speed (anchor drops, ship eases to a stop, then canoe / hull), X = weigh anchor, hull stations pick the closest zone (bed / wardrobe no longer lost to the door), shop + crew tabs keep focus, the wake-up press no longer acts
// prev: const VERSION = 'pfp-v630'; // [v630] Controller: grid-aware inventory / wardrobe / shop nav (visual rows, held-direction repeat, scroll-into-view, focus stays put after equip), Y = item actions, wake-up press no longer clicks the focused ✕, B closes the item menu; PC inventory EQUIPPED strip no longer overlaps the first item row (all sizes + 90-125% zoom)
// prev: const VERSION = 'pfp-v629'; // [v629] Clothes batch 2c: band hides only skin really under the cloth (fixes v628 tank shoulders), his shirt / suit / coat / t-shirt / singlet closed too (back + arms through sleeves in swim / cannon / emotes), player + crew
// prev: const VERSION = 'pfp-v628'; // [v628] Clothes batch 2b: tank tops closed (his back / shoulder blades no longer poke out in swim + cannon, her chest side under a raised arm), player + crew, male + female
// prev: const VERSION = 'pfp-v627'; // [v627] Clothes batch 2a: her long coat / suit skirts follow her thighs + 3 cm hip clearance (no seat / thigh poke), her singlet hides the skin under it, her tops' black texel holes filled; clothes QA tool loads crew bodies
// prev: const VERSION = 'pfp-v626'; // [v626] Clothes batch 1: red sash/ribbon off every pants (male+female, crew, thumbs), her pants' black texel holes filled, his waistband follows the skin (no back-of-waist poke), her sailor trousers band to the knee, V7 male hook cuff flush on the forearm
// prev: const VERSION = 'pfp-v625'; // [v625] Chapter 6 BLACKWAKE'S LAST STAND: 6 missions (rally Gill + Mossbeard + your crew + Redcoat per your Ch4 choice, canoe rapids -> swim behind the falls -> pearl shell game for the password, high-roller wager -> strongbox or dice-ghost by your Ch4 key -> timed no-knockdown card run, zipline into a 2-wave pit fight, escorts + the flagship at sea, 3-phase Admiral boss on a clock -> hard lockpick -> seal to Redcoat), Ch7 THE GHOST ARMADA coming soon
// prev: const VERSION = 'pfp-v624'; // [v624] Chapter 5 THE DROWNED VAULT: 5 missions (3 symbols any order at the falls / Gill's grotto / the village well, cipher wheel read off the world, treasure trader ledger + timed no-knockdown deserter escort, battery cannon practice then 2 sloops + a chest at sea, hot-or-cold vault door at Smugglers' Cove), anchor fallbacks, Ch6 coming soon
// prev: const VERSION = 'pfp-v623'; // [v623] Chapter 4 THE GOLDEN IDOL: 5 missions (Gill's reel mini-game + tale, STEEL or LUCK branch: Coliseum cursed captain or high-low dice, timed no-knockdown run to the Skull Cave altar, boot-prints + who-do-you-tell branch, Captain Vane duel in 2 phases on a clock), idol story-only (no item), Ch5 coming soon
// prev: const VERSION = 'pfp-v622'; // [v622] Chapter 3 THE JUNGLE CHART: 5 missions (gate mark + Mossbeard, pages any-order + stalkers, Hangman's Bridge knot mini-game, ruin chest lockpick + zipline, Gallows lantern), generic data steps (use/event/game/choice/frags, when/limit/noKo, fight phases), lazy mini-games (9, no gold), captains are Pilly, Ch4 coming soon
// prev: const VERSION = 'pfp-v621'; // [v621] Controller parity 2: pad hint bar on every menu, quest log on LB + pause QUESTS, casino X/LB/RB, storage Y = move all, quick-chat wheel by stick, zipline TURN BACK = V (Q stays weapon), focus ring no longer shifts absolute buttons
// prev: const VERSION = 'pfp-v620'; // [v620] Chapter 2 BLACKWAKE'S PRIZES (at sea): 5 missions (sink 3 ships, scoop sea gold, rum cask to the sandbar lamp, sink the Commodore under a quest-only black flag, the wet chart), tips after 90 s, 1,000 Booty + shard each via isl_quest; ends on the jungle chart hook
// prev: const VERSION = 'pfp-v619'; // [v619] Chapter 1 THE BURIED MANIFEST: 6 riddle-led story missions (no plain waypoints; map hint after 90 s), real 1,000 Booty server payout per mission (isl_quest, same reqId retry, no double pay), Pilly raiders with swords (lazy, LOW static), example quests removed, Ch2-4 coming soon
// prev: const VERSION = 'pfp-v618'; // [v618] Controller parity: every overlay is pad-navigable + B closes it, X/A/Y prompts (3rd prompt on Y), zipline TURN BACK on Y (X stays weapon), in-page drop confirm, helm hysteresis + look curve
// prev: const VERSION = 'pfp-v617'; // [v617] regular harbor AI rolls 25-75 Booty at L 0, scaled with the ship; HUD shows the range
// prev: const VERSION = 'pfp-v616'; // [v616] V7 pirate shopkeepers at every shop that had none (idle, LOD-culled, lazy)
// prev: const VERSION = 'pfp-v615'; // [v615] Unique pirate names: compared by a folded key (case, spaces, punctuation, look-alikes); BANKSY names reserved for the owner
// prev: const VERSION = 'pfp-v613'; // [v613] Death/sink loot drops are materials only (fish, island goods, valuables); no pets, weapons, parts
// prev: const VERSION = 'pfp-v612'; // [v612] Harbor AI ships pick up sea gold (+50%, cap 1,500); sinking a hoarder pays it
// prev: const VERSION = 'pfp-v611'; // [v611] Pilly crew on every AI ship at every quality (instanced lite crew)
// prev: const VERSION = 'pfp-v610'; // [v610] Crew Room Shirt tab lists every owned player shirt, including Tank
// prev: const VERSION = 'pfp-v608'; // [v608] Ship Skins prestige hulls at the bottom in P1-P7 order
// prev: const VERSION = 'pfp-v607'; // [v607] dress chips: standardized Hat, Shirt, Pants, Shoes, Accessories tabs in Crew Room, shops and wardrobe
// prev: const VERSION = 'pfp-v606'; // [v606] Rum Row / Hill Street east junction: connect cobbles to flagstone, remove the 3 sacks and the stone edge in that mouth
// prev: const VERSION = 'pfp-v605'; // [v605] ground/floor: cut terrain under streets and floors so LOW earth cannot poke through; walk uses the paved surface
// prev: const VERSION = 'pfp-v604'; // [v604] $USA250 hall tidy: one SE corner pier, mitred cornice / balustrade corner, sandstone window hoods + sills + keystones
// prev: const VERSION = 'pfp-v603'; // [v603] story missions: Chapter 1 "The Rugged Ledger" (Redcoat / Neon Ned / Goldie), plaza quest hub (START QUEST / CANCEL QUEST), 5 daily idol-shard spawns of 50, Skull Cave quest at 21
// prev: // [v178] Raul's shop items 2 (beards, earrings, gold teeth, boots, capes, pets, special pegs, ship flags + figureheads); [v177] Timothy's shared material library + gate junction; [v176] load fix, no SAFE HARBOR pill, moored ships ride higher
const SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./favicon.ico",
  "./css/style.css",
  "./css/islandShop.css",
  "./css/account.css",
  "./js/main.js", "./js/buildVersion.js", "./js/perfDiagnostic.js",
  "./js/i18n.js", "./js/languageUi.js", "./css/language.css",
  "./js/playerView.js", "./js/headset.js", "./js/viewHands.js", "./js/viewGripV9.js", "./js/viewMotion.js", "./js/viewStations.js",
  "./js/seaLife.js", "./js/marineV9.js", "./js/wildlifeContact.js", "./js/fishForms.js", "./js/marineForms.js", "./js/whaleForms.js", "./js/swimRig.js", "./js/breachSpray.js",
  "./js/coastalRig.js", "./js/coastalSwim.js", "./js/turtleForm.js", "./js/stingrayForm.js",
  "./js/island/gallowsLookout.js",
  "./js/island/areas/frontierSurface.js",
  "./js/island/areas/mossbeard.js",
  "./js/island/areas/mossbeardOutpost.js",
  "./js/island/areas/capeEmber.js",
  "./js/island/areas/coastPanel.js",
  "./js/island/areas/coastTrials.js",
  "./js/island/areas/salvageQuay.js",
  "./js/island/areas/pillyStronghold.js",
  "./js/island/areas/southCoast.js",
  "./js/island/areas/southSites.js",
  "./js/island/areas/thornwatch.js",
  "./js/island/areas/roost.js",
  "./js/island/areas/roostDeck.js",
  "./js/island/areas/roostHouse.js",
  "./js/island/areas/roostSite.js",
  "./js/island/areas/roostSpiral.js",
  "./js/island/areas/roostTree.js",
  "./js/island/areas/rumValley.js",
  "./js/island/areas/rumWorks.js",
  "./js/island/areas/sunkenRuins.js",
  "./js/preloadList.js", // [v330 perf] generated harbor module list (main.js imports it)
  "./js/onfoot/coliseumSpectators.js",
  "./js/onfoot/combatFeedback.js", "./js/captainChart.js", "./js/dock/ambientLocation.js",
  "./js/dock/underwaterLook.js",
  "./js/island/hillDoorDress.js",
  "./js/island/harborPaving.js",
  "./js/island/harborTerrainLook.js",
  "./js/island/meadow.js", // optional, imported only after opt-in ashore
  "./js/island/harborHolidayTree.js", "./js/island/holidayFir.js",
  "./js/island/holidayParcels.js", "./js/island/holidayFinial.js",
  "./js/mapAtlas.js",
  "./js/mapSurvey.js",
  "./js/mapCartography.js",
  "./js/island/riverCurrent.js", "./js/onfoot/freeSwim.js",
  "./js/island/areas/jungleRun.js",
  "./js/island/moneyMakers/rumCounter.js",
  "./js/island/shoreLifeV9.js", "./js/island/crabSites.js", "./js/island/wildCrabs.js", "./js/island/moneyMakers/index.js", "./js/island/moneyMakers/ui.js",
  "./js/island/coast.js", // [Emerly] main.js + pvp.js import the coast flag (pure data)
  // [v100] ships v2 kit, v4 pirates, the coast harbor town, docking + on foot
  "./js/captainSlot.js",
  "./js/shipKit.js", "./js/dock/harborShipModel.js",
  "./js/femaleHair.js",
  "./js/pirateV9.js", "./js/wardrobeUltra.js", "./js/pirateGLB.js", "./js/femalePlait.js", "./js/pirateV8Ultra.js", "./js/voiceFace.js", "./js/npc/ultraNpcDetail.js", "./js/onfoot/v8Motion.js",
  "./js/onfoot/locomotion.js",
  "./js/onfoot/footMotion.js", "./js/onfoot/footSkin.js", "./js/onfoot/skinChoice.js",
  "./js/onfoot/stanceMotion.js", "./js/onfoot/melee.js", "./js/onfoot/crouchInput.js",
  "./js/raiderMotion.js",
  "./js/pirates.js",
  "./js/pirateGear.js", // [Timothy] island-shop gear on the v4 pirate
  "./js/gearColorPicker.js", // [Timothy] SKIN & HAIR + CLOTHES COLOUR pickers (island shop)
  "./js/gearThumbs.js", // [Timothy] real 3D gear card art (island shop)
  "./js/gearRecolor.js", // [v157] Raul: hat-colour repaint for the helmet + mask maps
  "./js/shipGear.js", // [Raul shop items 2] shop flag + figurehead on ships
  "./js/bootPeg.js", // [v191] Raul: shop boots x peg legs (boot hide rule + the peg-side drop)
  "./js/petRig.js", "./js/petMotion.js", "./js/onfoot/pets.js", "./js/features.js", "./js/graphicsBudget.js", "./js/onfoot/followPath.js", // [v198] Raul: ground pets that follow you (rig + gait), parrot flight
  "./js/onfoot/musketDisplay.js",
  "./js/carryWeapons.js", "./js/carryRules.js", "./js/carryFit.js", "./js/carryScabbard.js", // [v202] Raul: the carried sword + back musket
  "./js/pirateItems.js", // [Raul] pirate items (crown, tricorn, hooks, peg legs, shirt, suit) behind js/pirateGear.js
  "./js/capeEmbroidery.js", "./js/capeFit.js", "./js/eyewearFit.js", "./js/faceFit.js", "./js/headwearFit.js", "./js/limbFit.js",
  "./js/pirateTailoring.js", "./js/trouserFit.js",
  "./js/crewV4.js", // V7 shared ship crew templates
  "./js/crewNativeV7.js", "./js/crewProps.js", "./js/crewAttention.js", "./js/crewGunPose.js", "./js/crewPatrolMotion.js",
  "./js/crewScale.js",
  "./js/crewAiPilly.js", "./js/pillyV9.js",
  "./js/crewItemLods.js", // crew-only light native-space V7 garments
  "./js/crewLoadout.js", // [Timothy] the crew's own loadout (Crew Shop)
  "./js/crewGear.js", // [v107] the crew wear the captain's hat + clothes
  "./js/harborCard.js", // [v107] compact phone harbor card
  "./js/lighthouseKit.js", // [v108] shared lighthouse kit
  "./js/beaconArchitecture.js", "./js/beaconOptics.js", "./js/beaconStairs.js", "./js/beaconSurface.js",
  "./assets/tokens/sunk.png", "./assets/tokens/pump.png", "./assets/tokens/ahoy.png", "./assets/tokens/hq.png", "./assets/tokens/retardio.png", // [v108] token billboard logos ([v144] + $HQ / $RETARDIO)
  "./js/onfoot/followers.js", "./js/onfoot/crewRecovery.js",
  "./js/onfoot/dockFollowerFooting.js",
  "./js/onfoot/shoreCrew.js", "./js/onfoot/shoreCrewBlade.js", // [v107] 3 crew follow you ashore
  "./js/dock/index.js", "./js/dock/thornPractice.js", "./js/dock/raidAuthority.js", "./js/dock/raidArrivalManifest.js", "./js/dock/raidArrivalTimeline.js", "./js/dock/raidArrivalView.js", "./js/dock/raidHud.js", "./js/dock/raidProbe.js", "./js/dock/raidRewards.js", "./js/dock/raidView.js", "./js/dock/nftAura.js", "./js/dock/prestigeAura.js", "./js/dock/deckWalk.js", "./js/dock/bedDesk.js", "./js/dock/quartersRest.js", "./js/dock/holdWater.js", "./js/dock/shipSwimHull.js", "./js/dock/pillyPatrol.js", "./js/dock/lighthouseClimb.js", "./js/dock/ladders.js", "./js/hullReach.js",
  "./js/dock/remoteWork.js",
  "./js/dock/pillyRewards.js", "./js/dock/pillySites.js",
  "./js/dock/rookCTF.js",
  "./js/dock/houses.js",
  "./js/dock/shipHull.js",
  "./js/dock/parrotCage.js",
  "./js/parrotsPanel.js", "./js/parrotView.js", "./js/inventory/parrotUpgrade.js", "./css/parrotView.css",
  "./js/dock/houseStorage.js", // [v324] cottage chest drag-full-stack + split UI
  "./js/adminState.js",
  "./js/adminMenu.js", "./js/actionNotices.js",
  "./js/adminSpawn.js",
  "./js/adminWorld.js",
  "./js/island/holidayCoasts.js",
  "./js/island/holidayMist.js",
  "./js/island/holidaySanta.js",
  "./js/worldPopulation.js",
  "./js/shoreCombat.js",
  "./js/broadsideAim.js",
  "./js/shipCollide.js",
  "./js/harborTraffic.js",
  "./js/inventory/backpackCap.js", "./js/island/safeZones.js", "./js/dock/lootBags.js", "./js/lootCard.js", "./js/dock/safeZoneMarks.js", // [backpack-pvp]
  "./js/dock/scubaOxygen.js",
  "./js/dock/autoScuba.js",
  "./js/dock/deepTreasure.js",
  "./js/dive/bake.js",
  "./js/dive/bakeWorker.js",
  "./js/dive/corals.js",
  "./js/dive/gardens.js",
  "./js/dive/grotto.js",
  "./js/dive/lighting.js",
  "./js/dive/seabedLight.js",
  "./js/dive/mesh.js",
  "./js/dive/shoals.js",
  "./js/dive/visit.js",
  "./js/dive/wrecks.js",
  "./js/dock/portableFishing.js",
  "./js/dock/portableFishingHud.js",
  "./js/serverPicker.js", "./js/kdCounter.js", "./js/onfoot/crewFight.js", "./js/onfoot/stances.js", // [backpack-pvp] server picker · unified K/D · crew-vs-crew fights
  "./js/dock/docking.js",
  "./js/dock/parkPose.js",
  "./js/dock/layout.js",
  "./js/dock/berthSync.js", "./js/dock/eastPort.js", "./js/island/eastLanding.js", "./js/island/eastQuay.js", "./js/island/eastTrail.js",
  "./js/dock/safe.js",
  "./js/dock/ledgeMantle.js", "./js/island/climbTops.js",
  "./js/dock/world.js", "./js/dock/indoorWalls.js", "./js/dock/weatherShelter.js", "./js/island/harborLife.js",
  "./js/npc/encounter.js", "./js/npc/people.js", "./js/npc/islandPirates.js",
  "./js/dock/plaza.js", "./js/plazaBoardArt.js",
  "./js/dock/firstVoyage.js", "./js/dock/fifthLight.js", "./js/dock/fifthLightLocal.js", "./js/dock/fifthLightRoute.js", "./js/dock/fifthLightScenes.js", "./js/dock/fifthLightCampaign.js", "./js/dock/fifthLightCast.js", "./js/dock/powderTrailPlayable.js", "./js/dock/drownedBellPlayable.js", "./js/dock/powderTrailScenes.js", "./js/dock/drownedBellScenes.js", "./js/dock/voyageRules.js", "./js/dock/voyageCinema.js", "./js/dock/voyageCuts.js", "./js/dock/harborFilms.js", "./js/dock/watchCast.js", "./js/dock/watchRoute.js", "./js/dock/voyageEvents.js", "./js/dock/voyageStorage.js", "./js/dock/voyageMedia.js",
  "./js/dock/storyMissions.js", "./js/dock/missionTracker.js", // [story-missions] chapter 1 contacts + missions (local only)
  "./js/dock/chapters.js", "./js/dock/storyCourse.js", "./js/dock/storyJournal.js", "./js/dock/questPay.js",
  "./js/dock/questHub.js", "./js/dock/idolShards.js", "./js/island/shardSpawns.js", // [story-missions] quest hub rules, daily map shards
  "./js/dock/treasure.js", // [v145] treasure maps + the parchment chart / drop reveal
  "./js/dock/digVisual.js",
  "./js/inventory/packPreferences.js", "./js/inventory/storagePanel.js", "./js/inventory/storageStyle.js",
  "./js/inventory/trade.js", "./js/inventory/tradePanel.js", "./js/inventory/tradeStyle.js",
  "./js/musketFittingArt.js", "./js/inventory/fittingPanel.js",
  "./js/inventory/itemGuide.js", "./js/inventory/pack.js", "./js/inventory/packPanel.js", "./js/inventory/packStyle.js",
  "./js/inventory/catalog.js", "./js/inventory/ui.js", "./js/inventory/shopSpots.js", "./js/island/areas/invShops.js", "./js/island/areas/bldNums.js", "./assets/island/plaza_shops.json", "./assets/island/building_numbers.json", // [inventory] + [v212] stalls in the plaza, building numbers
  "./js/dock/treasureMap.js",
  "./js/dock/chestReveal.js",
  "./js/dock/battery.js", // [Timothy] headland battery guns (game side)
  "./js/uiProfile.js", "./js/accountProgressHud.js",
  "./js/deviceXp.js", // browser-only player progression
  "./js/accountUi.js", // [v106] player accounts
  "./js/easyAccount.js", // [easy-account] PROFILE name + save-progress nudge
  "./js/onfoot/net.js",
  "./js/onfoot/pirate.js",
  "./js/onfoot/sharkPunchPose.js",
  "./js/onfoot/groundContact.js",
  "./js/onfoot/walker.js", "./js/onfoot/wallCover.js",
  "./js/onfoot/physics.js", // [v154] Raul: falling + swimming
  "./js/onfoot/swimPose.js", // [Raul swim-anim] tread / crawl / pull-up poses (physics.js, pirate.js)
  "./js/onfoot/battle.js", "./js/onfoot/swordHand.js", // [v149] SWORD PIT + MUSKET RANGE
  "./js/onfoot/swords.js", "./js/onfoot/gunAccMesh.js", "./js/onfoot/weaponDecor.js", "./js/onfoot/weaponLook.js",
  "./js/onfoot/tps.js", // [v202] musket aim: PC point and click, phone over the shoulder
  "./js/onfoot/tpsMath.js",
  "./js/island/battleAreas.js",
  "./js/island/art.js",
  "./js/island/bake.js",
  "./js/island/skullButtresses.js",
  "./js/island/skullCarvingCoarse.js",
  "./js/island/skullCarvingFine.js",
  "./js/island/skullDentition.js",
  "./js/island/skullDescent.js",
  "./js/island/fallsPassage.js",
  "./js/island/skullGallery.js",
  "./js/island/skullGate.js",
  "./js/island/skullHoard.js",
  "./js/island/skullMines.js",
  "./js/island/skullReliquary.js",
  "./js/island/skullRibs.js",
  "./js/island/skullSconces.js",
  "./js/island/skullVault.js",
  "./js/island/skullVaultLook.js",
  "./js/island/skullWeathering.js",
  "./js/dock/cottageFinishes.js",
  "./js/dock/cottageHall.js",
  "./js/dock/cottageHearth.js",
  "./js/dock/cottageStudy.js",
  "./js/dock/cottageSuite.js",
  "./js/dock/cottageView.js",
  "./js/dock/cottageVista.js",
  "./js/island/townHouses.js",
  "./js/island/forestCanopy.js", "./js/island/forestGeometry.js", "./js/island/forestHorizon.js", "./js/island/shorePalm.js",
  "./js/island/foot.js", "./js/island/walkField.js", "./js/island/westBeachLanding.js", "./js/island/plateauHub.js", "./js/island/skullApproach.js", "./js/island/coastalBotany.js", "./js/island/skullCaveArt.js",
  "./js/island/riverWater.js", // [clean-water] AAA river + lagoon + waterfall plunge (&riverfx=0)
  "./js/island/digSpots.js", // [v149] dig-spot registry (foot.js + dock/treasure.js import it)
  "./js/island/digChest.js",
  "./js/island/digSpotArt.js",
  "./js/island/castleAscent.js", "./js/island/compassCourt.js", "./js/island/cottageClimb.js",
  "./js/island/courtFinish.js", "./js/island/courtGarden.js", "./js/island/courtFlowers.js",
  "./js/island/courtUnderstory.js", "./js/island/courtPalms.js",
  "./js/island/summit.js", "./js/island/areas/cascade.js", "./js/island/areas/summitDetails.js",
  "./js/island/coliseum.js", "./js/island/coliseumBowl.js", "./js/island/coliseumFinish.js", "./js/island/coliseumHall.js", "./js/island/coliseumStands.js",
  "./js/island/crownStair.js", "./js/island/areas/cottageWalks.js", "./js/island/areas/cottageArchitecture.js", "./js/island/areas/cottageJoinery.js", "./js/island/areas/cottageBatch.js", "./js/island/areas/cottageWell.js", "./js/island/areas/cottagePlanting.js", "./js/island/areas/cottageCourt.js",
  "./js/island/areas/gillyHouse.js",
  "./js/island/areas/gillyLanding.js",
  "./js/island/areas/gillyPier.js",
  "./js/island/areas/gillySite.js",
  "./js/island/areas/gillySkiff.js",
  "./js/island/areas/gillyTackle.js",
  "./js/island/areas/index.js", "./js/island/areas/common.js", "./js/island/areas/flags.js", "./js/island/areas/lagoon.js", "./js/island/areas/lagoonDock.js", "./js/island/areas/lagoonArt.js", "./js/island/areas/fishing2.js", "./js/island/areas/fishTune.js", "./js/island/areas/jungle.js", "./js/island/areas/route.js", "./js/island/areas/ropeBridge.js", "./js/island/areas/fort.js", "./js/island/areas/hillRound.js", "./js/island/areas/fountainCourt.js", "./js/island/areas/cottages.js", // [v150] island rework areas (lagoon v150, jungle v151)
  "./js/island/atelierHall.js", "./js/island/exchangeHall.js", "./js/island/fishHall.js", "./js/island/fishDisplaySkin.js", "./js/island/shipwrightHall.js",
  "./js/island/armsGallery.js", "./js/island/guildArchitecture.js", "./js/island/guildEvents.js", "./js/island/guildFigures.js", "./js/island/guildFinish.js", "./js/island/guildMark.js", "./js/island/guildRooms.js", "./js/island/guildRow.js", "./js/island/guildSites.js", "./js/island/guildSwitch.js", "./js/island/pirateAviary.js", "./js/island/powderRange.js", "./js/island/prizeRooms.js",
  "./js/island/tradeRoofWalk.js",
  "./js/island/tradeConfig.js", "./js/island/tradeFigures.js", "./js/island/tradeKit.js", "./js/island/tradeRow.js",
  "./js/island/plazaTown.js", // [Timothy] ?plaza=2 harbor town blockout (foot.js imports it)
  "./js/island/battery.js", // [Timothy] headland battery: ramp, gun deck, guns (foot.js imports it)
  "./js/island/batteryWorks.js",
  "./js/island/plazaShops.js", "./js/island/plazaMannequins.js", "./js/island/casino.js", "./js/island/casinoArt.js", "./js/island/casinoClub.js", "./js/island/casinoDoor.js", "./js/island/clubPlay.js", "./js/island/doubloonFinish.js", "./js/casino/parlorUi.js", "./js/island/casinoLazy.js", "./js/island/casinoData.js", "./js/casino/engine.js", "./js/casino/ui.js", "./js/casino/liveRoulette.js", "./js/casino/liveView.js", "./js/casino/mobileTableView.js", "./js/casino/liveStore.js", "./js/casino/liveTable.js", "./js/island/liveWheel.js", "./js/island/decorChips.js", "./js/island/table3d.js", "./js/casino/slotCabinet.js", "./js/casino/slotMarks.js", "./js/casino/wheelPhysics.js", "./js/casino/theme.js", // [Timothy] Blender storefronts + battery loader
  "./js/island/hillStreet.js", // [Timothy] Blender hill street loader
  "./js/island/terrainSaveQueue.js",
  "./js/island/terrainEdit.js", // [v183] owner build mode (terrain tools)
  "./js/island/libTex.js", // [Timothy] shared material library (KTX2 array + triplanar)
  "./js/island/hillShops.js", // [Timothy] hill street shop data (RENTABLE_SHOPS)
  "./js/island/harbor.js",
  "./js/island/kit.js",
  "./js/island/look.js", "./js/island/terrainDetail.js", "./js/island/terrainDetailWorker.js",
  "./js/island/ground.js",
  "./js/island/thornTrail.js", "./js/island/thornBridge.js",
  "./js/island/crimsonRoute.js", "./js/island/crimsonSurface.js",
  "./js/island/crimsonVerge.js", "./js/island/crimsonPennants.js",
  "./js/island/surfaceWeather.js", "./js/island/surfaceShelter.js",
  "./js/island/townkit.js",
  "./js/config.js",
  "./js/tokenChip.js",
  "./js/shareCard.js",
  "./js/portal.js",
  "./js/daily.js",
  "./js/leaderboard.js",
  "./js/rewards.js",
  "./js/wallet.js",
  "./js/pirateAccount.js",
  "./js/upgrades.js",
  "./js/shop.js", "./js/shipProgression.js", "./js/updateNotice.js",
  "./js/escorts.js",
  "./js/enemyTypes.js",
  "./css/shop.css",
  "./js/audio.js",
  "./js/npcSpeech.js",
  "./js/soundProfile.js",
  "./assets/audio/cannon_1.mp3",
  "./assets/audio/cannon_2.mp3",
  "./assets/audio/impact_1.mp3",
  "./assets/audio/impact_2.mp3",
  "./assets/audio/impact_light_1.mp3",
  "./assets/audio/impact_light_2.mp3",
  "./assets/audio/impact_medium_1.mp3",
  "./assets/audio/impact_medium_2.mp3",
  "./assets/audio/impact_heavy_1.mp3",
  "./assets/audio/impact_heavy_2.mp3",
  "./assets/audio/thunder_1.mp3",
  "./assets/audio/thunder_2.mp3",
  "./assets/audio/thunder_3.mp3",
  "./assets/audio/horn_wave.mp3",
  "./assets/audio/horn_boss.mp3",
  "./assets/audio/upgrade_legendary.mp3",
  "./assets/audio/splash_near_1.mp3",
  "./assets/audio/splash_near_2.mp3",
  "./assets/audio/splash_near_3.mp3",
  "./assets/audio/splash_mid.mp3",
  "./assets/audio/splash_far.mp3",
  "./js/ships.js", "./js/fleetLivery.js", "./js/commodoreCloth.js", "./js/pillyFleet.js", "./js/pillyFleetGate.js", "./js/pillyFleetSockets.js", "./js/pillyFleetLod.js", "./js/pillyBroadside.js", "./js/playerBroadside.js",
  "./js/staticMerge.js", // [perf4] merge static same-material meshes
  "./js/crew.js",
  "./js/emotes.js",
  "./js/ocean.js", "./js/weatherRoofs.js",
  "./js/skyCycle.js",
  "./js/fx.js",
  "./js/wake.js",
  "./js/toon.js",
  "./js/props.js",
  "./js/upgradeVisuals.js", "./js/fleetClasses.js",
  "./js/hullDetails.js",
  "./js/shipMotion.js",
  "./js/captainDeck.js",
  "./js/captainQuarters.js",
  "./js/ladderMotion.js", "./js/shipAccess.js", "./js/gunDeck.js", "./js/shipCrewRoster.js", "./js/dock/crewRosterPanel.js", "./js/dock/aboardParrot.js", "./js/boardingGunSlot.js",
  "./js/captainBerth.js",
  "./js/chartDesk.js",
  "./js/quartersFinish.js", "./js/shipJoinery.js",
  "./js/shipFinish.js",
  "./js/standingRig.js",
  "./js/navalGuns.js",
  "./js/gunCarriage.js",
  "./js/captainRoute.js",
  "./js/lookoutRoute.js",
  "./js/sailPlan.js",
  "./js/skins.js",
  "./js/skinPreview.js",
  "./assets/ships/thumbs/manifest.js",
  "./js/healthDrops.js",
  "./js/tutorial.js",
  "./js/harborTutorial.js", "./js/harborTutorialSteps.js", // [v592] first-run harbor cutscene
  "./js/net.js",
  "./js/tavern/boards.js",
  "./js/tavern/cast.js",
  "./js/tavern/furniture.js",
  "./js/tavern/games.js",
  "./js/tavern/hall.js", "./js/tavern/exterior.js",
  "./js/tavern/cameraLens.js",
  "./js/tavern/layout.js",
  "./js/tavern/music.js",
  "./js/tavern/native.js",
  "./js/tavern/parcel.js",
  "./js/tavern/pub.js",
  "./js/tavern/social.js",
  "./js/tavern/sports.js",
  "./js/tavern/surfaces.js", "./js/tavern/albedos.js", "./js/tavern/albedos.worker.js",
  "./js/tavern/timbers.js",
  "./js/legendary/armory.js",
  "./js/legendary/collection.js",
  "./js/legendary/firearms.js",
  "./js/legendary/forge.js",
  "./js/legendary/glimmer.js",
  "./js/legendary/gunPatterns.js",
  "./js/legendary/patterns.js",
  "./js/legendary/reveal.js",
  "./js/legendary/smith.js",
  "./js/transport.js",
  "./js/netGate.js",
  "./js/pollScale.js", // [scale] Fix 2 poll intervals
  "./js/pulse.js", // [scale-free] batched background pvp polls
  "./js/joinBurst.js", // [scale-burst] first-load jitter
  "./js/joinQueue.js", // [join-queue] title-screen world cap (v577 card)
  "./js/worldAfk.js", // [scale-afk] title-screen idle kick, frees world_cap
  "./js/keybinds.js",
  "./js/avatar.js",
  "./js/controlsUi.js",
  "./js/hudDeclutter.js", // [v350] gameplay hint lifecycle
  "./js/gamepad.js", // [v223] controllers + console browsers
  "./js/ui/padKeyboard.js", // [v640] pad-only on-screen keyboard for name + password
  "./js/dock/shorePad.js", // [pad-shore] grid nav + at-sea anchor helpers
  "./js/domConfirm.js", // [pad-parity] in-page confirm box
  "./js/skinLooks.js",
  "./js/pvp.js",
  "./js/pvpSave.js", "./js/localProgressExport.js", "./js/gunsmithContract.js",
  "./js/collectionAuthority.js", "./js/newCollectionCatalog.js",
  "./js/pvpSkins.js",
  "./js/islandShop.js",
  "./js/pillyShopCard.js",
  "./js/pillyEntries.js",
  "./js/shopCatalog.js",
  "./js/dock/zipline.js", // [v296] Emerly zipline
  "./js/dock/canoe.js", // [v311] sail-around offshore anchor + canoe + ship recall
  "./js/boosts.js", // [Emerly] ITEM SKILL BOOSTS (shop.js, pvp.js, islandShop.js import it)
  "./js/shopGoals.js", // [Timothy] shop goal progress (islandShop.js imports it)
  "./js/prestige.js", // [prestige] emblem + reward text (pvp.js, shop.js, uiProfile.js)
  "./js/modeKills.js", // [Timothy] pvp.js imports it (BR kills by mode, display only)
  "./js/islandMap.js",
  "./js/islandGeography.js",
  "./js/dock/streetSigns.js", // [v335] no-op stub (3D street signs removed)
  "./js/mapIcons.js",
  "./js/mapLandmarks.js",
  "./js/mapBuildings.js",
  "./js/mapWaypoint.js",
  "./js/dock/buildingWaypoint.js",
  "./js/pvpBoard.js", "./js/harborDirectory.js",
  "./js/squads.js",
  "./assets/ships/pvp/unlockSkins.js",
  "./assets/ships/pvp/mobileSkins.js",
  "./assets/ships/pvp/partsOverride.js",
  "./assets/ships/pvp/diamond.js",
  "./assets/ships/pvp/pvpKit.js",
  "./assets/ships/pvp/golden.js",
  "./assets/ships/pvp/ghost.js",
  "./assets/ships/pvp/kraken.js",
  "./assets/ships/pvp/flaming.js",
  "./assets/ships/pvp/tierLooks.js",
  "./assets/ships/pvp/flamingRedesign.js",
  "./assets/ships/pvp/flameFlow.js",
  "./js/newShipsTable.js", // [Emerly] the one table: which prestige gives each new hull
  "./js/newShips.js", // [Emerly] the five new hulls (pvpSkins.js + pvp.js import it)
  "./assets/ships/pvp/newShips/kit.js",
  "./assets/ships/pvp/newShips/opal.js",
  "./assets/ships/pvp/newShips/leviathan.js",
  "./assets/ships/pvp/newShips/celestial.js",
  "./assets/ships/pvp/newShips/sunKing.js",
  "./assets/ships/pvp/newShips/poseidon.js",
  "./assets/JustAnotherHand.ttf", "./assets/fonts/BarlowCondensed-Black.ttf", // [hq-sportsbook] board display font
  "./assets/skull_transparent.png",
  "./assets/pumpfun_pirates_wordmark.png",
  "./assets/icons/icon-192.png",
  "./assets/icons/icon-512.png",
  "./assets/icons/icon-maskable-512.png",
  "./assets/icons/apple-touch-icon.png",
  "./assets/captains/1.jpg",
  "./assets/captains/10.jpg",
  "./assets/captains/100.jpg",
  "./assets/captains/106.jpg",
  "./assets/captains/11.jpg",
  "./assets/captains/12.jpg",
  "./assets/captains/13.jpg",
  "./assets/captains/15.jpg",
  "./assets/captains/16.jpg",
  "./assets/captains/172.jpg",
  "./assets/captains/224.jpg",
  "./assets/captains/250.jpg",
  "./assets/captains/253.jpg",
  "./assets/captains/307.jpg",
  "./assets/captains/310.jpg",
  "./assets/captains/321.jpg",
  "./assets/captains/325.jpg",
  "./assets/captains/33.jpg",
  "./assets/captains/333.jpg",
  "./assets/captains/74.jpg",
  // Lazy first-party code is release-pinned too; never serve a new chunk to an older app.
  "./css/shipPaint.css", "./js/adminPortal.js", "./js/bondfx.js",
  "./js/boot.js", "./js/captainBoard.js", "./js/crewWardrobe.js",
  "./js/dev/reach.js", "./js/dock/berthLabels.js", "./js/dock/berthSigns.js",
  "./js/dock/borrowedSeal.js", "./js/dock/cipherWheel.js", "./js/dock/gpuWarmup.js",
  "./js/dock/lights.js", "./js/dock/miniGames.js", "./js/dock/paintStand.js",
  "./js/dock/pumpfun.js", "./js/dock/skinPicker.js", "./js/dock/squadHall.js",
  "./js/dock/voyageGames.js", "./js/env.js", "./js/framebust.js",
  "./js/friends.js", "./js/geoFloat.js", "./js/goldFormat.js",
  "./js/hudHide.js", "./js/inventory/givePick.js", "./js/inventory/islandGoods.js",
  "./js/inventory/itemArt.js", "./js/inventory/itemIcon.js", "./js/inventory/raritySort.js",
  "./js/island/areas/treasureTrader.js", "./js/island/areas/usa250.js", "./js/island/buildBuildings.js",
  "./js/island/casinoFelt.js", "./js/island/casinoLook.js", "./js/island/clothesLook.js",
  "./js/island/d2Blender.js", "./js/island/gateJunction.js", "./js/island/main.js",
  "./js/island/moneyMakers/api.js", "./js/island/moneyMakers/directObjective.js", "./js/island/moneyMakers/objectivePayment.js", "./js/island/moneyMakers/config.js", "./js/island/moneyMakers/enemies.js", "./js/island/moneyMakers/pillyHud.js",
  "./js/island/moneyMakers/props.js", "./js/island/moneyMakers/shopFronts.js", "./js/island/moneyMakers/staticBatch.js",
  "./js/island/outfitStore.js", "./js/island/paveCover.js", "./js/island/roomGen.js",
  "./js/island/shipStore.js", "./js/island/shopKeepers.js", "./js/island/treeCollision.js",
  "./js/island/village.js", "./js/island/villageBuild.js", "./js/island/weaponShopFinish.js",
  "./js/island/winterCraft.js", "./js/island/winterDistricts.js", "./js/island/winterHill.js",
  "./js/island/winterSailors.js", "./js/island/winterWonderland.js",
  "./js/holidayCalendar.js",
  "./js/island/holidayBall.js",
  "./js/island/holidayCraft.js",
  "./js/island/holidayDisplay.js",
  "./js/island/holidayFireworks.js",
  "./js/island/holidayMotion.js",
  "./js/island/holidayPlaza.js",
  "./js/island/holidayRoutes.js",
  "./js/kothAttr.js",
  "./js/musketUpgrades.js", "./js/nativeViewArm.js", "./js/newWardrobePreview.js",
  "./js/onfoot/bonePirate.js", "./js/onfoot/skeletonV9.js", "./js/onfoot/canoeSeat.js", "./js/onfoot/capsulePirate.js",
  "./js/onfoot/emotePose.js", "./js/onfoot/pilly.js", "./js/onfoot/retarget.js",
  "./js/onfoot/scubaFins.js", "./js/onfoot/scubaKit.js", "./js/onfoot/scubaMask.js",
  "./js/onfoot/scubaPack.js", "./js/onfoot/scubaSuit.js", "./js/onfoot/v7Sword.js",
  "./js/opt.js", "./js/parrotFlight.js", "./js/passage.js",
  "./js/petsPanel.js", "./js/phoneMode.js", "./js/privateerHats.js",
  "./js/privateerMixPreview.js", "./js/privateerPreviewRig.js", "./js/privateerStyles.js",
  "./js/privateerTrims.js", "./js/pumpfun/appSign.js", "./js/pumpfun/boardRefresh.js",
  "./js/pumpfun/boardgrid.js", "./js/pumpfun/boardkit.js", "./js/pumpfun/boardtexture.js",
  "./js/pumpfun/dexpaid.js", "./js/pumpfun/dexpanel.js", "./js/pumpfun/feeds.js",
  "./js/pumpfun/links.js", "./js/pumpfun/liveui.js", "./js/pumpfun/logos.js",
  "./js/pumpfun/market.js", "./js/pumpfun/model.js", "./js/pumpfun/petlook.js",
  "./js/pumpfun/portal.js", "./js/pumpfun/render.js", "./js/pumpfun/site.js",
  "./js/pumpfun/gatehouse.js", "./js/pumpfun/exchangeHall.js", "./js/pumpfun/hqBuildingModel.js", "./js/pumpfun/hqBuildingFinish.js",
  "./js/pumpfun/wallboards.js", "./js/pumpfun/wallpanels.js", "./js/safe.js",
  "./js/shipCompile.js", "./js/shipPaint.js", "./js/shipPaintDialog.js", "./js/shipWorkshopUpgrades.js", "./js/shipPartsCatalog.js",
  "./js/shipPaintLocal.js", "./js/social.js", "./js/usa250/data.js", "./js/usa250/architecture.js",
  "./js/usa250/feed.js", "./js/usa250/ui.js", "./js/v6Legacy.js",
  "./js/v7fFitData.js", "./js/v7mFitData.js", "./js/voiceChat.js",
  "./js/walletVerify.js",
  './js/whiteSharkForm.js',
  './js/onfoot/shoreOrders.js',
  './js/onfoot/fieldMotion.js',
];
// [v100] art (GLBs + kit textures, ~12 MB): fetched in the background after install (never blocks the update); the fetch handler caches whatever a device actually loads
const ASSETS = [
  // Lossless tavern surfaces: on-demand in normal launches.
  "./assets/tavern/albedo-v1/deck-high.webp",
  "./assets/tavern/albedo-v1/deck-low.webp",
  "./assets/tavern/albedo-v1/fabric-high.webp",
  "./assets/tavern/albedo-v1/fabric-low.webp",
  "./assets/tavern/albedo-v1/metal-high.webp",
  "./assets/tavern/albedo-v1/metal-low.webp",
  "./assets/tavern/albedo-v1/parquet-high.webp",
  "./assets/tavern/albedo-v1/parquet-low.webp",
  "./assets/tavern/albedo-v1/roof-high.webp",
  "./assets/tavern/albedo-v1/roof-low.webp",
  "./assets/tavern/albedo-v1/stone-high.webp",
  "./assets/tavern/albedo-v1/stone-low.webp",
  "./assets/tavern/albedo-v1/wood-high.webp",
  "./assets/tavern/albedo-v1/wood-low.webp",
  // On-demand artwork for the two loading screens.
  "./assets/passage/montage-poster.webp", "./assets/passage/montage-poster-portrait.webp",
  "./assets/fonts/CinzelDecorative-Bold.ttf",
  "./assets/island/tex/forest-bark-low.webp", "./assets/island/tex/forest-sprays-low.webp", "./assets/island/tex/forest-horizon.webp",
  "./assets/island/tex/wharf-oak.webp",
  "./assets/island/tex/coliseum-low.webp", "./assets/island/tex/coliseum-seal-low.webp",
  "./assets/island/tex/court-low.webp", // Compact fallback. Higher tiers load on demand.
  "./assets/ships/kit/player_kit.glb",
  "./assets/ships/kit/player_kit_lo.glb",
  "./assets/ships/kit/pilly-fleet-lod-v1.bin",
  "./assets/ships/kit/cabin-island-chart.webp?v=1361",
  "./assets/ships/gear/figureheads_hi.glb",
  "./assets/ships/gear/figureheads_lo.glb",
  "./assets/ships/kit/deck_d.jpg",
  "./assets/ships/kit/deck_d_lo.jpg",
  "./assets/ships/kit/deck_n.jpg",
  "./assets/ships/kit/deck_n_lo.jpg",
  "./assets/ships/kit/hull_d.jpg",
  "./assets/ships/kit/hull_d_lo.jpg",
  "./assets/ships/kit/hull_n.jpg",
  "./assets/ships/kit/hull_n_lo.jpg",
  "./assets/ships/kit/sail_d.jpg",
  "./assets/ships/kit/sail_d_lo.jpg",
  "./assets/ships/kit/sail_n.jpg",
  "./assets/ships/kit/sail_n_lo.jpg",
  "./assets/pirates/pirate_male_hi.glb",
  "./assets/pirates/pirate_male_lo.glb",
  "./assets/pirates/pirate_female_hi.glb",
  "./assets/pirates/pirate_female_lo.glb",
  "./assets/pirates/pirate_male_v5_hi.glb",
  "./assets/pirates/pirate_male_v5_lo.glb",
  "./assets/pirates/pirate_female_v5_hi.glb",
  "./assets/pirates/pirate_female_v5_lo.glb",
  "./assets/pirates/pirate_male_v7_crew.glb",
  "./assets/pirates/pirate_female_v7_crew.glb",
  "./assets/pirates/v7_male_tint_far256.png",
  "./assets/pirates/v7_female_tint_far256.png",
  "./assets/pirates/items/v7_crew/cloth_coat_female_lo.glb",
  "./assets/pirates/items/v7_crew/cloth_coat_male_lo.glb",
  "./assets/pirates/items/v7_crew/cloth_shirt_female_lo.glb",
  "./assets/pirates/items/v7_crew/cloth_shirt_male_lo.glb",
  "./assets/pirates/items/v7_crew/cloth_singlet_female_lo.glb",
  "./assets/pirates/items/v7_crew/cloth_singlet_male_lo.glb",
  "./assets/pirates/items/v7_crew/cloth_suit_female_lo.glb",
  "./assets/pirates/items/v7_crew/cloth_suit_male_lo.glb",
  "./assets/pirates/items/v7_crew/cloth_tank_female_lo.glb",
  "./assets/pirates/items/v7_crew/cloth_tank_male_lo.glb",
  "./assets/pirates/items/v7_crew/cloth_tshirt_female_lo.glb",
  "./assets/pirates/items/v7_crew/cloth_tshirt_male_lo.glb",
  "./assets/pirates/skull_decal.png",
  // [Raul] weapon models (js/onfoot/swords.js loadWeaponModels)
  "./assets/pirates/items/v5/weapon_sword_rusty_hi.glb",
  "./assets/pirates/items/v5/weapon_sword_rusty_lo.glb",
  "./assets/pirates/items/v5/weapon_sword_cutlass_hi.glb",
  "./assets/pirates/items/v5/weapon_sword_cutlass_lo.glb",
  "./assets/pirates/items/v5/weapon_sword_rapier_hi.glb",
  "./assets/pirates/items/v5/weapon_sword_rapier_lo.glb",
  "./assets/pirates/items/v5/weapon_sword_bone_hi.glb",
  "./assets/pirates/items/v5/weapon_sword_bone_lo.glb",
  "./assets/pirates/items/v5/weapon_sword_sabre_gilded_hi.glb",
  "./assets/pirates/items/v5/weapon_sword_sabre_gilded_lo.glb",
  "./assets/pirates/items/v5/weapon_sword_blade_gold_hi.glb",
  "./assets/pirates/items/v5/weapon_sword_blade_gold_lo.glb",
  "./assets/pirates/items/v5/weapon_musket_rusty_hi.glb",
  "./assets/pirates/items/v5/weapon_musket_rusty_lo.glb",
  "./assets/pirates/items/v5/weapon_musket_navy_hi.glb",
  "./assets/pirates/items/v5/weapon_musket_navy_lo.glb",
  "./assets/pirates/items/v5/weapon_musket_blunder_hi.glb",
  "./assets/pirates/items/v5/weapon_musket_blunder_lo.glb",
  "./assets/pirates/items/v5/weapon_musket_dragoon_hi.glb",
  "./assets/pirates/items/v5/weapon_musket_dragoon_lo.glb",
  "./assets/pirates/items/v5/weapon_musket_bone_hi.glb",
  "./assets/pirates/items/v5/weapon_musket_bone_lo.glb",
  "./assets/pirates/items/v5/weapon_musket_blunder_gold_hi.glb",
  "./assets/pirates/items/v5/weapon_musket_blunder_gold_lo.glb",
  "./assets/pirates/items/v5/crown_female_hi.glb",
  "./assets/pirates/items/v5/crown_female_lo.glb",
  "./assets/pirates/items/v5/crown_male_hi.glb",
  "./assets/pirates/items/v5/crown_male_lo.glb",
  "./assets/pirates/items/v5/helmet_hq_female_hi.glb",
  "./assets/pirates/items/v5/helmet_hq_female_lo.glb",
  "./assets/pirates/items/v5/helmet_hq_male_hi.glb",
  "./assets/pirates/items/v5/helmet_hq_male_lo.glb",
  "./assets/pirates/items/v5/mask_luchador_female_hi.glb",
  "./assets/pirates/items/v5/mask_luchador_female_lo.glb",
  "./assets/pirates/items/v5/mask_luchador_male_hi.glb",
  "./assets/pirates/items/v5/mask_luchador_male_lo.glb",
  "./assets/pirates/items/v5/cloth_singlet_female_hi.glb",
  "./assets/pirates/items/v5/cloth_singlet_female_lo.glb",
  "./assets/pirates/items/v5/cloth_singlet_male_hi.glb",
  "./assets/pirates/items/v5/cloth_singlet_male_lo.glb",
  "./assets/pirates/items/v5/facepaint_retardio_female_hi.glb",
  "./assets/pirates/items/v5/facepaint_retardio_female_lo.glb",
  "./assets/pirates/items/v5/facepaint_retardio_male_hi.glb",
  "./assets/pirates/items/v5/facepaint_retardio_male_lo.glb",
  "./assets/pirates/items/v5/eyes_eyepatch_female_hi.glb",
  "./assets/pirates/items/v5/eyes_eyepatch_female_lo.glb",
  "./assets/pirates/items/v5/eyes_eyepatch_male_hi.glb",
  "./assets/pirates/items/v5/eyes_eyepatch_male_lo.glb",
  "./assets/pirates/items/v5/eyes_vr_female_hi.glb",
  "./assets/pirates/items/v5/eyes_vr_female_lo.glb",
  "./assets/pirates/items/v5/eyes_vr_male_hi.glb",
  "./assets/pirates/items/v5/eyes_vr_male_lo.glb",
  "./assets/pirates/items/v5/hat_bandana_female_hi.glb",
  "./assets/pirates/items/v5/hat_bandana_female_lo.glb",
  "./assets/pirates/items/v5/hat_bandana_male_hi.glb",
  "./assets/pirates/items/v5/hat_bandana_male_lo.glb",
  "./assets/pirates/items/v5/hat_bicorne_female_hi.glb",
  "./assets/pirates/items/v5/hat_bicorne_female_lo.glb",
  "./assets/pirates/items/v5/hat_bicorne_male_hi.glb",
  "./assets/pirates/items/v5/hat_bicorne_male_lo.glb",
  "./assets/pirates/items/v5/hat_tricorn_female_hi.glb",
  "./assets/pirates/items/v5/hat_tricorn_female_lo.glb",
  "./assets/pirates/items/v5/hat_tricorn_male_hi.glb",
  "./assets/pirates/items/v5/hat_tricorn_male_lo.glb",
  "./assets/pirates/items/v5/hook_l_female_hi.glb",
  "./assets/pirates/items/v5/hook_l_female_lo.glb",
  "./assets/pirates/items/v5/hook_l_male_hi.glb",
  "./assets/pirates/items/v5/hook_l_male_lo.glb",
  "./assets/pirates/items/v5/hook_r_female_hi.glb",
  "./assets/pirates/items/v5/hook_r_female_lo.glb",
  "./assets/pirates/items/v5/hook_r_male_hi.glb",
  "./assets/pirates/items/v5/hook_r_male_lo.glb",
  "./assets/pirates/items/v5/peg_l_female_hi.glb",
  "./assets/pirates/items/v5/peg_l_female_lo.glb",
  "./assets/pirates/items/v5/peg_l_male_hi.glb",
  "./assets/pirates/items/v5/peg_l_male_lo.glb",
  "./assets/pirates/items/v5/peg_r_female_hi.glb",
  "./assets/pirates/items/v5/peg_r_female_lo.glb",
  "./assets/pirates/items/v5/peg_r_male_hi.glb",
  "./assets/pirates/items/v5/peg_r_male_lo.glb",
  "./assets/pirates/gear_hi.glb", // [Timothy] shop gear (hats, eyewear, parrots, hooks)
  "./assets/pirates/gear_lo.glb",
  "./assets/island/town_kit.glb",
  "./assets/island/town_kit.webp.glb",
  "./assets/island/town_kit_low.glb",
  "./assets/island/town_kit_low.webp.glb",
  "./assets/island/plaza_shops.glb",
  "./assets/island/plaza_shops_low.glb",
  "./assets/island/casino_hall_low.glb",
  "./assets/island/captains_quarters.glb",
  // [Timothy hill street] only the phone (_low) models are precached; the High ones (3.7 MB) are cached on first use (network-first handler)
  "./assets/island/hill_street_low.glb",
  "./assets/island/hill_sword_shop_low.glb",
  "./assets/island/hill_musket_shop_low.glb",
  "./assets/island/hill_big_shop_low.glb",
  "./assets/island/docks.glb",
  "./assets/island/docks_low.glb",
  "./assets/island/battery.glb",
  "./assets/island/battery_low.glb",
  "./assets/island/tex/lib_lo.ktx2",   // [Timothy] material library, phone set (the desktop lib.ktx2 is cached on first use)
  "./assets/island/nature_kit.glb",
  "./assets/island/nature_kit.webp.glb",
  "./assets/island/nature_kit_low.glb",
  "./assets/island/nature_kit_low.webp.glb",
];
// [security M4] three.js is self-hosted in vendor/ (was jsDelivr, cached forever). Same-origin files are network-first
// below, so a bad copy can never stick; these are only precached for offline play (best effort).
const VENDOR = './vendor/three-0.165.0/';
const VENDOR_FILES = [
  VENDOR + 'build/three.module.min.js', // [perf2] minified (674 KB, was 1.28 MB)
  VENDOR + 'examples/jsm/controls/OrbitControls.js',
  VENDOR + 'examples/jsm/utils/BufferGeometryUtils.js',
  VENDOR + 'examples/jsm/geometries/RoundedBoxGeometry.js',
  VENDOR + 'examples/jsm/loaders/GLTFLoader.js',
  VENDOR + 'examples/jsm/loaders/DRACOLoader.js',
  VENDOR + 'examples/jsm/loaders/KTX2Loader.js',
  VENDOR + 'examples/jsm/libs/meshopt_decoder.module.js',
  VENDOR + 'examples/jsm/libs/ktx-parse.module.js',
  VENDOR + 'examples/jsm/libs/zstddec.module.js',
  VENDOR + 'examples/jsm/utils/WorkerPool.js',
  VENDOR + 'examples/jsm/utils/SkeletonUtils.js',
  './js/boot.js', './js/passage.js', './js/framebust.js', './js/env.js', './js/safe.js',
];
// [v101] the combat sound core (~290 KB) is precached above; voices, the victory stinger and the shanty (~800 KB)
// are cached on first use by the same-origin fetch handler below.
// high-quality post-processing modules: cached when a desktop/high-tier device fetches them (see fetch handler)

// [v339 mobile-stability] BANKSY t1792u: the worker's memory counts against the page's budget on iOS. The install used to run ASSETS.length (~340)
// copies at once, each re-opening every old cache, plus a 110-file addAll burst. Now: old caches opened ONCE, every list walked by a small pool
// (8 at a time), and phones skip the desktop-only art (heavy(): the hi kits, full-size island GLBs incl. captains_quarters.glb, cached on first use).
const isPhone = () => new URL(self.location.href).searchParams.get('m') === '1' || /Android|iPhone|iPad|iPod|Mobile/i.test(self.navigator?.userAgent || '');
const heavy = (u) => /\/assets\/tavern\/albedo-v1\/[^/]+-high\.webp$/.test(u) || (u.startsWith('./assets/passage/') && u.endsWith('-wide.webp')) || /_hi\.glb$/.test(u) || (/\/island\/[a-z_]+(\.webp)?\.glb$/.test(u) && !/_low/.test(u)) || (/\/kit\/[a-z_]+\.(glb|jpg)$/.test(u) && !/_lo\.(glb|jpg)$/.test(u)) || /captains_quarters\.glb$/.test(u);
async function pool(list, n, fn) { let i = 0; const run = async () => { while (i < list.length) { const u = list[i++]; try { await fn(u); } catch {} } }; await Promise.all(Array.from({ length: Math.min(n, list.length) }, run)); }
const releaseNumber = k => { const m=/^pfp-v(\d+)(-bridge)?$/.exec(k); return m ? Number(m[1])+(m[2]?.length ? .5 : 0) : NaN; };
const olderRelease = k => releaseNumber(k) < releaseNumber(VERSION);
const olderNames = keys => keys.filter(olderRelease).sort((a,b)=>releaseNumber(b)-releaseNumber(a));
const scopePath = new URL(self.registration.scope).pathname;
const inScope = path => new URL(path, self.registration.scope).href;

// Dictionary modules are optional. Keep the last good local copy for offline
// fallback, while each release prefers the fresh version on first use.
const LANGUAGE_FALLBACK = 'pfp-language-fallback-v1';
const LANGUAGE_PATHS = [
  "./js/languages/es.js", "./js/languages/pt-BR.js", "./js/languages/fr.js",
  "./js/languages/de.js", "./js/languages/ru.js", "./js/languages/zh-Hans.js",
  "./js/languages/it.js", "./js/languages/ja.js", "./js/languages/ko.js",
  "./js/languages/tr.js", "./js/languages/id.js", "./js/languages/zh-Hant.js",
];
const languageUrls = new Set(LANGUAGE_PATHS.map(path => new URL(path, self.location.href).href));
async function retainLanguages(oldCaches) {
  if (!oldCaches.length) return;
  try {
    const fallback = await caches.open(LANGUAGE_FALLBACK);
    await pool(LANGUAGE_PATHS, 3, async path => {
      for (const old of oldCaches) {
        const hit = await old.match(inScope(path));
        if (hit?.ok) { await fallback.put(inScope(path), hit); break; }
      }
    });
  } catch {} // Optional data can never reject installation.
}


// The art catalog includes several generations and quality tiers. Most
// devices only have a handful of those files. Ask for keys once per release,
// then open only the matching bodies. Never migrate application modules.
async function migrateArt(oldCaches, target, phone) {
  const wanted = new Map();
  for (const path of ASSETS) {
    if (phone && heavy(path)) continue;
    wanted.set(new URL(path, self.location.href).href, path);
  }
  for (const old of oldCaches) {
    if (!wanted.size) break;
    let urls;
    try { urls = new Set((await old.keys()).map(r => r.url).filter(url => wanted.has(url))); }
    catch { urls = [...wanted.keys()]; } // storage enumeration unavailable
    await pool([...urls], phone ? 3 : 8, async url => {
      const path = wanted.get(url);
      if (await target.match(path)) { wanted.delete(url); return; }
      const hit = await old.match(inScope(path));
      if (hit) { await target.put(path, hit); wanted.delete(url); }
    });
  }
}

// Generated by tools/perf/update_release_integrity.mjs AFTER the version
// and changed files are final. A matching index stamp cannot prove the
// deployment served a consistent graph (e.g. a stale foot.js).
// BEGIN GENERATED RELEASE INTEGRITY
const RELEASE_INTEGRITY = {
  "version": "v1409",
  "files": {
    "./js/fleetLivery.js": "890d22355779d1355983ce164505d35852f1e0f94eb53e56ee1df426d899d5ad",
    "./js/skinPreview.js": "84f492f703fd570bad8fcdb6dccd5e3723fd267396907d5ecc904d5262bd8eed",
    "./assets/ships/pvp/newShips/poseidon.js": "f6aa00a0d72a5ad6a8af99c7c1c6d40dab35d294fab9d827bb5f6572a0a12aad",
    "./assets/ships/pvp/flameFlow.js": "26f94f25e781d05deeccf496e1fdc0c754d5e9e227e8f453933926e4f31ef90d",
    "./assets/ships/pvp/flamingRedesign.js": "93d8274f9f3f5a32f58cfc5da61ed64a0860bae55962766e92bfbb73a83b3835",
    "./css/islandShop.css": "ca350b8d6d7919cbafb902bac24e9abcdaa09b320b009eae83c040bb64028361",
    "./css/shipPaint.css": "a18e4292c1b612a38315b3a6f17a6500131a2e52a5ba1374766bbfa741855ce9",
    "./css/style.css": "6d416c4fda359f78789bc3c2419cf81b28843fb4e9e62da3eb7d11e9ba1a4d27",
    "./index.html": "25e5ffa80822783bf2266b823930bd57d3876994f2aacb78795b313b9cfdd2bc",
    "./js/accountProgressHud.js": "168d294afabc1ff6feb31e50556d89ea442cad3c6fcefdf61e2c9970d59fd09f",
    "./js/accountUi.js": "31353fe2f581bd4c2023728a0b02d68e7810087168b273a30764839e1d0b1a28",
    "./js/actionNotices.js": "70e1e142e1105fc3e988112263395118d4abee3c49d0d364f71f872caaea70ce",
    "./js/adminMenu.js": "2aca5ae1a4058626465f9cf20361376b0613c4d80212365f26016e5f56d16514",
    "./js/adminPortal.js": "79e65882df95ac2e173c657145ce8f15e54e7c00509f0376d59cc7aabefc7a13",
    "./js/adminSpawn.js": "100ae36df3f7fc281577eef7956c927016e0dfdb8c74649e92744be7d9acf649",
    "./js/adminState.js": "66c135f82d2edcbc0808643807571864bc4dff90cd37d46b488ec6c77664ba03",
    "./js/adminWorld.js": "e8ad8b3b7d13822e7ccebe7e0f2c3886780d00076ffc2df42c670064c2a03daf",
    "./js/audio.js": "c4a87f697924c3f8dc86e719a88fba0bb283730f01db95c9689ae95f14e5258a",
    "./js/beaconSurface.js": "1b5a8d394ac77ec829504380ab2ef1442a87ae3835d334717a4c4596296b4e5d",
    "./js/boot.js": "cc1b4469409bd97a26d51b0aacfcbec0856910151675462bacded973a15d8daf",
    "./js/bootPeg.js": "33b859fda15aa4cad60dcd51dc7dd301344d5152eb35e7b01c8a24be85e1171a",
    "./js/buildVersion.js": "f47e9d015433fb95ea96aba782518ff2984dc66be3e429231d993ad92c135746",
    "./js/captainBoard.js": "2179f98a920d7c7c33ec80a134440dda7500d300eafa0a2daadde62bd5bfe5a7",
    "./js/captainQuarters.js": "81975e9ee4a1cb7bd16e57c27ef78ea16d1dba16c6ee995714f472f358f7a70a",
    "./js/carryWeapons.js": "501294696a4d5b8810091bb943b000aa47c2b28103beac829f98d31921da74c2",
    "./js/casino/engine.js": "0f95392e1eb74eb59e0ce22c40eb8cbd8cc10c6755886f36e25ce56fe3d3961a",
    "./js/casino/liveTable.js": "b4863653935f948f9f650d2a7ee0f6be4faa50acfe7464e5f409ad3199c9d468",
    "./js/casino/ui.js": "0b5442585cf848a949b99ccfbaa2f3447395501b3d926c3e74e51edc7d6bef2c",
    "./js/coastalRig.js": "c14aa0118352baa1cd60aae8e6a143b442dc3425f27c94e1f4c6421f868be27c",
    "./js/coastalSwim.js": "093bf5152be660f6b339d2b1bcef1e180b6678599ede12506352b4b17b0b9f6a",
    "./js/collectionAuthority.js": "7cf39e822cc4951b66ce41bcb0f3b9bb1baa2f379d53366dcc15d07d58609a2a",
    "./js/commodoreCloth.js": "35cdf83a097cfab23dc6b84ae70a7987674ba2a63875801ccfb19b638e08d403",
    "./js/crew.js": "8cc575e60de912c49774f1ea643d7e232a0eb583a05bb813b6454562f82e34ef",
    "./js/crewAiPilly.js": "54bf69c34366a6e5dd1c9f603bae4cdf1400bd280dba34ed87e387f6a91caa75",
    "./js/crewGunPose.js": "8f673eacf727e77d54a8bdcb035bbb7b7e4df655a209f96c3e11224f4a9e17d5",
    "./js/crewNativeV7.js": "70d44d84be4fc1ae818b169e4fe85a14bc95caa6dfee1f383b95695ee3e54038",
    "./js/crewPatrolMotion.js": "33bd9f76bc6fd1fe82bf8fe3779994ad22ec3038504503fcb24bf8bb18339834",
    "./js/crewProps.js": "e9c5a99ce8ba6aba47855c8e1cf41d860f7c3c960c9e6125b344d7b9a3b32dd2",
    "./js/crewV4.js": "32c00d8e4a61c10e8228a41e6ab9faa6ba65798d17c7e147464a0b4a16bab03a",
    "./js/dive/corals.js": "e833240bdeb0a102144677c4027c3c53b1aa8c638fe6a656aaa3ec794657f7bc",
    "./js/dock/ambientLocation.js": "2de95d457df94fc82bbacfba9c32ab9022152aa78b1761c702a5a80d801dcc25",
    "./js/dock/battery.js": "1f5942bdc6f970961b3a69988bea22a28eb3d8dbc07de2673efacf461c403726",
    "./js/dock/berthSync.js": "65d37b4048f1b27c10bd8b8f5c62f0711eac5d3e33daa9a1d08d0c31a1f754e8",
    "./js/dock/canoe.js": "ca91176793d09a6bce3374a93525416f09536bb48494ccd86c95df1744fde753",
    "./js/dock/chapters.js": "73907dc9eddfb3b437ac66447eaffe9c1c1ae69ffc457034c71be044782236b3",
    "./js/dock/chestReveal.js": "816dfca2c44e65bf98ffa892c14d4bcc93891d8d03562d9e5ce492c7cbb6373f",
    "./js/dock/deckWalk.js": "a0d621cbcd4ccf43b75c5be91d777e83ad6dda1ff00726dacb7c006580d3559e",
    "./js/dock/deepTreasure.js": "6456b3d869a8fe3b01bf6ff80f8f4721a7efcbfdc3ba25dc04ec168747c87ec0",
    "./js/dock/digVisual.js": "5da2d45987fdb4d690bb99601c0c8ba30cfccd27f63314b23ba68eb75cb9d5db",
    "./js/dock/drownedBellPlayable.js": "49516ec614870386af9a9652d9ba1da6e7c40dbc72c60190425c239fd7a1ce5e",
    "./js/dock/drownedBellScenes.js": "6aea91423ec97f74db27883d15d283a273dbebd4832f94080ada6519ee2eb1df",
    "./js/dock/fifthLight.js": "a1c83da1a4d98b8431cc1db03ca3582218fd90fa70e65a9612a42b0258b591d5",
    "./js/dock/fifthLightCampaign.js": "d1539b2fd4c1d54844e6a27ba057e5765d65958b115999c3ce6e4cfd745bf874",
    "./js/dock/fifthLightCast.js": "093d4423a2fffbd04a084cc81e8ca24304e2b2f426696e458b4a0636b0c2bd08",
    "./js/dock/fifthLightLocal.js": "68b1ce6c33e04b670f646c827de1f0b38927387350b567b45f1d479c271bac55",
    "./js/dock/fifthLightRoute.js": "01d2b8d2a00df2ff952118a7220610e8205d8b7cb566be8594eff9769019f381",
    "./js/dock/fifthLightScenes.js": "24f32dec73d6e216ff6f4874fda540f494a5322236e6645ae94ae8fc63b20676",
    "./js/dock/gpuWarmup.js": "efe6c7a709a77a74cb5d272558acf20f0d9bf94bea80eb57d020ac70fbf25bdb",
    "./js/dock/harborShipModel.js": "47b0ca759b74291b8d97b2659c915a460f529676cb5c9b0fe5b757f663200dc0",
    "./js/dock/holdWater.js": "bac6de583d9ffe65e7b158db629579159540af540cc2c6f2c4b44229c841e15a",
    "./js/dock/houses.js": "b91f73a711782dfdcc817b7dff6412d4dcdf82992f5db21cf7b98f2b0feb5f9e",
    "./js/dock/index.js": "3340b0e7ada5d551c17f4791c6194c798573a306de489c3c542fc637f5aae413",
    "./js/dock/indoorWalls.js": "351ab012f792346851c07ed4682b86dfda2e58d5a5326cb77350738e1a74ba32",
    "./js/dock/ladders.js": "011ae0c249b75f87e8cceaed2d44ef6dec2b2561a55adb80d503575d279253aa",
    "./js/dock/ledgeMantle.js": "fb64bcb3482dd764eee42068e8737f8117e07447636859027cd814d1736f34e2",
    "./js/dock/missionTracker.js": "07e7489ace532d96ac19368793a8a303cfe01c392280baf6ff58297d3d7849ac",
    "./js/dock/nftAura.js": "0f64ee174053666a0a397cfb25c9e4cb4e74bf47e0eec488616c3d52f8d65490",
    "./js/dock/pillyPatrol.js": "a2f9f9f47a8c606501ef484368662f7e2c652f72ec5dc1bb5e4cec30950c58aa",
    "./js/dock/pillyRewards.js": "84f95b79ed59aea06257240860d52a008f50cabfb686b5427c0413ffd1ec841b",
    "./js/dock/pillySites.js": "1082d49c9e8f067631cc972755334ec537058ebf69a3ca191375df042fcdf89e",
    "./js/dock/plaza.js": "42bb6b8f0645ed1b4586454b3ce8262ba8d0dd18fb705d566bc424fa411d2117",
    "./js/dock/portableFishing.js": "897036e3c5e1724d8b414bc0bf4fa538b49532d27ad99e02a3446aed0a8b2bf9",
    "./js/dock/powderTrailPlayable.js": "4f2acc3909b69beae883b6acbe443a41f212ed9f56ff9d9792b512c9fa586eff",
    "./js/dock/powderTrailScenes.js": "a2cb7992132f512efe0a05e424183ff502d7f2593d46e3e391dd766def502603",
    "./js/dock/prestigeAura.js": "9fbf397929e68982a6e6f1c244b8f3d099f3d4b766874c3f4c7ab3b55513e8e7",
    "./js/dock/pumpfun.js": "0276387b023b67231df61801b0e19073977e94eeec5e9bad7ac136d6548f8c26",
    "./js/dock/raidArrivalManifest.js": "aabac53c52ff894fec302c144750ce30cf906dcdc4c058aa81afd7a73f92b2f8",
    "./js/dock/raidArrivalTimeline.js": "e36a34a91abcf780fbce74051341f7c0daad818e77379c85c44de00a1d29d53d",
    "./js/dock/raidArrivalView.js": "b07c38139b87abf42e16c9ecc6cc993bdddc6803249dd95c3cd3fdb0f58533bb",
    "./js/dock/raidAuthority.js": "4927b3ea7b2e0cbdd26a26ea1023821539bd6463d5ff975c70e5dbb8e111921f",
    "./js/dock/raidHud.js": "218fcf1411cf4d5668de78cc6ae587f2931046bd7cbb1cace731c0ff90ba7583",
    "./js/dock/raidProbe.js": "c320ad063ddc9ce39ffba456c5493d6857dbec0020896734028405c4faf3a5f4",
    "./js/dock/raidRewards.js": "4f54a9d6671760ea56860d0cd0a1f29072786a099475818a4403c8d2c9fca102",
    "./js/dock/raidView.js": "7a60134718344a1285e612b08579c02157282da450d838e59d54541f392a5dd2",
    "./js/dock/remoteWork.js": "bd957b63f5685462d01afad743f1800ae2b9d84b4f3dd32fc08bda35f0c360f0",
    "./js/dock/rookCTF.js": "78e1144a3e5d2715ecf1216c9f7d73be39b34293ffe4e4597fe225c389c4b560",
    "./js/dock/shipHull.js": "aa0452ad8f504bff98ab4762a726349f6b497d16a4f686577f820dc5803cd3a2",
    "./js/dock/shipSwimHull.js": "09b09373d0edad7b8d34993d0ca005037805b668d49a2c3becfbd22fef6904a9",
    "./js/dock/shorePad.js": "f7e136d57ebf6b2b26cd313b3fa7ed13fc4e524296c302fd9908e805d910fac3",
    "./js/dock/storyCourse.js": "38dbed201fbbe5c224eba750af70a52d88c6e6cc86cea8e2adaf22b26ba25ad3",
    "./js/dock/storyMissions.js": "ea164e39b5af7952fe3ff47e73cb1dbabd4600d521c656f17b57db6f742dd257",
    "./js/dock/thornPractice.js": "8261dc8fa9e8e34929a3007eb31ee0aca9f0473c5bc1edff0c5d5ad6e2c0b39b",
    "./js/dock/treasure.js": "64dbd8010f2be1c49d8557f55dae258877e054cdbe0a6ab1d8a9fc1a678c50c1",
    "./js/dock/underwaterLook.js": "93d93ad597689513f3fab6e5e80ffa3dbd9d2965cbd1835d38f2cd2d1c6bc6c3",
    "./js/dock/voyageEvents.js": "03686c53be440172ac02306238f2acd9a47ad90505b8cf8d9d0dd9dfa8316dd7",
    "./js/dock/world.js": "9e0e3452c2bbd3928cc829b31ddcde6c2050b198448e6c78bf412fdcef225894",
    "./js/dock/zipline.js": "7c62ead555f1202cf1395aa82c3c8bcb4250e1ce96017cc817f2e7c0bd8b8537",
    "./js/emotes.js": "e7f51cbdcf7e9108f992082fce2a66b7a447100bca51889c0e5db08f1eff3055",
    "./js/femalePlait.js": "b6d326b7dbf52c27b82110b932b769e968f76afe2ba5bd76042358af0665ec75",
    "./js/friends.js": "54fd83a7f082111f919727e65ccdf30ef4bc17047d4367f04ac9a03c9a209b47",
    "./js/fx.js": "4c9f6539dfa5b7237ca26892605f96a46238a9ba012be2e57f3c6f90dcd57005",
    "./js/gamepad.js": "c54758ed7747b9e46a1ce4496ddc3afb2e9c584b4b9ba513e98e9d7cf7053cb1",
    "./js/gearThumbs.js": "8343d117adc64a95050c17fc37a47b9521bd00d7e95383c4896cd04305aefb1d",
    "./js/graphicsBudget.js": "5d17a1278b63f0244bdfd4857ac66cce8d4fb04f8bcb43015283e749a1fd22de",
    "./js/gunDeck.js": "c21f6bef5baca953d92f1e05efe76c6fd4ae5f32974e05c9f9d77f43a7932204",
    "./js/gunsmithContract.js": "31ad8bbf3c6b633c56d2179923cd62f2941555689f8e150b41407b79642d4875",
    "./js/harborDirectory.js": "ea5048027c5d6064ea871eb4210f5ef01e4feb14312a8537cdd32b2b213e657f",
    "./js/harborTutorial.js": "77911c387dccd393dd517067dcfc0af8a4ca2b57350211aef63d48412cffc71f",
    "./js/headset.js": "69f45b11841b309d198b159fc008a3e6d3662b245bae08baa6f00c69aa8fc84e",
    "./js/holidayCalendar.js": "f3400b978b3545e1a5d83efaf5ac937a88f610b255c6374a92cc8e1d7de75bb7",
    "./js/i18n.js": "eb3f1e4c1f023f76fc24bab24dafa51766148d2cf4fb11de0053e969fa306c12",
    "./js/inventory/fittingPanel.js": "a775d6a9546a7264cd478088dd6404a62836f39559e004fe9856198d8a867dc5",
    "./js/inventory/itemGuide.js": "5a43bc02dcd1eb63d8c0f6b1c0d249e25a08e99dd21b67bcc5b649e85ef3c3f3",
    "./js/inventory/packStyle.js": "dc9160b347b66249498748af444b93252d4e9c1a2659c8b5fca72443558ee64e",
    "./js/inventory/ui.js": "bff4637eec6c13d461a1abf13d81c14192b6064d50026cdfcaad1105a3333b50",
    "./js/island/areas/capeEmber.js": "87695d9ba3c667db952d203c226a5cad231ffab35b82b5362cfc898c199af957",
    "./js/island/areas/cascade.js": "80c1cfabb53dc10c80d35622183a37d4dba4b4b52ee321237f0ca8489c0869f8",
    "./js/island/areas/coastPanel.js": "1fe9e543a76ab20b57f7a2b70f54fae4f3221603a9fef07edec6cd2d540701f5",
    "./js/island/areas/cottageWell.js": "3f8efdca6b509bdd009ca5bf7ae635c511fd2da506eacf8282bde034e401f3d3",
    "./js/island/areas/cottages.js": "f9a6d173c0676fa35726995801f28b8c4a0062b7f1d25ca6c93c658379a5e5c5",
    "./js/island/areas/fort.js": "89b6e17f9a020daddaab5d477abb29a60cfb5ede43d1759f86e1e5446fc2fca3",
    "./js/island/areas/gillyLanding.js": "479e32bed24b4340a63c2859ff1066bc82c4dee8593920f4cd6d0b9465cf3e66",
    "./js/island/areas/hillRound.js": "d0d1d8d66a461a611e96bd535a07f10c750546e5ae45ce08eec6536dc2e64071",
    "./js/island/areas/index.js": "d765745cab61c324258e8db2fee4b41cecc2cb87fd3aabfb468d1e605ec061db",
    "./js/island/areas/jungle.js": "32b739ae46d8f0f17f5a6edcff7f46ec4b1b70c7364141ff243b269074024308",
    "./js/island/areas/lagoon.js": "ca28e101db23d9fa320b5c129405463bf0a30f863e4788ce1c45aecd7508ad17",
    "./js/island/areas/lagoonArt.js": "61ba7e35c4c1939e7577650dbffb98ed431229418d35b953b5c6ea6437c2d933",
    "./js/island/areas/pillyStronghold.js": "a910c937052106109ea209784eca4ca1c2dd0bc151ca0a0b3ee8dd9d0e5ebaa9",
    "./js/island/areas/roost.js": "76f1ed9aac798d98dad58a962d36f8f6183b9c03114ff70c5d0a2974150d4729",
    "./js/island/areas/roostDeck.js": "e12cdd65e8e39f50218304be537f2219b97592447c8c1160cf65dcb25fe7ad74",
    "./js/island/areas/roostHouse.js": "0f4af58efe0cb19f96b9c35d5d8eddfc2c925c4ce4edf41fdd33886493fab547",
    "./js/island/areas/roostSite.js": "280ce0b5214faaafaf6f5d5957be993f0da69c1dedfeb986649bb63506d4fbe9",
    "./js/island/areas/roostSpiral.js": "2034f45b7d7eb2cb8f273269132b8a92bfcfe1b5f459d7430916cb36044cad0c",
    "./js/island/areas/roostTree.js": "70ad02f4b517be4c3bcfafb7485faf77a4f39d06ca6bb55b15f638ac6cca975a",
    "./js/island/areas/route.js": "9bb2bc53dd43ac696cf6dfed8236c876752629018a21f20477a2b2ff945acab7",
    "./js/island/areas/rumWorks.js": "fcff3b2243b509595c1e87d8d67a7559a3952f9d6396a535340687f8345f782e",
    "./js/island/areas/salvageQuay.js": "5b457e1a6f6ffc7f74133883e830acf48360e9b1061862963c86947d123447dd",
    "./js/island/areas/southCoast.js": "622e926d684e836fbcc605db30da55053b517bda27be4a1243f3044949911a46",
    "./js/island/areas/southSites.js": "768791eeb30d7562e685c9b1fcc5e25633176da1bc61194bea40c28723c0065b",
    "./js/island/areas/summitDetails.js": "c18877844034fc622146961c9edde6e78c1d3fd05c364ca640790599577b10d7",
    "./js/island/areas/thornwatch.js": "5687110d99f8b37de220e737a120aa7c7258429a19c6b17cb7da88b6a567fdb6",
    "./js/island/areas/usa250.js": "536dd6bcb68961e84de4bcd716a2593974a7ee117cc248058d9316d1cfea6ebe",
    "./js/island/armsGallery.js": "c98d27dc511a47c9e2396575dc9378ac82fecf40e5700835f1e902c573705346",
    "./js/island/battery.js": "9e3c8c143d755b5310e9c621986835b25b208cc15dc12f6705472aeaad87f448",
    "./js/island/batteryWorks.js": "0fab8040817da56b5673d4d0d11b9a604c88db7f71206ded405a868a6d892ad5",
    "./js/island/battleAreas.js": "9d5a08784437bcdb97237346e7db3231cbef9a1e1ac3243e2a6a45865406c5a2",
    "./js/island/casino.js": "a93b75c2a03f40c0275c2463480ad5d6f53a93e25add5a9e89a4761a7db9efb1",
    "./js/island/casinoArt.js": "f89ca07e0f818fc4fe1a8cb7558d53b5cbee0546f45ec38b0d55011d2e420148",
    "./js/island/casinoLazy.js": "13dcf8a4ec878e732313434fca3d3c317f376bebd1c5b0f5f5858e33dbe769d0",
    "./js/island/casinoLook.js": "5472cb55cec17c74de3eab88649ccef035d21d76e2188ebbc5187759690386e4",
    "./js/island/climbTops.js": "8e277191d458eae7dbb67821d70c79eeb01ac971ed596f08dbf00a4264778430",
    "./js/island/coast.js": "955f5833218eb1dda678ab7968ad9ae931354090dc13ac6d04eda7a4b5b5d6e0",
    "./js/island/coliseum.js": "3c2ce2e524a8c4f159ef652354ec047e99922d4753b3e7d8bf9ea43f7bd895fe",
    "./js/island/coliseumBowl.js": "f582cd61e5e107bdf853cf6ca4d0398113aa05ce6d6bafd0d67aa11194506e7c",
    "./js/island/coliseumFinish.js": "d740cf233d90b123fb3e9d273fa1d6bd9abec290e43a0f7393a9a6638eb0ce9d",
    "./js/island/courtFinish.js": "5757371209f0196a65553ff1b1dcc765c377ca58ae61ab2b0201cae0d28a83ca",
    "./js/island/crabSites.js": "90630bf72f3d3ba83488746ea089bb3007ceaa69c5e5b6c1135229f0b7026f32",
    "./js/island/crownStair.js": "d169c64dcb74dc978ef381bcf8919b7f18ce36761ff0d2a7377b172e0839ad46",
    "./js/island/digSpots.js": "2dd3554be19df441cda08cf6c713758cc32e60dd8aacbd2c9be85c724d71fd3b",
    "./js/island/eastQuay.js": "2a2639d8477974f6fe131d3bf176d9f5e320ccbd6cb93fe4836e177dd32a76a5",
    "./js/island/fallsPassage.js": "6a1b552591b9c058da3aa6573f4a54584837270e9eb80a782d87d070de709d3f",
    "./js/island/fishDisplaySkin.js": "3999bf2ace67185981310afd3282c01863707094e46a63a2bf0966075a7cd7c8",
    "./js/island/fishHall.js": "38d8b2cf953f942d8b86288cb4122f9ec4119b93c5eeceae8c4858de47e17293",
    "./js/island/foot.js": "4c48e466651d071f4d2f199b569c3ef419add1a0bd81ec16600046b5980d16ae",
    "./js/island/forestCanopy.js": "4ea3cbaa59e74845fd101757af7b1a45d10d57f3a1575749c9d9c164ce787b58",
    "./js/island/forestHorizon.js": "c7c056f3f5ec709bda29bda9e1e0fa16d62bf242a1d16085e583e6915f2dd089",
    "./js/island/ground.js": "dc41713e6b0ba22f74714e10e7bee1d123705fb746f993163c6d2019a3f55bf2",
    "./js/island/guildFinish.js": "220d1e052d26de0ef85c4e4e82f5eefe37e9030153de27df60435d6f5f586f6b",
    "./js/island/harbor.js": "e7717f503e62e4a1befecdd3a95ee49f1e4f51ed1118a86b9d71a838b3ae07c3",
    "./js/island/harborHolidayTree.js": "a919c81cf6cffac888ba94588a1167680418ea3ba11c85c90a126a9407c1aa14",
    "./js/island/harborLife.js": "a47de2f3a8da07f33136b19971ee57964db3616c7d27c421950e338e27ce022c",
    "./js/island/harborPaving.js": "5a130b3bd901f239cc7a2d2f056932f1879570a03d5d9b98f16108554467e941",
    "./js/island/hillDoorDress.js": "7dfdf0f7a3dbdb5842b301cae2bcdc7bbb9e68b8b6df03c63cf8d13880b9e0ae",
    "./js/island/hillStreet.js": "551301bbc7eba2110bc7884787d45d7895bf087bf6a11ae8752268890e59dacb",
    "./js/island/holidayBall.js": "0c3713daefbf9111482189f317da7229811cf1894822c3eeb2a905355ac49922",
    "./js/island/holidayCoasts.js": "46353c9c0e07d0ab8c4d67219638e1c97452c54714c9138d5110e0a51fca1df9",
    "./js/island/holidayCraft.js": "dd47046826f4f1c16efac263ed6f08a744935c26f80bba2cc027fec95cc828ec",
    "./js/island/holidayDisplay.js": "f1e428d72a8b1c88ade10d596a13321fc074eb798b6fbd269d4f9f3f6d950343",
    "./js/island/holidayFireworks.js": "66559a7d396c9bb7440080829f9f2a2903c51e3393e9b9bfa9edfca44b67e9cc",
    "./js/island/holidayMist.js": "e78341932ddfca90550c0c3e176ccdbbc79afcc9837ae16195a83bbea8613556",
    "./js/island/holidayMotion.js": "63bb6babc4c8fdd73941fb18137530b5e5238b9b11b17b718968e8410a99682f",
    "./js/island/holidayPlaza.js": "5d4b3b6f099787711a1babe43642628b06991965e329c92b77c02e4b781fc175",
    "./js/island/holidayRoutes.js": "c5dc843c58703a402a1de6b1d77769affb11d51b56e52093ee24eddd1614a48a",
    "./js/island/holidaySanta.js": "5e4c263d48dbd027574e8c2c0b3801d17dad86a2a4c2ed4658d8b1194f4bd2c6",
    "./js/island/libTex.js": "4cf3cf6471bc88440f3792423ff6cbcab27be7507ef98fae0633a2cacd0c193e",
    "./js/island/liveWheel.js": "384f259b4f57375a81ed7b14927fd53225130e132a9047a9bc2e92a4ef307748",
    "./js/island/look.js": "1bbf0018767a0b41129ca353c9c49cb0c791b16d3ba4edcc87a7c3cccb1b2fa4",
    "./js/island/meadow.js": "594d760f08f2aedef06618d97aa6196fd6022c5ced95fdeb0cc952037712ae91",
    "./js/island/moneyMakers/api.js": "cd15208a7985415c35a8187a0232f0f829d2a90d4a3384cf65fc2fbf5ef3c86f",
    "./js/island/moneyMakers/directObjective.js": "9a97b81ec949b522a50c1368c5f7d1c681447bbfb5158dca1d3a6caedfcdb88f",
    "./js/island/moneyMakers/enemies.js": "7ce37d4c4e8c2cb74fc88e55d54f40668c242f503e04503ba4871a76e0970110",
    "./js/island/moneyMakers/index.js": "dd7965fa6f4821c6aa37c65922755e5e6b7ba879ed3552afc41ad71a126971e4",
    "./js/island/moneyMakers/objectivePayment.js": "27345c077e55970fdcc63d79ad2070b67be550f79c9027e9d11eedbe97d3622f",
    "./js/island/moneyMakers/pillyHud.js": "1636a207cb966474f975e4c309de6151229f5ad0399d781fd4321b182576f47d",
    "./js/island/moneyMakers/props.js": "c00db65e1847ad92cb0b67e79dc715e52a746487d8e54d8a216523fed6415a32",
    "./js/island/moneyMakers/ui.js": "22ca2e8c9fdf947a45f8ee71c0e772b62dea99cb81663db8f375555b4bfcce78",
    "./js/island/plazaMannequins.js": "01a6f94ed9ab2a58bbbc756f8fd1878e71f98e845a204056033fe972090eafa4",
    "./js/island/plazaShops.js": "ed1dd17ab4d49ab7314405f0a8c105ca375f5841c2fe4de19083913b31ba1f35",
    "./js/island/plazaTown.js": "7c0758472480bdcfa15307b6096b46ae3b3a9de44e1887786c671ba521460598",
    "./js/island/riverWater.js": "652f242fcbb818a62ec71c9ddf24c982000b28d1faf99b7fdc4a9916984675eb",
    "./js/island/shardSpawns.js": "27d9df3c3d25896d13a27407f1fc268668a0d0b4ae915284a910ac93141d53fe",
    "./js/island/shipwrightHall.js": "7f737212893236edb92e2dd32a4ea427a870563a2f639326a233d53eadf3069d",
    "./js/island/shoreLifeV9.js": "806ef20bcc4f32dd119c6ed6dee7f4c5e749fa93fc12bac7d8a8cc0c1d9e7efe",
    "./js/island/shorePalm.js": "688b9e731f16031f8543b2d3a840f41092bdd57c319000f22b71dbca83abe980",
    "./js/island/skullApproach.js": "9c3562935870efb1b9ca9e65e0373efc42ae27aebf750a709f1ce2090fad4208",
    "./js/island/skullDescent.js": "54613bb1899ce77128897b6e9fe7762397bc60f88acfc614b4429e5014adfcdb",
    "./js/island/skullGallery.js": "ccbdf4f5299a3cefd90f65a223efa579e31228917ba3975ec6c41c3ccd0b4f15",
    "./js/island/skullVault.js": "e238bbec8ec3a0f2b1895286a6a09483b4a5dc5e5624f51d95263561faba0a83",
    "./js/island/skullVaultLook.js": "7d08207fc382d1292dba9d35d2ac2bb073ae99b4c6052e3ad2266af962faefba",
    "./js/island/skullWeathering.js": "409ffa089dd11b517a00b0f23a00d05bc7b68b3a3f6fb2f037aeb16499a66730",
    "./js/island/summit.js": "bab7e83f5ef7d7420f521baa5ecb30b55c32e5d7dbe0ca047b3599969d47347e",
    "./js/island/table3d.js": "c4b3965efbbd03d3c009231423a25def9686f04ca61c46185fadc96b376c9d97",
    "./js/island/terrainDetail.js": "351f5e85a2fd690791caf1173de37f69f2dab52945f834abf3501d3142deac80",
    "./js/island/terrainDetailWorker.js": "8a8b808f56ee51179de541943524e048d1a1d0dfd7ebd8d6f68abeb0ebb91c5e",
    "./js/island/townHouses.js": "fab6c851915cdb928b1930e944c1444a88560af461d94f987e3b0cc3ed972868",
    "./js/island/townkit.js": "7c4d2e7db7f03495a2d19d3d014dc202dad722eed70483c0b4bfeacec899dc7a",
    "./js/island/tradeKit.js": "788f8f5f92081175788cf25b31e0e0681bda8acf816de3564a7f72a6a36507ac",
    "./js/island/walkField.js": "7069971fad46c4cb719756a050edff539faa943449ed22602eaf23ee5152c55f",
    "./js/island/westBeachLanding.js": "5e33721a81d4425c6559e5c994b2f775cf703f1f5141b33fb7d3fbcbe3889de3",
    "./js/island/wildCrabs.js": "0327d97a2544253c0318e677c2283001688b9230d754adc37c90b750917d6876",
    "./js/island/winterDistricts.js": "4398c2eb71f4db19aba9634eb5df1ff436c210b29658d2eb39de08ed607e82bb",
    "./js/island/winterWonderland.js": "d9fa6853a01ef5af5cd01b94b51fea20ba2132a41ddf5b3f675c72b411c02e6c",
    "./js/islandMap.js": "9f7f4b33909a0c8ae2a31c619bae073823012f8b68b8a01ab048fc4908fe0066",
    "./js/islandShop.js": "a412cd1771a0c3ef12f2d2cb49326526bac31880905d34db1e9a3434886113d9",
    "./js/joinQueue.js": "fd371afffb985e3c269588ae558a42814f96550b57e8895498a98ef0c8d65b96",
    "./js/leaderboard.js": "336915dab10079f4cc110732286393f4972eaca7c8cc2199057ef373ece18a97",
    "./js/main.js": "ba11f0f70a2b5825096d45a559fcb82ddb296b441addd80c59641bc4ebd34536",
    "./js/mapAtlas.js": "93bbf109c9f2f7f87d0768355b713006d7c87253be6c8881addc040092a516c2",
    "./js/mapCartography.js": "d874d77836df560f6fa38922b7f633b360a032d6e772d80f85fb6b895375d458",
    "./js/mapBuildings.js": "9805eb88a0463b0ba511806f543928b1a04fbe22b5aca48df4d1810a9c8d4a46",
    "./js/mapIcons.js": "afd3af44f3db6b69b8089ec02bb3d03a47b606f52472d98be2d9d62c27ea91eb",
    "./js/mapSurvey.js": "5f326cb8555dfa0cac1f3f0589ab163822db80876871c86471a965d604a97777",
    "./js/marineForms.js": "38756e1eb6f56199052155727407f39d4374b620790ccde8eb3f6424204649ab",
    "./js/marineV9.js": "6a0418d3c5cd7191df903c179ad118ace256db6b1bd221f03cfb222aae28fd1d",
    "./js/nativeViewArm.js": "14a1dfdd6e2056d9b7355685cf62719dae1056e597e7c8ed19869afe6476769e",
    "./js/net.js": "cb92847d11f5d964a3184a2cc407441aa104ea22b4ab4da56027d34a8f534dcb",
    "./js/newWardrobePreview.js": "99b181e2306661493b89c0fda2349bc26c92a26d49059f971179d6c32c9df62c",
    "./js/npc/islandPirates.js": "420f3ca8417e3d5187705e9e3a82f09a14e69d311dabc220f17fbbce94a54322",
    "./js/ocean.js": "791baaa9d64fd1733a10ec40b93d8663aba998cec559bbbdb844cc88ec4e8859",
    "./js/onfoot/battle.js": "bc9fc8cc4c283802615d24b078d49c42c93639be2cbcd2d9f87b1504c6ad6656",
    "./js/onfoot/canoeSeat.js": "18f22ee914c849af42f3d0727cc3a9b034889c05d4fcc539e20f1b48063dde1a",
    "./js/onfoot/combatFeedback.js": "10054f7f8ebd480853f3c0f22e055ca63caf23876873c29cdfb97056d28f6d49",
    "./js/onfoot/crewFight.js": "2bfeb5ab913eed2e8cfd15c482f6b75d11ac6b5e379897887d868c7616b94f6d",
    "./js/onfoot/crewRecovery.js": "feab4bc4c860e9d009d2f84c465c3bf2e32d927f7f806824091aa78b396b4835",
    "./js/onfoot/crouchInput.js": "68b9f24cbe594fd6ba464423536ad47787822c5d7d2dd5642379a9233c140d4b",
    "./js/onfoot/dockFollowerFooting.js": "83616faf2cc0a293cc2343ee88b87d23071f352940407551aa268a0db9211af4",
    "./js/onfoot/fieldMotion.js": "a47fbc592771765b5b5a4f93ff7637262984dc8d3ce2b428f1bfa204285d763c",
    "./js/onfoot/followPath.js": "43167de5f5a31a1b7cc482dd3f53a9521a815764c0c53d4e007c70e9cfb85eab",
    "./js/onfoot/followers.js": "a09e7ac4bc749d86f576ff5c92f64bad3700ec39a3f9895556e5dffae1c5b81e",
    "./js/onfoot/freeSwim.js": "d9c1c4fde4cec6c9bdbe6c5797fed73e1016802f6ca7045ac6d691b2d3f93e3a",
    "./js/onfoot/melee.js": "6a4f2bd375ebd41102ca4f6ce8df8c74353516edc80b10b9e4ecdfcacc8fb1fc",
    "./js/onfoot/net.js": "5b74bae017beadcf81a549cd754b6ec0fd85f59858389399569a115195751c16",
    "./js/onfoot/pets.js": "814051cb05c8bf08b18eadc1661210f55bdb6dcd3b9ba1ac34924e75b2a4b58d",
    "./js/onfoot/physics.js": "880cb50d49b11946ee6c129f58480b8d7b4523a7eda5e92e9c3c063573bb8620",
    "./js/onfoot/pirate.js": "20bed1ce34e2cb4814516140e69723912b37e8b503aab79bcb7aba8c9f7c4a94",
    "./js/onfoot/shoreCrew.js": "b4ae171525cbb018c66fa20a9dca772c331e83ffe13a9322c8936c57274f6b87",
    "./js/onfoot/shoreCrewBlade.js": "646ba8cdbdd911c6674e61dcd96fbeabb50f7905128eb772aff978202c2acf1b",
    "./js/onfoot/shoreOrders.js": "0483f73df55d37108eef8ad9be662a49a8bddedc8742baf725e35bc21cf3fbcf",
    "./js/onfoot/stanceMotion.js": "eb92378d27702f5a2013e6d77642aecbfd685427f17f9e0bd12c56f0718d985a",
    "./js/onfoot/swimPose.js": "fb8a0636c588e49452a2fe2f34687c1fd0ec6ec8e226066119174cdf01e0db05",
    "./js/onfoot/tps.js": "4e293215dd4c9c7823ef462e651f3e2bf307b190cce8d88d648f37a5209a6455",
    "./js/onfoot/v8Motion.js": "9d81e622734e68987e92e36357fe4442529e754fba8ce223c2cc7f5623319929",
    "./js/onfoot/walker.js": "fbbffb39837ed28fbba1de8624bcd7fb9d0c6996de82e8df6d89abffc4ec6cd9",
    "./js/parrotFlight.js": "dbd3f04c2a911167b11705fb2ce491debaab88c5f8019fd5fc79ceac16943f57",
    "./js/passage.js": "65c4a48de690776149a3d36aceb883059ddb643c917d07527c324c7fffb45d6c",
    "./js/perfDiagnostic.js": "1da05c5f284fba4623619303a34467cb0116401def3d66d0b28b744c0957a5a7",
    "./js/phoneMode.js": "01f23563e3af52114b585a904b30638497efeb9adb96db6a3eb23986b6745353",
    "./js/pillyBroadside.js": "e88db2b15c584b234246396c31faaf04fde12ee0808f6107f3f39e92d7ab4cbe",
    "./js/pillyFleet.js": "f55c0993eb8676a82d6f2ba7daf7774ffb611d3eeecb6095f2b9c1c6810e463f",
    "./js/pillyFleetGate.js": "59984d12d7a12ccfe8f9d7bc7b91e7aa1b684bf1fef2f58069d69ec17e5f460b",
    "./js/pillyFleetLod.js": "d2a27d2288173db43a82d209aaa378e3dbe3135663baa5beb2dc01419264c8de",
    "./js/pillyFleetSockets.js": "726be7c36e953ebbc01707066de8149b341d9c2bb94fc967b6e136c76ee751b3",
    "./js/pillyV9.js": "cc230f3cf2bdebb72dc3d9fe0c49da4564b484c3549e8de0c346ee6504a2b33d",
    "./js/pirateGLB.js": "a92c199aa22aa6d97a64a94a9746021be4ed86f7692f76a75230485f7e3d2534",
    "./js/pirateGear.js": "dbfd2600e0a5642c8448c857d27ca9600bc7e5af5b70a352e9a8e34075dc2820",
    "./js/pirateItems.js": "69c6373a9834e1f3a3f9010b1508bcd012b260fcd13c8eea3daf392f4a31af49",
    "./js/pirateTailoring.js": "32cf3b467204ee84b502aad744357922e1e064ad73391ef2ade6662929f7ec42",
    "./js/pirateV8Ultra.js": "77f8d4d6a58aecd1de395b87983b972805d2854d2c9f73a12d24832286d73ca9",
    "./js/pirateV9.js": "afe8c7658cfe6f4294515d42301543389d897fab2aaf7b32f5a2b790512ab2a1",
    "./js/pirates.js": "1bd9fd229703a6de46513c602df98896aac24561e69ae00cf61855b764873c99",
    "./js/playerBroadside.js": "063c3cbab0f2be43ca55e6b170ccdd9511d4141cb498491ccf4edc4f28fa84a6",
    "./js/playerView.js": "192aad0d823f4eee159216fc59bf9f6640b6dd6a30c7c532bd7e156f10b46a31",
    "./js/pollScale.js": "3cc6cca4fe14f215fef3b6cf4a704ca60643005fd1d67bdb88ba6957982de184",
    "./js/preloadList.js": "91453d2a44a5b071a9dd1d0f5a86ded5b89982dc1898d4472b597973c3e971b6",
    "./js/privateerPreviewRig.js": "e2e769e234b0e1cec0f9e3e626a870d65962f11198dd6260999b96003153de90",
    "./js/props.js": "2dfa284ad76a40e2e9154fed3891ac1c5d0cdac953de4f3be78545b9cc0fa30c",
    "./js/pumpfun/boardgrid.js": "c05d43e38d585d5088c6caeb27e2707da986080f069611e3d1ffb436dc8a270d",
    "./js/pumpfun/boardkit.js": "c9aa226e2412e84cf039a6f19f5347945ff390fbc7b349b3d1a82be564e2c27b",
    "./js/pumpfun/dexpanel.js": "7e5264e4a1bad6c7ef5e9aedd7f86b38c93715b2f3f8d2725da5d0ac4636e482",
    "./js/pumpfun/model.js": "5cf4e3e2037d0be5b703d52b0947f23ed22df5d675254a60e0bb6fe5ad81f5ed",
    "./js/pumpfun/render.js": "a5c1543ca0d9aa8dc7522c925796285559dfc9b5659e0e33590ecfadaa0f3a1c",
    "./js/pumpfun/wallboards.js": "6586b7e3258b74e5a024f90b4b1743eac71b877f20c1bd8db54ff5b99e6d8d50",
    "./js/pvp.js": "7d32e2cb99b3862057ba75dde09264b3d15ed0b036d81d26c3b01143ba1cb968",
    "./js/pvpBoard.js": "4abe0f2cc779f4c2bb9b8d5d1f9964278010259cac2e04b88a425dd42b79305a",
    "./js/pvpSave.js": "533f86bb02097e68ad2d9bdf4a44720faec9341a7e37c81fc0340ea7b7525795",
    "./js/quartersFinish.js": "fdfb3e392396898f6bb498ecf41e06c20693ba36fbca89c1e87095c808fda070",
    "./js/raiderMotion.js": "6b35386c6a1f84bb464b8f78f21ebc2ad7ca26cfbb2a536c9c290a0c7c28fa10",
    "./js/seaLife.js": "3b8f8ea9c089bda5e62e2057b1637270fa25d6414aa2b1c12a43b2ebc10bb92c",
    "./js/serverPicker.js": "f33f956aaa15c6502d78dbfa8a078a5fbe697cba9a080ce9bb898715e0504035",
    "./js/shipAccess.js": "37cf7767d9f1c5a0dd5c5c08f35815fd999516db7b02a512ebd0eb955f064260",
    "./js/shipCrewRoster.js": "2d2314cc3fe106761dc0aaf8970d666eb5582bc054c0d7a35ddb685e1595f8af",
    "./js/shipFinish.js": "300e76635c415fc399bbfd22acbb3401fad52a9851f4a47a18dbb612030c4e4c",
    "./js/shipKit.js": "dcb9b3fe9aa6a3417cce2f5fa8fc0eb30af64ee5c74beee617c39ed17929faac",
    "./js/shipPaint.js": "0513585c63c71a68c107eee8d3c0e1008ec3728a781e9322458299d76177e0be",
    "./js/shipPaintDialog.js": "7444fb6f1e739d795e4098b36a736452950ba239084cce56bd42ac77dd1848b3",
    "./js/shipPaintLocal.js": "b2b3fca467dfcd39a7a637d67bda59cc84a3c702d2af5758a9b4ff8b428a5e3b",
    "./js/shipPartsCatalog.js": "a28aadde161bca199e71cdcc3221a77f017636e4df46d351dd665657cb36da97",
    "./js/shipProgression.js": "02255e656055b147a70a1e79d59a2acaec70fe8bd09f9a19f3cac04b0081412f",
    "./js/shipWorkshopUpgrades.js": "b218f275c531ea87e3e33fe611210b6368af13e8b68480d0bb6d85d3ce7dd90d",
    "./js/ships.js": "e6d47b3b931ca5382b8ee11c66e7f3668319c29698dcf102dbdf076880d72ab6",
    "./js/shop.js": "3c4908ae95cafa4cf7ed2916e086639247fd286f1751892d4a679e8000c6dd0c",
    "./js/shopCatalog.js": "40d0b7993683162d9bb87a84b6395a0d9046764145aadac287ba178884580588",
    "./js/skins.js": "3d8849a3c52fdd11885ff7d00e2382c3336fedfcc2b67673c69355a8706d12e3",
    "./js/skyCycle.js": "14fb4dcf08b42f38d87358ea2b60068610e55f26de46193e8c73afdc54798ee7",
    "./js/stingrayForm.js": "1fb57fdf2609441b28dda24b431f7663385ceb06d659146192723a9db5f865d1",
    "./js/swimRig.js": "39607f563923c58ad3703a8607781775885d71eaba7caac1408423e26817bccf",
    "./js/tavern/albedos.js": "0026bf3c5fbd464337e7effe20c81333771cff91bbc1e97bf8fe6daff22a747c",
    "./js/tavern/albedos.worker.js": "72a4299f13fd99c688c37c724c6cc8b66abde15915a463f5771ab6c74cbc23c0",
    "./js/tavern/cameraLens.js": "f5e138b203be63df8c35e3fa615141b8cb98abc46a31206beb15bdd2f80a57bf",
    "./js/tavern/exterior.js": "285bd3b6bfda3d7b30e969ef62545a2943ea556928683f60e642206a12009f2a",
    "./js/tavern/furniture.js": "69ec1b665c69a6256ecb9b9501d0fc935e23cdfc47cea483896c1d7c68d7d295",
    "./js/tavern/hall.js": "90d8a94421368076d630c3b804dd71df500f468bd23fedc8d3052fdff10fbca8",
    "./js/tavern/native.js": "c5e9e62964ce91b458c0be9fc85d719156ce65b0e4d85b97e7786328c1c34569",
    "./js/tavern/parcel.js": "a38aee424d2ca7bcd6a0cedc8cc02b34a5157873e7c90fb310f7dc89b6bcaaab",
    "./js/tavern/pub.js": "6d8af00050ae2bae43bda776352f412351021039393b90582902794b9fc662a2",
    "./js/tavern/surfaces.js": "f6e3836d8627962edd836a77d7fb1c2c5e185029f582f4397d070659dbf945b0",
    "./js/tavern/timbers.js": "51b524c0e395eaccd701dc78133d3580d7eccecc6ed3228f13fa50a709ea01a7",
    "./js/toon.js": "e13a3287208337a2024d65df5325976babce8491ee9498d03c946275cd835ced",
    "./js/transport.js": "fe2ad261b809af6b94af625ed38b522b7ba3af7d7df77052c8e730597bc76735",
    "./js/trouserFit.js": "b005a084a1690cc57df16c6b1e50e575dad430a917e01eb0facd9c8354dac153",
    "./js/turtleForm.js": "15b73c486e7f3618625bc530f063ace2b711e42e3c14b045f535d01bd05e3978",
    "./js/updateNotice.js": "84b1ca32378bbccb2bfd9b8cd5b7626aa8d7ba9159009f8e0c5d7a11d7903a93",
    "./js/upgradeVisuals.js": "739e290662fe616bce195786b247852a6e67d005eeff20b89499d6efc1e49394",
    "./js/viewGripV9.js": "5e014bac3d65047784fa01b6601759be575de47e6d5a04db78470b051d96315b",
    "./js/viewHands.js": "6707fad11422d6f8a4e17cfa2b6092a08624acf7b0df9a408da4ba2576494ce3",
    "./js/viewMotion.js": "e2eab50090dbf34f12daf8d8b9f4ad194d02eea42bca156dbba4328c81e1a7f5",
    "./js/voiceChat.js": "648782f87ff8baa7f190ecbe71ed39175a87d5598c02295380c04654a1c434cb",
    "./js/wake.js": "2a9ed1bcd6b87bee01ada1d18423496ed9a360e724553cab48c6d721de437ef8",
    "./js/wallet.js": "7694e4390d79bb22afb7861ab4d6236a3a0cca2582596b38a57f020358a5634f",
    "./js/wardrobeUltra.js": "c63133e308dfc73cdc21216a9f316faa2a6f9b9493713f0fc69cffeb605fcbb2",
    "./js/weatherRoofs.js": "4db624330567c93dd44b6b6738049ed51cf7f479196c107dbeeb276b25fe5a33",
    "./js/whiteSharkForm.js": "bad8a9b63fc614049b72cbab8ad341167f2a507ee956d666eaf5ebd30e7cbb06",
    "./js/wildlifeContact.js": "6396adfb8dbeedd6fb23fe6d33683a93c463e005918a5682afcb8344b427f3df",
    "./js/worldPopulation.js": "c8135ee50085b8535d31cf3bc6ebbe75c8584e16732347321776e20f6dc2210c",
    "./assets/ships/pvp/diamond.js": "b52573618a72e73b874991ad45a3dbd13be959e69e80d5c0e33ee90cc7758adb",
    "./js/localProgressExport.js": "3e4eb0e0cca4e514ef4074d5782465fb8745eba56effced013585bb812bb99f6",
    "./js/island/thornBridge.js": "2ed2bbee8017b770ca0cc9037c2ac5c74fb75be94c276e5ed5f0502fd0b6dda3",
    "./js/dock/questPay.js": "18691f6240ab8b69d2473edf42b84d092314c94303277280227ba0106d881401",
    "./js/captainDeck.js": "7e61f5dd7fd9de685de567fa31873f39165cc705d2ab61ebf49987394152d127",
    "./js/tavern/cast.js": "1acd8c6ebbe583482daa1d8a5ee15d5421c7207bd03acfdff04bfc3258e19b6e",
    "./assets/ships/pvp/newShips/celestial.js": "0f431a67ae93ff28630017fcab5ab2e733f4d434537e9ab303c120a84cf383aa",
    "./assets/ships/pvp/newShips/sunKing.js": "76fdf62fa88689c45b6761a71f1cf1750d084065d39beaed8456535d5797e4ad",
    "./assets/ships/pvp/tierLooks.js": "b326f9a4c9e83d6ed19b945cd174a502e513f4c72b700e7f62c130c45efb1f5f",
    "./js/harborTutorialSteps.js": "72a70cfb8d349e50e89e4d699fd3e8ce664d3d4a8b0a238a83bdd4ccd80e8c23",
    "./js/pumpfun/feeds.js": "6ae7c9e0cd3a35f03b6a2871d75ae84517aa68b5250a1b7164f2ba999adaea30",
    "./js/pumpfun/market.js": "89be773f36d37aed9b5e0004284f40274d03454b181d8b84a6c8747de8163381",
    "./js/pumpfun/portal.js": "6f18ff6cc2156042cc4473cbf5cc72b1e2e46f63b3709eff6e0535714388bb45",
    "./js/pumpfun/dexpaid.js": "f24c16d97737251758dada18a52a7a4973648c7bbca6e7adba4a30d992c3aa6a",
    "./js/island/coliseumHall.js": "8ac6aeaa181c27012eeff34b32a327bdb5a383c6ac4cbd6ea7b3c547eed89495",
    "./js/island/coliseumStands.js": "f2b8fca398bd1a0ddb9b197e6fd0151fe3d51b866d67bd82198d5c35544eeab9",
    "./js/island/villageBuild.js": "9b683ca87d8340d99e73d1e96f6359a82dd84a72d096921daefc6f59a5e444fb",
    "./js/pumpfun/exchangeHall.js": "d09191054c18c5d039333273171b16336634638ee4947c0c060967debbdc6212",
    "./js/pumpfun/gatehouse.js": "7e517c4d4df6e808cbe84ef663dc861922a9c2314a157756e941d92b33bdb1e5",
    "./js/pumpfun/hqBuildingFinish.js": "66a68589567cbc53849940fbe6daa84dc03e2e44ad84ba12de7a6c31949e7ca3",
    "./js/pumpfun/hqBuildingModel.js": "246866c65b776c3e31f9c6e7893aa31461fa9e22a7f2330f1d5174cd4b334cc7",
    "./js/usa250/architecture.js": "94172ab54507fe1396d0a91216b9d0425110eb53541530a0e59bd4b3b16dc635",
    "./js/island/areas/cottageCourt.js": "2243697be4cb0c854ecedb727eccbe415cce22df7d72802e439d1877c63193a9",
    "./js/island/areas/cottagePlanting.js": "c008af5a296e116d70f0ec34fe693cb897557c82969901893b0c7c52a1fb763a",
    "./js/island/exchangeHall.js": "ad5f0c0a8a7e143cd2ad0690a60845c89e33dbd54851213c85e9f2075930cd6a",
    "./js/island/prizeRooms.js": "dbf8cafbb843c388ba33c67abd2d136f35b1f857a7d85bb86474833bf845af45",
    "./js/casino/mobileTableView.js": "7f9de79d54e0a9fe72c2f66c8ba340cec292c269f132d318b4cd7eee209e57f7",
    "./js/casino/liveView.js": "1e4dcb25c4910cbabed037439ca1d53f782d48125317bf1fda6dc380f81b5743",
    "./js/island/clubPlay.js": "0ae884c4d42386b4a1c6e2ab3c36dfeb4b3159ee8c5f6fda1f89ca7cd83b9867",
    "./js/island/guildRooms.js": "04747980e165c90394e3e09f6424899812f41761593903802cebcb785c0fb555",
    "./js/island/thornTrail.js": "9e81463ae5451b1fc29089cc033b40874457fcc112561ff650d46c0c5481eb6c",
    "./js/island/gateJunction.js": "ab9472bda4c3a44c2ca78d0d2c3aa03c0cd35c397aed23bd3f2c0d183786421b",
    "./js/island/art.js": "15a4bf54491bdc124bfa8123a486cfb9ff483c52210aa577eaeb389e8420233f",
    "./js/shipJoinery.js": "e011e931a80194716b7935ffc21d8ab174bd5ac130aead56f09f8148385b9375",
    "./js/island/casinoClub.js": "6d39bb2f495945e91d6854d458ac8ac8cff25ef4c7cea40c3e6dcc97fbb5d255",
    "./js/island/kit.js": "1e884656bcde95a95873706df07b999a6fc015cfad380fe3b2ab12c4c2c4ca17",
    "./js/onfoot/coliseumSpectators.js": "9a37843a94dd9117eaf59d6b24ba88b596526a4e7d186107059719a313b52f36",
    "./js/onfoot/wallCover.js": "dc41dfe4f2efc9b51f753d2719cbb51d195bbc41a1d80972bc77ea77c71f42ff",
    "./js/tavern/layout.js": "019162478a954df8b7f33799fd80ca4ffa43101e17be7d5f133f19f2aca9dd8d",
    "./js/island/terrainEdit.js": "8212e4d6b3b5bd064ec9fa8a7e3082c3d7c27dde6a7ef2e789c4a34c62d7fa3c",
    "./js/island/terrainSaveQueue.js": "b236b60e503454a8049cf2919463deea9bdffcead6e40913f8b6573bc98d65d6",
    "./js/island/tradeRoofWalk.js": "f1c805fe1f3f11bdf5a4c364a2aa6419187b760f2f082b994c4b72527a4e3c98",
    "./js/island/digChest.js": "9b64e83287b1c60807fc693d7c12d8861f0ed9a177a9a0e79ab4d2ac2f87e36d",
    "./js/island/digSpotArt.js": "aafacd51a05b6de23254245a2215fcb34a7684b2d08994a96b947c33b3f45cef",
    "./js/island/moneyMakers/config.js": "52c758c35c2707be136fbf26e7533a6843a84b15405938c5ea37753f02df8d1b"
  }
};
// END GENERATED RELEASE INTEGRITY
async function verifyReleaseIntegrity(cache,tag) {
  if(RELEASE_INTEGRITY.version!==tag)throw new Error('shell integrity version mismatch');
  if(!crypto?.subtle)throw new Error('shell integrity unavailable');
  // Sequential reads of already fetched source; no extra network or art
  // hashing and at most one source response retained at a time on each phone.
  for(const [path,want] of Object.entries(RELEASE_INTEGRITY.files)){
    const response=await cache.match(inScope(path));
    if(!response?.ok)throw new Error('shell integrity missing '+path);
    const hash=await crypto.subtle.digest('SHA-256',await response.arrayBuffer());
    const got=Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
    if(got!==want)throw new Error('shell integrity mismatch '+path);
  }
}
self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    let shellFail = null;
    // The first install can coincide with the first dock load. Keep the shell
    // atomic but let foreground downloads take priority, especially on phones.
    const POOL = isPhone() ? 2 : 3;
    await pool(SHELL, POOL, async (u) => { try { const r = await fetch(u, { cache: 'no-cache', priority: 'low' }); if (!r.ok) throw 0; await c.put(inScope(u), r); } catch { shellFail = u; } });
    if (shellFail) throw new Error('shell ' + shellFail); // same contract as cache.addAll: a broken shell never installs
    // Resist partial static deployments: do not install a shell with another build stamp.
    const [index, build] = await Promise.all(['./index.html','./js/buildVersion.js'].map(async path=>(await c.match(inScope(path)))?.text()));
    const tag = 'v'+Math.floor(releaseNumber(VERSION));
    if (!index?.includes('<meta name="pfp-build" content="'+tag+'">') ||
        !build?.includes("export const BUILD_VERSION = '"+tag+"';")) throw new Error('shell build mismatch');
    await verifyReleaseIntegrity(c,tag);
    // [v176] load fix: carry the art over from the previous version's cache HERE (install), not in activate (activating holds every page fetch).
    const oldCaches = await Promise.all(olderNames(await caches.keys()).map(k => caches.open(k)));
    const shellPaths=new Set(SHELL);
    await pool(VENDOR_FILES, POOL, async (u) => {
      // Some bootstrap modules appear in both lists. The verified shell
      // must not be overwritten by an unchecked second network response.
      if(shellPaths.has(u))return;
      // URL includes the Three.js version. Never carry over changed app modules.
      if (/^\.\/vendor\/three-[\d.]+\//.test(u)) {
        for (const oc of oldCaches) { const hit = await oc.match(u); if (hit) { await c.put(u, hit); return; } }
      }
      await c.add(u);
    });
    const phone = isPhone();
    if (oldCaches.length) await migrateArt(oldCaches, c, phone);
    await retainLanguages(oldCaches);
    // Let the browser wait for all pages controlled by the old worker to close.
    // A title tab must never force activation while another tab can be in a match.
  })());
});

// A waiting worker may be activated explicitly only by its sole game
// window. Other windows might be old clients or in the middle of a match:
// never instruct them to reload or retire their pinned cache.
let explicitUpdatePending=false;
self.addEventListener('message',e=>{
  if(e.data?.type!=='PFP_RELEASE_UPDATE'||!e.ports?.[0])return;
  const port=e.ports[0],reply=(ok,reason)=>{try{port.postMessage({type:'PFP_RELEASE_UPDATE_RESULT',ok,reason});}catch{}};
  e.waitUntil((async()=>{
    if(explicitUpdatePending){reply(false,'busy');return;}
    const d=e.data,src=e.source,deadline=Number(d.deadline),now=Date.now();
    if(!src?.id||src.type!=='window'||!Number.isFinite(deadline)||deadline<=now||deadline>now+10000||
      !/^v\d+$/.test(d.current)||releaseNumber('pfp-'+d.current)>=releaseNumber(VERSION)||
      !self.registration.waiting||!src.url?.startsWith(self.registration.scope)){reply(false,'not_waiting');return;}
    explicitUpdatePending=true;
    try{
      const alone=async()=>{const windows=(await self.clients.matchAll({includeUncontrolled:true,type:'window'})).filter(c=>c.url.startsWith(self.registration.scope));return windows.length===1&&windows[0].id===src.id;};
      // Re-evaluate immediately before activation, including uncontrolled
      // windows. The requesting page is already launch-locked.
      if(!await alone()||!await alone()){reply(false,'other_windows');return;}
      if(Date.now()>=deadline){reply(false,'expired');return;}
      reply(true);
      await self.skipWaiting();
    }catch{reply(false,'unavailable');}
    finally{explicitUpdatePending=false;}
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const retired = olderNames(await caches.keys());
    // An old page may have selected a language during the wait. Keep that last
    // good dictionary before retiring its cache; never evict a newer installer.
    await retainLanguages(await Promise.all(retired.map(k => caches.open(k))));
    for (const k of retired) await caches.delete(k);
    await self.clients.claim(); // First/fresh pages or one explicitly locked fresh-title page.
    const c = await caches.open(VERSION);
    // [mobile-perf] phones only precache the light (_lo / _low) art they actually use (the hi copies were ~2/3 of the 32 MB)
    const phone = isPhone();
    const LP = new URL(self.location.href).searchParams.get('lp') !== '0'; // [v276 load-perf]
    // Default: cache art on demand. Unused legacy/high/low variants no longer compete with play or fill memory.
    // ?lp=0 remains the explicit legacy/offline-prefill opt-in.
    if (LP) return;
    (async () => { if (LP) await new Promise(r => setTimeout(r, 45000)); const net = self.navigator?.connection || {}; if (phone && (net.saveData || /(^|-)2g$|^3g$/.test(net.effectiveType || ''))) return; // [v330 perf] no 33 MB art fill on Save-Data / slow phone links (the fetch handler still caches what you play)
      for (const u of ASSETS) {
        // Legacy street meshes remain cacheable for players who opt in.
        if (/\/(plaza_shops|hill_street)(_low)?\.glb$/.test(u) || (phone && heavy(u))) continue;
        if (await c.match(u)) continue;
        try { const r = await fetch(u, { priority: 'low', cache: 'no-cache' }); if (r.ok) await c.put(inScope(u), r); } catch {}
      }
    })(); // [v100] background, best effort, one at a time // [v330 perf] low fetch priority: never outruns the game's own downloads
  })());
});

// Share the current worker's cache handle across concurrent module requests.
// Install and migration still open their own named caches. Recover if opening
// failed (e.g. storage temporarily unavailable) instead of pinning a rejection.
let fetchCache;
function releaseCache() {
  if (!fetchCache) fetchCache = caches.open(VERSION).catch(error => {
    fetchCache = null;
    throw error;
  });
  return fetchCache;
}

// A missing offline script, model, image or range must be a network error,
// not an apparently successful HTML document. Only page navigations can use
// the offline shell. A cached response for the requested asset still wins.
async function offlineResponse(req) {
  const cache = await releaseCache().catch(()=>null);
  const hit = await cache?.match(req, { ignoreSearch: true }).catch(() => undefined);
  if (hit) return hit;
  // Only this presentation asset may use the existing cached landscape still
  // when its portrait counterpart has not been downloaded before going offline.
  if (/\/assets\/passage\/montage-poster-portrait\.webp$/.test(new URL(req.url).pathname)) {
    const poster = await cache?.match(inScope('./assets/passage/montage-poster.webp')).catch(() => undefined);
    if (poster) return poster;
  }
  if (req.mode !== 'navigate') return Response.error();
  return (await cache?.match(inScope('./index.html')).catch(() => undefined)) || Response.error();
}

// A title prefetch and a GLB loader can request the same file before
// Cache.put finishes. Share only the write barrier. Each reader gets its
// own Cache.match response (including Vary checks), never a consumed body.
const filling = new Map();
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // never cache leaderboard / API traffic
  if (url.hostname.endsWith('supabase.co') || url.pathname.includes('/rest/v1/')) return;
  // [security M4] only same-origin files are cached (no third-party script is ever served from the cache)
  if (url.origin !== self.location.origin) return;
  // The browser owns byte ranges for optional loading movies. Let cancellation
  // reach the network, and never substitute the offline HTML shell for video.
  if (/\/assets\/passage\/(?:sails|harbor|montage(?:-(?:sharp|hd))?)-(?:compact|wide|portrait)\.(?:mp4|webm)$/.test(url.pathname)) return;
  if (/\/assets\/first-voyage\/(?:borrowed-seal|bell-on-the-chart|two-knocks|empty-watch|seventh-bowl|reel-0[0-4]|fight-night\/(?:reel-0[0-4]|three-green-coats))\.mp4$/.test(url.pathname)) return; // Optional cinematic: browser owns range requests.
  const gameNavigation = req.mode === 'navigate' &&
    (url.pathname === scopePath || url.pathname === scopePath+'index.html');
  const dictionary = languageUrls.has(url.origin+url.pathname);
  const appCode = url.pathname.startsWith(scopePath+'js/') || url.pathname.startsWith(scopePath+'css/');
  const bypass = new URLSearchParams(url.search).get('nocache') === '1';
  if (!bypass && (gameNavigation || (appCode && !dictionary && req.mode !== 'navigate' && !req.headers.has('range')))) {
    // Index and every first-party JS/CSS resource are installed as a unit.
    // Never poison the old release with a new HTML response or missing lazy
    // code; storage eviction fails closed rather than silently mixing builds.
    e.respondWith(releaseCache().then(c=>gameNavigation ? c.match(inScope('./index.html')) :
      c.match(req, { ignoreSearch:true })).then(hit=>hit||Response.error(),()=>Response.error()));
    return;
  }
  if (bypass) {
    // Diagnostic bypass is explicit and cannot write into a pinned app cache.
    e.respondWith(fetch(req,{cache:'no-store'}).catch(()=>offlineResponse(req)));
    return;
  }
  // [perf v461] pages, sw.js and Range (media) requests: network-first as before (fresh when online), cache fallback offline
  let stored;
  const live = () => fetch(req, { cache: 'no-cache' }).then(res => { // revalidate (cheap 304s)
    if (res.ok && res.status === 200) { const copy = res.clone(); stored = releaseCache().then(c => c.put(req, copy)).catch(() => {}); }
    return res;
  });
  if (req.mode === 'navigate' || req.headers.has('range') || /\/sw\.js$/.test(url.pathname) || /[?&]nocache=1(&|$)/.test(url.search)) {
    e.respondWith(live().catch(() => offlineResponse(req)));
    return;
  }
  // The release check is the worker update, not hundreds of synchronized
  // module revalidations four seconds into a session. A new VERSION waits
  // for the browser lifecycle; game navigation and code remain pinned above.
  const longCache = /\/(assets|vendor)\//.test(url.pathname) || /\.(m?js|css)$/.test(url.pathname);
  const dictionaryFallback = () => caches.open(LANGUAGE_FALLBACK).then(c => c.match(req,{ignoreSearch:true})).catch(() => undefined);
  const pending = longCache && filling.get(req.url);
  const handle = pending ? pending.then(releaseCache) : releaseCache();
  const reply = handle.then(c => c.match(req)).catch(() => null).then(hit => {
    if (!hit && dictionary) {
      // A staged successor must not lend an unversioned, uncached pack to an old page.
      if (self.registration.installing || self.registration.waiting) return dictionaryFallback().then(r=>r||Response.error());
      return live().then(async res => res.ok ? res : (await dictionaryFallback()) || res,
        async () => (await dictionaryFallback()) || Response.error());
    }
    if (!hit) return live().catch(() => offlineResponse(req));
    if (!longCache && !REVAL.has(req.url)) { REVAL.add(req.url); e.waitUntil(new Promise(r => setTimeout(r, 4000)).then(() => fetch(req, { cache: 'no-cache', priority: 'low' })).then(res => {
      if (res.ok && res.status === 200) return releaseCache().then(c => c.put(req, res)); }).catch(() => {})); }
    return hit;
  });
  e.respondWith(reply);
  if (longCache) {
    const done = reply.then(() => stored, () => {}).finally(() => {
      if (filling.get(req.url) === done) filling.delete(req.url);
    });
    filling.set(req.url, done);
    e.waitUntil(done);
  }
});
const REVAL = new Set(); // [perf v461] urls revalidated by this worker instance
