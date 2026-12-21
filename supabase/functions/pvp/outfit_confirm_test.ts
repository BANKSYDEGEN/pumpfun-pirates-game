import { assert, assertEquals, assertMatch } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { cleanGear, cleanProfile, fitEquipped, GEAR_SLOTS, shopCatalogView } from "./lib.ts";
import {
  adoptCollection,
  collectionEligible,
  collectionFromCatalog,
  confirmedCollection,
  confirmedRod,
  confirmedScuba,
  sanitizeCollectionGear,
  serverCollectionGear,
} from "../../../js/collectionAuthority.js";

function simulateShopView({
  owner,
  owned = new Set<string>(),
  gear,
  extra = {},
}: {
  owner: boolean;
  owned?: Set<string>;
  gear?: unknown;
  extra?: Record<string, unknown>;
}) {
  const ownedLists = owner
    ? {
      skins: ["classic"],
      gear: Object.entries(GEAR_SLOTS).flatMap(([s, ids]) => ids.map((i) => s + ":" + i)),
    }
    : {
      skins: ["classic"],
      gear: [...owned].filter((i) => i.startsWith("gear:")).map((i) => i.slice(5)),
    };
  const resolvedGear = gear ?? (extra as any).equipped?.gear ?? null;
  const equippedExtra =
    (extra as any).equipped === undefined && resolvedGear ? { equipped: { gear: cleanGear(resolvedGear) } } : {};
  return {
    ok: true,
    owner,
    gold: 0,
    rev: 0,
    owned: ownedLists,
    catalog: shopCatalogView(),
    ...equippedExtra,
    ...extra,
  };
}

function simulateTakeShop(j: any, ownerGear: Record<string, unknown> | null = null) {
  const gr = j.owned?.gear || j.profile?.gearOwned || [];
  const serverCatalog = "catalog" in j ? j.catalog : null;
  const serverOwner = j.owner === true;
  const echo = serverCollectionGear(j);
  let serverGear: Record<string, unknown> | null = null;
  if (echo) serverGear = cleanGear(echo);
  else if (serverOwner && ownerGear) serverGear = cleanGear(ownerGear);
  const col = collectionFromCatalog(serverCatalog, serverGear, gr, serverOwner);
  return adoptCollection(col, gr, serverOwner);
}

Deno.test("owner shop_state without b.profile omits equipped so live collectionAuthority confirms owner outfits, scuba, and fishing pole", () => {
  const ownerEquipped = cleanGear({
    outfit: "privateer_admiral",
    hat: "privateer_bicorne",
    trim: "privateer_belt",
    scuba: "scuba_kit",
    rod: "fishing_pole",
    crewoutfit: "privateer_jade",
    crewhat: "privateer_skull",
    crewtrim: "privateer_sash",
  });

  const fixedReply = simulateShopView({ owner: true, gear: undefined });
  assertEquals(serverCollectionGear(fixedReply), null);

  const adopted = simulateTakeShop(fixedReply, ownerEquipped);
  assert(adopted, "owner collection must adopt cleanly");
  const c = confirmedCollection() as { equipped: Record<string, string> } | null;
  assert(c);
  assertEquals(c.equipped.outfit, "privateer_admiral");
  assertEquals(c.equipped.hat, "privateer_bicorne");
  assertEquals(c.equipped.trim, "privateer_belt");
  assertEquals(c.equipped.scuba, "scuba_kit");
  assertEquals(c.equipped.rod, "fishing_pole");
  assertEquals(c.equipped.crewoutfit, "privateer_jade");
  assertEquals(c.equipped.crewhat, "privateer_skull");
  assertEquals(c.equipped.crewtrim, "privateer_sash");
  assertEquals(confirmedScuba(), true);
  assertEquals(confirmedRod(), true);
  assertEquals(sanitizeCollectionGear(ownerEquipped), ownerEquipped);
});

Deno.test("regression guard: synthesizing default gear in owner shop_state wipes owner outfits", () => {
  const ownerEquipped = cleanGear({
    outfit: "privateer_admiral",
    scuba: "scuba_kit",
    rod: "fishing_pole",
  });

  const brokenReply = simulateShopView({ owner: true, gear: cleanProfile(undefined).gear });
  assert(serverCollectionGear(brokenReply));

  simulateTakeShop(brokenReply, ownerEquipped);
  const c = confirmedCollection() as { equipped: Record<string, string> } | null;
  assert(c);
  assertEquals(c.equipped.outfit, "shirtless");
  assertEquals(c.equipped.scuba, "none");
  assertEquals(c.equipped.rod, "none");
  assertEquals(confirmedScuba(), false);
  assertEquals(confirmedRod(), false);
});

Deno.test("owner fitEquipped preserves all Privateers, Scuba, Fishing Pole, and crew collection gear", () => {
  const p = cleanProfile({
    gear: {
      outfit: "privateer_admiral",
      hat: "privateer_bicorne",
      trim: "privateer_belt",
      scuba: "scuba_kit",
      rod: "fishing_pole",
      crewoutfit: "privateer_jade",
      crewhat: "privateer_skull",
      crewtrim: "privateer_sash",
    },
  });
  fitEquipped(p, new Set(), true);
  assertEquals(p.gear?.outfit, "privateer_admiral");
  assertEquals(p.gear?.hat, "privateer_bicorne");
  assertEquals(p.gear?.trim, "privateer_belt");
  assertEquals(p.gear?.scuba, "scuba_kit");
  assertEquals(p.gear?.rod, "fishing_pole");
  assertEquals(p.gear?.crewoutfit, "privateer_jade");
  assertEquals(p.gear?.crewhat, "privateer_skull");
  assertEquals(p.gear?.crewtrim, "privateer_sash");
});

Deno.test("non-owner fitEquipped + live collectionAuthority confirms owned Privateers/Scuba/Rod and strips unowned", () => {
  const owned = new Set([
    "gear:outfit:privateer_jade",
    "gear:trim:privateer_sash",
    "gear:scuba:scuba_kit",
    "gear:rod:fishing_pole",
  ]);
  const p = cleanProfile({
    gear: {
      outfit: "privateer_jade",
      hat: "privateer_bicorne", // unowned
      trim: "privateer_sash",
      scuba: "scuba_kit",
      rod: "fishing_pole",
      crewoutfit: "privateer_jade",
      crewtrim: "privateer_sash",
    },
  });
  fitEquipped(p, owned, false);
  assertEquals(p.gear?.outfit, "privateer_jade");
  assertEquals(p.gear?.hat, "none");
  assertEquals(p.gear?.trim, "privateer_sash");
  assertEquals(p.gear?.scuba, "scuba_kit");
  assertEquals(p.gear?.rod, "fishing_pole");
  assertEquals(p.gear?.crewoutfit, "privateer_jade");
  assertEquals(p.gear?.crewtrim, "privateer_sash");

  const reply = simulateShopView({ owner: false, owned, gear: p.gear });
  const adopted = simulateTakeShop(reply, null) as any;
  assert(adopted);
  assertEquals(adopted.collection.equipped.outfit, "privateer_jade");
  assertEquals(adopted.collection.equipped.hat, "none");
  assertEquals(adopted.collection.equipped.trim, "privateer_sash");
  assertEquals(adopted.collection.equipped.scuba, "scuba_kit");
  assertEquals(adopted.collection.equipped.rod, "fishing_pole");
  assertEquals(adopted.collection.equipped.crewoutfit, "privateer_jade");
  assertEquals(adopted.collection.equipped.crewtrim, "privateer_sash");
  assertEquals(confirmedScuba(), true);
  assertEquals(confirmedRod(), true);
  assertEquals(collectionEligible(adopted, "outfit", "privateer_jade"), true);
  assertEquals(collectionEligible(adopted, "hat", "privateer_bicorne"), false);
});

Deno.test("index.ts shop_state omits owner equipped when b.profile is absent and save/load respect owner", async () => {
  const src = await Deno.readTextFile(new URL("./index.ts", import.meta.url));
  assertMatch(
    src,
    /case "shop_state":[\s\S]*?if \(who\.owner\) \{[\s\S]*?b\.profile && typeof b\.profile === "object" \? cleanProfile\(b\.profile\)\.gear : undefined/,
  );
  assertMatch(
    src,
    /case "save":[\s\S]*?const whoS = await whoAmI\(b\), isOwnerS = whoS\?\.owner === true;[\s\S]*?fitEquipped\(next, ownW, isOwnerS\)/,
  );
  assertMatch(
    src,
    /case "load":[\s\S]*?const whoL = await whoAmI\(b\), isOwnerL = whoL\?\.owner === true;[\s\S]*?boostsFor\(lp\.gear, ownedOfProfile\(lp\), isOwnerL\)/,
  );
});
