// The south-cut survey is in island metres. All generated geometry, walk
// triangles and lamp sockets share the original, half-turned vault frame.
import * as THREE from 'three';
import {cutMines,insideMineProp} from './skullMines.js';

const Z=472;
export const capLip=4.75,capRise=2.85;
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
      write(x+4*into,v,into<0?Math.max(read(x+4*into,v),y+capLip+capRise):y+capLip+capRise);
      if(into<0)write(x+4,v,Math.min(read(x+4,v),y+3.3));
      if(into>0){
        write(x-4,v,2.93);
        for(const [u,h] of [[32,13.1],[36,15.6],[40,17.9]])write(u,v,Math.max(h,read(u,v)));
      }
    }
  }
}
export const portalTile=(x,z,d)=>mouths.some(m=>z<m.z+8&&z+d>m.z-8&&x<m.x+9&&x+d>m.x-9);
export const portalCut=(x,z)=>mouths.some(m=>Math.abs(z-m.z)<2&&(x-m.x)*m.into>0&&(x-m.x)*m.into<4);
export const portalClear=(x,z)=>mouths.some(m=>Math.abs(z-m.z)<5.2&&(x-m.x)*m.into<6&&(x-m.x)*m.into>-23);

// One spatial index for floor triangles and the unbroken rock edges. The
// broad phase is also used when rasterising the cave's weather mask.
const bin=(x,z)=>(Math.floor(z/5)*128+Math.floor(x/5));
const mix=(a,b,t)=>a.map((q,i)=>q+(b[i]-q)*t);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
const centre=([a,b])=>mix(a,b,.5);
export function createDescent(origin,lip){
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
  const forkY=20.1;
  const rim=[[62,458],[66,458],[68,460],[68,464],[66,466],[62,466],[60,464],[60,460]]
    .map(([x,z])=>toLocal([x,forkY,z]));
  const hub=toLocal([64,forkY,462]);
  for(let i=0;i<rim.length;i++){
    const a=rim[i],b=rim[(i+1)%rim.length];triangle(hub,a,b);
    if(i!==0&&i!==2&&i!==6)wall(a,b);
  }
  // Sample by arc length. Keep the first and last sections coincident with
  // their neighbours, including the skew and slope of the upper loop.
  function passage(name,points,start,end,spacing){
    const line=new THREE.CatmullRomCurve3(points.map(([x,z])=>new THREE.Vector3(origin.x-x,0,origin.z-z)));
    line.arcLengthDivisions=600;
    const len=line.getLength(),n=Math.ceil(len/1.55),rows=[],path=[];
    const y0=centre(start)[1],y1=centre(end)[1];
    const ease=name==='spine'?7:3;
    const grade=s=>s<ease?s*s/(2*ease):s<=len-ease?s-ease/2:len-ease-(len-s)**2/(2*ease);
    let socket=spacing*.53,side=1,order=0;
    for(let i=0;i<=n;i++){
      const t=i/n,s=t*len,p=line.getPointAt(t),d=line.getTangentAt(t);
      const y=y0+(y1-y0)*grade(s)/(len-ease);
      const w=2+Math.min(1,s/6,(len-s)/6)*(.15+.18*Math.sin(s*.35)+.115*Math.sin(s*.82));
      const row=i===0?start:i===n?end:[1,-1].map(sign=>[p.x-sign*d.z*w,y,p.z+sign*d.x*w]);
      if(name!=='spine'&&len-s<5)for(const a of row){
        const endZ=centre(end)[2]; a[2]=endZ+Math.sign(a[2]-endZ)*2;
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
  // On top of a cut the stone lintel replaces the removed terrain.
  function crown(x,z){
    for(const m of mouths){
      if(Math.abs(z-m.z)>2)continue;
      const d=(x-m.x)*m.into;
      if(d>0&&d<4)return m.y+capLip+capRise*d/4;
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
