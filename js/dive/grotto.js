// Two drowned vaults flank a natural roof break over each cache.
// Keep the main swim lane open even along the narrow throat at the rear.
// Sections run continuously around the soffit, rim and exposed roof.
export function grotto(g, variant=0, low=false) {
  const {sin,cos,abs,min,max,PI,floor}=Math;
  const basalt=variant===1, ochre=variant===2;
  const rand=()=>g.rand(), range=(a,b)=>a+(b-a)*rand();
  const lerp=(a,b,k)=>a+(b-a)*k;
  const clamp=(a,l=0,h=1)=>max(l,min(h,a));
  const chan=(c,n)=>((c>>n)&255);
  function tint(c,v,d=c,k=0) {
    const f=n=>clamp(floor(lerp(chan(c,n),chan(d,n),k)*v),6,255);
    return (f(16)<<16)|(f(8)<<8)|f(0);
  }
  const [bed,edge,vein,moss]=[
    [0x948675,0xcebb90,0x726357,0x538470],
    [0x676576,0x98929b,0x43425a,0x3e7977],
    [0xac7256,0xe2ac78,0x68454c,0x637567],
  ][variant];
  const paint=(stone,x,y,z,ao=1)=>{
    const dip=basalt? .43*x-z*.12 : ochre? .19*z-.2*x : -.07*x-.09*z;
    const u=y+dip+.08*cos(x*3+z);
    const n=cos(u*5.4)*.18+.13*sin(z*2-x*1.5)+.17*cos(y*2.8+x*1.2);
    const algae=sin(x*2.1+y*1.4+z*.4)+.6*cos(z*1.15+x*.5)+.38*sin(x*4+y*2);
    const c=tint(stone,1,algae>.63?moss:vein,algae>.63?.49:clamp(-n*1.6));
    return tint(c,ao*(.97+.08*sin(z*9+y*14)+.24*n)*(.72+.28*clamp(y)));
  };
  // Indexed strips inside each emission share colors, with crevice shadows
  // deep in the cave, algae on damp stone and a warm exposed break.
  function join(a,b,close=false) {
    for(let i=0,n=a.length;i<(close?n:n-1);i++){
      const j=(i+1)%n,A=a[i],B=a[j],C=b[j],D=b[i];
      g.quad(A.p,B.p,C.p,D.p,A.c,B.c,C.c,D.c);
    }
  }
  const caves=[
    [[.96,4.65,3.55,5.34,8.06],[-6.7,-1.36,2.85,4.48,7.75]],
    [[.64,3.65,3.88,4.55,7.36],[-7.9,-1.16,2.96,4.8,7.91]],
    [[1.72,5.61,3.32,4.38,7.34],[-5.84,-1.84,4.05,5.78,8.57]]
  ][variant];
  const N=low?16:28, K=low?5:9, L=low?3:5;
  // t=0 at the crown, ±1 at the two feet, s along the tunnel.
  function vault([near,far,rise,ceiling,height],q) {
    const span=far-near;
    function rockFace(t,s,v) {
      const a=abs(t), side=t<0?-1:1,phase=q*3.8+variant*9;
      const w=lerp(near,far,s), u=clamp(a/.53), k=clamp((1-a)/.47);
      const r=rise+.28*sin(1.2*w+t*5)+.27*cos(w*.75-t*9);
      const shoulder=basalt?.86:ochre?.5:.7;
      const bend=basalt?-.36:ochre?.44:.19;
      const x0=side*r*(u+shoulder*u*(1-u))+.24*sin(w+t*3)+bend*(1-a);
      const x1=side*(6.85+.45*sin(w*.9+t*7)+.32*cos(3*w+t*5))*(u+.35*u*(1-u))+.64*cos(w*.53)*k;
      const y0=-.4+(ceiling+.39*sin(w+.42)+.23*cos(t*7-w*.5)+.22*sin(t*14+phase)+bend*t+.25)*
        k*(1-(basalt?.16:ochre?.38:.31)*u*u);
      const y1=-.4+(height+.57*sin(w*.87+t*6)+.38*cos(t*21+w*.66)+.97*sin(4*t+phase))*
        k*(1-.19*u*u);
      const ridge=sin(w*4.1+phase+t*38)*.07+cos(w*1.6+phase+t*17)*.11;
      const x=lerp(x0,x1,v)+ridge+.16*cos((1-a)*25+w*.62+v*4.7);
      let y=lerp(y0,y1,v)+(.29*sin(14*t+w*2.3+v*7)+ridge)*k;
      if(abs(x)<2.3)y=max(3.87,y);
      const face=.25*cos(t*11+q*2.4)+.20*sin(23*t+phase+v*8.4)+.24*sin(t*4+v*3.6);
      const z=w+(s*2-1)*(.09+face+.46*sin(v*PI));
      const lip=abs(x)<2.8&&abs(w)<2.2 ? (q===0?max(z,.59):min(z,-.59)) : z;
      const light=1-.38*(1-v)*(.52+.48*sin(PI*s))+.035*cos(w*14+t*6);
      return {p:[x,y,lip],c:paint(tint(bed,1,edge,.14+.31*sin(v*PI)),x,y,z,light)};
    }
    const ring=(s,v)=>Array.from({length:N+1},(_,i)=>rockFace(2*i/N-1,s,v));
    const loops=[];
    for(let i=0;i<K;i++)loops.push(ring(i/K,0));
    for(let i=0;i<L;i++)loops.push(ring(1,i/L));
    for(let i=0;i<K;i++)loops.push(ring(1-i/K,1));
    for(let i=0;i<L;i++)loops.push(ring(0,1-i/L));
    for(let i=0;i<loops.length;i++)join(loops[i],loops[(i+1)%loops.length]);

    // Walkable overhead remains available. The low box lets divers feel
    // the arch taper and leaves a full-height escape slot down its axis.
    const parts=3;
    for(let i=0;i<parts;i++) {
      const a=near+span*i/parts,b=a+span/parts;
      const center=(i+.5)/parts;
      const shelf=max(3.62,rockFace(0,center,0).p[1]-.34);
      const lid=rockFace(0,center,1).p[1];
      g.solid(-2.08,shelf,a,2.08,lid+.19,b);
      for(const d of [-1,1]) {
        const dx=clamp(abs(rockFace(.7*d,center,0).p[0])-.22,2.13,4.29);
        g.solid(d<0?-6.91:dx,-.45,a,d<0?-dx:6.91,height-1.03,b);
        g.solid(d<0?-dx:-.01+2.08,3.29,a,d<0?-2.07:dx,height-.64,b);
      }
    }
    // Broken teeth hanging from rock where drips met the tide line.
    const count=low?13:31;
    for(let i=0;i<count;i++){
      const d=rand()>.5?1:-1,t=d*range(.015,.475),s=range(.08,.99);
      const [x,y,z]=rockFace(t,s,0).p;
      const width=range(.082,.31), h=min(max(.15,y-(abs(x)<2.1?3.54:2.69)),width*range(1.3,basalt?2.7:4.8));
      g.tube([x,y+.36,z],[x+.07*cos(x*6),y-h,z+.11],width*1.27,basalt?width*.74:.018,paint(bed,x,y,z,.8),5);
    }
    // Shelf coral and colorful glass sponges on the irregular exposed rim.
    for(const d of [-1,1]) {
      for(let j=0;j<(low?3:7);j++){
        const [x,y,z]=rockFace(d*range(.36,.92),1,range(.12,.63)).p;
        const size=range(.29,.84);
        column(x,y-.18,z+.04,size,size*.59,.14+size*.24,5,ochre?0xc06541:0x94685a,2,.09);
      }
      for(let i=0;i<(low?2:3);i++){
        const [x,y,z]=rockFace(d*range(.35,.86),1,range(.22,.59)).p;
        if(abs(x)>2.5&&y>0)cluster(x,y-.16,z+.19,range(.45,1.06));
      }
    }
  }
  // Cracked columns and freestanding tilted books of limestone.
  function column(x,y,z,rx,rz,h,n,color,bands,lean) {
    const tilt=range(0,6.28), top=range(.08,.33), spin=range(0,1);
    const teeth=Array.from({length:n},(_,i)=>i*2*PI/n+range(-.13,.13)+spin);
    let ring;
    for(let i=0;i<=bands;i++){
      const k=i/bands,sc=i===bands?range(.5,.91):1;
      const row=teeth.map(t=>{
        const pin=sc*range(.89,1.12);
        const u=x+cos(t)*rx*pin+k*lean,w=z+sin(t)*rz*pin;
        const a=y+h*(k+min(k,.36)*top*sin(t+tilt)+range(-.095,.035)*k);
        return {p:[u,a,w],c:paint(color,u,a,w,.71+.43*k)};
      });
      if(ring)join(ring,row,true);
      ring=row;
    }
    const tip=[x+lean,y+h*1.01,z],c=paint(color,...tip,1.11);
    ring.forEach(({p,c:col},i)=>{
      const t=ring[(i+1)%n];g.tri(p,tip,t.p,col,c,t.c);
    });
  }
  // Stems are planted, so only the tip needs a cap.
  function stem(a,b,r,t,col,k=4) {
    const p=[],q=[];
    for(let i=0;i<k;i++){
      const x=cos(i*2*PI/k),z=sin(i*2*PI/k);
      p.push({p:[a[0]+x*r,a[1],a[2]+z*r],c:tint(col,.74)});
      q.push({p:[b[0]+x*t,b[1],b[2]+z*t],c:col});
    }
    if(t<.02){
      p.forEach(({p:v,c},i)=>g.tri(v,p[(i+1)%k].p,b,c,c,col));
    }else{
      join(p,q,true);
      if(k===4)g.quad(q[0].p,q[1].p,q[2].p,q[3].p,col);
    }
  }
  // Species differ by site: vermilion soft coral, fluorite points in
  // tilted basalt, and hollow ochre vase sponges in the limestone cavern.
  function cluster(x,y,z,scale) {
    const n=low?3:4;
    const pigment=basalt?0x6cd8b9:ochre?0xee9139:0xd95545;
    for(let j=0;j<n;j++){
      const angle=2.4*j+sin(x),dx=cos(angle),dz=sin(angle),s=scale*range(.62,1.16);
      const b=[x+.17*dx*s,y,z+.17*dz*s],a=[x+.33*dx*s,y+s*(basalt?1.18:.67),z+.33*dz*s];
      const r=s*(ochre?.135:.10),col=tint(pigment,range(.78,1.17));
      if(basalt){
        stem(b,a,r*1.27,r*.91,col,5);
        stem(a,[a[0]+.04*dx,a[1]+.23*s,a[2]+.04*dz],r*.92,.002,0xadefdc,5);
      } else if(ochre) {
        const p=[],q=[],m=low?5:7;
        for(let i=0;i<m;i++){
          const f=i*2*PI/m,v=cos(f),w=sin(f);
          p.push({p:[b[0]+v*r*.57,b[1],b[2]+w*r*.57],c:0x7a3430});
          q.push({p:[a[0]+v*r,a[1]+.023*w,a[2]+w*r],c:col});
        }
        join(p,q,true);
        const lip=q.map(({p})=>({p:[lerp(p[0],a[0],.28),p[1]+.004,lerp(p[2],a[2],.28)],c:0xffcc6d}));
        join(q,lip,true);
        const hole=[a[0],a[1]-.095,a[2]];
        lip.forEach(({p},i)=>g.tri(p,lip[(i+1)%m].p,hole,0x863f28,0x863f28,0x341d24));
      } else {
        stem(b,a,r*.57,r*.24,col,4);
        for(let i=0;i<(low?2:3);i++){
          const v=.31*i+.26,mid=b.map((c,k)=>lerp(c,a[k],v));
          const out=[mid[0]+s*.19*(i%2?-1:1),mid[1]+.24*s,mid[2]+s*.08*dx];
          stem(mid,out,r*.31,.014,tint(col,1.14),3);
        }
      }
    }
  }
  caves.forEach(vault);
  for(const d of [-1,1]){
    // Buttresses at the seaward end create a broken skyline above the arch.
    const n=basalt?13:7;
    for(let j=0;j<n;j++){
      const s=j/n, x=d*((basalt?4.22:4.8)+s*3.7),z=caves[0][1]-.21+sin(s*PI)*1.56+range(-.48,.55);
      const r=range(.76,1.24)*(basalt?.66:1.31),h=min(9.67,(1-s)*6.55+range(2.04,4.04)+(d>0?.58:-.36));
      column(x,-.42,z,r,r*1.2,h,basalt?6:8,bed,low?2:basalt?3:6,basalt?.61:range(-.37,.38));
      if(!basalt){
        for(let m=0;m<(low?1:3);m++){
          const y=h*(.14+.22*m+range(-.048,.047));
          const reach=range(.59,1.21);
          column(x-.17*d,y,z+.8*r,r*reach,.65*r,range(.21,.59),6,tint(bed,.98,edge,.28),2,-d*.26);
        }
      }
      if(j%3===0)cluster(x,h-.94,z,range(.5,.98));
    }
    const back=caves[0][1], tx=basalt?3.62:3.85;
    g.solid(d<0?-8.69:tx,-.3,back-.56,d<0?-tx:8.69,4.78,back+2.25);
    g.solid(d<0?-6.2:tx,4.77,back-.22,d<0?-tx:6.2,7.72,back+1.22);
    // A lateral entrance survives on the side opposite the tall spine.
    if(d===(ochre?1:-1)) {
      for(let j=0;j<4;j++)column(d*(4.07+j*.97),-.35,.2*sin(j*4),1.09,2.07,range(5,7.25),7,bed,low?2:4,d*.2);
      g.solid(d<0?-7.97:3.27,-.4,-2,d<0?-3.27:7.97,5.99,1.9);
    }
    for(let i=0;i<(low?14:32);i++) {
      const dx=range(2.59,8.2),z=range(-8.84,8.84),r=min(dx-2.05,range(.17,.93));
      const h=r*(rand()+.43);
      column(dx*d,-.13,z,r,r*.85,h,5,bed,low?1:2,d*r*.24);
      if(i%8===0)cluster(dx*d,h-.4,z,range(.48,.95));
    }
    // Sinuous folds of kelp. Each band grows from the lee side of a boulder.
    g.bend=.62;
    for(let i=0;i<(low?6:11);i++){
      const x=d*range(3.2,6.89),z=range(6.26,8.63);
      for(let j=0;j<(low?3:6);j++){
        const a=range(0,6.28),h=range(.54,ochre?2.8:1.82),w=range(.047,.145);
        const n=low?3:6;
        let last;
        for(let k=0;k<=n;k++){
          const u=k/n,dx=x+u*cos(a)*h*.32+.105*sin(a+7*u),dz=z+u*sin(a)*h*.3;
          const v=sin(PI*(u*.96+.04))*w,xx=v*cos(a+u*3),zz=v*sin(a+u*3);
          const y=h*u-.12,c=tint(0x205245,1,0x98a74e,u*.85);
          const p=[dx-xx,y,dz-zz],q=[dx+xx,y,dz+zz];
          if(last)g.quad(last.p,last.q,q,p,last.c,last.c,c,c);
          last={p,q,c};
        }
      }
    }
    g.bend=0;
  }
}
