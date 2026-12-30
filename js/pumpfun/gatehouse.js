// Town-local metres, anchored to the same shell, gate spans and ladder as the
// coast mesh. The base fort always renders. These three batches live and retire
// with the existing near hall, including on phones.
import * as T from 'three';
import { HQ, HQ_LADDER, HQ_TOWERS, HQ_ROOF } from './site.js';
import { APP_SIGN } from './appSign.js';

const PI=Math.PI,TAU=2*PI, Y=HQ.floor;
const stone=0xcbbba2,pale=0xf2dbb0,edge=0xffe3b1,foot=0x8f7a61,slate=0x615644,
      dark=0x292828,iron=0x232629,bronze=0x8f5a29,gold=0xe8aa45,gleam=0xffdd81,
      oak=0x583121,green=0x125046,patina=0x277469,black=0x10292b,shadow=0x312d28;
const tint=new T.Color();
function rng(seed){
  let k=seed;
  return ()=>((k=Math.imul(1664525,k)+1013904223>>>0)>>>8)/16777216;
}

// A single bed of quarried limestone. Stratified grain, a weathered face,
// pale inclusions and dark pores stay fixed to each stone as the camera moves.
export function quarry(low){
  const n=low?128:256,random=rng(3542),data=new Uint8Array(n*n*4);
  const noise=(m)=>{
    const a=Float32Array.from({length:m*m},()=>random()-.5);
    return (s,t)=>{
      const x=(s*m+m)%m,y=(t*m+m)%m,i=x|0,j=y|0,u=x-i,v=y-j;
      const k=(i+1)%m,o=((j+1)%m)*m;
      return (a[j*m+i]*(1-u)+a[j*m+k]*u)*(1-v)+(a[o+i]*(1-u)+a[o+k]*u)*v;
    };
  };
  const large=noise(5),middle=noise(17),small=noise(46);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(y*n+x)*4,u=x/n,v=y/n;
    const a=large(u,v),b=middle(u,v*1.6+a*.12),c=small(u,v+b*.02);
    const l=229+a*36+b*23+c*22+17*(random()-.5)-(random()<.037?random()*53:0);
    data[i]=Math.min(l+3,255);data[i+1]=Math.min(l+2,255);data[i+2]=Math.min(l,255);data[i+3]=255;
  }
  const tex=new T.DataTexture(data,n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;
  tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.anisotropy=4;
  tex.needsUpdate=true;return tex;
}

// The painted device, lamp panes and metal highlights share a second draw.
// Keep a solid white pixel strip separate from the alpha-cut skull artwork.
function enamel(low,emblem){
  const n=low?128:256,c=document.createElement('canvas');
  c.width=c.height=n;
  const g=c.getContext('2d'),tex=new T.CanvasTexture(c);
  tex.colorSpace=T.SRGBColorSpace;
  g.fillStyle='#fff';g.fillRect(0,0,n*.16,n);
  if(emblem)emblem.then(im=>{
    if(!im)return;
    g.drawImage(im,n*.2,n*.1,n*.8,n*.8);
    g.globalCompositeOperation='source-in';g.fillStyle='#fff';g.fillRect(0,0,n,n);
    tex.needsUpdate=true;
  });
  return tex;
}

export function meshBuffer(){
  const position=[],uv=[],color=[],index=[];
  function face(a,b,c,d,paint,gain=1,tex=0){
    const k=position.length/3;
    const pts=d?[a,b,c,d]:[a,b,c];
    tint.setHex(paint);
    for(let i=0;i<pts.length;i++){
      const l=Array.isArray(gain)?gain[i]:gain;
      color.push(tint.r*l,tint.g*l,tint.b*l);position.push(...pts[i]);
    }
    if(tex===-1)uv.push(.2,.1,1,.1,1,.9,.2,.9);
    else if(tex===-2)for(let i=0;i<pts.length;i++)uv.push(.08,.5);
    else{
      const u=a[0]*.81+a[2]*.48,v=a[1]*.6+a[2]*.21;
      const dist=b=>Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
      const w=dist(b)*.68,h=dist(d||c)*.82;
      uv.push(u,v,u+w,v,u+w,v+h);if(d)uv.push(u,v+h);
    }
    index.push(k,k+1,k+2);if(d)index.push(k,k+2,k+3);
  }
  function mesh(mat,name){
    const g=new T.BufferGeometry();
    for(const [attr,arr,n] of [['position',position,3],['color',color,3],['uv',uv,2]])
      g.setAttribute(attr,new T.Float32BufferAttribute(arr,n));
    g.setIndex(index);g.computeVertexNormals();g.computeBoundingSphere();
    const m=new T.Mesh(g,mat);m.name=name;return m;
  }
  return {face,mesh};
}
export function buildGatehouse(low=false,emblem=null,{far=false}={}){
  // Same authored landmarks, materials and extents; distance detail trims
  // individual ashlar joints, foil subdivisions and lamp halos.
  if(far)low=true;
  const body=meshBuffer(),lit=meshBuffer(),F=body.face;
  const pools=[];
  function spill(x,y,z,w,h,k){
    if(far)return;
    const p=(u,v)=>at(x+w*u,y+h*v,z);
    pools.push([p(-.5,-.5),p(.5,-.5),p(.5,.5),p(-.5,.5),k]);
  }
  const random=rng(315);
  let at;
  // Outward-facing local frame with +u to the right and +d out of the wall.
  const wall=(x,z,dx,dz)=>{at=(u,y,d)=>[x+dz*u+dx*d,Y+y,z-dx*u+dz*d];};
  function plane(x,y,d,w,h,c,l=1,glow=0){
    const a=x-w/2,b=x+w/2,t=y+h/2,s=y-h/2;
    (glow?lit.face:F)(at(a,s,d),at(b,s,d),at(b,t,d),at(a,t,d),c,l,glow);
  }
  function block(x,y,d,w,h,b,c,l=1,back=false){
    const u=x-w/2,v=x+w/2,t=y+h/2,s=y-h/2,e=d-b;
    const A=at(u,s,d),B=at(v,s,d),C=at(v,t,d),D=at(u,t,d);
    const a=at(u,s,e),m=at(v,s,e),n=at(v,t,e),p=at(u,t,e);
    F(A,B,C,D,c,[l*.8,l*.81,l*1.14,l*1.12]);
    if(!back && (b<.106||low&&b<.197))return;
    if(!far)F(a,m,B,A,c,l*.65);
    F(D,C,n,p,c,l*1.18);F(a,A,D,p,c,l*.85);F(B,m,n,C,c,l*.85);
    if(back&&!far)F(m,a,p,n,c,l*.76);
  }
  function post(a,b,w,c,l=1){
    const [x,y,d]=a,[X,h,D]=b,dx=X-x,dy=h-y,r=w*.5/Math.hypot(dx,dy);
    const q=(x,y,d,k)=>at(x+dy*r*k,y-dx*r*k,d);
    const A=q(x,y,d,1),B=q(X,h,D,1),C=q(X,h,D,-1),E=q(x,y,d,-1);
    F(A,B,C,E,c,l);
    if(!low){
      F(q(x,y,d-w,1),q(X,h,D-w,1),B,A,c,l*.6);
      F(E,C,q(X,h,D-w,-1),q(x,y,d-w,-1),c,l*.65);
    }
  }
  function ring(x,y,d,ri,ro,c,n=low?20:36,a0=0,a1=TAU){
    if(far)n=Math.min(n,16);
    const p=(a,r)=>at(x+Math.cos(a)*r,y+Math.sin(a)*r,d);
    for(let i=0;i<n;i++){
      const a=a0+(a1-a0)*i/n,b=a+(a1-a0)/n,l=1+.27*Math.sin(a+.6);
      if(ri)F(p(a,ri),p(a,ro),p(b,ro),p(b,ri),c,l);
      else F(p(a,0),p(a,ro),p(b,ro),null,c,l);
    }
  }
  // Each face has a narrow sunlit arris and a shaded bed. Only show the
  // upright return of a projecting stone where it actually has depth.
  function ashlar(l,r,b,t,d,c,k){
    const v=Math.min(.023,(t-b)*.14),s=Math.min(.009,(r-l)*.12),back=d-.027;
    const A=at(l,b,back),B=at(r,b,back),C=at(r,t,back),D=at(l,t,back);
    const n=at(r-s,t-v,d),p=at(l+s,t-v,d);
    if(low){F(A,B,C,D,c,[k*.72,k*.75,k*1.11,k*1.08]);return;}
    F(A,B,n,p,c,[k*.812,k*.85,k*1.074,k*1.042]);
    F(p,n,C,D,c,k*1.286);
  }
  function courses(span,gate=0,ladder=false){
    // Dark bed joints also cover the base model at grazing angles.
    if(gate){
      const [u,r,h]=gate;
      for(const side of [-1,1]){
        const w=span/2-side*u-r;
        plane(u+side*(r+w/2),5.91,.058,w,11.93,shadow);
      }
      plane(u,(h+r+11.89)/2,.057,2*r,11.89-h-r,shadow);
    }else plane(0,5.91,.057,span,11.96,shadow);
    const rows=far?7:low?17:21,w=far?3.75:low?1.99:1.55,dy=11.86/rows;
    for(let i=0;i<rows;i++){
      const b=i*dy-.075,t=b+dy;
      let x=-span/2-.055;
      while(x<span/2){
        const right=Math.min(span/2+.055,x+w*(.82+random()*.38)*(i%2&&x< -span/2 ? .55:1));
        let l=x,r=right;x=r;
        if(span/2-r<.28)r=x=span/2+.055;
        if(gate){
          const [u,rad,base]=gate;
          const cut=Math.sqrt(Math.max(0,(rad+.125)**2-Math.max(0,b-base)**2));
          if(cut&&l<u+cut&&r>u-cut){
            if(l<u-cut)r=u-cut;else l=u+cut;
          }
        }
        if(r-l<.052)continue;
        const lower=i*dy<1.32,d=lower ? .336:.126;
        const k=(.846+random()*.294)*(i===0 ? .68:i===rows-1 ? .68:1);
        const gap=low ? .009:.005;
        ashlar(l+gap,r-gap,b+gap,t-gap,d+random()*.013,lower?foot:stone,k);
      }
    }
    for(const [l,r] of gate?[[-span/2,gate[0]-gate[1]-.84],[gate[0]+gate[1]+.84,span/2]]:[[-span/2,span/2]]){
      const m=(l+r)/2,w=r-l;
      block(m,1.318,.395,w,.155,.18,stone);
      block(m,5.57,.426,w,.201,.35,foot);
      if(!low)block(m,5.714,.451,w,.084,.28,pale);
    }
    const cut=ladder?(HQ.lz0+HQ.lz1)/2-HQ_LADDER.rung[1]:0;
    for(const [l,r] of ladder?[[-span/2,cut-1.015],[cut+1.015,span/2]]:[[-span/2,span/2]]){
      const x=(l+r)/2,w=r-l;
      block(x,12.543,.353,w,1.055,.364,foot);
      block(x,11.903,.411,w,.343,.421,foot);
      block(x,12.265,.465,w,.112,.39,stone);
      block(x,13.224,.739,w,.485,.6,pale);
      block(x,13.61,.784,w,.245,1.875,foot,1,true);
      if(!low)block(x,13.776,.815,w,.089,1.913,stone,1,true);
    }
  }

  // A true arch with radial joints and closed reveals. The intrados stays
  // outside the original walking span, even at the springing line.
  function vault(u,h,ri,ro,d,depth,count,c,gap=.007){
    if(far)count=Math.min(count,12);
    const ph=PI/count;
    for(let i=0;i<count;i++){
      const a=i*ph+gap/2,b=(i+1)*ph-gap/2;
      const g=i===(count>>1) ? .065:0;
      const p=(a,r,z)=>at(u+Math.cos(a)*r,h+Math.sin(a)*r,z);
      const f=d+g+.015*random(),t=d-depth;
      const A=p(a,ri,f),B=p(a,ro,f),C=p(b,ro,f),D=p(b,ri,f);
      const a0=p(a,ri,t),b0=p(a,ro,t),c0=p(b,ro,t),d0=p(b,ri,t);
      const k=.91+random()*.22;
      F(A,B,C,D,c,[k*.86,k*1.14,k*1.16,k*.88]);
      F(a0,A,D,d0,c,k*.7);F(B,b0,c0,C,c,k*1.05);
      if(i===0||i===count-1||ro-ri>.59){
        F(a0,b0,B,A,c,k*.63);F(D,C,c0,d0,c,k*.64);
      }
    }
  }
  function star(x,y,d,r,paint){
    const point=(a,l,z)=>at(x+Math.cos(a)*l,y+Math.sin(a)*l,z);
    for(let i=0;i<8;i++){
      const a=i*PI/4,k=i%2 ? .64:1;
      const o=at(x,y,d+(r>2 ? .004:.051)),p=point(a,k*r,d);
      F(o,point(a-PI/8,r*.29,d),p,null,paint,.79);
      F(o,p,point(a+PI/8,r*.29,d),null,paint,1.74);
    }
  }
  function crest(y,d,s){
    for(const side of [-1,1]){
      const x=side*1.34*s;
      block(x,y,d-.215,1.87*s,.57*s,.23,black);
      for(const j of [-1,1])block(x,y+j*.299*s,d-.15,1.85*s,.059*s,.24,gold);
      for(let i=0;i<3;i++)star(side*(1.36+i*.364)*s,y,d-.099,s*(i===1 ? .18:.114),gleam);
    }
    const n=far?12:low?20:36;
    for(let i=0;i<n;i++){
      const a=TAU*i/n,b=TAU*(i+1)/n;
      const p=(t,r,d)=>at(s*Math.cos(t)*r,y+s*Math.sin(t)*r,d);
      F(p(a,1.173,d-.091),p(a,1.14,d-.55),p(b,1.14,d-.55),p(b,1.173,d-.091),bronze);
    }
    ring(0,y,d-.127,0,1.22*s,shadow);
    ring(0,y,d-.091,0,1.17*s,gold);
    ring(0,y,d-.066,0,1.074*s,bronze);
    ring(0,y,d-.047,0,.992*s,green);
    ring(0,y,d-.028,.887*s,.931*s,gleam);
    for(let i=0;i<32;i++){
      const a=i*TAU/32,r=1.083*s;
      if(i%4===0)star(Math.cos(a)*r,y+Math.sin(a)*r,d,.103*s,gleam);
      else if(!low)ring(Math.cos(a)*r,y+Math.sin(a)*r,d,0,.029*s,gleam,6);
    }
    plane(0,y,d+.007,1.432*s,1.432*s,0xe4c487,[.68,.78,1.2,1.14],-1);
    for(const j of [-1,1]){
      for(let i=0;i<5;i++){
        const a=.28+i*.198,dx=j*s*Math.cos(a),dy=s*Math.sin(a);
        const p=(r,t)=>at(dx*r+j*t*dy,y+dy*r-t*dx*j,d-.07);
        const leaf=[p(1.208,.089),p(1.414,.078),p(1.575,-.109),p(1.285,-.044)];
        F(...(j<0?leaf.reverse():leaf),gold,1.26);
      }
    }
    star(0,y+1.337*s,d,.31*s,gleam);
  }
  function lantern(x,y,d,s){
    const b=(u,v,z,w,h,t,c)=>block(x+s*u,y+s*v,d+s*z,s*w,s*h,s*t,c,1,true);
    if(far){
      b(0,.23,-.317,.234,.958,.171,iron);
      b(0,.37,.25,.5,.14,.57,bronze);
      b(0,-.37,.25,.5,.14,.57,iron);
      b(0,0,.18,.48,.62,.43,iron);
      plane(x,y,d+.405*s,.401*s,.593*s,0xffcc68,[.82,.84,1.37,1.37],-2);
      return;
    }
    b(0,.23,-.317,.234,.958,.171,iron);
    b(0,.673,.12,.086,.082,.62,iron);
    b(0,.52,.048,.061,.311,.086,bronze);
    b(0,.44,.141,.174,.126,.249,gold);
    for(const j of [-1,1]){
      const k=j*.214;
      b(0,j*.321,.249,.514,.073,.516,iron);
      b(0,j*.37,.232,.421,.056,.471,bronze);
      b(k,0,.225,.047,.606,.048,iron);
      b(k,0,-.182,.047,.606,.048,iron);
      const a=at(x+k*s,y-.291*s,d+.197*s),p=at(x+k*s,y+.291*s,d+.197*s);
      const m=at(x+k*s,y-.291*s,d-.19*s),n=at(x+k*s,y+.291*s,d-.19*s);
      lit.face(...(j>0?[a,m,n,p]:[m,a,p,n]),0xffb24b,[.86,.88,1.24,1.22],-2);
      for(let i=0;i<4;i++){
        const pt=(a,k,l)=>at(x+Math.cos(a)*s*k,y+j*l*s,d+Math.sin(a)*s*k);
        const a=i*PI/2-PI/4;
        const v=[pt(a,.415,.36),pt(a+PI/2,.415,.36),pt(a+PI/2,.128,.558),pt(a,.128,.558)];
        F(...(j===1?v.reverse():v),patina,1.17);
      }
    }
    b(0,-.571,.088,.133,.139,.176,bronze);
    if(!low)ring(x,y-.686*s,d+.038*s,.06*s,.096*s,bronze,10);
    plane(x,y,d+.199*s,.401*s,.593*s,0xffcc68,[.82,.84,1.37,1.37],-2);
    spill(x,y,d+.31*s,2.58*s,3.04*s,1.55);
    spill(x,y,d-.268*s,2.93*s,3.42*s,.818);
    if(!low){
      b(0,.004,.216,.41,.028,.024,bronze);
      b(0,.002,.217,.024,.584,.024,bronze);
    }
  }
  function arch(hill){
    const h=hill?HQ.hillDoor.h:4.6, r=(hill?HQ.hillDoor:HQ.door).w/2;
    const d=hill ? .644:1.653, w=hill ? .84:1.26;
    const mid=r+w/2;
    vault(0,h,r-.075,r+.267,d-.201,hill?1.694:2.459,21,foot,0);
    vault(0,h,r+.204,r+w,d-.134,1.162,17,pale);
    vault(0,h,r+w,r+w+.177,d-.212,.68,19,foot);
    if(!low)vault(0,h,r+.249,r+.322,d-.092,.138,17,edge);
    for(const sign of [-1,1]){
      const x=mid*sign;
      block(x,h/2,d-.012,w+.098,h,hill?1.779:2.294,foot);
      const n=hill?6:7;
      for(let i=0;i<n;i++){
        const k=h/n;
        block(x,(i+.5)*k,d+.028+.011*(i%2),w+.222,k-.018,hill?1.848:2.443,i<2?foot:pale);
      }
      for(const [y,b,t,c] of [[.27,.54,.326,slate],[.68,.283,.241,foot],[1.06,.372,.167,foot],
          [1.33,.159,.324,stone],[h-.27,.207,.134,foot],[h-.09,.154,.201,stone],[h+.091,.183,.279,pale]])
        block(x+sign*t*.41,y,d+t*.48,w+t*.87,b,.67,c);
      if(!hill){
        for(let j=0;j<7;j++)block(x,h+.617+.673*j,d-.021,w+.169,.649,1.558,stone);
        for(const [y,b,v] of [[9.13,.27,.168],[9.39,.28,.331],[9.632,.144,.401],[9.88,.36,-.14],[10.11,.11,.08]]){
          block(x,y,d+v*.4,w+v,b,.68,b>.21?foot:pale);
        }
        plane(x,6.89,d-.011,.361,3.73,foot);
        plane(x,6.89,d+.009,.241,3.49,green);
        for(let i=-1;i<=1;i++)star(x,6.89+i*1.17,d+.044,.169,gold);
      }
      lantern(x,hill?3.09:3.279,d+.444,hill ? .899:1.06);
    }
    const cy=hill?7.53:9.267;
    block(0,cy,d-.17,hill?1.02:1.57,hill?1.199:1.529,1.39,foot);
    crest(cy,d+.201,hill ? .811:1.1);
  }
  function windowBay(x,y,w,h,d){
    // Splayed stone reveal, sill and a small glazed fan at the head.
    const r=w/2,t=y+h/2-r;
    const s=y-h/2,mid=(s+t)/2;
    block(x,mid,d-.169,w+.288,t-s+.091,.278,dark);
    plane(x,mid,d-.13,w-.083,t-s-.037,0xe59435,[.56,.56,1.12,1.12],-2);
    ring(x,t,d-.128,0,r,bronze,14,0,PI);
    spill(x,y,d+.087,2.33*w,1.531*h,.541);
    for(const j of [-1,1]){
      block(x+j*(r+.094),mid,d,.213,t-s,.23,pale);
      block(x+j*(r-.017),mid,d-.046,.083,t-s,.11,iron);
    }
    for(const j of [-1,0,1])block(x,mid+j*(t-s)*.325,d-.055,w,.053,.098,iron);
    block(x,mid,d-.051,.061,t-s,.092,iron);
    block(x,s-.066,d+.042,w+.693,.183,.396,foot);
    block(x,s-.191,d-.067,w+.394,.086,.28,stone);
    vault(x,t,r-.021,r+.252,d+.027,.32,9,pale,.013);
    if(!low)for(let j=1;j<6;j++){
      const a=j*PI/6;
      post([x,t,d-.049],[x+Math.cos(a)*r,t+Math.sin(a)*r,d-.049],.035,iron);
    }
  }

  function drum(t){
    const x=t.lx,z=t.lz;
    const n=far?6:low?9:14;
    const pt=(a,r,y)=>[x+Math.cos(a)*r,Y+y,z+Math.sin(a)*r];
    const course=(lo,hi,r0,r1,c,full=false,shift=0,joints=true)=>{
      const stop=full?TAU:PI;
      for(let i=0;i<(full?2*n:n)+shift;i++){
        const a=Math.max(0,(i-shift*.5)*PI/n),b=Math.min(stop,(i+1-shift*.5)*PI/n);
        const k=(joints ? .861+random()*.254:1);
        const d=joints ? .0031:0;
        if(joints){
          const s=low ? .032:.059;
          F(pt(b+.001,r0-s,lo-.014),pt(a-.001,r0-s,lo-.014),
            pt(a-.001,r1-s,hi+.014),pt(b+.001,r1-s,hi+.014),shadow);
        }
        const A=pt(a+d,r0,lo),B=pt(b-d,r0,lo),C=pt(b-d,r1,hi),D=pt(a+d,r1,hi);
        F(B,A,D,C,c,[k*.79,k*.83,k*1.14,k*1.13]);
        if(!joints){
          F(C,D,pt(a+d,r1-.23,hi+.015),pt(b-d,r1-.23,hi+.015),c,k*1.25);
          F(pt(b-d,r0-.23,lo),pt(a+d,r0-.23,lo),A,B,c,k*.61);
        }
      }
    };
    if(far)course(0,3.159,3.089,2.425,foot,false,0,false);
    else for(let i=0;i<5;i++)course(i*.636,(i+1)*.636-.021,3.089-.134*i,2.961-.134*i,foot,false,i%2);
    course(3.13,3.41,2.56,2.51,stone,false,0,false);
    course(3.41,3.56,2.49,2.36,foot,false,0,false);
    if(far){
      course(3.55,12.385,2.347,2.235,stone,false,0,false);
      course(12.385,15.311,2.235,2.207,stone,true,0,false);
    }else for(let i=0;i<20;i++)course(3.55+i*.589,4.12+i*.589,2.347-i*.007,2.34-i*.007,
      i===7||i===14?foot:stone,i>=15,i%2);
    for(const h of [3.59,7.85,12.16,15.27]){
      const r=2.492-h*.012;
      course(h-.061,h+.064,r,r,pale,h>12.1,0,false);
      course(h+.064,h+.196,r,r-.074,foot,h>12.1,0,false);
    }
    course(15.81,16.22,2.525,2.612,foot,true,0,false);
    course(16.22,16.34,2.603,2.547,pale,true,0,false);
    for(let i=0;i<8;i++){
      const a=i*PI/4,u=Math.cos(a),v=Math.sin(a);
      wall(x+u*2.1,z+v*2.1,u,v);
      block(0,16.84,.425,.854,1.214,.852,stone,.961,true);
      block(0,17.56,.475,.938,.153,.95,foot,1,true);
      if(!low)block(0,17.426,.439,.887,.082,.88,pale,1,true);
    }
    wall(x,z,0,1);
    for(const h of [6.14,10.21])windowBay(0,h,.815,2.47,2.602);
    if(!low)for(const a of [PI*.232,PI*.768]){
      const u=Math.cos(a),v=Math.sin(a);
      wall(x,z,u,v);
      windowBay(0,8.998,.487,1.61,2.543);
    }
  }
  function arrow(x,y){
    block(x,y,.217,.612,2.857,.136,shadow);
    block(x,y,.195,.299,2.338,.061,iron);
    block(x,y+.213,.393,.842,.09,.186,iron);
    block(x,y,.401,.135,2.312,.227,0x120f0e);
    for(const j of [-1,1]){
      for(let i=0;i<4;i++)block(x+j*.327,y+(i-1.5)*.67,.386,.224,.645,.302,stone);
      block(x,y+1.449*j,.487,1.018,.198,.391,foot);
    }
  }
  function banner(x){
    // Heraldic hanging above the app plaque and the original cloth.
    const y=9.125;
    block(x,y,.498,1.932,3.815,.44,slate);
    plane(x,y,.517,1.71,3.619,green);
    for(const j of [-1,1]){
      block(x+j*.783,y,.566,.037,3.433,.069,gold);
      block(x,y+j*1.699,.567,1.591,.039,.07,gold);
      block(x,y+j*1.958,.623,2.052,.146,.601,pale);
      star(x,y+j*1.25,.582,.184,gleam);
    }
    ring(x,y,.544,0,.688,black);ring(x,y,.558,.583,.637,gold);
    star(x,y,.599,.815,gold);ring(x,y,.672,0,.13,bronze);
    ring(x,y,.678,0,.077,gleam);
  }
  function facade(hill){
    if(hill)wall(HQ.lx1,HQ.hillDoor.lz,1,0);
    else wall(HQ.door.lx,HQ.lz1,0,1);
    arch(hill);
    if(!hill){
      for(const side of [-1,1])arrow(side*8.5,10.59);
      for(const s of [-1,1])banner(s*6.175);
    }else{
      for(const z of [-33,-39,-48,-57,-63])arrow(HQ.hillDoor.lz-z,3.4);
      for(const z of [-34.81,-40.41,-48.18,-54,-60]){
        // Keep the reveal and its sill clear of the ladder and arch.
        windowBay(HQ.hillDoor.lz-z,8.62,.959,3.125,.49);
      }
    }
    const x=hill?-APP_SIGN.hill.lzOff:APP_SIGN.front.lx-HQ.door.lx;
    const y=(hill?APP_SIGN.hill:APP_SIGN.front).yOff,d=hill?APP_SIGN.hill.lxOff:APP_SIGN.front.lz-HQ.lz1;
    block(x,y,d-.023,3.347,1.61,.47,oak);
    for(const j of [-1,1]){
      block(x,y+j*.543,d+.01,2.91,.085,.129,gold);
      block(x+j*1.397,y,d+.01,.089,1.105,.125,gold);
      block(x,y+j*.811,d+.061,3.61,.146,.798,foot);
      block(x+j*1.249,y-.992,d-.041,.217,.235,.681,stone);
      block(x+j*1.249,y-1.161,d-.204,.141,.135,.493,foot);
      for(const k of [-1,1])ring(x+k*1.552,y+j*.584,d+.044,0,.074,gleam,8);
    }
  }
  function parapet(span,side=false,east=false){
    const L=span-(side?1:.8),n=Math.floor(L/1.8);
    const gap=HQ_LADDER.opening, m=mid-HQ_LADDER.rung[1];
    const count=Math.round(n*(L/2-m-gap)/(L-2*gap));
    for(let i=0;i<n;i++){
      const x=east?(i<count?L/2-(i+.5)*(L/2-m-gap)/count:
        m-gap-(i-count+.5)*(m-gap+L/2)/(n-count)):L*((i+.5)/n-.5);
      const d=.302;
      block(x,14.545,d,1.018,1.321,.807,stone,.959,true);
      block(x,15.291,d+.102,1.128,.193,1.032,foot,1,true);
      if(!low){
        block(x,14.128,d+.065,1.084,.171,.953,foot,.862,true);
        block(x,15.389,d+.059,1.062,.069,.973,pale,1,true);
      }
    }
    const corbels=Math.floor((span-.6)/(far?2.5:1.25));
    for(let i=0;i<corbels;i++){
      const x=(span-.6)*((i+.5)/corbels-.5);
      if(east&&Math.abs(x-m)<gap+.26)continue;
      block(x,12.712,.752,.541,.57,.731,stone,.946);
      if(!low)block(x,12.391,.661,.413,.181,.628,foot);
    }
  }
  function quoins(){
    for(const x of [HQ.lx0,HQ.lx1])for(const z of [HQ.lz0,HQ.lz1]){
      const sign=x===HQ.lx0?-1:1,k=z===HQ.lz1?1:-1;
      wall(x,z,0,k);
      for(let i=0;i<16;i+=far?2:1){
        const w=i%2 ? .813:1.125,b=i%2?1.145:.824;
        block((.253-w/2)*sign*k,(far?.743:.372)+i*.742,.261,w,far?1.463:.721,b,i<2?foot:pale,.976,true);
      }
    }
  }
  // Broad paving slabs with narrow joints and two copper drainage strips.
  function terrace(){
    const h=HQ_ROOF.y+.012,step=far?7.25:low?3:2,rows=far?5:low?12:17;
    for(let i=0;i<rows;i++){
      const z=HQ.lz0+.54+i*(33.92/rows),f=z+33.92/rows-.018;
      let x=HQ.lx0+.535;
      while(x<HQ.lx1-.55){
        const e=Math.min(HQ.lx1-.54,x+(x< -32&&i%2?step*.5:step));
        const k=.84+random()*.21;
        F([x,h,f],[e-.016,h,f],[e-.016,h,z],[x,h,z],stone,[k*.96,k,k*1.025,k]);
        x=e;
      }
    }
    // Set a compass into the roof like the medallions on the gate.
    // Draw in the deck plane so the ladder, foot and parapet bounds stay put.
    at=(x,z,d)=>[HQ_ROOF.lx+x,h+d,HQ_ROOF.lz-z];
    ring(0,0,.006,0,4.94,foot,56);
    ring(0,0,.011,0,4.82,green,56);
    ring(0,0,.015,4.43,4.51,gold,56);
    ring(0,0,.018,3.87,3.92,bronze,56);
    for(let i=0;i<32;i++){
      const a=i*TAU/32, r=i%4===0?4.811:4.62;
      const p=(a,r)=>at(Math.cos(a)*r,Math.sin(a)*r,.021);
      F(p(a-.009,4.021),p(a-.015,r),p(a+.015,r),p(a+.009,4.021),gold);
    }
    star(0,0,.026,4.315,gleam);
    ring(0,0,.033,0,.634,bronze,24);
    ring(0,0,.038,0,.527,gold,24);
    wall(HQ.door.lx,HQ.lz1,0,1);
    if(!low)for(const x of [-12.79,12.79]){
      block(x,13.222,-.89,.183,.016,33.19,slate);
      for(const j of [-1,1])block(x+.101*j,13.225,-.89,.021,.021,33.19,patina);
    }
  }
  const mid=(HQ.lz0+HQ.lz1)/2;
  wall(HQ.door.lx,HQ.lz1,0,1);
  courses(29,[0,HQ.door.w*.5,4.6]);parapet(29);
  wall(HQ.lx1,mid,1,0);
  courses(35,[mid-HQ.hillDoor.lz,HQ.hillDoor.w*.5,HQ.hillDoor.h],true);parapet(35,true,true);
  wall(HQ.lx0,mid,-1,0);courses(35);parapet(35,true);
  for(const z of [-36,-42,-54,-60])windowBay(z-mid,8.61,.963,3.11,.484);
  wall(HQ.door.lx,HQ.lz0,0,-1);courses(29);parapet(29);quoins();terrace();
  for(const t of HQ_TOWERS)drum(t);
  facade(false);facade(true);

  const group=new T.Group();group.name=far?'HQ gatehouse distance':'HQ gatehouse';
  const map=quarry(low);
  const surface=new T.MeshLambertMaterial({map,vertexColors:true,emissive:0x201b14,emissiveMap:map});
  group.add(body.mesh(surface,'HQ ashlar and bronze'));
  group.add(lit.mesh(new T.MeshBasicMaterial({map:enamel(low,emblem),vertexColors:true,
    alphaTest:.35,toneMapped:false}),'HQ glass and enamel'));
  if(far)return group;
  // A shared soft spill on the glass and adjacent stone, no scene lights.
  const xy=[],uv=[],colors=[],indices=[];
  for(const [a,b,c,d,k] of pools){
    const j=xy.length/3;
    xy.push(...a,...b,...c,...d);uv.push(0,0,1,0,1,1,0,1);
    for(let i=0;i<4;i++)colors.push(k,k*.733,k*.318);
    indices.push(j,j+1,j+2,j,j+2,j+3);
  }
  const geom=new T.BufferGeometry();
  for(const [key,arr,n] of [['position',xy,3],['uv',uv,2],['color',colors,3]])
    geom.setAttribute(key,new T.Float32BufferAttribute(arr,n));
  geom.setIndex(indices);
  const pixels=new Uint8Array(64*64*4);
  for(let i=0;i<4096;i++){
    const r=Math.hypot((i%64-31.5)/32,((i>>6)-31.5)/32);
    pixels.set([255,204,106,Math.round(87*Math.max(0,1-r)**2.63)],4*i);
  }
  const soft=new T.DataTexture(pixels,64,64);
  soft.magFilter=soft.minFilter=T.LinearFilter;soft.needsUpdate=true;
  const light=new T.Mesh(geom,new T.MeshBasicMaterial({map:soft,vertexColors:true,transparent:true,
    depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}));
  light.name='HQ lantern light';light.renderOrder=1;group.add(light);
  return group;
}

// Only this small authored exterior remains resident. The actual board
// canvases, hall finish and near gatehouse still stream together as before.
export function buildHQFar(){
  const emblem=new Promise(resolve=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=()=>resolve(null);image.src='assets/skull_transparent.png';});
  const group=buildGatehouse(true,emblem,{far:true});
  const loader=new T.TextureLoader();
  const sign=loader.load('assets/pumpfun/referral_sign.webp');sign.colorSpace=T.SRGBColorSpace;
  const material=new T.MeshBasicMaterial({map:sign,color:0xe6e6e6,toneMapped:false});
  const geometry=new T.PlaneGeometry(APP_SIGN.w,APP_SIGN.h);
  for(const [x,y,z,yaw] of [[APP_SIGN.front.lx,Y+APP_SIGN.front.yOff,APP_SIGN.front.lz,APP_SIGN.front.yaw],[HQ.lx1+APP_SIGN.hill.lxOff,Y+APP_SIGN.hill.yOff,HQ.hillDoor.lz+APP_SIGN.hill.lzOff,APP_SIGN.hill.yaw]]){
    const m=new T.Mesh(geometry,material);m.position.set(x,y,z);m.rotation.y=yaw;group.add(m);
  }
  const flag=loader.load('assets/pumpfun/flag_logo_256.webp');flag.colorSpace=T.SRGBColorSpace;
  const cloth=new T.MeshLambertMaterial({map:flag,side:T.DoubleSide});
  const plane=new T.PlaneGeometry(2,2);plane.translate(1,-1,0);
  for(const t of HQ_TOWERS){
    const m=new T.Mesh(plane,cloth);m.position.set(t.lx+.08,Y+HQ.wallTop+7.1,t.lz);group.add(m);
  }
  return group;
}
