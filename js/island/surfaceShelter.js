// Static, Harbor-space below-roof intervals for the surface weather shader.
// One nearest RGBA8 lookup; no changes to the exact rain/snow particle volumes.
import {
  ClampToEdgeWrapping, DataTexture, NearestFilter, NoColorSpace, RGBAFormat,
  UnsignedByteType, Vector4,
} from 'three';

const LOWEST = -32, SPAN = 128, MAX_Y = LOWEST + SPAN;
const TEXEL_METRES = 0.58, MAX_AXIS = 448, MAX_TEXELS = 114688;
const quantize = y => Math.max(0, Math.min(65535, Math.round((y - LOWEST) * 65535 / SPAN)));
const packed = (b, i) => b[i] * 256 + b[i + 1];
const put = (b, i, q) => { b[i] = q >> 8; b[i + 1] = q & 255; };

function texture(bytes, width, height) {
  const t = new DataTexture(bytes, width, height, RGBAFormat, UnsignedByteType);
  t.name = 'harbor_surface_shelter';
  t.magFilter = t.minFilter = NearestFilter;
  t.wrapS = t.wrapT = ClampToEdgeWrapping;
  t.colorSpace = NoColorSpace;
  t.generateMipmaps = false;
  t.flipY = false; // row 0 is min Harbor z, just as the address window on the shader
  t.needsUpdate = true;
  return t;
}

function normalizeRooms(values) {
  const rooms = [];
  for (const r of values || []) {
    if (!r || ![r.x, r.z, r.ux, r.uz, r.hw, r.hd, r.y0, r.ceil].every(Number.isFinite)) continue;
    if (r.hw <= 0 || r.hd <= 0 || r.ceil <= r.y0 || r.ceil <= LOWEST || r.y0 >= MAX_Y) continue;
    const n = Math.hypot(r.ux, r.uz);
    if (n < 1e-8) continue;
    rooms.push([r.x, r.z, r.ux / n, r.uz / n, r.hw, r.hd, quantize(r.y0), quantize(r.ceil)]);
  }
  // One texel carries one vertical interval. Join overlapping volumes; for
  // disjoint floors protect the lower one rather than suppressing weather in
  // the open space or on the intervening roof between the two.
  rooms.sort((a, b) => a[6] - b[6] || a[7] - b[7] || a[0] - b[0] || a[1] - b[1]);
  return rooms;
}

export function createSurfaceShelter() {
  const uniforms = {
    uSurfaceShelter: { value: texture(new Uint8Array(4), 1, 1) },
    uSurfaceShelterBounds: { value: new Vector4(0, 0, 0, 0) },
  };
  let previous = '[]', disposed = false;
  function update(values) {
    if (disposed) return false;
    const rooms = normalizeRooms(values);
    const signature = JSON.stringify(rooms);
    if (signature === previous) return false;
    previous = signature;
    const old = uniforms.uSurfaceShelter.value;
    const bounds = uniforms.uSurfaceShelterBounds.value;
    if (!rooms.length) {
      uniforms.uSurfaceShelter.value = texture(new Uint8Array(4), 1, 1);
      bounds.set(0, 0, 0, 0);
      old.dispose();
      return true;
    }
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z, ux, uz, w, d] of rooms) {
      const dx = Math.abs(ux) * w + Math.abs(uz) * d, dz = Math.abs(uz) * w + Math.abs(ux) * d;
      x0 = Math.min(x0, x - dx); x1 = Math.max(x1, x + dx);
      z0 = Math.min(z0, z - dz); z1 = Math.max(z1, z + dz);
    }
    x0 -= TEXEL_METRES; z0 -= TEXEL_METRES; x1 += TEXEL_METRES; z1 += TEXEL_METRES;
    const spanX = x1 - x0, spanZ = z1 - z0;
    let width = Math.max(1, Math.min(MAX_AXIS, Math.ceil(spanX / TEXEL_METRES)));
    let height = Math.max(1, Math.min(MAX_AXIS, Math.ceil(spanZ / TEXEL_METRES)));
    if (width * height > MAX_TEXELS) {
      const scale = Math.sqrt(MAX_TEXELS / (width * height));
      width = Math.max(1, Math.floor(width * scale)); height = Math.max(1, Math.floor(height * scale));
    }
    const dx = spanX / width, dz = spanZ / height;
    const bytes = new Uint8Array(width * height * 4);
    for (const [x, z, ux, uz, w, d, floor, top] of rooms) {
      if (top <= floor) continue;
      const a = Math.abs(ux), b = Math.abs(uz);
      // Every point in a shaded texel must be roofed. Thin boundary texels
      // stay exposed, so exterior walls and the street don't inherit shelter.
      const edgeU = w - (a * dx + b * dz) * 0.5, edgeV = d - (b * dx + a * dz) * 0.5;
      if (edgeU <= 0 || edgeV <= 0) continue;
      const reachX = a * w + b * d, reachZ = b * w + a * d;
      const imin = Math.max(0, Math.floor((x - reachX - x0) / dx));
      const imax = Math.min(width - 1, Math.floor((x + reachX - x0) / dx));
      const jmin = Math.max(0, Math.floor((z - reachZ - z0) / dz));
      const jmax = Math.min(height - 1, Math.floor((z + reachZ - z0) / dz));
      for (let j = jmin; j <= jmax; j++) for (let i = imin; i <= imax; i++) {
        const u = x0 + (i + 0.5) * dx - x, v = z0 + (j + 0.5) * dz - z;
        if (Math.abs(u * ux + v * uz) >= edgeU || Math.abs(-u * uz + v * ux) >= edgeV) continue;
        const k = (j * width + i) * 4, oldTop = packed(bytes, k + 2);
        if (!oldTop) { put(bytes, k, floor); put(bytes, k + 2, top); }
        else if (floor <= oldTop && top > oldTop) put(bytes, k + 2, top);
      }
    }
    uniforms.uSurfaceShelter.value = texture(bytes, width, height);
    bounds.set(x0, z0, 1 / spanX, 1 / spanZ);
    old.dispose();
    return true;
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    uniforms.uSurfaceShelter.value.dispose();
    uniforms.uSurfaceShelterBounds.value.set(0, 0, 0, 0);
  }
  return { uniforms, update, dispose };
}
