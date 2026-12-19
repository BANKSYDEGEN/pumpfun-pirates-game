// Art-only palette and feathered influence in the feet-world frame. Keep this shared by the
// baked vertex colors and the shader so sand/cobble breakup never ends at a chunk seam.
export const HARBOR_SURFACE_ON = !(typeof location!=='undefined' &&
  /[?&]harborterrain=0(?:&|$)/.test(location.search));
export const HARBOR_SURFACE = Object.freeze({ x0:-838,x1:-773,x2:-535,x3:-482,z0:-477,z1:-409,z2:120,z3:166 });
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
export function harborSurfaceBlend(x,z) {
  const a=HARBOR_SURFACE;
  if(x<=a.x0||x>=a.x3||z<=a.z0||z>=a.z3)return 0;
  return smooth(a.x0,a.x1,x)*(1-smooth(a.x2,a.x3,x))*smooth(a.z0,a.z1,z)*(1-smooth(a.z2,a.z3,z));
}
export const COAST_TONES=Object.freeze({
  palette:[0xdac09a,0xa38965,0x738f59,0xa08767,0x85837b,0x88796c,0xb0a496,0x557351],
  grass:[0x567647,0x748752,0x9a9a69],
  rockDark:0x77786d, rockSun:0x9b8c79,
});
const F=n=>n.toFixed(1);
const A=HARBOR_SURFACE;
export const HARBOR_SURFACE_GLSL=`
float harborPaint(vec3 p) {
  return smoothstep(${F(A.x0)},${F(A.x1)},p.x)*(1.0-smoothstep(${F(A.x2)},${F(A.x3)},p.x))*
         smoothstep(${F(A.z0)},${F(A.z1)},p.z)*(1.0-smoothstep(${F(A.z2)},${F(A.z3)},p.z));
}
`;
