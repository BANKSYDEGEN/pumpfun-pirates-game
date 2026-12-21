// Island metres. Keep the indexed survey used for terrain stamps, legacy
// editor pieces and Lamplighter distinct from the walk over the new decks.
import { gallowsTrailZ } from './gallowsLookout.js';
import { HUB_PAVED } from './plateauHub.js';

const sm=(a,b,x)=>{ const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t); };
const TRAIL_A = [[-435,-84], [-428, -100], [-380, -170], [-292, -262], [-170, -330], [-20, -400], [110, -330], [230, -262], [300, -150], [190, -100], [44, -149], [26, -151], [17, -150], [16, -144], [16, -110], [16, -82], [16, -56], [10, -44], [-30, -32], [-120, -40], [-300, -64]];

export function crimsonSurvey(catmull,RB_ON=true) {
  const points=catmull(TRAIL_A,true,3);
  // D3 south: the Catmull-Rom connector looped onto its cutting wall between
  // these exact junction nodes. Walk the existing carved floor instead; keep
  // the same sample count and both junctions for consumers of trail indices.
  {
    const a = points.findIndex(([x,z]) => x === 44 && z === -149);
    const b = points.findIndex(([x,z]) => x === 17 && z === -150);
    for (let i=a+1; a>=0 && i<b; i++) {
      const t=(i-a)/(b-a), x=44-27*t, rampZ=-150.6+(x-17)*2/29;
      const joint=sm(0,.15,t)*(1-sm(.82,1,t));
      points[i][0]=x;
      points[i][1]=(-149-t)*(1-joint)+rampZ*joint;
    }
  }
  // [v220] BANKSY 3:57 PM "fix the trail on that end of rope bridge to the next rope bridge": between the north rope-bridge cutting's ends (RAMPS
  // [15, -46] -> [-32, -31.6], an 8 m floor through the ridge) trail A's spline bowed 3-4 m off the floor onto both cutting walls (two 5 m humps
  // in the walk + the paint / kerbs up the rock). With the roundabout on, those trail points sit on the cutting's centre line (eased in / out over
  // 6 m at each end; same point count, so nothing indexed by trail A moves). &roundabout=0 = the old line exactly.
  if (RB_ON) { const ax = 15, az = -46, bx = -32, bz = -31.6, L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
    for (const p of points) { const t = (p[0] - ax) * ux + (p[1] - az) * uz, lat = -(p[0] - ax) * uz + (p[1] - az) * ux; if (t < 1 || t > L - 1 || Math.abs(lat) > 6) continue;
      const w = Math.min(1, (t - 1) / 6, (L - 1 - t) / 6); p[0] -= -uz * lat * w; p[1] -= ux * lat * w; }
    // + the turn at the cutting's east end onto D3's north steps (x 16): the spline cut the inside corner over the slot's west wall (a ridge); it
    // now runs out along the cutting floor to the head of the steps, then straight down them
    const Q = [[9.9, -44.35], [14.6, -44.2], [16, -45.2], [16, -50.5]], near = (x, z) => { let b = null; for (let i = 1; i < Q.length; i++) { const [ax2, az2] = Q[i - 1], [bx2, bz2] = Q[i], dx = bx2 - ax2, dz = bz2 - az2, t = Math.max(0, Math.min(1, ((x - ax2) * dx + (z - az2) * dz) / (dx * dx + dz * dz))), px = ax2 + dx * t, pz = az2 + dz * t, d = Math.hypot(x - px, z - pz); if (!b || d < b[2]) b = [px, pz, d]; } return b; };
    for (const p of points) if (p[0] > 9.8 && p[0] < 16.5 && p[1] > -50.6 && p[1] < -43.2) { const [px, pz] = near(p[0], p[1]); const c = Math.hypot(px - 16, pz + 45.2) < 2.85 ? [16, -45.2] : [px, pz]; p[0] = c[0]; p[1] = c[1]; } }   // (the spline point nearest the turn sits ON the turn: the 3 m chords don't cut it)
  for (const p of points) p[1]=gallowsTrailZ(p[0],p[1]);
  // A bend in a narrow span sent a shoulder into the north tower.
  // Centre the trail on the 2.7 m deck, including both aprons.
  for (const p of points) {
    if (Math.abs(p[0]-16)<.8 && p[1]>=-145 && p[1]<=-48) p[0]=16;
  }
  return points;
}

export const CLIMB_BEZIER = [[-428.5,-100],[-414.6,-101.68],[-417.76,-116.58],[-413.49,-123.34]];
const stair = Array.from({length:33},(_,i)=>{
  const t=i/32,m=1-t,[a,b,c,d]=CLIMB_BEZIER;
  return [0,1].map(j=>m*m*m*a[j]+3*m*m*t*b[j]+3*m*t*t*c[j]+t*t*t*d[j]);
});

// Replace the gate loop through a shop, the valley dead end beneath the
// high bridge and the chord across the fountain. No terrain under a span
// is raised or painted to match the cartographic line.
export function crimsonWalk(points) {
  const depart=points.findIndex(([x,z])=>x>-413.49&&z<=-123.34);
  const arrive=points.findIndex(([x,z],i)=>i>depart&&x<=-259.5&&z>-70);
  return [
    points[0],[-432,-89],[-431.25,-94],[-431.25,-98],[-430.65,-99.74],
    ...stair,...points.slice(depart,arrive),...HUB_PAVED.slice().reverse(),
    [-282,-72],[-403.3,-84],[-409,-84],[-412,-88.5],[-416,-92],
    [-420.5,-92.6],[-425,-91.75],[-430,-87.5],points[0]
  ];
}
