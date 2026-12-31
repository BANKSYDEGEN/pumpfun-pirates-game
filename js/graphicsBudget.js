// Bound render-target allocations independently of CSS size / Windows display scaling.
// This affects resolution and AA only: never island geometry, locked NFT traits or gameplay.
// Keep desktop at up to 2× within the QHD / UHD budget.
export const PIXEL_BUDGET = { standard: 2560 * 1440, ultra: 3840 * 2160 };
// Apply these limits before allocating the first buffer when using phone Auto or Low.
// A touch laptop using desktop graphics keeps its normal desktop pixel budget.
export function phoneBufferBudget({ legacy = false, memory, compact = false, recovery = false } = {}) {
  if (recovery) return { ratio: 0.875, pixels: 400000 };
  if (legacy || (memory > 0 && memory <= 2)) return { ratio: 1, pixels: 480000 };
  if (compact || (memory > 0 && memory <= 4)) return { ratio: 1.25, pixels: 840000 };
  return { ratio: 1.5, pixels: 1200000 };
}

export function renderPixelRatio(width, height, wanted = 1, ultra = false, budget = null) {
  const w = Math.max(1, Number(width) || 1), h = Math.max(1, Number(height) || 1);
  const ratio = Math.max(0.1, Number(wanted) || 1);
  const pixels = ultra ? PIXEL_BUDGET.ultra : PIXEL_BUDGET.standard;
  return Math.min(ratio, budget?.ratio ?? 2, Math.sqrt((budget?.pixels ?? pixels) / (w * h)));
}

// VisualViewport is the right height for browser bars and the keyboard
// at normal page scale. During native page magnification (or WebKit's
// stale post-zoom report), however, its width can be a fraction of the
// layout viewport. Resizing the game to that fraction leaves a postage-
// stamp canvas beneath controls still positioned in layout coordinates.
export function gameViewportSize(width,height,visual,mobile=false,keyboard=false,layout=null) {
  const iw=Math.max(1,Math.round(width)||1),ih=Math.max(1,Math.round(height)||1);
  const lw=Math.round(layout?.width),lh=Math.round(layout?.height);
  // WebKit can report the same magnified viewport through BOTH innerWidth
  // and VisualViewport during a double tap. The root's client dimensions
  // still describe the CSS layout that fixed thumb controls occupy.
  // Pick the complete layout pair, not mixed dimensions during a rotation.
  const useLayout=mobile&&Number.isFinite(lw)&&lw>0&&Number.isFinite(lh)&&lh>0;
  const w=useLayout?lw:iw,h=useLayout?lh:ih;
  const vw=Math.round(visual?.width)||w,vh=Math.round(visual?.height)||h;
  if(mobile) {
    const scale=Number(visual?.scale);
    // Ignore fractional reporting noise, but not a different layout
    // width. At 1x the visual width still tracks layout when only the
    // address bar/keyboard changes the visible height.
    if((Number.isFinite(scale)&&scale>0&&Math.abs(scale-1)>.02)||
      Math.abs(vw-w)>Math.max(4,w*.025))return [w,h];
    // A rotation/zoom recovery can leave width/scale correct but the
    // visual height stuck at the earlier, much shorter viewport. Browser
    // bars still use their usual small delta; a focused text editor may
    // legitimately expose only a small keyboard-obscured viewport.
    if(!keyboard && vh<h*.65 && h-vh>120)return [w,h];
  }
  return [mobile?w:Math.max(1,vw),Math.max(1,vh)];
}

// On 4K High the starting ratio is already 2/3, below the old fixed 0.75
// floor. Use proportional steps there and rebuild the list on screen changes.
export function resolutionSteps(cap, presets, allowSubNative = true) {
  const low = Math.min(1, cap);
  return [cap, ...presets, 1.125, 1, ...(allowSubNative ? [low * 0.875, low * 0.75] : [0.875, 0.75])]
    .filter((v, i, a) => v <= cap && v >= 0.1 && !a.slice(0, i).some(x => x <= cap && Math.abs(x - v) < 0.01))
    .sort((a, b) => b - a);
}
// Ultra already filters all edges with SMAA. Running 4× MSAA in the same
// half-float post-processing chain duplicates sampling and resolve bandwidth.
export const sceneSamples = (ultra = false) => ultra ? 0 : 2;


// At native desktop resolution, sustained 30–44 FPS used to be ignored.
// One small step (12.5% per axis) helps GPU-bound scenes without reducing
// mesh/material/texture quality. Keep compact phone's established thresholds.
export function adaptiveDownThreshold(ratio, target, compact = false) {
  if (ratio > 1) return target;
  if (compact || ratio < .99) return 29;
  return Math.min(target, 45);
}
