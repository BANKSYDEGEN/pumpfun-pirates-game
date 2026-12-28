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
      emit(geom(a,b,r-(key?.08:0),r+(key?.36:.25),depth+(key?.32:.18)),key?0xf5deb1:[0xc7ad8c,cream,0xd6c1a2][j%3],3,base);
    }
  }
  const N=48;
  function masonry(s,i){
    const {yaw,span:w}=s, x=(s.x0+s.x1)*.5,z=(s.z0+s.z1)*.5;
    const f=(u,h,v)=>M(x+u*Math.cos(yaw)+v*Math.sin(yaw),y0+h,z-u*Math.sin(yaw)+v*Math.cos(yaw),yaw);
    const block=(u,h,v,a,b,d,c=ash,l=11)=>emit(box(a,b,d),c,l,f(u,h,v));
    const tint=[0xd1bda1,0xd3c2a9,0xcfb99f,0xdec9ad][i%4];
    const open=w>4.85;
    // Two recessed arcades and continuous plinth. Close curved joints with
    // a single engaged column per bay, avoiding overlapping duplicate piers.
    block(0,.78,0,w+.26,7.16,1.83,0xab9983);
    block(0,3.38,0,w+.2,.28,2.04,shade,3);
    block(0,4.25,0,w+.28,.33,2.11,cream,3);
    if(open){
      const r=Math.min(2.24,(w-1.75)*.5),jamb=w*.5-r-.22;
      for(const side of [-1,1])block(side*(w/2-jamb/2),8.19,0,jamb+.05,7.65,1.82,tint);
      for(const h of [4.4,8.22]){
        const t=h+3.45-r;
        for(const side of [-1,1])block(side*(r+.11),(t+h)/2,0,.24,t-h,1.99,cream,3);
        arc(f(0,t,0),r,1.82,h+3.8-t,low?7:11);
        block(0,h+3.74,0,w+.2,.29,2.11,0x9d8972,3);
      }
    }else block(0,8.16,0,w+.15,7.62,1.89,tint);
    block(0,12.58,0,w+.38,1.12,1.84,tint);
    block(0,13.16,0,w+.42,.21,2.39,cream,3);
    block(0,13.32,0,w+.4,.13,2.09,shade,3);
    if(!low){
      block(0,11.89,0,w+.34,.13,2.22,COPPER,3);
      block(0,4.028,0,w+.25,.076,2.08,brass,0);
    }
    const post=contourAt(s.s0),[bx,bz]=t2w(post.lx,post.lz),ay=t2wYaw(post.yaw);
    const postM=(h,d=0)=>M(bx+d*Math.sin(ay),y0+h,bz+d*Math.cos(ay),ay);
    emit(box(1.4,16,2.08),tint,11,postM(5.42));
    emit(box(1.57,.85,1.95),ash,11,postM(13.72));
    emit(box(1.76,.22,2.12),cream,3,postM(14.2));
    if(!open)return;
    for(const side of [-1,1]){
      if(low&&side===-1)continue;
      emit(cyl(.333,.41,7.35,low?7:10),cream,3,postM(8.1,side*1.025));
      for(const h of [4.55,8.02,11.72])emit(box(1.04,.28,.83),0xc6ad8e,3,postM(h,side*1.06));
      if(!low)emit(cyl(.426,.442,.15,10),brass,0,postM(4.79,side*1.04));
    }
    const banner=i%3===0;
    if(banner){
      const h=6.44;
      emit(box(3.12,.11,.12),brass,0,postM(12.38,1.86));
      for(const sign of [-1,1])emit(box(.09,.116,1.36),iron,0,postM(12.38,1.21).multiply(M(sign*.61,0,0)));
      flag(postM(12.32-h/2,1.88),2.67,h,(i%6===0)?'red':'green');
    }
    if(i%4===2){
      emit(cyl(.064,.114,3.86,8),0x70442b,2,postM(15.53));
      emit(cyl(.095,.162,.29,7),brass,0,postM(17.52));
      const m=postM(16.52);m.multiply(new T.Matrix4().makeTranslation(1.52,0,0));
      flag(m,3,1.44,i%8===2?'green':'red',true);
    }
    // Tensioned canvas awnings over groups of upper seats. Poles enter
    // sockets in the engaged piers. Hanging banners stay above head height.
    if(!banner && i%6<3){
      const g=new T.PlaneGeometry(1,1,low?5:9,low?2:4),v=g.attributes.position;
      for(let j=0;j<v.count;j++){
        const t=v.getX(j)+.5,m=v.getY(j)+.5;
        v.setXYZ(j,(t-.5)*(w-.12-m*.44),12.19-1.43*m-.55*Math.sin(m*pi)-.41*Math.sin(pi*t)+.08*Math.cos(t*6*pi),1.03+4.15*m);
      }
      g.computeVertexNormals();
      // Existing High awning runs have nine fabric-width cells. Paint whole
      // cells (two triangles each) before Kit's existing expansion: the cloth
      // seams stay crisp without subdivisions, a new texture or a new batch.
      const cloth=i%2?0x28685d:0xa3362c;
      const stripe=(_vertex,index)=>(Math.floor(index/6)%9)%2?0xffe4b5:cloth;
      emit(g,low?(i%2?0xe9c99a:0xba663e):stripe,12,f(0,0,0));
      const rod=(a,b,r,c)=>{
        const v=new T.Vector3(...a),t=new T.Vector3(...b),d=t.clone().sub(v);
        const m=new T.Matrix4().compose(v.lerp(t,.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize()),new T.Vector3(1,1,1));
        emit(cyl(r,r,d.length(),6),c,2,f(0,0,0).multiply(m));
      };
      for(const side of [-1,1]){
        const tip=[(w*.5-.28)*side,10.84,5.18];
        rod([(w*.5-.05)*side,12.28,.86],tip,.059,0x6b482f);
        rod([(w*.5-.05)*side,13.89,0],tip,.027,0xa8804d);
      }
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
      emit(box(1.77,.15,.3),brass,0,f(u,8.88,2.45));
      flag(f(u,6.75,2.55),1.55,4.17,'red');
    }
    const r=g.w*.5;
    arc(f(0,4.6,.49),r,3.55,4.91,15);
    emit(box(g.w+.27,3.83,3.55),0xbca98c,11,f(0,11.41,.49));
    emit(box(g.w+.44,.43,3.94),cream,3,f(0,13.44,.49));
    emit(box(g.w+.22,.2,3.77),COPPER,3,f(0,12.85,.49));
    for(const sd of [-1,1]){
      const m=f(0,10.94,.49+sd*1.83);
      if(sd<0)m.multiply(new T.Matrix4().makeRotationY(pi));
      flag(m,3.24,3.24,'seal');
    }
  }
}
