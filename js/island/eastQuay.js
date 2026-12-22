// East coast. Geometry uses the same foot-world metres as the four walkable
// rectangles. The ship slots, signs, ladders and metal bollards are separate.
import * as THREE from 'three';
import {eastPileStations} from '../dock/eastPort.js';

const Y=2.95,UP=[0,1,0],X=[1,0,0];
const add=(a,b,k=1)=>[a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]];
const sub=(a,b)=>add(a,b,-1);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>{const k=1/(Math.hypot(...a)||1);return [k*a[0],k*a[1],k*a[2]]};
const bin=()=>({position:[],color:[],uv:[],index:[]});
const IRON=0x342e2b, TAR=0x4a362a, BRASS=0xcb873f, HEMP=0xb08a58, PAPER=0xffebbc;

export function eastQuay({low=false,texture=null,skull=null,distant=false}={}){
  const root=new THREE.Group();
  root.name='east_quay';
  const oak=bin(), trim=bin(), light=bin(), marks=bin();
  const palette=new Map();
  const plank=texture?0xe4b37f:0xba8658, timber=texture?0xc59065:0x895538;
  let seed=0x457848;
  function noise(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  function vertex(g,p,t,k,u,v){
    let c=palette.get(t);
    if(!c){c=new THREE.Color(t);palette.set(t,c)}
    g.position.push(...p);g.color.push(c.r*k,c.g*k,c.b*k);g.uv.push(u,v);
  }
  // All grain follows AB. Splitting corners preserves the crisp edges of sawn timber.
  function quad(g,a,b,c,d,t,k=1,w=1,h=1,u=0,v=0){
    const i=g.position.length/3;
    vertex(g,a,t,k[0]??k,u,v);vertex(g,b,t,k[1]??k,u+w,v);
    vertex(g,c,t,k[2]??k,u+w,v+h);vertex(g,d,t,k[3]??k,u,v+h);
    g.index.push(i,i+1,i+2,i,i+2,i+3);
  }
  function axes(a,b){
    const d=sub(b,a),l=Math.hypot(...d),f=norm(d);
    const side=norm(cross(Math.abs(f[1])>.96?X:UP,f));
    return [f,side,cross(f,side),l];
  }
  // A rectangular timber between two points, with its darker underside baked in.
  function beam(g,a,b,w,h,t,k=1){
    const [,r,n,l]=axes(a,b);
    const P=(p,i,j)=>add(add(p,r,w*i*.5),n,h*j*.5);
    const A=P(a,-1,1),B=P(b,-1,1),C=P(b,1,1),D=P(a,1,1);
    const E=P(a,-1,-1),F=P(b,-1,-1),G=P(b,1,-1),H=P(a,1,-1);
    const u=noise(),v=noise();
    quad(g,A,B,C,D,t,k,l/3.6,w/2.4,u,v);quad(g,F,E,H,G,t,k*.48,l/3.6,w/2.4,u,v);
    quad(g,E,F,B,A,t,k*.82,l/3.6,h/2.4,u,v);quad(g,C,G,H,D,t,k*.77,h/2.4,l/3.6,v,u);
    quad(g,A,D,H,E,t,k*.64,w/2.4,h/2.4,u,v);quad(g,C,B,F,G,t,k*.65,w/2.4,h/2.4,u,v);
  }
  // Turned poles, ferrules, hoops and catenary sections share a small indexed strip.
  function tube(g,a,b,r,s,t,n=6,k=1,cap=false){
    const [,u,v,l]=axes(a,b),start=g.position.length/3;
    const uv=noise(),ka=k[0]??k,kb=k[1]??k;
    for(let i=0;i<=n;i++){
      const ang=2*Math.PI*i/n,dir=add(u.map(x=>x*Math.cos(ang)),v,Math.sin(ang));
      const q=start+2*i,shade=.93+.07*Math.cos(ang*3);
      vertex(g,add(a,dir,r),t,ka*shade,uv,i*2.6*r/n);
      vertex(g,add(b,dir,s),t,kb*shade,uv+l/3.6,i*2.6*s/n);
      if(i)g.index.push(q-2,q,q+1,q-2,q+1,q-1);
    }
    if(cap)for(let i=1;i<n-1;i++)g.index.push(start+1,start+i*2+1,start+i*2+3);
  }
  function pole(g,x,z,y0,y1,r,s,t,n=6,k=1,cap=false){
    tube(g,[x,y0,z],[x,y1,z],r,s,t,n,k,cap);
  }
  function sag(a,b,r=.041,drop=.32){
    const steps=low?3:5;
    let p=a;
    for(let i=1;i<=steps;i++){
      const t=i/steps,q=add(add(a,sub(b,a),t),UP,-drop*4*t*(1-t));
      tube(trim,p,q,r,r,HEMP,low?3:4);p=q;
    }
  }
  // A small spatial index keeps baked contact shading local to each plank.
  const shadeSpots=new Map();
  function shadow(x,z,r){
    for(let i=Math.floor((x-r)/5);i<=Math.floor((x+r)/5);i++){
      for(let j=Math.floor((z-r)/5);j<=Math.floor((z+r)/5);j++){
        const cell=i*128+j;
        if(!shadeSpots.has(cell))shadeSpots.set(cell,[]);
        shadeSpots.get(cell).push([x,z,r*r]);
      }
    }
  }
  function patina(x,z){
    const spots=shadeSpots.get(Math.floor(x/5)*128+Math.floor(z/5));
    if(!spots)return 1;
    let k=1;
    for(const [a,b,r2] of spots){
      const d=(x-a)**2+(z-b)**2;
      if(d<r2)k=Math.min(k,.42+.58*d/r2);
    }
    return k;
  }

  // The entry is perpendicular to the transverse pier. Local long and across
  // axes below work identically on each section, with no overlapping top faces.
  function deck(start,end,center,width,transverse=false){
    const P=(s,y,d)=>transverse?[center-d,y,s]:[s,y,center+d];
    const edge=width/2,len=end-start;
    beam(trim,P(start,Y-.205,0),P(end,Y-.205,0),width-.02,.335,TAR,.63);
    // Stagger real joints, and keep every board on the collision plane.
    const rows=Math.ceil(len/(low?.54:.385));
    const step=len/rows, gap=low?.026:.017, inner=edge-.32;
    for(let row=0;row<rows;row++){
      const a=start+row*step+gap*.5,b=a+step-gap;
      let c=-inner;
      while(c<inner-.01){
        let e=c+(low?5.2:3.9)+noise()*1.1;
        if(c===-inner)e-=noise()*2.8;
        if(e>=inner-1.45)e=inner;
        const A=P(a,Y,c+.013),B=P(a,Y,e-.013),C=P(b,Y,e-.013),D=P(b,Y,c+.013);
        const fade=.76+.34*noise(),ink=(p)=>patina(p[0],p[2])*fade;
        const t=noise()<.18?(texture?0xd5b18f:0xb59c81):plank;
        const u=noise(),v=noise();
        quad(oak,A,B,C,D,t,[ink(A),ink(B),ink(C),ink(D)],(e-c)/3.65,step/2.4,u,v);
        // A sliver of beveled edge picks up light from the seaward side.
        if(!low)quad(oak,add(A,UP,-.035),add(B,UP,-.035),B,A,t,.52*fade,(e-c)/3.65,.017,u,v);
        c=e;
      }
    }
    for(const side of [-1,1]){
      const d=(edge-.16)*side;
      beam(oak,P(start+.005,Y-.105,d),P(end-.005,Y-.105,d),.303,.21,timber,1.07);
      beam(oak,P(start+.01,Y-.46,side*(edge-.135)),P(end-.01,Y-.46,side*(edge-.135)),.294,.47,timber,.63);
      beam(oak,P(start+.01,Y-.76,side*(edge-.40)),P(end-.01,Y-.76,side*(edge-.40)),.42,.58,timber,.43);
      if(!low)for(let a=start+.52;a<end;a+=2.0) {
        const [x,,z]=P(a,Y,d);
        pole(trim,x,z,Y-.005,Y+.014,.049,.043,IRON,5,1,true);
      }
    }
    const stations=eastPileStations(start,end), spans=stations.length-1;
    for(let j=0;j<=spans;j++){
      const s=stations[j];
      beam(oak,P(s,Y-.68,-edge+.06),P(s,Y-.68,edge-.06),.39,.41,timber,.58);
      for(const side of [-1,1]){
        const [x,,z]=P(s,0,side*(edge-.58));
        const R=.315+.065*noise(),n=low?5:8;
        pole(oak,x,z,-18.8,Y-.52,R+.125,R,timber,n,[.10,.57]);
        if(!low){
          pole(trim,x,z,-.4,.49+.17*noise(),R+.038,R+.027,0x393223,n,[.5,.94]);
          pole(trim,x,z,Y-1.16,Y-.99,R+.043,R+.044,IRON,n);
          if(j<spans)beam(oak,P(s,.29,side*(edge-.48)),P(s+(len-2.2)/spans,2.22,side*(edge-.48)),.18,.20,timber,.57);
        }
      }
    }
  }

  // A roundhead post with iron shoe, tarred crown and rope binding.
  function post(x,z,h=1.12){
    const n=low?6:8;
    pole(oak,x,z,Y-.08,Y+h,.212,.185,timber,n,[.56,1],true);
    pole(trim,x,z,Y+.025,Y+.185,.227,.225,IRON,n);
    pole(trim,x,z,Y+h-.084,Y+h+.006,.202,.206,IRON,n,1,true);
    if(!low)for(let i=0;i<3;i++)pole(trim,x,z,Y+h-.31+i*.057,Y+h-.263+i*.057,.21,.21,HEMP,n);
    shadow(x,z,.9);
    return [x,Y+h-.24,z];
  }
  function barrier(a,b,n){
    let prev;
    for(let i=0;i<=n;i++){
      const t=i/n,p=post(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t);
      if(i)sag(prev,p,.049,.29);prev=p;
    }
  }
  // Copper-topped whale oil lamps, without point lights.
  function lamp(x,z,rise=1.92){
    const t=Y+rise;
    post(x,z,rise);
    pole(trim,x,z,t,t+.13,.27,.22,BRASS,6,.89,true);
    pole(light,x,z,t+.13,t+.62,.172,.221,0xffcf72,6,1.35);
    for(const s of [-1,1])for(const q of [-1,1]){
      tube(trim,[x+s*.126,t+.11,z+q*.118],[x+s*.165,t+.63,z+q*.148],.024,.024,IRON,4);
    }
    pole(trim,x,z,t+.61,t+.65,.296,.293,IRON,6);
    pole(trim,x,z,t+.65,t+.838,.29,.078,BRASS,6,1,true);
    pole(trim,x,z,t+.836,t+.93,.064,.038,IRON,5,1,true);
  }
  // A shaped cargo cask with tapered shoulders, barrel hoops and bung.
  function barrel(x,z,bottom=Y,r=.467){
    const n=low?7:10,h=r*2.62;
    const p=(a,b,r0,r1,g,t,k=1,cap=false)=>pole(g,x,z,bottom+a*h,bottom+b*h,r*r0,r*r1,t,n,k,cap);
    p(0,.5,.83,1,oak,timber,[.38,.92]);
    p(.5,1,1,.83,oak,timber,[.92,.77],true);
    for(const a of (low?[.05,.84]:[.04,.25,.69,.90])){
      const f=u=>1.033-.34*Math.abs(u-.5);
      p(a,a+.066,f(a),f(a+.066),trim,IRON);
    }
    if(!low)pole(trim,x+r*.34,z,bottom+h-.01,bottom+h+.027,r*.11,r*.099,TAR,6,1,true);
    shadow(x,z,r*2.72);
  }
  function crate(x,z,s,bottom=Y){
    const l=x-s/2,r=x+s/2,y=bottom+s/2;
    beam(oak,[l,y,z],[r,y,z],s,s,plank,.66);
    for(const side of [-1,1]){
      const q=z+side*s*.483;
      for(const dy of [-.44,.44])beam(oak,[l-.025,y+s*dy,q],[r+.025,y+s*dy,q],.098,.104,plank,1.08);
      beam(oak,[l+.04,y-s*.4,q],[r-.04,y+s*.4,q],.11,.12,timber);
      for(const w of [l+.07,r-.07])beam(oak,[w,bottom,q],[w,bottom+s,q],.135,.109,timber,.92);
      if(!low){
        const xx=x+side*(s*.5+.003);
        beam(oak,[xx,bottom+.03,z-.463*s],[xx,bottom+s-.03,z+.463*s],.109,.088,timber,.87);
      }
    }
    for(const w of [l+.21,r-.21])beam(trim,[w,bottom+s+.003,z-s*.499],[w,bottom+s+.003,z+s*.499],.071,.027,IRON);
    shadow(x,z,s*1.36);
  }
  // Crimson cloth, gold welts and a cutout seal follow one folded curve. The
  // signed cloth lies in the YZ plane so it reads from the sea and the trail.
  function pennant(x,z,dir,height,w){
    const top=Y+height, h=.676*w,steps=low?9:16;
    pole(oak,x,z,Y-.05,top,.155,.088,timber,8,[.44,1]);
    pole(trim,x,z,Y,Y+.40,.231,.195,IRON,8,1,true);
    pole(trim,x,z,top-.065,top+.19,.164,.07,BRASS,8,1,true);
    const at=(u,v,offset=0)=>{
      const wave=Math.sin(u*10.1-.44);
      const cut=u>.83?Math.max(0,1-Math.abs(v-.5)*2)*(u-.83)*w*.61:0;
      return [x+(.07+.20*u)*wave+offset,top-.21-h+v*h-.17*Math.sin(u*3.69)+u*.17*wave,z+dir*(.074+u*w-cut)];
    };
    for(let i=0;i<steps;i++){
      const a=i/steps,b=(i+1)/steps,shade=.83+.22*Math.sin(a*11.1+.3);
      for(const [lo,hi,c] of [[0,.033,BRASS],[.033,.49,0xa91d2d],[.49,.966,0xad192b],[.966,1,BRASS]]){
        quad(trim,at(a,lo),at(b,lo),at(b,hi),at(a,hi),c,shade);
      }
      if(!skull)continue;
      const u0=.155,u1=.661,p=Math.max(a,u0),q=Math.min(b,u1);
      if(q<=p)continue;
      for(const side of [-1,1])quad(marks,at(p,.125,side*.023),at(q,.125,side*.023),at(q,.875,side*.023),at(p,.875,side*.023),
        PAPER,.88+shade*.18,(q-p)/(u1-u0),1,(p-u0)/(u1-u0),0);
    }
    shadow(x,z,1.18);
  }

  // A single opaque mesh carries the broad silhouette beyond recognition
  // distance. Preserve the two open sailing lanes, deck level and flag positions.
  if(distant){
    root.name='east_quay_distant';
    function span(a,b,c,w,turned=false){
      const p=(s,h,d)=>turned?[c-d,h,s]:[s,h,c+d];
      beam(trim,p(a,Y-.43,0),p(b,Y-.43,0),w,.86,0xa67450);
      const count=Math.ceil((b-a)/11);
      for(const side of [-1,1]){
        const d=side*(w/2-.46);
        for(let j=0;j<=count;j++){
          const s=a+1.2+(b-a-2.4)*j/count;
          tube(trim,p(s,-18.8,d),p(s,Y+.94,d),.58,.335,0x674631,3,[.19,.95],true);
        }
        if(!turned)beam(trim,p(a+.37,Y+.84,d),p(b-.37,Y+.84,d),.13,.13,0x9f7948);
      }
    }
    span(487,525,-156,9);
    span(-221,-111,530,10,true);
    for(const mid of [-213,-119])span(535,609,mid,14);
    function signal(x,z,d,h,w){
      pole(trim,x,z,Y,Y+h,.18,.12,0x734523,4);
      for(let i=0;i<3;i++){
        const pt=(j,r)=>[x+.14*Math.sin(3*j),Y+h-.21-.676*w*r-.13*Math.sin(2*j),z+d*(.08+w*j/3)];
        quad(trim,pt(i,1),pt(i+1,1),pt(i+1,0),pt(i,0),0xae1e27,.88+.12*(i%2));
      }
    }
    for(const side of [-1,1])signal(533.77,-156+side*6.86,side,7.85,4.04);
    for(const mid of [-213,-119]){
      signal(607.98,mid-4.51,1,5.35,2.62);
      for(const side of [-1,1]){
        const z=mid+side*5.6;
        pole(trim,571,z,Y,Y+1.74,.16,.16,0x583d2c,4);
        beam(trim,[570,Y+1.95,z],[572,Y+1.95,z],.30,1.24,0x5b3725);
      }
    }
    finish(trim,'east_quay_horizon',new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
    return root;
  }

  for(const side of [-1,1]){
    const z=-156+side*4.11,extension=side<0?20:0;
    barrier([490.8,z],[522.7,z],6);
    lamp(524.05,z,2.21);
    // Leave both walk-through junctions open.
    barrier([525.47,-156+side*5.56],[525.47,-156+side*(42.96+extension)],extension?10:7);
    barrier([534.52,-156+side*1.1],[534.52,-156+side*(28.55+extension)],extension?8:5);
    pennant(533.77,-156+side*6.86,side,7.85,4.04);
    lamp(526.11,-156+side*26.25,2.39);
    barrier([526.29,-156+side*(44.48+extension)],[533.45,-156+side*(44.48+extension)],2);
    crate(526.56,-156+side*17.23,1.36);
    crate(526.56,-156+side*18.69,1.25);
    if(!low)crate(526.56,-156+side*17.72,.935,Y+1.36);
    barrel(526.88,-156+side*20.14);
    barrel(533.47,-156+side*22.34);
    barrel(533.36,-156+side*23.46,Y,.51);
    barrel(526.54,-156+side*9.32);
  }
  for(const mid of [-213,-119]){
    for(const side of [-1,1]){
      const z=mid+side*6.51;
      // Open gaps at the ladder, at the boarding plate and beside the bollards.
      barrier([536.11,z],[540.6,z],1);
      barrier([545.52,z],[554.65,z],2);
      barrier([591.55,z],[607.58,z],3);
      lamp(561.14,z,1.45);
      lamp(584.11,z,1.45);
      // berthSigns.js adds the name boards above these pedestals.
      const signZ=mid+side*5.6;
      pole(oak,571,signZ,Y,Y+1.44,.137,.107,timber,8);
      pole(trim,571,signZ,Y,Y+.185,.187,.177,IRON,7);
      pole(trim,571,signZ,Y+1.18,Y+1.34,.168,.159,BRASS,7);
      shadow(571,signZ,.85);
      if(side===1) {
        crate(549.64,mid+side*5.25,1.24);
        barrel(551.0,mid+side*5.18);
        barrel(552.09,mid+side*5.29,Y,.49);
        lamp(607.68,mid+4.1,2.38);
      } else {
        pennant(607.98,mid-4.51,1,5.35,2.62);
        barrel(598.3,mid-5.36);
        crate(599.78,mid-5.31,1.31);
        if(!low)barrel(600.99,mid-5.61,Y,.344);
      }
    }
  }
  deck(487,525,-156,9);
  deck(-221,-111,530,10,true);
  for(const mid of [-213,-119])deck(535,609,mid,14);

  function finish(g,name,mat){
    if(!g.index.length)return;
    const geo=new THREE.BufferGeometry();
    for(const [attr,n] of [['position',3],['uv',2],['color',3]])geo.setAttribute(attr,new THREE.Float32BufferAttribute(g[attr],n));
    geo.setIndex(g.index);geo.computeVertexNormals();geo.computeBoundingSphere();
    const m=new THREE.Mesh(geo,mat);
    m.name=name;m.userData.noMerge=true;m.receiveShadow=!low&&(g===oak||g===trim);
    root.add(m);
  }
  const paint={vertexColors:true,side:THREE.DoubleSide};
  finish(oak,'east_quay_oak',new THREE.MeshLambertMaterial({...paint,map:texture}));
  finish(trim,'east_quay_fittings',new THREE.MeshLambertMaterial(paint));
  finish(light,'east_quay_lights',new THREE.MeshBasicMaterial({...paint,toneMapped:false}));
  if(skull)finish(marks,'east_quay_sails',new THREE.MeshBasicMaterial({...paint,map:skull,alphaTest:.48}));
  return root;
}

export function eastQuayDistant(){return eastQuay({low:true,distant:true})}
