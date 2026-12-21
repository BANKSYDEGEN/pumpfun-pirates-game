// The Chart House. A grounded stern, its salvaged yard and a repaired sail.
// z is measured south from the edge of Trail A. All walking stays on the live H field.
import * as T from 'three';
import { surface } from './frontierSurface.js';
import { JUNGLE_TRAILHEAD as TH } from '../digSpots.js';

const Z = -390;
const fireX = TH.x - 4.5, fireZ = TH.z + 9.5 - Z;
const posts = [[1.6,.25],[10.15,.25],[1.6,4.96],[10.15,4.96]];
const barrels = [[1.48,1.32,.98],[1.37,2.27,1.08],[9.9,1.3,1.05],[9.18,1.64,.89],[8.95,4.1,1.1],[8.01,4.1,1]];
const table = [3.86,.63,2.21,1.14];
export function registerOutpost(h) {
  h.poi('mossbeard_outpost', "Mossbeard’s Outpost",5.5,Z+3.15,{clear:9.8});
  h.addBox(5.875,Z+6.23,8.52,2.56,0);
  h.addBox(table[0],Z+table[1],table[2],table[3],0);
  for(const [x,z] of posts) h.addCirc(x,Z+z,.165);
  for(const [x,z,s] of barrels) h.addCirc(x,Z+z,.398*s);
  h.addCirc(fireX,fireZ+Z,.81);
}

const pi = Math.PI, tau = pi*2, {sin,cos} = Math;
const wood = 0xb78a63, dark = 0x774734, ochre = 0xffc261, green = 0x3e7970,
      cream = 0xffedc5, tar = 0x3d302a, iron = 0x555451, line = 0xe1bb83;
const planks=[0xba875d,0x9a6240,0xb97c50,0x946240,0xcf925c];
const glass = new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
const shade = new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,
  depthWrite:false,polygonOffset:true,polygonOffsetUnits:-3,polygonOffsetFactor:-1});
glass.userData.shared = shade.userData.shared = true;

// Indexed runs for all static parts, including curved cloth, mouldings and foliage.
// One draw per finish. Metre-scaled UVs keep the grain consistent between pieces.
function builder(root,low,far) {
  const groups = new Map(), tint = new T.Color();
  function group(kind) {
    if(far) kind = 'wood';
    if(!groups.has(kind)) groups.set(kind,{p:[],uv:[],c:[],ix:[]});
    return groups.get(kind);
  }
  const pt = (q,xyz,u,v,col,k=1,alpha=1) => {
    tint.setHex(col);
    q.p.push(...xyz); q.uv.push(u,v); q.c.push(tint.r*k,tint.g*k,tint.b*k);
    if(!far && q === groups.get('shade')) q.c.push(alpha);
  };
  function plane(kind,nu,nv,fn) {
    const q=group(kind), b=q.p.length/3, s=nu+1;
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++) {
      pt(q,...fn(i/nu,j/nv,i,j));
      if(i && j) { const r=b+j*s+i; q.ix.push(r-s-1,r-s,r, r-s-1,r,r-1); }
    }
  }
  const a = new T.Vector3(), b = new T.Vector3(), dir = new T.Vector3(), yAxis = new T.Vector3(0,1,0);
  const rot = new T.Quaternion(), pos = new T.Vector3(), unit = new T.BoxGeometry();
  function plank(x,y,z,w,h,d,col,kind='wood',yaw=0,pitch=0,roll=0) {
    const q=group(kind), base=q.p.length/3;
    rot.setFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'));
    for(let i=0;i<24;i++){
      pos.fromBufferAttribute(unit.attributes.position,i);
      pos.set(pos.x*w,pos.y*h,pos.z*d);
      const j=i>>2, u=j<2?pos.z:pos.x, v=(j===2||j===3)?pos.z:pos.y;
      const k=(j===3?.6:1)*(.92+.12*pos.y/h);
      pos.applyQuaternion(rot);
      pt(q,[x+pos.x,y+pos.y,z+pos.z],u*.51+x+.7*y,v*.51+z,col,k);
    }
    for(let i=0;i<36;i++)q.ix.push(base+unit.index.array[i]);
  }
  function rod(A,B,r,col,kind='wood',end=r,n=low?5:8,caps=false) {
    const q=group(kind), base=q.p.length/3;
    a.fromArray(A); b.fromArray(B); dir.subVectors(b,a);
    const len=dir.length();
    rot.setFromUnitVectors(yAxis,dir.normalize());
    for(let j=0;j<2;j++) for(let i=0;i<=n;i++){
      const angle=i*tau/n, radius=j?end:r;
      pos.set(radius*sin(angle),j*len,radius*cos(angle)).applyQuaternion(rot).add(a);
      pt(q,[pos.x,pos.y,pos.z],j*len*.55+a.y,(i/n)*Math.max(.13,pi*r)+a.x,col, j?.998:.84);
      const k=base+i;
      if(j && i) q.ix.push(k-1,k,k+n+1,k-1,k+n+1,k+n);
      if(caps && i>1 && i<n) {
        const c=base+j*(n+1);
        if(j)q.ix.push(c,c+i-1,c+i); else q.ix.push(c,c+i,c+i-1);
      }
    }
  }
  function rope(A,B,sag=.1,r=.025,col=line,n=low?4:8) {
    let prev=A;
    for(let i=1;i<=n;i++) {
      const t=i/n, next=A.map((a,k)=>a+(B[k]-a)*t-(k===1?4*t*(1-t)*sag:0));
      rod(prev,next,r,col,'rope',r,low?3:5);prev=next;
    }
  }
  function finish(){
    for(const [kind,q] of groups) {
      const g=new T.BufferGeometry();
      for(const [key,data,size] of [['position',q.p,3],['color',q.c,kind==='shade'?4:3],['uv',q.uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(data,size));
      g.setIndex(q.ix); g.computeVertexNormals();g.computeBoundingSphere();
      const mat=kind==='glow'?glass:kind==='shade'?shade:surface(kind,low);
      const mesh=new T.Mesh(g,mat);
      mesh.name='chart_house_'+kind;
      mesh.receiveShadow=mesh.castShadow=!low && !far && mat!==glass && mat!==shade;
      root.add(mesh);
    }
  }
  return {plank,plane,rod,rope,finish};
}

function hull(b,low,far) {
  const {plank:P,rod:R,plane}=b;
  const mid=5.875;
  // Cut stern. The wale flares outwards at the head and bows towards the trail.
  const face=(u,y)=>[mid+u*(4.05+y*.103),y,4.72+.35*u*u-.08*y];
  const courses=far?1:low?9:16;
  for(let j=0;j<courses;j++) {
    const h=4.24/courses, y=-.76+h*j;
    const color=far?dark:y<.56?planks[j%5]:y>2.61?dark:green;
    plane('wood',far?4:12,1,(u,v)=>[face(1-2*u,y+v*h),u*4.9,y*.5+v*h*.5,color,v?1:.67]);
    P(mid,y+h*.5,6.26,8.1+y*.2,h-.004,2.45,color);
  }
  function wale(y,h,c,s=.085) {
    let prev=face(-1,y);prev[2]-=s;
    for(let i=1;i<=12;i++) {
      const p=face(i/6-1,y);p[2]-=s;
      R(prev,p,h,c,'wood',h,6);prev=p;
    }
  }
  P(mid,3.52,6.14,9.2,.26,3.5,tar);
  if(far)return;
  for(const [y,r,c] of [[.44,.16,dark],[.62,.051,ochre],[2.53,.084,ochre],[2.73,.14,dark],[3.37,.14,green],[3.55,.08,ochre]])wale(y,r,c);
  for(let i=-3;i<=3;i++) {
    const x=mid+i*1.17, z=4.47+i*i*.026, yaw=-i*.045;
    const frame=(u,y,d,w,h,t,c,k='wood',tilt=0)=>P(x+u*cos(yaw)+d*sin(yaw),y,z+d*cos(yaw)-u*sin(yaw),w,h,t,c,k,yaw,0,tilt);
    frame(0,1.55,0,1.04,1.78,.22,dark);
    frame(0,1.53,-.117,.84,1.45,.05,0xffb352,'glow');
    for(const s of [-1,1]) {
      frame(s*.46,1.54,-.138,.11,1.69,.13,wood);
      frame(0,1.54+s*.78,-.15,1.04,.113,.14,ochre);
      if(!low) frame(s*.327,2.139,-.147,.108,.48,.079,wood,'wood',s*.77);
    }
    frame(0,1.55,-.167,.055,1.5,.05,dark);
    for(const y of [1.26,1.78]) frame(0,y,-.167,.88,.051,.05,dark);
    if(!low) {
      for(const s of [-1,1])frame(0,1.55,-.196,.019,1.62,.025,0x6b4e39,'wood',s*.505);
      frame(0,.733,-.17,1.1,.126,.23,dark);
    }
  }
  for(const s of [-1,1]) {
    for(const d of [5.08,6.18,7.32]) R([mid+3.98*s,-.33,d],[mid+4.48*s,3.52,d],.185,dark,'wood',.21,6);
    for(let j=0;j<3;j++) P(mid+4.55*s,3.56+j*.16,5.98,.21,.17,3.76-j*.22,j===1?ochre:green);
    // Recovered catheads and gilded scrolls at the corners of the stern.
    R([mid+4.46*s,2.89,5.14],[mid+4.62*s,3.77,3.65],.147,wood,'wood',.17,6,true);
    if(!low)for(let i=0;i<18;i++){
      const scroll=t=>[mid+s*(4.46+cos(t*.52)*(.4-.017*t)),2.89+sin(t*.52)*(.4-.017*t),4.4];
      R(scroll(i),scroll(i+1),.064-i*.002,ochre,'wood',.064-i*.002,5);
    }
  }
  for(let j=0;j<(low?12:22);j++) {
    const w=9.22/(low?12:22);
    P(mid-4.61+w*(j+.5),3.71,6.13,w-.009,.14,3.54+.088*sin(j*5),planks[(j+1)%5]);
  }
}

function rig(b,low,far,ground) {
  const {rope,rod:R,plane,plank:P}=b;
  for(const [x,z] of posts) {
    const y=ground(x,z), top=z<2?3.03:4.65;
    R([x,y-.26,z],[x,top,z],.163,wood,'wood',.13,low?7:10,true);
    if(far)continue;
    for(const yy of [y+.3,top-.42]) {
      R([x,yy-.086,z],[x,yy+.086,z],.169,iron,'metal');
      for(let j=0;j<(low?1:3);j++)R([x,yy+.09+j*.05,z],[x,yy+.127+j*.05,z],.173,line,'rope');
    }
  }
  const mast=3.03;
  R([mast,-.32,5.22],[mast,8.82,5.22],.25,wood,'wood',.095,low?8:13,true);
  R([.45,6.53,5.22],[5.63,6.3,5.22],.095,wood,'wood',.091,8,true);
  R([1.05,2.62,.25],[10.68,2.62,.25],.085,dark,'wood',.085,7,true);
  R([1.32,4.32,4.93],[10.47,4.32,4.93],.134,dark,'wood',.134,8,true);
  // Patchwork sail panels. Bias-cut seams and catenary between tensioned corners.
  function cloth(u,v) {
    const sag=sin(v*pi);
    return [1.58+u*8.59 + .17*(1-u*2)*sag,2.71+1.7*v-.48*sag-.115*sin(u*pi)
      +(.032+.038*sag)*sin(37*u+.52*sin(v*9)),.23+v*4.7];
  }
  const N=far?2:10;
  for(let j=0;j<N;j++){
    const c=far?0xe5b674:[green,0xeabc84,cream,0xecd294,cream,0xefce96,cream,0xe3bb84,cream,green][j];
    plane('cloth',far?2:4,far?3:low?5:10,(u,v)=>[cloth((j+u)/N,v),u*4.295/N,v*2.58,c,.93+.05*cos(u*4)]);
    if(far)continue;
    if(!low)plane('cloth',1,10,(u,v)=>{const q=cloth((j+u*.038)/N,v);q[1]+=.009;return [q,u*.024,v*2,line,.8]});
    plane('cloth',low?4:9,1,(u,v)=>{
      const p=cloth((u+j)/N,0);p[1]-=v*(.153+.16*sin(pi*u)+.036*cos(u*19+j));p[2]-=.12*v;
      return [p,u*.45,v*.14,j===0||j===9?ochre:0xb44933,.86+u*.12];
    });
  }
  if(far)return;
  for(const [y,r] of [[4.78,.24],[5.16,.23],[6.31,.177],[6.55,.176],[7.26,.16],[8.67,.139]]) {
    R([mast,y-.055,5.22],[mast,y+.055,5.22],r,iron,'metal',r,9);
    R([mast,y+.05,5.22],[mast,y+.09,5.22],r+.002,ochre,'metal',r,9);
  }
  for(const [x,z] of posts) {
    rope([mast,6.48,5.22],[x,z>2?4.37:2.91,z],.095,.031);
    if(z>2)rope([mast,8.57,5.22],[x,4.5,z],.21,.023);
    if(z<2) {
      rope([x,2.87,z],[x,4.46,4.96],.28,.035);
      rope([x,2.75,z],[x+.04,4.26,4.77],1.05,.019);
    }
  }
  for(const x of [.52,5.52])rope([mast,7.64,5.22],[x,6.4-.045*(x-3),5.22],.09,.018);
  for(let i=0;i<9;i++) {
    const t=i/9, x=mast+3.5-3.08*t, y=3.79+2.55*t;
    R([x,y,5.12],[x+1.09-t*.74,y,5.12],.024,line,'rope',.024,4);
  }
  for(const x of [6.53,7.62])rope([x,3.74,5.12],[mast+.42+(x-6.53)*.32,6.34,5.12],.014,.024);
  // Furled canvas bound to the yard.
  for(let i=0;i<9;i++) {
    const x=.68+i*.512,y=6.43-.045*(x-3);
    R([x,y,5.145],[x+.24,y-.071,5.145],.089,cream,'cloth',.194,6);
    R([x+.24,y-.071,5.145],[x+.511,y-.026,5.145],.194,cream,'cloth',.089,6);
    R([x,y,5.145],[x+.041,y,5.145],.126,dark,'rope',.128,6);
  }
  for(const x of [2.24,9.51]) {
    R([x,2.61,.25],[x,2.17,.25],.026,tar,'metal');
    lantern(b,x,1.66,.25,low);
  }
  P(mast,8.76,5.22,.21,.19,.216,ochre,'metal',.51);
}

function lantern({rod:R},x,y,z,low) {
  const disk=(h,l,r,s,c,k)=>R([x,y+h,z],[x,y+h+l,z],r,c,k,s,6,true);
  disk(0,.066,.134,.177,iron,'metal');
  disk(.066,.31,.139,.17,0xffd067,'glow');
  disk(.377,.053,.206,.207,iron,'metal');
  disk(.43,.09,.192,.071,ochre,'metal');
  disk(.52,.044,.071,.063,iron,'metal');
  for(let j=0;j<6;j++) {
    const a=j*tau/6;
    R([x+.14*sin(a),y+.065,z+.14*cos(a)],[x+.171*sin(a),y+.393,z+.171*cos(a)],.013,iron,'metal',.013,low?3:4);
  }
}

function stores(b,ground,low) {
  const {rod:R,plane,plank:P}=b;
  // Convex staves under four independent hoops, the bulge follows the profile.
  for(const [x,z,s] of barrels) {
    const y=ground(x,z)-.082, n=low?9:15;
    const radius=v=>s*(.312+.086*sin(pi*v));
    for(let j=0;j<n;j++) {
      plane('wood',1,low?2:4,(u,v)=>{
        const a=(j+u)*tau/n, r=radius(v);
        return [[x+r*sin(a),y+v*s*1.12,z+r*cos(a)],u*.085+sin(j),v*.56,
          planks[(j+2)%5],(.58+.42*v)*(u?.96:.81)];
      });
    }
    for(const h of [.047,.219,.815,.961]) {
      const r=radius(h)+.016;
      R([x,y+(h-.029)*s*1.12,z],[x,y+(h+.029)*s*1.12,z],r-.006*cos(h*pi),iron,'metal',r+.006*cos(h*pi),n);
    }
    R([x,y+s,z],[x,y+1.1*s,z],.316*s,dark,'wood',.32*s,n,true);
    if(!low)for(const j of [-2,-1,0,1,2]) {
      const w=2*s*Math.sqrt(.295**2-(.11*j)**2);
      P(x,y+s*1.101,z+.11*j,w,.026,.105*s,planks[j+2]);
    }
  }
  // Chart table with a route stitched into the parchment and small brass weights.
  const [x,z,w,d]=table, y=ground(x,z)+1.03;
  for(const s of [-1,1]) {
    for(const j of [-1,1]){
      const px=x+.91*s,pz=z+.39*j;
      R([px,ground(px,pz)-.13,pz],[px,y-.04,pz],.087,dark,'wood',.12,6);
      R([px,y-.45,pz],[x+.56*s,y-.09,pz],.062,wood);
    }
    P(x,y-.17,z+.39*s,2.08,.18,.125,dark);
  }
  for(let j=0;j<5;j++)P(x,y-.053,z+(j-2)*d/5,w+.038*cos(j),.107,d/5-.006,planks[j]);
  P(x,y+.016,z,1.31,.018,.86,cream,'cloth');
  for(const s of [-1,1])R([x+.633*s,y+.053,z-.45],[x+.633*s,y+.053,z+.45],.052,cream,'cloth',.054,8,true);
  for(let i=0;i<17;i++)P(x-.49+i*.061,y+.029,z+.2*cos(.36*i),.041,.006,.018,dark,'wood',.71*sin(.36*i));
  for(const s of [-1,1]) {
    P(x+.49,y+.035,z+.167,.159,.008,.026,0x92241b,'cloth',s*.73);
    for(let i=0;i<2;i++){
      const px=x+s*.502,pz=z+(i-.5)*.66;
      R([px,y+.022,pz],[px,y+.044,pz],.048,ochre,'metal',.049,8,true);
    }
  }
  lantern(b,x-.875,y,z+.14,low);
  R([x+.799,y+.074,z-.365],[x+.928,y+.079,z+.27],.056,ochre,'metal',.087,low?6:10,true);
  R([x+.808,y+.077,z-.28],[x+.885,y+.08,z+.126],.07,dark,'wood',.084,8);
  // Hanging ship's wheel. Its handles clear the path beneath the sail.
  const wx=7.2, wy=1.55, wz=4.02;
  R([wx,wy,wz-.13],[wx,wy,wz+.54],.18,ochre,'metal',.168,12,true);
  for(let i=0;i<24;i++){
    const a=i*tau/24;
    const wheel=(a,r,z=wz)=>[wx+r*sin(a),wy+r*cos(a),z];
    R(wheel(a,.772),wheel(a+tau/24,.772),.079,dark,'wood',.079,6);
    if(!low)R(wheel(a,.77,wz-.076),wheel(a+tau/24,.77,wz-.076),.013,ochre,'metal',.013,4);
    if(i%3===0) {
      R(wheel(a,.13),wheel(a,1.02),.048,wood,'wood',.042,6);
      R(wheel(a,.91),wheel(a,1.054),.063,ochre,'metal',.046,6,true);
    }
  }
}

function plants({plane,rod:R},ground,low) {
  // Curled, pleated banana leaves, with occasional splits down to the midrib.
  for(const [x,z,size] of [[.4,.55,1.05],[.71,5.43,1.48],[11.09,4.89,1.82],[10.89,2.07,.91],
    [3.1,8.24,1.72],[7.46,7.94,1.19],[-1.17,4.53,.81],[1.64,4.16,.64]]) {
    const base=ground(x,z)-.14;
    for(let i=0;i<(low?8:14);i++){
      const a=i*2.399+z, length=size*(.79+.98*Math.abs(sin(i*23+x))),
          arch=size*(.66+1.07*Math.abs(cos(a*6.7))), tilt=.44+.23*sin(i*3.2),
          leaf=[0x6c9243,0x9db64c,0x54844e,0x5f8e3a,0xa1bd52][i%5];
      const point=(u,t)=>{
        const w=(u-.5)*size*.455*Math.pow(Math.max(.0001,sin(t*pi)),.8), r=t*length;
        return [x+r*cos(a)-w*sin(a),base+arch*(sin(t*1.96)-tilt*t*t)+Math.abs(w)*(.42+.35*sin(t*44+a)),z+r*sin(a)+w*cos(a)];
      };
      plane('moss',2,low?4:8,(u,v)=>[point(u,v),u*.28,v,leaf,(.48+.67*v)*(u===.5?1:.77)]);
      if(!low && i%2===0) {
        for(let j=0;j<7;j++)R(point(.5,j/8),point(.5,(j+1)/8),.013,0xa6bc65,'moss',.011,3);
      }
    }
    if(size>1)for(let i=0;i<3;i++){
      const p=[x+sin(i*3+.7)*.38,base+size*(.94+.13*i),z+.17*i];
      R([x,base,z],p,.019,0x7c9e4b,'moss',.014,4);
      for(let j=0;j<5;j++)R([p[0],p[1]+j*.051,p[2]],[p[0]+.13*cos(j*pi),p[1]+j*.051+.13,p[2]],.062,j%2?0xffc939:0xe14b2c,'moss',.008,5);
    }
  }
}

function groundDressing(b,ground,low) {
  const {plane,rod:R,plank:P}=b;
  // Soft contact shadows conform to live slopes. No real-time shadow map required.
  for(const [x,z,rx,rz,a] of [[5.86,4.49,5.2,2.93,.4],[table[0],.63,1.68,.88,.44],[fireX,fireZ,1.46,1.43,.64],
    ...barrels.map(([x,z])=>[x,z,.68,.68,.59]),...posts.map(([x,z])=>[x,z,.61,.62,.36])]) {
    const n=rx>4?12:4;
    plane('shade',n,n,(u,v)=>{
      const X=x+(u-.5)*2*rx, Z=z+(v-.5)*2*rz;
      const edge=Math.max(0,1-Math.hypot(2*u-1,2*v-1));
      return [[X,ground(X,Z)+.022,Z],u,v,0x251e18,1,a*Math.min(1,1.7*edge)];
    });
  }
  for(let j=0;j<12;j++){
    const a=j*tau/12,x=fireX+.744*sin(a),z=fireZ+.744*cos(a),y=ground(x,z);
    R([x,y-.116,z],[x+.028,y+.244+.067*sin(31*j),z-.011],.245,j%2?0x8f8274:0xb4a38a,'stone',.16,low?5:7,true);
  }
  const y=ground(fireX,fireZ)+.093;
  for(let i=0;i<7;i++){
    const a=i*tau/7;
    R([fireX+.55*sin(a),y,fireZ+.55*cos(a)],[fireX-.083*sin(a),y+.29+.11*cos(i),fireZ-.083*cos(a)],.081,tar,'wood',.076,7,true);
    P(fireX+.29*sin(a),y+.049,fireZ+.29*cos(a),.18,.089,.17,0xff6611,'glow',a,.07,i);
  }
}

function ensign(root,low) {
  // The patch and the silk share a deforming tessellation. The halyard is fixed.
  const b=builder(root,low,false), n=low?18:32;
  function point(u,v,d=0) {
    const notch=Math.pow(u,12)*(.041+.14*(1-Math.abs(2*v-1))+.093*sin(49*v));
    return [3.044-2.95*(u-notch),8.58-1.72*v-.14*u+.042*sin(u*22)*v,5.22+d];
  }
  b.plane('cloth',n,low?5:10,(u,v)=>[point(u,v),1.47*u,.86*v,v===0||v===1?0xb88e54:0x282725]);
  // Hand-cut crossed bones and skull on both faces of a tattered black pennant.
  for(const s of [-1,1]){
    const chip=(u,v,w,h,c,angle=0,d=.008)=>{
      b.plane('cloth',Math.max(1,Math.ceil(w*n)),2,(a,t)=>{
        const X=(a-.5)*w,Y=(t-.5)*h;
        return [point(u+X*cos(angle)-Y*.58*sin(angle),v+X*1.715*sin(angle)+Y*cos(angle),s*d),a*w,t*h,c];
      });
    };
    for(const a of [-.45,.45]) {
      chip(.438,.638,.448,.038,cream,a);
      for(const e of [-1,1])chip(.438+.194*e,.638+e*.163*Math.sign(a),.026,.087,cream,a);
    }
    b.plane('cloth',12,low?3:6,(u,v)=>[point(.438+.139*cos(tau*u)*v,.393+.193*sin(tau*u)*v,s*.018),u,v,cream]);
    chip(.438,.534,.163,.136,cream,0,.025);
    for(const a of [-1,1])chip(.438+.058*a,.419,.056,.068,0x312920,-a*.26,.034);
    chip(.438,.49,.025,.038,0x312920,0,.04);
    for(const a of [-1,0,1])chip(.438+a*.041,.578,.011,.051,0x312920,0,.036);
  }
  b.finish();
  const mesh=root.children[0], p=mesh.geometry.attributes.position, base=p.array.slice();
  mesh.geometry.boundingSphere.radius+=.74;
  p.setUsage(T.DynamicDrawUsage);
  return t=>{
    for(let i=0;i<p.count;i++) {
      const j=3*i,u=(3.044-base[j])/2.95,v=(8.58-base[j+1])/1.72;
      p.setXYZ(i,base[j]+u*.045*cos(10*u-3.2*t+v),base[j+1]+u*.066*sin(7*u-t*3.2+v),
        base[j+2]+u*(.284*sin(8*u-t*3.21+v)+.093*sin(13*u-t*5.17-v)));
    }
    p.needsUpdate=true;
    mesh.geometry.computeVertexNormals();
  };
}

export function createOutpost({H,low=false}) {
  const near=new T.Group(),far=new T.Group(), y=H(6,Z+5);
  near.name='mossbeard_chart_house'; far.name='mossbeard_chart_house_far';
  const ground=(x,z)=>H(x,z+Z)-y;
  for(const group of [near,far]) {
    group.position.set(0,y,Z);
    const proxy=group===far,b=builder(group,low,proxy);
    hull(b,low,proxy); rig(b,low,proxy,ground);
    if(!proxy) {
      stores(b,ground,low);
      plants(b,ground,low);
      groundDressing(b,ground,low);
    } else b.plank(1.53,7.69,5.22,2.95,1.67,.087,0x312922,'cloth',.094,0,.065);
    b.finish();
  }
  const flag=new T.Group(),flame=new T.Group(), f=builder(flame,low,false);
  flag.name='mossbeard_ensign'; flame.name='mossbeard_brazier';
  const sail=ensign(flag,low);
  flame.position.set(fireX,ground(fireX,fireZ)+.15,fireZ);
  for(let i=0;i<11;i++) {
    const a=i*2.399,r=i===0?0:.246+.063*sin(i);
    f.rod([r*sin(a),0,r*cos(a)],[r*sin(a)+.052,.72+.25*cos(i*2.15),r*cos(a)-.019],.145,
      i===0||i%3===2?0xffdc69:0xff8a26,'glow',.001,6);
  }
  f.finish();
  near.add(flag,flame);
  let last=-Infinity;
  return {near,far,tick(t,cam) {
    const dist=cam?Math.hypot(cam.x-5,cam.z-Z-3):0;
    const delta=dist>90?.24:dist>46?.12:low?.055:.032;
    if(t>=last&&t-last<delta)return;
    last=t;sail(t);
    flame.scale.y=.83+.096*sin(t*12)+.119*cos(t*7.6)+.062*sin(t*24.32);
    flame.rotation.y=t*1.76;
  }};
}
