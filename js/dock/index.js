import {confirmedDoubloonCount,DOUBLOON_KEY} from './cabinTreasure.js';
import {forgePrompt,atForge} from '../inventory/forgePosition.js';
import {EMBER,SOUTH_ON} from '../island/areas/southSites.js';
import {createForgeController} from '../inventory/forgeController.js';
import {createForgeDialog} from '../inventory/forgeDialog.js';
import {createFoodUse,consumableStatus,healFood,rumArmor,drinkRum,armorOf,ARMOR_MAX} from '../inventory/foodUse.js';
import {createRetailController} from '../retailController.js';
import {createShipRackDialog} from '../shipRackDialog.js';
import {SHIP_STORE} from '../island/shipStore.js';
import {voyageRecoveryScope,captureVoyage as captureRecoveredObjectiveVoyage} from './voyageEvents.js';
import {getRunLevels} from '../shop.js';
import { gfxFlags } from '../phoneMode.js';
import {routineActionNotice,mountGameNotice} from '../actionNotices.js';
import {coastContacts} from '../wildlifeContact.js';
import { populationEnabled, strongholdPopulationEnabled } from '../worldPopulation.js';
import {pointInPoly} from '../island/safeZones.js';
import {prepareLowerGunners,setLowerGunnersVisible} from '../crew.js';
import {cargoControl,commandBulkhead,advanceBulkhead} from '../gunDeck.js';
import { tr, label as localLabel, language } from '../i18n.js';
import { DIVE_LOOK_LIMIT } from '../onfoot/freeSwim.js';
import {createStory} from "./storyMissions.js";
import { paintStandReach } from './paintStand.js';
import { cabinDecorStyle, cabinDecorSaved, setCabinDecorStyle } from '../quartersFinish.js';
import { parkedPose } from './parkPose.js';
import {ladderGrab,ladderReach} from '../ladderMotion.js';
import { makeBoarding,climb,beginWetRopeMountDraw,wetRopeReleaseDraw,shipRailJump,plankWalkOff,beginDryPlankDraw,beginWetPlankDraw,plankExitDraw,shoreJumpContact,shoreBoardPose,planShoreJump,shoreHullSweep,shoreAirDeflection,shoreSweptLanding,updateShoreJump,shoreBoardReach,rebaseShoreContact,isRopeDeparture,canJumpOffRopeTop,ROPE_BOTTOM_REACH,ropeExitX,ropeWaterLanding,ropeRoute,wetRopeSurfaceReach } from '../shipAccess.js';
import { applyShipCrewRoster, crewLodOf, createCrewRoomDisplay, deckCrewContacts, deckhandPatrols, setDeckCrewAway, setDeckhandMotion } from '../crew.js';
import { crewGear } from '../crewLoadout.js';
import { cleanRoster, changeRoster, rosterSeats, deckhandSeed } from '../shipCrewRoster.js';
import { openCrewRosterPanel } from './crewRosterPanel.js';
import {createRest} from './bedDesk.js';
import { quartersRestSpot, quartersRestPrompts, seatedHip } from './quartersRest.js';
import { ON_PORTAL, SUPABASE_URL, SUPABASE_ANON_KEY } from '../config.js';
import { tidalWeight } from '../ocean.js';
import { createPortableFishing,createPortableCastMarker } from './portableFishing.js';
import { createPortableFishingHud, portableFishingPromptVisible } from './portableFishingHud.js';
import { confirmedRod } from '../collectionAuthority.js';
import {createDeepTreasure, deepTreasureActions, diveTelemetry} from './deepTreasure.js';
import { createScubaOxygen, scubaExposure } from './scubaOxygen.js';
import { confirmedScuba, confirmedScubaOwned, confirmedCollectionOwner, confirmedCollection, auraPreference, auraProof, rememberSignedAura } from '../collectionAuthority.js';
import { createAutoScuba, scubaOutfitWanted, createScubaOutfitGrace, exteriorRopeWet } from './autoScuba.js';
import {privateRoomWeather} from '../weatherRoofs.js';
import { setCasinoFootProbe } from '../island/casinoLazy.js';
import { createAmbientLocation } from './ambientLocation.js';
import { JUNGLE_CHEST_ID, JUNGLE_LOCK_NOTE, jungleRun } from '../island/areas/jungleRun.js';
import { warmBuildingGPU, createHarborReveal } from './gpuWarmup.js';
import { LIB_U } from '../island/libTex.js';
import { berthLabel } from './berthLabels.js';
import { formatGoldAmount, setGoldText, heldGold } from '../goldFormat.js';
import { createPrivateBuildingMarker } from './buildingWaypoint.js';
import { PILLY_ENABLED } from '../features.js';
import { installPillyInventory } from '../pillyEntries.js';
import { createPumpfun } from './pumpfun.js';
import { HQ } from '../pumpfun/site.js';
import { openReferral } from '../pumpfun/links.js';
import { setParrotWorld } from '../parrotFlight.js';
import {createAboardParrot} from './aboardParrot.js';
// [Emerly] PUMPFUN PIRATES docking + on-foot controller (harbor only; Waves, the arena and spectate never load or run it).
// Layout-driven (js/dock/layout.js): berths, SAFE HARBOR zone, decks, interact points, ship colliders, walkable land.
// main.js talks to it through a handful of one-line hooks (see EMERLY-HOOKS in the report): ship(dt), camera(dt), focus(),
// canFire(s), invuln(s), isSafe(s), aiSteer(e, desired), and pvp.js (harbor room) through netState() / onPeerState(m).
import * as THREE from 'three';
import { focusLookoutSpyglass, applyLookoutProjection, lookoutScopeFov, lookoutZoomState, stepLookoutZoom, scrollLookoutZoom, lookoutZoomKey } from '../lookoutRoute.js';
import { coastLayout } from './layout.js';
import { toLocal as tavernLocal, tavernRoofFloor } from '../tavern/layout.js';
import { FLAG_DAILY } from '../config.js'; // [castle-flag-daily]
import { buildWorld, colliderSets } from './world.js';
import { plazaShopsReady } from '../island/plazaTown.js';
import { loadTownKit, loadNatureKit } from '../island/townkit.js'; // [v330 perf] early kit downloads
import { createSafeZone, dockWeaponStanceAllowed } from './safe.js';
import { createDocking } from './docking.js';
import { waterFX } from '../onfoot/physics.js';
import { createWalker } from '../onfoot/walker.js';
import { createCrouchInput } from '../onfoot/crouchInput.js';
import { getLocalGear, getLocalColors, gearToWire, cleanWire, gearFromWire, applyGear } from '../pirateGear.js';
import { loadPirate } from '../onfoot/pirate.js';
import { createFootNet } from '../onfoot/net.js';
import { TOWERS } from '../island/areas/roostSite.js';
import { createNftAura } from './nftAura.js';
import { localOwnerAura,readPlayerProgress } from '../pvpSave.js';
import { createPrestigeAuraProof } from './prestigeAura.js';
import { sharedLevelAura } from './levelAura.js';
import { createBerthSigns, berthOccupantRawName } from './berthSigns.js'; // [berth-signs] captain name over each occupied berth
import { locatePoint } from '../islandGeography.js'; // [map-streets] HUD callout
import { showEmote } from '../emotes.js'; // [Raul emotes] the 2-tab test channel's bubbles
import { coliseumSpectators } from '../onfoot/coliseumSpectators.js';
import { createFollowers, createCrewChatter, appendCrewCaption } from '../onfoot/followers.js'; // [v106] 3 crew follow you ashore (2 on Low)
import { createPetFollower } from '../onfoot/pets.js';
// Disabled Pilly must not even load / parse its renderer module. No peer path creates it.
const { createPilly, createPillyState } = PILLY_ENABLED ? await import('../onfoot/pilly.js') : {};
// // [Raul items redo 2] your cat / monkey / chimp / gorilla follows you ashore
import { binds, keyName, isKey, anyModalOpen, fishingKeyFor, fishingKeyLabel } from '../keybinds.js';
import { createIslandMap } from '../islandMap.js';
import { createTreasure } from './treasure.js';
import { createDigVisual } from './digVisual.js';
import { carryHand } from '../carryRules.js';
import { createIdolShards } from './idolShards.js'; // [story-missions] daily map shards: 50 spawn points, 5 a day (BANKSY t399u/t400u; ?shards=0 = off)

import { createInventory } from '../inventory/ui.js'; // [inventory] the INVENTORY grid + plaza shop panels (migration 036)
import { createPlaza } from './plaza.js'; // [v103] live leaderboards + token billboards on the harbor plaza
import { createBattery } from './battery.js'; // [Timothy] headland battery: playable cosmetic guns
import { CONSOLE, PAD, padActive, padGlyph, promptKey, footPromptBindings, onPadMode, registerPadDock, padRumble } from '../gamepad.js'; // [Emerly gamepad] pad prompts + the walker / prompt hooks
import { skinList } from './skinPicker.js'; // [dock-skin] Q / CHANGE SKIN at your own berth
import { casinoInteract } from '../island/casinoData.js'; // [Timothy] THE GOLDEN DOUBLOON CASINO tables → js/casino/ui.js
import { createFriends, myAt, joinPlan, whereLabel } from '../friends.js'; // [v356 friends] BANKSY t1851u: friends list + join their server
import { getPulse } from '../pulse.js'; // [scale-free]
import { createSquadHall } from './squadHall.js'; // [squad-hall] BANKSY: all-worlds list + invite / join
import { createZipline } from './zipline.js'; // [Emerly zipline] Waterfall Hill -> Skull Peak (&zipline=0 = none)
import { createCanoe, SAIL_ALL } from './canoe.js'; // [Emerly sail-around] offshore anchor + canoe + ship recall (&sailall=0)
import { createHouses, HOUSES_ON } from './houses.js'; // [Emerly storage-houses] buyable cottages + instanced storage (&houses=0)
import { createShipSwimHull } from './shipSwimHull.js';
import { ADM } from '../adminState.js'; // [admin-menu] frozen = no interact
import { createShipHull, SHIP_QUARTERS_ID, HULL_COMBAT_LOCK_S } from './shipHull.js'; // [v333] Captain's Quarters ENTER HULL
import { initHarborTutorial, harborTutCamera, tickHarborTutorialStart } from '../harborTutorial.js';
import { isNetId } from '../safe.js';
import { deckSurfaces, mountDeckSurface, createDeckEscort, shoreCrewBlocks, createDeckWaterOcclusion, isExposedFishingDeck, deckCanoeSites, nearDeckCanoeSite } from './deckWalk.js';
import { clearHoldWater, updateHoldWater } from './holdWater.js';
import { createLadders, LADDERS_ON, moveDir } from './ladders.js'; // [dock-ladders] swim back up the jetty / boardwalk / cove / lagoon ladders (&ladders=0 = off)
import { LAGOON_LADDER, LAGOON_DOCK, lagoonDockY } from '../island/areas/lagoon.js';
import { gillyCastingPierContains, gillyCastPresentation } from '../island/areas/gillySite.js';
import { createBattle } from '../onfoot/battle.js'; // [Timothy] battle areas: SWORD PIT + MUSKET RANGE (cosmetic, no rewards)
import { createLootBags } from './lootBags.js'; // [backpack-pvp] PvP plunder bags
import { createPillyPatrol } from './pillyPatrol.js';
import { createPatrolRewards } from './pillyRewards.js';
import { createRookCTF } from './rookCTF.js';
import { buildSafeZoneMarks, buildDockBoundaryBuoys } from './safeZoneMarks.js'; // [backpack-pvp] sanctuary lanterns
import { tickIsleSafe, graceLeft, SAFEZONES_ON, SAFE_GRACE_S, insideSafeZoneH, zoneAtH, isInsideColiseumH } from '../island/safeZones.js'; // [backpack-pvp]
import { createShoreRoster,createShoreCrewCombat } from '../onfoot/shoreCrew.js';
import {createThornPractice} from './thornPractice.js';
import {createSharedRaid,raidGridPoint,RAID_TERMINAL} from './raidAuthority.js';
import {createRaidView} from './raidView.js';
import {createRaidArrivalView} from './raidArrivalView.js';
import {createRaidHud,createRaidRewardHud} from './raidHud.js';
import {createRaidRewards} from './raidRewards.js';
import {THORN as LIVE_THORN} from '../island/areas/southSites.js';
import { healthStrip,updateHp,tickCrewHp,releaseCrewHp } from '../island/moneyMakers/pillyHud.js';
import { createCrewFight,createCrewSkirmishHud } from '../onfoot/crewFight.js'; // [backpack-pvp] t1706u crew mirror your attack on THEIR crew
import { ownerAllSkins, shopCache, accountInfo, invApi, captureInventoryOwner, walletSession, holderStatus,directObjectiveMode,directObjectiveEligible,refreshDirectObjectiveState,adminPreferenceScope } from '../pvpSave.js'; // [backpack-pvp] BANKSY unlimited

const CSS = `
#dk-safe{position:fixed;left:50%;top:calc(var(--safe-t,0px) + 54px);transform:translateX(-50%);z-index:7;pointer-events:none;font:22px 'Just Another Hand',cursive;letter-spacing:.06em;color:#7cff6b;background:rgba(22,22,22,.72);border:2px solid #7cff6b;border-radius:999px;padding:2px 14px 0;white-space:nowrap;display:none}
#dk-safe.grace{color:#ffcd77;border-color:#ffcd77}
#dk-islesafe{position:fixed;left:50%;top:calc(var(--safe-t,0px) + 54px);transform:translateX(-50%);z-index:7;pointer-events:none;font:22px 'Just Another Hand',cursive;letter-spacing:.06em;color:#34d399;background:rgba(22,22,22,.72);border:2px solid #34d399;border-radius:999px;padding:2px 14px 0;white-space:nowrap;display:none}
#dk-islesafe.grace{color:#ffcd77;border-color:#ffcd77}
#dk-islesafe:not(.grace){display:none!important} /* [v340] BANKSY t1805u: SAFE ZONE text pill never shows (NO FIRING grace countdown still does) */
@media (max-width:600px){#dk-islesafe{top:calc(var(--safe-t,0px) + 112px);font-size:18px}}
#dk-acts{position:fixed;left:50%;bottom:calc(var(--safe-b,0px) + 168px);transform:translateX(-50%);z-index:8;display:none;gap:10px;align-items:center;pointer-events:none}
#dk-acts button[hidden]{display:none!important}
#dk-acts button[data-cast-icon]{min-width:44px;min-height:44px;display:inline-flex;align-items:center;justify-content:center;gap:4px}
#dk-acts button[data-cast-icon] svg{width:19px;height:19px;display:block}
#dk-free-depth{position:fixed;top:calc(var(--safe-t,0px) + 66px);left:50%;transform:translateX(-50%);z-index:8;
 pointer-events:none;border:1px solid #7dd3db;border-radius:20px;background:#102b36ea;color:#ddf7f5;
 padding:7px 13px;font:650 12px/1 system-ui,sans-serif;white-space:nowrap;letter-spacing:.065em}
#dk-free-depth[hidden]{display:none}
#dk-free-depth.drowning{color:#ffd4d4;border-color:#ff5c59;background:#5a1519ee}
@media(max-width:390px){#dk-free-depth.drowning{width:max-content;white-space:normal;overflow-wrap:anywhere;text-align:center;line-height:1.2}}
#dk-acts button{pointer-events:auto;font:26px 'Just Another Hand',cursive;letter-spacing:.05em;line-height:1;padding:10px 20px 7px;border-radius:14px;border:3px solid #ffcd77;background:rgba(22,22,22,.86);color:#ffcd77;cursor:pointer;white-space:nowrap;touch-action:none}
#dk-acts button.primary{background:#fa0d0d;color:#fff;border-color:#ffcd77}
#dk-acts button[disabled]{opacity:.75;background:rgba(22,22,22,.86);color:#ddd;border-color:#888}
#dk-acts kbd{font:16px system-ui,sans-serif;background:#ffcd77;color:#161616;border-radius:5px;padding:1px 6px;margin-right:8px;vertical-align:3px}
html.dk-touch #dk-acts kbd{display:none}
html.pfp-onfoot #controls,html.pfp-onfoot #hint,html.pfp-onfoot #pvp-harbor:not(.hb-modal-open),html.pfp-onfoot .ehp,html.pfp-onfoot:not(.pfp-ondeck) #pvp-boss-bar,html.pfp-inhull #pvp-boss-bar,html.pfp-canoe #controls,html.pfp-canoe #hint,html.pfp-canoe #pvp-harbor:not(.hb-modal-open),html.pfp-canoe #pvp-menu{display:none!important}
html.pfp-onfoot.dk-board #pvp-harbor{display:flex!important}
#dk-board-x{position:fixed;right:14px;top:calc(var(--safe-t,0px) + 54px);z-index:9;display:none;font:22px 'Just Another Hand',cursive;padding:6px 14px 3px;border-radius:12px;border:2px solid #ffcd77;background:rgba(22,22,22,.86);color:#ffcd77}
html.dk-board #dk-board-x{display:block}
#dk-joy{position:fixed;left:calc(var(--safe-l,0px) + 22px);bottom:calc(var(--safe-b,0px) + 22px);width:132px;height:132px;border-radius:50%;background:rgba(22,22,22,.35);border:3px solid rgba(255,205,119,.65);z-index:8;display:none;touch-action:none}
#dk-joy i{position:absolute;left:50%;top:50%;width:58px;height:58px;margin:-29px 0 0 -29px;border-radius:50%;background:rgba(255,205,119,.9);box-shadow:0 2px 6px #000}
html.pfp-onfoot.dk-touch #dk-joy,html.pfp-canoe.dk-touch #dk-joy{display:block}
#dk-jump{position:fixed;left:calc(var(--safe-l,0px) + 168px);bottom:calc(var(--safe-b,0px) + 26px);width:70px;height:70px;border-radius:50%;display:none;z-index:8;font:24px 'Just Another Hand',cursive;color:#161616;background:rgba(255,205,119,.92);border:3px solid #161616;box-shadow:0 3px 8px rgba(0,0,0,.5);touch-action:none;padding:4px 0 0}
#dk-jump:active,#dk-crouch:active{transform:scale(.92)}
#dk-crouch{display:none;position:fixed;left:calc(var(--safe-l,0px) + 170px);bottom:calc(var(--safe-b,0px) + 105px);width:66px;height:50px;box-sizing:border-box;z-index:8;touch-action:none;font:19px/1 'Just Another Hand',cursive;letter-spacing:.025em;padding:3px 0 0;border-radius:25px;border:2px solid #ffcd77;color:#ffdc96;background:rgba(22,20,16,.83);box-shadow:0 2px 5px #0007}
#dk-crouch.low{background:#ffcd77;color:#161616;border-color:#161616}
html.pfp-onfoot.dk-touch:not(.pfp-pad):not(.pfp-console):not(.hud-hide):not(.pfp-canoe) #dk-crouch:not([hidden]){display:block}
@media(max-width:540px){#dk-crouch{left:calc(var(--safe-l,0px) + 14px);bottom:calc(var(--safe-b,0px) + 168px)}}
html:has(#pause:not(.hidden)) #dk-crouch,html.isle-map-open #dk-crouch,html.mg-on #dk-crouch,html.ui-profile #dk-crouch{visibility:hidden;pointer-events:none}
html.pfp-onfoot.dk-touch #dk-jump{display:block} html.pfp-ondeck:not(.dk-deck-mobility) #dk-jump,html.pfp-ondeck #bt-atk,html.pfp-ondeck #bt-stance{display:none!important}
html.dk-touch.pfp-onfoot #dk-acts,html.dk-touch.pfp-canoe #dk-acts{left:auto;right:calc(var(--safe-r,0px) + 22px);bottom:calc(var(--safe-b,0px) + 40px);transform:none;flex-direction:column;align-items:flex-end}
html.dk-touch.pfp-onfoot #dk-acts button,html.dk-touch.pfp-canoe #dk-acts button{font-size:24px;padding:14px 18px 10px}
html.dk-touch.pfp-onfoot #dk-acts,html.dk-touch.pfp-canoe #dk-acts{max-width:calc(100vw - var(--safe-l,0px) - var(--safe-r,0px) - 24px)} html.dk-touch.pfp-onfoot #dk-acts button,html.dk-touch.pfp-canoe #dk-acts button{white-space:normal;text-align:center;max-width:100%} /* [v166] long shop labels wrap instead of running under the stick */
#dk-fade{position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;z-index:30;transition:opacity .28s}
#dk-crew-status{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
@media (max-height:480px){#dk-acts{bottom:calc(var(--safe-b,0px) + 104px)} #dk-acts button{font-size:22px;padding:8px 14px 5px} #dk-safe{top:calc(var(--safe-t,0px) + 46px);font-size:18px}}
@media (max-width:600px){#dk-acts{bottom:calc(var(--safe-b,0px) + 200px);flex-wrap:wrap;justify-content:center;max-width:calc(100vw - 16px)} /* [v340] 3 aboard buttons wrap instead of running off a 390px screen */ #dk-safe{top:calc(var(--safe-t,0px) + 112px);font-size:18px}}
/* [v340] mobile on-foot HUD (v339 QA t1793u-t1795u): BOARD SHIP / CHANGE SKIN never over the radar, INVENTORY, the weapon switch or the top icons */
@media (orientation:landscape) and (max-height:540px){html.dk-touch.pfp-onfoot #dk-acts,html.dk-touch.pfp-canoe #dk-acts{flex-direction:row;align-items:flex-end;right:calc(var(--safe-r,0px) + 74px);bottom:calc(var(--safe-b,0px) + 14px);max-width:calc(100vw - var(--safe-l,0px) - var(--safe-r,0px) - 330px);flex-wrap:wrap-reverse;justify-content:flex-end}
  html.dk-touch.pfp-onfoot #dk-acts button,html.dk-touch.pfp-canoe #dk-acts button{font-size:19px;padding:8px 13px 5px}}
@media (orientation:portrait) and (max-width:600px){html.dk-touch.pfp-onfoot #dk-acts button,html.dk-touch.pfp-canoe #dk-acts button{font-size:20px;padding:10px 14px 7px}}
/* [v340] BANKSY t1806u: on foot (touch) JUMP + weapon switch + 💬 emote share ONE bottom row beside the stick */
html.pfp-onfoot.dk-touch #bt-stance{left:calc(var(--safe-l,0px) + 248px)!important;right:auto!important;top:auto!important;bottom:calc(var(--safe-b,0px) + 36px)!important;width:50px!important;height:50px!important;font-size:22px}
html.pfp-onfoot.dk-touch #btn-emote{position:fixed!important;left:calc(var(--safe-l,0px) + 308px)!important;right:auto!important;top:auto!important;bottom:calc(var(--safe-b,0px) + 36px)!important;width:50px!important;height:50px!important;font-size:22px!important}
html.pfp-onfoot.dk-touch:not(.tps-on) #bt-atk{right:calc(var(--safe-r,0px) + 18px);bottom:calc(var(--safe-b,0px) + 98px)}
html.pfp-onfoot.dk-touch.tps-on #bt-atk{bottom:calc(var(--safe-b,0px) + 100px)!important} html.pfp-onfoot.dk-touch.tps-on #tps-ads{bottom:calc(var(--safe-b,0px) + 110px)!important} html.pfp-onfoot.dk-touch.tps-on #tps-sw{bottom:calc(var(--safe-b,0px) + 210px)!important} /* [v340] musket aim cluster sits above the JUMP / weapon / emote row */
@media (max-width:380px){html.pfp-onfoot.dk-touch #dk-joy{left:calc(var(--safe-l,0px) + 14px);width:120px;height:120px}
  html.pfp-onfoot.dk-touch #dk-jump{left:calc(var(--safe-l,0px) + 144px);width:62px;height:62px}
  html.pfp-onfoot.dk-touch #bt-stance{left:calc(var(--safe-l,0px) + 214px)!important;width:46px!important;height:46px!important}
  html.pfp-onfoot.dk-touch #btn-emote{left:calc(var(--safe-l,0px) + 268px)!important;width:46px!important;height:46px!important}}

/* [v350] compact action row; placeActs still collision-checks touch foot prompts. */
#dk-acts { flex-direction:row; flex-wrap:wrap; justify-content:center; gap:6px; bottom:calc(52px + var(--safe-b,0px)); max-width:calc(100vw - 24px); width:max-content; }
html.dk-touch #dk-acts { bottom:calc(168px + var(--safe-b,0px)); }
html.dk-moored #dk-acts, html.pfp-onfoot #dk-acts, html.pfp-canoe #dk-acts, html.pfp-inhull #dk-acts { bottom:calc(16px + var(--safe-b,0px)); }
html.dk-touch.pfp-onfoot #dk-acts, html.dk-touch.pfp-canoe #dk-acts { flex-direction:row; flex-wrap:wrap; justify-content:center; align-items:center; bottom:calc(176px + var(--safe-b,0px)); }
html #dk-acts button, html.dk-touch.pfp-onfoot #dk-acts button, html.dk-touch.pfp-canoe #dk-acts button { font:700 13px/1.15 var(--action-face,system-ui,sans-serif); letter-spacing:.01em; min-height:var(--dock-action-hit,34px); padding:5px 11px; border:1px solid var(--action-line,#ac8651); border-radius:var(--action-radius,9px); background:var(--action-fill,#112431); color:var(--action-ink,#ffe7bb); box-shadow:var(--action-shadow,none); }
html #dk-acts button.primary:not(:disabled) { background:var(--action-primary,#e9bb71); color:var(--action-primary-ink,#211709); border-color:var(--action-primary-line,#f7d68b); }
html #dk-acts button:disabled,html.dk-touch #dk-acts button:disabled { background:var(--action-disabled,#26343d); color:var(--action-disabled-ink,#bdc9cb); border-color:var(--action-disabled-line,#63717a); opacity:.78; }
html #dk-acts button:focus-visible { outline:2px solid var(--action-focus,#fff0bc); outline-offset:2px; }
@media(hover:hover){html #dk-acts button:hover:not(:disabled){filter:brightness(1.13)}}
html.dk-touch #dk-acts{--dock-action-hit:var(--action-hit,44px)}
@media (orientation:portrait){
  html.dk-touch.pfp-onfoot:not(.pfp-pad):not(.pfp-console):not(.pfp-desktop) #dk-acts[data-center-context='1'] button:not([hidden]){min-height:50px;min-width:120px;font-size:14px;padding:9px 16px;box-shadow:0 3px 12px #0008;}
}
html #dk-acts kbd { font:800 11px/1.1 var(--action-face,system-ui,sans-serif); background:var(--action-glyph-fill,#f5d391);color:var(--action-glyph-ink,#211709);border-radius:4px;padding:2px 5px;margin-right:5px;vertical-align:1px; }
/* Keep all four berth actions tappable on narrow screens. */
html.dk-moored #dk-acts.berth-four { left:calc(50% + (var(--safe-l,0px) - var(--safe-r,0px)) / 2); max-width:calc(100vw - var(--safe-l,0px) - var(--safe-r,0px) - 24px); }
html.dk-touch.dk-moored #dk-acts.berth-four button { min-height:44px; }
@media (max-width:520px) {
  html.dk-moored #dk-acts.berth-four { display:grid!important; grid-template-columns:repeat(2,minmax(0,1fr)); }
  html.dk-moored #dk-acts.berth-four button { padding-inline:7px; white-space:normal; }
}
html.pfp-console #dk-acts button { font-size:16px; padding:6px 13px; }
html.pfp-console #dk-acts kbd { font-size:14px; }
html.pfp-pad #dk-acts, html.pfp-console #dk-acts { bottom:calc(52px + var(--safe-b,0px)); }
html.pfp-pad.pfp-onfoot #dk-acts, html.pfp-pad.dk-moored #dk-acts, html.pfp-console.pfp-onfoot #dk-acts, html.pfp-console.dk-moored #dk-acts { bottom:calc(16px + var(--safe-b,0px)); }
`;

export async function createDock(ctx) {
  // Register an outside-world probe before any harbor warm-up can render the casino.
  setCasinoFootProbe(() => null);
  const { scene, camera, controls, renderer, ocean, islands, game, quality, canvas } = ctx;
  let sharedRaid=null;
  const mobileDev = !CONSOLE && (matchMedia('(pointer: coarse)').matches || /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (/\bMacintosh\b/i.test(navigator.userAgent) && (navigator.maxTouchPoints || 0) > 1));
  const LOW = quality === 'low' || mobileDev, $ = (id) => document.getElementById(id);
  globalThis.PFP_PVE_LOW = LOW; // [pilly-raiders] enemies.js: the static ~3k-tri Pilly raider on LOW
  const touch = !CONSOLE && (matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window); // [Emerly gamepad] consoles: no touch stick / JUMP (the pad walks)
  // [v330 perf] start the island art downloads (town + nature kits) before coastLayout imports / builds the island heightmap; world.js awaits the same promises
  const appleTouch = typeof navigator !== 'undefined' && (/iPhone|iPad|iPod/i.test(navigator.userAgent) || (/\bMacintosh\b/i.test(navigator.userAgent) && (navigator.maxTouchPoints || 0) > 1));
  const bootSearch = typeof location === 'undefined' ? '' : location.search;
  const warmQs = new URLSearchParams(bootSearch);
  const PAR = !/[?&]parworld=0(&|$)/.test(bootSearch) && (!appleTouch || warmQs.get('parworld') === '1');
  if (PAR) {
    loadTownKit(LOW, renderer).catch(() => {});
    if (warmQs.get('nature') !== '0') loadNatureKit(LOW, renderer).catch(() => {});
    // Overlap the active dock, battery and material requests with the terrain
    // import. buildWorld awaits the same promise before placing the geometry.
    // Keep the lower peak on phones and constrained connections.
    const net = navigator.connection;
    if (!mobileDev && !CONSOLE && !(navigator.deviceMemory <= 2) &&
        !net?.saveData && !/(?:2g|3g)$/.test(net?.effectiveType || '')) {
      plazaShopsReady(LOW, renderer).catch(() => {});
    }
  }
  // Don't decode a second local outfit and rig while a phone is still
  // loading the harbor and displaying its captain at the helm. Keep the
  // off-ship controller and light fallback ready; start the dressed rig
  // on the first deck, shore or hull action using the latest equipped gear.
  const pirate0 = loadPirate({ look: ctx.look?.() || { skin: 0, hair: 0 }, low: LOW, gear: getLocalGear(),
    local: true, deferredGear: mobileDev ? getLocalGear : null }); pirate0.object.visible = false; scene.add(pirate0.object);
  ctx.onLoadStage?.('Surveying the island');
  const layout = await coastLayout();
  const uTime = { value: 0 };
  const stackSurface = typeof islands?.harborStackSurface === 'function' ? islands.harborStackSurface.bind(islands) : null;
  ctx.onLoadStage?.('Preparing the docks');
  const world = await buildWorld({ layout, scene, quality, ocean, renderer, uTime, stackSurface, skullImg: ctx.skullImg,
    isWinter: () => game.holiday==='christmas', holiday: () => game.holiday,
    holidayTime: () => Date.now()+(game.holidayOffset||0), rehearsal: () => game.holidayRehearsal });
  ctx.onLoadStage?.('Securing your berth');
  setParrotWorld(world);
  const zone = createSafeZone(layout.safe, layout.graceS);
  const myId = () => ctx.pvp()?.myId || 'me';
  const docking = createDocking({ berths: layout.berths, myId }); // [v152] a getter: the room id can arrive later
  const pirate = pirate0;
  // Depth is local-only: ordinary shared foot snapshots carry no swim height.
  // All swimming water is explorable in the harbor world regardless of PvP safe zone.
  const canExplore=(x,z)=>{
    const pv=ctx.pvp?.(),where=pv?.where;
    if (game.mode!=='pvp'&&where!=='harbor'&&where!=='arena') return true;
    return where==='harbor'&&!pv.spectating;
  };
  let landScope=null;
  const landScopeKeys=new Set();
  let deckWalk=null, deckReturn=false, walkableParrotPanel=null;
  // Count completed world draws so a long frame cannot consume the grace period.
  let helmFrames=0, pierFrames=0, helmCutAt=-Infinity;
  // At sea the walker changes to world coordinates in midair. Keep the
  // transition budget until the first real water, island or dock contact.
  let landingPending=false;
  const jumpingOffShip=()=>!!(deckWalk&&!deckWalk.visit&&(deckWalk.dockJump||walker.w.jumpQ));
  const pierBusy=()=>on&&(pierFrames>0||landingPending||jumpingOffShip());
  function protectLanding(inAir=false){
    landingPending=inAir;
    pierFrames=2;
    if(scene.userData)scene.userData.helmTransition=true;
  }
  const reveal=createHarborReveal(renderer,scene,camera,()=>helmFrames>0||pierBusy(),world.pierViews);
  function afterHarborDraw(){
    if(on)reveal.afterDraw();
    if(helmFrames) --helmFrames;
    if(landingPending&&(!onFoot||!walker.w.body.air||walker.w.ride||walker.w.down))landingPending=false;
    if(!landingPending&&pierFrames) --pierFrames;
  }
  const deckWaterOcclusion=createDeckWaterOcclusion();
  const aboardParrot=createAboardParrot();
  let rosterPanel=null, rosterBody=null, rosterKey='', roster={};
  function readCrewRoster(){
    rosterKey='pfp.shipRoster.v1.'+(walletSession()?.wallet || 'guest');
    try{roster=cleanRoster(JSON.parse(localStorage.getItem(rosterKey)||'{}'));}catch{roster={};}
    rosterBody=null;
  }
  readCrewRoster();
  addEventListener('pfp-xp-identity',()=>{rosterPanel?.close();readCrewRoster();});
  function maintainCrewRoster(s){
    const body=s?.mesh?.userData?.body||s?.mesh;
    if(!body)return;
    setDeckCrewAway(body,crewF?.active?true:crewF?.deckPatrolling?'patrol':false);
    if(body!==rosterBody&&applyShipCrewRoster(body,roster))rosterBody=body;
  }
  function openRoster(D){
    const s=P();
    if(deckWalk!==D||D.visit||!s?.alive||s.sinking||s.mesh!==D.mesh)return;
    const body=s.mesh.userData.body||s.mesh;
    const slots=rosterSeats(crewLodOf(body)?.userData.seats);
    if(!slots.length){toast('NO CREWMATES ON THIS SHIP',1800);return;}
    if(rosterPanel?.open)return;
    const key=rosterKey;
    rosterPanel=openCrewRosterPanel({slots,roster,apply:(slot,id)=>{
      if(deckWalk!==D||D.visit||!P()?.alive||P()?.sinking||P()?.mesh!==D.mesh||key!==rosterKey||!slots.some(x=>x.key===slot))return null;
      const next=changeRoster(roster,slot,id);
      if(!applyShipCrewRoster(body,next))return null;
      roster=next;let persisted=true;
      try{localStorage.setItem(key,JSON.stringify(roster));}catch{persisted=false;}
      return {roster,persisted};
    }});
  }
  function removeCabinCrew(D){
    if(rosterPanel?.open)rosterPanel.close();
    if(D?.cabinCrew){D.cabinCrew.userData.dispose();D.cabinCrew.removeFromParent();D.cabinCrew=null;}
  }
  function dressCabinCrew(){deckWalk?.cabinCrew?.userData.dressCrew(crewGear(),getLocalColors());}
  addEventListener('pfp-crew',dressCabinCrew);addEventListener('pfp-wardrobe-livery',dressCabinCrew);
  let moored=null, shoreJump=null;
  let guestApproach=null;
  const guestsShown=new Map();
  let guestWire=null,guestWireAt=0;
  const mooringMeshPos=new THREE.Vector3(),wetRopeDrawOffset=new THREE.Vector3();
  let wetRopeRelease=null;
  function undoWetRopeDraw(){
    const pose=wetRopeRelease;
    if(!pose?.applied)return;
    pose.applied=false;
    // A spawn/teleport or modal can already have placed a new camera or body.
    // Only undo the additive correction while we still own that rendered pose.
    const feet=pirate.object.position;
    const ownFeet=pose.drawn.distanceToSquared(feet)<1e-8;
    const ownEye=pose.eye.distanceToSquared(camera.position)<1e-8;
    if(ownFeet)feet.sub(wetRopeDrawOffset);
    if(ownEye)camera.position.sub(wetRopeDrawOffset);
    wetRopeDrawOffset.set(0,0,0);
    if(!ownFeet||!ownEye)wetRopeRelease=null;
  }
  function clearPlank(){moored?.bridge?.remove();moored=null;shoreJump=null;}
  function accessFrame(s,atSea){
    const mesh=s.mesh,body=mesh.userData.body;
    const deckFrame=body?.getObjectByName('pvpLift')||body;if(!deckFrame)return null;
    const p=deckFrame.getWorldPosition(new THREE.Vector3());
    const axes=deckFrame.getWorldScale(new THREE.Vector3());
    const axis=k=>Math.abs(k-axes.x)<1e-9?axes.x:k;
    const frame={x:p.x,y:p.y,z:p.z,yaw:s.yaw,scale:axes.x,scaleY:axis(axes.y),scaleZ:axis(axes.z)};
    let mounted;
    const contacts=deckCrewContacts(body,()=>mounted?.cabinCrew);
    const surface=mountDeckSurface(mesh.userData,frame,()=>walker.w,crewLodOf(body)?.userData.seats,contacts);
    if(!surface)return null;
    return mounted={surface,contacts,frame,deckFrame,mesh,shipX:s.x,shipZ:s.z,atSea,berth:docking.berth?.id,offset:new THREE.Vector3()};
  }
  function maintainPlank(s){
    const b=docking.berth;
    if(!on||!b?.ashore||docking.mode!=='docked'||!s?.alive||s.sinking||!s.mesh?.userData.captainRoute?.plan){
      if(moored)clearPlank();return;
    }
    s.mesh.getWorldPosition(mooringMeshPos);
    // The initial moor snap can precede the visual hull's position update.
    // Never bake a plank to the ship's stale startup world transform.
    if(Math.hypot(s.x-mooringMeshPos.x,s.z-mooringMeshPos.z)>.85){if(moored)clearPlank();return;}
    if(moored&&(moored.mesh!==s.mesh||moored.berth!==b.id||
      Math.hypot(s.x-moored.shipX,s.z-moored.shipZ)>.34||Math.hypot(mooringMeshPos.x-moored.frame.x,mooringMeshPos.z-moored.frame.z)>1.1))clearPlank();
    if(!moored){
      moored=accessFrame(s,false);
      if(moored)moored.bridge=makeBoarding(moored,b,world);
    }
  }
  function peerGuestShip(D){
    const peer=ctx.pvp()?.peers?.get(D?.guestId),s=peer?.ship;
    return peer&&performance.now()-peer.heard<6000&&peer.st?.l===D.guestLife&&
      s?.alive&&!s.sinking&&s.mesh===D.mesh&&s.mesh.visible&&s.mesh.parent?s:null;
  }
  function currentBoarding(D){return !!D&&(D===moored||D===guestApproach&&!!peerGuestShip(D));}
  function clearGuestApproach(){
    if(guestApproach&&guestApproach!==deckWalk){guestApproach.bridge?.remove();guestApproach=null;}
  }
  function guestDistance(s,W){
    const u=s.mesh.userData.walkInfo,r=u?.overboard;
    if(!r)return Infinity;
    const a=W.x-s.x,b=W.z-s.z,si=Math.sin(s.yaw),co=Math.cos(s.yaw),sc=s.mesh.scale.x||1;
    const x=(a*co-b*si)/sc,z=(a*si+b*co)/sc,v=Math.max(r.stern,Math.min(r.bow,z));
    return Math.hypot(Math.max(0,Math.abs(x)-r.sample(v).x)*sc,(z-v)*sc);
  }
  function maintainGuestApproach(){
    const W=walker.w;
    if(deckWalk?.physicalGuest)return;
    if(!onFoot||!W.active||W.rest||houses?.inHouse||shipHull?.inHull||ADM.noclip||ADM.frozen||battle?.me?.down){
      clearGuestApproach();return;
    }
    if(shoreJump?.D===guestApproach&&W.body.air&&peerGuestShip(guestApproach))return;
    let best=null,bestDist=13;
    for(const [id,peer] of ctx.pvp()?.peers||[]){
      const s=peer.ship;
      if(!Number.isInteger(peer.st?.l)||!s?.alive||s.sinking||!s.mesh?.visible||!s.mesh.parent||!s.mesh.userData.captainRoute?.plan||
         !s.mesh.userData.walkInfo?.boardingBay||performance.now()-peer.heard>=6000)continue;
      const dist=guestDistance(s,W);
      if(dist<bestDist){best={id,peer,s};bestDist=dist;}
    }
    if(!best){clearGuestApproach();return;}
    const {id,peer,s}=best,old=guestApproach;
    if(old?.mesh===s.mesh&&old.guestLife===peer.st?.l&&old.guestId===id&&
       Math.hypot(s.x-old.shipX,s.z-old.shipZ)<.24&&Math.abs(Math.atan2(Math.sin(s.yaw-old.frame.yaw),Math.cos(s.yaw-old.frame.yaw)))<.035){
      old.bridge?.waterline();return;
    }
    const D=accessFrame(s,false);if(!D){clearGuestApproach();return;}
    D.guestId=id;D.guestLife=peer.st?.l;
    if(old?.mesh===D.mesh&&old.guestLife===D.guestLife&&old.guestId===id)D.bridge=old.bridge;
    else {clearGuestApproach();D.bridge=makeBoarding(D,null,world);}
    if(D.bridge){guestApproach=D;D.bridge.waterline();}else guestApproach=null;
  }
  function attachPhysicalGuest(D){
    D.physicalGuest=true;D.visit={id:D.guestId};D.atSea=true;D.fromHelm=false;
    guestApproach=D;guestWire=null;
  }
  function ropeFromBelow(wet=false,pad=false,D=moored){
    const B=D?.bridge,W=walker.w;
    if(!LADDERS_ON||!B||!onFoot||deckWalk||W.ride||W.rest||W.air||W.body?.air||W.jumpQ||houses?.inHouse||shipHull?.inHull||anyModalOpen())return null;
    if(ropeSwimGuard?.D===D&&performance.now()<ropeSwimGuard.expires)return null;
    return B.ladders.find(L=>{
      const [u,v]=D.surface.local(W.x,W.z),reach=ROPE_BOTTOM_REACH*D.frame.scale;
      if(Math.abs(v-L.R.z)>ROPE_BOTTOM_REACH||L.side*u<Math.abs(L.R.x)-ROPE_BOTTOM_REACH)return false;
      const old=ropeExitX(D,L,world),[ox,,oz]=D.surface.global(old,0,L.R.z);
      const grab=pad?ladderReach:ladderGrab,[rx,,rz]=D.surface.global(L.R.x,L.R.y,L.R.z);
      if(Math.hypot(W.x-ox,W.z-oz)>reach+.9||!grab(W,rx,rz,reach+.75))return false;
      const landing=ropeWaterLanding(D,L,world);
      if(!landing.valid)return false;
      const [x,dock,z]=D.surface.global(landing.point.x,landing.point.y,L.R.z);
      if(!grab(W,x,z,reach))return false;
      if(wet&&W.swim)return wetRopeSurfaceReach(W,{surf:world.waterAtHeight?.(W.x,W.z,W.y)??world.water?.(W.x,W.z)},
        walker.freeSwim?.active||!!mm?.diveActions?.());
      return landing.dry&&Math.abs(W.y-dock)<.46&&(L.R.y-landing.point.y)*(D.frame.scaleY??D.frame.scale)>.72;
    });
  }
  function stepOn(wet=false){
    const W=walker.w;
    let D=moored,ladder=ropeFromBelow(wet,false,D);
    if(!ladder&&currentBoarding(guestApproach)){D=guestApproach;ladder=ropeFromBelow(wet,false,D);}
    if(!ladder)return;
    D.bridge.waterline?.();
    const landing=ropeWaterLanding(D,ladder,world);
    if(!landing.valid)return;
    // Preserve wet contact before the ladder switches away from on-foot swim.
    // A quick turn back to the same rope starts where we last drew the
    // swimmer, not where the outgoing visual offset has just been undone.
    const release=wetRopeRelease;
    const shown=release&&Math.hypot(W.x-release.x,W.z-release.z)<1.25
      ?release.drawn??release.from:null;
    // Use the visible hull's current vertical frame. The deck collision frame
    // is stable, but the floating ship may have heaved a metre since mooring.
    const wetStartY=wet?D.deckFrame.worldToLocal(new THREE.Vector3(W.x,W.y,W.z)).y:null;
    const wetMountDraw=wet&&!renderer.xr?.isPresenting?beginWetRopeMountDraw(D,W,shown,wetStartY):null;
    if(wetMountDraw)wetRopeRelease=null;
    syncScubaLook();
    mm?.cancelDive();walker.freeSwim.reset();showFreeSwim(false);
    crewF?.exit();petF?.exit();pillyF?.exit();onFoot=false;deckWalk=D;D.fromHelm=false;
    if(D.guestId)attachPhysicalGuest(D);
    document.documentElement.classList.add('pfp-ondeck');
    D.surface.layer(W.y);
    const ride=climb(D,W,pirate.object,ropeRoute(D,ladder,landing),-ladder.side*Math.PI/2,()=>{if(!D.physicalGuest)replenishOwnCrew(D.mesh);},{
      manual:true,automaticUp:true,rope:true,faceCamera:!renderer.xr?.isPresenting,wetMountDraw,wetStartY,wetWaterline:!landing.dry,abort:()=>finishShipLadderToWater(D,W,D.frame.yaw+ladder.side*Math.PI/2,ladder,landing)
    });
    D.wetRopeLast=null;
    D.wetRopeMount=wetMountDraw&&ride?{ride,blend:wetMountDraw}:null;
  }
  function finishShipLadderToWater(D,W,yaw=W.yaw,ladder=null,landing=null){
    if(deckWalk!==D)return;
    let {x,z}=W;
    if(ladder){
      const safe=landing?.point.x??ropeExitX(D,ladder,world),[u,v]=D.surface.local(x,z);
      if(ladder.side*u<ladder.side*safe)[x,,z]=D.surface.global(safe,0,v);
      ropeSwimGuard={D,side:ladder.side,safe,expires:performance.now()+620};
    }
    const lastDraw=D.wetRopeLast?.clone();
    const launch=D.crewEscort?.lead,departure=launch?crewDeparture(D,{x,z,y:W.y,yaw},launch):null;
    if(D.physicalGuest){
      const p=liveShipPoint(D,x,W.y,z),s=peerGuestShip(D);
      W.x=p.x;W.y=W.body.y=p.y;W.z=p.z;W.yaw=yaw+(s?.yaw??D.frame.yaw)-D.frame.yaw;
      W.body.last=null;W.body.air=true;W.body.swim=false;W.body.vy=0;W.air=true;W.swim=false;endDeckWalk(true);walker.snapCam();return;
    }
    stopDeckWalk();
    if(goSwimAt(x,z,yaw,departure)&&lastDraw&&W.swim&&!renderer.xr?.isPresenting)
      wetRopeRelease={from:lastDraw,age:0,x:W.x,z:W.z};
  }
  // Ship side ropes are upward recovery only; the ordinary deck jump owns departure.
  // Only the local captain edits this flag. A fresh explicit invitation from
  // the moored ship's own peer is required on the receiving client.
  let allowVisitors=false;
  const invitations=new Map();
  function receiveCabin(m){
    if(!m||typeof m.i!=='string')return;
    if(m.cqVisit!==1||typeof m.dk!=='string'||!m.dk){invitations.delete(m.i);return;}
    if(invitations.size>=128)invitations.delete(invitations.keys().next().value);
    invitations.set(m.i,{at:performance.now(),berth:m.dk});
  }
  function visitorShip(id,b){
    const v=invitations.get(id),peer=ctx.pvp()?.peers?.get(id),s=peer?.ship;
    if(!v||v.berth!==b.id||performance.now()-v.at>3500||peer?.dk!==b.id||
      !s?.alive||s.sinking||!s.mesh?.visible||!s.mesh.userData.captainRoute?.plan)return null;
    return s;
  }
  function nearbyVisit(W){
    if(W.swim||W.ride||W.rest||W.air||!onFoot||houses?.inHouse||shipHull?.inHull||!invitations.size)return null;
    for(const [id,v] of invitations){
      if(performance.now()-v.at>3500){invitations.delete(id);continue;}
      const b=layout.berths.find(q=>q.id===v.berth);
      if(!b?.ashore||Math.hypot(W.x-b.ashore.x,W.z-b.ashore.z)>2.7||!visitorShip(id,b))continue;
      return {label:'VISIT SHIP',fn:()=>{
        const s=visitorShip(id,b);
        if(!s||!onFoot||deckWalk||W.ride||W.rest||anyModalOpen()||Math.hypot(W.x-b.ashore.x,W.z-b.ashore.z)>2.7)return;
        const D=accessFrame(s,false);if(!D)return;
        D.visit={id,b};D.berth=b.id;deckWalk=D;onFoot=false;
        crewF?.exit();petF?.exit();pillyF?.exit();document.documentElement.classList.add('pfp-ondeck');
        const [x,y,z]=D.surface.start;W.y=y;D.surface.layer(y);
        walker.enter(x,z,s.yaw+Math.PI);setActs(null,null);
      }};
    }
    return null;
  }
  function leaveVisit(){
    const v=deckWalk?.visit;if(!v)return;
    const b=v.b,route=deckWalk.surface.deck.route;route.door.closed=true;route.swing=null;
    for(const {hinge} of route.leaves)hinge.rotation.y=0;
    stopDeckWalk();onFoot=true;controls.enabled=false;
    document.documentElement.classList.add('pfp-onfoot');
    walker.enter(b.ashore.x,b.ashore.z,b.yaw);crewF?.enter(paceShoreCrew);petF?.enter(walker.w);
  }
  function toggleAccess(){
    if(!deckWalk||deckWalk.visit||walker.w.ride||shipRest.posed)return;
    const S=deckWalk.surface,W=walker.w,[x,z]=S.local(W.x,W.z),r=S.deck.route;
    if(Math.abs(x)>.92||Math.abs(z-r.door.z)>1.3||Math.abs(W.y-S.start[1])>.55)return;
    allowVisitors=!allowVisitors;
    if(!allowVisitors&&!r.door.closed&&Math.abs(z-r.door.z)>.62)useDoor();
    toast(allowVisitors?'QUARTERS UNLOCKED · VISITORS WELCOME':'QUARTERS LOCKED · CAPTAIN ONLY');
  }
  function useDoor(){
    if(!deckWalk||deckWalk.physicalGuest||walker.w.ride||walker.w.rest)return;
    if(deckWalk.visit&&!visitorShip(deckWalk.visit.id,deckWalk.visit.b))return leaveVisit();
    const {surface:S,frame:F}=deckWalk,W=walker.w;
    const r=S.deck.route,d=r.door,[x,z]=S.local(W.x,W.z);
    if(Math.abs(x)>.91||Math.abs((W.y-F.y)/(F.scaleY??F.scale)-d.y)>.47||Math.abs(z-d.z)>1.26)return;
    if(d.closed&&game.t-lastHitT<HULL_COMBAT_LOCK_S){toast('HATCH LOCKED DURING COMBAT');return;}
    if(!d.closed&&Math.abs(z-d.z)<.62){toast('STEP CLEAR OF THE DOOR');return;}
    d.closed=!d.closed;
    r.swing=r.swing??(d.closed?1:0);
  }
  function restAt(tag,_plan){
    const D=deckWalk,F=D.frame,W=walker.w,route=D.surface.deck.route;
    const q=quartersRestSpot(route,tag,...D.surface.local(W.x,W.z));
    if(!q)return false;
    const [x,y,z]=D.surface.global(...q.anchor),[sx,sy,sz]=D.surface.global(...q.stand);
    const pose={x,y,z,yaw:F.yaw+q.yaw};
    const stand={x:sx,y:sy,z:sz,yaw:F.yaw+q.standYaw};
    const ok=shipRest.begin(tag,{pose,seats:[pose],stand,cabinRest:q,cam:{yaw:pose.yaw,side:0,pitch:q.pitch}});
    if(ok){W.cabinRestPitch=q.pitch;physicalCabinRest(D,q);}
    return ok;
  }
  const restTarget=new THREE.Vector3(),restQ=new THREE.Quaternion(),restBodyQ=new THREE.Quaternion(),restAngles=new THREE.Euler(0,0,0,'YXZ');
  function physicalCabinRest(D, q) {
    const actor=pirate.object, frame=D.deckFrame;
    const female=pirate.viewLook.v4?.female ?? pirate.viewLook.gear?.body===1;
    // The male rig's feet clear the blanket when the body lies exactly
    // horizontal. Settle toward the foot of the bunk without moving the pillow eye.
    const bedFit=q.bed&&!female;
    actor.position.fromArray(q.anchor);
    if(bedFit)actor.position.y-=.12;
    frame.localToWorld(actor.position);
    frame.getWorldQuaternion(restQ);
    restBodyQ.setFromEuler(restAngles.set(q.bed?-Math.PI/2+(bedFit?.078:0):0,q.yaw,0));
    actor.quaternion.copy(restQ).multiply(restBodyQ);
    if(!q.bed)actor.position.y+=.046-seatedHip(female);
    camera.position.fromArray(q.cam);
    restTarget.fromArray(q.target);
    // The bunk is seen lengthwise across the narrow portrait viewport.
    // Back into the clear aisle instead of cropping the pillow or widening FOV.
    const portrait=q.bed?THREE.MathUtils.clamp((.50-camera.aspect)/.10,0,1):0;
    camera.position.x-=.58*portrait;
    restTarget.z-=.10*portrait;
    frame.localToWorld(camera.position);
    frame.localToWorld(restTarget);
    camera.lookAt(restTarget);camera.updateMatrixWorld(true);
  }
  function frameShipRest(){
    if(!deckWalk||!shipRest.posed)return;
    const q=shipRest.state.spot.cabinRest;
    if(q)physicalCabinRest(deckWalk,q);
  }
  function rideForecastle(D,W){
    const S=D.surface,F=D.frame,C=S.deck.castle;
    if(!LADDERS_ON||W.ride||!C)return;
    const localY=(W.y-F.y)/(F.scaleY??F.scale);
    for(const L of C.ladders){
      const down=Math.abs(localY-L.top.y)<.38;
      if(!down&&Math.abs(localY-L.foot.y)>.46)continue;
      const entry=down?L.top:L.foot, [gx,,gz]=S.global(entry.x,entry.y,entry.z);
      if(Math.hypot(W.x-gx,W.z-gz)>.60*F.scale)continue;
      const [rx,,rz]=S.global(L.x,entry.y,L.z);
      if(!ladderGrab(W,rx,rz,(down?1.0:1.62)*F.scale,down))continue;
      climb(D,W,pirate.object,down?[L.top,L.lip,L.foot]:[L.foot,L.lip,L.top],0,null,{manual:true,down});
      return;
    }
  }
  function useCargo(D,expected,lock=false){
    const W=walker.w;
    if(deckWalk!==D||D.visit||D.scope||D.dockJump||D.deckHop||W.ride||W.rest||W.body?.air||W.body?.swim||anyModalOpen()||!canDeckWalk())return;
    const {surface:S,frame:F}=D,[x,z]=S.local(W.x,W.z),y=(W.y-F.y)/(F.scaleY??F.scale);
    const h=S.deck.route.plan.hold;
    if(cargoControl(h,x,y,z)!==expected)return;
    if(expected==='door'){toast(commandBulkhead(h.bulkhead,lock,z));return;}
    if(expected==='chest'){
      if(P()?.alive&&!P()?.sinking)houses?.openFor?.(SHIP_QUARTERS_ID);
      return;
    }
  }
  function canoeDeckSite(D,W){
    const s=P();
    if(!canoe||deckWalk!==D||!D.atSea||D.mesh!==s?.mesh||
      !canDeckWalk(s)||anyModalOpen()||ADM.noclip||ADM.frozen||battle?.me?.down||
      !s.anchor||Math.abs(s.speed||0)>.35||canoe.nearMainDock(s,docking)||
      game.t-lastHitT<HULL_COMBAT_LOCK_S)return null;
    return nearDeckCanoeSite(D,W);
  }
  function markCanoeSites(D){
    if(!D.atSea||D.visit||!canoe||D.canoeMarks)return;
    const sites=D.canoeSites??=deckCanoeSites(D.mesh.userData,D.surface.deck);
    D.canoeMarks=sites.map(p=>{
      // Flat brass ring are a physical visual cue, not a collider.
      const geo=new THREE.RingGeometry(.17,.25,24);
      const mat=new THREE.MeshBasicMaterial({color:0xf4c579,side:THREE.DoubleSide});
      const ring=new THREE.Mesh(geo,mat);
      ring.name='canoe-launch-mark';
      const plank=D.mesh.userData.walkInfo?.boardingBay?.plank;
      const slope=plank&&Math.abs(p.x)>=plank.start&&Math.abs(p.x)<=plank.end
        ?p.side*(plank.rise||0)/Math.max(.01,plank.end-plank.start):0;
      ring.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),new THREE.Vector3(-slope,1,0).normalize());
      ring.position.set(p.x,p.y+.035,p.z);
      D.deckFrame.add(ring);return ring;
    });
  }
  function useDeckCanoe(D){
    const site=canoeDeckSite(D,walker.w),s=P();
    if(!site)return false;
    if(canoe.state.deckLaunch)return canoe.stowDeckLaunch(s);
    const p=D.deckFrame.localToWorld(new THREE.Vector3(site.x,site.y,site.z));
    return canoe.launchFromDeck(s,docking,{x:p.x,z:p.z,side:site.side});
  }
  function shipActions(D,W,x,z){
    const {frame:F,surface:S}=D,r=S.deck.route,p=r.plan;
    const y=(W.y-F.y)/(F.scaleY??F.scale);
    const action=(label,fn,key='E')=>({label,key,primary:key==='E',fn});
    const out=(a,b=null)=>{setActs(a,b);return true;};
    if(D.physicalGuest)return out(null);
    if(D.visit){
      const leave=action('RETURN TO DOCK',leaveVisit,'Q');
      if(Math.abs(y-p.floor)<.44&&Math.abs(x)<.91&&Math.abs(z-r.door.z)<1.26&&z>r.door.z-.81)
        return out(action(r.door.closed?'OPEN QUARTERS':'CLOSE DOORS',useDoor),leave);
      return out(null,leave);
    }
    if(shipRest.posed)return out(action('GET UP',()=>shipRest.end()));
    const site=canoeDeckSite(D,W);
    if(site){
      const p=D.deckFrame.localToWorld(new THREE.Vector3(site.x,site.y,site.z));
      if(canoe.state.deckLaunch)return out(action('STOW CANOE',()=>useDeckCanoe(D)));
      if(canoe.mode==='sea'){
        const valid=canoe.deckLaunchSpot(P(),docking,{x:p.x,z:p.z,side:site.side});
        return out(valid?action('LOWER CANOE',()=>useDeckCanoe(D)):
          {label:'CANOE · WATER BLOCKED',disabled:true},action('RETURN TO HELM',stopDeckWalk,'Q'));
      }
    }
    if(!p)return false;
    if(S.deck.at?.(x,z,y)?.stage==='holdStairs')return out(null);
    if(p.hold?.bulkhead){
      const key=cargoControl(p.hold,x,y,z),d=p.hold.bulkhead;
      if(key==='door')return out(
        action(d.locked?'UNLOCK STORAGE':d.closed?'OPEN STORAGE DOOR':'CLOSE STORAGE DOOR',()=>useCargo(D,key,d.locked)),
        d.locked?null:action('LOCK STORAGE',()=>useCargo(D,key,true),'Q'));
      if(key==='chest')return out(action('HULL STORAGE',()=>useCargo(D,key)));
      if(y<p.floor-1.0)return out(null);
    }else if(p.hold&&Math.abs(y-p.low)<.42){
      const nearChest=Math.hypot(x-p.hold.x,z-p.hold.chest)<1.02;
      return out(nearChest?action('HULL STORAGE',()=>{
        if(deckWalk===D&&!D.visit&&P()?.alive&&!P()?.sinking)houses?.openFor?.(SHIP_QUARTERS_ID);
      }):null);
    }
    if(Math.abs(y-p.floor)>.43)return false;
    if(Math.abs(x)<.91&&Math.abs(z-r.door.z)<1.26&&z>r.door.z-.81)
      return out(action(r.door.closed?'OPEN QUARTERS':'CLOSE DOORS',useDoor),action(allowVisitors?'LOCK QUARTERS':'UNLOCK QUARTERS',toggleAccess,'Q'));
    if(z>p.end-.25||z<p.z)return false;
    const crew=p.crew;
    if(!D.cabinCrew){
      D.cabinCrew=createCrewRoomDisplay([crew]);
      D.deckFrame.add(D.cabinCrew);dressCabinCrew();
    }
    if(Math.hypot(x-crew.x,z-crew.z)<1.01)
      return out(action('CREW COLORS',()=>openCrewRoom(0)),action('SWAP CREWMATE',()=>openRoster(D),'Q'));
    const reach=quartersRestPrompts(r);
    const options=[
      [...reach.bed,'LIE IN BED',()=>restAt('bed',p)],
      [...reach.desk,'SIT AT DESK',()=>restAt('desk',p)],
      [p.inside,p.chestZ,p.storage?'HULL STORAGE':'CHANGE CLOTHES',()=>{
        if(!p.storage)return openWardrobe('hull');
        if(deckWalk===D&&!D.visit&&P()?.alive&&!P()?.sinking)houses?.openFor?.(SHIP_QUARTERS_ID);
      }],
      [p.closetX+.4,p.closetZ,'CHANGE CLOTHES',()=>openWardrobe('hull')],
      [p.closetX+.39,p.closetZ-.76,'PARROT CAGE',()=>{
        if(deckWalk!==D||D.visit||!P()?.alive||P()?.sinking)return;
        if(walkableParrotPanel)walkableParrotPanel.open();
        else toast('PARROT CAGE IS LOADING · TRY AGAIN',1800);
      }]
    ].map(([u,v,label,fn])=>({d:Math.hypot(x-u,z-v),label,fn})).filter(o=>o.d<1.52).sort((a,b)=>a.d-b.d);
    const [a,b]=options;
    return out(a?action(a.label,a.fn):null,b?action(b.label,b.fn,'Q'):null);
  }
  function holdMask(D,W){updateHoldWater(ocean?.uniforms,D,W);}
  let ropeSwimGuard=null;
  function shoreContact(x,z){
    return shoreContactHit(x,z)?.y??null;
  }
  function shoreContactHit(x,z){
    const hit=shoreJumpContact(shoreJump?.D,walker.w,x,z,shoreJump.plan,shoreJump.pose);
    if(!hit)return null;
    const dock=world.deckAt(x,z);
    return Number.isFinite(dock)&&dock>hit.y+.05?null:hit;
  }
  let lastCargoCombatNotice=-Infinity;
  const walkWorld=Object.create(world);
  for (const name of ['ground','stand','blocked','water','current','surface','layer','camClamp']) {
    walkWorld[name]=(...args)=>{
      if(deckWalk){
        const J=deckWalk.dockJump,W=walker.w;
        // Cabin invitations never opened the old cargo ladder. The new
        // walkable companionway retains that same captain-only boundary.
        if(name==='blocked'&&(deckWalk.visit||deckWalk.surface.deck.route.plan?.hold?.stairs&&game.t-lastHitT<HULL_COMBAT_LOCK_S)){
          const [x,z]=deckWalk.surface.local(args[0],args[1]), F=deckWalk.frame;
          const deck=deckWalk.surface.deck,y=(W.y-F.y)/(F.scaleY??F.scale);
          const stage=deck.at(x,z,y)?.stage;
          if(deckWalk.physicalGuest&&['cabin','room','passage','hold','holdStairs'].includes(stage))return true;
          if(stage==='holdStairs'){
            if(deckWalk.visit)return true;
            // The cooldown bars only entry from the weather deck. Never
            // strand a captain on the flight or stop an ascent mid-hit.
            const stairs=deck.route.plan?.hold?.stairs;
            if(stairs&&Math.abs(x-stairs.x)<=stairs.hx&&y>stairs.top-.15){
              const [a,b]=deckWalk.surface.local(W.x,W.z);
              if(deck.at(a,b,y)?.stage==='deck'){
                // Same hatch restriction as the cabin entrance: feedback
                // once per attempted approach interval, not every physics substep.
                const noticeAt=performance.now();
                if(noticeAt-lastCargoCombatNotice>=1700){
                  lastCargoCombatNotice=noticeAt;
                  toast('HATCH LOCKED DURING COMBAT');
                }
                return true;
              }
            }
          }
        }
        if(!J&&name==='blocked'&&!deckWalk.deckHop&&!W.jumpQ&&deckWalk.mesh.userData.walkInfo?.boardingBay?.plank){
          const D=deckWalk, [x,z,px,pz]=args;
          if(!D.surface.blocked(...args))return false;
          const clear=(a,b)=>{
            const p=liveShipPoint(D,a,W.body.y,b);
            world.layer(p.y);
            try{
              if(world.blocked(p.x,p.z))return false;
              const dry=world.deckAt(p.x,p.z);
              if(Number.isFinite(dry))return p.y+.08>=dry;
              if(world.waterAtHeight(p.x,p.z,p.y)!=null)return true;
              const floor=world.groundAtHeight(p.x,p.z,p.y);
              return Number.isFinite(floor)&&p.y+.08>=floor;
            }finally{world.layer(null);}
          };
          const fall=plankWalkOff(D,W,x,z,px,pz,clear);
          if(fall){fall.crewLaunch=D.crewEscort?.point(W)||null;D.dockJump=fall;return false;}
          return true;
        }
        if(J){
          if(J.walkingExit){
            if(name==='blocked')return !J.permits(...args);
            if((name==='ground'||name==='stand'||name==='water')&&J.outside(...args)){
              // Match the upcoming stable-frame → live-hull handoff. Sample
              // actual terrain/water here so a low dock can catch the feet
              // even in a long frame; no invisible floor or fake jump arc.
              const [x,z]=args,p=liveShipPoint(deckWalk,x,W.body.y,z);
              const value=name==='water'?world.waterAtHeight(p.x,p.z,p.y):world.groundAtHeight(p.x,p.z,p.y);
              return Number.isFinite(value)?value+W.body.y-p.y:value;
            }
          }
          if(name==='blocked'&&W.body.air){
            const [x,z,px,pz]=args;
            if(J.outside(px,pz)||J.outside(x,z))return !J.permits(x,z,px,pz);
            return deckWalk.surface.crewBlocked(x,z,px,pz)||(!J.onDeck(x,z)&&!J.permits(x,z,px,pz));
          }
          // Keep the outside floor throughout the landing substeps: the
          // physics body clears its air flag as soon as its foot touches.
          if(name==='ground'||name==='stand'||name==='water'){
            if(J.outside(...args))return deckWalk.atSea?(name==='water'?null:-1e3):world[name](...args);
            return name==='water'?null:J.floor(...args);
          }
        }
        return deckWalk.surface[name](...args);
      }
      if(shoreJump&&currentBoarding(shoreJump.D)&&onFoot&&walker.w.jumps>shoreJump.seq&&['ground','stand','water'].includes(name)){
        const floor=shoreContact(args[0],args[1]);
        if(floor!==null)return name==='water'?null:floor;
      }
      if(name==='blocked'&&ropeSwimGuard&&onFoot){
        if(performance.now()>ropeSwimGuard.expires||moored!==ropeSwimGuard.D)ropeSwimGuard=null;
        else {
          const {D,side,safe}=ropeSwimGuard,[x,z,px,pz]=args;
          if(Number.isFinite(px)&&Number.isFinite(pz)){
            const [u]=D.surface.local(x,z),[pu]=D.surface.local(px,pz);
            if(side*u<side*safe-.02&&side*u<side*pu)return true;
          }
        }
      }
      return world[name]?.(...args);
    };
  }
  walkWorld.stairContact=(x,z,floor)=>deckWalk
    ? !deckWalk.visit&&!deckWalk.dockJump&&deckWalk.surface.stairContact(x,z,floor)
    : world.stairContact(x,z,floor);
  walkWorld.stairContinuity=(x,z,floor)=>!!(deckWalk&&!deckWalk.visit&&!deckWalk.dockJump&&deckWalk.surface.stairContinuity?.(x,z,floor));
  const shipSwimHull=createShipSwimHull(), blockedOnLand=walkWorld.blocked, clampOutsideCamera=walkWorld.camClamp;
  // The own/guest deck and both kinds of cabin resolve their own layers.
  const animalBlocks=(x,y,z)=>ctx.marineContacts?.blocked(x,y,z,walker.w)||coastContacts.blocked(x,y,z,walker.w);
  const hullExterior=()=>onFoot&&!deckWalk&&!shipHull?.inHull&&!houses?.inHouse&&!ADM.noclip&&!ADM.frozen&&!walker.w.ride;
  const nearHullWater=()=>{
    const w=walker.w;
    return (w.swim||w.body.swim||w.wade>.02||w.freeSwimming||w.y<1.25)&&hullExterior();
  };
  let otherHullInFlight=false;
  walkWorld.blocked=(x,z,px,pz)=>{
    if(otherHullInFlight&&onFoot&&!deckWalk&&shipSwimHull.blocksMove(x,walker.w.body.y,z,px,pz,true))return true;
    if(currentBoarding(shoreJump?.D)&&onFoot&&((walker.w.body.air&&walker.w.jumps>shoreJump.seq)||walker.w.jumpQ)){
      const W=walker.w,D=shoreJump.D,J=shoreJump.plan;
      // A failed approach is a real hull/rail collision, not an invitation
      // to sample the ground inside the ship. Test the complete swept step.
      const sweep=shoreHullSweep(D,W,x,z,px,pz,J,shoreJump.pose);
      if(sweep.blocked)return true;
      const probe={...J,railCleared:sweep.railCleared};
      const hit=shoreJumpContact(D,W,x,z,probe,shoreJump.pose);
      const dry=world.deckAt(x,z);
      if(hit&&!(Number.isFinite(dry)&&dry>hit.y+.05)){
        const S=D.surface;
        if(Number.isFinite(hit.localY)&&shoreJump.pose){
          const [u,,v]=S.global(hit.u,hit.localY,hit.v),pose=shoreJump.pose;
          const [x0,z0]=S.local(x,z),[px0,pz0]=S.local(px,pz);
          const [a,,b]=S.global(hit.u+px0-x0,hit.localY,hit.v+pz0-z0);
          const feet=pose[1]*x+pose[5]*W.body.y+pose[9]*z+pose[13];
          if(S.crewBlocked(u,v,a,b,S.global(hit.u,feet,hit.v)[1]))return true;
        }else if(S.crewBlocked(x,z,px,pz))return true;
        // A diagonal jump can pass over the projecting plank before
        // clearing the adjacent rail. The plank alone is still outside.
        if(hit.stage!=='plank')J.entered=true;
        J.railCleared=sweep.railCleared;
        return false;
      }
      if(J.entered){
        const pose=shoreJump.pose, y=W.body.y;
        const [u,v]=pose?[pose[0]*x+pose[4]*y+pose[8]*z+pose[12],pose[2]*x+pose[6]*y+pose[10]*z+pose[14]]:D.surface.local(x,z);
        const U=D.mesh.userData.walkInfo;
        if(v>=U.z0&&v<=U.z1&&Math.abs(u)<=U.half(v)&&!sweep.airRim)return true;
      }
      if(blockedOnLand(x,z,px,pz))return true;
      J.railCleared=sweep.railCleared;
      return nearHullWater()&&shipSwimHull.blocksMove(x,W.y,z,px,pz);
    }
    if(blockedOnLand(x,z,px,pz))return true;
    if(hullExterior()&&!shoreJump&&!otherHullInFlight&&!zip?.riding&&!ladders?.climbing&&crewF?.active&&
       shoreCrewBlocks(world,walker.w,crewF.list,x,z,px,pz))return true;
    if(nearHullWater()&&animalBlocks(x,walker.w.y,z))return true;
    return nearHullWater()&&shipSwimHull.blocksMove(x,walker.w.y,z,px,pz);
  };
  walkWorld.shoreTraceActive=(W,dt)=>!!(dt>1/30&&dt<=.12&&currentBoarding(shoreJump?.D)&&onFoot&&
    W.body.air&&W.body.vy<=0&&W.jumps>shoreJump.seq&&shoreJump.plan.entered&&shoreJump.plan.railCleared);
  walkWorld.shoreAirContact=(W,dt,trace)=>{
    if(!shoreJump||!currentBoarding(shoreJump.D)||!onFoot||!W.body.air||W.jumps<=shoreJump.seq)return null;
    const J=shoreJump.plan,hit=shoreContactHit(W.x,W.z);
    if(hit){
      if(hit.stage!=='plank')J.entered=true;
      // A rising board already crossed this descending foot. Keep the
      // previous witnessed support until stepBody resolves the contact;
      // replacing the proof with the new higher point would reject the
      // exact same floor in the subsequent physics query.
      if(W.body.y>=hit.y-.06)J.lastSupport={...hit,x:W.x,z:W.z};
      return null;
    }
    const swept=trace&&shoreSweptLanding(shoreJump.D,W,J,shoreJump.pose,dt,trace);
    if(swept){
      const dry=world.deckAt(swept.x,swept.z);
      if(!(Number.isFinite(dry)&&dry>swept.support.y+.05)&&!world.blocked(swept.x,swept.z)){
        J.railCleared=true;J.lastSupport=swept.support;return swept;
      }
    }
    const bump=shoreAirDeflection(shoreJump.D,W,J,shoreJump.pose,dt);
    if(!bump||world.blocked(bump.x,bump.z))return null;
    if(!bump.support){J.lastSupport=null;J.railCleared=false;}else if(W.body.y>=bump.support.y-.06)J.lastSupport=bump.support;return bump;
  };
  walkWorld.diveBlocked=(x,y,z,cam=false)=>world.diveBlocked?.(x,y,z,cam)||
    (!cam&&hullExterior()&&animalBlocks(x,y,z))||
    (hullExterior()&&shipSwimHull.blocked(x,y,z,!cam));
  walkWorld.camClamp=(out,x,y,z)=>{
    const result=clampOutsideCamera(out,x,y,z);
    if(nearHullWater())shipSwimHull.clampCamera(out,x,y,z);
    return result;
  };
  function updateHullContact(){
    otherHullInFlight=false;
    const w=walker.w;
    const wet=nearHullWater();
    if(!wet&&(!(w.jumpQ||w.body.air||w.body.jumpBuffer>0)||!hullExterior()))return;
    const fleet=ctx.pvp();
    // The selected physical landing has its own swept rail/deck collider;
    // every other hull remains solid throughout the arc.
    if(!wet){
      const sweep=currentBoarding(shoreJump?.D)&&(w.jumpQ||w.jumps>shoreJump.seq);
      shipSwimHull.prepare(P(),fleet?.peers,w.x,w.z,fleet?.bots,sweep?shoreJump.D.mesh:null);
      otherHullInFlight=shipSwimHull.count>0;
      return;
    }
    shipSwimHull.prepare(P(),fleet?.peers,w.x,w.z,fleet?.bots);
    if(w.body.air)return; // A low jump still belongs to the airborne sweep.
    if(shipSwimHull.recover(w,(x,y,z)=>{
      const ground=world.groundAtHeight(x,z,y),water=world.waterAtHeight(x,z,y);
      if(!Number.isFinite(water)||!Number.isFinite(ground)||ground>y-.08||y>water+.2)return false;
      world.layer(y);try{return !world.blocked(x,z);}finally{world.layer(null);}
    }))walker.snapCam();
  }
  walkWorld.jumpHeight=()=>deckWalk?.dockJump?.jumpHeight??shoreJump?.plan.height??deckWalk?.surface.quarterJumpHeight?.();
  walkWorld.jumpPace=()=>deckWalk?.dockJump?.jumpPace??shoreJump?.plan.pace;
  walkWorld.adminJumpAllowed=()=>!deckWalk&&!shoreJump&&!shipHull?.inHull&&!houses?.inHouse&&!zip?.riding&&!ladders?.climbing&&!ADM.frozen;
  walkWorld.climb=(...args)=>!deckWalk&&!shoreJump&&!shipHull?.inHull&&!houses?.inHouse?world.climb?.(...args):null;
  walkWorld.shoreMotionAllowed=W=>!!(on&&onFoot&&!deckWalk&&!shoreJump&&!shipHull?.inHull&&!houses?.inHouse&&
    !ladders?.climbing&&!zip?.riding&&!anyModalOpen()&&!ADM.noclip&&!ADM.frozen&&canoe?.mode!=='canoe'&&
    (!moored||!shoreBoardReach(moored,W))&&game.state==='playing');
  walkWorld.vault=(...args)=>walkWorld.shoreMotionAllowed(walker.w)?world.vault?.(...args):null;
  walkWorld.lower=(...args)=>walkWorld.shoreMotionAllowed(walker.w)?world.lower?.(...args):null;
  walkWorld.mantle=(...args)=>!deckWalk&&!shoreJump&&!shipHull?.inHull&&!houses?.inHouse&&
    !ladders?.climbing&&!zip?.riding&&!anyModalOpen()&&!ADM.noclip&&!ADM.frozen?world.mantle?.(...args):null;
  let canDeepDive=()=>false;
  const walker=createWalker({camera,canvas,world:walkWorld,pirate,touch,low:LOW,canExplore:(x,z)=>!deckWalk&&canExplore(x,z),canDeepDive:(x,z)=>canDeepDive(x,z)});
  const shipRest=createRest({walker,pirate,getOrigin:()=>deckWalk?{x:0,y:0,z:0}:null,onChange:k=>{if(!k)delete walker.w.cabinRestPitch;}});
  import('../island/terrainEdit.js').then(m => m.initTerrainEdit({ scene, camera, canvas, footRoot: world.foot.root, walker, touch, authoredDeckAt: (x, z) => world.deckAt(...layout.footToHarbor(x, z)), harborToFoot: layout.harborToFoot,
    floorProbe: { root: world.root, stand: world.stand, ground: world.ground, water: world.water, deckAt: world.deckAt,
      blocked: (x,z) => world.blocked(x,z), swimDepth: layout.FM.FOOT_SWIM.depth }, toast: (t) => toast(t) })).then(te => { api.terrain = te; }).catch(e => console.warn('[terrain-edit]', e)); // [terrain-edit] everyone: saved deltas; owner: BUILD mode
  // [v102] your equipped pirate gear (js/pvp.js 'pfp-gear'): drawn by window.applyPirateGear (Timothy's gear meshes; a no-op until then)
  // [v105] setLocalGear (js/pirateGear.js) re-dresses the local pirate itself (loadPirate local: true)
  const stands=coliseumSpectators(layout);
  const fnet = createFootNet({ scene, low: LOW, world, docking, getCamera: () => camera, scopeTarget:()=>landScope?.peerTarget||null, crewSeats: stands.seatsFor, spectatorRoster: stands, followerStance:(...args)=>battle?.followerStance(...args), crewSafe:insideSafeZoneH, shoreAllowed:()=>game.worldCrewAshore!==false });
  let auraWallet='', auraWalletRead=-Infinity;
  const auraOwner=()=>confirmedCollectionOwner()||ownerAllSkins();
  const auraOptions=()=>auraPreference(auraWallet,{owner:auraOwner()});
  function auraWalletWritten(){auraWallet=walletSession()?.wallet||'';auraWalletRead=performance.now();}
  function auraActor(){
    const s=P();
    if(!s?.alive||s.sinking)return null;
    return onFoot||deckWalk||canoe?.mode==='canoe'||shipHull?.inHull?pirate.object:s.mesh?.userData.captainMesh;
  }
  const prestigeAura=createPrestigeAuraProof({read:readPlayerProgress,capture:captureInventoryOwner});
  const levelAura=sharedLevelAura({read:readPlayerProgress,capture:captureInventoryOwner,call:b=>invApi('level_aura_preference_v1',b)});
  const nftAura=createNftAura({low:LOW,scene,local:auraActor,peers:()=>fnet.peers,net:myId,
    wallet:()=>{if(performance.now()-auraWalletRead>=3000)auraWalletWritten();return auraWallet;},
    room:()=>ctx.pvp()?.harborInstance||'',enabled:()=>!ON_PORTAL,showSelf:()=>auraOptions().on,
    selfColor:()=>auraOptions().color,ownerPreview:localOwnerAura.visible,ownerPreviewColor:localOwnerAura.color,linkedOwnerPreview:localOwnerAura.available,prestigeSelf:prestigeAura.visible,levelSelf:levelAura.current,signedProof:auraProof,acceptProof:rememberSignedAura,verifySelf:()=>holderStatus(),call:invApi});
  addEventListener('pfp-xp-identity',()=>{auraWalletWritten();prestigeAura.invalidate();nftAura.recheck();});
  addEventListener('pfp-prestige-accepted',()=>prestigeAura.invalidate());

  addEventListener('pfp-wallet-rescan',()=>nftAura.recheck());
  const signs = createBerthSigns({ scene, berths: layout.berths, low: LOW }), peerNames = new Map();
  const berthNameForSign = b => berthOccupantRawName(b, docking, ctx.pvp()?.name, peerNames); // [berth-signs] peer id -> last synced name
  // [v335] BANKSY t1785u: the 3D street signs are removed (the 8 junction posts are gone)
  let crewStorage;try{crewStorage=globalThis.localStorage;}catch{}
  const shoreRoster=createShoreRoster({scope:()=>{const w=walletSession()?.wallet,a=accountInfo();return w?'wallet:'+w:a?.name?'account:'+a.name.toLowerCase():'device';},store:crewStorage,notice:toast});
  const crewF = warmQs.get('followers') === '0' ? null : createFollowers({ scene, world, walker, low: LOW, stageLocal: warmQs.get('footwarm') !== '1', shoreRoster, shoreAllowed:()=>game.worldCrewAshore!==false, lookSeedOf:i=>deckhandSeed(i,roster),onMovementNotice:reason=>toast(reason==='berth'?'CREW · BERTH NO LONGER AVAILABLE':'CREW · PATH BLOCKED · HOLDING HERE',1400),onActive:away=>setDeckCrewAway(P()?.mesh?.userData?.body,away),holdArt:()=>!!(helmFrames||pierBusy()), flagEscort:()=>ctf?.escort(), keepOut: (x, z, i) => battle?.keepOut?.(x, z, i), crewSafe:insideSafeZoneH, mirror:(obj,dt,suppress,fight=0,shore=null)=>battle?.followerStance(obj,shore&&suppress?0:fight||(suppress||battle.me.down?0:battle.zone),dt,null,!!fight&&!shore,shore) }); // [Emerly] the crew wait outside the SWORD PIT / MUSKET RANGE
  addEventListener('pfp-xp-identity',()=>crewF?.syncShoreIdentity?.());
  const zip = createZipline({ scene, world, layout, walker, pirate, crew: crewF, toast: (m, ms) => toast(m, ms), low: LOW }); // [Emerly zipline-v2] pirate grip + crew train
  const petF = new URLSearchParams(location.search).get('pets') === '0' ? null : createPetFollower({ scene, world, low: LOW, keepOut: (x, z, i) => battle?.keepOut?.(x, z, i) }); // [Raul items redo 2] ?pets=0 = the pet stays by your boots
  const pillyF = !PILLY_ENABLED || new URLSearchParams(location.search).get('pilly') === '0' ? null : createPilly({ scene, world, low: LOW }); let pillyS = null; // [Pilly] own slot: walks beside you WITH your parrot / pet
  let ladders = null; try { if (LADDERS_ON) ladders = createLadders({ world, layout, walker, pirate, crewF, petF, lagoon: { ...LAGOON_LADDER, dock: LAGOON_DOCK, y: lagoonDockY() } }); } catch (e) { console.warn('[dock-ladders]', e); } // [dock-ladders]
  const canoeExitHull=createShipSwimHull();
  function canoeSwimHullAt(x,z){
    const fleet=ctx.pvp();
    if(!fleet?.peers?.size&&!fleet?.bots?.size)return null;
    canoeExitHull.prepare(null,fleet.peers,x,z,fleet.bots);
    return canoeExitHull.count?canoeExitHull.blocked:null;
  }
  // Reuse the pool created for the walking and swimming crew.
  world.pierViews.push(waterFX(scene,LOW).entryViews);
  const canoe = createCanoe({ transferBusy:pierBusy, scene, layout, walker, pirate, crewF, petF, onBoard:()=>protectLanding(), getPlayer: () => ctx.getPlayer(), toast: (m, ms) => toast(m, ms), sfx: ctx.sfx, waveY: (x, z) => ctx.waveHeight?.(x, z, uTime?.value || 0) ?? 0, low: LOW, canvas, world, touch, swimHullAt:canoeSwimHullAt, gillyBusy:(x,z,r)=>{
    const now=performance.now();
    for(const p of fnet.peers.values())if(p.cn&&now-p.heard<6000&&Math.hypot(p.tx-x,p.tz-z)<r)return true;
    return false;
  } }); // [v314] + canvas look, world.blocked landings // [Emerly sail-around]
  const lighthouse = world.lighthouse; // walkable spiral, handled by World and Walker like a normal stair
  const buildingMarker = createPrivateBuildingMarker({parent:world.root,layout,ground:world.ground});
  const imap = createIslandMap({ world, layout, low: LOW || touch, islands, paperSheet: (bare) => treasure.map.sheet(bare) }); // [v153] PAPER minimap style = the MAPS parchment chart // [v106] the radar is the whole-island map in the harbor (at sea + on foot)
  // [v106] radar markers: main.js passes ship / AI / harbor mates / loot; we add you on foot + the on-foot pirates + the dig target
  let mapSt = {};
  function minimapState(st) {
    const W = walker.w, peers = [...(st.peers || [])];
    const C = canoe?.mode === 'canoe' ? canoe.state : null;
    for (const p of fnet.peers.values()) { // [v340] on-foot: squadmates green, other players black
      let squad = false; try { const pv = ctx.pvp?.(); squad = !!(pv?.isHbSquadPeer?.(p) || pv?.isHarborSquadMate?.(p) || pv?.isSquadMate?.(p.id)); } catch {}
      peers.push({ x: p.x, z: p.z, foot: true, squad, id: p.id, name: p.name, crate: !!p.pirate.object.userData.smugglerCarry }); // [v678] + name for the minimap nametag
    }
    const crew = onFoot && crewF?.active ? crewF.list.map(c => ({ x: c.x, z: c.z })) : []; // [minimap-themes] your crew on the radar
    const demo = typeof window !== 'undefined' && typeof window.PFP_MAP_DEMO === 'function' && onFoot ? window.PFP_MAP_DEMO({ x: W.x, z: W.z }) : null; // dev: icon shots (tools)
    if (demo) { peers.push(...(demo.peers || []).map(q => ({ ...q, squad: !!q.squad }))); crew.push(...(demo.crew || [])); }
    return { ...st, ctfBlips: ctf?.blips()||[], crateTarget: mm?.crateTarget?.() || null, peers, crew, ai: [...(st.ai || []), ...(demo?.ai || [])], me: onFoot ? { x: W.x, z: W.z, y: W.y, yaw: W.yaw, foot: true, crate: !!W.carryK, chartWalk: !W.ride && !W.body.swim } : C ? { x: C.cx, z: C.cz, yaw: C.cyaw, foot: false, chartWalk: false } : null, dig: treasure.target() || (typeof window !== 'undefined' && window.PFP_MAP_TARGET) || st.dig || null, mission: sideStory?.target() || story?.target() || null, contacts: story?.blips() || null, questStart: story?.questStart?.() || null, shards: idolShards?.mapList() || null }; // [story-missions] gold route + contact blips
  }
  const openIsleMap = () => { if (on && game.state === 'playing' && !treasure.isOpen) imap.open(() => minimapState(mapSt)); };
  const radarEl = document.getElementById('radar');
  radarEl?.addEventListener('pointerdown', (e) => { if (!on || !radarEl.classList.contains('isle-tap')) return; e.preventDefault(); e.stopPropagation(); openIsleMap(); });
  // [map-streets] GTA-style district · street tag under the corner radar (Harbor / Island only)
  let mapLocEl = document.getElementById('map-loc-hud');
  if (!mapLocEl) {
    mapLocEl = document.createElement('div'); mapLocEl.id = 'map-loc-hud'; mapLocEl.hidden = true;
    mapLocEl.innerHTML = '<div class="ml-dist"></div><div class="ml-street"></div>';
    (document.getElementById('hud-tr') || document.body).appendChild(mapLocEl);
  }
  let _locAcc = 0, _locSig = '';
  function updateMapLocHud() {
    const hide = !imap.isOpen || !(on && onFoot && game.state === 'playing') || document.documentElement.classList.contains('hud-hide') || game.mode === 'waves';
    if (hide) { if (!mapLocEl.hidden) mapLocEl.hidden = true; return; }
    _locAcc++; if (_locAcc % 4) return; // ~4 Hz when drawMinimap runs every frame at 60
    const W = walker.w; const [fx, fz] = layout.harborToFoot(W.x, W.z);
    const loc = locatePoint(fx, fz, { onFoot: true });
    const sig = loc.callout;
    if (sig === _locSig && !mapLocEl.hidden) return; _locSig = sig;
    mapLocEl.hidden = false;
    const d = mapLocEl.querySelector('.ml-dist'), s2 = mapLocEl.querySelector('.ml-street');
    if (d && d.textContent !== loc.district) d.textContent = loc.district;
    if (s2 && s2.textContent !== (loc.street || '')) s2.textContent = loc.street || '';
  }
  // [v145] calm() = the treasure-map reveal may play now (never mid-fight); getPos() = you on foot, else your ship (harbor coords)
  let inventory = null,foodUse=null; // [inventory] (made right after the treasure maps: it opens them)
  const digVisual = createDigVisual({ parent: world.root, pirate, ground: world.ground, low: LOW || touch,
    toolHand: () => carryHand(getLocalGear()) });
  const treasure = createTreasure({ onDigVisual: digVisual.start, inventory: () => inventory, world, layout, toast: (...a) => toast(...a), pvp: () => ctx.pvp(), isOn: () => on && inHarbor(), calm: () => calm(), sfx: ctx.sfx, low: LOW || touch,
    getPos: () => { if (onFoot) { const W = walker.w; return { x: W.x, z: W.z, yaw: W.yaw, foot: true }; } const s = P(); return s ? { x: s.x, z: s.z, yaw: s.yaw, foot: false } : null; } });
  try { inventory = createInventory({ food:()=>foodUse, captureOwner:captureInventoryOwner, manualDrop: () => lootBags, pvp: () => ctx.pvp(), toast: (...a) => toast(...a), treasure, nearbyPlayers: () => (on ? [...fnet.peers.values()].map(p => p.name).filter(Boolean) : []) }); /* [give-dropdown] your harbor copy's pirates first in the GIVE picker */ } catch (e) { console.warn('[inventory]', e); } // [inventory]
  let casinoUi = null; // [Timothy] THE GOLDEN DOUBLOON CASINO table UI (created on the first E at a table, openCasino below)
  let squadHall = null; try { squadHall = createSquadHall({ pvp: () => ctx.pvp(), toast: (...a) => toast(...a), nearby: () => (on ? [...fnet.peers.values()].map(p => p.name).filter(Boolean) : []) }); } catch (e) { console.warn('[squad-hall]', e); }
  // [v356 friends] BANKSY t1851u: ⚙ SETTINGS → 👥 FRIENDS (+ the ⚓ server picker's FRIENDS ONLINE, Squad Hall / King of the Hill "+ FRIEND")
  let friends = null;
  try {
    const pv = () => ctx.pvp?.();
    friends = createFriends({
      call: (a, b) => pv()?.inv?.call ? pv().inv.call(a, b) : Promise.resolve({ ok: false, why: 'offline' }),
      at: () => myAt(pv(), game),
      name: () => { try { return pv()?.name || ''; } catch { return ''; } },
      join: async (p) => { const r = await (pv()?.joinFriend?.(p) ?? { ok: false, why: 'set sail to the Harbor first' }); if (r?.ok) { try { pv()?.serverPicker?.close?.(); squadHall?.close?.(); if (!$('pause')?.classList.contains('hidden')) $('btn-resume')?.click(); } catch {} } return r; },
      online: async () => { const r = await pv()?.inv?.call?.('inv_online', { detail: true }); return r?.ok && Array.isArray(r.players) ? r.players : []; },
      toast: (...a) => toast(...a),
    });
    const fb = $('btn-friends'); if (fb) { fb.hidden = false; fb.onclick = (e) => { e.stopPropagation(); friends.open(undefined, e.currentTarget); }; }
    window.PFP_FRIENDS = Object.freeze({ open: (t) => friends.open(t), request: (n) => friends.request(n), relationOf: (n) => friends.relationOf(n), get me() { return friends.data.me; } });
    import('../petsPanel.js').then((m) => { // [pets R1] name / level / trade your pets (settings: 🐾 MY PETS)
      const pp = m.createPetsPanel({ call: (a, b) => pv()?.inv?.call ? pv().inv.call(a, b) : Promise.resolve({ ok: false, why: 'set sail to the Harbor first' }),
        equipped: () => getLocalGear()?.parrot || '', out: () => !!petF?.active, toast: (...a) => toast(...a),
        gold: (r) => { if (r?.gold != null) try { pv()?.serverGold?.(r.gold, { rev: r.rev ?? null, owner: !!r.owner }); } catch {} } });
      setInterval(() => pp.tick(1), 1000);
      if (PILLY_ENABLED) { pillyS = createPillyState({ call: (a, b) => pv()?.inv?.call ? pv().inv.call(a, b) : Promise.resolve({ ok: false, why: 'set sail to the Harbor first' }), follower: pillyF, toast: (...a) => toast(...a),
        out: () => on && onFoot && !shipHull?.inHull, gold: (r) => { if (r?.gold != null) try { pv()?.serverGold?.(r.gold, { rev: r.rev ?? null, owner: !!r.owner }); } catch {} } }); // [Pilly]
      window.PFP_PILLY = Object.freeze({ open: () => pillyS.open(), openStore: () => pillyS.open({ storeOnly: true }), close: () => pillyS.close(), refresh: () => pillyS.refresh(), get state() { return pillyS.state; } });
      installPillyInventory(window.PFP_PILLY);
      setInterval(() => pillyS.tick(1), 1000); { let tries = 0; const t = setInterval(() => { if (++tries > 30 || pillyS.state.avail === true) return clearInterval(t); if (pv()?.inv?.call) pillyS.refresh(); }, 4000); }
      }
      import('../parrotsPanel.js').then(m => {
        const pc = m.createParrotsPanel({ balance: () => pv()?.gold, flush: () => pv()?.flushNow?.(), call: (a, b) => pv()?.inv?.call?.(a, b),
          equipped: () => getLocalGear()?.parrot || '', out: () => on && onFoot && !shipHull?.inHull,
          equip: color => import('../islandShop.js').then(m => m.getShopProvider()?.equip?.('gear', 'parrot:' + color)),
          gold: r => { if (r.gold != null) pv()?.serverGold?.(r.gold, { rev: r.rev, owner: !!r.owner }); } });
        walkableParrotPanel=pc;
        window.PFP_PETS = Object.freeze({ open: () => shipHull?.inHull ? pc.open() : toast('Visit the PARROT CAGE inside your ship hull.', 2400), close: () => pc.close(), get isOpen() { return pc.isOpen; } });
        setInterval(() => pc.tick(1), 1000);
        const call0 = async (a, b) => { try { return await pv()?.inv?.call?.(a, b); } catch { return null; } };
        window.addEventListener('pfp-parrot-cage-sync', async () => { // hull cage wants your birds: client read only
          const r = await call0('parrot_list'); if (r?.ok) window.dispatchEvent(new CustomEvent('pfp-parrot-state', { detail: { parrots: r.parrots || [], equipped: r.equipped || null } }));
        });
        window.addEventListener('pfp-parrot-state', e => {
          window.__pfpParrotState = e.detail || null;
          const birds = e.detail?.parrots || [], selected = birds.find(p => p.id === e.detail?.equipped);
          const current = getLocalGear()?.parrot || '';
          if (current.startsWith('parrot_') && current !== (selected?.color || 'none')) import('../islandShop.js').then(m => m.getShopProvider()?.equip?.('gear', 'parrot:' + (selected?.color || 'none')));
          window.dispatchEvent(new CustomEvent('pfp-parrot', { detail: selected || null }));
        });
        window.addEventListener('pfp-parrot-equip', async e => {
          const r = await pv()?.inv?.call?.('parrot_equip', { id: e.detail });
          if (r?.ok) { await import('../islandShop.js').then(m => m.getShopProvider()?.equip?.('gear', 'parrot:' + r.color)); toast('🦜 PARROT EQUIPPED', 1800); window.dispatchEvent(new CustomEvent('pfp-parrot-equipped'));  }
          else toast(r?.why || r?.error || 'Could not equip parrot', 2200);
        });
      });
    }).catch((e) => console.warn('[pets]', e));
    import('../voiceChat.js').then((m) => { // [proxchat] BANKSY t3053u: proximity voice chat (mic button, configurable J, Settings PROXIMITY CHAT, map-page mutes)
      const vc = m.createVoiceChat({ pvp: () => ctx.pvp?.(), dock: () => api, toast: (...a) => toast(...a) });
      try { Object.defineProperty(globalThis, 'PFP_VOICE', { value: vc, configurable: true }); } catch {}
    }).catch((e) => console.warn('[proxchat]', e));
    import('../social.js').then((m) => { // [Friends R2] map player list (mute / add friend / squad) + squad voice chat
      const soc = m.createSocial({ pvp: () => ctx.pvp?.(), friends, toast: (...a) => toast(...a) });
      Object.defineProperty(globalThis, 'PFP_SOCIAL_NET', { value: Object.freeze({ onNet: soc.onNet, onSig: soc.onSig, isMuted: soc.isMuted,suspendVoiceForSpectator:()=>soc.voice.suspendForSpectator(), squadVoiceLinked: (id) => { try { return !!soc.voice.on && soc.voice._pcs.get(id)?.pc?.connectionState === 'connected'; } catch { return false; } } }), configurable: false }); // [proxchat] proximity audio yields to squad voice for a connected mate
    }).catch((e) => console.warn('[social]', e));
  } catch (e) { console.warn('[friends]', e); }
  let frPickerHooked = false;
  function hookFriendsPicker() { // the ⚓ server picker shows FRIENDS ONLINE with one-tap JOIN
    const sp = ctx.pvp?.()?.serverPicker; if (frPickerHooked || !friends || !sp?.setFriends) return; frPickerHooked = true;
    sp.setFriends({ rows: () => { const cur = myAt(ctx.pvp?.(), game); return friends.onlineFriends().map((f) => { const p = joinPlan(f, cur); return { n: f.n, label: whereLabel(f), ok: p.ok, kind: p.kind, why: p.why, here: !!p.here, full: !!p.full }; }); },
      join: (n) => friends.joinFriend(n), open: (trigger) => friends.open(undefined, trigger) });
  }
  setTimeout(() => { try { treasure.render?.(); } catch (e) { console.warn('[treasure]', e); } }, 0); // [minimap-fix] (deferred: the dock is still being built) the HUD button was first drawn before the inventory existed (read 'MAPS 0' until the next server poll)
  const pumpfun = createPumpfun({world, layout, camera, canvas, low: LOW});
  const plaza = createPlaza({ world, ctx: { harborToFoot: layout.harborToFoot, startWaves: () => { goAboard(true); ctx.openWaves(); }, openArena: () => openBoard() } });
  const battery = createBattery({ scene, world, layout, fx: ctx.fx, ocean, sfx: ctx.sfx, camera, toast: (m, ms) => toast(m, ms), myId: () => { const v = ctx.pvp?.()?.myId; return (typeof v === 'function' ? v() : v) ?? null; },
    roofProtected: (x,z) => zone.inside(x,z) || insideSafeZoneH(x,z),
    hitShip: (p, gun) => ctx.pvp?.()?.batteryStep?.(p, gun) || false, hitFoot: (p, by, impact) => ctx.pvp?.()?.shoreBattery?.(p, by, impact) || false }); // [v171] live shots: AI + other pirates' ships (pvp.batteryStep) // [Timothy] adds its 6 FIRE CANNON points to layout.interact // [lh-hit] toast on lighthouse strike
  let lootBags = null; // [backpack-pvp] filled after houses so inHouse can close over it
  const isleSafeHud = { _isleSafe: false, _isleSafeOut: 0, _isleSafeZone: null };
  let ctf = null;
  const isSquadMateDock = (id) => { try { const relation=ctf?.relation(id); return relation==null ? !!ctx.pvp?.()?.isSquadMate?.(id) : relation; } catch { return false; } };
  // Separate cosmetic skirmish strips: never overwrite the actual PVE shore
  // roster's health or persist a visual knockout. Allocate only on a hit.
  const crewHud=createCrewSkirmishHud({healthStrip,updateHp,tickCrewHp,releaseCrewHp});
  const crewSameTeam=(a,b)=>{
    const state=ctf?.state;if(state?.phase!=='live'||!state?.players)return false;
    const side=id=>id==='me'?state.side:state.players.find(q=>q.net===id&&q.ready!==false)?.side;
    const x=side(a),y=side(b);return !!x&&x===y;
  };
  const crewGroundBlocked=(x,z,px,pz)=>world.water?.(x,z)!=null||world.deckAt?.(x,z)!=null||
    !Number.isFinite(world.ground(x,z))||Math.abs(world.ground(x,z)-world.ground(px,pz))>.55||world.blocked(x,z,px,pz);
  // Use the same terrain collision and dry-ground constraints as shore AI,
  // and cannot cut through walls, slopes or protected boundaries to attack.
  const crewStrikeClear=(a,b,mode)=>{
    const span=Math.hypot(b.x-a.x,b.z-a.z);if(span<.01)return true;
    const ay=a.y??world.ground(a.x,a.z),by=b.y??world.ground(b.x,b.z);let px=a.x,pz=a.z;
    for(let d=.4;d<span;d+=.4){const t=d/span,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t;
      if(insideSafeZoneH(x,z)||crewGroundBlocked(x,z,px,pz)||mode==='gun'&&world.ground(x,z)>ay+(by-ay)*t+1)return false;px=x;pz=z;}
    return !crewGroundBlocked(b.x,b.z,px,pz);
  };
  const crewCaptain=id=>{
    if(id==='me')return onFoot&&!deckWalk&&!shipHull?.inHull&&!houses?.inHouse&&!walker.w.swim&&!walker.w.ride&&!walker.w.air&&!battle?.me?.down?walker.w:null;
    const q=fnet.peers.get(id);return q?.pirate?.object?.visible&&performance.now()-(q.heard??-Infinity)<4500&&!q.cn&&q.ladder==null&&!q.body?.swim&&!q.body?.air?q:null;
  };
  const crewFight = createCrewFight({ THREE, scene, sfx: ctx.sfx, ground: (x, z) => world.ground(x, z), rayTrees: world.rayTrees, inSafe: (x, z) => insideSafeZoneH(x, z),
    nativeStance:true,healthHud:crewHud,weaponReady:(c,mode)=>battle?.followerWeaponReady(c.p.object,mode)===true,muzzleOf:c=>battle?.followerMuzzle(c.p.object),sameTeam:crewSameTeam,walkBlocked:crewGroundBlocked,strikeClear:crewStrikeClear,
    isSquadMate: (id) => isSquadMateDock(id), flagEscort:(id)=>ctf?.escort(id==='me'?myId():id),
    ships: { test: (...a) => ctx.pvp?.()?.gunShipTest?.(...a) || null, hit: (...a) => ctx.pvp?.()?.gunShipHit?.(...a) || 0, aim: () => ctx.pvp?.()?.gunAimCyls?.() || [] }, // [v347] t1821u shoot ships from the island
    crewOf: (id) => (game.worldCrewAshore===false?[]:id === 'me' ? (onFoot && crewF?.active ? crewF.list.filter((c) => !c.deckTransfer && (!c.warmTransfer||c.p.object.visible) && !c.spectating && !c.shoreFight && (c.p.object.visible || c.fight)) : []) : (fnet.peers.get(id)?.crew?.list || []).filter(c=>!c.spectating)),
    captainOf: crewCaptain });
  function respawnOnShip() {
    const s=P(); if(!on||!inHarbor()||!s?.alive||s.sinking)return false;
    try { imap.close(); squadHall?.close?.(); houses?.closeStorage?.(); casinoUi?.close?.(); } catch {}
    const boat=canoe?.state;
    const away=['canoe','beached','afloat'].includes(canoe?.mode)&&Number.isFinite(boat?.ax)&&Number.isFinite(boat?.az);
    if(away)Object.assign(s,{x:boat.ax,z:boat.az,yaw:Number.isFinite(boat.ayaw)?boat.ayaw:s.yaw});
    canoe?.clearAll?.(s,controls);goAboard(true);queueQuartersWake(s);replenishOwnCrew(s.mesh);
    ctx.updateHud?.();return true;
  }
  let patrol = null, islandPirates = null, npcLoading = false;
  let raidHud=null;
  const practiceRaid=createThornPractice({world,layout,low:LOW||touch,notice:toast,
    actor:()=>{const w=walker.w;return {...w,alive:!!P()?.alive&&!battle?.me?.down&&onFoot&&!deckWalk&&w.active&&!w.swim&&!w.ride&&!w.air};},
    eligible:()=>harborOn()&&!ctf?.mine?.()&&!ADM.frozen&&!ADM.god&&!ADM.noclip,
    paint:status=>{
      if(status.state==='idle'){raidHud?.remove();raidHud=null;return;}
      if(!raidHud){raidHud=document.createElement('aside');raidHud.setAttribute('role','status');raidHud.style.cssText='position:fixed;top:15%;left:50%;transform:translateX(-50%);z-index:40;pointer-events:none;color:#ffe2a0;background:#101c27ed;border:1px solid #c99a48;border-radius:9px;padding:9px 16px;font:600 13px system-ui;text-align:center;max-width:90vw';document.body.append(raidHud);}
      raidHud.textContent=status.state==='waiting'?'LOCAL THORNWATCH PRACTICE · Travel to Thornwatch ('+status.distance+' m) · no rewards':status.state==='fighting'?'LOCAL PRACTICE · WAVE '+status.wave+'/3 · POWDER DOOR '+status.hp+'/300 HP · '+status.remaining+' PILLY LEFT':status.state==='won'?'PRACTICE WON · THORNWATCH HELD · NO REWARDS':status.state==='lost'?'PRACTICE LOST · POWDER DOOR BREACHED · NO REWARDS':status.state==='timeout'?'PRACTICE ENDED · TIME EXPIRED · NO REWARDS':'PRACTICE CANCELLED · APPROACH OR MODEL UNAVAILABLE';
    }});
  addEventListener('pfp-xp-identity',()=>practiceRaid.stop());
  // Dedicated authoritative battle owns the captain only after the actual
  // server-issued seat/actor/lease handshake. Default off: no new calls/models.
  let raidReturn=null,raidWeapon='strike',raidUi=null,rewardUi=null,raidRewards=null,raidRewardResultKnown=false;
  const raidCapable=()=>game.raidV1===true&&performance.now()<game.raidV1Until;
  const raidEligible=()=>!!(directObjectiveEligible()===true&&on&&inHarbor()&&ctx.pvp()?.where==='harbor'&&!ctx.pvp()?.spectating&&
    onFoot&&!deckWalk&&!shipHull?.inHull&&!houses?.inHouse&&!landScope&&P()?.alive&&!P()?.sinking&&
    walker.w.active&&!walker.w.swim&&!walker.w.ride&&!walker.w.air&&!walker.w.carryK&&!restPosed()&&
    !ctf?.mine?.()&&!ADM.frozen&&!ADM.god&&!ADM.noclip&&!ADM.invisible&&!battle?.me?.down);
  const raidNear=()=>{if(!raidEligible())return false;const [x,z]=layout.harborToFoot(walker.w.x,walker.w.z);return Math.hypot(x-LIVE_THORN.x,z-LIVE_THORN.z)<48;};
  const raidRewardEnabled=()=>{try{return game.raidRewardV1===true||raidRewardResultKnown||!!localStorage.getItem('pfp_thorn_reward_pending_v1');}catch{return game.raidRewardV1===true;}};
  raidRewards=createRaidRewards({call:invApi,scope:adminPreferenceScope,identity:captureInventoryOwner,enabled:raidRewardEnabled,eligible:directObjectiveEligible,flush:()=>ctx.pvp()?.flushNow?.(),gold:()=>game.gold,adopt:(r,b)=>ctx.pvp()?.adoptDirectObjective?.(r,b),refreshXP:()=>{},storage:localStorage,notify:m=>toast(m,4000),paint:s=>{if(!s.rows.length&&!rewardUi)return;(rewardUi ||=createRaidRewardHud({claim:r=>raidRewards.claim(r),inbox:()=>raidRewards.inbox(true)})).paint(s);}});
  const arrivalView=createRaidArrivalView({world,layout,camera,quality,low:LOW||touch,flagMap:ctx.pillyFlagMap,waveHeight:ctx.waveHeight,gameClock:()=>game.t,enabled:()=>raidCapable()&&on&&inHarbor()&&!document.hidden});
  const raidView=createRaidView({world,layout,low:LOW||touch,takeRaider:arrivalView.takeRaider,observerNear:()=>{
    if(!on||!inHarbor()||document.hidden||!raidCapable())return false;
    const [x,z]=layout.footToHarbor(LIVE_THORN.x,LIVE_THORN.z);
    return Math.hypot(camera.position.x-x,camera.position.z-z)<100;
  }});
  function selectRaidWeapon(kind){
    if(!sharedRaid?.active)return false;
    raidWeapon=kind==='shot'||kind==='strike'?kind:raidWeapon==='strike'?'shot':'strike';
    raidUi?.paint(sharedRaid.state());return true;
  }
  const fireRaid=()=>!anyModalOpen?.()&&sharedRaid.queueAttack(raidWeapon);
  sharedRaid=createSharedRaid({
    edge:invApi,direct:async(jwt,b,signal)=>{
      // Dedicated short-lived signed actor lease only. No service secret or
      // localStorage, no raw account credentials in this high-rate RPC.
      const response=await fetch(SUPABASE_URL+'/rest/v1/rpc/pvp_raid_input_v1',{
        method:'POST',headers:{'Content-Type':'application/json',apikey:SUPABASE_ANON_KEY,Authorization:'Bearer '+jwt},
        body:JSON.stringify({p_raid:b.raid,p_actor:b.actor,p_seq:b.seq,p_dx:b.dx,p_dz:b.dz,p_aim:b.aim,p_act:b.act}),signal});
      return response.ok?await response.json():{ok:false,status:response.status};
    },admission:()=>ctx.pvp()?.raidAdmission?.(),identity:captureInventoryOwner,capable:raidCapable,
    advertised:room=>game.raidEventRoom===room,preflight:()=>raidView.prepare(),
    eligible:raidEligible,near:raidNear,visible:()=>!document.hidden,
    readInput:()=>({dir:game.state==='playing'&&!anyModalOpen?.()?moveDir(walker.w):null,yaw:walker.w.camYaw}),
    paint:s=>{if(!s.snapshot&&!raidUi)return;(raidUi ||=createRaidHud({join:()=>sharedRaid.join(),leave:()=>sharedRaid.leave(),choose:selectRaidWeapon,attack:fireRaid,weapon:()=>raidWeapon,accountEligible:directObjectiveEligible})).paint(s);},
    onEnter:(state,id)=>{
      const a=state.actors.find(x=>x.id===id);if(!a)return;
      const W=walker.w;raidReturn={x:W.x,z:W.z,yaw:W.yaw};raidWeapon='strike';
      practiceRaid.stop();battle.raidStart();portableRod?.reset();shoreCombat.clear();crewFight.clear();
      crewF?.exit();petF?.exit();pillyF?.exit();patrol?.clear();story?.suspend();
      const [x,z]=layout.footToHarbor(...raidGridPoint(a.ix,a.iz));
      walker.enter(x,z,a.aim*Math.PI/4);
      document.documentElement.classList.add('pfp-shared-raid');setActs(null,null);
    },
    onExit:({reason})=>{
      raidView.clear();battle.raidEnd();document.documentElement.classList.remove('pfp-shared-raid');
      const returnPoint=raidReturn;raidReturn=null;
      if(returnPoint&&reason!=='Identity changed'&&on&&inHarbor()&&onFoot&&P()?.alive&&!P()?.sinking){walker.enter(returnPoint.x,returnPoint.z,returnPoint.yaw);crewF?.enter(paceShoreCrew);petF?.enter(walker.w);}
    },
    onSnapshot:(s,id)=>{arrivalView.accept(s);raidView.accept(s,id);if(s?.phase==='won'&&id){raidRewardResultKnown=true;void raidRewards.inbox(true);}}
  });
  addEventListener('pfp-xp-identity',()=>{sharedRaid.reset({why:'Identity changed'});raidRewardResultKnown=false;raidRewards.clear();});
  addEventListener('pagehide',()=>sharedRaid.reset());
  canvas?.addEventListener('pointerdown',e=>{if(sharedRaid?.active&&e.pointerType==='mouse'&&e.button===0&&!anyModalOpen()){fireRaid();e.preventDefault();e.stopImmediatePropagation();}},true);

  const npcEnabled = !/[?&]npcai=0(?:&|$)/.test(location.search);
  let mm = null;
  const shoreCombat=createShoreCrewCombat({world,followers:()=>crewF,player:()=>walker.w,
    weapon:()=>battle.zone,shot:(...coords)=>battle.patrolShotFx(...coords),
    safe:(x,z)=>insideSafeZoneH(x,z)||pointInPoly(...layout.harborToFoot(x,z)),canOrder:crewOrderAvailable,
    enabled:()=>game.worldCrewAshore!==false&&onFoot&&harborOn()&&!deckWalk&&!ctf?.mine?.()&&!battle.me.down&&!battle.me.guard&&!battle.me.arena&&
      !walker.w.swim&&!walker.w.ride&&!walker.w.air&&!walker.w.carryK&&!restPosed()&&!ADM.god&&!ADM.noclip&&!ADM.frozen&&
      graceLeft(isleSafeHud,game.t,SAFE_GRACE_S)<=0,
    targets:()=>[...(populationEnabled('land')?(patrol?.crewTargets?.()||[]):[]),...(populationEnabled('residents')?(islandPirates?.fights?.crewTargets?.()||[]):[])]});

  const battle = createBattle({ scene, world, layout, walker, fnet, practiceRaid:()=>practiceRaid, sharedRaidAction:fireRaid, sharedRaidWeapon:selectRaidWeapon, sfx: ctx.sfx, camera, canvas, touch, myId, low: LOW, patrol: () => populationEnabled('land') ? patrol : null, residents: () => populationEnabled('residents') ? islandPirates?.fights : null, prizeFightActive: () => mm?.prizeFightActive?.(),
    lootBags: { dropHaul: (...a) => lootBags?.dropHaul?.(...a) },
    inHouse: () => !!houses?.inHouse,
    posed: () => restPosed(), // [bed-desk] lying in a bunk / seated at a desk: holstered, no attacks
    inventory: () => inventory, crewFight,
    kd: (side, key, meta) => { try { return ctx.pvp?.()?.groundKd?.(side, key, meta); } catch { return false; } },
    isSquadMate: (id) => isSquadMateDock(id),
    respawnOnShip: () => respawnOnShip(),
    captureFlag: () => ctf, swimSwordAllowed, sharkInReach, slashShark,
  }); // [Timothy] + [backpack-pvp] + [v328] Harbor squad FF off + ship respawn
  // All equipment/air decisions come from pvp/scuba_state and scuba_tick.
  // Only the server-confirmed owner branch sends the equipped piece profile.
  // Eating is an ordinary backpack action, not a currency or reward grant.
  foodUse=createFoodUse({
    capture:()=>{
      const sameOwner=captureInventoryOwner(),pv=ctx.pvp(),life=battle.me.life,epoch=battle.foodEpoch,room=pv?.harborInstance;
      const sameLife=()=>sameOwner()&&ctx.pvp()===pv&&pv?.harborInstance===room&&on&&inHarbor()&&game.state==='playing'&&
        battle.me.life===life&&battle.foodEpoch===epoch&&battle.me.hp>0&&!battle.me.down;
      const ordinary=()=>sameLife()&&!sharedRaid?.active&&!practiceRaid.active&&!ctf?.mine?.()&&!battle.me.arena&&!mm?.prizeFightActive?.()&&!ADM.god&&!ADM.frozen&&!ADM.noclip;
      const grounded=()=>onFoot&&walker.w.active&&!deckWalk&&!shipHull?.inHull&&canoe?.mode!=='canoe'&&!walker.w.air&&!walker.w.body?.air&&!walker.w.swim&&!walker.w.body?.swim&&!walker.freeSwim.active&&!walker.w.ride;
      const canEat=key=>ordinary()&&grounded()&&(rumArmor(key)?battle.rumAllowed()&&armorOf(battle.me)<ARMOR_MAX:battle.me.hp<battle.hpState().maxHp);
      // Presentation only: status reflects the exact local guard above; it
      // never enables a use independently of canEat or the server receipt.
      const preview=key=>consumableStatus(key,{same:sameLife(),ordinary:ordinary(),grounded:grounded(),rumAllowed:battle.rumAllowed(),hp:battle.me.hp,maxHp:battle.hpState().maxHp,armor:armorOf(battle.me)});
      return {same:sameLife,canEat,preview,apply:(amount,key)=>{
        if(!ordinary()||(rumArmor(key)&&!battle.rumAllowed()))return 0;
        const gained=rumArmor(key)?drinkRum(battle.me,amount):healFood(battle.me,battle.hpState().maxHp,amount);
        if(gained){ctx.sfx?.heal?.();ctx.updateHud?.();}
        return gained;
      }};
    },call:body=>ctx.pvp()?.foodEat?.(body)
  });
  const scuba=createScubaOxygen({
    call:(action,body)=>invApi(action,{...body,...(confirmedCollectionOwner()?{profile:{gear:{scuba:confirmedScuba()?'scuba_kit':'none'}}}:{})}),
    applyDamage:(n)=>battle.takeDrowningHit(n),
    onChange:(state)=>{pirate.object.userData.scubaEntitled=state?.entitled===true;}
  });
  addEventListener('pfp-xp-identity',()=>scuba.invalidate());
  const scubaSnapshot=()=>scuba.status==='ready'?scuba.state:null;
  // Independently sample the authoring water kind; avoid stale shared WATER_KIND
  // after layered water/ground probes. freeSwim calls this only over >22m water.
  const depthWaterKind={};
  canDeepDive=(x,z)=>{
    if(!on||!onFoot||!inHarbor()||deckWalk||!confirmedScubaOwned()||!confirmedScuba()||scubaSnapshot()?.entitled!==true)return false;
    depthWaterKind.k=null;
    const [fx,fz]=layout.harborToFoot(x,z),water=layout.FM.waterAt(fx,fz,depthWaterKind);
    return Number.isFinite(water)&&depthWaterKind.k==='sea';
  };
  const deepTreasure=createDeepTreasure({
    sample:()=>{const w=walker.w;return {w,site:world.deepTreasure?.(w),water:world.waterAtHeight(w.x,w.z,w.y),oxygen:scubaSnapshot(),evidence:scuba.diveEvidence,instance:ctx.pvp()?.harborInstance,
      active:on&&onFoot&&inHarbor()&&walker.freeSwim.active&&game.state==='playing'&&!battle?.me?.down&&!ADM.frozen&&!ADM.noclip&&!anyModalOpen?.()};},
    call:(action,body)=>invApi(action,{...body,...(confirmedCollectionOwner()?{profile:{gear:{scuba:confirmedScuba()?'scuba_kit':'none'}}}:{})}),
    notify:(message)=>toast(message,2200),
    refresh:async(r)=>{mm?.api?.takeGoods?.(r);await mm?.api?.refresh?.();await inventory?.refresh?.();}
  });
  world.setDiveRecovered?.(deepTreasure.unavailable);
  addEventListener('pfp-xp-identity',()=>deepTreasure.reset());
  const autoScuba=createAutoScuba({equip:async()=>{const m=await import('../islandShop.js'); if(confirmedScubaOwned()&&!confirmedScuba()) await m.getShopProvider()?.equip?.('gear','scuba:scuba_kit');}});
  let scubaLook=false, equipmentShopChecked=false;
  const scubaLookGrace=createScubaOutfitGrace();
  function syncScubaLook(){
    const W=walker.w, eligible=on&&inHarbor(),owned=confirmedScubaOwned(),equipped=confirmedScuba();
    const indoor=!!shipHull?.inHull||!!houses?.inHouse;
    const aboard=!!deckWalk||canoe?.mode==='canoe';
    const rope=!!(deckWalk&&W.ride?.exteriorRope&&!indoor);
    const pt=rope?liveShipPoint(deckWalk,W.x,W.y,W.z):null;
    const water=pt?world.waterAtHeight(pt.x,pt.z,pt.y):null;
    const wet=exteriorRopeWet(W.ride,pt?.y,water)||scubaOutfitWanted({
      eligible,onFoot,owned,equipped,free:walker.freeSwim.active,salvage:!!mm?.diveActions?.(),
      swim:W.swim||W.body?.swim,swimHop:W.body?.air&&W.body?.hop,wade:W.wade||0,aboard,indoor
    });
    scubaLook=scubaLookGrace.step({eligible,owned,equipped,wet});
    pirate.setScubaOutfit(scubaLook);crewF?.setScubaOutfit(game.worldCrewAshore!==false&&scubaLook);
  }
  addEventListener('pfp-xp-identity',()=>{autoScuba.reset();scubaLookGrace.reset();equipmentShopChecked=false;scubaLook=false;pirate.setScubaOutfit(false);crewF?.setScubaOutfit(false);});
  let priorKit=null;
  function sampleScuba(){
    const eligible=on&&inHarbor(),W=walker.w,free=eligible&&onFoot&&walker.freeSwim.active,
      salvage=eligible&&onFoot&&!free&&!!mm?.diveActions?.();
    const canEquip=eligible&&game.state==='playing'&&!anyModalOpen?.()&&!battle.me.down;
    // Confirm both utility ownerships once on entry, even if the player heads
    // directly for the water instead of visiting the dock or opening a shop.
    if(canEquip&&!equipmentShopChecked){
      equipmentShopChecked=true;
      if(!confirmedCollection())import('../islandShop.js').then(m=>m.getShopProvider()?.load?.()).catch(()=>{});
    }
    autoScuba.step({eligible:canEquip,owned:confirmedScubaOwned(),equipped:confirmedScuba()});
    syncScubaLook();
    const water=free||salvage?world.waterAtHeight(W.x,W.z,W.y):null;
    const sample=scubaExposure({eligible,onFoot,free,salvage,water,y:W.y,
      menu:game.state!=='playing',canoe:canoe?.mode==='canoe'});
    if(eligible&&!sample.submerged){
      const kit=confirmedScuba();
      if(priorKit!==null&&priorKit!==kit)scuba.refreshSurface();
      priorKit=kit;
    }
    if(sample.submerged&&sample.mode==='free_swim'&&!battle.me.down&&!ADM.frozen&&!ADM.noclip) sample.telemetry=diveTelemetry(W,water,ctx.pvp()?.harborInstance);
    scuba.step(sample);
  }
  // Hidden tabs throttle animation frames. One guarded heartbeat keeps an
  // actual dive continuous; the controller is silent at full surface air.
  setInterval(sampleScuba,1000);
  const harborOn = () => on && inHarbor() && game.state === 'playing' && !shipHull?.inHull && !houses?.inHouse;
  const patrolRewards=createPatrolRewards({
    captureOwner:captureInventoryOwner,
    onChart:()=>treasure.soon(250),
    call:(a,b)=>ctx.pvp()?.inv?.call?.(a,b),
    refreshPresence:()=>getPulse()?.kick(),
    netId:()=>{const p=ctx.pvp?.();return typeof p?.myId==='function'?p.myId():p?.myId;},
    credit:r=>{if(!r.owner&&Number.isFinite(+r.rev)&&+r.rev<(shopCache().rev??0))return;ctx.pvp()?.serverGold?.(+r.gold,{rev:r.rev??null,owner:!!r.owner});ctx.sfx?.coin?.();},
    notify:toast,
  });
  ctf=createRookCTF({world,layout,low:LOW,selfId:myId,
    scope:()=>ctx.pvp()?.ctfScope||null,
    call:(a,b)=>{const p=ctx.pvp(),seat=p?.ctfSeat;return seat?p.inv?.call?.(a,{...b,seat})||Promise.resolve({ok:false,error:'offline'}):Promise.resolve({ok:false,error:'waiting for Harbor seat'});},
    refreshPresence:()=>getPulse()?.kick?.(),
    position:()=>{
      const w=walker.w,foot=on&&onFoot&&w.active&&!deckWalk&&!shipHull?.inHull&&!houses?.inHouse;
      if(!foot)return null;
      const ground=!w.swim&&w.wade<.15&&!walker.freeSwim.active&&!w.ride&&!zip?.riding&&!ladders?.climbing&&!w.carryK&&!ADM.noclip&&!ADM.god&&!ADM.frozen;
      return{x:w.x,y:w.y,z:w.z,yaw:w.yaw,ground,air:w.air,groundY:w.air?()=>{world.layer?.(w.y);try{return world.ground(w.x,w.z);}finally{world.layer?.(null);}}:null,alive:!battle.me.down&&!!P()?.alive};
    },
    peerPosition:id=>{const p=fnet.peers.get(id),o=p?.pirate?.object;if(!o?.visible)return null;return{x:o.position.x,y:o.position.y,z:o.position.z,yaw:o.rotation.y,ground:true};},
    respawnAt:(p,yaw)=>{walker.enter(p.x,p.z,yaw);crewF?.enter(paceShoreCrew);petF?.enter(walker.w);},
    toast:(m,ms)=>toast(m,ms),gold:r=>{try{ctx.pvp()?.serverGold?.(r.gold,{rev:r.rev??null,owner:!!r.owner});ctx.sfx?.coin?.();}catch{}}});
  // The ordinary garrison should still be visible during a protected visit.
  // Separate streaming position from combat eligibility; no owner god/frozen,
  // downed, respawn guard or grace state can attack, fight crew or earn Booty.
  const patrolStreamActor=()=>{
    const w=walker.w;
    if(!harborOn()||!onFoot||!w.active||w.swim||zip?.riding||ladders?.climbing)return null;
    return {x:w.x,y:w.y,z:w.z,alive:true,onPillyIsland:!!layout.FM.onPillyIsland?.(...layout.harborToFoot(w.x,w.z))};
  };
  // Invulnerable owner can observe the stronghold's actual attack behavior.
  // No godmode damage, crew targeting or paid hit eligibility.
  const patrolGodView=()=>{
    const p=patrolStreamActor();
    if(!p?.onPillyIsland||!ADM.god||ADM.frozen||ADM.noclip||battle.me.down>0||battle.me.guard>0||
       graceLeft(isleSafeHud,game.t,SAFE_GRACE_S)>0)return null;
    return {...p,godView:true};
  };
  patrol = createPillyPatrol({ world, layout, low: LOW || touch, say: toast, reward:patrolRewards,
    strongholdEnabled:strongholdPopulationEnabled, streamActor:patrolStreamActor, godView:patrolGodView,
    actor: () => {
      const p=patrolStreamActor();
      if (!p || battle.me.down > 0 || battle.me.guard > 0 || ADM.god || ADM.frozen ||
          graceLeft(isleSafeHud,game.t,SAFE_GRACE_S)>0) return null;
      return p;
    },
    hurt: (n, muzzle) => battle.takePatrolHit(n, undefined, muzzle),
    crewDefender:(e,p,allow)=>shoreCombat.defender(e,p,allow),crewHurt:(c,n)=>shoreCombat.hurt(c,n),
    shot: (...coords) => battle.patrolShotFx(...coords),
  });
  let idolShards = null; try { idolShards = createIdolShards({ scene, world, layout, toast: (m, ms) => toast(m, ms), low: LOW, isOn: harborOn, onFoot: () => onFoot }); } catch (e) { console.warn('[shards]', e); } // [story-missions] not part of the story flag
  let sideStory = null; try { sideStory = createStory({ campaign:false, scene, camera, world, layout, walker, pirate, battle, treasure, inventory: () => inventory, isWinter: () => !!game.snow, shards: () => idolShards, pvp: () => ctx.pvp(), toast: (m, ms) => toast(m, ms), sfx: ctx.sfx, low: LOW, now: () => game.t, ship: () => ctx.getPlayer?.(), isOn: () => on && inHarbor() && game.state === 'playing' && !shipHull?.inHull && !houses?.inHouse, onFoot: () => onFoot }); } catch (e) { console.warn('[story]', e); } // Golden Idol / side work only. Campaign cannot start here.
  // Cut over old First Voyage players to the new Chapter 1. The old journal
  // and player economy are untouched for rollback; existing new-story progress is retained.
  let story=null,storyLoad=null,nextStoryLoad=0,storyMode='fifth',storyModeScope='',storyWanted='fifth',storyModeCheck=0;
  const storyScope=()=>{const w=walletSession()?.wallet,a=accountInfo();return w?'wallet:'+w:a?.name?'account:'+a.name.toLowerCase():'device';};
  const storyModeKey=()=> 'pfp.chapter.display.v2.'+storyScope();
  function selectedChapter(){
    const now=performance.now();if(now<storyModeCheck)return storyWanted;storyModeCheck=now+500;
    const key=storyModeKey();if(key!==storyModeScope){storyModeScope=key;storyWanted='fifth';}
    return storyWanted;
  }
  function switchChapter(mode){
    if(mode!=='fifth'||storyLoad)return;
    try{storyModeScope=storyModeKey();localStorage.setItem(storyModeScope,mode);storyWanted=mode;}catch{toast('Could not save the story selection on this device.');return;}
    story?.dispose();story=null;nextStoryLoad=0;
  }
  function chapterTick(dt){
    const want=selectedChapter();
    if(story&&want!==storyMode){story.dispose();story=null;nextStoryLoad=0;}
    if(!story&&!storyLoad&&harborOn()&&!hidden()&&performance.now()>=nextStoryLoad){
      storyMode=want;
      storyLoad=(want==='fifth'?import('./fifthLight.js'):import('./firstVoyage.js')).then(({installVoyage})=>{
        const live=()=>harborOn()&&!hidden()&&!ctf?.mine?.()&&!!P()?.alive;
        story=installVoyage({world,layout,walker,battle,camera,toast,live,
          watchState:()=>({w:walker.w,foot:onFoot&&!deckWalk,free:walker.freeSwim.active,me:battle.me,ship:P(),
            docked:docking.mode==='docked'&&!!docking.berth,protectedShip:!!P()&&(atEastMooring(P())||zone.inside(P().x,P().z)),
            quiet:insideSafeZoneH(walker.w.x,walker.w.z)&&game.t-combatT>6,
            offLimits:!!(ctf?.mine?.()||ladders?.climbing||zip?.riding||restPosed()||walker.w.body?.swim||walker.w.wade>.15||
              ADM.noclip||ADM.frozen||mm?.voyageBusy?.()||canoe?.mode==='canoe'||tavern?.modal||casinoUi?.isOpen||squadHall?.isOpen||squadHall?.noteOpen)}),
          anchors:{scene,low:LOW},foot:()=>onFoot&&!deckWalk&&!shipHull?.inHull&&!houses?.inHouse,hero:P,starterShirt:(item,op)=>ctx.pvp()?.starterShirt?.(item,op),shirtFit:()=>getLocalGear()?.body,
          crate:()=>mm?.crateTarget?.(),activity:()=>mm?.voyageActivity?.()||{},mooredBerth:()=>docking.mode==='docked'?docking.berth:null,bellSound:ctx.sfx?.voyageBell,
          scope:storyScope,switchChapter,ownerProof:captureInventoryOwner,
          hull:()=>getRunLevels().hull,
          ruinsReady:()=>jungleRun.canOpen(game.t),
          atSea:()=>!!(docking.mode==='sea'&&!onFoot&&!shipHull?.inHull&&canoe?.mode!=='canoe'&&P()?.alive&&!P()?.sinking&&!ADM.noclip&&!ADM.frozen),
          toll:reply=>ctx.sfx?.mercyBell?.(reply),
          bearing:()=>{const optic=world.footInteract.find(q=>q.id==='fort_spyglass');if(!optic||deckScopeXR())return;const blue=TOWERS.find(t=>t.side==='blue');if(blue)useLandScope({...optic,scopeYaw:Math.atan2(blue.x+890-optic.x,blue.z+150-optic.z),scopePitch:.019,scopeTarget:blue.id});},
          atStand:()=>!!nearbyPaintStand(docking.berth),
          blocked:()=>anyModalOpen()||sideStory?.cardOpen||imap.isOpen||treasure.isOpen||islandPirates?.open||battle.me.down>0||
            document.documentElement.classList.contains('hud-hide')||document.documentElement.classList.contains('mg-on')});
      }).catch(e=>{nextStoryLoad=performance.now()+15000;console.warn('[first voyage] unavailable',e);})
        .finally(()=>{storyLoad=null;});
    }
    try{story?.tick(dt);}catch(e){story?.dispose();story=null;nextStoryLoad=performance.now()+15000;console.warn('[first voyage] detached',e);}
  }
  // Load the roaming pirates only after entering the on-foot world.
  function tickPiratesOnFoot(dt){
    const active=onFoot && harborOn() && !deckWalk && !hidden() && populationEnabled('residents');
    if(islandPirates){islandPirates.tick(dt,active);return;}
    if(!active||!npcEnabled||npcLoading)return;
    npcLoading=true;
    import('../npc/islandPirates.js').then(({createIslandPirates})=>{
      islandPirates=createIslandPirates({
        world,layout,low:LOW||touch,
        scope:()=>walletSession()?.wallet||accountInfo()?.name||'device',
        weather:()=>({storm:game.storm>.58,snow:!!game.snow}),
        actor:()=>{
          const w=walker.w;
          if(!harborOn()||!onFoot||deckWalk||!w.active||battle.me.down||!P()?.alive)return null;
          return {x:w.x,y:w.y,z:w.z,alive:true,
            protected:w.swim||w.ride||w.carryK||walker.freeSwim.active||ladders?.climbing||zip?.riding||
              ADM.god||ADM.frozen||ADM.noclip||battle.me.guard>0||
              graceLeft(isleSafeHud,game.t,SAFE_GRACE_S)>0};
        },
        hurt:(n,a)=>battle.takePatrolHit(n,a.def.name.toUpperCase()),say:toast,
        crewDefender:(e,p,allow)=>shoreCombat.defender(e,p,allow),crewHurt:(c,n)=>shoreCombat.hurt(c,n)
      });
      addEventListener('pfp-xp-identity',()=>islandPirates.reset());
    }).catch(err=>console.warn('[island pirates]',err));
  }
  const sets = colliderSets(layout.shipCircles);
  const NO_TARGET = { x: 0, z: 0, alive: false, yaw: 0, speed: 0 };

  // ---------- UI ----------
  const style = document.createElement('style'); style.textContent = CSS; document.head.appendChild(style);
  if (touch) document.documentElement.classList.add('dk-touch');
  const el = (tag, id, html = '') => { const e = document.createElement(tag); e.id = id; e.innerHTML = html; document.body.appendChild(e); return e; };
  const safeTag = el('div', 'dk-safe', '⚓ SAFE HARBOR'), isleSafeTag = el('div', 'dk-islesafe', '🛡️ SAFE ZONE'), acts = el('div', 'dk-acts'), fade = el('div', 'dk-fade'), toastEl = mountGameNotice(el('div', 'dk-toast'));
  const freeDepth=el('div','dk-free-depth');
  freeDepth.hidden=true;
  function showFreeSwim(show,depth=0) {
    if (freeDepth.hidden===show) freeDepth.hidden=!show;
    if (!show) return;
    const state=scubaSnapshot(); const air=state?(state.drowning?tr('OUT OF AIR · SURFACE'):((state.entitled?'SCUBA · ':'')+'O₂ '+Math.ceil(state.airLeft)+'s / '+state.maxAir+'s')):scuba.status==='unavailable'?'O₂ · RECONNECTING':'O₂ · SYNCING';
    const title='UNDERWATER · '+Math.max(0,depth-1.1).toFixed(1)+' m · '+air;
    freeDepth.classList.toggle('drowning',!!state?.drowning);
    if (freeDepth.textContent!==title) freeDepth.textContent=title;
  }
  const joy = el('div', 'dk-joy', '<i></i>'), jumpB = el('button', 'dk-jump', 'JUMP'), boardX = el('button', 'dk-board-x', '✕ BACK');
  const buttons = Array.from({length:4}, () => document.createElement('button')); acts.append(...buttons);
  let actA = null, actB = null, actC = null, actD = null, uiSig = '';
  let leaveFirstDockHelm = null;
  const firstDockHelm = () => !!(on && docking.mode === 'docked' && !deckWalk &&
    !onFoot && canoe?.mode !== 'canoe' && !shipHull?.inHull);
  // Same physical helm exit in both perspectives. First person additionally releases pointer lock.
  const exitDockHelm = () => leaveFirstDockHelm ? leaveFirstDockHelm() : startDeckWalk(false,true);
  function portableContext(){
    if(!on||game.state!=='playing'||anyModalOpen?.()||houses?.inHouse||shipHull?.inHull||ladders?.climbing||zip?.riding||restPosed()||battle?.me?.down>0||battle?.arena)return null;
    const W=walker.w,s=P();if(!s?.alive||s.sinking||walker.freeSwim.active)return null;
    let me=null;
    if(canoe?.mode==='canoe'){
      const q=canoe.state,y=world.water(q.cx,q.cz)??world.canoeHydro?.(q.cx,q.cz);if(!Number.isFinite(y))return null;
      me={x:q.cx,z:q.cz,y:y+.45,yaw:q.cyaw+Math.PI/2,speed:q.cspd,platform:'canoe'};
    }else if(deckWalk){
      if(deckWalk.scope||W.air||W.ride||W.swim||!isExposedFishingDeck(deckWalk,W))return null;
      me={x:W.x,z:W.z,y:W.y,yaw:W.camYaw,speed:W.speed||0,platform:'ship_deck'};
    }else if(onFoot){
      if(W.air||W.ride||W.swim||W.carryK)return null;
      const gillPier=Math.abs(W.y-lagoonDockY())<.65&&gillyCastingPierContains(...layout.harborToFoot(W.x,W.z),LAGOON_DOCK);
      me={x:W.x,z:W.z,y:W.y,yaw:W.camYaw,speed:W.speed||0,platform:gillPier||world.deckAt(W.x,W.z)!==null?'dock':'shore'};
    }else if(s.anchor&&docking.mode==='sea'){
      const y=world.water(s.x,s.z);if(!Number.isFinite(y))return null;
      me={x:s.x,z:s.z,y:y+3,yaw:s.yaw+Math.PI/2,speed:s.speed||0,platform:'ship_deck'};
    }
    if(!me)return null;
    me.armed=!!battle?.stance;
    return {me,water:world.water,ground:world.ground,blocked:world.blocked,toFoot:(x,z)=>layout.harborToFoot(x,z),zone:(x,z,y)=>layout.FM.WATER_KIND.k||(Math.abs(y)<2.5?'sea':null)};
  }
  let portableRod=null, fishingVisual=null, fishingHud=null, fishingFrame=null;
  const portableMark=createPortableCastMarker(scene,THREE),castPointInView=p=>portableMark.inView(p,camera);
  function clearPortableVisual(){portableMark.update(null);if(fishingVisual?.rigV8)fishingVisual.rigV8.rod=null;fishingFrame=null;if(fishingVisual)fishingVisual.group.visible=false;fishingHud?.clear();}
  function showPortableVisual(me,p){
    portableMark.update(null);
    if(!fishingVisual){
      const group=new THREE.Group();group.name='portable-fishing';scene.add(group);
      const bob=new THREE.Mesh(new THREE.SphereGeometry(.12,8,6),new THREE.MeshBasicMaterial({color:0xf34a37}));group.add(bob);
      const rod=new THREE.Mesh(new THREE.CylinderGeometry(.021,.041,1,7),new THREE.MeshStandardMaterial({color:0x88613a,roughness:.8}));group.add(rod);
      const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(),new THREE.Vector3()]),new THREE.LineBasicMaterial({color:0xece3be,transparent:true,opacity:.8}));group.add(line);
      fishingVisual={group,bob,rod,line};
    }
    const {group,bob,rod,line}=fishingVisual,dx=p.x-me.x,dz=p.z-me.z,h=Math.hypot(dx,dz);
    const start=new THREE.Vector3(me.x+dx/h*.35,me.y+1.05,me.z+dz/h*.35),end=new THREE.Vector3(me.x+dx/h*1.75,me.y+2.15,me.z+dz/h*1.75);
    rod.position.copy(start).lerp(end,.5);rod.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),end.clone().sub(start).normalize());rod.scale.y=start.distanceTo(end);
    fishingVisual.tip=end.clone();fishingVisual.target=new THREE.Vector3(p.x,p.y,p.z);fishingVisual.castFrom=start.clone();fishingVisual.castAt=performance.now();fishingVisual.plopped=false;
    bob.position.set(p.x,p.y+.12,p.z);
    const a=line.geometry.attributes.position;a.setXYZ(0,end.x,end.y,end.z);a.setXYZ(1,p.x,p.y+.12,p.z);a.needsUpdate=true;line.geometry.computeBoundingSphere();group.visible=true;
  }
  function updatePortableVisual(s){
    const v=fishingVisual;if(!v?.group.visible)return;
    const motion=(onFoot||deckWalk||canoe?.mode==='canoe')?pirate?.viewLook?.v4?.motionV8:null;
    const rigV8=motion?.toolsAllowed()?motion:null;
    if(v.rigV8&&v.rigV8!==rigV8)v.rigV8.rod=null;
    v.rigV8=rigV8;
    if(rigV8){rigV8.rod=v;v.castTime=(performance.now()-v.castAt)/1000;v.fighting=s.phase==='fight'}
    const p=v.target,tip=v.tip,b=v.bob,q=Math.min(1,(performance.now()-v.castAt)/500);
    const y=world.water(p.x,p.z)??p.y;
    b.position.set(v.castFrom.x+(p.x-v.castFrom.x)*q,v.castFrom.y+(y-v.castFrom.y)*q+Math.sin(q*Math.PI)*2.1,p.z*q+v.castFrom.z*(1-q));
    if(q===1&&!v.plopped){v.plopped=true;portableSignal('plop');}
    if(q===1)b.position.y=y+(s.phase==='bite'?-.22-.10*Math.sin(s.age*25):s.phase==='fight'?-.07+.14*Math.sin(s.age*12):.12+.05*Math.sin(s.age*3));
    const a=v.line.geometry.attributes.position;a.setXYZ(0,tip.x,tip.y,tip.z);a.setXYZ(1,b.position.x,b.position.y,b.position.z);a.needsUpdate=true;v.line.geometry.computeBoundingSphere();
  }
  const portableHud=()=>fishingHud ||= createPortableFishingHud({press:()=>portableRod?.press(),key:()=>padActive()?'▶':touch?'TAP':fishingKeyLabel()});
  function portableSignal(name){ctx.sfx?.fish?.(name);if(name==='bite')padRumble(.6,.5,210);else if(name==='strain'||name==='snap')padRumble(.3,.6,160);else if(name==='reel'||name==='hook')padRumble(.25,.1,60);}
  const portable=()=>portableRod ||= createPortableFishing({context:portableContext,eligible:confirmedRod,ready:()=>{if(battle?.stance)battle.setStance(0,true);return !battle?.stance;},getIdentity:()=>{const id=ctx.pvp?.()?.myId;return typeof id==='function'?id():id;},toast,onCast:showPortableVisual,onClear:clearPortableVisual,onFrame:s=>{fishingFrame=s;portableHud().show(s);updatePortableVisual(s);},onSignal:portableSignal,onCatch:c=>{portableHud().catch(c);ctx.sfx?.fish?.('catch',Math.max(0,['common','uncommon','rare','epic','legendary'].indexOf(c.rarity)));padRumble(.35,.22,150);}});
  const castIcon = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 21 16 4c2-2 5-1 5 2v9m0 0v3a3 3 0 0 1-6 0v-2m0 0-2 2m2-2 2 2M3 21l3-2"/></svg>';
  function setActs(a, b, c = null, d = null) {
    if(sharedRaid?.active){a={label:'LEAVE BATTLE',key:'E',pad:'Y',primary:true,fn:()=>sharedRaid.leave()};b=c=d=null;}
    if(!d&&(padActive()||P()?.anchor)&&!firstDockHelm()&&!deckWalk&&seaDeck()&&!anyModalOpen())d={label:'EXIT HELM',key:'Z',pad:'Y',primary:true,fn:()=>startControllerSeaDeck()};
    // Keep Surface / Dive and boarding actions intact. The third prompt is
    // controller-accessible and the punch is also available with F or tap.
    if(c?.tag==='sharkPunch')c=null;
    if(d?.tag==='sharkPunch')d=null;
    const punch=sharedRaid?.active||opticalPrompt(a)?null:sharkPunchPrompt();
    if(punch){if(!c)c=punch;else if(!d){d={...punch,pad:'RT'};}else if(!b)b=punch;else if(!a)a=punch;}
    if(a?.tag==='portableFish')a=null;if(b?.tag==='portableFish')b=null;if(c?.tag==='portableFish')c=null;if(d?.tag==='portableFish')d=null;
    const label=sharedRaid?.active||opticalPrompt(a)?null:portableRod?.label();
    const poleContext=label&&portableContext();
    if(poleContext){
      const {me,toFoot}=poleContext;
      const quiet=portableRod.phase==='idle'&&me.platform==='dock'&&
        gillyCastingPierContains(...toFoot(me.x,me.z),LAGOON_DOCK);
      const rod={label,key:fishingKeyLabel(),tag:'portableFish',quietCast:quiet?'pole':null,pad:'▶',primary:!a||portableRod.phase!=='idle',fn:()=>portableRod.press()};
      // Never promote a fishing action to the E interaction slot's key. Keep
      // deck/helm/door actions intact even while the dedicated reel HUD is visible.
      if(!a)a=rod;
      else if(!d)d=rod;
      else if(!b)b=rod;
      else if(!c)c=rod;
    }
    actA = a; actB = b; actC = c; actD = d;
    const actions = [a,b,c,d], pd = padActive();
    // Only mark the actual portable action. Gilly still owns his own aiming
    // ring and keyboard/pad routing, even where the two rods can coexist.
    const showPole=actions.some(s=>s?.tag==='portableFish'&&!s.quietCast)&&!actions.some(s=>s?.tag==='dockFish')&&!story?.showing?.();
    portableMark.update(showPole?portableRod?.aim(poleContext,castPointInView):null);
    // Presentation only: F and the controller still use actA–actD directly.
    // A touch-only player sees one accessible cast icon rather than two captions.
    const hasDockCast=actions.some(s => s?.quietCast==='dock');
    // The dedicated reel panel owns casting/waiting/hook/fight/landing feedback.
    // Hide only its duplicated action; F/controller routes remain live.
    const visible=actions.map(s => !!s&&portableFishingPromptVisible(s,fishingFrame,portableRod?.phase)&&gillyCastPresentation(s.quietCast,touch&&!pd,hasDockCast)!=='hidden');
    const footPad = (onFoot || deckWalk || canoe?.mode==='canoe')&&!landScope&&!deckWalk?.scope;
    const footRoute=footPad?footPromptBindings({prompt:actions.map(s=>!!(s&&!s.disabled&&s.fn&&!['portableFish','dockFish','sharkPunch'].includes(s.tag))),
      alternateFoot:!!(canoe?.mode==='canoe'||walker.w.body?.swim||walker.w.swim||walker.w.freeSwimming||zip?.riding||walker.w.ride),
      riding:!!(zip?.riding||(deckWalk?.cancelLadder&&walker.w.ride)),deckMotion:!!deckMobility(),overboard:!!deckWalk?.dockJumpReady||canJumpOffRopeTop(deckWalk,walker.w),
      fishing:!!poleContext||actions.some(s=>s?.tag==='dockFish'),collectSlot:actions.findIndex(s=>s?.tag==='collect'),surfaceSlot:actions.findIndex(s=>s?.tag==='surface')}):[];
    const mooredPair=firstDockHelm()&&b?.label==='SET SAIL'&&d?.label==='EXIT HELM';
    // All visible actionable context prompts are centered on touch portrait.
    // Dedicated reel/punch and helm controls retain their existing placement.
    const centerContext=!mooredPair&&visible.some((shown,i)=>{
      const s=actions[i];return shown&&!!s?.fn&&!s.disabled&&!['dockFish','portableFish','sharkPunch'].includes(s.tag)&&s.label!=='SET SAIL'&&s.label!=='EXIT HELM';
    });
    const sig = JSON.stringify([language(),footPad,footRoute,mooredPair,centerContext, actions.map(s => s && [s.label,s.key,s.disabled,s.primary,s.pad,s.padLabel,s.noPadHint,s.quietCast]), visible, pd && padGlyph('A')]);
    if (sig === uiSig) { refreshActionLayout?.(false); return; } uiSig = sig;
    acts.style.display = visible.some(Boolean) ? 'flex' : 'none';
    const positionChanged=(acts.dataset.centerContext==='1')!==!!centerContext;
    if(centerContext)acts.dataset.centerContext='1';else delete acts.dataset.centerContext;
    acts.classList.toggle('berth-four', visible[3]);
    // Keep the logical B/D action slots (including pad/headset bindings),
    // but present Exit Helm before Set Sail in both visual and tab order.
    if(mooredPair && buttons[3].nextElementSibling!==buttons[1])acts.insertBefore(buttons[3],buttons[1]);
    else if(!mooredPair && acts.lastElementChild!==buttons[3])acts.append(buttons[3]);
    for (const [i,btn] of buttons.entries()) {
      const s = visible[i] ? actions[i] : null;
      const icon=!!s?.quietCast;
      btn.toggleAttribute('data-cast-icon',icon);
      btn.dataset.enterHull = String(s?.label === 'ENTER HULL' && s.key === 'H');
      if(icon)btn.setAttribute('aria-label',localLabel(s.label));else btn.removeAttribute('aria-label');
      btn.hidden = !s; if (!s) { btn.innerHTML = ''; btn.disabled = false; btn.classList.remove('primary'); continue; } // [v350 t1838u] clear stale LEAVE HULL / OPEN STORAGE text when mid-room
      const showKbd = !(pd && s.noPadHint) && (s.key || (pd && s.fn)) && (!touch || pd);
      const contextualPad = footPad && !['portableFish','dockFish','sharkPunch'].includes(s.tag) ? footRoute[i] : s.pad;
      const kbd = !showKbd || (pd&&footPad&&!contextualPad) ? '' : `<kbd>${s.key && !pd ? s.key : promptKey(s.key || 'E', i, contextualPad || (s.label === 'ENTER HULL' ? 'A' : null))}</kbd>`;
      btn.innerHTML = icon ? kbd + castIcon : kbd + localLabel(pd && s.padLabel ? s.padLabel : s.label); btn.disabled = !!s.disabled; btn.classList.toggle('primary', !!s.primary);
    }
    refreshActionLayout?.(true,positionChanged);
  }
  const movementIds = ['dk-joy', 'dk-jump', 'dk-crouch', 'bt-stance', 'bt-atk', 'btn-emote'];
  const hudIds = ['radar', 'tps-ads', 'tps-sw', 'btn-sound', 'px-mic', 'btn-cam', 'btn-pause', 'btn-full', 'captain', 'hb-hub-btn', 'inv-hud-btn', 'btn-inv', 'tm-btn', 'sq-note'];
  function actionControls() {
    const byId = id => document.getElementById(id);
    const movement = movementIds.map(byId), hud = hudIds.map(byId);
    hud.push(...document.getElementsByClassName('tm-btn'));
    return [movement, hud];
  }
  function manualActionPosition() {
    const classes = document.documentElement.classList;
    return !padActive() && (classes.contains('pfp-onfoot') || classes.contains('pfp-canoe'));
  }
  // [v166] BANKSY: the on-foot prompt (shops, weapon shops, battle areas, the dock) sat under the joystick + JUMP on phones. Touch only
  // (desktop keeps the CSS): try spots in order, keep the first that hits no visible touch control (stick, JUMP, ATTACK, quick chat):
  // 1) bottom, in the gap right of JUMP (one line only)  2) right-aligned just above the stick  3) above every control. Real rects = safe areas + landscape.
  function placeActs() {
    if (!touch || acts.style.display === 'none') return;
    const st = acts.style;
    if (!manualActionPosition()) {
      if (st.transform) st.left = st.right = st.bottom = st.transform = '';
      return; // aboard or controller: use the CSS position
    }
    // This fixed, max-content row keeps its dimensions at every candidate
    // anchor. Measure it and the controls once before writing any offsets.
    const { width, height } = acts.getBoundingClientRect();
    if (!width || !height) return;
    const W = innerWidth, H = innerHeight, cs = getComputedStyle(document.documentElement), px = (v) => parseFloat(cs.getPropertyValue(v)) || 0;
    const sr = px('--safe-r'), sl = px('--safe-l'), sb = px('--safe-b'), pad = 10;
    const rects = (elements) => {
      const result = [];
      for (const e of elements) {
        if (!e) continue;
        const style = getComputedStyle(e);
        if (style.display === 'none' || style.visibility === 'hidden') continue;
        const r = e.getBoundingClientRect();
        if (r.width > 0 && r.height > 0) result.push(r);
      }
      return result;
    };
    const [movement, hud] = actionControls();
    const ctrls = rects(movement), obst = ctrls.concat(rects(hud));
    const left = ctrls.filter(c => c.left < W / 2), gapL = Math.max(0, ...left.map(c => c.right)) + pad;
    const rightCol = obst.filter(c => c.left > W * 0.6 && c.bottom > H * 0.25), stanceR = Math.max(0, ...rightCol.map(c => W - c.left)) + pad;
    const edge = sr + 22, inset = Math.max(edge, stanceR);
    const place = (x, y, fromLeft = false, fallback = false) => {
      const l = fromLeft ? x : W - x - width, r = l + width, b = H - y, t = b - height;
      if (!fallback && (l < 0 || r > W - sr - 8 || t < 0 ||
        obst.some(c => l < c.right + pad && r > c.left - pad && t < c.bottom + pad && b > c.top - pad))) return false;
      const left = fromLeft ? x + 'px' : 'auto', right = fromLeft ? 'auto' : x + 'px', bottom = y + 'px';
      if (st.left !== left) st.left = left;
      if (st.right !== right) st.right = right;
      if (st.bottom !== bottom) st.bottom = bottom;
      if (st.transform !== 'none') st.transform = 'none';
      return true;
    };
    // Interaction prompts: higher central action in portrait
    // touch mode. Use the same obstacle checks as every other prompt and move
    // up if a visible control or HUD occupies the requested 68% band.
    if(W<H&&acts.dataset?.centerContext==='1'){
      const center=sl+(W-sl-sr-width)/2;
      for(const fraction of [.68,.65,.62,.59,.56,.53,.50])
        if(center>=sl+8&&place(center,H*(1-fraction)-height/2,true))return;
    }
    if (left.length && height <= 64 && place(gapL, sb + 24, true)) return;
    const aboveStick = H - Math.min(H, ...left.map(c => c.top)) + pad;
    if (place(edge, sb + 14) || place(inset, sb + 14) || place(edge, aboveStick) ||
        place(inset, aboveStick) || place(inset, sb + 120)) return;
    const low = obst.filter(c => c.top > H * 0.45);
    if (place(edge, H - Math.min(H, ...low.map(c => c.top)) + pad)) return;
    place(inset, H - Math.min(H, ...ctrls.map(c => c.top)) + pad, false, true);
  }
  // ResizeObserver runs after layout and before paint. Keep the expensive rect
  // reads out of setActs (especially its first deck frame) and out of idle HUDs.
  const refreshActionLayout = touch ? watchActionLayout() : null;
  function watchActionLayout() {
    let watching = false, queued = false;
    function measure() {
      queued = false;
      if (watching) placeActs();
    }
    const size = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    function requestPlacement() {
      if (!watching || queued) return;
      queued = true;
      // Request one delivery even for a position-only change, e.g. rotation.
      if (size) { size.unobserve(acts); size.observe(acts); }
      else requestAnimationFrame(measure);
    }
    // Some HUD controls mount lazily. Watch their containers, never the whole
    // subtree (the game writes HUD text and joystick transforms each frame).
    const containers = ['hud-tl','hud-tr','hud-inv-row'];
    const ids = new Set([...movementIds, ...hudIds, ...containers]);
    const selector=[...ids].map(id=>'#'+id).join(',')+',.tm-btn';
    const relevant = node => ids.has(node.id) || node.classList?.contains('tm-btn') || !!node.querySelector?.(selector);
    const changes = typeof MutationObserver === 'function' ? new MutationObserver(records => {
      if (!watching) return;
      if (records.some(r => r.type === 'childList' && [...r.addedNodes, ...r.removedNodes].some(relevant))) bind();
      else if (records.some(r => r.type === 'attributes' && r.oldValue !== r.target.getAttribute(r.attributeName))) requestPlacement();
    }) : null;
    function bind() {
      size?.disconnect();
      changes?.disconnect();
      changes?.observe(document.documentElement, {attributeFilter:['class'], attributeOldValue:true});
      for (const el of [document.body, ...containers.map(id => document.getElementById(id))])
        if (el) { changes?.observe(el, {childList:true}); if(el!==document.body)size?.observe(el); }
      for (const el of actionControls().flat()) {
        if (!el) continue;
        size?.observe(el);
        changes?.observe(el, {attributeFilter:['class','hidden'], attributeOldValue:true});
      }
      if (size) size.observe(acts);
      else requestPlacement();
    }
    addEventListener('resize', requestPlacement);
    return function refresh(changed=true, positionChanged=false) {
      const active = acts.style.display !== 'none' && manualActionPosition();
      if (active && !watching) {
        watching = true;
        bind();
      } else if (!active) {
        if (watching) {
          watching = false;
          if (size) queued = false;
          size?.disconnect();
          changes?.disconnect();
        }
        placeActs(); // Hidden, aboard or using a controller. CSS only, no reads.
      } else if (positionChanged||(!size && changed)) requestPlacement();
    };
  }
  const press = (s) => { if (!story?.showing?.() && s && !s.disabled && (s.tag!=='dockFish'&&s.tag!=='portableFish'||confirmedRod())) s.fn(); };
  for (const [i,btn] of buttons.entries()) {
    const activate=()=>press([actA,actB,actC,actD][i]);
    btn.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();activate();});
    // Native Enter/Space and assistive activation produce a trusted click with
    // no pointer count. Pointer/gamepad events already activate on pointerdown.
    btn.addEventListener('click',e=>{if(e.isTrusted&&e.detail===0)activate();});
  }
  const chatter = createCrewChatter(), crewStatus = el('div', 'dk-crew-status');
  crewStatus.setAttribute('role', 'status'); crewStatus.setAttribute('aria-live', 'polite'); crewStatus.setAttribute('aria-atomic', 'true');
  let toastT = 0;
  function toast(t, ms = 1600, cue = null) {
    const routine=routineActionNotice(t);
    // A routine arrival never preempts a currently visible warning or reward.
    if(routine&&!cue)return;
    const note = cue && harborOn() && onFoot && crewF?.active && !anyModalOpen?.() && !document.hidden &&
      !battle?.me?.down && chatter(cue, { crew: crewF.list, captain: walker.w, now: performance.now() });
    if(routine&&!note)return;
    toastEl.innerHTML = routine?'':tr(t);
    appendCrewCaption(toastEl, crewStatus, note);
    if (note) ms = Math.max(ms, 3600);
    toastEl.classList.add('on'); clearTimeout(toastT);
    toastT = setTimeout(() => { toastEl.classList.remove('on'); crewStatus.textContent = ''; }, ms);
  }
  const fadeTo = (fn) => { fade.style.opacity = 1; setTimeout(() => { fn(); setTimeout(() => { fade.style.opacity = 0; }, 60); }, 280); };
  let houses = null; try { houses = createHouses({
    scene, world, layout, walker, pirate, crewF, petF, fnet, camera, renderer,
    toast: (m, ms) => toast(m, ms), sfx: ctx.sfx, fadeTo: (fn) => fadeTo(fn),
    getGold: () => (game.gold | 0),
    spendGold: (n) => { const g = game.gold | 0; if (g < (n | 0)) return false; game.gold = g - (n | 0); try { ctx.pvp?.()?.save?.({ now: true, force: true }); } catch {} return true; },
    saveGold: () => { try { ctx.pvp?.()?.save?.({ now: true, force: true }); } catch {} },
    inventory: () => inventory, pvp: () => ctx.pvp(), low: LOW, game, ocean, islands, openWardrobe: (from) => openWardrobe(from), // [t408u]
  }); } catch (e) { console.warn('[storage-houses]', e); } // [Emerly storage-houses]
  const mmReady=import('../island/moneyMakers/index.js').then(async m=>{
    const ownerProof=captureInventoryOwner(),scope=directObjectiveEligible()===true?await adminPreferenceScope():null;
    void refreshDirectObjectiveState();
    return m.createMoneyMakers({ directObjectiveReady:directObjectiveMode,directOwnerProof:captureInventoryOwner,contractScope:adminPreferenceScope,directObjective:m.createDirectObjectiveFactory({mode:directObjectiveEligible,identity:()=>ownerProof()?scope:null,captureOwner:captureInventoryOwner,flushLocal:()=>ctx.pvp()?.flushNow?.(),snapshotGold:()=>game.gold,adoptReceipt:(r,b)=>ctx.pvp()?.adoptDirectObjective?.(r,b),call:invApi,uuid:()=>crypto.randomUUID(),storage:localStorage,storageKey:'pfp_pvp_save_v1',recoveryScope:voyageRecoveryScope,captureRecoveryVoyage:captureRecoveredObjectiveVoyage,notify:m=>toast(m,3000)}),voyageLeg:()=>story?.leg?.(), scene, world, layout, walker, pirate, battle, houses, fnet, game, touch, camera, low: LOW, pvp: () => ctx.pvp(), sfx: ctx.sfx, updateHud: () => ctx.updateHud?.(), toast: (m2, ms, cue) => toast(m2, ms, cue), inventory: () => inventory, insideSafe: (x, z) => insideSafeZoneH(x, z), onFoot: () => on && onFoot, oxygen:scubaSnapshot });}).then(x => { mm = x || null; try { api.mm = mm; } catch {} }).catch(e => console.warn('[money-makers]', e)); // [v349 money-makers] BANKSY t204u: bounties, coliseum, crates, diving / pots / mining, cottage rum
  let shipHull = null; try {
    shipHull = createShipHull({
      scene, world, walker, pirate, crewF, petF, fnet, camera, renderer, game,
      toast: (m, ms) => toast(m, ms), sfx: ctx.sfx, fadeTo: (fn) => fadeTo(fn),
      houses,loadDoubloons:async()=>{const same=captureInventoryOwner();const r=await ctx.pvp()?.forgeState?.();const count=confirmedDoubloonCount(r);return same()&&count!==null?{count,same}:null;}, low: LOW, ocean, islands, openWardrobe: (from) => openWardrobe(from), // [t408u]
      openParrotCage: () => { for (const code of ['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','ShiftLeft','Space']) walker.onKey({ code, preventDefault() {}, stopPropagation() {} }, false); window.PFP_PETS?.open(); },
      closeParrotCage: () => window.PFP_PETS?.close(),
      loadParrots: () => ctx.pvp?.()?.inv?.call?.('parrot_list'),
      openCrewRoom: (member) => openCrewRoom(member),
      closeCrewRoom: () => { import('../islandShop.js').then(m => m.closeHullCrewRoom()); },
    });
  } catch (e) { console.warn('[ship-hull]', e); }
  inventory?.onSlotsChange?.(()=>{
    if(!shipHull?.inHull||inventory.bagState!=='ready')return;
    const count=inventory.slots().find(x=>x.key===DOUBLOON_KEY)?.qty??0;
    shipHull.updateTreasureDisplay(count,captureInventoryOwner());
  });

  document.addEventListener('cq-leave-request', () => { try { leaveHull(); } catch {} });
  // [bed-desk] t405u / t406u: LIE IN BED / SIT AT DESK in the hull + cottage cabins (js/dock/bedDesk.js)
  // [t408u] BANKSY "Also make it so they can change clothes in hull and cabin": the existing island shop's CHANGING ROOM (owned clothes, free)
  function openCrewRoom(member) {
    for (const code of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Space']) {
      try { walker.onKey({ code, preventDefault() {}, stopPropagation() {} }, false); } catch {}
    }
    import('../islandShop.js').then(m => m.openHullCrewRoom(member)).catch(() => toast('CREW ROOM UNAVAILABLE · TRY AGAIN', 2200));
  }
  function openWardrobe(from = 'hull') {
    for (const code of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Space']) { try { walker.onKey({ code, preventDefault() {}, stopPropagation() {} }, false); } catch {} } // no walking off while dressing
    Promise.resolve(window.openShop ? window.openShop({ vendor: 'wardrobe', tab: 'wardrobe', from }) : false)
      .then(ok => { if (!ok) toast('THE WARDROBE IS STUCK RIGHT NOW<br><small>check your connection and try again</small>', 2400); }).catch(() => {});
  }
  // Keep the cast, instruments and games off the initial Harbor load.
  let tavern = null, tavernLoad = null, retryTavernAt = 0;
  // Rendering and interactions have different eligibility: a normal land
  // jump must not swap the detailed building to its sealed exterior proxy.
  function tavernPresent() {
    const w = walker.w;
    return onFoot && w.active && !deckWalk && !shipHull?.inHull && !houses?.inHouse &&
      !zip?.riding && !ladders?.climbing && !w.ride && !w.down && !w.swim && !walker.freeSwim.active &&
      !battle?.me?.down && !ADM.frozen && !ADM.noclip && harborOn();
  }
  function tavernAshore() {
    const w = walker.w;
    // The detailed hall stays visible from the roof, but indoor games,
    // bar, seats and prompts require actual ground-level access.
    return tavernPresent() && !w.air && !w.body?.air && tavernRoofFloor(w.x,w.z,w.y)===null;
  }
  function tavernStillNeeded() {
    if (!world.tavernRoot || !tavernPresent()) return false;
    const [x,z] = tavernLocal(walker.w.x,walker.w.z);
    return x*x+z*z < 125*125;
  }
  function updateTavern(dt) {
    if (!world.tavernRoot) return;
    const ashore = tavernAshore();
    if (!tavern && !tavernLoad && ashore && performance.now() >= retryTavernAt && tavernStillNeeded()) {
      tavernLoad = import('../tavern/native.js').then(async ({createNativeTavern}) => {
        tavern = await createNativeTavern({ world, walker, pirate, fnet, battle, myId, low:LOW, camera, canvas,
          stillNeeded: tavernStillNeeded,
          blocked: () => anyModalOpen() || imap.isOpen || sideStory?.cardOpen ||
            document.documentElement.classList.contains('mg-on') || treasure.isOpen || casinoUi?.isOpen,
          deliver: () => mm?.openBarRum?.() });
      }).catch(err => {
        retryTavernAt = performance.now()+15000;
        console.warn('[tavern]', err);
      }).finally(() => { tavernLoad = null; });
    }
    tavern?.before(dt,ashore,tavernPresent());
  }
  function restPosed() { return !!(shipRest.posed || shipHull?.posed || houses?.posed || tavern?.posed); }
  function standUp(why = 'getup') { if(shipRest.posed)return shipRest.end(why);let r = !!tavern?.stand(why); try { r = !!shipHull?.standUp?.(why) || r; } catch {} try { r = !!houses?.standUp?.(why) || r; } catch {} return r; }
  if (shipHull?.leaveBtn) shipHull.leaveBtn.addEventListener('cq-leave-request', () => { try { leaveHull(); } catch {} });
  let safeMarks = null, dockBuoys = null; try { safeMarks = buildSafeZoneMarks(scene, world, layout); dockBuoys = buildDockBoundaryBuoys(world, layout); } catch (e) { console.warn('[safe-marks]', e); }
  try {
    lootBags = createLootBags({
      scene, world, walker, toast: (m, ms) => toast(m, ms), sfx: ctx.sfx,
      invApi: async (action, body = {}) => {
        try { return await ctx.pvp?.()?.inv?.call?.(action, body); } catch { return null; }
      },
      inventory: () => inventory,
      roomKey: () => { const h = ctx.pvp?.()?.harborInfo?.(); return h?.prefix && h.copy > 0 ? `${h.prefix}-${h.copy}` : ''; },
      dropContext: () => {
        if (!on || !onFoot || walker.freeSwim.active || houses?.inHouse || shipHull?.inHull || game.state !== 'playing' || ctx.pvp?.()?.where !== 'harbor') return null;
        const W = walker.w; if (W.air || zip?.riding || world.roofWalkAt?.(W.x,W.z,W.y)) return null; return { x: W.x, z: W.z, y: W.y, sea: !!W.swim };
      },
      myId: () => { const v = typeof myId === 'function' ? myId() : myId; return v || 'local'; },
      myName: () => ctx.pvp?.()?.name || 'PIRATE',
      isOwner: () => !!(ownerAllSkins?.() || shopCache?.()?.owner || accountInfo?.()?.owner || (typeof location !== 'undefined' && /[?&]banksy=1(&|$)/.test(location.search || ''))),
      inHouse: () => !!houses?.inHouse, inSafe: (x, z) => insideSafeZoneH(x, z), now: () => game.t || 0, waveHeight: ctx.waveHeight,
      broadcast: (msg) => { try { return ctx.pvp?.()?.lootNet?.(msg); } catch { return false; } },
    });
  } catch (e) { console.warn('[loot-bags]', e); }
  // joystick
  { let id = null, cx = 0, cy = 0; const knob = joy.querySelector('i'), R = 52;
    joy.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); id = e.pointerId; const r = joy.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; walker.w.joy.on = true; mv(e); try { joy.setPointerCapture(e.pointerId); } catch {} });
    const mv = (e) => { if (e.pointerId !== id) return; let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy); if (d > R) { dx *= R / d; dy *= R / d; } knob.style.transform = `translate(${dx}px,${dy}px)`; walker.w.joy.x = dx / R; walker.w.joy.y = dy / R; };
    joy.addEventListener('pointermove', mv);
    const end = (e) => { if (e.pointerId !== id) return; id = null; knob.style.transform = ''; walker.w.joy.on = false; walker.w.joy.x = walker.w.joy.y = 0; };
    joy.addEventListener('pointerup', end); joy.addEventListener('pointercancel', end); joy.addEventListener('lostpointercapture', end); }
  function deckMobility(D=deckWalk,W=walker.w){
    if(!D||D.scope||W.ride||W.rest||W.down)return false;
    if(D.dockJump||D.deckHop)return true;
    const [x,z]=D.surface.local(W.x,W.z);
    return ['deck','stairs','quarter','quarterBridge','upperStairs','helm','forecastle','plank'].includes(D.surface.deck.at(x,z,(W.y-D.frame.y)/(D.frame.scaleY??D.frame.scale))?.stage);
  }
  const deckCanJump=()=>deckMobility()||canJumpOffRopeTop(deckWalk,walker.w);
  jumpB.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (on && (onFoot || deckCanJump())) { if (zip?.riding) walker.w.jumpQ = true; else walker.jump(); } }); // [v106] phone JUMP; [zipline-v2] JUMP = drop mid-ride
  const crouchInput = createCrouchInput({
    walker, button: touch ? el('button', 'dk-crouch') : null,
    available: () => on && (onFoot || deckMobility()) && game.state === 'playing' &&
      canoe?.mode !== 'canoe' && !restPosed() && !battle?.me?.down && !ADM.frozen &&
      !zip?.riding && !ladders?.climbing,
    blocked: () => anyModalOpen() || imap.isOpen || treasure.isOpen ||
      sideStory?.cardOpen || casinoUi?.isOpen || houses?.storageOpen || window.PFP_PETS?.isOpen ||
      document.documentElement.classList.contains('mg-on') || document.documentElement.classList.contains('pfp-tedit'),
  });
  boardX.onclick = (e) => { e.stopPropagation(); closeBoard(); };
  // [Emerly gamepad] what the pad needs from the dock (js/gamepad.js): the prompts, the walker stick + camera, jump, the musket sights
  { let padJoy = false;
    onPadMode(() => { uiSig = ''; setActs(actA, actB, actC, actD); if (battle) battle.padHud?.(); });
    const inCanoe = () => on && canoe?.mode === 'canoe'; // [v314] the canoe paddles on the walker stick + looks on the right stick
    const fishOnly=a=>a?.tag==='portableFish'||a?.tag==='dockFish'||a?.tag==='sharkPunch';
    const dockFish=()=>confirmedRod()&&[actA,actB,actC,actD].find(a=>a?.tag==='dockFish'&&!a.disabled);
    const canFishPole=()=>confirmedRod()&&!deckWalk?.scope&&!landScope&&!!portableRod?.label()&&!!portableContext();
    const padPrompt=(a)=>!!(a&&!a.disabled&&a.fn&&!fishOnly(a));
    registerPadDock({ on: () => on, onFoot: () => on && (onFoot || !!deckWalk || inCanoe()),
      deckScope:()=>!!deckWalk?.scope,
      deckScopeInput({leave,zoom,x,y}){
        if(!deckWalk?.scope)return false;
        if(leave)return leaveDeckScope();
        if(zoom)zoomDeckScope(zoom);
        if(x||y)panDeckScope(x,y);
        return true;
      },
      landScope:()=>!!landScope,
      landScopeInput({leave,zoom,x,y}){
        if(!landScope)return false;
        if(leave){leaveLandScope();return true;}
        if(zoom)zoomLandScope(zoom);
        if(x||y)panLandScope(x,y);
        return true;
      },
      deckMotion:()=>deckMobility(),
      overboard:()=>!!deckWalk?.dockJumpReady||canJumpOffRopeTop(deckWalk,walker.w),
      sharkPunch:()=>!!sharkPunchPrompt(),punchShark:()=>defendShark(),
      fishing:()=>canFishPole()||!!dockFish(),fishingActive:()=>canFishPole()&&portableRod.phase!=='idle',
      fish:()=>{const legacy=dockFish();if(canFishPole()&&(portableRod.phase!=='idle'||!legacy))portableRod.press();else if(legacy)press(legacy);},
      collectSlot:()=>[actA,actB,actC,actD].findIndex(s=>s?.tag==='collect'),
      surfaceSlot:()=>[actA,actB,actC,actD].findIndex(s=>s?.tag==='surface'),
      prompts: () => [padPrompt(actA), padPrompt(actB) && ((onFoot || deckWalk || inCanoe()) || !['Y','R3'].includes(actB.pad)), padPrompt(actC), padPrompt(actD)], /* A contextual second slot never steals the ordinary anchor control. */ press: (i) => { if (game.state === 'playing') press([actA,actB,actC,actD][i]); },
      mooredHelm: firstDockHelm,
      setSailMoored: () => { if(firstDockHelm() && game.state==='playing' && !story?.showing?.()) setSail(); },
      alternateFoot: () => !!(inCanoe() || walker.w.body?.swim || walker.w.swim || walker.w.freeSwimming || zip?.riding || walker.w.ride),
      exitMooredHelm: () => {
        if (!firstDockHelm()) return false;
        if (!story?.showing?.() && canDeckWalk()) exitDockHelm();
        return true;
      },
      exitSeaHelm:()=>{
        if(deckWalk||!seaDeck())return false;
        // An eligible wheel consumes this press even if a transient UI or deck-frame rebuild blocks exit.
        // Never fall through to anchor/canoe from the same Triangle press.
        if(!anyModalOpen())startControllerSeaDeck();
        return true;
      },
      // [v349] Cross / A = ENTER HULL while moored at a berth OR anchored at sea (not on foot / canoe / already inside)
      canEnterHull: () => !!(on && !firstDockHelm() && !onFoot && !deckWalk && !inCanoe() && !shipHull?.inHull && (docking.mode === 'docked' || (docking.mode === 'sea' && !!P()?.anchor))),
      canGoAshore: () => !!(on && !firstDockHelm() && !onFoot && !inCanoe() && !shipHull?.inHull && actA?.label === 'GO ASHORE' && !actA.disabled && actA.fn),
      goAshore: () => {
        if (game.state !== 'playing' || firstDockHelm()) return;
        if (actA?.label === 'GO ASHORE' && !actA.disabled) press(actA);
      },
      enterHull: () => { if (game.state === 'playing' && !firstDockHelm()) enterHull(); },
      // [v350 t1838u] Triangle / Y (or A) leaves only when standing at the exit door prompt
      canLeaveHullDoor: () => !!(shipHull?.inHull && actA && !actA.disabled && actA.tag === 'leave' && actA.fn),
      leaveHullDoor: () => { if (game.state === 'playing' && actA?.tag === 'leave') press(actA); },
      zone: () => sharedRaid?.active||!!battle?.zone, armed: () => sharedRaid?.active||(battle?.stance || 0) > 0, // [t1734u] RT attack outside pit/range when a weapon is drawn
      cycleWeapon: () => sharedRaid?.active?selectRaidWeapon():dockWeaponStanceAllowed(on, onFoot, walker.active, inCanoe()) && battle?.cycleStance?.(), // [t1734u] Square / X cycles Unarmed → Musket → Sword ([bed-desk] battle.setStance refuses while in bed / at the desk)
      posed: () => restPosed(), standUp: () => standUp('pad'), // [bed-desk] B = GET UP while lying / seated
      tps: () => battle?.tps || null,
      ads: (v) => { const t = battle?.tps; if (t?.st) t.st.adsHeld = !!v && t.on; },
      jump: () => { if (!sharedRaid?.active&&on && (onFoot || deckCanJump()) && game.state === 'playing') walker.jump(); },
      // Keep R3 assigned to movement while jumping. The walker can reject
      // the press without unexpectedly swapping the camera in mid-air.
      canCrouch: () => on && (onFoot || deckMobility()) && (!walker.w.ride||walker.canTuck()) && !inCanoe(), crouch: crouchInput.press,
      canCover:()=>!sharedRaid?.active&&walker.canCover(), cover:()=>{if(!sharedRaid?.active&&walker.toggleCover())return true;return false;},
      cancelCover:()=>walker.cancelCover(),
      noclipActive:()=>ADM.noclip&&on&&onFoot&&!inCanoe()&&walker.active,
      noclipPad:(x,y,rx,ry,up,boost,dt)=>{
        const w=walker.w;
        if(!ADM.noclip||!on||!onFoot||!walker.active||inCanoe()||ADM.frozen||w.ride||w.rest||!dt){w.flyPad=null;return;}
        const v=w.flyPad||(w.flyPad={x:0,y:0,up:0,boost:false,ready:false});
        v.x=x;v.y=y;v.up=up;v.boost=boost;v.ready=true;
        if(rx||ry){
          w.camYaw-=rx*PAD.look[0]*dt;w.pitch=Math.min(DIVE_LOOK_LIMIT,Math.max(-DIVE_LOOK_LIMIT,w.pitch+ry*PAD.look[1]*dt));w.look=performance.now();
        }
      },
      move: (x, y, act) => { const j = walker.w.joy; if (zip?.riding) act = false; /* [pad-parity] pulling the stick back on the zipline used to flip you round */ if (act && on && (onFoot || deckWalk || inCanoe())) { j.on = true; j.x = x; j.y = y; padJoy = true; } else if (padJoy) { padJoy = false; j.on = false; j.x = j.y = 0; } },
      look: (rx, ry, dt) => { if (inCanoe()) { canoe.padLook(rx, ry, dt, PAD.look); return; } if (!on || (!onFoot && !deckWalk)) return; const t = deckWalk ? null : battle?.tps; if (!walker.w.freeSwimming && t?.on && t.padLook) { t.padLook(rx * PAD.aim * dt, ry * PAD.aim * dt); return; }
        const w = walker.w; w.camYaw -= rx * PAD.look[0] * dt; w.pitch = Math.min(w.freeSwimming?DIVE_LOOK_LIMIT:1.1, Math.max(w.freeSwimming?-DIVE_LOOK_LIMIT:-.35, w.pitch + ry * PAD.look[1] * dt)); w.look = performance.now(); },
      camBehind: () => { if (inCanoe()) { canoe.camBehind(); return; } if (on && (onFoot || deckWalk)) { walker.w.camYaw = walker.w.yaw; walker.w.look = 0; } },
      hasInvites: () => !!squadHall?.hasInvites?.(), openInvites: () => squadHall?.openInvites?.(),
      questLog: focus => sideStory?.active?.()?sideStory.padTracker():story?.padTracker?.(focus), quests: () => !!(story?.active?.()||sideStory?.active?.()),
      campaignPadReady:()=>!sideStory?.active?.()&&!!story?.standalonePadReady?.(),
      manualLadderPad:dy=>{
        const W=walker.w;
        if(!on||game.state!=='playing'||anyModalOpen()||W.rest)return false;
        if(W.ride?.manualLadder)return true;
        if(W.ride)return false;
        return dy>0&&!!(ropeFromBelow(!!W.swim,true)||currentBoarding(guestApproach)&&ropeFromBelow(!!W.swim,true,guestApproach));
      },
      riding: () => !!(zip?.riding || (deckWalk?.cancelLadder && walker.w.ride)), zipTurn: () => { if (zip?.riding) zip.reverse?.(); else reverseDeckLadder(); }, // [pad-parity] zipline TURN BACK = Y / △, independent of camera.
      islandMap: imap }); } // [map-zoom] [invite-discreet] VIEW → invite pill; islandMap = pad pan/zoom/close
  function openBoard() { document.documentElement.classList.add('dk-board'); ctx.pvp()?.harborUi?.(); }
  function closeBoard() { document.documentElement.classList.remove('dk-board'); }

  // ---------- state ----------
  let viewing = false; // [v105] harbor spectate view
  let on = false, onFoot = false, lastShot = 0, leftAt = -99, sprintHinted = false;
  const retailPosition=()=>{
    const W=walker.w;
    if(!harborOn()||!onFoot||deckWalk||!W.active||W.air||W.body?.air||W.swim||W.body?.swim||W.down||battle.me.down||walker.freeSwim.active||!P()?.alive||ADM.noclip||ADM.frozen||world.roofWalkAt?.(W.x,W.z,W.y))return null;
    if(nearbyPaintStand(docking.berth,W))return {onFoot:true,atOwnBerth:true};
    const [lx,lz]=layout.CO.w2t(...layout.harborToFoot(W.x,W.z));
    const x=lx-SHIP_STORE.lx,z=lz-SHIP_STORE.lz,floorY=layout.FM.PV.STREET_Y;
    return {onFoot:true,inShipStore:Math.abs(x)<SHIP_STORE.w/2-.5&&Math.abs(z)<SHIP_STORE.d/2-.5,x,z,y:W.y,floorY};
  };
  const retailController=createRetailController({position:retailPosition,load:()=>ctx.pvp()?.retailState?.(),order:op=>ctx.pvp()?.retailOrder?.(op),pending:()=>ctx.pvp()?.retailPending?.()});
  const retailDialog=createShipRackDialog({controller:retailController});
  let retailOpening=false;
  async function openRetailRack(q){
    if(retailOpening||anyModalOpen())return;retailOpening=true;
    const same=captureInventoryOwner(),category=q.shop?.replace(/^ship_parts_/,'');
    try{await retailController.refresh();if(same()&&!anyModalOpen()&&!retailDialog.open(category))toast('SUPPLIES · SHOP UNAVAILABLE',2500);}
    finally{retailOpening=false;}
  }

  const blacksmithPrompt=forgePrompt({site:EMBER,active:SOUTH_ON,toHarbor:layout.footToHarbor});
  if(blacksmithPrompt)layout.interact.push(blacksmithPrompt);
  const forgeReach=()=>{
    const W=walker.w;
    return harborOn()&&onFoot&&!deckWalk&&W.active&&!W.air&&!W.body?.air&&!W.swim&&!W.body?.swim&&!W.down&&!battle.me.down&&!walker.freeSwim.active&&!!P()?.alive&&!ADM.noclip&&!ADM.frozen&&!W.ride&&!world.roofWalkAt?.(W.x,W.z,W.y)&&atForge(W,blacksmithPrompt);
  };
  const forgeController=createForgeController({scope:()=>ctx.pvp()?.forgeScope?.(),reach:forgeReach,load:()=>ctx.pvp()?.forgeState?.(),order:body=>ctx.pvp()?.forgeCraft?.(body),update:()=>inventory?.refresh?.()});
  const forgeDialog=createForgeDialog({controller:forgeController});
  let forgeOpening=false;
  async function openBlacksmith(){
    if(forgeOpening||anyModalOpen()||!forgeReach())return;
    forgeOpening=true;const same=captureInventoryOwner();
    try{await forgeController.refresh();if(same()&&!anyModalOpen()&&forgeReach())forgeDialog.open();}
    finally{forgeOpening=false;}
  }

  scene.userData.allowHarborArt=(root,key)=>(!on&&!viewing)||reveal.allow(root,key);
  // [v145] combat watch for the treasure-map reveal queue: a hit taken, a broadside fired or an AI ship close = fighting
  let combatT = -99, lastHitT = -99, lastHp = null, lastCd = 0, bossOn = false;
  function calm() {
    const s = P(); if (!on || game.state !== 'playing' || !s || !s.alive || imap.isOpen || document.documentElement.classList.contains('dk-board')) return false;
    if (onFoot || docking.mode === 'docked' || zone.inside(s.x, s.z)) return true;
    if (game.t - combatT < 6) return false;
    return !(mapSt.ai || []).some(e => Math.hypot(e.x - s.x, e.z - s.z) < (e.boss ? 260 : 150));
  }
  const P = () => ctx.getPlayer();
  const inHarbor = () => game.mode === 'pvp' && !!ctx.pvp() && ctx.pvp().where === 'harbor' && !ctx.pvp().spectating && ['playing', 'paused', 'shop'].includes(game.state);
  // Sailors and spectators share the harbor's coastline, dock colliders and offshore lights.
  let zoneOn = null; const setZone = (v) => { v = !!v; if (v === zoneOn) return; zoneOn = v; islands.setHarbor(v ? { clearR: SAIL_ALL ? 1350 : 470, island: sets, land: (x, z) => layout.FM.H(...layout.harborToFoot(x, z)) > -6 } : null); };
  // [v330] BANKSY t1754u "Do the old open sea map for waves and arena": a few harbor / island pieces hang straight off the scene (not under
  // world.root), so they floated over the open sea in Storm Hunt and the Battle Royale arena: the zipline towers + cables, the SWORD PIT /
  // MUSKET RANGE rings, the cottage name plaques and fallback cottage shells. They follow the island now (shown only while the harbor world
  // is on or harbor-spectated). Bonus: ~150 fewer draw calls at sea.
  const EXTRA_RE = /^(zipline|battle_areas|house_plaques|house_fallback_exteriors)$/;
  function harborExtras(vis) { for (const o of scene.children) if (EXTRA_RE.test(o.name || '')) o.visible = vis; }
  function syncDockHud() {
    document.documentElement.classList.toggle('dk-harbor', !!on);
    document.documentElement.classList.toggle('dk-moored', !!(on && docking.mode === 'docked' && !onFoot && !shipHull?.inHull));
  }
  function setOn(v) {
    if(!v){forgeDialog.close(true);forgeController.invalidate();}
    if(!v)story?.suspend();
    if (v === on) return; on = v; world.root.visible = v;
    setZone(v || viewing);
    if (!v) { landingPending=false;pierFrames=0; aboardParrot.clear();if(P())P()._wakeInQuarters=false;allowVisitors=false;invitations.clear();clearGuestApproach();clearGuestViews();clearPlank(); viewBoard=null; localOwnerAura.clear(); prestigeAura.tick(false);nftAura.clear(); ctf?.exit(); tavern?.reset(); if(deckWalk) stopDeckWalk(); deckReturn=false; digVisual.clear(); imap.clearPin(); buildingMarker.clear(); casinoUi?.close?.(); canoe?.clearAll?.(P()); shipHull?.clear?.(); houses?.clear?.(); lootBags?.clear?.(); isleSafeTag.style.display = 'none'; imap.close(); radarEl?.classList.remove('isle-tap'); if (onFoot) goAboard(true); docking.release(); fnet.clear(); docking.clearPeers(); signs.clear(); peerNames.clear(); safeTag.style.display = 'none'; setActs(null, null); closeBoard(); squadHall?.close?.(); battery?.clear(); battle?.clear(); }
    syncDockHud();
    harborExtras(v || viewing); // [v330] t1754u
  }
  // ---------- actions ----------
  // [v152] BANKSY "When they join harbor spawn them at an empty berth unless they are full then spawn them at sea": joining the harbor
  // (first join, back from the arena / spectate, a re-join) or respawning there after a sinking moors your ship at a free berth B1-B10.
  // [v157] BANKSY "Start them at dock": moored on the very frame you join / respawn (was: 1.5 s at the sea spawn, then a fade + jump to the berth).
  // The berth is provisional: a pirate already moored there (or a lower-id fresh spawn) still wins and you move over (the v152 'ds' clash rule);
  // every berth taken = back to the sea spawn. Those moves fade (no toast while the name card is up).
  // ?berthspawn=0 = the old sea spawn (tests)
  const BERTH_SPAWN = new URLSearchParams(location.search).get('berthspawn') !== '0';
  let spawnFrom = null, wasAlive = false;
  const hidden = () => { const en = document.getElementById('pvp-entry'); return !!en && !en.classList.contains('hidden'); }; // the name card is up: nothing on screen to jump
  function spawnNow(s) {
    if (!BERTH_SPAWN || !s?.alive || onFoot || docking.mode !== 'sea') return;
    spawnFrom = { x:s.x,z:s.z,yaw:s.yaw };
    const plan=ctx.pvp()?.consumeBerthPlan?.();
    if(plan){
      const b=plan.id?layout.berths.find(q=>q.id===plan.id&&!q.remote):null;
      if(!b){Object.assign(s,{anchor:true,sail:0,speed:0});ctx.camReset?.();return;}
      docking.moor(s,b,plan.server===true);ctx.camReset?.();if(!hidden())toast(`MOORED AT BERTH ${berthLabel(b)} · SAFE HARBOR`,2000);return;
    }
    // Local/offline mode and death recovery keep the ordinary dock flow.
    if(ctx.pvp()?.firstBerthSea)return;
    const b=docking.spawnPick();if(!b)return;
    docking.moor(s,b);ctx.camReset?.();if(!hidden())toast(`MOORED AT BERTH ${berthLabel(b)} · SAFE HARBOR`,2000);
  }
  function berthSafeForWake(s,b){
    if(b.remote)return true; // Crimson Wharf is protected at its own moorings.
    const park=parkedPose(s,b);
    return zone.inside(park.x,park.z);
  }
  function queueQuartersWake(s){
    const b=docking.berth, safe=q=>berthSafeForWake(s,q);
    if(docking.mode!=='docked'||!b||docking.takenBy(b.id)||!safe(b)){
      const next=BERTH_SPAWN&&(docking.spawnPick(b,safe)||docking.berths.find(q=>q.remote&&docking.isFree(q)&&q!==b));
      // If a contested berth was our last slot, don't leave our anchored
      // hull inside the winning ship while recovering to our own cabin.
      spawnFrom=b ? (b.remote ? {x:b.x+96,z:b.z,yaw:b.yaw} : {x:40,z:0,yaw:Math.PI/2})
                  : {x:s.x,z:s.z,yaw:s.yaw};
      docking.release();
      if(next)docking.moor(s,next);
      else Object.assign(s,spawnFrom);
    }
    Object.assign(s,{anchor:true,speed:0,sail:0,turn:0,_offshore:false,_canoeAway:false});
    s._wakeInQuarters=true;
  }
  function showQuartersWake(s){
    if(!s?._wakeInQuarters||!inHarbor()||game.state!=='playing'||!s.alive||s.sinking||anyModalOpen?.())return false;
    s._wakeInQuarters=false;
    if(!startDeckWalk(docking.mode==='sea',false,true)){
      toast('BACK ABOARD YOUR SHIP',2200);return false;
    }
    const D=deckWalk,R=D.surface.deck.route;
    R.door.closed=true;R.swing=null;
    for(const {hinge} of R.leaves)hinge.rotation.y=0;
    D.deathWake=restAt('bed',R.plan);
    if(D.deathWake){
      frameShipRest();
      setActs({label:'GET UP',key:'E',primary:true,fn:()=>shipRest.end()},null);
      toast(docking.berth?'WOKE IN YOUR QUARTERS · '+berthLabel(docking.berth):'WOKE IN YOUR QUARTERS · ANCHORED OFFSHORE',2200);
    }
    return true;
  }
  let berthActionPending=false;
  function reserveDockAction(b,work){
    const pv=ctx.pvp();
    if(!pv?.berthLeaseSupported)return work(false);
    if(berthActionPending)return false;
    berthActionPending=true;
    pv.claimBerth(b.id).then(ok=>{if(!ok){toast('BERTH TAKEN OR CONNECTION BUSY');return;}if(!on||work(true)===false){const previous=docking.mode==='sea'?null:docking.berth?.id||null;if(previous)pv.claimBerth(previous);else pv.releaseBerth?.();return;}}).finally(()=>{berthActionPending=false;});
    return true;
  }
  function dockNow(b) { const s=P();return reserveDockAction(b,leased=>{if(P()!==s||docking.begin(s,b)===false)return false;docking.st.leased=leased;ctx.pvp()?.markBerthChosen?.();ctx.sfx?.coin?.();toast(`MOORING AT BERTH ${berthLabel(b)}`);return true;}); }
  // [berth-move] BANKSY t2329u "if berth is open can move ship to different one": your ship moored, you ashore at an OPEN berth's sign
  // (or its step-ashore spot) -> E / tap / pad A = MOVE SHIP HERE. The ship re-moors there (dk syncs, every sign updates, the old berth reads
  // OPEN); a same-instant claim by another pirate is settled by docking.js (the loser's ship goes back). ?berthmove=0 = off.
  const BERTH_MOVE = new URLSearchParams(location.search).get('berthmove') !== '0', MOVE_R = 3.2;
  function moveBerthNear(W) { if (!BERTH_MOVE || docking.mode !== 'docked' || !docking.berth || W.swim) return null;
    for (const b of layout.berths) { if (!docking.canMoveTo(b)) continue; const sp = signs.post(b);
      if ((sp && (sp.x - W.x) ** 2 + (sp.z - W.z) ** 2 < MOVE_R * MOVE_R) || (b.ashore.x - W.x) ** 2 + (b.ashore.z - W.z) ** 2 < MOVE_R * MOVE_R) return b; } return null; }
  function moveShipTo(b) {if(!docking.canMoveTo(b)){toast('BERTH TAKEN');return;}const s=P();reserveDockAction(b,leased=>{if(P()!==s||!docking.moveTo(s,b,leased)){toast('BERTH TAKEN');return false;}ctx.sfx?.coin?.();toast(`⚓ SHIP MOVED TO BERTH ${berthLabel(b)}`,2000);return true;});}
  // Stagger the local crew's first Low iOS draw on every shore entry.
  const paceShoreCrew = LOW && appleTouch;
  // Ship-local collision remains in a stable reference frame. Only the final
  // draw transform follows the hull. Movement never changes the room's pilot.
  function seaDeck(s=P()){
    return !!(on&&docking.mode==='sea'&&!onFoot&&canoe?.mode!=='canoe'&&
      !shipHull?.inHull&&s?.alive&&!s.sinking&&s.mesh?.userData?.captainRoute&&game.state==='playing');
  }
  function canDeckWalk(s=P()) {
    if(deckWalk?.physicalGuest)return !!peerGuestShip(deckWalk);
    if(deckWalk?.visit)return !!visitorShip(deckWalk.visit.id,deckWalk.visit.b);
    if(deckWalk?.atSea)return seaDeck(s);
    return !!(on&&!onFoot&&!shipHull?.inHull&&game.state==='playing'&&docking.mode==='docked'&&docking.berth&&s?.alive&&!s.sinking&&s.mesh?.userData?.captainRoute);
  }
  // The controller intentionally permits a physical deck walk in all four views.
  // The intent lives only on this deck session; endDeckWalk discards the whole object.
  function startControllerSeaDeck(){
    if(!startDeckWalk(true,true))return false;
    deckWalk.controllerSea=true;return true;
  }
  function startDeckWalk(atSea=false, fromHelm=false, atBed=false) {
    atSea=atSea===true;
    const s=P();
    if(deckWalk||anyModalOpen?.()||!(atSea?seaDeck(s):canDeckWalk(s)))return false;
    if(!atSea)maintainPlank(s);
    const D=(!atSea&&moored?.mesh===s.mesh&&moored.berth===docking.berth?.id?moored:null)||accessFrame(s,atSea);
    if(!D||atBed&&!D.surface.deck.route.plan)return false;
    deckWalk=D;
    deckWalk.fromHelm=fromHelm;
    markCanoeSites(D);
    helmFrames=2;helmCutAt=performance.now();
    if(scene.userData)scene.userData.helmTransition=true;
    // Retire the helm controls now. A quick second input before the next
    // draw must not start sailing or activate an obsolete helm prompt.
    actA=actB=actC=actD=null;
    uiSig='';
    acts.classList.remove('berth-four'); // Narrow screens force the berth grid with !important.
    acts.style.display='none';
    const {surface}=deckWalk;
    // A tap can beat the idle warmup. The lightweight body is already present.
    pirate.prepareAfterDraw();
    controls.enabled=false;
    closeBoard();
    document.documentElement.classList.add('pfp-onfoot','pfp-ondeck');
    const stand=surface.deck.route.stand;
    const p=surface.deck.route.plan;
    const [x,y,z]=atBed?surface.global(p.wakeX,p.floor,p.head+1.46):atSea||fromHelm?surface.global(stand.x,stand.y,stand.z):surface.start;
    // enter() already places the body and sweeps for camera obstructions.
    walker.w.y=y;walker.w.dist=2.30;walker.enter(x,z,s.yaw);
    if(!atBed)toast(atSea?'ON DECK · HOLDING COURSE · Q TO HELM':fromHelm?'ON DECK · Q TO HELM':'ON DECK · WALK TO THE WHEEL',1800);
    return true;
  }
  function liveShipPoint(D,x,y,z,out=new THREE.Vector3()){
    const [a,b]=D.surface.local(x,z);
    return D.deckFrame.localToWorld(out.set(a,(y-D.frame.y)/(D.frame.scaleY??D.frame.scale),b));
  }
  function stopDeckWalk() { return endDeckWalk(false); }
  function endDeckWalk(ashore) {
    if(!deckWalk)return false;
    const leaving=ashore&&!deckWalk.visit&&deckWalk.dockJump?.crossed;
    const departing=ashore&&!deckWalk.visit?crewDeparture(deckWalk,walker.w):null;
    const physicalGuest=deckWalk.physicalGuest;
    if(!physicalGuest)setDeckhandMotion(deckWalk.mesh?.userData?.body,null);
    deckWalk.crewEscort=null;
    if(ashore&&!deckWalk.visit)protectLanding(!!walker.w.body.air);
    if(!ashore&&!physicalGuest){helmFrames=2;helmCutAt=performance.now();if(scene.userData)scene.userData.helmTransition=true;canoe?.stowDeckLaunch(P());}
    for(const m of deckWalk.canoeMarks||[]){m.removeFromParent();m.geometry.dispose();m.material.dispose();}
    deckWalk.canoeMarks=null;
    deckWaterOcclusion.restore();
    shipRest.end('leave');deckWalk.climbOff?.();deckWalk.offset.set(0,0,0);
    deckWalk.wetRopeMount=deckWalk.wetRopeLast=null;
    clearHoldWater(ocean?.uniforms);
    walkableParrotPanel?.close();removeCabinCrew(deckWalk);
    if(!physicalGuest){
      deckWalk.mesh.userData.showLowerBattery?.(false);
      deckWalk.surface.deck.route.showGunDeckDressing?.(false);setLowerGunnersVisible(deckWalk.mesh.userData.body,false);deckWalk.lowerBatteryVisible=false;
    }
    leaveDeckScope();deckWalk.cancelLadder?.();delete deckWalk.dockJump;delete deckWalk.dockJumpReady;delete deckWalk.deckHop;delete deckWalk.ropeContact;delete deckWalk.overboardPending;deckWalk.surface.freezeJump?.(null);if(physicalGuest){deckWalk.bridge?.remove();guestApproach=null;}deckWalk=null;
    document.documentElement.classList.remove('pfp-ondeck','dk-dock-jump','dk-deck-mobility');
    if(ashore){
      // Walker just resolved a real dock/water contact: keep its position,
      // momentum, impact animation, facing and camera instead of re-entering.
      onFoot=true;controls.enabled=false;
      // Stagger first uploads only where hiding a crew member cannot change combat.
      crewF?.enter(paceShoreCrew||!!(leaving&&insideSafeZoneH(walker.w.x,walker.w.z)),departing);
      petF?.enter(walker.w);
    } else {
      walker.exit();document.documentElement.classList.remove('pfp-onfoot');
      controls.enabled=true;ctx.camReset();
    }
    setActs(null,null);
    return true;
  }
  function leaveDeckScope(){
    const q=deckWalk?.scope;if(!q)return false;
    deckWalk.scope=null;
    applyLookoutProjection(camera,q.base.fov,q.base.near);
    walker.snapCam();return true;
  }
  function opticalPrompt(a){return a?.tag==='deckScope'||a?.tag==='landScope';}
  function clearLandScopeInput(){
    const W=walker.w;
    for(const k in W.keys)W.keys[k]=false;
    W.joy.on=false;W.joy.x=W.joy.y=0;W.jumpQ=false;W.speed=0;W.drags.clear();
  }
  function shoreScopeAvailable(){
    const W=walker.w;
    return !!(on&&onFoot&&W.active&&game.state==='playing'&&!hidden()&&!anyModalOpen()&&!deckWalk&&
      !houses?.inHouse&&!shipHull?.inHull&&!W.ride&&!W.rest&&!W.air&&!W.body?.air&&!W.swim&&
      !W.body?.swim&&!W.down&&!W.carryK&&!battle?.me?.down&&!ADM.frozen&&!ADM.noclip);
  }
  function leaveLandScope(resume=true){
    const q=landScope;if(!q)return false;
    landScope=null;walker.w.spyglass=false;clearLandScopeInput();walker.clearPlanarMotion();
    world.foot.areas?.focusLandmark?.(null);
    applyLookoutProjection(camera,q.base.fov,q.base.near);
    camera.position.copy(q.pos);camera.quaternion.copy(q.quat);
    if(resume)walker.w.scopeLookUntil=performance.now()+300;
    document.documentElement.classList.remove('dk-shore-scope');
    if(actA?.tag==='landScope')setActs(null,null);
    return true;
  }
  function renderLandScope(){
    const q=landScope;if(!q)return false;
    camera.position.set(q.x,q.y,q.z);
    camera.lookAt(q.x+Math.sin(q.yaw),q.y-Math.tan(q.pitch),q.z+Math.cos(q.yaw));
    applyLookoutProjection(camera,lookoutScopeFov(q),q.near);
    return true;
  }
  function panLandScope(dx,dy){
    if(!landScope||!shoreScopeAvailable())return;
    landScope.yaw-=dx;
    landScope.pitch=Math.max(-.65,Math.min(.65,landScope.pitch+dy));
  }
  function showLandScopeActions(){
    const q=landScope;if(!q)return;
    if(q.promptLevel!==q.level){
      const {less,more,magnification}=lookoutZoomState(q);
      q.promptLevel=q.level;
      q.actions=[{label:'LEAVE SPYGLASS · '+magnification+'×',key:'E',primary:true,pad:'A',tag:'landScope',fn:leaveLandScope},
        {label:'− ZOOM OUT',key:'−',pad:'X',disabled:!less,fn:()=>zoomLandScope(-1)},
        {label:'+ ZOOM IN',key:'+',pad:'Y',disabled:!more,fn:()=>zoomLandScope(1)}];
    }
    setActs(...q.actions);
  }
  function zoomLandScope(direction){
    if(!landScope||!shoreScopeAvailable()||!stepLookoutZoom(landScope,direction))return false;
    renderLandScope();showLandScopeActions();return true;
  }
  function useLandScope(q){
    if(landScope||!shoreScopeAvailable())return false;
    if(deckScopeXR()){toast('USE THE SPYGLASS IN FLAT-SCREEN MODE',2200);return false;}
    const W=walker.w,dy=q.scopeFloor??W.y;
    if(!Number.isFinite(q.x+q.z+dy+W.y)||Math.hypot(W.x-q.x,W.z-q.z)>(q.r||2.6)||Math.abs(W.y-dy)>(q.yReach??1.05))return false;
    const pos=camera.position.clone(),quat=camera.quaternion.clone();
    landScope={...focusLookoutSpyglass(camera,1),x:q.x+(q.scopeX??0),y:dy+(q.scopeEye??1.43),z:q.z+(q.scopeZ??0),pos,quat,hp:battle.me.hp,armor:armorOf(battle.me),
      sx:W.x,sy:W.y,sz:W.z,yaw:q.scopeYaw??W.camYaw,pitch:q.scopePitch??0,drag:null};
    const target=TOWERS.find(t=>t.id===q.scopeTarget);
    if(target){const [x,z]=layout.footToHarbor(target.x,target.z);landScope.peerTarget={x,z};}
    for(const k in W.keys)if(W.keys[k])landScopeKeys.add(k);
    W.spyglass=true;clearLandScopeInput();walker.clearPlanarMotion();
    world.foot.areas?.focusLandmark?.(q.scopeTarget);
    // Release any already held aim, without making a stance/gear change.
    if(battle.tps?.st)battle.tps.st.adsHeld=false;
    document.documentElement.classList.add('dk-shore-scope');
    renderLandScope();showLandScopeActions();return true;
  }
  addEventListener('pointerdown',e=>{
    if(!landScope||e.target!==canvas||e.button!==0)return;
    if(!landScope.drag)landScope.drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    e.preventDefault();e.stopImmediatePropagation();
  },true);
  addEventListener('pointermove',e=>{
    const d=landScope?.drag;if(!d||d.id!==e.pointerId)return;
    const k=e.pointerType==='mouse'?.004:.006;
    panLandScope((e.clientX-d.x)*k,(e.clientY-d.y)*k);
    d.x=e.clientX;d.y=e.clientY;e.preventDefault();e.stopImmediatePropagation();
  },{capture:true,passive:false});
  for(const type of ['pointerup','pointercancel'])addEventListener(type,e=>{
    if(landScope?.drag?.id!==e.pointerId)return;
    landScope.drag=null;e.stopImmediatePropagation();
  },true);
  addEventListener('blur',()=>{landScopeKeys.clear();leaveLandScope(false);});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)leaveLandScope(false);});
  const deckScopeXR=()=>!!renderer.xr?.isPresenting;
  function canAdjustDeckScope(){
    return !!deckWalk?.scope&&game.state==='playing'&&!deckScopeXR()&&!anyModalOpen();
  }
  function panDeckScope(dx,dy){
    if(!canAdjustDeckScope())return;
    const W=walker.w;
    W.camYaw-=dx;
    W.pitch=Math.min(1.1,Math.max(-.35,W.pitch+dy));
    W.look=performance.now();
  }
  function showDeckScopeActions(){
    const q=deckWalk?.scope;if(!q)return;
    if(q.promptLevel!==q.level){
      const {less,more,magnification}=lookoutZoomState(q);
      q.promptLevel=q.level;
      q.actions=[{label:'LEAVE SPYGLASS · '+magnification+'×',key:'E',primary:true,pad:'A',tag:'deckScope',fn:leaveDeckScope},
        {label:'− ZOOM OUT',key:'−',pad:'X',disabled:!less,fn:()=>zoomDeckScope(-1)},
        {label:'+ ZOOM IN',key:'+',pad:'Y',disabled:!more,fn:()=>zoomDeckScope(1)}];
    }
    setActs(...q.actions);
  }
  function zoomDeckScope(direction){
    if(!canAdjustDeckScope()||!stepLookoutZoom(deckWalk.scope,direction))return false;
    showDeckScopeActions();return true;
  }
  canvas.addEventListener('wheel', e=>{
    if(!deckWalk?.scope&&!landScope)return;
    // Do not modify the walk camera's stored chase distance while scoped.
    e.stopImmediatePropagation();
    if(e.ctrlKey||e.metaKey)return; // Keep browser zoom/pinch shortcuts native.
    e.preventDefault();
    if(landScope){
      if(shoreScopeAvailable()&&scrollLookoutZoom(landScope,e)){renderLandScope();showLandScopeActions();}
    }else if(canAdjustDeckScope()&&scrollLookoutZoom(deckWalk.scope,e))showDeckScopeActions();
  },{capture:true,passive:false});
  renderer.xr?.addEventListener?.('sessionstart',()=>{leaveLandScope(false);leaveDeckScope();});
  function useDeckScope(){
    const D=deckWalk,W=walker.w;if(!D||D.scope||D.surface.lookoutNear(W)!=='spyglass')return false;
    if(deckScopeXR()){toast('USE THE SPYGLASS IN FLAT-SCREEN MODE',2200);return false;}
    const local=D.surface.deck.lookout.scope;if(!local)return false;
    D.scope={local,...focusLookoutSpyglass(camera,D.frame.scale,D.surface.deck.lookout.zoomFovs)};W.speed=0;W.jumpQ=false;
    showDeckScopeActions();
    return true;
  }
  function rideDeckLookout(down){
    if(!deckWalk||!canDeckWalk()||anyModalOpen?.())return false;
    if(!LADDERS_ON)return false;
    const D=deckWalk,W=walker.w;
    if(!D.surface.lookoutCanMount(W,down))return false;
    const stop=D.surface.lookoutRide(W,pirate.object,down,true);
    if(stop){stop.controlled=true;D.cancelLadder=stop;}
    return !!stop;
  }
  function reverseDeckLadder(){
    if(!deckWalk?.cancelLadder||!walker.w.ride||!canDeckWalk()||anyModalOpen?.())return false;
    return deckWalk.cancelLadder.reverse();
  }
  function takeHelm() {
    if(!deckWalk||deckWalk.visit||!canDeckWalk()||!deckWalk.surface.nearHelm())return false;
    return stopDeckWalk(); // Retaking a docked wheel never unmoors. Set Sail is explicit.
  }
  function deckToQuarters(){useDoor();}
  function goAshoreAt(x, z, yaw) { // [Emerly sail-around] canoe beach landing (any shore / islet)
    pirate.prepare();
    fadeTo(() => { onFoot = true; controls.enabled = false; document.documentElement.classList.add('pfp-onfoot');
      walker.enter(x, z, yaw ?? 0); crewF?.enter(paceShoreCrew); petF?.enter(walker.w); toast('ASHORE'); });
  }
  function goSwimAt(x,z,yaw,departure=null) {
    if(!on||onFoot||!P()?.alive||P().sinking||anyModalOpen?.())return false;
    pirate.prepare();onFoot=true;controls.enabled=false;document.documentElement.classList.add('pfp-onfoot');
    walker.enter(x,z,yaw);Object.assign(walker.w.joy,{on:false,x:0,y:0});
    crewF?.enter(paceShoreCrew,departure);petF?.enter(walker.w);
    return true;
  }
  function goAshore() {
    if (docking.mode !== 'docked') return; if(deckWalk)stopDeckWalk(); const b = docking.berth;
    pirate.prepare();
    // [dock-lag] GO ASHORE pressed before this berth's ashore warm ran (the moor check polls every 500 ms): warm now, at the press,
    // so the compiles / uploads land before the fade cuts to the on-foot view instead of on the first on-foot frame.
    try { if (FOOT_WARM && b?.ashore && !warmedBerths.has(b.id) && !onFoot) { prerenderView(ashorePose(b), b); warmedBerths.add(b.id); } } catch {}
    fadeTo(() => { const b=docking.berth; if (!on || docking.mode!=='docked' || !b?.ashore) return;
      onFoot = true; controls.enabled = false; document.documentElement.classList.add('pfp-onfoot');
      walker.enter(b.ashore.x, b.ashore.z, b.out ? Math.atan2(-b.out.x, -b.out.z) : b.yaw + Math.PI); // face inland
      crewF?.enter(paceShoreCrew); petF?.enter(walker.w);
      if (!sprintHinted) { sprintHinted = true; toast(touch || padActive() ? 'ASHORE<br><small>push the stick to the edge to sprint</small>' : `ASHORE<br><small>WASD walk · hold ${keyName(binds('sprint')[0])} to sprint</small>`, 2600); } });
  }
  let viewBoard=null;
  function nearbyPaintStand(b,W=walker.w){
    if(!on||!onFoot||!b||!P()?.alive||P()?.sinking||deckWalk||houses?.inHouse||shipHull?.inHull||ADM.noclip||ADM.frozen||
      battle?.me?.down||W.rest||W.air||W.body?.air||W.body?.swim||zip?.riding||ladders?.climbing||walker.freeSwim.active)return null;
    const p=world.paintStands.get(b.id);
    return paintStandReach(p,W,docking.berth,docking.mode)?p:null;
  }
  let paintStandOpening=false;
  async function usePaintStand(berthId,adminProof=null){
    const b=docking.berth;
    const workReach=()=>adminProof?adminProof()&&on&&docking.mode==='docked'&&!docking.berth?.remote&&!!P()?.alive&&!P()?.sinking:!!nearbyPaintStand(docking.berth);
    if(paintStandOpening||game.state!=='playing'||anyModalOpen()||b?.id!==berthId||!workReach())return false;
    paintStandOpening=true;
    const trigger=buttons[0], currentOwner=captureInventoryOwner(), wallet=walletSession()?.wallet;
    try {
      const {openShipPaint}=await import('../shipPaintDialog.js');
      const canWork=()=>currentOwner()&&game.state==='playing'&&docking.berth?.id===berthId&&workReach();
      const retailActive=await retailController.refresh();
      if(canWork()&&!anyModalOpen())openShipPaint(trigger,{berth:true,ship:P()?.mesh,work:{
        materialMode:retailActive,
        materialState:()=>retailController.parts(),
        installStock:(id,expectedLevel)=>canWork()?retailController.install(id,expectedLevel):false,
        recoverMaterials:async()=>canWork()&&(await retailController.recover()).status==='finished',

        allowed:canWork,
        skins:skinList,
        equipped:()=>ctx.pvp()?.profile?.skins?.equipped||'classic',
        equipSkin:async id=>{
          if(!canWork())return false;
          const {getShopProvider}=await import('../islandShop.js');
          if(!canWork()||!skinList().some(s=>s.id===id))return false;
          const profile=ctx.pvp()?.profile;
          if(!profile)return false;
          try{await getShopProvider()?.equip('skin',id);}catch{}
          return profile.skins?.equipped===id;
        },
        installUpgrade:async(id,expectedLevel)=>{
          if(!canWork())return false;
          const {installBerthUpgrade}=await import('../shop.js');
          if(!canWork())return false;
          const ok=installBerthUpgrade(id,expectedLevel,canWork);
          // Same existing save path as the old shipwright, persisted now so
          // returning to title or a reload cannot lose an installed tier.
          if(ok)dispatchEvent(new CustomEvent('pfp-save-now'));
          return ok;
        },
        painted:()=>{if(!adminProof&&canWork())story?.painted?.();},
        decor:()=>cabinDecorStyle(wallet),
        decorSaved:id=>cabinDecorSaved(wallet)===id,
        setDecor:id=>canWork()&&setCabinDecorStyle(P()?.mesh,id,wallet)
      }});
      return !!document.querySelector('.ship-paint[open]');
    }catch(e){console.warn('[ship paint stand]',e);toast('The paint stand could not open.');return false;}
    finally{paintStandOpening=false;}
  }

  // Owner shortcuts open existing dialogs only; no grants or alternate
  // purchase path. The workshop keeps own-berth, live hull and account fences.
  async function adminPersonalTool(key){
    if(!['workshop','parrots'].includes(key))return {ok:false,error:'Unknown tool.'};
    const same=captureInventoryOwner(), player=pvp=>pvp?.where==='harbor'&&!pvp.spectating;
    const inHarbor=()=>same()&&on&&game.state==='playing'&&player(ctx.pvp?.())&&!!P()?.alive&&!P()?.sinking&&!ADM.frozen;
    if(!inHarbor()||anyModalOpen())return {ok:false,error:'Enter Harbor first and close other dialogs.'};
    const status=await invApi('admin_status').catch(()=>null);
    if(!status?.ok||status.owner!==true||!inHarbor()||anyModalOpen())return {ok:false,error:'Owner verification required.'};
    if(key==='workshop'){
      if(docking.mode!=='docked'||!docking.berth||docking.berth.remote)return {ok:false,error:'Moor your own ship at its berth first.'};
      return await usePaintStand(docking.berth.id,inHarbor)?{ok:true}:{ok:false,error:'Ship workshop unavailable.'};
    }
    if(!walkableParrotPanel)return {ok:false,error:'Parrot cage is loading. Try again.'};
    walkableParrotPanel.open();
    return {ok:walkableParrotPanel.isOpen===true,error:'Parrot cage unavailable.'};
  }

  function crewOrderAvailable(){return !!(on&&onFoot&&harborOn()&&!deckWalk&&!ctf?.mine?.()&&crewF?.active&&!battle.me.down&&
    crewF.list.some(c=>!c.spectating)&&!walker.w.swim&&!walker.w.ride&&!restPosed());}
  function crewMenu(){
    const items=[{t:'Follow',i:'⚓',order:'follow'},{t:'Hold here',i:'✋',order:'hold'},
      {t:'Attack',i:'⚔',order:'attack'},{t:'Protect captain',i:'🛡',order:'protect'},{t:'Regroup',i:'⚓',order:'regroup'}];
    if(docking.mode==='docked'&&docking.berth&&!docking.berth.remote)items.splice(2,0,{t:'Return to berth',i:'↩',order:'return'});
    return items;
  }
  function issueCrewOrder(order){
    if(!crewOrderAvailable())return false;
    // Movement commands affect the same local bodies only. The existing
    // combat commands and all weapon/damage decisions remain unchanged.
    if(order==='follow'||order==='hold'||order==='return'){
      const s=P(),b=docking.berth;
      const destination=order==='return'&&docking.mode==='docked'&&b&&!b.remote&&s?.alive?{
        point:b.ashore,yaw:b.yaw,valid:()=>P()===s&&s.alive&&!s.sinking&&docking.mode==='docked'&&docking.berth===b
      }:null;
      if(!crewF.movementOrder(order,destination)){
        toast(order==='return'?'CREW · NO SAFE ROUTE TO BERTH':'CREW · WAIT UNTIL ASHORE',1400);return false;
      }
      toast(order==='follow'?'CREW · FOLLOW':order==='hold'?'CREW · HOLD HERE':'CREW · RETURN TO BERTH',1400);return true;
    }
    if(!shoreCombat.command(order))return false;
    crewF.movementOrder('follow');
    toast(order==='attack'?'CREW · ATTACK HOSTILE ENEMIES':order==='protect'?'CREW · PROTECT CAPTAIN':'CREW · REGROUP',1400);return true;
  }
  function replenishOwnCrew(mesh){
    const own=P();if(!own?.alive||own.sinking||own.mesh!==mesh||deckWalk?.visit)return false;
    return crewF?.recoverShore?.()||false;
  }
  function boardLocal(instant){
    const s=P(),W=walker.w,boat=canoe?.state;
    const source=onFoot?W:{x:boat?.cx??s.x,y:boat?.y??s.mesh.position.y,z:boat?.cz??s.z};
    replenishOwnCrew(s.mesh);goAboard(instant,{ship:s.mesh,x:source.x,y:source.y,z:source.z});
  }
  function goAboard(instant = false, from = null) {
    const fin = () => { leaveLandScope(); tavern?.reset(); if(deckWalk)stopDeckWalk(); deckReturn=false; onFoot = false; pirate.object.userData.emote = null; for (const c of crewF?.list || []) c.p.object.userData.emote = null; mm?.cancelDive(); showFreeSwim(false); walker.exit(); crewF?.exit(); petF?.exit(); pillyF?.exit(); // [Raul emotes] no half-played emote next time ashore
      closeBoard(); document.documentElement.classList.remove('pfp-onfoot'); controls.enabled = true; ctx.camReset();
      viewBoard=from?{...from,t:game.t}:null;
    };
    if (instant) fin(); else fadeTo(fin);
  }
  function setSail() { if (docking.setSail(P())) { const s = P(); s.anchor = false; s.sail = 1; toast('SET SAIL!'); } }
  function weighAnchor() {
    const s = P(); if (!s?.alive || !s.anchor) return;
    if (docking.mode === 'docked') return; // moored ships use SET SAIL
    s.anchor = false; if (s.sail === 0) s.sail = 1; s._offshore = false; toast('⚓ ANCHOR WEIGHED · SET SAIL!', 1600);
  }
  function enterHull() {
    if (!shipHull || shipHull.inHull) return;
    if (onFoot) return; // only from aboard (docked or anchored)
    const s = P(); if (!s?.alive) return;
    const fromDock = docking.mode === 'docked';
    const fromSea = docking.mode === 'sea' && !!s.anchor;
    if (!fromDock && !fromSea) return;
    if (canoe?.mode === 'canoe' || canoe?.mode === 'beached' || canoe?.mode === 'afloat') return;
    // [t1769u] anti-combat-log: hatch sealed for 8s after taking ship damage
    if ((game.t || 0) - lastHitT < HULL_COMBAT_LOCK_S) {
      toast('Hull hatch battened down during combat!', 1800); return;
    }
    const ax = s.x, az = s.z, ayaw = s.yaw;
    if(s.mesh?.userData?.captainRoute?.plan){
      if(startDeckWalk(fromSea)&&fromSea){
        toast('WALK TO THE CABIN DOORS');
      }
      return;
    }
    pirate.prepare();
    fadeTo(() => {
      onFoot = true; controls.enabled = false; document.documentElement.classList.add('pfp-onfoot');
      try { walker.enter(s.x, s.z, s.yaw); } catch {}
      crewF?.exit?.(); petF?.exit?.(); pillyF?.exit?.();
      shipHull.enter({ from: fromDock ? 'dock' : 'sea', ax, az, ayaw, berthId: docking.berth?.id || null, skipFade: true });
    });
  }
  function leaveHull(opts = {}) {
    if (!shipHull?.inHull) return;
    shipHull.leave((ctx) => {
      const s = P();
      // Put player back aboard in the exact state they entered from
      onFoot = false; pirate.object.userData.emote = null;
      for (const c of crewF?.list || []) c.p.object.userData.emote = null;
      mm?.cancelDive(); showFreeSwim(false); walker.exit(); crewF?.exit(); petF?.exit(); pillyF?.exit();
      document.documentElement.classList.remove('pfp-onfoot', 'pfp-inhull', 'pfp-inhouse');
      controls.enabled = !opts.keepControlsOff;
      if (s) {
        if (ctx?.from === 'sea' && Number.isFinite(ctx.ax)) {
          s.x = ctx.ax; s.z = ctx.az; s.yaw = Number.isFinite(ctx.ayaw) ? ctx.ayaw : s.yaw;
          s.speed = 0; s.sail = 0; s.turn = 0; s.anchor = true; s._offshore = false; s._canoeAway = false;
        } else {
          // docked: stay moored at berth
          s.speed = 0; s.sail = 0; s.turn = 0; s.anchor = true;
        }
      }
      if(deckReturn || !opts.keepControlsOff){deckReturn=false;if(ctx?.from==='dock')startDeckWalk();}
    }, opts);
  }
  function enterHullForTut() {
    if (shipHull?.inHull) { try { shipHull.camHold = true; } catch {} return true; }
    if (onFoot) return false;
    const s = P(); if (!s?.alive) return false;
    const fromDock = docking.mode === 'docked';
    const fromSea = docking.mode === 'sea' && !!s.anchor;
    if (!fromDock && !fromSea) return false;
    if (canoe?.mode === 'canoe' || canoe?.mode === 'beached' || canoe?.mode === 'afloat') return false;
    const ax = s.x, az = s.z, ayaw = s.yaw;
    pirate.prepare();
    onFoot = true; controls.enabled = false; document.documentElement.classList.add('pfp-onfoot');
    try { walker.enter(s.x, s.z, s.yaw); } catch {}
    crewF?.exit?.(); petF?.exit?.(); pillyF?.exit?.();
    const ok = shipHull.enter({ from: fromDock ? 'dock' : 'sea', ax, az, ayaw, berthId: docking.berth?.id || null, skipFade: true });
    try { shipHull.camHold = true; } catch {}
    return !!ok || !!shipHull.inHull;
  }
  function leaveHullForTut() { leaveHull({ skipFade: true, keepControlsOff: true }); }
  // [island-rework] what an area activity may do to you: a toast, or put you back at a spot (trap runs). Foot-frame coords.
  // [fish2] + your pirate for the fishing dock (js/island/areas/fishing2.js): where you stand / face in the foot frame, turn you, a body pose, its sounds
  const FOOT_YAW = (() => { const a = layout.footToHarbor(0, 0), b = layout.footToHarbor(1, 0); return Math.atan2(-(b[1] - a[1]), b[0] - a[0]); })();
  const areaFish = { me: () => (onFoot ? { y: walker.w.y, grounded: !walker.w.air && !walker.w.swim && !walker.w.ride, yaw: walker.w.yaw - FOOT_YAW,
    fishAllowed: confirmedRod()&&!anyModalOpen()&&!walker.w.swim && !walker.w.air && !walker.w.ride && !houses?.inHouse && !shipHull?.inHull && !(battle.me.down > 0) } : null), face(yaw) { if (onFoot && Number.isFinite(yaw)) walker.w.yaw = yaw + FOOT_YAW; },
    camYaw: () => walker.w.camYaw - FOOT_YAW, emote(e) { if (!onFoot) return; if (e < 0) { const m = pirate.object.userData.emote; if (m) m.live = false; } else pirate.emote?.(e); }, sfx: (k, a) => ctx.sfx?.fish?.(k, a),
    rumble: (w, s, ms) => padRumble(w, s, ms), key: () => (padActive() ? '▶' : touch ? 'TAP' : fishingKeyLabel()) }; // [fish2] the reel bar says the button you use
  const areaApi = { ...areaFish, toast: (m, ms) => toast(m, ms), teleport(fx, fz, yaw) { const [x, z] = layout.footToHarbor(fx, fz), w = walker.w; w.x = x; w.z = z; if (yaw !== undefined) { w.yaw = yaw; w.camYaw = yaw; } w.y = world.ground(x, z); walker.snapCam?.(); },
    findReceiptIdentity:()=>ctx.pvp?.()?.myId??null,
    // [castle-flag-daily] fort mast claims holder daily gold (server holder_claim unchanged)
    holder: () => { const h = ctx.pvp?.()?.holder; return h ? { on: !!h.on, claimed: !!h.claimed, checked: !!h.checked } : null; },
    claimDaily: () => { const pv = ctx.pvp?.(); if (!pv?.claimHolderGold) return Promise.reject(new Error('pvp offline')); return pv.claimHolderGold({ fromFlag: true, quiet: true }); } };
  // [Timothy] THE GOLDEN DOUBLOON CASINO (#47): the four tables inside the hall open the casino UI (js/casino/ui.js, loaded on first use).
  // Live: the server plays every hand (pvp.inv.call('casino_play')) and its gold is the gold; ?casinoqa=1 / no server casino = the practice table.
  function openCasino(gameId) {
    if (walker.w.eyeRay?.immersive) { toast('CASINO TABLES REQUIRE FLAT-SCREEN VIEW', 2600); return; }
    // [v666] a phone that picked up a half-updated cache (or lost the connection for a moment) could fail to load the casino: try once more with a fresh copy before giving up, and say why
    const load = () => import('../casino/ui.js').catch(() => import('../casino/ui.js?r=' + Date.now()));
    load().then(m => {
      casinoUi ||= m.createCasinoUi({ pvp: () => ctx.pvp(), bjScope:adminPreferenceScope, bjCurrent:captureInventoryOwner, getGold: () => (game.gold | 0), tableView: { camera, canvas, walker, lock: (on) => { try { joy.style.visibility = on ? 'hidden' : ''; } catch {} } }, /* [Emerly v654] LIVE ROULETTE: the camera flies over the real table */
        setGold: (g, meta) => { const pv = ctx.pvp?.(); if (meta?.fromServer && pv?.serverGold) { try { pv.serverGold(g, meta); } catch {} } /* [v342] the server already moved it: re-base, never sync it twice */ else { game.gold = Math.max(0, Math.min(1e7, Math.floor(+g || 0))); try { pv?.save?.({ now: true, force: true }); } catch {} } try { ctx.updateHud?.(); const el = document.getElementById('gold'); setGoldText(el, heldGold(game.gold)); } catch {} },
        sfx: (k) => { const f = { win: ctx.sfx?.coin, card: ctx.sfx?.equip, dice: ctx.sfx?.equip, spin: ctx.sfx?.equip }[k]; f?.(); } });
      for (const code of ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Space']) { try { walker.onKey({ code, preventDefault() {}, stopPropagation() {} }, false); } catch {} }   // no walking off while seated
      casinoUi.open(gameId);
    }).catch(e => { console.warn('[casino] ui failed', e); const why = String((e && e.message) || e || '').replace(/[<>&]/g, '').slice(0, 70); toast('THE CASINO IS CLOSED RIGHT NOW' + (why ? '<br><small>' + why + '</small>' : ''), 3600); });
  }
  function interact(q) {
    if (q.src?.id==='lagoon_fish'&&!confirmedRod())return;
    if (walker.freeSwim.active || landScope) return;
    if (q.kind==='spyglass'||q.id==='fort_spyglass'||q.src?.id==='fort_spyglass'){useLandScope(q);return;}
    const pv = ctx.pvp(), t = game.t;
    if ((q.id === JUNGLE_CHEST_ID || q.src?.id === JUNGLE_CHEST_ID) && !jungleRun.canOpen(t)) { toast(JUNGLE_LOCK_NOTE,3200); return; }
    if(q.kind==='voyage_offer'){story?.talk();return;}
    if(sideStory?.interact(q))return;
    if (q.kind === 'idol_shard') { idolShards?.pick(q); return; } // [story-missions] today's map shard -> pfp-find (the server decides)
    if (q.mm) { mm?.interact(q); return; } // [v349 money-makers]
    const casinoGame = casinoInteract(q.src || q.kind); if (casinoGame) { openCasino(casinoGame); return; }
    if (q.src?.area) { const m = world.foot.areas?.activate(q.src, t, areaApi); Promise.resolve(m).then(msg => { if (msg) toast(msg, 3200); }).catch(() => {}); return; } // [island-rework] area activities (+ [castle-flag-daily] async holder claim at fort_flag)
    if (q.kind === 'zipline') { zip?.start(q); return; } // [Emerly zipline]
    switch (q.kind) {
      case 'arena': plaza.openBoard(); break; // One board; Storm Hunt and Arena entry remain separate.
      case 'pumpfun': pumpfun.open(); break;
      case 'referral': openReferral(); break; // [pumpfun-app-sign] Get the pump.fun app plaques
      case 'token': plaza.openToken(q.sym); break;
      case 'cannon': if (walker.w.carryK) toast('📦 YOUR HANDS ARE FULL',1100); else battery?.fire(q,walker.w); break; // [Timothy] headland gun; [v171] live: hits AI + pirate ships (pvp.batteryStep)
      case 'exchange': plaza.openToken('SUNK'); break;
      case 'squadhall': if (pv?.lob?.state === 'harbor' && pv.mode !== 'squads') pv.setMode?.('squads'); if (squadHall) squadHall.open(); else openBoard(); break; // [squad-hall]
      case 'retail': void openRetailRack(q);break;
      case 'forge': void openBlacksmith();break;
      case 'shop': if (q.open === 'upgrades') { toast('SHIP UPGRADES · Visit your own berth workshop.', 2400); break; } // [v146] the UPGRADE SHOP storefront: straight to the upgrades panel (its own shop: never the skins grid)
        Promise.resolve(window.openShop ? window.openShop({ vendor: q.vendor || 'shop', tab: q.tab || (q.vendor === 'clothes' ? 'gear' : 'skins'), slot: q.slot, title: q.title, from: 'island' }) : false) // [Emerly] q.tab / q.title: SWORD SHOP / MUSKET SHOP
        .then(ok => { if (!ok) toast('THE SHOP IS CLOSED RIGHT NOW<br><small>check your connection and try again</small>', 2400); }); break;
      case 'tavern': if (layout.CO?.SHOW_TAVERN) toast('THE TAVERN<br><small>daily claim moves here soon</small>', 2200); break; // [hide-tavern]
      case 'bounties': if (mm) mm.openBoard(); else if (layout.CO?.SHOW_BOUNTY_BOARDS) toast('BOUNTY BOARD<br><small>opening soon</small>', 2200); break; // [v349 money-makers] the WANTED board (contracts + live bounties)
      case 'stall': toast(`${q.id === 'stall_red' ? 'THE TAILOR' : 'CURIOS'} · COMING SOON<br><small>${q.id === 'stall_red' ? 'hats, clothes + eye patches' : 'parrots, hooks + treasure maps'} for Booty</small>`, 2400); break; // [v102] gear: no model on the pirate yet
      case 'dig': case 'cave': treasure.dig(q, t).then(h => { if (!h) toast(q.label); }); break; // [v122] server digs (the cave needs a legendary map)
      default: toast(q.label);
    }
  }
  // capture-phase keys: E = the main prompt, W = SET SAIL while moored; on foot the walker eats movement / fire keys
  const onKeyDown = (e) => {
    if(sharedRaid?.active){
      const target=e.target;if(target?.closest?.('input,textarea,select,[role="textbox"]')||target?.isContentEditable||anyModalOpen?.()||(target?.closest?.('button')&&['Space','Enter'].includes(e.code)))return;
      if(e.ctrlKey||e.metaKey||e.altKey)return;
      if(e.code==='KeyE'){if(!e.repeat)sharedRaid.leave();}
      else if(e.code==='KeyR'){if(!e.repeat)fireRaid();}
      else if(isKey('weapon',e.code)||e.code==='KeyQ'){if(!e.repeat)selectRaidWeapon();}
      else if(e.code==='Digit1'){selectRaidWeapon('strike');}
      else if(e.code==='Digit2'){selectRaidWeapon('shot');}
      else if(!walker.onKey(e,true))return;
      walker.w.jumpQ=false;e.preventDefault();e.stopImmediatePropagation();return;
    }
    if (e.target?.closest?.('.pfp-language')) return;
    if (e.isTrusted && (e.code==='Space'||e.code==='Enter') && e.target?.closest?.('#dk-acts button:not([hidden]):not(:disabled)')) {
      if(e.repeat)e.preventDefault();
      return; // the focused native action button owns its activation key
    }
    if(!landScope&&landScopeKeys.has(e.code)){
      if(e.repeat){e.preventDefault();e.stopImmediatePropagation();return;}
      landScopeKeys.delete(e.code); // fresh press after focus loss
    }
    if(landScope){
      if(e.ctrlKey||e.metaKey||e.altKey||e.code==='Tab')return;
      if(e.target?.closest?.('#dk-acts button')&&['Space','Enter'].includes(e.code))return;
      landScopeKeys.add(e.code);
      const zoom=lookoutZoomKey(e.code);
      if(zoom){if(!e.repeat)zoomLandScope(zoom);}
      else if(['KeyE','KeyQ','Escape'].includes(e.code)){if(!e.repeat)leaveLandScope();}
      else if(e.code.startsWith('Arrow')){
        panLandScope(e.code==='ArrowRight'?.045:e.code==='ArrowLeft'?-.045:0,e.code==='ArrowDown'?.038:e.code==='ArrowUp'?-.038:0);
      }
      e.preventDefault();e.stopImmediatePropagation();return;
    }
    if(story?.showing?.())return;
    if(story?.offerOpen&&e.code==='Escape'){story.dismissOffer();e.preventDefault();e.stopImmediatePropagation();return;}
    if (rosterPanel?.open || tavern?.modal) return;
    if (sideStory?.cardOpen || document.documentElement.classList.contains('mg-on')) return;
    if (!on || (!casinoUi?.isOpen && e.target?.tagName === 'INPUT') || treasure.isOpen || ADM.frozen) return; // [admin-menu] frozen: no E / Q // [v145] the treasure map closes on its own keys (Esc / M)
    if ((document.getElementById('crew-room')?.classList.contains('on') || window.PFP_PETS?.isOpen)) return; // dressing owns gameplay keys
    if (casinoUi?.isOpen) { const used = casinoUi.onKey(e); e.stopImmediatePropagation(); if (used !== false) e.preventDefault(); return; } // [Timothy] the casino table has the keys (Esc closes)
    if(e.target?.closest?.('#story-obj,#first-voyage-journal')&&['Space','Enter','Escape'].includes(e.code))return;
    if (e.target?.id === 'px-mic' && (e.code === 'Space' || e.code === 'Enter')) return; // native focused mic activation
    if (squadHall?.isOpen || squadHall?.noteOpen) return; // the hall owns native Tab, Space, arrows and Escape
    if (houses?.storageOpen && e.target?.closest?.('#hs-panel')) return; // Storage owns its keys, including Escape.
    if (inventory?.isOpen && (e.target?.closest?.('#inv-panel, #pfp-dom-confirm, #iv-pick, #iv-pick-ok') || document.getElementById('pfp-dom-confirm')) &&
        !isKey('inventory', e.code)) return; // Inventory owns navigation, text input and Escape.
    if (document.querySelector('.ship-paint[open]')) return; // native paint dialog owns Tab/Escape and its buttons
    if (imap.isOpen && (e.code === 'Escape' || isKey('map', e.code))) { imap.close(); e.stopImmediatePropagation(); e.preventDefault(); return; }
    if (isKey('map', e.code) && !e.repeat && game.state === 'playing' && !document.documentElement.classList.contains('dk-board')) { openIsleMap(); e.stopImmediatePropagation(); e.preventDefault(); return; }
    // The open chart owns focus: do not let the capture-phase walker swallow native key-button Space/Enter.
    if (imap.isOpen) return;
    // [v339] I = Inventory (Harbor); ignore while typing / other modals that own keys
    if (isKey('inventory', e.code) && !e.repeat && game.state === 'playing' && inventory) {
      if (inventory.isOpen) inventory.close();
      else if (!anyModalOpen?.()) inventory.open('bag');
      e.stopImmediatePropagation(); e.preventDefault(); return;
    }
    if (e.code === 'Escape' && inventory?.isOpen) { // [v350 t1840u] B/Esc cancels MOVE/SPLIT first, then closes the panel
      if (inventory.dismissItemMenu?.()) { e.stopImmediatePropagation(); e.preventDefault(); return; }
      const cancel = document.querySelector('#inv-panel.on [data-a="cancelmove"]');
      if (cancel) { cancel.click(); e.stopImmediatePropagation(); e.preventDefault(); return; }
      inventory.close(); e.stopImmediatePropagation(); e.preventDefault(); return; }
    if (e.code === 'Escape' && document.getElementById('pvp-harbor')?.classList.contains('hb-modal-open')) {
      document.getElementById('pvp-harbor').classList.remove('hb-modal-open'); e.stopImmediatePropagation(); e.preventDefault(); return;
    }
    if (e.code === 'Escape' && houses?.storageOpen) { houses.closeStorage(); e.stopImmediatePropagation(); e.preventDefault(); return; }
    if (e.code === 'Escape' && document.documentElement.classList.contains('dk-board')) { closeBoard(); e.stopImmediatePropagation(); e.preventDefault(); return; }
    if (game.state !== 'playing') return;
    // [v339] Build Mode owns Q/E to rotate props — never fire actA/actB or broadsides
    if (document.documentElement.classList.contains('pfp-tedit') || document.querySelector('#te-bar')?.offsetParent) {
      if (e.code === 'KeyE' || e.code === 'KeyQ') return;
    }
    let used = false;
    if (e.code === 'KeyQ') {
      const target = e.target;
      if (target?.tagName === 'TEXTAREA' || target?.isContentEditable || target?.closest?.('[role="textbox"]') ||
          document.documentElement.classList.contains('pfp-chat-open') || anyModalOpen()) return;
      // Action identity is independent of slot, key glyph, HUD text and weapon bindings.
      // Claim the key before the walker and on-foot stance listeners can see it.
      if (onFoot && !deckWalk) {
        const choices = [actA, actB, actC, actD];
        const slot = choices.findIndex(a => a?.tag === 'dockSkin' && a.key === 'Q' && !a.disabled && a.fn);
        if (slot >= 0 && !buttons[slot].hidden && buttons[slot].getClientRects().length &&
            getComputedStyle(buttons[slot]).visibility === 'visible') {
          e.stopImmediatePropagation(); e.preventDefault();
          if (!e.repeat) press(choices[slot]);
          return;
        }
      }
    }
    if((e.code==='KeyF'||e.code==='KeyR')&&sharkPunchPrompt()){if(!e.repeat)defendShark();e.preventDefault();e.stopImmediatePropagation();return;}
    if(e.code===fishingKeyFor()&&confirmedRod()&&!anyModalOpen()&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&
       !['INPUT','TEXTAREA','SELECT'].includes(e.target?.tagName)&&!e.target?.isContentEditable&&!e.target?.closest?.('[role="textbox"]')&&
       !document.documentElement.classList.contains('pfp-chat-open')){
      const legacy=[actA,actB,actC,actD].find(a=>a?.tag==='dockFish'&&!a.disabled);
      const pole=portableRod?.label()&&portableContext();
      if(pole||legacy){
        if(!e.repeat){if(pole&&(portableRod.phase!=='idle'||!legacy))portableRod.press();else if(legacy)press(legacy);}
        e.preventDefault();e.stopImmediatePropagation();return;
      }
    }
    const inCanoe = canoe?.mode === 'canoe'; // [v314] in the canoe the big ship never hears these keys
    const inHull = !!shipHull?.inHull;
    if(deckWalk){
      if(deckWalk.scope&&!anyModalOpen()){
        const zoom=lookoutZoomKey(e.code);
        if(zoom&&(e.ctrlKey||e.metaKey||e.altKey))return;
        // Keep Space/Enter on a focused touch/pointer button accessible.
        if(e.target?.closest?.('#dk-acts button')&&(e.code==='Space'||e.code==='Enter'))return;
        if(zoom||e.code==='Escape'||e.code==='KeyE'||e.code==='KeyQ'){
          if(!e.repeat){
            if(zoom)zoomDeckScope(zoom);else leaveDeckScope();
          }
          e.preventDefault();e.stopImmediatePropagation();return;
        }
      }
      if(deckWalk.cancelLadder&&!deckWalk.cancelLadder.controlled&&walker.w.ride&&['KeyS','ArrowDown'].includes(e.code)){if(!e.repeat)reverseDeckLadder();used=true;}
      else if(e.repeat&&(e.code==='KeyE'||e.code==='KeyQ'||e.code==='KeyH'))used=true;
      else if(e.code==='KeyE'){if(actA?.tag!=='portableFish'&&actA?.tag!=='dockFish')press(actA);used=true;}
      else if(e.code==='KeyQ'){
        if(!leaveDeckScope()){
          if(actB?.key==='Q')press(actB);
          else if(!deckWalk.visit&&!walker.w.ride&&deckWalk.surface.nearHelm())takeHelm();
        }
        used=true;
      }
      else if(e.code==='KeyH'){deckToQuarters();used=true;}
      else if(crouchInput.keyDown(e))used=true;
      else used=walker.onKey(e,true);
      if(used){e.preventDefault();e.stopImmediatePropagation();}
      return;
    }
    if (firstDockHelm() && (e.code === 'KeyQ' || e.code === 'KeyE' || e.code === 'KeyH' || isKey('sailUp', e.code))) {
      const target = e.target;
      if (target?.matches?.('textarea, select, [role="textbox"]') || target?.isContentEditable ||
          document.documentElement.classList.contains('pfp-chat-open') || anyModalOpen()) return;
      e.preventDefault(); e.stopImmediatePropagation();
      if (e.code === 'KeyE') { if (!e.repeat) exitDockHelm(); }
      else if (isKey('sailUp', e.code)) setSail();
      return;
    }
    // [pad-parity] S / Down reverse on the zipline; V belongs only to view.
    if(e.code==='KeyZ'&&actD?.key==='Z'&&actD.label==='EXIT HELM'&&!anyModalOpen()){if(!e.repeat)press(actD);e.preventDefault();e.stopImmediatePropagation();return;}
    if (e.code === 'KeyQ' && actD?.key === 'Q' && actD.tag !== 'dockSkin') { if (!e.repeat) press(actD); used = true; } else
    if (e.code === 'KeyQ' && (onFoot || inCanoe || inHull) && actB?.key === 'Q' && actB.tag !== 'dockSkin') { if (!e.repeat) press(actB); used = true; } else
    if (e.code === 'KeyE') { if (!e.repeat && actA && actA.key === 'E') { press(actA); used = true; } else if (onFoot || inCanoe || inHull) used = true; }
    else if (e.code === 'KeyH' && !e.repeat && ((actC && actC.key === 'H') || (!onFoot && !inCanoe && (docking.mode === 'docked' || (docking.mode === 'sea' && P()?.anchor))))) { if (actC?.key === 'H') press(actC); else enterHull(); used = true; }
    else if ((e.code === 'KeyW' || e.code === 'ArrowUp') && !onFoot && !inCanoe && !inHull && docking.mode === 'docked' && !firstDockHelm()) { setSail(); used = true; }
    else if ((e.code === 'KeyW' || e.code === 'ArrowUp') && !onFoot && !inHull && docking.mode === 'sea' && P()?.anchor && actC?.key === 'W') { press(actC); used = true; }
    else if (inCanoe) { if (canoe.onKey(e, true)) used = true; }
    else if (onFoot && crouchInput.keyDown(e)) used = true;
    else if (onFoot && walker.onKey(e, true)) used = true;
    else if (!onFoot && docking.mode !== 'sea' && ['KeyA', 'KeyD', 'ArrowLeft', 'ArrowRight', 'KeyS', 'ArrowDown', 'Space'].includes(e.code)) used = true; // moored / easing: no helm
    if (used) { e.stopImmediatePropagation(); e.preventDefault(); }
  };
  const onKeyUp = (e) => { landScopeKeys.delete(e.code); if (on && (onFoot || deckWalk)) walker.onKey(e, false); canoe?.onKey?.(e, false); };
  addEventListener('keydown', onKeyDown, true); addEventListener('keyup', onKeyUp, true);

  // ---------- per frame (main.js: after pvp.update, before floatShip) ----------
  // [v330 perf] write-on-change DOM pill (display / class / text); other code that sets style.display = 'none' directly is respected
  function pill(el, show, cls = '', txt = null) { if (!el) return; const d = show ? 'block' : 'none'; if (el.style.display !== d) el.style.display = d; if (!show) return;
    if (el.className !== cls) el.className = cls; if (txt !== null && el.textContent !== txt) el.textContent = txt; }
  let lastCrewAshore=game.worldCrewAshore!==false, crewReturnPending=false;
  function ship(dt) {
    undoWetRopeDraw();
    if (on) tickHarborTutorialStart();
    const want = inHarbor() || (on && game.mode === 'pvp' && ctx.pvp()?.where === 'harbor' && game.state !== 'title'); const was = on; setOn(want);
    sharedRaid.tick();arrivalView.tick(dt);if(!sharedRaid.active)raidView.tick(dt);if(on&&inHarbor()&&!document.hidden)raidRewards.tick();
    if(sharedRaid?.active){
      const frame=raidView.selfFrame();
      if(frame){walker.raidFrame(frame,dt);battle.raidPresent(dt,pirate,frame,raidWeapon);}
      raidView.tick(dt);pill(safeTag,false);pill(isleSafeTag,false);setActs(null,null);fnet.tick(dt);
      return; // NO normal local movement/combat/loot/mission/crew simulation in raid.
    }

    if(landScope){
      const q=landScope,W=walker.w;
      if(!shoreScopeAvailable()||deckScopeXR()||battle.me.hp<q.hp||armorOf(battle.me)<q.armor||Math.hypot(W.x-q.sx,W.y-q.sy,W.z-q.sz)>.25)leaveLandScope(false);
      else {q.hp=battle.me.hp;q.armor=armorOf(battle.me);}
    }
    // [v105] HARBOR SPECTATE: show + stream the whole coast island (terrain chunks / LOD follow the spectate camera); no docking or walking
    const view = !on && game.mode === 'pvp' && !!ctx.pvp()?.specHarbor && game.state !== 'title'; if (view !== viewing) { if(!view)fnet.clearSpectator();viewing = view; world.root.visible = view || on; setZone(view || on); harborExtras(view || on); }
    // Stream actual terrain/buildings even with no live Harbor connection.
    if(view)try{world.update(camera.position,game.t,game.storm||0,camera,reveal.allow);}catch(e){console.warn('[spectator world]',e);}
    treasure.tick(); const pulseNow = performance.now(); getPulse()?.tick(pulseNow); squadHall?.tick?.(pulseNow); if (friends) { friends.tick(pulseNow); if (!frPickerHooked) hookFriendsPicker(); } // [v356 friends] + [scale-free] shared pulse
    buildingMarker.update(imap.pin, on && !!P()?.alive);
    idolShards?.tick(dt, game.t); sideStory?.tick(dt); chapterTick(dt); // [story-missions] contacts, beacon, objective HUD (hides itself off the harbor)
    sampleScuba();
    if (!on) { if(view){const spec=ctx.pvp()?.spec;fnet.tickSpectator(dt,{x:P().x,z:P().z,id:spec?.mode==='manual'||spec?.mode==='leader'?spec.target:null});} islandPirates?.tick(dt,false); portableRod?.reset(); equipmentShopChecked=false; patrol?.clear(); stands.clear(); return; }
    const s = P(), now = game.t; uTime.value = now;
    if(s?.alive&&!s.sinking)maintainCrewRoster(s);
    // [Emerly sail-around] canoe / offshore-anchor tick (owns camera while paddling)
    // A world snapshot may arrive during a walk, deck transfer, or canoe ride.
    // Recall the same persistent roster, preserving each slot's stored health.
    if(game.worldCrewAshore===false){
      crewReturnPending=false;
      if(crewF?.active){shoreCombat.clear();crewFight.clear();crewF.recall();}
    }else{
      if(!lastCrewAshore)crewReturnPending=true;
      if(crewReturnPending&&crewF&&!crewF.active&&!deckWalk&&s?.alive&&!s.sinking&&game.state==='playing'){
        if(canoe?.mode==='canoe'){crewF.enterCanoe();crewReturnPending=false;}
        else if(onFoot&&!walker.w.air&&!walker.w.ride&&!walker.w.body?.air){
          crewF.enter(paceShoreCrew);crewReturnPending=false;
        }
      }
      if(crewF?.active||deckWalk||(!onFoot&&canoe?.mode!=='canoe'))crewReturnPending=false;
    }
    lastCrewAshore=game.worldCrewAshore!==false;
    const canoeCam = canoe?.tick(dt, { s, onFoot, W: walker.w, joy: walker.w.joy, camera, controls, pirateObj: pirate.object }); // [v314] the canoe reads its own keys
    if((!was||s.alive&&!wasAlive)&&s.alive){
      canoe?.clearAll?.(s,controls);
      if(s._wakeInQuarters){goAboard(true);queueQuartersWake(s);}
      else spawnNow(s);
    }
    wasAlive=!!s.alive;
    // Leave the first visible mooring frame to the ship. A hidden tab,
    // spectator, other room or destroyed ship cannot keep spawning followers.
    if (!helmFrames && !pierBusy() && was && s.alive && !s.sinking && !document.hidden && game.state === 'playing' &&
        (crewF?.active || docking.mode === 'docked' || (deckWalk?.atSea&&!deckWalk.visit) || (docking.mode==='sea'&&s.anchor&&now-combatT>6))) crewF?.prepareNext(reveal.allow);
    if (hidden() && docking.fresh()) docking.st.spawnAt = performance.now(); // [v157] the clash grace starts when the name card closes
    { const cd = Math.max(s.cd?.port || 0, s.cd?.star || 0); if (lastHp !== null && s.hp < lastHp - 0.01) { combatT = now; lastHitT = now; } else if (cd > lastCd + 0.05) combatT = now; lastHp = s.hp; lastCd = cd;
      const b = (mapSt.ai || []).some(e => e.boss); if (bossOn && !b) treasure.soon(6000); bossOn = b; } // a boss just sank: its map drop shows soon
    if (restPosed() && (!s.alive || s.sinking || lastHitT === now)) standUp('hit'); // [bed-desk] a hit / your ship sinking = up out of the bunk / chair
    if (!s.alive) { s._wakeInQuarters=false; if(deckWalk)stopDeckWalk();allowVisitors=false; if (docking.mode !== 'sea') docking.release(); if (onFoot) goAboard(true); }
    updateTavern(dt);
    const r = docking.tick(s, dt);
    maintainPlank(s);
    // The owner's first visible moored frames can warm a small amount of lower
    // art before Q/first descent. Never prepare other players' rooms or title.
    const U=s.mesh?.userData,ownedRoute=U?.captainRoute;
    if(!helmFrames&&!pierBusy()&&was&&s.alive&&!s.sinking&&!document.hidden&&game.state==='playing'&&
       ownedRoute?.warmGunDeckDressing&&((!onFoot&&docking.mode==='docked')||(deckWalk&&!deckWalk.visit))){
      const budget=performance.now(),ready=ownedRoute.warmGunDeckDressing();
      if(ready||performance.now()-budget<2)prepareLowerGunners(U.body);
      // An unusually cheap first slice can fit a second decoration step
      // under the same time cap; never run an unbounded queue in gameplay.
      if(!ready&&performance.now()-budget<2.1)ownedRoute.warmGunDeckDressing();
    }
    // Refresh occupancy before optional player/world subsystems can interrupt this frame.
    signs.tick(dt, berthNameForSign);
    syncDockHud();
    if (r === 'docked') toast(docking.berth?.remote ? 'MOORED · CRIMSON WHARF · '+berthLabel(docking.berth) : 'MOORED · SAFE HARBOR');
    if (r === 'free') { ctx.pvp()?.releaseBerth?.();s.anchor = false; s.sail = Math.max(1, s.sail); leftAt = now; }
    zone.tick(s, now);
    if(atEastMooring(s))s._safe=true;
    dockBuoys?.tick(now,camera.position);
    battery?.tick(dt, walker, onFoot); // [Timothy] aim the gun you stand at, fly the cosmetic balls
    // HUD tag
    const g = zone.graceLeft(s, now);
    // [v330 perf] the two pills only touch the DOM when what they show changes (were 3-6 style / class / text writes every frame)
    if (onFoot) {
      pill(safeTag, false); // BANKSY: no SAFE HARBOR tag while walking the island
      // [backpack-pvp] Island Safe Zone pill (never while inside a cottage — BANKSY)
      if (SAFEZONES_ON && !houses?.inHouse && !shipHull?.inHull) {
        const W = walker.w, tnow = now;
        const zn = tickIsleSafe(isleSafeHud, ...layout.harborToFoot(W.x, W.z), tnow); // walker = harbor frame
        const gl = graceLeft(isleSafeHud, tnow, SAFE_GRACE_S);
        if (zn) pill(isleSafeTag, false); // [v340] BANKSY t1805u: no floating SAFE ZONE HUD banner text; safe-zone rules unchanged (was `🛡️ SAFE ZONE · ${zn.name}`)
        else if (gl > 0) pill(isleSafeTag, true, 'grace', `${tr('NO FIRING')} · ${Math.ceil(gl)}s`);
        else pill(isleSafeTag, false);
      } else pill(isleSafeTag, false);
    } else {
      pill(isleSafeTag, false);
      if (canoe?.mode === 'canoe' || s._safe) pill(safeTag, false); // The ship grace pill only belongs to the player controlling the ship.
      else if (g > 0) pill(safeTag, true, 'grace', `${tr('NO FIRING')} · ${Math.ceil(g)}`);
      else pill(safeTag, false);
    }
    tickPiratesOnFoot(dt);
    tickGuestViews(dt);
    // prompts
    // A movement/boarding early return cannot keep last frame's marker.
    portableMark.update(null);
    if(confirmedRod()||portableRod)portable().tick();
    if (!onFoot) {showFreeSwim(false);if(!deckWalk?.physicalGuest)clearGuestApproach();}
    if(deckWalk){
      if(deckWalk.physicalGuest&&!peerGuestShip(deckWalk)){
        const D=deckWalk,W=walker.w,p=D.lastGuestDraw??liveShipPoint(D,W.x,W.y,W.z);
        W.x=p.x;W.y=W.body.y=p.y;W.z=p.z;W.body.air=true;W.body.swim=false;W.body.vy=0;W.body.last=null;W.air=true;W.swim=false;
        endDeckWalk(true);walker.snapCam();toast('SHIP NO LONGER AVAILABLE');return;
      }
      if(deckWalk.visit&&!deckWalk.physicalGuest){
        const {id,b}=deckWalk.visit;
        if(visitorShip(id,b)?.mesh!==deckWalk.mesh){leaveVisit();toast('VISIT ENDED · BACK AT THE DOCK');return;}
      }
      if(!deckWalk.visit&&(!s?.alive||s.sinking||s.mesh!==deckWalk.mesh||(deckWalk.atSea?
        docking.mode!=='sea':(docking.mode!=='docked'||docking.berth?.id!==deckWalk.berth||Math.hypot(s.x-deckWalk.shipX,s.z-deckWalk.shipZ)>.34))))stopDeckWalk();
      else {
        markCanoeSites(deckWalk);
        const W=walker.w;
        camera.position.sub(deckWalk.offset);deckWalk.offset.set(0,0,0);
        if(game.state==='playing'&&!anyModalOpen?.()){
          shipRest.update();
          if(W.jumpQ&&W.ride?.cancelUpRecovery?.())return;
          if(W.jumpQ&&canJumpOffRopeTop(deckWalk,W))W.ride.jumpOffTop();
          const lookoutJump=!!W.jumpQ;
          const deckMotion=deckMobility();
          document.documentElement.classList.toggle('dk-deck-mobility',deckCanJump());
          const [launchX,launchZ]=deckWalk.surface.local(W.x,W.z);
          const plankStage=deckWalk.atSea&&deckWalk.surface.deck.at(launchX,launchZ,(W.y-deckWalk.frame.y)/(deckWalk.frame.scaleY??deckWalk.frame.scale))?.stage==='plank';
          const canoeDeparture=canoe?.state.deckLaunch&&nearDeckCanoeSite(deckWalk,W);
          const canExit=!deckWalk.scope&&(deckWalk.physicalGuest||!deckWalk.visit&&(deckWalk===moored||deckWalk.atSea&&(plankStage||canoeDeparture||isRopeDeparture(deckWalk,W))));
          deckWalk.dockJumpReady=canExit&&shipRailJump(deckWalk,W,world,{preview:true});
          document.documentElement.classList.toggle('dk-dock-jump',!!deckWalk.dockJumpReady);
          const overboardFrame=deckWalk;
          const seaClear=W.jumpQ&&canExit&&overboardFrame.atSea?(x,y,z)=>{
            const p=liveShipPoint(overboardFrame,x,y,z),deck=world.deckAt(p.x,p.z);
            if(world.blocked(p.x,p.z))return false;
            if(Number.isFinite(deck))return p.y+.08>=deck;
            if(world.water(p.x,p.z)!=null)return true;
            // A beach can be dry with no dock. Check the same height-aware
            // world surface the walker will use after leaving the ship.
            const shore=world.groundAtHeight(p.x,p.z,p.y);
            return Number.isFinite(shore)&&p.y+.08>=shore;
          }:null;
          const J=W.jumpQ&&canExit&&shipRailJump(deckWalk,W,world,{outsideClear:seaClear});
          const launch=J&&seaClear?seaClear(J.outX,W.y+J.jumpHeight,J.outZ):true;
          if(J&&launch){
            J.crewLaunch=deckWalk.crewEscort?.point(W)||null;
            deckWalk.dockJump=J;
            if(!deckWalk.atSea&&Number.isFinite(J.drawDryY))
              J.draw=beginDryPlankDraw(J,W,liveShipPoint(deckWalk,W.x,W.y,W.z));
          }else if(W.jumpQ&&deckMotion&&!deckWalk.dockJump){
            if(!deckWalk.deckHop&&!W.body.air){
              deckWalk.deckHop=true;
              deckWalk.surface.freezeJump(W.y);
            }
          }else W.jumpQ=false; // normal walking never bypasses deck collision
          const roomRoute=deckWalk.surface.deck.route;
          if(!deckWalk.physicalGuest)advanceBulkhead(roomRoute.plan?.hold?.bulkhead,dt);
          if(roomRoute.plan?.hold?.bulkhead&&!deckWalk.visit){
            const D=deckWalk,U=D.mesh.userData,S=D.surface;
            const [lx,lz]=S.local(W.x,W.z),y=(W.y-D.frame.y)/(D.frame.scaleY??D.frame.scale);
            const floor=S.deck.at(lx,lz,y);
            const below=!!floor&&(floor.stage==='hold'||floor.stage==='holdStairs')&&y<roomRoute.plan.floor-.36;
            // Begin work as soon as this own deck is walked; cheap when cached.
            const hatch=roomRoute.plan.hold.stairs;
            const lookingDown=!!hatch&&floor?.stage==='deck'&&Math.hypot(
              Math.max(0,Math.abs(lx-hatch.x)-hatch.hx),Math.max(0,Math.abs(lz-hatch.z)-hatch.hz))<2.8;
            roomRoute.showGunDeckDressing?.(below||lookingDown);
            setLowerGunnersVisible(U.body,below);
            if(below!==D.lowerBatteryVisible){D.lowerBatteryVisible=below;U.showLowerBattery?.(below);}
          }
          if(!deckWalk.physicalGuest&&roomRoute.swing!=null){
            const target=roomRoute.door.closed?0:1;
            const u=roomRoute.swing+=Math.sign(target-roomRoute.swing)*Math.min(Math.abs(target-roomRoute.swing),dt*3.8);
            for(const {hinge,sign} of roomRoute.leaves)hinge.rotation.y=-sign*u*u*(3-2*u)*Math.PI/2;
            if(u===target)roomRoute.swing=null;
          }
          if(!deckWalk.scope&&!W.ride&&!W.rest&&!W.air&&!W.body?.air&&!W.body?.swim&&!deckWalk.visit){
            const D=deckWalk,S=D.surface;
            const tool=S.lookoutNear(W);
            if(!lookoutJump&&!D.dockJump&&!D.deckHop&&(tool==='lookoutUp'||tool==='lookoutDown'))rideDeckLookout(tool==='lookoutDown');
            if(!W.ride)rideForecastle(D,W);
          }
          if(!deckWalk.visit){advanceOwnDeckhands(deckWalk,W,dt);if(deckWalk.dockJump&&!deckWalk.dockJump.crewLaunch)deckWalk.dockJump.crewLaunch=deckWalk.crewEscort?.point(W);}
          if(!deckWalk.scope)walker.update(dt);
          if(scubaLook||W.ride?.exteriorRope)syncScubaLook();
          if(!deckWalk)return; // A physical ladder can complete and hand over to swimming this frame.
          const jump=deckWalk.dockJump;
          if(jump){
            jump.crossed ||= jump.outside(W.x,W.z);
            if(jump.crossed&&(deckWalk.atSea||jump.walkingExit)){deckWalk.overboardPending=true;return;}
            if(!W.body.air){
              if(jump.crossed){endDeckWalk(true);return;}
              jump.settle?.();
              delete deckWalk.dockJump;
            }
          }
          if(deckWalk.deckHop&&!W.body.air){delete deckWalk.deckHop;deckWalk.surface.freezeJump(null);}
          crouchInput.refresh();
          frameShipRest();
          if(deckWalk.scope){showDeckScopeActions();return;}
          if(W.ride){
            setActs(null,deckWalk.cancelLadder&&!deckWalk.cancelLadder.controlled ? {label:'TURN BACK',key:'S',pad:'Y',primary:true,fn:reverseDeckLadder} : null);return;
          }
          deckWalk.cancelLadder=null;
          const surf=deckWalk.surface, [x,z]=surf.local(W.x,W.z);
          const tool=surf.lookoutNear(W);
          if((deckWalk.visit||!tool)&&shipActions(deckWalk,W,x,z))return;
          setActs(tool==='spyglass'?{label:'USE SPYGLASS',key:'E',primary:true,fn:useDeckScope}
            :surf.nearHelm()?{label:'TAKE HELM',key:'E',primary:true,fn:takeHelm}
            :null,
            deckWalk.atSea?{label:'RETURN TO HELM',key:'Q',fn:stopDeckWalk}:null);
        } else {
          for(const k in W.keys)W.keys[k]=false;
          W.speed=0;W.jumpQ=false;W.joy.on=false;W.joy.x=W.joy.y=0;
        }
      }
      return;
    }
    if (landScope) {
      clearLandScopeInput();showLandScopeActions();
    } else if (onFoot) {
      if (document.getElementById('crew-room')?.classList.contains('on') || window.PFP_PETS?.isOpen) {
        const w = walker.w; for (const code in w.keys) w.keys[code] = false;
        w.joy.on = false; w.joy.x = w.joy.y = 0; w.jumpQ = false; w.speed = 0; w.drags.clear();
      } // phone pointer capture / held controller input cannot walk behind the wardrobe
      {
        const W=walker.w;
        maintainGuestApproach();
        if(shoreJump||W.jumpQ||W.body.jumpBuffer>0||W.body.air&&W.jumps>0&&currentBoarding(guestApproach)){
          const dir=W.jumpQ?moveDir(W):null;
          let target=currentBoarding(shoreJump?.D)&&W.body.air?shoreJump.D:moored;
          if(!W.body.air&&currentBoarding(guestApproach)&&shoreBoardReach(guestApproach,W)){
            const ownPlan=moored&&dir&&planShoreJump(moored,W,world,dir,shoreBoardPose(moored));
            const guestPlan=dir&&planShoreJump(guestApproach,W,world,dir,shoreBoardPose(guestApproach));
            const own=moored&&shoreBoardReach(moored,W)?guestDistance({mesh:moored.mesh,x:moored.shipX,z:moored.shipZ,yaw:moored.frame.yaw},W):Infinity;
            const guest=guestDistance(peerGuestShip(guestApproach),W);
            if(guestPlan&&!ownPlan||(!ownPlan||guestPlan)&&guest<own)target=guestApproach;
          }
          const blocked=houses?.inHouse||shipHull?.inHull||anyModalOpen();
          shoreJump=blocked?null:updateShoreJump(shoreJump,target,W,world,dir);
          // Ship-to-ship jumps already consumed the original jump input
          // before leaving the first hull. Arm only a real airborne approach
          // outside this second rail; no boost, no new jump, no teleport.
          if(!blocked&&!shoreJump&&W.body.air&&!W.swim&&!W.body.swim&&!W.ride&&W.jumps>0&&currentBoarding(guestApproach)&&
             guestDistance(peerGuestShip(guestApproach),W)>.08&&shoreBoardReach(guestApproach,W)){
            const D=guestApproach;
            shoreJump={D,pose:shoreBoardPose(D),seq:W.jumps-1,plan:{side:Math.sign(D.surface.local(W.x,W.z)[0]),entered:false}};
          }
        }
      }
      if((moored?.bridge||guestApproach?.bridge)&&!walker.w.air&&!walker.w.jumpQ){stepOn(!!walker.w.swim);if(deckWalk)return;}
      if (shipHull?.inHull) shipHull.tickLadder(dt, game.state === 'playing' && !anyModalOpen?.());
      else if (!zip?.riding && !houses?.inHouse && !walker.freeSwim.active) ladders?.tick(dt); /* Directional ladder contact before walker motion. */
      updateHullContact();
      walker.update(dt);
      if(shoreJump){
        const W=walker.w,D=shoreJump.D;
        if(W.jumps>shoreJump.seq&&!W.body.air&&!W.swim){
          const hit=shoreContactHit(W.x,W.z);
          const y=hit?.y??null;
          if((shoreJump.plan.entered||hit?.stage==='plank')&&y!==null&&Math.abs(W.y-y)<.08&&currentBoarding(D)){
            canoe?.clearAll?.(s);mm?.cancelDive();showFreeSwim(false);
            crewF?.exit();petF?.exit();pillyF?.exit();viewBoard=null;deckReturn=false;
            rebaseShoreContact(D,W,hit,camera);
            onFoot=false;deckWalk=D;D.fromHelm=false;D.surface.layer(W.y);if(D.guestId)attachPhysicalGuest(D);else replenishOwnCrew(D.mesh);
            document.documentElement.classList.add('pfp-ondeck');setActs(null,null);shoreJump=null;return;
          }
        }
        if(!W.body.air)shoreJump=null;
      }
      if((moored?.bridge||guestApproach?.bridge)&&!walker.w.air){stepOn(!!walker.w.swim);if(deckWalk)return;} crouchInput.refresh(); houses?.tick?.(dt); /* [storage-houses] pin interior floor AFTER walker ground */ {
        const mid=myId(), id=(typeof mid==='function'?mid():mid)||'me', W=walker.w;
        const insideCandidate=harborOn() && W.active && !W.swim && !zip?.riding && !ladders?.climbing;
        stands.update(id,insideCandidate ? W : null);
        crewF?.setSeats(stands.seatsFor(id));
      } syncScubaLook(); crewF?.update(dt, camera); petF?.update(dt, walker.w, { camera, pirateObj: pirate.object, petId: getLocalGear().parrot }); if (pillyF) { if (pillyS?.show) pillyF.update(dt, walker.w, { camera, hide: !!shipHull?.inHull || !!houses?.inHouse }); else if (pillyF.active) pillyF.exit(); }
      if (!walker.freeSwim.active) world.foot.areas?.onPlayer(layout.harborToFoot(walker.w.x, walker.w.z), game.t, areaApi); // [island-rework] traps / leaving the dock
      const W = walker.w, b = docking.berth;
      let best = null;
      let skinAct = null; // Work on Ship now owns cosmetic management at the berth stand. Q remains weapon/secondary action.
      if (FLAG_DAILY) { try { const h = ctx.pvp?.()?.holder; globalThis.__pfpFlagDailyHolder = h ? { on: !!h.on, claimed: !!h.claimed, checked: !!h.checked } : null; } catch { globalThis.__pfpFlagDailyHolder = null; } } // [castle-flag-daily] fort.label reads this
      const free=walker.freeSwim, diveActs=mm?.diveActions?.(), swimming=free.prompts();
      showFreeSwim(free.active&&free.depth>1.65,free.depth);
      const tavernActs = tavern?.prompts();
      if (diveActs) setActs(diveActs.a, diveActs.b);
      else if (tavernActs) setActs(...tavernActs);
      else if (swimming) setActs(...deepTreasureActions(swimming,deepTreasure.prompt()));
      else if (zip?.riding) { setActs({ label: 'JUMP / E · DROP OFF', padLabel: 'DROP OFF', key: 'E', primary: true, fn: () => { walker.w.zipDrop = true; } }, { label: 'TURN BACK', padLabel: 'TURN BACK', key: 'S', pad: 'Y', fn: () => zip.reverse?.() }); }
      else if (ladders?.climbing) setActs(null, null); // [dock-ladders] mid-climb: no prompts (the climb itself never has one)
      else if (shipHull?.inHull) {
        shipHull.tick?.();
        const hp = shipHull.prompts();
        const run = (tag) => { const r = shipHull.act(tag); if (r === 'leave') leaveHull(); };
        // [v350 t1838u] door-only LEAVE HULL (tag:'leave'); chest = OPEN STORAGE only; mid-room = clear #dk-acts
        setActs(hp?.a ? { label: hp.a.label, key: hp.a.key || 'E', primary: !!hp.a.primary, tag: hp.a.tag, pad: hp.a.tag === 'leave' ? 'Y' : undefined, fn: () => run(hp.a.tag) } : null,
                hp?.b ? { label: hp.b.label, key: hp.b.key || 'Q', primary: !!hp.b.primary, tag: hp.b.tag, fn: () => run(hp.b.tag) } : null,
                null);
        }
      else if (houses?.inHouse) { const hp = houses.prompts({ onFoot: true, W }); const a = hp?.a || (hp && { label: hp.label, key: hp.key || 'E', primary: !!hp.primary, tag: hp.tag }); const b = hp?.b || null; setActs(a ? { label: a.label, key: a.key || 'E', primary: !!a.primary, fn: () => houses.act(a.tag, { door: hp.door }) } : null, b ? { label: b.label, key: b.key || 'Q', primary: !!b.primary, fn: () => houses.act(b.tag) } : null); }
      else if(world.roofWalkAt?.(W.x,W.z,W.y)){
        // No ground-floor shop, house door, berth, loot or mission prompt
        // through a real roof. The legacy loot query is planar-only.
        setActs(null,null);
      }
      else {
        const paint=nearbyPaintStand(b,W);
        if(paint)best={label:'WORK ON SHIP',tag:'shipPaintStand',pad:'A',fn:()=>usePaintStand(paint.id)};
        if (!best&&!battle.me.down) best=ctf?.prompt()||null;
        if (!best) { const mb = moveBerthNear(W); if (mb) best = { label: `MOVE SHIP HERE · ${berthLabel(mb)}`, pad: 'A', fn: () => moveShipTo(mb) }; }   // [berth-move]
        if (!best) {
          const q = nearestHarborPrompt(W, layout.interact, world.footInteract, zip?.spots, confirmedRod());
          if (q && !(world.tavernRoot && q.kind === 'tavern')) {
            const label=q.kind==='shop'&&q.vendor==='shipwright'&&q.id==='shop_upgrades'?'BUY SKINS':
              (q.src?.area&&world.foot.areas?.label(q.src))||treasure.label(q)||q.label;
            const nativeFish=q.src?.id==='lagoon_fish';
            const quiet=nativeFish&&['CAST YOUR LINE','CAST AGAIN'].includes(label);
            const collects=q.kind==='idol_shard'||q.kind==='dig'||q.kind==='cave'||['jungle_ruin_chest','j_moss','j_idol','j_ledge'].includes(q.src?.id||q.id);
            best={label,quietCast:quiet?'dock':null,...(nativeFish?{tag:'dockFish',key:fishingKeyLabel(),pad:'▶'}:collects?{tag:'collect'}:{}),fn:()=>interact(q)};
          }
        }
        if (!best && lootBags?.on) { const lp = lootBags.prompts({ onFoot: true, W }); if (lp) best = { label: lp.label, primary: true, key: 'E', tag:'collect', fn: () => lootBags.act() }; }
        if(!best)best=ctx.pvp()?.landLootPrompt?.()||null;
        if (!best && houses?.on) { const hp = houses.prompts({ onFoot: true, W }); if (hp) best = { label: hp.label, primary: !!hp.primary, key: hp.key || 'E', fn: () => houses.act(hp.tag, { door: hp.door }) }; }
        let cp = canoe?.prompts({ s, onFoot: true, W, docking });
        const runCanoe = (tag) => canoe.act(tag, { s, controls, goAshoreAt, goSwimAt, goAboard: boardLocal, docking, walkerExit: () => { onFoot = false; mm?.cancelDive(); showFreeSwim(false); walker.exit(); crewF?.exit(); petF?.exit(); pillyF?.exit(); document.documentElement.classList.remove('pfp-onfoot'); }, walker });
        if(cp?.a&&['boardGilly','boardWestCanoe','boardPierCanoe'].includes(cp.a.tag)&&best&&!skinAct)
          skinAct={label:cp.a.label,key:'Q',tag:cp.a.tag,fn:()=>runCanoe(cp.a.tag)};
        if(cp?.a?.tag==='boardCanoeWater'||(W.swim&&['boardCanoeShore','boardShipSwim','boardGilly','boardWestCanoe'].includes(cp?.a?.tag))){best={label:cp.a.label,fn:()=>runCanoe(cp.a.tag)};skinAct=null;}
        // Quest Buoys, boat boarding and doors keep the primary prompt where present.
        if (!skinAct && !ADM.frozen && !ADM.noclip && free.canEnter() && !(battle?.me?.down>0)) {
          const fn=()=>{ if (battle?.stance) battle.setStance(0,true); if (!battle?.stance) free.enter(); };
          if (!best) best={label:'DIVE · SWIM UNDER', fn};
          else skinAct={label:'SWIM UNDER',key:'Q',fn};
        }
        const visit=nearbyVisit(W);if(visit)best=visit;
        if(cp?.a && !best)setActs({label:cp.a.label,key:'E',primary:true,fn:()=>runCanoe(cp.a.tag)},skinAct);
        else setActs(best ? { ...best, key: 'E', primary: true } : null, skinAct);
      }
    } else if (canoe?.mode === 'canoe') { // The canoe's offshore return stays available; berthed ships use physical boarding.
      const cp = canoe.prompts({ s, onFoot: false, W: walker.w, docking });
      const run = (tag) => canoe.act(tag, { s, controls, goAshoreAt, goSwimAt, goAboard: boardLocal, docking, walker });
      const mk = (q, k) => (!q ? null : q.disabled ? q : { label: q.label, key: q.key || k, primary: !!q.primary, fn: () => run(q.tag) });
      setActs(mk(cp?.a, 'E'), mk(cp?.b, 'Q'), mk(cp?.c, 'H'));
    }
    else if (firstDockHelm()) {
      const sailKey = binds('sailUp').find(code => code && !['KeyQ','KeyE'].includes(code));
      setActs(null,
        { label:'SET SAIL', key:sailKey ? keyName(sailKey).replace(/[<>&"']/g, '') : '', pad:'A', primary:true, fn:setSail },
        null, { label:'EXIT HELM', key:'E', pad:'Y', primary:true, disabled:!canDeckWalk(s), fn:exitDockHelm });
    }
    else if (docking.mode === 'sea' && s.alive && game.state === 'playing') {
      // Docking and manual anchoring remain normal helm actions. Canoes are launched from the ship deck station.
      const q = now - leftAt > 5 ? docking.query(s) : null; // no DOCK prompt for 5 s after SET SAIL
      if (q) {
        if (q.reason === 'approach') setActs({ label: 'ALIGN WITH BERTH OR APPROACH FROM SEA', disabled: true }, null);
        else if (q.reason === 'fast') setActs({ label: 'SLOW DOWN TO DOCK', disabled: true }, null);
        else if (q.reason === 'full') setActs({ label: 'ALL BERTHS TAKEN', disabled: true }, null);
        else if (q.reason === 'taken') setActs({ label: 'BERTH TAKEN', disabled: true }, null);
        else setActs({ label: '⚓ DOCK', key: 'E', primary: true, fn: () => dockNow(q.berth) }, null);
      } else if (s.anchor) {
        setActs({ label: 'ENTER HULL', key: 'H', pad: 'A', primary: true, fn: enterHull }, null, { label: 'WEIGH ANCHOR', key: 'W', pad: 'X', fn: weighAnchor });
      } else setActs(null, null);
    } else setActs(null, null);
    if (!onFoot) stands.update(myId(), null);
    forgeDialog.closeIfAway();
    battle?.tick(dt, onFoot, pirate); // [Timothy] battle areas: weapons, swings / shots, KOs, HUD
    digVisual.tick(game.t, walker.w, onFoot && game.state === 'playing' && !!s?.alive && !shipHull?.inHull &&
      !houses?.inHouse && !zip?.riding && !ladders?.climbing && !walker.freeSwim.active &&
      !battle?.me?.down && !battle?.stance && !battle?.rig?.st?.w && !pirate.object.userData.emote);
    patrol?.tick(dt, onFoot && harborOn() && populationEnabled('land'));
    mm?.tick(dt, onFoot && !shipHull?.inHull); // [v349 money-makers]
    if (onFoot) lootBags?.tick?.(dt, { walker: walker.w }); // [backpack-pvp]
    fnet.tick(dt);
    if(on&&inHarbor()&&!document.hidden) localOwnerAura.tick();
    prestigeAura.tick(on&&inHarbor()&&!document.hidden);levelAura.tick(on&&inHarbor()&&!document.hidden);nftAura.tick(on&&inHarbor(),camera);
    ctf?.tick(on&&inHarbor());
    tavern?.after(dt);
    stands.drawOverflow(scene, camera, myId(), fnet.peers, game.worldCrewAshore!==false);
    practiceRaid.tick(dt);
    if (onFoot&&game.worldCrewAshore!==false) {
      shoreCombat.tick(dt);
      const escort=harborOn()&&!deckWalk&&!battle.me.down&&!battle.me.guard&&!walker.w.swim&&!walker.w.ride&&!walker.w.air&&!restPosed()&&ctf?.escort();
      let rival=null,range=10;
      if(escort){
        const W=walker.w,now=performance.now();
        for(const id of escort.rivals){
          const q=fnet.peers.get(id),o=q?.pirate?.object;
          if(!o?.visible||now-(q.heard??-Infinity)>4500||q.body?.swim||q.body?.air||
             !q.crew?.list?.some(c=>!c.spectating&&!c.shoreDead&&c.p?.object?.visible)||
             Math.abs(o.position.y-W.y)>1.7)continue;
          const d=Math.hypot(q.x-W.x,q.z-W.z);
          if(d<range){range=d;rival=id;}
        }
      }
      if(rival)crewFight.protect('me',battle.zone===2?'gun':'sword',rival);
      else {crewFight.stopProtection('me');crewFight.setMode('me',battle.zone===2?'gun':battle.zone===1?'sword':null);}
      crewFight.tick(dt);
    } else {shoreCombat.clear();if (crewFight.active || crewFight.recovering) crewFight.clear();} // [backpack-pvp] after every crew moved
    if (!onFoot) lootBags?.tick?.(dt, { ship: P(), sailing: !canoe || canoe.mode !== 'canoe', canoe: canoe?.mode === 'canoe' ? { x: canoe.state.cx, z: canoe.state.cz } : null }); // sea crates bob + scoop while sailing
    if (bcLink) bcLink.tick();
  }
  // camera: true = we drove it this frame (main.js skips its ship camera)
  // Presentation-only guest packet. Never advertise the guest as an ordinary
  // shore fighter, owner, crew or grant recipient; old clients ignore vg.
  function physicalGuestWire(){
    const D=deckWalk,W=walker.w;
    if(!D?.physicalGuest||!peerGuestShip(D)){guestWire=null;return null;}
    const now=performance.now();
    if(guestWire&&now-guestWireAt<250)return guestWire;
    const [x,z]=D.surface.local(W.x,W.z),y=(W.y-D.frame.y)/(D.frame.scaleY??D.frame.scale);
    const q=v=>Math.round(v*20)/20;
    guestWireAt=now;
    return guestWire=[D.guestId,D.guestLife,q(x),q(y),q(z),q(Math.atan2(Math.sin(W.yaw-D.frame.yaw),Math.cos(W.yaw-D.frame.yaw))),q(Math.min(14,Math.max(0,W.speed||0))),W.ride?.exteriorRope?1:W.body.air?2:0];
  }
  function disposeGuestView(id){
    const row=guestsShown.get(id);row?.pirate?.dispose();guestsShown.delete(id);
  }
  function clearGuestViews(){
    for(const id of guestsShown.keys())disposeGuestView(id);
    guestWire=null;
  }
  function receiveGuestView(m){
    if(!isNetId(m?.i)||m.i===myId()||!('vg' in m))return;
    const a=m.vg;
    if(!Array.isArray(a)||a.length!==8||!isNetId(a[0])||a[0]===m.i||
       !Number.isInteger(a[1])||!a.slice(2).every(Number.isFinite)||
       Math.abs(a[2])>55||Math.abs(a[3])>45||Math.abs(a[4])>100||
       Math.abs(a[5])>3.2||a[6]<0||a[6]>14||![0,1,2].includes(a[7])){
      disposeGuestView(m.i);return;
    }
    // A separate visual roster never enters fnet.peers or combat targeting.
    const old=guestsShown.get(m.i);
    if(!old&&guestsShown.size>=8)return;
    const row=old||{};row.a=a;row.at=performance.now();
    row.gear=cleanWire(m.gr??row.gear);guestsShown.set(m.i,row);
  }
  function tickGuestViews(dt){
    let shown=0,spawned=false;
    const pv=ctx.pvp(),now=performance.now();
    for(const [id,row] of guestsShown){
      const [host,life,x,y,z,yaw,speed,pose]=row.a;
      const peer=pv?.peers?.get(id),owner=host===myId()?null:pv?.peers?.get(host);
      const ship=host===myId()?P():owner?.ship;
      const generation=host===myId()?pv?.me?.life:owner?.st?.l;
      if(now-row.at>6000||!peer||now-peer.heard>6000||!ship?.alive||ship.sinking||generation!==life||
         !ship.mesh?.visible||!ship.mesh.parent){disposeGuestView(id);continue;}
      const meta=ship.mesh.userData,U=meta.walkInfo;
      if(!U?.boardingBay||!meta.captainRoute?.plan){disposeGuestView(id);continue;}
      if(row.mesh!==ship.mesh){row.mesh=ship.mesh;row.deck=deckSurfaces(meta);row.pos=null;}
      const floors=row.deck?.layers(x,z)||[],floor=floors.find(f=>['deck','stairs','quarter','quarterBridge','upperStairs','helm','forecastle','plank'].includes(f.stage)&&
        (pose===2?y>=f.y-.12&&y-f.y<5:Math.abs(y-f.y)<.55));
      const bay=U.boardingBay,ropeZ=bay.ropeZ??bay.z;
      const rope=pose===1&&Math.abs(z-ropeZ)<.75&&Math.abs(Math.abs(x)-(bay.ropeRim??bay.rim))<1.8&&y>=-8&&y<=U.deckY(ropeZ)+.4;
      if(!floor&&!rope||Math.hypot(ship.x-camera.position.x,ship.z-camera.position.z)>85||shown>=(LOW?2:3)){
        if(row.pirate)row.pirate.object.visible=false;continue;
      }
      if(!row.pirate){
        if(spawned)continue;spawned=true;
        row.pirate=loadPirate({look:{skin:id.charCodeAt(0)%5,hair:id.charCodeAt(id.length-1)%5},low:LOW,bodyFromGear:true,gear:gearFromWire(row.gear)});
        scene.add(row.pirate.object);row.dressed=row.gear;
      }
      if(row.dressed!==row.gear){applyGear(row.pirate,gearFromWire(row.gear));row.dressed=row.gear;}
      const frame=meta.body?.getObjectByName('pvpLift')||meta.body;
      if(!frame){row.pirate.object.visible=false;continue;}
      const pos=row.pos??=new THREE.Vector3(x,y,z);
      pos.lerp(new THREE.Vector3(x,y,z),Math.min(1,dt*12));
      const o=row.pirate.object;o.visible=true;frame.localToWorld(o.position.copy(pos));
      o.rotation.set(0,ship.yaw+yaw,0);o.userData.air=pose===2;
      if(rope){o.userData.ladderStep=y/.305;o.userData.ladderSpacing=.305;o.userData.ladderOver=0;}
      else {delete o.userData.ladderStep;delete o.userData.ladderSpacing;delete o.userData.ladderOver;}
      row.pirate.update(dt,rope?0:speed,rope?'ladder':'idle');shown++;
    }
  }
  function footNetState(fast = false) {
    if(sharedRaid?.active)return {...fnet.netState({active:false}),cn:null,vg:null,sc:0};
    if (canoe?.mode !== 'canoe') return { ...fnet.netState(deckWalk?{active:false}:walker, fast), vg:physicalGuestWire(), cn: null, sc: scubaLook&&onFoot&&!deckWalk?1:0 };
    const o = pirate.object, c = canoe.state;
    return { ...fnet.netState({ active: true, w: { x: o.position.x, z: o.position.z, yaw: c.cyaw, speed: 0 } }, true),
      cn: [o.position.y, o.rotation.x, o.rotation.z], vg:null, sc: 0 };
  }
  // [v476] the PumpFun hall / pet store can never take the frame loop down: 3 errors and it switches itself off.
  let pfOk = true, pfN = 0; const pfErr = (e) => { console.warn('[pumpfun] update', e); if (++pfN >= 3) { pfOk = false; try { pumpfun.update(false); } catch {} } };
  const crewPatrolPoses=Array.from({length:3},()=>({motion:{},position:new THREE.Vector3()}));
  let patrolBody=null;const failedPatrols=new WeakSet();
  function advanceOwnDeckhands(D,W,dt){
    if(!crewF||D.visit||D.mesh!==P()?.mesh)return;
    const body=D.mesh.userData?.body;
    if(!D.crewEscort){
      if(!deckhandPatrols(body,crewPatrolPoses))return;
      const initial=crewPatrolPoses.map(a=>({...a.motion,seat:a.seat}));
      D.crewEscort=createDeckEscort(D,initial,D.contacts,uTime);
    }
    setDeckhandMotion(body,D.crewEscort.step(W,dt));
  }
  // Capture the same three deck slots before releasing the ship frame.
  // They walk to the captain's proven departure runway then jump to the
  // actual shore/water contact. At no point is a new rig spawned at landing.
  function crewDeparture(D,W,at=null){
    const E=D.crewEscort,J=D.dockJump;
    if(!E||!(J?.crewLaunch||at))return null;
    const launch=J?.crewLaunch||at,ship=D.mesh;
    const target={x:W.x,y:W.y,z:W.z,yaw:W.yaw};
    const states=Array.from({length:3},()=>({flight:null,done:false}));
    const movingExit=D.atSea&&J?[...D.surface.local(J.outX,J.outZ)]:null;
    const p=new THREE.Vector3();
    function sample(i){
      const a=E.actors[i];
      D.deckFrame.localToWorld(p.set(a.x,a.y,a.z));
      return {x:p.x,y:p.y,z:p.z,yaw:a.yaw+Math.atan2(D.deckFrame.matrixWorld.elements[8],D.deckFrame.matrixWorld.elements[10]),speed:a.speed,size:a.size,air:false};
    }
    function step(i,dt){
      const st=states[i],a=E.actors[i];
      if(st.done)return null;
      if(!st.flight){
        if(P()?.mesh!==ship||!P()?.alive||P()?.sinking){st.done=true;return {...sample(i),done:true};}
        if(E.gap(a,launch)>.46||Math.abs(a.y-launch.y)*(D.frame.scaleY??D.frame.scale)>.42){
          E.stepTo(i,launch,dt);
          return sample(i);
        }
        // Stay in single file on the real plank/rail. The previous walker
        // must be off the runway before the next may launch.
        if(states.some(q=>q.flight&&q.flight.elapsed<.22))return sample(i);
        const from=sample(i);
        let tx=target.x,tz=target.z,ty=target.y;
        if(movingExit){D.deckFrame.localToWorld(p.set(movingExit[0],launch.y,movingExit[1]));tx=p.x;tz=p.z;ty=p.y;}
        if(world.blocked(tx,tz))return from;
        const dx=tx-from.x,dz=tz-from.z,d=Math.hypot(dx,dz);
        // Land a little apart on the same verified shore when available;
        // no untested lateral jump through a rail or wooden lip.
        let x=tx,z=tz;
        const side=(i-1)*.54;
        if(d>.2){
          const xx=x+dz/d*side,zz=z-dx/d*side;
          const floor=world.groundAtHeight?.(xx,zz,ty)??world.ground(xx,zz);
          const same=world.groundAtHeight?.(x,z,ty)??world.ground(x,z);
          if(Number.isFinite(floor)&&Math.abs(floor-same)<.45&&!world.blocked(xx,zz,x,z)){x=xx;z=zz;}
        }
        const g=world.groundAtHeight?.(x,z,ty)??world.ground(x,z),water=world.water?.(x,z);
        const y=Number.isFinite(water)&&water-g>.75?water-.6:g;
        if(!Number.isFinite(y)){st.done=true;return {...from,done:true};}
        const T=Math.max(.6,Math.min(1.3,d/4.3+.32)),height=Math.max(.85,J?.jumpHeight??1.1);
        st.flight={from,x,y,z,T,height,elapsed:0};a.departed=true;
      }
      const f=st.flight;f.elapsed+=Math.min(.08,dt);const t=Math.min(1,f.elapsed/f.T);
      if(t>=1){st.done=true;return {x:f.x,y:f.y,z:f.z,yaw:target.yaw,speed:0,air:false,done:true};}
      return {x:f.from.x+(f.x-f.from.x)*t,y:f.from.y+(f.y-f.from.y)*t+4*f.height*t*(1-t),
        z:f.from.z+(f.z-f.from.z)*t,yaw:Math.atan2(f.x-f.from.x,f.z-f.from.z),speed:Math.hypot(f.x-f.from.x,f.z-f.from.z)/f.T,
        air:true,airT:f.elapsed,vy:(f.y-f.from.y+4*f.height*(1-2*t))/f.T};
    }
    return {sample,step};
  }
  function presentOwnDeckhands(dt){
    const s=P(),body=s?.mesh?.userData?.body;
    const own=on&&game.state==='playing'&&!shipHull?.inHull&&!houses?.inHouse&&s?.alive&&!s.sinking&&deckWalk&&!deckWalk.visit&&deckWalk.mesh===s.mesh&&!onFoot;
    if(patrolBody&&(!own||patrolBody!==body)){
      crewF?.endPatrol();
      setDeckCrewAway(patrolBody,!!crewF?.active&&patrolBody===body);
      patrolBody=null;
    }
    if(!own||!crewF||!body||failedPatrols.has(body))return;
    // Do not bring a new model into the first camera-cut or rail-jump frame.
    // An already-visible patrol keeps walking during the jump.
    if((helmFrames||pierBusy())&&!crewF.deckPatrolling)return;
    let shown=false;
    try{shown=deckhandPatrols(body,crewPatrolPoses)&&crewF.patrol(crewPatrolPoses,dt);}
    catch(e){failedPatrols.add(body);console.warn('[crew] deck patrol fallback',e);}
    if(!shown)crewF.endPatrol();
    setDeckCrewAway(body,shown?'patrol':false);
    patrolBody=shown?body:null;
  }
  function cameraHook(dt) {
    undoWetRopeDraw(); // The camera can also draw while movement is suspended.
    let tut = false;
    try { tut = !!harborTutCamera(dt); } catch (e) { console.warn('[harbor-tut] camera', e); }
    const cam = camera?.position;
    const pos = (tut && cam) ? { x: cam.x, z: cam.z } : (onFoot ? walker.w : ctx.getPlayer?.());
    const shown = on && !shipHull?.inHull && !houses?.inHouse;
    if (pfOk) try { pumpfun.update(shown, pos, game.t); } catch (e) { pfErr(e); }
    try { plaza.update(shown, {position:pos, nearHQ:pfOk&&(pumpfun.approach??pumpfun.near), hqOpen:pfOk&&pumpfun.openNow, worldOn:on,camera,scope:!!(landScope||deckWalk?.scope||tut||renderer?.xr?.isPresenting)}); } catch (e) { console.warn('[plaza] update', e); }
    if (!on){presentOwnDeckhands(dt);wetRopeRelease=null;deckWaterOcclusion.restore();clearHoldWater(ocean?.uniforms);return !!tut;}
    if(landScope)renderLandScope();
    const captain=P();
    aboardParrot.step({ship:captain?.mesh,walker:pirate.object,slot:getLocalGear()?.parrot,
      aboard:!!(captain?.alive&&!captain.sinking&&!onFoot&&!deckWalk?.visit&&!shipHull?.inHull&&canoe?.mode!=='canoe'),
      t:game.t,camera});
    // Keep the previous island presentation briefly during the camera cut.
    // The ship, walker, water mask, simulation and controls still update.
    const meadowWalker=gfxFlags.meadow&&onFoot&&!deckWalk&&!tut&&!shipHull?.inHull&&!houses?.inHouse&&walker.w.active&&!walker.w.body?.swim&&!walker.w.freeSwimming&&!walker.w.ride?walker.w:null;
    if(!meadowWalker)world.foot?.hideMeadow?.();
    if (!helmFrames && !shipHull?.inHull && !houses?.inHouse) try { world.update(camera.position, game.t, game.storm || 0, camera, reveal.allow, meadowWalker); } catch (e) { console.warn('[world] update', e); }
    if(tut&&!(P()?._wakeInQuarters||deckWalk?.deathWake)){crewF?.endPatrol();if(patrolBody){setDeckCrewAway(patrolBody,!!crewF?.active);patrolBody=null;}deckWaterOcclusion.restore();clearHoldWater(ocean?.uniforms);return true;}
    showQuartersWake(P()); // The ship's final mooring/buoyancy transform is ready now.
    presentOwnDeckhands(dt);
    if(moored?.bridge&&(deckWalk===moored||(onFoot&&Math.hypot(walker.w.x-moored.frame.x,walker.w.z-moored.frame.z)<32)))
      moored.bridge.waterline?.();
    deckWaterOcclusion.update(deckWalk,walker.w,!tut);
    holdMask(deckWalk,walker.w);
    if(wetRopeRelease){
      const W=walker.w;
      if(!onFoot||deckWalk||!W.swim||W.ride||renderer.xr?.isPresenting||
         Math.hypot(W.x-wetRopeRelease.x,W.z-wetRopeRelease.z)>=1.25||
         !wetRopeReleaseDraw(wetRopeRelease,pirate.object.position,dt,wetRopeDrawOffset))wetRopeRelease=null;
      else{
        pirate.object.position.add(wetRopeDrawOffset);
        camera.position.add(wetRopeDrawOffset);
        (wetRopeRelease.drawn??=new THREE.Vector3()).copy(pirate.object.position);
        (wetRopeRelease.eye??=new THREE.Vector3()).copy(camera.position);
        wetRopeRelease.x=W.x;wetRopeRelease.z=W.z;wetRopeRelease.applied=true;
      }
    }
    if(deckWalk) {
      const W=walker.w, D=deckWalk;
      const entry=D.wetRopeMount, draw=entry?.ride===W.ride?entry?.blend.draw:null;
      if(draw)D.deckFrame.localToWorld(D.offset.copy(draw));
      else liveShipPoint(D,W.x,W.y,W.z,D.offset);
      if(W.ride?.exteriorRope){
        D.wetRopeLast??=new THREE.Vector3();
        D.wetRopeLast.copy(D.offset);
      }else D.wetRopeLast=null;
      if(D.overboardPending){
        // Switch at the same position we would have rendered using the
        // *current* floating hull. Only the walker leaves the ship frame;
        // ship heading, throttle, speed and ownership are left untouched.
        const s=D.physicalGuest?peerGuestShip(D):P(),p=D.offset.clone(),dyaw=(s?.yaw??D.frame.yaw)-D.frame.yaw;
        camera.position.add(D.offset.clone().sub(new THREE.Vector3(W.x,W.y,W.z)));
        pirate.object.position.copy(p);pirate.object.rotation.y=W.yaw+dyaw;
        W.x=p.x;W.y=W.body.y=p.y;W.z=p.z;W.yaw+=dyaw;W.camYaw+=dyaw;
        W.body.last=null;
        if(Math.abs(s?.speed??0)>.1){W.zipVx=Math.sin(s.yaw)*s.speed;W.zipVz=Math.cos(s.yaw)*s.speed;}
        endDeckWalk(true);
        return true;
      }
      const jump=D.dockJump;
      if(jump?.drawWet&&jump.crossed&&W.body.air&&!jump.draw)
        jump.draw=beginWetPlankDraw(jump,W,world,D.offset);
      if(jump?.draw&&W.body.air){
        const ground=!jump.crossed&&jump.onDeck(W.x,W.z)
          ?liveShipPoint(D,W.x,jump.floor(W.x,W.z),W.z).y:null;
        plankExitDraw(D.offset,jump,W,ground);
      }
      const rest=shipRest.state?.spot.cabinRest;
      if(rest){shipRest.apply();physicalCabinRest(D,rest);}
      else {
        // Use the walker's old eased presentation, not a second, independently
        // sampled stern-tread override that can jump the rendered character.
        if(!entry&&!D.dockJump&&!W.ride&&W.stairOffset)
          liveShipPoint(D,W.x,W.y+W.stairOffset,W.z,pirate.object.position);
        else pirate.object.position.copy(D.offset);
      }
      if(D.atSea&&!shipRest.posed)pirate.object.rotation.y=W.yaw+(D.physicalGuest?(peerGuestShip(D)?.yaw??D.frame.yaw):P().yaw)-D.frame.yaw;
      if(D.physicalGuest)(D.lastGuestDraw??=new THREE.Vector3()).copy(pirate.object.position);
      D.offset.x-=W.x;D.offset.y-=W.y;D.offset.z-=W.z;
      if(D.scope&&deckScopeXR())leaveDeckScope();
      if(D.scope){
        const q=D.scope, p=q.local;
        D.deckFrame.localToWorld(camera.position.set(p.x,p.y,p.z));
        const pit=Math.max(-.65,Math.min(.65,W.pitch));
        camera.lookAt(camera.position.x+Math.sin(W.camYaw),camera.position.y-Math.tan(pit),camera.position.z+Math.cos(W.camYaw));
        applyLookoutProjection(camera,lookoutScopeFov(q),q.near);
        D.offset.set(0,0,0);
      }else if(!rest)camera.position.add(D.offset);
    }
    return onFoot || !!deckWalk || canoe?.mode === 'canoe' || !!houses?.inHouse || !!shipHull?.inHull;
  }

  // ---------- test transport (?harborbc=1): two tabs share a BroadcastChannel as their "harbor room" ----------
  let bcLink = null;
  if (new URLSearchParams(location.search).has('harborbc')) {
    const ch = new BroadcastChannel('pfp-harbor-test'); let last = 0;
    ch.onmessage = (ev) => { if (!on) return; const m = ev.data; if (Number.isInteger(m?.emo)) { const a = api.peerEmote(m.i, m.emo); if (a) showEmote(a, m.emo, { anchor: a, vol: 0 }); return; } handlePeer(m); }; // [Raul emotes] 'emo' on the 2-tab test channel
    bcLink = { tick() { const now = performance.now(); if (now - last < 250) return; last = now; ch.postMessage({ i: myId(), n: ctx.pvp()?.name || 'PIRATE', ...footNetState(), ...tavern?.netState(), ...(battery?.netState() || {}), ...(battle?.netState() || {}), gr: gearToWire(getLocalGear()), sk: ctx.pvp()?.skinId || 'classic' }); }, emo: (e) => ch.postMessage({ i: myId(), emo: e }) };
  }
  // Actual local captain attachment, not crew, ship motion or a peer's wire flag.
  // A visitor is aboard ANOTHER hull; an exterior recovery rope and a
  // crossed rail jump have not attached the captain to their own deck.
  function ownerAway(){
    if(!on)return false;
    if(deckWalk)return !!(deckWalk.visit||deckWalk.mesh!==P()?.mesh||walker.w.ride?.exteriorRope||
      deckWalk.overboardPending||deckWalk.dockJump?.crossed);
    if(shipHull?.inHull)return false; // the legacy enclosed cabin is still aboard
    return !!(onFoot||canoe?.mode==='canoe');
  }
  function ownerAtHelm(){return on&&!ownerAway()&&!deckWalk&&!shipHull?.inHull;}
  function atEastMooring(s){
    return s===P() && !!docking.berth?.remote && docking.mode==='docked';
  }
  function handlePeer(m) { if(sharedRaid?.active){clearGuestViews();fnet.onPeerState(m);return;} receiveGuestView(m);receiveCabin(m); if (m && typeof m.n === 'string') peerNames.set(m.i, m.n); battery?.onPeer(m); const r = fnet.onPeerState(m); tavern?.onPeer(m); battle?.onPeer(m); houses?.onPeerState?.(m); mm?.onPeer?.(m); /* [v349] */
    if(r?.eastBusy){
      const s=P(),b=r.eastBusy;
      s.x=b.x+96;s.z=b.z;s.yaw=b.yaw;s.anchor=true;s.speed=0;s.turn=0;s.sail=0;
      ctx.camReset?.();toast('BERTH TAKEN · HOLDING OFF CRIMSON WHARF');return;
    }
    if (r && r.moveLost !== undefined) { const b = r.moveLost; // [berth-move] another pirate claimed that berth at the same instant: they keep it
      if (b) { docking.moor(P(), b); if (!onFoot && !shipHull?.inHull) ctx.camReset?.(); toast(`BERTH ${berthLabel(r.lost)} TAKEN · SHIP BACK AT ${berthLabel(b)}`, 2200); }
      else {
        // Both the destination and the old berth were taken simultaneously.
        docking.release();const s=P(),b=r.lost;
        s.x=b.remote?b.x+96:40; s.z=b.remote?b.z:0;
        s.anchor=true; s.yaw=Math.PI/2;s.turn=0;s.speed=0;s.sail=0;
        toast('BERTH TAKEN · SHIP ANCHORED OUTSIDE');
      }
      return; }
    if (r && r.spawnMoved !== undefined) {
      // Claim the fallback in the same packet turn. A delayed fade allowed a
      // second peer to claim it (or an ashore transition to cancel the move).
      // Keep walking/interior camera state independent from the parked hull.
      const s=P(), b=r.spawnMoved, lost=docking.berth;
      if (b) { docking.moor(s,b); if (!hidden()) toast(`BERTH TAKEN · MOORED AT ${berthLabel(b)}`); }
      else {
        const hold=lost?.remote ? {x:lost.x+96,z:lost.z,yaw:lost.yaw} : spawnFrom || {x:40,z:0,yaw:Math.PI/2};
        docking.release(); Object.assign(s,hold,{anchor:true,speed:0,turn:0,sail:0});
        if (!hidden()) toast('ALL BERTHS TAKEN · SHIP ANCHORED OUTSIDE');
      }
      if(deckWalk?.deathWake&&shipRest.posed){stopDeckWalk();queueQuartersWake(s);}
      if (!onFoot && !shipHull?.inHull && canoe?.mode!=='canoe') ctx.camReset?.();
      return; }
    if (r && r.moved !== undefined) { if (r.moved && dockNow(r.moved)) toast(`BERTH TAKEN · MOVING TO ${berthLabel(r.moved)}`); else { docking.release(); toast('NO FREE BERTH'); } } }

  const CREW_EMOTE = { 0: 0, 1: 100, 2: 100, 4: 4, 6: 6, 7: 7 };
  const ambientListener = createAmbientLocation(layout, world);
  const legacyFreshWater=world.footGroup.getObjectByName('foot_freshwater');
  const replacement=legacyFreshWater?.userData?.replacedBy;
  const freshWater=replacement?.isMesh ? replacement : legacyFreshWater;
  const coveWater=world.footGroup.getObjectByName('cove_water');
  const viewSample={depth:0,kind:'',freshWater,coveWater}, warmSample={kind:'',freshWater,coveWater};
  function outsideRope(){return !!(deckWalk&&walker.w.ride?.exteriorRope);}
  function getUnderwaterWarmup(){
    const rope=outsideRope(),W=walker.w;
    if(!on||(!rope&&(!onFoot||!W.body.swim))||houses?.inHouse||shipHull?.inHull)return null;
    const p=rope?liveShipPoint(deckWalk,W.x,W.y,W.z):W;
    if(!Number.isFinite(world.waterAtHeight(p.x,p.z,p.y)))return null;
    warmSample.kind=layout.FM.WATER_KIND.k;
    return warmSample;
  }
  function isSurfaceSeaSwim(){
    const w=walker.w;
    if(!on||!onFoot||!w.body.swim||w.freeSwimming||walker.freeSwim.active||mm?.diveActions?.()||
       houses?.inHouse||shipHull?.inHull||!Number.isFinite(world.waterAtHeight(w.x,w.z,w.y))||layout.FM.WATER_KIND.k!=='sea')return false;
    // Stay out of the river mouth's separate lifted mesh profile.
    return tidalWeight(...layout.harborToFoot(w.x,w.z))===1;
  }
  function getUnderwaterView(){
    // The ladder owns locomotion, not optics. Sample the displayed camera
    // after the live hull transform, including a third-person eye below water
    // while the climber's head/body may already be dry. Never use the deck's
    // flat water=null movement world for an exterior view.
    const rope=outsideRope();
    const ropeRelease=wetRopeRelease&&walker.w.body.swim;
    if(!on||houses?.inHouse||shipHull?.inHull||(!rope&&(!onFoot||!(ropeRelease||walker.freeSwim.active||mm?.diveActions?.()))))return null;
    const {x,y,z}=camera.position,h=world.waterAtHeight(x,z,y);
    if(!Number.isFinite(h))return null;
    viewSample.depth=h-y;viewSample.kind=layout.FM.WATER_KIND.k;
    viewSample.surface=h;viewSample.floor=viewSample.depth>.09&&viewSample.kind==='sea'?world.underwaterFloor?.(x,z):null;
    return viewSample;
  }
  const sharkTarget={x:0,y:0,z:0};
  const isSharkSafe=(x,z)=>!Number.isFinite(x)||!Number.isFinite(z)||zone.inside(x,z)||insideSafeZoneH(x,z);
  function swimSwordAllowed(){
    const W=walker.w;
    return on&&onFoot&&W.active&&inHarbor()&&game.state==='playing'&&
      !deckWalk&&canoe?.mode!=='canoe'&&!houses?.inHouse&&!shipHull?.inHull&&
      !battle.me.down&&!W.carryK&&!ADM.noclip&&!ADM.frozen&&!ADM.god&&
      !isSharkSafe(W.x,W.z)&&graceLeft(isleSafeHud,game.t,SAFE_GRACE_S)<=0;
  }
  function getSharkTarget(){
    const W=walker.w;
    if(!on||!onFoot||!inHarbor()||game.state!=='playing'||!W.active||!W.body?.swim||
       deckWalk||canoe?.mode==='canoe'||houses?.inHouse||shipHull?.inHull||battle.me.down||battle.me.guard>0||
       ADM.god||ADM.frozen||ADM.noclip||anyModalOpen?.()||isSharkSafe(W.x,W.z)||graceLeft(isleSafeHud,game.t,SAFE_GRACE_S)>0)return null;
    const water=world.waterAtHeight(W.x,W.z,W.y);
    if(!Number.isFinite(water)||layout.FM.WATER_KIND.k!=='sea'||water-world.groundAtHeight(W.x,W.z,W.y)<2.5)return null;
    sharkTarget.x=W.x;sharkTarget.y=Math.min(water-.25,W.y+.8);sharkTarget.z=W.z;
    return sharkTarget;
  }
  const sharkHit=(n)=>!!getSharkTarget()&&battle.takeSharkHit(n);
  function sharkInReach(){
    const target=getSharkTarget();
    return !!target&&!!ctx.canPunchShark?.(target,isSharkSafe);
  }
  function sharkPunchPrompt(){
    return sharkInReach()?{label:battle?.swimSword?'SLASH SHARK':'PUNCH SHARK',key:'F',pad:'RT',primary:false,tag:'sharkPunch',fn:defendShark}:null;
  }
  function defendShark(){
    return battle?.swimSword?battle.swingAtShark():sharkPunch();
  }
  function slashShark(){
    // Same guarded local wildlife encounter; never apply player damage.
    const target=getSharkTarget();
    if(!target)return false;
    const result=ctx.punchShark?.(target,isSharkSafe);if(!result)return false;
    if(Number.isFinite(result.yaw))walker.w.yaw=result.yaw;
    ctx.sfx?.playerHit?.(.28);padRumble(.32,.18,95);toast('SHARK DRIVEN AWAY',1450);
    return true;
  }
  function sharkPunch(){
    const target=getSharkTarget();if(!target)return false;
    const result=ctx.punchShark?.(target,isSharkSafe);if(!result)return false;
    if(battle?.stance)battle.setStance(0,true);
    walker.w.yaw=result.yaw;pirate.punchShark?.();
    ctx.sfx?.playerHit?.(.24);padRumble(.22,.12,80);toast('SHARK DRIVEN AWAY',1450);
    return true;
  }
  const sharkWarn=(message)=>{if(getSharkTarget())toast(message?.includes('ATTACK')?'SHARK ATTACK · SWIM AWAY':'SHARK APPROACHING · GET TO SAFETY',1700);};
  const api = {
    arriveBerth(){if(inHarbor()&&game.state==='playing'&&!onFoot)spawnNow(P());},
    sharedRaidStatus:()=>sharedRaid.state(),
    raidVessels:arrivalView.vessels,
    refreshSharedRaid:()=>sharedRaid.poll(true),
    async startSharedRaid(){const same=captureInventoryOwner(),status=await invApi('admin_status');if(!same()||status?.ok!==true||status.owner!==true)return {ok:false,why:'Owner verification required.'};return sharedRaid.start();},
    async stopSharedRaid(){const same=captureInventoryOwner(),status=await invApi('admin_status');if(!same()||status?.ok!==true||status.owner!==true)return {ok:false,why:'Owner verification required.'};return sharedRaid.stop();},
    async startThornPractice(){
      if(sharedRaid?.active||raidCapable())return {ok:false,why:'Use the shared Thornwatch event instead.'};
      const same=captureInventoryOwner(),pv=ctx.pvp();
      const valid=()=>same()&&harborOn()&&!ctf?.mine?.()&&!ADM.frozen&&!ADM.god&&!ADM.noclip;
      if(!pv?.inv?.call||!valid())return {ok:false,why:'Enter Harbor outside a match; turn off admin powers first.'};
      const status=await pv.inv.call('admin_status').catch(()=>null);
      if(!valid()||status?.ok!==true||status.owner!==true)return {ok:false,why:'Owner verification required.'};
      battle.cancelPracticeAttack?.();return practiceRaid.start(valid);
    },
    stopThornPractice(){practiceRaid.stop();battle.cancelPracticeAttack?.();return {ok:true};},
    thornPracticeStatus:()=>practiceRaid.status(),
    async spawnPracticePilly(){
      // Actual authenticated owner status, not a URL/debug flag. This only
      // creates a bounded local practice actor, never a reward issuer.
      const same=captureInventoryOwner(),pv=ctx.pvp();
      if(!pv?.inv?.call||!harborOn()||!onFoot||deckWalk||!populationEnabled('land')||ctf?.mine?.())return {ok:false,why:'Walk near an unsafe Pilly patrol first.'};
      const status=await pv.inv.call('admin_status').catch(()=>null);
      if(!same()||!status?.ok||status.owner!==true)return {ok:false,why:'Owner verification required.'};
      if(!harborOn()||!onFoot||deckWalk||!populationEnabled('land')||ctf?.mine?.())return {ok:false,why:'Walk near an unsafe Pilly patrol first.'};
      return patrol?.spawnPractice?.()||{ok:false,why:'No nearby practice patrol.'};
    },
    getSharkTarget,isSharkSafe,sharkHit,sharkWarn,
    marineSwimmer(){const w=walker.w;return on&&w.active&&nearHullWater()?{x:w.x,y:w.y+.7,z:w.z}:null;},
    get viewBoard(){return viewBoard;},
    viewWetRopeEye(out){if(wetRopeRelease)out.add(wetRopeDrawOffset);},
    viewWetRopeAim(eye,out){
      const D=deckWalk,W=walker.w, entry=D?.wetRopeMount;
      if(!entry||entry.ride!==W.ride||!entry.blend.draw)return null;
      // The visible rider blends onto the rope. Gameplay rays still use the
      // point the unchanged Walker/ship transform would have supplied.
      return liveShipPoint(D,W.x,W.y,W.z,out).sub(pirate.object.position).add(eye);
    },
    get ownCabinRestEye(){return !!(deckWalk&&!deckWalk.visit&&shipRest.state?.spot.cabinRest);},
    get deckWake(){return !!deckWalk?.deathWake;},
    viewRestEye(out){const q=shipRest.state?.spot.cabinRest;if(!deckWalk||!q)return false;deckWalk.deckFrame.localToWorld(out.fromArray(q.eye));return true;},
    afterHarborDraw, get helmTransition(){return helmFrames>0;}, get pierTransition(){return pierBusy();},
    // A camera cut can fail after the prompt already switched to TAKE HELM.
    // Only own-ship wheel entries qualify; never teleport a visitor, swimmer,
    // cabin explorer or a captain who has already moved away.
    get recoveringHelmCut(){return !!(on&&deckWalk?.fromHelm&&!deckWalk.visit&&!deckWalk.atSea&&
      (helmFrames>0||performance.now()-helmCutAt<12000)&&!walker.w.ride&&!walker.w.rest&&
      deckWalk.surface.nearHelm()&&canDeckWalk());},
    recoverHelmCut(){if(!api.recoveringHelmCut)return false;helmCutAt=-Infinity;return stopDeckWalk();},

    get deckAtSea(){return !!(deckWalk?.atSea&&!deckWalk.physicalGuest);},
    get deckSeaManual(){return !!(deckWalk?.atSea&&deckWalk?.controllerSea);},
    get deckYaw(){return deckWalk?.atSea?(deckWalk.physicalGuest?(peerGuestShip(deckWalk)?.yaw??deckWalk.frame.yaw):P().yaw)-deckWalk.frame.yaw:0;},
    viewSetDockHelm(release){leaveFirstDockHelm=release;},
    get canViewDeck(){return !deckWalk&&(seaDeck() || (firstDockHelm() && canDeckWalk()));},
    viewWalkDeck(){if(deckWalk?.physicalGuest)return false;return deckWalk?.atSea?stopDeckWalk():(firstDockHelm()?startDeckWalk(false,true):startDeckWalk(true));},
    get poolShotEye(){return !!tavern?.pub?.poolShotEye;},
    get viewSuspended(){
      return !!(landScope || deckWalk?.scope || imap.isOpen || treasure.isOpen ||
        sideStory?.cardOpen || (casinoUi?.isOpen && !casinoUi.worldEye) || houses?.storageOpen || window.PFP_PETS?.isOpen ||
        document.documentElement.classList.contains('mg-on') || document.documentElement.classList.contains('pfp-tedit'));
    },
    viewAction(i,{ambient=false}={}) {
      const a=[actA,actB,actC,actD][i];
      if(!on || !a?.fn || a.disabled || (ambient&&a.quietCast))return '';
      return String(a.label||'Interact').replace(/<[^>]*>/g,' ').trim();
    },
    viewPress(i) {
      if(game.state==='playing' && !anyModalOpen() && api.viewAction(i))press([actA,actB,actC,actD][i]);
    },
    get viewFishing(){return fishingFrame;},
    viewCycle(){if(dockWeaponStanceAllowed(on,onFoot,walker.active,canoe?.mode==='canoe'))battle?.cycleStance?.();},
    viewCrouch(){crouchInput.press();},
    get scubaOxygen(){return scubaSnapshot();},
    get voyageFilm(){return story?.showing?.()===true;},
    get story() { return story; }, get idolShards() { return idolShards; }, // [story-missions]
    get tavern() { return tavern?.pub || null; },
    layout, world, zone, docking, walker, fnet, NO_TARGET, plaza, battery, battle, crewFight, crewOrderAvailable,crewMenu,issueCrewOrder, toast: (m, ms) => toast(m, ms), // [v347] shore <-> sea combat toasts (pvp.js)
    get lootBags() { return lootBags; }, safeZone: { inside: (x, z) => insideSafeZoneH(x, z), zoneAt: (x, z) => zoneAtH(x, z), coliseum: (x, z) => isInsideColiseumH(x, z), hud: isleSafeHud },
    getUnderwaterView, getUnderwaterWarmup, isSurfaceSeaSwim,
    presentAura:(eye,first,suppress=false)=>nftAura.presentSelf(eye,first&&game.state==='playing',undefined,suppress),
    // Private interiors replace the outdoor scene. Shops and the live casino stay in the
    // Harbor scene and are masked by their bounded roof prisms instead.
    get indoorWeatherBlocked(){
      if(privateRoomWeather(on,houses,shipHull))return true;
      if(!on||!deckWalk||deckWalk.scope)return false;
      const {surface,frame}=deckWalk,W=walker.w;
      if(W.ride||W.body?.swim)return false;
      const [x,z]=surface.local(W.x,W.z),y=(W.y-frame.y)/(frame.scaleY??frame.scale);
      const floor=surface.deck.at(x,z,y);
      return !!floor&&Math.abs(floor.y-y)<.56&&(floor.stage==='hold'||floor.stage==='holdStairs');
    },
    weatherShelter:camera=>on?world.weatherShelter(camera):null,
    setSurfaceWeather:world.setSurfaceWeather,
    crewAttentionMode(){
      const W=walker.w;
      if(W.body.swim||walker.freeSwim.active||W.down||restPosed()||houses?.inHouse||shipHull?.inHull)return '';
      if(deckWalk){
        const {surface,frame}=deckWalk,[x,z]=surface.local(W.x,W.z);
        const stage=surface.deck.at(x,z,(W.y-frame.y)/(frame.scaleY??frame.scale))?.stage;
        return stage&&stage!=='room'&&stage!=='hold'&&stage!=='holdStairs'&&stage!=='cabin'&&stage!=='passage'?'deck':'';
      }
      return onFoot&&canoe?.mode!=='canoe'?'shore':'';
    },
    get on() { return on; }, get onFoot() { return onFoot; }, get deckWalking() { return !!deckWalk; }, get canoeing() { return canoe?.mode === 'canoe'; }, get inHull() { return !!shipHull?.inHull; }, get posed() { return restPosed(); }, standUp, shipHull, canoe, pet: petF, pirate, goAshoreAt,
    ship, camera: cameraHook,
    ambience: () => ambientListener({on,onFoot,inHull:!!shipHull?.inHull,inHouse:!!houses?.inHouse,canoeing:canoe?.mode==='canoe',w:walker.w}),
    focus: () => (on && onFoot ? walker.w : on && canoe?.mode === 'canoe' ? { x: canoe.state.cx, z: canoe.state.cz } : null), followers: crewF, // [v314] the sea follows the canoe
    canoeHull: () => (on ? canoe?.hullCap?.() : null),
    // [Raul emotes] the crew's answer: copy Arr! / Attack! / Yo ho ho!, bow on GG, nod + look on the points (Follow me! / Boss incoming!); none on Need help! / Retreat!
    // [Raul emotes] quick-chat on land (js/emotes.js sendEmote / js/pvp.js onEmote): body motion (js/onfoot/emotePose.js) on your pirate, your shore
    // crew answer it (CREW_EMOTE, staggered); returns the pirate to hang the bubble over (null = aboard: the bubble stays on the ship)
    footEmote(e) { if (!on || !onFoot || !pirate.object.visible || restPosed()) return null; pirate.emote(e); // [bed-desk] no jig in bed
      const ce = CREW_EMOTE[e]; if (ce != null) (crewF?.list || []).forEach((c, i) => { if (c.p.object.visible && !c.spectating) c.p.emote(ce, 0.12 + i * 0.1); });
      bcLink?.emo?.(e); return pirate.object; },
    peerEmote(id, e) { const p = on ? fnet.peers.get(id) : null; if (!p) return null; p.pirate.emote(e); return p.pirate.object; },   // a harbor pirate walking in YOUR copy
    // Same restrictions as canFire, without triggering its attempted-shot toast.
    gunsLocked: s => !!(on && ((docking.berth?.remote && docking.mode !== 'sea') || !zone.canFire(s, game.t))),
    canFire(s) { if (!on) return true; if(s===P() && docking.berth?.remote && docking.mode!=='sea')return false; const ok = zone.canFire(s, game.t);
      if (!ok && s === P() && !onFoot && performance.now() - lastShot > 1200) { lastShot = performance.now(); toast(zone.inside(s.x, s.z) ? 'SAFE HARBOR · NO FIRING' : 'NO FIRING · JUST LEFT SAFE HARBOR', 1200); }
      return ok; },
    ownerAway, ownerAtHelm, adminPersonalTool,
    invuln: (s) => on && !!s && (atEastMooring(s) || zone.inside(s.x, s.z) || (s===P()&&ownerAway())),
    isSafe: (s) => on && !!s && (atEastMooring(s) || zone.inside(s.x, s.z)),
    aiSteer: (e, desired) => on ? zone.steer(e, desired) : desired,
    netState: () => (on ? sharedRaid?.active?{...footNetState(false),ba:0,bh:null,cm:0,ct:'',bdir:null}: { cqVisit:allowVisitors&&docking.mode==='docked'&&P()?.alive&&!P()?.sinking?1:0, ...footNetState((battle?.fastHz?.() || 0) > 1), ...tavern?.netState(), ...(battery?.netState() || {}), ...(battle?.netState() || {}), ...(houses?.netState?.() || {}), ...(mm?.netState?.() || {}) } : {}), // [v349] + mc (smuggler crate) // [Timothy] + 'bc'/'ba'/'bh' · [storage-houses] + ih
    onPeerState: (m) => { if (on) handlePeer(m); else if (m && typeof m.i === 'string' && typeof m.dk === 'string') docking.onPeer(m.i, m.dk, m.ds === 1 ? 1 : 0); }, // [v157] off: just note their berth (spawnPick skips it)
    // [v339] Harbor session auto-resume helpers (js/main.js pfp_harbor_resume_v1)
    resumeState: () => { const W = walker?.w, s = P?.(); return { onFoot: !!onFoot && !shipHull?.inHull && canoe?.mode !== 'canoe', inHull: !!shipHull?.inHull, moored: docking.mode === 'docked', x: +(onFoot ? W?.x : s?.x) || 0, z: +(onFoot ? W?.z : s?.z) || 0, yaw: +(onFoot ? W?.yaw : s?.yaw) || 0 }; },
    // [v347] BANKSY t1826u "make them spawn at ship when refresh tab incase get stuck": a tab refresh NEVER puts you back ashore / in the
    // hull where you were (that re-trapped pirates stuck in geometry): always aboard YOUR ship at its Harbor berth.
    applyResume: (r) => { if (!r || !on) return false; try { const s = P();
      if (shipHull?.inHull) leaveHull(); if (onFoot) goAboard(true); canoe?.clearAll?.(s, controls);
      if (docking.mode !== 'docked' && s && !ctx.pvp()?.firstBerthSea) { s.alive = true; s.sinking = 0; if (s.mesh) s.mesh.visible = true; docking.release(); spawnNow(s); }
      return docking.mode === 'docked' && !onFoot && !shipHull?.inHull;
    } catch (e) { console.warn('[resume] apply', e); return false; } },
    ctf, ladders, lighthouse, /* [dock-ladders] */ dockAt: (id) => { const b = layout.berths.find(q => q.id === id); if (b) dockNow(b); }, goAshore, goAboard, setSail, enterHull, leaveHull, weighAnchor, interact, zipline: zip, /* [Emerly zipline] */  openBoard, closeBoard, treasure, houses, get inventory() { return inventory; },
    // [v103] main.js drawRadar: on foot, draw the island map instead (true = drawn)
    drawMinimap: (ctx, W, st = {}, suppressed=false) => { mapSt = st;
      if(suppressed){radarEl?.classList.remove('isle-tap');updateMapLocHud();return true;}
       if (on && !onFoot && !imap.ready) imap.bakeRadar(4); const ok = on && onFoot && imap.drawLocal(ctx, W, { ...minimapState(st), pillyBlips: game.state === 'playing' && populationEnabled('land') ? patrol?.visibleMarkers() : null }, walker.w.camYaw); radarEl?.classList.toggle('isle-tap', !!(ok || (on && !onFoot && game.state === 'playing'))); updateMapLocHud(); return ok; }, // [v108] on foot only (local, heading-up); on the ship = the original harbor radar // [sea-map] BANKSY t2739u: tap / click the ship radar for the full map at sea too
    islandMap: imap, openIsleMap,
    // [t1726u] ZERO Safe Zone / Safe Harbor visuals on the at-sea ship radar
    radarZones: () => false,
    stats: () => ({ ...world.stats, berths: layout.berths.length, shipCircles: layout.shipCircles.length, sets: sets.length }),
  };
  function goAshoreQuiet(x, z, yaw) {
    onFoot = true; controls.enabled = false; document.documentElement.classList.add('pfp-onfoot');
    try { walker.enter(x, z, yaw ?? 0); } catch {}
    try { crewF?.enter(paceShoreCrew); petF?.enter(walker.w); } catch {}
  }
  function goAboardQuiet() {
    if (!onFoot) return;
    onFoot = false;
    try { mm?.cancelDive(); showFreeSwim(false); walker.exit(); crewF?.exit(); petF?.exit(); pillyF?.exit(); } catch {}
    document.documentElement.classList.remove('pfp-onfoot');
    controls.enabled = false;
  }
  initHarborTutorial({
    camera, controls, game, world, layout, walker, shipHull, touch, pumpfun, plaza, canoe, docking,
    inventory: () => inventory, toast, firstContact: () => false,
    getPlayer: ctx.getPlayer, pvp: ctx.pvp, hidden, on: () => on, onFoot: () => onFoot,
    imap, enterHull: enterHullForTut, leaveHull: leaveHullForTut, goAshoreAt, camReset: ctx.camReset,
    goAshoreQuiet, goAboardQuiet,
  });
  harborExtras(on || viewing); // [v330] t1754u: the scene-level island pieces start hidden until the harbor world switches on
  // Enter the Harbor before optional shader warmups. HQ renders lazily when
  // approached; neither its boards nor remote building materials should gate play.
  // Keep the old eager behavior available for controlled profiling.
  if(warmQs.get('gpuwarm') === '1')try{
    await mmReady;
    const hqWarm=(navigator.deviceMemory&&navigator.deviceMemory<=2)?{skipped:'low-memory'}:await pumpfun.prepare(renderer,scene);
    const buildings=await warmBuildingGPU({renderer,scene,camera,roots:[world.root.getObjectByName('foot_coast'),world.root.getObjectByName('plaza_v2_shops'),world.root.getObjectByName('mm_money_makers')],textures:[LIB_U.uLib.value]});
    api.gpuWarmup={hq:hqWarm,buildings};
  }catch(e){console.warn('[harbor] GPU warm-up skipped',e.message);}
  // [lag-fix] BANKSY pt2941u "fix the lag": the first on-foot frame drew the island from ground level for the first time: the deck-crew
  // near LOD, the battle-area rings, the cottage plaques + ~45 textures / ~120 meshes = shader compiles + GPU uploads in ONE ~0.6-1.2 s
  // frame (4x CPU) as you stepped off the ship. Draw that same view once ahead of time from each berth's step-ashore camera pose (the
  // walker's own camera maths) into a 1x1 scissored corner of the canvas, with the real scene, lights, fog + tone mapping (identical
  // program keys); the next real frame overwrites that pixel. Under the harbor loading cover, then again once you moor at a berth.
  // Never on foot / in the hull / canoe. ?footwarm=0 = off; PFP.dock.footWarm = the report (programs + uploads before / after).
  const FOOT_WARM=warmQs.get('footwarm') === '1', warmedBerths=new Set(), vp0=new THREE.Vector4(), sc0=new THREE.Vector4(), wcam=camera.clone();
  function ashorePose(b){const x=b.ashore.x,z=b.ashore.z,yaw=b.out?Math.atan2(-b.out.x,-b.out.z):b.yaw+Math.PI,y=world.ground(x,z),d=walker.w.dist||6,pt=0.28,cp=Math.cos(pt);
    wcam.copy(camera);wcam.position.set(x-Math.sin(yaw)*d*cp,y+1.7+Math.sin(pt)*d,z-Math.cos(yaw)*d*cp);wcam.lookAt(x,y+1.5,z);wcam.updateMatrixWorld(true);return wcam;}
  // [dock-lag] BANKSY "lag when getting off the ship": the v662 prerender never drew YOUR walking pirate, the shore crew or your pet (all hidden until
  // walker.enter), so stepping ashore still compiled their skinned / gear shader variants on the first on-foot frame. Show them at the
  // step-ashore spot for this one 1x1 draw (gear dressed as enter() will dress it), then put visibility + transforms back exactly.
  function warmFootFigures(b){
    const saved=[];
    if(!b?.ashore)return saved;
    const x=b.ashore.x,z=b.ashore.z,yaw=b.out?Math.atan2(-b.out.x,-b.out.z):b.yaw+Math.PI,y=world.ground(x,z),bx=-Math.sin(yaw),bz=-Math.cos(yaw);
    const keep=(o)=>{if(!o)return;saved.push([o,o.visible,o.position.clone(),o.quaternion.clone(),o.scale.clone()]);};
    try{
      keep(pirate.object);pirate.object.visible=true;pirate.object.position.set(x,y,z);
      (crewF?.list||[]).forEach((c,i)=>{const o=c.p?.object;if(!o)return;keep(o);o.visible=true;o.position.set(x+bx*(1.2+i*0.9),y,z+bz*(1.2+i*0.9));});
      for(const f of [petF,pillyF]){const o=f?.mesh;if(!o)continue;keep(o);o.visible=true;o.position.set(x+bx*1.2,y,z+bz*1.2);}
      scene.updateMatrixWorld(true);
    }catch(e){console.warn('[harbor] ashore figure warm',e?.message);}
    return saved;}
  function restoreFootFigures(saved){for(const [o,v,pos,q,sc] of saved){o.visible=v;o.position.copy(pos);o.quaternion.copy(q);o.scale.copy(sc);}if(saved.length)scene.updateMatrixWorld(true);}
  function prerenderView(cam,b){
    if(renderer.getContext?.().isContextLost?.())return;
    const figs=warmFootFigures(b);
    try{for(let i=0;i<6;i++)world.update(cam,game.t,0);}catch{}   // [dock-lag] (a few calls: terrain LOD builds are capped at one new geometry per frame) terrain LOD geos + foliage / grass for the step-ashore camera built now, not on the disembark frame
    const tgt=renderer.getRenderTarget(),st=renderer.getScissorTest(),ac=renderer.autoClear,wv=world.root.visible,tog=[],unc=[],lods=[];renderer.getViewport(vp0);renderer.getScissor(sc0);
    try{if(!wv){world.root.visible=true;harborExtras(true);}   // under the join cover the harbor world is still switched off: on for this one draw only
      // pieces the on-foot frame shows that the ship view keeps hidden (or culled / on a far LOD level): the battle-area rings, the cottage
      // plaques, the zipline, the deck crew's near LOD. Shown + unculled for this one draw only, then put back exactly as they were.
      for(const c of scene.children)if(EXTRA_RE.test(c.name||''))c.traverse(o=>{if(!o.visible){o.visible=true;tog.push(o);}if(o.frustumCulled&&(o.isMesh||o.isSprite)){o.frustumCulled=false;unc.push(o);}});
      scene.traverse(o=>{if(!o.isLOD)return;if(o.autoUpdate){o.autoUpdate=false;lods.push(o);}for(let q=o;q&&q!==scene;q=q.parent)if(!q.visible){q.visible=true;tog.push(q);}for(const l of o.levels){l.object.traverse(q=>{if(!q.visible){q.visible=true;tog.push(q);}if(q.frustumCulled&&(q.isMesh||q.isSprite)){q.frustumCulled=false;unc.push(q);}});}});
      renderer.setRenderTarget(null);renderer.setScissorTest(true);renderer.setScissor(0,0,1,1);renderer.setViewport(0,0,1,1);renderer.autoClear=false;renderer.render(scene,cam);}
    catch(e){console.warn('[harbor] ashore prerender',e?.message);}
    finally{restoreFootFigures(figs);for(const o of tog)o.visible=false;for(const o of unc)o.frustumCulled=true;for(const o of lods)o.autoUpdate=true;if(!wv){world.root.visible=false;harborExtras(on||viewing);}renderer.autoClear=ac;renderer.setViewport(vp0);renderer.setScissor(sc0);renderer.setScissorTest(st);renderer.setRenderTarget(tgt);
      try{for(const o of scene.children)if(o.isLOD)o.update(camera);scene.traverse(o=>{if(o.isLOD&&o.autoUpdate)o.update(camera);});}catch{}}
  }
  const pause0=()=>new Promise(r=>setTimeout(r,0)), busy=()=>onFoot||!!shipHull?.inHull||(canoe&&canoe.mode!=='sea');
  async function warmAshore(tag,berths){
    if(!FOOT_WARM||busy())return;const I=renderer.info,t0=performance.now(),rep={tag,berths:0,programsBefore:I.programs?.length||0,geoBefore:I.memory.geometries,texBefore:I.memory.textures,maxMs:0};
    for(const b of berths){if(!b?.ashore||warmedBerths.has(b.id)||busy())continue;const t=performance.now();prerenderView(ashorePose(b),b);warmedBerths.add(b.id);rep.berths++;rep.maxMs=Math.max(rep.maxMs,Math.round(performance.now()-t));await pause0();}
    Object.assign(rep,{programsAfter:I.programs?.length||0,geoAfter:I.memory.geometries,texAfter:I.memory.textures,ms:Math.round(performance.now()-t0)});
    if(rep.berths){(api.footWarm||(api.footWarm=[])).push(rep);console.info('[lag-fix] ashore warm',JSON.stringify(rep));}
  }
  setCasinoFootProbe(() => {
    const W=walker.w;
    if (!on || !onFoot || !W.active || shipHull?.inHull || houses?.inHouse || zip?.riding || globalThis.__pfpTutOpen) return null;
    const [x,z]=layout.harborToFoot(W.x,W.z);
    return [x,z,W.y];
  });
  if(FOOT_WARM){await warmAshore('cover',layout.berths.slice(0,1)).catch(()=>{});   // one pose uploads nearly all of it; your own berth is warmed once you moor
    let lastB=null;setInterval(()=>{const b=docking.mode==='docked'?docking.berth:null;if(b&&b!==lastB){lastB=b;if(!warmedBerths.has(b.id))warmAshore('moor',[b]).catch(()=>{});}},500);}   // right after the join / respawn moor (the harbor is still settling in), not later mid-play
  return api;
}

// Read the live lists directly. Quest steps and zipline spots change while
// walking, and a snapshot or a cached nearest object would go stale.
function nearestHarborPrompt(W, dock, foot, spots, hasRod) {
  let winner = null, bestDistance = 1e9;
  for (let i = 0; i < 3; i++) {
    const list = i === 0 ? dock : i === 1 ? foot : spots;
    if (!list) continue;
    for (const q of list) {
      if (Number.isFinite(q.scopeFloor)&&Math.abs(W.y-q.scopeFloor)>(q.yReach??1.05))continue;
      if (q.kind==='cannon' && q.yReach!=null && Math.abs(W.y-q.y)>=q.yReach) continue;
      const r = q.r || 3, dx = q.x - W.x, dz = q.z - W.z;
      if (Math.abs(dx) >= r || Math.abs(dz) >= r) continue;
      if (q.used || (!hasRod&&q.src?.id==='lagoon_fish')) continue;
      if ((q.kind === 'pumpfun' || q.kind === 'referral') && W.y > HQ.floor + HQ.ceil) continue;
      const distance = Math.hypot(dx, dz);
      const step = q.kind === 'story_step'||q.kind === 'voyage_offer';
      if (!(distance < r && (distance < bestDistance || step))) continue;
      // Hidden callbacks query live quest/mission state. Only run one if
      // this spot can win; keep the source order, tie and floor rules.
      if (q.src?.hidden?.() || (q.src?.id === 'lagoon_grotto' &&
          Number.isFinite(q.src.yReach) && Math.abs(W.y - q.src.y) > q.src.yReach)) continue;
      winner = q;
      bestDistance = step ? -1 : distance;
    }
  }
  return winner;
}
