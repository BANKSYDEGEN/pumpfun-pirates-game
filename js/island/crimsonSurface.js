// Signed cross-track distance, evaluated at terrain vertices only. Zero in
// the packed attribute always means ordinary ground. A signed value lets two
// wagon tracks meet across triangles that straddle the middle of the road.
export function crimsonField(paths) {
  const buckets=new Map(), tile=x=>Math.floor(x/16), key=(x,z)=>x*1024+z;
  for(const path of paths)for(let i=1;i<path.length;i++){
    const [x,z]=path[i-1],[u,v]=path[i],dx=u-x,dz=v-z,L=Math.hypot(dx,dz);
    if(L<.001)continue;
    const seg={x,z,dx,dz,inv:1/(L*L)};
    for(let a=tile(Math.min(x,u)-14);a<=tile(Math.max(x,u)+14);a++)
      for(let b=tile(Math.min(z,v)-14);b<=tile(Math.max(z,v)+14);b++){
        const id=key(a,b);
        if(!buckets.has(id))buckets.set(id,[]);
        buckets.get(id).push(seg);
      }
  }
  return (x,z)=>{
    const bucket=buckets.get(key(tile(x),tile(z)));
    if(!bucket)return Infinity;
    let best=196,side=0;
    for(const s of bucket){
      const a=x-s.x,b=z-s.z,t=Math.max(0,Math.min(1,(a*s.dx+b*s.dz)*s.inv));
      const px=a-t*s.dx,pz=b-t*s.dz,d=px*px+pz*pz;
      if(d<best){best=d;side=a*s.dz-b*s.dx<0?-1:1;}
    }
    return side?side*Math.sqrt(best):Infinity;
  };
}

// Avoid both bridge spans, the distillery yard, the temple gate, the village
// fork and the occupied plaza. Leave the branch roads and POI aprons open.
export function openVerge(x,z){
  return !(x< -365&&z> -178 || x< -258&&z> -91 ||
    Math.abs(x-16)<12&&z> -156&&z< -39 ||
    x>76&&x<143&&z> -350&&z< -297 ||
    x> -15&&x<23&&z< -375);
}

export function pennantSites(path,H,clear){
  let d=0,next=116,index=0;
  const sites=[];
  for(let k=1;k<path.length;k++){
    const [x,z]=path[k-1],[u,v]=path[k],dx=u-x,dz=v-z,L=Math.hypot(dx,dz);
    d+=L;
    if(d<next||L<.1||L>8)continue;
    next=d+5;
    for(const side of [index%2?1:-1,index%2?-1:1]){
      const nx=side*dz/L,nz=-side*dx/L;
      const px=(x+u)*.5+nx*3.94,pz=(z+v)*.5+nz*3.94;
      if(!openVerge(px,pz)||!clear(px,pz))continue;
      const y=H(px,pz);
      if(Math.abs(y-H(x,z))>1.25 ||
        Math.hypot(H(px+.8,pz)-H(px-.8,pz),H(px,pz+.8)-H(px,pz-.8))>.76)continue;
      sites.push({x:px,y,z:pz,yaw:Math.atan2(-nx,-nz)});
      next=d+[74,87,61,80][index++%4];
      break;
    }
  }
  return sites;
}
