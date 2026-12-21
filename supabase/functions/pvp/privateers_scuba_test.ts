// Real runtime Deno tests directly importing supabase/functions/pvp/lib.ts and scuba.ts.
import { assertEquals, assert } from "jsr:@std/assert@1";
import {
  SHOP_ITEMS,
  GEAR_SLOTS,
  CREW_BASE,
  cleanGear,
  cleanProfile,
  fitEquipped,
  boostsFor,
  shopCatalogView,
  SCUBA_CONFIG,
  PRIVATEERS_SKUS,
  SCUBA_SKUS,
} from "./lib.ts";
import { hasScubaEntitlement, stepScubaState } from "./scuba.ts";

Deno.test("SHOP_ITEMS has all 12 additive SKUs with valid prices and zero boosts", () => {
  assertEquals(PRIVATEERS_SKUS.length, 11);
  assertEquals(SCUBA_SKUS.length, 1);
  for (const sku of [...PRIVATEERS_SKUS, ...SCUBA_SKUS]) {
    assert(SHOP_ITEMS[sku], `missing ${sku}`);
    assert(SHOP_ITEMS[sku].price > 0, `price > 0 for ${sku}`);
    assertEquals(SHOP_ITEMS[sku].goal, undefined);
  }
  const b = boostsFor(
    { outfit: "privateer_admiral", hat: "privateer_bicorne", trim: "privateer_belt", scuba: "scuba_kit", crewoutfit: "privateer_jade", crewhat: "privateer_skull", crewtrim: "privateer_sash" },
    new Set([...PRIVATEERS_SKUS, ...SCUBA_SKUS]),
    false,
  );
  assertEquals(b.combat, 0);
  assertEquals(b.sell, 0);
  assertEquals(b.goldFind, 0);
  assertEquals(b.speed, 0);
});

Deno.test("Existing saves without trim/crewtrim/scuba default to none without altering existing gear", () => {
  const g = cleanGear({ outfit: "coat", hat: "tricorn", hatColor: 4, pants: "classic_pants", boots: "boots_classic", cape: "cape_royal" });
  assertEquals(g.outfit, "coat");
  assertEquals(g.hat, "tricorn");
  assertEquals(g.hatColor, 4);
  assertEquals(g.pants, "classic_pants");
  assertEquals(g.boots, "boots_classic");
  assertEquals(g.cape, "cape_royal");
  assertEquals(g.trim, "none");
  assertEquals(g.crewtrim, "none");
  assertEquals(g.scuba, "none");
});

Deno.test("fitEquipped: independent ownership, free crew sharing via CREW_BASE, fail-closed unowned & wrong-slot rejection", () => {
  assertEquals(CREW_BASE.crewtrim, "trim");

  // Player owns ONLY privateer_admiral coat and privateer_belt trim
  const owned = new Set(["gear:outfit:privateer_admiral", "gear:trim:privateer_belt"]);
  const p = cleanProfile({
    gold: 500,
    gear: {
      outfit: "privateer_admiral",
      hat: "privateer_bicorne",       // unowned -> must reset to none
      trim: "privateer_belt",         // owned -> keep
      scuba: "scuba_kit",             // unowned -> must reset to none
      crewoutfit: "privateer_admiral",// shared free via outfit -> keep
      crewhat: "privateer_bicorne",   // unowned -> reset to bandana
      crewtrim: "privateer_belt",     // shared free via trim -> keep
    },
  });
  fitEquipped(p, owned, false);
  assertEquals(p.gear?.outfit, "privateer_admiral");
  assertEquals(p.gear?.hat, "none");
  assertEquals(p.gear?.trim, "privateer_belt");
  assertEquals(p.gear?.scuba, "none");
  assertEquals(p.gear?.crewoutfit, "privateer_admiral");
  assertEquals(p.gear?.crewhat, "bandana");
  assertEquals(p.gear?.crewtrim, "privateer_belt");

  // Wrong-slot / malformed injection fails closed
  const bad = cleanProfile({
    gear: {
      hat: "privateer_belt",
      outfit: "scuba_kit",
      trim: "privateer_admiral",
      scuba: "privateer_sash",
      crewtrim: "scuba_kit",
    },
  });
  fitEquipped(bad, new Set([...PRIVATEERS_SKUS, ...SCUBA_SKUS]), false);
  assertEquals(bad.gear?.hat, "none");
  assertEquals(bad.gear?.outfit, "shirtless");
  assertEquals(bad.gear?.trim, "none");
  assertEquals(bad.gear?.scuba, "none");
  assertEquals(bad.gear?.crewtrim, "none");

  // Scuba kit equipped independently does NOT overwrite clothes
  const diver = cleanProfile({
    gear: { outfit: "privateer_pearl", hat: "privateer_cavalier", trim: "privateer_chain", scuba: "scuba_kit" },
  });
  const diverOwned = new Set(["gear:outfit:privateer_pearl", "gear:hat:privateer_cavalier", "gear:trim:privateer_chain", "gear:scuba:scuba_kit"]);
  fitEquipped(diver, diverOwned, false);
  assertEquals(diver.gear?.outfit, "privateer_pearl");
  assertEquals(diver.gear?.hat, "privateer_cavalier");
  assertEquals(diver.gear?.trim, "privateer_chain");
  assertEquals(diver.gear?.scuba, "scuba_kit");
  assertEquals(hasScubaEntitlement(diver.gear, diverOwned, false), true);
});

Deno.test("shopCatalogView publishes versioned active SKUs, validated prices, new slots, and SCUBA_CONFIG", () => {
  const cat = shopCatalogView();
  assertEquals(cat.version, 2);
  assertEquals(cat.collections.privateers, true);
  assertEquals(cat.collections.scuba, true);
  assertEquals(cat.scuba, SCUBA_CONFIG);
  for (const sku of [...PRIVATEERS_SKUS, ...SCUBA_SKUS]) {
    assertEquals(cat.items[sku]?.price, SHOP_ITEMS[sku].price);
  }
  assertEquals(cat.items["gear:parrot:parrot_red"], undefined); // retired parrot excluded
  assertEquals(cat.slots.trim, GEAR_SLOTS.trim);
  assertEquals(cat.slots.crewtrim, GEAR_SLOTS.crewtrim);
  assertEquals(cat.slots.scuba, GEAR_SLOTS.scuba);
});

Deno.test("stepScubaState 120s kit + genuine surface reset works identically in Deno runtime", () => {
  let r = stepScubaState(null, { submerged: true, entitled: true, mode: "free_swim" }, 1000);
  assertEquals(r.state.airLeft, 120);
  r = stepScubaState(r.state, { submerged: true, entitled: true, mode: "free_swim" }, 21_000);
  assertEquals(r.state.airLeft, 100);
  r = stepScubaState(r.state, { submerged: false, entitled: true, mode: "surface" }, 22_000);
  r = stepScubaState(r.state, { submerged: false, entitled: true, mode: "surface" }, 23_000);
  assertEquals(r.refilled, true);
  assertEquals(r.state.airLeft, 120);
});
