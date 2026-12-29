import * as T from 'three';
import {joinery} from './timbers.js';
import {createBoards} from './boards.js';
import {makeCast} from './cast.js';
import {furnishings} from './furniture.js';
import {doors,seats,walls,tables,pots,casks,pool} from './layout.js';
import {syncTavernExterior,tavernDetailVisible} from './exterior.js';
const {PI,cos,sin,abs}=Math,H=PI/2,TAU=2*PI;
const brass=0xf0b854,brz=0x945224,honey=0x975335,oak=0x68371e,tar=0x311820,blue=0x14414e,
 green=0x13594e,cream=0xffe9ae,iron=0x312832;
// Spoked main ship-wheel chandelier from the tavern finish handoff.
// Reuse the existing High timber/metal batches; the side fixtures, glow
// and the complete Low hall stay unchanged.
export function stampMainWheelChandelier({beam,cyl},low){
 if(low)return false;
 const x=0,y=5.9,z=3.78,r=1.82;
 for(let k=0;k<8;k++){
  const a=k*PI/4,pt=l=>[x+l*sin(a),y-.018,z+l*cos(a)];
  beam(pt(.13),pt(r-.03),.073,.086,oak,'wood');
 }
 cyl(x,y-.012,z,.20,.23,.18,oak,'wood',12);
 cyl(x,y-.128,z,.225,.149,.087,brass,'metal',12);
 cyl(x,y-.195,z,.102,.061,.053,brz,'metal',10);
 return true;
}
export function createHall(parent,low,skullUrl,albedos=null){
 const body=new T.Group(),company=new T.Group();body.name='The Gilded Kraken';body.visible=company.visible=false;parent.add(body,company);
 const j=joinery(body,low,albedos),{box,cyl,ring,ball,beam,mesh,shadow,rand}=j;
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
 // Flat decking and flush brass stringers. The patio runs perpendicular
 // to the main hall, with a continuous sill between adjacent surfaces.
 function deck(x,z,w,d,h,patio=false){
  const a=x-w/2,b=x+w/2,c=z-d/2,e=z+d/2,W=w/8.4,D=d/4.2;
  box(x,h-.33,z,w,.49,d,0xd3b898,'stone');box(x,h-.068,z,w,.114,d,oak);
  mesh([a,h,c,a,h,e,b,h,e,b,h,c],[0,1,2,2,3,0],
   patio?[0,0,D/2,0,D/2,2*W,0,2*W]:[0,0,0,D,W,D,W,0],
   patio?0xffead4:h?0xffd9c3:0xfff4e4,'deck');
  for(const s of [-1,1]){
   box(x,h-.016,z+s*(d/2-.164),w,.04,.328,tar);
   box(x+s*(w/2-.164),h-.016,z,.328,.04,d-.656,tar);
   for(const inset of [.085,.26]){
    box(x,h+.005,z+s*(d/2-inset),w-2*inset+.03,.005,.03,brass,'metal');
    box(x+s*(w/2-inset),h+.005,z,.03,.005,d-2*inset-.03,brass,'metal');
   }
  }
 }
 deck(0,0,30,26,0);deck(19,7.5,8,11,0,true);
 for(const [x,z,w,d] of walls){
  const side=w<d,run=Math.max(w,d),u=side?0:1,v=side?1:0;
  function panel(start,end,y,h,th,co,mat='wood'){
   box(x+u*(start+end)/2,y,z+v*(start+end)/2,side?th:end-start,h,side?end-start:th,co,mat);
  }
  panel(-run/2,run/2,.34,.68,.48,0xcfb596,'stone');
  panel(-run/2,run/2,.94,.58,.4,blue);
  panel(-run/2,run/2,1.25,.13,.56,honey);
  panel(-run/2,run/2,5.45,2.64,.39,blue);
  panel(-run/2,run/2,4.29,.058,.51,brass,'metal');
  panel(-run/2,run/2,5.98,.19,.56,oak);
  panel(-run/2,run/2,5.83,.044,.48,brass,'metal');
  panel(-run/2,run/2,4.13,.22,.56,oak);
  const n=Math.max(1,Math.round(run/4.3)),r=run/n;
  for(let k=0;k<=n;k++){
   const a=-run/2+k*r;post(x+a*u,z+a*v,6.92);
   if(k===n)break;
   const m=a+r*.5,cx=x+m*u,cz=z+m*v;
   const solid=z< -12.9&&abs(cx)<7||x>14&&cz<5||x< -14&&cz< -4||r<1.82;
   // Amber transom lights. Bulkhead relief stays on the outside of the
   // gaming walls so nothing cuts through the menu or dart board.
   const out=(t,y,b)=>[cx+u*t+v*Math.sign(x)*b,y,cz+v*t+u*Math.sign(z)*b];
   if(r>=2.1){
    const q=r*.34;
    panel(m-q,m+q,5.06,.94,.403,tar);
    panel(m-q+.094,m+q-.094,5.06,.76,.419,0xffbd62,'glow');
    for(const s of [-1,1])panel(m+s*q*.55-.035,m+s*q*.55+.035,5.06,.84,.439,tar);
    panel(m-q,m+q,5.13,.055,.444,oak);
    for(const s of [-1,1]){
     const [X,Y,Z]=out(0,5.06,s*.24);
     box(X,Y,Z,.56,.56,.04,blue,'wood',side?H:0,0,PI/4);
     box(X,Y,Z,.29,.29,.058,brass,'metal',side?H:0,0,PI/4);
    }
   }
   if(solid){
    panel(a,a+r,2.7,2.93,.33,0x724128);
    if(r>=2.1){
     const [X,Y,Z]=out(0,2.68,.19);
     box(X,Y,Z,r-.67,2.41,.095,0x173e42,'wood',side?H:0);
     for(const s of [-1,1]){
      beam(out(-r*.39,2.68+s*1.11,.26),out(r*.39,2.68+s*1.11,.26),.065,.065,brz,'metal');
      beam(out(s*r*.36,1.58,.28),out(-s*r*.36,3.78,.28),.1,.18,honey);
     }
     const [px,py,pz]=out(0,2.68,.39);
     ring(px,py,pz,.53,.063,brass,'metal',0,side?H:0);
     box(px,py,pz,.49,.49,.07,brass,'metal',side?H:0,0,PI/4);
    }
    continue;
   }
   for(const s of [-1,1]){
    panel(m+s*r*.379-r*.105,m+s*r*.379+r*.105,2.68,2.85,.31,green);
    for(let b=0;b<9;b++)panel(m+s*r*.379-r*.09,m+s*r*.379+r*.09,1.48+.288*b,.123,.346,blue);
    beam([x+(m+s*r*.33)*u,3.33,z+(m+s*r*.33)*v],[cx+s*r*.128*u,4.16,cz+s*r*.128*v],.18,.2,honey);
   }

   if(!low){
    // Louver shadows, projecting sills, hanging herbs and scarlet nasturtiums.
    // Planting stays within the masonry line below the open sash.
    panel(m-r*.303,m+r*.303,1.237,.107,.711,oak);
    for(const sideSign of [-1,1]){
     for(const v of [-.457,-.289])panel(m+sideSign*r*v-.033,m+sideSign*r*v+.033,2.682,2.76,.373,0x154642);
     for(const y of [1.695,3.463]){
      panel(m+sideSign*r*.365-r*.061,m+sideSign*r*.365+r*.061,y,.074,.392,iron,'metal');
      if(!low)ball(...out(sideSign*r*.414,y,.211),.041,.041,.041,brz,'metal');
     }
    }
    if(r>2.6&&(!low||k%2===0)){
     const half=r*.28;
     const board=(v,y,h,d,c,mat='wood')=>box(...out(0,y,v),half*2,h,d,c,mat,side?H:0);
     board(.347,.981,.414,.33,0x543523);
     board(.354,1.139,.082,.39,0x346058);
     board(.357,.824,.052,.36,brz,'metal');
     for(const u of [-.77,.77])box(...out(u*half,.995,.524),.102,.358,.035,iron,'metal',side?H:0);
     const n=low?7:13;
     for(let j=0;j<n;j++){
      const q=(j+.45)/n,off=half*(2*q-1),a=j*2.405+cx*3.1+cz*.46;
      const length=.12+.31*(.5+.5*sin(a*3.3));
      const leaf=(t,y,d)=>out(off+t,y,d);
      const A=leaf(-.072,1.16,.395),D=leaf(.06,1.15,.435),
        B=leaf(.09*cos(a)-.069,1.26,.56),C=leaf(.067+.069*cos(a),1.26,.56),
        E=leaf(.217*sin(a),1.27-length,.61+.14*cos(a));
      mesh([...A,...B,...C,...D,...E],[0,1,2,0,2,3,1,4,2],[0,0,0,.5,1,.5,1,0,.5,1],
        [0x497535,0x86a445,0x2f6139,0x5c9237][j%4],'plain');
      if((j+k)%3===0){
       const color=[0xd93322,0xff8234,0xffdea1][Math.floor(j/3)%3];
       const p=leaf(.075*sin(a),1.239+.106*cos(a),.58);
       if(!low)for(const m of [-1,1])ball(p[0]+u*m*.06,p[1]+.035,p[2]+v*m*.06,.056,.047,.056,color);
       ball(...p,.073,.068,.071,color);
      }
     }
    }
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
 // Each entrance has a double-sided elliptical arch. Build both faces and
 // its reveal in one strip to keep the quarter curves light on phones.
 for(const {x,z,yaw:a,w,name} of doors){
  const X=(u,b=0)=>x+cos(a)*u+sin(a)*b,Z=(u,b=0)=>z-sin(a)*u+cos(a)*b;
  const pt=(u,y,b=0)=>[X(u,b),y,Z(u,b)];
  function curve(inner,outer,depth,color,mat){
   const p=[],uv=[],ix=[],n=low?14:24;
   for(let i=0;i<=n;i++){
    const angle=i*PI/n;
    for(const [r,d] of [[inner,-1],[outer,-1],[outer,1],[inner,1]]){
     p.push(...pt((w*.5-.27+r)*cos(angle),2.9+(1.13+r)*sin(angle),d*depth));
     uv.push(2*i/n,(r-inner)*2+.09*d);
    }
    if(i)for(let j=0;j<4;j++){
     const l=(i-1)*4+j,k=(i-1)*4+(j+1)%4;
     ix.push(l,k,k+4,l,k+4,l+4);
    }
   }
   mesh(p,ix,uv,color,mat);
  }
  curve(0,.23,.279,honey,'wood');
  curve(.07,.125,.304,brass,'metal');
  box(x,5.54,z,w,2.63,.42,blue,'wood',a);
  box(x,4.31,z,w+.44,.42,.71,oak,'wood',a);
  box(x,5.58,z,w+.54,.15,.79,honey,'wood',a);
  box(x,5.46,z,w+.4,.061,.73,brass,'metal',a);
  box(...pt(0,.006,-.18),w-.43,.016,.5,0x376865,'wood',a);
  for(const b of [-.39,.03])box(...pt(0,.011,b),w-.45,.016,.049,brass,'metal',a);
  for(let k=-2;k<=2;k++)box(...pt(k*.65,.014,-.18),.16,.012,.16,brass,'metal',a+PI/4);
  // Projecting slate pentices shelter the signs. The roof braces join
  // the existing jambs well above the walking and camera clearances.
  box(...pt(0,5.66,.95),w+1.59,.18,1.98,0x36515c,'roof',a,.22);
  box(...pt(0,5.43,1.89),w+1.62,.21,.16,oak,'wood',a);
  box(...pt(0,5.33,1.95),w+1.64,.046,.08,brass,'metal',a);
  box(x,4.06,z,.34,.44,.65,brass,'metal',a);
  sign(name,X(0,-.41),4.92,Z(0,-.41),w-.24,.8,a+PI);
  sign(z===13?'RUM & MUSIC':'GILDED KRAKEN',X(0,.43),4.98,Z(0,.43),w-.12,.82,a);
  for(const s of [-1,1]){
   const u=s*w*.5;
   post(X(u),Z(u),5.54,.55);

   if(!low){
    // Pilaster returns, bronze straps and paired swept knee braces.
    for(const y of [.821,1.012,3.21,3.62]){
      box(...pt(u,y,.04),.667,.074,.692,brz,'metal',a);
      if(!low)for(const m of [-.224,.224])ball(...pt(u+m,y,.403),.041,.041,.041,brass,'metal');
    }
    for(let j=0;j<4;j++)box(...pt(u,3.68+j*.129,.092+j*.042),.594+.085*j,.128,.678+.167*j,
       j===1?brass:oak,j===1?'metal':'wood',a);
    for(let j=0;j<4;j++){
     const p=j*PI/8,q=p+PI/8;
     const brace=t=>pt(u,3.742+1.62*sin(t),1.825-1.52*cos(t));
     beam(brace(p),brace(q),.157,.14,oak);
    }
    for(const h of [1.19,1.78,2.04])box(...pt(u,h,.306),.27,.067,.036,h===1.78?brass:brz,'metal',a);
    box(...pt(u,1.461,.307),.324,.321,.04,blue,'wood',a,0,PI/4);
    box(...pt(u,1.461,.343),.183,.183,.045,brass,'metal',a,0,PI/4);
   }
   beam(pt(u,3.74,.25),pt(u,5.42,1.8),.2,.21,honey);
   box(...pt(u,5.48,1),.23,.2,1.92,honey,'wood',a,.22);
   box(...pt(u,3.34),.73,.16,.71,brass,'metal',a);
   box(...pt(u,.44),.72,.71,.72,0xd9bea3,'stone',a);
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

  if(!low){
   for(let j=-13;j<=13;j++){
    box(15.541*s,6.347,j*1.04,.93,.255,.222,oak,'wood',0,0,-s*.274);
    if(!low)box(15.764*s,6.139,j*1.04,.197,.122,.264,brz,'metal');
   }
  }
  box(15.86*s,6.27,0,.34,.5,28.6,honey);
  box(16.03*s,6.18,0,.08,.077,28.58,brass,'metal');
  for(const z of [-14.2,14.2]){
   beam([0,peak,z],[s*16.21,peak-5.83,z],.42,.49,honey);
   beam([0,peak-.12,z*1.016],[s*16.21,peak-5.95,z*1.016],.082,.077,brass,'metal');
  }
 }
 // Paired cross gables above the plaza and patio doors. Their back
 // edges die into the pitch of the original weather roof.
 for(const side of [-1,1]){
  const z=side===1?8.5:0,x=side*16.44;
  const gable=(y,u,b=0)=>[x+side*b,y,z+u];
  mesh([...gable(6.25,-3.64),...gable(6.25,3.64),...gable(8.86,0)],
   [0,1,2],[0,0,2.4,0,1.2,4.9],0x165158,'wood');
  for(const s of [-1,1]){
   // Cut each valley to the main roof line, keeping slate out of the hall.
   mesh([...gable(8.94,0,-7),...gable(8.94,0,.35),
         ...gable(6.21,s*3.8,.35),...gable(6.21,s*3.8,-.42)],
    [0,1,2,2,3,0],[0,0,2.45,0,2.45,1.56,2.19,1.56],0x36515c,'roof');
   beam(gable(6.17,s*3.81,.31),gable(8.9,0,.31),.29,.32,oak);
   beam(gable(6.08,s*3.81,.5),gable(8.81,0,.5),.067,.075,brass,'metal');
   beam(gable(6.31,s*2.9),gable(6.31,0),.36,.28,honey);
   beam(gable(6.38,s*1.78,.03),gable(7.42,s*1.03,.03),.19,.17,honey);
  }
  const center=gable(7.27,0,.108);
  cyl(...center,.68,.68,.123,0xffbf6c,'glow',20,0,H);
  ring(...center,.72,.096,brass,'metal',0,H);
  for(let i=0;i<4;i++){
   const u=.69*cos(i*PI/4),v=.69*sin(i*PI/4);
   beam(gable(7.27-v,-u,.2),gable(7.27+v,u,.2),.052,.065,tar);
  }
  shine(...gable(7.27,0,.27),2.31);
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
 // The ship's wheel is the nimbus of a hand-carved Kraken figurehead.
 // Each arm follows a variable-radius curve in the plane of the gable.
 wheel(0,10.03,13.38,.88);
 function scroll(side,spine,depth){
  const p=[],uv=[],ix=[],curve=new T.CatmullRomCurve3(spine.map(v=>new T.Vector3(...v)));
  const n=(spine.length-1)*(low?3:5),m=low?4:6;
  for(let i=0;i<=n;i++){
   const {x,y,z:r}=curve.getPoint(i/n),d=curve.getTangent(i/n),inv=1/Math.hypot(d.x,d.y);
   for(let j=0;j<=m;j++){
    const angle=PI*j/m,dr=r*cos(angle)*inv;
    p.push(side*(x-d.y*dr),y+d.x*dr,depth+r*sin(angle));
    uv.push(i/n*2,j/m);
    if(i&&j){const b=i*(m+1)+j,a=b-m-1;ix.push(a-1,a,b,b,b-1,a-1)}
   }
   if(i%3===0&&r>.085){
    cyl(side*(x-d.y*r*inv*.6),y+d.x*r*inv*.6,depth+r*.79,r*.27,r*.26,.038,cream,'plain',6,H);
   }
  }
  mesh(p,ix,uv,0xd6963e,'metal');
 }
 ball(0,9.97,13.67,.61,.81,.34,brass,'metal');
 for(const s of [-1,1]){
  ball(.326*s,9.66,13.953,.219,.186,.101,tar);
  ball(.32*s,9.66,14.02,.123,.112,.064,0x69ffec,'glow');

  if(!low){
   ball(.292*s,9.65,14.083,.032,.068,.014,tar);
   beam([.2*s,9.955,14.009],[.531*s,9.812,13.914],.064,.083,brz,'metal');
   scroll(s,[[.02,9.322,.143],[.66,8.92,.116],[1.436,8.941,.103],[1.72,9.035,.07],[1.594,9.176,.015]],13.762);
  }
  scroll(s,[[.04,9.34,.19],[.84,9.08,.184],[1.67,9.4,.145],[2.11,9.93,.116],[1.9,10.21,.092],[1.58,10.1,.05],[1.7,9.95,.01]],13.68);
  scroll(s,[[.28,9.39,.23],[1.26,9.74,.175],[2.9,9.14,.17],[4.42,9.37,.126],[5.77,8.77,.118],[5.5,8.32,.052],[5.39,8.67,.02]],13.51);
  scroll(s,[[5,7.2,.2],[6.48,7.02,.194],[7.23,7.82,.16],[6.55,8.47,.132],[6.02,7.92,.078],[6.37,7.73,.048],[6.48,7.99,.011]],13.44);
 }
 // Octagonal lantern above the ridge, with a flared oxidised copper cap.
 cyl(0,12.27,1,1.32,1.48,.9,oak,'wood',8);
 cyl(0,12.72,1,1.57,1.43,.17,brass,'metal',8);
 cyl(0,13.41,1,1.19,1.19,1.23,0xffbd66,'glow',8);
 for(let i=0;i<8;i++){
  const a=i*PI/4;
  box(1.19*cos(a),13.41,1+1.19*sin(a),.18,1.32,.18,tar,'wood',a);
 }
 for(const h of [13.12,13.78])cyl(0,h,1,1.23,1.23,.056,oak,'wood',8);
 cyl(0,14.08,1,1.68,1.55,.16,brass,'metal',8);
 cyl(0,14.37,1,1,1.72,.49,0x38716d,'roof',8);
 cyl(0,15.06,1,.12,1,.89,0x38716d,'roof',8);
 ball(0,15.57,1,.18,.22,.18,brass,'metal');
 // Music hall
 deck(0,-10.3,13,5.4,.54);
 for(const [z,h] of [[-7.4,.36],[-7,.18]]){
  box(0,h/2,z,13,h,.4,honey);
  box(0,h-.034,z+.2,13,.049,.047,brass,'metal');
 }
 for(const s of [-1,1])for(const z of [-7.65,-7.25,-6.84])box(4.98*s,.03+(-6.8-z)*.45,z,1.95,.042,.05,0xffb844,'glow');
 for(let k=-5;k<=5;k++){
  box(k*1.13,.285,-7.584,.61,.09,.07,cream,'glow');shine(k*1.13,.3,-7.5,.72);
 }
 screen(art.stage,0,4.05,-12.05,10.2,4.3);
 // Tailored curtains, gathered at the waist. The stage display is framed
 // above its top edge and remains clear at the sides.
 function curtain(s){
  const p=[],uv=[],ix=[],n=low?22:40;
  const rows=[[.55,6.02,1.62],[1,5.96,1.54],[2.63,6.36,.69],[3,6.27,.87],[5.7,6.02,1.58],[7.46,6.01,1.63]];
  for(let j=0;j<rows.length;j++){
   const [y,x,w]=rows[j];
   for(let i=0;i<=n;i++){
    const f=i/n,a=(n+1)*j+i;
    p.push(s*(x+(f-.5)*w),y,-11.39+.112*w*cos(f*TAU*5+.17*j));
    uv.push(.94*f,y*.36);
    if(i&&j)ix.push(a-n-2,a-n-1,a,a,a-1,a-n-2);
   }
  }
  mesh(p,ix,uv,0xa5182f,'fabric');
  box(s*6.36,2.66,-11.39,.81,.173,.37,brass,'metal');
  beam([s*6.27,2.61,-11.17],[s*6.08,2.04,-11.07],.06,.06,brass,'metal');
  cyl(s*6.08,1.94,-11.07,.071,.142,.32,brass,'metal',8);
 }
 function valance(x,y,z,w,h,tint){
  const p=[],uv=[],ix=[],n=low?18:30;
  for(let k=0;k<=n;k++){
   const f=k/n,X=x+w*(f-.5),dz=.113*cos(TAU*f*6),base=y-h*(.27+.73*4*f*(1-f));
   p.push(X,y,z+dz,X,base,z+dz*1.19);
   uv.push(f*2,0,f*2,.6);
   if(k){const a=2*k;ix.push(a-2,a-1,a,a,a-1,a+1);
    beam(p.slice(-9,-6),p.slice(-3),.059,.059,brass,'metal')}
  }
  mesh(p,ix,uv,tint,'fabric');
 }
 box(0,7.49,-11.49,13.8,.27,.37,oak);
 box(0,7.59,-11.37,13.92,.065,.44,brass,'metal');
 for(const i of [-1,0,1]){
  valance(i*4.36,7.43,-11.18,4.66,1.1,0xb31831);
  valance(i*4.36,7.45,-10.87,4.66,.67,0x07645e);
 }
 for(const s of [-1,1]){
  curtain(s);
  for(const z of [-11.92,-8.45]){
   post(6.36*s,z,6.42,.35,.54);lamp(6.36*s,2.25,z+.38,1.15);
  }
  box(s*5.21,3.76,-11.63,.14,5.91,.2,brz,'metal');
  for(let k=0;k<10;k++){
   const y=1.1+k*.553;
   ball(5.21*s,y,-11.47,.075,.078,.083,k%3?0xffdf89:0x68f3e1,'glow');
   if(k%2===0)shine(s*5.21,y,-11.39,.64);
  }
 }
 // Compass floor plate and its double luminous band.
 mesh([-5,.012,-6.34,-5,.012,3.66,5,.012,3.66,5,.012,-6.34],[0,1,2,2,3,0],[0,1,0,0,1,0,1,1],0xffffff,'dial');
 for(const [r,t,col] of [[4.76,.022,0xffcb62],[4.83,.018,0x60ffea]])ring(0,.018,-1.34,r,t,col,'glow',H);
 screen(art.bar,14.12,4.36,-.6,5.4,2.1,-H);
 screen(art.dart,-14.45,1.72,-6.4,1.35,1.35,H,true);
 furnishings({...j,sign,lamp});
 // Raised service boards for the barkeep, entirely within the existing bar.
 if(!low){
  box(12.65,.101,0,1.09,.204,2.28,tar);
  for(let i=-3;i<=3;i++)box(12.65,.199,.312*i,1.05,.017,.297,oak);
 }
 if(!low){
  // Wall-mounted cue stand, outside the lane used for the dart throw.
  for(const y of [.67,2.014]){
    box(-14.576,y,-8.85,.24,.109,1.55,tar);
    box(-14.447,y+.025,-8.85,.031,.048,1.56,brass,'metal');
  }
  for(let n=-2;n<=2;n++){
    const z=-8.85+n*.257;
    cyl(-14.474,1.14,z,.038,.052,.854,n%2?blue:oak,'wood',8);
    cyl(-14.474,1.962,z,.018,.038,.842,0xe8c186,'wood',8);
    for(const y of [.821,.913,1.54])cyl(-14.474,y,z,.051,.051,.039,brass,'metal',8);
    cyl(-14.474,2.384,z,.021,.021,.032,0x1da89e,'plain',8);
  }
  // Half-hull from the shipyard. The rig, curved sails and cutwater sit
  // within the same projection as the dart cabinet, out of walking space.
  const wp=(z,y,d=0)=>[-14.59+d,2.16+y,-11.57+z];
  box(...wp(0,0,-.107),.121,2.84,3.235,tar);
  box(...wp(0,0,-.033),.055,2.632,3.06,0x123e46);
  for(const a of [-1,1]){
    box(...wp(1.57*a,0),.046,2.82,.044,brass,'metal');
    box(...wp(0,1.367*a),.046,.044,3.14,brass,'metal');
    for(const u of [-1,1])box(...wp(1.41*a,1.196*u),.067,.134,.134,brass,'metal',0,PI/4);
  }
  const strake=(u,f)=>wp(u*(1.042+.268*f),-.922+.44*f+u*u*(.15+.061*f),.074+.109*sin(f*2.4)*(1.-u*u));
  for(let n=0;n<12;n++){
    const u=n/6-1,v=u+1/6;
    for(let i=0;i<5;i++){
      const a=i/5,b=a+.2;
      mesh([...strake(u,a),...strake(v,a),...strake(v,b),...strake(u,b)],[0,1,2,0,2,3],[0,0,1,0,1,1,0,1],[tar,honey,oak,0x9a3d23,brass][i],i===4?'metal':'wood');
    }
    if(n>0&&n<11)box(...wp(u*.998,-.636+.117*u*u,.197-.118*u*u),.035,.072,.079,tar);
  }
  for(const [u,y,w] of [[-.686,.604,.519],[.003,1.099,.681],[.721,.825,.542]]){
    beam(wp(u,-.493,.08),wp(u,y,.08),.042,.042,brz);
    beam(wp(u,y-.04,.044),wp(u+(u<0?-.53:.54),-.379,.051),.018,.018,brass,'metal');
    for(let j=0;j<2;j++){
      const top=y-.171-j*(y+.108)*.48,bottom=top-(y+.096)*.41,h=w*(j?.5:.369);
      beam(wp(u-h-.043,top,.102),wp(u+h+.043,top,.102),.032,.032,honey);
      const V=(f,t)=>wp(u+(2*f-1)*h*(1+.09*t),top+(bottom-top)*t-.087*t*sin(f*PI),.111+.102*sin(t*PI));
      for(let n=0;n<4;n++)for(let m=0;m<3;m++){
        const a=n/4,b=a+.25,c=m/3,d=c+1/3;
        mesh([...V(a,c),...V(b,c),...V(b,d),...V(a,d)],[0,1,2,0,2,3],[a,c,b,c,b,d,a,d],n%2?cream:0xe7c08b,'fabric');
      }
    }
    mesh([...wp(u,y,.084),...wp(u+.36,y-.048,.087),...wp(u,y-.121,.094)],[0,1,2],[0,0,1,.5,0,1],0xc83b27,'fabric');
  }
  beam(wp(1.043,-.41,.092),wp(1.482,-.099,.083),.034,.034,honey);
 }
 for(const [x,z] of tables)shadow(x,z,1.81,1.84);
 shadow(...pool,3.3,2,.92);shadow(11.91,-.5,2.84,8.1,.9);
 for(const {x,z} of seats)shadow(x,z,.68,.68,.79);
 for(const [x,z] of casks)shadow(x,z,1.3,1.3);
 for(const s of [-1,1]){
  shadow(15*s,0,1.88,23,.65);shadow(0,13*s,27,2.1,.73);
 }
 shadow(0,-7.47,9.85,1.19,.84);
 // Rig two high-cut staysails between the existing four corners. The
 // central sky opening and all three walkable edges remain unobstructed.
 function staysail(z,direction){
  const n=low?6:10;
  const point=(u,v)=>{
   const f=1-u;
   return [15.46+7.42*u,5.69-1.35*u+.18*f*v-.34*sin(PI*u)-.18*f*sin(PI*v),
           z+direction*(f*(4.87*v+.21)+.55*sin(PI*u)*(1-2*v))];
  };
  for(let k=0;k<8;k++){
   const p=[],uv=[],ix=[];
   for(let i=0;i<=n;i++){
    const u=i/n,a=i*2,v=k/8;
    p.push(...point(u,v),...point(u,v+.125));uv.push(u*3,v*2,u*3,v*2+.25);
    if(i){
     ix.push(a-2,a-1,a);
     if(i<n)ix.push(a,a-1,a+1);
     if(k===0)beam(p.slice(-12,-9),p.slice(-6,-3),.056,.056,brass,'metal');
     if(k===7)beam(p.slice(-9,-6),p.slice(-3),.056,.056,brass,'metal');
    }
   }
   mesh(p,ix,uv,k%2===0?0x0f716a:0xffe6b9,'fabric');
  }
  cyl(22.88,4.18,z,.115,.148,.5,brz,'metal',8);
  ball(22.88,4.49,z,.154,.16,.154,brass,'metal');
  beam([15.46,5.69,z],[15.46,5.87,z+direction*5.12],.12,.12,oak);
 }
 for(const z of [2.12,12.88]){
  staysail(z,z<7?1:-1);
  for(const x of [15.5,17.87,20.37,22.88]){
   post(x,z,x===22.88?4.02:1.13,.23);
   if(x!==22.88)lamp(x,1.16,z,.85);
  }
 }
 // Areca palms. Both leaf halves turn down from the central rib. Staggered
 // leaflet tips catch the light without alpha-tested cards in the doorway.
 for(const [x,z] of pots){
  shadow(x,z,1.06,1.03);cyl(x,.39,z,.43,.28,.73,0x9a4d28);
  cyl(x,.51,z,.406,.372,.17,blue,'wood');
  for(const y of [.43,.59,.72])cyl(x,y,z,.307+y*.2,.304+y*.2,y===.72?.08:.031,brass,'metal');
  cyl(x,.761,z,.39,.394,.009,0x2e1814,'plain');
  const a0=TAU*rand(),n=low?6:9;
  for(let i=0;i<(low?10:14);i++){
   const age=i/(low?10:14),a=a0+i*2.4,r=.34+age*.56+rand()*.14,h=1.27-age*.56+rand()*.2;
   const size=.12+.08*rand(),p=[],ix=[],uv=[];
   function leaf(t,s){
    const u=r*t,b=size*sin(t*PI)*s;
    return [x+u*cos(a)-b*sin(a),.76+h*t*(1.97-t*(1+age*.91))-.46*abs(b),z+u*sin(a)+b*cos(a)];
   }
   for(let j=0;j<n;j++){
    const f=j/n,g=(j+1)/n;
    for(const s of [-1,1]){
     const b=p.length/3;
     p.push(...leaf(f,0),...leaf(g,0),...leaf(f+.084,s*.79),...leaf(Math.min(.99,g+.062),s));
     uv.push(f,.5,g,.5,f,.5+.5*s,g,.5+.5*s);
     ix.push(b,b+1,b+2,b+2,b+1,b+3);
    }
   }
   mesh(p,ix,uv,[0x639440,0x277753,0x397335,0x81ab4a,0x135837][i%5],'plain');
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
  if(!low&&x!==0){
   // Spoked wheels, a turned hub and dark drip pans.
   cyl(x,y,z,.172,.224,.294,oak,'wood',10);
   cyl(x,y-.155,z,.242,.149,.109,brass,'metal',10);
   ball(x,y-.252,z,.108,.151,.108,brz,'metal');
   for(let i=0;i<8;i++){
    const pt=l=>[x+l*sin(i*PI/4),y,z+l*cos(i*PI/4)];
    beam(pt(.119),pt(r+.087),.069,.064,oak);
    const [X,,Z]=pt(r);
    cyl(X,y+.128,Z,.142,.108,.076,iron,'metal',8);
    cyl(X,y+.178,Z,.132,.153,.036,brass,'metal',8);
    if(!low)ball(X,y-.125,Z,.073,.104,.073,brass,'metal');
   }
  }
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
 // Append after all existing stamps so existing texture seed/UVs stay exact.
 stampMainWheelChandelier({beam,cyl},low);
 j.finish();
 cast.add(-3.28,.54,-10,.17,'lute',0);
 cast.add(0,.54,-10,0,'fiddle',1);
 cast.add(3.28,.54,-10,-.19,'drum',2);
 cast.add(12.63,low?0:.205,0,-H,'bar',4);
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
 function visible(available,dist){
   body.visible=tavernDetailVisible(available,dist,low);company.visible=body.visible&&dist<(low?36:55);
   syncTavernExterior(parent,body.visible);
 }
 return {cast,hide(){visible(false,Infinity)},update(t,b,music,dist,x,z,available=true){
   visible(available,dist);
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
    if(company.visible&&(dist<25&&!low||t-last>1/(low?24:30))){cast.update(t,b,x,z);last=t}
   }
 }, dispose(){
   syncTavernExterior(parent,false);cast.dispose();company.removeFromParent();body.removeFromParent();
   body.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});j.dispose();art.dispose();
 }};
}
