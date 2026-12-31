import * as THREE from 'three';
import { berthLabel } from './berthLabels.js';
export const cleanBerthName = (n) => { const text = String(n ?? '');
  if (/(?:0x[a-f0-9]{40}|[1-9A-HJ-NP-Za-km-z]{32,44}|https?:\/\/|ref(?:erral)?[=:/])/i.test(text)) return 'PIRATE';
  return text.replace(/[\u0000-\u001f<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 16).toUpperCase() || 'PIRATE'; };
// Match berth IDs, not object identity: restored/copied local berth records still own their sign.
export function berthOccupantRawName(b, docking, localName, peerNames) {
  if (docking.berth?.id === b.id && docking.mode !== 'sea') return localName || 'PIRATE';
  const peer = docking.takenBy(b.id);
  return peer ? peerNames.get(peer) || 'PIRATE' : '';
}
export function berthOccupantName(b, docking, localName, peerNames) {
  const raw = berthOccupantRawName(b, docking, localName, peerNames);
  return raw ? cleanBerthName(raw) : '';
}
const clean = cleanBerthName;
// The berth name board shares the live shipwright stand at the authored station.
// Normals point toward the dock centre so signs and workshop controls face dry land.
export const BERTH_SIGN = { w: 2.0, h: 1.24, t: 0.30, y: 2.18, face: 0.152 };
export function berthSignPost(b) {
  const [p,q]=b.signBollards || b.bollards || [], ax=b.ashore.x-b.x, az=b.ashore.z-b.z;
  if(!p || !q || !/^B\d+$/.test(b.id))return null;
  const dx=p[0]-q[0],dz=p[1]-q[1],dl=Math.hypot(dx,dz)||1;
  let nx=-dz/dl,nz=dx/dl;if(nx*ax+nz*az<0){nx=-nx;nz=-nz;}
  // The main Harbor authoring sets a shoreward station, off the ladder mouth.
  // Other layouts (including Crimson Wharf) retain their own existing berth datum.
  const authored=b.workshopPost;
  if(Number.isFinite(authored?.x)&&Number.isFinite(authored?.z))
    return {x:authored.x,z:authored.z,y:(b.ashore.y??0)+BERTH_SIGN.y,nx,nz};
  // Near the opposite bollard, clear of ladder, plank and outermost pier signal.
  const k=(b.remote?5:-3)/dl;
  return {x:q[0]+dx*k,z:q[1]+dz*k,y:(b.ashore.y??0)+BERTH_SIGN.y,nx,nz};
}
export function createBerthSigns({ scene, berths, low }) {
  const posts = new Map(berths.map(b => [b.id, berthSignPost(b)]));
  const occupied = new Uint8Array(berths.length); // reused, in layout order
  const S = BERTH_SIGN, signs = new Map(), geo = new THREE.PlaneGeometry(S.w - 0.08, S.h - 0.08), boardGeo = new THREE.BoxGeometry(S.t, S.h, S.w), wood = new THREE.MeshLambertMaterial({ color: 0x152933 }); let acc = 0.5; // paint labels on the first harbor tick, then only poll at 2 Hz
  const fit = (g, t, fs, w, min) => { for (; fs > min; fs -= 2) { g.font = `900 ${fs}px Georgia,'Times New Roman',serif`; if (g.measureText(t).width <= w) break; } };
  function draw(sg, id, name) {
    const c = sg.c, g = c.getContext('2d'), W = c.width, H = c.height, w = W * 0.86, lw = Math.max(4, W / 56), open = !name;
    g.fillStyle = '#182d38'; g.fillRect(0, 0, W, H); g.strokeStyle = '#d9a441'; g.lineWidth = lw; g.strokeRect(lw * 1.2, lw * 1.2, W - lw * 2.4, H - lw * 2.4);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const txt = (t, fill, fs, y, min) => { fit(g, t, fs, w, min); g.lineWidth = Math.max(3, fs / 9); g.strokeStyle = '#09171e'; g.strokeText(t, W / 2, y); g.fillStyle = fill; g.fillText(t, W / 2, y); };
    txt(id, '#ffd36b', H * 0.44, H * 0.33, H * 0.2);
    txt(open ? 'OPEN' : name, open ? '#9df0a2' : '#fff1d2', H * 0.27, H * 0.71, H * 0.1);
    sg.tex.needsUpdate = true; sg.name = name;
  }
  function make(b) {
    const P = posts.get(b.id); if (!P) return null;
    const c = document.createElement('canvas'); c.width = low ? 512 : 1024; c.height = Math.round(c.width * (S.h - 0.08) / (S.w - 0.08));   // canvas aspect = face aspect: no stretched text
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = low ? 2 : 8; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
    const mat = new THREE.MeshBasicMaterial({ map: tex, toneMapped: false });
    const m = new THREE.Group(); m.name = 'berth_sign_' + b.id; m.position.set(P.x, P.y, P.z); m.rotation.y = Math.atan2(P.nx, P.nz);
    const bd = new THREE.Mesh(boardGeo, wood); bd.rotation.y = Math.PI / 2; m.add(bd);   // the workshop supports connect the board to its counter
    for (const s of [1, -1]) { const f = new THREE.Mesh(geo, mat); f.position.z = s * S.face; if (s < 0) f.rotation.y = Math.PI; m.add(f); }   // a face just proud of each side
    scene.add(m); return { m, mat, c, tex, name: null, raw: null };
  }
  function drop(id) { const sg = signs.get(id); if (!sg) return; sg.m.removeFromParent(); sg.mat.dispose(); sg.tex.dispose(); signs.delete(id); }
  // who(b) -> captain name or '' (open berth); every jetty berth keeps its one sign
  function tick(dt, who, onOccupancy) { acc += dt; if (acc < 0.5) return; acc = 0;
    for (let i = 0; i < berths.length; i++) {
      const b = berths[i], raw = who(b) || '';
      occupied[i] = raw ? 1 : 0;
      let sg = signs.get(b.id); if (!sg) { sg = make(b); if (!sg) continue; signs.set(b.id, sg); }
      if (sg.raw === raw) continue; sg.raw = raw; const name = raw ? clean(raw) : ''; if (sg.name !== name) draw(sg, berthLabel(b), name);
    }
    onOccupancy?.(occupied);
  }
  function clear() { for (const id of [...signs.keys()]) drop(id); }
  return { tick, clear, clean, post: b => posts.get(b.id) || null };
}
