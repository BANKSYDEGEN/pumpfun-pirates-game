// [island-rework] D3 ROPE BRIDGE approaches (BANKSY 3:49 PM "I liked that hanging bridge … but no way to get to it"; 5:33 PM "fix those 3 first").
// The bridge itself (foot.js ROPE_BRIDGE, trail A over the river gorge at foot (16, -82), deck y 35.2, 39 m, sag 1.95) is KEPT as is:
// its deck was already walkable (bridgeAt: the planks are the floor, the rope rails bound you). Why nobody got onto it:
//   - trail A's painted path never goes there: it dives 2.5:1 down the gorge wall, crosses the river UNDER the bridge and climbs out
//   - the only ways onto the deck were the two bare 5 m ramp slots foot.js v105 carved along the bridge axis (grade 0.5): unpainted,
//     unlit, walled in by the gorge, invisible from the trail (the south one also dead-ends in a cliff at z -160)
// Now: both slots are real APPROACHES: painted like a trail, STONE steps on timber stringers (concept D3_rope_bridge.jpg) (the tread you see is the height you stand on),
// rope handrails on posts, lamps, and a ROPE BRIDGE signpost where each approach meets trail A (south: (16, -148), north: (17, -58)).
// Cosmetic only. Nothing pays gold (flags.js).
import * as THREE from 'three';
import { Kit, M, box, cyl, hash, W, C, walkSlab, walkStone } from './common.js';
import { LIB_ID } from '../libTex.js';
export const RB = { x: 16, zS: -103, zN: -64, s0: -104, s1: -150, n0: -63, n1: -45, hw: 1.9 }; // s0 / n0 = where foot.js bridgeAt takes over (deck end z -103 / -64 + its 1 m landing): the steps meet it at its height, no lip
// the v105 slots left a 1.7-1.8 m LIP at both deck ends (deck y 35.24, slot ground 37.1-37.2 right past it: the walker's 1.25 grade limit
// can't climb that, which is why the bridge felt unreachable). Cut each slot to a straight grade from the deck end (y 35.24) to where it
// meets the old slot floor, and lay the steps on that line: deck end -> steps -> slot -> trail A with no lip.
const DECK_Y = 35.24, CUT_S = [RB.x, -104, DECK_Y + 0.06, RB.x, -114, 41.6], CUT_N = [RB.x, -63, DECK_Y + 0.06, RB.x, -53, 40.6]; // start >= the deck y: foot.js finds the deck ends where the ground reaches it, so they stay put
// The deck-facing 12 m on each side uses one grade for visible treads,
// physical walking and the underlying slot. Upper endpoints meet the
// original terrain about 2 m beyond the old cut's abrupt join.
const LAND_Y=DECK_Y+.12;
const APRON_DEPTH=.20, APRON_CENTER=DECK_Y-.063;
// The rendered end boards cover the existing one-meter bridge support.
// Keep the nominal deck unchanged for movement; this is visual foot contact.
export function ropeApronContact(x,z) {
  if (Math.abs(x-RB.x)>=1.345) return null;
  if (z>=RB.s0&&z<RB.zS || z>RB.zN&&z<=RB.n0) return APRON_CENTER+APRON_DEPTH/2;
  return null;
}
const LAND_S={join:RB.s0,topZ:-116,topY:42.16};
const LAND_N={join:RB.n0,topZ:-51,topY:43.40};
const landing = (z) => z < -82 ? LAND_S : LAND_N;
function gradeAt(z,f) {
  const t=(z-f.join)/(f.topZ-f.join);
  return LAND_Y+(f.topY-LAND_Y)*Math.max(0,Math.min(1,t));
}
export function ropeLandingGround(x,z,h) {
  // Include only the three grid columns that actually interpolate beneath
  // the stairs at the real low-tier vertex spacing; never raise the river.
  if (Math.abs(x-RB.x)>4.05 || !((z>=-116&&z<=-100)||(z>=-68&&z<=-48))) return h;
  const f=landing(z);
  // Extend the same line through the adjoining grid row under the apron;
  // clamping the line there lets bilinear terrain bulge through tread one.
  const t=(z-f.join)/(f.topZ-f.join);
  return Math.min(h,LAND_Y+(f.topY-LAND_Y)*t-.25);
}
function slopedSlab(width, length, rise) {
  const g = box(width, .31, length);
  // Affine shear preserves the 12 box triangles and full horizontal run.
  // applyMatrix4 also transforms the face normals by inverse transpose.
  return g.applyMatrix4(new THREE.Matrix4().set(
    1, 0, 0, 0,
    0, 1, rise / length, 0,
    0, 0, 1, 0,
    0, 0, 0, 1));
}
let PS=[],PN=[];
const prof=(H,z0,z1)=>{
  const n=Math.round(Math.abs(z1-z0)/.5),p=[];
  for(let k=0;k<n;k++){
    const z=z0+(z1-z0)*(k+.5)/n, f=landing(z);
    const t=(z-f.join)/(f.topZ-f.join);
    p.push(t>=0 && t<=1 ? gradeAt(z,f) : H(RB.x,z)+.05);
  }
  return p;
};
export default {
  id: 'rope_bridge', name: 'Rope Bridge approaches', rect: [6, 26, -152, -18],
  terrain: { pads: [], cuts: [[...CUT_S.slice(0, 3), ...CUT_S.slice(3), 2.6].map((v, i) => i === 2 || i === 5 ? v + 0.45 : v), [...CUT_N, 2.6].map((v, i) => i === 2 || i === 5 ? v + 0.45 : v)], paths: [{ id: 'rope_bridge_s', pts: [[RB.x, RB.s0], [RB.x, (RB.s0 + RB.s1) / 2], [RB.x, RB.s1]] }, { id: 'rope_bridge_n', pts: [[RB.x, RB.n0], [RB.x, (RB.n0 + RB.n1) / 2], [RB.x, RB.n1]] }] },
  register(h) {
    const { H } = h, BY = DECK_Y + 0.12; // = foot.js bridge deck end height (+ the 0.12 the walker stands on)
    // decks: z runs from the bridge end outwards; the deck's u = 0 end is its -z end (yaw 0), so the south profile is stored reversed
    PS = prof(H, RB.s1, RB.s0); PN = prof(H, RB.n0, RB.n1);
    h.addDeck({ id: 'rope_bridge_steps_s', x: RB.x, z: (RB.s0 + RB.s1) / 2, hw: RB.hw, hl: Math.abs(RB.s0 - RB.s1) / 2, yaw: 0, y: PS[0], prof: PS, exactContact: true, ya: H(RB.x, RB.s1), yb: BY });
    h.addDeck({ id: 'rope_bridge_steps_n', x: RB.x, z: (RB.n0 + RB.n1) / 2, hw: RB.hw, hl: Math.abs(RB.n1 - RB.n0) / 2, yaw: 0, y: PN[0], prof: PN, exactContact: true, ya: BY, yb: H(RB.x, RB.n1) });
    h.poi('rope_bridge_s', 'Rope bridge (south approach)', RB.x, RB.s1, { clear: 8 }); h.poi('rope_bridge_n', 'Rope bridge (north approach)', RB.x, -58, { clear: 8 });
    for (const [x, z] of [[RB.x - 3.4, RB.s1 + 1.5], [RB.x + 3.4, -57]]) h.addCirc(x, z, 0.35); // signposts
  },
  build({ MATS, OUT, low, H }) {
    const k = new Kit(), near = new THREE.Group(), far = new THREE.Group(); near.name = 'area_rope_bridge'; far.name = 'area_rope_bridge_far';
    const farKit = new Kit(), lib = id => 20 + LIB_ID[id];
    const cutStone=[0xa59e8c,0xb3aa95,0x9c9688], timber=0x705538, dark=0x3a4242;
    const put = (target,g,c,m,id) => target.add(g,c,{m,mat:lib(id),outline:false});
    const steps = (z0, z1, P) => {
      const n=P.length, d=(z1-z0)/n, width=RB.hw*2;
      // Preserve the authored collision profile exactly. Slabs have an
      // unbroken running surface and deeper faces where the grade rises.
      for(let i=0;i<n;i++){
        const z=z0+(i+.5)*d, y=P[i];
        const depth=Math.min(.70,Math.max(.21,y-Math.min(P[i+1]??LAND_Y,P[i-1]??LAND_Y)+.13));
        put(k,walkSlab(width,depth,Math.abs(d),0,low?0:.012),walkStone(i,z0),M(RB.x,y-depth*.5,z),'stone_trim');
        if(i%4===0) {
          const span=Math.min(4,n-i), fz=z+d*(span-1)/2, run=Math.abs(d)*span;
          const f=landing(fz), dist=Math.abs(fz-f.join);
          // Only the calibrated deck-facing cut: retain the exact old
          // shoulders and bridge the final chunk onto its original outer
          // edge so this proxy introduces no new discontinuity there.
          // The north shoulder first slab samples its inside tread,
          // unlike the south slab; hand off one chunk earlier there to
          // avoid dipping a new edge below the rising cut.
          const reach=f===LAND_N ? 8 : 10;
          if (dist < reach) {
            const zA=fz-run*.5, zB=fz+run*.5;
            const outsideTop=f===LAND_N && dist>=reach-2 ? P[i+span]-.005 : y-.005;
            const edge=(u)=>Math.abs(u-f.join)>=reach ? outsideTop : gradeAt(u,f)-.005;
            const yA=edge(zA), yB=edge(zB);
            put(farKit,slopedSlab(width,run,yB-yA),walkStone(i,z0),M(RB.x,(yA+yB)*.5-.155,fz),'stone_trim');
          } else {
            put(farKit,box(width,.31,run),walkStone(i,z0),M(RB.x,y-.16,fz),'stone_trim');
          }
        }
      }
      // Low cheeks outside the walk envelope, with a continuous cap and
      // old timber ropes. Keep the bridge-facing ends open at deck width.
      for(const s of [-1,1]){
        const x=RB.x+s*(RB.hw+.37), posts=[];
        for(let i=0;i<n;i+=3){
          const span=Math.min(3,n-i), mid=Math.min(n-1,i+Math.floor(span/2)), z=z0+(i+span/2)*d, y=P[mid];
          const base=Math.min(y-.48,H(x,z)-.04);
          put(k,box(.46,y+.20-base,Math.abs(d)*span),cutStone[(i/3+1)%3],M(x,(y+.20+base)*.5,z),'stone_ashlar');
          put(k,walkSlab(.54,.105,Math.abs(d)*span,0,low?0:.01),0xa49d8b,M(x,y+.245,z),'stone_trim');
          // One box combines the visible cap and body at distance;
          // use the exact near footprint and foot on each stone course.
          put(farKit,box(.49,y+.292-base,Math.abs(d)*span),cutStone[(i/3+1)%3],
            M(x,(y+.292+base)*.5,z),'stone_ashlar');
          if(i%6===0 || i+span===n){
            const px=RB.x+s*(RB.hw+.20);
            posts.push([px,y,z]);
            put(k,box(.16,.98,.16),timber,M(px,y+.58,z),'timber');
            put(farKit,box(.16,.92,.16),timber,M(px,y+.61,z),'timber');
            if(i%18===0 && s>0){
              put(k,box(.19,.92,.19),timber,M(px,y+1.39,z),'timber');
              put(k,box(.26,.087,.26),dark,M(px,y+1.85,z),'iron');
              put(k,box(.24,.31,.24),dark,M(px,y+2.04,z),'iron');
              W(k,box(.224,.20,.249),0xf3b868,M(px,y+2.05,z),false);
              W(k,box(.249,.20,.224),0xf3b868,M(px,y+2.05,z),false);
              put(k,box(.29,.09,.29),dark,M(px,y+2.23,z),'iron');
              put(farKit,box(.19,.96,.19),timber,M(px,y+1.38,z),'timber');
              put(farKit,box(.25,.33,.25),dark,M(px,y+2.04,z),'iron');
              // Keep the warm lantern face in the stone draw batch.
              put(farKit,box(.237,.18,.255),0xd89b52,M(px,y+2.05,z),'iron');
            }
          }
        }
        for(let j=1;j<posts.length;j++){
          const [xa,ya,za]=posts[j-1], [xb,yb,zb]=posts[j], f=(ya+yb)/2+.94, z=(za+zb)/2;
          const length=Math.hypot(zb-za,yb-ya),mat=M((xa+xb)/2,f,z,0,Math.atan2(zb-za,yb-ya));
          put(k,cyl(.047,.047,length,5),0xb39a69,mat,'rope');
          put(farKit,box(.062,length,.062),0xb39a69,mat,'rope');
        }
      }
    };
    steps(RB.s1,RB.s0,PS); steps(RB.n0,RB.n1,PN);
    // Existing 1m deck collision apron now has matching visible planking.
    // Keep the exact end posts clear (lanes narrower than the bridge kit).
    for(const z of [(RB.zS+RB.s0)*.5,(RB.zN+RB.n0)*.5]){
      put(k,box(2.69,APRON_DEPTH,1.07),0xac8a64,M(RB.x,APRON_CENTER,z),'planks_weathered');
      put(farKit,box(2.69,APRON_DEPTH,1.07),0xac8a64,M(RB.x,APRON_CENTER,z),'planks_weathered');
    }
    // Existing sign locations and colliders, recognizable silhouettes and
    // raised directional marks without a font, texture or interaction.
    for(const [x,z,a] of [[RB.x-3.4,RB.s1+1.5,.30],[RB.x+3.4,-57,Math.PI+.30]]){
      const y=H(x,z);
      put(k,box(.23,2.6,.23),timber,M(x,y+1.28,z),'timber');
      put(k,box(1.48,.43,.115),timber,M(x,y+2.14,z,a),'planks_weathered');
      put(farKit,box(.23,2.6,.23),timber,M(x,y+1.28,z),'timber');
      put(farKit,box(1.48,.43,.115),timber,M(x,y+2.14,z,a),'planks_weathered');
      put(k,box(1.38,.047,.151),dark,M(x,y+2.36,z,a),'iron');
      const n=[Math.sin(a)*.078,Math.cos(a)*.078];
      W(k,box(.77,.052,.045),0xe4c68e,M(x+n[0],y+2.15,z+n[1],a),false);
      for(const v of [-1,1])
        W(k,box(.24,.047,.045),0xe4c68e,M(x+n[0]+Math.cos(a)*.31,y+2.15+v*.064,z+n[1]-Math.sin(a)*.31,a,0,v*.55),false);
    }
    // The narrow south cutting turns toward the steps. A pale inset arrow
    // on the shoulder makes the bend legible before the deck is visible.
    const sx=23.6,sz=-147.25,sy=H(sx,sz);
    put(k,box(.18,2.13,.18),timber,M(sx,sy+1.06,sz),'timber');
    put(k,box(.12,.51,1.28),timber,M(sx+.035,sy+1.94,sz),'planks_weathered');
    put(farKit,box(.18,2.13,.18),timber,M(sx,sy+1.06,sz),'timber');
    put(farKit,box(.12,.51,1.28),timber,M(sx+.035,sy+1.94,sz),'planks_weathered');
    W(k,box(.018,.055,.73),0xe4c68e,M(sx+.104,sy+1.94,sz),false);
    for (const v of [-1,1]) W(k,box(.022,.054,.26),0xe4c68e,
      M(sx+.105,sy+1.94+.067*v,sz+.31,0,v*.60,0),false);
    near.add(k.build(MATS,OUT)); far.add(farKit.build(MATS,OUT));
    return { near, far };
  },
};
