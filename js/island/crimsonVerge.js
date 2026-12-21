// Crimson Trail groundcover. Each pocket has its own seed so changes to an
// exclusion zone or a detail level don't reshuffle the rest of the island.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const palette = codes => codes.map(c => new THREE.Color(c));
const forest = palette([0x42804a, 0x346e42, 0x689744, 0x547f35]);
const valley = palette([0x739742, 0x839541, 0x669341, 0x96a751]);
const sedge = palette([0x83a348, 0x9ca451, 0x709342, 0xb4ae68]);
const litter = palette([0x975834, 0xb98a45, 0x9b753d, 0xc3954d]);
const [stem, wine, scarlet, flame, pollen] = palette([0x738238, 0x8f1727, 0xe42d31, 0xff6823, 0xffcc4d]);

function seeded(seed) {
  let n = Math.imul(seed + 1, 0x9e3779b1);
  return () => {
    n ^= n << 13;
    n ^= n >>> 17;
    n ^= n << 5;
    return (n >>> 0) / 4294967296;
  };
}

// One vertex-coloured, opaque batch per tile. No texture fetches, transparent
// cards, per-plant matrices, collision bodies or shadow casters.
function tileBuilder() {
  const positions = [], colours = [], indices = [], sway = [];
  function point(x, y, z, c, light, bend) {
    positions.push(x, y, z);
    colours.push(Math.min(255, c.r * light * 255 + .5),
      Math.min(255, c.g * light * 255 + .5), Math.min(255, c.b * light * 255 + .5));
    return sway.push(Math.min(255, bend * 255)) - 1;
  }
  function strip(a, b, c, d) {
    indices.push(a, b, c, c, b, d);
  }
  function finish(material, low, windy) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    g.setAttribute('color', new THREE.Uint8BufferAttribute(colours, 3, true));
    if (windy) g.setAttribute('aFlex', new THREE.Uint8BufferAttribute(sway, 1, true));
    g.setIndex(indices);
    g.computeBoundingSphere();
    const centre = g.boundingSphere.center.clone();
    // Rebase just the positions for THREE.LOD. Avoid a second pass to
    // transform normals and recalculate an unchanged bounding radius.
    const pos = g.attributes.position.array;
    for (let i = 0; i < pos.length; i += 3) {
      pos[i] -= centre.x;
      pos[i + 1] -= centre.y;
      pos[i + 2] -= centre.z;
    }
    g.computeVertexNormals();
    g.boundingSphere.center.set(0, 0, 0);
    g.boundingSphere.radius += .12;
    const mesh = new THREE.Mesh(g, material);
    mesh.receiveShadow = !low;
    const lod = new THREE.LOD();
    lod.position.copy(centre);
    lod.addLevel(mesh, 0);
    lod.addLevel(new THREE.Group(), g.boundingSphere.radius + (low ? 46 : 74), .08);
    return lod;
  }
  return { point, strip, indices, finish };
}

// Several views of one ribbed paddle leaf. The narrowest ones stand upright
// in the centre and the older outer blades turn down under their own weight.
function paddle(batch, x, y, z, a, run, rise, width, curl, colour, low) {
  const { point, strip, indices } = batch;
  const dx = Math.cos(a), dz = Math.sin(a);
  const at = (u, v, fold, light) => {
    const h = rise * u + 4 * curl * u * (1 - u) - fold * width;
    const reach = run * u * (.46 + .54 * u);
    const side = width * (v + .32 * u * u);
    return point(x + dx * reach - dz * side, y + h, z + dz * reach + dx * side, colour, light, u * .88);
  };
  const base = at(0, 0, 0, .22);
  let l = at(.37, -.65, .2, .54), r = at(.37, .65, .17, .66);
  let m = low ? 0 : at(.37, 0, 0, .95);
  if (low) indices.push(base, r, l);
  else indices.push(base, r, m, base, m, l);
  const n = low ? 1 : 2;
  for (let j = 1; j <= n; j++) {
    const u = .37 + .43 * j / n, w = j === n ? .68 : 1;
    const nl = at(u, -w, .32, .80), nr = at(u, w, .23, .96);
    if (low) strip(l, r, nl, nr);
    else {
      const nm = at(u, 0, 0, 1.32);
      strip(l, m, nl, nm);
      strip(m, r, nm, nr);
      m = nm;
    }
    l = nl;
    r = nr;
  }
  const tip = at(1, 0, 0, 1.20);
  if (low) indices.push(l, r, tip);
  else indices.push(l, m, tip, m, r, tip);
}

function heliconia(batch, x, y, z, a, height, low) {
  const { point, strip, indices } = batch;
  const dx = Math.cos(a) * height, dz = Math.sin(a) * height;
  const at = (u, v, w, c, light = 1) => point(
    x + dx * (v + .08 * u) - dz * w, y + u * height,
    z + dz * (v + .08 * u) + dx * w, c, light, u * .62);
  // A slim crossed stem supports two ranks of overlapping boat-shaped bracts.
  for (const t of [0, 1]) {
    const stalk = (u, side) => at(u, t * side, (1 - t) * side, stem, .25 + u * .82);
    strip(stalk(0, -.009), stalk(0, .009), stalk(.95, -.007), stalk(.95, .007));
  }
  for (let i = 0; i < 6; i++) {
    const u = .65 + i * .055, d = (i % 2 ? -1 : 1) * (.165 - i * .019);
    const start = at(u, -d * .12, 0, wine), top = at(u + .086, 0, 0, scarlet);
    const nose = at(u + .112, d, 0, i < 4 ? flame : pollen);
    const cheek = at(u + .04, d * .56, .028, scarlet);
    indices.push(start, cheek, top, top, cheek, nose);
    if (!low) {
      const back = at(u + .04, d * .54, -.028, scarlet);
      indices.push(start, top, back, top, nose, back);
    }
  }
}

function frond(batch, x, y, z, a, scale, colour, low) {
  const { point, indices, strip } = batch;
  const dx = Math.cos(a) * scale, dz = Math.sin(a) * scale;
  function at(u, w, lift) {
    return point(x + dx * u - dz * w, y + scale * (u * (1.68 - 1.26 * u) + lift),
      z + dz * u + dx * w, colour, .35 + .76 * u + Math.abs(w), u * .65);
  }
  let l = at(0, -.011, 0), r = at(0, .011, 0);
  const pairs = low ? 4 : 5;
  for (let i = 1; i <= pairs; i++) {
    const u = i / (pairs + 1), w = Math.sin(Math.PI * u) * .19;
    const nl = at(u, -.009, 0), nr = at(u, .009, 0);
    strip(l, r, nl, nr);
    if (i > 1) {
      indices.push(l, nl, at(u + .055, -w, -.055), r, at(u + .048, w, -.07), nr);
    }
    l = nl;
    r = nr;
  }
  indices.push(l, r, at(1, 0, -.04));
}

function tuft(batch, x, y, z, scale, rand, low) {
  const { point, indices } = batch;
  const colour = sedge[Math.floor(rand() * sedge.length)];
  const count = low ? 5 : 7;
  for (let i = 0; i < count; i++) {
    const a = i * 2.4 + rand() * .4, dx = Math.cos(a), dz = Math.sin(a);
    const run = scale * (.06 + rand() * .33), rise = scale * (.51 - run * .5 + rand() * .22);
    const at = (u, v, h) => point(x + dx * u * run - dz * v, y + h, z + dz * u * run + dx * v,
      colour, .24 + u * 1.07, u * .62);
    const l = at(.10, -.025, 0), r = at(.10, .025, 0), tip = at(1, 0, rise);
    if (low) indices.push(l, r, tip);
    else {
      const elbow = at(.40, -.022, rise * .68);
      indices.push(l, r, elbow, elbow, r, tip);
    }
  }
}

function fallenLeaf(batch, x, z, H, rand) {
  const { point, indices } = batch;
  const a = rand() * TAU, dx = Math.cos(a), dz = Math.sin(a);
  const c = litter[Math.floor(rand() * litter.length)], s = .12 + rand() * .13;
  const at = (u, v, h) => {
    const px = x + s * (dx * u - dz * v), pz = z + s * (dz * u + dx * v);
    return point(px, H(px, pz) + h, pz, c, .84 + v * .47, 0);
  };
  const base = at(-1, 0, -.012), l = at(-.19, -.40, .016), m = at(.04, 0, .049);
  const r = at(-.1, .39, .022), tip = at(1, .09, .016);
  indices.push(base, r, m, base, m, l, l, m, tip, m, r, tip);
}

function leafMaterial(wind) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  if (wind) {
    mat.onBeforeCompile = shader => {
      shader.uniforms.uTime = wind;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime; attribute float aFlex;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float breeze = uTime * 1.62 + dot(position.xz, vec2(.18, .23));
          transformed.xz += vec2(.058 * sin(breeze), .035 * cos(breeze * .83)) * (aFlex * aFlex);`);
    };
    mat.customProgramCacheKey = () => 'crimson_leaves';
  }
  return mat;
}

const tileAt = x => Math.floor(x / 48);
const tileId = (i, j) => i * 4096 + j;

// An outward offset from one chord can land on the next one in a sharp
// bend. Include neighbouring chords and any return leg in the root check.
function clearOfTrail(path) {
  const buckets = new Map();
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1], [bx, bz] = path[i], dx = bx - ax, dz = bz - az;
    const seg = { ax, az, dx, dz, inv: 1 / (dx * dx + dz * dz || 1) };
    for (let u = tileAt(Math.min(ax, bx) - 6); u <= tileAt(Math.max(ax, bx) + 6); u++) {
      for (let v = tileAt(Math.min(az, bz) - 6); v <= tileAt(Math.max(az, bz) + 6); v++) {
        const key = tileId(u, v);
        if (!buckets.has(key)) buckets.set(key, []);
        buckets.get(key).push(seg);
      }
    }
  }
  return (x, z, gap) => {
    const near = buckets.get(tileId(tileAt(x), tileAt(z)));
    if (!near) return true;
    for (const s of near) {
      const a = x - s.ax, b = z - s.az;
      const t = Math.max(0, Math.min(1, (a * s.dx + b * s.dz) * s.inv));
      if ((a - s.dx * t) ** 2 + (b - s.dz * t) ** 2 < gap * gap) return false;
    }
    return true;
  };
}

// The path can have uneven sample spacing. Walk by arc length, leaving
// irregular gaps between colonies. Keep the same stations on both presets.
export function buildCrimsonVerge({ path, H, allow = () => true, low = false, uTime = null }) {
  const root = new THREE.Group();
  root.name = 'crimson_verge';
  const wind = !low && uTime;
  const tiles = new Map(), clear = clearOfTrail(path);
  let along = 0, next = 1.5, station = 0;
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1], [bx, bz] = path[i];
    const length = Math.hypot(bx - ax, bz - az);
    if (!length) continue;
    const dx = (bx - ax) / length, dz = (bz - az) / length;
    for (; next < along + length; next += 2.7, station++) {
      for (const side of [-1, 1]) {
        const rand = seeded(station * 2 + (side === 1 ? 1 : 0));
        const colony = .33 + .19 * Math.sin(next * .092 + side * 2) + .13 * Math.cos(next * .27 + side);
        if (rand() > colony * (low ? .64 : 1)) continue;
        const d = next - along + (rand() - .5) * 1.6, off = (5.42 + rand() * 1.79) * side;
        const x = ax + dx * d - dz * off, z = az + dz * d + dx * off;
        if (!clear(x, z, 5.4) || !allow(x, z)) continue;
        const y = H(x, z);
        const slope = Math.hypot(H(x + .75, z) - H(x - .75, z), H(x, z + .75) - H(x, z - .75)) / 1.5;
        if (!Number.isFinite(y + slope) || slope > .63) continue;
        const key = tileId(tileAt(x), tileAt(z));
        if (!tiles.has(key)) tiles.set(key, tileBuilder());
        const batch = tiles.get(key);
        const fertile = z < -312 && x < 87 || x < -228 || Math.abs(x) < 92 && z > -168;
        const greens = fertile ? forest : valley;
        const scale = (.75 + rand() * .52) * (fertile ? 1 : .86);
        const a = TAU * rand(), species = rand();
        const flowering = species < (fertile ? .36 : .21);
        const base = y - .11;
        if (species < (fertile ? .62 : .39)) {
          if (flowering) heliconia(batch, x, base, z, a, scale * 1.36, low);
          for (let k = 0; k < (low ? 5 : 6); k++) {
            const t = rand(), c = greens[Math.floor(rand() * greens.length)];
            paddle(batch, x, base, z, a + k * 2.4, scale * (.29 + t * .65),
              scale * (1.22 - .94 * t), scale * (.085 + rand() * .066), scale * (.1 + .23 * t), c, low);
          }
        } else if (species < (fertile ? .90 : .53)) {
          for (let j = 0; j < (low ? 3 : 4); j++)
            frond(batch, x, base, z, a + j * 2.4, scale * (.63 + .31 * rand()), greens[j % 4], low);
        } else tuft(batch, x, base, z, scale * 1.24, rand, low);
        // Scatter short companions in the same soil patch, sampling each root
        // separately so they follow the grade at the edge of a cutting.
        for (let j = 0; j < (low ? 1 : 3); j++) {
          const lateral = (rand() - .5) * 1.44, step = (rand() - .5) * 2.9;
          const px = x + dx * step - dz * lateral, pz = z + dz * step + dx * lateral;
          if (!clear(px, pz, 4.7) || !allow(px, pz)) continue;
          const h = H(px, pz);
          if (!Number.isFinite(h) || Math.abs(y - h) > .55) continue;
          if (j === 0) tuft(batch, px, h - .082, pz, .46 + rand() * .53, rand, low);
          else if (slope < .32) fallenLeaf(batch, px, pz, H, rand);
        }
      }
    }
    along += length;
  }
  if (tiles.size) {
    const material = leafMaterial(wind);
    for (const tile of tiles.values()) root.add(tile.finish(material, low, wind));
  }
  return root;
}
