// Public footways use the terrain's cobble channel, never collision decks.
// inset subtracts metres from the 2.6 m solid core and 4 m feather radius.
// Door and garden routes are derived from the same frame as houses.doorstepOf.
export const courtOn = typeof location === 'undefined' || !/[?&]cottageCourt=0(&|$)/.test(location.search);
export function local(c,x,z){
  const s=Math.sin(c.ry), a=Math.cos(c.ry);
  return [c.x+x*a+z*s,c.z-x*s+z*a];
}
export const seats = [[-394.2,-130.05],[-387.3,-137.7]];
export const lamps = [[-385.88,-149.15],[-373.99,-141.35],[-373.96,-130.04],[-385.8,-123.28]];
export function walksFor(homes,well){
  const o=[well.x,well.z], route=(id,pts,inset=1.4)=>({id,pts,inset});
  const routes=[
    // A short axis for the landing, with a 9.6 m cobbled clearing around the well.
    route('landing',[[-413.49,-123.34],[-411.8,-126.4],[-409.1,-127],[-406.2,-129],[-401.3,-131.1],[-396.6,-132.3],o],.98),
    route('trail',[[-401.11,-142.13],[-397.3,-140.55],[-394.2,-137.9],o],1.2),
    route('well',[[well.x-.1,well.z],[well.x+.1,well.z]],-2.18)
  ];
  // Follow the green, then meet Lantern Lane almost square at each property.
  const forks=[
    [[-388.8,-139.8],[-385.2,-144.9]],
    [[-383.6,-134.35],[-375.7,-136.45]],
    [[-384.1,-131.5],[-379.1,-126.7]],
    [[-391.5,-128.3],[-390.2,-123.9]]
  ];
  homes.forEach((c,i)=>{
    routes.push(route(c.id,[o,...forks[i],local(c,0,c.frontZ+2.95),local(c,0,c.frontZ+1.35),local(c,0,c.frontZ-1.7)],1.37));
    // An outside service walk leaves the owner's plot itself unpaved.
    const side=[-1,1,1,-1][i], w=[6.22,6.0,6.15,5.51][i]*side, back=-(c.frontZ+3.95);
    routes.push(route(c.id+'_garden',[
      local(c,.75*w,c.frontZ+3),local(c,w,c.frontZ-.2),local(c,w,.4),
      local(c,w*.97,back+2.6),local(c,w*.7,back+.35),local(c,2.55*side,back)
    ],1.83));
  });
  return routes;
}
// A cheap early-out on the island-wide grass and tree probes. The small margin
// also covers Catmull rounding between consecutive waypoints.
export function walkClearance(paths){
  const pieces=[];
  for(const {pts,inset} of paths)for(let i=1;i<pts.length;i++){
    const [x,z]=pts[i-1],[u,v]=pts[i],a=u-x,b=v-z,r=4.28-inset;
    pieces.push({x,z,a,b,r,inv:1/(a*a+b*b||1)});
  }
  return function(x,z,pad){
    if(x < -422 || x > -342 || z < -174 || z > -94)return false;
    for(const p of pieces){
      const dx=x-p.x,dz=z-p.z,r=p.r+pad;
      if(Math.abs(dx)>Math.abs(p.a)+r||Math.abs(dz)>Math.abs(p.b)+r)continue;
      const t=Math.min(1,Math.max(0,(dx*p.a+dz*p.b)*p.inv));
      const u=dx-t*p.a,v=dz-t*p.b;
      if(u*u+v*v<=r*r)return true;
    }
    return false;
  };
}
