// Author in profile coordinates (width, height, relief). Bake to a single
// indexed grip-local geometry. One draw per weapon, no rig or texture lookup.
import * as T from 'three';
export const GOLD=0xe6a241, LIGHT=0xffdc89, BRONZE=0x87522c, IRON=0x233248, ONYX=0x111525, IVORY=0xf4dcae;
export const METAL=0,LEATHER=1,STONE=2,FIRE=3,BONE=4,BLACK=5;
const {sin,cos,PI,hypot,abs}=Math, TAU=2*PI;
export function smith(low){
 const p=[],n=[],c=[],m=[],ix=[],colour=new T.Color();
 function vertex(x,y,z,nx,ny,nz,col,mat){
  const k=p.length/3,inv=1/(hypot(nx,ny,nz)||1);
  p.push(z,y,-x);n.push(nz*inv,ny*inv,-nx*inv);
  colour.set(col);c.push(colour.r,colour.g,colour.b);m.push(mat);return k;
 }
 function tri(a,b,d,color,kind=METAL){
  const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2],x=d[0]-a[0],y=d[1]-a[1],z=d[2]-a[2];
  const normal=[v*z-w*y,w*x-u*z,u*y-v*x],start=p.length/3;
  for(const xyz of [a,b,d])vertex(...xyz,...normal,color,kind);
  ix.push(start,start+1,start+2);
 }
 function quad(a,b,d,e,col,kind){tri(a,b,d,col,kind);tri(a,d,e,col,kind)}
 // A forged ridge with a convex bevel on each face. Preserve discontinuous
 // normals across the bevels, smooth the reflection along the cutting edge.
 function loft(rows,cols,kind=METAL,levels=[[-1,0],[-.78,.58],[-.36,.85],[0,1],[.36,.85],[.78,.58],[1,0]]){
  for(const s of [1,-1]){
   const at=(j,k)=>{const [y,x,l,r,h,z=0]=rows[j], [f,g]=levels[k];return [x+(f<0?l:r)*f,y,z+s*g*h]};
   for(let k=0;k<levels.length-1;k++){
    let a=p.length/3;
    for(let j=0;j<rows.length;j++){
     const A=at(j,k),B=at(j,k+1),u=at(Math.max(j-1,0),k),v=at(Math.min(j+1,rows.length-1),k);
     const dx=B[0]-A[0],dz=B[2]-A[2],x=v[0]-u[0],y=v[1]-u[1],z=v[2]-u[2];
     for(const q of [A,B])vertex(...q,-dz*y*s,(dz*x-dx*z)*s,dx*y*s,Array.isArray(cols)?cols[k%cols.length]:cols,kind);
     if(j){if(s===1)ix.push(a,a+1,a+3,a,a+3,a+2);else ix.push(a+3,a+1,a,a+2,a+3,a);a+=2}
    }
   }
  }
 }
 // Ridged extrusions support concave shapes and bevelled, coloured rims.
 function plate(points,depth,col,edge=GOLD,shrink=.78,offset=0,kind=METAL){
  const poly=points.map(q=>new T.Vector2(q[0],q[1])),faces=T.ShapeUtils.triangulateShape(poly,[]);
  const [cx,cy]=[0,1].map(j=>points.reduce((s,q)=>s+q[j],0)/points.length);
  for(const s of [-1,1]){
   const inner=points.map(([x,y])=>[cx+(x-cx)*shrink,cy+(y-cy)*shrink,offset+s*depth]);
   const rim=points.map(([x,y])=>[x,y,offset]);
   for(let i=0;i<points.length;i++){
    const j=(i+1)%points.length;quad(rim[i],rim[j],inner[j],inner[i],edge,kind);
   }
   for(const f of faces)tri(...f.map(i=>inner[i]),col,kind);
  }
 }
 function line(points,r,color=GOLD,kind=METAL,N=low?4:7){
  if(points.length<2)return;
  const v=points.map(([x,y,z=0])=>new T.Vector3(x,y,z));
  const diff=new T.Vector3(),up=new T.Vector3(0,0,1),side=new T.Vector3(),q=new T.Vector3();
  let a=p.length/3;
  for(let i=0;i<v.length;i++){
   diff.subVectors(v[Math.min(i+1,v.length-1)],v[Math.max(i-1,0)]).normalize();
   if(Math.abs(diff.dot(up))>.995)up.set(1,0,0);
   side.crossVectors(diff,up).normalize();up.crossVectors(side,diff).normalize();
   const rad=points[i][3]??r;
   for(let j=0;j<N;j++){
    const t=j*TAU/N;
    q.copy(side).multiplyScalar(cos(t)).addScaledVector(up,sin(t));
    vertex(v[i].x+q.x*rad,v[i].y+q.y*rad,v[i].z+q.z*rad,q.x,q.y,q.z,color,kind);
    if(i){
     const b=a+j,d=a+(j+1)%N;
     ix.push(b,d,d+N,b,d+N,b+N);
    }
   }
   if(i)a+=N;
  }
 }
 function curve(pts,r,col,kind=METAL,count=low?7:15){
  const spline=new T.CatmullRomCurve3(pts.map(([x,y,z=0])=>new T.Vector3(x,y,z)));
  const q=spline.getPoints(count).map((v,i)=>{
   let f=i/count*(pts.length-1),j=Math.floor(f),w=f-j;
   return [...v.toArray(),(1-w)*(pts[j][3]??r)+w*(pts[j+1]?.[3]??r)];
  });line(q,r,col,kind);
 }
 function loop(x,y,z,w,h,t,col,kind=METAL,start=0,end=TAU,n=low?12:26){
  line(Array.from({length:n+1},(_,i)=>[x+w*cos(start+i*(end-start)/n),y+h*sin(start+i*(end-start)/n),z]),t,col,kind);
 }
 function turn(x,y,z,profile,col,kind=METAL,N=low?8:14){
  let a=p.length/3;
  for(let i=0;i<profile.length;i++){
   const [dy,r,width=r]=profile[i],b=profile[Math.min(i+1,profile.length-1)],d=profile[Math.max(i-1,0)];
   for(let j=0;j<N;j++){
    const f=TAU*j/N;
    vertex(x+r*sin(f),y+dy,z+width*cos(f),sin(f)*(b[0]-d[0]),d[1]-b[1],cos(f)*(b[0]-d[0]),col,kind);
    if(i){const u=a+j,v=a+(j+1)%N;ix.push(u,v,v+N,u,v+N,u+N)}
   }
   if(i)a+=N;
  }
 }
 function orb(x,y,z,w,h,d,col,kind=METAL,steps=low?4:7){
  turn(x,y,z,Array.from({length:steps+1},(_,i)=>{const a=PI*(i/steps-.5);return [sin(a)*h,w*cos(a),d*cos(a)]}),col,kind,steps*2);
 }
 function gem(x,y,z,s,w,h,col,N=6){
  const depth=Math.min(w,h)*.55;
  const rim=[],girdle=[],top=[];
  for(let i=0;i<N;i++){
   const a=TAU*i/N,u=sin(a)*w,v=cos(a)*h;
   rim.push([x+u*1.21,y+v*1.21,z]);girdle.push([x+u,y+v,z+s*.004]);top.push([x+u*.45,y+v*.45,z+s*(.004+depth)]);
  }
  for(let i=0;i<N;i++){
   const j=(i+1)%N;
   quad(rim[i],rim[j],girdle[j],girdle[i],LIGHT);
   tri(girdle[i],girdle[j],top[j],col,STONE);tri(girdle[i],top[j],top[i],col,STONE);
   tri(top[i],top[j],[x,y,z+s*(.006+depth)],col,FIRE);
  }
 }
 function star(x,y,z,r,s,col,points=4){
  for(let i=0;i<points;i++){
   const t=i*TAU/points,L=r*(i%2?.74:1);
   const a=[x-sin(t)*r*.24,y+cos(t)*r*.24,z],d=[x+sin(t)*r*.24,y-cos(t)*r*.24,z];
   const b=[x+cos(t)*L,y+sin(t)*L,z],o=[x,y,z+s*r*.35];
   tri(a,b,o,col);tri(d,b,o,col);
  }
 }
 function grip(wrap,metal=GOLD,pommel=0x3e94c2){
  const rod=[[-.108,.019],[-.092,.023],[-.069,.021],[-.034,.018],[.03,.019],[.066,.024],[.098,.021]];
  turn(0,0,0,rod,wrap,LEATHER);
  for(const t of [-.09,.078])turn(0,t,0,[[-.016,.019],[-.011,.027],[.006,.027],[.012,.023]],metal);
  for(const t of [-.11,-.102,-.075,.059,.069,.092])turn(0,t,0,[[-.003,.022],[0,.028],[.003,.023]],LIGHT,METAL,10);
  for(let s of [-1,1]){
   const N=low?39:84;
   line(Array.from({length:N+1},(_,i)=>{const t=i/N,a=t*TAU*6.5*s,r=.0198+.004*Math.pow(2*t-1,2);return [cos(a)*r,-.078+t*.14,sin(a)*r]}),.0019,s===1?metal:BRONZE,METAL,4);
  }
  turn(0,-.125,0,[[-.034,.001],[-.027,.015],[-.019,.027],[0,.034],[.015,.027],[.02,.019]],metal,METAL,8);
  for(const s of [-1,1])gem(0,-.128,s*.031,s,.015,.018,pommel,6);
 }
 function finish(){
  const g=new T.BufferGeometry();
  for(const [id,arr,size] of [['position',p,3],['normal',n,3],['color',c,3],['finish',m,1]])g.setAttribute(id,new T.Float32BufferAttribute(arr,size));
  g.setIndex(ix);g.computeBoundingBox();g.computeBoundingSphere();g.userData.shared=true;return g;
 }
 return {low,vertex,tri,quad,loft,plate,line,curve,turn,orb,loop,gem,star,grip,finish};
}
