// [Raul items redo] PUMPFUN PIRATES shop boots x peg legs (pure, no three.js: tests/bootsPeg.test.mjs runs it in node).
// BANKSY (10:02 AM 2026-11-04) "boots don't work with peg leg": a boot renders ONLY on the real foot. The boots are built one closed
// shell per foot (tools/blender/boots/build_boots.py), so a triangle's side is its bind-space x sign (character left = +x = legL).
// - bootKeep: the boot's index without the peg side's triangles (the whole boot on that side goes: nothing over the peg / knee sleeve)
// - bootHides: the boot's hide rule (both legs of the body + base outfit below BOOT_CUT), skipped on a peg leg (PEG5 owns that leg)
// BOOT_CUT: 2.4 cm under each boot's top (v5 bind space, raw), so the pants end inside the shaft; always below the knee sleeve's PEG_CUT.
export const BOOT_CUT = { boots_buckle: { male: 0.1702, female: 0.1796 }, boots_cavalier: { male: 0.1662, female: 0.1756 }, boots_gold: { male: 0.1682, female: 0.1776 },
  // [V6 store] Clothing Store shoes (V6 bind space, built by tools/v6/shoes/build_shoes.py: 2.4 cm under each top; low shoe / sandal: under the collar / the footbed)
  boots_classic: { male: 0.1702, female: 0.1796 }, boots_sea: { male: 0.1742, female: 0.1836 }, shoes_buckle: { male: 0.092, female: 0.092 }, sandals: { male: 0.010, female: 0.010 } };
export const BOOT5 = (id) => [{ boot5: 1, y: BOOT_CUT[id].male, male: 1 }, { boot5: 1, y: BOOT_CUT[id].female, female: 1 }];
export const bootSide = (x) => (x > 0 ? 'L' : 'R');
export function bootKeep(P, I, L, R, sides=null) {   // P: { getX(i) } (three BufferAttribute or a shim), I: triangle index array
  const out = [];
  if(sides){
    for(let i=0;i<I.length;i+=3){
      if(sides[I[i]] ? L : R)continue;
      out.push(I[i],I[i+1],I[i+2]);
    }
    return out;
  }
  for (let i = 0; i < I.length; i += 3) { const s = bootSide(P.getX(I[i]) + P.getX(I[i + 1]) + P.getX(I[i + 2])); if ((L && s === 'L') || (R && s === 'R')) continue; out.push(I[i], I[i + 1], I[i + 2]); }
  return out;
}
export function bootHides(r, rX, rY, female, legL, legR) {
  if ((r.female && !female) || (r.male && female)) return false;
  if (rX > 0 ? legL : legR) return false;
  return Math.abs(rX) > 0.002 && Math.abs(rX) < 0.3 && rY < r.y;
}

// Closed V7 male footwear has a shared sole 3.4 cm below its bind-space ground.
// Reduce only the exaggerated sole depth, tapering to zero before the ankle so
// the footbed, pant hems and existing boot/peg cut heights remain aligned.
export function fitV7MaleSole(P) {
  const stop = 0.033, floor = -0.014;
  let bottom = Infinity;
  for (let i = 0; i < P.count; i++) bottom = Math.min(bottom, P.getY(i));
  if (!Number.isFinite(bottom) || bottom >= floor) return false;
  const rise = Math.min(0.022, floor - bottom);
  for (let i = 0; i < P.count; i++) {
    const y = P.getY(i);
    if (y < stop) P.setY(i, y + rise * ((stop - y) / (stop - bottom)) ** 2);
  }
  return true;
}

// The authored High Cavalier boot has two flared cuffs that extend past
// the centreline. A vertex's x sign is not its leg: some female cuff
// vertices follow the opposite shin completely. Recover the owner from
// each welded triangle island (without moving or rebuilding the boot).
// The same ownership is used when a peg removes an entire boot.
const CAVALIER_BINDINGS=new WeakMap();
export function fitCavalierBootBinding(geo,names,source=null) {
  const {position:P,_gearpart:part,skinIndex:J,skinWeight:W}=geo.attributes;
  const I=geo.index?.array, n=P?.count;
  if(n!==4676 || I?.length!==24141 || !part || J?.count!==n || W?.count!==n) return null;
  const px=P.array, tags=part.array, ji=J.array, w=W.array;
  if(P.itemSize!==3 || part.itemSize!==1 || J.itemSize!==4 || W.itemSize!==4 ||
    P.normalized || part.normalized || J.normalized || px?.length!==3*n || tags?.length!==n || ji?.length!==4*n || w?.length!==4*n)return null;
  const bone=names.map(v=>v.replace(/[^a-z]/gi,'').toLowerCase());
  const key=bone.join('/');
  const leg=['shinr','thighr','shinl','thighl'].map(v=>bone.indexOf(v));
  if(leg.some(i=>i<0) || new Set(leg).size!==4)return null;
  // buildV5 supplies its immutable, remapped source geometry, not another
  // wearer's mutable copy. Reuse one CPU result per source and bone order.
  // The emitted attribute is always independent; sharing sides is read-only.
  const hit=source&&CAVALIER_BINDINGS.get(source);
  if(hit?.key===key){
    const corrected=J.clone();corrected.array.set(hit.indices);
    geo.setAttribute('skinIndex',corrected);return hit.sides;
  }
  const parent=new Int32Array(n);for(let i=0;i<n;i++)parent[i]=i;
  const root=i=>{while(i!==parent[i]){parent[i]=parent[parent[i]];i=parent[i];}return i;};
  for(let i=0;i<I.length;i+=3){
    if(I[i]>=n||I[i+1]>=n||I[i+2]>=n)return null;
    const a=root(I[i]);parent[root(I[i+1])]=a;parent[root(I[i+2])]=a;
  }
  const sum=new Float64Array(n), counts=new Uint16Array(n), kinds=new Int8Array(n).fill(-1);
  for(let i=0;i<n;i++){
    const r=root(i), x=px[i*3], k=tags[i];
    if(!Number.isFinite(x)||(k!==0&&k!==1&&k!==2&&k!==3&&k!==6)||(kinds[r]!==-1&&kinds[r]!==k))return null;
    counts[r]++;sum[r]+=x;kinds[r]=k;
  }
  const ownership=new Uint8Array(n), pairs=[0,0,0,0];
  for(let i=0;i<n;i++)if(counts[i]){
    if(Math.abs(sum[i]/counts[i])<.035)return null;
    ownership[i]=Number(sum[i]>0);
    if(kinds[i]===0||kinds[i]===3){
      if(counts[i]!== (kinds[i]===0?1152:384))return null;
      pairs[(kinds[i]===0?0:2)+ownership[i]]++;
    }
  }
  if(pairs.some(v=>v!==1))return null;
  const sides=new Uint8Array(n), corrected=J.clone();
  for(let i=0;i<n;i++){
    const s=sides[i]=ownership[root(i)], own=s*2, other=(1-s)*2;
    for(let k=i*4;k<i*4+4;k++){
      if(w[k]<=0)continue;
      const b=ji[k];
      if(b===leg[other])corrected.array[k]=leg[own];
      else if(b===leg[other+1])corrected.array[k]=leg[own+1];
    }
  }
  // v5Geometry caches buffers; replace only the wearer's cloned index.
  if(source)CAVALIER_BINDINGS.set(source,{key,indices:corrected.array.slice(),sides});
  geo.setAttribute('skinIndex',corrected);
  return sides;
}
