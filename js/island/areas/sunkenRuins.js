// The flooded court. Everything uses foot coordinates. Preserve the central
// lane, sightlines to the brass gates and the full swept volume of the log.
import * as T from 'three';
import { surface } from './frontierSurface.js';

const PI = Math.PI, { sin, cos } = Math;
const SIDES = [-1, 1], AISLES = [33, 57], BAYS = [-444, -453, -462];
export function registerRuins(h) {
  for (const x of AISLES) for (const z of BAYS) h.addCirc(x, z, 1.05);
}

// Flat-shaded courses with world-scale texture projection. Write directly
// to one indexed batch per material instead of merging hundreds of geometries.
function batch() {
  const xyz = [], uv = [], colors = [], indices = [];
  const normals = [], tones = new Map();
  function face(q, color, light = 1) {
    const start = xyz.length / 3;
    const a=q[0], b=q[1], d=q[2];
    const ux=b[0]-a[0], uy=b[1]-a[1], uz=b[2]-a[2];
    const vx=d[0]-a[0], vy=d[1]-a[1], vz=d[2]-a[2];
    const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx;
    const len = 1 / (Math.sqrt(nx*nx + ny*ny + nz*nz) || 1);
    const top = Math.abs(ny) >= Math.max(Math.abs(nx), Math.abs(nz));
    const end = !top && Math.abs(nx) > Math.abs(nz);
    let c = tones.get(color);
    if (!c) tones.set(color, c = new T.Color(color));
    for (let i=0; i<q.length; i++) {
      const p=q[i], x=p[0], y=p[1], z=p[2], shade=(p[3] ?? 1)*light;
      xyz.push(x, y, z);
      normals.push(nx*len,ny*len,nz*len);
      uv.push((end ? z : x) * .45, (top ? z : y) * .45);
      colors.push(c.r * shade, c.g * shade, c.b * shade);
    }
    for (let j = 2; j < q.length; j++) indices.push(start, start + j - 1, start + j);
  }
  function mesh(group, name, material, shadows) {
    if (!xyz.length) return;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
    g.computeBoundingSphere();
    const o = new T.Mesh(g, material);
    o.name = 'sunken_' + name;
    o.receiveShadow = true;
    o.castShadow = shadows;
    group.add(o);
  }
  return { face, mesh };
}

// An ankle-deep film over the two side courts, with two weirs through the
// north retaining wall. A single lit pass shares the game's shadow and fog.
function waterMaterial(time) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .26,
    side: T.DoubleSide, transparent: true, depthWrite: false, opacity: .79 });
  m.onBeforeCompile = shader => {
    shader.uniforms.uCourtSeconds = time;
    shader.vertexShader = 'varying vec3 vCourtP;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nvCourtP = position;');
    shader.fragmentShader = 'uniform float uCourtSeconds; varying vec3 vCourtP;\n' +
      shader.fragmentShader.replace('#include <normal_fragment_maps>', `
      #include <normal_fragment_maps>
      vec2 p = vec2(abs(vCourtP.x - 45.) - 12., vCourtP.z + 468.30);
      float t = uCourtSeconds;
      float splash = length(p);
      float wave = sin(17.0 * splash - 7.0 * t) * exp(-.88 * splash);
      float riffle = sin(8.*p.x + 5.9*p.y - 2.*t + sin(p.y*12.+t));
      float fall = smoothstep(30.07,30.20,vCourtP.y);
      float threads = sin(67.*p.x + sin(31.*p.x + 5.*t) + 9.*vCourtP.y + 24.*t);
      float foam = (.35 * wave + .42)*exp(-1.3*splash) + (.22+.13*threads)*fall;
      normal = normalize(normal + vec3(.13*riffle, .15*wave + .075*sin(19.*p.y + t), .07*threads*fall));
      diffuseColor.rgb += vec3(.72,1.,.97) * foam;
      `);
  };
  return m;
}

export function createRuins({ H, low }) {
  const near = new T.Group(), far = new T.Group(), time = { value: 0 };
  near.name = 'sunken_ruins';
  far.name = 'sunken_ruins_distant';
  const stone = batch(), bronze = batch(), leaf = batch(), water = batch();
  // Generate the compact landmark from the same authored primitives and
  // random placement, rather than swapping to a different blockout.
  const farStone=batch(),farBronze=batch(),farLeaf=batch(),farWater=batch();
  const compactSlot=slot=>slot===stone?farStone:slot===bronze?farBronze:null;
  const wet = waterMaterial(time);
  let seed = 9347456;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const pick = list => list[Math.floor(random() * list.length)];
  const rock = () => pick([0xdcd6c2, 0xd5d6c9, 0xc8c8b6, 0xe6dcc8, 0xcac5b9, 0xb8bfb3]);
  const black = 0x505953, dark = 0x858c7f, gold = 0xffcb67, jade = 0x5cb4a1;
  const leaves = [0x6f963f, 0x82b34d, 0x4d7634, 0x688f42, 0x87b852];

  // Two horizontal section loops, counterclockwise from above. Joints
  // darken towards the bottom and get a narrow chipped upper arris.
  function sides(A, B, color, slot) {
    for (let i = 0; i < A.length; i++) {
      const j = (i + 1) % A.length;
      slot.face([A[i], A[j], B[j], B[i]], color);
    }
  }
  function ashlar(x, y, z, w, h, d, color = rock(), slot = stone, bevel = 0) {
    const r = Math.min(w * .15, h * .24, d * .15, bevel);
    const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
    const ring = (Y, inset, shade) => corners.map(([i, j]) =>
      [x + i * (w / 2 - inset), Y, z + j * (d / 2 - inset), shade]);
    const a = ring(y, 0, .58), b = ring(y + h - r, 0, .91);
    sides(a, b, color, slot);
    const c = r ? ring(y + h, r, 1.09) : b;
    if (r) sides(b, c, color, slot);
    slot.face(c, color);
    if (y > 31) slot.face(a.reverse(), color, .56);
    const dst=compactSlot(slot);
    if(dst){
      // Five-face ashlar with the exact same true position, course height,
      // colour and footprint; omit only bevel seams and hidden undersides.
      // Preserve smaller visible bronze inlays too.
      const lo=ring(y,0,.58), hi=ring(y+h,0,.91);
      sides(lo,hi,color,dst);dst.face(ring(y+h,0,r?1.09:.91),color);
    }
  }
  function drum(x, y, z, rb, rt, h, color, slot = stone, n = low ? 8 : 14) {
    const section = (Y, r, shade) => Array.from({ length:n }, (_, i) =>
      [x + sin(2*PI*i/n)*r, Y, z + cos(2*PI*i/n)*r, shade]);
    const a = section(y, rb, .64), b = section(y + h, rt, 1);
    sides(a, b, color, slot);
    slot.face(b, color);
    if (y > 31 && rt > rb) slot.face(a.reverse(), color, .55);
    const dst=compactSlot(slot);
    if(dst){
      const count=low?6:8;
      const r=(Y,radius,shade)=>Array.from({length:count},(_,i)=>[x+sin(2*PI*i/count)*radius,Y,z+cos(2*PI*i/count)*radius,shade]);
      const A=r(y,rb,.64),B=r(y+h,rt,1);
      sides(A,B,color,dst);dst.face(B,color);
    }
  }
  // Extrude convex reliefs on the face of a wall or turn into the arcade.
  function carve(x, y, z, profile, depth, color, slot = stone, turn = false) {
    const section = (d, f) => profile.map(([a, b]) =>
      turn ? [x + d, y + b, z - a, f] : [x + a, y + b, z + d, f]);
    const a = section(0, .53), b = section(depth, 1);
    slot.face(a.slice().reverse(), color, .8);
    slot.face(b, color);
    sides(a, b, color, slot);
    const dst=compactSlot(slot);
    if(dst){
      // The ornamental front face and genuine deep side relief stay
      // readable at distance. Tiny inset edges need no extra side faces.
      dst.face(b,color);
      if(Math.abs(depth)>.16)sides(a,b,color,dst);
    }
  }
  function arch(x, spring, z, r, width, d, count, turn = false, slot = stone) {
    for (let i = 0; i < count; i++) {
      const a = i * PI/count + .003, b = (i + 1)*PI/count - .003;
      const keystone = i === (count - 1)/2;
      const out = r + width + (keystone ? .22 : .07*cos(i*7)), inner = r - (keystone ? .13 : 0);
      const step = keystone ? .18 : 0;
      const wedge = [[inner*cos(a), inner*sin(a)], [out*cos(a), out*sin(a)],
        [out*cos(b), out*sin(b)], [inner*cos(b), inner*sin(b)]];
      carve(x - (turn ? d/2 : 0), spring, z - (turn ? 0 : d/2), wedge, d + step,
        keystone ? 0xf0d697 : rock(), slot, turn);
      if (turn) continue;
      const point = (ang, rad) => [rad*cos(ang),rad*sin(ang)];
      carve(x, spring, z+d/2+step-.02, [point(a, r+.14),point(a,r+.24),
        point(b,r+.24),point(b,r+.14)], .052, gold, bronze);
      if (low) continue;
      const m = (a + b)/2;
      carve(x, spring, z+d/2+step-.02, [point(m,r+.35),point(m-.055,r+.66),
        point(m,r+1),point(m+.055,r+.66)], .064, i%3 ? dark : gold, i%3 ? slot : bronze);
    }
  }

  // Repeated sun deity. Tiered cheek planes, a projecting triangular nose,
  // inlaid eyes, flanking ear discs and a fan of gold-tipped crown feathers.
  function mask(x, y, z, size, gilded = false) {
    const base = gilded ? 0xf6cc79 : 0xd2c1a1;
    const relief = (points, start, end, color, mat=stone) => carve(x, y, z + start*size,
      points.map(([a,b]) => [a*size,b*size]), (end-start)*size, color, mat);
    relief([[-.52,-.87],[.52,-.87],[.91,-.37],[.88,.64],[0,.98],[-.88,.64],[-.91,-.37]],-.32,.03,base);
    for (const s of SIDES) {
      const side = (p, a, b, c, mat) => relief(p.map(([u,v])=>[s*u,v]),a,b,c,mat);
      side([[.04,.24],[.17,-.05],[.64,-.02],[.8,.34]],.02,.07,0x232925);
      side([[.1,.25],[.68,.17],[.87,.43],[.14,.53]],.02,.23,base);
      side([[.19,.12],[.42,.03],[.63,.13],[.44,.155]],.06,.09,gold,bronze);
      side([[.15,-.12],[.62,-.08],[.86,.13],[.76,-.37],[.35,-.47]],.02,.13,base);
      side([[.45,-.48],[.71,-.34],[.54,-.79]],.11,.18,0xffdf95,bronze);
      for(let j=0;j<3;j++) {
        const a = .14 + j*.32;
        side([[a-.16,.55],[a+.14,.49],[a*1.45+.14,1.25-j*.2],[a*1.36,1.45-j*.21]],-.25,.15,j%2 ? dark : base);
      }
      const disk = (radius, a,b,c,mat) => side(Array.from({length:low?8:14},(_,i)=>{
        const t = i*2*PI/(low?8:14);
        return [.96+cos(t)*radius,-.16+sin(t)*radius];
      }),a,b,c,mat);
      disk(.245,-.28,.04,dark);
      disk(.18,.035,.095,gold,bronze);
      disk(.105,.094,.125,jade,bronze);
    }
    relief([[-.08,.44],[.08,.44],[.18,-.19],[0,-.29],[-.18,-.19]],.02,.25,base);
    relief([[-.45,-.56],[.45,-.56],[.36,-.31],[-.36,-.31]],.025,.10,black);
    for(let i=-2; i<=2; i++) {
      const a=i*.15;
      relief([[a-.06,-.34],[a+.06,-.34],[a+.045,-.47],[a-.045,-.47]],.09,.14,0xe8d2a1);
    }
    relief([[-.41,-.69],[.41,-.69],[.46,-.55],[-.46,-.55]],.02,.17,base);
    relief([[0,.35],[.25,.69],[0,1.13],[-.25,.69]],.15,.28,gold,bronze);
    relief([[0,.49],[.14,.69],[0,.95],[-.14,.69]],.27,.30,jade,bronze);
  }

  // Split, recurved leaves rather than upright cards. Paired lobes catch
  // the light at different angles and darken at the crown of each plant.
  function rosette(x, y, z, scale, count = low ? 5 : 9) {
    for (let i=0; i<count; i++) {
      const a = i*2.4 + x + random()*.45, u=cos(a), v=sin(a);
      const length = scale*(.65+.57*random()), bend=(i+.4)/count;
      const color = pick(leaves);
      const pt = (t, wing) => {
        const w = wing*.138*length;
        const l = length*t*(.98-.67*bend);
        return [x + u*l - v*w, y + length*(t*(1.35+.5*bend)-t*t*(1.48-bend))-.32*Math.abs(w),
          z + v*l + u*w, .55+.69*t];
      };
      const splits = low ? 1 : 2;
      for (const s of SIDES) for (let j=0; j<splits; j++) {
        const t=j/splits, e=(j+1)/splits;
        const p=pt(t,0), q=pt(e,0);
        const w=sin(PI*(t+e)*.5);
        const f=splits===1 ? [p,pt(.4,w*s),pt(.72,w*s*.88),q] :
          (j===0 ? [p,pt(.28,.74*s),pt(.5,s),q] : [p,pt(.5,s),pt(.76,.67*s),q]);
        leaf.face(s>0?f:f.reverse(),color);
      }
      // Keep each plant where it was authored, but fewer broad folded
      // blades, with the same colour and silhouette.
      if((i%2===0)||low&&i===1)for(const side of SIDES){
        const f=[pt(0,0),pt(.4,side),pt(.72,side*.88),pt(1,0)];
        farLeaf.face(side>0?f:f.reverse(),color);
      }
    }
  }
  function vine(x, y, z, len, width=.055) {
    const n = Math.ceil(len/(low ? .53 : .32)), phase=random()*8;
    const center = t => [x+.105*(sin(phase+t*9)-sin(phase)), y-len*t, z+.035*sin(phase+t*11)];
    for(let i=0; i<n; i++) {
      const p=center(i/n), q=center((i+1)/n);
      const w=width*(1-i/n*.74);
      leaf.face([p,q,[q[0]+w,q[1],q[2]+.02],[p[0]+w,p[1],p[2]+.02]],0x526036);
      const s=(i%2?-1:1), size=(.11+.22*random())*(1-.48*i/n);
      const tip=[p[0]+s*size, p[1]-1.25*size,p[2]+size*.44];
      const mid=[p[0]+s*size*.49,p[1]-.44*size,p[2]+size*.49];
      const c=pick(leaves);
      leaf.face([p,[p[0]+s*size,p[1]-.18*size,p[2]+.12*size],tip,mid],c);
      leaf.face([p,mid,tip,[p[0]-.2*size*s,p[1]-.72*size,p[2]+.32*size]],c,.72);
      if(i%2===0){
        const end=center(Math.min(n,i+2)/n);
        farLeaf.face([p,end,[end[0]+w,end[1],end[2]+.02],[p[0]+w,p[1],p[2]+.02]],0x526036);
        farLeaf.face([p,[p[0]+s*size,p[1]-.18*size,p[2]+.12*size],tip,[p[0]-.2*size*s,p[1]-.72*size,p[2]+.32*size]],c);
      }
    }
  }
  function curtain(x,y,z,w,h,n) {
    const count=low ? Math.ceil(n*.55) : n;
    for (let i=0; i<count; i++) {
      const dx=w*((i+.15+.7*random())/count-.5);
      // Roots run over the coping to the lip, where the pendant vine begins.
      const zz=z+.05+random()*.13;
      leaf.face([[x+dx-.095,y+.04,z-.4],[x+dx+.1,y+.04,z-.4],
        [x+dx+.07,y,zz],[x+dx-.035,y,zz]],0x668545);
      vine(x+dx,y,zz,h*(.32+random()*.68),.075);
      if(i%3===0) rosette(x+dx,y-.05,z-.14,.5+random()*.7);
    }
  }

  // The face sits on a deep series of corbels. The higher courses follow
  // the cut into the north slope, keeping the ledge behind the shrine open.
  const course = low ? 1.65 : 1.1;
  for(let j=0; j<(low?9:14); j++) {
    const y=29.73+j*course;
    for(let edge=25; edge<64.99;) {
      const w=Math.min(65-edge,(low?4:2.4)+random()*1.1);
      const x=edge+w/2;
      const top=41.8+.19*(x-25)+.8*sin(x);
      if(y<top && (x<38 || x>52 || y<43)) {
        const d=1.51+.14*random();
        ashlar(x,y,-471.22,w-.016,course-.014,d,j===0?dark:rock(),stone,low?0:.044);
        if(y+course>=top && random()>.28) curtain(x,y+course,-471.22+d/2,w,3+random()*4.7,6);
      }
      edge+=w;
    }
  }
  for(let i=0;i<5;i++) {
    const y=30+i*2.67, w=14.6-1.22*i;
    ashlar(45,y,-471.04,w,2.5,1.76, i%2?dark:rock(),stone,.075);
    ashlar(45,y+2.46,-470.79,w+.4,.25,1.9,0xc2ae8d,stone,.05);
  }
  for(let i=0;i<(low?18:32);i++) {
    const step=2*PI/(low?18:32), a=(i+.5)*step, radius=(i%2?5.28:4.94);
    const p=(f,r)=>[r*cos(a+f*step),r*sin(a+f*step)];
    carve(45,37.04,-470.15,[p(-.46,3.65),p(-.46,radius-.48),p(0,radius),p(.46,radius-.48),p(.46,3.65)],.6,
      i%2?0xe0bd7d:dark);
    carve(45,37.04,-469.58,[p(-.45,4.04),p(-.45,4.27),p(.45,4.27),p(.45,4.04)],.075,gold,bronze);
  }
  mask(45,37.04,-469.04,3.26,true);
  // The two retaining walls stay in the original registered footprints.
  for (const s of SIDES) {
    const x=45+s*19.2;
    for(let j=0;j<(low?9:13);j++) {
      const d=36/(low?9:13), z=-472+d*(j+.5);
      const top=H(x+2.6*s,z)+1.8+random()*2.4;
      const courses=Math.max(2,Math.ceil((top-29.2)/(low?1.85:1.28)));
      const h=(top-29.2)/courses;
      for(let k=0;k<courses;k++) {
        ashlar(x,29.2+h*k,z,1.51+.115*random(),h-.016,d-.017,k===0?dark:rock(),stone,low?0:.045);
      }
      ashlar(x,top-.04,z,1.78,.24,d-.024,dark,stone,.05);
      if(j%2===0) rosette(x,top+.15,z,1.18);
    }
    const xx=45+s*6.65;
    for(let j=0;j<8;j++) {
      ashlar(xx,29.87+j*1.55,-470.83,1.86-.075*j,1.54,1.95,rock(),stone,.08);
    }
    curtain(xx,42.27,-469.85,1.36,6.25,7);
    // Twin projecting spillways. Break each sheet into ragged strands.
    const a=45+s*12;
    mask(a,37,-470.13,1.94);
    ashlar(a,35.46,-469.73,2.22,.38,1.64,dark,stone,.08);
    const strands=low?5:12;
    for(let j=0;j<strands;j++) {
      const x0=a+.98*(j/strands-.5), r=.98/strands, dz=(random()-.5)*.12;
      const source = (u,b) => [x0+r*b+(j/strands-.5)*.32*u,35.85-5.82*u*u,
        -469.09+.79*u+dz, .88+.12*cos(j)];
      if(j%5===2) continue;
      for(let k=0; k<5; k++) {
        const start=k/5, end=start+.2;
        const f=[source(start,0),source(end,0),source(end,.97),source(start,.97)];
        water.face(f,0x8fcfc4);
        if(j%2===0)farWater.face(f,0x8fcfc4);
      }
    }
    // An intact arch and its collapsed companion sit on alternate sides.
    for(const [j,z] of BAYS.entries()) {
      const broken=(s===1?0:2)===j;
      const h=broken?(s===1?2.26:3.54):5.5;
      drum(a,29.77,z,1.13,1.1,.6,dark);
      drum(a,30.36,z,1.07,.86,.34,0xd8ceb4);
      const n=Math.round((h-.9)/(low?1.56:.93)), step=(h-.85)/n;
      for(let k=0; k<n; k++) drum(a,30.7+k*step,z,.84-.025*k,.83-.025*k,step-.014,rock());
      if(!broken) {
        drum(a,30+h-.15,z,.74,1.08,.44,dark);
        drum(a,30+h+.28,z,1.08,1.05,.16,0xdebb79);
        ashlar(a,30+h+.44,z,2.24,.38,2.16,rock(),stone,.085);
      } else rosette(a,30+h-.18,z,1.31);
      rosette(a-s*.65,30,z+.75,1.4);
      if(!low) rosette(a+.92,30,z-.36,.98);
    }
    const zMid=s===1?-457.5:-448.5;
    arch(a,36.28,zMid,3.67,1.48,1.46,low?9:15,true);
    for (let j=0;j<(low?4:10);j++) {
      const theta=.25+random()*(PI-.5);
      const y=36.22+5*sin(theta), z=zMid-5*cos(theta);
      leaf.face([[a-.55*s,y,z-.04],[a-.55*s,y,z+.04],[a-.85*s,y,z+.04],[a-.85*s,y,z-.04]],0x668545);
      vine(a-.85*s,y,z,2.4+random()*3.5);
      if(j%3===0) rosette(a,y,z,1.24);
    }
    // The pavement beneath stays walkable. Only the shallow side courts
    // flood, never the trap lane, safe slab edges or journal markers.
    const pond=[[a-4.24,30.048,-441.6],[a+4.24,30.048,-441.6],[a+4.24,30.048,-470.32],[a-4.24,30.048,-470.32]];
    water.face(pond,0x458e81);farWater.face(pond,0x458e81);
    for(const sign of SIDES) for(let i=0;i<10;i++) {
      const z=-469+2.86*i;
      ashlar(a+sign*4.35,29.58,z,.39,.535+random()*.035,2.83,dark,stone,.045);
      if(random()>.32) rosette(a+sign*4.66,30,z,.67+random()*.64);
    }
    for(let i=0;i<5;i++) ashlar(a+(i-2)*1.73,29.65,-441.52,1.7,.49,.43,rock(),stone,.047);
  }

  // Keep the passable gap alongside the wall. Moss hides a chest while
  // leaving the player's entire approach physically unobstructed.
  ashlar(61.5,35.21,-468.48,3.7,.52,4.22,0xb6b79f,stone,.09);
  curtain(61.5,35.73,-466.37,3.62,5.63,low?16:25);
  for (const x of [59.72,63.15]) rosette(x,30,-466.64,1.7);
  // Altar top is exactly the chest's anchor. The idol looms behind it.
  ashlar(45,29.78,-468.6,4.08,.59,1.47,dark,stone,.08);
  ashlar(45,30.35,-468.6,3.62,.74,1.21,0xc9bf9c,stone,.065);
  ashlar(45,31.09,-468.6,3.91,.24,1.35,dark,stone,.05);
  ashlar(45,31.33,-468.6,4,.07,1.4,gold,bronze);
  for (const s of SIDES) {
    for(let i=1;i<=4;i++) carve(45+i*.36*s,30.72,-468.03,
      [[-.14,0],[0,-.23],[.14,0],[0,.23]],.094,i%2?gold:jade,bronze);
  }

  // A true annular stone gate with paired columns around the original
  // cylindrical blockers and 5.4 m of open passage beneath the keystone.
  for (const s of SIDES) {
    const x=45+3.6*s;
    drum(x,29.22,-437,1.03,1.01,1.1,dark);
    drum(x,30.32,-437,1.04,.89,.38,rock());
    for(let j=0;j<5;j++) {
      drum(x,30.7+j*.98,-437,.87,.85,.96,rock());
      if(j%2===0) drum(x,30.8+j*.98,-437,.89,.89,.095,gold,bronze);
    }
    drum(x,35.6,-437,.84,1.09,.38,dark);
    ashlar(x,35.98,-437,2.14,.41,2.04,rock(),stone,.08);
    mask(x,33.5,-436.19,.64);
    rosette(x+.63*s,H(x+.63*s,-436.23),-436.23,1.12);
    curtain(x,36.37,-435.95,1.5,2.24,5);
  }
  arch(45,36.39,-437,2.72,1.78,1.62,low?13:21);
  mask(45,40.24,-435.79,1.04,true);
  for(const s of SIDES) for(let i=0; i<(low?4:10);i++) {
    const a=.36+random()*.88;
    const x=45+4.45*s*cos(a), y=36.35+4.45*sin(a);
    leaf.face([[x-.04,y,-436.49],[x+.04,y,-436.49],[x+.05,y,-436.12],[x,y,-436.12]],0x668545);
    vine(x,y,-436.12,1+random()*3.38);
    if(i%2===0) rosette(x,y,-436.57,.96);
  }

  // Running bond paving. The lane top stays below the brass stripes.
  // Remove all static faces under the four independently falling tiles.
  for(let i=0;i<(low?9:18);i++) {
    const d=32/(low?9:18), z=-470+(i+.5)*d;
    for(const s of SIDES) for(let left=3.3; left<16.99;) {
      const w=Math.min(17-left,(low?3.45:1.74)+random()*.94);
      const x=45+(left+w/2)*s, pond=Math.abs(x-45)>7.74 && z<-441.67;
      const height=pond ? .016+.014*random() : .032+.045*random();
      ashlar(x,29.61,z,w-.026,.39+height,d-.027,pond?dark:rock(),stone,low?0:.036);
      left+=w;
    }
  }
  for(const [back,front] of [[-467.95,-461.41],[-455.59,-438]]) {
    const n=Math.round((front-back)/(low?2.55:1.47)), d=(front-back)/n;
    for(let i=0;i<n;i++) for(const s of SIDES) ashlar(45+s*1.05,29.53,back+d*(i+.5),
      2.083,.482,d-.014,rock(),stone,low?0:.024);
  }
  for(const s of SIDES) {
    const x=45+s*2.7;
    // The dart sockets sit just outside the swept lane at the four
    // projectile heights. The marked threshold bands remain unobscured.
    const rows=low?3:5;
    for(let row=0; row<rows; row++) {
      const h=3.29/rows;
      for(let edge=-463; edge<-441.001;) {
        const d=Math.min(-441-edge,(low?3.28:1.67)+random()*.77);
        ashlar(x,29.75+h*row,edge+d/2,1.195,h-.017,d-.019,rock(),stone,low?0:.048);
        edge+=d;
      }
    }
    for(let j=0; j<11; j++) {
      ashlar(x,33.03,-462+j*2,1.29,.23,1.978,dark,stone,.04);
      if(j%3===1) rosette(x+.29*s,33.25,-462+j*2,.79);
    }
    for(let i=0;i<4;i++) {
      const y=30.8+i*.45;
      const ring=(r)=>Array.from({length:8},(_,j)=>[r*cos(j*PI/4),r*sin(j*PI/4)]);
      carve(x-.597*s,y,-446,ring(.204),-.037*s,0x9d783c,bronze,true);
      carve(x-.626*s,y,-446,ring(.138),-.014*s,0x1b2422,stone,true);
    }
    const supportX=45+s*2.78;
    for(let j=0;j<3;j++) ashlar(supportX,33.25+j*.784,-452,.88,.776,.96,rock(),stone,.05);
    ashlar(supportX,35.58,-452,1.05,.4,1.1,dark,stone,.075);
    if(!low) mask(supportX,34.57,-451.5,.45);
  }
  ashlar(45,35.61,-452,5.9,.56,.67,0x6e5542,stone,.06);
  for(const s of SIDES) ashlar(45+s*1.7,35.56,-452,.16,.65,.79,gold,bronze);

  // Broken threshold. Set all four corners directly on the trail's own
  // grade so there is no lip where the laid road meets the courtyard.
  for(let j=0;j<5;j++) {
    const z=-437.98+j*1.13;
    for(let i=-1; i<=1; i++) {
      if (j===4 && i===1) continue;
      const x=45+1.51*i-j*.34;
      const corners = [[-.75,.5475],[.75,.5475],[.75,-.5475],[-.75,-.5475]];
      const ring = corners.map(([dx,dz])=>[x+dx,H(x+dx,z+dz)+.044,z+dz]);
      const shade=rock(),bottom=ring.map(([u,v,w])=>[u,v-.32,w,.63]);
      stone.face(ring,shade);sides(bottom,ring,dark,stone);
      farStone.face(ring,shade);sides(bottom,ring,dark,farStone);
    }
  }
  // Broad red-tipped bromeliads catch the broken light by the opening.
  for(const s of SIDES) {
    const x=45+3.6*s;
    for(let j=0;j<(low?3:6);j++) {
      const px=x+s*(.85+j*.71), pz=-437.66+1.16*sin(j*4.1);
      const y=H(px,pz);
      rosette(px,y,pz,1.3+random()*1.12);
      const v=y+1.12+random()*.31;
      for (let k=0;k<6;k++) {
        const a=k*2.4, u=cos(a), w=sin(a), t=.27-k*.029;
        const f=[[px,y,pz],[px+u*t-w*.1,v-.27,pz+w*t+u*.1],
          [px+u*t*1.9,v-.18+t,pz+w*t*1.9],[px+u*t+w*.1,v-.27,pz+w*t-u*.1]],c=k<3?0xc74b28:0xfeb34e;
        leaf.face(f,c);if(k%2===0)farLeaf.face(f,c);
      }
    }
    curtain(45+4*s,43.39,-469.79,1.52,4.45,5);
  }

  // Artifacts beyond the wall are grounded in the actual slopes. Leave
  // the high ledge chest and the page behind it on their original terrain.
  const chin=H(16,-440);
  drum(16,chin-1.14,-440,2.09,1.82,2.19,dark);
  mask(16,chin+1.56,-438.69,1.73);
  for(const s of SIDES) {
    rosette(16+s*1.42,H(16+s*1.42,-439),-439,1.42);
    const x=45+2.32*s,z=-480.77;
    rosette(x,H(x,z),z,1.34);
    rosette(x,H(x,-479),-479,.84);
  }
  for(let i=0;i<6;i++) {
    const x=42.4+1.04*i, z=-478.59;
    ashlar(x,H(x,z)-.63,z,1,.662,.53,rock(),stone,.05);
  }

  // Compact ruin LOD includes the same masonry courses, gold masks,
  // arches, raised ledge, foliage and spillways. No fallback box walls.
  stone.mesh(near,'masonry',surface('stone',low),!low);
  bronze.mesh(near,'inlays',surface('metal',low),false);
  leaf.mesh(near,'canopy',surface('moss',low),!low);
  water.mesh(near,'weirs',wet,false);
  farStone.mesh(far,'profile',surface('stone',low),false);
  farBronze.mesh(far,'distant_inlays',surface('metal',low),false);
  farLeaf.mesh(far,'distant_canopy',surface('moss',low),false);
  farWater.mesh(far,'distant_weirs',wet,false);
  return {near,far,tick(t) { time.value=t; },onDispose() { wet.dispose(); }};
}
