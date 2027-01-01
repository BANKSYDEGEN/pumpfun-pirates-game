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
export function makeSite(){
 const decks=[],steps=[],cells=new Map();
 const slab=(outline,y,holes=[],depth=.35)=>decks.push({outline,y,holes,depth});
 const rect=(l,r,b,f,h)=>slab([[l,b],[r,b],[r,f],[l,f]],h);
 rect(-8.15,8.12,-7.29,7.24,.058);
 rect(-8.15,7.6,-33.24,-6.74,.058);
 rect(-31.65,-16,-7.85,7.23,2.59);rect(-20.43,-16,-22.25,-7.3,2.59);
 for(const [b,f,mid] of [[-7.84,7.21,-1.42],[-22.26,-7.84,-13.90]]){
  rect(-16,-8.149,b,mid-1.188,2.59);rect(-16,-8.149,mid+1.188,f,2.59)
 }
 const flight=(a,b,z,y,end,d,n)=>steps.push({a,b,z,y,end,d,n});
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
  if(round&&w<.078||!round&&Math.max(w,d)<.088)return;
  if(y<1.2&&h>2.6&&w>3&&d>2)return; // ground foundations
  solid(x,z,Math.atan2(-e[2],e[0]),w,d,y-h/2,y+h/2);
 }
 function finish(){
  for(const q of steps){
   const mid=(q.a+q.b)*.5,w=Math.abs(q.a-q.b);
   for(let s of [-1,1])solid(mid,q.z+s*(q.d*.5-.055),0,w,.095,q.y+.06,q.end+1.05)
  }
  for(let s of [-1,1]){
   const x=-5.072+s*1.774*Math.cos(2.34),z=-40.865-s*1.774*Math.sin(2.34);
   solid(x,z,2.34,2.62,2.62,15.66,20.47)
  }
  solid(0,-5.71,0,7.18,1.8,0,2.3);
  solid(-23.25,-.44,0,5.94,2.29,2.61,5.79);
  solid(-17.88,-18.04,0,2.64,2.61,2.62,6.52);
  decks.sort((a,b)=>b.y-a.y);
 }
 function floor(x,z,h,probe=false){
  if(!inLot(x,z))return null;
  const limit=h+.49;
  let best=null;
  for(const q of steps){
   if(Math.abs(z-q.z)>q.d*.5+.008)continue;
   const t=(x-q.a)/(q.b-q.a);if(t<-.001||t>1.001)continue;
   const u=Math.max(0,Math.min(1,t));
   const v=q.y+(q.end-q.y)*(probe?Math.ceil(u*q.n)/q.n:u);
   if(v<=limit)best=v;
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
  return nearest
 }
 function wall(x,z,y,r=.315,head=1.54,ankle=.34){
  if(!inLot(x,z))return false;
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
  foot.blocked=(x,z,fx,fz)=>{
   const [a,b]=local(x,z);if(!inLot(a,b))return blocked(x,z,fx,fz);
   const h=(feet??p.y)-p.y,v=floor(a,b,h);
   if(wall(a,b,Math.max(h,v??h)))return true;
   if(!Number.isFinite(fx+fz))return v===null?blocked(x,z,fx,fz):false;
   const [u,w]=local(fx,fz),from=floor(u,w,h);
   if(v===null&&from===null)return blocked(x,z,fx,fz);
   if(v!==null&&from!==null)return v-from>.54;
   if(v!==null)return v>h+.54;
   return blocked(x,z,fx,fz)
  };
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
 return {structure,slab,flight,finish,floor,wall,ceiling,connect}
}
