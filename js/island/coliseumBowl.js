// A common datum for the drawn perimeter and the path of the player.
// The combat line uses the duel superellipse, not a normal offset of the wall.
import { M } from './kit.js';
import * as T from 'three';
import { t2w,t2wYaw } from './coast.js';
const pi=Math.PI, TAU=2*pi;
const ash=0xd2c1a9, cream=0xe5d2af, shade=0x877561, iron=0x353531, brass=0xd9a757;
const COPPER=0x42756a;
const unit=(v,p)=>Math.sign(v)*Math.pow(Math.abs(v),p);
export function buildBowl(o,site){
  const {FOOT,ELL,contourAt,CONTOUR_LEN:L,GATE_CUTS,COLISEUM_RING:q,MAIN_GATE,baySegRange,subtractArc}=site;
  const {k,W,box,cyl,flag,addBox,low}=o, y0=FOOT.y;
  const emit=(g,c,l,m)=>W(k,g,c,l,m,false);
  const [cx,cz]=t2w(q.lx,q.lz), floor=h=>M(cx,y0+h,cz,t2wYaw(0));
  // Stone promenade, scuffed arena, brass chalk edging and a flush mosaic.
  const outline=(a,b,p,t)=>[a*unit(Math.cos(t),2/p),b*unit(Math.sin(t),2/p)];
  const ring=(a,b,p,band,h,col,mat,split=1,step=192)=>{
    const vv=[],pos=(t,d)=>{const [x,z]=outline(a+d,b+d,p,t);return [x,0,z];};
    for(let i=0;i<step;i++){
      const t=i*TAU/step,u=(i+split)*TAU/step;
      const A=pos(t,0),B=pos(u,0),C=pos(u,band),D=pos(t,band);
      vv.push(...A,...B,...C,...A,...C,...D);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vv,3));g.computeVertexNormals();
    emit(g,col,mat,floor(h));
  };
  function slab(a,b,p,h,c,l){
    const geom=new T.CircleGeometry(1,192).rotateX(-pi/2),v=geom.attributes.position;
    for(let i=1;i<v.count;i++){
      const [x,z]=outline(a,b,p,-(i-1)*TAU/192);
      v.setXYZ(i,x,0,z);
    }
    emit(geom,c,l,floor(h));
  }
  slab(ELL.rx,ELL.rz,ELL.p,.05,0xb6a996,10);
  const a=ELL.rx-7.9,b=ELL.rz-7.9;
  slab(a,b,ELL.p,.073,0xe0bc90,8);
  ring(a,b,2.7,.49,.077,0x655a52,10);
  ring(a+.49,b+.49,2.7,.36,.079,0xd7c4a5,3);
  ring(a+.04,b+.04,2.7,.065,.084,brass,0);
  ring(a+.43,b+.43,2.7,.058,.086,brass,0);
  ring(q.rx,q.rz,2,.25,.082,0x9d6341,8);
  ring(q.rx+.36,q.rz+.36,2,.108,.085,0xffeec9,3);
  ring(q.rx-.13,q.rz-.13,2,.052,.085,0xffeec9,3);
  ring(q.rx+.56,q.rz+.56,2,.24,.087,0xf6d4a0,3,.13,80);
  // Raked boundaries and staggered border stones follow the duel ellipse.
  ring(a+.13,b+.13,2.7,.22,.095,0xbba276,3,.86,144);
  ring(q.rx+.881,q.rz+.881,2,.046,.092,0xb48252,8);
  for(let j=0;j<24;j++){
    const t=TAU*j/24,x=(q.rx+.576)*Math.cos(t),z=(q.rz+.576)*Math.sin(t);
    const facing=Math.atan2(q.rz*Math.cos(t),q.rx*Math.sin(t));
    const length=j%6===0?1.816:j%3===0?1.179:.764;
    for(const sign of [-1,1]){
      const g=new T.BufferGeometry();
      const pts=[0,0,0,sign*.29,0,.4,0,0,length];
      g.setAttribute('position',new T.Float32BufferAttribute(pts,3));g.computeVertexNormals();
      emit(g,sign===-1?0x9d5831:0xeacda2,8,floor(.093).multiply(M(x,0,z,facing)));
    }
  }
  // Eight sight lines terminate in cut stone diamonds, clear of all spawn logic.
  for(let i=0;i<8;i++){
    const t=i*pi/4, r=i%2?1.27:2.58;
    const g=new T.BufferGeometry();
    const v=[[-.43,7.76],[0,7.76+r],[0,7.75],[0,7.75],[0,7.76+r],[.43,7.76]];
    g.setAttribute('position',new T.Float32BufferAttribute(v.flatMap(([x,z])=>[x,.002,z]),3));g.computeVertexNormals();
    emit(g,0x7d5235,3,floor(.083).multiply(new T.Matrix4().makeRotationY(t)));
  }
  ring(7.67,7.67,2,.31,.09,0x655342,3);
  ring(7.72,7.72,2,.13,.094,brass,0);
  ring(8.2,8.2,2,.045,.095,cream,3);
  ring(8.34,8.34,2,.18,.096,0x72583a,3,.52,96);
  flag(M(cx,y0+.105,cz,t2wYaw(0),-pi/2),15.5,15.5,'seal');

  // Arch stones are closed at both ends, with a continuous soffit and spandrel.
  // The narrow relief band has separate inner and outer faces on each voussoir.
  function arc(base,r,depth,top,n){
    const geom=(a,b,inner,outer,d,high)=>{
      const g=box(1,1,d), p=g.attributes.position;
      // Box faces +Z and -Z form a continuous wall. Remove hidden faces
      // between wedges, under the spring and inside the capstones.
      const idx=g.index.array;
      g.setIndex([...(high?[]:Array.from(idx.slice(18,24))),...idx.slice(24)]);
      for(let j=0;j<p.count;j++){
        const t=p.getX(j)>0?a:b,u=p.getY(j)>0,rad=u?outer:inner;
        p.setXY(j,Math.cos(t)*rad,u&&high?high:Math.sin(t)*rad);
      }
      g.computeVertexNormals();return g;
    };
    for(let j=0;j<n;j++){
      const a=pi*j/n,b=pi*(j+1)/n,key=2*j===n-1;
      emit(geom(a,b,r+.22,r+.22,depth,top),ash,11,base);
      emit(geom(a,b,r-(key?.164:0),r+(key?.431:.32),depth+(key?.494:.27)),key?0xf5deb1:[0xc4a480,0xf1dbb6,0xe4c8a0][j%3],3,base);
    }
  }
  const N=48;
  function masonry(s,i){
    const {yaw,span:w}=s, x=(s.x0+s.x1)*.5,z=(s.z0+s.z1)*.5;
    const f=(u,h,v)=>M(x+u*Math.cos(yaw)+v*Math.sin(yaw),y0+h,z-u*Math.sin(yaw)+v*Math.cos(yaw),yaw);
    const block=(u,h,v,a,b,d,c=ash,l=11)=>{
      const geom=box(a,b,d);
      // Engaged belts run end to end, with their end caps buried inside
      // pier shafts. Jamb returns and short exposed ends stay closed.
      if(a>=w&&w>4.85)geom.setIndex(Array.from(geom.index.array.slice(12)));
      emit(geom,c,l,f(u,h,v));
    };
    const tint=[0xd1bda1,0xd3c2a9,0xcfb99f,0xdec9ad][i%4];
    const open=w>4.85;
    // Two recessed arcades and continuous plinth. Close curved joints with
    // a single engaged column per bay, avoiding overlapping duplicate piers.
    block(0,.78,0,w+.26,7.16,1.83,0xab9983);
    block(0,3.38,0,w+.2,.28,2.04,shade,3);
    block(0,4.25,0,w+.28,.33,2.11,cream,3);
    if(open){
      // Cellar lighting ports, recessed behind a dressed surround. Angled
      // radial stones shade the timber shutters and iron bars.
      const dial=(u,h,v)=>f(u,h,v).multiply(M(0,0,0,pi));
      const vent=.984, spring=1.833;
      emit(new T.CircleGeometry(vent,low?8:14,0,pi),0x221e1d,2,dial(0,spring,-.947));
      emit(new T.PlaneGeometry(vent*2,1.226),0x221e1d,2,dial(0,spring-.613,-.947));
      for(let j=0;j<7;j++){
        const g=new T.RingGeometry(vent,vent+(j===3?.351:.237),1,1,pi*j/7+.003,pi/7-.006);
        emit(g,j===3?cream:j%2?0xb1997d:ash,3,dial(0,spring,-1.066));
      }
      const lining=new T.CylinderGeometry(vent,vent,.142,7,1,true,0,pi).rotateX(pi/2).rotateZ(pi/2);
      emit(lining,shade,3,dial(0,spring,-1.001));
      for(const e of [-1,1])block(e*1.093,1.224,-.967,.239,1.228,.246,ash,3);
      block(0,.608,-.977,2.641,.23,.388,cream,3);
      for(let j=-2;j<=2;j+=low?2:1){
        const h=1.155+Math.sqrt(vent*vent-j*j*.104);
        emit(new T.PlaneGeometry(.073,h),0x74634e,0,dial(.323*j,.684+h/2,-.986));
      }
      block(0,1.728,-1.009,2.021,.09,.064,0x8c704c,0);
      const r=Math.min(2.24,(w-1.75)*.5),jamb=w*.5-r-.22;
      for(const side of [-1,1])block(side*(w/2-jamb/2),8.19,0,jamb+.05,7.65,1.82,tint);
      for(const h of [4.4,8.22]){
        const t=h+3.45-r;
        for(const side of [-1,1])block(side*(r+.11),(t+h)/2,0,.24,t-h,1.99,cream,3);
        for(const side of [-1,1]){
          block(side*(r+.112),t-.107,0,.407,.204,2.178,cream,3);
          if(!low)block(side*(r+.163),t-.256,0,.339,.082,2.058,shade,3);
        }
        arc(f(0,t,0),r,1.82,h+3.8-t,low?7:11);
        block(0,h+3.74,0,w+.2,.29,2.11,0x9d8972,3);
      }
    }else block(0,8.16,0,w+.15,7.62,1.89,tint);
    block(0,12.58,0,w+.38,1.12,1.84,tint);
    block(0,13.16,0,w+.42,.21,2.39,cream,3);
    block(0,13.32,0,w+.4,.13,2.09,shade,3);
    block(0,12.534,0,w+.27,.506,1.914,0x31645f,3);
    block(0,12.291,0,w+.25,.072,2.021,brass,0);
    block(0,12.815,0,w+.25,.082,2.026,brass,0);
    if(open&&!low){
      for(let j=-2;j<=2;j++)for(const side of [-1,1]){
        const g=new T.PlaneGeometry(j===0?.269:.156,j===0?.269:.156);
        emit(g,brass,0,f(j*.863,12.537,side*.984).multiply(M(0,0,0,0,0,pi/4)));
      }
      block(0,11.89,0,w+.34,.13,2.22,COPPER,3);
      block(0,4.028,0,w+.25,.076,2.08,brass,0);
    }
    const post=contourAt(s.s0),[bx,bz]=t2w(post.lx,post.lz),ay=t2wYaw(post.yaw);
    const postM=(h,d=0)=>M(bx+d*Math.sin(ay),y0+h,bz+d*Math.cos(ay),ay);
    emit(box(1.4,16,2.08),tint,11,postM(5.42));
    emit(box(1.57,.85,1.95),ash,11,postM(13.72));
    emit(box(1.76,.22,2.12),cream,3,postM(14.2));
    if(!open)return;
    emit(box(1.683,.43,2.28),cream,3,postM(4.191));
    emit(box(1.565,.182,2.136),shade,3,postM(3.847));
    emit(box(1.614,.211,2.268),shade,3,postM(13.386));
    if(!low){
      emit(box(1.192,4.967,.268),ash,3,postM(1.355,-1.073));
      emit(box(.868,3.252,.156),shade,3,postM(1.978,-1.161));
      emit(box(.713,3.066,.115),tint,3,postM(1.974,-1.216));
    }
    for(const side of [-1,1]){
      emit(cyl(.333,.41,7.35,low?7:10),cream,3,postM(8.1,side*1.025));
      for(const h of [4.55,8.02,11.72])emit(box(1.04,.28,.83),0xc6ad8e,3,postM(h,side*1.06));
      if(!low)for(const h of [4.798,7.77,11.48])
        emit(new T.CylinderGeometry(.439,.441,.129,7,1,true),h===7.77?shade:brass,0,postM(h,side*1.04));
    }
    // Keep flag points clear of the portal signs and the awning anchors.
    const clearGate=GATE_CUTS.every(({s:at,shellHW})=>{
      const d=Math.abs(at-s.s0);return Math.min(d,L-d)>shellHW+1.83;
    });
    const banner=i%3===0&&clearGate;
    if(banner){
      const h=6.059;
      emit(box(3.12,.11,.12),brass,0,postM(12.38,1.86));
      for(const sign of [-1,1])emit(box(.09,.116,1.36),iron,0,postM(12.38,1.21).multiply(M(sign*.61,0,0)));
      flag(postM(12.32-h/2,1.88),2.806,h,(i%6===0)?'red':'green');
    }
    if(i%4===0&&clearGate){
      emit(box(2.617,.121,.097),brass,0,postM(12.387,-1.663));
      for(const a of [-1,1])emit(box(.114,.138,.797),iron,0,postM(12.38,-1.334).multiply(M(a*.476,0,0)));
      flag(postM(9.434,-1.693).multiply(M(0,0,0,pi)),2.249,5.792,i%8===0?'green':'red');
    }
    if(i%2===0){
      // Paired bronze fire baskets. Light is baked into the material so these
      // stay in the wall batch with no per-lantern updates or separate draws.
      for(const side of [-1,1]){
        if(low&&side<0&&i%4!==0)continue;
        const d=side*1.826;
        emit(box(.163,.154,.949),iron,0,postM(4.472,side*1.461));
        for(const [h,a,b,len,col,id] of [[4.65,.397,.101,.396,iron,0],[4.884,.438,.42,.096,brass,0],
          [5.199,.264,.328,.579,0xffcc64,15],[5.597,.109,.421,.249,iron,0],[5.766,.042,.107,.15,brass,0]])
          emit(new T.CylinderGeometry(a,b,len,low?5:7,1,h!==4.884&&h!==5.597),col,id,postM(h,d));
        if(!low)for(const e of [-1,1])
          emit(box(.052,.622,.07),iron,0,postM(5.21,d).multiply(M(e*.244,0,.166*side,0,0,e*.081)));
      }
    }
    if(i%4===2){
      emit(cyl(.064,.114,3.86,8),0x70442b,2,postM(15.53));
      emit(cyl(.095,.162,.29,7),brass,0,postM(17.52));
      const m=postM(16.52);m.multiply(new T.Matrix4().makeTranslation(1.52,0,0));
      flag(m,3,1.44,i%8===2?'green':'red',true);
    }
    // Each separate canvas strip shares its edge vertices with its neighbour.
    // Narrow the leading hem in the turns, where the bays converge.
    const clearSpan=GATE_CUTS.every(({s:at,shellHW})=>{
      const d=Math.abs(at-s.smid);return Math.min(d,L-d)>shellHW+w*.5+1.11;
    });
    if(i%3!==0&&clearSpan){
      const bent=Math.abs(s.lzm+136)>48;
      const red=i%6<3;
      const endWidth=w-(bent?2.228:.97);
      const cloth=red?0xb6362a:0x126059;
      const vertex=(t,m)=>{
        const width=w-.372+(endWidth-w+.372)*m;
        const sag=Math.sin(m*pi), wave=Math.sin(t*pi);
        return [(t-.5)*width,12.231-1.57*m-.556*sag-.416*wave+.063*Math.cos(t*14*pi)*(.51+m*.49),1.141+5.788*m];
      };
      const seg=low?2:4;
      for(let j=0;j<7;j++){
        const a=j/7,b=(j+1)/7,c=j%2?0xffe7bd:cloth;
        const g=new T.PlaneGeometry(1,1,low?2:3,seg),p=g.attributes.position;
        for(let k=0;k<p.count;k++){
          const t=a+(b-a)*(p.getX(k)+.5),m=p.getY(k)+.5;
          p.setXYZ(k,...vertex(t,m));
        }
        g.computeVertexNormals();emit(g,c,12,f(0,0,0));
        const hem=new T.PlaneGeometry(1,1,low?3:6,1),v=hem.attributes.position;
        for(let k=0;k<v.count;k++){
          const u=v.getX(k)+.5,[x,y,z]=vertex(a+(b-a)*u,1),r=.5-v.getY(k);
          v.setXYZ(k,x,y-(.343+.226*Math.sin(pi*u))*r,z+.059*r);
        }
        hem.computeVertexNormals();emit(hem,c,12,f(0,0,0));
      }
      const rod=(a,b,r,c,layer=2)=>{
        const v=new T.Vector3(...a),t=new T.Vector3(...b),d=t.clone().sub(v);
        const m=new T.Matrix4().compose(v.lerp(t,.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize()),new T.Vector3(1,1,1));
        emit(new T.CylinderGeometry(r,r,d.length(),low?4:6,1,true),c,layer,f(0,0,0).multiply(m));
      };
      for(const side of [-1,1]){
        const t=side>0?1:0,tip=vertex(t,1),post=(w*.5-.281)*side;
        rod(vertex(t,0),tip,.062,0x623c25);
        rod([post,15.326,.822],tip,.029,0xb29363);
        rod([post,13.05,.822],[post,15.521,.822],.088,0x754927);
        emit(cyl(.087,.158,.264,6),brass,0,f(post,15.585,.822));
        if(!low)rod(tip,[tip[0],tip[1]-.503,tip[2]+.063],.053,brass,0);
      }
      for(let j=0;j<4;j++)rod(vertex(j/4,1),vertex((j+1)/4,1),.055,brass,0);
    }
  }
  for(let i=0;i<N;i++){
    let spans=[[i*L/N,(i+1)*L/N]];
    for(const {s,shellHW} of GATE_CUTS)spans=spans.flatMap(([a,b])=>subtractArc(a,b,s,shellHW));
    for(const [a,b] of spans){
      if(b-a<.01)continue;
      const s=baySegRange(a,b), {xm,zm,yaw,span}=s;
      addBox(xm,zm,span+.14,2.08,yaw);
      masonry(s,i);
    }
  }
  for(const {g,s} of GATE_CUTS)if(g!==MAIN_GATE){
    const t=contourAt(s),yaw=t2wYaw(t.yaw);
    const f=(u,h,d)=>{
      const [x,z]=t2w(t.lx-t.nx*d+Math.cos(t.yaw)*u,t.lz-t.nz*d-Math.sin(t.yaw)*u);return M(x,y0+h,z,yaw);
    };
    for(const side of [-1,1]){
      const [x,z]=t2w(t.lx-t.nx*.5+Math.cos(t.yaw)*side*(g.w/2+.87),t.lz-t.nz*.5-Math.sin(t.yaw)*side*(g.w/2+.87));
      addBox(x,z,1.74,3.64,yaw);
      const u=side*(g.w/2+.93);
      emit(box(1.9,16.2,3.62),ash,11,f(u,5.24,.49));
      emit(box(2.15,1.3,3.91),cream,3,f(u,13.34,.49));
      emit(box(2.27,.38,3.98),shade,3,f(u,14.18,.49));
      for(const h of [.49,4.41,9.4])emit(box(2.04,.32,3.82),cream,3,f(u,h,.49));
      for(const sd of [-1,1]){
        emit(box(1.858,.137,.282),brass,0,f(u,9.065,.49+sd*2.013));
        flag(f(u,6.799,.49+sd*2.116).multiply(M(0,0,0,sd<0?pi:0)),1.584,4.463,side<0?'green':'red');
        emit(box(1.231,3.343,.282),shade,3,f(u,2.337,.49+sd*1.803));
        emit(box(.988,3.105,.157),ash,3,f(u,2.337,.49+sd*1.921));
        emit(box(.181,2.877,.138),brass,0,f(u,2.337,.49+sd*1.996));
      }
      emit(box(1.774,.54,3.286),ash,3,f(u,14.555,.49));
      emit(box(1.837,.172,3.462),cream,3,f(u,14.88,.49));
    }
    const r=g.w*.5;
    arc(f(0,4.6,.49),r,3.55,4.91,15);
    emit(box(g.w+.27,3.83,3.55),0xbca98c,11,f(0,11.41,.49));
    emit(box(g.w+.44,.43,3.94),cream,3,f(0,13.44,.49));
    emit(box(g.w+.22,.2,3.77),COPPER,3,f(0,12.85,.49));
    for(const sd of [-1,1]){
      const face=h=>f(0,h,.49+sd*2.057).multiply(M(0,0,0,sd<0?pi:0));
      const destination=GATE_CUTS.findIndex(c=>c.g===g)+1;
      const wide=Math.min(g.w-.176,6.21);
      emit(box(wide+.231,1.386,.267),iron,0,f(0,9.66,.49+sd*1.889));
      for(const d of [-1,1]){
        emit(box(wide+.327,.105,.343),brass,0,f(0,9.66+d*.647,.49+sd*1.907));
        emit(box(.132,1.245,.343),brass,0,f(d*(wide+.095)*.5,9.66,.49+sd*1.902));
      }
      o.plaque?.(face(9.66),wide,1.142,sd>0?destination:0);
      emit(new T.CylinderGeometry(1.194,1.239,.228,low?22:44).rotateX(pi*.5),shade,3,f(0,11.645,.49+sd*1.861));
      flag(face(11.645),2.132,2.132,'seal');
    }
  }
}
