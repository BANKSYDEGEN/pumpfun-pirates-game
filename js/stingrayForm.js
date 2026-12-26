// Bluespotted ray, facing +Z. The disc is a single closed foil, including
// the wing margins. The eyes and breathing openings sit on its rigid crown.
import * as T from 'three';

const { abs, sin, cos, PI, sqrt, exp } = Math;
const smooth = T.MathUtils.smoothstep;
const sq = x => x*x;
const tone = hex => new T.Color(hex);

// Joint zero is the cranium. Each pectoral fin has three span stations,
// each with separate leading, middle and trailing-edge controls.
function weights(x,z,tail,indices,blend) {
  const d=abs(x);
  if (tail) {
    const u=Math.min(7,Math.max(0,(-.245-z)/.11)), i=Math.floor(u);
    indices.push(i?18+i:0, Math.min(25,19+i),0,0);
    blend.push(1-u+i,u-i,0,0);
  } else if (d<=.105) {
    indices.push(0,0,0,0);
    blend.push(1,0,0,0);
  } else {
    const side=x>0?1:10;
    const col=d<.25?0:d<.46?1:2;
    const along=Math.min(1,col===0?(d-.105)/.145:col===1?(d-.25)/.21:(d-.46)/.22);
    const row=z>0?0:1;
    const fore=Math.max(0,Math.min(1,1-z/.24-row));
    const a=side+3*col+row;
    indices.push(col?a-3:0, col?a-2:0, a,a+1);
    blend.push((1-along)*(1-fore),(1-along)*fore,along*(1-fore),along*fore);
  }
}

// Shape in cross section. A fuller leading edge runs into a thin trailing
// margin and a central ridge blends into the base of the whip.
function section(x) {
  const d=abs(x)/.68, edge=sqrt(Math.max(0,1-d*d));
  return {mid:.0425-.104*d*d, half:.4025*edge*(1-.36*d**1.54)};
}
function surface(x,z,top=true) {
  const {mid,half}=section(x), d=abs(x)/.68;
  const chord=half?(z-mid)/half:0;
  const r=sqrt(Math.max(0,1-chord*chord));
  const ridge=exp(-sq(x/.15)), shoulder=exp(-sq((z-.076)/.31));
  const camber=.023*ridge*shoulder+.013*sq(d)*chord*(1-d)+.019*d**4-.007*d*d;
  const thickness=(.013+.056*ridge+.014*(1-d*d))*r*(1+.16*chord)*(1-d*d)**.32;
  return camber+(top?thickness:-thickness);
}

export function stingrayForm(low=false,balanced=false) {
  const pos=[],colors=[],index=[],indices=[],blend=[],marks=[];
  const bronze=tone(0x745034), honey=tone(0xb58c52), olive=tone(0x51452a);
  const cream=tone(0xede5cc), margin=tone(0xc5aa79), ink=tone(0x171711);
  const dusk=tone(0x664836), gold=tone(0xcba047), slate=tone(0x26262b);
  const stripe=tone(0x3488b8), gleam=tone(0xfff6dc), c=new T.Color();
  function vertex(x,y,z,col,mark=0) {
    pos.push(x,y,z); colors.push(col.r,col.g,col.b); marks.push(mark);
    weights(x,z,mark===2,indices,blend);
    return marks.length-1;
  }

  // Rings share their seam, with single-vertex poles for a clean normal
  // at each end. At t=0 a disc ring starts on the leading edge.
  function loft(rows,sides,point) {
    let prev;
    for(let row=0;row<=rows;row++) {
      const ring=[],pole=row===0||row===rows;
      for(let k=0;k<(pole?1:sides);k++)ring.push(point(row/rows,2*PI*k/sides,pole));
      if(prev)for(let k=0;k<sides;k++) {
        const j=(k+1)%sides;
        if(prev.length===1)index.push(prev[0],ring[k],ring[j]);
        else if(pole)index.push(prev[k],ring[0],prev[j]);
        else index.push(prev[k],ring[k],ring[j],prev[k],ring[j],prev[j]);
      }
      prev=ring;
    }
  }
  loft(low?24:balanced?36:56,low?20:balanced?32:44,(u,t,pole)=>{
    const x=.68*sin((u-.5)*PI), {mid,half}=section(x), z=mid+half*cos(t);
    const a=sin(t),top=t<=PI,y=surface(x,z,top);
    if(top) {
      const grain=sin(49*x+36*z)+sin(64*z-19*x)+cos(77*x-33*z);
      c.copy(bronze).lerp(honey,.51+.17*cos(15*x+2*sin(18*z))+.05*grain);
      c.lerp(olive,.48*exp(-sq(x/.12))+.28*smooth(-z,.08,.31));
    }else c.copy(cream).lerp(margin,.3*exp(-sq(x/.2))+.22*sq(cos(t)));
    c.lerp(margin,1-smooth(abs(a),0,.28));
    return vertex(x,y,z,c,top&&!pole&&t<PI&&t>0?1:0);
  });

  // Ellipsoids for the orbital ridge, nostrils and small reflected pinlights.
  function oval(x,y,z,rx,ry,rz,col,rows=5,sides=8) {
    loft(rows,sides,(u,t)=>{
      const r=sin(PI*u);
      return vertex(x-rx*cos(PI*u),y+ry*r*sin(t),z+rz*r*cos(t),col);
    });
  }
  // Ventral openings follow the curved belly and taper at both ends.
  function slit(x,z,length,width,curve) {
    const n=low?5:balanced?7:10;
    let prev;
    for(let i=0;i<=n;i++) {
      const u=i/n*2-1, px=x+length*u, pz=z+curve*u*u;
      const h=width*(.09+.91*sqrt(1-u*u));
      const at=(dz,dy,col)=>vertex(px,surface(px,pz+dz,false)-dy,pz+dz,col);
      const a=at(-h,.002,dusk), b=at(0,.0034,ink), d=at(h,.002,dusk);
      if(i)index.push(prev,a,b,prev,b,prev+1, prev+1,b,d,prev+1,d,prev+2);
      prev=a;
    }
  }
  slit(0,.286,.063,.006,-.008);
  for(const s of [-1,1]) {
    for(let i=0;i<5;i++)slit(s*(.095-.004*i),.171-.031*i,.026-.001*i,.0038,-.005);
    oval(s*.047,surface(.047,.318,false),.318,.012,.005,.007,dusk,3,6);

    const ex=.081*s,ez=.235,ey=surface(ex,ez);
    oval(ex,ey-.012,ez,.037,.032,.047,olive,low?5:balanced?7:10,low?8:balanced?12:16);
    // A domed iris directed out and up, with a dark horizontal pupil.
    const n=new T.Vector3(.65*s,.71,.27).normalize();
    const h=new T.Vector3(n.z,0,-n.x).normalize();
    const v=h.clone().cross(n);
    const center=new T.Vector3(ex,ey-.012,ez).addScaledVector(n,.032);
    const p=new T.Vector3();
    const rings=[ [1,-.009,bronze],[.92,-.001,ink],[.81,.003,gold],[.56,.006,olive],[.51,.007,ink],[0,.009,ink] ];
    const sides=low?10:balanced?14:20;
    let start;
    for(const [r,height,color] of rings) {
      const next=marks.length;
      for(let k=0;k<(r?sides:1);k++){
        const t=2*PI*k/sides;
        p.copy(center).addScaledVector(n,height).addScaledVector(h,.022*r*cos(t))
          .addScaledVector(v,.018*r*sin(t)*(r>.55?1:.67));
        vertex(p.x,p.y,p.z,color);
      }
      if(start!==undefined)for(let k=0;k<sides;k++){
        const j=(k+1)%sides;
        if(r)index.push(start+k,next+k,next+j,start+k,next+j,start+j);
        else index.push(start+k,next,start+j);
      }
      start=next;
    }
    p.copy(center).addScaledVector(n,.008).addScaledVector(h,.004).addScaledVector(v,.003);
    oval(p.x,p.y,p.z,.0027,.0027,.0027,gleam,3,6);

    // Spiracles behind the eyes. Each has a raised forward hood and a
    // dark recessed opening so the inlet remains legible on a distant ray.
    for(const [radius,lift,color] of [[1.32,-.004,olive],[1,.011,honey],[.76,.009,bronze],[.68,.006,dusk],[0,.004,ink]]){
      const next=marks.length;
      for(let k=0;k<(radius?sides:1);k++){
        const t=2*PI*k/sides, x=s*.077+.023*radius*cos(t),z=.161+.031*radius*sin(t);
        vertex(x,surface(x,z)+lift*(1+.26*sin(t)),z,color);
      }
      if(radius<=1)for(let k=0;k<sides;k++){
        const j=(k+1)%sides;
        if(radius)index.push(start+k,next+k,next+j,start+k,next+j,start+j);
        else index.push(start+k,next,start+j);
      }
      start=next;
    }

    // Two low, semicircular pelvic fins just anterior to the tail.
    loft(low?5:balanced?7:10,low?6:balanced?9:12,(u,t)=>{
      const x=.098*s-.079*cos(PI*u), r=sin(PI*u);
      const z=-.29+.061*r*cos(t)+.51*(abs(x)-.098);
      return vertex(x,-.023+.011*r*sin(t),z,t<PI?olive:cream);
    });
  }

  // Rounded, tapering whip with a lateral blue stripe and dorsal spine.
  const tailY=z=>.01-.033*sin((-z-.238)*PI*.93);
  loft(low?17:balanced?24:34,low?8:balanced?12:16,(u,t,pole)=>{
    const z=-.238-.882*u, r=pole?0:.0275*(1-u)**2.31+.0028;
    const x=r*cos(t),y=tailY(z)+r*.91*sin(t);
    c.copy(olive).lerp(slate,smooth(u,.077,.85));
    c.lerp(stripe,(1-smooth(abs(sin(t)),.02,.44))*smooth(u,.15,.46));
    c.lerp(cream,.45*smooth(-sin(t),.42,.98));
    return vertex(x,y,z,c,2);
  });
  loft(low?5:9,low?5:8,(u,t)=>{
    const z=-.52-.15*u, r=.006*sin(u*PI)**.46*(1-u*.72);
    return vertex(r*cos(t),tailY(z)+.009+.024*u+r*sin(t),z,dusk,2);
  });

  const g=new T.BufferGeometry();
  for(const [key,values,width] of [
    ['position',pos,3],['color',colors,3],['mark',marks,1],
    ['skinIndex',indices,4],['skinWeight',blend,4],
  ])g.setAttribute(key,new T.Float32BufferAttribute(values,width));
  g.setIndex(index);g.computeVertexNormals();
  return g;
}

// Spots live in the unbent rest frame. Jitter the centres, size and hue,
// then prefilter both the dark rim and cyan core as they become subpixel.
export const stingrayDetail = `
  vec2 rayUV=vRest.xz*vec2(8.9,9.3)+vec2(.37,.63);
  vec2 mottling=sin(rayUV.yx*vec2(4.6,6.7)+1.8*sin(rayUV*2.8));
  rayUV+=.041*mottling+.011*sin(17.8*rayUV.yx);
  vec3 hashRay=fract(floor(rayUV).xyx*vec3(.1031,.11369,.13787));
  hashRay+=dot(hashRay,hashRay.yzx+19.19);
  vec3 jitter=fract((hashRay.xxy+hashRay.yzz)*hashRay.zyx);
  vec2 localRay=fract(rayUV)-.5-.51*(jitter.xy-.5);
  float spotRadius=.077+.158*jitter.z*jitter.z;
  float distRay=length(localRay*vec2(1.,.92+.24*jitter.y));
  float blurRay=clamp(.48*length(fwidth(rayUV)),.006,.21);
  float backMask=smoothstep(.63,.99,vMark)*(1.-smoothstep(1.,1.15,vMark));
  float freckle=sin(rayUV.x*31.+mottling.x*4.)*cos(rayUV.y*37.+5.*mottling.y);
  diffuseColor.rgb*=1.+backMask*(.061*(mottling.x+mottling.y)+
    .047*freckle*(1.-smoothstep(.019,.09,blurRay)));
  float spots=backMask;
  spots*=smoothstep(.043,.063,length(vec2(abs(vRest.x)-.08,vRest.z-.216)));
  spots*=1.-smoothstep(.54,1.9,blurRay/spotRadius);
  vec3 spotRay=mix(vec3(.006,.053,.083),vec3(.018,.25+.27*jitter.x,.90),
    1.-smoothstep(.71*spotRadius-blurRay,.82*spotRadius+blurRay,distRay));
  spotRay*=1.-.23*smoothstep(.12,.89,distRay/spotRadius);
  diffuseColor.rgb=mix(diffuseColor.rgb,spotRay,
    spots*(1.-smoothstep(spotRadius-blurRay,spotRadius+blurRay,distRay)));
`;
