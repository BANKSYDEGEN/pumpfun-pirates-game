// [gilly-portable-fishing] Server-authoritative portable fishing validation & capability descriptor.
// Enforces Fishing Pole (gear:rod:fishing_pole, 1,500 Booty) ownership+equip, water-zone geometry,
// stationary platform / non-submerged / non-swimming / range / line-of-sight rules, and ticket context binding.

export const FISHING_POLE_SKU = "gear:rod:fishing_pole" as const;
export const FISHING_POLE_PRICE = 1500;
export const FISHING_MODES = ["dock", "pole"] as const;
export type FishingMode = (typeof FISHING_MODES)[number];

export const PORTABLE_WATER_ZONES = [
  "ocean",
  "shoreline",
  "lagoon",
  "lake",
  "river",
  "cove",
  "ship_deck",
  "canoe",
] as const;
export type PortableWaterZone = (typeof PORTABLE_WATER_ZONES)[number];

export const PORTABLE_PLATFORMS = ["shore", "dock", "ship_deck", "canoe"] as const;
export type PortablePlatform = (typeof PORTABLE_PLATFORMS)[number];

export const PORTABLE_FISHING_CONFIG = {
  version: 1,
  sku: FISHING_POLE_SKU,
  slot: "rod",
  price: FISHING_POLE_PRICE,
  modes: FISHING_MODES,
  allowedZones: PORTABLE_WATER_ZONES,
  allowedPlatforms: PORTABLE_PLATFORMS,
  maxCastRangeM: 18,
  minCastRangeM: 1.5,
  maxPlatformSpeedMps: 0.35,
  maxElevationAboveWaterM: 14,
  minElevationAboveWaterM: -0.35,
  ticketMinMs: 1200,
  ticketTtlMs: 30000,
  requiresOwnedAndEquipped: true,
  dockBorrowedRodUnchanged: false,
} as const;

export function parseFishingMode(raw: unknown): FishingMode | null {
  if (raw === undefined || raw === null || raw === "") return "dock";
  if (raw === "dock" || raw === "pole") return raw;
  return null;
}

export function hasFishingPoleEntitlement(
  gear: Record<string, unknown> | null | undefined,
  owned: Set<string>,
  owner: boolean,
): boolean {
  if (gear?.rod !== "fishing_pole") return false;
  return owner || owned.has(FISHING_POLE_SKU);
}

// --- Authoritative Island Water Geometry (mirrors js/island/foot.js + js/island/summit.js) ---
const ISLAND_COAST: readonly [number, number][] = [
  [95, 60], [150, 40], [215, 35], [270, 45], [330, 60], [385, 85], [420, 110], [430, 150],
  [440, 200], [432, 250], [418, 290], [395, 330], [370, 365], [345, 400], [330, 430], [318, 470],
  [300, 500], [280, 520], [262, 525], [250, 505], [236, 470], [220, 430], [200, 395], [180, 365],
  [160, 340], [150, 320], [130, 300], [110, 285], [85, 270], [60, 255], [48, 230], [45, 200],
  [50, 170], [62, 140], [70, 110], [80, 85],
].map(([x, y]) => [(x - 240) * 2.6, (y - 280) * 2.6] as [number, number]);

const ISLAND_COVES: readonly [number, number, number][] = [
  [262, 300, 50],
  [-420, -470, 54],
  [470, 120, 44],
  [-240, 170, 40],
];

const LAGOON = { x: -205, z: -130, r: 64, y: 20 };
const SUMMIT_LAKE = { x: -212, z: -244, rx: 24, rz: 22, y: 67.2 };
const RIVER_PTS: readonly [number, number][] = [
  [-205, -130], [-120, -96], [-30, -86], [20, -82], [100, -60],
  [200, -48], [320, -70], [430, -62], [520, -60],
];

function segDist(px: number, pz: number, ax: number, az: number, bx: number, bz: number): [number, number] {
  const dx = bx - ax, dz = bz - az;
  const len2 = dx * dx + dz * dz;
  const t = len2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2)) : 0;
  return [Math.hypot(px - ax - dx * t, pz - az - dz * t), t];
}

function polySignedDist(x: number, z: number, poly: readonly [number, number][]): number {
  let d = 1e9;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[j], [bx, bz] = poly[i];
    d = Math.min(d, segDist(x, z, ax, az, bx, bz)[0]);
    if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside ? -d : d;
}

function riverInfo(x: number, z: number): { dist: number; expectedY: number } {
  let bestDist = Infinity;
  let bestS = 0;
  let totalLen = 0;
  const segLens: number[] = [];
  for (let i = 1; i < RIVER_PTS.length; i++) {
    const l = Math.hypot(RIVER_PTS[i][0] - RIVER_PTS[i - 1][0], RIVER_PTS[i][1] - RIVER_PTS[i - 1][1]);
    segLens.push(l);
    totalLen += l;
  }
  let sAcc = 0;
  for (let i = 1; i < RIVER_PTS.length; i++) {
    const [ax, az] = RIVER_PTS[i - 1], [bx, bz] = RIVER_PTS[i];
    const [d, t] = segDist(x, z, ax, az, bx, bz);
    if (d < bestDist) {
      bestDist = d;
      bestS = sAcc + t * segLens[i - 1];
    }
    sAcc += segLens[i - 1];
  }
  const u = totalLen > 0 ? bestS / totalLen : 0;
  const expectedY = LAGOON.y * (1 - u) - 1.2 * u;
  return { dist: bestDist, expectedY };
}

export function isInLagoon(x: number, z: number, waterY: number): boolean {
  return Math.hypot(x - LAGOON.x, z - LAGOON.z) <= LAGOON.r && Math.abs(waterY - LAGOON.y) <= 3.0;
}

export function isInSummitLake(x: number, z: number, waterY: number): boolean {
  const dx = (x - SUMMIT_LAKE.x) / SUMMIT_LAKE.rx;
  const dz = (z - SUMMIT_LAKE.z) / SUMMIT_LAKE.rz;
  return dx * dx + dz * dz <= 1.15 && Math.abs(waterY - SUMMIT_LAKE.y) <= 4.0;
}

export function isInRiver(x: number, z: number, waterY: number): boolean {
  const r = riverInfo(x, z);
  return r.dist <= 20 && Math.abs(waterY - r.expectedY) <= 5.5 && waterY >= -2.5 && waterY <= 23.0;
}

export function isInSwimCove(x: number, z: number, waterY: number): boolean {
  return x >= -680 && x <= -540 && z >= -180 && z <= 0 && waterY >= -2.5 && waterY <= 4.0;
}

export function isInCoastBay(x: number, z: number): boolean {
  return ISLAND_COVES.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) <= r);
}

export function isIslandDryInterior(x: number, z: number, waterY: number): boolean {
  if (isInLagoon(x, z, waterY) || isInSummitLake(x, z, waterY) || isInRiver(x, z, waterY) || isInSwimCove(x, z, waterY)) {
    return false;
  }
  if (isInCoastBay(x, z)) return false;
  const sd = polySignedDist(x, z, ISLAND_COAST);
  // Coastline has +-14m sinusoidal variation; anything >18m inside without a water basin is inland dry land.
  return sd < -18;
}

export type Vec3 = { x: number; y: number; z: number };

export type PortableCastInput = {
  zone: unknown;
  platform: unknown;
  caster: unknown;
  target: unknown;
  waterY: unknown;
  speedMps?: unknown;
  moving?: unknown;
  submerged?: unknown;
  swimming?: unknown;
  obstructed?: unknown;
  losBlocked?: unknown;
  sessionId?: unknown;
};

export type ValidatedCast = {
  zone: PortableWaterZone;
  platform: PortablePlatform;
  caster: Vec3;
  target: Vec3;
  waterY: number;
  distanceM: number;
  sessionId: string | null;
};

export type CastValidationResult =
  | { ok: true; cast: ValidatedCast }
  | { ok: false; code: string; why: string };

const WORLD_BOUND = 4000;
const SESSION_RE = /^[A-Za-z0-9_-]{4,64}$/;

function parseVec3(raw: unknown): Vec3 | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const x = Number(o.x), y = Number(o.y), z = Number(o.z);
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return null;
  if (Math.abs(x) > WORLD_BOUND || Math.abs(z) > WORLD_BOUND || y < -30 || y > 300) return null;
  return { x, y, z };
}

export function cleanSessionId(raw: unknown): string | null {
  if (raw === undefined || raw === null || raw === "") return null;
  if (typeof raw !== "string" || !SESSION_RE.test(raw)) return null;
  return raw;
}

export function validatePortableCast(
  raw: unknown,
  scubaState?: { submerged?: boolean } | null,
): CastValidationResult {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ok: false, code: "missing_cast", why: "missing cast context" };
  }
  const c = raw as PortableCastInput;

  // 1. Server-authoritative scuba submersion cross-check + client submersion flag
  if (scubaState?.submerged === true || c.submerged === true) {
    return { ok: false, code: "submerged", why: "cannot fish underwater" };
  }

  // 2. Swimming check
  if (c.swimming === true || c.platform === "swimming" || c.platform === "water") {
    return { ok: false, code: "swimming", why: "cannot fish while swimming" };
  }

  // 3. Zone & platform allowlists
  if (typeof c.zone !== "string" || !(PORTABLE_WATER_ZONES as readonly string[]).includes(c.zone)) {
    return { ok: false, code: "bad_zone", why: "invalid water zone" };
  }
  if (typeof c.platform !== "string" || !(PORTABLE_PLATFORMS as readonly string[]).includes(c.platform)) {
    return { ok: false, code: "bad_platform", why: "invalid fishing platform" };
  }
  const zone = c.zone as PortableWaterZone;
  const platform = c.platform as PortablePlatform;

  // 4. Coordinates & water surface
  const caster = parseVec3(c.caster);
  const target = parseVec3(c.target);
  const waterY = Number(c.waterY);
  if (!caster || !target || !Number.isFinite(waterY) || waterY < -5 || waterY > 120) {
    return { ok: false, code: "bad_coords", why: "invalid cast coordinates" };
  }

  // 5. Stationary check (reject moving ship / canoe / vehicle / running)
  const speedMps = c.speedMps === undefined || c.speedMps === null ? 0 : Number(c.speedMps);
  if (c.moving === true || !Number.isFinite(speedMps) || speedMps < 0 || speedMps > PORTABLE_FISHING_CONFIG.maxPlatformSpeedMps) {
    return { ok: false, code: "moving_platform", why: "must be stationary to fish" };
  }

  // 6. Line-of-sight / rock obstruction check
  if (c.obstructed === true || c.losBlocked === true) {
    return { ok: false, code: "obstructed", why: "cast line is obstructed" };
  }

  // 7. Elevation / submersion geometry check
  const relCasterY = caster.y - waterY;
  if (relCasterY < PORTABLE_FISHING_CONFIG.minElevationAboveWaterM) {
    return { ok: false, code: "submerged", why: "cannot fish underwater" };
  }
  if (relCasterY > PORTABLE_FISHING_CONFIG.maxElevationAboveWaterM) {
    return { ok: false, code: "too_high", why: "too high above water" };
  }
  if (Math.abs(target.y - waterY) > 1.5) {
    return { ok: false, code: "not_water_surface", why: "cast must land on water" };
  }

  // 8. Cast distance check
  const dist = Math.hypot(target.x - caster.x, target.z - caster.z);
  if (dist < PORTABLE_FISHING_CONFIG.minCastRangeM || dist > PORTABLE_FISHING_CONFIG.maxCastRangeM) {
    return { ok: false, code: "out_of_range", why: "cast out of range" };
  }

  // 9. Server-side water-zone geometry check (never trust arbitrary dry-land coordinates)
  if (isIslandDryInterior(target.x, target.z, waterY)) {
    return { ok: false, code: "dry_land", why: "must cast into water" };
  }

  if (zone === "lagoon") {
    if (!isInLagoon(target.x, target.z, waterY)) {
      return { ok: false, code: "zone_mismatch", why: "cast target is outside lagoon water" };
    }
  } else if (zone === "lake") {
    if (!isInLagoon(target.x, target.z, waterY) && !isInSummitLake(target.x, target.z, waterY)) {
      return { ok: false, code: "zone_mismatch", why: "cast target is outside lake water" };
    }
  } else if (zone === "river") {
    if (!isInRiver(target.x, target.z, waterY)) {
      return { ok: false, code: "zone_mismatch", why: "cast target is outside river water" };
    }
  } else if (zone === "cove") {
    if (!isInSwimCove(target.x, target.z, waterY) && !(isInCoastBay(target.x, target.z) && Math.abs(waterY) <= 2.5)) {
      return { ok: false, code: "zone_mismatch", why: "cast target is outside cove water" };
    }
  } else if (zone === "ocean" || zone === "shoreline") {
    if (Math.abs(waterY) > 2.5) {
      return { ok: false, code: "zone_mismatch", why: "ocean cast must be at sea level" };
    }
  } else if (zone === "ship_deck" || zone === "canoe") {
    if (platform !== zone) {
      return { ok: false, code: "platform_mismatch", why: "platform must match vessel zone" };
    }
    if (isIslandDryInterior(caster.x, caster.z, waterY)) {
      return { ok: false, code: "dry_land", why: "vessel must be on water" };
    }
    const onValidWater =
      Math.abs(waterY) <= 2.5 ||
      isInLagoon(target.x, target.z, waterY) ||
      isInRiver(target.x, target.z, waterY) ||
      isInSwimCove(target.x, target.z, waterY);
    if (!onValidWater) {
      return { ok: false, code: "zone_mismatch", why: "vessel must be on valid water" };
    }
  }

  // Optional session continuity token validation
  let sessionId: string | null = null;
  if (c.sessionId !== undefined && c.sessionId !== null && c.sessionId !== "") {
    sessionId = cleanSessionId(c.sessionId);
    if (!sessionId) return { ok: false, code: "bad_session", why: "invalid cast session" };
  }

  return {
    ok: true,
    cast: {
      zone,
      platform,
      caster,
      target,
      waterY,
      distanceM: Math.round(dist * 100) / 100,
      sessionId,
    },
  };
}
