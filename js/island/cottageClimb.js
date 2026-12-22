// The village branch uses the same masonry and ship lanterns as Crown Stair.
// Its radial joints share the exact sections of the registered curved deck.
import * as THREE from 'three';
import { masonry, marker, flowers } from './crownStair.js';

const stone=11, ivory=0xe5d6b8, brass=0xd4a355, iron=0x283a41;
const deep=0x183c48, teal=0x154851;
const slabs=[0xd9ccaf,0xd5c5a7,0xd2c1a6,0xc9b99b,0xcabca7,0xcdbfa4];

// A station is a cross section of the walk from plaza to trail. Its normal
// points to positive deck offset, towards the outside of the long bend.
function section(C,s) {
  const [x,z]=C.at(s),a=C.yawAt(s);
  return {x,z,nx:Math.cos(a),nz:-Math.sin(a)};
}
function point(p,o,y) {
  return [p.x+p.nx*o,y,p.z+p.nz*o];
}

function treads(art,C,H,low) {
  const width=C.hw+.045;
  const row=s=>section(C,s);
  let a=row(.011); // the landing slab extends 1 cm beyond its nominal end
  let before=o=>C.y0+.035;
  for(let i=0;i<C.n;i++){
    const s=i*C.d, mid=s+C.d*.5, end=Math.min(C.L,(i+1)*C.d);
    const b=row(end),lip=row(s+(i?0:.011)+.026);
    const y=C.walk(mid),roll=C.roll(mid);
    const at=o=>y+roll*o;
    // Each face joins its predecessor at both shoulders, even where the
    // last four metres roll into the crossfall of the cottage path.
    const left=low?a:lip;
    const face=(l,r,c,m=stone)=>art.quad(
      point(left,l,at(l)),point(left,r,at(r)),
      point(left,r,before(r)-.038),point(left,l,before(l)-.038),c,m);
    const top=(l,r,c,m=stone)=>art.quad(point(left,l,at(l)),point(b,l,at(l)),point(b,r,at(r)),point(left,r,at(r)),c,m);
    face(-width,-.905,i%3?0xac9a80:0xb4a387);
    face(-.905,.905,deep,0);
    face(.905,width,i%3?0xb4a387:0xac9a80);
    // A single eased edge continues from the previous course into this
    // riser. The low tier keeps the same lip as a flat contrasting band.
    art.quad(point(a,-width,before(-width)),point(left,-width,before(-width)-.038),
      point(left,width,before(width)-.038),point(a,width,before(width)),ivory,stone);
    for(const side of [-1,1]){
      const l=side<0?-width:.905, r=side<0?-.905:width;
      if(low)top(l,r,slabs[i%6]);
      else {
        const k=side*(i%2?1.538:1.962);
        top(l,k-.008,slabs[i%6]);top(k-.008,k+.008,0x998974);
        top(k+.008,r,slabs[(i+4)%6]);
      }
    }
    const ink=i%2?deep:teal;
    top(-.815,.815,ink,0);
    for(const sign of [-1,1]){
      if(low){
        top(sign<0?-.905:.815,sign<0?-.815:.905,brass,0);
        continue;
      }
      const l=sign<0?-.905:.815;
      const split=l+(sign<0?.04:.05);
      top(l,split,sign<0?ink:brass,0);
      top(split,l+.09,sign<0?brass:ink,0);
    }
    if(i%4===1){
      const p=(u,o)=>point(row(mid+u),o,at(o)+.009);
      art.quad(p(-.11,0),p(0,-.125),p(.11,0),p(0,.125),brass);
    }
    a=b;before=at;
  }
  // Return the cut face into the terrain at the bottom, leaving the
  // existing path, ford and final stair roll completely unaltered.
  const bottom=Math.min(H(a.x,a.z),before(-width),before(width))-1.1;
  art.quad(point(a,-width,bottom),point(a,width,bottom),
    point(a,width,before(width)),point(a,-width,before(-width)),0x9a876c,stone);
}

// Miter each section of a coping against both neighbours. The corner
// vertices are shared across all courses, including the plaza returns.
function parapet(art,stations,H,low) {
  const normals=[];
  for(let i=1;i<stations.length;i++){
    const a=stations[i-1],b=stations[i],dx=b.x-a.x,dz=b.z-a.z;
    const len=Math.hypot(dx,dz);
    normals.push([dz/len,-dx/len]);
  }
  for(let i=0;i<stations.length;i++){
    const p=stations[i],u=normals[Math.max(0,i-1)],v=normals[Math.min(i,normals.length-1)];
    const m=Math.max(.55,1+u[0]*v[0]+u[1]*v[1]);
    p.nx=(u[0]+v[0])/m;p.nz=(u[1]+v[1])/m;
    p.base=Math.min(p.y-.7,H(p.x,p.z),H(p.x+.52*p.nx,p.z+.52*p.nz),
      H(p.x-.52*p.nx,p.z-.52*p.nz))-2.32;
  }
  for(let i=1;i<stations.length;i++){
    const a=stations[i-1],b=stations[i];
    const p=(v,o,h)=>point(v,o,h===null?v.base:v.y+h);
    const layer=(width,h0,h1,color,material=stone,cap=false,base=width)=>{
      const A=p(a,-base,h0), B=p(b,-base,h0), C=p(b,base,h0), D=p(a,base,h0);
      const U=p(a,-width,h1), V=p(b,-width,h1), X=p(b,width,h1), Z=p(a,width,h1);
      art.quad(A,B,V,U,color,material);art.quad(D,Z,X,C,color,material);
      if(cap)art.quad(U,V,X,Z,color,material);
      if(i===1)art.quad(A,U,Z,D,color,material);
      if(i===stations.length-1)art.quad(B,C,X,V,color,material);
    };
    layer(.25,null,.18,0x948671);
    if(low)layer(.25,.18,.753,0xaea085);
    else {
      layer(.278,.18,.284,0xcab798,stone,true,.25);
      layer(.25,.284,.753,i%3?0xb2a288:0xac9b81);
    }
    layer(.275,.753,.815,iron,0,false,.25);
    layer(.282,.815,.85,brass,0,false,.275);
    layer(.325,.85,1.016,ivory,stone,true,.282);
    if(!low && i<stations.length-1){
      for(const side of [-1,1]){
        const mark=(d,h)=>{
          const q=point(b,side*.254,b.y+h);
          q[0]-=d*b.nz; q[2]+=d*b.nx; return q;
        };
        const l=-.012*side,r=.012*side;
        art.quad(mark(l,.29),mark(l,.75),mark(r,.75),mark(r,.29),0x80725d,stone);
      }
    }
  }
}
function ramparts(art,C,walls,H,low){
  // Trim only long straight stretches into short ashlar panels. Vertices
  // of the winding sections coincide with the existing collision walls.
  function level(points) {
    const line=[];
    for(const [i,[x,z]] of points.entries()){
      if(i){
        const [ax,az]=points[i-1],count=Math.ceil(Math.hypot(x-ax,z-az)/(low?4:2));
        for(let j=1;j<count;j++)line.push({x:ax+(x-ax)*j/count,z:az+(z-az)*j/count,y:C.y0});
      }
      line.push({x,z,y:C.y0});
    }
    return line;
  }
  if(walls.length)parapet(art,level(walls[0]),H,low);
  for(const side of [-1,1]){
    const off=side*C.wall, line=walls.length ? level(walls[side<0?1:2].slice(0,3)) : [];
    function station(s){
      const [x,z]=C.side(s,off);
      line.push({x,z,y:s?C.walkO(s,off):C.y0});
    }
    for(let s=0;s<C.L-.05;s+=.75)station(s);
    station(C.L);
    parapet(art,line,H,low);
  }
}

// Keep all ship lanterns, poles and hanging plants in the two material
// batches of this section by transforming their vertices into world space.
function trim(art,C,H,low) {
  for(const side of [-1,1]){
    const o=side*C.wall;
    function local(s){
      const n=section(C,s);
      const pos=([u,h,d])=>[n.x-n.nz*u-n.nx*d,h,n.z+n.nx*u-n.nz*d];
      return {
        vines:(u,d,y,sign,seed)=>{
          const [x,,z]=pos([u,y,d]);
          return art.vines(x,z,y,sign,seed,Math.atan2(-n.nx,-n.nz));
        },
        tri:(a,b,c,t,m)=>art.tri(pos(a),pos(b),pos(c),t,m),
        quad:(a,b,c,d,t,m)=>art.quad(pos(a),pos(b),pos(c),pos(d),t,m),
      };
    }
    function course(a,z,w,d,b,t,c,m=stone){
      const p=(i,h)=>[i===0||i===3?-w/2:w/2,h,z+(i<2?-d/2:d/2)];
      for(let i=0;i<4;i++){
        const j=(i+1)%4;
        a.quad(p(i,b),p(i,t),p(j,t),p(j,b),c,m);
      }
      a.quad(p(0,t),p(3,t),p(2,t),p(1,t),c,m);
    }
    for(const f of [0,1/3,2/3,1]){
      const s=C.L*f, y=s?C.walkO(s,o):C.y0;
      const a=local(s);
      const pillar=f===0||f===1;
      const width=pillar?.86:.646;
      const [x,z]=C.side(s,o),g=Math.min(y-.38,H(x,z)-1.7);
      const collar=(w,b,t,c,m)=>course(a,-o,w,w,b,t,c,m);
      collar(width,g,y+.291,0x897a66);collar(width+.045,y+.291,y+.399,0xdaccae);
      collar(width-.055,y+.399,y+1.17,0xb8aa8d);
      collar(width+.038,y+1.17,y+1.242,iron,0);
      collar(width+.046,y+1.242,y+1.278,brass,0);
      collar(width+.112,y+1.278,y+1.398,ivory);
      marker(a,0,-o,y+1.398,-side,!pillar,low);
    }
    // Each flower box has a level bed, even on the downhill end of the
    // rail. Seat the base below the lowest corner of the pitched coping.
    for(const fraction of [.167,.831]){
      const s=C.L*fraction;
      const a=local(s), h=C.walkO(s,o);
      course(a,-o,1.55,.59,h+.425,h+1.323,0xae9a7c);
      course(a,-o,1.638,.681,h+1.323,h+1.442,ivory);
      course(a,-o,1.48,.50,h+1.442,h+1.46,0x465238,0);
      flowers(a,0,-o+.273*side,h+1.481,-side,low,Math.round(150*fraction)+side);
    }
  }
}

// Visual foot contact uses precisely the same radial quads as the rendered
// courses. The graded walking surface is deliberately independent.
export function cottageTreadSampler(C,H,low) {
  const grid=new Map(), span=.75;
  const key=(x,z)=>x*4096+z;
  function add(a,b,c) {
    const bx=b[0]-a[0],by=b[1]-a[1],bz=b[2]-a[2];
    const cx=c[0]-a[0],cy=c[1]-a[1],cz=c[2]-a[2];
    const y=bz*cx-bx*cz;
    if(y<=1e-9||y<.5*Math.hypot(by*cz-bz*cy,y,bx*cy-by*cx))return;
    const g={a,bx,by,bz,cx,cy,cz,inv:-1/y};
    const x0=Math.floor(Math.min(a[0],b[0],c[0])/span),x1=Math.floor(Math.max(a[0],b[0],c[0])/span);
    const z0=Math.floor(Math.min(a[2],b[2],c[2])/span),z1=Math.floor(Math.max(a[2],b[2],c[2])/span);
    for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
      const k=key(x,z);let list=grid.get(k);
      if(!list)grid.set(k,list=[]);
      list.push(g);
    }
  }
  treads({quad(a,b,c,d){add(a,b,c);add(a,c,d);}},C,H,low);
  return (x,z)=>{
    const list=grid.get(key(Math.floor(x/span),Math.floor(z/span)));
    if(!list)return null;
    let y=null;
    for(const t of list){
      const dx=x-t.a[0],dz=z-t.a[2];
      const u=(dx*t.cz-dz*t.cx)*t.inv,v=(t.bx*dz-t.bz*dx)*t.inv;
      if(u>=-1e-7&&v>=-1e-7&&u+v<=1+1e-7){
        const hit=t.a[1]+u*t.by+v*t.cy;
        if(y===null||hit>y)y=hit;
      }
    }
    return y;
  };
}

export function buildCottageClimb({k,C,walls=[],H,low=false}){
  const art=masonry(k,new THREE.Matrix4(),low);
  treads(art,C,H,low);
  ramparts(art,C,walls,H,low);
  trim(art,C,H,low);
  art.flush();
}
