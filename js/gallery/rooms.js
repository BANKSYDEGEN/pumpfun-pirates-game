// Both full floors share the Hill Street survey, including the angled cut by the arena.
// The upper balcony projects over the street outside the front wall.
export function galleryPlan(front=8.986){
 return [[-31.78,front],[-31.78,-15.816],[-21.446,-26.157],[-18.04,-33.36],[-17.987,-50.998],[7.94,-68.239],[7.94,-7.235],[8.32,-7.235],[8.32,front]];
}
// Walk surfaces use the building's actual outlines, stair openings and runs.
// Coordinates in this file are local to lot 47. Nothing edits the terrain save.
function inside(x,z,p){
 let hit=false;
 for(let i=0,j=p.length-1;i<p.length;j=i++){
  const [a,b]=p[i],[c,d]=p[j];
  if((b>z)!==(d>z)&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit
 }
 return hit
}
const inLot=(x,z)=>x>=-33&&x<=9.4&&z>=-70&&z<=10;
// Shared anchors for the two large freestanding exhibits and their plinths.
export const flagship=[-23.25,-2.08],armillaryBase=[-15.50,-17.30];
export function makeSite(){
 const decks=[],steps=[],cells=new Map(),tops=new Map();
 const slab=(outline,y,holes=[],depth=.35)=>decks.push({outline,y,holes,depth});
 slab(galleryPlan(7.24),.058);
 // Open stringer stairs have a walkable underside where headroom permits.
 const flight=(a,b,z,y,end,d,n,alongZ=false)=>steps.push({a,b,z,y,end,d,n,alongZ});
 const run=(q,x,z)=>((q.alongZ?z:x)-q.a)/(q.b-q.a);
 const across=(q,x,z)=>Math.abs((q.alongZ?x:z)-q.z);
 const tread=(q,t)=>q.y+(q.end-q.y)*Math.max(0,Math.min(1,t));
 function soffit(q,t,r){
  const nearest=Math.max(0,t-r/Math.abs(q.b-q.a));
  return tread(q,(Math.floor(nearest*q.n)+1)/q.n)-.36
 }
 // Surface heights are sampled separately from walk floors. A jumper
 // must clear the lip first. Falling and walking off use the same surface.
 function platform(x,z,angle,w,d,bottom,top,profile=null){
  const c=Math.cos(angle),s=Math.sin(angle),u=w*.5,v=d*.5;
  const extent=Math.abs(c)*u+Math.abs(s)*v+.55,depth=Math.abs(s)*u+Math.abs(c)*v+.55;
  const item={x,z,c,s,u,v,bottom,top,profile};
  for(let i=Math.floor((x-extent)/2);i<=Math.floor((x+extent)/2);i++)for(let j=Math.floor((z-depth)/2);j<=Math.floor((z+depth)/2);j++){
   const key=i*128+j;
   if(!tops.has(key))tops.set(key,[]);
   tops.get(key).push(item);
  }
 }
 function cap(x,z,h,r,head,landing=false){
  const items=tops.get(Math.floor(x/2)*128+Math.floor(z/2));
  let best=null;
  if(items)for(const a of items){
   if(h+head<a.bottom)continue;
   const dx=x-a.x,dz=z-a.z,u=Math.abs(dx*a.c-dz*a.s),v=Math.abs(dx*a.s+dz*a.c);
   if(u>a.u+r||v>a.v+r)continue;
   const height=a.profile?a.profile(Math.min(u,a.u),Math.min(v,a.v)):a.top;
   if(height==null||landing&&height>h+(a.profile ? .43 : .19))continue;
   if(best===null||height>best)best=height;
  }
  return best;
 }
 function guard(x,z,u,v,y,width=.15,height=1.10){
  platform((x+u)/2,(z+v)/2,Math.atan2(z-v,u-x),Math.hypot(u-x,v-z)+.05,width,y-.045,y+height)
 }
 function solid(x,z,angle,w,d,bottom,top){
  const c=Math.cos(angle),s=Math.sin(angle),u=w*.5,v=d*.5;
  const ax=Math.abs(u*c)+Math.abs(v*s)+.51,az=Math.abs(v*c)+Math.abs(u*s)+.51;
  const body={x,z,c,s,u,v,bottom,top};
  for(let i=Math.floor((x-ax)/2);i<=Math.floor((x+ax)/2);i++)for(let j=Math.floor((z-az)/2);j<=Math.floor((z+az)/2);j++){
   const key=i*128+j;if(!cells.has(key))cells.set(key,[]);cells.get(key).push(body)
  }
 }
 function structure(o){
  const t=o.geometry.type;
  if(!['BoxGeometry','CylinderGeometry','PlaneGeometry'].includes(t))return;
  const e=o.matrixWorld.elements,x=e[12],y=e[13],z=e[14];
  const h=Math.abs(e[5]),round=t==='CylinderGeometry',k=round?2:1;
  let w=Math.hypot(e[0],e[2])*k,d=t==='PlaneGeometry'?.033:Math.hypot(e[8],e[10])*k;
  if(!Number.isFinite(w+h+d)||y+h*.5<.15||h<.48||Math.abs(e[1])>.03||Math.abs(e[9])>.03)return;
  if(round&&w>5&&y>17&&Math.abs(x)<.001&&Math.abs(z)<.001)return; // dome uses a radial profile
  if(round&&w<.078||!round&&Math.max(w,d)<.088)return;
  if(y<1.2&&h>2.6&&w>3&&d>2)return; // ground foundations
  solid(x,z,Math.atan2(-e[2],e[0]),w,d,y-h/2,y+h/2);
 }
 function finish(){
  for(let s of [-1,1]){
   const x=-5.072+s*1.774*Math.cos(2.34),z=-40.865-s*1.774*Math.sin(2.34);
   solid(x,z,2.34,2.62,2.62,15.66,20.47)
  }
  // Velvet cord between the posts around the two marble plinths.
  const turn=2.34,c=Math.cos(turn),s=Math.sin(turn);
  function post(i){
   const a=(i+.5)*Math.PI/6,x=3.71*Math.sin(a),z=2.25*Math.cos(a);
   return [-5.072+c*x+s*z,-40.865-s*x+c*z]
  }
  for(const i of [1,2,3,7,8,9])guard(...post(i),...post(i+1),15.64,.09,.9);
  solid(...flagship,0,5.94,2.29,.058,3.74);
  solid(...armillaryBase,0,2.64,2.61,.058,4.14);
  decks.sort((a,b)=>b.y-a.y);
 }
 function floor(x,z,h,probe=false){
  if(!inLot(x,z))return null;
  const limit=h+.49;
  let best=cap(x,z,h,.33,.24,true);
  for(const q of steps){
   if(across(q,x,z)>q.d*.5+.36)continue;
   const t=run(q,x,z),pad=.33/Math.abs(q.b-q.a);
   if(t< -pad||t>1+pad)continue;
   if(across(q,x,z)>=q.d*.5-.46){
    const rail=tread(q,t)+1.06;
    if(rail<=h+.19&&(best===null||rail>best))best=rail;
   }
   if(t<-.001||t>1.001||across(q,x,z)>q.d*.5+.008)continue;
   const u=Math.max(0,Math.min(1,t));
   const v=q.y+(q.end-q.y)*(probe?Math.ceil(u*q.n)/q.n:u);
   if(v<=limit&&(best===null||v>best))best=v;
  }
  for(const d of decks){
   if(d.y>limit||best!==null&&best>d.y)continue;
   if(inside(x,z,d.outline)&&!d.holes.some(p=>inside(x,z,p)))return d.y;
  }
  return best;
 }
 function ceiling(x,z,h){
  if(!inLot(x,z))return null;
  let nearest=null;
  for(const d of decks){
   if(d.y-d.depth<h+.3||!inside(x,z,d.outline)||d.holes.some(p=>inside(x,z,p)))continue;
   nearest=d.y-d.depth
  }
  const items=tops.get(Math.floor(x/2)*128+Math.floor(z/2));
  if(items)for(const a of items){
   const dx=x-a.x,dz=z-a.z;
   if(a.bottom<h+.3||nearest!==null&&a.bottom>=nearest)continue;
   if(Math.abs(dx*a.c-dz*a.s)<=a.u&&Math.abs(dx*a.s+dz*a.c)<=a.v)nearest=a.bottom;
  }
  for(const q of steps){
   const t=run(q,x,z);
   if(t<0||t>1||across(q,x,z)>q.d*.5+.25)continue;
   const underside=soffit(q,t,.27);
   if(underside>h+.15&&(nearest===null||underside<nearest))nearest=underside;
  }
  return nearest
 }
 function wall(x,z,y,r=.33,head=1.73,ankle=.34){
  if(!inLot(x,z))return false;
  const top=cap(x,z,y,r,head);
  if(top!==null&&top>y+Math.min(.19,ankle))return true;
  for(const q of steps){
   const t=run(q,x,z),dist=across(q,x,z),pad=r/Math.abs(q.b-q.a);
   if(t< -pad||t>1+pad||dist>q.d*.5+r+.03)continue;
   const rail=dist>=q.d*.5-r-.13;
   const high=tread(q,t+pad);
   if(rail&&y+ankle<=high+1.08&&y+head>=soffit(q,t,r))return true;
   // No one can step sideways into a riser at chest height. A walk
   // along the steps is handled by floor(), which follows the ramp.
   if(tread(q,t)>y+.49&&y+head>=soffit(q,t,r))return true;
  }
  const items=cells.get(Math.floor(x/2)*128+Math.floor(z/2));
  if(!items)return false;
  for(const a of items){
   if(a.bottom>y+head||a.top<y+ankle)continue;
   const dx=x-a.x,dz=z-a.z;
   const j=Math.max(0,Math.abs(dx*a.c-dz*a.s)-a.u),k=Math.max(0,Math.abs(dx*a.s+dz*a.c)-a.v);
   if(j*j+k*k<r*r)return true
  }
  return false
 }
 function connect(foot,p){
  const {setLayer,groundAt,blocked,jumpCeiling}=foot,c=Math.cos(p.yaw),s=Math.sin(p.yaw);
  let feet=null;
  const local=(x,z)=>[(x-p.x)*c-(z-p.z)*s,(x-p.x)*s+(z-p.z)*c];
  const toWorld=(a,b)=>[p.x+a*c+b*s,p.z-a*s+b*c];
  foot.setLayer=y=>{feet=Number.isFinite(y)?y:null;setLayer(y)};
  foot.galleryFloor=(x,z)=>{
   const h=floor(...local(x,z),(feet??p.y)-p.y);
   return h===null?null:h+p.y
  };
  foot.groundAt=(x,z,contact=null)=>{
   const [a,b]=local(x,z);
   const h=floor(a,b,(feet??p.y)-p.y);
   if(h===null)return groundAt(x,z,contact);
   if(contact){const tread=floor(a,b,(feet??p.y)-p.y,true);if(tread!==h&&tread!=null)contact.y=tread+p.y}
   return h+p.y
  };
  foot.jumpCeiling=(x,z,y)=>{
   const [a,b]=local(x,z),cap=ceiling(a,b,y-p.y);
   return cap===null?jumpCeiling(x,z,y):cap+p.y
  };
  // null leaves the surrounding street and underlying deck to Harbor.
  foot.galleryBlocked=(x,z,fx,fz)=>{
   const [a,b]=local(x,z);if(!inLot(a,b))return null;
   const h=(feet??p.y)-p.y,v=floor(a,b,h);
   if(wall(a,b,Math.max(h,v??h)))return true;
   if(!Number.isFinite(fx+fz))return v===null?null:false;
   const [u,w]=local(fx,fz),from=floor(u,w,h);
   if(v===null&&from===null)return null;
   if(v!==null&&from!==null)return v-from>.54&&v>h+.19;
   if(v!==null)return v>h+.54;
   return null
  };
  foot.blocked=(...args)=>foot.galleryBlocked(...args)??blocked(...args);
  function clamp(out,hx,hy,hz,toF){
   const [ax,az]=toF(hx,hz),[a,b]=local(ax,az);
   if(a< -47||a>23||b< -85||b>24)return out;
   const [tx,tz]=toF(out.x,out.z),[u,v]=local(tx,tz),n=Math.ceil(Math.hypot(u-a,v-b,out.y-hy)/.125);
   for(let i=1;i<=n;i++){
    const t=i/n,y=hy+t*(out.y-hy)-p.y,x=a+t*(u-a),z=b+t*(v-b);
    if(!inLot(x,z))continue;
    const g=floor(x,z,y+.3);
    if(wall(x,z,y,.14,.12,-.12)||g!==null&&g>=y-.09&&g<y+.44){
     const back=Math.max(.06,(i-2)/n);out.set(hx+back*(out.x-hx),hy+back*(out.y-hy),hz+back*(out.z-hz));break
    }
   }
   return out
  }
  return {local,toWorld,clamp}
 }
 return {platform,structure,slab,flight,solid,guard,finish,floor,wall,ceiling,connect}
}
