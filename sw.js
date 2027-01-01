// PUMPFUN PIRATES service worker: caches the app shell + pinned three.js CDN modules for offline play.
// Bump VERSION whenever you change any file so phones pick up the update.
const VERSION = 'pfp-v1455'; // Contextual captain and hull HUD with separate treasure bearing
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: VERSION = 'pfp-v642'; // [v642] Quest cards drop the fine print; quest idol shards have no daily cap (qst_ spots); return to the giver to start the next quest or close a chapter; chapters start with different characters around the map; one bold gold '!' on the minimap and island map for the next-quest spot (clamped to the edge as an arrow)
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: VERSION = 'pfp-v639'; // [v639] Her braid hangs OVER the back of coats, suits and capes (rigid push + reskin to head / spine / hips): no more shredded strands through the coat, no braid inside the body in swim / cannon / jump; look unchanged
// prev: VERSION = 'pfp-v638'; // [v638] Quest Booty for guests too (device-key save, no sign-in wording) and no daily limit on quest Booty (idol shards keep the server's 2/day, never block the pay)
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: VERSION = 'pfp-v636'; // [v636] Shirts/tanks hide covered skin right down to the hem, and all pants hide skin under the cloth down to the hems (fixes knee/hem pokes, crew breeches)
// prev: VERSION = 'pfp-v635'; // [v635] Her wrestling singlet closed up to her chest (cloth-covered skin only) and at the leg cuffs, seat by the braid ties no longer pokes through
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: const VERSION = 'pfp-v1413'; // Emergency export for current unsaved terrain edits
// prev: // [v178] Raul's shop items 2 (beards, earrings, gold teeth, boots, capes, pets, special pegs, ship flags + figureheads); [v177] Timothy's shared material library + gate junction; [v176] load fix, no SAFE HARBOR pill, moored ships ride higher
const SHELL = [
  "./js/island/casinoParcel.js",
  "./js/gallery/light.js",
  "./js/gallery/exhibit.js", "./js/gallery/lot.js", "./js/gallery/rooms.js", "./js/gallery/sculpture.js",
  './js/retailController.js',
  './js/retailReceipt.js',
  './js/retailRegistry.js',
  './js/shipRackDialog.js',
  './js/shipSupplyItems.js',
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./favicon.ico",
  "./css/style.css",
  "./css/islandShop.css",
  "./css/account.css",
  "./js/main.js", "./js/buildVersion.js", "./js/xpCurve.js", "./js/milestoneSkins.js", "./js/perfDiagnostic.js",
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
  "./js/dock/index.js", "./js/dock/thornPractice.js", "./js/dock/raidAuthority.js", "./js/dock/raidArrivalManifest.js", "./js/dock/raidArrivalTimeline.js", "./js/dock/raidArrivalView.js", "./js/dock/raidHud.js", "./js/dock/raidProbe.js", "./js/dock/raidRewards.js", "./js/dock/raidView.js", "./js/dock/nftAura.js", "./js/dock/levelAura.js", "./js/dock/prestigeAura.js", "./js/dock/deckWalk.js", "./js/dock/bedDesk.js", "./js/dock/quartersRest.js", "./js/dock/holdWater.js", "./js/dock/shipSwimHull.js", "./js/dock/pillyPatrol.js", "./js/dock/lighthouseClimb.js", "./js/dock/ladders.js", "./js/island/dockLadder.js", "./js/hullReach.js",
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
  "./js/inventory/itemGuide.js", "./js/inventory/foodUse.js", "./js/inventory/forgeRecipes.js", "./js/inventory/treasureForgeRecipes.js", "./js/inventory/forgeController.js", "./js/inventory/forgeDialog.js", "./js/inventory/forgePosition.js", "./js/dock/cabinTreasure.js", "./js/inventory/pack.js", "./js/inventory/packPanel.js", "./js/inventory/packStyle.js",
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
  "./js/collectionAuthority.js", "./js/newCollectionCatalog.js", "./js/treasureAccessories.js", "./js/treasureAccessoryDialog.js", "./js/treasureJewelryArt.js", "./js/inventory/treasureExactRecipes.js",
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
  "version": "v1455",
  "files": {
    "./js/fleetLivery.js": "890d22355779d1355983ce164505d35852f1e0f94eb53e56ee1df426d899d5ad",
    "./js/skinPreview.js": "84f492f703fd570bad8fcdb6dccd5e3723fd267396907d5ecc904d5262bd8eed",
    "./assets/ships/pvp/newShips/poseidon.js": "f6aa00a0d72a5ad6a8af99c7c1c6d40dab35d294fab9d827bb5f6572a0a12aad",
    "./assets/ships/pvp/flameFlow.js": "26f94f25e781d05deeccf496e1fdc0c754d5e9e227e8f453933926e4f31ef90d",
    "./assets/ships/pvp/flamingRedesign.js": "93d8274f9f3f5a32f58cfc5da61ed64a0860bae55962766e92bfbb73a83b3835",
    "./css/islandShop.css": "f06c4054f22461207f74df383855e02dcce00b0e950c7a1fd217b075fbde54c7",
    "./css/shipPaint.css": "0e95942ec513ce70b281b87b69c0cf119cf3e3ef926184f268d3628a37438aa0",
    "./css/style.css": "1ff0930e2b2558b4ce7e1ba492db283519e67873dc3bbd0c5bfc41e78b1ced25",
    "./index.html": "87ad50cb70694e5459b85c8e84c59fc362fcad8a558f49ddb78e4e26cdc3f902",
    "./js/accountProgressHud.js": "ae2ddd7f8c25f1d30163f0937223c9f4cb8f99df38148f4f757c090fcf14e008",
    "./js/accountUi.js": "31353fe2f581bd4c2023728a0b02d68e7810087168b273a30764839e1d0b1a28",
    "./js/actionNotices.js": "70e1e142e1105fc3e988112263395118d4abee3c49d0d364f71f872caaea70ce",
    "./js/adminMenu.js": "2aca5ae1a4058626465f9cf20361376b0613c4d80212365f26016e5f56d16514",
    "./js/adminPortal.js": "79e65882df95ac2e173c657145ce8f15e54e7c00509f0376d59cc7aabefc7a13",
    "./js/adminSpawn.js": "100ae36df3f7fc281577eef7956c927016e0dfdb8c74649e92744be7d9acf649",
    "./js/adminState.js": "66c135f82d2edcbc0808643807571864bc4dff90cd37d46b488ec6c77664ba03",
    "./js/adminWorld.js": "e8ad8b3b7d13822e7ccebe7e0f2c3886780d00076ffc2df42c670064c2a03daf",
    "./js/audio.js": "a62b1f7ef89590ab0e8d68417d4579989140185ecc6fd031fc8b8dad3ae9efab",
    "./js/beaconSurface.js": "1b5a8d394ac77ec829504380ab2ef1442a87ae3835d334717a4c4596296b4e5d",
    "./js/boot.js": "7aca1819bbf3c38c25d29b076888a5cdf34df505d718c2b5fd0d4e078e07efc9",
    "./js/bootPeg.js": "33b859fda15aa4cad60dcd51dc7dd301344d5152eb35e7b01c8a24be85e1171a",
    "./js/buildVersion.js": "7723ade0a2ec43c05151bab29407bcdedde1e0f05a9e9a33ba8451430c88e709",
    "./js/captainBoard.js": "e423fde05dc9a46ee4dace358edb5d2dec4ac475cabea727e5b583c324db6ed1",
    "./js/captainQuarters.js": "81975e9ee4a1cb7bd16e57c27ef78ea16d1dba16c6ee995714f472f358f7a70a",
    "./js/carryWeapons.js": "501294696a4d5b8810091bb943b000aa47c2b28103beac829f98d31921da74c2",
    "./js/casino/engine.js": "0f95392e1eb74eb59e0ce22c40eb8cbd8cc10c6755886f36e25ce56fe3d3961a",
    "./js/casino/liveTable.js": "b4863653935f948f9f650d2a7ee0f6be4faa50acfe7464e5f409ad3199c9d468",
    "./js/casino/ui.js": "b790b415bae0dce3b0c9a4367ba28965c0251237b223a1c3eb1e0e9184f566cc",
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
    "./js/dock/ambientLocation.js": "3a7a70db9148ac693737cbaaeb8d54e00781c6a754a2eb9def9f12debfea4ad7",
    "./js/dock/battery.js": "1f5942bdc6f970961b3a69988bea22a28eb3d8dbc07de2673efacf461c403726",
    "./js/dock/berthSync.js": "65d37b4048f1b27c10bd8b8f5c62f0711eac5d3e33daa9a1d08d0c31a1f754e8",
    "./js/dock/canoe.js": "ca91176793d09a6bce3374a93525416f09536bb48494ccd86c95df1744fde753",
    "./js/dock/chapters.js": "e7c215cbe20392f87906b0c72e483613684fa9d46b725b524654c82c936a4e69",
    "./js/dock/chestReveal.js": "b56935cc1f624a10995e0e4c1ac1a9c4942fd8bb48014e93f66ef4e3645b5a1c",
    "./js/dock/deckWalk.js": "a0d621cbcd4ccf43b75c5be91d777e83ad6dda1ff00726dacb7c006580d3559e",
    "./js/dock/deepTreasure.js": "60fd2a5c7c85fb57a47ac95f14f9ccd87f0eb2992a73aaff837397eac8150f2c",
    "./js/dock/digVisual.js": "5da2d45987fdb4d690bb99601c0c8ba30cfccd27f63314b23ba68eb75cb9d5db",
    "./js/dock/drownedBellPlayable.js": "49516ec614870386af9a9652d9ba1da6e7c40dbc72c60190425c239fd7a1ce5e",
    "./js/dock/drownedBellScenes.js": "6aea91423ec97f74db27883d15d283a273dbebd4832f94080ada6519ee2eb1df",
    "./js/dock/fifthLight.js": "cb469c6feedc2012bc795257d07d3449453ef36d494a8672e864d3c52fa81ab7",
    "./js/dock/fifthLightCampaign.js": "d1539b2fd4c1d54844e6a27ba057e5765d65958b115999c3ce6e4cfd745bf874",
    "./js/dock/fifthLightCast.js": "093d4423a2fffbd04a084cc81e8ca24304e2b2f426696e458b4a0636b0c2bd08",
    "./js/dock/fifthLightLocal.js": "68b1ce6c33e04b670f646c827de1f0b38927387350b567b45f1d479c271bac55",
    "./js/dock/fifthLightRoute.js": "07b9effdaff9657a9010d70a297b046392aa94bff38dbeeea33d1d41b913a13a",
    "./js/dock/fifthLightScenes.js": "48767f321f6dbe40699fb5445f735f403e854a57e4e978cdd1a3b7996489785d",
    "./js/dock/gpuWarmup.js": "efe6c7a709a77a74cb5d272558acf20f0d9bf94bea80eb57d020ac70fbf25bdb",
    "./js/dock/harborShipModel.js": "47b0ca759b74291b8d97b2659c915a460f529676cb5c9b0fe5b757f663200dc0",
    "./js/dock/holdWater.js": "bac6de583d9ffe65e7b158db629579159540af540cc2c6f2c4b44229c841e15a",
    "./js/dock/houses.js": "2301708643c04224b4b99567a1aeaae447438551b26ac06d067183ee8c8ba825",
    "./js/dock/index.js": "61f0ec00b352fd03c423d9b855e2508ed8c704427ef085eaf1237da0e05d73b7",
    "./js/dock/indoorWalls.js": "5e526c462a57be2f0a614fdcef1350dd08294b09ea4bc83e96dc1976dd3977a2",
    "./js/dock/ladders.js": "6b31fa9e420af71983f0a9fa7d390934c11947f63ed04503823feaa0bcf08909",
    "./js/dock/ledgeMantle.js": "fb64bcb3482dd764eee42068e8737f8117e07447636859027cd814d1736f34e2",
    "./js/dock/missionTracker.js": "07e7489ace532d96ac19368793a8a303cfe01c392280baf6ff58297d3d7849ac",
    "./js/dock/nftAura.js": "6b1dbbeecfec39339d6224c63df2f9df0ce3f3dff98b188959cc91ee2c7a44eb",
    "./js/dock/pillyPatrol.js": "a2f9f9f47a8c606501ef484368662f7e2c652f72ec5dc1bb5e4cec30950c58aa",
    "./js/dock/pillyRewards.js": "84f95b79ed59aea06257240860d52a008f50cabfb686b5427c0413ffd1ec841b",
    "./js/dock/pillySites.js": "1082d49c9e8f067631cc972755334ec537058ebf69a3ca191375df042fcdf89e",
    "./js/dock/plaza.js": "42bb6b8f0645ed1b4586454b3ce8262ba8d0dd18fb705d566bc424fa411d2117",
    "./js/dock/portableFishing.js": "897036e3c5e1724d8b414bc0bf4fa538b49532d27ad99e02a3446aed0a8b2bf9",
    "./js/dock/powderTrailPlayable.js": "242f865c0f81965487dcf5b3be76cbcc801dae56f20453513267f902478fbc5d",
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
    "./js/dock/shipHull.js": "1d13f17328e1e654c8afe607a9e84e2f18112062c63f409fb29b7128c32fbb99",
    "./js/dock/shipSwimHull.js": "bc0a7d3ac023ce4fd5d1d2c76101d20a7b2799d265fa6b8451faddc5a911e09b",
    "./js/dock/shorePad.js": "f7e136d57ebf6b2b26cd313b3fa7ed13fc4e524296c302fd9908e805d910fac3",
    "./js/dock/storyCourse.js": "38dbed201fbbe5c224eba750af70a52d88c6e6cc86cea8e2adaf22b26ba25ad3",
    "./js/dock/storyMissions.js": "0503c1fca3dc06c73759131f20074ef74a76d5c7c458e8a8273842e5cc38fe3e",
    "./js/dock/thornPractice.js": "8261dc8fa9e8e34929a3007eb31ee0aca9f0473c5bc1edff0c5d5ad6e2c0b39b",
    "./js/dock/treasure.js": "64dbd8010f2be1c49d8557f55dae258877e054cdbe0a6ab1d8a9fc1a678c50c1",
    "./js/dock/underwaterLook.js": "93d93ad597689513f3fab6e5e80ffa3dbd9d2965cbd1835d38f2cd2d1c6bc6c3",
    "./js/dock/voyageEvents.js": "03686c53be440172ac02306238f2acd9a47ad90505b8cf8d9d0dd9dfa8316dd7",
    "./js/dock/world.js": "4d8d28a5bb78ec1347427869f0a122e40addb10e457074389334dc8a6747a1fb",
    "./js/dock/zipline.js": "7c62ead555f1202cf1395aa82c3c8bcb4250e1ce96017cc817f2e7c0bd8b8537",
    "./js/emotes.js": "e7f51cbdcf7e9108f992082fce2a66b7a447100bca51889c0e5db08f1eff3055",
    "./js/femalePlait.js": "b6d326b7dbf52c27b82110b932b769e968f76afe2ba5bd76042358af0665ec75",
    "./js/friends.js": "37e8cba3aeadb542256afa39e0431988aadddf5b2fdd985124282401028568a7",
    "./js/fx.js": "4c9f6539dfa5b7237ca26892605f96a46238a9ba012be2e57f3c6f90dcd57005",
    "./js/gamepad.js": "c54758ed7747b9e46a1ce4496ddc3afb2e9c584b4b9ba513e98e9d7cf7053cb1",
    "./js/gearThumbs.js": "8343d117adc64a95050c17fc37a47b9521bd00d7e95383c4896cd04305aefb1d",
    "./js/graphicsBudget.js": "1323147aa002c063d1a51f0298438cea01bac385dad8b78576e598ad297c9605",
    "./js/gunDeck.js": "c21f6bef5baca953d92f1e05efe76c6fd4ae5f32974e05c9f9d77f43a7932204",
    "./js/gunsmithContract.js": "31ad8bbf3c6b633c56d2179923cd62f2941555689f8e150b41407b79642d4875",
    "./js/harborDirectory.js": "ea5048027c5d6064ea871eb4210f5ef01e4feb14312a8537cdd32b2b213e657f",
    "./js/harborTutorial.js": "77911c387dccd393dd517067dcfc0af8a4ca2b57350211aef63d48412cffc71f",
    "./js/headset.js": "69f45b11841b309d198b159fc008a3e6d3662b245bae08baa6f00c69aa8fc84e",
    "./js/holidayCalendar.js": "f3400b978b3545e1a5d83efaf5ac937a88f610b255c6374a92cc8e1d7de75bb7",
    "./js/i18n.js": "eb3f1e4c1f023f76fc24bab24dafa51766148d2cf4fb11de0053e969fa306c12",
    "./js/inventory/fittingPanel.js": "2a2873e73f7db3cf24e464dd7c205b18760b308cc1ed61965373d8f532db5078",
    "./js/inventory/itemGuide.js": "6b36e2639d031ec1bed9877ff316aff24ca165c8f07b78b17a450f5ac34f8c32",
    "./js/inventory/packStyle.js": "dc9160b347b66249498748af444b93252d4e9c1a2659c8b5fca72443558ee64e",
    "./js/inventory/ui.js": "70024d839b677d874c094f0812043269bb241649b77e6b8a3eadf28d59cfd0a7",
    "./js/island/areas/capeEmber.js": "25785ff65c72eff3000fe8f204c4e88263126e34bbc6352a4cb9cc13f0e9f296",
    "./js/island/areas/cascade.js": "80c1cfabb53dc10c80d35622183a37d4dba4b4b52ee321237f0ca8489c0869f8",
    "./js/island/areas/coastPanel.js": "be125fc87959de098485fae17e7f41d5dd3fdbf8bf3f6ecfadd2d4c70122b4de",
    "./js/island/areas/cottageWell.js": "3f8efdca6b509bdd009ca5bf7ae635c511fd2da506eacf8282bde034e401f3d3",
    "./js/island/areas/cottages.js": "f9a6d173c0676fa35726995801f28b8c4a0062b7f1d25ca6c93c658379a5e5c5",
    "./js/island/areas/fort.js": "89b6e17f9a020daddaab5d477abb29a60cfb5ede43d1759f86e1e5446fc2fca3",
    "./js/island/areas/gillyLanding.js": "479e32bed24b4340a63c2859ff1066bc82c4dee8593920f4cd6d0b9465cf3e66",
    "./js/island/areas/hillRound.js": "ca6c3d31c29e4db014b592fb0927e3242c6e7ee32a9b57a8b916346f826a4628",
    "./js/island/areas/index.js": "0bda8d4805779da093156d299d7015c6939166ecc58cfef2cb5d690c7d4355ae",
    "./js/island/areas/jungle.js": "32b739ae46d8f0f17f5a6edcff7f46ec4b1b70c7364141ff243b269074024308",
    "./js/island/areas/lagoon.js": "dae340f93b44f0f0914f6c91535ee0f3e6a6a7a2ca26bd2b8b92548982afa816",
    "./js/island/areas/lagoonArt.js": "61ba7e35c4c1939e7577650dbffb98ed431229418d35b953b5c6ea6437c2d933",
    "./js/island/areas/pillyStronghold.js": "a910c937052106109ea209784eca4ca1c2dd0bc151ca0a0b3ee8dd9d0e5ebaa9",
    "./js/island/areas/roost.js": "76f1ed9aac798d98dad58a962d36f8f6183b9c03114ff70c5d0a2974150d4729",
    "./js/island/areas/roostDeck.js": "e12cdd65e8e39f50218304be537f2219b97592447c8c1160cf65dcb25fe7ad74",
    "./js/island/areas/roostHouse.js": "0f4af58efe0cb19f96b9c35d5d8eddfc2c925c4ce4edf41fdd33886493fab547",
    "./js/island/areas/roostSite.js": "280ce0b5214faaafaf6f5d5957be993f0da69c1dedfeb986649bb63506d4fbe9",
    "./js/island/areas/roostSpiral.js": "2034f45b7d7eb2cb8f273269132b8a92bfcfe1b5f459d7430916cb36044cad0c",
    "./js/island/areas/roostTree.js": "70ad02f4b517be4c3bcfafb7485faf77a4f39d06ca6bb55b15f638ac6cca975a",
    "./js/island/areas/route.js": "bf8b439ac1408a3015ff391e02be91bf629a4482597364921762072fb67a4fca",
    "./js/island/areas/rumWorks.js": "fcff3b2243b509595c1e87d8d67a7559a3952f9d6396a535340687f8345f782e",
    "./js/island/areas/salvageQuay.js": "5b457e1a6f6ffc7f74133883e830acf48360e9b1061862963c86947d123447dd",
    "./js/island/areas/southCoast.js": "f3fc7c7b19a51b24718a27056c310fad84a22931acaab2d25b5afe2f5dae01d7",
    "./js/island/areas/southSites.js": "27757a24e2802215fe64f13ac752384fc6a63b15ff1e308c6728c3b6eca9395a",
    "./js/island/areas/summitDetails.js": "c18877844034fc622146961c9edde6e78c1d3fd05c364ca640790599577b10d7",
    "./js/island/areas/thornwatch.js": "5687110d99f8b37de220e737a120aa7c7258429a19c6b17cb7da88b6a567fdb6",
    "./js/island/areas/usa250.js": "536dd6bcb68961e84de4bcd716a2593974a7ee117cc248058d9316d1cfea6ebe",
    "./js/island/armsGallery.js": "c48d5aa7429fd9d2cb575d514bcd9520b06978b3a5ac05f674048d1deed4eba9",
    "./js/island/battery.js": "9e3c8c143d755b5310e9c621986835b25b208cc15dc12f6705472aeaad87f448",
    "./js/island/batteryWorks.js": "0fab8040817da56b5673d4d0d11b9a604c88db7f71206ded405a868a6d892ad5",
    "./js/island/battleAreas.js": "9d5a08784437bcdb97237346e7db3231cbef9a1e1ac3243e2a6a45865406c5a2",
    "./js/island/casino.js": "7e2b4d4ea540172b9945ae8a2721159fd57ba9e16839f806d7270fa0c9a43121",
    "./js/island/casinoArt.js": "c7fbaf3edc49b220567d7d3691f6a1ad84721d6c6c93387567f76b9ce1bf8995",
    "./js/island/casinoLazy.js": "59bc02d9fa96b5ed04cf665fe5fd2a1923d83dbc57604bb9b8b795d5eb7f5fe9",
    "./js/island/casinoLook.js": "06f7e2eddf9fb9425b71ec225664569428d3ba27978532a5f4aebd5e07c7559d",
    "./js/island/climbTops.js": "8e277191d458eae7dbb67821d70c79eeb01ac971ed596f08dbf00a4264778430",
    "./js/island/coast.js": "955f5833218eb1dda678ab7968ad9ae931354090dc13ac6d04eda7a4b5b5d6e0",
    "./js/island/coliseum.js": "3c2ce2e524a8c4f159ef652354ec047e99922d4753b3e7d8bf9ea43f7bd895fe",
    "./js/island/coliseumBowl.js": "f582cd61e5e107bdf853cf6ca4d0398113aa05ce6d6bafd0d67aa11194506e7c",
    "./js/island/coliseumFinish.js": "d740cf233d90b123fb3e9d273fa1d6bd9abec290e43a0f7393a9a6638eb0ce9d",
    "./js/island/courtFinish.js": "5757371209f0196a65553ff1b1dcc765c377ca58ae61ab2b0201cae0d28a83ca",
    "./js/island/crabSites.js": "90630bf72f3d3ba83488746ea089bb3007ceaa69c5e5b6c1135229f0b7026f32",
    "./js/island/crownStair.js": "d169c64dcb74dc978ef381bcf8919b7f18ce36761ff0d2a7377b172e0839ad46",
    "./js/island/digSpots.js": "2238aa9c3ea8f6dca0943fda540fc3e3586a4a4dc4e686648e4cdcfb71875081",
    "./js/island/eastQuay.js": "2a2639d8477974f6fe131d3bf176d9f5e320ccbd6cb93fe4836e177dd32a76a5",
    "./js/island/fallsPassage.js": "6a1b552591b9c058da3aa6573f4a54584837270e9eb80a782d87d070de709d3f",
    "./js/island/fishDisplaySkin.js": "3999bf2ace67185981310afd3282c01863707094e46a63a2bf0966075a7cd7c8",
    "./js/island/fishHall.js": "38d8b2cf953f942d8b86288cb4122f9ec4119b93c5eeceae8c4858de47e17293",
    "./js/island/foot.js": "6513444bb8ccfacd3591f7e6512f6d86a8c18e91715a7e17cab13a38abdd20fd",
    "./js/island/forestCanopy.js": "4ea3cbaa59e74845fd101757af7b1a45d10d57f3a1575749c9d9c164ce787b58",
    "./js/island/forestHorizon.js": "781dd82c0be55096c68f59e40b47779b4506f94403ae70e4c7744d8c9976b551",
    "./js/island/ground.js": "dc41713e6b0ba22f74714e10e7bee1d123705fb746f993163c6d2019a3f55bf2",
    "./js/island/guildFinish.js": "59ce814a47f9f8a04495d2ea5b2e22f685e8ae79376b798f36e6e639cbefe6b2",
    "./js/island/harbor.js": "e7717f503e62e4a1befecdd3a95ee49f1e4f51ed1118a86b9d71a838b3ae07c3",
    "./js/island/harborHolidayTree.js": "a919c81cf6cffac888ba94588a1167680418ea3ba11c85c90a126a9407c1aa14",
    "./js/island/harborLife.js": "a47de2f3a8da07f33136b19971ee57964db3616c7d27c421950e338e27ce022c",
    "./js/island/harborPaving.js": "5a130b3bd901f239cc7a2d2f056932f1879570a03d5d9b98f16108554467e941",
    "./js/island/hillDoorDress.js": "7dfdf0f7a3dbdb5842b301cae2bcdc7bbb9e68b8b6df03c63cf8d13880b9e0ae",
    "./js/island/hillStreet.js": "b679a6dc7913d07d0c80f1aac08be1c5e6979bf6016d73e9d33658b740509b88",
    "./js/island/holidayBall.js": "0c3713daefbf9111482189f317da7229811cf1894822c3eeb2a905355ac49922",
    "./js/island/holidayCoasts.js": "f4976d34a1ac514be7aa570ddf162e66be2aea85d037477369abe0c6abfca98f",
    "./js/island/holidayCraft.js": "dd47046826f4f1c16efac263ed6f08a744935c26f80bba2cc027fec95cc828ec",
    "./js/island/holidayDisplay.js": "0aa737a59adcb3fe9e50efd1a7a44c53047f745141befa191659fca04d2c1667",
    "./js/island/holidayFireworks.js": "66559a7d396c9bb7440080829f9f2a2903c51e3393e9b9bfa9edfca44b67e9cc",
    "./js/island/holidayMist.js": "e78341932ddfca90550c0c3e176ccdbbc79afcc9837ae16195a83bbea8613556",
    "./js/island/holidayMotion.js": "63bb6babc4c8fdd73941fb18137530b5e5238b9b11b17b718968e8410a99682f",
    "./js/island/holidayPlaza.js": "5d4b3b6f099787711a1babe43642628b06991965e329c92b77c02e4b781fc175",
    "./js/island/holidayRoutes.js": "c5dc843c58703a402a1de6b1d77769affb11d51b56e52093ee24eddd1614a48a",
    "./js/island/holidaySanta.js": "5e4c263d48dbd027574e8c2c0b3801d17dad86a2a4c2ed4658d8b1194f4bd2c6",
    "./js/island/libTex.js": "4cf3cf6471bc88440f3792423ff6cbcab27be7507ef98fae0633a2cacd0c193e",
    "./js/island/liveWheel.js": "6c28a15373e0837ac04302e39fce548153be95b05f211f67b1b7d416c1be83af",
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
    "./js/island/plazaShops.js": "25394d529e2f30ace7308fe24d7983f9c05dff00804d47d4348ef0905a7bd28d",
    "./js/island/plazaTown.js": "1096c4cf799de64eaaded026b419cd8e0772661d12c3e5a8142077651388d8b6",
    "./js/island/riverWater.js": "652f242fcbb818a62ec71c9ddf24c982000b28d1faf99b7fdc4a9916984675eb",
    "./js/island/shardSpawns.js": "b2a8d6a90caa1ec03e23042aaac9739bf8c4f21442246d2f0461e00f30f14abb",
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
    "./js/island/table3d.js": "6d3144d477443562cf54bec5d1760c8291839b2332fec4faf23cb621d1e47c15",
    "./js/island/terrainDetail.js": "351f5e85a2fd690791caf1173de37f69f2dab52945f834abf3501d3142deac80",
    "./js/island/terrainDetailWorker.js": "8a8b808f56ee51179de541943524e048d1a1d0dfd7ebd8d6f68abeb0ebb91c5e",
    "./js/island/townHouses.js": "fab6c851915cdb928b1930e944c1444a88560af461d94f987e3b0cc3ed972868",
    "./js/island/townkit.js": "0eb775177f67e68941861b0753d3b221034f6c08eb07e87ef3b44d36a9de2b13",
    "./js/island/tradeKit.js": "788f8f5f92081175788cf25b31e0e0681bda8acf816de3564a7f72a6a36507ac",
    "./js/island/walkField.js": "4162bb5a061f2bd4aa7e5fd9f8d58f7e240f0578f750325e1429f816e62ddb09",
    "./js/island/westBeachLanding.js": "5fe69a69a422a3d818acb43ba8a6adc4a2ebee216826ccb287f80a3786300200",
    "./js/island/wildCrabs.js": "0327d97a2544253c0318e677c2283001688b9230d754adc37c90b750917d6876",
    "./js/island/winterDistricts.js": "4398c2eb71f4db19aba9634eb5df1ff436c210b29658d2eb39de08ed607e82bb",
    "./js/island/winterWonderland.js": "d9fa6853a01ef5af5cd01b94b51fea20ba2132a41ddf5b3f675c72b411c02e6c",
    "./js/islandMap.js": "9f7f4b33909a0c8ae2a31c619bae073823012f8b68b8a01ab048fc4908fe0066",
    "./js/islandShop.js": "1d8ad09ce815c02f52b670d0dd805537cb2a3a25c9cfc951336ee113fb874bbd",
    "./js/joinQueue.js": "fd371afffb985e3c269588ae558a42814f96550b57e8895498a98ef0c8d65b96",
    "./js/leaderboard.js": "336915dab10079f4cc110732286393f4972eaca7c8cc2199057ef373ece18a97",
    "./js/main.js": "b72efdca9c96b50ea70164beb07433a776bbab169aa9b4556fac900416ef2cbc",
    "./js/mapAtlas.js": "93bbf109c9f2f7f87d0768355b713006d7c87253be6c8881addc040092a516c2",
    "./js/mapCartography.js": "d874d77836df560f6fa38922b7f633b360a032d6e772d80f85fb6b895375d458",
    "./js/mapBuildings.js": "d90c4ae2d98b36bb425e06a66d13b8365cc6751fc9d2874cc61ff38894e1656f",
    "./js/mapIcons.js": "112f4114cb620d08c67f105df2f338384be64f03826e66accd0c0870e4d5b178",
    "./js/mapSurvey.js": "cc2c58dd67f0a4c1840b72b9f64e35ceeb8b18e39616dea2da9399110999b71a",
    "./js/marineForms.js": "38756e1eb6f56199052155727407f39d4374b620790ccde8eb3f6424204649ab",
    "./js/marineV9.js": "6a0418d3c5cd7191df903c179ad118ace256db6b1bd221f03cfb222aae28fd1d",
    "./js/nativeViewArm.js": "14a1dfdd6e2056d9b7355685cf62719dae1056e597e7c8ed19869afe6476769e",
    "./js/net.js": "cb92847d11f5d964a3184a2cc407441aa104ea22b4ab4da56027d34a8f534dcb",
    "./js/newWardrobePreview.js": "99b181e2306661493b89c0fda2349bc26c92a26d49059f971179d6c32c9df62c",
    "./js/npc/islandPirates.js": "420f3ca8417e3d5187705e9e3a82f09a14e69d311dabc220f17fbbce94a54322",
    "./js/ocean.js": "28e9c48d5b360b8a02e36d20c081fc71f1594c4344d6c988010b797abbdbfb45",
    "./js/onfoot/battle.js": "ec51f3670bb8b6191954499e0054f88711ad217f18f4621be2b194ba146e522c",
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
    "./js/onfoot/net.js": "8cf9ff9a4075aa1ab17305153a7cc8b5ed6a89253bf7686f452fdfd73ed45b04",
    "./js/onfoot/pets.js": "814051cb05c8bf08b18eadc1661210f55bdb6dcd3b9ba1ac34924e75b2a4b58d",
    "./js/onfoot/physics.js": "880cb50d49b11946ee6c129f58480b8d7b4523a7eda5e92e9c3c063573bb8620",
    "./js/onfoot/pirate.js": "20bed1ce34e2cb4814516140e69723912b37e8b503aab79bcb7aba8c9f7c4a94",
    "./js/onfoot/shoreCrew.js": "b4ae171525cbb018c66fa20a9dca772c331e83ffe13a9322c8936c57274f6b87",
    "./js/onfoot/shoreCrewBlade.js": "646ba8cdbdd911c6674e61dcd96fbeabb50f7905128eb772aff978202c2acf1b",
    "./js/onfoot/shoreOrders.js": "0483f73df55d37108eef8ad9be662a49a8bddedc8742baf725e35bc21cf3fbcf",
    "./js/onfoot/stanceMotion.js": "eb92378d27702f5a2013e6d77642aecbfd685427f17f9e0bd12c56f0718d985a",
    "./js/onfoot/swimPose.js": "fb8a0636c588e49452a2fe2f34687c1fd0ec6ec8e226066119174cdf01e0db05",
    "./js/onfoot/tps.js": "4a7ec27f32075716c239f3b6a0338521e24bae3754f35ddb14ebdb132a253f7e",
    "./js/onfoot/v8Motion.js": "9d81e622734e68987e92e36357fe4442529e754fba8ce223c2cc7f5623319929",
    "./js/onfoot/walker.js": "fbbffb39837ed28fbba1de8624bcd7fb9d0c6996de82e8df6d89abffc4ec6cd9",
    "./js/parrotFlight.js": "dbd3f04c2a911167b11705fb2ce491debaab88c5f8019fd5fc79ceac16943f57",
    "./js/passage.js": "743e9e85b5395218c4820b6e7478dcb7ef571c5ba91d2a7e4386465556e0fa62",
    "./js/perfDiagnostic.js": "1da05c5f284fba4623619303a34467cb0116401def3d66d0b28b744c0957a5a7",
    "./js/phoneMode.js": "01f23563e3af52114b585a904b30638497efeb9adb96db6a3eb23986b6745353",
    "./js/pillyBroadside.js": "e88db2b15c584b234246396c31faaf04fde12ee0808f6107f3f39e92d7ab4cbe",
    "./js/pillyFleet.js": "f55c0993eb8676a82d6f2ba7daf7774ffb611d3eeecb6095f2b9c1c6810e463f",
    "./js/pillyFleetGate.js": "59984d12d7a12ccfe8f9d7bc7b91e7aa1b684bf1fef2f58069d69ec17e5f460b",
    "./js/pillyFleetLod.js": "d2a27d2288173db43a82d209aaa378e3dbe3135663baa5beb2dc01419264c8de",
    "./js/pillyFleetSockets.js": "726be7c36e953ebbc01707066de8149b341d9c2bb94fc967b6e136c76ee751b3",
    "./js/pillyV9.js": "cc230f3cf2bdebb72dc3d9fe0c49da4564b484c3549e8de0c346ee6504a2b33d",
    "./js/pirateGLB.js": "801c1a0cf222c1cf11c8a8bae95164957199081d86aefa15d98837225ce9bcab",
    "./js/pirateGear.js": "cb8df6d5b769be316e61e643e3ad03e1c6ee734c4eda6442891e3de3a61f0f08",
    "./js/pirateItems.js": "76e9a7f63e0e02467e75773d73bc74fad0beae0af97ea1d058ca474330e55f48",
    "./js/pirateTailoring.js": "32cf3b467204ee84b502aad744357922e1e064ad73391ef2ade6662929f7ec42",
    "./js/pirateV8Ultra.js": "77f8d4d6a58aecd1de395b87983b972805d2854d2c9f73a12d24832286d73ca9",
    "./js/pirateV9.js": "afe8c7658cfe6f4294515d42301543389d897fab2aaf7b32f5a2b790512ab2a1",
    "./js/pirates.js": "1bd9fd229703a6de46513c602df98896aac24561e69ae00cf61855b764873c99",
    "./js/playerBroadside.js": "063c3cbab0f2be43ca55e6b170ccdd9511d4141cb498491ccf4edc4f28fa84a6",
    "./js/playerView.js": "9abf96525661fb091de9ebb5559b0115dbc94941914561e45dd39feb5f393da4",
    "./js/pollScale.js": "3cc6cca4fe14f215fef3b6cf4a704ca60643005fd1d67bdb88ba6957982de184",
    "./js/preloadList.js": "0bd5209e281986faa2288b94eefaddb667282940b8876bdf21d25b3297a7d67b",
    "./js/privateerPreviewRig.js": "e2e769e234b0e1cec0f9e3e626a870d65962f11198dd6260999b96003153de90",
    "./js/props.js": "2dfa284ad76a40e2e9154fed3891ac1c5d0cdac953de4f3be78545b9cc0fa30c",
    "./js/pumpfun/boardgrid.js": "c05d43e38d585d5088c6caeb27e2707da986080f069611e3d1ffb436dc8a270d",
    "./js/pumpfun/boardkit.js": "c9aa226e2412e84cf039a6f19f5347945ff390fbc7b349b3d1a82be564e2c27b",
    "./js/pumpfun/dexpanel.js": "7e5264e4a1bad6c7ef5e9aedd7f86b38c93715b2f3f8d2725da5d0ac4636e482",
    "./js/pumpfun/model.js": "5cf4e3e2037d0be5b703d52b0947f23ed22df5d675254a60e0bb6fe5ad81f5ed",
    "./js/pumpfun/render.js": "a5c1543ca0d9aa8dc7522c925796285559dfc9b5659e0e33590ecfadaa0f3a1c",
    "./js/pumpfun/wallboards.js": "16b2931b9ea7753e3ee777fa394118f7f62e9c3c3efaeb534a566414e97bd4b3",
    "./js/pvp.js": "5e1a3bff37625ec2b7f4965b15bc163521e7695d8a072db41f45523079f3186a",
    "./js/pvpBoard.js": "4abe0f2cc779f4c2bb9b8d5d1f9964278010259cac2e04b88a425dd42b79305a",
    "./js/pvpSave.js": "86970e51a1bc3a0bcb2048c2b4e88908f26f9e46dad5f05d10c6f35619d79819",
    "./js/quartersFinish.js": "fdfb3e392396898f6bb498ecf41e06c20693ba36fbca89c1e87095c808fda070",
    "./js/raiderMotion.js": "6b35386c6a1f84bb464b8f78f21ebc2ad7ca26cfbb2a536c9c290a0c7c28fa10",
    "./js/seaLife.js": "3b8f8ea9c089bda5e62e2057b1637270fa25d6414aa2b1c12a43b2ebc10bb92c",
    "./js/serverPicker.js": "3b1e7e445f28482f195c103dc36d2f342f2d901241b4a70f247feff0c190e913",
    "./js/shipAccess.js": "4b6310c0bc07631091dd3943159b5f9a35f0c70325ec0aece2371d67b982b063",
    "./js/shipCrewRoster.js": "2d2314cc3fe106761dc0aaf8970d666eb5582bc054c0d7a35ddb685e1595f8af",
    "./js/shipFinish.js": "300e76635c415fc399bbfd22acbb3401fad52a9851f4a47a18dbb612030c4e4c",
    "./js/shipKit.js": "dcb9b3fe9aa6a3417cce2f5fa8fc0eb30af64ee5c74beee617c39ed17929faac",
    "./js/shipPaint.js": "0513585c63c71a68c107eee8d3c0e1008ec3728a781e9322458299d76177e0be",
    "./js/shipPaintDialog.js": "d54c75138afe892d98e5a399b57f430200f8adc0361767e11360f80c805ca0c8",
    "./js/shipPaintLocal.js": "b2b3fca467dfcd39a7a637d67bda59cc84a3c702d2af5758a9b4ff8b428a5e3b",
    "./js/shipPartsCatalog.js": "35b370f5456ad93e4124e13d5e125b29ac3c8f9ea85f4abadd0a01cb0c228bdf",
    "./js/shipProgression.js": "02255e656055b147a70a1e79d59a2acaec70fe8bd09f9a19f3cac04b0081412f",
    "./js/shipWorkshopUpgrades.js": "95607ec02ecbde8d015a272916906cd4febf6bc03911108ce8e4dcacfd05c0b2",
    "./js/ships.js": "a81e7df6ec704fa2ea772ebf153ce915330fc79ffc6df14d263cecc6392618db",
    "./js/shop.js": "d6ee69a2f640ac895e29939220577c76e3905e0f5d52051e92e6c2ec63ed2681",
    "./js/shopCatalog.js": "93e63f0861f2e5734dae2795a530c6c91b8527fa4f9f12a887cf62734b55c839",
    "./js/skins.js": "3d8849a3c52fdd11885ff7d00e2382c3336fedfcc2b67673c69355a8706d12e3",
    "./js/skyCycle.js": "bccb118d09ee5d037d829322efe9f8fdd5f5b4b4cbd340e967d917f14fae3c2e",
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
    "./js/transport.js": "df2052350f27daa481271ddf77e6a5bb76801f5cf77bf44f72bd33b55af5c436",
    "./js/trouserFit.js": "b005a084a1690cc57df16c6b1e50e575dad430a917e01eb0facd9c8354dac153",
    "./js/turtleForm.js": "15b73c486e7f3618625bc530f063ace2b711e42e3c14b045f535d01bd05e3978",
    "./js/updateNotice.js": "f9cff6de0a4a3e8d9814d5dc0d29d263120cf4b1f37614896e1a8f33590286db",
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
    "./js/island/gateJunction.js": "b76a4eeff020a198834cb6592d45bf58ec3e5b907abbd6e588473cd6effdd6dc",
    "./js/island/art.js": "4f6b947352872d8e50ac3b0dc6efd6ac2b3b7f299f03afae97b31666557da817",
    "./js/shipJoinery.js": "009f44724f7865489688137af9c123a4ffe622abb9ef38a21aa14afa56c3bfd0",
    "./js/island/casinoClub.js": "d4d734b72b7af255879483265779f7e986357978b549bf71cc2ab6850d7e2c8c",
    "./js/island/kit.js": "1e884656bcde95a95873706df07b999a6fc015cfad380fe3b2ab12c4c2c4ca17",
    "./js/onfoot/coliseumSpectators.js": "9a37843a94dd9117eaf59d6b24ba88b596526a4e7d186107059719a313b52f36",
    "./js/onfoot/wallCover.js": "dc41dfe4f2efc9b51f753d2719cbb51d195bbc41a1d80972bc77ea77c71f42ff",
    "./js/tavern/layout.js": "019162478a954df8b7f33799fd80ca4ffa43101e17be7d5f133f19f2aca9dd8d",
    "./js/island/terrainEdit.js": "88483afab33cbbea88f67dd6d1675ad579e238979aee797e13a6470c9b96a814",
    "./js/island/terrainSaveQueue.js": "cfc0ff0945b281f1ecd3079d92ed85cae46e185155cce9ae736843f2ff4cddf8",
    "./js/island/tradeRoofWalk.js": "f1c805fe1f3f11bdf5a4c364a2aa6419187b760f2f082b994c4b72527a4e3c98",
    "./js/island/digChest.js": "9b64e83287b1c60807fc693d7c12d8861f0ed9a177a9a0e79ab4d2ac2f87e36d",
    "./js/island/digSpotArt.js": "aafacd51a05b6de23254245a2215fcb34a7684b2d08994a96b947c33b3f45cef",
    "./js/island/moneyMakers/config.js": "52c758c35c2707be136fbf26e7533a6843a84b15405938c5ea37753f02df8d1b",
    "./js/casino/slotCabinet.js": "8c4b9e1d2bfb139304baca4549364bedf07602d19fe1e202e30b837c73f12a5e",
    "./js/casino/slotMarks.js": "1590c648be3cecfe07775b6ddcfaadb35894197ba53a42d1a86cf2c4dcf8acad",
    "./js/island/casinoData.js": "2e49a4f4aca367193d41edc385ca1bd1a9746732804dbe9198e4d614a1cd55c0",
    "./js/musketFittingArt.js": "5e00b988c945723c45e52f34bab034790895996290da8c59e9a84d24d2edb29e",
    "./js/onfoot/tpsMath.js": "1246aaa1acb78c1bc4f70166122f2eebf90a9e736b489ae8657dca3faa515edd",
    "./manifest.webmanifest": "e50225ee15345ffddd6f05940ad51bb15be7adb287614df96e78c6ebb1584ede",
    "./favicon.ico": "53214bd77e53784a615cce613279f0bbcebfb6c6dd27b417431e96e98349983c",
    "./css/account.css": "fcfb209dd7a9a20dc1a7027a130110c184aa85ae923901d59fb9d96a294610d2",
    "./js/languageUi.js": "95568c95a0dba2dd121f3cbc416e26e5a213613bd0ee9a062d344b4eb17bdbd2",
    "./css/language.css": "1f189896d85efc48611b07ad0c8b7ea3cc9212301386262e9498d21fa1286b87",
    "./js/viewStations.js": "55894cb8da5f6d4623d7ff7f3dc20ede2ff3d7354f4d35ae35b27e6360e2c46d",
    "./js/fishForms.js": "a57fe705967bccc1d99ef9abe9fa9f8a6cc66c1e88c63b74754f8cdd2c8fbbc2",
    "./js/whaleForms.js": "154c555e410838afa87dc7e6357f058e14dd3eccac1d800ecc2b2182bdb01420",
    "./js/breachSpray.js": "efcee4832dcdfcd9f815fbd8281dc67834d64a605daf8ff2d10bb81053a0b61c",
    "./js/island/gallowsLookout.js": "8269c9491d6f47e482deb9499a48bfb1a5a275fede8b4da68541c7407429eaa2",
    "./js/island/areas/frontierSurface.js": "bb95d465eec9ded8a9649092b9cd75959a0e50bd6f018c7a169229101d6452f9",
    "./js/island/areas/mossbeard.js": "554c4ce7e892df77ec402249600822d6e2baf4231d549b5024bef2aa36bc4923",
    "./js/island/areas/mossbeardOutpost.js": "a6da1e4680f1861467762c3bb769cd5a05a31294b8bfd1fdb50182049dc09ec7",
    "./js/island/areas/coastTrials.js": "6fcd6a358b40a5701341f85384e75c9456a69bd7f6b6a77236e2dc473ef984d7",
    "./js/island/areas/rumValley.js": "5a4eeec585d33f81ddc43c484755726a0f58c56dfa18813a95cfa945727352ae",
    "./js/island/areas/sunkenRuins.js": "d1cf4d98f0a67ce6049fd593932fe87770f406fae8bac444b0852220ad45c7fa",
    "./js/captainChart.js": "2f39c07b4392bcbf65685a858c1c45deb89d08ac6814817786c8da959865ff91",
    "./js/island/harborTerrainLook.js": "2c9e15db558fb9ea0738daa79e1c8f14a53f9871e2a7c2407659493467c3148d",
    "./js/island/holidayFir.js": "bd16c0deccad952fa4b1ce440919e70cc5ccc9d19ccceb9325f8e7076e08014d",
    "./js/island/holidayParcels.js": "fa6f0809d0be6bb61b21d70ce9032967f5e374b326fa091c69d2b5c1adb8c940",
    "./js/island/holidayFinial.js": "39475c81b5526c391e52f4c20d2c8437235aec681650bfcd4dbff82539c7e801",
    "./js/island/riverCurrent.js": "638de7bec9f8f7c8350602f776bdb1fff9f63e553de108b6dfeb8920e2d01e89",
    "./js/island/areas/jungleRun.js": "67005d2ed4ec9139d70d0ebc38b2b6c55c255cfdb8eba958bd914a8e7340f61c",
    "./js/island/moneyMakers/rumCounter.js": "1c64297c8d164ffc657832a370400044fe4f3c8c3df29ca11b8a77986356fed2",
    "./js/captainSlot.js": "97dcb15c7ef7234031957a3bcbc9f0efe358fa7ceda541f25f102740b2cc553d",
    "./js/femaleHair.js": "60a19042a3b71aded149312b05182104bcf809d7640d33981fb62345ae3363e6",
    "./js/voiceFace.js": "882be156e88f947b139ee82c853f1fedc87b6825b59cfa971a9cd9c46ac1044d",
    "./js/npc/ultraNpcDetail.js": "cd70d33783445cd75bcafb9afb6db728d33db2f90d57ea40706b31dc1065bbfc",
    "./js/onfoot/locomotion.js": "dcf9935d971509848a92a9bf99fc1eeb958023e02663b72a4e8cba2391f403a3",
    "./js/onfoot/footMotion.js": "7b98c6e995cbba30366bf5b3343ce5a36d351d2dbda7ecf4f6ef4640ebed60fb",
    "./js/onfoot/footSkin.js": "23b0162cce0af84186a258c1a1258bd11d3b95f4beec6173e8f02f0fed08cd4d",
    "./js/onfoot/skinChoice.js": "83d86e28689452b8659d9bbb822ca07d9cadc2b9a1c6ba1656575daf48786a92",
    "./js/gearColorPicker.js": "2d4c7b99bc91bf5af80ad37617ad43bd0177c13d986b4a74a277068f86cfa6bf",
    "./js/gearRecolor.js": "e07fca4cf4daf8532c87efc28e71b67fed111c1fff55568434f6e27f35b9bf3d",
    "./js/shipGear.js": "180cfc3331599a0a32e314495af850377a94bfdd305e63204c1441f5e99270a4",
    "./js/petRig.js": "e4b23620d4512d8f82dfd6bc078e07cfeb93858ba9c9746b32e8bf4bb33d8d3d",
    "./js/petMotion.js": "39587bf79168b4c742ccf14d14a19ce63254aba84d5ae0085b0832770c2e864b",
    "./js/features.js": "4466c37d980fe6a38563469c75a5c9ecb73d5e8d475423a213faf235b78975b1",
    "./js/onfoot/musketDisplay.js": "0a4c98af3f0d0e5bc3fd67ea03ba524fd840bc4e27807cc0c1ac22d89d16916e",
    "./js/carryRules.js": "dba2b70c19e15784f1481d7dbd761f0268583ed2b08f820c504a2a662192323d",
    "./js/carryFit.js": "b55c98d94231a0441a500be37c6cfb4556a7694cd9f5dd3c432e3531b79a3de7",
    "./js/carryScabbard.js": "26e3ccaa18b78ce0b3d5692f3db5a573fa76905e8a21cceee604310d643d3bed",
    "./js/capeEmbroidery.js": "beac17da484d68aa99d908db375471400d1f7a62814b05b6147d46be8452964f",
    "./js/capeFit.js": "0c7cc2375e5e4d60b5330dc1dd5a366812c16a67437e1910464b913d1974058a",
    "./js/eyewearFit.js": "109b79f889b56036840c413be9dd39964f952793f34ab0c92ddf68ba8e49cc84",
    "./js/faceFit.js": "c6c879fa19805a06cd6f784634b1e0d81be4959e57b41771c503530708b9bb37",
    "./js/headwearFit.js": "6e6852ead1734928927373a5b0a841d0f683b70c9baf00a40ab3b5b4ec063125",
    "./js/limbFit.js": "8fb373fd285fd037a1cbefb2dbe652089c5581e6733578a18673f504193ba8bd",
    "./js/crewAttention.js": "c23bb09d4c904ef780a33d691b20f37930778e58dfa90eb45e5b22e4982c8fa4",
    "./js/crewScale.js": "55a3c7970601ad1019473dc9b5ff870014c328ba8aefe0f238063652c37cf53f",
    "./js/crewItemLods.js": "61b387e91297b005ecd522fa1601a23b44176edb0429c8373c686a722ed5c705",
    "./js/crewLoadout.js": "cfda72054dce24a0af2a8cd9d8d80e4ad661819e3cd2154af2f203a6bed3877f",
    "./js/crewGear.js": "969a054caef1bc2fde63609fabde573525b0671b9ce55e008d6b940f130c4078",
    "./js/harborCard.js": "24999a700f38171a48342a6175a95ff699301a9e38057a65d50e4c83fb77fec1",
    "./js/lighthouseKit.js": "e9345e4055e62dfa53509aed09002f9d176c5287929e8b7da3642bbe04f5b3b3",
    "./js/beaconArchitecture.js": "5d865d631285815ac4f605259925a569e4de6e50292d363717feb4153afe969a",
    "./js/beaconOptics.js": "b4df825b1b802fa8f1d7fa54c742479ada7b72cda5a6982fef679a78cf3ab969",
    "./js/beaconStairs.js": "0cb5361c0dbb63e94328c1fe01a70e520072d59f8dfa29bc6d5be5f783737e27",
    "./assets/tokens/sunk.png": "301602018a1ec36c09ce01b5e4bff059516d17fca154ee8b9c2378427960b764",
    "./assets/tokens/pump.png": "6f031864e117c63aa433a8586ed0002d3924da16cda0754d8232efbcaa76bd4b",
    "./assets/tokens/ahoy.png": "f000e8034a7fc091a010771c5526d865caf20284dddc0f7e04cf9a399c4df210",
    "./assets/tokens/hq.png": "96fee2fbdfcd570bbdde60b003a34c88ef1b9f38b9ec236bf6c3f7e9784508f6",
    "./assets/tokens/retardio.png": "c4be19dde15cff65e5363a1017842cb02a477329bdbe089e585efeb47c546ef3",
    "./js/dock/bedDesk.js": "8bcc478039635e82809bf74ee79261efe4712d00986125b090d9a61c587b85ac",
    "./js/dock/quartersRest.js": "689694095cfab3c544ea93d64bc30adaa4df964a7466b566355bf26b646fa60f",
    "./js/dock/lighthouseClimb.js": "be53a50b4c7ad84430dd9411d6d999e789b0162ee176b14fb19dbd835a074f87",
    "./js/hullReach.js": "f04176fe8ed6d8e03832f0a35743dfdb0f79f1898baa9fb6dfff50e802befa84",
    "./js/dock/parrotCage.js": "124f7a7a0eb9c5f16978d9264fa6ea6262ebc148b393dabadef069371f0509ae",
    "./js/parrotsPanel.js": "49fb54441d73373d5fe6b6dbe14cd9d91dc26ed4d7cc7c87ec8b039d2281c551",
    "./js/parrotView.js": "5b9f68b299e89bcd6f1e2fde8040b48f34737728f4a6fd967da8e381c9de4620",
    "./js/inventory/parrotUpgrade.js": "9d0faaeb6ece6134b29e983817b299adac88c2c65a4f7c9f6990e6e6d4f5fc6b",
    "./css/parrotView.css": "40a3b31e6e85c41228e046338c1cb5114dd52afd3b358ed1c2eff56d49d276d8",
    "./js/dock/houseStorage.js": "bcf0fb1de07cb12a3236628982e503edb064a178d494b8aedc166e9851a9483e",
    "./js/shoreCombat.js": "b3ae9d4ddfeadaf593b1499a4f72e73d1d866c4d7f483f6c05663c56e24e86d7",
    "./js/broadsideAim.js": "1c1641a4e4e96d310e040c3089a2f87eef833bb331c341752b65282668fc9979",
    "./js/shipCollide.js": "9f1a7a78eea36d7197abfeaa8ed0c0de8704706f7dfaaec6873f6666f3613670",
    "./js/harborTraffic.js": "07c3d8588157454a4f1ea9eae67b00c63d9fae16594b94bd62b3354fd34a6d81",
    "./js/inventory/backpackCap.js": "464b028a03546a1b350108414cbc8b6f0946f66704b801712dc9a93987125512",
    "./js/island/safeZones.js": "991af780ff4768afda370bcbbf1eba3e3d5f4b4715ca479ae0aed89a81d16edb",
    "./js/dock/lootBags.js": "cfc2b196935e12187ba92560591d4517bfa09d0b9e74ebab2ed2c77dbd3b4e09",
    "./js/lootCard.js": "f154248010fb2d0e299db991997de94ab5cfe8e00826b6cd0a1d7dc04607cd46",
    "./js/dock/safeZoneMarks.js": "ac9d4785befcd92a203943685609ca57334439a982bc478509809a6443b521d7",
    "./js/dock/scubaOxygen.js": "70fb3c36da9caabe2e36adcbe758f1fc887c3f6d8bf7b73e23097b5475cc8a4c",
    "./js/dock/autoScuba.js": "6c125e3e250120e95b92da994c58e950cc1f84b719f0c3cd9c97298db69018c7",
    "./js/dive/bake.js": "f61ec76b918c140292cd73d3b8b25079f73e7813e14e071d57852ea20f98d0ff",
    "./js/dive/bakeWorker.js": "56d3c0778c72cd6ae260af7e9a5450481fbf1884c04aa860e949f35ea458170f",
    "./js/dive/gardens.js": "b280355a879e75cda9ecb9b032db0896fc32f2b7ec32ec8640da7de27d5053e9",
    "./js/dive/grotto.js": "00fd5542ece365229ee81f36f9bcb8e9363d4dfaf5e52d35f4b4f7794dcb19ca",
    "./js/dive/lighting.js": "9f22817373192e02f33c8094e2381ea3ce3085b557df67c95319a13ae3f2b8b4",
    "./js/dive/seabedLight.js": "8c1a3cc8cb68ff70e817eba86005874a1df3c7162f9ad85a5d62866b4fcb51b8",
    "./js/dive/mesh.js": "729f63839dc58ce0b722875e6916a0a1fa2cf60f980470de9fa7206133e270e3",
    "./js/dive/shoals.js": "11b34d78a3ddebab802225886d80b9c82dfb082834c173027bbe87f7cf8e976c",
    "./js/dive/visit.js": "36b93fa9bbc449bce5ca98c5868c134420e207ac3b754106153c2fbda11d760c",
    "./js/dive/wrecks.js": "677f46829c514388b6b35e9e0ae8a26835683df35e84a1c6808e64fed230634f",
    "./js/dock/portableFishingHud.js": "9153e9e64eaa10bd33940f5d6c26192b4b4a93ed1205f51de62b03eef4bf17f0",
    "./js/kdCounter.js": "cf7994150ad5139fb7a196ed964d01e93fc609bd69228f0e08d9460f88396fcd",
    "./js/onfoot/stances.js": "6e055337ec47477717ee85295cc3a50b7aac6f6eff4cd6a9d14f09a4d042b6b4",
    "./js/dock/docking.js": "b4e18f1057037a84fe9813071f54bb648d32b1bcef891461cf4e4eb6908af47d",
    "./js/dock/parkPose.js": "3e28ffa15bd9c2d62e9c0fd94725b10703c5b2ee7040a64335b4b81d2e156d75",
    "./js/dock/layout.js": "ed05e525d5b892c79daa72e7f97ad587ad01d27cf95cc894e29e908544e7aa70",
    "./js/dock/eastPort.js": "7cd20829416594d10ed49a12e8a1f774534151c9d3fadbbd7d601d18946d6d6e",
    "./js/island/eastLanding.js": "70d68b5041484231e2159fdc86e26b0ac95f6208f6ccd68c827395a0cbb34b15",
    "./js/island/eastTrail.js": "4188cd552916e3f07047fb71806165bab111e104b92ce1d1accde02b80ac2fd6",
    "./js/dock/safe.js": "2e4bb695b73182fb36610058acaeaff7f74f187c7638805be254baaae080b519",
    "./js/dock/weatherShelter.js": "00453a66a353774fc0087427c17c4e901ceb2652656abcdf44d51cce68339d15",
    "./js/npc/encounter.js": "f14e245ffa670570f4f0b3b56fd5aa15df1a80c990b469106d0b609708a73473",
    "./js/npc/people.js": "7a65b989d21abd171bf3c96b7983b4cd1e193b12300b6648df62d3a9d7f0a31a",
    "./js/plazaBoardArt.js": "7115467d8d77dfb8c12304d9eb8fdfba0f11d3d3148a4cd0f6af9eba3c387cce",
    "./js/dock/firstVoyage.js": "4e4a5e529c86361aab648b071ef56b935fa8e9a6e7c17fd864eac6b2329059d7",
    "./js/dock/voyageRules.js": "b5e150b9ba1ca218cd9ab7a533030111cd58601ed2803acdff24b2446e6ebd01",
    "./js/dock/voyageCinema.js": "e35eb70652451fc4764c50c7f620c0aa6d7f81aa68982d3745d28fb676f51d4e",
    "./js/dock/voyageCuts.js": "caa90af7438bbe5cb5e602865cc85b6731cb1878ad422d289b24f8b942511032",
    "./js/dock/harborFilms.js": "e0e89651f5e73a0bfd329cb1e567e65fb6e7d919fbfd5410c22b3c963faa1629",
    "./js/dock/watchCast.js": "d14793f83e0a138c71355c2085680110bf6d52a445a45fba660faea9c605b858",
    "./js/dock/watchRoute.js": "a692e66c7b2a8afd1baba7b92ec906b0f7f635ad29923e256b5c92c8bc72ef5a",
    "./js/dock/voyageStorage.js": "263aaa2940c2fc1e63b9963fc194d6f67e8f0ff5d5da2f6cae3c6c1e675689e6",
    "./js/dock/voyageMedia.js": "993b94f5e119f58b4c2c30fdde58268a1963af12e20b19c52da4f99662e15009",
    "./js/dock/storyJournal.js": "1773f463f8fd84aa7a4635c2019e80a760e9f1cddb73cf51d412dc865b0cb032",
    "./js/dock/questHub.js": "d721d6d9476a8da856eb40861e72526e3df6a76704250d8822b8e3d7a7ece07c",
    "./js/dock/idolShards.js": "e1a079d78f1cb9e275ac9bcd038399bf9cd4557379385d65f6cbaf6af7fad050",
    "./js/inventory/packPreferences.js": "1a1248475043eb68d5b1644d5ef2cffa988885047a85182259096c917f62cac3",
    "./js/inventory/storagePanel.js": "4c4786fa371ec2be7b2051bc3d218076c60d9eed1a1cb2ac7ffa971c3d323c60",
    "./js/inventory/storageStyle.js": "2992a316192fe5a4df14eeabba688967e0817efd0ae10939bdc245a2f62c8876",
    "./js/inventory/trade.js": "23cb25d3515e784fc2aae351657133cffddb56f1174ea9971504dbe9fa976d1c",
    "./js/inventory/tradePanel.js": "f07cb2872ce32ecace22af95d1af4bbe7f7af10ad1a72a20e2c2f0b2ebb759c6",
    "./js/inventory/tradeStyle.js": "e842b29b261e538e7bfa73ffacf2752a6edbb0fcf69e9f67857d27e73aad5dbb",
    "./js/inventory/pack.js": "b027b372134336744446ef71e418ddd1ac6b7f8e9e4ef8977714ae91a9b7ec8a",
    "./js/inventory/packPanel.js": "c30baf7b415b7081c2bb8369d0a6417ff24c6e87baadbad475ed318662522c52",
    "./js/inventory/catalog.js": "4a6da3ca144b8b74a215a5e124e89b106c84838a785fa1632965194ea08e7754",
    "./js/inventory/shopSpots.js": "633a5410beebb44bf53f4afcede1a73bce41c911ef0fd55950eb3eb3308ca26b",
    "./js/island/areas/invShops.js": "2264db438f04da814a91a0e962241f48b57e35ab22601dd45d712b540ef3d1dc",
    "./js/island/areas/bldNums.js": "4fc1fab533f6c22a568f1eb002796ab07402056270022261ac3337dadd823ae3",
    "./assets/island/plaza_shops.json": "4e37feb835b9b69f26f31447cbb1bfbcd906ca7a858dd2a545751cac89dbfd29",
    "./assets/island/building_numbers.json": "5972b1e7fcda2bddc78077123c1abab5c0aab1d64f9a25dafc182930c33e35da",
    "./js/dock/treasureMap.js": "b83a732d68c49ee0842b35df0a2a0446ec84377701745ffbc0a01612be053170",
    "./js/uiProfile.js": "f8fb0aeac22bc7fc5a344a0399c2ce0a76e76c0aa1e07984391ac07b06eee70b",
    "./js/deviceXp.js": "9e9e0d7de752e1037b5a9fe87a0ad48dc719ffe660ecffdd945d4898533ae590",
    "./js/easyAccount.js": "b748a1c82b38e746875aaa7a6bd97b8e3dbf7e32f41510179706a11dc72b1702",
    "./js/onfoot/sharkPunchPose.js": "b9b0504fcdff2b479b343cb6654d2090a1b0f4626ceab783d05b477fc9f457b7",
    "./js/onfoot/groundContact.js": "dc1a9982ab45faf065cd595bb18ff8977f174dee843251587b57d282168be63e",
    "./js/onfoot/swordHand.js": "07bd9122f2d8269f51989403f465add4dbe3dcb786e4892e22095a28fa68a267",
    "./js/onfoot/swords.js": "807ab9ace9a2dfb8738c7bf38d9207e85bcc168efdb87f4440b462386499d90f",
    "./js/onfoot/gunAccMesh.js": "8789f595d579f5cd0c4f812d14c0c6602b98af5f25397cb8eb386c233348f23d",
    "./js/onfoot/weaponDecor.js": "424ca942a28553e4841d2af16c58ed6f75b6eb392ea352b3ebc2063624609991",
    "./js/onfoot/weaponLook.js": "0e9b18a038cebc8a0719bc213fb61d9561e735b3dd0ddf139aca288f91c3104e",
    "./js/island/bake.js": "df8ce1aeb3ea5dd53744a0565de69e998ac9d2ba6d96158d3dc44d585e307706",
    "./js/island/skullButtresses.js": "ea10bcf446b5308dd9026d1180729fa722fe827a0347916cc1283ca2cf26b053",
    "./js/island/skullCarvingCoarse.js": "0cc31c6d6d5de85ff27883033e7eaf6d19c1dcc4e2db832575d4f5ea4701305d",
    "./js/island/skullCarvingFine.js": "caaca56ccacff158edecd3af6a92a19341fcf016e741f379ec9a7ef2c929119c",
    "./js/island/skullDentition.js": "43ad2057b6e29e0aff250e07ec53d7fdc821365a12f785d9e53b5c92637214a7",
    "./js/island/skullGate.js": "bb45fdc8c4d598127a705b68653588b32e07481ca1dd30da7a95d2af116d9121",
    "./js/island/skullHoard.js": "768bb994b9cc4032043ed4e57f8eb58648332b533fbb1150c85d4e88f7921f10",
    "./js/island/skullMines.js": "792addb0d08ca9e638f120b75b0f1fc5916ce37df68b5d2ee84ab08989129b48",
    "./js/island/skullReliquary.js": "1e76ba90bd60dab625c3fa72f5299a1f35a9426276e01b6116f87d906a9b8230",
    "./js/island/skullRibs.js": "5155f4b3e8498b99a8b1ce028ad6732fdeb89de65c60f4239b64d3326258f503",
    "./js/island/skullSconces.js": "8f8ac3444814c597edcbd78b48cbe99ff56214944fe1d67aaf3678014cdf4202",
    "./js/dock/cottageFinishes.js": "05a4d8ebe8df0bfdbf3476245560b697a77027818646b7bfb79a51464199d8c0",
    "./js/dock/cottageHall.js": "112b7a9125e1f628f6f2692f30b971106d85f7bae58e362d746aff31cbba4e27",
    "./js/dock/cottageHearth.js": "6b01d69da5a5896d104339645a12382ae3e6a3324829b720c1c3b95184061c0a",
    "./js/dock/cottageStudy.js": "d73eb5edf447d49c9f0074a31301492dd0d65ee5fbabd9b66532454e039eac21",
    "./js/dock/cottageSuite.js": "c2228f109d0b90ba6319f5cacade6ab317bb4d7b90328f4264070f0bcf7595e7",
    "./js/dock/cottageView.js": "03086cf322f23f1b18afbed0977a36cab8d1deeb84f128ae6b3647e7a7025c76",
    "./js/dock/cottageVista.js": "31c9a0706a0450ad9d0fc2ce39f468a52ad60231c33cbcb4d345a24ad389e2ce",
    "./js/island/forestGeometry.js": "91b8f56581bda90e8266de9f9aa5400f8227bd2debfe91663d2b671307d1d148",
    "./js/island/plateauHub.js": "bfc997e98e763381722c3e810be97594984624a7279a4deca21c3cff49df623e",
    "./js/island/coastalBotany.js": "5301676fd50b421130f2d1d36b04345d753b4f37491a6538f85f22824f1c7649",
    "./js/island/skullCaveArt.js": "359d18c3e43a580ab95dd9b55baeba72179507d66b621aae85b3c72cc43ad0d0",
    "./js/island/castleAscent.js": "48f1f4e03bb673ec23c8a9acdcf63d150ba51488712ef48477c23153618847be",
    "./js/island/compassCourt.js": "20516052e5e596d097d803f3e2e17783eabf347d571ec9314c29d2032da9c18a",
    "./js/island/cottageClimb.js": "353c3a195ec58f21ac7c572cc1fc0d001f04742bb4ef58c75f6a310268f9ddaf",
    "./js/island/courtGarden.js": "467255d60b584f4c07a7a13e535462fd0141205b6f140f3e4d2960219c0a9013",
    "./js/island/courtFlowers.js": "6546aa3d960be93e050a166004d1fd0fad9b97b099768fe0f7abbaa3d0c5b495",
    "./js/island/courtUnderstory.js": "f216eb59444977e27393d410bb91e4b41e57ae6647d64ca5d8d06d28c3f84733",
    "./js/island/courtPalms.js": "afb58daf72793511f36307efa22dbaf21069542d706bcbe40741b9d0697ac690",
    "./js/island/areas/cottageWalks.js": "8fda8be29214b15d38c5367ddd145ea0487c9d59cbe46691541adf2a1227eb63",
    "./js/island/areas/cottageArchitecture.js": "a9b4217b5017fc9763fef9525ee44535175d2a16a84ede6299e776aa61104ecb",
    "./js/island/areas/cottageJoinery.js": "bbd8a96918612277ee001e9cef44658f4fa7d9936eb3623c8bc24f8c26d39a69",
    "./js/island/areas/cottageBatch.js": "d7b2dd5b609bd2fdbc791f9b30e9e07b64739705508d412916e66ecc116eb5dd",
    "./js/island/areas/gillyHouse.js": "45f4b430d076378a5bb12105902f9b8e29a3cd62970147e3a7ec741c541b22fe",
    "./js/island/areas/gillyPier.js": "1418b3d979746462595c1237ce36036ae929e8a70924d4da2f6936fa1c8b6797",
    "./js/island/areas/gillySite.js": "2defe76110a6fa3f4e6986e6ae4fc6552059e9269420969921522526fb5d5d5f",
    "./js/island/areas/gillySkiff.js": "0ec5a9a9a383dd4ddc651caae10286721ffecc88c9052fb1435c860b98c88bef",
    "./js/island/areas/gillyTackle.js": "35b9642e59bac110b7af843390a6afcd044878481a4e3d15f479596091dec9e2",
    "./js/island/areas/common.js": "171502856ca2c1439fe79e5d0504f39660ccacf87cec9be2d8e59a61c665952a",
    "./js/island/areas/flags.js": "36679bfde5a91a8d4b4649fa88d4d52efbf9d19ffc65d1a5a36ad88d94b696ab",
    "./js/island/areas/lagoonDock.js": "d371b294f3b895e643cb2024d3c1b2f6336deb5c68aa29e9d8f8c3066a6a8098",
    "./js/island/areas/fishing2.js": "42d74bbca8691eb177e0b293972019aef6e016857593baeadd8e969f37096799",
    "./js/island/areas/fishTune.js": "41e7d9c1e49af0a7a339012be74c6cd579bb80358a2c79b283974a8e26ab11d0",
    "./js/island/areas/ropeBridge.js": "a1f25a4902b8c1afdee591b952013b741be5535c9266b66753292d0da7dcfdc6",
    "./js/island/areas/fountainCourt.js": "4f7f9b795b3336ab298bc56309dd0b9541626f550292834d77bde5eee11074a7",
    "./js/island/atelierHall.js": "9e5bd4deb0904b7f5eb783955fc4d4742ab9502a6f1e568133584bb06694ee1f",
    "./js/island/guildArchitecture.js": "f70e74529a5f76526eadcea634847a3bafef2edaacdd4815a0c2c44b5803df4f",
    "./js/island/guildEvents.js": "0f60c05c64da549df66c977aec18cb5a5ed245ef1a47872f997c633db631a9e3",
    "./js/island/guildFigures.js": "f623b7cd5cae94c60290847fcc3f9ee32335dfe3198519a29a0b5c88b3b11369",
    "./js/island/guildMark.js": "95df1365236351f695e88bc94d297297b8e5b785f4d0bc7f2fe05f11779d2501",
    "./js/island/guildRow.js": "2f22c30e6461f76f22b6ee9165384e5b115e9ced42873c586f5ff6c5bbcc7a61",
    "./js/island/guildSites.js": "ab9cac514a46a258ff4cab3d683afb81ebe9071efc27494e862d08c32fe755a6",
    "./js/island/guildSwitch.js": "7e87605a76ef8ca0e76aca1b52b699deb29b12509056a2fb602bf72ef01cc1e2",
    "./js/island/pirateAviary.js": "a3d4e16df537569af51a660c471e6836928e5ca14661948130e56a745857c309",
    "./js/island/powderRange.js": "ff7f416f7b5971213830a3585bf4eb7ab1f84c2fcf51fdc62999b4df86a2850f",
    "./js/island/tradeConfig.js": "1f060989122723c4ec7090012f35dae8e3051a7eab0cc0b937ef0d06fdc7cbb4",
    "./js/island/tradeFigures.js": "9e03e5f265ceff0225751724ed861d4a0218dc630da5c17dc5f7314ce0bfd0c4",
    "./js/island/tradeRow.js": "32788d096c5151fd765cc8a83dadb7f1766baa3e6fe7bf916313f7c789286844",
    "./js/island/casinoDoor.js": "c439fb7bdf291a47fb78b533412aa86846ddf91c83d5ed62f37dc168552b10bc",
    "./js/island/doubloonFinish.js": "740d0cc3c6fb9c0a08929fc20842913d29f9b0810fb9160689afb22bdb0604fe",
    "./js/casino/parlorUi.js": "25cea38264c231271d563b11e53e0ffb20ddbc15e44766f3aa1dfe27e66425af",
    "./js/casino/liveRoulette.js": "62a7e097d6cf961acc96a4932a9c83dee8cee883fd3521bed3186a226439ae0c",
    "./js/casino/liveStore.js": "67cdf998c6adc86ccee589afd2fa7f3171cd061ab491d112def6a91c01687bac",
    "./js/island/decorChips.js": "d87ec8a75cf55d0493537536eff219282f8c63b6c76c9b6dea97b834b3808e43",
    "./js/casino/wheelPhysics.js": "c28a5aeafb00bdd99a6aaed24d6e3cd1f25c1eca6bef7d18375101a4bdf99079",
    "./js/casino/theme.js": "3916997431f03c36aeed073bb1f57efef006787494dc40672e182ff14d97ebf8",
    "./js/island/hillShops.js": "166ee0aea1cebc3f4ffbd65883dabdb52b6b2afea0c5e0d08582a0ef4af78a8b",
    "./js/island/crimsonRoute.js": "1241d2fb53baa39db4c138d1b087015111e948fb7347b689fcfbdaff52240494",
    "./js/island/crimsonSurface.js": "57c1ca977b68351fa345d0cab2f93f2d350fd0e9d6163ba0765a555741771f97",
    "./js/island/crimsonVerge.js": "51aac42838a0d04e14ad859a5da40dbed42bc414946129894222fd5bb232cfed",
    "./js/island/crimsonPennants.js": "d4f171010c5292f3fba1987041140e5cb8e8af427a038b35434814aad0502978",
    "./js/island/surfaceWeather.js": "3342dfa54f4e71450a7f9b1d504edf1b6abe00d197a0b39c9af68075f0de2cf2",
    "./js/island/surfaceShelter.js": "1211936160fa5deb85918ad10de892c3d716f206e7232945b8cb9627942ddb28",
    "./js/config.js": "e7bc44a37f0ee6ca24a7fe18e9e044d82b36ab09e563bd9c169514f7717e9b27",
    "./js/tokenChip.js": "ddbcc92beb0554aa5fd134b2e308dcbd6c9ae1cfc45905f2335a91cb2cc1cf0c",
    "./js/shareCard.js": "7827b713acf04dbf7fee58d0411c7200b2c5927736fcdcc1b7ece436c45d4784",
    "./js/portal.js": "393d944099845956a63170cef677b7505f0dc2e89b08d7534f89ddc2c83d9e4f",
    "./js/daily.js": "6f45dc5b8b82621c7d0a608dcb48eeca8e2c1009a9e546dbfcf2492b972c9327",
    "./js/rewards.js": "2900eb8b6db82a17545c68431faa10312dda87e696fa0fbdcc69e08d59c8b1c1",
    "./js/pirateAccount.js": "61be56d92c3d7af507050eb07cab3f4aee4ecbecae53f9155f0ddcb7b425a2da",
    "./js/upgrades.js": "3ea78752f211615a2446d103b016087f96f820296d09c3ee42e54ffdebcd42d7",
    "./js/escorts.js": "e4073301a15f41dc7981752c3ada965d39467dfa41b521eb28f48ab83e919470",
    "./js/enemyTypes.js": "ce5d5a13a9ae52354381ef6d34ad56d84125c7030e423bee6e5137bfcf0ac207",
    "./css/shop.css": "91c95db54442e3b79af0fcbbab5bf68bda3f40f39a16351e74673426b59ee6c6",
    "./js/npcSpeech.js": "cc775ec6b41e2cbfe845fcef8f1e56332bf99c0a834ec6f1654f93e4fe1e7ec3",
    "./js/soundProfile.js": "97985ac83ef787b12316622dc097ec5ed87f403444e8dd5b6610785641258ecb",
    "./assets/audio/cannon_1.mp3": "7216e74a7f64961eb60c921528e0c68009e57f152db9bcbaf0bef1a091b90732",
    "./assets/audio/cannon_2.mp3": "47623b114b16747629695e83cf3212f47d2154ed3faa5f9af3aa84af4d38c5e4",
    "./assets/audio/impact_1.mp3": "918ae42f5b75713a413526b92aad5bb731cc9f02a9e0f3a4ee04b224bbda890a",
    "./assets/audio/impact_2.mp3": "62c659ae437e01f3f6f4d896c95f9299840d1a0f7d4dc5aa2d02f4d5285541d7",
    "./assets/audio/impact_light_1.mp3": "6621198a2c701fbc5ddc178b00d36088d643bf6862ecbd36b7ee1a137385af33",
    "./assets/audio/impact_light_2.mp3": "1af1832c90f38ee35198270f85c9bc28d3118561ec457cc5cfbb4a9741c7f075",
    "./assets/audio/impact_medium_1.mp3": "b9227ae2b852d65f3303a74972990102c79d203386a6c5072053b9667708363d",
    "./assets/audio/impact_medium_2.mp3": "8adf7ccd12a84f5485f713f06df5ed2880677c33334f8f06795ddf67b2c5a329",
    "./assets/audio/impact_heavy_1.mp3": "35cbeec110aec4b6c358b73da5d5493cfae94d41197385fbd4893045f53ee24e",
    "./assets/audio/impact_heavy_2.mp3": "c192a7bce5e43c45a12bb185179afb23c5b71460d346f1e40e3f1bb04b8ea3d8",
    "./assets/audio/thunder_1.mp3": "55ebe9f473a1aaea84856a21cc0aa57e534bdf90f5ddb9ca6ae24e32b2184441",
    "./assets/audio/thunder_2.mp3": "65a2556c25d3df96b174674910cd6bf853f790fb192dae03a3fa1364439c4bad",
    "./assets/audio/thunder_3.mp3": "0afd31cc5ecb3db57e41228ff46cdf459f07dde4e1b3bc53a2be84f26b2e4124",
    "./assets/audio/horn_wave.mp3": "b264b0b017496c4765638ba15ada7d38a4681292c70ec5c54876044b882927a3",
    "./assets/audio/horn_boss.mp3": "0048f2b9fd5529f516c487d36afb92a8d40af0f88846d05faea8434e9addea11",
    "./assets/audio/upgrade_legendary.mp3": "3412a083438f6f0e14342bf4e7732f7c9ec1a102504fe326bd187d62f72abc2d",
    "./assets/audio/splash_near_1.mp3": "bc8af84d5626fb5b435646ae263141c0b0dfbde5fe98d5a12c4ea78456157344",
    "./assets/audio/splash_near_2.mp3": "17a9a013e480c58e10ef15b53018ca6459ab29cf983d2624342a68a09aa0da1c",
    "./assets/audio/splash_near_3.mp3": "6151c4231f57e3ee9a0d9f2cbbe264c31a75296cc6e403d5ac2ac6aa3ee4af47",
    "./assets/audio/splash_mid.mp3": "cfa55ddb08c5a0bea30914ec73fd30c05fd5c726500249edf9c7a721e296317f",
    "./assets/audio/splash_far.mp3": "0ef68eff08e94206bbdb98358b72f51faf5d3d3957dfa2284b98aae7bc11b95b",
    "./js/staticMerge.js": "1888425049856b42e1ba2d8c87beb04821b9272ef655b94a3bccb943783b4cd7",
    "./js/fleetClasses.js": "a6a364578625021e19cd7f88c9a2a37f53e16ef974cb97a8a6d3af6e516faaf0",
    "./js/hullDetails.js": "5e29cd70882fa8674ff39fb18f6186ae924949c1bff856d0190e6b4e7f12e248",
    "./js/shipMotion.js": "7c7d0b5e59e7142997debb8f1a373730e60ba64aab5937534ac713d8e05ba32a",
    "./js/ladderMotion.js": "fe7ac235b936f88d60e8e3f1997ffdbf7d3fd991d90c1c017fcc4c500715cc4e",
    "./js/dock/crewRosterPanel.js": "5e1f8a68b92a2b81a670ed1bbe6b8ca6fdd51c139ad1f37685886fab0c8ccdb7",
    "./js/dock/aboardParrot.js": "b25209070942f797eef60dbe1009f19cad395f2d3e01cb4a36cc79f0fa413a30",
    "./js/boardingGunSlot.js": "23a760d962682bf94438e5516849f9170dd0945dc5b3f9cf720fe7cc8edbb508",
    "./js/captainBerth.js": "29183e08d79193fda62ca53e89f73c6224c7b5dfbcabfb9869380cf70e8faca3",
    "./js/chartDesk.js": "263e0988be1ae8fd23b25d0f5c32fa55024cfc92a3800919e0fb7e2810b6357a",
    "./js/standingRig.js": "679863c718201df67085090c416b9f75e4bcda826ad9a0740110fd1f72f8fba5",
    "./js/navalGuns.js": "d4b389ebf9eaccf84dcc75a569e12dfefa9d250308aeded8c48466db03e6e20a",
    "./js/gunCarriage.js": "723c554b2a4a8d4bca6e57510530b38fdb07a1c28e7a481cdc7556751dd7e770",
    "./js/captainRoute.js": "8cfdbabf3770233661f3d497e4a9eb2ff8e78c14a27d5817ece8d8bf25b16a10",
    "./js/lookoutRoute.js": "faadfce22ba582880418bb6e83a8da3092bb806bce3a1617b37374aa9d310c3b",
    "./js/sailPlan.js": "e25c876e919c78fc5b35b471cac56d6866fbb2a3b932214bacf8f2bb974a5f09",
    "./assets/ships/thumbs/manifest.js": "c1cc204ed2256f2b9ca7835bb22242ecbb766abc08086fb3426a4ed49f228651",
    "./js/healthDrops.js": "5064cde9cc68ef6902c8604a873661ceff1fe48b64dcfc16968ddf59e265874e",
    "./js/tutorial.js": "c72ddf8f4be3882836f04eb3320a0efb0cee606eed869d4efd32152d72cc1a0f",
    "./js/tavern/boards.js": "19f8d61bad3248b705286efbce928bb1e9740e0faa43faeaa5975eeadc534da0",
    "./js/tavern/games.js": "ae967383d4b4f0eccbf81e61c811a8de8494a8d447fa015da9b36888dd974b94",
    "./js/tavern/music.js": "411df8289805d1bd59c71dcfa762470e29d648f8b5968758bfae4649706efb39",
    "./js/tavern/social.js": "00b19bc448cdcc4731dda8d1bd527c5720f5a2927c8b02bd1bd6072b812f1813",
    "./js/tavern/sports.js": "13097d1c61193cea36f4144bf376564b567d5174848fdc63de2f43a27900b203",
    "./js/legendary/armory.js": "148f7c0c64cb6f086092231172c97584416046cd7b8a59fa5dc015ae3fd760ad",
    "./js/legendary/collection.js": "c9e54b25dd0bc27fa104d11a6144b3c3daf71c286d43c73c1afe60818bf171ee",
    "./js/legendary/firearms.js": "cf5cb65fdafe9e5301f95b3abc3fcddd984fe17780b6730ebebad52c0da4ffd7",
    "./js/legendary/forge.js": "15e0d730ce2703fa880b2a2fc5a31d1601548bf3d2a00d422009e24b88d03429",
    "./js/legendary/glimmer.js": "108f2baf34763f3d9849037257f1c8346417d38ede1da2d1e6dc153263875550",
    "./js/legendary/gunPatterns.js": "eb4dd0d81d10b839b40272650037f71f372ffecf4740b23ac7fe957a62ec431b",
    "./js/legendary/patterns.js": "25ed42bd002044d08ab5cf710655ef9fc56383d00c2b8e0914a1837686862f58",
    "./js/legendary/reveal.js": "a1c0f73d1d79ad3e8644f046f11b52abfd87e7c70fd299fccf8f0f05a804b023",
    "./js/legendary/smith.js": "14ebbceeb51a459e4905d4c3d727472bf4c843e18ad8e6f268ebc61698a35246",
    "./js/netGate.js": "a79ec891840967da676a4bd9122ecc0454c6323ad547342450e829823409a31d",
    "./js/pulse.js": "98d8fadb43ae6250168d73ffe223008b753fa78c4cb9b1d7305a3947e82058ee",
    "./js/joinBurst.js": "86e25b4ede736e981cdc487b76bc57100ef0528689bbd52a0aefedb5570da56a",
    "./js/worldAfk.js": "44ce596bc6f6739b6cedd5b29d8fa80edb8626d480670652f8f09d1c473b3d61",
    "./js/keybinds.js": "74e27a3eb86664e86cd86cb66edb914b69343667cf4adac2b6590ad0817d6eb9",
    "./js/avatar.js": "c586ca4d192c38a6ba6b47ee3b61dd64ae29a8fa23e7748a575ea58fc6ddeb66",
    "./js/controlsUi.js": "24cab32dcdaaaab9b7aaf0a8109271c7fcfe0900268f194a9cb61bf333a31e0d",
    "./js/hudDeclutter.js": "202d023b58e209f346e4d4a4321e8fa09629abb423ff8736d1402c007232b9d3",
    "./js/ui/padKeyboard.js": "543da2b7989856a48ec20f1a0942879aee96570cbd4e9da61138367a22dcb420",
    "./js/domConfirm.js": "35dfa99182fe7f0f55eb5588d6bca5839a90a49e6f1b6e1ce12af052e6121249",
    "./js/skinLooks.js": "666ca7f3d73a4f7c79f77bfce5594f27aaa994e568f371c80009da77a6518c91",
    "./js/newCollectionCatalog.js": "b04d2f95d01c91acf8de6b9f8dea669565660ad039a9e2b08fc1d6b6d9f0aabe",
    "./js/pvpSkins.js": "bf8dbd52ee9c03e081616c389895dde07b3a63bb64526de869347dfb1ead0c43",
    "./js/pillyShopCard.js": "cc17e8da1e85584bf7e5f02e5c5c885238ac1509c9277abdbbebd58a20fcc284",
    "./js/pillyEntries.js": "0d90db4f6a65b8c34ec9d68e6b295c2fc54fd58b95032a55756f73d3c7ebee6f",
    "./js/boosts.js": "602ffdbbc870dd2d7b36442942383aa32d03ca939c68e4c7d5e6484cc6b6a30a",
    "./js/shopGoals.js": "f554aec9d03833c734691b0b30315211ae4cf1f1a5aa99762b92929e372a7e94",
    "./js/prestige.js": "745b50ff396e333e23bfe8df5fc3f7f54849c5a9043341ddf735374744318ec3",
    "./js/modeKills.js": "728a00a3dac673147b92a435009b5bc0e4e6daa2ba0c122096289deea6ca9f8a",
    "./js/islandGeography.js": "d353fd5896f891505d9768e627d37009a8c4143fc7753dfed0b9c8a1fb711030",
    "./js/dock/streetSigns.js": "ea3cf6ab3e8ccc00bf699be1fce793e27b57481e82728459d443185b045b66dc",
    "./js/mapLandmarks.js": "48410b1504e9c9b58d7082793c9fe46fcdf9e0803273e046a5f2afbac42ac9f5",
    "./js/mapWaypoint.js": "80b24dbb2a27438e0552ae9c67e268903284cc609ca1f742eac99e452026af82",
    "./js/dock/buildingWaypoint.js": "2f363829174a842398b83beba0542276f356bab95440c6e43e650a4169294385",
    "./js/squads.js": "7a7b57843cf4cc2d47ae7203c69b1d973a259f596410e5a0e29e1c4c296d422d",
    "./assets/ships/pvp/unlockSkins.js": "f5b07bb37ca5a276abaff47d61076305fcca04e5537481b256a3af63eef2e1cb",
    "./assets/ships/pvp/mobileSkins.js": "c9267f1e7e663a0ac6664d86c38feec0ebd28f956f25aba098062187221d058d",
    "./assets/ships/pvp/partsOverride.js": "3fc8a82b00c2390f02646400391ea60c598c174a4910615d8cb548eeb3900e26",
    "./assets/ships/pvp/pvpKit.js": "ffd02021cbded535cc4176209174e3b81ac1d60afb763c95960f2be5e34de989",
    "./assets/ships/pvp/golden.js": "393b01d21af645042874dbb9714aad536e41a19760cb1674c61b705294451d7b",
    "./assets/ships/pvp/ghost.js": "2f85e95dc6ddfe36fca60fbebde837e2fee718ce21da237984d1d08fbc9e37c2",
    "./assets/ships/pvp/kraken.js": "249e0660a35caca3ba989b26310fa00e7e15c5b0627620724b1a0fb0b73449a3",
    "./assets/ships/pvp/flaming.js": "a7103bb5536ca2513a07b2f4e0f64c5c07b79beb713855332902c45b04022c7b",
    "./js/newShipsTable.js": "73e37c8fed42f8827f7265ad985ec553090fc422391a66308d65d5bf95ac313c",
    "./js/newShips.js": "c8835df18537d88b2f3ef8cdc01d194abc4ffee53d7ea8e7924583ab796c2456",
    "./assets/ships/pvp/newShips/kit.js": "64cb296e3ec8b037512253791a42ba856701309b2aaf1cb8d1cdc7447af56037",
    "./assets/ships/pvp/newShips/opal.js": "944d266ab55ec5a940bb8e74c6a654bfa7fda84ff89461e95056f5c125536ef8",
    "./assets/ships/pvp/newShips/leviathan.js": "e9ff34956a369fe1fcf4149d2a35c3c8b838dffa78a8c39dbf8a018f1269d539",
    "./assets/JustAnotherHand.ttf": "cfe84555d1f0cde1d09ed6e7e22799955b3149e1ca5eeb71217c1676d10d94c1",
    "./assets/fonts/BarlowCondensed-Black.ttf": "96a5696048532ce716fb2abc1136ae167c16736daa07fad5485ef752afc349fe",
    "./assets/skull_transparent.png": "37751f2d9b447362759bc9103e36b725f1f5d6eda426aaa5ede35834a1bd11ba",
    "./assets/pumpfun_pirates_wordmark.png": "7f4fcbc72fdaaecfdd1f7166b6f0559c1c3f137aaffbd52d975a56ac640a64fc",
    "./assets/icons/icon-192.png": "e25f75989a07f9c02cb4af4414cbe316a9a84dd0f6e6e4e068e3f44bfe8c9057",
    "./assets/icons/icon-512.png": "fb1d331eff08d5d414846acf502c786ba275ddb658cc047648f0aebbc020e7b4",
    "./assets/icons/icon-maskable-512.png": "7f6afdf766996c8db0c8dff68259f3f622d9143975d5219cf200ca78256b83fa",
    "./assets/icons/apple-touch-icon.png": "35f383723e71cd375cb1c9c63ccebbc091954367e1d6a095431a096dcb44e8f0",
    "./assets/captains/1.jpg": "61643c0bf4e095372cf119a32612bdf0160c4f2d3fecf8a756cd15c25432dce8",
    "./assets/captains/10.jpg": "354d45a50e24ae95f76a5a8c459c7862f77a153519fda0e0ef0bcca7127f7cda",
    "./assets/captains/100.jpg": "448bc433aa8e71d8ec36afe8eb61307dd9e8f15bbbe7cf74f6b2b35f8a61e3fd",
    "./assets/captains/106.jpg": "c6eaf78497bf41a226ee6f94b59c451fbe00bd52df988ce53be73fe1388d90ce",
    "./assets/captains/11.jpg": "50ee0e517f9f386c73a2d2cda32f0c52d0043074daf92b142a7379727f3f9461",
    "./assets/captains/12.jpg": "a44f2191ae657d0f0caa132159cda21190a7bdfbf887a45f01187943429bb3eb",
    "./assets/captains/13.jpg": "ac10710b206b1e565332f8fb7d913ebc4c43d3ae1d89e66a426b074f36c09ce3",
    "./assets/captains/15.jpg": "992fcac7836d1275cae1fda7cf95f88a7722ff5a1ba42f489968e868b334f9ed",
    "./assets/captains/16.jpg": "0406a419208540fc656f789753c795c4fa15f599658034289f77cf026097f33d",
    "./assets/captains/172.jpg": "820de890f7a10fe352019b75f039c10ccae11453f92d61316a69e37f779bbe25",
    "./assets/captains/224.jpg": "50ac6d4146918b875f491cdefc10604240fcba1bb0b9665e085914925dc1b549",
    "./assets/captains/250.jpg": "4f0e7d83de8c7d8ca9397b1e14294abe7043d4100fb74468d17fb365811c1da4",
    "./assets/captains/253.jpg": "c947eea59add945c9e3831a91a9d23b29bf35cb7dddc0e5303e2a0a4ce37b9cf",
    "./assets/captains/307.jpg": "19cca8fbd259dd429f7fa0bc236a3add79eb184930c14dbf5df0d2280a9c0c1c",
    "./assets/captains/310.jpg": "6b147f8d29a5f76135f85c561929207ad6983680208cf9d797eaae461e8ad2d2",
    "./assets/captains/321.jpg": "78c11d1af7913a7d572a03422481813d054e049fd8c433e460591662b56fd16e",
    "./assets/captains/325.jpg": "23c17f6384fa31d902fd09a3c4e8f203117bccb39a1ffdb98a331d1d09ed71c5",
    "./assets/captains/33.jpg": "7ee630c2de417e44e48f5d669063199af73fb7fce8b232c4debda31638f1331f",
    "./assets/captains/333.jpg": "c85edf3036d12d26763e39ab5b14d6dcfa10542af2c4af69ea57722ba9ee163f",
    "./assets/captains/74.jpg": "e6f825dc657d5a576f12ed0e2f1bcf804464c696279bd757abf05b917930d0d5",
    "./js/bondfx.js": "04b3be0fcf456c707633879dc8dd342ca53b1995dc500f7c2891bdaf86a72f5c",
    "./js/crewWardrobe.js": "a81325d467b11386402ea572b020554b6dc22d55c7df0b7d12d7930d23dd0d18",
    "./js/dev/reach.js": "3f4b0fde6d2ce427deaf46f033fe57a32d0902323c14cc0de8f810d06ba70666",
    "./js/dock/berthLabels.js": "5ce5da1276d37a497b9a4db8040e877ba4720861a1688d0812cf0ceacc719cbc",
    "./js/dock/berthSigns.js": "7588a8cdc32146a634dac1f4c8b8c0d5af713bc25e1d5bae13d5e336fe6241b9",
    "./js/dock/borrowedSeal.js": "eff13bfa9b8e6a5241a51629a131b212afda22bc18734f2c1e4aeca4460ae945",
    "./js/dock/cipherWheel.js": "9369752f1693cb0fee283982f12c5a4c5c467b575497ec3bd9d697c182901859",
    "./js/dock/lights.js": "adb9fbfa3d5cb0c909dc883bc43b8ebf5d221174de1c154a3fb34772758892b6",
    "./js/dock/miniGames.js": "cb199af04780b53602d9978370861cee36a502714a339fa93118dfc66d75cb2f",
    "./js/dock/paintStand.js": "c39cd3b4b2b9df8e8b147f6bcd995029fb1be4581d6832b0bbd7e386db0c16b9",
    "./js/dock/skinPicker.js": "54c950d80f0256ec6c32736c02effd83c5c372045e43a6980b5dc1a4494617a3",
    "./js/dock/squadHall.js": "abe5536263aacf130d3a31ac11c4d2aa15a81d84e61c90022445124ee516ab21",
    "./js/dock/voyageGames.js": "f9376126cc4e962de3076a0e44aab5260470ff901f1bff9c98ba6916a3fff192",
    "./js/env.js": "cb786c6f869a63d38dda85fa84a9e3fce1cec7147aa02bb5902c3826402cba56",
    "./js/framebust.js": "4eb34e0d4b30642490d1655ed67722d9aa74eb4b07bab9b2ec7958ecb822e647",
    "./js/geoFloat.js": "f7fd82e0171e8b6722dbbd570a44b2c96d8ead39cbfc10ca2994f8d1c5608e81",
    "./js/goldFormat.js": "f6dc5b17fed4ca5a14f28e20cdf2abb6796e0f7e5629eb8b5569ac3b8b57ff60",
    "./js/hudHide.js": "5ba1621a82da98f83526fb42fc9e1806b0143a21495f1c8521b17362fcbd1128",
    "./js/inventory/givePick.js": "a4dbcd722aef7d3a07c6a834efbe870568c47a005ce7ad02ef5193ce794847c3",
    "./js/inventory/islandGoods.js": "41c29e7d45d5cfb84b600a0471844caf302c6b9da287542830c8a89216af2c17",
    "./js/inventory/itemArt.js": "2f9b10a7409b55b8d30c2eb75d5e119a5f957714262a284b232c68334b7b9e7c",
    "./js/inventory/itemIcon.js": "4951e6ad94922703791004cd408838214abc78a42a1651a8213dda247697b141",
    "./js/inventory/raritySort.js": "cabc657f5e1a384869f45fff4ea722fe8a1682cca791a8015d0188858c99dc2c",
    "./js/island/areas/treasureTrader.js": "1d8cbfbd5af32be593efcbf0ebded0b98c7bf12baab7e14a5ca6a6d7ab4e68c4",
    "./js/island/buildBuildings.js": "0eb2ece1da988c8c348c6e640afbf382a63789f902f544161236ecc615844568",
    "./js/island/casinoFelt.js": "7e5526c8f15420662c5318629ec48dac51f11ca5867a1c54cdd186dd58c31d38",
    "./js/island/clothesLook.js": "7d16eae7867a92390d7979035d9282ed7abf25fb867010a8e7d8e1951c124341",
    "./js/island/d2Blender.js": "2c7585080e7e56830315c6766f57c0b58f955ca850237ae5630413d90cd639ea",
    "./js/island/main.js": "1fd4a58d007242a762fd8d5c3c63aac105966e49e50cd116822d057f375dd1be",
    "./js/island/moneyMakers/shopFronts.js": "ce89c0ecefdc590e20e643ac550d0fc7d7cce3b9a2d02df89abe2de762f3a81f",
    "./js/island/moneyMakers/staticBatch.js": "cea6d22a50c023bb004ac3a17090a0fffd9d7e9e5645f61f5805974d8c01aacb",
    "./js/island/outfitStore.js": "db2ab6d96bc86bfbadf4158a8d0eae9a68bb419878c977ea96532562b77fb677",
    "./js/island/paveCover.js": "99a549e0ae93a788c162573cf1839da7151d234cb7a62968738b30c76c16f531",
    "./js/island/roomGen.js": "e3c9e1b21c2571071fe147aba6901ec1fa004a7e323a14d5684dc609a52f1486",
    "./js/island/shipStore.js": "3ebb9374b81c90aff56fe9815b1b3a492ed9123b57398f77674dda689feef30d",
    "./js/island/shopKeepers.js": "97fec9a9f6812e283c25682dab0c98a15a1d74c417e25b6a8adb44a6b6dfb66a",
    "./js/island/treeCollision.js": "3af002b08a5117bf5689857968e0935ee397bc92d2c657d5f1bc116c78a4d726",
    "./js/island/village.js": "f7b259a4bdb50579383b32108d31e55102b487ff1b102580b22c51c6e68233bd",
    "./js/island/weaponShopFinish.js": "113ebec335eecd31fec8e31f5e9e7016141fc24b7683ab184416972d15ea33a2",
    "./js/island/winterCraft.js": "672245969d60d1c916a4ec77e9ede56e9176e9d27bab2dd989b1e5689caa922d",
    "./js/island/winterHill.js": "b182388b3a651235d6587ea5bdcbac8c0c868702049ddc2ec2da159c1e6fb934",
    "./js/island/winterSailors.js": "26a6a4b2e4558e542953aaa8c60ae68d179ff07a3539ceadfea3d326cd5d7334",
    "./js/kothAttr.js": "25c15c14b57649f9c751ec5efb6527ef02488cc851825dac832429cd36787de2",
    "./js/musketUpgrades.js": "2928e7060286d94b5f07da386a128422d2397a1c5cf17703958399f14d0286b9",
    "./js/onfoot/bonePirate.js": "1ca736fcaa040505b3ee94b0852e2c0c9fc72ef0165099bd3ae5d1d03a146275",
    "./js/onfoot/skeletonV9.js": "6fc03e780792ef50b4cdcd6898ec3fb426cd71305fcc8f6b2eab797aa56bdfe9",
    "./js/onfoot/capsulePirate.js": "d2e48316340fcfa98290c61aa6a42c6cd4539eacbcd3fb642b2828ab82723270",
    "./js/onfoot/emotePose.js": "1e7a30291ff7cc979c0ce25de09e81c45c3999fcab9071e7b08c664ad874bceb",
    "./js/onfoot/pilly.js": "85109bcb40191ae6d075f2edd6ab88224cfa94363f1d928647321eb97ebfb14a",
    "./js/onfoot/retarget.js": "f90942637e6d3eb909430c6a7506f6da51241190c1b4eed61d049666a0949fd9",
    "./js/onfoot/scubaFins.js": "10193aa8ce82f37a51783efdc8f9ff1b0e66a89fa9dc48feb3eae9c191c5f341",
    "./js/onfoot/scubaKit.js": "d60ee42825cdd20f58933c4556d117ef7a76312c6f0a4e9e371bf3cd3fca57c7",
    "./js/onfoot/scubaMask.js": "6fd7479410c9006c9a085da5628f99d309a3dab938e69c256bb84a6aafc975a6",
    "./js/onfoot/scubaPack.js": "1c1f035fe015897f12a011c2b2302148c3cc298459d10dda67129a7cc2f8ea20",
    "./js/onfoot/scubaSuit.js": "62fb85e8c6cd2a57499a340769e169351d786a86762d16c817716c15447f1ce4",
    "./js/onfoot/v7Sword.js": "18202e3333f221ab277f23fb82f7348a34056612b3d7626cb6dc4eec6b95f22d",
    "./js/opt.js": "0fc5ec4597a4596961ae93114608eb8688ed15bdc61c644b923ffbe1086fa1b6",
    "./js/petsPanel.js": "4a22fa34015e06c2195dd84326d05c90f8e76c3c72629194890a409f9cbe882c",
    "./js/privateerHats.js": "4f89e7737a18810d265a507930c9ff25c42a16c473f319c1525c77aa7ae08459",
    "./js/privateerMixPreview.js": "986b5d3c0f1a85e6693631bd4010c142e98f5c06806a9bee97788f9a41a3b66c",
    "./js/privateerStyles.js": "32a6d48a31eaa6517c04bac76a604294bc9e01f91ed3ea97630e04eab8a6327e",
    "./js/privateerTrims.js": "b8a9e3d467e455300215307e53f6e2df1fe2ecfb0ee7d6808dcb53e7b8c66601",
    "./js/pumpfun/appSign.js": "81c58f28f703b106d5539ce4aa3525f7ffcd35bd5b65caa9afe4aff2f19ceabd",
    "./js/pumpfun/boardRefresh.js": "b5a1adcb22b4d91887dd22448896406b2eed3994f55c5f1216469396be1a9f92",
    "./js/pumpfun/boardtexture.js": "fdf74ae5c8ed02a81ee9621e6d20c572b86fa9bda76d02b89255b19850bb10c5",
    "./js/pumpfun/links.js": "b109394ced2a65dea414b1938b84936db48aa5e6a0dbb805671a2e672fb7413f",
    "./js/pumpfun/liveui.js": "bc0d65a0bc38850c41deb18793def950a2ae11d860e890b406cac2994f27c15a",
    "./js/pumpfun/logos.js": "a8fee3b4a540a879ef827903abd57882ac6a025f72c8829ba08e9676693b6776",
    "./js/pumpfun/petlook.js": "e1394ab252139ac7b983c5d2e57c89112e1ed0e03f3fa2cdf7d747ba3c3e2cf7",
    "./js/pumpfun/site.js": "2b751e7a6f9c31804e9ae5477dacf41005973e1ac6bb8d1be043ca988b501cbc",
    "./js/pumpfun/wallpanels.js": "90844eb80ae56364a2c51b8339a26a41017eecaf3e9c4d2c1c4268ef691ad339",
    "./js/safe.js": "ef1736e37b30904d0d3062f8934bab47d0098d30d4150fd65bd39f1f42158ad6",
    "./js/shipCompile.js": "f10ecee118572ba436a390485965fb298b5a01b2ead02e2fb12908ef5d9b1f83",
    "./js/social.js": "ad7f2f17bed8f5c0cf7b78e45d61e087f4aaa00aa22ce9e15b3a86c69c809e9e",
    "./js/usa250/data.js": "9aefe09f621bc314248819dce83145a4ce8f13cc5404186e48a1c320042a4552",
    "./js/usa250/feed.js": "d56d7f4267772d3067682a4c09bb8900fd7ed731104054dc714eb106ecb002de",
    "./js/usa250/ui.js": "2d3555271521768e52b4b02507944b5a669598e0ec0c1418ef22f1c8d4de77af",
    "./js/v6Legacy.js": "8646dfc850b6e2c1117237a75759127bf84c4f5dcfb30e06dd8e83eb06b49435",
    "./js/v7fFitData.js": "f9a7496b27a1d22e2163b1797cabb078d4c8b0ebfea3c781ae25104f8c52276f",
    "./js/v7mFitData.js": "8160d78b65982247e4ecd6d394a853c80b55a9b3bc880ab9e41cb8fa6068c78c",
    "./js/walletVerify.js": "389aa00d74f060e340281a8e95da33359113c0e460e453263584fbef02839724",
    "./js/retailController.js": "0058975c558125ae81eb394d6c029f6a44795b50e2e5cdb400ca5a815aa52fbe",
    "./js/retailReceipt.js": "d3d6626ef119005518aa17e8b87b62c8d968a4e8188dc30ef053888464062fa5",
    "./js/retailRegistry.js": "93c79b5b92f624d05519266636f64b503e38fe7ebadef7d70ae15efa9742118f",
    "./js/shipRackDialog.js": "b99c3689645d5567e670794213f45f5c010b45f952ddf14d6da0a7b06de4a42e",
    "./js/shipSupplyItems.js": "66c5dd289d92309e945aed135ece904c41a16c44ae0665dd62e8ef708f8d5fb6",
    "./js/inventory/foodUse.js": "6d11ae27cb9cd7b868cde762809a58a6a99b15bb0bdf39bd57766f03a9b78615",
    "./js/inventory/forgeRecipes.js": "ccb598372f9454a561ff303281cf3cdf4cbc17b9459241fbc8fb988f4d3a6b0d",
    "./js/inventory/treasureForgeRecipes.js": "a990a0e73245fba25a5069b42381647fb6c2bf81eda011bdb74e9734d70ad6fa",
    "./js/inventory/forgeController.js": "3cead583ceca275be9690ae66e29833955c8fa14268e98b158af7273a9712749",
    "./js/inventory/forgeDialog.js": "7b8f89ea6ec7ce55ce3efedbd89f7f79684a2ce8ae14fc6fe7102597efbc5fcc",
    "./js/inventory/forgePosition.js": "31e8ba25ad5faef794714f2a859a89c7682e82a2f925d79a14c10637daf9a11a",
    "./js/dock/cabinTreasure.js": "b5d89bbb144cd126e11769bca583a28cc81ebfacc6107954bd4772db2aa2bf06",
    "./js/treasureAccessories.js": "571842260e556e84be7048f419e4416b6060ebfb7f4d3897531e0b96fba3f259",
    "./js/treasureAccessoryDialog.js": "a3d4888539ab0c9d0f38aa1ce1db046fad9d17873daf84650213a50ccebecda6",
    "./js/treasureJewelryArt.js": "88fb5f798218961b93cdd3da730fceacff6b620710a4e3bbf8cd4658127b7c23",
    "./js/inventory/treasureExactRecipes.js": "a0cffa4cfb4f3e6242f3d191a88328b650f676e2bdb2c2ac2650d366db0211dc",
    "./js/xpCurve.js": "99703ab3ec9792eb035dfd68ed5b464fc14b00f2263953b0c72f9ffb2e2cfaa1",
    "./js/milestoneSkins.js": "f916c53000553a8a6d65f972c1bb6a85bc4998cc5ca6446befce226cc0f0dc29",
    "./js/dock/levelAura.js": "2b6c60294a978e6585bd411dd3073da86b1d41d12132e2171e12bac23418d552",
    "./js/island/dockLadder.js": "5aacd1ca6dc324e2ef384e2696a37c09f606ebd8c76aae7df4c4c8271b9afb92",
    "./js/gallery/lot.js": "9dafb90ece164ddd316feffb7b9736e6e3cec3b1b5f018490eae4e337fac14b6",
    "./js/gallery/sculpture.js": "63b1b64f222369ba442db204f716f5180b1cab00c5bf600a7b0c95cb6e124eb9",
    "./js/gallery/rooms.js": "117a7361a3411b1c3d7e20fae06975fc38586e5dce760851df081349ee33f076",
    "./js/gallery/exhibit.js": "05793318a27f021da7a91f15f35f6e3237df4e9aab3b3c604194564669fdde70",
    "./js/gallery/light.js": "257c57a3a70c773c2991901603708dedc5c36aee4b94a5952ad54b941623c501",
    "./js/island/casinoParcel.js": "adfc9fed4c69d2ee3ab93bffdb64bc13d09b7bc2a6fc5b09dd24a2aa355e4289"
  }
};
// END GENERATED RELEASE INTEGRITY
async function digestBytes(bytes) {
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');
}
async function hashResponse(response) {
  if(!response?.ok)return null;
  return digestBytes(await response.clone().arrayBuffer());
}
async function verifyReleaseIntegrity(cache,tag) {
  if(RELEASE_INTEGRITY.version!==tag)throw new Error('shell integrity version mismatch');
  if(!crypto?.subtle)throw new Error('shell integrity unavailable');
  for(const [path,want] of Object.entries(RELEASE_INTEGRITY.files)){
    const response=await cache.match(inScope(path));
    if(!response?.ok)throw new Error('shell integrity missing '+path);
    if(await hashResponse(response)!==want)throw new Error('shell integrity mismatch '+path);
  }
}
// Every shell entry except the root alias has a content pin. A retry can
// resume verified bytes left by an interrupted install; an older release
// contributes only files with exactly the new digest, never stale JS.
async function installShell(cache,oldCaches, concurrency) {
  const pins=RELEASE_INTEGRITY.files;
  const paths=SHELL.filter(path=>path!=='./');
  const missing=[];
  await pool(paths,concurrency,async path=>{
    const want=pins[path];
    if(want){
      for(const old of [cache,...oldCaches.slice(0,1)]){
        try{
          const hit=await old.match(inScope(path));
          if(hit?.ok&&await hashResponse(hit)===want){
            if(old!==cache)await cache.put(inScope(path),hit);
            return;
          }
        }catch{}
      }
    }
    missing.push(path);
  });
  // Small JSON packs have stable path buckets and carry only code text.
  // A wrong or incomplete static deployment cannot activate: each member
  // must match the current pin and the completed cache is reverified.
  const groups=new Map(),direct=[];
  for(const path of missing){
    if(!pins[path]||!/\.(?:js|css)$/.test(path)){direct.push(path);continue;}
    const hash=await digestBytes(new TextEncoder().encode(path));
    const bucket=parseInt(hash.slice(0,2),16)%16;
    if(!groups.has(bucket))groups.set(bucket,[]);
    groups.get(bucket).push(path);
  }
  await pool([...groups.entries()],Math.min(concurrency,2),async ([bucket,group])=>{
    let entries;
    try{
      const file='./release-packs/shell-'+String(bucket).padStart(2,'0')+'.json';
      const response=await fetch(inScope(file),{cache:'no-cache',priority:'low'});
      if(response.ok)entries=await response.json();
    }catch{}
    for(const path of group){
      try{
        const text=entries?.[path];
        if(typeof text!=='string')throw new Error('missing pack member');
        const bytes=new TextEncoder().encode(text);
        if(await digestBytes(bytes)!==pins[path])throw new Error('stale pack member');
        const type=path.endsWith('.css')?'text/css; charset=utf-8':'text/javascript; charset=utf-8';
        await cache.put(inScope(path),new Response(bytes,{headers:{'Content-Type':type}}));
      }catch{direct.push(path);}
    }
  });
  let shellFail=null;
  await pool(direct,concurrency,async path=>{
    try{
      const response=await fetch(inScope(path),{cache:'no-cache',priority:'low'});
      if(!response.ok)throw new Error('fetch failed');
      await cache.put(inScope(path),response);
    }catch{shellFail=path;}
  });
  if(shellFail)throw new Error('shell '+shellFail);
  const index=await cache.match(inScope('./index.html'));
  if(!index?.ok)throw new Error('shell index missing');
  await cache.put(inScope('./'),index);
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c=await caches.open(VERSION);
    const POOL=isPhone()?2:3;
    const oldCaches=await Promise.all(olderNames(await caches.keys()).map(k=>caches.open(k)));
    await installShell(c,oldCaches,POOL);
    const [index,build]=await Promise.all(['./index.html','./js/buildVersion.js'].map(async path=>(await c.match(inScope(path)))?.text()));
    const tag='v'+Math.floor(releaseNumber(VERSION));
    if(!index?.includes('<meta name="pfp-build" content="'+tag+'">')||
       !build?.includes("export const BUILD_VERSION = '"+tag+"';"))throw new Error('shell build mismatch');
    await verifyReleaseIntegrity(c,tag);
    const shellPaths=new Set(SHELL);
    await pool(VENDOR_FILES,POOL,async u=>{
      if(shellPaths.has(u))return;
      if(/^\.\/vendor\/three-[\d.]+\//.test(u)){
        for(const oc of oldCaches){const hit=await oc.match(u);if(hit){await c.put(u,hit);return;}}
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
  const type=e.data?.type,src=e.source;
  if(!e.ports?.[0]||!src?.id||src.type!=='window'||!src.url?.startsWith(self.registration.scope))return;
  if(type==='PFP_RELEASE_STATUS'){
    e.ports[0].postMessage({type:'PFP_RELEASE_STATUS_RESULT',version:VERSION.slice(4)});return;
  }
  if(type==='PFP_RELEASE_READY'&&new URL(src.url).pathname===scopePath+'update.html'){
    e.waitUntil((async()=>{
      const version=VERSION.slice(4);let ok=false;
      try{
        const c=await releaseCache(),[index,build]=await Promise.all(['./index.html','./js/buildVersion.js'].map(async p=>(await c.match(inScope(p)))?.text()));
        ok=!!(index?.includes('<meta name="pfp-build" content="'+version+'">')&&build?.includes("export const BUILD_VERSION = '"+version+"';"));
      }catch{}
      try{e.ports[0].postMessage({type:'PFP_RELEASE_READY_RESULT',version,ok});}catch{}
    })());return;
  }
  const recovery=type==='PFP_RECOVERY_UPDATE'&&new URL(src.url).pathname===scopePath+'update.html';
  if(type!=='PFP_RELEASE_UPDATE'&&!recovery)return;
  const port=e.ports[0],reply=(ok,reason)=>{try{port.postMessage({type:'PFP_RELEASE_UPDATE_RESULT',ok,reason});}catch{}};
  e.waitUntil((async()=>{
    if(explicitUpdatePending){reply(false,'busy');return;}
    const d=e.data,src=e.source,deadline=Number(d.deadline),now=Date.now();
    if(!src?.id||src.type!=='window'||!Number.isFinite(deadline)||deadline<=now||deadline>now+10000||
      (!recovery&&(!/^v\d+$/.test(d.current)||releaseNumber('pfp-'+d.current)>=releaseNumber(VERSION)))||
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
  if (/\/assets\/passage\/flyover-(?:hd|wide|portrait|lite)-v(?:1418|1424|1427)\.mp4$/.test(url.pathname)) return;
  if (/\/assets\/passage\/(?:sails|harbor|montage(?:-(?:sharp|hd))?)-(?:compact|wide|portrait)\.(?:mp4|webm)$/.test(url.pathname)) return;
  if (/\/assets\/first-voyage\/(?:borrowed-seal|bell-on-the-chart|two-knocks|empty-watch|seventh-bowl|reel-0[0-4]|fight-night\/(?:reel-0[0-4]|three-green-coats))\.mp4$/.test(url.pathname)) return; // Optional cinematic: browser owns range requests.
  const gameDocument = url.pathname === scopePath || url.pathname === scopePath+'index.html';
  const gameNavigation = req.mode === 'navigate' && gameDocument;
  const dictionary = languageUrls.has(url.origin+url.pathname);
  const appCode = url.pathname.startsWith(scopePath+'js/') || url.pathname.startsWith(scopePath+'css/');
  const bypass = new URLSearchParams(url.search).get('nocache') === '1';
  if (!bypass && (gameDocument || (appCode && !dictionary && req.mode !== 'navigate' && !req.headers.has('range')))) {
    // Index and every first-party JS/CSS resource are installed as a unit.
    // Never poison the old release with a new HTML response or missing lazy
    // code; storage eviction fails closed rather than silently mixing builds.
    const target=url.searchParams.get('pfpRelease');
    const launch=gameNavigation&&/^v\d+$/.test(target||'')&&url.searchParams.has('pfpLaunch');
    if(launch&&releaseNumber('pfp-'+target)>releaseNumber(VERSION)){
      e.respondWith(Response.redirect(inScope('./update.html?nocache=1'),302));return;
    }
    e.respondWith(releaseCache().then(c=>gameDocument ? c.match(inScope('./index.html')) :
      c.match(req, { ignoreSearch:true })).then(hit=>{
        if(!hit)return Response.error();
        if(!launch)return hit;
        // Prevent WebKit from storing the relaunch document as normal HTTP
        // cache or reusing the old title at the unversioned root navigation.
        const headers=new Headers(hit.headers);headers.set('Cache-Control','no-store');
        for(const name of ['content-length','content-encoding','etag'])headers.delete(name);
        return new Response(hit.body,{status:hit.status,headers});
      },()=>Response.error()));
    return;
  }
  if (bypass) {
    // Diagnostic bypass is explicit and cannot write into a pinned app cache.
    e.respondWith(fetch(req,{cache:'no-store'}).catch(()=>url.pathname===scopePath+'sw.js'||url.pathname===scopePath+'update.html'?Response.error():offlineResponse(req)));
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
