// Trail A's existing D2 Gates stay in place. Softer profiled shoulders
// connect the same summit to the two valley ends (east extends past the
// previous steep step at x158). Heights are Foot-world, not saved paint.
export const GALLOWS_STEPS = [[69,-357.2,25.4,106,-332.4,52],[158,-306.4,30.6,124,-322.2,52]];
export const GALLOWS_TRAILS = [
  [[54.59,-368.22,25.4],[64.9,-360.9,24.9],[72.8,-354.5,27.5],[85.0,-346.0,36],[94,-341.2,42.3],[98.4,-340.25,45.5],[102.7,-336.7,48.9],[106.2,-332.4,50.7],[112.7,-328.5,51.8]],
  [[176.46,-297.27,15.84],[170.5,-300.2,17.35],[161.0,-304.9,23.7],[151.0,-309.4,31.2],[141.8,-313.9,38.6],[135.1,-317.9,43.75],[131.4,-321.0,46.25],[127.6,-321.9,48.9],[124.2,-322.3,51.25],[118.0,-324.8,51.8]],
];
const ROAD = [...GALLOWS_TRAILS[0], ...GALLOWS_TRAILS[1].slice().reverse()];
// Keep every original Trail A sample index; shift only the Gallows segment
// laterally to match the visible grade and actually clear its ruined columns.
export function gallowsTrailZ(x,z){
  if(x<ROAD[0][0]||x>ROAD.at(-1)[0]||z> -285||z< -375) return z;
  for(let i=1;i<ROAD.length;i++)if(x<=ROAD[i][0]){
    const [a,b]=ROAD[i-1],[c,d]=ROAD[i];
    return b+(d-b)*(x-a)/(c-a);
  }
  return z;
}
export const GALLOWS_SPUR = [[115.85,-326.45],[117.91,-323.88],[119.2,-320.55],[119.2,-316.50]];
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const inGallows=(x,z)=>x>25&&x<203&&z>-397&&z<-274;
function closest(x,z,P) {
  let distance=Infinity, height=0, along=0,total=0;
  for(let i=1;i<P.length;i++){
    const [ax,az,ay=0]=P[i-1],[bx,bz,by=0]=P[i],dx=bx-ax,dz=bz-az,l=Math.hypot(dx,dz);
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(l*l))),d=Math.hypot(x-ax-dx*t,z-az-dz*t);
    if(d<distance){distance=d;height=ay+(by-ay)*t;along=total+l*t;}
    total+=l;
  }
  return { distance,height,along,total };
}
export function gallowsGrade(x,z,h) {
  if(!inGallows(x,z)) return h;
  for(const P of GALLOWS_TRAILS){
    const o=closest(x,z,P),w=(1-smooth(3.65,14.5,o.distance))*smooth(0,6,o.along)*smooth(0,6,o.total-o.along);
    // Sculpt a low sloped verge beside the path, not a cut projected up a wall.
    const shoulder=smooth(3.7,12,o.distance)*1.12;
    h+= (o.height+shoulder-h)*w;
  }
  return h;
}
const NO_GALLOWS_SURFACE=Object.freeze([0,0]);
export function gallowsSurface(x,z,sl=0) {
  if(!inGallows(x,z))return NO_GALLOWS_SURFACE;
  const a=closest(x,z,GALLOWS_TRAILS[0]).distance,b=closest(x,z,GALLOWS_TRAILS[1]).distance,
    s=closest(x,z,GALLOWS_SPUR).distance;
  const d=Math.min(a,b), track=Math.max((1-smooth(2.1,4.7,d))*.88,(1-smooth(1.28,2.85,s))*.9);
  return [track,(1-smooth(15,32,d))*smooth(.25,.70,sl)];
}
// Blackwake's old signal post on the dry southeast shoulder of Gallows Hill.
// Independent of mission POIs: the searchable lantern, cache and cipher stay at the gallows.
export const GALLOWS_LOOKOUT = Object.freeze({ x: 119.2, stairIn: -316.5, stairOut: -312.3, end: -307.1, half: 2.5, stairHalf: 1.35 });
export function addGallowsLookout({ H, addBox, addDeck, W, box, cyl, M, k, low }) {
  const { x, stairIn, stairOut, end, half, stairHalf } = GALLOWS_LOOKOUT;
  const base = H(x, stairIn), top = base + 1.68;
  const steps = 8, len = (stairOut - stairIn) / steps;
  const stone = 0x8a847a, trim = 0xb4a597, shadow = 0x6b655d, moss = 0x646a51;
  const timber = 0x735843, bronze = 0x785237, amber = 0xdaaf73;
  const block = (px, y, z, w, h, d, color = stone, mat = 11, yaw = 0) => W(k, box(w, h, d), color, mat, M(px, y, z, yaw), false);
  const round = (y, z, rt, rb, h, color, mat) => W(k, cyl(rt, rb, h, 8), color, mat, M(x, y, z), false);

  const prof = Array.from({ length: steps }, (_, i) => base + (top - base) * (i + 1) / steps);
  addDeck({ id: 'gallows_signal_stairs', x, z: (stairIn + stairOut) / 2, hw: stairHalf, hl: (stairOut - stairIn) / 2, y: base, ya: base, yb: top, prof });
  addDeck({ id: 'gallows_signal_platform', x, z: (stairOut + end) / 2, hw: half, hl: (end - stairOut) / 2, y: top });

  for (let i = 0; i < steps; i++) {
    const z = stairIn + (i + 0.5) * len, bottom = base - 0.35, h = prof[i] - bottom;
    block(x, bottom + h / 2, z, 2 * stairHalf, h, len + 0.012, i % 3 ? stone : trim);
  }
  // The walls are backing/rail, not an invisible collision volume over the walkable floor.
  const mid = (stairOut + end) / 2, depth = end - stairOut;
  block(x, base + 0.58, mid, 2 * half, top - (base - 0.52) - 0.2, depth, shadow, 3);
  block(x, top - 0.14, mid, 2 * half, 0.28, depth, stone, 3);
  // Three flush direction bands lead through the landing into the sightline.
  // Keep them below a boot sole; the physical platform remains one deck.
  for(let i=0;i<3;i++)block(x,top+.009,stairOut+.58+i*.65,1.8+.32*i,.022,.23,i===1?shadow:trim,3);
  block(x,top+.78,end-.18,2*half-.12,.14,.46,trim,3);
  for (const s of [-1, 1]) {
    const sx = x + s * (half - 0.16), tx = x + s * (stairHalf + 0.12);
    block(sx, top + 0.38, mid, 0.32, 0.76, depth, s>0?stone:moss, 3);
    addBox(sx, mid, 0.34, depth, 0);
    block(sx, top + 0.82, end - 0.65, 0.48, 0.18, 1.3, trim);
    for (const [z, y] of [[stairIn + 0.35, prof[0]], [stairOut - 0.25, top]]) {
      block(tx, y - 0.12, z, 0.34, 1.9, 0.42, s === 1 ? stone : moss);
    }
    addBox(tx, (stairIn + stairOut) / 2, 0.32, stairOut - stairIn, 0);
    // Flanking stones protect the narrow ascent; the broad landing is open in its center.
    block(tx, base + 0.46, stairIn + 1.55, 0.32, 1.4, 2.65, stone);
    block(tx, base + 0.79, stairOut - 0.65, 0.32, 1.92, 1.3, stone);
    const shoulder = x + s * (half + stairHalf) / 2;
    block(shoulder, top - 0.02, stairOut + 0.16, half - stairHalf, 1.63, 0.34, stone);
    addBox(shoulder, stairOut + 0.16, half - stairHalf, 0.34, 0);
  }
  block(x, top + 0.38, end - 0.16, 2 * half, 0.76, 0.32, stone);
  addBox(x, end - 0.16, 2 * half, 0.36, 0);
  const lampZ = end - 0.63;
  // Closed, unlit shutter lantern perched on the ruined south parapet: no flame or extra light.
  block(x, top + 0.92, lampZ, 0.98, 0.45, 0.96, shadow);
  round(top + 1.22, lampZ, 0.34, 0.40, 0.16, bronze, 2);
  block(x, top + 1.56, lampZ, 0.52, 0.52, 0.52, timber, 2);
  block(x, top + 1.62, lampZ - 0.269, 0.29, 0.16, 0.025, amber, 12);
  round(top + 1.93, lampZ, 0.06, 0.44, 0.31, bronze, 2);
  addBox(x, lampZ, 0.98, 0.96, 0);

  if (!low) {
    for (const s of [-1, 1]) for (let j = 0; j < 4; j++) {
      const z = stairOut + 0.8 + 1.06 * j, sx = x + s * (half - 0.18);
      block(sx, top + 0.51 + (j % 2) * 0.11, z, 0.35, 0.16, 0.8, j % 3 ? moss : trim);
    }
    // Recessed iron shutter slats, visible on the approach.
    for (let i = 0; i < 3; i++) block(x - 0.12 + i * 0.12, top + 1.62, lampZ - 0.286, 0.035, 0.25, 0.025, bronze, 2);
  }
}
