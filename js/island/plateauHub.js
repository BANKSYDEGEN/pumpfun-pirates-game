// Foot-world coordinates shared by the high bridge approach, terrain and map.
// The stone ramp is separate and ends at x=-272.84, z=-71.09. The paved
// connector only turns *after* that end and joins the existing fishing lane.
export const HUB_FORK=Object.freeze([-266,-60]);
export const HUB_PAVED=Object.freeze([
  [-273.03,-71.11],[-271.1,-70.77],[-269.30,-69.20],[-267.75,-66.43],
  [-266.78,-63.82],HUB_FORK,[-264,-59.36],[-260,-58.6],
].map(Object.freeze));
export function inPlateauHub(x,z){return x>=-292&&x<=-257&&z>=-80&&z<=-51;}
export function retirePlateauTrace(x,z){return x<-259.5&&inPlateauHub(x,z);}
