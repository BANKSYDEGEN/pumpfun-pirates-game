// Use the surveyed winter brackets, but make a different set of fittings.
// All props bake into the district's two buffers, including the lights.
import { createTrimmings } from './winterCraft.js';

export const PALETTES={
  newyear:[0xffc248,0xfff3b7,0x7aeaff,0xffd766,0xeaf8ff,0x9176ff],
  valentine:[0xff194f,0xff72a2,0xffeed8,0xff3b65,0xffb4d9],
  easter:[0x72e8bb,0xffc3eb,0xffde64,0xaf93ff,0x6bdcff],
  july:[0xff2a3d,0xfff7e4,0x2885ff,0xff444a,0xffffff,0x588aff],
  halloween:[0xff8115,0xb54aff,0xffb511,0x92ff48,0xf6610a],
};
const brass=0xc58a3d, tau=Math.PI*2;
const heart=[[0,-1],[-.82,-.18],[-1,.2],[-.94,.58],[-.65,.84],[-.32,.84],[0,.54],[.32,.84],[.65,.84],[.94,.58],[1,.2],[.82,-.18]];
const bat=[[-1,.52],[-.52,.42],[-.17,.16],[-.13,.42],[0,.29],[.13,.42],[.17,.16],[.52,.42],[1,.52],[.75,.14],[.7,-.14],[.44,-.06],[.27,-.29],[.13,-.25],[0,-.55],[-.13,-.25],[-.27,-.29],[-.44,-.06],[-.7,-.14],[-.75,.14]];
function star(n,inner){
  return Array.from({length:n*2},(_,i)=>{
    const a=i*Math.PI/n, r=i%2?inner:1;
    return [Math.sin(a)*r,Math.cos(a)*r];
  });
}
const outline={valentine:heart,july:star(5,.45),halloween:bat,newyear:star(8,.38)};
export function frame(p,u,r){
  return (x,y,z=0)=>[p[0]+(u[0]*x-u[2]*z)*r,p[1]+y*r,p[2]+(u[2]*x+u[0]*z)*r];
}

// Faceted jewels have two finished faces. Edge inlay follows the silhouette.
export function charm(b,theme,p,u,r,index=0,rich=false){
  const at=frame(p,u,r), colors=PALETTES[theme];
  if(theme==='easter'){
    egg(b,p,r*.78,colors[index%colors.length],colors[(index+2)%colors.length],rich);
    return;
  }
  const path=outline[theme];
  const tint=theme==='halloween'?[0x210e3b,0x653297]:theme==='valentine'?[0xd90c3b,0xff5475]:
    theme==='july'?[0xfff9cf,0xffcd64]:[0xffd966,0xf29921];
  const rim=theme==='halloween'?0xb37aff:theme==='valentine'?0xffc48f:0xffefac;
  for(let i=0;i<path.length;i++){
    const a=at(...path[i]), c=at(...path[(i+1)%path.length]);
    for(const sign of [-1,1]){
      const apex=at(0,0,sign*(theme==='halloween'?.105:.31));
      b.triangle(apex,a,c,tint[i%2],.8+.22*path[i][1]);
    }
    if(rich)b.rod(a,c,r*.027,rim);
    if(rich && i%2===0)b.bulb(a,rim,r*.039);
  }
  if(theme==='halloween'){
    for(const s of [-1,1])for(const side of [-1,1])b.bulb(at(s*.068,.135,side*.104),0xff7517,r*.047);
  }else if(theme==='newyear'){
    b.bulb(at(0,0,.32),0xe9ffff,r*.16);
    b.bulb(at(0,0,-.32),0xe9ffff,r*.16);
  }
}

// Hand-painted eggs, banded with a chevron and a line of pearl dots.
export function egg(b,p,r,color,band,rich=false){
  const n=rich?24:8,rows=rich?14:6;
  const at=(i,j)=>{
    const a=tau*i/n,t=Math.PI*(j/rows-.5),w=Math.cos(t)*(1-.17*Math.sin(t));
    const dent=j===rows/2 && i%2 ? .12:0;
    return [p[0]+r*Math.sin(a)*w,p[1]+r*(1.33*Math.sin(t)+dent),p[2]+r*Math.cos(a)*w];
  };
  for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
    const a=at(i,j),c=at(i+1,j),d=at(i,j+1),e=at(i+1,j+1);
    const ink=j===rows/2?band:j===rows/2-1?0xfff8d9:color;
    const shade=(.74+.21*Math.cos(tau*i/n-.57))*(.65+.42*j/rows);
    if(j)b.triangle(a,c,d,ink,shade);
    if(j<rows-1)b.triangle(c,d,e,ink,shade);
    if(rich && Math.abs(j-rows/2)===2 && i%2===0)b.bulb(a,0xfff6cf,r*.042);
  }
}

export function holidayBatch(theme,low){
  const b=createTrimmings(low), colors=PALETTES[theme];
  let serial=0;
  const next=()=>colors[serial++%colors.length];
  const fitting=(p,u,r)=>charm(b,theme,p,u,r,serial++,!low && r>.5);
  function string(a,c,{sag=.58,spacing=.61,flags=false,pendant=null}={}){
    const dx=c[0]-a[0], dy=c[1]-a[1], dz=c[2]-a[2], L=Math.hypot(dx,dz);
    if(L<.01)return;
    const u=[dx/L,0,dz/L], steps=Math.max(2,Math.round(L/spacing));
    const point=t=>[a[0]+dx*t,a[1]+dy*t-4*sag*t*(1-t),a[2]+dz*t];
    const count=Math.min(24,Math.max(3,Math.ceil(L/(low?1.3:.84))));
    for(let i=0;i<count;i++)b.rod(point(i/count),point((i+1)/count),.019,0x47312a);
    for(let i=0;i<steps;i++){
      const p=point((i+.5)/steps), q=[p[0],p[1]-.082,p[2]];
      if(!low)b.rod(p,q,.021,brass,.036,3);
      b.bulb(q,colors[i%colors.length],.092,1.04);
    }
    // No deep pendants on the short gallery rails or low battery walls.
    if(L<3.1 || Math.min(a[1],c[1])-sag<3.55)return;
    const n=L<7?1:low?3:5;
    for(let i=0;i<n;i++){
      const mid=i===(n-1)/2, t=(i+1)/(n+1);
      const p=point(t), size=mid && (flags||pendant)?.49:mid?.36:.245;
      if(!mid && (theme==='july'||flags||theme==='easter')){
        const at=frame(p,u,.47), ink=colors[i%colors.length];
        const m=at(0,-.5,.11),tip=at(.06,-1.21);
        for(const side of [-1,1]){
          const corner=at(side*.52,0);
          b.triangle(corner,p,m,ink,side<0?.87:1);
          b.triangle(corner,m,tip,ink,side<0?.7:.92);
          if(!low)b.rod(corner,tip,.012,0xffd384);
        }
      }else{
        const y=theme==='halloween'?.41:theme==='valentine'?.64:1;
        const center=[p[0],p[1]-.19-size*y,p[2]];
        b.rod(p,[p[0],center[1]+size*y-.065,p[2]],.016,brass);
        fitting(center,u,size);
      }
    }
  }
  function finish(id,materials){
    const g=b.finish(id,materials);
    g.name=theme+'_'+id;
    for(const m of g.children)m.name=m.name.replace('winter_',theme+'_');
    return g;
  }
  return {string,finish,bow:fitting,wreath:fitting,
    rod:(a,c,r,ink,...rest)=>b.rod(a,c,r,ink===0x19563e||ink===0x28764a?next():ink,...rest),
    bulb:(p,ink,...rest)=>b.bulb(p,next(),...rest),
    pool:(p,r,grade)=>b.bulb(p,colors[0],r,-1,grade)};
}
