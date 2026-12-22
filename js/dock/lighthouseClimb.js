// The causeway and island lights each have a walkable exterior spiral. The meshed treads
// and the layer-aware ground query use the same dimensions in both tiers.
const TAU = 2 * Math.PI;
const clamp = (p, a, b) => Math.max(a, Math.min(b, p));
export function lighthouseGallery(height = 20, yaw = 0, site = null) {
  const bodyR = 0.16 * height + 0.2;
  const lanternR = bodyR * 0.66 * 0.82, railR = bodyR * 0.66 + 0.95;
  const floor = height + 1.86 + (site?.rise || 0), steps = Math.ceil(floor / 0.23);
  const runR=bodyR+(site ? 3.40 : 2.70), baseLand=site ? runR+2.45 : bodyR+4.48;
  const approach=site&&Number.isFinite(site.entryY)?{r0:runR-.24,flat:runR+.88,r1:baseLand,half:.91,y0:.183,y1:site.entryY}:null;
  return { yaw, bodyR, floor, lanternR, railR, inner: lanternR + 0.25, outer: railR - 0.13,
    gap: approach?.32:.24, baseLand, runR, topLand: railR - 0.43, turns: 2, steps, ...(approach?{approach}:{}) };
}

export function spiralSection(d, p) {
  p = clamp(p,0,1);
  // The last two treads swing inward to meet the opening. Do not sit underneath the
  // flat gallery for several treads: a stationary descent would otherwise catch on its edge.
  const turnIn=d.approach?.875:.83;
  const end = clamp((p-turnIn)/(1-turnIn),0,1) ** 2;
  const r = d.runR + (d.topLand - d.runR) * end, half = 0.86 - 0.32 * end;
  return { a: d.yaw + p * TAU * d.turns, r, half, y: d.floor * p, tread: Math.max(d.approach?.y0 ?? .032, d.floor * (Math.floor(p * d.steps + 1e-7) / d.steps)) };
}

export const shoreStepY=(d,r)=>d.y0+(d.y1-d.y0)*clamp((r-d.flat)/(d.r1-d.flat),0,1);

export function lighthouseWalk(tower) {
  if (!tower?.userData.gallery) return null;
  // The first walk query can precede rendering or the optional static freeze.
  tower.updateWorldMatrix?.(true,false);
  const d = tower.userData.gallery, m = tower.matrixWorld.elements;
  const x = m[12], z = m[14], baseY = m[13], topY = baseY + d.floor;
  const c = Math.cos(d.yaw), s = Math.sin(d.yaw);
  const ox = m[0] * c - m[8] * s, oz = m[2] * c - m[10] * s;
  const tx = -m[0] * s - m[8] * c, tz = -m[2] * s - m[10] * c;
  const at = (r, y) => ({ x: x + ox * r, y, z: z + oz * r });
  const base = at(d.baseLand, baseY+(d.approach?.y1??0)), top = at(d.topLand, topY);
  const point = (p) => {
    const spec = spiralSection(d,p), a = spec.a - d.yaw, c = Math.cos(a), s = Math.sin(a);
    return { x: x + spec.r * (ox*c + tx*s), y: baseY + spec.tread, z: z + spec.r * (oz*c + tz*s) };
  };
  const inR = (px,pz,r) => (px-x)**2 + (pz-z)**2 <= r*r;
  function surface(px, pz, layer, margin = 0.12) {
    // “Where would I stand from shore?” must never snap a swimmer up to a higher coil.
    if (!Number.isFinite(layer)) return null;
    const dx=px-x, dz=pz-z, r2=dx*dx+dz*dz, land=d.approach;
    const along=dx*ox+dz*oz, across=dx*tx+dz*tz;
    if(land&&along>=land.r0-.015&&along<=land.r1+.015&&Math.abs(across)<=land.half-margin){
      const y=baseY+shoreStepY(land,along);
      if(Math.abs(layer-y)<.52)return {y,kind:'approach',p:0};
    }
    if (r2 > (d.runR+1.1)**2 || r2 < (d.inner-0.12)**2) return null;
    const r = Math.sqrt(r2);
    let best = null, distance = 0.83;
    // Inside the swept stair opening the gallery slab covers part of the
    // last tread. Stand on the slab here, keeping the cap on the rest of the rail.
    const opening=d.approach && along>0 && across<=0 && across >= -along*Math.tan(.01*TAU*d.turns);
    const deckEdge=opening?d.railR+.08:d.outer+.03;
    if (r >= d.inner - 0.06 && r <= deckEdge && Math.abs(layer-topY) < distance) {
      best = { y: topY, kind: 'gallery', p: 1 };
      distance = Math.abs(layer-topY);
    }
    const a = (Math.atan2(across,along)+TAU)%TAU / TAU;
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
    if(b?.kind==='approach')return Math.abs(layer-b.y)>.32;
    if (b) return b.y <= baseY + 0.46 && layer >= baseY - 0.30 ? false : true;
    return null;
  }
  function climb(px,pz,py,dx,dz) {
    const from=surface(px,pz,py);
    if(!from||Math.abs(from.y-py)>.30||from.kind==='approach'||from.y<baseY+1.35)return null;
    const ax=px-x,az=pz-z,r=Math.hypot(ax,az);
    if(r<.01||(dx*ax+dz*az)/r<.67)return null;
    // The spiral overlaps itself in plan view. Only the exact floor under
    // these feet owns the edge; never snap onto another winding.
    const edge=from.kind==='gallery'?d.railR+.05:(q=>q.r+q.half)(spiralSection(d,from.p));
    if(r<edge-.98||r>edge+.16)return null;
    const n=ax*dx+az*dz;
    const atR=radius=>-n+Math.sqrt(Math.max(0,n*n+radius*radius-r*r));
    const seam=atR(edge+.03),end=atR(edge+.58);
    if(end<=.15||end>1.68||seam<0)return null;
    const eX=px+dx*end,eZ=pz+dz*end;
    if(surface(eX,eZ,py)||surface(eX,eZ,py+1.14))return null;
    if(!blocked(eX,eZ,px,pz,py))return null; // the stairs' legitimate opening stays normal
    return {x:eX,z:eZ,top:from.y+1.18,land:null,
      contactX:px+dx*seam,contactZ:pz+dz*seam,id:'lighthouse'};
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
  return { base, top, point, surface, deck, blocked, climb, camera };
}

// Groups are spatially disjoint. Preserve the first tower's public
// debug base/top/point but dispatch all actual queries to nearby towers.
export function lighthouseWalks(towers){
  const active=[], named=new Map();
  for(const tower of towers||[]){
    const walk=lighthouseWalk(tower); if(!walk)continue;
    active.push(walk);
    if(tower.name?.startsWith('lighthouse_'))named.set(tower.name.slice('lighthouse_'.length),walk);
  }
  if(!active.length)return null;
  return {...active[0],towers:active, byId:id=>named.get(id)??null,
    surface(x,z,y,m){for(const tower of active){const v=tower.surface(x,z,y,m);if(v)return v;}return null;},
    deck(x,z,y){for(const tower of active){if(tower.deck(x,z,y))return true;}return false;},
    blocked(x,z,px,pz,y){for(const tower of active){const v=tower.blocked(x,z,px,pz,y);if(v!==null)return v;}return null;},
    climb(x,z,y,dx,dz){for(const tower of active){const plan=tower.climb(x,z,y,dx,dz);if(plan)return plan;}return null;},
    camera(out,x,y,z){for(const tower of active)tower.camera(out,x,y,z);}};
}
