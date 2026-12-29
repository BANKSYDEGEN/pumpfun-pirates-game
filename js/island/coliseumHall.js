// Hill Street gate. Local x runs into the arena, z across the walk and y above the bowl floor.
// The gallery is built in place so every threshold can follow the street's changing crossfall.
import * as THREE from 'three';
import { M } from './kit.js';
import { t2wYaw } from './coast.js';

export function buildHall(o, { MAIN_GATE: g, FOOT, mainY }) {
  const { k, W, T, addBox, addDeck, flag, low } = o;
  const slices = low ? 11 : 17, facets = low ? 5 : 8;
  const half = g.opening / 2, back = g.shellLx - g.lx, end = back + 3.02;
  const vault = 4.68, count = 5, start = .65, step = (end - 1.35) / count;
  const y0 = FOOT.y, wall = g.w / 2 - half, right = Math.PI / 2;
  const IRON = 0x312b28, BRASS = 0xcf9b52, EDGE = 0xe4bd77, QUAY = 0x4c5353;
  const CUT = 0xc9b08e, CREAM = 0xe3d0ad, DARK = 0x786c5d;
  const world = (x, z) => T(g.lx + x, g.lz + z);
  const bed = (x, z) => mainY(g.lx + x, g.lz + z) - y0;
  function frame(x, y, z, a = 0, tilt = 0, roll = 0) {
    const [u, v] = world(x, z);
    return M(u, y0 + y, v, t2wYaw(a), tilt, roll);
  }
  const put = (geo, c, layer, m) => W(k, geo, c, layer, m, false);
  const box = (x, y, z, w, h, d, c, layer = 3, a = 0, tilt = 0, roll = 0) =>
    put(new THREE.BoxGeometry(w, h, d), c, layer, frame(x, y, z, a, tilt, roll));
  const block = (x, z, w, d) => addBox(...world(x, z), w, d, t2wYaw(0));
  const bay = i => start + step * i;
  const sx = side => side > 0 ? Math.PI : 0;
  const sxLamp = side => side * (half - .76);
  const lampY = (x, side) => bed(x, side * half) + 2.76;
  const sides = [-1, 1];
  for (let i = 0; i <= count; i++) for (const side of sides) {
    const x = bay(i), [u, v] = world(x, sxLamp(side));
    o.lamps?.push([u, y0 + lampY(x, side), v]);
  }

  // A wedge keeps a planar intrados, radial joints and unbroken stone reveals. Shapes are
  // aligned to the transverse arches at yaw = pi/2 or the two rows of blind arches at yaw = 0.
  function voussoir(x, y, z, yaw, r, R, depth, a, b, tint, layer = 3, top = null) {
    const geo = new THREE.BoxGeometry(1, 1, depth), p = geo.attributes.position;
    for (let j = 0; j < p.count; ++j) {
      const angle = p.getX(j) < 0 ? a : b, upper = p.getY(j) > 0;
      const radius = upper ? R : r;
      p.setXY(j, radius * Math.sin(angle), upper && top !== null ? top : radius * Math.cos(angle));
    }
    geo.computeVertexNormals();
    put(geo, tint, layer, frame(x, y, z, yaw));
  }
  const tints = [0xbfa687, 0xcab99e, 0xb89e7b, 0xcfb897, 0xd5c3a2, 0xe0c8a6];
  function arch(x, y, z, yaw, r, R, depth, n) {
    for (let j = 0; j < n; ++j) {
      const a = Math.PI * j / n - right, b = a + Math.PI / n;
      const key = 2 * j + 1 === n;
      const bevel = key ? .048 * r : 0;
      voussoir(x, y, z, yaw, r - bevel, R + bevel, depth + bevel,
        a + .0045 / r, b - .0045 / r, key ? CREAM : tints[(j * 7 + n) % tints.length]);
    }
  }

  // Follow the actual street for all pavers, edges and inlays. Keep the original 29m walk
  // surface for the game, including the apron after the last rib. On a +lx path the engine
  // reports a signed path offset towards -lz (nearest point minus query point).
  const path = [world(0, 0), world(g.d, 0)], [[ax, az], [bx, bz]] = path;
  addDeck?.({ id: 'coli_main', path, ps: [0, g.d], hw: half,
    yAtO: (s, offset) => mainY(g.lx + s, g.lz - offset),
    bb: [Math.min(ax, bx) - g.w, Math.max(ax, bx) + g.w, Math.min(az, bz) - g.w, Math.max(az, bz) + g.w] });
  function stone(x, z, w, d, top, color, layer, depth = .085, yaw = 0) {
    // The flush inlay lies on the stone substrate. Omit all buried faces.
    const geo = depth < .08 ? new THREE.PlaneGeometry(w, d).rotateX(-right)
      : new THREE.BoxGeometry(w, depth, d);
    const p = geo.attributes.position;
    if (yaw) geo.rotateY(yaw);
    for (let i = 0; i < p.count; ++i) {
      const u = x + p.getX(i), v = z + p.getZ(i);
      p.setY(i, p.getY(i) + bed(u, v) + top - (depth < .08 ? 0 : depth / 2));
    }
    geo.computeVertexNormals();
    put(geo, color, layer, frame(x, 0, z));
  }
  const length = end + .65, tiles = low ? 15 : 25, width = length / tiles;
  for (let i = 0; i < tiles; i++) {
    const x = (i + .5) * width, shade = i % 5 === 0 ? 0xb6aa97 : 0xcbbda8;
    stone(x, 0, width, 3.34, .061, shade, 17);
    for (const side of sides) {
      stone(x, side * 2.77, width, 1.31, .061, 0x998f81, 10);
      stone(x, side * 1.893, width, .446, .066, 0x395052, 3);
      stone(x, side * 1.698, width, .045, .075, BRASS, 0, .02);
      stone(x, side * 2.086, width, .045, .075, BRASS, 0, .02);
      stone(x, side * 1.893, .182, .182, .075, EDGE, 0, .038, Math.PI / 4);
      stone(x, side * 3.29, width, .32, .21, DARK, 3, .25);
    }
  }

  // Set the compass into the paving. Sample every vertex on both slopes, including
  // the crossfall, so the points of the star cannot slice under the walk.
  function compass(x) {
    const layer=(shape,y,color)=>{
      shape.rotateX(-right);
      const p=shape.attributes.position;
      for(let j=0;j<p.count;j++)p.setY(j,bed(x+p.getX(j),p.getZ(j))+y);
      shape.computeVertexNormals();put(shape,color,0,frame(x,0,0));
    };
    const res=low?40:80;
    layer(new THREE.CircleGeometry(1.508,res),.086,0x193439);
    for(const [r,d] of [[1.45,.046],[1.36,.023],[.81,.034]])
      layer(new THREE.RingGeometry(r-d,r,res),.093,BRASS);
    const point=(a,r)=>[Math.sin(a)*r,Math.cos(a)*r];
    for(let j=0;j<8;j++)for(const dir of sides){
      const a=j*Math.PI/4,shape=new THREE.Shape();
      shape.moveTo(0,0);
      shape.lineTo(...point(a,j%2?.884:1.296));
      shape.lineTo(...point(a+dir*Math.PI/8,.325));
      shape.closePath();
      layer(new THREE.ShapeGeometry(shape),.099,dir===1?EDGE:0x986738);
    }
    layer(new THREE.CircleGeometry(.168,20),.106,IRON);
    layer(new THREE.CircleGeometry(.11,20),.112,EDGE);
  }
  compass(bay(2.5));

  // The continuous walls close the two shop returns. Piers are set into the walls,
  // with only the shallow kerb and column bases protruding into the walk.
  for (const side of sides) {
    const z = side * (half + wall / 2);
    block(end / 2, z, end, wall);
    box(end / 2, 4.94, z, end - .255, 11.64, wall, CUT, 11);
    block(back + .95, side * (half + 1.21), 3.98, 2.37);
    box(back + .95, 5.03, side * (half + 1.26), 3.98, 16, 2.4, CUT, 11);
    box(end / 2, 4.5, side * (half - .075), end, .28, .28, DARK);
    box(end / 2, 4.38, side * (half - .07), end, .07, .26, BRASS, 0);
    box(end / 2, 9.54, side * (g.w / 2 - .04), end, .29, .32, DARK);
    box(end / 2, 10.72, side * (g.w / 2 - .08), end, .29, .36, CREAM);
  }

  function lantern(x, side) {
    const y = lampY(x, side), z = sxLamp(side);
    const turned = (t, a, b, h, tint, mat = 0) =>
      put(new THREE.CylinderGeometry(a, b, h, facets, 1, false, Math.PI / facets), tint, mat, frame(x, y + t, z));
    box(x, y + .53, side * 2.85, .095, .09, .82, IRON, 0);
    box(x, y + .36, z, .055, .35, .055, IRON, 0);
    box(x, y + .42, side * 2.99, .26, .53, .075, BRASS, 0);
    turned(.32, .064, .237, .19, IRON);
    turned(.23, .237, .237, .05, BRASS);
    turned(0, .182, .141, .42, 0xffc65a, 15);
    turned(-.237, .185, .16, .063, BRASS);
    turned(-.31, .16, .032, .11, IRON);
    for (let n = 0; n < (low ? 2 : 4); n++) {
      const a = n * (low ? Math.PI : right) + right;
      box(x + .153 * Math.sin(a), y, z + .153 * Math.cos(a), .025, .44, .025, IRON, 0, a, .095);
    }
  }

  function pendant(x){
    const lathe=(h,a,b,d,c,mat=0)=>put(new THREE.CylinderGeometry(a,b,d,8,1,false,Math.PI/8),c,mat,frame(x,h,0));
    lathe(8.012,.23,.19,.132,BRASS);
    lathe(7.63,.037,.037,.682,IRON);
    lathe(7.263,.103,.087,.193,EDGE);
    lathe(7.092,.094,.481,.246,IRON);
    lathe(6.963,.489,.489,.075,BRASS);
    lathe(6.583,.366,.301,.714,0xffb747,15);
    lathe(6.585,.411,.402,.04,BRASS);
    lathe(6.197,.396,.383,.087,BRASS);
    lathe(6.069,.355,.1,.195,IRON);
    lathe(5.922,.112,.052,.154,EDGE);
    for(let i=0;i<8;i++){
      const a=(i+.5)*Math.PI/4;
      box(x+.34*Math.sin(a),6.582,.34*Math.cos(a),.045,.73,.054,IRON,0,a,-.094);
    }
  }
  for (let i = 0; i <= count; i++) {
    const x = bay(i);
    for (const side of sides) {
      const z = side * (half - .135), base = bed(x, z);
      block(x, side * 3.25, .81, .54);
      box(x, (vault + base) / 2, z, .65, vault - base, .47, CUT, 11);
      box(x, base + .32, z, .83, .66, .65, DARK);
      box(x, base + .68, z, .77, .09, .6, CREAM);
      box(x, vault - .22, z, .83, .39, .65, CREAM);
      box(x, vault - .49, z, .73, .086, .59, BRASS, 0);
      lantern(x, side);
    }
    arch(x, vault, 0, right, 3.05, 3.54, .64, slices);
    // Bronze soffit strip and gilded drops at each rib crown.
    for (let j=0;j<slices;j++) {
      const a=j*Math.PI/slices-right;
      const r=j*2+1===slices?2.88:3.026;
      voussoir(x,vault,0,right,r,r+.042,.073,a,a+Math.PI/slices,BRASS,0);
    }
    box(x,7.53,0,.521,.155,.484,BRASS,0);
    box(x,7.429,0,.266,.063,.266,EDGE,0,Math.PI/4);
  }

  for (let i = 0; i < count; ++i) {
    const x = bay(i + .5);
    // A continuous vaulted soffit with slotted, lined skylights in alternating bays.
    const vent = i === 1 || i === 3, n = 15;
    for (let j = 0; j < n; ++j) {
      const a = Math.PI * j / n - right, b = a + Math.PI / n;
      if (vent && j === 7) {
        for (const side of sides) {
          voussoir(x + side * (step / 4 + .52), vault, 0, right, 3.414, 3.68, step / 2 - 1.04, a, b, DARK);
          box(x + side * 1.14, 9.36, 0, .2, 2.68, .78, DARK);
          box(x, 9.36, side * .45, 2.12, 2.68, .16, DARK);
        }
        for (let m = -2; m <= 2; m++) box(x + m * .39, 8.22, 0, .065, .09, .87, IRON, 0);
      } else {
        voussoir(x, vault, 0, right, 3.414, 3.69, step + .006, a, b, j === 7 ? 0x8f7c5c : 0xa99374, 11);
      }
    }
    if (vent) {
      for (const side of sides) {
        box(x, 10.54, side * (g.w / 4 + .2), step, .43, g.w / 2 - .4, CUT, 10);
        box(x + side * (step / 4 + .52), 10.54, 0, step / 2 - 1.04, .43, .8, CUT, 10);
      }
    } else {
      box(x, 10.54, 0, step, .43, g.w, CUT, 10);
      pendant(x);
    }

    for (const side of sides) {
      const z = side * (half - .1), floor = bed(x, z), spring = floor + 2.58;
      // Timber-backed alcove with a dressed stone archivolt and a brass curtain pole.
      const yaw = sx(side);
      box(x, floor + 1.43, z, 2.18, 2.3, .22, 0x574236, 2);
      put(new THREE.CircleGeometry(1.09, low ? 8 : 14, 0, Math.PI), 0x574236, 2,
        frame(x, spring, side * (half - .215), yaw));
      arch(x, spring, z, 0, 1.065, 1.26, .41, low ? 5 : 9);
      for (const e of sides) {
        box(x + e * 1.16, floor + 1.46, z, .203, 2.25, .4, CUT, 11);
        box(x + e * 1.16, spring, z, .29, .115, .48, CREAM);
      }
      box(x, floor + .38, z, 2.64, .29, .51, DARK);
      box(x, floor + .558, z, 2.79, .095, .646, CREAM);
      box(x, spring, side*(half-.231), 2.17, .09, .069, BRASS, 0);
      for(let j=-2;j<=2;j++){
        const a=j*.534;
        box(x+.524*Math.sin(a),spring+.524*Math.cos(a),side*(half-.257),.04,1.02,.045,BRASS,0,0,0,-a);
      }
      if ((i + (side > 0 ? 1 : 0)) % 2 === 0) {
        box(x, floor + 3.026, side * (half - .406), 1.75, .076, .086, EDGE, 0);
        for(const a of sides){
          box(x+a*.856,floor+3.026,side*(half-.337),.121,.129,.246,BRASS,0);
          box(x+a*.474,floor+2.986,side*(half-.418),.092,.163,.057,EDGE,0);
        }
        flag?.(frame(x, floor + 1.83, side * (half - .387), yaw), 1.42, 2.33, side > 0 ? 'red' : 'green');
      } else {
        for (const level of [1.01, 2.77])
          box(x, floor + level, side * (half - .25), 2.02, .083, .075, IRON, 0);
        for(const dir of sides){
          const a=dir*.704;
          box(x,floor+1.845,side*(half-.351),.083,2.44,.068,BRASS,0,0,0,a);
          box(x-dir*.685,floor+2.65,side*(half-.35),.171,.44,.099,CREAM,0,0,0,a);
          box(x+dir*.621,floor+1.115,side*(half-.35),.424,.075,.135,EDGE,0,0,0,a);
        }
        flag?.(frame(x, floor + 1.88, side * (half - .439), yaw), 1.55, 1.55, 'seal');
      }
    }
  }

  // The masonry above the arch is closed all the way to the extrados. No cut-through
  // triangles are visible in silhouette from Hill Street or from the upper spectator deck.
  for (const side of sides) {
    const inner = side > 0, x = inner ? end - .66 : .715;
    const height = inner ? 13.35 : 10.8, width = inner ? 11.74 : g.w;
    const face = x + side * .62, yaw = side * right;
    for (let j = 0; j < slices; ++j) {
      const a = Math.PI * j / slices - right;
      voussoir(x, vault, 0, right, 3.405, 3.405, .916, a, a + Math.PI / slices, CUT, 11, 3.92);
    }
    box(x, (height + 8.6) / 2, 0, 1.03, height - 8.6, width, CUT, 11);
    box(x, height - .11, 0, 1.27, .39, width + .22, DARK);
    box(x, height + .15, 0, 1.31, .16, width + .34, CREAM);
    box(x, 8.53, 0, 1.16, .22, width, DARK);
    box(x, 8.68, 0, 1.2, .076, width, BRASS, 0);
    const crest = inner ? 11.92 : 11.32, diameter = inner ? 2.216 : 1.765;
    const label = inner ? 9.725 : 9.564, span = inner ? 6.88 : 6.139;
    const trim=(y,z,w,h,c,m=3,d=.22,off=.04)=>box(face+side*off,y,z,d,h,w,c,m);
    trim(label,0,span+.327,1.519,IRON,0);
    o.plaque?.(frame(face+side*.179,label,0,yaw),span,1.242,inner?1:0);
    for(const dir of sides){
      trim(label+.695*dir,0,span+.41,.135,BRASS,0,.31);
      trim(label,dir*(span+.144)*.5,.132,1.285,BRASS,0,.31);
      trim(label,dir*(span+.163)*.5,.2,.226,EDGE,0,.166,.201);
    }
    for (let j=-2;j<=2;j++){
      const h=(inner?.66:1.49)-.24*Math.abs(j);
      box(x,height-.11+h*.5,j*.603,1.06,h,.599,CUT,11);
      box(x,height-.105+h,j*.603,1.188,.15,.611,CREAM);
    }
    box(x,crest,0,1.166,diameter-.32,diameter-.23,DARK);
    const lip=height-.445;
    for(let j=-8;j<=8;j++)trim(lip,j*.371,.149,.208,CREAM,3,.166,-.022);
    for (const e of sides) {
      const z = e * (inner ? 4.61 : 4.08);
      box(x, (height - .48) / 2, z, 1.2, height - .12, 1.31, CUT, 11);
      box(x, height - .52, z, 1.29, .4, 1.42, CREAM);
      box(x, 1.06, z, 1.29, 1.2, 1.38, DARK);
      box(x, 4.65, z, 1.28, .4, 1.47, CREAM);
      const mid = inner ? 7.42 : 6.68, h = inner ? 4.75 : 3.23;
      box(face, mid + h / 2 + .03, z, .09, .09, 1.7, BRASS, 0);
      flag?.(frame(face + side * .07, mid, z, yaw), inner ? 1.47 : 1.16, h, e === 1 ? 'red' : 'green');
      for(const level of [1.682,4.341,4.894,height-.763])trim(level,z,1.369,.102,BRASS,0,.166);
      trim(3.013,z,.888,2.361,DARK,3,.164,-.011);
      trim(3.017,z,.725,2.187,CUT,3,.176,.013);
      box(x,height+.362,z,1.201,.495,1.216,CUT);
      box(x,height+.661,z,1.313,.176,1.347,CREAM);
      box(x,height+.814,z,.886,.147,.886,DARK);
      box(x,height+.987,z,.44,.221,.44,BRASS,0,Math.PI/4);
    }
    // Project the face stones past the spandrel and recess the inner rib behind them.
    arch(x + side * .46, vault, 0, yaw, 3.045, 3.64, .34, slices);
    flag?.(frame(face + side * .158, crest, 0, yaw), diameter, diameter, 'seal');
  }
}
