// [Raul] PvP GOLDEN GALLEON specialty build, unlocks at GOLDEN_KILLS lifetime kills. Cosmetic only.
// Ornate gilded galleon: high-sheered galleon hull (towering stern), two-tier red-lacquer stern castle with gold
// rails, quarter-gallery towers, glowing stern gallery windows, forecastle, gold strakes, gilded lion figurehead,
// metallic gold with a travelling glint sweep. Hitbox untouched (partsOverride API restores len/beam/depth).
// Cost: +4 draw calls net (galleon hull + outline replace the base hull + outline; +gold, +gold outline, +lacquer, +windows).
// Low quality: fewer hull sections / rail posts, no outlines on the small gold parts.
import { THREE, toon, place, merge, meshOf, loftHull, injectShine, fxOf, hash, liftRig, signatureWake, sealGeometry } from './pvpKit.js';
import { gfxFlags } from '../../../js/phoneMode.js';
import { KIT } from '../../../js/shipKit.js';

export const GOLDEN_KILLS = 1000; // display only now: [prestige] the GOLDEN GALLEON is a PRESTIGE 1 goal (js/shopCatalog.js)

// polished gold: saturated yellow-gold base (texture kept only as luminance = gold-leaf panel lines), toon-banded fake
// env reflection dark amber -> white-gold, hard specular hotspot, fresnel rim, fast glint sweeps, 4-point star sparkles
const GOLD_COLOR = `#include <color_fragment>
  { float lum = clamp(dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)) * uLumK, 0.0, 1.0);
    float red = smoothstep(0.2, 0.45, diffuseColor.r - max(diffuseColor.g, diffuseColor.b));   // painted red stripes / sail edging stay red
    diffuseColor.rgb = mix(mix(vec3(0.62, 0.36, 0.02), vec3(1.0, 0.78, 0.18), smoothstep(0.25, 0.85, lum)) * uTint * 0.72, vec3(0.95, 0.06, 0.09), red); }`;
// bright glossy red lacquer with a clear-coat highlight (castles, quarter galleries, forecastle)
const LACQUER = `
  vec3 L = normalize(vec3(0.45, 0.75, 0.48)); float sd = max(dot(Rw, L), 0.0);
  float band = smoothstep(0.04, 0.0, abs(Rw.y - 0.1));
  totalEmissiveRadiance += vec3(0.5, 0.0, 0.02) * 0.12 + vec3(1.0, 0.92, 0.9) * (pow(sd, 90.0) * 2.4 + band * 0.5) + vec3(1.0, 0.2, 0.2) * fres * 0.3;`;
const GOLD_FRAG = `
  vec3 L = normalize(vec3(0.45, 0.75, 0.48));
  float e = smoothstep(-0.35, 0.65, Rw.y); e = floor(e * 4.0 + 0.5) / 4.0;                 // toon reflection bands
  vec3 env = mix(vec3(0.10, 0.03, 0.0), vec3(1.0, 0.9, 0.55), e * e);
  env += vec3(1.0, 0.95, 0.75) * smoothstep(0.05, 0.0, abs(Rw.y - 0.08)) * 0.8;           // horizon streak
  float sd = max(dot(Rw, L), 0.0), spec = pow(sd, 24.0), hot = pow(sd, 260.0);
  float b1 = fract(dot(vKW, vec3(0.09, 0.06, 0.07)) - uKT * 0.45 - uPhase), b2 = fract(dot(vKW, vec3(-0.05, 0.08, 0.11)) - uKT * 0.31 - uPhase * 1.7);
  float sweep = smoothstep(0.03, 0.0, abs(b1 - 0.5)) + smoothstep(0.02, 0.0, abs(b2 - 0.5)) * 0.7;
  vec3 c = vKW * 1.3, f = fract(c) - 0.5; vec3 cc = floor(c); float h = fract(sin(dot(cc, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  float tw = pow(0.5 + 0.5 * sin(uKT * (2.0 + h * 3.0) + h * 40.0), 5.0) * step(0.9, h);
  float star = (exp(-dot(f.yz, f.yz) * 700.0) * (1.0 - abs(f.x) * 2.0) + exp(-dot(f.xz, f.xz) * 700.0) * (1.0 - abs(f.y) * 2.0) + exp(-dot(f.xy, f.xy) * 700.0) * (1.0 - abs(f.z) * 2.0)) + (1.0 - smoothstep(0.0, 0.1, length(f)));
  totalEmissiveRadiance = totalEmissiveRadiance * 0.2 + (env * 0.4 * uTint + vec3(1.0, 0.9, 0.55) * (spec * 0.6 + hot * 3.5 + sweep * 1.0) + vec3(1.0, 0.82, 0.4) * fres * 0.7 + vec3(1.0, 0.97, 0.85) * tw * star * 2.5) * uGK;`;
// Ultra separates satin gilt timber from polished hardware and cloth. Keep
// the plank seams and AO already in the map, instead of recoloring them white.
const GOLD_SATIN_COLOR = `#include <color_fragment>
  { float l = clamp(dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722)) * uLumK, 0.0, 1.0);
    float red = smoothstep(0.23, 0.50, diffuseColor.r - max(diffuseColor.g, diffuseColor.b));
    vec3 gold = mix(vec3(0.29, 0.139, 0.049), vec3(0.72, 0.46, 0.187), smoothstep(0.065, 0.70, l));
    diffuseColor.rgb = mix(gold * mix(0.78, 1.07, l), diffuseColor.rgb * vec3(0.85, 0.73, 0.64), 0.29);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.072, 0.041) * mix(0.63, 1.0, l), red * 0.90); }`;
const SATIN_FRAG = `
  float hill = smoothstep(-0.22, 0.77, Rw.y);
  float sun = max(dot(Rw, normalize(vec3(0.45, 0.75, 0.48))), 0.0);
  float softSpec = pow(sun, 12.0) * 0.17;
  totalEmissiveRadiance = totalEmissiveRadiance * 0.07
    + vec3(0.68, 0.39, 0.14) * (0.034 + hill * 0.095 + softSpec + fres * 0.075) * uGK;`;
const TRIM_FRAG = `
  float sky = smoothstep(-0.22, 0.57, Rw.y);
  float sun = max(dot(Rw, normalize(vec3(0.45, 0.75, 0.48))), 0.0);
  float rim = 1.0 - smoothstep(0.01, 0.094, abs(Rw.y - 0.07));
  float gleam = pow(sun, 28.0) + pow(sun, 160.0) * 3.5 + rim * 0.82;
  float glint = pow(0.5 + 0.5 * cos(dot(Rw.xz,vec2(9.7,13.1)) + uKT * 1.9 + uPhase * 6.28), 14.0);
  diffuseColor.rgb *= vec3(0.81, 0.68, 0.47);
  totalEmissiveRadiance = totalEmissiveRadiance * 0.12
    + (vec3(1.0, 0.57, 0.093) * (0.22 + sky * 0.76 + fres * 0.72)
      + vec3(1.0, 0.88, 0.49) * (gleam + glint * (0.32 + fres))) * uTint * uGK;`;
const CLOTH_FRAG = `
  float env = smoothstep(-0.30, 0.78, Rw.y);
  totalEmissiveRadiance = totalEmissiveRadiance * 0.10
    + vec3(0.81, 0.60, 0.28) * (0.065 + 0.13 * env + fres * 0.055) * uGK;`;
const ULTRA_LACQUER = `
  float sun = max(dot(Rw, normalize(vec3(0.45, 0.75, 0.48))), 0.0);
  totalEmissiveRadiance = totalEmissiveRadiance * 0.23
    + vec3(0.81, 0.42, 0.31) * pow(sun, 25.0) * 0.25 + vec3(0.46, 0.09, 0.052) * fres * 0.22;`;

const GOLD_FINISH_FRAGMENT = { satin: SATIN_FRAG, trim: TRIM_FRAG, cloth: CLOTH_FRAG };

// Uses the existing normal maps and material buckets. No new textures, lights
// or geometry. In particular, the glow is not coupled to physical lamp state.
export function goldenFinishMode(quality, ultra, kitLow, sourceKey, sail) {
  if (quality === 'low' || !ultra || kitLow) return 'legacy';
  return sail ? 'cloth' : /_ship_(?:timber|hull)/.test(sourceKey || '') ? 'satin' : 'trim';
}
// per-ship gold version of a source material (cloned once per ship; the shader program is shared by cache key)
function goldify(src, F, { k = 1, tint = [1, 1, 1], lumK = 1.6, sail = false, finish = 'legacy' } = {}) {
  const n = src.clone(), prev = src.onBeforeCompile, U = { uPhase: F.uPhase, uGK: { value: k }, uLumK: { value: lumK } }, T = { value: new THREE.Vector3(...tint) };
  n.color.set(0xffffff); n.emissive = new THREE.Color(0x4a2a00); n.emissiveIntensity = 0.4;
  if (sail) { n.transparent = false; n.opacity = 1; n.depthWrite = true; }
  // Source varnish hooks differ (hull salt/waterline, timber, and moving sail).
  // Keep those program variants distinct after cloning in the new Ultra path.
  if (finish !== 'legacy') { const key = src.customProgramCacheKey?.() || 'toon'; n.customProgramCacheKey = () => key; }
  injectShine(n, GOLD_FINISH_FRAGMENT[finish] || GOLD_FRAG, U,
    (sail ? 'pvp-gold-sail' : 'pvp-gold') + (finish === 'legacy' ? '' : '-' + finish));
  const inj = n.onBeforeCompile;
  n.onBeforeCompile = (s, r) => { if (prev && prev !== inj) prev.call(n, s, r); inj(s, r); s.uniforms.uTint = T;
    s.fragmentShader = s.fragmentShader.replace('uniform float uKT;', 'uniform float uKT; uniform vec3 uTint;').replace('#include <color_fragment>', finish === 'satin' ? GOLD_SATIN_COLOR : GOLD_COLOR); };
  n.userData.pvpGold = true; return n;
}
const _geo = new Map();
function geos(ud, low) {
  const { len, beam, depth, layout } = ud, { shape, deckDrop, bowY } = layout, key = [len, beam, depth].map(v => v.toFixed(2)).join('|') + low;
  if (_geo.has(key)) return _geo.get(key);
  const zAt = (t) => (t - 0.5) * len, deckAt = (t) => shape.top(t) - deckDrop;
  const sheer = (t) => t < 0.26 ? 3.4 * Math.pow(1 - t / 0.26, 0.7) : (t > 0.84 ? 1.2 * (t - 0.84) / 0.16 : 0);
  const ring = (t) => { const w = shape.halfW(t) * 1.02, yt = shape.top(t) + sheer(t), yk = shape.keel(t), h = yt - yk;
    return [[w * 0.84, yt], [w * 1.03, yt - h * 0.3], [w * 1.0, yt - h * 0.55], [w * 0.72, yt - h * 0.84], [0, yk]]; };
  const hull = merge([loftHull(len, ring, low ? 12 : 20), sealGeometry(ud, ring)]); // [Raul] closed interior
  const gold = [], lac = [], win = [];
  // gold strakes following the sheer line + two lower wales
  for (const sx of [1, -1]) for (const [k, r] of [[0, 0.1], [1, 0.07], [2, 0.06]]) {
    const pts = []; for (let i = 0; i <= 16; i++) { const t = 0.03 + i / 16 * 0.95, q = ring(t)[k]; pts.push(new THREE.Vector3(sx * (q[0] + 0.04), q[1], zAt(t))); }
    gold.push(place(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), low ? 16 : 32, r, 5, false)));
  }
  // two-tier stern castle (red lacquer) with gold cornices + rail posts + finials
  const sz = zAt(0.09), sy = deckAt(0.09);
  lac.push(place(new THREE.BoxGeometry(beam * 0.8, 3.2, len * 0.17), [0, sy + 1.6, sz]));
  lac.push(place(new THREE.BoxGeometry(beam * 0.62, 2.0, len * 0.11), [0, sy + 4.3, sz - len * 0.02]));
  gold.push(place(new THREE.BoxGeometry(beam * 0.86, 0.24, len * 0.18), [0, sy + 3.25, sz]));
  gold.push(place(new THREE.BoxGeometry(beam * 0.68, 0.24, len * 0.12), [0, sy + 5.35, sz - len * 0.02]));
  const posts = low ? 3 : 5;
  for (const sx of [1, -1]) for (let i = 0; i < posts; i++) gold.push(place(new THREE.CylinderGeometry(0.08, 0.08, 0.7, 5), [sx * beam * 0.31, sy + 5.8, sz - len * 0.07 + i * len * 0.1 / (posts - 1)]));
  for (const sx of [1, -1]) gold.push(place(new THREE.SphereGeometry(0.38, 8, 6), [sx * beam * 0.31, sy + 6.35, sz - len * 0.08]), place(new THREE.ConeGeometry(0.16, 0.7, 6), [sx * beam * 0.31, sy + 6.95, sz - len * 0.08]));
  // quarter-gallery towers on both stern quarters (gold domes)
  for (const sx of [1, -1]) { const w = shape.halfW(0.08);
    lac.push(place(new THREE.CylinderGeometry(0.75, 0.6, 2.6, 8), [sx * (w + 0.35), sy + 0.9, zAt(0.07)]));
    gold.push(place(new THREE.SphereGeometry(0.8, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), [sx * (w + 0.35), sy + 2.2, zAt(0.07)]), place(new THREE.ConeGeometry(0.12, 0.6, 5), [sx * (w + 0.35), sy + 3.25, zAt(0.07)])); }
  // stern gallery windows on the transom (glow) in gold frames
  const tz = zAt(0.02) - 0.08;
  for (const [row, y] of [[0, sy + 1.4], [1, sy + 3.5]]) for (let i = -2; i <= 2; i++) {
    if (row && Math.abs(i) > 1) continue;
    win.push(place(new THREE.PlaneGeometry(0.55, 0.75), [i * 0.8, y, tz], [0, Math.PI, 0]));
    gold.push(place(new THREE.BoxGeometry(0.72, 0.92, 0.08), [i * 0.8, y, tz + 0.05]));
  }
  // forecastle + gold rail
  const fz = zAt(0.86), fy = deckAt(0.86);
  lac.push(place(new THREE.BoxGeometry(beam * 0.5, 1.3, len * 0.1), [0, fy + 0.65, fz]));
  gold.push(place(new THREE.BoxGeometry(beam * 0.56, 0.18, len * 0.11), [0, fy + 1.35, fz]));
  // gilded lion figurehead + beak: head, mane ring, body, swept wings
  const bz = zAt(1) + 0.6, by = bowY + 0.2;
  gold.push(place(new THREE.ConeGeometry(0.5, 2.2, 7), [0, by - 0.3, bz + 0.3], [1.15, 0, 0])); // [v87] beak's wide end on the stem, tip under the lion head (it was flipped: head + wings floated off the bow)
  gold.push(place(new THREE.SphereGeometry(0.48, 10, 8), [0, by + 0.45, bz + 1.35]), place(new THREE.TorusGeometry(0.5, 0.17, 6, 12), [0, by + 0.42, bz + 1.22], [0, 0, 0]));
  for (const sx of [1, -1]) gold.push(place(new THREE.BoxGeometry(0.1, 1.0, 1.9), [sx * 0.5, by + 0.2, bz + 0.5], [-0.5, 0, sx * 0.55]));
  const out = { hull, gold: merge(gold), lac: merge(lac), win: merge(win) };
  _geo.set(key, out); return out;
}
// Exterior craftswork follows the production hull section and the original
// rig's hardpoints. The main deck, collisions, masks and kit remain intact.
const SHOWCASE_ON = typeof location === 'undefined' || !/[?&]goldShowcase=0(?:&|$)/.test(location.search);
const flagshipGeometry = new Map();
const WOODS = [0x3e2218,0x733b28,0xa15234,0x341f18,0x1c2020,0x563c26];
const BRASSES = [0x845327,0xc58c3c,0xe9bd6c,0x543723,0xb07642];
const HEMP = [0x3b3028,0x6d5740,0x967451];
const colorBank = a => a.map(x=>new THREE.Color(x));

function artisanBuffers(palette) {
  const P=[],C=[],U=[],N=[];
  const colors=colorBank(palette);
  function add(g,tone,wear=0.0) {
    if(g.index) { const indexed=g;g=g.toNonIndexed();indexed.dispose(); }
    if(!g.attributes.normal)g.computeVertexNormals();
    const p=g.attributes.position,n=g.attributes.normal;
    const color=new THREE.Color();
    for(let i=0;i<p.count;i++){
      const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
      color.copy(colors[tone]).multiplyScalar(1+wear*(.7*Math.sin(7.3*z+11.4*y)+.3*Math.cos(13.8*z-5.2*x)));
      P.push(x,y,z);N.push(n.getX(i),n.getY(i),n.getZ(i));C.push(color.r,color.g,color.b);
      U.push(z*.2,y*.4);
    }
    g.dispose();
  }
  function surface(get,ns,nt,tone,wear) {
    const v=[], indices=[];
    for(let i=0;i<=ns;i++)for(let j=0;j<=nt;j++)v.push(...get(i/ns,j/nt));
    for(let i=0;i<ns;i++)for(let j=0;j<nt;j++){
      const a=i*(nt+1)+j,b=a+nt+1;
      indices.push(a,b,a+1,b,b+1,a+1);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setIndex(indices);
    add(g,tone,wear);
  }
  function tube(points,radius,tone,segments=12,sides=5) {
    const pts=points.map(p=>new THREE.Vector3(...p));
    const g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),segments,radius,sides);
    add(g,tone,.07);
  }
  function sphere(p,r,s,tone) {
    const g=new THREE.SphereGeometry(r,7,6);
    g.scale(...s);g.translate(...p);add(g,tone);
  }
  function build(){
    if(!P.length)return null;
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));
    g.computeBoundingSphere();return g;
  }
  return {add,surface,tube,sphere,build};
}

function buildExterior(ud) {
  const {shape,zAt,deckDrop}=ud.layout;
  const art=ud.art;
  const woods=artisanBuffers(WOODS), gilt=artisanBuffers(BRASSES);
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const mix=(a,b,t)=>a+(b-a)*t;
  const xOn=(t,y)=>{
    const top=shape.top(t), keel=shape.keel(t), W=shape.halfW(t), d=top-y;
    const u=clamp(Math.pow(Math.max(0,d)/Math.max(.01,top-keel),1/1.1),0,1);
    const x=W*Math.pow(Math.sqrt(Math.max(0,1-u*u)),.42)*(1-.08*(1-u)**3);
    return d>=0?x:Math.max(.08,x+.06*d);
  };
  const side=(sign,t,y,bias)=>[sign*(xOn(t,y)+bias),y,zAt(t)];
  const sample=(a,b,n,get)=>Array.from({length:n+1},(_,i)=>get(mix(a,b,i/n)));
  const frameD=Math.min(1,ud.depth/2.9);
  // Broad carvel belts below the gun openings. Both face and bevel follow
  // the existing moulded section, so the added silhouette has thickness.
  for(const s of [-1,1]){
    const belt=(a,b,depth,height,offset,tone,ornamental=false)=>{
      const y=(t)=>shape.top(t)-depth*frameD*(.93+.07*Math.sin(Math.PI*(t-.04)));
      const bulge=u=>Math.sin(u*Math.PI)**.63;
      woods.surface((u,v)=>{
        const t=mix(a,b,u),Y=y(t)+(v-.5)*height*frameD*bulge(u);
        return side(s,t,Y,.032+(offset-.032)*bulge(u)*Math.sin(Math.PI*v)**.48);
      },28,3,tone,.10);
      if(ornamental){
        const pts=sample(a,b,17,(t)=>side(s,t,y(t)+height*.29*frameD*bulge((t-a)/(b-a)),.034+(offset-.024)*bulge((t-a)/(b-a))));
        gilt.tube(pts,.025*frameD,0,27,5);
      }
    };
    belt(.055,.958,1.30,.30,.138,0,true);
    belt(.09,.929,1.82,.22,.100,3,false);
    // Bow cheeks: complementary raised dark scroll and polished swept edge,
    // between the fore gun row and actual stem (does not replace figurehead).
    const bowY=t=>shape.top(t)-(.37+.26*Math.sin((t-.77)*Math.PI/.23))*frameD;
    woods.surface((u,v)=>{
      const t=mix(.79,.985,u), h=Math.sin(Math.PI*u)**.8;
      return side(s,t,bowY(t)+(v-.5)*.38*h*frameD,.026+.14*h*Math.sin(Math.PI*v));
    },17,3,1,.12);
    for(const j of [-1,1]){
      const points=sample(.80,.982,15,t=>{
        const u=(t-.80)/.182;
        return side(s,t,bowY(t)+j*.14*Math.sin(Math.PI*u),.032+.11*Math.sin(Math.PI*u));
      });
      gilt.tube(points,j>0?.034:.025, j>0?1:0,20,5);
    }
    for (const f of [.842,.886,.927]) {
      const y=bowY(f), p=side(s,f,y,.126);
      gilt.sphere(p,.066,[.65,1.0,1.0],2);
    }
    // Swept moulding and gilt studs on the quarterdeck fascia. The
    // working side lights and their timber mullions remain open below.
    const a=.022,b=Math.min(.22,art.tB-.022),q=art.Q;
    if(b>a+.05){
      const x=(ud.captainRoute?.room?.half ?? xOn(a,q)-.2)+.393;
      const ledge=(f,j)=>[s*x,q+.02+j*.062+.08*Math.sin(Math.PI*f),zAt(mix(a,b,f))];
      for (const j of [-1,1]) gilt.tube(sample(0,1,20,f=>ledge(f,j)),.03,1,22,5);
      for(let i=0;i<9;i++)gilt.sphere(ledge((i+.5)/9,0),.042,[.7,1,1],2);
    }
  }

  // Scroll-end brass inlay on the existing flat quarterdeck surface. All
  // runs are edge inlays, not new steps/walls; max height 12 mm.
  const ta=.023,Y=art.Q+.011;
  // Stop the scrollwork on solid deck before the two open stairwells.
  let tb=art.tB-.032;
  if (ud.captainRoute) {
    while(tb>ta && zAt(tb)>ud.captainRoute.lower.toZ-0.17)tb-=.005;
  }
  if(tb>ta+.045)for(const s of [-1,1]){
    const w=t=>Math.max(.10,xOn(t,art.Q)-.30);
    for(const [gap,tone] of [[0,0],[.15,2]]){
      gilt.surface((u,v)=>{
        const t=mix(ta,tb,u);
        return [s*Math.max(.05,w(t)-gap-(v-.5)*.024),Y,zAt(t)];
      },22,1,tone,.07);
    }
    for(const t of [ta+.012,tb-.012]){
      const pts=sample(0,Math.PI*1.35,8,(f)=>[s*(w(t)-.145+.086*Math.cos(f)),Y,zAt(t)+.106*Math.sin(f)]);
      gilt.tube(pts,.007,1,11,4);
    }
  }
  return {wood:woods.build(),gilt:gilt.build()};
}

function buildFlagshipRig(lines) {
  const p=lines?.geometry?.attributes.position;
  if(!p || p.count<12 || p.count%2!==0)return null;
  const rope=artisanBuffers(HEMP);
  for(let i=0;i<p.count;i+=2){
    const a=[p.getX(i),p.getY(i),p.getZ(i)], b=[p.getX(i+1),p.getY(i+1),p.getZ(i+1)];
    if(!a.every(Number.isFinite)||!b.every(Number.isFinite))return null;
    const d=Math.hypot(...a.map((v,j)=>v-b[j]));
    if(d<.1)continue;
    const t=Math.min(.33,d*.018);
    const path=[a,...[.25,.50,.75].map(v=>a.map((k,j)=>k+(b[j]-k)*v-(j===1?Math.sin(v*Math.PI)*t:0))),b];
    rope.tube(path,i%10===8?.062:.045,i%10===8?0:1,12,5);
    // Rolled seizings live within the two existing endpoints.
    for(const x of [.048,.925]){
      const A=a.map((v,j)=>v+(b[j]-v)*x-(j===1?Math.sin(x*Math.PI)*t:0));
      const B=a.map((v,j)=>v+(b[j]-v)*(x+.018)-(j===1?Math.sin((x+.018)*Math.PI)*t:0));
      const pts=[A,A.map((v,j)=>(v+B[j])*.5),B];
      rope.tube(pts,.068,2,3,5);
    }
  }
  return rope.build();
}

let showWood,showGold,showRope;
function artisanToon(){return toon(0xffffff,null,{side:THREE.DoubleSide,vertexColors:true});}
function attachFlagship(ctx) {
  const {ud}=ctx, {layout:L,art}=ud;
  if(!L?.shape || !L.zAt || !art?.railY || !Number.isFinite(art.Q))return;
  const rig=ctx.body.children.find(o=>o.isLineSegments&&o.userData.shipRig);
  const key=[ud.baseLen,ud.len,ud.beam,ud.depth,L.stretch,art.tB,art.Q,L.mastDefs[0][0],L.mastDefs.length,L.yardScale,L.sailTop,!!rig].join('|');
  let geo=flagshipGeometry.get(key);
  if(!geo){
    geo=buildExterior(ud);
    geo.rig=buildFlagshipRig(rig);
    // Dispose-on-eviction cannot touch geometry a concurrent ship still uses.
    // Bound persistent cache; overspill ship-owned geometries dispose normally.
    if(flagshipGeometry.size<16)flagshipGeometry.set(key,geo);
  }
  function add(g,m,name) {
    if(!g)return null;
    const mesh=new THREE.Mesh(g,m);mesh.name=name;
    if(flagshipGeometry.get(key)===geo)mesh.userData.sharedGeo=true;
    return ctx.add(mesh);
  }
  add(geo.wood,showWood ||= artisanToon(),'golden-wales-gallery');
  add(geo.gilt,showGold ||= injectShine(artisanToon(),TRIM_FRAG.replace(' * uTint * uGK',' * uGK'),
    {uPhase:{value:.22},uGK:{value:.63}},'galleon-cast-gilt'),'golden-castwork');
  const moor=add(geo.rig,showRope ||= artisanToon(),'golden-standing-rig');
  if(moor && rig)ctx.hide(rig);
}

// Keep the textured strakes and their shadows in the reflection. The horizon
// follows the rolled hull normal, while reflected water moves along the strakes.
const GOLD_PLATE = `
  vec3 goldR = Rw;
  float leeward = max(0.0, sign(vPlate.x) * uShipMotion.y);
  float chop = sin(vPlate.z * 2.1 + uKT * 2.5 + sin(vPlate.y * 9.0 - uKT));
  float tide = sin(vPlate.y * 5.1 + vPlate.z * 0.63 - uKT * 1.8 + chop * 0.35);
  float h = goldR.y + chop * 0.019 + tide * (0.036 + uShipMotion.x * 0.038);
  float horizon = 1.0 - smoothstep(0.012, 0.082, abs(h - 0.065));
  vec3 sea = mix(vec3(0.25, 0.073, 0.005), vec3(0.87, 0.395, 0.025), smoothstep(-0.1, 0.9, -h + tide * 0.15));
  vec3 sky = mix(vec3(1.22, 0.83, 0.25), vec3(0.63, 0.255, 0.014), smoothstep(0.09, 0.84, h));
  vec3 env = mix(sea, sky, smoothstep(0.008, 0.11, h));
  // Use the scene key direction, including in the inspection and shop lights.
  #if NUM_DIR_LIGHTS > 0
    float sun = max(0.0, dot(reflect(-Vv, Nv), directionalLights[0].direction));
  #else
    float sun = max(0.0, dot(goldR, normalize(vec3(0.45, 0.75, 0.48))));
  #endif
  float pass = cos(vPlate.z * 0.56 + vPlate.y * 1.04 + goldR.x * 1.4 + goldR.z * 1.9 + uKT * 1.18 + uPhase * 6.283);
  float flash = smoothstep(0.86, 1.0, pass) * (0.23 + 0.19 * uShipMotion.x + 0.21 * leeward);
  float pin = smoothstep(0.991, 1.0, pass) * (0.45 + 0.39 * tide);
  float grain = dot(diffuseColor.rgb, vec3(0.32, 0.59, 0.09));
  float foil = smoothstep(0.017, 0.19, grain) * smoothstep(0.045, 0.29, diffuseColor.g / max(0.02, diffuseColor.r));
  vec3 gold = env * (0.54 + 0.57 * sqrt(grain)) + vec3(1.0, 0.68, 0.14) * (fres * 0.72 + flash);
  gold += vec3(1.0, 0.88, 0.54) * (0.74 * horizon + pin + pow(sun, 28.0) * 0.45 + pow(sun, 220.0) * 2.0);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.38, 0.30, 0.17), foil);
  totalEmissiveRadiance = mix(totalEmissiveRadiance, gold, foil);`;

function dressGoldenBroadHull(m, F) {
  const n = m.clone();
  n.onBeforeCompile = m.onBeforeCompile; n.customProgramCacheKey = m.customProgramCacheKey;
  // Reuse the kit normal map at a polished scale so the sky stays legible.
  n.normalScale.multiplyScalar(0.46);
  n.userData.galleonBroadGold = true;
  n.userData.shipMotion = true;
  injectShine(n, GOLD_PLATE, { uPhase: F.uPhase }, 'gold-plate');
  const shine = n.onBeforeCompile;
  n.onBeforeCompile = (s, r) => {
    shine(s, r);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlate;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPlate = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vPlate; uniform vec2 uShipMotion;');
  };
  return n;
}

// The loaded galleon kit already separates cast gilded ornaments, printed
// sails, rope, timber, and iron into material groups; gild just the ornaments.
// Split by the original kit map, not material identity: skinMaterialFx clones
// those materials before the override runs (but shares their texture maps).
function dressFlagship(m, K, F) {
  if (m.isMeshToonMaterial) {
    const key = m.customProgramCacheKey?.() || '';
    if (K.gold?.map && m.map === K.gold.map)
      return goldify(m, F, { k:.66, lumK:1.25, finish:'trim' });
    const n = m.clone();
    n.onBeforeCompile = m.onBeforeCompile; n.customProgramCacheKey = m.customProgramCacheKey;
    // Retain the texture, raked AO, normal map and animated sail hooks. Ink,
    // seams, and the red hem stay in the existing cloth instead of being gilded.
    n.emissive.set(0x000000); n.emissiveIntensity = 0;
    if (key.startsWith('sail')) n.color.multiply(new THREE.Color(0xfff2d7));
    else if (SHOWCASE_ON && K.upper?.map && m.map === K.upper.map) n.color.multiply(new THREE.Color(0xe1bc80));
    // Gold and iron keep their own maps. The upper galleries use a slightly
    // darker amber wash, with the original crimson banding and dark trim.
    return n;
  }
  if (m.isMeshBasicMaterial && m.side !== THREE.BackSide && Math.max(m.color.r,m.color.g,m.color.b)>1.0) {
    // Only the luminous lens/glass surface, not the light emitter or its controller.
    const n = m.clone(); n.color.multiplyScalar(.98/Math.max(n.color.r,n.color.g,n.color.b)); return n;
  }
  return m; // Original dark rope/outline, not a luminous outline of each spar.
}


let _lac = null, _lacUltra = null, _win = null;
export function goldenPartsOverride(ship, ctx) {
  const low = ctx.quality === 'low', ultra = !low && gfxFlags.ultra && !KIT.lo, F = fxOf(ship);
  F.uPhase = { value: hash(ship.id) };
  const art = !!ctx.ud.art; // [Timothy v2] new hull: keep it (and its castles / stern gallery), gild it, lacquer the accents
  if (!art && !ctx.ud.captainRoute) { ctx.hide(ctx.base.hull); ctx.hide(ctx.base.hullOutline); }
  const flagship = art && !low && !KIT.lo, K = { ...ctx.ud.kitMats, hullMap: ctx.ud.kitMats?.hull?.map || ctx.base.hull?.material?.map };
  const done = new Map(), crewMaterials = ultra || flagship ? new Map() : done, sw = (m, crew = false) => {
    const cache = crew ? crewMaterials : done;
    if (cache.has(m)) return cache.get(m); if (m.userData.pvpGold) return m; let n = m;
    if (art && !crew && m.isMeshToonMaterial && m.map && (m.map === K.hullMap || m.map === K.upper?.map)) {
      n = dressGoldenBroadHull(m, F);
    }
    else if (flagship && !crew) n = dressFlagship(m,K,F);
    // Low's authored cloth shares the same ink and red hem. Keep its original
    // sail shader instead of sweeping metallic glints across the printed crest.
    else if (art && !crew && m.isMeshToonMaterial && m.map && m.customProgramCacheKey?.().startsWith('sail')) n = dressFlagship(m,K,F);
    else if (m.side === THREE.BackSide && m.isMeshBasicMaterial) { n = m.clone(); n.onBeforeCompile = m.onBeforeCompile; n.customProgramCacheKey = m.customProgramCacheKey; n.color.set(0x3a2200); }
    else if (m.isMeshToonMaterial) { const sourceKey = m.customProgramCacheKey?.() || '', sail = sourceKey.startsWith('sail');
      const finish = ultra && !crew ? goldenFinishMode(ctx.quality, true, KIT.lo, sourceKey, sail) : 'legacy';
      n = sail ? goldify(m, F, { k: 0.55, tint: [1.0, 1.02, 0.92], lumK: 1.3, sail: true, finish }) : goldify(m, F, { finish }); }
    else if (m.isLineBasicMaterial) { n = m.clone(); n.color.set(0x8a6a20); }
    cache.set(m, n); return n; };
  ship.traverse(o => {
    if (!(o.isMesh || o.isLineSegments) || o.userData.waterMask || !o.material) return;
    let crew = false;
    if (ultra || flagship) for (let q = o; q && q !== ship; q = q.parent) {
      if (q.userData.crewMesh || (q.isLOD && q.children[0]?.userData.crewMesh)) { crew = true; break; }
    }
    o.material = sw(o.material, crew);
  });
  const makeLacquer = (modern) => { const m = toon(0xe8141c, null); m.emissive = new THREE.Color(0x3a0002); m.emissiveIntensity = 0.3;
    return injectShine(m, modern ? ULTRA_LACQUER : LACQUER, {}, modern ? 'pvp-lacquer-ultra' : 'pvp-lacquer'); };
  const lacquer = ultra ? (_lacUltra ||= makeLacquer(true)) : (_lac ||= makeLacquer(false));
  if (art && !flagship) { // glossy red lacquer on the gun-port lids, the gun-port band and the stern frieze (by their kit colour), gold everywhere else
    const K = ctx.ud.kitMats || {}, red = new Set([K.lid, K.band2].filter(Boolean).map(m => done.get(m) || m));
    ship.traverse(o => { if (o.isMesh && red.has(o.material)) o.material = lacquer; });
  } else if (!art && !ctx.ud.captainRoute) {
  const G = geos(ctx.ud, low);
  meshOf(G.hull, sw(ctx.base.hull?.material || toon(0xb8862e)), ctx, { outline: 0.05 });
  const gold = goldify(toon(0xffffff, null), F, { k: 1.1, lumK: 1, finish: ultra ? 'trim' : 'legacy' });
  meshOf(G.gold, gold, ctx, { outline: low ? 0 : 0.04 });
  meshOf(G.lac, lacquer, ctx, { outline: 0.05 });
  _win = _win || (() => { const m = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); m.color.set(0xffc46a).multiplyScalar(1.4); return m; })();
  meshOf(G.win, _win, ctx); }
  if (flagship && SHOWCASE_ON) attachFlagship(ctx);
  ship.traverse(o => { if (o.isPointLight) o.intensity *= 0.4; }); // stern lantern light washed the gold out under bloom
  // premium: gold-dust wake, then a taller, bigger galleon (more freeboard; the whole rig rides up with the deck)
  signatureWake(ship, ctx, { c0: 0xfff0b0, c1: 0xffa818, n: 44, size: 320, rise: 0.6 });
  const rig=liftRig(ctx, { lift: 0.55, sx: 1.08, sy: 1.2, sz: 1.1 });
  clearGoldenCabinView(ctx,rig);
}
// The larger cabin fits over the moulded stern. Some original wales,
// outline shells and armour cross the *inside* of its timber spandrels.
// Keep those meshes intact outside (and in shadows/reflections). From a
// camera in the cabin, hide only fragments inside the opaque low walls.
function clearGoldenCabinView(ctx,L){
  const room=ctx.ud.captainRoute?.room;
  if(!room||!L)return;
  const {half,floor,z,length,height}=room;
  const X=half+.115,end=z+length;
  const bounds={value:new THREE.Vector4(X,floor+.023,Math.min(floor+.883,floor+height-.14),z+.065)};
  const aftBound={value:end-.035},inside={value:0},sources=new Map(),localCam=new THREE.Vector3();
  let lastRenderer=null,lastCam=null,lastFrame=-1;
  const updateInside=(renderer,camera)=>{
    const frame=renderer.info.render.frame;
    if(renderer===lastRenderer&&frame===lastFrame&&camera===lastCam)return;
    lastRenderer=renderer;lastFrame=frame;lastCam=camera;
    camera.getWorldPosition(localCam);L.worldToLocal(localCam);
    inside.value=+(Math.abs(localCam.x)<half+.14&&localCam.y>floor+.05&&localCam.y<floor+height+.03&&localCam.z>z+.025&&localCam.z<end+.13);
  };
  function material(m){
    if(sources.has(m))return sources.get(m);
    const n=m.clone(),compile=m.onBeforeCompile,key=m.customProgramCacheKey();
    n.onBeforeCompile=(shader,renderer)=>{
      compile.call(n,shader,renderer);
      shader.uniforms.uGoldenCabinInterior=inside;
      shader.uniforms.uGoldenCabinBounds=bounds;
      shader.uniforms.uGoldenCabinAft=aftBound;
      shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vGoldenCabinPoint;')
        // The outline pass has already pushed transformed along its normals.
        .replace('#include <project_vertex>','vGoldenCabinPoint = transformed;\n#include <project_vertex>');
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vGoldenCabinPoint; uniform float uGoldenCabinInterior,uGoldenCabinAft; uniform vec4 uGoldenCabinBounds;')
        .replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
          if (uGoldenCabinInterior > .5
            && abs(vGoldenCabinPoint.x) < uGoldenCabinBounds.x
            && vGoldenCabinPoint.y > uGoldenCabinBounds.y
            && vGoldenCabinPoint.y < uGoldenCabinBounds.z
            && vGoldenCabinPoint.z > uGoldenCabinBounds.w
            && vGoldenCabinPoint.z < uGoldenCabinAft) discard;`);
    };
    n.customProgramCacheKey=()=>key+'|gold-cabin-interior';
    sources.set(m,n);return n;
  }
  const identity=q=>q.position.lengthSq()<1e-12&&Math.abs(q.quaternion.w-1)<1e-9&&
    Math.abs(q.scale.x-1)+Math.abs(q.scale.y-1)+Math.abs(q.scale.z-1)<1e-9;
  const roots=[...L.children.filter(o=>o.isMesh),ctx.ud.hullDress,ctx.ud.traitsMesh].filter(Boolean);
  for(const root of roots)root.traverse(o=>{
    if(!o.isMesh||o.userData.waterMask||o.userData.goldenCabinMasked||Array.isArray(o.material)||o.material.transparent)return;
    // Only rigid meshes baked in the cabin's coordinate frame. Excludes
    // the cabin, moving hardware, gear, and any hull meshes out of range.
    for(let q=o;q!==L;q=q.parent)if(!q||!identity(q))return;
    const g=o.geometry;if(!g.boundingBox)g.computeBoundingBox();
    const b=g.boundingBox;if(!b||b.min.x>X||b.max.x< -X||b.max.y<floor-.06||
      b.min.y>bounds.value.z+.06||b.max.z<z||b.min.z>end)return;
    o.material=material(o.material);o.userData.goldenCabinMasked=true;
    const before=o.onBeforeRender;
    o.onBeforeRender=function(renderer,scene,camera,...rest){
      before?.call(this,renderer,scene,camera,...rest);updateInside(renderer,camera);
    };
  });
}

// per-frame (local + remote): the glint sweep runs faster with the ship's speed. No-op on other skins.
export function goldenTick(mesh, { speed = 0, dt = 1 / 60 } = {}) { // (sweeps also run without it, on the shared clock)
  if (mesh?.userData?.skinId !== 'golden') return;
  const F = mesh.userData.pvpFx; if (F?.uPhase) F.uPhase.value += dt * (0.05 + Math.abs(speed) * 0.02);
}
export const GOLDEN_PVP = { id: 'golden', killsRequired: GOLDEN_KILLS, partsOverride: goldenPartsOverride, tick: goldenTick };
export default GOLDEN_PVP;
