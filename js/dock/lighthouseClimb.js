// The causeway light alone has a walkable exterior spiral. The meshed treads
// and the layer-aware ground query use the same dimensions in both tiers.
const TAU = 2 * Math.PI;
const clamp = (p, a, b) => Math.max(a, Math.min(b, p));
export function lighthouseGallery(height = 20, yaw = 0) {
  const bodyR = 0.16 * height + 0.2;
  const lanternR = bodyR * 0.66 * 0.82, railR = bodyR * 0.66 + 0.95;
  const floor = height + 1.86, steps = Math.ceil(floor / 0.23);
  return { yaw, bodyR, floor, lanternR, railR, inner: lanternR + 0.25, outer: railR - 0.13,
    gap: 0.24, baseLand: bodyR + 4.48, runR: bodyR + 2.70, topLand: railR - 0.43, turns: 2, steps };
}

export function spiralSection(d, p) {
  p = clamp(p,0,1);
  // The last two treads swing inward to meet the opening. Do not sit underneath the
  // flat gallery for several treads: a stationary descent would otherwise catch on its edge.
  const end = clamp((p - 0.83) / 0.17, 0, 1) ** 2;
  const r = d.runR + (d.topLand - d.runR) * end, half = 0.86 - 0.32 * end;
  return { a: d.yaw + p * TAU * d.turns, r, half, y: d.floor * p, tread: Math.max(0.032, d.floor * (Math.floor(p * d.steps + 1e-7) / d.steps)) };
}

export function lighthouseWalk(tower) {
  if (!tower?.userData.gallery) return null;
  const d = tower.userData.gallery, m = tower.matrixWorld.elements;
  const x = m[12], z = m[14], baseY = m[13], topY = baseY + d.floor;
  const c = Math.cos(d.yaw), s = Math.sin(d.yaw);
  const ox = m[0] * c - m[8] * s, oz = m[2] * c - m[10] * s;
  const tx = -m[0] * s - m[8] * c, tz = -m[2] * s - m[10] * c;
  const at = (r, y) => ({ x: x + ox * r, y, z: z + oz * r });
  const base = at(d.baseLand, baseY), top = at(d.topLand, topY);
  const point = (p) => {
    const spec = spiralSection(d,p), a = spec.a - d.yaw, c = Math.cos(a), s = Math.sin(a);
    return { x: x + spec.r * (ox*c + tx*s), y: baseY + spec.tread, z: z + spec.r * (oz*c + tz*s) };
  };
  const inR = (px,pz,r) => (px-x)**2 + (pz-z)**2 <= r*r;
  function surface(px, pz, layer, margin = 0.12) {
    // “Where would I stand from shore?” must never snap a swimmer up to a higher coil.
    if (!Number.isFinite(layer)) return null;
    const dx=px-x, dz=pz-z, r2=dx*dx+dz*dz;
    if (r2 > (d.runR+1.1)**2 || r2 < (d.inner-0.12)**2) return null;
    const r = Math.sqrt(r2);
    let best = null, distance = 0.83;
    if (r >= d.inner - 0.06 && r <= d.outer + 0.03 && Math.abs(layer-topY) < distance) {
      best = { y: topY, kind: 'gallery', p: 1 };
      distance = Math.abs(layer-topY);
    }
    const a = (Math.atan2(dx*tx+dz*tz,dx*ox+dz*oz)+TAU)%TAU / TAU;
    // Include the 0/1 edge in the adjacent winding so the top hatch cannot be missed.
    for (let turn = -1; turn <= d.turns; turn++) {
      const p = (turn+a)/d.turns;
      if (p < -0.003 || p > 1.003) continue;
      // In the hatch's overlapping final tread the solid gallery is the higher surface.
      if (p >= 0.99 && best?.kind === 'gallery') continue;
      const q = spiralSection(d,p), y = baseY + q.tread, delta = Math.abs(layer-y);
      if (Math.abs(r-q.r) > q.half-margin || delta >= distance) continue;
      best = { y, kind: 'stair', p: clamp(p,0,1) }; distance = delta;
    }
    return best;
  }
  const deck = (px,pz,layer) => surface(px,pz,layer)?.kind === 'gallery';
  function blocked(px,pz,fx,fz,layer) {
    if (fx == null || fz == null) return null;
    const a = surface(fx,fz,layer), b = surface(px,pz,layer);
    if (a && b) {
      if (Math.abs(b.y-a.y) > 0.46) return true;
      // Gallery rails are continuous outside the actual entrance gap.
      if (a.kind !== b.kind && Math.min(a.p,b.p) < 0.983 && Math.max(a.p,b.p) === 1) return true;
      return false;
    }
    if (a) return a.y <= baseY + 0.25 ? null : true;
    if (b) return b.y <= baseY + 0.46 && layer >= baseY - 0.30 ? false : true;
    return null;
  }
  function camera(out,hx,hy,hz) {
    if(hy<baseY+.5 || hy>topY+4.2 || !inR(hx,hz,d.baseLand+1.8)) return;
    const r = hy >= topY+1.4 ? d.lanternR+0.16
      : hy >= topY ? d.railR+0.04
      : d.bodyR + 0.25 - d.bodyR*0.34*clamp((hy-baseY)/d.floor,0,1);
    const ax=hx-x,az=hz-z,dx=out.x-hx,dz=out.z-hz,A=dx*dx+dz*dz,B=ax*dx+az*dz,C=ax*ax+az*az-r*r;
    const disc=B*B-A*C;
    if (A<=.0001 || C<0 || B>=0 || disc<=0) return;
    const t=(-B-Math.sqrt(disc))/A;
    if(t<1){const k=Math.max(0,t-.09/Math.sqrt(A));out.set(hx+dx*k,hy+(out.y-hy)*k,hz+dz*k);}
  }
  return { base, top, point, surface, deck, blocked, camera };
}
