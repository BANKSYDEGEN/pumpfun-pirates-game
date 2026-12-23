// The south-cut survey is in island metres. All generated geometry, walk
// triangles and lamp sockets share the original, half-turned vault frame.
import * as THREE from 'three';
import {cutMines,insideMineProp} from './skullMines.js';

const Z=472;
const minCover=7.6;
export const exitPeak=4.04;
export const mouths=[
  {name:'west',x:24,z:Z,y:3.10,into:1},
  {name:'east',x:160,z:384,y:3.7,into:-1}
];

export function lowerApproaches(trail){
  return mouths.map(({name,x,z,into})=>{
    const i=trail.findIndex(([a,b],i)=>i>0&&Math.abs(a-x)<22&&
      (b-z)*into>=0&&(trail[i-1][1]-z)*into<0);
    if(i<0)throw Error('No Doubloon Trail crossing at '+name+' cave exit');
    const [a,b]=trail[i-1],[c,d]=trail[i],end=a+(c-a)*(z-b)/(d-b);
    return {id:'skull_lower_'+name,pave:false,grade:false,hw:1.94,pts:[[x,z],[(x+end)/2,z],[end,z]]};
  });
}

// The two rectangular cuts fall exactly on 1 m terrain subdivisions.
// Keep both jambs level and preserve the existing road bed at the join.
export function gradeMouths(read,write){
  for(const {x,z,y,into} of mouths){
    for(let offset=-4;offset<=4;offset+=4){
      const v=z+offset;
      write(x,v,y);
      write(x+4*into,v,into<0?Math.max(read(x+4*into,v),y+minCover):y+minCover);
      if(into<0)write(x+4,v,Math.min(read(x+4,v),y+3.3));
      if(into>0){
        write(x-4,v,2.93);
        for(const [u,h] of [[32,13.1],[36,15.6],[40,17.9]])write(u,v,Math.max(h,read(u,v)));
      }
    }
  }
}
export const portalTile=(x,z,d)=>mouths.some(m=>z<m.z+8&&z+d>m.z-8&&x<m.x+9&&x+d>m.x-9);
export const portalCut=(x,z)=>mouths.some(m=>Math.abs(z-m.z)<4&&(x-m.x)*m.into>0&&(x-m.x)*m.into<4);
export const portalClear=(x,z)=>mouths.some(m=>Math.abs(z-m.z)<5.2&&(x-m.x)*m.into<6&&(x-m.x)*m.into>-23);

// Eight metres of hillside taper down around the four-metre passage.
// Depth runs into the mountain, cross runs south. Use the original grid
// on all three uphill boundaries, including the higher east bank.
const lips={
  west:[0,2.23,4.22,4.91,5.18,4.75,4.31,2.72,0],
  east:[0,2.86,4.42,4.73,5.04,5.13,4.29,2.37,0]
};
function crest(m,d,s,read){
  const ground=read?read(m.x+d*m.into,m.z+s):m.y+minCover*d/4;
  if(d===4||Math.abs(s)===4)return ground;
  const t=d/4,lip=lips[m.name][s+4];
  return ground+(1-t)*lip*(1-.14*t)+.19*Math.sin(Math.PI*t)*Math.sin(s*1.7+d*m.into);
}

// Submit the brow and the weathered reveal to the same terrain batch as
// the cliff. The inner edge follows the gallery walls and roof exactly.
export function buildPortal(m,read,vertex,face){
  const point=(d,h,s,stone,shade)=>vertex(m.x+d*m.into,m.y+h,m.z+s,stone,shade);
  const strip=(a,b)=>{
    for(let i=1;i<a.length;i++){
      face(a[i-1],a[i],b[i-1]);
      face(a[i],b[i],b[i-1]);
    }
  };
  // From the left foot to the keystone. The bevel varies along the grain
  // and on each side. An inset band shades the throat in broad daylight.
  const inner=[[2,0],[2,.48],[2,1.47],[2,2.28],[2,2.86],[2,3.62],
    [4/3,3.76],[2/3,3.9],[0,exitPeak]];
  const throat=[[1.94,-.16],[1.87,.41],[1.86,1.38],[1.92,2.26],[1.76,2.81],
    [1.5,3.19],[1.06,3.49],[.55,3.71],[0,3.81]];
  const outer=[[3.02,-.27],[2.95,.42],[2.83,1.19],[2.69,1.99],[2.52,2.66],
    [2.18,3.46],[1.59,3.96],[.86,4.34],[0,4.53]];
  const rings=[[],[],[],[]],posts=[],lining=[];
  for(let i=0;i<=16;i++){
    const j=Math.min(i,16-i),sign=Math.sign(i-8),a=i*2.47+m.into*4.31;
    const [u,v]=inner[j],[r,h]=throat[j],[q,k]=outer[j];
    const wav=Math.sin(a),f=Math.cos(a*1.47);
    const s=[4,3.85,3.54,3.21,3,2.5,2,1,0][j]*sign;
    const n=Math.floor(s),l=crest(m,0,n,read),b=s===n?l:l+(crest(m,0,n+1,read)-l)*(s-n);
    // Lift the bevel over the east approach as its tread rises to the road.
    const rise=m.into<0?[0,.13,.24,.36,.41,.41,.34,.26,.22][j]:0;
    lining.push(point(.22,v*1.05-.025,u*sign*1.05,1,.14));
    rings[0].push(point(0,v,u*sign,1,.19));
    rings[1].push(point(-.46+.12*f,h+rise+.12*wav,r*sign+.102*f,1,.38+.10*wav));
    rings[2].push(point(-.86+.29*wav,k+rise+.18*f,q*sign+.21*wav,1,.74+.16*f));
    rings[3].push(point(0,b-m.y,s,Math.min(1,(4-Math.abs(s))*.65),.88));
    if(s===n)posts.push(i);
  }
  // Lap behind the local-space roof to conceal float rounding at the joint.
  strip(lining,rings[0]);
  for(let i=1;i<rings.length;i++)strip(rings[i-1],rings[i]);

  // Share every rim vertex with the uphill skin. Split the first triangle
  // at the extra bevel points so oblique views have no T-junctions.
  let prev=rings[3];
  for(let d=1;d<=4;d++){
    const row=[];
    for(let s=-4;s<=4;s++){
      const w=Math.min(1,(4-d)*.45,(4-Math.abs(s))*.65);
      row.push(point(d,crest(m,d,s,read)-m.y,s,w,1-.12*w));
    }
    if(d===1)for(let k=0;k<8;k++){
      for(let i=posts[k];i<posts[k+1];i++)face(prev[i],prev[i+1],row[k]);
      face(prev[posts[k+1]],row[k+1],row[k]);
    }else strip(prev,row);
    prev=row;
  }

  // Bedding planes exposed at the feet of the two shoulders. Sink each
  // stone into the grade, outside the walking line, even on the east ramp.
  function ledge(d,s,width,depth,rise,phase){
    const base=read(m.x+d*m.into,m.z+s)-m.y;
    const bottom=[],edge=[];
    const peak=point(d+.35*depth,base+rise,s+.14*width,1,.82);
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3+phase,b=Math.cos(a),c=Math.sin(a);
      const h=base+rise*(.68+.16*b+.12*Math.sin(phase+i*3.5));
      bottom.push(point(d+b*depth,base-rise-.28,s+c*width,1,.34));
      edge.push(point(d+depth*(.86*b+.15),h,s+.94*c*width,1,.62+.16*c));
    }
    for(let i=0;i<6;i++){
      const j=(i+1)%6;
      face(edge[i],peak,edge[j]);
      face(bottom[i],edge[i],edge[j]);
      face(bottom[i],edge[j],bottom[j]);
    }
  }
  for(const side of [-1,1]){
    const a=m.into*side;
    ledge(-.46,side*3.68,.93,.45,1.48+.56*a,a*.35);
    ledge(-.84,side*3.05,.67,.57,.67-.14*a,a*.63);
    ledge(-1.13,side*2.46,.34,.41,.27+.09*a,a*.23);
    ledge(-1.54,side*3.32,.51,.46,.32-.13*a,a*.81);
  }
}

// One spatial index for floor triangles and the unbroken rock edges. The
// broad phase is also used when rasterising the cave's weather mask.
const bin=(x,z)=>(Math.floor(z/5)*128+Math.floor(x/5));
const mix=(a,b,t)=>a.map((q,i)=>q+(b[i]-q)*t);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const centre=([a,b])=>mix(a,b,.5);
// One survey builds both visual spans and the exact walk triangles.
// The waterfall branch uses the same section, bevels and lamp spacing.
export function gallerySurvey(origin){
  const toLocal=([x,y,z])=>[origin.x-x,y-origin.y,origin.z-z];
  const cells=new Map(),spans=[],routes={},lamps=[],gems=[];
  function index(k,record,pts){
    const xs=pts.map(p=>p[0]),zs=pts.map(p=>p[2]);
    for(let j=Math.floor((Math.min(...zs)-.6)/5);j<=Math.floor((Math.max(...zs)+.6)/5);j++)
      for(let i=Math.floor((Math.min(...xs)-.6)/5);i<=Math.floor((Math.max(...xs)+.6)/5);i++){
        const key=j*128+i;
        if(!cells.has(key))cells.set(key,{walls:[],tris:[]});
        cells.get(key)[k].push(record);
      }
  }
  function triangle(a,b,c){
    const dx=b[0]-a[0],dz=b[2]-a[2],ex=c[0]-a[0],ez=c[2]-a[2],det=dx*ez-dz*ex;
    index('tris',[a,ez/det,-ex/det,-dz/det,dx/det,b[1]-a[1],c[1]-a[1]],[a,b,c]);
  }
  function wall(a,b){
    const dx=b[0]-a[0],dz=b[2]-a[2];
    index('walls',[a[0],a[2],dx,dz,1/(dx*dx+dz*dz)],[a,b]);
  }
  function floor(x,z,pad=0){
    const cell=cells.get(bin(x,z));
    if(!cell)return null;
    if(pad)for(const [ax,az,dx,dz,f] of cell.walls){
      const u=x-ax,v=z-az,t=Math.max(0,Math.min(1,(u*dx+v*dz)*f));
      if((u-t*dx)**2+(v-t*dz)**2<pad*pad)return null;
    }
    for(const [a,p,q,r,s,h,k] of cell.tris){
      const x0=x-a[0],z0=z-a[2],u=x0*p+z0*q,v=x0*r+z0*s;
      if(u>=-.00001&&v>=-.00001&&u+v<=1.00001)return a[1]+u*h+v*k;
    }
    return null;
  }
  // Sample by arc length. Keep the first and last sections coincident with
  // their neighbours, including the skew and slope of the upper loop.
  function passage(name,points,start,end,spacing,north=false,profile=null,caverns=[]){
    const line=new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(origin.x-x,0,origin.z-z)));
    line.arcLengthDivisions=north?Math.max(600,points.length*90):600;
    const len=line.getLength(),n=Math.ceil(len/1.55),rows=[],path=[];
    const y0=centre(start)[1],y1=centre(end)[1];
    const ease=name==='spine'?7:3;
    const grade=s=>s<ease?s*s/(2*ease):s<=len-ease?s-ease/2:len-ease-(len-s)**2/(2*ease);
    let socket=spacing*.53,side=1,order=0;
    for(let i=0;i<=n;i++){
      const t=i/n,s=t*len,p=line.getPointAt(t),d=line.getTangentAt(t);
      const u=grade(s)/(len-ease);
      const y=profile?profile(u,y0,y1):y0+(y1-y0)*u;
      let w=2+Math.min(1,s/6,(len-s)/6)*(.15+.18*Math.sin(s*.35)+.115*Math.sin(s*.82));
      // Continuous vaulted pockets along the straight sections. Lamp
      // sockets, ledges and collision all follow the widened cross section.
      for(const [at,r,length] of caverns){
        const v=(s-at)/length;
        if(Math.abs(v)<1)w+=r*(1-v*v)**2;
      }
      const row=i===0?start:i===n?end:[1,-1].map(sign=>[p.x-sign*d.z*w,y,p.z+sign*d.x*w]);
      if(name!=='spine'&&len-s<5)for(const a of row){
        const axis=north?0:2,mid=centre(end)[axis];
        a[axis]=mid+Math.sign(a[axis]-mid)*2;
      }
      if(i){
        const [a,b]=rows[i-1],[c,d]=row;
        triangle(a,c,d);triangle(a,d,b);
        spans.push({a,b,c,d,first:i===1,last:i===n,name,index:i});
      }
      rows.push(row);
      const mid=centre(row);path.push(mid);
      if(s>=socket&&len-s>3.4){
        const target=row[side>0?0:1],isGem=order%2===1;
        const u=mix(mid,target,1-(isGem ? .26 : .53)/dist(mid,target));
        (isGem?gems:lamps).push(u);
        if(!isGem||order%4===1)side*=-1;
        order++;socket+=spacing;
      }
    }
    routes[name]=path;
  }
  return {toLocal,floor,triangle,wall,passage,routes,spans,lamps,gems};
}

export function portalSurface(m,d,s,read){
  const i=Math.floor(d),j=Math.floor(s),u=d-i,v=s-j;
  const h=(a,b)=>crest(m,i+a,j+b,read);
  return u+v<=1?(1-u-v)*h(0,0)+u*h(1,0)+v*h(0,1):
    (u+v-1)*h(1,1)+(1-u)*h(0,1)+(1-v)*h(1,0);
}

export function createDescent(origin,lip,read){
  const {toLocal,floor,triangle,wall,passage,routes,spans,lamps,gems}=gallerySurvey(origin);
  const forkY=20.1;
  const rim=[[62,458],[66,458],[68,460],[68,464],[66,466],[62,466],[60,464],[60,460]]
    .map(([x,z])=>toLocal([x,forkY,z]));
  const hub=toLocal([64,forkY,462]);
  for(let i=0;i<rim.length;i++){
    const a=rim[i],b=rim[(i+1)%rim.length];triangle(hub,a,b);
    if(i!==0&&i!==2&&i!==6)wall(a,b);
  }
  const start=centre(lip);
  passage('spine',[[origin.x-start[0],origin.z-start[2]],[79,234],[77,244],[70,258],[73,271],
    [84,285],[81,298],[68,311],[62,324],[69,338],[78,351],[77,364],[64,376],
    [60,391],[62,405],[71,423],[70,435],[64,448],[64,458]],lip,[rim[0],rim[1]],8.6);
  const exitRow=m=>[1,-1].map(sign=>toLocal([m.x,m.y,m.z-m.into*sign*2]));
  passage('west',[[60,462],[51,462],[42,464],[33,470],[29,472],[24,472]],
    [rim[7],rim[6]],exitRow(mouths[0]),7.4);
  passage('east',[[68,462],[78,460],[88,449],[100,435],[115,421],[128,408],[139,395],[149,387],[154,384],[160,384]],
    [rim[3],rim[2]],exitRow(mouths[1]),7.1);
  for(const x of [62.55,65.45])lamps.push(toLocal([x,forkY,465.37]));
  gems.push(toLocal([64,forkY,465.68]));

  const mines=cutMines(spans,triangle,wall,lamps,gems);
  for(const s of spans){
    if(s.open!==-1)wall(s.a,s.c);
    if(s.open!==1)wall(s.b,s.d);
  }
  function mineRoof(x,z){
    for(const m of mines)if((x-m.center[0])**2+(z-m.center[2])**2<(Math.max(m.R,m.W)+.85)**2)return m.crest+.1;
    return 0;
  }
  function mouth(x,z,pad=0,reach=1.45){
    if(z> -190)return null;
    for(const m of mouths){
      const d=(origin.x-x-m.x)*m.into;
      if(d<.05&&d>=-reach&&Math.abs(origin.z-z-m.z)<2-pad)return m.y-origin.y;
    }
    return null;
  }
  // Match the two triangles of each metre of the rebuilt bank. The tunnel
  // still owns the lower layer and the threshold itself stays on the floor.
  function crown(x,z){
    for(const m of mouths){
      const d=(x-m.x)*m.into,s=z-m.z;
      if(d<=0||d>=4||Math.abs(s)>=4)continue;
      return portalSurface(m,d,s,read);
    }
    return null;
  }
  // Outside the tunnel footprint only the stone returns are solid.
  // Do not add island obstacle IDs or interfere with the ridge overhead.
  function jamb(x,y,z){
    for(const m of mouths){
      const side=Math.abs(z-m.z); if(side<1.64||side>5.18)continue;
      const d=(x-m.x)*m.into;
      if(d<-.72||d>3.7||y<m.y-1.1||y>m.y+4.5)continue;
      if(side<3.42||d>.06&&side<4.85)return true;
    }
    return false;
  }
  function blocked(x,y,z){
    if(z> -42||z< -287)return false;
    if(insideMineProp(mines,x,y,z))return true;
    for(const p of lamps)if(Math.abs(p[2]-z)<.5&&y>p[1]-.7&&y<p[1]+2.95&&
      (x-p[0])**2+(z-p[2])**2<.50**2)return true;
    return false;
  }
  return {origin,mines,mineRoof,floor,spans,hub,rim,routes,lamps,gems,mouth,crown,jamb,blocked};
}
