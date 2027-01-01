import {casinoTownToLocal,withinCasinoParcel} from '../island/casinoParcel.js';
// Camera-only swept wall clearance. Never changes the capsule, collision
// registry, interacting feet or visibility of any building.
import {CASINO_Y,CASINO_HALL} from '../island/casinoData.js';
import {WALLS,TOP,FLATS,BALCONY,RISE} from '../island/casinoClub.js';
import {w2t} from '../island/coast.js';
import {GUILD_SITES,activeGuild} from '../island/guildSites.js';
import {EMBER,SOUTH_ON} from '../island/areas/southSites.js';
import {capeBoxes} from '../island/areas/capeEmber.js';
const M=.28, eps=1e-7;
function axis(origin,delta,lo,hi,interval){
  if(Math.abs(delta)<eps)return origin>=lo&&origin<=hi;
  let a=(lo-origin)/delta,b=(hi-origin)/delta;if(a>b){const t=a;a=b;b=t;}
  interval[0]=Math.max(interval[0],a);interval[1]=Math.min(interval[1],b);
  return interval[0]<=interval[1];
}
function fraction(a,h,b,x,y,z,lo,hi,bot,top,near,far){
  const q=[0,1],dx=x-a,dy=y-h,dz=z-b;
  // If a pivot is already inside an expanded safety margin (e.g. arriving
  // through a portal), permit escape toward the free side, not movement
  // deeper into the solid. Body clearance normally keeps it outside.
  if(a>=lo-M&&a<=hi+M&&h>=bot-M&&h<=top+M&&b>=near-M&&b<=far+M){
    const inside=(a>=lo&&a<=hi&&h>=bot&&h<=top&&b>=near&&b<=far);
    if(!inside){
      if(a<lo&&dx<=0||a>hi&&dx>=0||h<bot&&dy<=0||h>top&&dy>=0||b<near&&dz<=0||b>far&&dz>=0)return 1;
    }
    return 0;
  }
  return axis(a,dx,lo-M,hi+M,q)&&axis(h,dy,bot-M,top+M,q)&&axis(b,dz,near-M,far+M,q)?q[0]:1;
}
function makeBox(cx,cz,width,depth,y0,y1){return [cx-width/2,cx+width/2,y0,y1,cz-depth/2,cz+depth/2];}
// Follow the actual opening from both sides. A closed room clamp would
// collapse the camera onto the player's head as they cross the sill.
const smithyBoxes=capeBoxes.filter(b=>b[6]>=2.76).map(([a,b,w,d,,lo,hi])=>makeBox(a,b,w,d,lo,hi));
smithyBoxes.push(makeBox(0,5.6,5.1,1.65,4.29,5.61),makeBox(0,.18,14.5,11.7,4.76,5.08));
// We use the actual loaded GLB shell dimensions and the exact replacement
// wall coordinates of openClub(). Ignore furniture/counters and the open
// balcony rail; only opaque structural walls, arch heads and roof slabs.
export function casinoCameraBoxes(K){
  if(!K?.lods?.length||!Number.isFinite(K.footprint?.ceil))return [];
  const H=K.footprint.ceil, W=K.wing?.ceil, result=[];
  const wall=(q,top)=>result.push(makeBox(q[1],q[2],q[3],q[4],0,top));
  for(const q of K.colliders){
    if(q[0]!=='b')continue;
    if((Math.abs(q[1])===8.075&&q[3]===.65)||(Math.abs(q[2]-6.9)<eps&&q[3]===6)||
       (Math.abs(q[2]-7.4)<eps&&q[3]===.92)||(Math.abs(q[2]+6.95)<eps&&q[3]===2.45))wall(q,H);
    else if(W&&((Math.abs(q[1])===7.725&&q[3]===.65)||(Math.abs(q[2]+33.2)<eps&&q[3]===16.1)))wall(q,W);
  }
  // Slice the actual curved upper reveals so camera rays through the
  // open portion remain free, while grazing the spandrel cannot expose
  // the back of the masonry. Width/height match the bare hall GLB.
  const arch=(z,half,top,depth,curve,n)=>{
    for(let i=0;i<n;i++){
      const a=-half+2*half*i/n,b=-half+2*half*(i+1)/n;
      result.push([a,b,Math.min(curve(a),curve(b)),top,z-depth/2,z+depth/2]);
    }
  };
  const r=2.4,rise=2.0;
  arch(6.9,r,H,.8,x=>K.footprint.archH-rise+rise*Math.sqrt(Math.max(0,1-x*x/(r*r))),12);
  if(W&&!K.club)result.push(makeBox(0,-6.95,12,.7,4.4,H));
  if(K.club){
    // highSeas() authors a solid 1.2 m reveal at z=-6.95 and spandrel to
    // 6.18 m, exactly this curve (see highSeasArch.test.mjs).
    arch(-6.95,6,6.18,1.32,x=>4.69-1.51*(x/6)**2-.22*(x/6)**8,24);
    result.push(makeBox(0,-6.95,12.87,1.39,6.18,7.62));
  }
  result.push(makeBox(0,0,16.7,14.5,H,H+.25));
  if(W)result.push(makeBox(0,-20.375,16,26.25,W,W+.25));
  if(K.club){
    for(const [l,r,b,f] of WALLS)result.push([l,r,0,TOP,b,f]);
    result.push([-31.8,-8.35,TOP,TOP+.25,-8.1,7.25],[-20.55,-8,TOP,TOP+.25,-22.4,-8.1]);
    // The bar/galleries really stand on 526mm planks. Do not extend these
    // slabs over the stairs or the open landings; balcony top rails are
    // intentionally open, only the opaque lower gallery skirting is solid.
    for(const [l,r,b,f] of FLATS)result.push([l,r,RISE-.523,RISE+.003,b,f]);
    for(const [b,f] of BALCONY)result.push([-8.32,-7.63,-.203,2.607,b,f]);
  }
  return result;
}
// Guild shells are generated from these exact site dimensions on both
// tiers (guildArchitecture.js: inner wall .5 thick; ceiling at 4.65).
// Range and pet are not this architecture; the pet has a plaza camera box.
export function guildCameraBoxes(site){
  const {w,d,dx,door,grade}=site,X=w/2-.018,Z=d/2,r=door/2;
  const lowY=-1.8,top=4.65,boxes=[makeBox(0,-Z+.25,2*X,.5,lowY,top)];
  for(const side of [-1,1]){
    const edge=dx+side*r,len=X-side*edge;
    boxes.push(makeBox(side*(X-.25),0,.5,d-1,lowY,top));
    boxes.push(makeBox((edge+side*X)*.5,Z-.25,len,.5,lowY,top));
  }
  const N=12;
  for(let i=0;i<N;i++){
    const l=dx-r+2*r*i/N,h=dx-r+2*r*(i+1)/N;
    const u=Math.max(Math.abs(l-dx),Math.abs(h-dx))/r;
    // The authored arch rises 1.365 above its 2.72m springline, with
    // grade easing out up the spandrel. This conservative interior fit
    // leaves the collision door and its floor completely untouched.
    const bot=2.72+1.365*Math.sqrt(Math.max(0,1-u*u))+Math.min(0,grade*l,grade*h);
    boxes.push([l,h,bot,top,Z-.5,Z]);
  }
  boxes.push([-X,X,top,6.42+2.76*(site.storeys-1),-Z,Z]);
  return boxes;
}
function guildFrames(){
  return GUILD_SITES.filter(s=>activeGuild(s)&&s.style!=null)
    .map(s=>({s,c:Math.cos(s.yaw),sn:Math.sin(s.yaw),boxes:guildCameraBoxes(s)}));
}
function guildLocal(g,lx,lz){
  const dx=lx-g.s.lx,dz=lz-g.s.lz;
  return [g.c*dx-g.sn*dz,g.sn*dx+g.c*dz];
}
function distanceToBox(a,h,b,q){
  return Math.hypot(Math.max(q[0]-a,a-q[1],0),Math.max(q[2]-h,h-q[3],0),Math.max(q[4]-b,b-q[5],0));
}
export function createIndoorWalls({toF,kit,rooms=()=>[],camRooms=[]}){
  let oldKit=null,oldCols=null,oldCount=0,oldClub=false,oldHall=0,oldWing=0,boxes=[];
  const guilds=guildFrames();
  function currentBoxes(){
    const K=kit(),cols=K?.colliders,count=cols?.length||0,club=!!K?.club,
      hall=K?.footprint?.ceil,wing=K?.wing?.ceil;
    // openClub changes the structural arrays before the kit resolves. Also
    // invalidate on swapped arrays/length or ceiling state, while later
    // lazy decor and table-kit updates do not rebuild this camera shell.
    if(K!==oldKit||cols!==oldCols||count!==oldCount||club!==oldClub||hall!==oldHall||wing!==oldWing){
      oldKit=K;oldCols=cols;oldCount=count;oldClub=club;oldHall=hall;oldWing=wing;
      boxes=casinoCameraBoxes(K);
    }
    return boxes;
  }
  function clipIndoor(out,hx,hy,hz){
    const [fx,fz]=toF(hx,hz), [lx,lz]=w2t(fx,fz);
    if(SOUTH_ON&&Math.abs(fx-EMBER.x)<24&&Math.abs(fz-EMBER.z)<24){
      const [tx,tz]=toF(out.x,out.z);
      let t=1;
      for(const q of smithyBoxes)t=Math.min(t,fraction(fx-EMBER.x,hy-EMBER.y,fz-EMBER.z,
        tx-EMBER.x,out.y-EMBER.y,tz-EMBER.z,...q));
      if(t<1)out.set(hx+(out.x-hx)*t,hy+(out.y-hy)*t,hz+(out.z-hz)*t);
    }
    if(withinCasinoParcel(lx,lz,8)&&kit()){
      currentBoxes();
      if(boxes.length){
        const [tx,tz]=w2t(...toF(out.x,out.z)), [a,b]=casinoTownToLocal(lx,lz),[x,z]=casinoTownToLocal(tx,tz);
        let t=1;
        for(const q of boxes){t=Math.min(t,fraction(a,hy-CASINO_Y,b,x,out.y-CASINO_Y,z,...q));}
        if(t<1)out.set(hx+(out.x-hx)*t,hy+(out.y-hy)*t,hz+(out.z-hz)*t);
      }
    }
    // Active guilds bypass HILL_PLACES, so existing weather and plaza
    // room registries do not cover these seven real walk-in storefronts.
    for(const g of guilds){
      if(Math.abs(lx-g.s.lx)>32||Math.abs(lz-g.s.lz)>32)continue;
      const [a,b]=guildLocal(g,lx,lz),[tx,tz]=w2t(...toF(out.x,out.z)),[x,z]=guildLocal(g,tx,tz);
      let t=1;
      for(const q of g.boxes)t=Math.min(t,fraction(a,hy-g.s.y,b,x,out.y-g.s.y,z,...q));
      if(t<1)out.set(hx+(out.x-hx)*t,hy+(out.y-hy)*t,hz+(out.z-hz)*t);
    }
    // Legacy (guilds=0) loaded Main-Street armories and the old Squad
    // Hall already have surveyed room volumes. Never select replaced or
    // closed rentals. Skip the former Squad Hall once the club opens.
    for(const R of rooms()){
      if(R.id!=='musket_shop'&&R.id!=='sword_shop'&&R.id!=='squad_hall')continue;
      if(R.id==='squad_hall'&&kit()?.club||guilds.some(g=>g.s.id===R.id))continue;
      const dx=hx-R.x,dz=hz-R.z;
      if(Math.abs(dx)>R.hw+R.hd||Math.abs(dz)>R.hw+R.hd)continue;
      const a=dx*R.ux+dz*R.uz,b=-dx*R.uz+dz*R.ux;
      if(Math.abs(a)>R.hw||Math.abs(b)>R.hd||hy<R.y0-.2||hy>R.ceil)continue;
      const X=out.x-R.x,Z=out.z-R.z,c=X*R.ux+Z*R.uz,d=-X*R.uz+Z*R.ux;
      let t=1;
      if(Math.abs(c)>R.hw-M&&Math.abs(c-a)>eps)t=Math.min(t,(Math.sign(c)*(R.hw-M)-a)/(c-a));
      if(Math.abs(d)>R.hd-M&&Math.abs(d-b)>eps)t=Math.min(t,(Math.sign(d)*(R.hd-M)-b)/(d-b));
      if(out.y>R.ceil-M&&out.y-hy>eps)t=Math.min(t,(R.ceil-M-hy)/(out.y-hy));
      t=Math.max(0,Math.min(1,t));
      if(t<1)out.set(hx+(out.x-hx)*t,hy+(out.y-hy)*t,hz+(out.z-hz)*t);
      break;
    }
    return out;
  }
  // The normal 0.5m orbit near plane is wider than a player's body clearance
  // at a glancing wall. Shrink only for a camera actually close to one of
  // these opaque surfaces; the view owner restores the original lens after
  // drawing. In particular, never change an exterior/tavern/ship/cave lens.
  clipIndoor.near=(camera)=>{
    const {x,y,z}=camera.position,[lx,lz]=w2t(...toF(x,z));
    const original=camera.near;
    const tangent=Math.tan(camera.fov*Math.PI/360)/camera.zoom;
    const support=Math.hypot(1,tangent,tangent*camera.aspect);
    let clearance=Infinity;
    if(withinCasinoParcel(lx,lz,8)&&kit()){
      const [a,b]=casinoTownToLocal(lx,lz),h=y-CASINO_Y;
      for(const q of currentBoxes())clearance=Math.min(clearance,distanceToBox(a,h,b,q));
    }
    for(const g of guilds){
      if(Math.abs(lx-g.s.lx)>g.s.w+2||Math.abs(lz-g.s.lz)>g.s.w+g.s.d+2)continue;
      const [a,b]=guildLocal(g,lx,lz),h=y-g.s.y;
      for(const q of g.boxes)clearance=Math.min(clearance,distanceToBox(a,h,b,q));
    }
    // Older plaza interiors already clamp their boom to 0.3m from the
    // shell; the same near-plane corner geometry requires a fitted lens.
    // Their boom logic and weather volumes remain unchanged.
    const [fx,fz]=toF(x,z);
    if(SOUTH_ON&&Math.abs(fx-EMBER.x)<10&&Math.abs(fz-EMBER.z)<10)
      for(const q of smithyBoxes)clearance=Math.min(clearance,distanceToBox(fx-EMBER.x,y-EMBER.y,fz-EMBER.z,q));
    for(const R of camRooms){
      const dx=fx-R.x,dz=fz-R.z;
      if(Math.abs(dx)>R.hw+R.hd||Math.abs(dz)>R.hw+R.hd)continue;
      const a=dx*R.ux+dz*R.uz,b=dx*R.vx+dz*R.vz;
      if(Math.abs(a)>R.hw||Math.abs(b)>R.hd||y<R.y0||y>R.ceil)continue;
      clearance=Math.min(clearance,R.hw-Math.abs(a),R.hd-Math.abs(b),R.ceil-y);
    }
    for(const R of rooms()){
      if(R.id!=='musket_shop'&&R.id!=='sword_shop'&&R.id!=='squad_hall')continue;
      if(R.id==='squad_hall'&&kit()?.club||guilds.some(g=>g.s.id===R.id))continue;
      const dx=x-R.x,dz=z-R.z,a=dx*R.ux+dz*R.uz,b=-dx*R.uz+dz*R.ux;
      if(Math.abs(a)>R.hw||Math.abs(b)>R.hd||y<R.y0||y>R.ceil)continue;
      clearance=Math.min(clearance,R.hw-Math.abs(a),R.hd-Math.abs(b),R.ceil-y);
    }
    return Math.max(.085,Math.min(original,(clearance-.02)/support));
  };
  return clipIndoor;
}
