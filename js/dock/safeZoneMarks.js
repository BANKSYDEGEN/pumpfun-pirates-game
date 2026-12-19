// Navy sanctuary beacons; ordinary warm street lamps are separate world props.
// Four opaque instanced batches; beacon glass is self-lit without casting lights.
// Posts are authored in FOOT coords and placed in the scene's HARBOR frame (layout.footToHarbor); posts over water are skipped.
// [v371] BANKSY t1971u/t1972u: lanterns RE-SEAT on the ground whenever Build Mode changes it (TERRAIN.rev), and never stand on a
// walkway (trails, town street, battle-area paths, painted PATH): a post that lands on one slides up to 9 m to the nearest clear,
// dry, level spot, or is dropped.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { dockBoundarySamples } from './safe.js';
import { SAFEZONES_ON, SAFE_POLY, wardPosts } from '../island/safeZones.js';
import { TERRAIN, onWalkway } from '../island/foot.js';

export function buildSafeZoneMarks(scene, world, layout) {
  if (!SAFEZONES_ON || !scene || !layout) return { clear() {}, root: null, posts: [] };
  const toH = layout.footToHarbor, H = layout.FM?.H;
  const SRC = wardPosts(14), MAX = SRC.length;
  const root = new THREE.Group(); root.name = 'isle_safe_marks';
  const mk = (geo, mat) => { const m = new THREE.InstancedMesh(geo, mat, Math.max(1, MAX)); m.count = 0; m.frustumCulled = false; root.add(m); return m; };
  const navy = new THREE.MeshStandardMaterial({ color: 0x28405c, roughness: 0.78 });
  const post = mk(new THREE.CylinderGeometry(0.085, 0.14, 2.06, 6), navy);
  const lamp = mk(new THREE.CylinderGeometry(0.19, 0.12, 0.31, 6),
    new THREE.MeshBasicMaterial({ color: 0xacf2ff }));
  // A four-sided marker, not a billboard: the ivory shield still reads when
  // approached along the border rather than across it.
  const board = mk(new THREE.BoxGeometry(0.57, 0.64, 0.57), navy);
  const shield = new THREE.Shape();
  shield.moveTo(-0.19, 0.225); shield.lineTo(0.19, 0.225); shield.lineTo(0.155, -0.068);
  shield.lineTo(0, -0.22); shield.lineTo(-0.155, -0.068); shield.closePath();
  const face = new THREE.ShapeGeometry(shield).translate(0, 0, 0.288).toNonIndexed();
  const verts = [];
  for (let i = 0; i < 4; i++) {
    const v = face.clone().rotateY(i * Math.PI / 2);
    verts.push(...v.getAttribute('position').array); v.dispose();
  }
  face.dispose();
  const motifs = new THREE.BufferGeometry();
  motifs.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  const emblem = mk(motifs, new THREE.MeshBasicMaterial({ color: 0xf4f6e6 }));
  const batches = [post, lamp, board, emblem];
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Qb = new THREE.Quaternion(),
    S1 = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
  // Orient signs across the boundary at their original perimeter sample; a
  // sign can move to clear a walkway/steep bank without changing the actual line.
  const bearings = SRC.map(([x, z]) => {
    let d = Infinity, yaw = 0;
    for (let i = 0; i < SAFE_POLY.length; i++) {
      const [ax, az] = SAFE_POLY[i], [bx, bz] = SAFE_POLY[(i + 1) % SAFE_POLY.length];
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
      if (!l2) continue;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
      const ex = x - ax - t * dx, ez = z - az - t * dz, d2 = ex * ex + ez * ez;
      if (d2 >= d) continue;
      d = d2;
      const [ha, hz] = toH(ax, az), [hb, hw] = toH(bx, bz);
      yaw = Math.atan2(hz - hw, hb - ha);
    }
    return yaw;
  });
  const gy = (fx, fz) => { const [x, z] = toH(fx, fz); const y = world?.ground?.(x, z); return Number.isFinite(y) ? y : null; };
  const dry = (fx, fz) => !(H && H(fx, fz) < 1.2);
  const ok = (fx, fz) => { if (!dry(fx, fz) || onWalkway(fx, fz)) return false; const y = gy(fx, fz); if (y == null) return false;
    const s = Math.max(Math.abs((gy(fx + 0.9, fz) ?? y) - (gy(fx - 0.9, fz) ?? y)), Math.abs((gy(fx, fz + 0.9) ?? y) - (gy(fx, fz - 0.9) ?? y))) / 1.8; return s < 0.6; }; // no posts on steep banks
  const posts = [];
  function place() {
    posts.length = 0; const used = [], yaws = [];
    for (let j = 0; j < SRC.length; j++) {
      const [fx0, fz0] = SRC[j];
      let best = ok(fx0, fz0) ? [fx0, fz0] : null;
      for (let r = 2; !best && r <= 9; r += 1.5) for (let k = 0; k < 12 && !best; k++) { const a = k / 12 * Math.PI * 2, fx = fx0 + Math.cos(a) * r, fz = fz0 + Math.sin(a) * r; if (ok(fx, fz)) best = [fx, fz]; }
      if (!best || used.some(([ux, uz]) => Math.hypot(ux - best[0], uz - best[1]) < 6)) continue; used.push(best);
      const [x, z] = toH(best[0], best[1]), y = gy(best[0], best[1]);
      posts.push([x, y, z]); yaws.push(bearings[j]);
    }
    for (const m of batches) m.count = posts.length;
    posts.forEach(([x, y, z], i) => {
      post.setMatrixAt(i, M.compose(P.set(x, y + 0.98, z), Q, S1));
      lamp.setMatrixAt(i, M.compose(P.set(x, y + 1.88, z), Q, S1));
      Qb.setFromAxisAngle(UP, yaws[i]);
      board.setMatrixAt(i, M.compose(P.set(x, y + 1.38, z), Qb, S1));
      emblem.setMatrixAt(i, M.compose(P.set(x, y + 1.38, z), Qb, S1));
    });
    for (const m of batches) m.instanceMatrix.needsUpdate = true;
  }
  place();
  let rev = TERRAIN.rev, due = 0;
  const iv = setInterval(() => { if (TERRAIN.rev !== rev) { rev = TERRAIN.rev; due = performance.now() + 700; } else if (due && performance.now() > due) { due = 0; try { place(); } catch (e) { console.warn('[safe-marks]', e); } } }, 400);
  const host = world?.root || scene; host.add(root); // hidden with the island when the harbor is off
  return {
    root, posts, place,
    clear() {
      clearInterval(iv);
      try { host.remove(root); } catch {}
      root.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
    },
  };
}


// Blue/ivory floats mark the ship safe-water boundary, separate from the
// land sanctuary posts. Cosmetic only: never fed to docking/physics.
export function buildDockBoundaryBuoys(world, layout) {
  const shape=layout?.safe, samples=dockBoundarySamples(shape,()=>true);
  if(!world?.root || !samples.length)return { root:null, points:[], tick(){} };
  const parts=[];
  const part=(g,y,color)=>{
    const p=g.index?g.toNonIndexed():g.clone();g.dispose();p.translate(0,y,0);
    const n=p.attributes.normal,c=new Float32Array(n.count*3),t=new THREE.Color(color);
    for(let i=0;i<n.count;i++){
      const l=.74+.26*Math.max(0,n.getX(i)*.38+n.getY(i)*.82+n.getZ(i)*.39);
      c[i*3]=t.r*l;c[i*3+1]=t.g*l;c[i*3+2]=t.b*l;
    }
    p.setAttribute('color',new THREE.BufferAttribute(c,3));parts.push(p);
  };
  const drum=(a,b,h,y,c)=>part(new THREE.CylinderGeometry(a,b,h,8),y,c);
  drum(.91,.62,.71,.06,0x285c85);
  drum(.82,.91,.23,.53,0xe9eee1);
  drum(.44,.82,.31,.80,0x366f99);
  drum(.11,.14,.94,1.31,0x365d83);
  drum(.28,.32,.21,1.86,0x90ddf2);
  drum(.07,.31,.19,2.06,0xf5efd4);
  const g=mergeGeometries(parts);parts.forEach(p=>p.dispose());
  const material=new THREE.MeshBasicMaterial({vertexColors:true});
  const root=new THREE.InstancedMesh(g,material,samples.length);root.name='dock_safe_water_buoys';
  const M=new THREE.Matrix4(),points=[];let last=-Infinity,rev=TERRAIN.rev;
  const ocean=(x,z)=>world.ground(x,z)<-.62 && Number.isFinite(world.water(x,z)) && layout.FM?.WATER_KIND?.k==='sea';
  function place(){
    points.length=0;
    for(const [x,z] of samples){
      if(ocean(x,z)&&ocean(x-.9,z)&&ocean(x+.9,z)&&ocean(x,z-.9)&&ocean(x,z+.9))points.push([x,z]);
    }
    root.count=points.length;
    root.visible=root.count>0;
  }
  function tick(t,camera) {
    const rebuild=rev!==TERRAIN.rev;
    if(rebuild){rev=TERRAIN.rev;place();}
    if(!rebuild && t>=last && t-last<.085)return;
    last=t;
    for(let i=0;i<points.length;i++){
      const [x,z]=points[i], near=!camera||Math.hypot(camera.x-x,camera.z-z)<320;
      const y=near?world.water(x,z):0;
      root.setMatrixAt(i,M.makeTranslation(x,Number.isFinite(y)?y:0,z));
    }
    root.instanceMatrix.needsUpdate=true;
    if(rebuild)root.computeBoundingSphere();
  }
  place();tick(0);root.computeBoundingSphere();world.root.add(root);
  return {root,points,tick};
}
