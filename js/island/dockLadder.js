// One ladder for salt and fresh water. +v faces the swimmer, u runs along
// the dock edge. The mounting plane follows the same record as the grab.
import * as T from 'three';
import { LIB_ID } from './libTex.js';
import { dockRungLayout } from '../ladderMotion.js';

export function dockLadderFaces({rung:[x,z],out:[ox,oz],yTop},waterY,quad) {
  const {datum,spacing}=dockRungLayout(yTop);
  const count=1+Math.ceil((datum-waterY+.98)/spacing);
  const bottom=datum-(count-1)*spacing-.17;
  const point=(u,y,v)=>[x+oz*u+ox*v,y,z-ox*u+oz*v];
  const iron=0x424e50, bronze=0x9a622f, brass=0xe8b55f;
  const crown=[0xb57739,0xd69849,0xf7d17b,0xf7d17b,0xd69849,0xb57739];
  const band=(a,b,kind,color)=>{
    for(let j=0;j<4;j++){
      const next=(j+1)%4;
      const tint=j===2 ? (kind==='iron'?0x283435:0x99602c) : color;
      quad(kind,tint,a[j],b[j],b[next],a[next]);
    }
  };
  for(const u of [-.42,.42]){
    // Sweep the return as a continuous tube. The bend shares edges with
    // both straight legs, even in the distant fishing pier proxy.
    const ring=(h,v,t=0,r=.051)=>[[-r,r],[r,r],[r,-r],[-r,-r]]
      .map(([du,d])=>point(u+du,h+Math.sin(t)*d,v+Math.cos(t)*d));
    const shoulder=yTop+.49, radius=.245;
    let prev=ring(bottom,0);
    quad('iron',iron,...prev.slice().reverse());
    const join=(next,kind,tint)=>{ band(next,prev,kind,tint);prev=next; };
    join(ring(shoulder,0),'iron',iron);
    for(let i=1;i<=6;i++){
      const t=Math.PI*i/6;
      join(ring(shoulder+radius*Math.sin(t),radius*(Math.cos(t)-1),t),'brass',crown[i-1]);
    }
    join(ring(yTop+.042,-2*radius,Math.PI),'iron',iron);
    // Flanged socket sits in the planking. The short strap under the lip
    // ties the outer stile back to the fascia without crossing the steps.
    const seat=ring(yTop+.046,-2*radius,0,.093);
    band(seat,ring(yTop-.054,-2*radius,0,.093),'brass',bronze);
    quad('brass',brass,...seat);
    for(const d of [-.065,.065]){
      const stud=(x,z)=>point(u+d+x,yTop+.049,-2*radius+d+z);
      quad('iron',iron,stud(-.021,0),stud(0,.021),stud(.021,0),stud(0,-.021));
    }
    const strap=v=>[[-.048,-.055],[.048,-.055],[.048,.055],[-.048,.055]]
      .map(([du,h])=>point(u+du,yTop-.28+h,v));
    band(strap(-.045),strap(-.43),'iron',iron);
  }
  for(let i=0;i<count;i++){
    const y=datum-i*spacing;
    const end=u=>[[.041,.049],[-.041,.049],[-.041,-.049],[.041,-.049]]
      .map(([h,v])=>point(u,y+h,v));
    const a=end(-.42),b=end(.42),faces=[[0xc98b42,0xbc8140,0xcd934e][i%3],0x785333,bronze,0xf6cd82];
    for(let j=0;j<4;j++){
      const next=(j+1)%4;
      quad('brass',faces[j],a[j],a[next],b[next],b[j]);
    }
  }
}

// The island Kit and Crimson Wharf use vertex colour. Gilly's pier feeds
// the same faces straight to its existing brass and iron material batches.
export function dockLadderGeometry(stations,waterY) {
  const positions=[],colors=[],paint=new T.Color();
  function quad(kind,color,a,b,c,d){
    paint.setHex(color);
    for(const p of [a,b,c,a,c,d]){
      positions.push(...p);
      colors.push(paint.r,paint.g,paint.b);
    }
  }
  for(const station of stations)dockLadderFaces(station,waterY,quad);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geometry.computeVertexNormals();
  return geometry;
}

export function addDockLadder(kit,station,waterY) {
  kit.add(dockLadderGeometry([station],waterY),0xffffff,{mat:20+LIB_ID.iron,keepPaint:true,outline:false});
}
