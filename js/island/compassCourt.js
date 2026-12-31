// Terrace finishes share the stair batches. The slab and interactive
// fountain stay under hillRound's ownership, including the west wish spot.
import * as T from 'three';
import { masonry, flowers, pirateSkull } from './crownStair.js';

const navy=0x103b47, teal=0x17606b, gilt=0xd59f4f, bright=0xffdc8b;
const faces=[0xe0d0b3,0xdacaad,0xcebda1,0xd9c6a7,0xe3d3b5,0xd0bfa7];
const pi=Math.PI;
export const courtSeats=[[-414,-95.27],[-414,-72.73],[-424.4,-95.27],[-424.4,-72.73]];

function pavers(art,x0,x1,z0,z1,rows,w,y,omit) {
  const gap=.016, dz=(z1-z0)/rows;
  for(let j=0;j<rows;j++){
    const z=z0+j*dz;
    for(let x=x0-(j%2)*w*.5,i=0;x<x1-.05;x+=w,i++){
      const a=Math.max(x,x0)+gap,b=Math.min(x+w,x1)-gap;
      if(b<=a||omit?.(a,b,z,z+dz))continue;
      // Vary adjacent blocks independently. A linear palette cycle used
      // to collapse into a single solid stripe every sixth course.
      let hash=Math.imul(i+1,0x9e3779b1)^Math.imul(j+1,0x85ebca6b);
      hash=Math.imul(hash^(hash>>>16),0x7feb352d);
      art.top(a,b,z+gap,z+dz-gap,y,faces[(hash>>>8)%faces.length]);
    }
  }
}

// A shared lap joint around each compass keeps the route inlays flat.
function runner(art,x,z,u,v,h){
  const length=Math.hypot(u-x,v-z), dx=(u-x)/length,dz=(v-z)/length;
  const p=(s,o)=>[x+dx*s-dz*o,h,z+dz*s+dx*o];
  const rail=(l,r,c)=>art.quad(p(0,l),p(0,r),p(length,r),p(length,l),c);
  rail(-.76,.76,teal);
  for(const sign of [1,-1]){
    function stripe(l,r,c){if(sign===1)rail(l,r,c);else rail(-r,-l,c);}
    stripe(.76,.806,bright);stripe(.806,.909,navy);stripe(.909,.965,gilt);
  }
}
// Split the inlay out of each tread and riser. Half a tread at either
// end keeps every contact point within half a rise of the walking ramp.
export function buildCourtEntry(k,{x,y,steps,rise,run},z,hw,low){
  const art=masonry(k,new T.Matrix4().makeTranslation(x,y,z),low);
  const pitch=run/steps,lift=rise/steps;
  function course(l,r,color,mat){
    for(let i=0;i<=steps;i++){
      const a=Math.max(0,(i-.5)*pitch),b=Math.min(run,(i+.5)*pitch),h=i*lift;
      if(i===steps && mat===0){
        // Meet the 15 mm inset runner at the upper lip.
        art.quad([a,h,l],[a,h,r],[b,h+.015,r],[b,h+.015,l],color);
      }else if(mat===11 && !low){
        art.top(a,a+.052,l,r,h,0xe7dbc3,mat);
        art.top(a+.052,b,l,r,h,color,mat);
      }else art.top(a,b,l,r,h,color,mat);
      if(i<steps)art.quad([b,h,l],[b,h,r],[b,h+lift,r],[b,h+lift,l],mat===11?0xb4a58e:color,mat);
    }
  }
  course(-.76,.76,teal,0);
  for(const side of [-1,1]){
    const band=(a,b,c,m=0)=>side>0?course(a,b,c,m):course(-b,-a,c,m);
    band(.76,.806,bright);band(.806,.909,navy);band(.909,.965,gilt);
    const n=low?3:6;
    for(let j=0;j<n;j++)band(.965+j*(hw-.965)/n,.965+(j+1)*(hw-.965)/n,faces[j],11);
    for(let i=0;i<=steps;i++){
      const a=Math.max(0,(i-.5)*pitch),b=Math.min(run,(i+.5)*pitch),h=i*lift;
      const [l,r]=side>0?[a,b]:[b,a],o=side*hw;
      art.quad([l,-.42,o],[r,-.42,o],[r,h,o],[l,h,o],0xa99983,11);
    }
  }
  art.flush();
}
function junction(art,x,z,h,r,low){
  const n=low?16:32;
  const p=i=>[x+r*Math.cos(i*pi*2/n),h,z+r*Math.sin(i*pi*2/n)];
  for(let i=0;i<n;i++)art.tri([x,h,z],p(i+1),p(i),navy);
  art.rose(x,z,h+.004,r);
}
function furniture(art,cx,cz,low){
  for(const [x,z] of courtSeats){
    const d=z>cz?1:-1;
    const course=(a,b,u,v,h,t,c,mat=11)=>art.band(x+a,x+b,z+u,z+v,h,h,t,c,mat);
    for(const k of [-1,1]){
      const o=k*1.96;
      course(o-.67,o+.67,-.41,.41,-.03,.86,0xcdbc9e);
      course(o-.698,o+.698,-.427,.427,.83,.094,navy,0);
      course(o-.71,o+.71,-.438,.438,.924,.045,gilt,0);
      course(o-.73,o+.73,-.45,.45,.969,.118,faces[0]);
      flowers(art,x+o,z-d*.39,1.087,d,low,(x+o)*93+z*29);
      const leg=k*.96;
      course(leg-.095,leg+.095,-.306,.306,0,.43,navy,0);
      course(leg-.059,leg+.059,d*.301-.05,d*.301+.05,.412,.64,navy,0);
    }
    for(let i=0;i<4;i++)course(-1.3,1.3,-.34+i*.17,-.19+i*.17,.438,.095,i%2?0xb1703e:0xa05b30,0);
    for(const h of [.666,.873])course(-1.29,1.29,d*.235-.04,d*.235+.04,h,.17,0x985731,0);
    course(-1.29,1.29,d*.235-.044,d*.235+.044,1.043,.036,gilt,0);
  }
}

export function buildCourtDetails(k,low,{c:[cx,cz],plaza:[x0,x1,z0,z1],y},C,scale,piers,castleReturn){
  const art=masonry(k,new T.Matrix4().makeTranslation(0,y,0),low);
  pavers(art,x0,x1,z0,z1,low?12:19,low?3.5:2.5,.007,
    (a,b,c,d)=>Math.hypot(Math.max(cx-a,b-cx),Math.max(cz-c,d-cz))<5.3);
  if(castleReturn)pavers(art,...castleReturn,low?3:4,low?2.4:1.6,.007);
  // A double brass line turns beneath the four openings. The inlaid
  // runners sit just above it and meet the annulus beneath its outer band.
  for(const d of [-1,1]){
    const l=d<0?x0+.4:x1-.73, r=d<0?z0+.4:z1-.73;
    for(const [a,b,c] of [[0,.064,gilt],[.064,.26,navy],[.26,.33,gilt]]){
      art.top(x0+.4,x1-.4,r+a,r+b,.011,c,0);
      art.top(l+a,l+b,z0+.73,z1-.73,.011,c,0);
    }
  }
  const wx=C.land.c[0], tx=-434;
  runner(art,x0,cz,cx-8.93,cz,.015);
  runner(art,cx+8.93,cz,x1,cz,.015);
  runner(art,wx,z0,wx,cz,.019);
  if(castleReturn){
    // Match the width, enamel and gold keyline at the castle apron.
    for(const [l,r,col] of [[-.905,-.865,0x183c48],[-.865,-.815,0xd4a355],
      [-.815,.815,0x154851],[.815,.865,0xd4a355],[.865,.905,0x183c48]])
      art.quad([tx+l,.021,cz],[tx+l,.016,z1],[tx+r,.016,z1],[tx+r,.021,cz],col);
  }else runner(art,tx,cz,tx,z1,.019);
  for(const x of [wx,tx,cx+12.7])junction(art,x,cz,.024,1.395,low);
  furniture(art,cx,cz,low);
  // Stone braziers framing the castle approach, facing into the plaza.
  for(const [x,z] of piers){
    for(const [height,h,c] of [[.19,.22,navy],[.41,.07,gilt],[2.24,.15,navy],[2.39,.054,gilt]]){
      art.band(x-.48,x+.48,z-.48,z+.48,height,height,h,c,0);
    }
    const point=(u,v,r)=>[x-u,1.454+v,z-r];
    for(const [a,b,r,c] of [[.399,.72,.466,gilt],[.347,.666,.473,navy]]){
      art.quad(point(-a,-b,r),point(a,-b,r),point(a,b,r),point(-a,b,r),c);
    }
    pirateSkull(art,(u,v)=>point(u*.612,v*.612,.486));
  }
  // Eight enamel medallions set into the octants of the basin moulding.
  for(let i=0;i<8;i++){
    const a=i*pi/4,s=Math.sin(a),c=Math.cos(a);
    pirateSkull(art,(u,v)=>[cx+scale*(s*4.166+c*u*.34),scale*(.392+v*.34),cz+scale*(c*4.166-s*u*.34)]);
  }
  art.flush();
}

// At the cottage turn the rim strip and the s<0 landing have different
// orientations. The medallion covers their mitre without projecting over
// the descending treads.
export function buildClimbInlay(k,low,C,y){
  const [x,z]=C.land.c, [l,r,a,b]=C.landRect;
  const art=masonry(k,new T.Matrix4().makeTranslation(0,y,0),low);
  pavers(art,l,r,a,b,2,1.75,.04);
  runner(art,x,b,x,z,.053);
  junction(art,x,z,.059,1.52,low);
  art.flush();
  const inset=masonry(k,new T.Matrix4().makeRotationY(C.a0-pi/2).setPosition(x,y,z),low);
  pavers(inset,-C.land.hl,C.land.hl,-C.hw,C.hw,4,C.land.hl/1.5,.045);
  runner(inset,0,0,C.land.hl,0,.049);
  inset.flush();
}

// The old square badges sat across the staff. Face both stair entrances
// with a cloth suspended from the existing brass yard.
export function yardFlag(k,x,z,y,low){
  const art=masonry(k,new T.Matrix4().makeTranslation(x,y,z),low);
  for(const sign of [-1,1]){
    const p=(u,h,d=0)=>[sign*(.011+d),h,-.67-sign*u];
    const quad=(a,b,c,d,color)=>art.quad(p(...a),p(...b),p(...c),p(...d),color);
    for(const s of [-1,1]){
      const j=Math.min(0,.58*s),t=j+.58,m=h=>3.873-Math.abs(h)*1.12;
      quad([j,m(j)],[t,m(t)],[t,6.2],[j,6.2],s<0?navy:teal);
      quad([j,m(j),.008],[t,m(t),.008],[t,m(t)+.091,.008],[j,m(j)+.091,.008],gilt);
      const a=s<0?-.58:.53;
      quad([a,3.33,.014],[a+.05,3.33,.014],[a+.05,6.2,.014],[a,6.2,.014],gilt);
    }
    pirateSkull(art,(u,v)=>p(u*.96,5.01+v*.96,.016));
  }
  art.flush();
}
