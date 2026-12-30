// USA250, village lot 23. Dimensions are relative to the same lot floor
// used by the shell, the stair support and both interaction points.
import * as T from 'three';
import { USA_PORTICO as P } from '../island/village.js';
import { skyPhase, sunElevation } from '../skyCycle.js';

const PI=Math.PI,TAU=2*PI;
const tint=new T.Color();
function rng(seed){
  let k=seed;
  return ()=>((k=Math.imul(1664525,k)+1013904223>>>0)>>>8)/16777216;
}

// A single bed of quarried limestone. Stratified grain, a weathered face,
// pale inclusions and dark pores stay fixed to each stone as the camera moves.
function quarry(low){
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
    const l=240+a*21+b*15+c*12+13*(random()-.5)-(random()<.037?random()*53:0);
    data[i]=Math.min(l+3,255);data[i+1]=Math.min(l+2,255);data[i+2]=Math.min(l,255);data[i+3]=255;
  }
  const tex=new T.DataTexture(data,n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.colorSpace=T.SRGBColorSpace;
  tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.anisotropy=4;
  tex.needsUpdate=true;return tex;
}

function meshBuffer(){
  const position=[],uv=[],color=[],index=[];
  function face(a,b,c,d,paint,gain=1,tex=0){
    const k=position.length/3;
    const pts=d?[a,b,c,d]:[a,b,c];
    tint.setHex(paint);
    for(let i=0;i<pts.length;i++){
      const l=Array.isArray(gain)?gain[i]:gain;
      color.push(tint.r*l,tint.g*l,tint.b*l);position.push(...pts[i]);
    }
    if(tex)uv.push(...tex);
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

const white=0xfff1d6,marble=0xede4d5,cream=0xf0d8ad,ash=0xc8bba5,shade=0x897967,
 brass=0xbb7b31,gold=0xffcc65,glint=0xffe596,bronze=0x70441f,iron=0x26252a,
 blue=0x193353,navy=0x101e37,ink=0x0c1223,red=0xaa2032,wine=0x671523,
 walnut=0x653222,oak=0x9b5731,heart=0x391e19,ebony=0x251314,light=0xfff4ba;
const pair=[-1,1], clamp=x=>Math.max(0,Math.min(x,1));
// The village already supplies the distant shell, real stairs and portico
// columns. Keep a tiny replica of the revised dressing on that shell when
// the full residence is not streamed: same flag height, roof caps, lanterns,
// navy glazing, bunting and sign frames as the detailed counterpart.
let farStone, farGlass;
export function buildResidenceFar(uTime){
  const stone=meshBuffer(),lit=meshBuffer(),group=new T.Group();
  let tr=(x,y,z)=>[x,y,z];
  const local=(x,z,a=0)=>{
    const c=Math.cos(a),s=Math.sin(a);
    tr=(u,y,v)=>[x+c*u+s*v,y,z+c*v-s*u];
  };
  const face=(b,a,c,d,e,col,k=1)=>b.face(tr(...a),tr(...c),tr(...d),e&&tr(...e),col,k);
  const rect=(b,x,y,z,w,h,c,k=1)=>face(b,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z],c,k);
  function box(x,y,z,w,h,d,c,k=1){
    const a=x-w/2,b=x+w/2,f=y-h/2,g=y+h/2,l=z-d/2,m=z+d/2;
    rect(stone,x,y,m,w,h,c,k);rect(stone,x,y,l,w,h,c,k*.72);
    face(stone,[a,f,l],[a,f,m],[a,g,m],[a,g,l],c,k*.76);
    face(stone,[b,f,l],[b,f,m],[b,g,m],[b,g,l],c,k*.88);
    face(stone,[a,g,l],[b,g,l],[b,g,m],[a,g,m],c,k*1.08);
    face(stone,[a,f,l],[b,f,l],[b,f,m],[a,f,m],c,k*.58);
  }
  function strip(x,y,X,Y,z,w,c){
    const f=w/2/Math.hypot(Y-y,X-x),dx=(Y-y)*f,dy=(x-X)*f;
    face(stone,[x-dx,y-dy,z],[x+dx,y+dy,z],[X+dx,Y+dy,z],[X-dx,Y-dy,z],c);
  }
  function round(x,y,z,r,c,n=10){
    for(let i=0;i<n;i++){
      const p=a=>[x+r*Math.sin(a*TAU/n),y+r*Math.cos(a*TAU/n),z];
      face(stone,[x,y,z],p(i),p(i+1),null,c);
    }
  }
  function swag(x,y,z,r){
    const n=8,p=(i,t)=>[x-r*t*Math.cos(i*PI/n),y-r*t*Math.sin(i*PI/n),z];
    for(const [a,b,c] of [[0,.24,red],[.24,.35,white],[.35,.68,blue],[.68,.795,white],[.795,.98,red],[.98,1,gold]])
      for(let i=0;i<n;i++)face(stone,p(i,a),p(i,b),p(i+1,b),a?p(i+1,a):null,c,i%2?.88:1);
  }
  for(const front of [true,false]){
    if(front)local(0,8.4);else local(-9.75,0,-PI/2);
    const q=front?P.front:P.side,d=Math.max(q.out-.1,q.at+.46)-.08,span=front?9.75:8.4;
    for(const s of pair){
      const w=span-2.51,x=s*(2.51+w/2);
      // Leave both real 5 m portals open and let base shell supply the
      // stone support; the new cream courses lie just ahead of it.
      rect(stone,x,4.514,.019,w-.02,7.902,marble,.95);
      for(let j=0;j<10;j++)rect(stone,x,.914+j*.72,.024,w-.02,.012,ash,.76);
      for(const k of (front?[4.75,7.7]:[5.2])){
        const u=s*k;
        rect(stone,u,3.6,.118,1.60,3.62,shade,.72);
        rect(lit,u,3.6,.136,1.235,3.32,white,.95);
        rect(stone,u,3.6,.159,.062,3.39,cream);
        for(let j=1;j<5;j++)rect(stone,u,1.905+j*3.39/5,.157,1.27,.048,marble);
        for(const e of pair)rect(stone,u+e*.699,3.6,.17,.08,3.62,white);
        box(u,1.747,.195,1.95,.123,.37,marble);
        box(u,5.68,.25,2.129,.098,.442,white);
        if(k<6){
          face(stone,[u-.925,5.75,.383],[u+.925,5.75,.383],[u,6.218,.383],null,cream);
          for(const e of pair)strip(u,6.293,u+e*1.087,5.727,.41,.105,white);
          box(u,1.526,.295,1.496,.27,.346,0x435446);
          box(u,1.73,.38,1.35,.16,.22,0x385c31);
        }
      }
      box(s*3.197,4.214,.451,.275,.89,.12,iron);
      box(s*3.197,3.963,.803,.345,.49,.36,iron);
      rect(lit,s*3.197,3.98,1.001,.24,.33,light);
      box(s*3.197,4.24,.803,.39,.13,.36,brass);
      rect(stone,s*4.943,9.26,d+.03,3.3,1.168,ash);
      rect(stone,s*4.943,9.26,d+.049,3.17,1.042,cream);
      swag(s*(front?4.75:5.2),8.06,d+.187,front?1.355:1.117);
    }
    // Moldings and carved medallion match the new near portico, without
    // repeating the old structural columns or the stair contact treads.
    for(const [y,h,z,c] of [[8.137,.148,.158,white],[8.329,.207,.098,ash],[8.514,.074,.203,white],[9.961,.073,.215,ash],[10.114,.16,.363,cream],[10.258,.116,.403,white]])
      box(0,y,d+z-.126,13.96,h,.252,c);
    for(const s of pair)strip(0,12.177,s*7.08,10.401,q.out+.034,.251,white);
    round(0,11.013,q.out-.076,.632,brass);round(0,11.013,q.out-.054,.552,blue);round(0,11.013,q.out-.045,.36,gold);
    box(0,9.25,d+.003,6.236,1.467,.041,bronze);
    for(const s of pair){
      rect(stone,s*3.064,9.25,d+.057,.061,1.445,gold);
      rect(stone,0,9.25+s*.69,d+.057,6.15,.061,gold);
    }
  }
  // The four new lead slopes, paired chimneys and tall flag are the
  // long-range skyline identifiers. No old roof is removed or edit retargeted.
  local(0,0);
  for(let i=0;i<4;i++){
    const v=i%2?8.694:7.36,w=i%2?7.36:8.694;
    local(0,0,PI*i/2);
    face(stone,[-w,9.781,v],[w,9.781,v],[w*.08,10.659,v*.08],[-w*.08,10.659,v*.08],0x475967,[.56,.65,1,.93]);
  }
  local(0,0);
  for(const s of pair){
    const x=s*5.58,z=-3.28;
    box(x,10.897,z,1.322,2.12,1.116,marble);
    box(x,12.062,z,1.602,.172,1.39,white);
    for(const k of pair)box(x+k*.324,12.28,z,.36,.39,.36,0x897967);
  }
  box(0,10.79,0,1.76,.42,1.76,0x495766);
  box(0,13.795,0,.128,5.17,.128,white);
  box(0,16.384,0,.30,.26,.30,gold);
  // One shared material for the compact opaque batch and one for the glass;
  // the area manager disposes geometry on unload; these two tiny materials
  // live once per application rather than leaking per distant preview.
  if(!farStone){farStone=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});farStone.userData.shared=true;}
  if(!farGlass){farGlass=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});farGlass.userData.shared=true;}
  group.add(stone.mesh(farStone,'USA250 • distant porticos and skyline'),lit.mesh(farGlass,'USA250 • distant glass'));
  const flag=typeof document!=='undefined'?paradeFlag(true):null;if(flag)group.add(flag);
  group.selectRange=()=>{
    const day=clamp((sunElevation(skyPhase())+.19)*1.89);
    farStone.color.setRGB(.285+.715*day,.284+.716*day,.352+.648*day);
    farGlass.color.setRGB(1.12-.993*day,.61-.32*day,.205+.245*day);
    if(flag)flag.material.userData.time.value=uTime?.value||0;
  };
  group.selectRange();group.name='USA250 • residence far';return group;
}

export function buildResidence(low,S){
  const yard=meshBuffer(),hall=meshBuffer(),outsidePane=meshBuffer(),insidePane=meshBuffer(),random=rng(2501776),pools=[];
  let batch=yard,space;
  function local(x=0,z=0,a=0){
    const c=Math.cos(a),s=Math.sin(a);
    space=(u,y,v)=>[x+c*u+s*v,y,z+c*v-s*u];
  }
  local();
  const face=(a,b,c,d,color,k)=>batch.face(space(...a),space(...b),space(...c),d&&space(...d),color,k);
  function rect(x,y,z,w,h,color,k){
    const a=x-w/2,b=x+w/2,c=y-h/2,d=y+h/2;
    face([a,c,z],[b,c,z],[b,d,z],[a,d,z],color,k);
  }
  function box(x,y,z,w,h,d,color,k=1){
    const a=x-w/2,b=x+w/2,c=y-h/2,e=y+h/2,f=z-d/2,g=z+d/2;
    rect(x,y,g,w,h,color,[.82*k,.87*k,1.08*k,k]);
    rect(x,y,f,w,h,color,.72*k);
    for(const [u,l] of [[a,.6],[b,.78]])face([u,c,f],[u,c,g],[u,e,g],[u,e,f],color,k*l);
    for(const [u,l] of [[c,.46],[e,1.16]])face([a,u,f],[b,u,f],[b,u,g],[a,u,g],color,k*l);
  }
  function frame(x,y,z,w,h,r,c,k=1){
    for(const s of pair){
      rect(x+s*(w-r)/2,y,z,r,h-2*r,c,k*(s<0?1:.74));
      rect(x,y+s*(h-r)/2,z,w,r,c,k*(s<0 ? .72:1.21));
    }
  }
  function disc(x,y,z,r,c,n=low?12:24,hole=0,a=0){
    const p=(i,r)=>[x+r*Math.cos(a+TAU*i/n),y+r*Math.sin(a+TAU*i/n),z];
    for(let i=0;i<n;i++)face(p(i,hole),p(i,r),p(i+1,r),hole?p(i+1,hole):null,c,hole ? .91+.28*Math.cos(i*TAU/n-1.2):1);
  }
  function star(x,y,z,r,c=gold){
    const p=i=>[x+Math.sin(i*PI/5)*r*(i%2 ? .43:1),y+Math.cos(i*PI/5)*r*(i%2 ? .43:1),z];
    for(let i=0;i<10;i++)face([x,y,z+r*.185],p(i),p(i+1),null,c,i%2 ? .74:1.32);
  }
  function strip(x,y,X,Y,z,w,c,k){
    const l=w/2/Math.hypot(Y-y,X-x),dx=(Y-y)*l,dy=(x-X)*l;
    face([x-dx,y-dy,z],[x+dx,y+dy,z],[X+dx,Y+dy,z],[X-dx,Y-dy,z],c,k);
  }
  // Revolved profiles. Each ring specifies absolute height, radius, colour and gain.
  function turn(x,z,rings,n=low?8:14){
    const p=([y,r],i)=>[x+r*Math.cos(i*TAU/n),y,z+r*Math.sin(i*TAU/n)];
    for(let j=1;j<rings.length;j++)for(let i=0;i<n;i++){
      const a=rings[j-1],b=rings[j],k=(b[3]??1)*(.84+.24*Math.sin(i*TAU/n-.37)+.14*Math.cos(i*TAU/n*3));
      face(p(a,i),p(a,i+1),p(b,i+1),p(b,i),b[2],[k*.83,k*.9,k*1.15,k]);
    }
  }
  function halo(x,y,z,w){pools.push([...space(x,y,z),w]);}
  function lantern(x,y,z,scale=1){
    const t=(dy,r,c)=>[y+scale*dy,r*scale,c];
    turn(x,z,[t(-.66,.01),t(-.56,.087,brass),t(-.5,.246,iron),t(-.42,.24,bronze),
      t(-.39,.202,gold),t(.24,.275,light),t(.275,.332,gold),t(.35,.329,iron),
      t(.53,.092,iron),t(.57,.114,brass),t(.7,.018,iron)],6);
    for(let i=0;i<6;i++){
      const q=Math.cos(i*PI/3),s=Math.sin(i*PI/3);
      const point=(d,y1,w)=>[x+scale*(q*d-w*s),y+scale*y1,z+scale*(s*d+w*q)];
      face(point(.224,-.41,-.022),point(.224,-.41,.022),point(.302,.273,.022),point(.302,.273,-.022),iron);
    }
    halo(x,y,z,3.2*scale);
  }
  function column(x,z,start,end,inside=false){
    const a=start+.39,b=end-.45,n=low?16:32;
    turn(x,z,[[start+.186,.4],[a-.103,.475,marble],[a-.043,.471,white],[a,.372,ash],[a+.053,.368,white]],low?10:18);
    // Shallow, continuous flutes and a restrained entasis.
    for(let i=0;i<n;i++){
      const p=(j,h)=>{const r=.341-.046*h+.008*Math.sin(h*PI)+(j%2 ? .009:0);
        return [x+r*Math.cos(j*TAU/n),a+.046+(b-a-.046)*h,z+r*Math.sin(j*TAU/n)];};
      const k=j=>(.92+.26*Math.sin(j*TAU/n-.87))*(j%2 ? .74:1.13);
      for(const [u,v,f,g] of [[0,.16,.53,1],[.16,.81,1,1.04],[.81,1,1.04,.52]])
        face(p(i,u),p(i+1,u),p(i+1,v),p(i,v),marble,[k(i)*f,k(i+1)*f,k(i+1)*g,k(i)*g]);
    }
    turn(x,z,[[b-.1,.3],[b-.047,.341,ash],[b,.351,inside?gold:white],[b+.08,.351,cream],[b+.172,.46,marble],[b+.264,.48,white]],low?10:18);
    for(const s of pair){
      disc(x+s*.333,b+.196,z+.45,.126,ash);
      disc(x+s*.333,b+.196,z+.465,.123,white,12,.091);
      disc(x+s*.333,b+.196,z+.48,.061,cream,10);
    }
    box(x,end-.18,z,.954,.091,.95,cream);
    box(x,end-.056,z,.971,.099,.989,marble);
  }
  function bunting(x,y,z,r){
    const n=low?18:36;
    const p=(i,t)=>[x-r*t*Math.cos(i*PI/n),y-r*t*Math.sin(i*PI/n),z+r*(.014+.033*t)*(i%2?1:0)];
    for(const [u,v,c] of [[0,.24,red],[.24,.35,white],[.35,.68,blue],[.68,.795,white],[.795,.98,red],[.98,1,gold]]){
      for(let i=0;i<n;i++){
        const k=i%2?[.94,.97,.5,.63]:[.6,.51,1,1.09];
        face(p(i,u),p(i,v),p(i+1,v),u?p(i+1,u):null,c,k);
      }
    }
    for(let i=0;i<9;i++){
      const [a,b]=p((i+.5)*n/9,.514);star(a,b,z+.05*r,.079*r,white);
    }
    box(x,y+.03,z-.03,2*r+.093,.067,.146,brass);
  }

  function greenery(x,y,z,span,count,depth,flowers){
    const n=low?Math.ceil(count*.53):count;
    for(let j=0;j<n;j++){
      const a=j*2.4,rx=Math.cos(a),rz=Math.sin(a),len=.11+.19*random();
      const h=.043+.179*random(),u=x+(random()-.5)*span,v=z+(random()-.5)*depth;
      const w=.036+.06*random(),c=[0x2c5636,0x385c31,0x517737,0x758b40][j%4];
      face([u,y,v],[u+rx*len*.6+w*rz,y+h,v+rz*len*.6-rx*w],
        [u+rx*len,y+h*.693,v+rz*len],[u+rx*len*.6-w*rz,y+h,v+rz*len*.6+rx*w],c,[.36,1.19,.92,.73]);
      if(j%4||!flowers)continue;
      const b=y+h+.059,shade=j%12?0xc92734:0xffefda;
      for(let k=0;k<5;k++){
        const offset=i=>[u+.082*Math.cos(i*TAU/5),b+.079*Math.sin(i*TAU/5),v+.048];
        face([u,b,v],offset(k-.46),offset(k+.46),null,shade,k%2?.82:1.33);
      }
    }
  }
  function glass(x,y,z,w,h,inside){
    const a=x-w/2,b=y-h/2;
    rect(x,y,z,w+.33,h+.23,shade,.57);
    for(let i=0;i<2;i++)for(let j=0;j<5;j++){
      const u=a+w*(.25+.5*i),v=b+h*(j+.5)/5,base=batch;
      batch=inside?insidePane:outsidePane;
      rect(u,v,z+.012,w/2-.036,h/5-.048,0xfff8ea,
        inside?[.74,.82,1.05,1.1]:[.44+.108*j,.36+.111*j,.53+.12*j,.58+.124*j]);
      batch=base;
      if(!low)rect(u-w*.21,v,z+.021,.038,h/5-.096,inside?white:0xb4bfc1,.85);
    }
    for(let i=1;i<5;i++)rect(x,b+h*i/5,z+.034,w,.048,marble);
    rect(x,y,z+.036,.068,h,white);
    frame(x,y,z+.042,w+.172,h+.16,.082,marble);
    frame(x,y,z+.06,w+.27,h+.257,.048,inside?brass:cream);
  }

  for(const front of [true,false]){
    if(front)local(0,8.4);else local(-9.75,0,-PI/2);
    const q=front?P.front:P.side,span=front?9.75:8.4,d=Math.max(q.out-.1,q.at+.46)-.08;
    // The side plinth follows the cheek of the stair and wraps the corner.
    // The porch slab terminates in the grade at the uphill end of Powder Lane.
    if(front){
      for(const x of [-5.134,5.134]){
        box(x,.291,.128,3.891,.377,.185,ash);
        box(x,.192,.21,3.874,.086,.076,marble);
      }
      for(let k=0;k<10;k++){
        const x=-6.3+k*1.4;
        box(x,-.324,.803,1.389,.845,1.68,k%2?ash:0xb6a892);
        box(x,.093,.803,1.393,.077,1.717,marble);
      }
    }else for(let k=0;k<5;k++){
      const top=.12-1.03*(k+1)/6,z=.15+.38*(k+1);
      rect(0,top-.092,z+.014,5.52,.155,ash,[.84,.89,.72,.76]);
      box(0,top-.013,z-.164,5.523,.031,.381,marble);
      for(const x of [-1.516,0,1.516])rect(x,top-.092,z+.021,.014,.147,shade);
    }
    for(const s of pair){
      const width=span-(front?6.97:3.2),center=s*(span-width*.5);
      box(center,-.288,.124,width,1.332,.212,ash);
      for(let j=0;j<3;j++){
        const n=front?2:4;
        for(let k=0;k<n;k++)rect(center+width*((k+.5)/n-.5),-.731+.39*j,.243,width/n-.018,.375,ash,.72+.09*((j+k)%3));
      }
      box(center,.32,.17,width,.139,.262,marble);
      // Turn the stepped moldings back into the roofline.
      for(const [y,h,end,c] of [[8.15,.165,d+.139,white],[8.481,.115,d+.196,cream],[10.12,.22,d+.303,white],[10.287,.106,d+.409,marble]])
        box(s*6.982,y,end/2,.276,h,end-.01,c);
      const L=span-2.51;
      // Jointed whitewashed courses, with shadow under the projecting entablature.
      for(let j=0;j<11;j++){
        const a=j%2?1.16:2.53;
        let u=0;
        while(u<L-.004){
          const v=Math.min(L,u+(u===0?a:2.53)),k=(.91+.081*random())*(front?1:.81);
          rect(s*(2.51+(u+v)*.5),.914+j*.72,.018,v-u-.012,.702,marble,
            [k*.93,k*.96,k*.94,k]);
          u=v;
        }
      }
      const half=(span+3.18)/2;
      box(s*half,.539,.165,span-3.18,.107,.15,ash);
      box(s*2.748,3.55,.298,.456,6.95,.069,marble);
      box(s*2.923,3.57,.349,.067,7.05,.087,ash);
      box(s*2.666,3.57,.349,.068,7.04,.071,white);
      box(s*2.812,.418,.336,.606,.55,.154,ash);
      box(s*2.814,6.917,.367,.621,.213,.168,white);
      // A molded, recessed reveal along the actual opening.
      box(s*2.546,3.52,-.162,.071,6.83,.75,walnut);
      box(s*2.578,3.52,.202,.048,6.84,.076,brass);
      const xs=front?[4.75,7.7]:[5.2];
      for(const x of xs){
        glass(s*x,3.6,.118,1.27,3.39,false);
        box(s*x,1.747,.195,1.95,.123,.37,marble);
        box(s*x,5.517,.209,1.977,.102,.405,ash);
        box(s*x,5.68,.25,2.129,.098,.442,white);
        if(!low||x<6){
          box(x*s,1.526,.295,1.496,.27,.346,0x435446);
          box(x*s,1.644,.313,1.606,.087,.387,0x304339);
          frame(x*s,1.51,.478,1.361,.138,.024,brass);
          greenery(x*s,1.68,.387,1.35,60,.2,true);
        }
        if(x<6){
          face([s*x-.925,5.75,.383],[s*x+.925,5.75,.383],[s*x,6.218,.383],null,cream);
          for(const r of pair)strip(s*x,6.293,s*x+r*1.087,5.727,.41,.105,white);
          star(s*x,5.922,.416,.148,brass);
        }
      }
      // Plinth & individual scroll brackets. Nothing extends into the stair run.
      for(const x of q.cols)if(s*x>0){
        const rise=front?Math.max(0,(x-1)*.091):0;
        if(rise)box(x,.131+rise/2,q.at,.828,rise+.07,.816,ash);
        box(x,.218+rise,q.at,.83,.22,.82,marble);
        column(x,q.at,.12+rise,P.colTop);
        if(!front){
          box(x,-.465,q.at,1.001,.957,1.003,ash);
          box(x,.035,q.at,1.12,.17,1.111,marble);
          frame(x,-.439,q.at+.511,.828,.7,.056,marble);
        }
      }
      if(!front){
        box(3*s,-.131,1.101,.446,1.599,1.935,ash);
        box(3*s,.646,1.093,.515,.141,2.058,marble);
        box(3*s,.418,2.073,.518,.629,.168,marble);
        frame(3*s,-.213,2.088,.361,.998,.044,cream);
        box(3*s,.878,1.876,.532,.32,.546,ash);
        lantern(3*s,1.601,1.876,1.03);
      }
      // Pier lights and shadowed eaves.
      box(s*3.197,4.214,.451,.275,.89,.12,iron);
      box(s*3.197,4.505,.645,.094,.102,.412,bronze);
      lantern(s*3.197,3.963,.803,.831);
      rect(s*4.943,9.26,d+.026,3.33,1.168,ash);
      rect(s*4.943,9.26,d+.041,3.2,1.079,marble);
      frame(s*4.943,9.26,d+.061,3.166,1.066,.058,cream);
      for(let j=0;j<3;j++)star(s*(4.14+j*.8),9.25,d+.087,j===1?.32:.203,brass);
      bunting(s*(front?4.75:5.2),8.06,d+.187,front?1.355:1.117);
    }
    box(0,7.163,.358,5.953,.223,.114,marble);
    box(0,7.351,.367,6.305,.1,.21,ash);
    box(0,7.475,.374,6.514,.123,.362,white);
    box(0,7.8,q.at,.056,.512,.054,bronze);
    lantern(0,7.161,q.at,.823);
    const n=low?22:36;
    // A stepped portico with projected dentils, a carved star and gilt fillets.
    for(const [y,h,z,c] of [[8.137,.148,.158,white],[8.329,.207,.098,ash],[8.514,.074,.203,white],
       [9.961,.073,.215,ash],[10.114,.16,.363,cream],[10.258,.116,.403,white]]){
      box(0,y,d+z-.126,13.96,h,.252,c);
    }
    for(let i=0;i<n;i++)box((i-(n-1)/2)*13.51/n,9.888,d+.149,.204,.163,.244,marble);
    for(const s of pair){
      strip(0,12.177,s*7.08,10.401,q.out+.034,.251,white);
      strip(0,11.995,s*6.65,10.339,q.out+.036,.061,ash);
      strip(s*.782,11.133,s*3.355,10.548,q.out-.134,.074,cream);
    }
    disc(0,11.013,q.out-.076,.632,brass);
    disc(0,11.013,q.out-.054,.552,blue);
    disc(0,11.013,q.out-.045,.498,gold,24,.477);
    star(0,11.013,q.out-.034,.441);
    box(0,9.25,d+.003,6.236,1.467,.041,bronze);
    frame(0,9.25,d+.056,6.148,1.445,.061,gold);
  }

  local(-9.35,8);
  box(0,-.295,0,1.382,1.293,1.384,ash);
  box(0,.314,0,1.423,.177,1.412,marble);
  box(0,.772,0,1.358,.674,1.342,marble);
  box(0,1.162,0,1.452,.126,1.441,cream);
  for(const y of [8.937,9.57,9.853]){
    box(0,y,0,1.563,.181,1.624,marble);
    box(0,y-.125,0,1.49,.092,1.489,ash);
  }
  box(0,4.935,0,1.205,7.402,1.211,marble);
  for(let i=0;i<8;i++)box(0,1.809+i*.9,0,1.217,.022,1.22,ash);
  box(0,8.619,0,1.354,.262,1.351,cream);
  box(0,8.802,0,1.439,.177,1.421,white);
  // Lead roof, folded ridge seams and paired brick chimney stacks. The mast
  // footing is behind the pediment, never balanced on the balustrade.
  local();
  for(let i=0;i<4;i++){
    const v=i%2?8.694:7.36,w=i%2?7.36:8.694;
    local(0,0,PI*i/2);
    const n=low?8:16;
    const point=(j,t,h=0)=>[w*(2*j/n-1)*t,10.735-.954*t+h,v*t];
    for(let j=0;j<n;j++){
      face(point(j,1),point(j+1,1),point(j+1,.08),point(j,.08),0x475967,[.56,.65,1,.93]);
      face(point(j,1),point(j,.08),point(j,.08,.051),point(j,1,.051),0x25303c);
    }
    box(0,9.824,v,2*w,.12,.142,0x526676);
  }
  local();
  for(const s of pair){
    const x=s*5.58,z=-3.28;
    box(x,10.897,z,1.322,2.12,1.116,marble);
    box(x,10.441,z,1.572,.32,1.326,0x485766);
    for(let j=0;j<4;j++)box(x,11.012+.208*j,z,1.335,.014,1.13,ash);
    box(x,11.885,z,1.49,.185,1.297,ash);
    box(x,12.062,z,1.602,.172,1.39,white);
    for(const k of pair)turn(x+.324*k,z,[[12.08,.186],[12.36,.151,ash],[12.401,.215,marble],[12.47,.21,cream],[12.475,.025,iron]],8);
  }
  turn(0,0,[[10.58,1.28],[10.99,1.08,0x495766],[11.05,.451,bronze],[11.33,.184,brass],[11.39,.086,gold],[16.25,.064,white],[16.384,.155,gold],[16.528,.006,gold]]);


  // State room. Faces are measured in from the plaster line. Portal widths
  // match the walk volume through the street shell all the way to the top.
  batch=hall;
  const inset=0x214565,panel=0x48688a;
  function pilaster(x,w=.41){
    box(x,4.14,.137,w,7.98,.183,cream);
    for(const s of pair)rect(x+s*w*.44,4.349,.245,.027,6.6,white);
    if(!low)for(let j=-2;j<=2;j++)rect(x+w*.141*j,4.349,.255,w*.063,6.485,ash,.79);
    for(const [y,h,k,c] of [[.458,.59,1.42,ash],[.839,.175,1.476,white],[.979,.089,1.35,gold],
      [7.7,.086,1.11,brass],[7.913,.293,1.362,white],[8.093,.08,1.53,gold],[8.221,.182,1.64,cream]])
      box(x,y,.19,w*k,h,.259,c);
  }
  function pendant(x,y,z){
    box(x,y,z-.215,.207,.769,.111,bronze);
    box(x,y-.174,z-.091,.066,.071,.354,brass);
    lantern(x,y+.079,z+.087,.707);
  }
  function curtains(x,width){
    const a=width/2;
    box(x,7.45,.347,width+1.09,.104,.137,brass);
    for(const s of pair){
      const w=low?6:14;
      for(let j=0;j<w;j++){
        const p=(j,y,b,bend)=>[x+s*(a+.125+(j/w-.5)*b+bend),y,.37+(j%2)*.103];
        const k=j%2?[1.1,.48,.31,.97]:[.42,1.06,.85,.25];
        face(p(j,1.33,.68,0),p(j+1,1.33,.68,0),p(j+1,3.54,.286,.095),p(j,3.54,.286,.095),red,k);
        face(p(j,3.54,.286,.095),p(j+1,3.54,.286,.095),p(j+1,7.4,.779,-.14),p(j,7.4,.779,-.14),red,k);
      }
      box(x+s*(a+.226),3.56,.405,.354,.148,.209,gold);
      strip(x+s*(a+.15),3.52,x+s*(a-.034),2.923,.494,.039,brass);
      turn(x+s*(a-.034),.493,[[2.764,.066],[2.914,.035,gold],[2.972,.01,brass]],6);
    }
    const n=low?10:22;
    for(let j=0;j<n;j++){
      const p=(j,h)=>[x+(j/n-.5)*(width+.826),7.417-h*(.293+.411*Math.sin(PI*j/n)),.499+.028*(j%2)];
      face(p(j,0),p(j+1,0),p(j+1,.924),p(j,.924),wine,[.32,.51,.88,1.1]);
      face(p(j,.924),p(j+1,.924),p(j+1,1),p(j,1),gold);
    }
  }
  function sash(x,w){
    glass(x,4.387,.144,w,4.328,true);
    box(x,2.098,.21,w+.62,.169,.309,white);
    box(x,6.811,.219,w+.65,.175,.316,cream);
    curtains(x,w);
  }
  function picture(x,y,w,h){
    rect(x,y,.083,w+.598,h+.573,heart);
    for(const [k,z,r,c] of [[.52,.109,.111,brass],[.333,.116,.087,gold],[.16,.13,.063,bronze],[.087,.141,.043,glint]])
      frame(x,y,z,w+k,h+k,r,c);
    for(const i of pair)for(const j of pair)star(x+i*(w/2+.181),y+j*(h/2+.17),.151,.102,glint);
  }
  for(let i=0;i<4;i++){
    const doorway=i>1,len=i%2?15.8:18.5;
    local(...[[0,-7.9,0],[9.25,0,-PI/2],[0,7.9,PI],[-9.25,0,PI/2]][i]);
    const l=len/2;
    for(const [a,b] of doorway?[[-l,-2.5],[2.5,l]]:[[-l,l]]){
      const w=b-a,x=(a+b)/2,n=Math.round(w/1.56);
      rect(x,4.511,.018,w,8.816,inset,[.33,.47,1,.72]);
      box(x,.726,.061,w,1.176,.091,navy);
      for(let j=0;j<n;j++){
        const u=a+(j+.5)*w/n;
        frame(u,.827,.125,w/n-.14,.917,.039,brass);
        rect(u,.827,.129,w/n-.265,.803,blue,[.4,.66,1,.81]);
      }
      box(x,.232,.122,w,.177,.182,heart);
      const chairRail=(p,m)=>{
        box(p,1.414,.152,m,.127,.193,cream);
        box(p,1.503,.136,m,.068,.19,brass);
      };
      if(i===1){
        const start=S.chart.v-S.chart.w/2-.31,end=S.chart.v+S.chart.w/2+.31;
        chairRail((a+start)/2,start-a);chairRail((b+end)/2,b-end);
      }else chairRail(x,w);
      const count=doorway?2:4;
      for(let j=0;j<count;j++){
        const t=w/count,u=a+(j+.5)*t;
        rect(u,4.692,.038,t-.354,5.911,panel,[.38,.56,.84,.65]);
        frame(u,4.692,.053,t-.45,5.806,.041,cream,.76);
        frame(u,4.692,.056,t-.609,5.653,.021,brass);
      }
    }
    if(doorway){
      rect(0,7.69,.022,5.05,1.37,blue);
      box(0,7.167,.184,5.79,.251,.353,cream);
      box(0,7.366,.192,5.931,.127,.424,brass);
      for(const s of pair)pilaster(s*2.774,.468);
      for(let j=-2;j<=2;j++)star(j*.6,7.773,.158,j===0?.267:.16);
    }
    for(const s of pair)pilaster(s*(l-.36),.535);
    for(const [y,h,d,c] of [[8.145,.188,.28,cream],[8.29,.09,.27,brass],[8.447,.228,.31,white],[8.663,.2,.42,ash],[8.836,.171,.58,white]])
      box(0,y,d*.51,len,h,d,c);
    if(!low)for(let j=-16;j<=16;j++)box(j*len/34,8.534,.336,.184,.184,.145,white);
    if(i===0){
      picture(0,S.board.y,S.board.w,S.board.h);
      for(const s of pair){
        pilaster(s*6.863);
        pendant(s*6.848,4.274,.566);
        sash(s*7.873,1.15);
        bunting(s*3.834,7.836,.145,1.171);
      }
      disc(0,7.237,.111,.747,brass);
      disc(0,7.237,.121,.682,navy);
      disc(0,7.237,.132,.625,gold,36,.602);
      star(0,7.237,.145,.446);
    }else if(i===1){
      picture(S.chart.v,S.chart.y,S.chart.w,S.chart.h);
      for(const s of pair){
        sash(-.1+s*5.42,1.932);
        pilaster(-.5+s*3.066);
        pendant(-.5+s*3.066,4.39,.565);
      }
      bunting(-.5,7.479,.245,1.474);
    }else if(i===2){
      for(const s of pair){
        sash(s*4.653,1.466);
        sash(s*7.614,1.435);
        pilaster(s*6.12);
      }
    }else{
      for(const s of pair){sash(s*5.176,1.981);pendant(s*2.767,4.325,.566);}
    }
  }
  local();
  for(const s of pair){
    box(7.6*s,.941,5.75,.856,.506,.856,marble);
    box(7.6*s,.72,5.75,1.067,.087,1.066,ash);
    box(7.6*s,1.164,5.75,.937,.11,.927,cream);
    // Garden urns remain entirely on the existing solid corner daises.
    const X=6.91*s,Z=4.333;
    box(X,.82,Z,.716,.191,.691,ash);
    turn(X,Z,[[.88,.33],[.947,.342,brass],[1.028,.19,bronze],[1.096,.157,gold],
      [1.225,.29,blue],[1.416,.416,blue],[1.474,.478,gold],[1.539,.434,brass],[1.548,.03,heart]]);
    greenery(X,1.535,Z,.561,72,.37,true);
    for(let j=0;j<14;j++){
      const a=j*2.4,x=Math.sin(a),v=Math.cos(a),h=1.897+.625*random();
      face([X,1.541,Z],[X+.32*x+.108*v,1.973,Z+.315*v-.108*x],
        [X+.464*x,h,Z+.51*v],[X+.32*x-.108*v,1.924,Z+.315*v+.108*x],
        j%2?0x446938:0x2b5540,[.25,1,1.42,.739]);
    }
    column(7.6*s,5.75,1.02,8.65,true);
    box(7.6*s,8.715,5.75,1.26,.22,1.26,marble);
    for(const [x,z,w,d,y] of [[7.298,5.451,3.87,4.831,.437],[7.6,5.767,3.228,4.202,.682]]){
      box(x*s,y-.118,z,w,.304,d,marble);
      box(x*s,y-.042,z,w+.019,.048,d+.016,brass);
    }
  }

  // Recessed plaster ceiling and twin cut-glass pendants.
  space=(x,z,h)=>[x,9.1-h,z];
  rect(0,0,0,18.49,15.793,cream,.88);
  for(let i=-2;i<=2;i++)for(let j=-1;j<=1;j++){
    const x=3.52*i,z=4.944*j;
    rect(x,z,.02,3.34,4.74,ash,.74);
    rect(x,z,.044,3.217,4.598,marble,[.67,.79,.93,.85]);
    frame(x,z,.057,3.09,4.49,.067,white);
    frame(x,z,.072,2.93,4.33,.026,brass);
    if(i||!j){disc(x,z,.088,.392,cream,20,.31);star(x,z,.096,.263,brass);}
  }
  for(const z of [-2.48,2.48]){
    disc(0,z,.11,1.326,ash);
    disc(0,z,.124,1.271,white,28,1.169);
    disc(0,z,.145,1.086,cream);
    disc(0,z,.161,.757,brass,24,.692);
    for(let j=0;j<12;j++)star(.921*Math.cos(j*PI/6),z+.921*Math.sin(j*PI/6),.156,.114);
  }
  local();
  for(let i=-2;i<=2;i++)if(i!==2)box((i+.5)*3.52,8.919,0,.176,.237,14.994,white);
  for(const z of [-2.48,2.48]){
    const n=low?10:18;
    turn(0,z,[[8.956,.311],[8.789,.185,brass],[8.724,.045,gold],[8.313,.046,brass],
      [8.263,.181,bronze],[8.203,.215,gold],[8.077,.12,brass],[7.616,.149,glint],
      [7.367,.372,gold],[7.211,.211,white],[6.836,.384,light],[6.671,.18,gold],
      [6.542,.153,brass],[6.294,.012,light]],n);
    turn(0,z,[[6.991,.913],[7.072,.96,brass],[7.151,.96,gold],[7.178,.762,bronze]],n);
    for(let j=0;j<n;j++){
      const angle=j*TAU/n,u=Math.cos(angle),v=Math.sin(angle);
      function crystal(a,b,y,Y,w,W,c,k=1){
        const p=(r,t,h)=>[r*u-t*v,h,z+r*v+t*u];
        face(p(a,-w,y),p(a,w,y),p(b,W,Y),p(b,-W,Y),c,k);
        face(p(a+w,0,y),p(a-w,0,y),p(b-W,0,Y),p(b+W,0,Y),c,k*1.32);
      }
      const k=.66+.369*Math.cos(j*3.47);
      crystal(.204,.386,8.232,7.698,.023,.033,white,k);
      crystal(.386,.882,7.698,7.132,.033,.047,glint,k);
      crystal(.913,.711,7.039,6.773,.045,.072,white,k);
      crystal(.711,.193,6.773,6.54,.072,.037,light,k);
      crystal(.962,.986,7.101,6.91,.023,.081,glint);
      crystal(.986,.986,6.91,6.724,.081,0,white,k);
      if(j%2===0){
        turn(1.012*u,z+1.012*v,[[7.05,.015],[7.19,.098,brass],[7.226,.128,gold],[7.27,.061,gold],
          [7.508,.065,0xffe7a6],[7.557,.084,light],[7.668,.007,0xfffdea]],6);
      }
    }
    halo(0,7.172,z,5.23);
  }
  // Registration counter with inset leather panels, a double return,
  // two shaded lamps and a hinged ledger with chased brass corners.
  const D=S.desk,z=D.v;
  box(0,.679,z,D.w-.081,1.094,1.036,walnut);
  for(const [y,h,w,d,c] of [[.206,.146,5.616,1.15,heart],[.319,.062,5.528,1.118,brass],
      [1.096,.082,5.672,1.136,oak],[1.148,.042,5.699,1.164,gold],[1.226,.119,5.78,1.218,heart],
      [1.291,.025,5.746,1.206,oak]])box(0,y,z,w,h,d,c);
  for(let j=-2;j<=2;j++){
    const x=j*1.076;
    rect(x,.696,z+.534,.989,.673,navy);
    frame(x,.696,z+.552,.934,.608,.034,brass);
    if(j===0){disc(0,.695,z+.576,.236,gold,20,.208);star(0,.695,z+.59,.175);}
    else rect(x,.696,z+.571,.802,.491,blue,[.36,.7,.87,.49]);
  }
  for(const s of pair){
    const x=2.486*s;
    box(x,1.318,z,.51,.024,.642,heart);
    turn(x,z,[[1.33,.202],[1.37,.218,bronze],[1.399,.189,gold],[1.435,.091,brass],[1.481,.061,gold],
      [1.503,.091,brass],[1.509,.043,gold],[1.554,.179,bronze],[1.58,.231,gold],[1.842,.139,light],
      [1.862,.147,gold],[1.888,.049,brass],[1.933,.012,gold]],12);
    halo(x,1.727,z,1.283);
  }
  box(-1.57,1.314,z+.02,.744,.018,.75,heart);
  box(1.442,1.316,z,.342,.019,.342,heart);
  box(0,1.311,z,2.418,.015,.913,bronze);
  box(0,1.322,z,2.36,.012,.863,0x17463f);
  for(const s of pair){
    box(.349*s,1.353,z,.679,.05,.773,heart);
    box(.353*s,1.398,z,.619,.053,.733,cream);
    const sheet=(a,b)=>[s*a,1.431+.027*Math.sin(PI*a/.64),z+b];
    for(let j=0;j<6;j++){
      const a=.042+.102*j,b=a+.102;
      face(sheet(a,-.36),sheet(a,.36),sheet(b,.36),sheet(b,-.36),0xffe2ad);
      for(let i=0;i<11;i++){
        if(i%3===1&&j===5)continue;
        const t=-.259+.051*i;
        const ink=(x,h)=>{const q=sheet(x,h);q[1]+=.006;return q;};
        face(ink(a+.025,t),ink(b-.005,t),ink(b-.005,t+.006),ink(a+.025,t+.006),walnut);
      }
    }
  }
  for(let i=0;i<3;i++){
    const x=-1.571+.046*i,h=1.374+i*.127;
    box(x,h,z+.021,.581,.117,.582,cream);
    for(const s of pair)box(x,h+s*.057,z+.021,.631,.023,.608,[wine,blue,walnut][i]);
    box(x,h,z+.304,.638,.119,.062,[wine,blue,walnut][i]);
    for(const s of pair)rect(x+s*.203,h,z+.341,.021,.109,brass);
  }
  turn(1.438,z,[[1.31,.126],[1.473,.123,ink],[1.512,.072,blue],[1.547,.073,gold],[1.561,.036,iron]]);
  // Split feather barbs, curved shaft and a narrow bright rachis.
  const vane=(t,w)=>[1.433+.51*t-.41*w,1.545+.427*t-.093*t*t+w,z+.017*t];
  for(let j=0;j<24;j++){
    const a=.19+j*.032,b=a+.033,k=Math.sin((a-.185)*PI/.801);
    for(const s of pair){
      const w=s*(s>0?.084:.061)*k*(j===13?.56:1);
      face(vane(a,0),vane(b,0),vane(b+.075,w),vane(a+.076,w*.96),s<0?cream:white,.8+.18*(j%3));
    }
  }
  strip(1.438,1.55,1.916,1.866,z+.025,.014,brass);


  const group=new T.Group(),grain=quarry(low);
  const material=()=>new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,map:grain,toneMapped:false});
  const outside=yard.mesh(material(),'USA250 • porticos'),inside=hall.mesh(material(),'USA250 • state room');
  const outerGlass=outsidePane.mesh(material(),'USA250 • outer glass'),innerGlass=insidePane.mesh(material(),'USA250 • inner glass');
  group.add(outside,inside,outerGlass,innerGlass);
  let mast=null;
  if(typeof document!=='undefined'){
    mast=paradeFlag(low);group.add(mast);
    group.add(parquet(low,S));
    const canvas=document.createElement('canvas');canvas.width=canvas.height=64;
    const g=canvas.getContext('2d'),r=g.createRadialGradient(32,32,0,32,32,32);
    r.addColorStop(0,'rgba(255,217,142,.47)');r.addColorStop(.33,'rgba(246,168,82,.15)');r.addColorStop(1,'rgba(255,159,51,0)');
    g.fillStyle=r;g.fillRect(0,0,64,64);
    // One billboard batch. Screen-facing corners are offset in view space.
    const pos=[],uv=[],index=[],width=[];
    for(const [x,y,z,w] of pools){
      const i=pos.length/3;
      for(let j=0;j<4;j++){pos.push(x,y,z);width.push(w);}
      uv.push(0,0,1,0,1,1,0,1);
      index.push(i,i+1,i+2,i,i+2,i+3);
    }
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    geo.setAttribute('haloWidth',new T.Float32BufferAttribute(width,1));
    geo.setIndex(index);
    const glow=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),blending:T.AdditiveBlending,transparent:true,depthWrite:false,toneMapped:false});
    glow.onBeforeCompile=shader=>{
      shader.vertexShader='attribute float haloWidth;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        mvPosition.xy+=(uv-.5)*haloWidth;
        gl_Position=projectionMatrix*mvPosition;
      `);
    };
    const lights=new T.Mesh(geo,glow);lights.name='USA250 • lantern glow';group.add(lights);
  }
  const update=(t=0)=>{
    const day=clamp((sunElevation(skyPhase())+.19)*1.89);
    outside.material.color.setRGB(.285+.715*day,.284+.716*day,.352+.648*day);
    inside.material.color.setRGB(.95+.05*day,.84+.16*day,.76+.24*day);
    outerGlass.material.color.setRGB(1.12-.993*day,.61-.32*day,.205+.245*day);
    innerGlass.material.color.setRGB(1.02-.389*day,.642+.092*day,.293+.633*day);
    if(mast)mast.material.userData.time.value=t;
  };
  update();group.name='USA250 • residence';return {group,update,dispose(){grain.dispose();for(const m of [outside,inside,outerGlass,innerGlass])m.material.dispose();}};
}


// The deck is a single atlas so adjacent boards, inlays and textile borders
// cannot fight over depth. Work in centimetres from the Powder Lane axis.
function parquet(low,S){
  const cv=document.createElement('canvas'),N=low?768:1536;
  cv.width=N;cv.height=Math.round(N*15.8/18.5);
  const g=cv.getContext('2d'),random=rng(1789);
  g.scale(cv.width/1850,cv.height/1580);g.translate(925,790);
  const paint=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h);};
  const round=(x,y,r,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,TAU);g.fill();};
  function five(x,y,r,c){
    g.fillStyle=c;g.beginPath();
    for(let i=0;i<10;i++){const a=i*PI/5,l=i%2?r*.436:r;g.lineTo(x+l*Math.sin(a),y-l*Math.cos(a));}
    g.closePath();g.fill();
  }
  const rim='#e9bc67',gilt='#b67f37',indigo='#132342',wine='#7a1828';
  paint(-925,-790,1850,1580,'#341810');
  const woods=['#965530','#814025','#814329','#995731','#aa6840','#8b502f','#844832','#764128'];
  g.save();g.rotate(PI/4);
  for(let i=-11;i<11;i++)for(let j=-11;j<11;j++){
    g.save();g.translate(i*118+59,j*118+59);if((i+j)%2)g.rotate(PI/2);
    for(let m=-2;m<2;m++){
      const y=m*29.5;
      paint(-58.77,y+.47,117.41,28.46,woods[Math.floor(8*random())]);
      paint(-58.5,y+.4,117,.85,'#ffcf8059');
      for(let k=0;k<16;k++){
        const v=y+random()*28;
        g.fillStyle=random()>.55?'#ffe49f14':'#30100627';
        g.beginPath();g.ellipse(random()*49-24,v,12+random()*24,.45+random()*.62,random()*.021,0,TAU);g.fill();
      }
    }
    g.restore();
  }
  g.restore();
  for(const [a,c,w] of [[45,'#542617',29],[26,'#e0a159',4],[67,'#e3ac62',4],[74,'#481d11',6]]){
    g.strokeStyle=c;g.lineWidth=w;g.strokeRect(-925+a,-790+a,1850-2*a,1580-2*a);
  }
  function runner(x,y,end){
    const h=end-y;
    paint(x-183,y-4,366,h+11,'#180c0a80');
    for(const [w,c] of [[180,'#44131a'],[176,rim],[172,indigo],[167,gilt],[165,indigo],[142,gilt],[139,wine],[134,rim],[132,'#651324'],[126,'#8f2030']])paint(x-w,y,w*2,h,c);
    for(let i=0;i<Math.floor(h/28);i++){
      for(const s of pair)five(x+153.5*s,y+i*28+14,8.83,rim);
      for(let j=-4;j<=4;j++){
        g.save();g.translate(x+j*28,y+i*28+14);g.rotate(PI/4);
        g.strokeStyle='#ef92522e';g.lineWidth=1.7;g.strokeRect(-9.9,-9.9,19.8,19.8);
        paint(-1.65,-1.65,3.3,3.3,'#f8c96c88');g.restore();
      }
    }
    for(const s of [y,end]){
      paint(x-180,s-1.75,360,3.5,gilt);
      for(let j=-59;j<60;j++)paint(x+j*3,s===y?y-7:end,1.7,7,gilt);
    }
  }
  g.save();g.rotate(-PI/2);runner(0,-886,859);g.restore();
  runner(0,-479,761);
  for(const [r,c] of [[251,'#341921'],[248,rim],[244,wine],[239,gilt],[235,indigo],[209,rim],[205,'#98242d'],[200,'#551521'],[193,indigo],[171,'#182d4d'],[130,gilt],[126,indigo]])round(0,0,r,c);
  for(let i=0;i<32;i++){
    g.save();g.rotate(i*TAU/32);five(0,-222,9.7,rim);
    for(const s of pair){
      g.fillStyle=s<0?gilt:rim;g.beginPath();g.moveTo(0,i%4===0?-189:i%2?-114:-152);g.lineTo(s*20,-62);g.lineTo(0,-50);g.fill();
    }
    g.restore();
  }
  round(0,0,64,gilt);round(0,0,60,wine);five(0,0,47,rim);
  for(let j=-785;j<790;j+=3)paint(-925,j,1850,.86,'#fff2d611');
  for(const z of [-248,248]){
    const r=g.createRadialGradient(0,z,12,0,z,499);
    r.addColorStop(0,'#ffbf553b');r.addColorStop(1,'#fc983700');
    paint(-600,z-569,1200,1100,r);
  }
  for(let j=0;j<4;j++){
    g.save();g.rotate(j*PI/2);
    const t=j%2?-925:-790,r=g.createLinearGradient(0,t,0,t+257);
    r.addColorStop(0,'#0b0612d6');r.addColorStop(.32,'#1a0b1944');r.addColorStop(1,'#26171300');
    paint(-930,t,1860,258,r);g.restore();
  }
  function shadow(x,y,w,h){
    g.save();g.shadowColor='#120813ef';g.shadowBlur=N*.021;g.shadowOffsetY=N*.007;
    paint(x-w/2,y-h/2,w,h,'#140e11bb');g.restore();
  }
  shadow(0,S.desk.v*100,555,103);
  for(const s of pair)shadow(737*s,546,381,471);
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=low?4:8;
  const m=new T.Mesh(new T.PlaneGeometry(18.491,15.792).rotateX(-PI/2),new T.MeshBasicMaterial({map,toneMapped:false}));
  m.position.y=.136;m.name='USA250 • parquet';return m;
}

// Fifty stars, thirteen stripes. The hoist is pinned to the mast. Flight
// length and ripple are both continuous functions of the same time input.
function paradeFlag(low){
  const cv=document.createElement('canvas');cv.width=low?512:1024;cv.height=low?270:540;
  const g=cv.getContext('2d');g.scale(cv.width/1024,cv.height/540);
  g.fillStyle='#fff5df';g.fillRect(0,0,1024,540);
  g.fillStyle='#b5182d';
  for(let i=0;i<13;i+=2)g.fillRect(0,i*540/13,1024,540/13+.35);
  g.fillStyle='#11295b';g.fillRect(0,0,410,540*7/13);
  g.fillStyle='#fff8eb';
  for(let i=0;i<9;i++)for(let j=0;j<6-i%2;j++){
    g.beginPath();
    for(let k=0;k<10;k++){
      const a=k*PI/5,r=k%2?6.4:15;
      g.lineTo((j*2+1+i%2)*410/12+r*Math.sin(a),(i+1)*29-r*Math.cos(a));
    }g.closePath();g.fill();
  }
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;map.anisotropy=low?4:8;
  const mat=new T.MeshBasicMaterial({map,side:T.DoubleSide,toneMapped:false});
  mat.userData.time={value:0};
  mat.onBeforeCompile=shader=>{
    shader.uniforms.flagTime=mat.userData.time;
    shader.vertexShader='uniform float flagTime; varying float weave;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      float a = 9.8*uv.x-flagTime*2.18+uv.y*.64;
      float b = 6.2*uv.x-flagTime*1.06;
      transformed.z += uv.x*(.289*sin(a)+.182*sin(b+uv.y)+.11*sin(1.91*a));
      transformed.x -= uv.x*(.047+.047*sin(a+1.2));
      transformed.y += uv.x*(-.21+.124*sin(b)+.064*sin(a));
      weave=.83+.152*cos(a+.2)+.091*cos(1.91*a);
    `);
    shader.fragmentShader='varying float weave;\n'+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=weave;');
  };
  const m=new T.Mesh(new T.PlaneGeometry(4.31,2.269,low?16:36,low?4:8).translate(2.168,14.942,0),mat);
  m.rotation.y=-.43;m.name='USA250 • mast flag';m.frustumCulled=false;return m;
}
