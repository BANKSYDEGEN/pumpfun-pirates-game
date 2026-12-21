// One color batch per dive site. Coordinates are metres above the surveyed chest bed.
import * as T from '../../vendor/three-0.165.0/build/three.module.min.js';
export function seeded(seed){let n=seed>>>0;return ()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296)}
const ico=[];
const norm=a=>{const k=1/(Math.hypot(...a)||1);return a.map(v=>v*k)};
const cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a];
function pair(a,b,roll=0){
 const d=norm(b.map((x,i)=>x-a[i]));
 const v=norm(cross(d,Math.abs(d[1])>.96?[1,0,0]:[0,1,0])),w=cross(d,v),c=Math.cos(roll),s=Math.sin(roll);
 return [v.map((q,i)=>q*c+w[i]*s),w.map((q,i)=>q*c-v[i]*s)];
}
export function builder(seed){
 const rand=seeded(seed),points=[],colors=[],params=[],solids=[],index=[],col=new T.Color();
 const g={tri,quad,beam,tube,rock,solid,rand,solids,points,index,bend:0,kind:0,finish};
 function vertex(p,c){
   points.push(p[0],p[1],p[2]);col.setHex(c);colors.push(col.r,col.g,col.b);params.push(g.bend,g.kind);
 }
 function tri(a,b,c,k,l=k,m=k){
   const i=points.length/3;vertex(a,k);vertex(b,l);vertex(c,m);index.push(i,i+1,i+2);
 }
 function quad(a,b,c,d,k,l=k,m=k,n=k){
   const i=points.length/3;vertex(a,k);vertex(b,l);vertex(c,m);vertex(d,n);index.push(i,i+1,i+2,i,i+2,i+3);
 }
 function tube(a,b,r,s,k,count=7){
   const [v,w]=pair(a,b);
   const ring=(o,r,t)=>{const c=r*Math.cos(t),d=r*Math.sin(t);return o.map((n,i)=>n+c*v[i]+d*w[i])};
   let u=ring(a,r,0),j=ring(b,s,0);
   for(let i=1;i<=count;i++){
     const t=i*2*Math.PI/count,h=ring(a,r,t),l=ring(b,s,t);
     if(!s)tri(u,h,j,k);else if(!r)tri(u,l,j,k);else quad(u,h,l,j,k);
     if(r)tri(a,h,u,k);if(s)tri(b,j,l,k);u=h;j=l;
   }
 }
 function beam(a,b,w,h,c,roll=0){
   const [p,q]=pair(a,b,roll);
   function rect(o){return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>o.map((x,i)=>x+.5*(p[i]*w*u+q[i]*h*v)))}
   const m=rect(a),n=rect(b);quad(m[3],m[2],m[1],m[0],c);quad(...n,c);
   for(let j=0;j<4;j++){const i=(j+1)%4;quad(m[j],m[i],n[i],n[j],c)}
 }
 function rock(o,r,k,detail=1,num=1){
   const n=Math.min(2,Math.max(0,detail|0));
   if(!ico[n]){const geo=new T.IcosahedronGeometry(1,n);ico[n]=geo.attributes.position.array;geo.dispose()}
   const ar=ico[n],c=Math.cos(num*7),s=Math.sin(num*7);
   const v=i=>{
     const x=ar[i],y=ar[i+1],z=ar[i+2],j=1+.116*Math.sin(x*5.68+y*3-z*6.2+num*2.61)+.065*Math.cos(x*3-z*4.5+y*7.4+num);
     return [o[0]+r[0]*(x*c-z*s)*j,o[1]+y*r[1]*j,o[2]+r[2]*(x*s+z*c)*j];
   };
   for(let i=0;i<ar.length;i+=9)tri(v(i),v(i+3),v(i+6),k)
 }
 function solid(a,b,c,d,e,f){solids.push([Math.min(a,d),Math.min(b,e),Math.min(c,f),Math.max(a,d),Math.max(b,e),Math.max(c,f)])}
 function finish(){
   const geo=new T.BufferGeometry();
   geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
   geo.setAttribute('reef',new T.Float32BufferAttribute(params,2));geo.setIndex(index);
   geo.computeBoundingSphere();return geo;
 }
 return g;
}
// Bake an oblique light-depth atlas once, independent of the main world's shadow budget.
export function shadeAtlas(geo,low){
 const N=low?144:256,k=N/44,raw=new Uint8Array(N*N*4),p=geo.attributes.position.array,id=geo.index.array;
 const u=new Float32Array(p.length/3),v=new Float32Array(u.length);
 const rng=seeded(7721);
 for(let i=0;i<u.length;i++){u[i]=(22+p[i*3]-.43*p[i*3+1])*k;v[i]=(22+p[i*3+2]-.24*p[i*3+1])*k}
 for(let i=0;i<id.length;i+=3){
  const a=id[i],b=id[i+1],c=id[i+2],x=u[a],y=v[a],s=u[b]-x,t=v[b]-y,h=u[c]-x,j=v[c]-y,D=s*j-t*h;
  if(Math.abs(D)<.005)continue;
  const x0=Math.max(0,Math.floor(Math.min(x,u[b],u[c]))),x1=Math.min(N-1,Math.ceil(Math.max(x,u[b],u[c])));
  const z0=Math.max(0,Math.floor(Math.min(y,v[b],v[c]))),z1=Math.min(N-1,Math.ceil(Math.max(y,v[b],v[c])));
  for(let iz=z0;iz<=z1;iz++)for(let ix=x0;ix<=x1;ix++){
    const r=((ix+.5-x)*j-(iz+.5-y)*h)/D,l=((iz+.5-y)*s-(ix+.5-x)*t)/D;
    if(r<0||l<0||r+l>1)continue;
    const depth=p[3*a+1]*(1-r-l)+r*p[3*b+1]+l*p[3*c+1],offset=(iz*N+ix)*4;
    raw[offset]=Math.min(255,Math.max(raw[offset],(depth+.5)*16));
  }
 }
 for(let i=0;i<raw.length;i+=4){raw[i+1]=rng()*256;raw[i+2]=rng()*256;raw[i+3]=255}
 const tex=new T.DataTexture(raw,N,N);tex.magFilter=tex.minFilter=T.LinearFilter;
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.needsUpdate=true;return tex;
}
