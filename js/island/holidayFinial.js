// Two stamped half-shells with folded rays and inset warm glass. Coordinates
// here are in the star's frame. Everything joins the existing tree batches.
import * as THREE from 'three';

export function addFinial(pack,lit,low) {
  const bins=new Map();
  const gilt=0xffca62, edge=0xffe594, bronze=0x965423;
  const glass=0xffd379, hot=0xfff6cf;
  // Clockwise in the XY plane, with each fold mirrored across its ridge.
  const polar=(i,r,z)=>[Math.sin(i*Math.PI/5)*r,Math.cos(i*Math.PI/5)*r,z];
  const face=(metal,flip,a,b,c,d)=>{
    let v=bins.get(metal);
    if(!v)bins.set(metal,v=[]);
    if(flip)v.push(...a,...c,...b);
    else v.push(...a,...b,...c);
    if(d) {
      if(flip)v.push(...a,...d,...c);
      else v.push(...a,...c,...d);
    }
  };
  for(let i=0;i<10;i+=2) {
    for(const hand of [1,-1]) {
      const j=i+hand;
      // A narrow band of amber glass also reads when seen edge-on.
      const p=z=>polar(i,1.11,z), v=z=>polar(j,.465,z);
      for(const s of [1,-1]) {
        const flip=hand===s;
        const quad=(m,a,b,c,d)=>face(m,flip,a,b,c,d);
        const a=p(s*.035), b=v(s*.065);
        quad(bronze,a,p(s*.011),v(s*.024),b);
        if(s===1)quad(glass,p(.011),p(-.011),v(-.024),v(.024));
        const tip=polar(i,1.017,s*.085), notch=polar(j,.426,s*.113);
        if(low)quad(gilt,tip,a,b,notch);
        else {
          const t=polar(i,1.054,s*.093),n=polar(j,.442,s*.124);
          quad(edge,t,a,b,n);
          quad(bronze,tip,t,n,notch);
        }
        const hub=[0,0,s*.325];
        const at=(u,w,d=0)=>[tip[0]*u+notch[0]*w,tip[1]*u+notch[1]*w,
          hub[2]*(1-u-w)+tip[2]*u+notch[2]*w+s*d];
        const border=(m,A,B,C,D,E,F)=>{
          quad(m,A,B,E,D);quad(m,B,C,F,E);quad(m,A,D,F,C);
        };
        // The backs of the prismatic lenses sit below a burnished lip.
        const rim=[at(.137,.049),at(.786,.048),at(.078,.454)];
        border(hand*s>0?0xf1ac40:0xffdc7a,hub,tip,notch,...rim);
        if(low)face(glass,flip,...rim);
        else {
          const bevel=[at(.159,.077,.009),at(.727,.074,.009),at(.109,.395,.009)];
          const lens=[at(.179,.091,-.007),at(.687,.091,-.007),at(.125,.354,-.007)];
          border(edge,...rim,...bevel);
          border(bronze,...bevel,...lens);
          face(glass,flip,...lens);
          // A tiny four-point piercing in each spandrel.
          const hole=(u,w)=>at(.112+u,.60+w,.003);
          const A=hole(.06,-.06),B=hole(.009,.017),C=hole(-.013,.114),D=hole(-.018,.039);
          const E=hole(-.06,.06),F=hole(-.009,-.017),G=hole(.013,-.114),H=hole(.018,-.039);
          const rays=[A,B,C,D,E,F,G,H], center=hole(0,0);
          for(let k=0;k<8;k++)face(hot,flip,center,rays[k],rays[(k+1)%8]);
        }
      }
    }
  }

  // Raised double-sided bezel and a bevel-cut central crystal.
  for(const s of [1,-1]){
    const ring=(r,z)=>Array.from({length:10},(_,k)=>polar(k,r,s*z));
    let prev=ring(.178,.194);
    const lips=low ? [[.168,.33,gilt],[.124,.35,edge]] :
      [[.178,.306,bronze],[.16,.33,edge],[.145,.323,bronze],[.126,.353,gilt]];
    for(const [r,z,c] of lips){
      const next=ring(r,z);
      for(let i=0;i<10;i++){
        const j=(i+1)%10;
        face(c,s>0,prev[i],prev[j],next[j],next[i]);
      }
      prev=next;
    }
    for(let i=0;i<10;i++){
      face(i%2?hot:glass,s>0,[0,0,s*.409],prev[i],prev[(i+1)%10]);
    }
  }
  for(const [c,p] of bins){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.computeVertexNormals();g.rotateY(.2);g.translate(0,11.83,0);
    if(c===glass||c===hot)lit(g,c,30);
    else pack(g,c,.69,c===edge ? .21 : .36,c===bronze ? .08 : .34);
  }
  // The flared ferrule grips the tree leader and overlaps the lower notch.
  const profile=low ? [[.073,11.19],[.052,11.32],[.091,11.426]] :
    [[.081,11.19],[.081,11.212],[.064,11.218],[.045,11.303],
      [.047,11.333],[.077,11.355],[.084,11.378],[.088,11.426]];
  const socket=new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),low?8:14);
  socket.normalizeNormals();
  pack(socket,gilt,.69,.31,.19);
}
