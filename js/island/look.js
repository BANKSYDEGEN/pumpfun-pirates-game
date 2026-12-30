import {skyPhase,sunElevation} from '../skyCycle.js';
import { courtGroundMaps } from './courtFinish.js';
import { HARBOR_SURFACE_ON, HARBOR_SURFACE_GLSL } from './harborTerrainLook.js';
import { gfxFlags } from '../phoneMode.js';
import { shadeGround } from './ground.js';
import { seabedUniforms, DIVE_FLOOR_VERTEX, DIVE_FLOOR_ASSIGN, DIVE_FLOOR_DECL, diveFloorLight } from '../dive/seabedLight.js';
// [Raul] PUMPFUN PIRATES island "look" pass (BANKSY: legit-game quality, cohesive with the toon ships + pirates).
// - Surface detail: 8 tiling hand-painted-style layers generated once at load into ONE RG8 DataArrayTexture (13 layers) (R = albedo
//   detail, G = height), mipmapped. No downloads, no asset files. High 512 px (~5.6 MB GPU), Low 256 px (~1.4 MB).
//   Layers: 0 sand ripples, 1 grass, 2 wood grain, 3 rock, 4 roof tiles, 5 palm bark, 6 leaf veins, 7 plaster.
// - Per-vertex material id (aMat, set by kit.js from the palette) picks the layer; triplanar in island space.
//   Terrain (aMat 1) splat-blends sand <-> grass by the vertex colour + height, with a darker wet band at the waterline.
// - High: bump-from-height normals (derivative perturbation), a soft 6-step toon ramp, warm rim light.
//   Low: half-res layers, albedo detail only (no bump, no rim, no extra passes).
import * as THREE from 'three';
import { SWAY_DECL, SWAY_BODY } from './kit.js';
import { LIB_U, LIB_FDECL, WALK_VDECL, WALK_FDECL } from './libTex.js';   // [Timothy] the shared material library (aMat 21..32 + the town's man-made layers)

import { detailDepth, detailReady, takeDetail } from './terrainDetail.js';
const detailSize = low => low ? (gfxFlags.compact ? 128 : 256) : 512;
export const terrainReady = low => detailReady(detailSize(low));
const _tex = {};
export function detailTexture(low) {
  const S = detailSize(low); if (_tex[S]) return _tex[S];
  const N = detailDepth, data = takeDetail(S);
  const t = new THREE.DataArrayTexture(data, S, S, N);
  t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = low ? 1 : 4; t.needsUpdate = true;
  t.userData.bytes = Math.round(S * S * N * 2 * 4 / 3);
  return (_tex[S] = t);
}
// soft 6-step toon ramp (linear between steps) for the island only
let _ramp = null;
export function softRamp() {
  if (_ramp) return _ramp;
  const v = [78, 112, 150, 196, 232, 255], d = new Uint8Array(v.length * 4); v.forEach((x, i) => d.set([x, x, x, 255], i * 4));
  _ramp = new THREE.DataTexture(d, v.length, 1, THREE.RGBAFormat); _ramp.minFilter = _ramp.magFilter = THREE.LinearFilter; _ramp.generateMipmaps = false; _ramp.needsUpdate = true;
  return _ramp;
}

// metres per texture tile, bump strength, per layer
const SCALE = [7, 5, 2.4, 4, 3.2, 1.6, 2.2, 3.5, 4, 9, 2.6, 3.2, 1.2], BUMP = [0.9, 0.7, 0.8, 1.4, 1.2, 1.0, 0.5, 0.6, 1.2, 1.6, 1.6, 1.4, 0.6];
export const NL = SCALE.length; // layer count (13); aMat 13 = on-foot terrain splat (aW0 / aW1 weights)
const DIVE_GARDEN_ON = typeof location === 'undefined' || new URLSearchParams(location.search).get('divegarden') !== '0';
const VERT_DECL = '\nattribute float aMat; varying float vMat; varying vec3 vOP; varying vec3 vON; attribute vec4 aW0; attribute vec4 aW1; varying vec4 vW0; varying vec4 vW1;\n';
const VERT_BODY = 'vMat = aMat; vOP = position; vON = normal; vW0 = aW0; vW1 = aW1;\n';
function fragDecl(low) {
  return `
uniform sampler2DArray uDetail; uniform float uScale[13]; uniform float uBump[13];
const int LIB_PL[12] = int[12](11, 11, 11, 7, 10, 2, 2, 2, 4, 3, 12, 12); // library layer -> procedural fallback (&plazatex=0 / not loaded)
${WALK_FDECL}
${LIB_FDECL}
${HARBOR_SURFACE_ON ? HARBOR_SURFACE_GLSL : ''}
varying float vMat; varying vec3 vOP; varying vec3 vON; varying vec4 vW0; varying vec4 vW1;
vec2 isTri(int L, vec3 p, vec3 w) { float s = 1.0 / uScale[L]; float l = float(L);
  vec2 r = vec2(0.0);
  if (w.x > 0.01) r += texture(uDetail, vec3(p.zy * s, l)).rg * w.x;
  if (w.y > 0.01) r += texture(uDetail, vec3(p.xz * s, l)).rg * w.y;
  if (w.z > 0.01) r += texture(uDetail, vec3(p.xy * s, l)).rg * w.z;
  return r; }
`;
}
// [nature kit] cut-out cards (aMat 14): the Blender card sheet (palm fronds, leaf clusters, fern, vine) through aCardUv
const CARD_VDECL = '\nattribute vec2 aCardUv; varying vec2 vCUv;\n', CARD_FDECL = '\nuniform sampler2D uCards; varying vec2 vCUv;\n';
// Desktop experiment. Use the native ocean step and current snapped origin to
// reconstruct the same triangle at the shoreline, including past crest samples.
const SHORE_SWASH_FRAG = `
varying vec3 vSwashWorld;
uniform float uSwashStep, uSwashClock, uSwashStorm;
uniform vec3 uSwashOrigin;
uniform mat3 uSwashCove;
uniform vec4 uSwashWaves[4], uSwashC[4], uSwashS[4], uSwashLast[4];
vec4 swashHistory(vec2 world) {
  vec2 cell=(world-uSwashOrigin.xz)/uSwashStep, f=fract(cell);
  float hi=step(1.0,f.x+f.y), dir=1.0-2.0*hi;
  vec2 origin=(floor(cell)+vec2(hi))*uSwashStep+uSwashOrigin.xz;
  vec2 e=mix(f,1.0-f,hi);
  vec4 h=vec4(0.0);
  for(int i=0;i<4;i++){
    vec4 w=uSwashWaves[i], c=uSwashC[i], s=uSwashS[i], l=uSwashLast[i];
    float phase=w.w*dot(w.xy,origin)-sqrt(9.8*w.w)*uSwashClock;
    float sn=sin(phase), cs=cos(phase), C=1.0-e.x-e.y+dot(e,c.xy), S=dir*dot(e,s.xy);
    float im=sn*C+cs*S, re=cs*C-sn*S;
    h+=w.z*vec4(im,im*c.z+re*s.z,im*c.w+re*s.w,im*l.x+re*l.y);
  }
  return h;
}
`;
const SHORE_SWASH_COLOR = `
      vec2 cove=(uSwashCove*vec3(vSwashWorld.xz,1.0)).xy;
      float reach=(1.0-smoothstep(39.0,88.0,distance(cameraPosition,vSwashWorld)))
        *(1.0-smoothstep(2.67,3.05,vSwashWorld.y))
        *smoothstep(.47,.79,normalize(vON).y)
        *smoothstep(1.90,2.15,dot(cove,cove));
      if(reach>.003) {
        vec4 h=swashHistory(vSwashWorld.xz);
        vec2 pS=vOP.xz;
        float advance=smoothstep(-.015,.43,h.x-h.y);
        float pastAdvance=smoothstep(-.015,.45,h.y-h.z);
        float tideBreak=.074*sin(pS.y*.21+pS.x*.063)+.035*sin(pS.y*.44-pS.x*.13);
        float rush=(.22+.37*advance+.16*uSwashStorm)*(1.0+.21*sin(.085*pS.y+.053*pS.x));
        float currentLip=h.x+rush+tideBreak;
        // Attenuate older reaches instead of resetting the dark sand to dry
        // wherever the geometric ocean surface has already withdrawn.
        float ghost=max(h.y+.13+.32*pastAdvance, max(h.z+.08,h.w-.19));
        float dampTop=clamp(max(currentLip-.06,ghost),h.x,h.x+1.15);
        float emerged=smoothstep(-.11,.09,vSwashWorld.y-h.x);
        float retained=(1.0-smoothstep(-.06,.21,vSwashWorld.y-dampTop))*emerged;
        float swashActive=reach*shoreSand;
        float damp=retained*swashActive;
        diffuseColor.rgb*=mix(vec3(1.0),vec3(.52,.575,.595),damp);
        d.y=mix(d.y,.50,damp*.64);
        // A continuous broken leading lip advances with the wave. A much
        // thinner lattice follows the retreat and fades into the dark film.
        float irregular=.51+.23*sin(pS.y*.73-pS.x*.31+.52*sin(pS.x*.21))
          +.15*sin(pS.x*1.39+pS.y*.58+uSwashClock*.29);
        float edge=(1.0-smoothstep(.025,.18,abs(vSwashWorld.y-currentLip)))
          *(.20+.80*smoothstep(.15,.72,irregular)) * mix(.42,1.,advance);
        float trail=retained*(1.0-smoothstep(.17,.66,abs(vSwashWorld.y-h.x-.22)))
          *smoothstep(.46,.86,irregular)*mix(.37,.12,advance);
        float aerated=swashActive*emerged*clamp(edge*.74+trail*.50,0.0,.78);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.74,.80,.79),aerated);
      }
`;
function fragColor(low, cards = false, road = null, cinematic = false, swash = null) {
  return `
float isH = 0.0; float laid = 0.; int isM = int(vMat + 0.5);${low ? '' : `
// Reserved generated-vacant-house selectors 37..41 from village replay.
// Match the original atlas colours, with physically shallow relief.
float facadeRelief=1.0;
if(isM>=37 && isM<=41){
  facadeRelief=isM==37?.090:isM==38?.018:isM==39?.014:isM==40?.012:.020;
  isM=isM==37?21:isM==38?22:isM==39?24:isM==40?26:27;
}`}
if (isM > 0) {
  vec3 tw = pow(abs(normalize(vON)), vec3(4.0)); tw /= (tw.x + tw.y + tw.z);
  vec2 d;
  if (isM == 1) { // terrain: sand <-> grass splat by vertex colour, height-aware edge, wet band at the waterline
    float g = clamp((vColor.g - max(vColor.r, vColor.b)) * 5.0, 0.0, 1.0);
    vec2 ds = isTri(0, vOP, tw), dg = isTri(1, vOP, tw);
    float w = smoothstep(0.3, 0.7, g + (dg.y - ds.y) * 0.45);
    d = mix(ds, dg, w);
    float wet = (1.0 - w) * (1.0 - smoothstep(0.15, 1.25, vOP.y));
    diffuseColor.rgb *= mix(1.0, 0.68, wet); d.x = mix(d.x, 0.55, wet * 0.6);
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.92, 1.0, 0.86), w * (1.0 - d.x) * 0.6);
  } else if (isM == 13) { // [foot] 8-way splat: sand, wet, grass, dirt | rock, cliff, cobble, jungle floor (colour comes from the vertex)
    float w[8]; w[0] = vW0.x; w[1] = vW0.y; w[2] = vW0.z; w[3] = vW0.w; w[4] = vW1.x; w[5] = vW1.y; w[6] = vW1.z; w[7] = vW1.w;
    float harbor = ${HARBOR_SURFACE_ON ? 'harborPaint(vOP)' : '0.0'};
    // Off-axis strata without another set of texture reads. Jungle uses
    // compact leaf litter rather than the vein pattern made for palm cards.
    vec3 qRock=vec3(vOP.x+.22*vOP.y, vOP.y+vOP.z*.13-vOP.x*.055, vOP.z-vOP.y*.19);
    vec3 qSand=vec3(vOP.x*.932+vOP.z*.36,vOP.y,vOP.z*.932-vOP.x*.36);
    ${!low && HARBOR_SURFACE_ON ? `
    // West Harbor land only. 0.05 m is the existing sea datum in
    // coast.js; wave height, seabed and every terrain vertex stay intact.
    float openCoast=harbor*(1.0-smoothstep(-625.0,-610.0,vOP.x))*
      smoothstep(.05,.22,vOP.y)*(1.0-smoothstep(.08,.58,vW1.z));
    float shoreSand=openCoast*smoothstep(.12,.78,vW0.x+vW0.y)*(1.0-smoothstep(4.3,6.8,vOP.y));
    if (shoreSand>.001) {
      vec2 shoreP=vOP.xz+vec2(681.0,231.0);
      // Displace the existing sand sample, not the terrain. Incommensurate
      // directions scramble the old 7m tile without a new texture lookup.
      qSand.xz+=shoreSand*vec2(
        .72*sin(shoreP.y*.32+shoreP.x*.097)+.33*sin(shoreP.x*.61-shoreP.y*.093),
        .63*sin(shoreP.x*.28-shoreP.y*.113)+.29*sin(shoreP.y*.53+shoreP.x*.187));
    }
    ` : ''}

    ${road ? `vec2 roadField=texture2D(uRoad,(vOP.xz-uRoadUV.xy)*uRoadUV.zw).rg;
    vec3 groundFace=cross(dFdx(vOP),dFdy(vOP));
    float grade=smoothstep(.60,.754,abs(groundFace.y)/max(1.e-12,length(groundFace)));
    float aaRoad=min(.18,.5*fwidth(roadField.r));
    float roadWeight = smoothstep(.49-aaRoad,.51+aaRoad,roadField.r)*grade;
    float bedWeight = smoothstep(.335,.635,roadField.g)*grade;
    bool onRoad = roadField.r>.28 && grade>.001;` : `bool onRoad = false;`}
    ${!low && DIVE_GARDEN_ON ? `vec2 reefP = vOP.xz-vec2(-663.,-316.); bool inDive = vOP.y<-.45 && dot(reefP,reefP)<384.0;` : `bool inDive = false;`}
    bool inSkull = vOP.x>40.0 && vOP.x<153.0 && vOP.z>118.0 && vOP.z<241.0;
    bool needSand = w[0]>0.02 || w[1]>0.02 || inDive${!low && HARBOR_SURFACE_ON ? ' || shoreSand>0.001' : ''};
    bool needDirt = w[3]>0.001 || w[7]>0.001 || inSkull || inDive || onRoad${road ? ' || bedWeight>.001' : ''}${!low && HARBOR_SURFACE_ON ? ' || shoreSand>0.001' : ''};
    bool needRock = w[4]>0.001 || w[5]>0.001 || inSkull || inDive${!low && HARBOR_SURFACE_ON ? ' || openCoast>0.001' : ''};
    bool needCliff = w[5]>0.02 || (needRock && harbor>0.001 && (1.0-tw.y)>0.001);
    bool needCobble = w[6]>0.02 || onRoad;
    vec2 L[8];
    L[0]=needSand ? isTri(0,qSand,tw) : vec2(.5); L[1]=L[0]*vec2(.83,.66);
    L[2]=vec2(.5);
    if (w[2] > 0.02) {
      vec3 qGrass=vec3(vOP.x*.857-vOP.z*.515,vOP.y,vOP.z*.857+vOP.x*.515);
      qGrass.xz+=vec2(1.9,-2.3)*sin(qGrass.zx*vec2(.037,.029));
      L[2]=isTri(1,qGrass,tw);
    }
    L[3]=needDirt ? isTri(8,vec3(vOP.x+vOP.z*.18,vOP.y,vOP.z-vOP.x*.12),tw) : vec2(.5);
    L[4]=needRock ? isTri(3,qRock,tw) : vec2(.5);
    L[5]=needCliff ? isTri(9,qRock,tw) : vec2(.5);
    // One pitch and phase through the hill junction. The procedural fallback
    // uses the same 2 m repeat while the shared KTX2 library is streaming.
    vec4 cobbleMap=vec4(.5);
    L[6]=vec2(.5);
    if (needCobble) {
      if (uLibOn>.5) {
        cobbleMap=libTri(4,vOP,normalize(vON),0.,vOP.xz);
        L[6]=vec2(.5,.5+(cobbleMap.a-.5)*.28);
      } else {
        L[6]=isTri(10,vOP*1.3,tw);
        cobbleMap=vec4(vec3(L[6].x),L[6].y);
      }
    }
    L[7]=vec2(.5); if (w[7] > 0.02) L[7]=isTri(8,vOP*1.27+vec3(11.43,1.64,-2.71),tw);
    L[0].x=mix(L[0].x,.5,harbor*.20);
    L[1].x=mix(L[1].x,L[0].x*.84,harbor*.55);
    L[4]=mix(L[4],L[5],harbor*(1.0-tw.y)*.20);
    float blendWidth=.31+harbor*.04;
    float mx = 0.0; for (int i = 0; i < 8; i++) { w[i] = w[i] > 0.02 ? w[i] + L[i].y * 0.5 : 0.0; mx = max(mx, w[i]); }
    vec2 acc = vec2(0.0); float ws = 0.0; for (int i = 0; i < 8; i++) { float k = max(w[i] - (mx - blendWidth), 0.0); acc += L[i] * k; ws += k; }
    d = acc / max(ws, 1e-4);
    // Read existing albedo and height as soil stains, damp tideline and
    // mineral faces instead of flat, sharply separated colour bands.
    float green=clamp(vW0.z+vW1.w,0.0,1.0);
    // A low-frequency continuous field survives texture mips on both
    // tiers without taxing the atlas or creating tiled fields in the distance.
    float field=.5+.22*sin(vOP.x*.116-vOP.z*.069+.6*sin(vOP.z*.042))
                  +.20*sin(vOP.z*.121+vOP.x*.073+.7*sin(vOP.x*.036));
    float wet=clamp(vW0.y,0.0,1.0);
    float stone=clamp(vW1.x+vW1.y,0.0,1.0);
    float earth=clamp(vW0.w+vW1.w*.70,0.0,1.0);
    float grit=smoothstep(.31,.86,.65*L[3].x+.35*L[3].y);
    diffuseColor.rgb *= mix(vec3(1.),mix(vec3(.75,.70,.61),vec3(1.07,1.03,.96),grit*.76+field*.24),earth*.79);
    float shade=smoothstep(.26,.72,.57*d.x+.43*d.y);
    diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.81,.86,.77),vec3(1.10,1.09,.98),shade*.68+field*.32), green*.87);
    diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.67,.73,.75),vec3(.93,.96,.92),shade), wet*.93${!low && HARBOR_SURFACE_ON ? '*(1.0-.74*shoreSand)' : ''});
    diffuseColor.rgb *= mix(vec3(1.), mix(vec3(.73,.80,.82),vec3(1.13,1.085,.97),shade),stone*.63);
    if(harbor>.001) {
      float cliff=stone*smoothstep(.27,.72,1.0-tw.y);
      float bedding=sin(vOP.y*.64+vOP.x*.047-vOP.z*.052+(L[4].y-.5)*3.20);
      diffuseColor.rgb*=1.0+harbor*cliff*bedding*.065;
    }
    ${!low && HARBOR_SURFACE_ON ? `
    if (shoreSand>.001) {
      // Irregular wick line above the current surveyed shore; avoid a
      // paper-straight contour or dark bands on the plaza cobbles.
      float wrack=.135*sin(vOP.z*.217+vOP.x*.073)+.053*sin(vOP.z*.41-vOP.x*.163);
      float seep=1.0-smoothstep(.47,1.45,vOP.y+wrack*1.45);
      float grain=smoothstep(.31,.79,.58*L[0].x+.42*L[0].y);
      vec3 drySand=mix(vec3(.83,.86,.83),vec3(1.30,1.31,1.28),.48*field+.52*grain);
      vec3 wetSand=mix(vec3(.49,.51,.50),vec3(.79,.80,.77),.65*grain+.35*field);
      // Only material detail: wet pack loses its sharp wind ripple relief.
      diffuseColor.rgb*=mix(vec3(1.0),mix(drySand,wetSand,seep*.92),shoreSand);
      d.y=mix(d.y,.50,seep*shoreSand*.56);
      ${swash ? SHORE_SWASH_COLOR : ''}
      float deposited=smoothstep(.36,.68,L[3].x*.43+L[4].y*.57) *
        smoothstep(.16,.51,field+stone*.44);
      // Silt mottles and glints only where existing material signals grit.
      float gravel=smoothstep(.36,.68,stone+.34*L[0].y)*deposited;
      diffuseColor.rgb*=mix(vec3(1.0),mix(vec3(.79,.80,.77),vec3(1.12,1.12,1.07),grain),shoreSand*gravel*.62);
    }
    float ledgeCoast=openCoast*stone*(1.0-smoothstep(18.0,24.0,vOP.y));
    if (ledgeCoast>.002) {
      // Broken, oblique bedding and fine oxide stains, only on existing
      // stone. No squares, faux boulders, or separate rock geometry.
      float seam=vOP.y*.74+vOP.z*.109-vOP.x*.071+(L[4].y-.50)*2.4;
      float stratum=.5+.5*sin(seam);
      float f=clamp(fwidth(seam)*.42,.02,.20);
      float seamDust=smoothstep(.48-f,.78+f,stratum);
      float minerals=.56*seamDust+.44*shade;
      diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.70,.78,.82),vec3(1.22,1.13,1.00),minerals),ledgeCoast*.72);
    }
    ` : ''}
    ${low || !DIVE_GARDEN_ON ? '' : `
    // Dive Garden: bedding stays on the actual terrain, not an overlay floor.
    // Sand ripples and limestone reuse the existing loaded surface samples.
    if(inDive) {
      vec2 reefLocal=reefP/vec2(13.,18.);
      float reefBlend=1.-smoothstep(.58,1.12,dot(reefLocal,reefLocal));
      float trench=1.-smoothstep(.19,.44,abs(reefLocal.x+.085*sin(reefP.y*.25)));
      float ripplePhase=reefP.y*2.50+reefP.x*.71+.69*sin(reefP.x*.57)+.36*sin(reefP.y*.33);
      float ripple=sin(ripplePhase);
      float aa=1.-smoothstep(.45,2.25,fwidth(ripplePhase));
      float cover=smoothstep(.22,.81,abs(reefLocal.x)+.46*(1.-tw.y)+.24*(L[3].y-.45))*(1.-.82*trench);
      vec3 sand=mix(vec3(.190,.180,.128),vec3(.365,.333,.241),smoothstep(.16,.84,L[0].x*.77+field*.23));
      sand*=1.+.18*aa*ripple;
      float seams=.5+.5*sin(reefP.y*.42+vOP.y*1.07+reefP.x*.25+L[4].y*.94);
      vec3 lime=mix(vec3(.122,.136,.105),vec3(.326,.333,.256),smoothstep(.18,.89,L[4].x*.61+seams*.39));
      float lightFall=1.-.46*smoothstep(3.5,12.,-vOP.y);
      vec3 beds=mix(sand,lime,cover)*mix(vec3(.68,.91,.98),vec3(1.),lightFall)*lightFall;
      diffuseColor.rgb=mix(diffuseColor.rgb,beds,reefBlend*smoothstep(.45,2.2,-vOP.y)*.91);
      d=mix(d,mix(vec2(.52+.15*aa*ripple,.43+.12*aa*ripple),L[4],cover),reefBlend*.72);
    }
    `}
    // Skull Peak reads as layered natural limestone, not a masonry tile.
    // No extra samples or lookups; all stains live on the terrain itself.
    if(inSkull){
      vec2 hill=(vOP.xz - vec2(93.0,176.0))/vec2(51.0,61.0);
      float blend=1.0-smoothstep(.55,1.0,dot(hill,hill));
      float rock=smoothstep(.18,.77,vW1.x)*blend;
      float dust=smoothstep(.19,.79,vW0.w)*blend;
      vec2 p=vOP.xz-vec2(90.,185.);
      float kink=.31*sin(p.x*.17+p.y*.18)+.18*sin(p.y*.37-p.x*.12);
      float stratum=vOP.y*.71+p.x*.063+p.y*.16+kink;
      float ledge=fract(stratum);
      float feather=clamp(fwidth(stratum)*.5,.018,.15);
      float joint=1.0-smoothstep(.04,.07+feather,ledge);
      float lip=smoothstep(.08,.18,ledge)*(1.-smoothstep(.22,.40,ledge));
      float seamContinuity=.38+.62*smoothstep(.17,.83,.5+.36*sin(p.x*.23+p.y*.18+vOP.y*.17+kink));
      float seep=smoothstep(.58,.96,.52+.30*sin(p.x*.31-p.y*.23+kink)+.17*sin(p.y*.65+p.x*.08));
      float vein=smoothstep(.70,.92,.54+.33*sin(stratum*.38+.6*sin(p.x*.17)));
      float coarse=smoothstep(.20,.80,L[4].x*.68+L[4].y*.32);
      vec3 chalk=mix(vec3(.195,.189,.157),vec3(.447,.419,.355),coarse*.68+vein*.30);
      chalk=mix(chalk, chalk*vec3(.60,.70,.61),seep*.44);
      chalk*=1.0-seamContinuity*(.22*joint-.085*lip);
      ${low?'':`
      float flake=fract(p.x*.41-p.y*.29+vOP.y*.16+.32*L[4].y);
      chalk*=1.-.17*(1.-smoothstep(.016,.05+fwidth(flake),flake))*(.5+.5*seep);
      `}
      diffuseColor.rgb=mix(diffuseColor.rgb,chalk,rock*.88);
      vec3 dustTint=mix(vec3(.205,.173,.126),vec3(.383,.315,.228),grit*.74+field*.24);
      diffuseColor.rgb=mix(diffuseColor.rgb,dustTint,dust*.72);
    }
    ${road ? `
    // A narrow, softly compacted soil shoulder continues into unpaved
    // lanes. Keep the pavement lip independent of the height texel.
    float shoulder = smoothstep(.28,.52,roadField.r)*grade;
    float dust=max(bedWeight,shoulder);
    if (dust>.001) {
      vec3 bakedEarth = vec3(.274,.187,.109)*mix(.84,1.06,field)*mix(.81,1.16,grit);
      diffuseColor.rgb=mix(diffuseColor.rgb,bakedEarth,.84*dust);
      d=mix(d,vec2(.5,mix(.5,L[3].y,.43)),dust);
    }
    if (onRoad) {
      laid=roadWeight;
      d=mix(d,vec2(.5,L[6].y),laid);
      diffuseColor.rgb=mix(diffuseColor.rgb,walkSetts(plazaStone,cobbleMap),laid);
    }
    // Preserve off-path garden soil. No second cobble layer over the road.
    if(uCourtOn>.5 && dust<.999 && vOP.x>-459. && vOP.x< -342. && vOP.z>-173. && vOP.z< -23. && vOP.y>1.9){
      vec2 margin=min(vOP.xz+vec2(459.,173.),vec2(-342.,-23.)-vOP.xz);
      float dist=distance(cameraPosition,vOP);
      float gate=smoothstep(0.,8.,min(margin.x,margin.y))*smoothstep(1.9,4.5,vOP.y)*(1.-smoothstep(55.,126.,dist));
      bool steep=normalize(vON).y<.77;
      float layer=steep?14.:13.;
      vec2 plane=steep?(abs(vON.z)>abs(vON.x)?vOP.xy:vOP.zy):vec2(vOP.x,-vOP.z);
      vec2 tile=vec2(mod(layer,4.),3.-floor(layer*.25));
      vec2 st=(tile+.015625+fract(plane/(steep?4.2:2.8))*.96875)*.25;
      vec3 texel=textureLod(uCourtEarth,st,clamp(log2(max(1.,dist*.27)),0.,3.)).rgb;
      diffuseColor.rgb*=mix(vec3(1.),clamp(texel*texel*1.676,vec3(.30),vec3(1.5)),gate*(1.-dust)*.65);
    }
    ` : ''}
    ${low ? '' : `
    vec2 grain = texture(uDetail,vec3(vOP.xz*0.071 + vOP.y*0.023,8.0)).rg;
    // Reuse High's existing grain lookup to read broader dry patches from
    // an aerial view. No extra per-fragment maps.
    float dryPatch=smoothstep(.25,.77,grain.x);
    diffuseColor.rgb *= mix(vec3(.81,.86,.89),vec3(1.15,1.10,1.01),mix(dryPatch,.5,laid));
    diffuseColor.rgb *= mix(.85,1.10,smoothstep(.20,.76,d.y));
    d.y += (grain.y-.5)*.18*(1.-laid);
    // High height derivatives exaggerated near grass into square-ish
    // shadow stamps. Keep their albedo detail and subdue only this relief.
    d.y = mix(d.y,.51,clamp(green*.82+stone*.26+earth*.32,0.,.88));
    `}
  }${cards ? ` else if (isM == 14) { vec4 cc = texture2D(uCards, vCUv); if (cc.a < 0.5) discard; diffuseColor.rgb *= cc.rgb * 1.35; d = vec2(0.5, dot(cc.rgb, vec3(0.3, 0.6, 0.1)) * 1.4); }` : ''}
  else if (isM == 15) { // broadleaf bark: existing grain layer, running up the trunk
    vec3 p = vOP;
    // The timber layer has grain along U. On the two trunk sides map the
    // height to U, with a shallow lean and unsynchronised projection.
    vec2 dx = texture(uDetail,vec3(p.y*.19+p.z*.11,p.z*.92+p.y*.035,2.)).rg;
    vec2 dz = texture(uDetail,vec3(p.y*.18-p.x*.07,p.x*.86-p.y*.032+.37,2.)).rg;
    vec2 dy = texture(uDetail,vec3(p.x*.27+p.z*.08,p.z*.55+p.x*.23,8.)).rg;
    vec2 bark = dx*tw.x + dy*tw.y + dz*tw.z;
    d = vec2(mix(.5,bark.x,.62),mix(.5,bark.y,.34));
    diffuseColor.rgb *= vec3(1.16,1.07,1.00);
  }
  else if (isM >= 21 || (uLibOn > 0.5 && (isM == 4 || isM == 7 || isM == 10 || isM == 11))) { // [Timothy] material library layer (libTex.js)
    int li = isM >= 21 ? min(isM - 21, 11) : (isM == 4 ? 8 : isM == 7 ? 3 : isM == 10 ? 4 : 0);
    if (uLibOn > 0.5) {
      vec3 Nlib=normalize(vON);
      vec4 lt=libTri(li,vOP,Nlib,0.,vWalkPlane);
      float cap=smoothstep(.66,.92,Nlib.y);
      laid=li==4?cap:0.;
      vec3 color=diffuseColor.rgb*lt.rgb*2.;
      if (laid>0.) color=mix(color,walkSetts(diffuseColor.rgb,lt),laid);
      diffuseColor.rgb=color;
      d=vec2(.5,mix(lt.a,.5,laid*.72+((li==0||li==1||li==6)?cap*.49:0.)));
    } else {
      d=isTri(LIB_PL[li],vOP,tw);
    }${low ? '' : ' if(facadeRelief<1.0) d.y=mix(.5,d.y,facadeRelief);'}
  }
  else d = isTri(min(isM, 12), vOP, tw);
  ${low ? '' : `
  if (isM == 14 || isM == 6) {
    float sunlit = clamp(vON.y*0.5+0.5,0.0,1.0);
    diffuseColor.rgb *= mix(vec3(0.56,0.78,0.89),vec3(1.14,1.04,0.78),sunlit);
  }
  if (laid<.999 && (isM == 3 || isM == 7 || isM == 4 || isM >= 21)) {
    float patina = texture(uDetail,vec3((vOP.xz+vOP.y*vec2(0.52,0.39))*0.19,8.0)).r;
    diffuseColor.rgb *= mix(vec3(0.70,0.76,0.79),vec3(1.12,1.06,0.95),smoothstep(0.22,0.78,patina));
  }`}
  ${cinematic ? `
  // Broad variation breaks up repeated rock, sand and timber tiles on Ultra.
  // Flooded sand is darker than dry sand without changing any collision or geometry.
  if (laid<.999 && (isM == 1 || isM == 13 || isM == 3 || isM == 7 || isM == 4 || isM >= 21)) {
    float macro = texture(uDetail, vec3(vOP.xz * 0.0104 + vOP.y * vec2(0.017,0.009),8.0)).r;
    diffuseColor.rgb *= mix(vec3(0.76,0.81,0.83), vec3(1.10,1.055,0.98), smoothstep(0.16,0.83,macro));
    if (isM == 13) {
      float damp = smoothstep(0.08,0.63,vW0.y);
      diffuseColor.rgb *= mix(vec3(1.0),vec3(0.66,0.73,0.77),damp);
    }
  }
  ` : ''}
  diffuseColor.rgb *= 0.7 + 0.6 * d.x; isH = d.y;
}
`;
}
const FRAG_BUMP = `
if (isM > 0) { // bump from the height layer (screen-space derivatives), no tangents needed
  vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition);
  float hx = dFdx(isH), hy = dFdy(isH); vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
  vec3 grad = sign(det) * (hx * r1 + hy * r2) * (isM == 15 ? 0.40 : uBump[isM == 1 || isM == 13 ? 0 : min(isM, 12)]) * (isM == 14 ? 0.5 : 1.0);
  normal = normalize(abs(det) * normal - grad);
}
`;
const FRAG_RIM = `
if (laid<.999 && isM != 1 && isM != 13) { float rim = pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0); outgoingLight += vec3(1.0, 0.86, 0.66) * rim * 0.22 * diffuseColor.rgb; }
`;
// patch a MeshToonMaterial with the island surface (and optional palm sway)
// One setup allocation on explicit opt-in. Time, origin and wave amplitude remain live references.
export function beachSwashUniforms(ocean, coast, toHarbor) {
  const step = ocean.mesh?.userData.step, waves = ocean.uniforms?.uWaves, clock = ocean.uniforms?.uTime;
  if (!(step > 0) || !clock || !ocean.uniforms?.uStorm || waves?.value.length !== 4 || !coast?.SWIM_COVE) return null;
  const phase = (w, dt) => Math.sqrt(9.8*w.w)*dt;
  const trig = fn => waves.value.map(w => new THREE.Vector4(
    fn(step*w.w*w.x), fn(step*w.w*w.y), fn(phase(w,.36)), fn(phase(w,.96))));
  const C=coast.SWIM_COVE, xyz=(x,z)=>toHarbor(...coast.t2w(x,z));
  const a=xyz(C.lx,C.lz), b=xyz(C.lx+1,C.lz), c=xyz(C.lx,C.lz+1);
  const ux=(b[0]-a[0])/C.ax, uz=(b[1]-a[1])/C.ax, vx=(c[0]-a[0])/C.az, vz=(c[1]-a[1])/C.az;
  const blockCove = new THREE.Matrix3().set(ux,uz,-ux*a[0]-uz*a[1],vx,vz,-vx*a[0]-vz*a[1],0,0,1);
  return { uSwashStep:{value:step}, uSwashClock:clock, uSwashStorm:ocean.uniforms.uStorm,
    uSwashOrigin:{value:ocean.mesh.position}, uSwashWaves:waves, uSwashC:{value:trig(Math.cos)}, uSwashS:{value:trig(Math.sin)},
    uSwashLast:{value:waves.value.map(w=>new THREE.Vector4(Math.cos(phase(w,1.87)),Math.sin(phase(w,1.87)),0,0))},
    uSwashCove:{value:blockCove} };
}
// Reuse the existing sky's hemisphere colour to fade the authored lamp
// falloff; no light objects, textures or per-frame updates. Only walkable
// harbor stone near the real plaza lanterns receives the spill.
function plazaLampFragment(anchors,low=false) {
  const lamps=anchors.filter(p=>p.length===2&&p.every(Number.isFinite)).slice(0,16);
  if(!lamps.length)return null;
  // Exact authored footprint with a 10 m falloff margin. The nearest
  // distance gives the existing monotone max-falloff look for one division,
  // even with all seven street lamps, rather than a light object per lamp.
  const loX=(Math.min(...lamps.map(p=>p[0]))-10).toFixed(3),
        hiX=(Math.max(...lamps.map(p=>p[0]))+10).toFixed(3),
        loZ=(Math.min(...lamps.map(p=>p[1]))-10).toFixed(3),
        hiZ=(Math.max(...lamps.map(p=>p[1]))+10).toFixed(3);
  const coords=lamps.map(([x,z])=>`plazaD=vOP.xz-vec2(${x.toFixed(3)}, ${z.toFixed(3)}); plazaNearest=min(plazaNearest,dot(plazaD,plazaD));`).join(' ');
  return {
    decl: `
float plazaFalloff(vec2 p) {
  float rr=dot(p,p), t=clamp(1.0-rr/88.0,0.0,1.0);
  return t*t/(1.0+0.085*rr);
}
`,
    light: `
#if NUM_HEMI_LIGHTS > 0
  if ((isM == 10 || isM == 25) && abs(vOP.y - 2.73) < 0.14 && vON.y > 0.85 &&
      vOP.x > ${loX} && vOP.x < ${hiX} && vOP.z > ${loZ} && vOP.z < ${hiZ}) {
    float plazaNight = 1.0 - smoothstep(0.17, 0.52, hemisphereLights[0].skyColor.r);
    if (plazaNight > 0.0) {
      vec2 plazaD; float plazaNearest=88.0;
      ${coords}
      float plazaT=clamp(1.0-plazaNearest/88.0,0.0,1.0);
      float plazaSpill=plazaT*plazaT/(1.0+.085*plazaNearest);
      outgoingLight += diffuseColor.rgb * vec3(1.0,0.70,0.40) * (0.43*plazaNight*plazaSpill);
    }
  }
  ${low?'':`
  // The bridge uses the same four real panes as its art. Restrict the
  // receiving field to the actual timber tread, without lighting hillsides,
  // the river, other buildings or the entire map. No additional texture tap.
  if (hemisphereLights[0].skyColor.r < .52 && isM == 2 &&
      vOP.x > 247.0 && vOP.x < 273.0 &&
      vOP.z > -86.0 && vOP.z < -29.0 &&
      vOP.y > 20.33 && vOP.y < 21.38 && vON.y > 0.70) {
    float bridgeNight = 1.0 - smoothstep(0.17, 0.52, hemisphereLights[0].skyColor.r);
    float bridgeSpill = max(
      max(plazaFalloff(vOP.xz - vec2(261.324, -80.487)),
          plazaFalloff(vOP.xz - vec2(266.676, -79.513))),
      max(plazaFalloff(vOP.xz - vec2(253.324, -36.487)),
          plazaFalloff(vOP.xz - vec2(258.676, -35.513))));
    outgoingLight += diffuseColor.rgb * vec3(1.0,0.62,0.31) * (0.41*bridgeNight*bridgeSpill);
  }
`}
#endif
`
  };
}
// Dual-layer animated sunlight caustics on real 3D submerged terrain (PC High/Ultra only; zero extra texture taps).
const SEABED_CAUSTICS_DECL = `
uniform float uCausticTime;
float seabedCausticWeb(vec2 p, float t) {
  vec2 a = p * 0.44 + vec2(t * 0.42, -t * 0.28);
  vec2 b = p * 0.61 + vec2(-t * 0.31, t * 0.38);
  float w1 = sin(a.x + sin(a.y * 1.17 + t * 0.55)) * sin(a.y + cos(a.x * 1.09 - t * 0.47));
  float w2 = sin(b.x * 1.13 - cos(b.y * 0.93 - t * 0.51)) * sin(b.y * 0.97 + sin(b.x * 1.21 + t * 0.43));
  float r1 = pow(clamp(1.0 - abs(w1), 0.0, 1.0), 5.0);
  float r2 = pow(clamp(1.0 - abs(w2), 0.0, 1.0), 5.0);
  return clamp(r1 * 0.62 + r2 * 0.54 + r1 * r2 * 0.70, 0.0, 1.4);
}
`;
const SEABED_CAUSTICS_LIGHT = `
#if NUM_HEMI_LIGHTS > 0
  if (isM == 13 && vOP.y < 0.35 && vOP.y > -10.5 && vON.y > 0.20) {
    float subDepth = max(0.0, 0.25 - vOP.y);
    float day = smoothstep(0.16, 0.56, hemisphereLights[0].skyColor.r);
    float depthFade = smoothstep(0.0, 0.55, subDepth) * (1.0 - smoothstep(2.6, 10.0, subDepth));
    float distFade = 1.0 - smoothstep(32.0, 84.0, length(vViewPosition));
    float upFace = smoothstep(0.20, 0.72, vON.y);
    float cMask = day * depthFade * distFade * upFace;
    if (cMask > 0.002) {
      float web = seabedCausticWeb(vOP.xz, uCausticTime);
      // Warm sunlit sand lift + turquoise-gold shimmering caustic network on the real seabed
      outgoingLight += diffuseColor.rgb * (vec3(0.14, 0.22, 0.20) * depthFade * day * distFade * 0.55 + vec3(0.55, 0.88, 0.86) * web * cMask * 0.62);
    }
  }
#endif
  if (isM == 13 && vOP.y > -0.20 && vOP.y < 1.55 && vON.y > 0.35) {
    // Darkened, glossy wet shoreline sand band washed by incoming surf
    float wetBand = (1.0 - smoothstep(0.15, 1.45, vOP.y)) * smoothstep(-0.20, 0.05, vOP.y) * smoothstep(0.12, 0.72, vW0.x + vW0.y);
    if (wetBand > 0.005) {
      vec3 Vw = normalize(vViewPosition);
      float wetF = pow(1.0 - max(dot(normalize(normal), Vw), 0.0), 3.0);
      outgoingLight = outgoingLight * mix(1.0, 0.68, wetBand) + vec3(0.26, 0.34, 0.38) * wetF * wetBand * 0.55;
    }
  }
`;
export function islandSurface(mat, { low, uTime = null, sway = false, cards = null, road = null, swashPilot = null, plazaLamps = null }) {
  const swash = !low && HARBOR_SURFACE_ON && swashPilot;
  const tex = detailTexture(low);
  const cinematic = !low && gfxFlags.ultra;
  const plaza = plazaLamps ? plazaLampFragment(plazaLamps,low) : null;
  mat.gradientMap = softRamp();
  mat.onBeforeCompile = (s) => {
    if (road) {
      if(!s.islandGround){
        const court=courtGroundMaps(low);
        s.uniforms.uCourtEarth=court.rgb;
        s.uniforms.uCourtOn=court.ready;
        s.fragmentShader='uniform sampler2D uCourtEarth; uniform float uCourtOn;\n'+s.fragmentShader;
      }
      s.uniforms.uRoad = { value: road.tex };
      s.uniforms.uRoadUV = { value: road.uv };
      s.fragmentShader = 'uniform sampler2D uRoad; uniform vec4 uRoadUV;\n' + s.fragmentShader;
    }
    s.uniforms.uDetail = { value: tex }; s.uniforms.uScale = { value: SCALE }; s.uniforms.uBump = { value: BUMP }; Object.assign(s.uniforms, LIB_U); if (cards) s.uniforms.uCards = { value: cards };
    if (sway) s.uniforms.uTime = uTime;
    if (!low && uTime) s.uniforms.uCausticTime = uTime;
    if (swash) Object.assign(s.uniforms,swash);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>' + VERT_DECL + (s.islandGround ? '' : WALK_VDECL) + (cards ? CARD_VDECL : '') + (sway ? SWAY_DECL : '') + (swash ? '\nvarying vec3 vSwashWorld;\n' : ''))
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + VERT_BODY + (s.islandGround ? '' : 'vWalkPlane=walkPlane(position,abs(aMat-27.)<.5' + (low ? '' : ' || abs(aMat-41.)<.5') + ');\n') + (cards ? 'vCUv = aCardUv;\n' : '') + (sway ? SWAY_BODY : '') + (swash ? 'vSwashWorld = (modelMatrix * vec4(position, 1.0)).xyz;\n' : ''));
    const diveFloor=!!uTime&&(!!s.islandGround||!!road);
    if(diveFloor){
      Object.assign(s.uniforms,seabedUniforms);
      s.vertexShader=DIVE_FLOOR_VERTEX+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+DIVE_FLOOR_ASSIGN);
    }
    const diveDecl=diveFloor?DIVE_FLOOR_DECL:'', diveLight=diveFloor?diveFloorLight(low):'';
    const shallowLight=(!low&&uTime)?(diveFloor?SEABED_CAUSTICS_LIGHT.replace('if (isM == 13 &&','if (uDiveParams.x < .05 && isM == 13 &&'):SEABED_CAUSTICS_LIGHT):'';
    if (s.islandGround) {
      return shadeGround(s, {
        low, road, lib:LIB_FDECL, harbor: HARBOR_SURFACE_ON, dive: !low && DIVE_GARDEN_ON,
        coast: (HARBOR_SURFACE_ON ? HARBOR_SURFACE_GLSL : '') + (swash ? SHORE_SWASH_FRAG : ''),
        swash: swash ? SHORE_SWASH_COLOR : '',
        caustics: (!low && uTime ? SEABED_CAUSTICS_DECL : '')+diveDecl,
        light: shallowLight+diveLight,
      });
    }
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>' + fragDecl(low) + (cards ? CARD_FDECL : '') + (swash ? SHORE_SWASH_FRAG : '') + (plaza?.decl || '') + (!low && uTime ? SEABED_CAUSTICS_DECL : '')+diveDecl)
      .replace('#include <color_fragment>', '#include <color_fragment>\n' + fragColor(low, !!cards, road, cinematic, swash))
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (low ? '' : FRAG_BUMP))
      .replace('#include <opaque_fragment>', (low || cinematic ? '' : FRAG_RIM) + (plaza?.light || '') + shallowLight + diveLight + '#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => `isl_surf_walk_${road ? "road_" : ""}${low ? 'l' : 'h_facade1'}${sway ? '_s' : ''}${cards ? '_c' : ''}${cinematic ? '_cinema' : ''}${HARBOR_SURFACE_ON ? '_coastlook' : ''}${swash ? '_beachswash' : ''}${plaza ? '_plaza_all_lamps_v1383' : ''}${!low && uTime ? '_caustics' : ''}${uTime ? '_divefloor' : ''}`;
  return mat;
}
// instanced grass with wind sway (tip-weighted, per-instance phase)
export function grassMaterial(mat, uTime) {
  mat.gradientMap = softRamp();
  mat.onBeforeCompile = (s) => { s.uniforms.uTime = uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 ip = vec3(instanceMatrix[3][0], 0.0, instanceMatrix[3][2]); float w = clamp(position.y / 1.4, 0.0, 1.0); w *= w;
          float g = sin(uTime * 1.7 + ip.x * 0.13 + ip.z * 0.09) * 0.6 + sin(uTime * 3.3 + ip.x * 0.4) * 0.25;
          transformed.x += g * 0.22 * w; transformed.z += cos(uTime * 1.3 + ip.z * 0.11) * 0.12 * w; }`); };
  mat.customProgramCacheKey = () => 'isl_grass';
  return mat;
}

// ---------- small life + fire (custom shaders, fogged, one draw call each) ----------
const FOG_U = () => THREE.UniformsUtils.clone(THREE.UniformsLib.fog);
function instGeo(base, n, attrs) { // base BufferGeometry (non-indexed) -> InstancedBufferGeometry with per-instance attrs
  const g = new THREE.InstancedBufferGeometry(); for (const k of Object.keys(base.attributes)) g.setAttribute(k, base.attributes[k]);
  for (const [k, size, fn] of attrs) { const a = new Float32Array(n * size); for (let i = 0; i < n; i++) { const v = fn(i); if (size === 1) a[i] = v; else a.set(v, i * size); } g.setAttribute(k, new THREE.InstancedBufferAttribute(a, size)); }
  g.instanceCount = n; return g;
}
export {buildFlock as buildBirds} from './shoreLifeV9.js';
// torch flames (High): additive flickering teardrops, HDR so the bloom pass catches them
// Staged Ralph Tavern-and-Lights irradiance receiver. One bounded filtered
// texture per island, with no new light objects or receiver geometry.
export function quayLight(root,sources,materials,low,placed=[]) {
  const N=low?112:160, step=low?1:.75, span=N*step, data=new Uint8Array(N*N*4);
  const field=new THREE.DataTexture(data,N,N);
  field.minFilter=field.magFilter=THREE.LinearFilter;
  field.name='Harbor lamplight';field.needsUpdate=true;
  const origin=new THREE.Vector3(0,0,1/span),clock={value:0},night={value:0};
  const toIsland={value:new THREE.Matrix4()};
  const scoped=materials.some(m=>m?.customProgramCacheKey?.().includes('_plaza_all_lamps_v1383'));
  let oldX=Infinity,oldZ=Infinity,last=-Infinity,active=false,owners=0;
  const decl='uniform sampler2D quayPool; uniform vec3 quayRect; uniform float quayDusk,quayTime;\n';
  for(const m of new Set([...materials,...placed])) {
    if(!m)continue;
    m.userData.quayDetach?.();
    const nodeSpace=placed.includes(m),compile=m.onBeforeCompile,oldKey=m.customProgramCacheKey,key=oldKey.call(m);
    m.customProgramCacheKey=()=>key+(nodeSpace?'_pier_pools1396':'_lantern1396');
    m.onBeforeCompile=function(s,renderer) {
      compile.call(this,s,renderer);
      if(s.uniforms.quayPool||!s.fragmentShader.includes('#include <opaque_fragment>'))return;
      const p=nodeSpace?'quayPoint':'vOP';
      if(nodeSpace){
        // Meshopt dock chunks are node-space. Resolve them into the actual
        // Foot frame, including the harbor group's translation and rotation.
        s.uniforms.quayLocal=toIsland;
        s.vertexShader='uniform mat4 quayLocal; varying vec3 quayPoint;\n'+s.vertexShader.replace('#include <project_vertex>',
          '#include <project_vertex>\nquayPoint=(quayLocal*modelMatrix*vec4(transformed,1.)).xyz;');
        s.fragmentShader='varying vec3 quayPoint;\n'+s.fragmentShader;
      }else if(!s.fragmentShader.includes('vOP')||!s.fragmentShader.includes('int isM'))return;
      const gate=s.fragmentShader.includes('bool insideCaveWeather(')&&s.fragmentShader.includes('vWxPoint')
        ?' && wxExposure(vWxPoint)>.004':'';
      const materialGate=nodeSpace?'':' && isM!=6 && isM!=14';
      const light=`
        if(quayDusk>.005 && ${p}.y>.12${materialGate}){
          vec2 qp=(${p}.xz-quayRect.xy)*quayRect.z;
          float qdist=max(abs(qp.x-.5),abs(qp.y-.5));
          if(qdist<.499){
            vec4 flux=texture2D(quayPool,qp);
            if(max(flux.r,flux.g)>.002${gate}){
              float dy=${p}.y-(flux.b*255.-16.);
              float scale=(1.-smoothstep(.32,.495,qdist))*(1.-smoothstep(3.75,5.65,abs(dy)));
              float diffuse=${nodeSpace?'.83':'.67+.33*clamp(vON.y+.4,0.,1.)'};
              float torch=1.+.046*sin(quayTime*5.34+flux.a*6.283)+.024*sin(quayTime*8.83+flux.a*13.);
              vec3 fill=vec3(1.,.493,.171)*flux.r+vec3(1.,.381,.094)*flux.g*torch;
              outgoingLight+=diffuseColor.rgb*fill*(1.29*diffuse*scale*quayDusk);
            }
          }
        }
      `;
      Object.assign(s.uniforms,{quayPool:{value:field},quayRect:{value:origin},quayDusk:night,quayTime:clock});
      s.fragmentShader=decl+s.fragmentShader.replace('#include <opaque_fragment>',light+'\n#include <opaque_fragment>');
    };
    m.needsUpdate=true;owners++;
    // Shared GLB materials can be reused across harbor builds. Only release
    // the texture when the last attached receiver is detached/disposed.
    let detached=false;
    const detach=()=>{
      if(detached)return;detached=true;
      m.onBeforeCompile=compile;m.customProgramCacheKey=oldKey;
      if(m.userData.quayDetach===detach)delete m.userData.quayDetach;
      m.removeEventListener('dispose',detach);
      if(--owners===0)field.dispose();
    };
    m.userData.quayDetach=detach;m.addEventListener('dispose',detach);
  }
  function add(f,item) {
    const cur=item?.cur;
    if(cur?.h||f.cave||f.flameGain===0||f.y< -16||f.y>239)return;
    // The already shipped plaza and High Thornwatch timber panes retain their
    // one authored receiving field; don't double it with a second field.
    if(scoped&&(f.spill==='plaza'||(!low&&f.spill==='thorn')))return;
    const x=f.x+(cur?.dx||0),y=f.y+(cur?.dy||0),z=f.z+(cur?.dz||0);
    if(!Number.isFinite(x+y+z))return;
    const i=(x-origin.x)/step-.5,j=(z-origin.y)/step-.5;
    const rad=(f.fire?5.6:f.lamp?6.1:4.95)/step;
    if(i<-rad||j<-rad||i>N+rad||j>N+rad)return;
    const h=THREE.MathUtils.clamp(Math.round(y+16),0,255),ch=f.lamp?0:1;
    for(let b=Math.max(0,Math.ceil(j-rad));b<=Math.min(N-1,j+rad);b++)
      for(let a=Math.max(0,Math.ceil(i-rad));a<=Math.min(N-1,i+rad);a++){
        const d=((a-i)**2+(b-j)**2)/(rad*rad);
        if(d>1)continue;
        const q=4*(a+N*b),v=Math.min(255,Math.round(193*(1-d)**2/(1+d*1.62)*(f.flameGain??1)));
        if(v>Math.max(data[q],data[q+1])){data[q+2]=h;data[q+3]=128+124*Math.sin(x*.64+z*.22);}
        data[q+ch]=Math.min(255,Math.max(data[q+ch],v)+Math.min(data[q+ch],v)*.24);
      }
  }
  return (cam,t)=>{
    if(!owners)return;
    clock.value=t;
    night.value=1-THREE.MathUtils.smoothstep(sunElevation(skyPhase()),-.14,.56);
    if(!(night.value>.005)){active=false;return;}
    root.updateWorldMatrix(true,false);toIsland.value.copy(root.matrixWorld).invert();
    const x=Math.round(cam.x/step/12)*12,z=Math.round(cam.z/step/12)*12;
    if(active&&oldX===x&&oldZ===z&&t>=last&&t-last<1)return;
    active=true;oldX=x;oldZ=z;last=t;
    origin.set(x*step-span/2,z*step-span/2,1/span);
    data.fill(0);
    for(const f of sources)add(f);
    // Lazy areas mount Kit batches under their visible near/far root. The
    // light belongs to the real visible batch and its saved editor pane.
    function emit(g,depth) {
      if(!g.visible)return;
      for(const f of g.userData.quayLights||[])add(f,g.userData.kitItems?.get(f.key));
      if(depth)for(const c of g.children)emit(c,depth-1);
    }
    for(const child of root.children)if(child.userData.quayLights||child.name.startsWith('area_'))emit(child,3);
    field.needsUpdate=true;
  };
}

export function buildFlames(torches,uTime) {
  // One facing quad per flame or lantern. The anchor remains mutable so a
  // terrain LOD swap moves the brazier, flame and light source as one.
  const base=new THREE.PlaneGeometry(1,1).toNonIndexed();
  const g=instGeo(base,torches.length,[
    ['aP',3,i=>[torches[i].x,torches[i].y+.1,torches[i].z]],
    ['aPh',1,i=>i*1.7],
    ['aGain',1,i=>torches[i].flameGain??1],
    ['aKind',1,i=>torches[i].lamp?1:torches[i].fire?2:0]
  ]);
  const mat=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{uTime},
    vertexShader:`
    attribute vec3 aP;
    attribute float aPh,aGain,aKind;
    varying vec2 v;varying vec4 data;
    void main(){
      bool glass=aKind==1.;
      vec4 mv=modelViewMatrix*vec4(aP,1.);
      float fade=1.-smoothstep(70.,188.,-mv.z);
      float scale=sqrt(clamp(aGain,0.,1.5))*(aKind>1.5?1.54:1.);
      vec2 q=position.xy*scale;
      v=position.xy;
      data=vec4(aPh,aKind,aGain,fade);
      if(glass){
        // Centre the halo on the panes. The flame never protrudes from the cap.
        mv+=modelViewMatrix*vec4(0.,-.1,0.,0.);
        mv.xy+=q*1.32;
        // Bias along the view ray, so the lit point stays on the pane at every FOV.
        mv.xyz*=1.-min(.16,.18*scale/max(.01,-mv.z));
      }else{
        mv.x+=q.x*1.32;
        float vertical=length(modelViewMatrix[1].xy);
        mv.y+=q.y*1.58*(.42+.58*vertical);
        mv+=modelViewMatrix*vec4(0.,.232*scale,0.,0.);
      }
      gl_Position=projectionMatrix*mv;
    }`,
    fragmentShader:`
    uniform float uTime;
    varying vec2 v;varying vec4 data;
    float tongue(vec2 q,float h,float w,float phase,float bend){
      float a=clamp(q.y/h,0.,1.);float side=q.x-(.056*sin(6.*a-phase)+.035*bend)*a;
      float radius=w*(1.-.88*a);float d=abs(side)-radius;
      return (1.-smoothstep(-.012,.046,d))*smoothstep(-.12,.06,q.y)*(1.-smoothstep(.76,1.04,q.y/h));
    }
    void main(){
      if(data.w<.003||data.z<.001)discard;
      float phase=uTime*5.34+data.x;
      float r=dot(v,v);
      float halo=exp(-22.*r);
      vec3 warm=vec3(1.,.388,.091);
      vec3 rgb;
      if(data.y>.5 && data.y<1.5){
        rgb=warm*(.126*halo+.138*exp(-132.*r))*(.984+.016*sin(phase*.6));
      }else{
        vec2 p=vec2(v.x*1.32,v.y*1.58+.235);
        float h=.803+.105*sin(phase*1.13)+.064*sin(phase*1.76);
        float a=tongue(p,h,.128,phase,1.);
        float b=tongue(p+vec2(.119,.012),h*.65,.079,phase*1.33,-2.);
        float fire=max(a,b);
        float core=exp(-36.*dot(p*vec2(1.68,.86)-vec2(0.,.115),p*vec2(1.68,.86)-vec2(0.,.115)));
        rgb=warm*halo*(.254+.033*sin(phase))+
          fire*mix(vec3(1.14,.678,.13),vec3(.91,.157,.015),smoothstep(.04,.65,p.y))+
          vec3(.64,.63,.47)*core;

      }
      gl_FragColor=vec4(rgb,data.w*min(1.,sqrt(data.z)));
    }`
  });
  const m=new THREE.Mesh(g,mat);m.frustumCulled=false;m.renderOrder=4;m.name='island_flames';
  return m;
}
// fishing nets draped over the pier rails (High): one alpha-tested mesh, canvas net texture
export function buildNets(spots) {
  const S = 128, cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d');
  x.clearRect(0, 0, S, S); x.strokeStyle = '#fff'; x.lineWidth = 5; for (let i = -S; i < 2 * S; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i + S, S); x.stroke(); x.beginPath(); x.moveTo(i, S); x.lineTo(i + S, 0); x.stroke(); }
  const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace;
  const geos = spots.map(({ m }) => { const g = new THREE.PlaneGeometry(3.2, 2.2, 8, 6); const P = g.attributes.position, U = g.attributes.uv;
    for (let i = 0; i < P.count; i++) { const px = P.getX(i), py = P.getY(i); P.setZ(i, Math.sin((py + 1.1) / 2.2 * Math.PI) * 0.35 + Math.sin(px * 2.0) * 0.08); P.setY(i, py - Math.pow(Math.cos(px / 3.2 * Math.PI), 2) * 0.25 * (1.1 - py) / 2.2); U.setXY(i, U.getX(i) * 4, U.getY(i) * 3); }
    g.applyMatrix4(m); return g.toNonIndexed(); });
  const pos = [], uv = []; for (const g of geos) { pos.push(...g.attributes.position.array); uv.push(...g.attributes.uv.array); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  const mat = new THREE.MeshToonMaterial({ color: 0xcdb48a, alphaMap: tex, alphaTest: 0.45, side: THREE.DoubleSide, gradientMap: softRamp() });
  const m = new THREE.Mesh(g, mat); m.name = 'island_nets'; return m;
}
