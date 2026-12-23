// Harbor coordinates. An elongated core plus a narrow tail, updated from the
// rendered transforms. Never use the school bounds as an invisible wall.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function contactField(){
  const parts=[],tmp={x:0,z:0},out={x:0,z:0};
  let count=0,frame=null;
  function begin(view){count=0;frame=view;}
  function add(x,y,z,ux,uy,uz,r,h){
    const p=parts[count]||(parts[count]={}); count++;
    Object.assign(p,{x,y,z,ux,uy,uz,r,h});
  }
  function record(x,y,z,yaw,pitch,length,kind){
    const ux=Math.sin(yaw)*Math.cos(pitch),uz=Math.cos(yaw)*Math.cos(pitch),uy=-Math.sin(pitch);
    const reef=kind==='ray'||kind==='turtle';
    const r=length*(kind==='ray'?.30:reef?.24:kind==='dolphin'?.094:kind==='blueWhale'?.09:.112);
    const d=length*(reef?.055:.076);
    add(x+ux*d,y+uy*d,z+uz*d,ux,uy,uz,r,length*(reef?.14:.288));
    if(!reef)add(x-ux*length*.32,y-uy*length*.32,z-uz*length*.32,ux,uy,uz,r*.48,length*.118);
  }
  function gap(p,x,y,z){
    const dx=x-p.x,dy=y-p.y,dz=z-p.z;
    const u=clamp(dx*p.ux+dy*p.uy+dz*p.uz,-p.h,p.h);
    tmp.x=dx-u*p.ux;tmp.z=dz-u*p.uz;
    return tmp.x**2+(dy-u*p.uy)**2+tmp.z**2;
  }
  function blocked(x,y,z,w){
    for(let i=0;i<count;i++){
      const p=parts[i],r=p.r+.265;
      if(Math.abs(x-p.x)>p.h+r||Math.abs(z-p.z)>p.h+r)continue;
      for(const dy of [.35,.92]){
        const d=gap(p,x,y+dy,z);
        if(d<r*r&&(!w||d+1e-7<gap(p,w.x,w.y+dy,w.z)))return true;
      }
    }
    return false;
  }
  // Resolve the swimmer against a diver, other bodies and the waterline
  // footprints of ships and canoes. Horizontal deflection preserves depth.
  function steer(x,y,z,yaw,length,kind,view=frame){
    const soft=kind==='fish'||length<1.1,r=soft?Math.max(.16,length*.16):length*(kind==='ray'?.30:kind==='turtle'?.24:.115);
    const sx=Math.sin(yaw),sz=Math.cos(yaw),h=Math.max(0,length*.47-r);
    out.x=x;out.z=z;
    function push(dx,dz,d){
      const m=Math.sqrt(dx*dx+dz*dz);
      if(m>=d)return;
      if(m<.0001){out.x+=sz*d;out.z-=sx*d;}
      else {const f=(d-m)/m;out.x+=dx*f;out.z+=dz*f;}
    }
    for(let j=0;j<2;j++){
      const w=view?.diver;
      if(w&&Math.abs(y-w.y)<r+.71){
        const a=clamp((w.x-out.x)*sx+(w.z-out.z)*sz,-h,h);
        push(out.x+a*sx-w.x,out.z+a*sz-w.z,r+(soft?.86:.47));
      }
      for(let k=0;k<(view?.hullCount||0);k++){
        const s=view.hulls?.[k],b=view.hullCaps?.[k];
        if(!s||![s.x,s.y,s.z,s.w].every(Number.isFinite)||s.w<=0)continue;
        const beam=b?.w||.16*s.w;
        if(y+r<(b?.x||0)-(k===view.canoe?.52:beam*1.25))continue;
        if(Math.abs(out.x-s.x)+Math.abs(out.z-s.y)>length+s.w+4)continue;
        const ax=Math.sin(s.z),az=Math.cos(s.z);
        for(let m=-1;m<=1;m++){
          const dx=out.x+sx*h*m-s.x,dz=out.z+sz*h*m-s.y;
          const u=clamp(dx*ax+dz*az,-s.w*.48,s.w*.48);
          push(dx-ax*u,dz-az*u,r+beam+.18);
        }
      }
      if(!soft)for(let i=0;i<count;i++){
        const p=parts[i];if(Math.abs(p.x-out.x)>p.h+r+p.r+h||Math.abs(p.z-out.z)>p.h+r+p.r+h)continue;
        const a=clamp((p.x-out.x)*sx+(p.z-out.z)*sz,-h,h);
        const d=gap(p,out.x+a*sx,y,out.z+a*sz);
        if(d<(r+p.r)**2)push(tmp.x,tmp.z,Math.sqrt(Math.max(0,(r+p.r)**2-d+tmp.x**2+tmp.z**2)));
      }
    }
    return out;
  }
  return {begin,record,steer,blocked,get size(){return count}};
}
export const coastContacts=contactField();
export const coastView={diver:null};
