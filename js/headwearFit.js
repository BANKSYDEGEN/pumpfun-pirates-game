import { Matrix4 } from 'three';

// Bind-space corrections measured after the stock V7 fits. High and low
// wear the same cut except for the deeper low-poly female wrestling hood.
// Columns: height of pivot, width / height / depth scales, y and z offsets,
// forward tilt in radians. A positive tilt lifts the brim above the eyes.
const male = {
  hat_tricorn:    [1.11, .992, 1.02, .996, .016, -.001, .025],
  hat_bicorne:    [1.11, .984, .944, 1.01, .017, .003, .021],
  hat_bandana:    [1.12, .956, .996, .972, .013, .001, .028],
  crown:          [1.12, .961, 1.02, .965, .010, .002, .019],
  crown_imperial: [1.11, .988, .976, .995, .015, .001, .023],
  helmet_hq:      [1.09, .981, .987, .980, .031, .006, .027],
  mask_luchador:  [1.03, .982, .986, .978, .002, .002, 0],
};
const female = {
  hat_tricorn:    [1.21, .989, 1.03, 1.01, -.015, .003, .015],
  hat_bicorne:    [1.18, .982, .924, .975,  .004, .003, .015],
  hat_bandana:    [1.22, 1.02, 1.00, .974, -.009, .004, .013],
  // v7GrowHat already leaves an allowance. Seat the lower ring against
  // the temple locks without expanding it a second time around the bun.
  crown:          [1.28, .988, 1.04, .996, -.016, -.001, .011],
  crown_imperial: [1.20, 1.02, .930, 1.016, -.003, -.003, .012],
  helmet_hq:      [1.15, .943, .956, .925,  .012, -.004, .026],
  mask_luchador:  [1.07, 1.00, 1.01, .856, -.006, .004, 0],
};
const lowHood = [1.07, .944, 1.01, .792, -.006, .005, 0];

function finish(geometry, id, seat) {
  // Bake the shadow of the turned edge and the highlights on the filigree
  // into the wearer's colour buffer. No extra lights, uniforms or passes.
  const { position: P, normal: N, color: C, _tint: T } = geometry.attributes;
  if (!C || !N) return;
  const metal = id === 'crown' || id === 'crown_imperial';
  const cloth = id === 'hat_bandana';
  const painted = id === 'helmet_hq' || id === 'mask_luchador';
  for (let i = 0; i < P.count; i++) {
    const r = C.getX(i), g = C.getY(i), b = C.getZ(i);
    const y = P.getY(i) - seat, ny = N.getY(i);
    const relief = .5 + ny * .5;
    const rim = Math.min(1, Math.max(0, (y + .008) / .076));
    const gold = !painted && !cloth && r > .42 && g > .18 && b < g * .46 && (!T || T.getX(i) < 0);
    let shade;
    if (gold) {
      // Preserve the gold classification used by the open crown's hair pad.
      shade = .84 + .29 * relief + .05 * rim;
    } else if (metal) {
      if (T && Math.round(T.getX(i)) === 3) continue;
      shade = .81 + .25 * relief + .05 * rim;
    } else if (painted) {
      shade = .81 + .15 * relief + .07 * rim;
    } else {
      if (r > .82 && g > .82 && b > .82) continue; // baked skull
      shade = .71 + .24 * relief + .19 * rim;
      // Soft gathers radiating away from the knot. Fade into the smooth top.
      if (cloth && y < .18) {
        const angle = Math.atan2(P.getX(i), P.getZ(i));
        shade *= 1 + .115 * (1 - Math.max(0, y) / .18) * Math.cos(12 * angle + 17 * y);
      }
    }
    C.setXYZ(i, Math.min(1,r * shade), Math.min(1,g * shade), Math.min(1,b * shade));
  }
  C.needsUpdate = true;
}

// holiday lathe: 8 felt rows, 6 turned cuff rows, optional 2 gold rows, 9 pom rows.
// A little more weight on the tip, a tilted, snug cuff and alternating folds
// along the knit. Keep the two sides of a seam at exactly the same position.
function winterFit(g, female, elf) {
  const P = g.attributes.position, C = g.attributes.color;
  const pom = elf ? 16 : 14, n = P.count / (pom + 9);
  if (!C || (n !== 16 && n !== 32)) return;
  const seat = female ? 1.25 : 1.22, cz = female ? .012 : -.022;
  const sx = female ? 1.008 : .942, sz = female ? .975 : .942;
  const cuff = [.65, .76, 1.02, 1.08, .98, .71];
  const bell = [.46, .66, 1.10, .81, 1.16, .92, 1.07, .95, .75];
  // The bell and ball are separate lathes. Shape their rings about the
  // tip's own axis so the neck stays on the cloth when the hat leans.
  const bellProfile = [1, 1.48, 1.29, .95, .85, .93, 1, .93, 1];
  const tipX = P.getX(pom * n), tipZ = P.getZ(pom * n) - cz;
  const poleY = [0, 0];
  for (let j = 0; j < n; j++) {
    poleY[0] += P.getY(pom * n + j) / n;
    poleY[1] += P.getY((pom + 8) * n + j) / n;
  }
  for (let i = 0; i < P.count; i++) {
    const row = Math.floor(i / n), angle = 2 * Math.PI * (i % n) / n;
    const t = row < 8 ? Math.max(0, (row - 4) / 3) : row >= pom ? 1 : 0;
    let x = P.getX(i), z = P.getZ(i) - cz, y = P.getY(i) - seat;
    if (row >= pom) {
      const j = row - pom, k = elf ? bellProfile[j] : 1 + .046 * Math.sin(7 * angle + j);
      // Stop the wool ripple at the poles. Different heights on the same
      // axis otherwise leave a tiny split visible under the pom-pom.
      if (j === 0 || j === 8) {
        x = tipX; z = tipZ; y = poleY[j / 8] - seat;
      } else {
        x = tipX + (x - tipX) * k;
        z = tipZ + (z - tipZ) * k;
      }
    }
    const fold = Math.cos(6 * angle + row * .46);
    const rib = elf && row < 6 ? .026 * fold : 0;
    const band = elf && (row === 14 || row === 15);
    // Roll the lining inward; widen the outer fur slightly to keep the
    // irregular lower edge clear of the hair above the ears.
    const drape = 1 + rib + (band ? .009 : row === 8 ? -.058 :
      !elf && (row === 9 || row === 10) ? .029 : 0);
    P.setXYZ(i, x * sx * drape + .011 * t,
      seat + y * .94 - (female ? .021 : .030) + .048 * z - .033 * t,
      cz + z * sz * drape + .022 * t);
    let shade;
    if (row < 8) shade = (row < 2 ? .73 : 1) * (1 + .105 * fold);
    else if (row < 14) shade = cuff[row - 8];
    else if (band) shade = row === 14 ? .72 : 1.12;
    else shade = elf ? bell[row - pom] : .89 + (row - pom) * .027;
    C.setXYZ(i, C.getX(i) * shade, C.getY(i) * shade, C.getZ(i) * shade);
  }
  P.needsUpdate = C.needsUpdate = true;
  g.computeVertexNormals();
  // Each wedge has a separate pole vertex for its UV. Share its lighting
  // with the neighbouring wedges so the yarn has no pinwheel highlight.
  const N = g.attributes.normal;
  for (const row of [pom, pom + 8]) {
    let x = 0, y = 0, z = 0;
    for (let i = row * n; i < (row + 1) * n; i++) {
      x += N.getX(i); y += N.getY(i); z += N.getZ(i);
    }
    const length = Math.hypot(x, y, z);
    if (length > 1e-5) {
      for (let i = row * n; i < (row + 1) * n; i++) N.setXYZ(i, x/length, y/length, z/length);
    }
  }
  g.computeBoundingBox();
  g.computeBoundingSphere();
}

// Run once after buildV5 / the legacy warp and v7GrowHat, before the
// open crown builds its hair infill. Each of these paths and winterCap
// already owns its geometry and material. Never touch the atlas or skeleton.
export function fitHeadwear(p, id, mesh, body, decal) {
  const g = mesh?.geometry;
  if (!p?.v7 || !g?.attributes.position || !body || g === body.geometry || mesh.userData.fittedHeadwear) return;
  if (id === 'santa_hat' || id === 'elf_hat') {
    winterFit(g, p.female, id === 'elf_hat');
    mesh.userData.fittedHeadwear = true;
    return;
  }
  const common = !!mesh.userData.sharedSkullHat;
  const cut = p.female && p.lod === 'lo' && id === 'mask_luchador' ? lowHood
    : (p.female && !common ? female : male)[id];
  if (!cut || (!common && !p.warp && !body.userData?.sourceLocked && (id === 'hat_tricorn' || id === 'crown'))) return;
  // Shorten the projecting tips without squeezing the bowl around the temples.
  if (id === 'hat_bicorne') {
    const P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i), tip = Math.max(0, Math.abs(x) - .292);
      if (tip) P.setX(i, x - Math.sign(x) * tip * (p.female && !common ? .22 : .14));
    }
  }
  const [seat, sx, sy, sz, dy, dz, tilt] = cut;
  const s = Math.sin(tilt), c = Math.cos(tilt);
  const transform = new Matrix4().set(
    sx, 0, 0, 0,
    0, sy*c, sz*s, seat + dy - seat*sy*c,
    0, -sy*s, sz*c, dz + seat*sy*s,
    0, 0, 0, 1);
  g.applyMatrix4(transform);
  decal?.geometry?.applyMatrix4(transform);
  finish(g, id, seat + dy);
  // Apply the final seat only after the established male brim, gold trim
  // and skull have been fitted together. Preserve all proportions.
  if (common && p.female) {
    const scale = .954;
    const y = 1.196 - scale * 1.157;
    const z = .003 + scale * .018;
    g.applyMatrix4(new Matrix4().makeScale(scale,scale,scale).setPosition(0,y,z));
  }
  mesh.userData.fittedHeadwear = true;
}
