import { dressDistrict } from '../courtFinish.js';
import { villageGarden } from '../courtGarden.js';
// Four owner-linked houses on Lantern Lane. The public court, the stair
// landing and private garden walks are paint only. ?cottageCourt=0 restores
// the former art and Build Mode numbering. ?cottages=0 disables this cell.
import * as THREE from 'three';
import { roofBand } from '../climbTops.js';
import { houseFrame, buildHouse } from './cottageArchitecture.js';
import { palms } from './cottagePlanting.js';
import { dressCourt } from './cottageCourt.js';
import { local, courtOn, walksFor, walkClearance, seats, lamps } from './cottageWalks.js';
import { Kit, M, box, cyl, hash, W, C } from './common.js';

export const COTTAGES_ON = !(typeof location !== 'undefined' && /[?&]cottages=0(&|$)/.test(location.search));

// Marker anchors (foot world) — village sits around these, markers themselves are hidden.
export const LIVE_MARKERS = [
  { id: '+mw2osffcajh8', x: -380, y: 7.65, z: -146, ry: -1.05 },
  { id: '+mw2oslf9ghm9', x: -373, y: 7.57, z: -134, ry: -1.05 },
];

// Colonial palette — plaster chromaticities stay distinct from stone so libTex rules don't collide.
const ROOFS = [0xc8552e, 0xb8472a, 0xd2693a, 0xa94428];
const PLASTER = [0xfbf1dc, 0xf3d6a4, 0xe8c9a0, 0xf0e6d0]; // cream / ivory / sand / warm ivory
const SHUTTER = [0x3b6078, 0x566a50, 0x3b6a64, 0x8c5145]; // slate, sage, sea green, brick red
const ENTRY_WOOD = [0x795137, 0x664733, 0x7a5740, 0x895f40];
const ENTRY_TRIM = [0x978875, 0xa09279, 0x89877c, 0xa99582];
const brass = 0xa58a51, iron = 0x423c34;
const shade = (hex,k) => {
  const c = n => Math.round(Math.min(255,(hex >> n & 255)*k));
  return (c(16)<<16)|(c(8)<<8)|c(0);
};
const face = (k,w,h,x,y,z,color,mat=0) => k.add(new THREE.PlaneGeometry(w,h),color,{m:M(x,y,z),outline:false,mat});
// These surface details ride the original editable piece. Never renumber the authored
// geometry (terrain overrides reference those stable p### piece IDs).
const surface = (k,fn) => k.detail('p'+(k.pn-1),fn);

function shutter(k,x,y,z,yaw,color) {
  W(k,box(.55,1.5,.06),shade(color,.77),M(x,y,z,yaw),false);
  surface(k,()=>k.at(M(x,y,z,yaw),()=>{
    face(k,.44,1.35,0,0,.033,color,2);
    for(let i=0;i<5;i++)face(k,.42,.032,0,-.52+i*.26,.036,shade(color,i%2?.63:.68));
    for(const sy of [-1,1])face(k,.47,.065,0,sy*.58,.039,shade(color,1.18),2);
    for(const sy of [-1,1])face(k,.09,.048,-Math.sign(yaw)*.19,sy*.54,.041,iron);
  }));
}

// Three folded leaf shapes in place of the old glossy balls. One small merged
// piece per sprig; unchanged edit IDs [flower box, three plants] and no textures.
function windowSprig(k,x,y,z,i,large=false) {
  const pos=[], tones=[], size=large?1.18:1;
  for (let leaf=0;leaf<4;leaf++) {
    const a=i*1.6+leaf*2.27, u=Math.cos(a), v=Math.sin(a);
    const h=(.11+(leaf%3)*.034)*size, w=.055*size;
    const base=[0,-.065,0], top=[u*.17*size,h,v*.17*size];
    const ridge=[top[0]*.58,h*.58,top[2]*.58];
    const l=[ridge[0]-v*w,ridge[1]-.013,ridge[2]+u*w];
    const r=[ridge[0]+v*w,ridge[1]-.013,ridge[2]-u*w];
    for (const [verts,hex] of [[[base,l,top],0x405239],[[base,top,r],0x68805a]]) {
      for (const pts of [verts,[verts[0],verts[2],verts[1]]]) for(const point of pts){
        pos.push(...point);tones.push(hex);
      }
    }
  }
  const g=new THREE.BufferGeometry().setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.computeVertexNormals();
  k.add(g,(_,v)=>tones[v],{m:M(x,y,z),outline:false,mat:0});
}
const FH = 3.4;
const PLANKS = 0xc28a55; // weathered porch deck (libTex planks_weathered)
// Dimensions and eave heights are architectural, not collision box sizes.
const MASS = {
  balcony: { w:9, d:8, ground:FH, loft:FH, wx:.25, dz:.12, chim:[.28,.45,-.18] },
  dormer:  { w:8.5, d:7.5, ground:FH*1.15, loft:FH*.7, wx:.15, dz:.08, chim:[-.25,.35,-.20], awning:[3.2,.16,1.9,3.25,.9,.22] },
  gabled:  { w:8.8, d:8.2, ground:FH, loft:FH, wx:.22, dz:.10, chim:[.30,.50,-.15], awning:[4.3,.18,2.5,3.35,1.2,.20] },
  garden:  { w:7.4, d:6.4, ground:FH, loft:.7, wx:.18, dz:.08, chim:[.28,.40,-.15], awning:[3,.14,1.75,2.85,.9,.18] },
};
const upperBase = shape => .55 + shape.ground;
const eaves = shape => upperBase(shape) + shape.loft;
function cottageAwning(k,shape,roof,outline=true) {
  const [w,h,d,y,z,pitch]=shape.awning;
  W(k,box(w,h,d),roof,M(0,y,shape.d/2+z,0,pitch),outline);
}


// Keep the original grading survey beneath the cottages and stone stairs.
// The public walk now bends around the rail at the northwest end.
const laneGrade = [
  [-391.14, -155.97], // SW join on TRAIL_A
  [-384.00, -152.50],
  [-374.50, -147.00],
  [-367.50, -137.00], // east bulge
  [-370.50, -126.50],
  [-382.00, -120.50],
  [-396.00, -118.50],
  [-416.04, -119.28], // original northwest junction
];

// Inner grassy village green (between TRAIL_A WSW and cottage_lane ENE). WELL ≥ 7 m from both.
export const WELL = { x: -391.0, z: -134.0 };
export const GREEN = { x: -392.0, z: -136.0 };

// 4 cottages on the OUTER arc. Each (x,z,ry) is derived from the lane Catmull spline:
//   pos = lanePt + outwardNormal * (2.95 + frontZ)
//   ry  = atan2(-outward.x, -outward.z)  → front door (+local Z) faces the lane
// so every front stoop lands on the outer kerb (~2.95 m from centerline).
export const COTTAGES = [
  // 1 SW: 2-story balcony, blue shutters — front step at 2.95 m from lane CL (outer kerb)
  { id: 'balcony', kind: 'balcony', x: -375.34, z: -157.54, ry: -0.4867, tint: 0, frontZ: 5.40, shut: 0 },
  // 2 SE: 1.5-story Tudor dormer, green shutters
  { id: 'dormer',  kind: 'dormer',  x: -359.48, z: -138.46, ry: -1.3910, tint: 1, frontZ: 5.20, shut: 1 },
  // 3 E/NE: 2-story gabled porch, teal shutters
  { id: 'gabled',  kind: 'gabled',  x: -369.88, z: -115.50, ry: -2.6347, tint: 2, frontZ: 6.30, shut: 2 },
  // 4 NE: 1-story garden cottage, red shutters
  { id: 'garden',  kind: 'garden',  x: -388.99, z: -111.15, ry: -3.0321, tint: 3, frontZ: 4.85, shut: 3 },
];

export const COTTAGE_WALKS = COTTAGES_ON && courtOn ? walksFor(COTTAGES, WELL) : [];
const onWalk = walkClearance(COTTAGE_WALKS);

function glow(k, x, y, z, r = 0.18) {
  k.add(new THREE.SphereGeometry(r, 6, 4), 0xffd36b, { bucket: 'glow', m: M(x, y, z), outline: false });
}
function win(k, x, y, z, sh, lit = true) {
  W(k, box(1.25, 1.6, 0.16), C.WOOD_D, M(x, y, z + 0.04), false);
  k.add(box(0.95, 1.3, 0.08), lit ? 0xffcf6b : 0x2b3d4a, lit ? { bucket: 'glow', m: M(x, y, z + 0.1), outline: false } : { m: M(x, y, z + 0.1), outline: false, mat: 0 });
  W(k, box(0.07, 1.3, 0.05), C.WOOD_D, M(x, y, z + 0.15), false); // muntin |
  W(k, box(0.95, 0.07, 0.05), C.WOOD_D, M(x, y, z + 0.15), false); // muntin —
  W(k, box(1.5, 0.12, 0.35), C.STONE_D, M(x, y - 0.9, z + 0.18), false); // sill → stone_trim
  for (const s of [-1, 1]) shutter(k,x+s*.92,y,z+.3,s*.45,sh);
  // window flowerbox (attached under sill — not free-floating yard clutter)
  W(k,box(1.15,.22,.32),C.WOOD_D,M(x,y-1.15,z+.4),false);
  surface(k,()=>face(k,1.11,.051,x,y-1.075,z+.562,C.WOOD_L,2));
  for(let i=0;i<3;i++)windowSprig(k,x-.34+i*.34,y-1.00,z+.40,i);
}
function door(k, x, y, z, tint) {
  const wood=ENTRY_WOOD[tint], stone=ENTRY_TRIM[tint];
  W(k,box(1.85,2.9,.28),stone,M(x,y+.25,z+.05),false);
  surface(k,()=>{
    for(const sx of [-1,1])for(let i=0;i<5;i++){
      face(k,.213,.306,x+sx*.808,y-.83+i*.47,z+.192,shade(stone, i%2?1.05:.88),3);
    }
    face(k,1.77,.185,x,y+1.36,z+.194,shade(stone,1.15),3);
    face(k,.28,.238,x,y+1.36,z+.198,shade(stone,1.23),3);
  });
  W(k,box(1.35,2.45,.14),wood,M(x,y,z+.14),false);
  surface(k,()=>{
    for(let i=0;i<5;i++){
      const bx=x+(i-2)*.267;
      face(k,.259,2.42,bx,y,z+.212,shade(wood,[.84,1.03,.94,1.12,.89][i]),2);
    }
    for(const sy of [-1,1])face(k,1.29,.11,x,y+sy*.69,z+.217,shade(wood,.70),2);
    for(const sy of [-1,1])face(k,.43,.075,x-.36,y+sy*.67,z+.221,iron);
  });
  W(k,box(.10,.10,.10),brass,M(x+.42,y-.05,z+.24),false);
  W(k,box(1.95,.22,.85),stone,M(x,y-1.35,z+.4),false); // same doorstep bounds
  surface(k,()=>face(k,1.91,.057,x,y-1.27,z+.827,shade(stone,1.17),3));
  W(k, box(0.08, 0.45, 0.25), C.IRON, M(x + 1.15, y + 1.2, z + 0.28), false);
  glow(k, x + 1.15, y + 1.05, z + 0.42, 0.16);
}
function gables(k, w, d, top, rise, wall) {
  const gable = new THREE.BufferGeometry();
  gable.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -d / 2 - 0.1, 0, 0, d / 2 + 0.1, 0, rise - 0.2, 0], 3));
  gable.computeVertexNormals();
  for (const sx of [-1, 1]) {
    const g = gable.clone(); if (sx < 0) g.scale(-1, 1, 1);
    W(k, g, wall, M(sx * (w / 2 + 0.25), top, 0, sx > 0 ? 0 : Math.PI), false);
  }
}
function pitchedRoof(k, w, d, top, roof, roof2, outline = true) {
  const pitch = 0.6, half = d / 2 + 0.9, slab = half / Math.cos(pitch), rise = Math.tan(pitch) * half;
  for (const s of [-1, 1]) W(k, box(w + 1.4, 0.28, slab), roof, M(0, top + rise / 2, s * half / 2, 0, s * pitch), outline);
  W(k, cyl(0.24, 0.24, w + 1.4, 6), roof2, M(0, top + rise + 0.04, 0, 0, 0, Math.PI / 2), false); // ridge beam
  return { pitch, half, rise };
}
function chimney(k, x, y, z) {
  W(k, box(0.9, 2.5, 0.9), C.STONE, M(x, y + 1.25, z));
  W(k, box(1.15, 0.25, 1.15), C.STONE_D, M(x, y + 2.6, z), false);
  W(k, cyl(0.16, 0.18, 0.35, 6), C.STONE_D, M(x, y + 2.9, z), false); // pot
}
// Deep stepped stone plinth (1.8 m below origin) so cottages never float on a slope.
function plinth(k, w, d) {
  W(k, box(w + 1.0, 1.8, d + 1.0), C.STONE_D, M(0, -0.55, 0)); // deep foundation
  W(k, box(w + 0.55, 0.35, d + 0.55), C.STONE, M(0, 0.40, 0), false); // visible plinth course
}

// ---- 1. Balcony cottage: 2-story stone & cream plaster, full-width timber balcony, blue shutters ----
function buildBalcony(k, tint, shut) {
  const wall = PLASTER[tint % PLASTER.length], sh = SHUTTER[shut], roof = ROOFS[tint % 4];
  const shape = MASS.balcony, { w, d } = shape;
  plinth(k, w, d);
  W(k, box(w, FH, d), C.STONE, M(0, 0.55 + FH / 2, 0));
  W(k, box(w + 0.12, 0.22, d + 0.12), C.WOOD_D, M(0, 0.55 + FH - 0.05, 0), false);
  W(k, box(w + 0.25, FH, d + 0.12), wall, M(0, 0.55 + FH + FH / 2, 0));
  // stone corner quoins
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (let i = 0; i < 5; i++)
    W(k, box(0.5, 0.5, 0.5), i % 2 ? C.STONE : C.STONE_D, M(sx * (w / 2 + 0.02), 0.7 + i * 0.65, sz * (d / 2 + 0.02)), false);
  const top = eaves(shape);
  const { rise } = pitchedRoof(k, w, d, top, roof, ROOFS[(tint + 1) % 4]);
  gables(k, w, d, top, rise, wall);
  chimney(k, w * shape.chim[0], top + rise * shape.chim[1], d * shape.chim[2]);
  door(k, 0, 1.7, d / 2, tint);
  win(k, -2.8, 2.45, d / 2, sh, true); win(k, 2.8, 2.45, d / 2, sh, true);
  // full-width timber front balcony
  const by = 0.55 + FH;
  W(k, box(w - 0.6, 0.16, 1.4), PLANKS, M(0, by + 0.08, d / 2 + 0.7));
  W(k, box(w - 0.6, 0.1, 0.1), C.WOOD_D, M(0, by + 1.1, d / 2 + 1.3), false);
  for (let b = -(w - .8)/2, i=0;b <= (w - .8)/2 + .01;b += .38,i++)
    W(k,box(i%7===0?.105:.062,.95,.075),i%7===0?C.WOOD_D:0x95704e,M(b,by+.6,d/2+1.3),false);
  for (const sx of [-1,0,1])W(k,box(.15,.8,.18),C.WOOD_D,M(sx*(w/2-.6),by-.2,d/2+.5,0,.65),false);
  win(k, -2.5, by + 1.85, d / 2, sh, true); win(k, 0, by + 1.85, d / 2, sh, true); win(k, 2.5, by + 1.85, d / 2, sh, true);
  // balcony flower boxes
  for (const sx of [-2.4, 0, 2.4]) {
    W(k,box(1.05,.24,.32),C.WOOD_D,M(sx,by+.30,d/2+1.2),false);
    surface(k,()=>face(k,1.03,.054,sx,by+.389,d/2+1.362,C.WOOD_L,2));
    for(let i=0;i<3;i++)windowSprig(k,sx-.32+i*.32,by+.49,d/2+1.2,i,true);
  }
}

function dormerShell(k, d, top, wall, roof, outline = true) {
  W(k, box(2.2, 1.5, 1.5), wall, M(0, top + 0.15, d / 2 - 0.4), outline);
  W(k, box(2.5, 0.18, 1.7), roof, M(0, top + 1.15, d / 2 + 0.15, 0, 0.35), outline);
  W(k, box(2.5, 0.18, 1.5), roof, M(0, top + 1.15, d / 2 - 0.85, 0, -0.35), outline);
}

// ---- 2. Dormer cottage: cozy 1.5-story Tudor half-timber, pitched porch roof, green shutters ----
function buildDormer(k, tint, shut) {
  const wall = PLASTER[tint % PLASTER.length], sh = SHUTTER[shut], roof = ROOFS[tint % 4];
  const shape = MASS.dormer, { w, d } = shape;
  plinth(k, w, d);
  W(k, box(w, FH * 1.15, d), C.STONE, M(0, 0.55 + FH * 0.575, 0));
  W(k, box(w + 0.12, 0.22, d + 0.12), C.WOOD_D, M(0, 0.55 + FH * 1.15 - 0.05, 0), false);
  // plaster attic band + flush Tudor half-timber on the front face
  const fy = 0.55 + FH * 1.15, ah = FH * 0.7;
  W(k, box(w + 0.15, ah, d + 0.08), wall, M(0, fy + ah / 2, 0));
  for (const sx of [-w / 2 + 0.12, w / 2 - 0.12, 0])
    W(k, box(0.18, ah - 0.05, 0.1), C.WOOD_D, M(sx, fy + ah / 2, d / 2 + 0.08), false);
  W(k, box(w + 0.15, 0.16, 0.1), C.WOOD_D, M(0, fy + 0.08, d / 2 + 0.08), false);
  W(k, box(w + 0.15, 0.16, 0.1), C.WOOD_D, M(0, fy + ah - 0.08, d / 2 + 0.08), false);
  for (const s of [-1, 1]) W(k, box(0.14, ah * 0.95, 0.08), C.WOOD_D, M(s * w * 0.22, fy + ah / 2, d / 2 + 0.09, 0, 0, s * 0.5), false);
  const top = eaves(shape);
  const { rise } = pitchedRoof(k, w, d, top, roof, ROOFS[(tint + 1) % 4]);
  gables(k, w, d, top, rise, wall);
  // clean single front dormer (no intersecting boxes)
  dormerShell(k, d, top, wall, roof);
  // dormer window (no free shutters overhanging)
  W(k, box(1.1, 1.15, 0.12), C.WOOD_D, M(0, top + 0.35, d / 2 + 0.4), false);
  k.add(box(0.85, 0.9, 0.06), 0xffcf6b, { bucket: 'glow', m: M(0, top + 0.35, d / 2 + 0.48), outline: false });
  W(k, box(0.06, 0.9, 0.04), C.WOOD_D, M(0, top + 0.35, d / 2 + 0.52), false);
  W(k, box(0.85, 0.06, 0.04), C.WOOD_D, M(0, top + 0.35, d / 2 + 0.52), false);
  chimney(k, w * shape.chim[0], top + rise * shape.chim[1], d * shape.chim[2]);
  door(k, 0, 1.7, d / 2, tint);
  // pitched timber porch roof on two posts over the front door
  for (const sx of [-1.15, 1.15]) W(k, cyl(0.1, 0.12, 2.4, 6), C.WOOD_D, M(sx, 1.75, d / 2 + 1.35));
  W(k, box(3.0, 0.14, 1.7), PLANKS, M(0, 3.05, d / 2 + 0.85));
  cottageAwning(k, shape, roof);
  win(k, -2.55, 2.4, d / 2, sh, true); win(k, 2.55, 2.4, d / 2, sh, true);
}

// ---- 3. Gabled cottage: handsome 2-story with covered front porch, russet roof, teal shutters ----
function buildGabled(k, tint, shut) {
  const wall = PLASTER[tint % PLASTER.length], sh = SHUTTER[shut], roof = ROOFS[tint % 4];
  const shape = MASS.gabled, { w, d } = shape;
  plinth(k, w, d);
  W(k, box(w, FH, d), C.STONE, M(0, 0.55 + FH / 2, 0));
  W(k, box(w + 0.12, 0.22, d + 0.12), C.WOOD_D, M(0, 0.55 + FH - 0.05, 0), false);
  W(k, box(w + 0.22, FH, d + 0.1), wall, M(0, 0.55 + FH + FH / 2, 0));
  // half-timber belt on upper front
  W(k, box(w + 0.22, 0.16, 0.1), C.WOOD_D, M(0, 0.55 + FH + 0.1, d / 2 + 0.08), false);
  W(k, box(w + 0.22, 0.16, 0.1), C.WOOD_D, M(0, 0.55 + 2 * FH - 0.1, d / 2 + 0.08), false);
  for (const sx of [-w / 2 + 0.15, 0, w / 2 - 0.15])
    W(k, box(0.16, FH - 0.15, 0.1), C.WOOD_D, M(sx, 0.55 + FH + FH / 2, d / 2 + 0.08), false);
  const top = eaves(shape);
  const { rise } = pitchedRoof(k, w, d, top, roof, ROOFS[(tint + 1) % 4]);
  gables(k, w, d, top, rise, wall);
  chimney(k, w * shape.chim[0], top + rise * shape.chim[1], d * shape.chim[2]);
  door(k, 0, 1.7, d / 2, tint);
  // neat covered front porch
  W(k, box(4.0, 0.16, 2.2), PLANKS, M(0, 0.65, d / 2 + 1.1));
  for (const sx of [-1.6, 1.6]) W(k, cyl(0.11, 0.13, 2.55, 6), C.WOOD_D, M(sx, 0.65 + 1.25, d / 2 + 2.0));
  cottageAwning(k, shape, roof);
  // porch side rails
  for (const sx of [-1, 1]) {
    W(k, box(0.08, 0.7, 1.6), C.WOOD_D, M(sx * 1.9, 1.05, d / 2 + 1.2), false);
    W(k, box(0.1, 0.1, 1.6), C.WOOD, M(sx * 1.9, 1.4, d / 2 + 1.2), false);
  }
  win(k, -2.7, 2.45, d / 2, sh, true); win(k, 2.7, 2.45, d / 2, sh, true);
  win(k, -2.4, 2.45 + FH, d / 2, sh, true); win(k, 0, 2.45 + FH, d / 2, sh, true); win(k, 2.4, 2.45 + FH, d / 2, sh, true);
}

// ---- 4. Garden cottage: charming 1-story stone+plaster, covered stoop, chimney ----
function buildGarden(k, tint, shut) {
  const wall = PLASTER[tint % PLASTER.length], sh = SHUTTER[shut], roof = ROOFS[tint % 4];
  const shape = MASS.garden, { w, d } = shape;
  plinth(k, w, d);
  W(k, box(w, FH, d), C.STONE, M(0, 0.55 + FH / 2, 0));
  W(k, box(w + 0.12, 0.22, d + 0.12), C.WOOD_D, M(0, 0.55 + FH - 0.05, 0), false);
  // short plaster loft band under the eaves
  W(k, box(w + 0.18, 0.7, d + 0.08), wall, M(0, 0.55 + FH + 0.3, 0));
  const top = eaves(shape);
  const { rise } = pitchedRoof(k, w, d, top, roof, ROOFS[(tint + 1) % 4]);
  gables(k, w, d, top, rise, wall);
  chimney(k, w * shape.chim[0], top + rise * shape.chim[1], d * shape.chim[2]);
  door(k, 0, 1.7, d / 2, tint);
  // covered front stoop
  W(k, box(2.8, 0.14, 1.55), PLANKS, M(0, 0.62, d / 2 + 0.85));
  for (const sx of [-1.1, 1.1]) W(k, cyl(0.09, 0.1, 2.15, 5), C.WOOD_D, M(sx, 1.65, d / 2 + 1.4));
  cottageAwning(k, shape, roof);
  win(k, -2.2, 2.35, d / 2, sh, true); win(k, 2.2, 2.35, d / 2, sh, true);
}

const BUILDERS = { balcony: buildBalcony, dormer: buildDormer, gabled: buildGabled, garden: buildGarden };
export const COL_SIZES = { balcony: [9.8, 8.8], dormer: [9.2, 8.2], gabled: [9.6, 9.0], garden: [8.0, 7.0] };

// Shared near/far village materials and furniture silhouettes. No new
// collision or terrain paint; the setts are fitted to the current ground mesh.
const COURT_STONE = [0x938578, 0x9e8e7d, 0xa69583, 0xb0a18f];
const WELL_ROOF = 0xb8472a;
const LAMPS = [[-385.88,-149.15],[-373.99,-140.85],[-373.81,-128.64],[-387.68,-122.53]];
// Shared paint and route anchors at the foot of the Pirates' Climb.
export const COTTAGE_FORK_PAVING = [
  [[-413.49,-123.34],[-411.8,-126.4],[-409.1,-127.0],[-407.5,-125.0],[-408.54,-118.85],[-400.75,-118.69]],
  [[-411.8,-126.4],[-410.0,-129.0],[-405.2,-136.1]],
  [[-408.4,-126.4],[-411.0,-129.0],[-414.1,-129.0]],
];
// Reach the landing along the existing fork instead of crossing the east rail
// onto an upper tread. Retain the former junction on the straight-flight map.
const curvedClimb = typeof location === 'undefined' || !/[?&](?:rbblend|roundabout)=0(&|$)/.test(location.search);
export const LANE = curvedClimb
  ? [...laneGrade.slice(0, -1), ...COTTAGE_FORK_PAVING[0].slice().reverse()]
  : laneGrade;

// Narrow overlap with the cottage lane at the east end. The range itself is
// still excluded by foot.js; this only seats the visible road through the fork.
export const inCottageFork = (x,z) => COTTAGES_ON &&
  ((x > -420 && x < -399 && z > -133.5 && z < -114.4) ||
   (x >= -399 && x <= -396 && z > -121 && z < -115) ||
   // Range broad phase used to erase the surviving Trail A below the stairs.
   // foot.paveAt still excludes the exact live firing range.
   (courtOn && x > -413 && x < -393 && z >= -154 && z < -129));
const GREEN_WALKS = [
  [[-391.5,-130.9],[-391.9,-127.1],[-393.0,-124.4],[-394.2,-121.1]],
  [[-389.0,-136.55],[-385,-137.25],[-381.5,-137.2],[-376.5,-136.5],[-371.4,-137.5]],
];
function setts(k, H, route, closed, lowDetail, far) {
  const curve = new THREE.CatmullRomCurve3(route.map(([x,z]) => new THREE.Vector3(x,0,z)), closed, 'centripetal');
  const n = Math.max(4, Math.ceil(curve.getLength() / (far ? 2.2 : lowDetail ? 1.35 : .68)));
  const width = closed ? .77 : .76;
  function sample(t, w, rise) {
    const v = curve.getPointAt((t + 1) % 1), d = curve.getTangentAt((t + 1) % 1);
    const x = v.x + d.z*w, z = v.z - d.x*w;
    return [x,H(x,z)+rise,z];
  }
  function quad(a,b,c,d,col) {
    // y sampled per corner; forbid floating stones across a new terrain edit.
    if (Math.max(a[1],b[1],c[1],d[1])-Math.min(a[1],b[1],c[1],d[1])>.48) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute([...a,...b,...c,...a,...c,...d],3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute([0,0,1,0,1,1,0,0,1,1,0,1],2));
    g.computeVertexNormals();
    if (g.attributes.normal.getY(0)<=0) { g.setIndex([0,2,1,3,5,4]);g.computeVertexNormals(); }
    W(k,g,col,M(0,0,0),false);
  }
  for(let i=0;i<n;i++) {
    // Last sample ends very slightly before 1 (non-closed there must not wrap).
    const t0=(i+(far?.002:.025))/n,t1=(i+(far?.998:.975))/n, a=hash(i,closed?11:17), edge=width*(.89+.1*a);
    const cuts = lowDetail ? [-edge,edge] : [-edge,-.28+a*.14,.26+a*.1,edge];
    for(let j=1;j<cuts.length;j++) {
      const l=cuts[j-1]+.010,h=cuts[j]-.010, lift=far?.075:.065;
      quad(sample(t0,l,lift),sample(t1,l,lift),sample(t1,h,lift),sample(t0,h,lift),COURT_STONE[Math.floor(hash(i,j)*COURT_STONE.length)]);
    }
  }
}
function greenCourt(k,H,far,low = far) {
  const ring = Array.from({length:12},(_,i) => {
    const a=i/12*Math.PI*2;
    return [WELL.x+Math.cos(a)*3.0,WELL.z+Math.sin(a)*3.0];
  });
  setts(k,H,ring,true,low,far);
  for(const walk of GREEN_WALKS)setts(k,H,walk,false,low,far);
}
function lanternPost(k, x, y, z, H, low) {
  // Cast fittings in the same nine saved slots: footing, shaft, rim,
  // bonnet, glow, four independently editable bars. Light anchor unchanged.
  const floor=Math.min(y-.025,H(x-.17,z-.17),H(x-.17,z+.17),H(x+.17,z-.17),H(x+.17,z+.17))-.05, top=y+.255;
  W(k,box(.34,top-floor,.34),C.STONE_D,M(x,(floor+top)*.5,z),false);
  k.fixture('shaft',box(.15,2.15,.15),C.WOOD_D,{m:M(x,y+1.18,z),outline:false},low);
  k.fixture('rim',box(.4,.10,.39),C.IRON,{m:M(x,y+2.26,z),outline:false},low);
  k.fixture('cap',cyl(.025,.24,.16,4),C.IRON,{m:M(x,y+2.68,z,Math.PI/4),outline:false},low);
  k.fixture('glass',box(.26,.28,.26),0xffd69a,{bucket:'glow',m:M(x,y+2.45,z),outline:false},low);
  (k.quayLights??=[]).push({x,y:y+2.45,z,lamp:true,flameGain:.70,key:k.pieces.at(-1)?.key});
  for(const a of [-.145,.145])for(const b of [-.145,.145])
    W(k,box(.037,.37,.037),C.IRON,M(x+a,y+2.45,z+b),false);
}
function porchBed(k, x, z, H, ry, seed, low) {
  const y=H(x,z);
  k.at(M(x,y,z,ry),() => {
    W(k,box(1.14,.35,.54),C.STONE_D,M(0,.11,0),false);
    W(k,box(1.23,.07,.61),COURT_STONE[3],M(0,.305,0),false);
    for(let i=0;i<(low?3:5);i++) {
      const a=hash(seed,i), dx=(i/((low?3:5)-1)-.5)*.88, v=.14+a*.08;
      W(k,new THREE.IcosahedronGeometry(v,0),i%2?0x556746:0x6c8855,M(dx,.34+v*.65,0,0,0,0,[1,.68,.92]),false);
      if(i%2===0)W(k,new THREE.IcosahedronGeometry(.07,0),seed%2?0xe4b87e:0xbb7a68,M(dx,.54,0),false);
    }
  });
}
function well(k, x, z, H, far = false) {
  const y=H(x,z), n=16;
  if(far) {
    W(k,cyl(1.20,1.22,1.24,8),C.STONE,M(x,y+.58,z),false);
  } else {
    const skirt=new THREE.CylinderGeometry(1.15,1.22,1.15,n,1,true);
    W(k,skirt,C.STONE,M(x,y+.54,z),false);
    W(k,new THREE.CylinderGeometry(.83,.78,.95,n,1,true).scale(-1,1,1),C.STONE_D,M(x,y+.65,z),false);
    W(k,new THREE.RingGeometry(.82,1.22,n),COURT_STONE[3],M(x,y+1.24,z,0,-Math.PI/2),false);
    W(k,new THREE.CylinderGeometry(1.22,1.22,.14,n,1,true),C.STONE_D,M(x,y+1.17,z),false);
    W(k,cyl(.82,.82,.035,n),0x294f5b,M(x,y+1.04,z),false);
  }
  // Keep the existing water/splash position and supporting beams; small
  // campanile-style shingled cover makes the Well Green landmark read at distance.
  for(const side of [-1,1]) {
    W(k,box(.15,1.67,.15),C.WOOD_D,M(x+side*.95,y+2.01,z),false);
    W(k,box(2.85,.16,.95),WELL_ROOF,M(x,y+2.99,z+side*.427,0,side*.50),false);
    if(!far) W(k,box(2.92,.1,.12),C.WOOD_D,M(x,y+2.76,z+side*.84),false);
    if(!far)W(k,box(.095,.7,.09),C.WOOD_L,M(x+side*.70,y+2.53,z,0,0,side*.68),false);
  }
  if(!far) W(k,box(2.92,.14,.14),0x7b452f,M(x,y+3.23,z),false);
  if(!far) {
    W(k,cyl(.048,.048,1.83,6),C.IRON,M(x,y+2.16,z,0,0,Math.PI/2),false);
    W(k,cyl(.04,.04,.63,5),C.WOOD_L,M(x,y+1.84,z),false);
    W(k,cyl(.18,.15,.21,7),C.WOOD_D,M(x,y+1.43,z),false);
  }
}
function bench(k, x, z, H, yaw) {
  // yaw = facing direction (backrest at local -Z); pass atan2 toward the well
  const y = H(x, z);
  k.at(M(x, y, z, yaw), () => {
    W(k, box(1.6, 0.12, 0.5), C.WOOD, M(0, 0.45, 0));
    W(k, box(1.6, 0.5, 0.1), C.WOOD_D, M(0, 0.7, -0.22), false); // backrest
    for (const s of [-1, 1]) W(k, box(0.12, 0.45, 0.45), C.WOOD_D, M(s * 0.65, 0.22, 0), false);
  });
}
// The existing uphill lantern marks the villa lane immediately after the
// Pirates' Climb junction. Dress it on the verge, not across the walking route.
export const HILL_LANE_MARKER = Object.freeze({ x: -404.2, z: -114.2, w: 2.22, d: 0.16 });
let laneWayfindingMat = null;
function laneWayfinding(k, near, x, y, z) {
  const stone = 0xb9b2a6, slate = 0x34495a, trim = 0xb5a37a;
  W(k, box(0.55, 0.48, 0.54), stone, M(x, y + 0.13, z), false);
  W(k, box(0.68, 0.12, 0.65), C.STONE_D, M(x, y + 0.4, z), false);
  W(k, box(HILL_LANE_MARKER.w, 0.86, HILL_LANE_MARKER.d), slate, M(x, y + 1.86, z), false);
  for (const off of [-0.43, 0.43]) W(k, box(2.25, 0.055, 0.19), trim, M(x, y + 1.86 + off, z), false);
  if (typeof document === 'undefined') return;
  if (!laneWayfindingMat) {
    const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 192;
    const ctx = canvas.getContext('2d'); if (!ctx) return;
    for (let side = 0; side < 2; side++) {
      const oy = side * 96;
      ctx.fillStyle = '#30414c'; ctx.fillRect(0, oy, 256, 96);
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = 'bold 25px Georgia, serif';
      ctx.fillStyle = '#f3dfac';
      ctx.fillText(side === 0 ? '← PLAZA / RANGE' : 'PLAZA / RANGE →', 128, oy + 25, 241);
      ctx.fillStyle = '#cdb983'; ctx.fillRect(19, oy + 47, 218, 1);
      ctx.fillStyle = '#fff2c9';
      ctx.fillText(side === 0 ? 'WELL GREEN →' : '← WELL GREEN', 128, oy + 73, 241);
    }
    const tex = new THREE.CanvasTexture(canvas); tex.colorSpace = THREE.SRGBColorSpace;
    laneWayfindingMat = new THREE.MeshBasicMaterial({ map: tex, side: THREE.FrontSide, toneMapped: false }); laneWayfindingMat.userData.shared = true;
  }
  // One small near-only draw for both readable faces; the slate board stays on
  // the merged stone/timber batches even when a text canvas is unavailable.
  const geo = new THREE.BufferGeometry(), w = 1.08, h = 0.39, d = 0.083;
  geo.setAttribute('position', new THREE.Float32BufferAttribute([
    -w,-h,d, w,-h,d, w,h,d, -w,h,d,
    w,-h,-d, -w,-h,-d, -w,h,-d, w,h,-d,
  ], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([
    0,0.503, 1,0.503, 1,0.997, 0,0.997,
    0,0.003, 1,0.003, 1,0.497, 0,0.497,
  ], 2));
  geo.setIndex([0,1,2, 0,2,3, 4,5,6, 4,6,7]); geo.computeBoundingSphere();
  const label = new THREE.Mesh(geo, laneWayfindingMat);
  label.name = 'cottage_lane_wayfinding'; label.position.set(x, y + 1.86, z);
  label.updateMatrix(); label.matrixAutoUpdate = false; near.add(label);
}
function flowerBarrel(k, x, z, H) {
  const y = H(x, z);
  W(k, cyl(0.38, 0.42, 0.7, 8), C.WOOD, M(x, y + 0.35, z));
  W(k, cyl(0.4, 0.4, 0.08, 8), C.WOOD_D, M(x, y + 0.72, z), false);
  for (let p = 0; p < 4; p++) {
    const a = p * Math.PI / 2;
    k.add(new THREE.IcosahedronGeometry(0.13, 0), [0xff4f6d, 0xffd43b, 0xffffff, 0xb36bff][p], {
      m: M(x + Math.cos(a) * 0.18, y + 0.9, z + Math.sin(a) * 0.18), outline: false, mat: 0,
    });
  }
}
// Low stone threshold/apron at each cottage front step — bridges stoop to cobbled road edge.
function frontApron(k, c, H) {
  // Stone threshold bridging porch/stoop → cobbled kerb (front step sits ~2.95 m from lane CL).
  const ox = Math.sin(c.ry), oz = Math.cos(c.ry);
  const sx = c.x + ox * c.frontZ, sz = c.z + oz * c.frontZ;
  const y0 = H(sx, sz);
  // Upper step flush with doorstep, lower step reaching onto the cobbles
  W(k, box(2.5, 0.18, 1.1), C.STONE, M(sx - ox * 0.15, y0 + 0.16, sz - oz * 0.15, c.ry), false);
  W(k, box(2.7, 0.16, 1.4), C.STONE_D, M(sx + ox * 0.7, y0 + 0.06, sz + oz * 0.7, c.ry), false);
  W(k, box(2.9, 0.12, 1.1), C.STONE, M(sx + ox * 1.5, y0 + 0.02, sz + oz * 1.5, c.ry), false);
}
// Deep foundation skirt sampled against terrain corners so nothing floats / buries a door.
function foundationSkirt(k, c, H) {
  const [bw, bd] = COL_SIZES[c.kind] || [8, 7];
  const cy = H(c.x, c.z);
  let lo = cy;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const lx = (bw / 2) * sx, lz = (bd / 2) * sz;
    const wx = c.x + Math.sin(c.ry) * lz + Math.cos(c.ry) * lx;
    const wz = c.z + Math.cos(c.ry) * lz - Math.sin(c.ry) * lx;
    lo = Math.min(lo, H(wx, wz));
  }
  const depth = Math.max(1.6, cy - lo + 1.2);
  W(k, box(bw + 0.6, depth, bd + 0.6), C.STONE_D, M(c.x, cy - depth / 2 + 0.15, c.z, c.ry), false);
}

// ---- foliage / grass clearance (foot.js foliageSpots + grassOK) ----
// Only the four authored cottages are in this mask. The walk, palms and
// well retain their own original checks, as do all terrain/build edits.
const houseClearBounds = COTTAGES.reduce((b, c) => {
  const [bw, bd] = COL_SIZES[c.kind] || [8, 7];
  const localX = Math.max(bw / 2 + 3.5, 3);
  const localZ = Math.max(Math.max(bd / 2, c.frontZ || 4.5) + 3.5,
    Math.abs(c.frontZ + 3.95) + 2.25);
  // A rotation cannot move a corner outside its original radius.
  const r = Math.hypot(localX, localZ) + .01;
  return [Math.min(b[0], c.x - r), Math.max(b[1], c.x + r),
    Math.min(b[2], c.z - r), Math.max(b[3], c.z + r)];
}, [Infinity, -Infinity, Infinity, -Infinity]);
// Oriented AABB in cottage local space: walls + 3.5 m margin (porch / apron / eaves).
export function clearAt(x, z) {
  if (!COTTAGES_ON) return false;
  if (courtOn && x>-401 && x<-347 && z>-160 && z<-103 && palms.some(([a,b])=>(a-x)**2+(b-z)**2<15)) return true;
  if (courtOn && onWalk(x,z,1.0)) return true;
  if (Math.hypot(x - WELL.x, z - WELL.z) < 4.0) return true;
  if (x < houseClearBounds[0] || x > houseClearBounds[1] ||
      z < houseClearBounds[2] || z > houseClearBounds[3]) return false;
  for (const c of COTTAGES) {
    const [bw, bd] = COL_SIZES[c.kind] || [8, 7];
    const dx = x - c.x, dz = z - c.z;
    const lx = dx * Math.cos(c.ry) - dz * Math.sin(c.ry);
    const lz = dx * Math.sin(c.ry) + dz * Math.cos(c.ry);
    if (courtOn && Math.abs(lx)<3 && Math.abs(lz+c.frontZ+3.95)<2.25) return true;
    // Extra +Z margin covers the front porch + stone apron beyond the footprint
    const mx = bw / 2 + 3.5, mzBack = bd / 2 + 3.5, mzFront = Math.max(bd / 2, c.frontZ || 4.5) + 3.5;
    if (Math.abs(lx) <= mx && lz >= -mzBack && lz <= mzFront) return true;
  }
  return false;
}
// Tighter pad check for grass tufts (floors / porch / apron / well rim) — no blades through stone.
export function indoorOrPadAt(x, z) {
  if (!COTTAGES_ON) return false;
  if (courtOn && onWalk(x,z,0)) return true;
  if (Math.hypot(x - WELL.x, z - WELL.z) < 2.2) return true; // well stone rim pad
  for (const c of COTTAGES) {
    const [bw, bd] = COL_SIZES[c.kind] || [8, 7];
    const dx = x - c.x, dz = z - c.z;
    const lx = dx * Math.cos(c.ry) - dz * Math.sin(c.ry);
    const lz = dx * Math.sin(c.ry) + dz * Math.cos(c.ry);
    if (courtOn && Math.abs(lx)<3 && Math.abs(lz+c.frontZ+3.95)<2.25) return true;
    const mx = bw / 2 + 0.6, mzBack = bd / 2 + 0.6, mzFront = Math.max(bd / 2, c.frontZ || 4.5) + 1.8;
    if (Math.abs(lx) <= mx && lz >= -mzBack && lz <= mzFront) return true;
  }
  return false;
}

/** The far tier uses the same shell proportions, roof pitch and colors. Small
 * lights/details become opaque paint in the existing merged far draw. */
function buildCottagesFar({ MATS, OUT, H }) {
  const kf = new Kit(), far = new THREE.Group(); far.name = 'area_cottages_far';
  const flat = (k,w,h,x,y,z,color) => W(k,new THREE.PlaneGeometry(w,h),color,M(x,y,z),false);
  if (courtOn) {
    for (const c of COTTAGES) drain(buildHouse(kf,c,MASS[c.kind],H,'far'));
    drain(dressCourt(kf,H,WELL,'far'));
  } else {
    for (const c of COTTAGES) {
      const shape = MASS[c.kind], {w,d,chim} = shape;
      const y = H(c.x,c.z), wall = PLASTER[c.tint % PLASTER.length], roof = ROOFS[c.tint % 4], shutter = SHUTTER[c.shut];
      const top = eaves(shape),fz = d/2;
      foundationSkirt(kf,c,H);
      kf.at(M(c.x,y,c.z,c.ry), () => {
        W(kf,box(w+.55,.35,d+.55),C.STONE,M(0,.40,0),false);
        W(kf,box(w,shape.ground,d),C.STONE,M(0,.55+shape.ground/2,0),false);
        W(kf,box(w+shape.wx,shape.loft,d+shape.dz),wall,M(0,upperBase(shape)+shape.loft/2,0),false);
        const {rise}=pitchedRoof(kf,w,d,top,roof,ROOFS[(c.tint+1)%4],false);
        gables(kf,w,d,top,rise,wall);
        const [cx,cy,cz] = [w*chim[0], top+rise*chim[1], d*chim[2]];
        W(kf,box(.9,2.5,.9),C.STONE,M(cx,cy+1.25,cz),false);
        W(kf,box(1.15,.25,1.15),C.STONE_D,M(cx,cy+2.6,cz),false);
        W(kf,box(.29,.35,.29),C.STONE_D,M(cx,cy+2.9,cz),false);
        flat(kf,w+.13,.22,0,upperBase(shape)-.05,fz+.12,C.WOOD_D);
        flat(kf,1.35,2.45,0,1.7,fz+.22,ENTRY_WOOD[c.tint]);
        function windowAt(x,y,z=fz+.13) {
          flat(kf,1.22,1.54,x,y,z,C.WOOD_D);
          flat(kf,.89,1.20,x,y,z+.01,0xce9a52);
          for(const dx of [-.86,.86])flat(kf,.55,1.48,x+dx,y,z,shutter);
        }
        if(c.kind==='dormer'){
          dormerShell(kf,d,top,wall,roof,false);
          windowAt(0,top+.35,fz+.48);
        }
        const lower=c.kind==='balcony'?2.8:c.kind==='dormer'?2.55:c.kind==='gabled'?2.7:2.2;
        const lowerY=c.kind==='garden'?2.35:c.kind==='dormer'?2.4:2.45;
        for(const sx of [-1,1])windowAt(sx*lower,lowerY);
        if(c.kind==='balcony'||c.kind==='gabled'){
          const u=c.kind==='balcony'?2.5:2.4, uy=c.kind==='balcony'?upperBase(shape)+1.85:2.45+FH;
          for(const sx of [-1,0,1])windowAt(sx*u,uy);
        }
        if(shape.awning) {
          cottageAwning(kf,shape,roof,false);
          const px=c.kind==='gabled'?1.6:c.kind==='garden'?1.1:1.15;
          const pz=c.kind==='gabled'?2:c.kind==='garden'?1.4:1.35;
          for(const sx of [-1,1]) W(kf,box(.18,2.35,.17),C.WOOD_D,M(sx*px,1.82,fz+pz),false);
        } else {
          const by=upperBase(shape);
          W(kf,box(w-.6,.16,1.4),PLANKS,M(0,by+.08,fz+.7),false);
          W(kf,box(w-.6,.10,.10),C.WOOD_D,M(0,by+1.1,fz+1.3),false);
        }
      });
    }
    greenCourt(kf,H,true);
    well(kf,WELL.x,WELL.z,H,true);
  }
  const g=kf.build(MATS,OUT);
  g.traverse(o=>{if(o.isMesh){o.matrixAutoUpdate=false;o.updateMatrix();}});
  far.add(g);return far;
}
// [wish] same kill / reveal rules as the plaza fountain (hillRound.js)
export const WISH_ON = !(typeof location !== 'undefined' && /[?&]wish=0(&|$)/.test(location.search));
function wishHidden() {
  if (typeof window === 'undefined') return true;
  if (/[?&]wish=1(&|$)/.test(location.search)) return false;
  return !(window.PFP_INV_FLAGS && window.PFP_INV_FLAGS.wish_fountain);
}
// Approachable rim on the SE side of the well (toward cottage_lane / green open), outside the 1.5 m collider.
export const WELL_RIM = { x: WELL.x + 1.45, z: WELL.z + 0.85 };


// Keep the previous Build Mode piece order available with ?cottageCourt=0.
function buildLegacy(k,H,low) {
    for (const c of COTTAGES) {
      foundationSkirt(k, c, H);
      const y = H(c.x, c.z), build = BUILDERS[c.kind];
      k.at(M(c.x, y, c.z, c.ry), () => build(k, c.tint, c.shut));
      frontApron(k, c, H);
      // neat manicured bushes tucked at porch corners (not random field clutter)
      const bx = c.x + Math.sin(c.ry) * (c.frontZ - 0.8);
      const bz = c.z + Math.cos(c.ry) * (c.frontZ - 0.8);
      const px = Math.cos(c.ry), pz = -Math.sin(c.ry);
      porchBed(k,bx+px*2.4,bz+pz*2.4,H,c.ry,c.tint,low);
      porchBed(k,bx-px*2.4,bz-pz*2.4,H,c.ry,c.tint+1,low);
    }

    // Wishing well on the INNER grass green — never on the cobbles
    greenCourt(k,H,false,low);
    well(k, WELL.x, WELL.z, H);
    // Two benches facing the well (backrest away from well)
    {
      const b1 = { x: WELL.x - 3.2, z: WELL.z + 2.0 };
      const b2 = { x: WELL.x + 3.0, z: WELL.z - 1.8 };
      const yaw1 = Math.atan2(WELL.x - b1.x, WELL.z - b1.z);
      const yaw2 = Math.atan2(WELL.x - b2.x, WELL.z - b2.z);
      bench(k, b1.x, b1.z, H, yaw1);
      bench(k, b2.x, b2.z, H, yaw2);
      flowerBarrel(k, WELL.x - 1.8, WELL.z - 2.6, H);
      flowerBarrel(k, WELL.x + 2.2, WELL.z + 2.4, H);
    }

    // Street lanterns along the INNER kerb of cottage_lane (3.3 m off centerline, never in the path)
    for (const [x, z] of LAMPS) lanternPost(k,x,H(x,z),z,H,low);
}

function drain(steps) {
  let r=steps.next();
  while (!r.done) r=steps.next();
  return r.value;
}

const area = {
  id: 'cottages',
  name: 'Cottage Neighborhood',
  rect: [-425, -345, -175, -100],
  // Keep the new full architectural mesh local to the neighborhood. Distance
  // uses the rectangle, so every house and path retain detail inside the court.
  ...(courtOn ? { loadRadius: [110,145], nearRadius: [64,86] } : {}),
  terrain: {
    pads: [],
    // Only the original lane grades the terrain. Side paths are paint only.
    // Do NOT also draw path-ribbon slabs on top (that was the jagged grey clutter).
    paths: COTTAGES_ON ? [{ id: 'cottage_lane', pts: LANE, gradePts: laneGrade, pave: true }] : [],
    cuts: [],
  },
  register(h) {
    if (!COTTAGES_ON) return;
    // Single POI (map draws one label): clear 38 m covers all 4 outer-arc cottages + well + lane
    h.poi('cottage_green', 'Cottage neighborhood', -380, -135, { clear: 38 });
    for (const c of COTTAGES) {
      const [bw, bd] = COL_SIZES[c.kind] || [8, 7];
      if(!courtOn||!h.H){h.addBox(c.x,c.z,bw,bd,c.ry);continue;}
      const {w,d,bottom,top}=houseFrame(c,MASS[c.kind],h.H);
      const cross=c.kind==='gabled', yaw=c.ry-(cross?Math.PI/2:0);
      const span=cross?d:w, depth=cross?w:d, run=depth/2+.74;
      const pitch=[.532,.71,.649,.576][c.tint];
      const roof=roofBand(top+.105/Math.cos(pitch),run,pitch,.34);
      h.addBox(c.x,c.z,bw,bd,c.ry,{y0:bottom-10,y1:top});
      h.addBox(c.x,c.z,span+1.07,run*2,yaw,roof);
      const truss={...c,ry:yaw};
      h.addBox(...local(truss,(c.tint===1?-.29:.27)*span,-depth*.19),1.03,.94,yaw,
        {y0:roof.y1-2.18,y1:roof.y1+1.56});
      if(c.tint===1)for(const side of [-1,1])
        h.addBox(...local(c,side*w*.224,d/2-1.55),2.26,3.58,yaw,{y0:top,y1:top+3.05});
      if(c.kind!=='balcony'){
        const width=cross?5.28:c.tint===3?4.2:3.8, length=cross?2.61:2.02;
        const cy=bottom+(c.tint===3?3.28:3.62)+.204;
        const reach=(length+.24)*Math.cos(.185);
        h.addBox(...local(c,0,d/2+length*.45),width,reach,c.ry,
          roofBand(cy+.0815/Math.cos(.185)-reach/2*Math.tan(.185),reach,.185,.20,true));
      }
    }
    h.addCirc(WELL.x, WELL.z, 1.5);
    // bench colliders on the green
    if (courtOn) { for (const [x,z] of seats) h.addCirc(x,z,.55); }
    else {
      h.addCirc(WELL.x - 3.2, WELL.z + 2.0, 0.55);
      h.addCirc(WELL.x + 3.0, WELL.z - 1.8, 0.55);
    }
    if (courtOn) for(const [x,z] of palms) h.addCirc(x,z,.29);
    // [wish] E / tap at the well rim (same flag as plaza fountain). r=2.8 reaches a player outside the 1.5 m well collider.
    if (WISH_ON) h.INTERACT?.push({ id: 'cottage_well', kind: 'wish', area: 'cottages', x: WELL_RIM.x, z: WELL_RIM.z, r: 2.8, label: 'E · TOSS A COIN (100 Booty)', hidden: wishHidden });
  },
  buildFar: COTTAGES_ON ? buildCottagesFar : null,
  build(ctx) { return drain(area.buildSteps(ctx)); },
  *buildSteps({ MATS, OUT, low, H, farPreview }) {
    if (!COTTAGES_ON) {
      const empty = new THREE.Group(); empty.name = 'area_cottages_off';
      return { near: empty, far: null };
    }
    const k = new Kit(), near = new THREE.Group(), far = farPreview || buildCottagesFar({ MATS, OUT, H });
    near.name = 'area_cottages';
    if (courtOn) {
      const tier=low?'low':'near';
      for (const c of COTTAGES) {
        yield* buildHouse(k,c,MASS[c.kind],H,tier);
        yield;
      }
      yield* dressCourt(k,H,WELL,tier);
      for (const [x,z] of lamps) k.detail('court-lamp-'+x,()=>lanternPost(k,x,H(x,z),z,H,low));
      yield;
    } else buildLegacy(k,H,low);

    const { x: laneX, z: laneZ } = HILL_LANE_MARKER;
    const marker=()=>{
      lanternPost(k,laneX,H(laneX,laneZ),laneZ,H,low);
      laneWayfinding(k, near, laneX, H(laneX, laneZ), laneZ);
    };
    if (courtOn) k.detail('court-wayfinding',marker);
    else marker();

    const g = k.build(MATS, OUT);
    g.traverse(o => { if (o.isMesh) { o.matrixAutoUpdate = false; o.updateMatrix(); } });
    near.add(g);
    if(courtOn){
      dressDistrict(g,low,'cottages');
      villageGarden(near,H,low,palms);
    }

    // [wish] gold coin flips from the rim into the well water, then a white ripple (identical feel to plaza fountain)
    const waterY = H(WELL.x, WELL.z) + 1.06;
    const rimY = H(WELL_RIM.x, WELL_RIM.z) + 1.15;
    const coin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, 0.018, 12),
      new THREE.MeshStandardMaterial({ color: 0xffcd3c, metalness: 0.8, roughness: 0.3 }),
    );
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.12, 0.2, 24),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }),
    );
    coin.visible = false; ring.rotation.x = -Math.PI / 2; ring.visible = false; near.add(coin, ring);
    let wishT = -1;
    const coinTarget = { x: WELL.x, y: waterY, z: WELL.z };
    const wishAt = (dt) => {
      const k = Math.min(1, dt / 0.8);
      coin.visible = k < 1;
      coin.position.set(
        WELL_RIM.x + (coinTarget.x - WELL_RIM.x) * k,
        rimY + 1.3 + 1.2 * k - 1.9 * k * k,
        WELL_RIM.z + (coinTarget.z - WELL_RIM.z) * k,
      );
      coin.rotation.x = dt * 14;
      const r = Math.max(0, (dt - 0.8) / 1.4);
      ring.visible = r > 0 && r < 1;
      ring.position.set(coinTarget.x, coinTarget.y + 0.02, coinTarget.z);
      ring.scale.setScalar(1 + r * 7);
      ring.material.opacity = 0.7 * (1 - r);
      return dt < 2.2;
    };
    return {
      near, far,
      wish: () => { wishT = 0; },
      tick(t) {
        if (wishT >= 0) {
          if (wishT === 0) wishT = t;
          if (!wishAt(t - wishT)) { wishT = -1; coin.visible = ring.visible = false; }
        }
      },
    };
  },
  // [wish] E / tap at the rim → pvp.js 'pfp-wish' (100 gold + lucky buff); splash runs our coin/ripple
  activate(q, t, api, b) {
    if (q?.id !== 'cottage_well' || typeof window === 'undefined') return null;
    window.dispatchEvent(new CustomEvent('pfp-wish', { detail: { toast: (m, ms) => api?.toast?.(m, ms), splash: () => b?.wish?.() } }));
    return null;
  },
  label() { return null; },
};

export default area;
