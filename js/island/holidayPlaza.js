import {createTrimmings,winterMaterials} from './winterCraft.js';
import {PALETTES,charm,egg,frame} from './holidayCraft.js';
import {createBallDrop} from './holidayBall.js';
import {createMotion} from './holidayMotion.js';

const tau=Math.PI*2, gold=0xe8a73e, light=0xffde8c, dark=0x172039, navy=0x173564;
const X=[1,0,0];
const ring=(i,n,y,r)=>[Math.sin(i*tau/n)*r,y,Math.cos(i*tau/n)*r];

// Adjacent rings share vertices, even when the axis bends.
function loft(b,rows,n){
  const vertex=([x,y,z,r],i)=>[x+r*Math.sin(i*tau/n),y,z+r*Math.cos(i*tau/n)];
  for(let j=1;j<rows.length;j++)for(let i=0;i<n;i++){
    const lo=rows[j-1],hi=rows[j],a=vertex(lo,i),c=vertex(lo,i+1);
    const d=vertex(hi,i),e=vertex(hi,i+1), shade=.79+.22*Math.cos((i+.5)*tau/n-.68);
    b.triangle(a,c,d,lo[4],shade);
    if(hi[3])b.triangle(c,d,e,lo[4],shade);
  }
}

function plinth(b,theme,low){
  const colors=PALETTES[theme], n=low?24:40;
  // Sloped brass lip, painted drum, gilded staves, sealed top.
  const layer=(y,r,h,end,c)=>b.rod([0,y,0],[0,h,0],r,c,end,n);
  layer(-.11,2.31,.17,2.31,dark);
  layer(.17,2.32,.25,2.24,gold);
  layer(.25,2.22,.68,2.12,theme==='valentine'?0x842039:navy);
  layer(.68,2.14,.78,2.24,gold);
  layer(.78,2.24,.82,.001,dark);
  for(let i=0;i<n;i++){
    b.rod(ring(i,n,.24,2.22),ring(i,n,.7,2.13),.029,light);
    b.bulb(ring(i+.5,n,.5,2.195),colors[i%colors.length],.069,.73);
    if(i%2===0)b.bulb(ring(i,n,.81,2.21),light,.041,.6);
  }
}
function bouquet(b,theme,low){
  const colors=PALETTES[theme];
  for(let i=0;i<(low?12:21);i++){
    const a=i*2.39996, u=[Math.cos(a),0,-Math.sin(a)], stem=ring(a,tau,.82,1.74);
    const at=frame(stem,u,.34);
    for(const s of [-1,1]){
      b.triangle(stem,at(s*.5,.5,.5),at(s*1.4,1.02,.7),0x338158);
      b.triangle(stem,at(s*.3,.6,0),at(s*1.4,1.02,.7),0x68b455);
    }
    const h=.86+.35*Math.sin(i*48);
    b.rod(stem,at(0,h,.58),.027,0x3f8f58);
    for(let j=0;j<7;j++){
      const q=k=>at(.56*Math.sin(tau*k/7),h+.58*Math.cos(tau*k/7),.74);
      b.triangle(at(0,h,.49),q(j),q(j+1),colors[i%colors.length],j%2?.97:.74);
    }
    b.bulb(at(0,h,.76),light,.079);
  }
}
function love(b,low){
  bouquet(b,'valentine',low);
  // A heart-shaped brass marquee with a suspended ruby set in the opening.
  const at=a=>[2.45*Math.sin(a)**3,4.01+.144*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a)),0];
  const n=low?44:76;
  for(let i=0;i<n;i++){
    const a=at(tau*i/n),c=at(tau*(i+1)/n);
    b.rod(a,c,.143,0xbd193e,.146,7);
    for(const s of [-1,1]){
      b.rod([a[0],a[1],s*.125],[c[0],c[1],s*.125],.05,gold);
      if(low || !(i%2))b.bulb([a[0],a[1],s*.17],i%4?0xffcd9a:0xff4f83,.057,.79);
    }
  }
  b.rod([0,.8,0],[0,1.72,0],.44,gold,.14,12);
  b.rod([0,4.76,0],[0,4.22,0],.035,gold);
  b.rod([0,4.69,-.01],[0,4.27,-.01],.081,light,.061,7);
  charm(b,'valentine',[0,3.79,0],X,1.04,0,true);
  for(let i=0;i<8;i++){
    const p=ring(i,8,1.45,1.23),u=ring(i+2,8,0,1);
    b.rod([p[0],.81,p[2]],p,.035,gold);
    charm(b,'valentine',p,u,.49,0,true);
  }
}
function spring(b,low){
  egg(b,[0,2.98,-.52],1.65,0x64daca,0xfbabdf,true);
  egg(b,[1.18,1.86,.99],.84,0xbd91ff,0xffc653,true);
  egg(b,[-1.07,1.97,1.09],.92,0xffa5bf,0x68d8eb,true);
  for(const s of [-1,1]){
    loft(b,[[s*.53,4.84,-.57,.21,0xfff1d9],[s*.91,6.17,-.57,.409,0xfff1d9],
      [s*.98,6.69,-.57,.268,0xfff1d9],[s*.97,6.91,-.57,0]],14);
    loft(b,[[s*.53,4.99,-.33,.088,0xff8ba8],[s*.91,6.17,-.244,.206,0xffa9ca],
      [s*.98,6.62,-.34,.146,0xffa9ca],[s*.97,6.77,-.42,0]],10);
  }
  bouquet(b,'easter',low);
}
function pumpkin(b,p,r,low){
  const at=frame(p,X,r), n=low?32:60, rows=low?10:16;
  const point=(i,j)=>{
    const a=tau*i/n,t=Math.PI*(j/rows-.5);
    const w=Math.cos(t)*(1+.065*Math.cos(10*a));
    return at(w*Math.sin(a),.84*Math.sin(t)*(1-.19*Math.abs(Math.sin(t))**9),w*Math.cos(a));
  };
  for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
    const a=point(i,j),c=point(i+1,j),d=point(i,j+1),e=point(i+1,j+1);
    const s=(.68+.28*Math.cos(10*tau*(i+.5)/n))*(.53+.7*j/rows);
    if(j)b.triangle(a,c,d,0xff7713,s);
    if(j<rows-1)b.triangle(c,d,e,0xff8a12,s);
  }
  b.rod(at(0,.63),at(.12,1.04),r*.14,0x597333,r*.084,8);
  // Four curved carved faces read from both streets and both approaches.
  for(let k=0;k<4;k++){
    const angle=k*Math.PI/2;
    const face=(x,y,offset=0)=>{
      const a=angle+x, w=Math.sqrt(1-(y/.84)**2)*(1+.065*Math.cos(10*a))+.021+offset;
      return at(w*Math.sin(a),y,w*Math.cos(a));
    };
    for(const sign of [-1,1]){
      const x=sign*.31;
      for(let i=0;i<5;i++){
        const eye=t=>face(x+sign*(t-.5)*.38,.09+t*.16);
        const top=face(x+sign*.046,.432);
        b.triangle(eye(i/5),eye((i+1)/5),top,0xffda43);
      }
      b.bulb(face(x,.247,.028),0xffc320,r*.052);
    }
    for(let i=0;i<13;i++){
      const edge=(j,d)=>{const v=(j-6.5)/6.5;return face(v*.58,.25*v*v-.32+d);};
      const tooth=[3,7,10].includes(i);
      const a=edge(i,tooth?.034:.105),c=edge(i+1,tooth?.034:.105);
      const d=edge(i,-.09),e=edge(i+1,-.09);
      b.triangle(a,c,e,0xffcf25); b.triangle(a,d,e,0xffa513);
    }
  }
}
function haunted(b,low){
  pumpkin(b,[0,2.35,0],2.02,low);
  const hat=0x261736;
  b.rod([0,3.79,0],[0,3.94,0],2.14,hat,2.09,32);
  b.rod([0,3.94,0],[0,3.95,0],2.1,0x6f358e,.04,32);
  loft(b,[[0,3.94,0,1.54,hat],[0,4.03,0,1.523,0x9a37d2],[-.08,4.43,0,1.34,hat],
    [-.27,5.64,0,.77,0x351949],[-.08,6.22,.04,.56,0x461d63],[.33,6.65,.1,.42,0x532572],
    [1.39,6.38,.2,0]],24);
  for(const s of [-1,1])for(const d of [-1,1]){
    b.rod([-.34,4.23+s*.176,1.45*d],[.26,4.23+s*.176,1.45*d],.042,gold);
    b.rod([-.04+s*.3,4.05,1.45*d],[-.04+s*.3,4.41,1.45*d],.042,gold);
  }
  for(let i=0;i<32;i++)b.bulb(ring(i,32,3.88,2.14),i%2?0xad52f8:0xff9429,.071);
  for(const s of [-1,1]){
    const p=[s*2.21,5.31+s*.42,.12];
    b.rod([s*.48,4.44,0],p,.021,0x341b52);
    charm(b,'halloween',p,X,.99,0,true);
  }
}
function liberty(b){
  // A fluted, striped column and a five-point star with a ring of smaller stars.
  const red=0xe3283c, white=0xfff7dd,blue=0x1d439f;
  for(let i=0;i<24;i++){
    const p=ring(i,24,.83,1.35),q=ring(i,24,2.57,1.01);
    b.rod(p,q,.206,i%2?white:red,.151,8);
  }
  b.rod([0,.81,0],[0,2.56,0],1.33,navy,1.02,28);
  b.rod([0,.81,0],[0,.93,0],1.63,gold,1.6,28);
  b.rod([0,2.48,0],[0,2.56,0],1.25,gold,1.3,28);
  b.rod([0,2.54,0],[0,3.38,0],1.26,blue,1.26,32);
  b.rod([0,3.38,0],[0,3.39,0],1.26,gold,.001,32);
  for(let i=0;i<12;i++)charm(b,'july',ring(i,12,2.96,1.31),ring(i+3,12,0,1),.296);
  const p=[0,5.44,0];
  b.rod([0,3.36,0],p,.12,light);
  charm(b,'july',p,X,2.15,0,true);
  for(let i=0;i<36;i++){
    const a=tau*i/36,at=r=>[r*Math.sin(a),5.44+r*Math.cos(a),-.25];
    const end=at(i%2?2.36:2.93);
    b.rod(at(.29),end,.04,i%3===0?red:i%3===1?white:blue,.02);
    b.bulb(end,PALETTES.july[i%3],.099);
  }
}
export function createPlaza(theme,low){
  const clock={value:0}, materials=winterMaterials(clock,low);
  const b=createTrimmings(low);
  plinth(b,theme,low);
  if(theme==='valentine')love(b,low);
  if(theme==='easter')spring(b,low);
  if(theme==='halloween')haunted(b,low);
  if(theme==='july')liberty(b);
  const show=theme==='newyear'?createBallDrop(b,materials,low):null;
  const group=b.finish('plaza',materials);
  group.name=theme+'_plaza';
  const motion=createMotion(theme,low);
  if(motion)group.add(motion.mesh);
  if(show)group.add(show.group);
  return {group,update(t,now,rehearsal,camera,localNow=now){
    clock.value=t;
    motion?.update(t,camera);
    show?.update(now,rehearsal,camera,localNow);
  },dispose(){
    group.removeFromParent();
    group.traverse(o=>{if(o.isMesh || o.isPoints)o.geometry.dispose();});
    show?.dispose();motion?.dispose();
    materials.trim.dispose();materials.glass.dispose();
  }};
}
