import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'; import { prune } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer'; import fs from 'fs';
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const [src, dst, TH = '0.15'] = process.argv.slice(2); const d = await io.read(src);
for (const m of d.getRoot().listMeshes()) for (const p of m.listPrimitives()) {
  const C = p.getAttribute('COLOR_0'), P = p.getAttribute('POSITION'), N = p.getAttribute('NORMAL'), I = p.getIndices(); if (!C || !I) continue; const n = P.getCount();
  const V = [], dark = []; for (let i = 0; i < n; i++) { const c = C.getElement(i, []); dark.push(c[0] + c[1] + c[2] < +TH); V.push(P.getElement(i, [])); }
  const lights = [...Array(n).keys()].filter((i) => !dark[i]); if (!lights.length || dark.filter(Boolean).length > n * 0.7) continue;
  const near = new Array(n).fill(-1); for (let i = 0; i < n; i++) { if (!dark[i]) continue; let b = 1e9, bl = -1; for (const l of lights) { const a = V[i], c = V[l]; const dd = (a[0] - c[0]) ** 2 + (a[1] - c[1]) ** 2 + (a[2] - c[2]) ** 2; if (dd < b) { b = dd; bl = l; } } near[i] = bl; }
  const key=(a)=>Math.round(a[0]*1e4)+','+Math.round(a[1]*1e4)+','+Math.round(a[2]*1e4);const ec=new Map();const TT=I.getCount()/3;
  for(let t=0;t<TT;t++){const i=[0,1,2].map((j)=>I.getScalar(t*3+j));if(i.some((x)=>dark[x]))continue;for(let j=0;j<3;j++){const a=key(V[i[j]]),b=key(V[i[(j+1)%3]]);const k=a<b?a+'|'+b:b+'|'+a;ec.set(k,(ec.get(k)||0)+1)}}
  const bv=[];const seen=new Set();for(const [k,c] of ec){if(c!==1)continue;for(const q of k.split('|')){if(seen.has(q))continue;seen.add(q);bv.push(q.split(',').map(Number).map((x)=>x/1e4))}}
  const RB=+(process.env.RB||'0.03');const nearB=new Map();const isNearB=(x)=>{if(nearB.has(x))return nearB.get(x);const a=V[x];let r=false;for(const b of bv){if((a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2<RB*RB){r=true;break}}nearB.set(x,r);return r};
  const YC=+(process.env.YCUT||'0');let ymax=-1e9;for(const v of V)ymax=Math.max(ymax,v[1]);
  const keep = []; let drop = 0, tot = 0; const T = I.getCount() / 3;
  for (let t = 0; t < T; t++) { const i = [0, 1, 2].map((j) => I.getScalar(t * 3 + j)); let ok = true;
    if (i.every((x) => dark[x])) { tot++; if (YC && (V[i[0]][1] + V[i[1]][1] + V[i[2]][1]) / 3 < ymax - YC) { drop++; continue; } const a = V[i[0]], b = V[i[1]], c = V[i[2]]; const u = b.map((x, k) => x - a[k]), v = c.map((x, k) => x - a[k]); const g = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const sn = [0, 0, 0]; for (const x of i) { const mm = N.getElement(near[x], []); for (let k = 0; k < 3; k++) sn[k] += mm[k]; } if (g[0] * sn[0] + g[1] * sn[1] + g[2] * sn[2] > 0 || (!(YC && (V[i[0]][1] + V[i[1]][1] + V[i[2]][1]) / 3 >= ymax - YC) && !i.some((x) => isNearB(near[x])))) { ok = false; drop++; } }
    if (ok) keep.push(...i); }
  I.setArray(new Uint32Array(keep)); console.log(src.split('/').pop(), 'hull', tot, 'dropped', drop);
}
await d.transform(prune()); d.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(dst, d); console.log(dst, fs.statSync(src).size, '->', fs.statSync(dst).size);
