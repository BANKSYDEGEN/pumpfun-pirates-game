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
