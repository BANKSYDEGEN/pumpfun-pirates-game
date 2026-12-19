import * as THREE from 'three';

// Town-local, inland-only. Positive lz remains the existing boardwalk and berth system.
export const WEST_LANDING = Object.freeze({ ax:-174.3, az:-8, bx:-166.5, bz:0, half:1.3 });
export function westLandingGeometry(t2w, hTri, bwY) {
  const { ax,az,bx,bz,half }=WEST_LANDING;
  const emit=(start,end,segments,splitSides)=>{
    const rows=segments+1,pos=[],idx=[],cols=3;
    for(let r=0;r<rows;r++){
      const t=start+(end-start)*r/segments, lz=az+(bz-az)*t;
      for(let j=0;j<cols;j++){
        const lx=ax+(bx-ax)*t+(j-1)*half, [x,z]=t2w(lx,lz);
        const contact=hTri(x,z)+.023;
        const u=Math.max(0,(t-.84)/.16), s=u*u*(3-2*u);
        pos.push(x,contact+(bwY(lx)-contact)*s,z);
      }
    }
    for(let i=0;i<segments;i++)for(let j=0;j<cols-1;j++){
      const a=i*cols+j,b=a+cols;idx.push(a,b,a+1,a+1,b,b+1);
    }
    if(splitSides)for(let i=0;i<segments;i++)for(const j of [0,cols-1]){
      const a=i*cols+j,b=a+cols,h=pos.length/3;
      pos.push(pos[3*a],pos[3*a+1]-.12,pos[3*a+2],pos[3*b],pos[3*b+1]-.12,pos[3*b+2]);
      if(j===0)idx.push(a,h,b,b,h,h+1);else idx.push(a,b,h,b,h+1,h);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
    g.setIndex(idx);g.computeVertexNormals();
    return g;
  };
  return {
    stone:emit(0,.25,4,false),
    timber:emit(.25,1,12,true),
  };
}
