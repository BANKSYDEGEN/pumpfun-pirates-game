// Both the climb query and this mesh follow the same island-local winding.
// Geometry is baked into the tower. No individual tread or rail draw calls.
import { spiralSection, shoreStepY } from './dock/lighthouseClimb.js';

export function buildBeaconStairs(P,d) {
  const {gallery:g,low,far,yaw,floor,stone,mid} = d;
  const tau = Math.PI*2, railR = (g?.railR ?? d.Rg-.10)+.048;
  const iron = stone ? 0x203e40 : 0x283536, foot = 0x414d4b, brass = 0xc18c46;
  const oak = stone ? 0x874524 : 0x773f24, trim = 0xbb8550;
  const polar = (a,r,y) => [Math.cos(a)*r,y,-Math.sin(a)*r];
  const up = (v,h) => [v[0],v[1]+h,v[2]];
  const edge = (q,side,h,inset=0) => polar(q.a,q.r+side*(q.half-inset),h);
  const Q = (kind,col,a,b,c,e,s=1) => P.quad(kind,col,a,b,c,e,s);
  const post = (p,h,a,terminal=false) => {
    const w = terminal ? .105 : .069;
    P.box('iron',iron,p[0],p[1]+h*.5-.032,p[2],w,h+.064,w,a);
    if (!low || terminal) {
      P.box('iron',foot,p[0],p[1]+.055,p[2],w*1.74,.146,w*1.74,a);
      P.box('brass',brass,p[0],p[1]+h-.091,p[2],w*1.36,.064,w*1.36,a);
    }
    if (terminal) P.box('brass',0xd5a357,p[0],p[1]+h+.067,p[2],.15,.088,.15,a);
  };

  // A continuous rectangular swept section with shared mitres. The gallery,
  // sloped handrails and final turn all use one join at each change in slope.
  function stock(line,w,h,kind,col) {
    let prev;
    for(let i=0;i<line.length;i++) {
      const [x,y,z]=line[i], a=line[Math.max(i-1,0)], b=line[Math.min(i+1,line.length-1)];
      const u=b[0]-a[0], v=b[2]-a[2], f=w*.5/Math.hypot(u,v);
      const dx=-v*f, dz=u*f;
      const next=[[x-dx,y-h*.5,z-dz],[x+dx,y-h*.5,z+dz],
                  [x+dx,y+h*.5,z+dz],[x-dx,y+h*.5,z-dz]];
      if(prev) {
        for(let j=0;j<4;j++) {
          const k=(j+1)%4;
          Q(kind,col,prev[j],next[j],next[k],prev[k],j===2?1.16:j===0?.66:.93);
        }
      } else Q(kind,col,next[0],next[1],next[2],next[3]);
      prev=next;
    }
    Q(kind,col,prev[3],prev[2],prev[1],prev[0]);
  }
  function rails(line) {
    stock(line,.115,.088,'wood',oak);
    if(!low) stock(line.map(v=>up(v,-.525)),.046,.045,'iron',foot);
  }

  // The inside rail must meet the deck where the stair first touches it.
  // Extending it to the centre of the last tread would fence off the gallery.
  // The last flight bends toward the lantern. Flare both rails to
  // preserve shoulder clearance measured normal to that curve.
  function flare(p) {
    const s=Math.max(0,1-(1-p)/(g.approach ? .057 : .048));
    return s*s*(g.approach ? .72 : .42);
  }
  let inside=1, gapA=0, gapB=0;
  if(g) {
    let lo=.8, hi=1;
    for(let i=0;i<17;i++) {
      const mid=(lo+hi)*.5, q=spiralSection(g,mid);
      if(q.r-q.half+.038-flare(mid)>railR)lo=mid;
      else hi=mid;
    }
    inside=hi;
    gapA=Math.max(g.gap,.43,(1-inside)*tau*g.turns);
    gapB=g.gap;
  }
  const endA=yaw+tau-gapA, startA=yaw+gapB;
  const count=far?18:mid?18:low?24:48, ring=[];
  for(let i=0;i<=count;i++) {
    const a=startA+(endA-startA)*i/count;
    const v=polar(a,railR,floor);
    ring.push(up(v,1.067));
    if(!far && (i<count || g) && (i%(mid?3:low?2:3)===0))
      post(v,1.067,a,!!g&&(i===0||i===count));
  }
  if(!far) rails(ring);
  else for(let i=1;i<=count;i++) {
    const a=ring[i-1],b=ring[i];
    Q('iron',foot,a,b,up(b,.107),up(a,.107));
    if(i%3===0) {
      const e=m=>[a[0]+(b[0]-a[0])*.13,a[1]+m,a[2]+(b[2]-a[2])*.13];
      Q('iron',iron,up(a,-1.1),e(-1.1),e(0),a,.85);
    }
  }
  if(!g)return;

  if(far) {
    // Preserve the spiral in silhouette at sea, including the return side.
    const n=48;
    for(let i=0;i<n;i++){
      const a=spiralSection(g,i/n),b=spiralSection(g,(i+1)/n);
      const ai=edge(a,-1,a.y),ao=edge(a,1,a.y),bi=edge(b,-1,b.y),bo=edge(b,1,b.y);
      Q('wood',trim,ai,ao,bo,bi);
      Q('iron',foot,ao,up(ao,-.38),up(bo,-.38),bo);
      Q('iron',iron,up(ai,-.38),up(bi,-.38),up(bo,-.38),up(ao,-.38));
      Q('iron',foot,up(ao,1.02),up(bo,1.02),up(bo,1.15),up(ao,1.15));
      if(i%3===1) {
        const a1=up(ao,-.04),u=up(a1,1.18),v=up(a1,1.18);
        const dl=.12/Math.hypot(bo[0]-ao[0],bo[2]-ao[2]);
        v[0]+=(bo[0]-ao[0])*dl;v[2]+=(bo[2]-ao[2])*dl;
        Q('iron',iron,a1,up(v,-1.18),v,u);
      }
    }
    return;
  }

  const n=g.steps, rows=Array.from({length:n+1},(_,i)=>spiralSection(g,i/n));
  const dz=.365, wood=[0xa37750,0x976944,0x956743,0x996e47,0x9f744b,0x936542,0xa57c52];
  const mix=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1],a[2]+(b[2]-a[2])*t];
  // Each tread is level all the way across its sector. A continuous iron
  // soffit follows the underside, with full risers and sealed cheek plates.
  for(let i=0;i<n;i++) {
    const a=rows[i], b=rows[i+1], y=a.tread;
    const p=edge(a,-1,y),q=edge(a,1,y),r=edge(b,1,y),s=edge(b,-1,y);
    const l=edge(a,-1,a.y-dz),m=edge(a,1,a.y-dz),o=edge(b,1,b.y-dz),k=edge(b,-1,b.y-dz);
    const color=wood[(i*5)%wood.length];
    if(low) Q('wood',color,p,q,r,s);
    else {
      // Brass wear strip, split teak boards with a dark joint.
      const strip=(u,v,kind,col)=>Q(kind,col,mix(p,s,u),mix(q,r,u),mix(q,r,v),mix(p,s,v));
      strip(0,.074,'brass',0xbf965e);
      strip(.074,.524,'wood',color);
      strip(.524,.539,'shadow',0x372d24);
      strip(.539,1,'wood',wood[(i*5+2)%wood.length]);
    }
    const prev=i?rows[i-1].tread:-dz;
    Q('iron',foot,edge(a,-1,prev),edge(a,1,prev),q,p);
    Q('iron',iron,l,k,o,m,.78);
    Q('iron',foot,m,o,r,q);
    Q('iron',foot,l,p,s,k);
    if(i===n-1) Q('iron',iron,k,s,r,o);
    if(!low) {
      // The lower flange projects beyond each cheek and catches the light.
      for (const side of [-1,1]) {
        const v=edge(a,side,a.y-dz,-.045),w=edge(b,side,b.y-dz,-.045);
        const va=edge(a,side,a.y-dz,.035),wb=edge(b,side,b.y-dz,.035);
        if(side===1) {
          Q('iron',iron,v,w,up(w,.074),up(v,.074));
          Q('iron',foot,up(va,.074),up(v,.074),up(w,.074),up(wb,.074));
        } else {
          Q('iron',iron,w,v,up(v,.074),up(w,.074));
          Q('iron',foot,up(v,.074),up(va,.074),up(wb,.074),up(w,.074));
        }
      }
    }
  }

  // Cantilevered triangular trusses. Use the masonry radius at the actual
  // attachment elevation, including the raised sandbar plinth.
  const shell=y=>d.R0-(d.R0-d.R1)*Math.max(0,Math.min(1,(y-d.y0-1.7)/d.height));
  const supportCount=mid?8:low?14:20;
  for(let j=1;j<supportCount;j++) {
    const p=j/supportCount, q=spiralSection(g,p),a=q.a, y=q.y-dz-.074;
    const seat=q.r+q.half-.17, start=shell(y)-.17, drop=Math.min(y+.08,1.59);
    const beam=(r,h,to,t,w,thick,col)=>P.box('iron',col,...polar(a,(r+to)*.5,(h+t)*.5),
      Math.hypot(r-to,h-t),thick,w,a,0,Math.atan2(t-h,to-r));
    beam(start,y,seat,y,.184,.18,iron);
    const heel=shell(y-drop)-.12, toe=seat-.36;
    beam(heel,y-drop,toe,y-.045,.142,.132,foot);
    if(!low) {
      beam(heel+(toe-heel)*.38,y-drop*.62-.017,start+.36,y,.076,.095,iron);
      P.box('iron',foot,...polar(a,shell(y-drop*.5)+.01,y-drop*.5),.24,drop+.25,.335,a);
      P.box('brass',0x987147,...polar(a,seat-.052,y),.156,.205,.209,a);
    }
  }

  for(const side of [-1,1]) {
    // Leave the seaward side of the first step open for entry from the road.
    const first=side>0?Math.asin((g.approach?.half??.93)/(g.runR+.80))/(tau*g.turns):0;
    const last=side<0?inside:1;
    const count=mid?32:low?48:96, line=[];
    for(let i=0;i<=count;i++) {
      const p=first+(last-first)*i/count,q=spiralSection(g,p);
      const wide=flare(p);
      const top=side<0&&i===count?ring[ring.length-1]:edge(q,side,q.y+.988,.038-wide);
      line.push(top);
      if(i%(mid?3:2)===0 && i<count && wide<.17) {
        const anchor=edge(q,side,q.tread,.038-wide);
        post(anchor,top[1]-anchor[1],q.a,i===0);
        if(wide>.03)P.box('iron',iron,...edge(q,side,q.tread-.055,.055),wide*2+.19,.12,.17,q.a);
      }
    }
    if(side===1)line.push(ring[0]);
    rails(line);
  }

  if(g.approach) {
    // Low stone bridge into the sand. The flat edge tucks just under
    // the first tread to avoid overlapping coplanar top triangles.
    const b=g.approach, axis=Math.cos(yaw),nz=-Math.sin(yaw);
    const approach=(r,y,side)=>[axis*r+nz*side,y,nz*r-axis*side];
    const width=b.half;
    const stepAt=(r,sign)=>approach(r,shoreStepY(b,r)-.004,sign*width);
    for(const [a,c] of [[b.r0,b.flat],[b.flat,b.r1]]) {
      const boards=low?1:5;
      for(let i=0;i<boards;i++){
        const x=a+(c-a)*i/boards, z=a+(c-a)*(i+1)/boards;
        const f=stepAt(x,-1),h=stepAt(z,-1),j=stepAt(z,1),k=stepAt(x,1);
        Q('stone',i%2?0xb69f7e:0xc1ae91,f,h,j,k);
        Q('stone',0x857659,up(f,-.31),up(h,-.31),h,f);
        Q('stone',0x857659,up(j,-.31),up(k,-.31),k,j);
        if(i===boards-1 && c===b.r1)Q('stone',0x91846a,up(h,-.31),up(j,-.31),j,h);
      }
    }
  }
}
