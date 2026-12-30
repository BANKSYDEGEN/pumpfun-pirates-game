// The ground shader reads position in the island frame. Keep X/Z fixed in
// that frame during excavation, so neither the ripples nor the paint drift.
import * as T from 'three';
import { createCoffer, prepareCoffer } from './digChest.js';

const R=1.9, TAU=Math.PI*2;
const ramp=(a,b,t)=>{const v=Math.min(1,Math.max(0,(t-a)/(b-a)));return v*v*(3-2*v)};

// The two cuts start at blade contact. Lose height in place, leaving a
// shallow bank of displaced earth at the sides of the coffer.
export function excavation(t){
  return .38*ramp(.4,.79,t)+.62*ramp(1.03,1.54,t);
}

// Two shallow intersecting spade cuts with raised spoil at their edges.
function spade(x,z,seed){
  const a=.14*Math.sin(seed)+.09;
  const u=x*Math.cos(a)+z*Math.sin(a),v=z*Math.cos(a)-x*Math.sin(a);
  const edge=Math.min(Math.abs(v-.78*u+.024*Math.sin(x*10)),Math.abs(v+.81*u+.03*Math.sin(z*8)));
  return (1-ramp(.53,.84,Math.hypot(u,v)))*(1-ramp(.025,.147,edge));
}
function relief(x,z,seed) {
  const a=Math.atan2(z,x),r=Math.hypot(x,z)/R;
  const edge=1-.043*Math.sin(a*3+seed)-.062*Math.cos(5*a-seed)+.033*Math.sin(9*a+seed);
  const u=r/edge;
  const ridges=.048*Math.sin(7*x-2*z+seed)*Math.cos(4*z+seed)
    +.031*Math.sin(12*z+3*x-seed)+.019*Math.cos(x*17+z*13);
  const height=.766*(1-ramp(.18,1.055,u))+.043*Math.sin(4*x+seed)*Math.sin(z*5.4)-.089*spade(x,z,seed);
  return height*(1-ramp(.84,1.02,u))+(ridges+.077*Math.cos(a*3+seed))*ramp(.03,.38,u)*(1-ramp(.68,1.09,u));
}

export function digRise(x,z,seed,cut){
  if(Math.abs(x)>2.37||Math.abs(z)>2.37||x*x+z*z>5.62)return 0;
  const r=Math.hypot(x,z),a=Math.atan2(z,x);
  const lip=1.29+.16*Math.cos(2*a)+.12*Math.sin(4*a+seed)+.072*Math.cos(7*a-seed);
  const berm=(.115+.072*Math.sin(3*a+seed)+.05*Math.cos(7*a))*(1-ramp(.026,.484,Math.abs(r-lip)));
  return Math.max(.0,relief(x,z,seed)*(1-cut)+cut*(.044*(1-ramp(.69,1.22,r))+berm));
}

// Retain just the local triangles while sampling. A streamed chunk may be
// replaced by the terrain editor, the near LOD or the compact phone grid.
function faces(g,x,z,out){
  const a=g?.attributes,idx=g?.index?.array;
  if(!idx||!a.aW0||!a.aW1||!a.color)return;
  const P=a.position.array;
  for(let j=0;j<idx.length;j+=3){
    const i=idx[j],k=idx[j+1],l=idx[j+2];
    const ax=P[i*3]-x,bx=P[k*3]-x,cx=P[l*3]-x;
    if(Math.min(ax,bx,cx)>2.6||Math.max(ax,bx,cx)<-2.6)continue;
    const az=P[i*3+2]-z,bz=P[k*3+2]-z,cz=P[l*3+2]-z;
    if(Math.min(az,bz,cz)>2.6||Math.max(az,bz,cz)<-2.6)continue;
    const det=(bz-cz)*(ax-cx)+(cx-bx)*(az-cz);
    if(Math.abs(det)<1e-7)continue; // vertical LOD skirts
    out.push({a,i,k,l,cx,cz,ux:(bz-cz)/det,uz:(cx-bx)/det,vx:(cz-az)/det,vz:(ax-cx)/det});
  }
}

function readBed(tris,x,z,bed,t){
  for(const f of tris){
    const dx=x-f.cx,dz=z-f.cz;
    const u=dx*f.ux+dz*f.uz,v=dx*f.vx+dz*f.vz,w=1-u-v;
    if(Math.min(u,v,w)<-.00001)continue;
    const {a,i,k,l}=f;
    function mix(attr,first,n=attr.itemSize,offset=0){
      const p=attr.array,s=attr.itemSize;
      for(let j=0;j<n;j++)bed[t+first+j]=p[s*i+j+offset]*u+p[s*k+j+offset]*v+p[s*l+j+offset]*w;
    }
    mix(a.position,0,1,1);mix(a.normal,1);mix(a.color,4);mix(a.aW0,7);mix(a.aW1,11);
    return true;
  }
  return false;
}

// One indexed ground patch. It shares textures, shadowing and weather
// with the exact chunk under it. Only the pile relief and cavity shade vary.
export function createDigSand(d,terrainMat,low,chunks,grid,H,paint){
  const slices=low?36:64,rings=low?14:23,size=1+slices*rings,seed=Number(d.id.slice(3))*.813;
  const geo=new T.BufferGeometry(),indices=[],bed=new Float32Array(size*15);
  const attr=(name,n)=>{const v=new T.BufferAttribute(new Float32Array(size*n),n);geo.setAttribute(name,v);return v};
  const pos=attr('position',3),color=attr('color',3),surface=attr('aMat',1),w0=attr('aW0',4),w1=attr('aW1',4);
  const shape=new Float32Array(size*4),groove=new Float32Array(size),hollow=new Float32Array(size);
  const vert=(i,x,z)=>{
    pos.setXYZ(i,d.x+x,d.y,d.z+z);surface.setX(i,13);
    const r=Math.hypot(x,z);
    const edge=ramp(1.78,2.53,r);
    const crease=spade(x,z,seed);
    groove[i]=crease;
    hollow[i]=ramp(.96,1.45,r)*(1-ramp(1.45,2.17,r));
    shape.set([digRise(x,z,seed,0),digRise(x,z,seed,1),edge,0],i*4);
  };
  vert(0,0,0);
  for(let j=1;j<=rings;j++)for(let s=0;s<slices;s++){
    const a=TAU*(s+.5*(j%2))/slices,r=2.54*j/rings;
    const i=1+(j-1)*slices+s,next=1+(j-1)*slices+(s+1)%slices;
    vert(i,r*Math.cos(a),r*Math.sin(a));
    if(j===1)indices.push(0,next,i);
    else {
      const prev=i-slices,pnext=next-slices;
      if(j%2)indices.push(prev,pnext,i,pnext,next,i);
      else indices.push(prev,next,i,prev,pnext,next);
    }
  }
  geo.setIndex(indices);
  const mesh=new T.Mesh(geo,terrainMat);
  const strata=terrainMat?.name==='Island ground';
  mesh.receiveShadow=!low;mesh.name='excavated beach';
  const span=grid.G*grid.CH;
  const cells=chunks.filter(c=>Math.abs(d.x-grid.X0-(c.ci+.5)*span)<span*.5+2.6&&
                                 Math.abs(d.z-grid.Z0-(c.cj+.5)*span)<span*.5+2.6);
  const last=cells.map(()=>-1);
  const seat=new T.Vector3(),up=new T.Vector3(0,1,0),tilt=new T.Quaternion();
  let cut=-1,bearing=0;
  function fit(){
    // Fit the timber floor to the slope beneath the footprint. Clamp tilt
    // and pack sand under exposed downhill corners of irregular banks.
    let sx=0,sz=0,r2=0,sum=0,count=0;
    for(let i=0;i<size;i++){
      const x=pos.getX(i)-d.x,z=pos.getZ(i)-d.z,r=x*x+z*z;
      if(r>1.12)continue;
      const dh=bed[15*i]-bed[0];
      sx+=x*dh;sz+=z*dh;r2+=r;sum+=dh;count++;
    }
    const f=Math.min(2/r2,.205/Math.max(.00001,Math.hypot(sx,sz)));
    seat.set(sx*f,bed[0]+.45*sum/count,sz*f);
    tilt.setFromUnitVectors(up,new T.Vector3(-seat.x,1,-seat.z).normalize());
  }
  function update(amount,angle=0){
    let changed=cut<0;
    for(let j=0;j<cells.length;j++){
      const id=cells[j].mesh.geometry?.id;
      if(id!==last[j]){last[j]=id;changed=true;}
    }
    if(!changed&&amount===cut&&angle===bearing)return;
    if(angle!==bearing||cut<0){
      bearing=angle;
      const c=Math.cos(angle),s=Math.sin(angle);
      for(let i=0;i<size;i++){
        const x=pos.getX(i)-d.x,z=pos.getZ(i)-d.z;
        const dist=Math.max(Math.abs(c*x-s*z)-.872,Math.abs(s*x+c*z)-.55);
        shape[4*i+3]=1-ramp(-.026,.53,dist);
      }
    }
    if(changed){
      const tris=[],weights=new Float32Array(8),tint=new Float32Array(3);
      for(const c of cells)faces(c.mesh.geometry,d.x,d.z,tris);
      for(let i=0;i<size;i++){
        const t=i*15,x=pos.getX(i),z=pos.getZ(i);
        if(!readBed(tris,x-d.x,z-d.z,bed,t)){
          const y=H(x,z);paint(x,z,y,weights,tint);
          bed[t]=y;bed[t+1]=bed[t+3]=0;bed[t+2]=1;bed.set(tint,t+4);bed.set(weights,t+7);
        }
        w0.array.set(bed.subarray(t+7,t+11),4*i);
        w1.array.set(bed.subarray(t+11,t+15),4*i);
      }
      fit();w0.needsUpdate=w1.needsUpdate=true;
    }
    cut=amount;
    for(let i=0;i<size;i++){
      const t=15*i,j=i*4,edge=shape[j+2],contact=shape[j+3]*cut;
      const rise=shape[j]*(1-cut)+shape[j+1]*cut;
      const x=pos.getX(i)-d.x,z=pos.getZ(i)-d.z;
      const floor=seat.y+seat.x*x+seat.z*z;
      const fill=Math.max(0,floor-bed[t]-.021)*contact;
      const ao=.86*contact+.13*hollow[i]+.60*groove[i]*(1-cut);
      const shade=strata?1:1-Math.min(.91,ao);
      if(strata)surface.setX(i,13+Math.min(.91,ao));
      color.setXYZ(i,bed[t+4]*shade,bed[t+5]*shade,bed[t+6]*shade);
      pos.setY(i,bed[t]+rise+fill+.012-.062*edge);
    }
    surface.needsUpdate=pos.needsUpdate=true;
    if(changed||!strata)color.needsUpdate=true;
    geo.computeVertexNormals();
    const normal=geo.attributes.normal;
    for(let i=0;i<size;i++){
      const t=15*i,j=4*i;
      const blend=1-ramp(.01,.15,shape[j]*(1-cut)+shape[j+1]*cut);
      for(let k=0;k<3;k++)normal.array[i*3+k]+=(bed[t+k+1]-normal.array[i*3+k])*blend;
    }
    geo.normalizeNormals();geo.computeBoundingSphere();
  }
  update(0);
  return {
    mesh,seed,update,seat,tilt,
    get cut(){return cut},
    get center(){return bed[0]},
    get soilColor(){return new T.Color().fromArray(bed,4).multiplyScalar(.72).getHex()}
  };
}

// Keep each site's original animation clock. The chest takes its bearing
// once, from the person digging, so the lid opens away from their face.
export function createDigSite(d,terrainMat,low,chunks,grid,H,paint){
  const grp=new T.Group(),sand=createDigSand(d,terrainMat,low,chunks,grid,H,paint);
  grp.name='buried site '+d.id;grp.userData.noFreeze=true;
  grp.add(sand.mesh);
  let model=null,started=false,bearing=0,ready=false;
  function show(t,viewer){
    if(t<0){
      if(model)model.chest.visible=false;
      started=false;sand.update(0);
      if(!ready&&viewer&&(viewer.x-d.x)**2+(viewer.z-d.z)**2<45*45)ready=!!prepareCoffer(low);
      return;
    }
    const cut=excavation(t);
    if(!model){
      model=createCoffer(low);grp.add(model.chest);
    }
    const {chest,lid}=model;
    if(!started){
      const x=(viewer?.x??d.x)-d.x,z=(viewer?.z??d.z+1)-d.z;
      bearing=Math.atan2(x,z);
      started=true;
    }
    sand.update(cut,bearing);
    chest.quaternion.copy(sand.tilt);chest.rotateY(bearing);
    const rise=ramp(.63,1.49,t);
    chest.position.set(d.x,sand.seat.y-1.42+1.437*rise-.025*ramp(1.49,1.59,t),d.z);
    chest.visible=rise>.015;
    lid.rotation.x=-1.87*ramp(1.60,2.11,t)+.049*ramp(2.11,2.2,t);
  }
  return {grp,sand,show};
}
