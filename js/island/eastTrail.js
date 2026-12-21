// Foot coordinates. The first knot is a real Crimson survey sample. End
// five metres under the plank approach so the paint meets both LODs.
export const EAST_PATH = [
  [300,-150], [321,-152], [340,-149], [363,-146], [389,-154],
  [411,-157], [429,-156], [452,-149], [470,-151], [483,-156], [492,-156]
];

// Open Catmull–Rom matching the island survey. Return independent points
// for the map, preview and terrain without importing the game scene.
export function eastTrail(step=3) {
  if (!Number.isFinite(step) || step<=0) throw new RangeError('Expected positive trail spacing');
  const path=[], last=EAST_PATH.length-1;
  for(let i=0;i<last;i++){
    const a=EAST_PATH[Math.max(0,i-1)],b=EAST_PATH[i],c=EAST_PATH[i+1],d=EAST_PATH[Math.min(last,i+2)];
    const n=Math.max(2,Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/step));
    for(let j=0;j<n;j++){
      const t=j/n, u=t*t;
      const sample=k=>.5*(2*b[k]+(c[k]-a[k])*t+(2*a[k]-5*b[k]+4*c[k]-d[k])*u
        +(3*(b[k]-c[k])+d[k]-a[k])*u*t);
      path.push([sample(0),sample(1)]);
    }
  }
  path.push([...EAST_PATH[last]]);
  return path;
}
