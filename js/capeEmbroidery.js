// A single, transparent thread pattern per style and detail level.
// Its UVs live on the cloth itself. The hem, brooches and lining keep
// their own colours and the wearer's dye stays in the vertex buffer.
import { CanvasTexture, SRGBColorSpace } from 'three';

const patterns = new Map();
function embroidery(id, low) {
  const key = id + (low ? '/lo' : '/hi');
  if (patterns.has(key)) return patterns.get(key);
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const size = canvas.width = canvas.height = low ? 256 : 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(size/512, size/512);
  ctx.lineJoin = ctx.lineCap = 'round';
  const light = '#ffd982', gold = '#d99b42', shade = '#895020', dark = '#502414';
  function path(d, fill, stroke, width = 1) {
    const p = new Path2D(d);
    if (fill) { ctx.fillStyle = fill; ctx.fill(p); }
    if (stroke) { ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.stroke(p); }
  }
  function ring(r, color, width) {
    ctx.beginPath(); ctx.arc(0,0,r,0,Math.PI*2);
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
  }
  const royal = id === 'cape_royal', torn = id === 'cape_tattered';
  if (torn) {
    // Repaired sailcloth, with alternate strands passing over each other.
    for (const [x,y,a,n] of [[98,294,-.54,6],[401,208,.51,4],[326,401,-.24,3]]) {
      ctx.save(); ctx.translate(x,y); ctx.rotate(a);
      path('M0 0 L-4 18 L3 29 L0 '+(n*12),null,'#402a20',5);
      for (let i=0;i<n;i++) {
        ctx.save(); ctx.translate(i===1?-3:0,i*12+4); ctx.rotate(i%2?.18:-.23);
        path('M-10 0 Q0 -2 10 0',null,'#4b2a1d',6);
        path('M-9 -1 Q0 -3 9 -1',null,'#c4a37a',3);
        ctx.restore();
      }
      ctx.restore();
    }
  } else {
    // Two metallic threads and running stitches follow each selvage.
    for (const side of [-1,1]) {
      ctx.save(); ctx.translate(256,0); ctx.scale(side,1);
      path('M228 36V473',null,gold,3.5);
      ctx.setLineDash([5,5]);
      path('M220 38V462',null,light,1.8);
      ctx.setLineDash([]);
      if (royal) {
        // Leave the centre open for the braid. The paired laurel leaves
        // grow into the wider folds as the cloth falls below the waist.
        const stem='M60 412 Q203 338 141 155';
        path(stem,null,dark,6); path(stem,null,light,3);
        for (let i=0;i<10;i++) {
          const t=(i+.15)/10, q=1-t;
          const x=60*q*q+406*q*t+141*t*t, y=412*q*q+676*q*t+155*t*t;
          ctx.save(); ctx.translate(x,y);
          ctx.rotate(Math.atan2(143*q-62*t,74*q+183*t));
          const s=.94-.46*t;
          ctx.scale(s,s);
          for (const dir of [-1,1]) {
            ctx.save();ctx.scale(dir,1);ctx.rotate(.6);
            path('M0 0 Q-20 -17 0 -52 Q21 -25 0 0Z',gold,shade,2);
            path('M0 0 Q-20 -17 0 -52 Q-1 -27 0 0Z',light);
            path('M0 0L0 -34',null,shade,1.6);
            ctx.restore();
          }
          ctx.restore();
        }
        ctx.translate(141,127);
        path('M0 -21L10 0L0 21L-10 0Z',light,shade,2);
        path('M0 -18L8 0L0 18Z',gold);
      }
      ctx.restore();
    }
    if (!royal) {
      // Compass rose. The upper cloth is narrower than its height.
      ctx.save();ctx.translate(256,240);ctx.scale(1.07,.92);
      ring(96,shade,6);ring(96,light,2.5);ring(85,gold,3);
      for (let i=0;i<32;i++) {
        ctx.rotate(Math.PI/16);
        if (i%4) path('M0 -92V-87',null,gold,3);
      }
      for (let i=0;i<8;i++) {
        ctx.save();ctx.rotate(i*Math.PI/4);
        if (i%2) ctx.scale(.66,.6);
        path('M0 -126L21 -23L0 0L-21 -23Z',gold,dark,3);
        path('M0 -123L0 0L-20 -23Z',light);
        ctx.restore();
      }
      ring(15,shade,12);ring(15,light,6);ring(6,gold,10);
      ctx.restore();
    }
  }
  const tex = new CanvasTexture(canvas);
  tex.name = key; tex.colorSpace = SRGBColorSpace; tex.flipY = false;
  patterns.set(key,tex);
  return tex;
}

export function finishCape(material, id, low) {
  const map = embroidery(id, low);
  if (!map) return;
  material.map = map;
  const before = material.onBeforeCompile, cacheKey = material.customProgramCacheKey();
  material.onBeforeCompile = function (shader,renderer) {
    before.call(this,shader,renderer);
    // Keep the garment opaque. A transparent texel means the underlying
    // dye is visible, including the reverse face and unmapped fasteners.
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '')
      .replace('#include <color_fragment>', `
        #include <color_fragment>
        vec4 stitch = texture2D(map,vMapUv);
        diffuseColor.rgb = mix(diffuseColor.rgb,stitch.rgb,stitch.a);
      `);
  };
  material.customProgramCacheKey = () => cacheKey + '|cape-thread-v1';
}
