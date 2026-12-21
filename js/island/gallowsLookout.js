// The valley floor and its two market-road approaches share the island grid.
// Keep the old module and point IDs for ongoing quests and cached map pins.
export const WORKS_Y = 20;
export const GALLOWS_TRAILS = [
  [[54.59,-368.22,25.4],[64.9,-360.9,23.6],[72.8,-354.5,21.5],
    [85,-346,20],[96,-339.4,20],[103,-333.5,20],[110,-329,20]],
  [[176.46,-297.27,15.84],[165,-303.1,17.1],[153,-310,19.05],
    [140,-318,20],[132,-323,20],[121,-326.8,20],[110,-329,20]],
];
const ROAD = [...GALLOWS_TRAILS[0], ...GALLOWS_TRAILS[1].slice(0,-1).reverse()];
export const GALLOWS_SPUR = [[110,-329],[110,-323],[110,-319],[110,-315.7]];
export function gallowsTrailZ(x,z){
  if(x<ROAD[0][0]||x>ROAD.at(-1)[0]||z> -285||z< -375) return z;
  for(let i=1;i<ROAD.length;i++)if(x<=ROAD[i][0]){
    const [a,b]=ROAD[i-1],[c,d]=ROAD[i];
    return b+(d-b)*(x-a)/(c-a);
  }
  return z;
}
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
const inGallows=(x,z)=>x>25&&x<203&&z>-397&&z<-274;
function nearest(x,z,P) {
  let distance=Infinity, height=0;
  for(let i=1;i<P.length;i++){
    const [ax,az,ay=0]=P[i-1],[bx,bz,by=0]=P[i],dx=bx-ax,dz=bz-az;
    const t=Math.max(0,Math.min(1,((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz)));
    const d=(x-ax-dx*t)**2+(z-az-dz*t)**2;
    if(d<distance){distance=d;height=ay+(by-ay)*t;}
  }
  return {distance:Math.sqrt(distance),height};
}
export function gallowsGrade(x,z,h) {
  if(!inGallows(x,z)) return h;
  const road=nearest(x,z,ROAD);
  const weight=(1-smooth(4.5,17,road.distance))*smooth(53,68,x)*(1-smooth(162,179,x));
  const approach=h+(road.height-h)*weight;
  // Rounded outside corners. The blend reaches zero before patrol or temple.
  return WORKS_Y+(approach-WORKS_Y)*smooth(0,1,Math.hypot(Math.max(80-x,x-140,0)/30,Math.max(-344-z,0)/34,Math.max(z+296,0)/21));
}
const NONE=Object.freeze([0,0]);
export function gallowsSurface(x,z,sl=0) {
  if(!inGallows(x,z))return NONE;
  const d=nearest(x,z,ROAD).distance,s=nearest(x,z,GALLOWS_SPUR).distance;
  // Cart track to a gravel apron, wider at the receiving bay.
  const apron=Math.hypot(Math.max(96-x,x-124,0),Math.max(-319-z,z+302,0));
  const grit=Math.max(.94*(1-smooth(1,4,apron)),.92*(1-smooth(2.4,4.8,s)));
  return [Math.max((1-smooth(2.2,4.6,d))*.88,grit),(1-smooth(11,22,d))*smooth(.25,.7,sl)];
}
