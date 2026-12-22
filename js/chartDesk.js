// The chart faces a reader standing in the centre aisle. Everything is in
// metres from the inside face of the stern, with the desktop facing +X.
import * as THREE from 'three';

export const CHART_STOOL_TOP=.47;
export function chartDeskLayout(half,length) {
  const back = -half + 0.12, depth = Math.min(0.99, 0.8 + 0.12 * (half - 1.68));
  const aft = Math.min(0.72, length * 0.124), span = Math.min(2.26, length * 0.56);
  const front = back + depth, cx = back + depth / 2, cz = aft + span / 2, top = 0.805;
  // Sit clear of the apron so both body rigs' knees have room.
  const seat=Math.min(front+.39,-.61);
  return {back,depth,aft,span,front,cx,cz,top,seat};
}
export function buildChartDesk({ box, add, lite }, { half, length }) {
  const {back,depth,aft,span,front,cx,cz,top,seat:sx}=chartDeskLayout(half,length);
  const quarter = Math.PI / 2;
  const turn = (key, x, y, z, points, n) => add(key, new THREE.LatheGeometry(
    points.map(([radius, h]) => new THREE.Vector2(radius, h)), n), [x,y,z]);
  function drum(key, x, y, z, radius, h, n = 12, rot = [0,0,0]) {
    add(key, new THREE.CylinderGeometry(radius, radius, h, n), [x,y,z], rot);
  }
  function rod(key, a, b, r, rb = r, n = 6) {
    const p = new THREE.Vector3(...a), q = new THREE.Vector3(...b), dir = q.clone().sub(p);
    const geom = new THREE.CylinderGeometry(rb, r, dir.length(), n);
    geom.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0), dir.normalize()));
    add(key, geom, p.lerp(q,0.5).toArray());
  }

  // Mortised apron and turned legs with a low H stretcher.
  const foot = span / 2 - 0.088;
  for (const side of [-1, 1]) {
    const z = cz + side * foot;
    for (const x of [back + 0.087, front - 0.087]) {
      if (lite) box('walnut', x, 0.294, z, 0.083, 0.588, 0.083);
      else {
        turn('walnut', x, 0, z, [
          [0.042,0],[0.047,0.025],[0.029,0.055],[0.032,0.086],[0.041,0.122],
          [0.041,0.177],[0.031,0.194],[0.047,0.412],[0.031,0.448],[0.051,0.475],
          [0.054,0.511],[0.036,0.539],[0.042,0.598]
        ], 8);
        drum('brass',x,0.187,z,0.041,0.011,8);
      }
    }
    box('walnut',cx,0.146,z,depth-0.17,0.045,0.047);
  }
  box('walnut',cx,0.146,cz,0.049,0.045,span-0.17);
  box('walnut',cx,0.662,cz,depth-0.084,0.164,span-0.09);
  box('teak',cx,top-0.035,cz,depth,0.07,span,[0,0,0],lite ? 0 : 0.011);
  const pitch = (span-0.14)/3;
  for (const i of [-1,0,1]) {
    const z = cz + i*pitch;
    box('teak',front-0.035,0.665,z,0.025,0.13,pitch-0.013);
    if (lite) {
      box('brass',front-0.006,0.661,z,0.038,0.02,0.072);
    } else {
      box('walnut',front-0.020,0.665,z,0.011,0.094,pitch-0.057);
      for (const sign of [-1,1]) {
        drum('brass',front-0.010,0.674,z+sign*0.058,0.019,0.015,8,[0,0,quarter]);
        rod('brass',[front-0.009,0.674,z+sign*0.058],[front+0.022,0.643,z+sign*0.048],0.006);
      }
      box('brass',front+0.022,0.643,z,0.013,0.013,0.103);
    }
  }

  // Usable stool in front of the apron; its anchor is shared with the cabin.
  drum('walnut',sx,0.404,cz,0.192,0.046,lite ? 8 : 16);
  if (lite) drum('leather',sx,CHART_STOOL_TOP-.017,cz,0.192,0.034,8);
  else {
    turn('leather',sx,CHART_STOOL_TOP-.043,cz,[
      [0.191,0],[0.193,0.012],[0.187,0.028],[0.176,0.035],[0.12,0.041],[0.001,0.043]
    ],18);
    add('brass',new THREE.TorusGeometry(0.191,0.003,4,18),[sx,0.421,cz],[quarter,0,0]);
  }
  const braces = [];
  for (let leg=0; leg<3; leg++) {
    const theta = 2*leg*Math.PI/3;
    const polar = (r,y) => [sx+r*Math.cos(theta),y,cz+r*Math.sin(theta)];
    rod('walnut',polar(0.174,0.004),polar(0.122,0.39),0.022,0.030,lite ? 5 : 8);
    if (!lite) {
      rod('brass',polar(0.173,0.013),polar(0.170,0.033),0.023,0.023);
      braces.push(polar(0.155,0.146));
    }
  }
  for (let i=0; i<braces.length; i++) rod('walnut',braces[i],braces[(i+1)%3],0.014);

  // Inlaid skiver, with a narrow tooled line around it.
  box('brass',cx,top+0.001,cz,depth-0.11,0.002,span-0.11);
  box('green',cx,top+0.003,cz,depth-0.12,0.002,span-0.12);
  const paperY = top+0.006, chartW = Math.min(1.16,span-0.85), chartD = depth-0.23;
  const sheet = new THREE.PlaneGeometry(1,1,lite ? 2 : 12,lite ? 1 : 5);
  const { position:p, uv } = sheet.attributes;
  for (let i=0; i<p.count; i++) {
    const u = uv.getX(i), v = uv.getY(i);
    const rise = (lite ? 0 : 0.026 * Math.pow(Math.abs(2*u-1), 12)) * (1+0.23*Math.sin(v*5));
    p.setXYZ(i, (0.5-v)*chartD, rise, (0.5-u)*chartW);
  }
  sheet.computeVertexNormals();
  add('map',sheet,[cx,paperY,cz]);

  // Box compass, ivory card and blued needle. The oil lamp position is
  // shared with the room's local lighting calculation.
  const ax = front-0.194, az = aft+0.204, tableY = top+0.004;
  const lx = back+0.155, lz = aft+0.17;
  box('walnut',ax,tableY+0.031,az,0.222,0.062,0.221);
  drum('brass',ax,tableY+0.066,az,0.098,0.018,lite?8:18);
  drum('ivory',ax,tableY+0.076,az,0.087,0.005,lite?8:18);
  box('iron',ax,tableY+0.081,az,0.012,0.004,0.157,[0,-0.53,0]);
  if (!lite) {
    for (let i=0; i<12; i++) {
      const a = i*Math.PI/6;
      box('ebony',ax+Math.sin(a)*0.075,tableY+0.079,az+Math.cos(a)*0.075,
        0.003,0.001,i%3 ? 0.012 : 0.022,[0,a,0]);
    }
    drum('brass',ax,tableY+0.085,az,0.009,0.011,8);
    turn('brass',lx,tableY,lz,[
      [0.085,0],[0.085,0.012],[0.057,0.017],[0.069,0.046],[0.061,0.064],
      [0.036,0.076],[0.036,0.092],[0.063,0.105],[0.003,0.11]
    ],12);
    turn('candle',lx,tableY,lz,[
      [0.044,0.104],[0.054,0.128],[0.051,0.166],[0.031,0.207],[0.034,0.244]
    ],12);
    turn('brass',lx,tableY,lz,[
      [0.01,0.236],[0.066,0.238],[0.065,0.248],[0.034,0.268],[0.029,0.294],[0.002,0.296]
    ],12);
    for (const s of [-1,1]) rod('brass',[lx,tableY+0.093,lz+s*0.059],[lx,tableY+0.245,lz+s*0.059],0.004);
    add('brass',new THREE.TorusGeometry(0.059,0.004,4,10,Math.PI),[lx,tableY+0.245,lz],[0,quarter,0]);
  } else {
    drum('brass',lx,tableY+0.05,lz,0.069,0.1,6);
    drum('candle',lx,tableY+0.17,lz,0.044,0.14,6);
    drum('brass',lx,tableY+0.255,lz,0.06,0.03,6);
  }

  // Two bound logbooks and a lashed chart at the forward end.
  const bx = back+0.243, bz = aft+span-0.235;
  for (let i=0; i<(lite ? 1 : 2); i++) {
    const binding = i ? 'red' : 'leather', dy = tableY+0.058*i;
    const a = i ? 0.117 : -0.055, w = i ? 0.274 : 0.288;
    const rot = [0,a,0];
    box('parchment',bx,dy+0.029,bz,w-0.018,0.043,0.21,rot);
    for (const h of [0.004,0.054]) box(binding,bx,dy+h,bz,w,0.008,0.228,rot);
    if (!lite) {
      const spineX = bx+Math.sin(a)*0.104, spineZ = bz+Math.cos(a)*0.104;
      box(binding,spineX,dy+0.029,spineZ,w,0.055,0.018,rot);
      for (const x of [-0.1,-0.078,0.078,0.1]) {
        box('brass',spineX+Math.cos(a)*x,dy+0.029,spineZ-Math.sin(a)*x,0.005,0.058,0.021,rot);
      }
    }
  }
  if (lite) return;
  const rx = front-0.161, rz = aft+span-0.224;
  for (let i=0; i<2; i++) {
    const x = rx+i*0.062, y = tableY+0.032;
    drum('parchment',x,y,rz,0.031,0.288-0.026*i,10,[quarter,0,0]);
    drum('red',x,y,rz,0.032,0.023,10,[quarter,0,0]);
    drum('leather',x,y,rz-0.145+0.013*i,0.018,0.003,8,[quarter,0,0]);
  }
  // Cut-glass inkwell with a brass collar, plus a split, tapered quill.
  const ix = back+0.355, iz = aft+0.266;
  turn('ebony', ix,tableY,iz,[
    [0.042,0],[0.048,0.011],[0.048,0.049],[0.025,0.072],
    [0.023,0.082],[0.014,0.082],[0.014,0.056],[0.001,0.055]
  ],8);
  turn('brass',ix,tableY,iz,[[0.026,0.073],[0.026,0.083],[0.015,0.083]],12);
  const spine = t => [ix-0.10*t,tableY+0.071+0.335*t,iz+0.084*t+0.089*t*t];
  const phase = [0,0.22,0.26,0.35,0.43,0.47,0.48,0.55,0.66,0.69,0.70,0.77,0.83,0.91,0.95,1];
  for (const sign of [-1,1]) {
    const positions = [], indices = [];
    for (let i=1; i<phase.length; i++) {
      const t = phase[i], p0 = spine(t), r = Math.sin((t-0.22)/0.78*Math.PI) ** 0.7;
      const slit = sign<0 ? i===5 : i===9;
      const w = (slit ? 0.07 : 1) * r * (sign<0 ? 0.026 : 0.038);
      positions.push(...p0, p0[0]-w*0.30, p0[1]+w*(1.25-sign*0.53), p0[2]+w*(sign+0.47));
      const a = 2*i-4;
      if (i>1) {
        if (sign>0) indices.push(a,a+2,a+1,a+1,a+2,a+3);
        else indices.push(a,a+1,a+2,a+1,a+3,a+2);
      }
    }
    const vane = new THREE.BufferGeometry();
    vane.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    vane.setAttribute('uv',new THREE.Float32BufferAttribute(phase.slice(1).flatMap(t => [0,t,1,t]),2));
    vane.setIndex(indices);
    vane.computeVertexNormals();
    add('ivory',vane);
  }
  for (const t of [0,0.25,0.5,0.75]) rod('parchment',spine(t),spine(t+0.25),0.003*(1-t),0.003*(0.80-t),5);

  // Brass dividers resting across a corner of the map.
  const pivot = [cx+0.16,paperY+0.007,cz-0.295];
  for (const x of [0.005,0.14]) {
    const end = [cx+x,paperY+0.007,cz-0.09];
    rod('brass',pivot,end,0.011,0.006);
    rod('iron',end,[end[0]+(end[0]-pivot[0])*0.18,paperY+0.002,end[2]+0.037],0.005,0.0008);
  }
  drum('brass',...pivot,0.019,0.015,10);
}
