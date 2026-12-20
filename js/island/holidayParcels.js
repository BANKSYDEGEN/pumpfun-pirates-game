import * as THREE from 'three';

// x, z, width, depth, lid height above ground, yaw in degrees, paper + silk.
// The small outer parcels are optional. The rest stay put at both settings.
const PARCELS = [
  [-.67, 1.46,.78,.68,.73, -9,0], [ .32, 1.27,.70,.73,.80, 15,1],
  [ .95, 1.91,.94,.48,.41, 26,2], [1.52,  .66,.62,.78,.65,-10,3],
  [1.40, -.47,.78,.87,.71, 28,0], [ .67,-1.50,.68,.59,.76, 18,2],
  [-.37,-1.58,.91,.61,.54, -7,4], [-1.48,-.74,.69,.87,.76,-12,1],
  [-1.51, .41,.74,.82,.59, -5,5], [-.30, 2.20,.71,.45,.38,  0,6],
  [2.04,-1.06,.44,.44,.35, 12,6], [-1.33,-1.69,.66,.58,.33,13,0],
  [-1.80,1.34,.47,.47,.38,-23,4]
];
const COLORS = [
  [0x9b2032,0xf8ca74], [0x12594a,0xffd491], [0x233f60,0xeac481],
  [0xe7ca94,0xaf2034], [0x6f2438,0xf6dda9], [0xb42e32,0xf6e1be], [0xcca263,0x156347]
];

// The two surfaces are folded into the tree's existing solid batch.
function surface() {
  const p=[], rgb=[], idx=[], tint=new THREE.Color();
  function point(x,y,z,k=1) {
    rgb.push(tint.r*k,tint.g*k,tint.b*k);
    return p.push(x,y,z)/3-1;
  }
  function quad(a,b,c,d) { idx.push(a,b,c,a,c,d); }
  function finish(pack,metal,rough) {
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
    g.setIndex(idx);
    g.computeVertexNormals();
    pack(g,0xffffff,metal,rough);
  }
  return { tint,point,quad,idx,finish };
}

export function addParcels(pack,low) {
  const paper=surface(), silk=surface();
  for(let i=0;i<(low?9:PARCELS.length);i++) {
    const [px,pz,w,d,h,yaw,key]=PARCELS[i], [wrap,bow]=COLORS[key];
    paper.tint.setHex(wrap);
    silk.tint.setHex(bow);
    const angle=yaw*Math.PI/180, co=Math.cos(angle), si=Math.sin(angle);
    const local=(s,x,y,z,k)=>s.point(px+co*x+si*z,y,pz+co*z-si*x,k);
    const a=w*.5,b=d*.5,f=Math.min(w,d), lip=h-Math.min(.10,h*.148);

    // A recessed seam, folded lower edge and narrow bevel on each lid.
    // Split the corners so flat wrapping paper keeps its crisp edges.
    const levels=low ? [[0,0,.60],[lip,0,.94],[lip,.014,.72],[h,.014,1.06]]
      : [[0,0,.45],[.07,0,.80],[lip-.023,0,1],[lip,0,.45],
        [lip,.014,.75],[h-.012,.014,1.04],[h,.003,1.08]];
    const corners=[[-1,1],[1,1],[1,-1],[-1,-1]];
    function edge(j,y,t,k) {
      const [u,v]=corners[j%4];
      return local(paper,u*(a+t),y,v*(b+t),k);
    }
    for(let j=0;j<4;j++){
      let left,right;
      for(const layer of levels){
        const l=edge(j,...layer), r=edge(j+1,...layer);
        if(left!==undefined) paper.quad(left,right,r,l);
        left=l;right=r;
      }
    }
    paper.quad(...[0,1,2,3].map(j=>edge(j,...levels[levels.length-1])));
    paper.quad(...[3,2,1,0].map(j=>edge(j,...levels[0])));
    // A narrow foil line just above the lid seam on the jewel-tone papers.
    if(!low && (key<3 || key===4)){
      const foil=(j,y)=>{
        const [u,v]=corners[j%4];
        return local(silk,u*(a+.015),y,v*(b+.015),.75);
      };
      for(let j=0;j<4;j++)
        silk.quad(foil(j,lip+.011),foil(j+1,lip+.011),foil(j+1,lip+.017),foil(j,lip+.017));
    }

    // One continuous strip turns over each edge, following the overhang.
    // The second strip runs just above the first at the crossing.
    const band=.071*f;
    for(const across of [false,true]){
      let last;
      const rise=across ? .009 : .005;
      const end=low?[[0,.006,.65],[h-.012,.019,.93],[h+rise,.004,1.05]]
        : [[0,.004,.52],[lip-.022,.004,.99],[lip,.018,.79],[h-.012,.018,1],[h+rise,.004,1.07]];
      for(const side of [1,-1]){
        for(const [y,offset,k] of side>0 ? end : end.slice().reverse()){
          const r=(across?a:b)+offset;
          const v=across?local(silk,-side*r,y,-band,k):local(silk,-band,y,side*r,k);
          if(across) local(silk,-side*r,y,band,k);
          else local(silk,band,y,side*r,k);
          if(last!==undefined) silk.quad(last,last+1,v+1,v);
          last=v;
        }
      }
    }

    // Bias-cut loops with a slight twist, two forked ends and a rolled knot.
    // Form each one about its own tie before rotating it on the lid.
    const rot=.36*Math.sin(i*4.13+.5), c=Math.cos(rot), s=Math.sin(rot);
    const tie=(x,y,z,k)=>local(silk,f*(x*c+z*s),h+.011+f*y,f*(z*c-x*s),k);
    const loop=low?[[.02,.06],[.18,.188],[.29,.158],[.30,.061],[.20,.025],[.03,.045]]
      : [[.02,.06],[.09,.13],[.15,.176],[.208,.191],[.255,.181],[.294,.152],
        [.308,.116],[.303,.078],[.278,.046],[.218,.023],[.135,.020],[.036,.045]];
    for(const side of [-1,1]){
      let last;
      for(const [x,y] of loop){
        const offset=(side<0 ? .07 : -.17)*x, t=.055+.054*x;
        const v=tie(side*x,y+.012*side,offset-side*t,.78);
        tie(side*x,y-.012*side,offset+side*t,1.09);
        if(last!==undefined) silk.quad(last,last+1,v+1,v);
        last=v;
      }
      const tip=(u,v,y)=>tie(side*(.62*u+.78*v),y,side*(.78*u-.62*v),.96);
      const start=tip(.025,-.045,.033);
      tip(.025,.045,.033); tip(.21,.052,.032); tip(.21,-.052,.032);
      tip(.409,-.056,.009); tip(.353,0,.004); tip(.409,.056,.009);
      silk.quad(start,start+1,start+2,start+3);
      silk.quad(start+3,start+2,start+6,start+5);
      silk.idx.push(start+3,start+5,start+4);
    }
    const n=low?4:7, knotY=low ? .048 : .043;
    let first;
    for(let j=0;j<n;j++){
      const t=2*Math.PI*j/n;
      for(const x of [-.062,.062]){
        const v=tie(x,knotY+.057*Math.cos(t),.069*Math.sin(t),.89+.16*Math.cos(t));
        if(!j && x<0) first=v;
      }
    }
    for(let j=0;j<n;j++){
      const u=first+2*j,v=first+2*((j+1)%n);
      silk.quad(u,v,v+1,u+1);
      if(j>0&&j<n-1) silk.idx.push(first,u+2,u,first+1,u+1,u+3);
    }
  }
  paper.finish(pack,0,.73);
  silk.finish(pack,.32,.29);
}
