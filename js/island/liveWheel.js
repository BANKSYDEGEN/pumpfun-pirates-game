// [Emerly] LIVE ROULETTE: the 3D wheel on the hall's roulette table turns on the shared round clock (js/casino/liveStore.js wheelPose):
// the rotor spins when betting closes and the ball drops into the server's number, the same for everyone in the hall. A turning pocket
// ring + a ball (2 draw calls, one 256 px canvas texture: fine on LOW). Animated in onBeforeRender, so it costs nothing off screen.
// ?livewheel=0 = none.
import * as THREE from 'three';
import { WHEEL, colorOf } from '../casino/liveRoulette.js';

export function addLiveWheel(K, parent) {
  try {
    if (typeof location !== 'undefined' && /[?&]livewheel=0(&|$)/.test(location.search)) return null;
    const f = K?.kit?.felts?.roulette, list = (K?.placements || []).filter(p => p[0] === 'roulette');
    if (!f?.wheel || !list.length) return null;
    const pl = list.reduce((a, p) => (p[2] > a[2] ? p : a));   // the main hall's table (the wing tables sit far back: building z << 0)
    const [, px, pz, yaw] = pl, R = Math.max(0.25, Math.min(0.7, f.wheel[2])) * 0.8;
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'), a = (Math.PI * 2) / 37;
    g.translate(128, 128);
    WHEEL.forEach((n, i) => { const a0 = i * a - a / 2 - Math.PI / 2; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 126, a0, a0 + a); g.closePath();
      g.fillStyle = n === 0 ? '#1f8a3b' : colorOf(n) === 'red' ? '#b3202a' : '#16161a'; g.fill(); g.strokeStyle = '#c9a14a'; g.lineWidth = 1.5; g.stroke();
      g.save(); g.rotate(i * a); g.fillStyle = '#fff'; g.font = 'bold 15px Georgia'; g.textAlign = 'center'; g.fillText(String(n), 0, -106); g.restore(); });
    g.beginPath(); g.arc(0, 0, 78, 0, 7); g.fillStyle = '#5a2a14'; g.fill(); g.strokeStyle = '#c9a14a'; g.lineWidth = 4; g.stroke();
    g.beginPath(); g.arc(0, 0, 20, 0, 7); g.fillStyle = '#ffc93c'; g.fill();
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const geo = new THREE.CircleGeometry(R, 48); geo.rotateX(-Math.PI / 2);
    const rotor = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 })); rotor.name = 'live_roulette_rotor';
    const ball = new THREE.Mesh(new THREE.SphereGeometry(R * 0.045, 10, 8), new THREE.MeshBasicMaterial({ color: 0xf6f6f6 })); ball.name = 'live_roulette_ball';
    const holder = new THREE.Group(); holder.name = 'live_roulette_wheel';
    const c = Math.cos(yaw), s = Math.sin(yaw), lx = f.wheel[0], lz = f.wheel[1] || 0;   // felt frame (x along the table, z across) -> building frame
    holder.position.set(px + lx * c + lz * s, (f.y || 0.9) + 0.03, pz - lx * s + lz * c); holder.rotation.y = yaw;
    holder.add(rotor, ball); (parent || K.lods[0]).add(holder);
    let L = null; import('../casino/liveStore.js').then(m => { L = m; }).catch(() => {});
    const v = new THREE.Vector3();
    rotor.onBeforeRender = (r, sc, cam) => {
      if (!L) return; holder.getWorldPosition(v); if (v.distanceTo(cam.position) < 22) L.seen();
      const P = L.wheelPose(); rotor.rotation.y = -P.rotor;
      if (P.ball == null) ball.visible = false; else { const rr = R * (P.ballR < 1 ? 0.7 : 0.94); ball.visible = true;
        ball.position.set(rr * Math.sin(P.ball), R * 0.05, -rr * Math.cos(P.ball)); }
    };
    return holder;
  } catch (e) { console.warn('[casino] live wheel', e); return null; }
}
