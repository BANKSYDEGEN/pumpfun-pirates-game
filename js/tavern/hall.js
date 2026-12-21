import * as T from 'three';
import {joinery} from './timbers.js';
import {createBoards} from './boards.js';
import {makeCast} from './cast.js';
import {furnishings} from './furniture.js';
import {pathGeometry} from './parcel.js';
import {doors,seats,walls,tables,pots,casks,pool,dart} from './layout.js';
const {PI,cos,sin,abs,sqrt}=Math,H=PI/2,TAU=2*PI;
const brass=0xf0b854,brz=0x945224,honey=0x975335,oak=0x68371e,tar=0x311820,ebony=0x241822,blue=0x14414e,
 red=0xb11e32,green=0x13594e,lime=0x2a8061,cream=0xffe9ae,iron=0x312832;
export function createHall(parent,low,skullUrl){
 const body=new T.Group(),company=new T.Group();body.name='The Gilded Kraken';parent.add(body,company);
 const j=joinery(body,low),{box,cyl,ring,ball,beam,mesh,shadow,rand}=j;
 const art=createBoards(low,skullUrl),cast=makeCast(company,low);
 const glints=[],cones=[];
 function shine(x,y,z,s=1,col=0xff993f){glints.push([x,y,z,s,col]);}
 function lamp(x,y,z,s=1){
  const r=.173*s;
  cyl(x,y+.063*s,z,r,r*1.16,.124*s,brz,'metal',8);
  cyl(x,y+.33*s,z,r*1.04,r*.9,.44*s,0xffdb7a,'glow',8);
  for(let i=0;i<4;i++)cyl(x+r*cos(i*H),y+.33*s,z+r*sin(i*H),.016*s,.013*s,.48*s,iron,'metal',4);
  cyl(x,y+.59*s,z,r*.46,r*1.34,.14*s,brz,'metal',8);
  cyl(x,y+.68*s,z,r*.34,r*.42,.07*s,brass,'metal',8);
  shine(x,y+.32*s,z,1.94*s);
 }
 function screen(tex,x,y,z,w,h,yaw=0,round=false){
  const g=round?new T.CircleGeometry(w*.5,40):new T.PlaneGeometry(w,h);
  const m=new T.MeshBasicMaterial({map:tex,toneMapped:false});
  const p=new T.Mesh(g,m);p.position.set(x,y,z);p.rotation.y=yaw;body.add(p);
  if(round){ring(x,y,z,w*.52,.04,brass,'metal',0,yaw);return}
  const frame=(u,v,t,W,D,C,mat)=>box(x+u*cos(yaw)+t*sin(yaw),y+v,z-u*sin(yaw)+t*cos(yaw),W,D,.13,C,mat,yaw);
  frame(0,0,-.084,w+.22,h+.22,tar,'wood');
  for(const s of [-1,1]){
   frame(s*(w/2+.028),0,-.025,.065,h+.15,brass,'metal');
   frame(0,s*(h/2+.028),-.025,w+.15,.065,brass,'metal');
  }
 }
 const sign=(label,x,y,z,w,h,yaw=0)=>screen(art.sign(label,w,h),x,y,z,w,h,yaw);
 function post(x,z,h,w=.39,base=0){
  box(x,h/2+base,z,w,h,w,oak);
  for(const y of [.21,.62,h-.58,h-.17])box(x,base+y,z,w+.09,.095,w+.09,brz,'metal');
  box(x,base+.28,z,w+.14,.48,w+.14,tar);shadow(x,z,w*1.8,w*1.8);
 }
 // Strip decks use actual seams, alternating joins and caulk shadow.
 function deck(x,z,w,d,h,boards){
  box(x,h-.33,z,w,.49,d,0xb19275,'stone');box(x,h-.095,z,w,.065,d,ebony);
  for(let k=0;k<boards;k++){
   const dz=z-d/2+d/boards*(k+.5);let a=x-w/2,end=x+w/2;
   while(a<end-.01){
    let run=3.32+rand()*3.5;if(end-a-run<1.55)run=end-a;
    box(a+run/2,h-.041,dz,run-.012,.08,d/boards-.009,[0xb16a40,0xab5f3b,0x905137,0xbc7850,0x965230][Math.floor(rand()*5)]);
    a+=run;
   }
  }
 }
 deck(0,0,30,26,0,low?40:64);deck(19,7.5,8,11,0,27);
 for(const p of pathGeometry())mesh(p.positions,p.indices,p.uv,0xbaa181,'stone',1/3,1/3);
 for(const [x,z,w,d] of walls){
  const side=w<d,run=Math.max(w,d),u=side?0:1,v=side?1:0;
  function panel(start,end,y,h,th,co,mat='wood'){
   box(x+u*(start+end)/2,y,z+v*(start+end)/2,side?th:end-start,h,side?end-start:th,co,mat);
  }
  panel(-run/2,run/2,.34,.68,.48,0xa38469,'stone');
  panel(-run/2,run/2,.94,.58,.4,blue);
  panel(-run/2,run/2,1.25,.13,.56,honey);
  panel(-run/2,run/2,5.45,2.64,.39,blue);
  panel(-run/2,run/2,4.13,.22,.56,oak);
  const n=Math.max(1,Math.round(run/4.3)),r=run/n;
  for(let k=0;k<=n;k++){
   const a=-run/2+k*r;post(x+a*u,z+a*v,6.92);
   if(k===n)break;
   const m=a+r*.5,cx=x+m*u,cz=z+m*v;
   const solid=z< -12.9&&abs(cx)<7||x>14&&cz<5||x< -14&&cz< -4||r<1.82;
   if(solid){panel(a,a+r,2.7,2.93,.33,0x73422a);continue}
   for(const s of [-1,1]){
    panel(m+s*r*.379-r*.105,m+s*r*.379+r*.105,2.68,2.85,.31,green);
    for(let b=0;b<9;b++)panel(m+s*r*.379-r*.09,m+s*r*.379+r*.09,1.48+.288*b,.123,.346,blue);
    beam([x+(m+s*r*.33)*u,3.33,z+(m+s*r*.33)*v],[cx+s*r*.128*u,4.16,cz+s*r*.128*v],.18,.2,honey);
   }
   panel(m-.043,m+.043,2.65,2.88,.115,tar);
   panel(a,a+r,3.38,.085,.11,tar);
   panel(a,a+r,1.07,.067,.49,brass,'metal');
   if(!low||k%2===0){
    const px=cx-(side?Math.sign(x)*.27:0),pz=cz-(side?0:Math.sign(z)*.27);
    lamp(px,1.31,pz,.9);
   }
  }
 }
 // Four signed through-doors with splayed braces and matching outdoor lanterns.
 for(const {x,z,yaw:a,w,name} of doors){
  const X=(u,b=0)=>x+cos(a)*u+sin(a)*b,Z=(u,b=0)=>z-sin(a)*u+cos(a)*b;
  box(x,5.54,z,w,2.63,.42,blue,'wood',a);
  box(x,4.31,z,w+.44,.42,.71,oak,'wood',a);
  sign(name,X(0,-.41),4.92,Z(0,-.41),w-.24,.8,a+PI);
  sign('GILDED KRAKEN',X(0,.43),4.98,Z(0,.43),w-.12,.82,a);
  for(const s of [-1,1]){
   const u=s*w*.5;
   post(X(u),Z(u),5.54,.55);
   beam([X(u),3.04,Z(u)],[X(u*.52),4.31,Z(u*.52)],.46,.26,honey);
   for(const side of [-1,1]){
    box(X(u,.38*side),2.22,Z(u,.38*side),.48,.13,.59,brz,'metal',a);
    lamp(X(u,.57*side),2.27,Z(u,.57*side),1.29);
   }
  }
 }
 // Scissor trusses, ridge, weather-slated roof and front gable.
 const peak=12.25,fall=.36,tilt=Math.atan(fall);
 for(const s of [-1,1]){
  box(8.01*s,peak-2.88,0,17.1,.3,28.5,0x36515c,'roof',0,0,-s*tilt);
  box(7.95*s,peak-3.12,0,16.99,.17,28.45,oak,'wood',0,0,-s*tilt);
  for(let i=0;i<8;i++)box(s*(.9+2*i),peak-.49-(.9+2*i)*fall,0,.17,.25,28.4,tar);
  box(15.86*s,6.27,0,.34,.5,28.6,honey);
  for(const z of [-14.2,14.2])beam([0,peak,z],[s*16.21,peak-5.83,z],.42,.49,honey);
 }
 for(const z of [-13,13]){
  mesh([-15,6.68,z,15,6.68,z,0,12.08,z],[0,1,2],[0,0,10,0,5,9],blue,'wood');
  for(let k=-6;k<=6;k++)box(k*2,9.36-abs(k)*.36,z,.22,5.54-abs(k)*.72,.42,oak);
 }
 for(const z of [-13,-7.45,-1.84,3.78,9.4,13]){
  for(const s of [-1,1]){
   beam([0,peak-.43,z],[s*15,6.34,z],.48,.49,honey);
   beam([s*15,5.92,z],[s*8.8,8.42,z],.4,.38,oak);
   beam([s*7.8,6.6,z],[s*2.8,10.72,z],.24,.32,brz);
   box(s*6.86,7.78,z,.22,2.26,.27,oak);
   for(const x of [2.55,6.85,12.13])box(x*s,6.66,z,.23,.52,.56,brz,'metal');
  }
  box(0,6.68,z,30.8,.4,.44,oak);
  box(0,6.476,z,30.6,.034,.46,brz,'metal');
  box(0,9.17,z,.31,5.52,.35,oak);
 }
 sign('THE GILDED KRAKEN',0,7.91,13.44,10,1.75);
 sign('PUMPFUN PIRATES',0,7.96,12.61,9.5,1.3,PI);
 box(0,12.29,0,.68,.47,28.92,brz,'metal');
 function wheel(x,y,z,r){
  ring(x,y,z,r,.13,oak);ring(x,y,z,r-.14,.035,brass);
  for(let i=0;i<8;i++)beam([x,y,z],[x+r*1.32*cos(i*PI/4),y+r*1.32*sin(i*PI/4),z],.11,.11,honey);
  cyl(x,y,z,.31,.31,.26,brass,'metal',12,H);
 }
 wheel(0,10.03,13.38,.88);
 // Music hall
 deck(0,-10.3,13,5.4,.54,16);
 for(const [z,h] of [[-7.4,.36],[-7,.18]]){
  box(0,h/2,z,13,h,.4,honey);
  box(0,h-.034,z+.2,13,.049,.047,brass,'metal');
 }
 for(const s of [-1,1])for(const z of [-7.65,-7.25,-6.84])box(4.98*s,.03+(-6.8-z)*.45,z,1.95,.042,.05,0xffb844,'glow');
 for(let k=-5;k<=5;k++){
  box(k*1.13,.285,-7.584,.61,.09,.07,cream,'glow');shine(k*1.13,.3,-7.5,.72);
 }
 screen(art.stage,0,4.05,-12.05,10.2,4.3);
 function velvet(x,z,w,h,top,n,swag){
  const p=[],uv=[],idx=[];
  for(let k=0;k<=n;k++){
   const f=k/n,X=x+w*(f-.5),dz=.18*cos(TAU*f*6),base=top-h+swag*(.6+.6*cos(f*TAU*3));
   p.push(X,top,z+dz,X,base,z+dz*1.19);uv.push(4*f,0,4*f,2);
   if(k){const a=2*k;idx.push(a-2,a-1,a,a,a-1,a+1);
    beam(p.slice(-9,-6),p.slice(-3),.047,.052,brass,'metal')}
  }
  mesh(p,idx,uv,0xbf1738,'fabric');
 }
 velvet(0,-11.46,13.6,1.37,7.62,64,.55);
 for(const s of [-1,1]){
  velvet(s*6.01,-11.53,1.63,6.58,7.11,36,.09);
  for(const z of [-11.92,-8.45]){
   post(6.36*s,z,6.42,.35,.54);lamp(6.36*s,2.25,z+.38,1.15);
  }
  for(let k=0;k<6;k++)box(5.4*s,1.46+k*.79,-11.19,.06,.45,.04,k%2?0xffda82:0x55eadc,'glow');
 }
 // Compass floor plate and its double luminous band.
 mesh([-5,.012,-6.34,-5,.012,3.66,5,.012,3.66,5,.012,-6.34],[0,1,2,2,3,0],[0,1,0,0,1,0,1,1],0xffffff,'dial');
 for(const [r,t,col] of [[4.76,.022,0xffcb62],[4.83,.018,0x60ffea]])ring(0,.018,-1.34,r,t,col,'glow',H);
 screen(art.bar,14.12,4.36,-.6,5.4,2.1,-H);
 screen(art.dart,-14.45,1.72,-6.4,1.35,1.35,H,true);
 furnishings({...j,sign,lamp});
 for(const [x,z] of tables)shadow(x,z,1.81,1.84);
 shadow(...pool,3.3,2,.92);shadow(11.91,-.5,2.84,8.1,.9);
 for(const {x,z} of seats)shadow(x,z,.68,.68,.79);
 for(const [x,z] of casks)shadow(x,z,1.3,1.3);
 for(const s of [-1,1]){
  shadow(15*s,0,1.88,23,.65);shadow(0,13*s,27,2.1,.73);
 }
 shadow(0,-7.47,9.85,1.19,.84);
 // Open-sided patio
 for(const z of [2.12,12.88]){
  for(const x of [15.5,17.87,20.37,22.88]){
   post(x,z,x===22.88?4.02:1.13,.23);
   if(x!==22.88)lamp(x,1.16,z,.85);
  }
  for(const y of [.37,1.05])box(19,y,z,8,.11,.16,honey);
 }
 for(const z of [5,7.5,10])post(22.88,z,1.16,.24);
 for(const y of [.4,1.06])box(22.88,y,7.5,.18,.125,11,honey);
 for(const [x,z] of pots){
  shadow(x,z,1.06,1.03);cyl(x,.39,z,.43,.28,.73,0x9a4d28);
  ring(x,.72,z,.42,.049,brz,'metal',H);
  for(let i=0;i<(low?13:24);i++){
   const a=i*2.413,r=.4+rand()*.54,w=.12+rand()*.08,h=.38+rand()*.93;
   const p=(f,s,y)=>[x+r*cos(a)*f-s*w*sin(a),.72+y*h,z+r*sin(a)*f+s*w*cos(a)];
   mesh([...p(0,0,0),...p(.44,1,.83),...p(.49,0,1),...p(.44,-1,.83),...p(1,0,.57)],[0,1,2,0,2,3,1,4,2,2,4,3],[0,0,0,.5,.5,.5,1,.5,.5,1],[green,lime,0x519446,0x95ad3d][i%4],'plain');
  }
 }
 function festoon(from,to,n,drop,s=.083){
  const at=f=>from.map((q,i)=>q+f*(to[i]-q)-(i===1?drop*4*f*(1-f):0));
  for(let i=1;i<=n;i++){
   const p=at((i-1)/n),q=at(i/n);
   beam(p,q,.024,.024,iron,'plain');
   if(i===n)continue;
   const [x,y,z]=q,ice=i%5===0;
   box(x,y-.083,z,.055,.165,.055,tar);
   ball(x,y-.21,z,s,s*1.43,s,ice?0xa5fff1:0xffed95,'glow');
   shine(x,y-.21,z,s*13,ice?0x4df5e7:0xff9c27);
  }
 }
 for(const z of [-7.31,-1.81,3.83,9.41]){
  for(const s of [-1,1])festoon([0,6.65,z],[14.91*s,6.1,z],low?11:16,1.32);
 }
 for(const z of [2.12,12.88])festoon([15.12,5.1,z],[22.88,4,z],11,.82);
 festoon([22.88,4,2.12],[22.88,4,12.88],13,.65);
 function lustre(x,y,z,r){
  ring(x,y,z,r,.091,brz,'metal',H);ring(x,y-.14,z,r,.035,brass,'metal',H);
  cyl(x,(6.61+y)*.5,z,.036,.03,6.61-y,iron,'metal',6);
  for(let k=0;k<8;k++){
   const X=x+r*sin(k*PI/4),Z=z+r*cos(k*PI/4);
   if(k%2===0)beam([X,y,Z],[x,y+1.54,z],.038,.037,brz,'metal');
   cyl(X,y+.17,Z,.099,.071,.4,brass,'metal',8);
   ball(X,y+.45,Z,.071,.16,.071,0xffeb98,'glow');shine(X,y+.43,Z,1.5);
  }
 }
 lustre(0,5.9,3.78,1.82);
 for(const s of [-1,1]){lustre(s*9,4.51,-1.84,1.14);lustre(s*9,4.61,9.4,1.14)}
 for(const s of [-1,1])for(let k=0;k<2;k++){
  const x=s*(k?5.02:2.98),z=k?-7.44:-1.83;
  cyl(x,6.28,z,.275,.32,.37,iron,'metal');
  cyl(x,6.065,z,.236,.245,.072,k?0x59fdf2:0xffb84c,'glow');
  shine(x,6,z,2.47,k?0x4affdf:0xff923c);
  const g=new T.CylinderGeometry(.18,1.96,1,20,1,true);g.translate(0,-.5,0);
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.FrontSide,
   uniforms:{tint:{value:new T.Color(k?0x22bfdd:0xff8736)}},
   vertexShader:'varying vec2 v; varying vec3 N,E;void main(){v=uv;N=normalMatrix*normal;vec4 q=modelViewMatrix*vec4(position,1.);E=-q.xyz;gl_Position=projectionMatrix*q;}',
   fragmentShader:'uniform vec3 tint;varying vec2 v;varying vec3 N,E;void main(){float f=abs(dot(normalize(N),normalize(E)));gl_FragColor=vec4(tint,(.08+.22*v.y*v.y)*pow(f,.36));}'});
  const p=new T.Mesh(g,m);p.position.set(x,6.03,z);body.add(p);cones.push({p,s,k});
 }
 const pixels=new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1,1));
 const data=[],cols=[];
 for(const [x,y,z,r,c] of glints){data.push(x,y,z,r);cols.push(...new T.Color(c).toArray())}
 pixels.setAttribute('at',new T.InstancedBufferAttribute(new Float32Array(data),4));
 pixels.setAttribute('tint',new T.InstancedBufferAttribute(new Float32Array(cols),3));pixels.instanceCount=glints.length;
 const glow=new T.Mesh(pixels,new T.ShaderMaterial({
  uniforms:{time:{value:0}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:'attribute vec4 at;attribute vec3 tint;uniform float time;varying vec3 col;varying vec2 a;void main(){vec4 p=modelViewMatrix*vec4(at.xyz,1.);p.xy+=position.xy*at.w;p.z+=.26;a=uv-.5;col=tint*(.94+.06*sin(at.x+time*5.));gl_Position=projectionMatrix*p;}',
  fragmentShader:'varying vec2 a;varying vec3 col;void main(){float d=length(a)*2.;gl_FragColor=vec4(col,1.8*pow(max(0.,1.-d),3.7));}'}));
 glow.frustumCulled=false;glow.renderOrder=3;body.add(glow);
 j.finish();
 cast.add(-3.28,.54,-10,.17,'lute',0);
 cast.add(0,.54,-10,0,'fiddle',1);
 cast.add(3.28,.54,-10,-.19,'drum',2);
 cast.add(12.63,0,0,-H,'bar',4);
 for(const a of seats)if(a.guest)cast.add(a.x,0,a.z,a.yaw,'sit',a.index+2);
 for(const [x,z,a,s] of [[-2.98,-2.95,.91,3],[-1.27,-3.16,-1.36,6],[3.11,.05,-1.05,5],[2.25,1.76,-2.88,8]]){
  cast.add(x,.022,z,a,'dance',s);
 }
 if(!low){
  cast.add(-9.3,0,3.13,-.15,'drink',7);
  cast.add(8.2,0,3.96,1.88,'drink',2);
  cast.add(-11.8,0,-5.92,-1.65,'idle',7);
  cast.add(21.74,0,8.45,-2.21,'drink',0);
 }
 const down=new T.Vector3(0,-1,0),target=new T.Vector3();
 let last=-100;
 return {cast,update(t,b,music,dist){
   body.visible=dist<(low?90:138);company.visible=dist<(low?36:55);
   if(!body.visible)return;
   glow.visible=dist<49;
   for(const {p,s,k} of cones){
    p.visible=dist<36;
    if(p.visible){
     target.set(s*(k?2.71+1.2*cos(t*.7):2.04*cos(t*.58)),k?.55:.015,k?-10.12+.47*sin(t):-1.46+s*2.22*sin(t*.58));
     target.sub(p.position);p.scale.y=target.length();p.quaternion.setFromUnitVectors(down,target.normalize());
    }
   }
   if(dist<50){
    glow.material.uniforms.time.value=t;j.light(t,b);
    art.update(t,b,music.title,music.playing);
    if(company.visible&&(dist<25&&!low||t-last>1/(low?24:30))){cast.update(t,b);last=t}
   }
 }, dispose(){
   cast.dispose();company.removeFromParent();body.removeFromParent();
   body.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});j.dispose();art.dispose();
 }};
}
