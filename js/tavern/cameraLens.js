// Render-only fit for the existing tavern boom. The physical layout blocks
// entire wall spans, while the detailed hall has real window apertures.
// Survey opaque panels/posts/trim, not the continuous collision proxies.
import * as T from 'three';
import {walls,doors} from './layout.js';
import {PARCEL} from './parcel.js';
const CLEAR=.018,MIN=.085;
const box=(x,y,z,w,h,d)=>[x-w/2,x+w/2,y-h/2,y+h/2,z-d/2,z+d/2];
function posts(q,x,z,h,w,detail){
  q.push(box(x,h/2,z,w,h,w),box(x,.28,z,w+.14,.48,w+.14));
  for(const y of detail?[.21,.62,h-.58,h-.17]:[.62,h-.58,h-.17])q.push(box(x,y,z,w+.09,.095,w+.09));
}
// These are exactly the authored structural jamb posts, trim and feet in
// hall.js / exterior.js. The open aperture, lamps and furniture are excluded.
function doorJamb(q,{x,z,w,yaw},s,detail){
  const side=Math.abs(x)===15,u=Math.cos(yaw),v=-Math.sin(yaw),a=s*w/2;
  posts(q,x+u*a,z+v*a,5.54,.55,detail);
  if(detail){
    for(const [l,r,y,h,th] of [[a-.365,a+.365,3.34,.16,.71],[a-.36,a+.36,.44,.71,.72]])
      q.push(box(x+u*(l+r)/2,y,z+v*(l+r)/2,side?th:r-l,h,side?r-l:th));
  }
}
export function tavernJambSolids(detail){
  const q=[];for(const door of doors)for(const s of [-1,1])doorJamb(q,door,s,detail);return q;
}
// Each wall's compact list is built once. Real door openings never get a
// floor-to-header box. The fallback exterior has its own continuous infill.
export function tavernLensWalls(detail){
  const groups=new Map();
  const group=(side,coord)=>{
    const key=(side?'x':'z')+coord;
    if(!groups.has(key))groups.set(key,{side,coord,boxes:[]});
    return groups.get(key).boxes;
  };
  for(const [x,z,w,d] of walls){
    const side=w<d,run=Math.max(w,d),u=side?0:1,v=side?1:0,q=group(side,side?x:z);
    const panel=(a,b,y,h,th)=>q.push(box(x+u*(a+b)/2,y,z+v*(a+b)/2,side?th:b-a,h,side?b-a:th));
    for(const [y,h,th] of [[.34,.68,.48],[.94,.58,.4],[1.25,detail?.13:.20,.56],[5.45,2.64,.39],
      [4.29,.058,.52],[5.98,.20,.56],[5.83,.055,.52],[4.13,.22,.56]])panel(-run/2,run/2,y,h,th);
    const n=Math.max(1,Math.round(run/4.3)),r=run/n;
    if(!detail)panel(-run/2,run/2,2.68,2.8,.32);
    for(let k=0;k<=n;k++){
      const a=-run/2+k*r;posts(q,x+a*u,z+a*v,6.92,.39,detail);
      if(k===n)break;
      const m=a+r/2,cx=x+m*u,cz=z+m*v;
      if(!detail){if(r>=1.82)panel(m-r*.31,m+r*.31,2.75,1.8,.44);continue;}
      const solid=z< -12.9&&Math.abs(cx)<7||x>14&&cz<5||x< -14&&cz< -4||r<1.82;
      if(solid){panel(a,a+r,2.7,2.93,.33);continue;}
      for(const s of [-1,1]){
        const a=m+s*r*.379;
        panel(a-r*.105,a+r*.105,2.68,2.85,.31);
        for(let j=0;j<9;j++)panel(a-r*.09,a+r*.09,1.48+.288*j,.123,.346);
        // Bounds of the short sloping timber above the open window. Leave
        // the large central opening and the intentional exterior views free.
        const A=m+s*r*.33,B=m+s*r*.128;
        panel(Math.min(A,B)-.1,Math.max(A,B)+.1,(3.33+4.16)/2,.83+.2,.2);
      }
      panel(m-.043,m+.043,2.65,2.88,.115);
      panel(a,a+r,3.38,.085,.11);
      panel(a,a+r,1.07,.067,.49);
    }
  }
  for(const {x,z,w,yaw} of doors){
    const side=Math.abs(x)===15,q=group(side,side?x:z),u=Math.cos(yaw),v=-Math.sin(yaw);
    const plate=(a,b,y,h,th)=>q.push(box(x+u*(a+b)/2,y,z+v*(a+b)/2,side?th:b-a,h,side?b-a:th));
    plate(-w/2,w/2,5.54,2.63,.42);plate(-w/2-.22,w/2+.22,4.31,.42,.71);
    // The upper arch itself is a hollow reveal, not a filled rectangle.
    // Segmented annular bounds retain the actual clear passage at its centre.
    for(let i=0;i<16;i++){
      const a=i*Math.PI/16,b=(i+1)*Math.PI/16,R=detail?.23:.19;
      const p=[(w*.5-.27)*Math.cos(a),(w*.5-.27)*Math.cos(b),(w*.5-.27+R)*Math.cos(a),(w*.5-.27+R)*Math.cos(b)];
      const lo=Math.min((1.13)*Math.sin(a),1.13*Math.sin(b)),hi=(1.13+R)*Math.max(Math.sin(a),Math.sin(b));
      plate(Math.min(...p),Math.max(...p),2.9+(lo+hi)/2,hi-lo+.003,detail?.608:.622);
    }
    for(const s of [-1,1])doorJamb(q,{x,z,w,yaw},s,detail);
  }
  return [...groups.values()];
}
const detailed=tavernLensWalls(true),proxy=tavernLensWalls(false);
const ray=new T.Vector3();
// Earliest intersection of the camera's expanding four-corner AABB with a
// surveyed opaque surface. Conservative only where a near ray can actually
// reach it (unlike a camera-centered sphere, looking away stays unchanged).
function entry(o,lo,hi,a,b){
  if(o<lo-CLEAR)return b>0?(lo-CLEAR-o)/b:Infinity;
  if(o>hi+CLEAR)return a<0?(hi+CLEAR-o)/a:Infinity;
  return 0;
}
export function tavernCameraNear(camera,detail=true){
  const orig=camera.near,x=camera.position.z-178,z=274-camera.position.x,y=camera.position.y-PARCEL.y;
  // The hall interior only. Patio and exterior (including an open doorway
  // with its camera already outside) never acquire the smaller lens.
  if(!(Math.abs(x)<15&&Math.abs(z)<13&&y>0&&y<12.3&&orig>MIN))return orig;
  const p=camera.projectionMatrix.elements,hw=1/Math.abs(p[0]),hh=1/Math.abs(p[5]),cx=p[8]*hw,cy=p[9]*hh;
  const reach=orig*Math.hypot(1,hw+Math.abs(cx),hh+Math.abs(cy));
  if(!Number.isFinite(reach)||Math.min(15-Math.abs(x),13-Math.abs(z))>reach+.4)return orig;
  let ax=Infinity,ay=Infinity,az=Infinity,bx=-Infinity,by=-Infinity,bz=-Infinity;
  for(let i=0;i<4;i++){
    ray.set(cx+(i&1?hw:-hw),cy+(i&2?hh:-hh),-1).applyQuaternion(camera.quaternion);
    // World -> tavern local: local x is world z, local z is -world x.
    ax=Math.min(ax,ray.z);bx=Math.max(bx,ray.z);ay=Math.min(ay,ray.y);by=Math.max(by,ray.y);az=Math.min(az,-ray.x);bz=Math.max(bz,-ray.x);
  }
  let near=orig;
  for(const g of detail?detailed:proxy){
    if(Math.abs((g.side?x:z)-g.coord)>reach+.4)continue;
    for(const q of g.boxes){
      // The old boom can already land inside a decorative patio jamb.
      // A smaller near plane there would display the interior of the post
      // across the screen. Do not regress that separate camera-center case.
      if(x>=q[0]&&x<=q[1]&&y>=q[2]&&y<=q[3]&&z>=q[4]&&z<=q[5])return orig;
      if(x+near*Math.max(0,bx)<q[0]-CLEAR||x+near*Math.min(0,ax)>q[1]+CLEAR||
         y+near*Math.max(0,by)<q[2]-CLEAR||y+near*Math.min(0,ay)>q[3]+CLEAR||
         z+near*Math.max(0,bz)<q[4]-CLEAR||z+near*Math.min(0,az)>q[5]+CLEAR)continue;
      near=Math.min(near,Math.max(entry(x,q[0],q[1],ax,bx),entry(y,q[2],q[3],ay,by),entry(z,q[4],q[5],az,bz)));
    }
  }
  return Math.max(MIN,near);
}

// Camera-only second sweep of the existing boom, not an additional movement
// barrier. Only a real center-ray hit on a door post triggers a correction;
// a valid nonintersecting orbit and the middle of every doorway are exact.
const detailJambs=tavernJambSolids(true),proxyJambs=tavernJambSolids(false),BOOM_CLEAR=.18,EPS=1e-8;
function centerInside(x,y,z,q){return x>=q[0]&&x<=q[1]&&y>=q[2]&&y<=q[3]&&z>=q[4]&&z<=q[5];}
function firstHit(x,y,z,dx,dy,dz,q,pad=0){
  let t=0,end=1;
  if(Math.abs(dx)<EPS){if(x<q[0]-pad||x>q[1]+pad)return Infinity;}
  else {const a=(q[0]-pad-x)/dx,b=(q[1]+pad-x)/dx;t=Math.max(t,Math.min(a,b));end=Math.min(end,Math.max(a,b));if(t>end)return Infinity;}
  if(Math.abs(dy)<EPS){if(y<q[2]-pad||y>q[3]+pad)return Infinity;}
  else {const a=(q[2]-pad-y)/dy,b=(q[3]+pad-y)/dy;t=Math.max(t,Math.min(a,b));end=Math.min(end,Math.max(a,b));if(t>end)return Infinity;}
  if(Math.abs(dz)<EPS){if(z<q[4]-pad||z>q[5]+pad)return Infinity;}
  else {const a=(q[4]-pad-z)/dz,b=(q[5]+pad-z)/dz;t=Math.max(t,Math.min(a,b));end=Math.min(end,Math.max(a,b));if(t>end)return Infinity;}
  // A mathematical tangent that never enters the solid and ends in free
  // space is not a contact. This avoids a padded-edge camera twitch.
  if(!pad&&!centerInside(x+dx,y+dy,z+dz,q)){
    const m=(t+end)*.5,X=x+dx*m,Y=y+dy*m,Z=z+dz*m;
    if(!(X>q[0]+EPS&&X<q[1]-EPS&&Y>q[2]+EPS&&Y<q[3]-EPS&&Z>q[4]+EPS&&Z<q[5]-EPS))return Infinity;
  }
  return t;
}
export function clipTavernJambs(out,hx,hy,hz,detail=true){
  const x=hz-178,z=274-hx,y=hy-PARCEL.y,dx=out.z-hz,dy=out.y-hy,dz=hx-out.x;
  if(!Number.isFinite(x+y+z+dx+dy+dz)||Math.min(x,x+dx)>15.4||Math.max(x,x+dx)< -15.4||
    Math.min(z,z+dz)>13.4||Math.max(z,z+dz)< -13.4||Math.min(y,y+dy)>5.6||Math.max(y,y+dy)<0)return out;
  let t=1;
  for(const q of detail?detailJambs:proxyJambs){
    // On an unexpected starting pivot already in the post, don't drag a
    // safe destination back inside it. Let the existing boom escape.
    if(centerInside(x,y,z,q))return out;
    const hit=firstHit(x,y,z,dx,dy,dz,q);
    if(hit>1)continue;
    const safe=firstHit(x,y,z,dx,dy,dz,q,BOOM_CLEAR);
    // A pivot already in the padding cannot have the full desired gap;
    // keep a positive fraction of the available clear path instead of
    // pinning it exactly to the pivot. The old lens remains a fail-safe.
    t=Math.min(t,safe>EPS?safe:hit*.5);
  }
  if(t<1)out.set(hx+(out.x-hx)*t,hy+(out.y-hy)*t,hz+(out.z-hz)*t);
  return out;
}
