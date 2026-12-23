import * as T from 'three';
import {MARINE_SCALE} from '../marineV9.js';
// Match tools/inventory/render_icons.html exactly at the shell's midtone.
export const shells={shore_crab:0xc15c35,blue_claw_crab:0x317cac,spiny_king_crab:0xb72c2b,golden_emperor_crab:0xdba739};
export const spans={
  shore_crab:.53*MARINE_SCALE, blue_claw_crab:.64*MARINE_SCALE,
  spiny_king_crab:.79*MARINE_SCALE, golden_emperor_crab:.86*MARINE_SCALE,
  gull:1.74,pelican:3.18
};
const {sin,cos,PI}=Math;
const models=new Map();
function model(kind,low=false){
  const key=kind+(low?'-low':'-high');
  if(models.has(key))return models.get(key);
  const v=[],c=[],idx=[],rig=[],p=new T.Vector3(),q=new T.Quaternion(),up=new T.Vector3(0,1,0);
  const ball=new T.SphereGeometry(1,low?8:14,low?5:10),small=new T.SphereGeometry(1,low?6:9,low?4:6),point=new T.CylinderGeometry(.025,1,1,low?6:9,1);
  function piece(g,colour,x,y,z,w,h,d,j=0,rx=0,ry=0,rz=0){
    const start=v.length/3,a=g.attributes.position,co=new T.Color(colour);
    const rot=rx?.isQuaternion?rx:q.setFromEuler(new T.Euler(rx,ry,rz,'YXZ'));
    for(let k=0;k<a.count;k++){
      p.fromBufferAttribute(a,k);const f=.9+.15*p.y+.045*p.x;
      p.set(p.x*w,p.y*h,p.z*d).applyQuaternion(rot);
      v.push(p.x+x,p.y+y,p.z+z);c.push(co.r*f,co.g*f,co.b*f);rig.push(j);
    }
    for(const k of g.index.array)idx.push(start+k);
  }
  function bone(a,b,r,color,j=0,tip=false,flat=1){
    const d=new T.Vector3(...b).sub(new T.Vector3(...a)),m=d.length(),mid=d.clone().multiplyScalar(.5).add(new T.Vector3(...a));
    piece(tip?point:small,color,mid.x,mid.y,mid.z,r,tip?m:m*.57,r*flat,j,new T.Quaternion().setFromUnitVectors(up,d.normalize()));
  }
  const crab=!!shells[kind],king=kind==='spiny_king_crab',gold=kind==='golden_emperor_crab',blue=kind==='blue_claw_crab';
  if(crab){
    const tone=shells[kind],base=new T.Color(tone),shade=base.clone().multiplyScalar(.44),
      high=base.clone().lerp(new T.Color(blue?0x84ddff:gold?0xffe279:0xff9653),.39),
      tip=blue?0x153661:king?0xffbc87:gold?0xffebae:0x7c2b1f;
    piece(ball,0xe5ab78,0,.105,-.018,.204,.067,.154);
    piece(ball,shade,0,.144,-.018,.251,.071,.187);
    piece(ball,tone,0,.165,-.019,.252,.1,.184);
    piece(ball,high,0,.19,-.034,.198,.08,.144);
    for(const s of [-1,1]){
      piece(ball,tone,.118*s,.187,.004,.109,.076,.135,0,0,.17*s);
      for(let i=0;i<4;i++){
        const z=(i-1.68)*.071,j=1+i,side=.48-.015*Math.abs(i-1.45);
        const a=[s*.175,.116,z],b=[s*(side-.138),.14,z*1.7],d=[s*side,.068,z*2.05],e=[s*(side-.019),.002,z*2.34];
        bone(a,b,.033,shade,j);bone(b,d,.025,tone,j);bone(d,e,.019,tip,j,true);
        piece(small,high,...b,.029,.028,.028,j);
        piece(small,tone,...d,.018,.018,.019,j);
        if(king||gold)bone(b,[b[0]+s*.031,.187,b[2]],.017,high,j,true);
      }
      const J=5,px=s*(blue?.292:.277);
      bone([.14*s,.112,.051],[s*.328,.137,.127],.053,shade,J);
      bone([s*.328,.137,.127],[px,.18,.208],.051,tone,J);
      piece(ball,tone,px,.192,.216,.094,.081,.085,J,.28,0,s*.24);
      piece(ball,high,px+.006*s,.21,.231,.084,.069,.065,J);
      // Two arched fingers around an open bite. The upper jaw moves at
      // its pivot so the yellow tips stay attached during the pinch.
      const hand=(u,v,d)=>[px+u*s,v,d];
      bone(hand(.049,.205,.244),hand(.066,.284,.266),.042,tone,J);
      bone(hand(.062,.268,.264),hand(.043,.329,.28),.036,tone,J);
      bone(hand(.052,.309,.274),hand(.006,.371,.285),.031,tip,J,true);
      bone(hand(-.033,.208,.243),hand(-.065,.267,.273),.039,high,6);
      bone(hand(-.06,.253,.265),hand(-.066,.305,.279),.031,tone,6);
      bone(hand(-.068,.289,.274),hand(-.033,.341,.281),.024,tip,6,true);
      bone([.078*s,.184,.103],[.097*s,.274,.142],.027,shade);
      piece(ball,0xffedbd,.1*s,.27,.145,.041,.047,.039,7);
      piece(ball,0x131420,.103*s,.275,.16,.035,.041,.035,7);
      piece(small,0xffffff,.103*s-.011,.29,.19,.009,.011,.006,7);
      for(let i=0;i<6;i++){
        const a=(i+.6)*.456,x=.232*sin(a)*s,z=.166*cos(a)-.023;
        bone([x*.9,.177,z*.88],[x*1.17,.196+(king||gold?.052:0),z*1.18],.029,high,0,true);
        const X=.135*sin(a)*s,Z=.108*cos(a)-.014;
        piece(small,gold?0xffe9a1:high,X,.248-.006*cos(a),Z,.013,.005,.012);
        if(king||gold)bone([X,.233,Z],[X*1.12,.283+.024*sin(i*4),Z],.022,high,0,true);
      }
    }
    if(gold)for(let i=-2;i<=2;i++)bone([i*.038,.244,0],[i*.052,.354-Math.abs(i)*.025,-.012],.032,0xffdc69,0,true);
  }else{
    const pel=kind==='pelican',feather=pel?0xb6a798:0xc2cdd4,snow=0xfff5da,ink=0x272b38,foot=pel?0xcc7253:0xf89e40;
    piece(ball,pel?0x938477:snow,0,.002,0,.073,.067,.183);
    piece(ball,feather,0,.03,-.036,.071,.045,.145);
    piece(ball,snow,0,.054,.11,.052,.065,.095,0,-.53);
    piece(ball,pel?0xffdb91:snow,0,.088,.152,.051,.05,.065);
    if(pel)piece(ball,0xe59346,0,.037,.215,.039,.046,.124,0,.23);
    bone([0,.084,.188],[0,pel?.046:.075,pel?.355:.263],pel?.035:.018,0xffbc40,0,true,1.16);
    for(const s of [-1,1]){
      piece(small,ink,.041*s,.101,.172,.01,.01,.011);
      piece(small,0xffffff,.047*s,.105,.18,.0035,.0035,.0035);
      bone([.034*s,-.029,-.055],[.039*s,-.048,-.16],.008,foot);
      piece(small,foot,.038*s,-.048,-.166,.015,.005,.028);
      piece(ball,feather,s*.152,.038,.005,.168,.023,.085,8,0,-.16*s,.1*s);
      piece(ball,feather,s*.34,.047,-.002,.13,.015,.059,8,0,.35*s,-.15*s);
      for(let i=0,n=low?7:15;i<n;i++){
        const f=i/(n-1),x=(.082+.346*f)*s,primary=f>.62;
        piece(small,primary?ink:(i%2?snow:feather),x,.036+.022*sin(PI*f)-.037*f,-.054+.027*sin(PI*f),
          primary?.021:.03,.007,.077+.025*sin(PI*f),8,.026,-s*(.19+.69*f*f));
        if(primary)piece(small,feather,x-.009*s,.032+.022*sin(PI*f)-.033*f,-.026,.02,.011,.049,8,0,-.49*s);
      }
      for(let i=0;i<4;i++)piece(small,i%2?snow:feather,s*(i+.31)*.014,.012,-.178,.014,.011,.059,0,0,-s*i*.101);
    }
  }
  ball.dispose();small.dispose();point.dispose();
  const geom=new T.BufferGeometry();
  geom.setIndex(idx);
  for(const [k,a,d] of [['position',v,3],['color',c,3],['joint',rig,1]])geom.setAttribute(k,new T.Float32BufferAttribute(a,d));
  geom.computeVertexNormals();geom.computeBoundingBox();
  const b=geom.boundingBox;geom.scale(1/(b.max.x-b.min.x),1/(b.max.x-b.min.x),1/(b.max.x-b.min.x));
  geom.computeBoundingSphere();models.set(key,geom);return geom;
}
export function shoreMesh(kind,count,clock,{low=false}={}){
  const crab=!!shells[kind],pel=kind==='pelican';
  const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:crab?.53:.83,metalness:kind==='golden_emperor_crab'?.17:0});
  mat.customProgramCacheKey=()=>crab?'carapace9':pel?'pelican9':'gull9';
  mat.onBeforeCompile=shader=>{
    shader.uniforms.shoreTime=clock;
    shader.vertexShader='attribute float joint;uniform float shoreTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nfloat phase=float(gl_InstanceID)*2.41;float t=shoreTime;'+(crab?
      'float side=sign(position.x);float pace=smoothstep(.09,.55,abs(cos(t*1.15+phase)));'+
      'if(joint>.5 && joint<4.5){float a=t*14.+joint*3.14+side*1.57+phase;float k=smoothstep(.17,.45,abs(position.x))*pace;transformed.y+=max(0.,sin(a))*.038*k;transformed.x+=cos(a)*.039*k;}'+
      'if(joint>4.5 && joint<6.5){float k=smoothstep(.08,.3,position.z);transformed.y+=k*(.031+.033*sin(2.74*t+side+phase));if(joint>5.5)transformed.x+=side*smoothstep(.24,.35,position.y)*.012*cos(4.8*t+side); }'+
      'if(joint==7.)transformed.x+=.006*sin(1.87*t+phase);':
      'if(joint>7.){float span=abs(position.x);float w=smoothstep(.025,.46,span);float beat=t*'+(pel?'8.3':'13.2')+'+phase;float f=smoothstep(-.3,.48,cos(t*1.17+phase));float a=.12+f*(.47*sin(beat-w*1.14)+.08*sin(beat*2.));transformed.y+=a*span;transformed.x*=cos(a);transformed.z-=.06*w*w*(.5+.5*f*cos(beat));}'));
  };
  const mesh=new T.InstancedMesh(model(kind,low),mat,count);
  mesh.name='wild_'+kind;mesh.count=0;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return mesh;
}
export function buildFlock(low,clock){
  const group=new T.Group(),pose=new T.Object3D(),birds=[];
  group.name='island_birds';
  for(const kind of ['gull','pelican']){
    const pel=kind==='pelican',n=pel?(low?1:3):(low?4:9),mesh=shoreMesh(kind,n,clock,{low});
    group.add(mesh);mesh.count=n;
    for(let i=0;i<n;i++)birds.push({kind,i,mesh,r:pel?76+i*5:33+i*5.5,offset:pel?1.84-.105*i:i*2.399,alt:0});
  }
  let prev=-1;
  group.userData.tick=(t,cam,H)=>{
    if(!Number.isFinite(t))return;
    const parent=group.parent?.position||group.position,dt=Math.min(.15,Math.max(0,t-prev));
    if(cam&&Math.hypot(cam.x-parent.x,cam.z-parent.z)>300){group.visible=false;prev=-1;return;}
    group.visible=true;
    if(low&&prev>=0&&t-prev<.045)return;
    for(const b of birds){
      const {kind,mesh,i,r,offset}=b,pel=kind==='pelican';
      const a=t*(pel?.135:8.6/r)+offset,rad=r+2.3*sin(.22*t+offset);
      const x=cos(a)*rad,z=sin(a)*rad,wx=x+parent.x,wz=z+parent.z;
      const lowY=pel?5.5+i*1.35+2.5*cos(.27*t+offset):17+i*2+3.4*sin(.42*t+offset);
      const floor=H?Math.max(H(wx,wz)||0,H(wx-5*sin(a),wz+5*cos(a))||0)+4-parent.y:0;
      const avoid=cam?Math.max(0,1-Math.hypot(wx-cam.x,wz-cam.z)/9):0;
      const y=Math.max(lowY,floor,avoid>0?(cam.y-parent.y+3)*avoid:0);
      b.alt=prev<0||t-prev>1?y:Math.max(floor,b.alt+(y-b.alt)*(1-Math.exp(-dt*2.25)));
      pose.position.set(x,b.alt,z);pose.rotation.set(.055*cos(t*.5+offset),-a,.129+.11*sin(a*2),'YXZ');
      pose.scale.setScalar(spans[kind]*(1-.047*sin(i*4)));pose.updateMatrix();
      mesh.setMatrixAt(i,pose.matrix);mesh.instanceMatrix.needsUpdate=true;
    }
    prev=t;
  };
  group.userData.tick(0);
  return group;
}
