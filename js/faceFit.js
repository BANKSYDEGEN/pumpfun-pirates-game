// Head-space corrections for the V7 sculpt and V8 finish. The body and
// shared source meshes stay untouched. All changes happen once at equip.
const ramp = (a, b, x) => {
  const u = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

// Rotate each earring around its piercing. The low female hoops are almost
// edge-on and have different centres, so measure each file at the clasp.
function fitEarrings(p, id, P, N, C) {
  let top = -Infinity, bottom = Infinity;
  for (let i = 0; i < P.count; i++) {
    top = Math.max(top, P.getY(i));
    bottom = Math.min(bottom, P.getY(i));
  }
  const skull = id === 'earring_skull';
  const angle = skull ? .24 : p.female && p.lod === 'lo' ? .62 : .34;
  const c = Math.cos(angle), s = Math.sin(angle);
  for (const sign of [-1, 1]) {
    let px = 0, pz = 0, n = 0;
    for (let i = 0; i < P.count; i++) {
      if (P.getX(i) * sign <= 0 || top - P.getY(i) > .004) continue;
      px += P.getX(i); pz += P.getZ(i); n++;
    }
    if (!n) continue;
    px /= n; pz /= n;
    // Her asymmetric side locks need distinct seats. His lobe is behind
    // the cheek, with just enough room between the sideburn and the ring.
    const [ax, ay, az] = p.female
      ? (sign < 0 ? [.248, .981, .068] : [.228, .983, .076])
      : [.218, .967, -.022];
    const scale = skull ? 1.09 : 1.04;
    // The little skulls face out along X in the original bake. Turn them
    // towards the viewer below the jump ring. Measure the pendant centre
    // on each LOD so the chain stays pinned to the piercing.
    let cx = 0, cz = 0;
    if (skull) {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let i = 0; i < P.count; i++) {
        if (P.getX(i)*sign <= 0 || P.getY(i) > bottom + .52*(top-bottom)) continue;
        const x = (P.getX(i)-px)*sign, z = P.getZ(i)-pz;
        x0 = Math.min(x0,x); x1 = Math.max(x1,x);
        z0 = Math.min(z0,z); z1 = Math.max(z1,z);
      }
      if (x0 <= x1) { cx = (x0+x1)/2; cz = (z0+z1)/2; }
    }
    for (let i = 0; i < P.count; i++) {
      if (P.getX(i) * sign <= 0) continue;
      let x = (P.getX(i) - px) * sign, z = P.getZ(i) - pz;
      const drop = (top - P.getY(i)) * scale;
      let nc = c, ns = s;
      if (skull) {
        const turn = ramp(.20, .45, (top-P.getY(i))/(top-bottom || 1));
        const a = -1.51*turn, u = x-cx, v = z-cz;
        x = cx + Math.cos(a)*u + Math.sin(a)*v + .004*turn;
        z = cz + Math.cos(a)*v - Math.sin(a)*u;
        nc = Math.cos(angle+a); ns = Math.sin(angle+a);
        // Tone down ivory under the bright deck lights. Preserve the
        // black eye sockets, drawn outline and gold chain.
        if (C && turn > .8 && C.getZ(i) > .25) {
          C.setXYZ(i, C.getX(i)*.42, C.getY(i)*.39, C.getZ(i)*.35);
        }
      }
      P.setXYZ(i, sign * (ax + scale * (c*x + s*z) + .06*drop),
        ay - drop, az + scale * (c*z - s*x));
      if (N) {
        const nx = N.getX(i), nz = N.getZ(i);
        N.setXYZ(i, nc*nx + sign*ns*nz, N.getY(i), nc*nz - sign*ns*nx);
      }
    }
  }
}

function fitSmile(female, P, C, id) {
  // Rebuild the shallow bite curve from the projected tooth outlines.
  // In the old male bake some individual corners went 4 cm behind the
  // lip. The female bite came from a much deeper, wider head.
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i) * (female ? .81 : 1);
    const dy = female ? (P.getY(i) - .972) * .59 : (P.getY(i) - .901) * 1.08;
    const y = (female ? .965 : .905) + dy;
    const u = x / (female ? .049 : .044);
    // The dark mouth backing shares a draw call with both rows. Keep
    // its rim flush while the enamel and stones stand slightly proud.
    const enamel = C && Math.max(C.getX(i), C.getY(i), C.getZ(i)) > .065;
    const z = (female ? .1947 : .1709) - (female ? .014 : .009) * u*u
      + (female ? .29 : .065) * dy - 17 * dy*dy
      + (enamel ? .0026 + .0012 * Math.min(1, C.getY(i)) : 0);
    P.setXYZ(i, x, y, z);
    if (enamel) {
      // Preserve the original gradients, including the stone highlights.
      // Plain ivory and pale gold otherwise both blow out to white.
      const r = C.getX(i), g = C.getY(i), b = C.getZ(i);
      if (id === 'grill_diamond') C.setXYZ(i, r*.45, g*.65, b*.88);
      else if (id === 'grill_gold' || b < r*.76) C.setXYZ(i, r*.94, g*.62, b*.29);
      else C.setXYZ(i, r*.50, g*.49, b*.47);
    }
  }
}

function fitBeard(id, P) {
  const handlebar = id === 'beard_moustache';
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    if (handlebar) {
      // Lift the inner curls clear of both rows of the grin, tapering
      // back around the cheeks at the upturned tips.
      const tip = ramp(.043, .142, Math.abs(x));
      P.setXYZ(i, x * .89, .927 + (y - .9) * .69 - .009 * tip, z * .785 + .009 * tip);
    } else {
      // Keep the braid and its bands together below the chin. The upper
      // beard wraps the narrower jaw and leaves the piercings clear.
      const jaw = ramp(.70, .88, y);
      const cheek = ramp(.085, .215, Math.abs(x));
      const lip = (1 - cheek) * ramp(.89, .924, y);
      P.setXYZ(i, x * (.93 - .061 * jaw * cheek),
        .887 + (y - .887) * .9 + .004 * lip - .011 * cheek * jaw,
        z * (.81 - .044 * jaw + .10 * cheek) + .007 * cheek);
    }
  }
}

export function fitFace(p, id, mesh, body) {
  if (!p.v7 || !mesh?.geometry || mesh.userData.fittedFace || (!p.female && !body?.userData?.sourceLocked)) return;
  const earrings = id.startsWith('earring_');
  const smile = id === 'tooth_gold' || id === 'grill_gold' || id === 'grill_diamond';
  const beard = !p.female && id.startsWith('beard_');
  if (!(earrings || smile || beard)) return;
  const g = mesh.geometry, a = g.attributes;
  const P = a.position.clone(), N = a.normal?.clone();
  g.setAttribute('position', P);
  if (N) g.setAttribute('normal', N);
  if (earrings) {
    const C = id === 'earring_skull' && a.color?.clone();
    if (C) g.setAttribute('color', C);
    fitEarrings(p, id, P, N, C);
  } else {
    if (smile) {
      const C = a.color?.clone();
      if (C) g.setAttribute('color', C);
      fitSmile(p.female, P, C, id);
    } else fitBeard(id, P);
    g.computeVertexNormals();
  }
  g.computeBoundingBox();
  g.computeBoundingSphere();
  mesh.userData.fittedFace = true;
}
