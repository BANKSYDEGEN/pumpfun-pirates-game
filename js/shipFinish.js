// Ship-specific surfaces. The skin system looks up materials by identity,
// map, and role. Keep those bindings intact when changing their light model.
import * as THREE from 'three';
import { rng } from './toon.js';

function canvas(w,h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

function repeat(c, name) {
  const t = new THREE.CanvasTexture(c);
  t.name = name;
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  return t;
}

// Fibres, pores, and small variations in the stain run along the grain.
// Bake into the color tile once, allowing mipmaps to filter distant surfaces.
// These three scratch canvases are read in full before becoming textures.
// Request CPU-backed pixels on first use to avoid a GPU readback stall.
const paintContext = c => c.getContext('2d', { willReadFrequently: true });
function pores(c,seed) {
  const g=paintContext(c), w=c.width, h=c.height;
  const img=g.getImageData(0,0,w,h), p=img.data;
  // The same 32-bit sequence as rng. Inline the two steps so the hot
  // pixel pass uses native 32-bit multiplication rather than a JS closure.
  let state=seed>>>0||1;
  const unit=1/4294967296;
  for(let y=0;y<h;y++) {
    let value=0;
    for(let x=0;x<w;x++) {
      const i=(y*w+x)*4;
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      value=.882*value+(state*unit-.5)*.129;
      state=(Math.imul(state,1664525)+1013904223)>>>0;
      const dye=1+value+(state*unit-.5)*.109;
      p[i]*=dye;p[i+1]*=dye;p[i+2]*=dye;
    }
  }
  g.putImageData(img,0,0);
}

let preparedProceduralDeck, proceduralDeck, warmingProceduralDeck;
export function warmProceduralDeck(connection) {
  // Optional half-megabyte fast path. Unknown bandwidth and measured slow
  // connections use the unchanged synchronous bake with no extra transfer.
  if (warmingProceduralDeck || proceduralDeck ||
      connection?.saveData !== false || connection.effectiveType !== '4g' ||
      !Number.isFinite(connection.downlink) || connection.downlink < 8 ||
      !Number.isFinite(connection.rtt) || connection.rtt <= 0 || connection.rtt > 100) return;
  const img = new Image();
  if (typeof img.decode !== 'function') return;
  warmingProceduralDeck = true;
  img.fetchPriority = 'low';
  img.decoding = 'async';
  img.src = new URL('../assets/ships/kit/salted-procedural-4bcc0a3b.webp', import.meta.url).href;
  img.decode().then(() => {
    if (!proceduralDeck && img.naturalWidth === 1024 && img.naturalHeight === 512)
      preparedProceduralDeck = img;
  }).catch(() => {});
}
export function proceduralDeckTexture(makeOriginal) {
  if (!proceduralDeck) {
    proceduralDeck = preparedProceduralDeck ? repeat(preparedProceduralDeck, 'ship.deck') : makeOriginal();
    preparedProceduralDeck = null;
  }
  return proceduralDeck;
}

const decks=new WeakMap();
export function saltDeck(deck) {
  if(decks.has(deck)) return decks.get(deck);
  const c=canvas(1024,512),g=paintContext(c);
  g.drawImage(deck.image,0,0,c.width,c.height);
  g.globalCompositeOperation='multiply';g.fillStyle='#e1cebb';g.fillRect(0,0,c.width,c.height);
  pores(c,88271);
  const tex=repeat(c,'ship.deck');
  decks.set(deck,tex);return tex;
}

// Directional grain grows around a knot. Stagger the plank ends and wrap
// the same board over U=0, including its nail heads and tarred joints.
export function shipWood({base, rows, seed, w=512, h=256, bands=[], vertical=false, nails=true, solid=false, cpuVertical=false}) {
  const c=canvas(w,h), g=paintContext(c), rand=rng(seed);
  const col=new THREE.Color();
  const stain=(rgb,light)=>'#'+col.set(rgb).multiplyScalar(light).getHexString();
  for (let i=0; i<rows; i++) {
    const y=Math.round(h*i/rows), height=Math.round(h*(i+1)/rows)-y;
    const band=bands.find(b=>(i+.5)/rows>=b.from && (i+.5)/rows<b.to);
    const paint=band?.color ?? base;
    // The two stroke colours are constant for every fibre in this row.
    // Keep the original canvas operations; avoid repeated Color conversion.
    const darkStroke=stain(paint,.40),lightStroke=stain(paint,1.68);
    const split=.37+.26*rand(), start=rand()*w;
    const edges=solid ? [0,w] : [start,start+split*w,start+w];
    for (let j=1; j<edges.length; j++) {
      const x=edges[j-1], len=edges[j]-x, v=.87+.24*rand();
      const grain=g.createLinearGradient(0,y,0,y+height);
      grain.addColorStop(0,stain(paint,v*.83));
      grain.addColorStop(.14,stain(paint,v*1.05));
      grain.addColorStop(.67,stain(paint,v));
      grain.addColorStop(1,stain(paint,v*.77));
      const knotX=len*(.21+.58*rand()), knot=rand()<.31 && !band;
      const phase=rand()*Math.PI*2;
      const lines=Array.from({length:Math.ceil(height*.77)},()=>
        [rand()*.94+.03, rand()*.6, .15+rand()*.25, rand()<.68]);
      for (const offset of [0,-w]) {
        const a=x+offset;
        if(a+len<=0 || a>=w)continue;
        g.fillStyle=grain; g.fillRect(a,y,len+1,height);
        for(const [q,drift,alpha,dark] of lines) {
          g.strokeStyle=dark?darkStroke:lightStroke;
          g.globalAlpha=alpha*(band?.flat ? .38 : .78);
          g.lineWidth=.69; g.beginPath();
          for(let u=0;u<len+5;u+=5) {
            const wave=Math.sin(.043*u+phase+2*q)*.016+Math.sin(.09*u+drift)*.011;
            const distance=(u-knotX)/11;
            const bend=knot ? (.5-q)*(-.85)*Math.exp(-distance*distance-24*(q-.5)**2) : 0;
            g.lineTo(a+Math.min(u,len),y+(q+wave+bend)*height);
          }
          g.stroke();
        }
        g.globalAlpha=1;
        g.fillStyle=stain(paint,.33);
        if (knot) {
          g.beginPath(); g.ellipse(a+knotX,y+.5*height,5.4,1.3,0,0,2*Math.PI); g.fill();
        }
        if (!solid) {
          g.fillRect(a,y,1.1,height);
          if(nails) for(const v of [.23,.77]) for(const end of [a+4,a+len-4]) {
            g.beginPath(); g.arc(end,y+height*v,.85,0,2*Math.PI); g.fill();
          }
        }
      }
    }
    if (!solid) {
      g.fillStyle=stain(paint,.28); g.fillRect(0,y+height-1,w,1);
    }
  }
  for(const b of bands) if(b.stripe!=null) {
    g.fillStyle=stain(b.stripe,.84);
    for (const k of [b.from,b.to]) g.fillRect(0,k*h-1,w,2);
  }
  pores(c,seed+78);
  if (!vertical) return repeat(c,'ship.timber');
  const out=canvas(h,w), ctx=cpuVertical?paintContext(out):out.getContext('2d');
  ctx.translate(h,0); ctx.rotate(Math.PI/2); ctx.drawImage(c,0,0);
  return repeat(out,'ship.timber');
}

// Oxide speckling, brush lines and polishing marks live in the albedo.
// Directional glints are evaluated against the light and view at draw time.
const metals=new Map();
function metal(base,seed,brass,cpu=false) {
  const key=base+'|'+seed+'|'+brass+(cpu?'|cpu':'');
  if(metals.has(key))return metals.get(key);
  const w=256,h=128,c=canvas(w,h),g=cpu ? paintContext(c) : c.getContext('2d'),r=rng(seed);
  const color=new THREE.Color(base).multiplyScalar(brass ? .62 : 1.13);
  g.fillStyle='#'+color.getHexString(); g.fillRect(0,0,w,h);
  for(let i=0;i<1500;i++) {
    g.fillStyle=r()<.54 ? '#211711' : brass ? '#f3d397' : '#aab3b8';
    g.globalAlpha=r()*.18; g.fillRect(w*r(),h*r(),.5+r()**5*23,.6);
  }
  for(let i=0;i<65;i++) {
    g.fillStyle=brass?'#19423d':'#442316'; g.globalAlpha=r()*.21;
    g.beginPath(); g.ellipse(w*r(),h*r(),.5+r()**3*10,.4+r()*1.1,.13,0,Math.PI*2); g.fill();
  }
  const t=repeat(c,brass?'ship.brass':'ship.iron');
  metals.set(key,t);
  return t;
}
export const shipBrass=({base,cpu=false})=>metal(base,592,true,cpu);
export const shipIron=({base,seed=190,cpu=false})=>metal(base,seed,false,cpu);

// Share one shader across surface types. The BRDF receives shadowed incident
// radiance for each light, including the ship's lanterns. All vectors here are
// in view space. Roughness and metallic reflectance never affect skin emission.
const direct=`
uniform vec3 uVesselFinish; // roughness, metalness, cloth transmission
void vesselDirect(const in IncidentLight key, const in vec3 p, const in vec3 N,
  const in vec3 V, const in vec3 clearcoatN, const in ToonMaterial surface,
  inout ReflectedLight light) {
  float mu = dot(N,key.direction), nl = max(mu,0.0);
  float metal = uVesselFinish.y;
  vec3 base = surface.diffuseColor;
  float through = max(-mu,0.0) * uVesselFinish.z;
  light.directDiffuse += key.color * (nl*(1.0-.76*metal)+through) * BRDF_Lambert(base);
  if (nl > 0.0) {
    vec3 halfRay = V+key.direction;
    vec3 H = halfRay * inversesqrt(max(dot(halfRay,halfRay),.0001));
    float nv = max(.015,dot(N,V)), nh = saturate(dot(N,H));
    float rough = uVesselFinish.x;
    float a2 = rough*rough*rough*rough;
    float denom = nh*nh*(a2-1.0)+1.0;
    float D = RECIPROCAL_PI * a2 / max(.0001,denom*denom);
    float Gv = nl * sqrt(nv*nv*(1.0-a2)+a2);
    float Gl = nv * sqrt(nl*nl*(1.0-a2)+a2);
    float vis = .5/max(Gv+Gl,.001);
    vec3 F0 = mix(vec3(.034),clamp(base,vec3(.09),vec3(.98)),metal);
    vec3 F = F_Schlick(F0,1.0,saturate(dot(V,H)));
    light.directSpecular += key.color * nl * (D*vis) * F;
  }
}
#undef RE_Direct
#define RE_Direct vesselDirect
`;

// Preserve ambient and sky illumination on ships without environment maps.
// A brushed surface sees a broad pale sky over the darker water reflection.
const reflected=`
  if (uVesselFinish.y > 0.0) {
    vec3 Vship = normalize(vViewPosition);
    vec3 finishRay = inverseTransformDirection(reflect(-Vship,normal), viewMatrix);
    float horizon = smoothstep(-.18,.16,finishRay.y);
    vec3 skyTint = mix(vec3(.26,.32,.38),vec3(.94,1.06,1.24),horizon);
    skyTint += .64*(1.0-smoothstep(0.0,.38,abs(finishRay.y)));
    reflectedLight.indirectDiffuse *= mix(vec3(1.),skyTint,uVesselFinish.y);
  }
`;

// Keep the material subclasses and shader hooks used by sails and prestige
// skins. Finish only after the look and per-vessel motion have been bound.
const treated=new WeakSet();
function finish(m,lo) {
  if(!m?.isMeshToonMaterial || treated.has(m) || m.name?.startsWith('quarters.')) return;
  treated.add(m);
  const previous=m.onBeforeCompile, key=m.customProgramCacheKey();
  const role=m.map?.name;
  const props=role==='ship.brass' ? [.37,.91,0] :
    role==='ship.iron' || m.userData.kitRole==='iron' ? [.49,.75,0] :
    m.userData.uEdge || key.startsWith('sail') ? [.89,0,.22] :
    m.userData.kitRole==='rope' || m.name==='kit-ratlines' ? [.94,0,0] : [.68,0,0];
  m.onBeforeCompile=(s,r)=>{
    previous.call(m,s,r);
    // A skin can clone a previously compiled base material and chain its hook.
    if(s.fragmentShader.includes('void vesselDirect(')) return;
    if (lo) {
      s.fragmentShader=s.fragmentShader.replace('#include <gradientmap_pars_fragment>',
        'vec3 getGradientIrradiance(vec3 n,vec3 l){ return vec3(max(0.,dot(n,l))); }');
      return;
    }
    s.uniforms.uVesselFinish={value:new THREE.Vector3(...props)};
    s.fragmentShader=s.fragmentShader
      .replace('#include <lights_toon_pars_fragment>', '#include <lights_toon_pars_fragment>\n'+direct)
      .replace('#include <aomap_fragment>', '#include <aomap_fragment>\n'+reflected)
      .replace('vec3 outgoingLight = reflectedLight.directDiffuse',
        'vec3 outgoingLight = reflectedLight.directSpecular + reflectedLight.directDiffuse');
  };
  m.customProgramCacheKey=()=>key+(lo?'|vessel-diffuse':'|vessel-ggx');
  m.gradientMap=null;
  m.needsUpdate=true;
}

export function finishShip(ship, low) {
  ship.traverse(o=>{
    if(o.userData.outline) { o.visible=false; return; }
    if(Array.isArray(o.material)) o.material.forEach(m=>finish(m,low));
    else finish(o.material,low);
  });
}

// Unbleached flax, laid out as vertical lengths of cloth joined with lapped
// seams. Folds radiate from the two clews rather than crossing the entire sail.
let flax;
export function flaxCanvas() {
  if (flax) return flax;
  const w=1024,h=796,c=canvas(w,h),g=paintContext(c),r=rng(265);
  const panels=12;
  for (let i=0;i<panels;i++) {
    const x=i*w/panels, width=w/panels;
    const grd=g.createLinearGradient(x,0,x+width,0);
    const t=r()*10;
    for(const [at,shade] of [[0,-19],[.14,-8],[.48,4],[.86,-4],[1,-14]]) {
      const a=Math.round(t+shade);
      grd.addColorStop(at,'rgb('+(219+a)+','+(201+a)+','+(165+a)+')');
    }
    g.fillStyle=grd; g.fillRect(x,0,width+1,h);
  }
  const weather=g.createLinearGradient(0,0,0,h);
  weather.addColorStop(0,'rgba(69,44,18,.23)');
  weather.addColorStop(.2,'rgba(85,62,29,.01)');
  weather.addColorStop(.69,'rgba(119,84,29,.03)');
  weather.addColorStop(1,'rgba(77,49,19,.31)');
  g.fillStyle=weather; g.fillRect(0,0,w,h);
  for(let i=0;i<60;i++) {
    const x=w*r(),y=h*r(),d=18+r()*135;
    const stain=g.createRadialGradient(x,y,0,x,y,d);
    stain.addColorStop(0,'rgba(84,55,19,.072)'); stain.addColorStop(1,'rgba(84,55,19,0)');
    g.fillStyle=stain; g.fillRect(x-d,y-d,2*d,2*d);
  }
  for(const x of [0,w]) {
    g.save(); g.translate(x,h); if(x) g.scale(-1,1);
    for(let i=0;i<7;i++) {
      g.save(); g.rotate(-.16-i*.193-r()*.054);
      const f=g.createLinearGradient(0,-18,0,18);
      f.addColorStop(0,'rgba(80,50,22,0)'); f.addColorStop(.38,'rgba(89,68,33,.16)');
      f.addColorStop(.56,'rgba(252,234,201,.22)'); f.addColorStop(1,'rgba(240,218,182,0)');
      g.fillStyle=f;g.beginPath();g.moveTo(0,-18);
      g.quadraticCurveTo(70,-12,194+r()*229,0); g.lineTo(0,18);g.fill();g.restore();
    }
    g.fillStyle='rgba(116,85,43,.29)';g.beginPath();g.moveTo(0,0);g.lineTo(0,-110);g.lineTo(149,0);g.fill();
    g.restore();
  }
  function hem(x,y,length,width,vertical) {
    g.save();g.translate(x,y);if(vertical)g.rotate(Math.PI/2);
    g.fillStyle='rgba(86,53,27,.21)';g.fillRect(0,-width/2,length,width);
    g.fillStyle='rgba(243,235,196,.38)';g.fillRect(0,1-width/2,length,1.4);
    g.setLineDash([3,2]);g.strokeStyle='rgba(64,40,20,.61)';
    for(const a of [-1,1]) {
      g.beginPath();g.moveTo(0,a*(width/2-1));g.lineTo(length,a*(width/2-1));g.stroke();
    }
    g.restore();
  }
  for(let i=1;i<panels;i++)hem(i*w/panels,0,h,5,true);
  for(const x of [7,w-7])hem(x,0,h,14,true);
  for(const y of [9,h*.21,h*.286,h-9])hem(0,y,w,y<10||y>h-10?18:9,false);
  const img=g.getImageData(0,0,w,h), p=img.data;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++) {
    const a=(y*w+x)*4;
    const thread=((x+y)%3===0?-4:2)+r()*16-8;
    p[a]+=thread;p[a+1]+=thread;p[a+2]+=thread;
  }
  g.putImageData(img,0,0);
  flax=new THREE.CanvasTexture(c); flax.colorSpace=THREE.SRGBColorSpace; flax.anisotropy=8;
  return flax;
}
