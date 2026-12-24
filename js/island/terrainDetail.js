// ---------- tileable procedural layers ----------
function hash(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 2147483647) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function vnoise(x, y, P, s) { // periodic value noise, period P cells
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const m = (a) => ((a % P) + P) % P;
  const a = hash(m(xi), m(yi), s), b = hash(m(xi + 1), m(yi), s), c = hash(m(xi), m(yi + 1), s), d = hash(m(xi + 1), m(yi + 1), s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, P, s, o = 4) { let t = 0, a = 0.5, f = 1; for (let i = 0; i < o; i++) { t += a * vnoise(x * f, y * f, P * f, s + i * 17); a *= 0.5; f *= 2; } return t / 0.9375; }
function vor(u, v, P, s) { const x = u * P, y = v * P, ci = Math.floor(x), cj = Math.floor(y); let f1 = 9, f2 = 9, id = 0; // periodic voronoi
  for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const i = ci + di, j = cj + dj, mi = ((i % P) + P) % P, mj = ((j % P) + P) % P, px = i + 0.15 + 0.7 * hash(mi, mj, s), py = j + 0.15 + 0.7 * hash(mj, mi, s + 1), d = Math.hypot(x - px, y - py);
    if (d < f1) { f2 = f1; f1 = d; id = hash(mi, mj, s + 2); } else if (d < f2) f2 = d; }
  return { f1, f2, id }; }
// Bilinearly interpolated, tileable terrain noise. Power-of-two periods
// avoid the positive-modulo loops of the generic prop atlas baker.
function groundNoise(x,y,period,seed) {
  const i=Math.floor(x),j=Math.floor(y),m=period-1;
  const tx=x-i,ty=y-j,u=tx*tx*(3-2*tx),v=ty*ty*(3-2*ty);
  const a=hash(i&m,j&m,seed),b=hash((i+1)&m,j&m,seed);
  const c=hash(i&m,(j+1)&m,seed),d=hash((i+1)&m,(j+1)&m,seed);
  return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v;
}
const sat = (v) => Math.max(0, Math.min(1, v)), smooth = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const LAYERS = [
  (u,v) => {
    // Wind leaves intermittent shallow ripples and small shell/silt flecks.
    // Underlying tonal patches are wider than the ripple lanes, no squares.
    const patch=.72*groundNoise(u*4,v*4,4,1)+.28*groundNoise(u*16,v*16,16,2);
    const drift=.71*groundNoise((u+v)*8,v*8,8,3)+.29*groundNoise(u*16,v*16,16,4);
    const crest=.5+.5*Math.sin((v*8+u*2+drift*1.52)*Math.PI*2);
    const e=smooth(.43,.70,patch), g=hash((u*509)|0,(v*503)|0,3);
    const lip=smooth(.48,.91,crest), shell=smooth(.94,.998,g);
    return [.44+.18*patch+e*(.29*lip-.08)+.21*(g-.5)+.034*shell,
            .40+.15*patch+.19*lip*e+.085*(g-.5)];
  }, // sand
  (u,v) => {
    // Soft, irregular thatch with two crossing directions of blade flecks.
    // No cell borders: clumps and blades are continuous and tile seamlessly.
    const wind=groundNoise(u*8,v*8,8,4)-.5;
    const tuft=smooth(.22,.78,groundNoise((u+v)*8+wind,.8*wind+(v-u)*8,8,5));
    const a=groundNoise((u+v)*64+wind*1.5,v*16,16,6);
    const b=groundNoise((u-v)*96,(u+v)*32+wind,32,54);
    const fleck=smooth(.53,.87,a*.56+b*.44), shade=.42+.19*tuft+.24*fleck;
    return [shade,.42+.17*tuft+.16*fleck];
  }, // grass / thatch
  (u, v) => { const w = fbm(u * 2, v * 8, 2, 7, 3); const gr = 0.5 + 0.5 * Math.sin((v * 22 + w * 3.0) * Math.PI * 2); const k = smooth(0.08, 0.0, Math.hypot(((u * 3) % 1) - 0.5, (((v * 2) + 0.3) % 1) - 0.5) - 0.05);
    return [0.5 + 0.3 * gr - 0.35 * k + 0.12 * (vnoise(u * 128, v * 4, 128, 8) - 0.5), 0.45 + 0.35 * gr - 0.4 * k]; },                          // wood grain + knots
  (u,v) => {
    // Natural rock has uneven patches of weathered minerals, not dark
    // contour lines around every hump (which tiled into connected loops).
    const body=.72*groundNoise(u*8,v*8,8,9)+.28*groundNoise((u-v)*16,(u+v)*16,16,11);
    const oxide=groundNoise((u+v)*16,(v-u)*16,16,10);
    const chips=groundNoise((u-v)*32,(u+v)*32,32,55);
    return [.35+.24*body+.15*oxide+.18*(chips-.5),
            .39+.26*body+.11*oxide+.116*(chips-.5)];
  }, // natural rock
  (u, v) => { const rows = 8, y = v * rows, row = Math.floor(y), x = u * rows * 0.75 + (row % 2) * 0.5, fx = x - Math.floor(x), fy = y - row;
    const sh = Math.sqrt(sat(1 - Math.pow(Math.abs(fx - 0.5) * 2, 2))) * smooth(0, 0.25, fy) * (1 - fy * 0.4);
    return [0.4 + 0.5 * sh + 0.1 * vnoise(u * 32, v * 32, 32, 11), 0.15 + 0.8 * sh]; },                                                            // scalloped roof tiles
  (u, v) => { const ring = Math.pow(0.5 + 0.5 * Math.sin(v * 12 * Math.PI * 2 + fbm(u * 4, v * 4, 4, 12) * 1.5), 3); const fib = vnoise(u * 48, v * 6, 48, 13);
    return [0.45 + 0.25 * fib - 0.3 * ring, 0.5 + 0.3 * fib - 0.45 * ring]; },                                                                     // palm bark rings
  (u, v) => { const vein = smooth(0.06, 0.0, Math.abs(((u * 6 + v * 3) % 1) - 0.5) - 0.42); const c = fbm(u * 4, v * 4, 4, 14);
    return [0.55 + 0.3 * c + 0.25 * vein, 0.4 + 0.3 * vein + 0.2 * c]; },                                                                          // leaf veins
  (u, v) => { const f = fbm(u * 3, v * 3, 3, 15, 5); const cr = smooth(0.025, 0.0, Math.abs(fbm(u * 2, v * 2, 2, 16) - 0.5));
    return [0.62 + 0.3 * f - 0.3 * cr, 0.5 + 0.3 * f - 0.4 * cr]; },                                                                              // plaster
  // [foot] on-foot island layers
  (u, v) => { const f = fbm(u * 4, v * 4, 4, 21); const c = vor(u, v, 10, 22), peb = smooth(0.32, 0.18, c.f1) * (c.id > 0.55 ? 1 : 0);
    return [0.45 + 0.35 * f + 0.3 * peb, 0.3 + 0.3 * f + 0.45 * peb]; },                                                                          // 8 dirt trail + pebbles
  (u,v) => {
    // Exposed slope and gorge layers: erosion / mineral streaks dissolve
    // into each other instead of horizontal mortar and rectangular blocks.
    const warp=groundNoise(u*4,v*4,4,31);
    const body=.69*warp+.31*groundNoise(u*8,v*8,8,23);
    const bedding=groundNoise((u+v)*16+warp*1.9,(v-u)*16+body*1.3,16,24);
    const sediment=groundNoise((u+v)*32,(v-u)*32,32,32);
    return [.33+.25*body+.22*bedding+.20*(sediment-.5),
            .34+.27*body+.20*bedding+.13*(sediment-.5)];
  }, // fractured natural cliff, not masonry
  (u,v) => {
    // Uneven stone setts with eroded joints instead of black outlines.
    const grit=vnoise(u*72,v*72,72,53);
    const c=vor(u+(grit-.5)*.025,v+(grit-.5)*.016,6,25);
    const edge=smooth(.022,.105,c.f2-c.f1), face=smooth(.79,.08,c.f1);
    return [.29+edge*(.17+.23*c.id+.13*face)+.19*(grit-.5),.18+edge*(.32+.27*face)+.15*grit];
  }, // cobbles
  (u, v) => { const rows = 6, y = v * rows, row = Math.floor(y), x = u * 3 + (row % 2) * 0.5, fx = x - Math.floor(x), fy = y - row, e = Math.min(fx, 1 - fx, fy * 0.5, (1 - fy) * 0.5), m = smooth(0.015, 0.05, e);
    const t = hash(Math.floor(x) % 3, row % rows, 26); return [(0.5 + 0.3 * t + 0.15 * fbm(u * 6, v * 6, 6, 27)) * (0.45 + 0.55 * m), m * (0.6 + 0.3 * fbm(u * 8, v * 8, 8, 28))]; }, // 11 dressed stone blocks
  (u, v) => { const wv = ((Math.floor(u * 64) + Math.floor(v * 64)) % 2) * 0.12, tw = 0.5 + 0.5 * Math.sin((u + v * 0.6) * 24 * Math.PI * 2);
    return [0.6 + wv + 0.15 * tw + 0.1 * fbm(u * 4, v * 4, 4, 29), 0.4 + 0.4 * tw]; },                                                           // 12 rope / cloth weave
];

export const detailDepth = LAYERS.length;
export function bakeDetail(S) {
  const N = LAYERS.length, data = new Uint8Array(S * S * N * 2);
  for (let l = 0; l < N; l++) { const f = LAYERS[l], off = l * S * S * 2;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const [a, h] = f(x / S, y / S), i = off + (y * S + x) * 2; data[i] = 255 * sat(a); data[i + 1] = 255 * sat(h); } }
  return data;
}

// Share one in-flight bake between admission and buildWorld. A module
// worker does pure pixel math only. No renderer, account or island state.
const jobs = new Map(), consumed = new Set();
export function prepareDetail(size) {
  if (consumed.has(size)) return;
  if (jobs.has(size)) return jobs.get(size).promise;
  if (typeof Worker === 'undefined' || ![256,512].includes(size)) return;
  const job={worker:null,timer:null,data:null,done:false,promise:null};
  let resolve;
  job.promise=new Promise(r=>resolve=r);
  jobs.set(size,job);
  function cancel(){
    clearTimeout(job.timer);
    if(job.worker){job.worker.terminate();job.worker=null;}
    job.data=null;
    jobs.delete(size);
    if(!job.done){job.done=true;resolve();}
  }
  function finish(data){
    if(job.done)return;
    clearTimeout(job.timer);
    job.worker?.terminate();job.worker=null;
    job.done=true;
    if(data instanceof Uint8Array && data.length===size*size*detailDepth*2 && !consumed.has(size)){
      job.data=data;
      // Abandoned admissions do not retain speculative buffers forever.
      job.timer=setTimeout(cancel,20000);
    } else jobs.delete(size);
    resolve();
  }
  job.cancel=cancel;
  job.demand=()=>{
    if(job.done||job.demanded)return;
    job.demanded=true;
    clearTimeout(job.timer);
    job.timer=setTimeout(()=>finish(),1500);
  };
  try{
    const worker=job.worker=new Worker(new URL('./terrainDetailWorker.js',import.meta.url),{type:'module'});
    worker.onmessage=e=>finish(e.data);
    worker.onerror=e=>{e.preventDefault?.();finish();};
    worker.onmessageerror=()=>finish();
    job.timer=setTimeout(()=>finish(),20000);
    worker.postMessage(size);
  }catch{finish();}
  return job.promise;
}
export function detailReady(size){
  const job=jobs.get(size);
  job?.demand();
  return job?.promise;
}
export function cancelDetailJobs(){
  for(const job of jobs.values())job.cancel();
}
// DataArrayTexture owns the transferred bytes. Stop speculative work when
// texture creation beat the worker; a late result cannot retain a second buffer.
export function takeDetail(size){
  const job=jobs.get(size),data=job?.data;
  consumed.add(size);
  job?.cancel();
  return data||bakeDetail(size);
}
if(typeof addEventListener==='function')addEventListener('pagehide',cancelDetailJobs);
