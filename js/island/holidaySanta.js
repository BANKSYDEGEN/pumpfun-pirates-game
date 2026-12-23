// Foot metres. Same server clock as the plaza countdown. A closed arc-length
// route gives returning players the same flyover as everyone already in town.
import * as T from 'three';
import {createTrimmings,winterMaterials} from './winterCraft.js';

export const LAP_MS=181000;
const sides=[-1,1], tau=2*Math.PI;
const gold=0xffbf43,light=0xffec9b,red=0xf3172f,wine=0x9b0924,fur=0xfff8e2,
      black=0x25162a,leather=0x4d241f,ginger=0xba6233;
const offset=([x,y,z],a,h,d)=>[x+a,y+h,z+d];

function artist(b,low){
  function line(points,r,c,s=low?4:6){
    for(let j=1;j<points.length;j++)b.rod(points[j-1],points[j],r,c,r,s);
  }
  function oval([x,y,z],a,h,d,c,n=low?7:10,m=low?4:7){
    const point=(i,j)=>{
      const p=tau*i/n,q=Math.PI*(j/m-.5),t=Math.cos(q);
      return [x+a*Math.cos(p)*t,y+h*Math.sin(q),z+d*Math.sin(p)*t];
    };
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const shade=.67+.29*Math.sin(Math.PI*((j+.5)/m-.5))+.14*Math.cos(tau*i/n);
      const v=point(i,j),w=point(i+1,j),u=point(i+1,j+1),r=point(i,j+1);
      if(j)b.triangle(v,w,u,c,shade);
      if(j<m-1)b.triangle(v,u,r,c,shade+.07);
    }
  }
  function box(p,w,h,d,c){
    const v=(x,y,z)=>offset(p,x*w/2,y*h/2,z*d/2);
    const face=(a,e,f,g,s)=>{b.triangle(a,e,f,c,s);b.triangle(a,f,g,c,s);};
    for(const i of sides){
      face(v(i,1,1),v(i,-1,1),v(i,-1,-1),v(i,1,-1),.76+.17*i);
      face(v(1,i,1),v(-1,i,1),v(-1,i,-1),v(1,i,-1),.72+.33*i);
      face(v(1,1,i),v(-1,1,i),v(-1,-1,i),v(1,-1,i),.84);
    }
  }
  return {line,oval,box};
}
function carriage(b,low){
  const {line,oval,box}=artist(b,low);
  const profile=[[-6.4,1.96],[-6.28,.67],[-5.96,.23],[-5.47,.08],[-3.13,.08],
    [-2.48,.34],[-2.21,.77],[-2.33,1.14],[-2.77,1.17],[-3.02,.78],[-3.7,.71],[-4.76,1.15],[-5.65,1.82]];
  box([-4.37,.24,0],3.62,.29,1.79,wine);
  box([-6.17,1,0],.22,1.49,1.85,wine);
  box([-2.53,.72,0],.28,.82,1.82,red);
  for(const s of sides){
    const wall=profile.map(([x,y])=>[x,y,s*.96]);
    for(let i=0;i<wall.length;i++){
      const a=wall[i],d=wall[(i+1)%wall.length];
      // Triangulate the raised back and the curved nose independently.
      const apex=i<3||i>=10?[-5.4,.47,s*.96]:[-3.16,.4,s*.96];
      b.triangle(apex,a,d,red,.65+.22*a[1]);
    }
    b.triangle(wall[3],wall[10],[-5.4,.47,s*.96],red,.71);
    b.triangle(wall[3],wall[10],[-3.16,.4,s*.96],red,.71);
    line([...wall,wall[0]],.059,gold);
    const track=[[-6.65,-.46],[-6.46,-.58],[-2.76,-.58],[-2.2,-.49],[-1.83,-.24],[-1.73,.04],[-1.91,.2],[-2.1,.09]];
    line(track.map(([x,y])=>[x,y,s*.81]),.073,gold);
    for(const x of [-5.68,-3.22]){
      line([[x-.3,-.57,s*.81],[x,.2,s*.81],[x+.32,-.57,s*.81]],.066,0xd99228);
    }
    const at=(x,y)=>[x,y,s*1.036];
    for(let i=0;i<12;i++){
      const q=i/11;
      b.bulb(at(-5.98+3.34*q,.42+.33*(1-q)**4+.13*Math.cos(q*tau)),light,.054);
    }
    for(let i=0;i<8;i++){
      const arm=j=>at(-5.64+Math.cos(j*tau/8)*(j%2?.12:.34),1.1+Math.sin(j*tau/8)*(j%2?.12:.34));
      b.triangle(at(-5.64,1.1),arm(i),arm(i+1),light);
    }
    b.bulb(at(-5.64,1.1),fur,.1);
  }
  oval([-5.55,1.52,0],.69,.79,.79,0x8f3623);
  for(const [x,y,z,k,c] of [[-5.59,2.19,-.36,.76,0x119f70],[-5.39,2.29,.35,.59,0x335dd3],[-5.85,2.64,.18,.45,red]]){
    box([x,y,z],k,k*.88,k,c);box([x,y,z],k*.18,k*.9,k*1.02,gold);box([x,y,z],k*1.02,k*.9,k*.16,gold);
    b.bow([x,y+k*.49,z],[1,0,0],k*.33);
  }
  // Fur-lined coat, broad belt, rosy cheeks and a curling hat.
  oval([-4.15,1.37,0],.75,.93,.73,red);
  oval([-4.13,1.22,0],.776,.185,.765,black);
  box([-3.373,1.22,0],.08,.245,.3,gold);
  oval([-4.03,2.31,0],.56,.6,.57,fur);
  oval([-3.78,2.4,0],.47,.43,.51,0xffaf78);
  oval([-3.56,2.01,0],.43,.41,.57,fur);
  oval([-3.41,1.8,0],.24,.35,.32,fur);
  for(const s of sides){
    oval([-3.435,2.49,s*.249],.06,.078,.062,black,7,4);
    oval([-3.49,2.305,s*.35],.094,.073,.081,0xff714c,6,4);
    oval([-3.28,2.164,s*.187],.18,.117,.247,fur,8,5);
  }
  oval([-3.27,2.32,0],.143,.118,.145,0xfc724e);
  b.rod([-4.06,2.72,0],[-4.23,3.265,0],.596,red,.313,13);
  b.rod([-4.23,3.265,0],[-4.79,3.04,0],.31,red,.045,12);
  oval([-4.8,3.019,0],.199,.199,.199,fur);
  oval([-4.026,2.732,0],.65,.163,.646,fur,14,5);
  b.rod([-4.05,1.87,-.54],[-3.06,1.55,-.53],.25,red,.19,8);
  oval([-3.12,1.563,-.53],.14,.24,.235,fur);
  oval([-2.88,1.566,-.53],.218,.184,.185,0x186047);
  b.rod([-4.1,1.868,.39],[-3.915,1.94,.972],.24,red,.19,9);
  for(const s of sides)line([[-2.86,1.535,-.52],[-1.94,1.03,s*.68],[-.49,.9,s*1.41],[.52,1.07,s*1.48],
    [1.97,.87,s*1.48],[3.43,1.06,s*1.48],[4.65,.87,s*.99],[6.32,1.09,s*.287]],.024,gold);
}
const team=[[.03,1.16],[.03,-1.16],[2.94,1.16],[2.94,-1.16],[5.86,0]];
function reindeer(b,low){
  const {line,oval}=artist(b,low);
  for(const [i,[x,z]] of team.entries()){
    const p=(u,v,w=0)=>[x+u,v,z+w], coat=i%2?0x984a27:ginger;
    oval(p(0,.8),.884,.4,.358,coat);
    oval(p(-.72,.92),.295,.19,.244,fur,7,4);
    b.rod(p(.432,.73),p(.78,1.59),.32,coat,.208,9);
    b.rod(p(.56,1.043),p(.64,1.224),.327,wine,.29,9);
    b.rod(p(.624,1.213),p(.65,1.255),.312,gold,.294,9);
    oval(p(.83,1.52),.365,.29,.263,coat);
    oval(p(1.104,1.42),.244,.169,.209,0xf5d297,7,5);
    oval(p(1.309,1.485),.11,.093,.124,i===4?red:black,7,4);
    if(i===4)b.bulb(p(1.385,1.49),0xff0c12,.15,1.6);
    for(const s of sides){
      const q=(a,h,d)=>p(a,h,d*s);
      oval(q(.977,1.582,.224),.048,.066,.044,black,6,4);
      b.rod(q(.751,1.656,.166),q(.546,1.845,.43),.112,coat,.022,6);
      const horn=[[.71,1.706,.132],[.47,1.976,.225],[.124,2.19,.375],[-.018,2.509,.469]];
      line(horn.map(args=>q(...args)),.046,0xf9c688);
      for(const [j,u,h,d] of [[1,.69,2.27,.238],[2,.234,2.59,.35],[2,-.234,2.34,.543]]){
        b.rod(q(...horn[j]),q(u,h,d),.058,0xffdb98,.017,5);
      }
      line([q(.053,1.18,.054),q(.04,.92,.36),q(.036,.671,.35),q(.082,.433,.104)],.043,wine);
      b.bulb(q(.65,1.125,.304),gold,.064);
    }
  }
}
export function createSleigh(low=false){
  const b=createTrimmings(low);
  carriage(b,low);reindeer(b,low);
  return finishSleigh(b,low);
}
function finishSleigh(b,low){
  const clock={value:0},mat=winterMaterials(clock,low);
  mat.glass.uniforms.uReach.value=low?324:510;
  const group=b.finish('santa_express',mat);
  const arm=createTrimmings(low),a=artist(arm,low);
  arm.rod([0,0,0],[.04,.635,0],.202,red,.166,8);
  a.oval([.04,.539,0],.228,.14,.219,fur);
  a.oval([.04,.802,0],.18,.238,.178,0x126044);
  a.oval([.203,.74,0],.107,.115,.1,0x126044);
  const hand=arm.finish('santa_wave',mat);hand.position.set(-3.915,1.94,.972);group.add(hand);
  // Twenty articulated legs share one geometry and one instance buffer.
  const leg=createTrimmings(low);
  leg.rod([0,.086,0],[.088,-.434,0],.141,ginger,.078,7);
  leg.rod([.088,-.434,0],[-.062,-.92,0],.082,0x85391d,.057,6);
  leg.rod([-.062,-.89,0],[-.021,-1.038,0],.077,black,.099,7);
  const legs=new T.InstancedMesh(leg.finish('shoe',mat).children[0].geometry,mat.trim,20);
  legs.instanceMatrix.setUsage(T.DynamicDrawUsage);
  legs.boundingSphere=new T.Sphere(new T.Vector3(3,0,0),5.8);
  legs.name='winter_gallop';group.add(legs);
  const tmp=new T.Object3D();
  // Staggered sparkles leave the runners, trace a short wake and burn out.
  const stars=createTrimmings(low),n=low?44:104;
  for(let i=0;i<n;i++){
    const q=i/n;
    stars.bulb([-5.68-14*q,-.51+Math.sin(23*i)*q*1.51+.19*Math.sin(9*q),
      Math.cos(i*3.75)*(1.1+q)],i%4?gold:fur,(.043+.065*Math.sin(i*17)**2)*(1-.8*q),1.08,i*2.3);
  }
  const tail=stars.finish('sleigh_trail',mat);
  group.add(tail);
  function update(t){
    clock.value=t;
    hand.rotation.z=.15+.45*Math.sin(t*4.85);
    tail.rotation.z=.021*Math.sin(t*1.43);
    let j=0;
    for(const [i,[x,z]] of team.entries())for(const d of sides)for(const s of sides){
      const beat=t*6.7+i*1.42+s*.67;
      tmp.position.set(x+d*.508,.707,z+s*.186);
      tmp.rotation.z=d*(.513+.805*Math.cos(beat));
      tmp.updateMatrix();legs.setMatrixAt(j++,tmp.matrix);
    }
    legs.instanceMatrix.needsUpdate=true;
  }
  update(0);
  return {group,update,dispose(){
    group.removeFromParent();group.traverse(o=>o.geometry?.dispose());legs.dispose();
    mat.trim.dispose();mat.glass.dispose();
  }};
}

const path=new T.CatmullRomCurve3([
  [-628,60,-84],[-745,65,-435],[-482,112,-380],[-150,64,-770],
  [240,139,-432],[560,62,-420],[304,100,68],[420,63,560],
  [132,85,516],[-452,65,596],[-360,119,231],[80,197,202],
  [54,138,-121],[-280,107,-182]
].map(p=>new T.Vector3(...p)),true);
path.arcLengthDivisions=768;
export function sleighPosition(ms,out=new T.Vector3()){
  return path.getPointAt(((ms%LAP_MS)+LAP_MS)%LAP_MS/LAP_MS,out);
}
// Budget the CPU-heavy body/animal relief before the nearby flyover. Retain
// the exact final batches and server-clock placement, not a cheaper model.
function createSleighJob(low){
  const b=createTrimmings(low),tasks=[],record={};
  for(const key of Object.keys(b))if(key!=='finish')record[key]=(...args)=>tasks.push([key,args]);
  const parts=[carriage,reindeer];
  let stage=0,cursor=0;
  return {
    step(){
      const until=performance.now()+(low?2:3);
      if(stage<parts.length){parts[stage++](record,low);return null;}
      while(cursor<tasks.length){
        const [key,args]=tasks[cursor++];b[key](...args);
        if(performance.now()>=until)return null;
      }
      // A completed batch is uploaded once. No temporary placeholder art.
      return finishSleigh(b,low);
    },
  };
}
export function createSantaFlight(parent,low){
  const pos=new T.Vector3(),fore=new T.Vector3(),back=new T.Vector3();
  const reach=low?324:510;
  let sleigh=null,job=null;
  function clear(){sleigh?.dispose();sleigh=job=null;}
  function update(camera,ms){
    sleighPosition(ms,pos);
    const dist=Math.hypot(camera.x-pos.x,(camera.y??0)-pos.y,camera.z-pos.z);
    if(dist>reach+110){if(sleigh||job)clear();return;}
    if(!sleigh&&dist<reach+45){
      job ||= createSleighJob(low);
      sleigh=job.step();
      if(sleigh){job=null;parent.add(sleigh.group);}
    }
    if(!sleigh)return;
    const g=sleigh.group;
    g.visible=dist<reach;
    if(!g.visible)return;
    const t=(ms%3600000)/1000;
    sleighPosition(ms+670,fore).sub(pos).normalize();
    sleighPosition(ms-670,back);back.subVectors(pos,back).normalize();
    const bank=T.MathUtils.clamp(4.2*(fore.x*back.z-fore.z*back.x),-.33,.33);
    fore.add(back).normalize();
    g.scale.setScalar(1.73);
    g.position.copy(pos);g.position.y+=.76*Math.sin(t*1.93);
    g.rotation.set(bank,-Math.atan2(fore.z,fore.x),Math.asin(fore.y),'YXZ');
    sleigh.update(t);
  }
  return {update,dispose:clear};
}
