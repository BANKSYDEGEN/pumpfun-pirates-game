// Harbor-only stand-in for remote ships. The hull scales with the stretched
// gun deck, the rig with the original mast height. Both pivot with the waves.
import * as THREE from 'three';
import { sailPoint, squarePlan, YARD_Z } from '../sailPlan.js';

const hulls = new Map(), rigs = new Map(), paints = new WeakMap();
const classic = { id: 'classic' };
const WOOD = 0, BAND = 1, STRIPE = 2, GOLD = 3, DECK = 4, TAR = 5, IRON = 6,
  GLASS = 7, OAK = 8, SAIL = 9, HEM = 10, FLAG = 11;

// A one-pixel-high palette keeps even the vertex buffers identical between
// skins. Keys are canonical pvpSkin objects and the two squad colours.
function paint(skin, team) {
  if (!paints.has(skin)) paints.set(skin, new Map());
  const cache = paints.get(skin);
  if (cache.has(team)) return cache.get(team);
  const { swatch: s = {}, palette: p = {}, parts = {} } = skin;
  const colors = [
    s.hull ?? p.wood ?? 0x6a4026, s.band ?? p.band ?? 0x161616,
    s.stripe ?? p.stripe ?? 0xffcd77, s.trim ?? p.trim ?? 0xd2a257,
    parts.deck ?? 0xc88b52, p.tar ?? 0x201518, parts.iron ?? 0x363440,
    p.artWindow ?? p.window ?? 0xffdb84, parts.oak ?? 0x58301a,
    team ?? s.sail ?? p.sail ?? 0xe0cda7, team ?? p.hem ?? 0x865435,
    team ?? skin.flag?.bg ?? s.band ?? 0x17171d,
  ];
  const bytes = new Uint8Array(16 * 4), color = new THREE.Color();
  colors.forEach((value, i) => {
    const hex = color.set(value).getHex();
    bytes.set([hex >> 16, hex >> 8 & 255, hex & 255, 255], 4 * i);
  });
  const map = new THREE.DataTexture(bytes, 16, 1);
  map.colorSpace = THREE.SRGBColorSpace;
  map.needsUpdate = true;
  const material = new THREE.MeshBasicMaterial({ map, vertexColors: true, side: THREE.DoubleSide });
  cache.set(team, material);
  return material;
}

// Write indexed faces straight to one buffer. Facet shading gives the spars,
// folded cloth and planks depth without adding lights, normals or shadows.
function builder() {
  const positions = [], uv = [], colors = [], indices = [];
  function face(ink, shade, a, b, c, d) {
    const first = positions.length / 3;
    for (const p of d ? [a, b, c, d] : [a, b, c]) {
      positions.push(...p);
      uv.push(8 + 16 * ink, 128);
      const v = Math.round(255 * shade);
      colors.push(v, v, v);
    }
    indices.push(first, first + 1, first + 2);
    if (d) indices.push(first, first + 2, first + 3);
  }
  function box(ink, x, y, z, w, h, l) {
    const x0 = x-w/2, x1 = x+w/2, z0 = z-l/2, z1 = z+l/2, y0 = y-h/2, y1 = y+h/2;
    for (const X of [x0,x1]) face(ink, .82, [X,y0,z0],[X,y0,z1],[X,y1,z1],[X,y1,z0]);
    for (const Z of [z0,z1]) face(ink, .65, [x0,y0,Z],[x1,y0,Z],[x1,y1,Z],[x0,y1,Z]);
    face(ink, 1, [x0,y1,z0],[x0,y1,z1],[x1,y1,z1],[x1,y1,z0]);
    face(ink, .4, [x0,y0,z0],[x0,y0,z1],[x1,y0,z1],[x1,y0,z0]);
  }
  const axis = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3(), n = new THREE.Vector3();
  function spar(ink, a, b, radius, end = radius, sides = 4) {
    axis.fromArray(b).sub(u.fromArray(a)).normalize();
    if (Math.abs(axis.y) > .9) u.set(1,0,0);
    else u.set(0,1,0);
    u.cross(axis).normalize();
    v.crossVectors(axis, u);
    let prevA, prevB;
    for (let i = 0; i <= sides; i++) {
      const t = (i + .5) * Math.PI * 2 / sides;
      n.copy(u).multiplyScalar(Math.cos(t)).addScaledVector(v, Math.sin(t));
      const p = [a[0]+n.x*radius, a[1]+n.y*radius, a[2]+n.z*radius];
      const q = [b[0]+n.x*end, b[1]+n.y*end, b[2]+n.z*end];
      if (i) face(ink, .73 + .25 * Math.sin(i * Math.PI * 2 / sides), prevA, prevB, q, p);
      prevA = p; prevB = q;
    }
  }
  function finish() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Uint8BufferAttribute(uv, 2, true));
    geo.setAttribute('color', new THREE.Uint8BufferAttribute(colors, 3, true));
    geo.setIndex(indices);
    geo.computeBoundingSphere();
    return geo;
  }
  return { face, box, spar, finish };
}

// Reference frame of the 17 m sloop, relative to deck height. Preserve the
// flat quarterdeck, broad waist, rising bow and tucked keel at every tier.
function hull(ports) {
  const { face, box, spar, finish } = builder();
  // z, half beam, sheer, bottom
  const stations = [[-8.5,2.15,.12,-2.5],[-6,2.46,.12,-2.8],[-3,2.65,.12,-2.85],
    [-1,2.7,0,-2.85],[1,2.53,.05,-2.85],[3,2.12,.26,-2.85],[5,1.65,.66,-2.55],
    [6.7,1.08,1.23,-2.13],[7.8,.56,1.91,-1.7],[8.5,.06,2.5,-1.48]];
  function section([z,w,y,k], side) {
    const p = (width, height) => [side * w * width, height, z];
    return [p(0,k), p(.72,k+.47), p(.94,y-1.55), p(.98,y-1.24), p(1,y-.9),
      p(1,y-.78), p(1,y-.15), p(.99,y+.38), p(.96,y+.64), p(.96,y+.77), p(.9,y+.77), p(.9,y)];
  }
  const planks = [TAR, WOOD, WOOD, WOOD, GOLD, BAND, WOOD, STRIPE, BAND, GOLD, OAK];
  const shade = [.36,.57,.9,.72,.89,.94,.91,.9,.82,1,.64];
  for (const side of [-1,1]) {
    let last;
    for (const station of stations) {
      const row = section(station, side);
      if (last) for (let i = 0; i < planks.length; i++) {
        face(planks[i], shade[i], last[i], last[i+1], row[i+1], row[i]);
      }
      last = row;
    }
  }
  // Close the transom, stem and deck, including the inner bulwark.
  for (const station of [stations[0], stations.at(-1)]) {
    const a = section(station, 1), b = section(station, -1);
    face(TAR,.55,a[0],a[1],b[1]);
    for (let i = 1; i < 9; i++) face(planks[i], shade[i], a[i],a[i+1],b[i+1],b[i]);
  }
  for (let i = 1; i < stations.length; i++) {
    const [z,w,y] = stations[i-1], [Z,W,Y] = stations[i];
    for (let j = -3; j < 3; j++) {
      const a = .3*j, b = .3*(j+1);
      face(DECK, j%2 ? .72 : .85, [a*w,y,z],[b*w,y,z],[b*W,Y,Z],[a*W,Y,Z]);
    }
  }
  // Project the gun ports onto the same cross sections as the planking.
  for (const side of [-1,1]) for (let i = 0; i < ports; i++) {
    const z = -3.6 + 7.4*i/(ports-1);
    const j = stations.findIndex(s => s[0] > z);
    const [z0,w0,y0] = stations[j-1], [z1,w1,y1] = stations[j];
    const t = (z-z0)/(z1-z0), x = side * (w0 + (w1-w0)*t), y = y0 + (y1-y0)*t + .11;
    box(TAR,x,y,z,.34,.61,.61);
    spar(IRON,[x,y,z],[x+side*.62,y,z],.24,.19,5);
    spar(GOLD,[x+side*.51,y,z],[x+side*.59,y,z],.21,.21,5);
  }
  // Glazed stern gallery and projecting cornice.
  const roof = ports === 10 ? 3.26 : 2.65;
  box(BAND,0,roof*.5,-6.32,4.12,roof,4.15);
  box(GOLD,0,roof-.12,-6.32,4.5,.16,4.47);
  box(OAK,0,roof+.06,-6.32,4.61,.2,4.58);
  box(GOLD,0,roof-1.25,-6.32,4.29,.11,4.29);
  for (let i = -2; i <= 2; i++) {
    const x = i*.74, y = roof-.68;
    face(GLASS,1,[x-.26,y-.34,-8.41],[x+.26,y-.34,-8.41],[x+.26,y+.34,-8.41],[x-.26,y+.34,-8.41]);
  }
  for (const side of [-1,1]) {
    for (let i = 0; i < 4; i++) {
      const x = side*2.08, y = roof-.68, z = -7.78+i*.95;
      face(GLASS,.96,[x,y-.34,z-.28],[x,y-.34,z+.28],[x,y+.34,z+.28],[x,y+.34,z-.28]);
    }
    box(GOLD,side*2,roof+.38,-8.25,.14,.6,.14);
    box(GLASS,side*2,roof+.71,-8.25,.35,.42,.35);
    box(BAND,side*2,roof+.96,-8.25,.43,.1,.43);
  }
  return finish();
}

// Emergency network-warm fallback for tagged Pilly hulls only. Use the
// actual hull cross section and each class' gallery and gun sockets.
function fleetHull(spec) {
  const {face,box,spar,finish}=builder(), {npcProfile:P,npcSocket:S,npcCabin:C}=spec;
  const raw=S.raw, scale=raw.scale, zAt=t=>P.z0+(t<.25?t:t<.72?.25+(t-.25)*raw.stretch:.25+.47*raw.stretch+t-.72)*raw.len*scale;
  const section=t=>{const z=zAt(t),w=P.shape.halfW(t),top=P.rim(t,z),bottom=P.shape.keel(t);
    return Array.from({length:13},(_,j)=>{const phi=j*Math.PI/12,c=Math.cos(phi),u=Math.sin(phi);return [w*Math.sign(c)*Math.pow(Math.abs(c),.42)*(1-.08*Math.pow(1-u,3)),top-(top-bottom)*Math.pow(u,1.1),z];});};
  const shades=[.92,.85,.72,.70,.58,.45,.45,.58,.70,.72,.85,.92],inks=[BAND,STRIPE,WOOD,WOOD,WOOD,TAR,TAR,WOOD,WOOD,WOOD,STRIPE,BAND];
  let a=section(0);
  for(let i=1;i<=22;i++){const b=section(i/22);
    for(let j=0;j<12;j++)face(inks[j],shades[j],a[j],a[j+1],b[j+1],b[j]);
    face(DECK,.74,a[0],b[0],b[12],a[12]);
    for(const j of [0,12])spar(GOLD,a[j],b[j],.055*scale);
    a=b;
  }
  for(const t of [0,1]){const row=section(t),mid=[0,row[0][1],row[0][2]];for(let j=0;j<12;j++)face(WOOD,.65,mid,row[j],row[j+1]);}
  const [[x0,y0,z0],[x1,y1,z1]]=C,cabW=x1-x0,cabL=z1-z0,cabH=y1-y0;
  box(WOOD,0,y0+cabH*.5,(z0+z1)*.5,cabW,cabH,cabL);
  for(const y of [y0+.12,y0+cabH*.26,y0+cabH*.79,y1-.06])box(GOLD,0,y,(z0+z1)*.5,cabW+.14,.09,cabL+.14);
  const glassY=y0+cabH*.50,glassH=cabH*.40;
  const ns=Math.max(3,Math.min(7,Math.round(cabL/1.15)));
  for(const side of [-1,1])for(let i=0;i<ns;i++){const zz=z0+(i+.5)*cabL/ns;box(GLASS,side*(cabW*.5+.025),glassY,zz,.05,glassH,cabL/ns*.72);box(GOLD,side*(cabW*.5+.052),glassY,zz,.04,glassH,.035);}
  const count=Math.max(3,Math.min(7,Math.round(cabW)));
  for(let i=0;i<count;i++){const x=x0+(i+.5)*cabW/count;box(GLASS,x,glassY,z0-.026,cabW/count*.66,glassH,.05);box(GOLD,x,glassY,z0-.055,.035,glassH,.04);}
  for(const rows of [S.gun,S.lower])for(const [x,y,z] of rows)for(const side of [-1,1])spar(IRON,[side*(x-.65*scale),y,z],[side*x,y,z],.18*scale,.13*scale,5);
  return finish();
}

function rig(trim, npcFleet=null,flagless=false,flagMount=null) {
  const { face, box, spar, finish } = builder();
  const rope = (a,b) => spar(TAR,a,b,.035,.035,3);
  const main = trim.fourthMast ? 2.3 : 1.19;
  const masts = npcFleet ? npcFleet.masts.map(([t,h])=>[(t-.5)*17,h]) : [[main,1],[4.93,.78],[-3.06,.72]];
  if (trim.fourthMast) masts.push([-.94,.86]);
  for (const [i,[z,factor]] of masts.entries()) {
    const height = 16.66 * factor, y = i === 1 ? .63 : 0;
    const rows = squarePlan({ height, beam: 5.4, factor, trim, aft: i === 2, fourth: i === 3,
      forward: npcFleet?Math.max(1,((masts[i+1]?.[0]??8)-z)):i === 0 ? 4.93-z : i === 2 ? (trim.fourthMast ? -.94 : main)-z : Infinity }).slice(0,npcFleet?.rows??Infinity);
    const head = y + rows.at(-1).y + .28;
    spar(OAK,[0,y-.12,z],[0,head,z],.34,.16,6);
    box(GOLD,0,y+height*.74+.22,z,1.85*factor,.18,.8);
    for (const s of [-1,1]) {
      const belay = [s*(i === 1 ? 1.7 : 2.25),y+.6,z-.76];
      rope([0,head,z],belay);
      rope([s*rows[0].width/2,y+rows[0].y,z+YARD_Z],belay);
    }
    for (const row of rows) {
      const top = y + row.y, width = row.width, mid = z+YARD_Z;
      const point = (u,v) => {
        const [x,dy,dz] = sailPoint(u,v,width,row.height,row.billow);
        return [x,top+dy,mid+dz];
      };
      const span = width*.54;
      spar(OAK,[-span,top,mid],[span,top,mid],.14);
      for (const s of [-1,1]) spar(GOLD,[s*width*.49,top,mid],[s*span,top,mid],.155);
      // Narrow hem, shadow under the yard and alternating bolt panels.
      const folds = [0,.25,.56,.93,1];
      for (let a = 0; a < 6; a++) for (let b = 0; b < 4; b++) {
        const u = a/3-1, v = (a+1)/3-1, p = folds[b], q = folds[b+1];
        const shade = [.73,.94,.80,.65][b] * [.79,.96,1,.95,.88,.74][a];
        face(b === 3 ? HEM : SAIL,shade,point(u,p),point(v,p),point(v,q),point(u,q));
      }
    }
    if (i === 0) {
      if(!flagless){spar(OAK,[0,head,z],[0,head+3.91,z],.095);box(GOLD,0,head+3.94,z,.3,.3,.3);}
      else if(flagMount){const [x,y0,y1,fz]=flagMount;spar(OAK,[0,head,z],[x,y0,fz],.095,.06,6);spar(OAK,[x,y0,fz],[x,y1,fz],.06,.045,6);box(GOLD,x,y1,fz,.19,.19,.19);}
      // The fly hangs aft in shallow folds, with a bright bound edge.
      const flag = (j, t) => [.32*Math.sin(j*1.6),head+3.59-.085*j-3.04*t,z-.84*j];
      for (let j = 0; !flagless && j < 6; j++) {
        const f = (a,b) => [flag(j,a),flag(j,b),flag(j+1,b),flag(j+1,a)];
        face(FLAG, .79+.17*Math.sin(j*1.6), ...f(0,.93));
        face(GOLD,.86,...f(.93,1));
      }
    }
  }
  // Bowsprit, stays and two wind-filled jibs.
  spar(OAK,[0,2.36,7.68],[0,5.15,15.55],.27,.095,5);
  spar(GOLD,[0,2.5,8.1],[0,3.44,8.26],.28,.16,5);
  rope([0,13.54,4.93],[0,5.15,15.55]);
  function jib(a,b,c) {
    const m = [.5,(a[1]+b[1]+c[1])/3,(a[2]+b[2]+c[2])/3];
    face(SAIL,.96,a,b,m); face(SAIL,.77,b,c,m); face(SAIL,.84,c,a,m);
  }
  jib([0,8.9,7.8],[0,4.28,12.9],[0,2.64,7.1]);
  if(!flagless||npcFleet.heads>1)jib([0,10.87,8.32],[0,5.15,15.55],[0,4.6,12.6]);
  rope([0,13.54,4.93],[0,4.28,12.9]);
  return finish();
}

export function harborShipModel(spec, skin = classic) {
  const { len, beam, depth, deckY, baseLen = 17 * spec.shipScale, sailTrim = {} } = spec;
  const npcFleet=spec.npcFleet||null;
  const ports = npcFleet ? npcFleet.gunCap : spec.deckGuns >= 10 ? 10 : spec.deckGuns >= 6 ? 7 : 4;
  const authored=!!spec.npcProfile,hullKey=authored?'fleet-'+spec.npcClass:ports;
  const tier = npcFleet?'pilly-'+npcFleet.rank+'-'+(spec.levels?.sails||0)+(authored?'-fallback-'+spec.npcClass:''):spec.levels?.sails || 0;
  if (!hulls.has(hullKey)) hulls.set(hullKey, authored?fleetHull(spec):hull(ports));
  if (!rigs.has(tier)){
    let mount=null;if(authored&&spec.npcFlag){const [lo,hi]=spec.npcFlag,sy=baseLen/17;mount=[lo[0]/(beam/5.4),(lo[1]-.55-deckY)/sy,(hi[1]+.65-deckY)/sy,hi[2]/(len/17)];}
    rigs.set(tier,rig(sailTrim,npcFleet,authored,mount));
  }

  const ship = new THREE.Group(), body = new THREE.Group();
  const material = paint(skin, null);
  const shell = new THREE.Mesh(hulls.get(hullKey), material), cloth = new THREE.Mesh(rigs.get(tier), material);
  shell.name = 'harbor-hull'; cloth.name = 'harbor-rig';
  if(!authored)shell.scale.set(beam/5.4, depth/3.1, len/17);
  cloth.scale.set(beam/5.4, baseLen/17, len/17);
  for (const part of [shell, cloth]) {
    part.position.y = authored&&part===shell?0:deckY;
    part.userData.sharedGeo = true;
    part.userData.noMerge = true;
    body.add(part);
  }
  ship.add(body);
  ship.userData = {
    ...spec, body, isShip: true, harborModel: true, skinId: skin.id,
    ...(npcFleet?{npcMasts:npcFleet.masts.length+(sailTrim.fourthMast?1:0)}:{}),
    muzzles: { port: [], star: [] }, sails: [], lanterns: [],
    harborTeamPaint(hex) {
      shell.material = cloth.material = paint(skin, hex ?? null);
      ship.userData.teamHex = hex;
    },
  };
  return ship;
}
