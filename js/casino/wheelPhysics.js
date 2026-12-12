// [Emerly v657] LIVE ROULETTE ball physics (BANKSY t2928u "make it natural"): a real simulated trajectory, not keyframed hops.
// The ball runs the outer track against the wheel, slowing with rolling friction + air drag (smooth, no ramps), the wall's curve lets it
// sink as it slows (centripetal balance), it rolls down the cone under gravity, glances off the diamond deflectors, then drops onto the
// spinning pocket ring where every fret it meets throws it into a damped parabola (e = 0.5 per landing, so the hops shrink) until it
// rattles to rest in one pocket. Everything runs in the inertial frame in polar coordinates; the pocket contacts use the wheel's rotating
// frame (pocket = floor((ball angle - wheel angle) / pitch)).
// DETERMINISTIC: the round number is the seed and the integrator uses only + - * / sqrt floor (IEEE exact, no sin / cos / exp), so every
// device simulates the same path. The server's number picks the wheel's phase tweak "delta" (found by trying deltas, smallest first):
// the wheel is nudged by delta radians (smoothly, over 7 s, while the ball is still on the track, undone again after the ball rests; usually 0),
// so the unsteered ball ends in the server's pocket. Nothing is steered or teleported at the end. Late joiners sample the same path.
export const TAU = Math.PI * 2, POCK = TAU / 37, G = 9.81;
export const R_C = 0.43, R_P = 0.36, R_HUB = 0.30, R_WALL = 0.565, BALL_R = 0.02, H_FLOOR = 0.022;
export const T_LAUNCH = 1.4, T_END = 14.4, T_REST_MAX = 13.6, HZ = 120, DT = 1 / 360;
const WALL_K = 547, WALL_D0 = 0.45, SLOPE0 = 0.3, DRAG_A = 0.13, DRAG_B = 0.0083, CR_WALL = 7, KF = 250, CR_FLOOR = 4, KP = 45, CG = 0.8, COUL = 0.12;
const E_Z = 0.8, E_T = 0.86, FRET_H = 0.012, KAPPA = 0.55, DEFL_R = 0.465, DEFL_HIT = 0.03, E_D = 0.55;
export const WHEEL_BASE = { n: 3, m: 1000, B0: 0.5 };   // wheel: constant part + the spin-up bump (smooth), net turn per round is a whole number of 1/4096 turns
const TR = 4, TF = 16, BNET = WHEEL_BASE.B0 * (TR / 2 + TF / 2);
export const OMEGA_C = (TAU * WHEEL_BASE.n + TAU * WHEEL_BASE.m / 4096 - BNET) / 43;

const cl = (u) => (u < 0 ? 0 : u > 1 ? 1 : u), sm = (u) => { u = cl(u); return u * u * (3 - 2 * u); }, smI = (u) => { u = cl(u); return u * u * u - u * u * u * u * 0.5; };
// wheel angle (rad, world) at t seconds into round "round"; delta = the pocket-phase tweak (0 when unknown)
export function rotorAt(round, t, delta = 0) {
  const k = ((round % 4096) * WHEEL_BASE.m) % 4096, C = TAU * k / 4096;
  let b = 0; if (t > 16) { if (t <= 20) b = WHEEL_BASE.B0 * TR * smI((t - 16) / TR); else if (t <= 36) b = WHEEL_BASE.B0 * (TR * 0.5 + TF * ((t - 20) / TF - smI((t - 20) / TF))); else b = BNET; }
  const tau = t - 20, d = tau < 2.5 ? 0 : tau < 9.5 ? sm((tau - 2.5) / 7) : tau < 16 ? 1 : 1 - sm((tau - 16) / 7);
  return C + OMEGA_C * t + b + delta * d;
}
export function rng(seed) { let x = (seed | 0) || 1; return () => { x = Math.imul(x ^ (x >>> 15), 1 | x); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; }; }
const slope = (r) => { const d = r > WALL_D0 ? r - WALL_D0 : 0; return SLOPE0 + WALL_K * d * d; };
export function surfaceH(r) { if (r <= R_C) return H_FLOOR; const d = r > WALL_D0 ? r - WALL_D0 : 0; return H_FLOOR + 0.235 * (SLOPE0 * ((r < WALL_D0 ? r : WALL_D0) - R_C) + WALL_K * d * d * d / 3); }
const reqRadius = (s) => { let lo = R_C, hi = R_WALL; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (m * s * s > G * slope(m)) lo = m; else hi = m; } return (lo + hi) / 2; };   // where the track holds a ball of this speed

// the seed part of the launch (independent of the number and of anyone's history)
export function launchOf(round) { const r = rng((round ^ 0x5bd1e995) | 0); const s0 = 6.8 + r() * 1.0, phiL = r() * TAU; return { s0, phiL, r0: reqRadius(s0) }; }

// a tiny cloneable PRNG (state in an object): the same integer arithmetic as rng()
const nxt = (o, k) => { let x = o[k]; x = Math.imul(x ^ (x >>> 15), 1 | x); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); o[k] = x | 0 || 1; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
const wrapPi = (a) => a - TAU * Math.floor((a + Math.PI) / TAU);
const NSAMP = Math.floor((T_END - T_LAUNCH) * HZ) + 1, STEPS = Math.round((T_END - T_LAUNCH) / DT);

// advance the ball from the state S (mutated) to the end, or (prefix) until it is about to reach the pocket ring (no frets met yet, so the
// prefix is the same for every candidate). fx = the fret randomness (the micro-variation of every real bounce), dx = the deflectors'.
function advance(S, round, delta, prefix) {
  const rot = (t) => -rotorAt(round, 20 + t, delta), out = S.out; let rf = rot(T_LAUNCH + S.st * DT);
  for (; S.st <= STEPS; S.st++) {
    const tau = T_LAUNCH + S.st * DT;
    if (prefix && S.r < R_C + 0.02 && S.z === 0 && S.zd === 0) return true;   // about to meet the frets
    if (S.st % 3 === 0 && S.nextOut < NSAMP) { const o = S.nextOut * 3; out[o] = S.ph; out[o + 1] = S.r; out[o + 2] = surfaceH(S.r) + S.z; S.nextOut++; }
    if (S.st === STEPS) break;
    const rf2 = rot(tau + DT), rfd = (rf2 - rf) / DT, air = S.z > 0 || S.zd > 0; let { r, rd, ph, s, z, zd } = S, rdd, sd;
    if (air) { rdd = r * s * s; sd = -2 * rd * s / r; }
    else if (r >= R_C) { const sl = slope(r); rdd = (r * s * s - G * sl - CR_WALL * rd) / (1 + sl * sl); sd = -2 * rd * s / r - (DRAG_A + DRAG_B * s * s); }
    else { const xi = (rf - ph) / POCK, i = Math.floor(xi + 0.5), dlt = ph - (rf - i * POCK), w = s - rfd; rdd = r * s * s - KF * (r - R_P) - CR_FLOOR * rd; sd = -2 * rd * s / r - KP * dlt - CG * w - (w > 0 ? COUL : -COUL) * (w > 0.02 || w < -0.02 ? 1 : 0) - (w < 0.8 && w > -0.8 ? 4 * w : 0); }   // rolling friction: constant + viscous, firmer at low speed so the rattle ends
    let landed = false;
    if (air) { zd -= G * DT; z += zd * DT; if (z <= 0) { z = 0; landed = true; } }
    rd += rdd * DT; s += sd * DT; r += rd * DT; const phPrev = ph; ph += s * DT;
    if (landed) { const vin = -zd; if (vin < 0.12) zd = 0; else { zd = E_Z * vin; S.bounces++; if (r < R_C) s += (nxt(S, 'fx') - 0.5) * 1.6 * vin / r; } s = rfd + (s - rfd) * 0.85; }   // landing on the pocket floor: an uneven, sideways kick
    if (r > R_WALL) { r = R_WALL; if (rd > 0) rd = -rd * 0.3; }
    if (r < R_HUB) { r = R_HUB; if (rd < 0) rd = -rd * 0.3; }
    if (z < BALL_R && r > 0.42 && r < 0.5) for (let k = 0; k < 8; k++) {   // the 8 diamond deflectors on the cone (fixed in the world)
      const dxt = r * wrapPi(ph - k * (TAU / 8)), dxr = r - DEFL_R, d2 = dxt * dxt + dxr * dxr;
      if (d2 < DEFL_HIT * DEFL_HIT && d2 > 1e-12) { const d = Math.sqrt(d2), nr = dxr / d, nt = dxt / d, vn = rd * nr + r * s * nt;
        if (vn < 0) { rd -= (1 + E_D) * vn * nr; s -= (1 + E_D) * vn * nt / r; if (-vn > 0.35) { zd = Math.min(0.6, 0.3 * -vn * (0.5 + nxt(S, 'dx'))); z = 1e-5; S.hops++; } }
        r = DEFL_R + nr * (DEFL_HIT + 1e-4); ph = k * (TAU / 8) + nt * (DEFL_HIT + 1e-4) / r; break; }
    }
    if (r < R_C - 0.004) {   // the frets between the pockets, in the wheel's rotating frame, only below fret height
      if (S.enter < 0) S.enter = tau;
      const x0 = (rf - phPrev) / POCK, x1 = (rf2 - ph) / POCK, i0 = Math.floor(x0 + 0.5), i1 = Math.floor(x1 + 0.5);
      if (i0 !== i1 && z < FRET_H) {
        const w = s - rfd, v = (w < 0 ? -w : w) * r, edge = i1 > i0 ? i0 + 0.5 : i0 - 0.5;
        ph = rf2 - (edge + (i1 > i0 ? -1e-6 : 1e-6)) * POCK; s = rfd - E_T * (0.6 + 0.8 * nxt(S, 'fx')) * w + (nxt(S, 'fx') - 0.5) * 0.7 * v / r;   // restitution + a little sideways scatter vary per hit
        if (v > 0.1) { zd = Math.min(0.6, KAPPA * v * (0.55 + 0.9 * nxt(S, 'fx'))); z = 1e-5; rd += (nxt(S, "fx") - 0.5) * 0.12 * v; S.hops++; S.lastAct = tau; }
      }
    }
    const w2 = s - rfd; if (z > 0 || zd > 0 || (r < R_C && Math.abs(w2) * r > 0.02) || r >= R_C) S.lastAct = tau;
    S.r = r; S.rd = rd; S.ph = ph; S.s = s; S.z = z; S.zd = zd; rf = rf2;
  }
  return false;
}
function endOf(S, round, delta) {
  const rfE = -rotorAt(round, 20 + T_END, delta), rfE2 = -rotorAt(round, 20 + T_END + DT, delta), xi = (rfE - S.ph) / POCK, ni = Math.floor(xi + 0.5);
  const settled = S.z === 0 && S.zd === 0 && S.r < R_C && Math.abs(S.s - (rfE2 - rfE) / DT) * S.r < 0.004 && S.lastAct < T_REST_MAX && Math.abs(xi - ni) * POCK < 0.002;
  return { samples: S.out, n: NSAMP, pocket: ((ni % 37) + 37) % 37, settled, offs: S.ph - rfE, rEnd: S.r, enter: S.enter, hops: S.hops, bounces: S.bounces, delta, restAt: S.lastAct };
}
const seedOf = (a, b) => ((a * 7919 + b * 104729 + 17) | 0) || 1;
// the part of the path that does not depend on the number (track, spiral, cone): shared by everyone, computed once per round
export function prefixOf(round) {
  const L = launchOf(round), S = { st: 0, r: L.r0, rd: 0, ph: L.phiL, s: L.s0, z: 0, zd: 0, lastAct: T_LAUNCH, hops: 0, bounces: 0, nextOut: 0, enter: -1, out: new Float32Array(NSAMP * 3), dx: seedOf(round, 1), fx: 1 };
  const stopped = advance(S, round, 0, true); S.stopped = stopped; return S;
}
export function finish(pre, round, delta = 0, attempt = 0) {
  const S = { ...pre, out: pre.out.slice(), dx: pre.dx, fx: seedOf(round, 2 + attempt) }; advance(S, round, delta, false); return endOf(S, round, delta);
}
export const simulate = (round, delta = 0, attempt = 0) => finish(prefixOf(round), round, delta, attempt);
// The path whose pocket is the server's. Candidates, in order: wheel tweak 0, then +-0.09, +-0.18 ... rad, 3 bounce-variations each (the
// micro-randomness of the frets). The first that rests in the server's pocket wins; the order is fixed, so every device lands on the same one.
export const DELTAS = (() => { const d = [0]; for (let k = 1; k <= 56; k++) d.push(k * 0.09, -k * 0.09); return d; })();   // 0, +-0.09, +-0.18 ... +-5.04 rad
export const ATTEMPTS = 3;
export function solver(round, idx, pre = prefixOf(round)) {   // steppable (budget by candidates) so a phone never stalls a frame
  let di = 0, at = 0, done = null, tries = 0;
  return { get done() { return done; }, get tries() { return tries; }, pre,
    step(maxN = 4) { for (let n = 0; n < maxN && !done; n++) {
      if (di >= DELTAS.length) { done = { failed: true }; break; }
      const p = finish(pre, round, DELTAS[di], at); tries++;
      if (p.settled && p.pocket === idx) { p.tries = tries; done = p; } else if (++at >= ATTEMPTS) { at = 0; di++; } }
      return done; } };
}
export function solve(round, idx) { const sv = solver(round, idx); while (!sv.step(8)); return sv.done.failed ? null : sv.done; }
