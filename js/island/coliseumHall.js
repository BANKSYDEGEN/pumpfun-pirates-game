// Hill Street gate. Local x runs into the arena, z across the walk and y above the bowl floor.
// The gallery is built in place so every threshold can follow the street's changing crossfall.
import * as THREE from 'three';
import { M } from './kit.js';
import { t2wYaw } from './coast.js';

export function buildHall(o, { MAIN_GATE: g, FOOT, mainY }) {
  const { k, W, T, addBox, addDeck, flag, low } = o;
  const slices = low ? 11 : 17, facets = low ? 5 : 8;
  const half = g.opening / 2, back = g.shellLx - g.lx, end = back + 3.02;
  const vault = 4.68, count = 5, start = .65, step = (end - 1.35) / count;
  const y0 = FOOT.y, wall = g.w / 2 - half, right = Math.PI / 2;
  const IRON = 0x312b28, BRASS = 0xcf9b52, EDGE = 0xe4bd77, QUAY = 0x4c5353;
  const CUT = 0xc9b08e, CREAM = 0xe3d0ad, DARK = 0x786c5d;
  const world = (x, z) => T(g.lx + x, g.lz + z);
  const bed = (x, z) => mainY(g.lx + x, g.lz + z) - y0;
  function frame(x, y, z, a = 0, tilt = 0, roll = 0) {
    const [u, v] = world(x, z);
    return M(u, y0 + y, v, t2wYaw(a), tilt, roll);
  }
  const put = (geo, c, layer, m) => W(k, geo, c, layer, m, false);
  const box = (x, y, z, w, h, d, c, layer = 3, a = 0, tilt = 0, roll = 0) =>
    put(new THREE.BoxGeometry(w, h, d), c, layer, frame(x, y, z, a, tilt, roll));
  const block = (x, z, w, d) => addBox(...world(x, z), w, d, t2wYaw(0));
  const bay = i => start + step * i;
  const sx = side => side > 0 ? Math.PI : 0;
  const sxLamp = side => side * (half - .76);
  const lampY = (x, side) => bed(x, side * half) + 2.76;
  const sides = [-1, 1];
  for (let i = 0; i <= count; i++) for (const side of sides) {
    const x = bay(i), [u, v] = world(x, sxLamp(side));
    o.lamps?.push([u, y0 + lampY(x, side), v]);
  }

  // A wedge keeps a planar intrados, radial joints and unbroken stone reveals. Shapes are
  // aligned to the transverse arches at yaw = pi/2 or the two rows of blind arches at yaw = 0.
  function voussoir(x, y, z, yaw, r, R, depth, a, b, tint, layer = 3, top = null) {
    const geo = new THREE.BoxGeometry(1, 1, depth), p = geo.attributes.position;
    for (let j = 0; j < p.count; ++j) {
      const angle = p.getX(j) < 0 ? a : b, upper = p.getY(j) > 0;
      const radius = upper ? R : r;
      p.setXY(j, radius * Math.sin(angle), upper && top !== null ? top : radius * Math.cos(angle));
    }
    geo.computeVertexNormals();
    put(geo, tint, layer, frame(x, y, z, yaw));
  }
  const tints = [0xbfa687, 0xcab99e, 0xb89e7b, 0xcfb897, 0xd5c3a2, 0xe0c8a6];
  function arch(x, y, z, yaw, r, R, depth, n) {
    for (let j = 0; j < n; ++j) {
      const a = Math.PI * j / n - right, b = a + Math.PI / n;
      const key = 2 * j + 1 === n;
      const bevel = key ? .048 * r : 0;
      voussoir(x, y, z, yaw, r - bevel, R + bevel, depth + bevel,
        a + .0045 / r, b - .0045 / r, key ? CREAM : tints[(j * 7 + n) % tints.length]);
    }
  }

  // Follow the actual street for all pavers, edges and inlays. Keep the original 29m walk
  // surface for the game, including the apron after the last rib. On a +lx path the engine
  // reports a signed path offset towards -lz (nearest point minus query point).
  const path = [world(0, 0), world(g.d, 0)], [[ax, az], [bx, bz]] = path;
  addDeck?.({ id: 'coli_main', path, ps: [0, g.d], hw: half,
    yAtO: (s, offset) => mainY(g.lx + s, g.lz - offset),
    bb: [Math.min(ax, bx) - g.w, Math.max(ax, bx) + g.w, Math.min(az, bz) - g.w, Math.max(az, bz) + g.w] });
  function stone(x, z, w, d, top, color, layer, depth = .085, yaw = 0) {
    // The flush inlay lies on the stone substrate. Omit all buried faces.
    const geo = depth < .08 ? new THREE.PlaneGeometry(w, d).rotateX(-right)
      : new THREE.BoxGeometry(w, depth, d);
    const p = geo.attributes.position;
    if (yaw) geo.rotateY(yaw);
    for (let i = 0; i < p.count; ++i) {
      const u = x + p.getX(i), v = z + p.getZ(i);
      p.setY(i, p.getY(i) + bed(u, v) + top - (depth < .08 ? 0 : depth / 2));
    }
    geo.computeVertexNormals();
    put(geo, color, layer, frame(x, 0, z));
  }
  const length = end + .65, tiles = low ? 15 : 25, width = length / tiles;
  for (let i = 0; i < tiles; i++) {
    const x = (i + .5) * width, shade = i % 5 === 0 ? 0xb6aa97 : 0xcbbda8;
    stone(x, 0, width, 3.34, .061, shade, 10);
    for (const side of sides) {
      stone(x, side * 2.77, width, 1.31, .061, 0x998f81, 10);
      stone(x, side * 1.893, width, .446, .066, 0x395052, 3);
      stone(x, side * 1.698, width, .045, .075, BRASS, 0, .02);
      stone(x, side * 2.086, width, .045, .075, BRASS, 0, .02);
      stone(x, side * 1.893, .182, .182, .075, EDGE, 0, .038, Math.PI / 4);
      stone(x, side * 3.29, width, .32, .21, DARK, 3, .25);
    }
  }

  // The continuous walls close the two shop returns. Piers are set into the walls,
  // with only the shallow kerb and column bases protruding into the walk.
  for (const side of sides) {
    const z = side * (half + wall / 2);
    block(end / 2, z, end, wall);
    box(end / 2, 4.94, z, end - .255, 11.64, wall, CUT, 11);
    block(back + .95, side * (half + 1.21), 3.98, 2.37);
    box(back + .95, 5.03, side * (half + 1.26), 3.98, 16, 2.4, CUT, 11);
    box(end / 2, 4.5, side * (half - .075), end, .28, .28, DARK);
    box(end / 2, 4.38, side * (half - .07), end, .07, .26, BRASS, 0);
    box(end / 2, 9.54, side * (g.w / 2 - .04), end, .29, .32, DARK);
    box(end / 2, 10.72, side * (g.w / 2 - .08), end, .29, .36, CREAM);
  }

  function lantern(x, side) {
    const y = lampY(x, side), z = sxLamp(side);
    const turned = (t, a, b, h, tint, mat = 0) =>
      put(new THREE.CylinderGeometry(a, b, h, facets, 1, false, Math.PI / facets), tint, mat, frame(x, y + t, z));
    box(x, y + .53, side * 2.85, .095, .09, .82, IRON, 0);
    box(x, y + .36, z, .055, .35, .055, IRON, 0);
    box(x, y + .42, side * 2.99, .26, .53, .075, BRASS, 0);
    turned(.32, .064, .237, .19, IRON);
    turned(.23, .237, .237, .05, BRASS);
    turned(0, .182, .141, .42, 0xffc65a, 15);
    turned(-.237, .185, .16, .063, BRASS);
    turned(-.31, .16, .032, .11, IRON);
    for (let n = 0; n < (low ? 2 : 4); n++) {
      const a = n * (low ? Math.PI : right) + right;
      box(x + .153 * Math.sin(a), y, z + .153 * Math.cos(a), .025, .44, .025, IRON, 0, a, .095);
    }
  }

  for (let i = 0; i <= count; i++) {
    const x = bay(i);
    for (const side of sides) {
      const z = side * (half - .135), base = bed(x, z);
      block(x, side * 3.25, .81, .54);
      box(x, (vault + base) / 2, z, .65, vault - base, .47, CUT, 11);
      box(x, base + .32, z, .83, .66, .65, DARK);
      box(x, base + .68, z, .77, .09, .6, CREAM);
      box(x, vault - .22, z, .83, .39, .65, CREAM);
      box(x, vault - .49, z, .73, .086, .59, BRASS, 0);
      lantern(x, side);
    }
    arch(x, vault, 0, right, 3.05, 3.54, .64, slices);
  }

  for (let i = 0; i < count; ++i) {
    const x = bay(i + .5);
    // A continuous vaulted soffit with slotted, lined skylights in alternating bays.
    const vent = i === 1 || i === 3, n = 15;
    for (let j = 0; j < n; ++j) {
      const a = Math.PI * j / n - right, b = a + Math.PI / n;
      if (vent && j === 7) {
        for (const side of sides) {
          voussoir(x + side * (step / 4 + .52), vault, 0, right, 3.414, 3.68, step / 2 - 1.04, a, b, DARK);
          box(x + side * 1.14, 9.36, 0, .2, 2.68, .78, DARK);
          box(x, 9.36, side * .45, 2.12, 2.68, .16, DARK);
        }
        for (let m = -2; m <= 2; m++) box(x + m * .39, 8.22, 0, .065, .09, .87, IRON, 0);
      } else {
        voussoir(x, vault, 0, right, 3.414, 3.69, step + .006, a, b, j === 7 ? 0x8f7c5c : 0xa99374, 11);
      }
    }
    if (vent) {
      for (const side of sides) {
        box(x, 10.54, side * (g.w / 4 + .2), step, .43, g.w / 2 - .4, CUT, 10);
        box(x + side * (step / 4 + .52), 10.54, 0, step / 2 - 1.04, .43, .8, CUT, 10);
      }
    } else box(x, 10.54, 0, step, .43, g.w, CUT, 10);

    for (const side of sides) {
      const z = side * (half - .1), floor = bed(x, z), spring = floor + 2.58;
      // Timber-backed alcove with a dressed stone archivolt and a brass curtain pole.
      const yaw = sx(side);
      box(x, floor + 1.43, z, 2.18, 2.3, .22, 0x574236, 2);
      put(new THREE.CircleGeometry(1.09, low ? 8 : 14, 0, Math.PI), 0x574236, 2,
        frame(x, spring, side * (half - .215), yaw));
      arch(x, spring, z, 0, 1.065, 1.26, .41, low ? 5 : 9);
      for (const e of sides) {
        box(x + e * 1.16, floor + 1.46, z, .203, 2.25, .4, CUT, 11);
        box(x + e * 1.16, spring, z, .29, .115, .48, CREAM);
      }
      box(x, floor + .38, z, 2.64, .29, .51, DARK);
      if ((i + (side > 0 ? 1 : 0)) % 2 === 0) {
        box(x, floor + 3.006, side * (half - .36), 1.75, .076, .086, BRASS, 0);
        flag?.(frame(x, floor + 1.83, side * (half - .387), yaw), 1.42, 2.33, side > 0 ? 'red' : 'green');
      } else {
        for (const level of [1.01, 2.77])
          box(x, floor + level, side * (half - .25), 2.02, .083, .075, IRON, 0);
        flag?.(frame(x, floor + 1.88, side * (half - .29), yaw), 1.55, 1.55, 'seal');
      }
    }
  }

  // The masonry above the arch is closed all the way to the extrados. No cut-through
  // triangles are visible in silhouette from Hill Street or from the upper spectator deck.
  for (const side of sides) {
    const inner = side > 0, x = inner ? end - .66 : .715;
    const height = inner ? 13.35 : 10.8, width = inner ? 11.74 : g.w;
    const face = x + side * .62, yaw = side * right;
    for (let j = 0; j < slices; ++j) {
      const a = Math.PI * j / slices - right;
      voussoir(x, vault, 0, right, 3.405, 3.405, .916, a, a + Math.PI / slices, CUT, 11, 3.92);
    }
    box(x, (height + 8.6) / 2, 0, 1.03, height - 8.6, width, CUT, 11);
    box(x, height - .11, 0, 1.27, .39, width + .22, DARK);
    box(x, height + .15, 0, 1.31, .16, width + .34, CREAM);
    box(x, 8.53, 0, 1.16, .22, width, DARK);
    box(x, 8.68, 0, 1.2, .076, width, BRASS, 0);
    const crest = inner ? 10.78 : 9.56, diameter = inner ? 2.5 : 1.53;
    for (const e of sides) {
      const z = e * (inner ? 4.61 : 4.08);
      box(x, (height - .48) / 2, z, 1.2, height - .12, 1.31, CUT, 11);
      box(x, height - .52, z, 1.29, .4, 1.42, CREAM);
      box(x, 1.06, z, 1.29, 1.2, 1.38, DARK);
      box(x, 4.65, z, 1.28, .4, 1.47, CREAM);
      const mid = inner ? 7.42 : 6.68, h = inner ? 4.75 : 3.23;
      box(face, mid + h / 2 + .03, z, .09, .09, 1.7, BRASS, 0);
      flag?.(frame(face + side * .07, mid, z, yaw), inner ? 1.47 : 1.16, h, e === 1 ? 'red' : 'green');
      for (const j of [-1, 1]) {
        box(face - side * .055, crest + j * .24, e * (inner ? 2.36 : 2.06), .121, .077, inner ? 1.93 : 2.39, BRASS, 0);
      }
    }
    // Project the face stones past the spandrel and recess the inner rib behind them.
    arch(x + side * .46, vault, 0, yaw, 3.045, 3.64, .34, slices);
    flag?.(frame(face + side * .075, crest, 0, yaw), diameter, diameter, 'seal');
  }
}
