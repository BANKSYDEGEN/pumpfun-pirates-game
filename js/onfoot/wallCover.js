// A short, grounded cover approach to an existing solid rectangular face.
// No combat immunity, altered hitbox or new collision volume.
export const COVER_GAP=.54, COVER_REACH=.90;
export function wallFaceCandidates(boxes,x,z,y){
  const options=[];
  for(const o of boxes){
    if(o.t!==1||o.off||o.sup||o.retiredCurb||o.retiredSkullRear||o.retiredRouteStair||o.retiredRouteProp)continue;
    if(o.y0!=null&&(o.y0>y+.25||o.y1<y+.95))continue;
    const u=(x-o.x)*o.c-(z-o.z)*o.s,v=(x-o.x)*o.s+(z-o.z)*o.c;
    for(const [a,b,ha,hb,axis] of [[u,v,o.hx,o.hz,0],[v,u,o.hz,o.hx,1]]){
      // Stay on a real face, not around a corner or on a thin post.
      if(hb<.65||Math.abs(b)>hb-.32||Math.abs(a)<ha+.44)continue;
      const sign=Math.sign(a),aa=sign*(ha+COVER_GAP),dist=Math.abs(aa-a);
      if(dist>COVER_REACH)continue;
      const [p,q]=axis?[b,aa]:[aa,b], [nx,nz]=axis?[sign*o.s,sign*o.c]:[sign*o.c,-sign*o.s];
      options.push({x:o.x+p*o.c+q*o.s,z:o.z-p*o.s+q*o.c,nx,nz,dist});
    }
  }
  return options.sort((a,b)=>a.dist-b.dist);
}
