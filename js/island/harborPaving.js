// One outdoor bed. No overlays on shopfronts, doors, stairs or timber.
import * as THREE from 'three';
import { PLAZA_EXT } from './village.js';
import { COURT, courtY } from '../tavern/parcel.js';
const cobble=0xc9bfae;

// Register a strip along local +x. The signed cross offset is -local z.
// Reuse the foot deck index for player, crew, pets and camera probes.
function strip(h,id,a,b,c,d,height){
  const {T,addDeck}=h,z=(c+d)/2,w=(d-c)/2;
  const ends=[T(a,z),T(b,z)], [x0,z0]=T(a,c),[x1,z1]=T(b,d);
  addDeck({id,hw:w+.00001,path:ends,ps:[0,b-a],
    bb:[Math.min(x0,x1)-.00001,Math.max(x0,x1)+.00001,Math.min(z0,z1)-.00001,Math.max(z0,z1)+.00001],
    yAt:s=>height(a+s,z), yAtO:(s,o)=>height(a+s,z-o)});
}

export function buildHarborPaving(h) {
  const {k,T,PV}=h, Y=PV.STREET_Y, {bwY}=PV;
  const points=[];
  function quad(a,b,c,d){
    for(const [x,z,y] of [a,b,c,a,c,d]){
      const [wx,wz]=T(x,z);points.push(wx,y,wz);
    }
  }
  function flush(mat,col){
    if(!points.length)return;
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));
    g.computeVertexNormals();
    k.add(g,col,{mat,outline:false});
    points.length=0;
  }
  // Keep the original public deck IDs; these invisible indices now sample
  // the one continuous outdoor bed, not another visual layer.
  strip(h,'kraken_frontage',99,103,-22,-6,(x,z)=>courtY(x,z));
  const cuts=[99,100,106.88,116,120];
  for(let i=1;i<cuts.length;i++){
    const a=cuts[i-1],b=cuts[i];
    if(a<116)strip(h,'fork_return_'+i,a,b,-6,-4,(x,z)=>courtY(x,z));
    strip(h,'fork_'+i,a,b,-4,0,(x,z)=>courtY(x,z));
  }
  k.detail('harbor_east_landing',()=>{
    for(const [a,b,c,d,A,B,C,D] of COURT)quad([a,c,A],[a,d,C],[b,d,D],[b,c,B]);
    flush(10,cobble);
    // Vertical reveals only on the exposed edges.
    for(const [a,b,c,d,A,B,C,D] of COURT){
      const side=(p,q)=>quad(q,p,[p[0],p[1],1.4],[q[0],q[1],1.4]);
      if(c===-42)side([b,c,B],[a,c,A]);
      if(b===133||b===141||b===122 && c>=-4)side([b,d,D],[b,c,B]);
      if(d===4||a===122&&d===-4)side([a,d,C],[b,d,D]);
    }
    flush(11,0x95897a);
  });
  const detail=(id,fn)=>k.detail('harbor_'+id,fn);
  if(PV.VILLAGE_ON)detail('village_quay',()=>{
    const {lx0:a,lx1:b,lz1:c}=PLAZA_EXT;
    // Cut at the actual boardwalk grade break. Interpolate each stone bed
    // on its two triangles so the deck follows the draw mesh even sideways.
    const stop=PV.BOARDWALK.lxS, n=Math.ceil((stop-a)/2), pitch=(stop-a)/n;
    const y=(x,z)=>{
      const v=1-z/c;
      if(x>=stop)return Y+(bwY(stop)-Y)*v;
      const p=a+Math.floor((x-a)/pitch)*pitch, u=(x-p)/pitch;
      return Y+(bwY(p+pitch)-Y)*Math.min(u,v)+(bwY(p)-Y)*Math.max(0,v-u);
    };
    strip(h,'village_quay',a,b,c,0,y);
    for(let i=0;i<=n;i++){
      const u=i===n?stop:a+i*pitch,v=i===n?b:a+(i+1)*pitch;
      quad([u,c,Y],[u,0,y(u,0)],[v,0,y(v,0)],[v,c,Y]);
    }
    flush(10,cobble);
  });
}
