import * as THREE from 'three';
// Desktop gets 2x logical pixels; phones retain 1x even on 3x DPR screens.
// Capped textures keep the six lazy wall canvases within a modest mobile budget.
export function boardScale(low = false, compact = false) { return low ? (compact ? 1.5 : 1) : 2; }
export function boardCanvas(w, h, low = false, compact = false) {
 const cv = document.createElement('canvas'), scale = boardScale(low, compact);
 cv.width = Math.round(w * scale); cv.height = Math.round(h * scale); return cv;
}
export function boardTexture(cv, low = false) {
 const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
 tex.anisotropy = low ? 8 : 16; // [hq-sportsbook] sharper boards seen at an angle
 tex.minFilter = THREE.LinearMipmapLinearFilter; tex.magFilter = THREE.LinearFilter;
 tex.generateMipmaps = true; return tex;
}
// [hq-glare] BANKSY t3076u "Glare in pumpfun building is rough": the board screens were unlit full-bright (white text / logo borders /
// bonding-bar highlights at linear 1.0, over the PC bloom threshold 0.90 Ultra / 0.95 High), so they glowed and smeared.
// A neutral tint of 0xe6e6e6 (linear 0.79) caps pure white at ~0.79 linear: still bright and crisp, no bloom. Same on phones (slightly softer white).
export const BOARD_TINT = 0xe6e6e6;
export function boardMaterial(tex) { return new THREE.MeshBasicMaterial({ map: tex, color: BOARD_TINT, toneMapped: false }); }
