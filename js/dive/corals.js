// Seafloor gardens. Each head and colony has an independent seed so that
// detail tiers keep their silhouette, site layout and swimming clearance.
const PI=Math.PI,TAU=PI*2,{sin,cos,sqrt,abs}=Math;
function mix(a,b,t){
  const u=1-t;
  return ((u*(a>>16)+t*(b>>16))<<16)|((u*(a>>8&255)+t*(b>>8&255))<<8)|(u*(a&255)+t*(b&255));
}
function light(c,t){return t<1?mix(0x071d2a,c,Math.max(.03,t)):mix(c,0xffefca,Math.min(.85,t-1));}
const rng=seed=>()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
const plus=(p,x,y,z)=>[p[0]+x,p[1]+y,p[2]+z];
const radial=(p,r,a,h)=>plus(p,r*cos(a),h,r*sin(a));
const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const themes=[
  [[0xf36053,0xf28d39,0xd45192,0xc04161],[0xd37530,0xe74941,0xc99047],[0xffb12d,0xe6693b,0xd45191],[0xd7384e,0xee5744,0xa04693]],
  [[0xb883f2,0x4de8ca,0x8ab9fc,0xe98f73],[0xad6481,0xc87154,0xbb9067],[0xf1ae37,0xf75d37,0x8e55e0],[0xa960ba,0xed5286,0xec793d]],
  [[0xfa7258,0xdba445,0xe99973,0xb09ced],[0xdd573c,0xbd6374,0xd56e33],[0xfb8f2d,0xd93737,0xd75c64],[0xf25a50,0xd83862,0xe16c44]]
];

export function corals(g,variant=0,low=false,mode='reef'){
  const full=mode==='reef',v=(variant|0)%3,theme=themes[v];
  // A strip retains its vertex shades, even when the surroundings are unlit.
  const ring=(n,fn)=>Array.from({length:n},(_,i)=>fn(i*TAU/n,i));
  function strip(A,B,c,d){
    for(let i=0,n=A.length,j=n-1;i<n;j=i++)g.quad(A[j],B[j],B[i],A[i],c,d,d,c);
  }
  function disk(A,p,c,d){
    for(let i=0,n=A.length,j=n-1;i<n;j=i++)g.tri(p,A[j],A[i],c,d,d);
  }
  // Folded, rim-bright plating Montipora, with a dark underside.
  function plates(p,a,s,c,R){
    const n=low?8:13,nr=low?3:4,ph=R()*TAU;
    for(let k=0;k<nr;k++){
      const phi=a+(k%2?-1:1)*(.15+.56*R()),u=k/nr;
      const r=s*(.65+.25*R())*(1-.57*u);
      const core=radial(p,r*.46,phi,s*(u*.63-.11)),t=R()*TAU+ph;
      const col=light(c,.77+.1*R()+.19*u);
      const row=(scale,y)=>ring(n,b=>{
        const d=r*scale*(1+.086*sin(b*4+t)+.045*sin(b*7-t));
        const x=d*cos(b),z=d*.82*sin(b);
        return plus(core,x*cos(phi)-z*sin(phi),r*y+scale*(.105*x+.09*r*sin(3*b+t)+.047*r*sin(5*b-t)),x*sin(phi)+z*cos(phi));
      });
      const lip=row(1,.126),base=row(.985,.057),rim=mix(col,0xffefae,.55);
      if(!low){
        const mid=row(.74,.035);
        disk(mid,core,light(col,.59),col);strip(mid,lip,col,rim);
      }else disk(lip,core,light(col,.64),rim);
      strip(lip,base,rim,light(col,.70));
      disk(base,plus(core,0,-r*.21,0),light(col,.33),light(col,.69));
    }
  }
  // Barrel and tube sponges. The dark well remains visibly hollow from above.
  function sponge(p,a,s,c,R){
    const n=low?6:8,N=low?3:4;
    for(let k=0;k<N;k++){
      const t=a+k*2.4,rr=k===0?.18:.12+R()*.05;
      const h=k===0?1:.42+.41*R(),o=radial(p,k?s*.23:0,t,-.075*s),lean=(k?.12+.24*R():.07);
      const col=light(c,.83+.24*R()),rim=mix(col,0xffdfa4,.44);
      const circle=(y,f)=>ring(n,b=>{
        const r=rr*s*f*(1+.07*sin(3*b+t));
        return radial(radial(o,y*lean*s,t,h*y*s),r,b,y*r*(.34*cos(b-t)+.13*sin(4*b)));
      });
      const foot=circle(0,.53),body=circle(.69,1),lip=circle(1,.91),edge=circle(1,.67);
      strip(foot,body,light(col,.26),col);
      strip(body,lip,col,rim);
      strip(lip,edge,rim,col);
      disk(edge,radial(o,lean*s*.6,t,h*s*.56),0x190e1a,light(col,.37));
    }
  }
  // A colony grows from several curved basal branches, each with its own
  // antlers. Bright growth tips catch the overhead shafts of light.
  function antlers(p,a,s,c,R){
    const n=3,roots=low?4:5;
    function limb(q,len,theta,d,w,k,m,tip){
      const h=sqrt(1-d*d),end=plus(q,len*d*cos(theta),len*h,len*d*sin(theta));
      const row=(o,r)=>ring(n,b=>plus(o,r*(cos(b)*h*cos(theta)-sin(b)*sin(theta)),-r*cos(b)*d,r*(cos(b)*h*sin(theta)+sin(b)*cos(theta))));
      const bottom=row(q,w);
      const top=row(end,w*(tip?.58:.73));
      strip(bottom,top,k,m);
      if(tip)disk(top,plus(end,0,w*.54,0),0xffeaca,m);
      return end;
    }
    const stem=light(c,.54),tipColor=mix(c,0xffedc7,.78);
    for(let i=0;i<roots;i++){
      const t=a+i*2.4,d=i===0?.1:.44+R()*.48,scale=s*(.8+.32*R());
      const b=limb(plus(p,0,-.08*s,0),scale*.43,t,d,s*.079,light(c,.31),stem,false);
      for(let j=0;j<2;j++){
        const theta=t+(j?1:-1)*(.29+R()*.85);
        const joint=limb(b,scale*(.25+R()*.19),theta,.21+R()*.65,s*.055,stem,c,false);
        for(let k=0;k<(low||j===1?2:3);k++){
          const r=theta+k*2.1;
          const twig=limb(joint,scale*(.12+R()*.19),r,.19+.53*R(),s*.036,c,light(c,1.17),false);
          limb(twig,s*(.062+R()*.13),r,.05+.24*R(),s*.026,light(c,1.16),tipColor,true);
        }
      }
    }
  }
  // An irregular, interconnected gorgonian fan grows in a shallow arc.
  function fan(p,a,s,c,R){
    const yaw=.48*sin(a)+.4*R()-.19,phase=R()*TAU;
    const f=(x,y)=>{const z=.24*x*x+.095*y*sin(5*x+2*y+phase);return plus(p,s*(x*cos(yaw)-z*sin(yaw)),s*y,s*(x*sin(yaw)+z*cos(yaw)))};
    function vein(a,b,r,t,k,m){
      const x=a[0]-b[0],y=b[1]-a[1],h=1/(Math.hypot(x,y)||1),u=x*h,w=y*h;
      g.quad(f(a[0]-r*w,a[1]-r*u),f(b[0]-t*w,b[1]-t*u),f(b[0]+t*w,b[1]+t*u),f(a[0]+r*w,a[1]+r*u),k,m,m,k);
    }
    const base=light(c,.51);
    g.bend=.29;
    vein([0,-.052],[0,.21],.057,.031,base,c);
    let prev=[[0,.186]];
    const layers=low?4:5;
    for(let i=0;i<layers;i++){
      const count=[5,10,20,40,68][i],color=light(c,.7+.12*i),rim=light(low?c:mix(c,0xff6225,.27*(i/layers)**2),.85+.14*i);
      const next=[];
      for(let j=0;j<count;j++){
        const t=(j/(count-1)-.5)*2.69+(.5-R())*1.1/count;
        // Fan spokes follow slightly different curved growth trajectories;
        // the same layer/vein count and existing radial envelope are retained.
        const h=(i+1)/layers,u=h*(.86+.055*cos(7*t+phase)+R()*.12);
        const a=low?t:t+.105*sin(3*t+phase)*h*h*cos(t);
        const q=[.97*sin(a)*u,.185+cos(a)*u];
        const near=prev[Math.round(j/(count-1)*(prev.length-1))];
        const r=.026*(1-.8*i/layers);
        vein(near,q,r,r*.68,color,rim);
        if(j>0&&i>0&&R()>.31)vein(next[j-1],q,.004,.003,light(c,.85),rim);
        if(!low&&i===layers-1&&full){
          const left=lerp(near,q,.42);
          vein(left,[q[0]-.025,q[1]+.012],.006,.003,color,rim);
        }
        next.push(q);
      }
      prev=next;
    }
    g.bend=0;
  }
  function grass(p,s,R){
    const n=low?5:8;
    g.bend=.78;
    for(let k=0;k<n;k++){
      const phi=R()*TAU,r=.13*R(),tip=s*(.38+.66*R()),d=.17+R()*.44;
      const hue=mix(0x258265,0xbbcf49,R());
      let last,old=0x1a4139;
      const rows=low?2:3;
      for(let j=0;j<=rows;j++){
        const t=j/rows,w=s*(.029*(1-t*t)+.003);
        const pt=radial(plus(p,s*.11*sin(t*4),-.064+tip*t,0),s*(r+d*t*t),phi,0);
        const a=phi+t*.62+.83,L=radial(pt,w,a,0),B=radial(pt,-w,a,0),color=light(hue,.27+t*.87);
        if(last)g.quad(last[0],L,B,last[1],old,color,color,old);
        old=color;last=[L,B];
      }
    }
    g.bend=0;
  }
  const colonies=[antlers,plates,sponge,fan];
  function bloom(k,p,a,s,seed){
    const R=rng(seed*777+1169+v*19),color=theme[k][Math.floor(R()*theme[k].length)];
    colonies[k](p,a,s,color,R);
  }
  // Five strata of weathered limestone, with shadowed notches between
  // ledges. Plants sprout from sampled crust vertices, including overhangs.
  function head(x,z,r,h,seed,kinds){
    const id=1021*seed+v*31+821,R=rng(id),n=low?10:14;
    const base=[x,0,z],phi=R()*TAU,lean=R()*.18-.08;
    const rock=mix(v===1?0x566371:0x555c58,0x665353,R());
    const moss=mix(v===1?0x578695:0x4a876e,0x9c9c58,R());
    const strata=[
      [-.10,.87,0x243e44],[.21,.85,light(rock,.7)],
      [.28,.72,light(rock,.55)],[.49,.91,light(rock,1.05)],
      [.61,.75,light(rock,.67)],[.85,.93,mix(rock,moss,.48)],[.96,.72,moss]
    ];
    const rings=[];
    for(let j=0;j<strata.length;j++){
      const [height,size,col]=strata[j],row=ring(n,a=>{
        const radius=r*(size+.106*cos(3*a+phi)+.087*sin(5*a+phi)+.12*(R()-.5));
        const Y=j===0?-.19:h*(height+.07*cos(a+phi)+.063*sin(a*4+phi)+.073*(R()-.5));
        return plus(base,radius*cos(a)+h*height*lean,Y,.91*radius*sin(a));
      });
      rings.push(row);
      if(j===0)continue;
      if(low&&(j===1||j===3))continue;
      const prev=low&&(j===2||j===4)?j-2:j-1;
      const before=rings[prev],bottom=strata[prev][2];
      for(let i=0,k=n-1;i<n;k=i++){
        const shade=.8+R()*.29,tint=R()>.87?0xab4466:col;
        g.quad(before[k],row[k],row[i],before[i],light(bottom,shade),light(tint,shade),light(col,shade),light(bottom,shade*.88));
      }
    }
    const summit=radial(base,h*lean,0,h*.98);
    disk(rings[6],summit,moss,light(moss,1.12));
    if(full&&h>1)g.solid(x-.56*r,0,z-.56*r,x+.56*r,h*.87,z+.56*r);
    const side=Math.sign(x);
    const sites=[
      [summit,1.55,.94],
      [rings[5][Math.round(n*.25)],PI*.5,.91],
      [rings[low?4:3][Math.round(n*(side<0?.40:.105))],side<0?2.52:.62,.81],
      [rings[5][Math.round(n*(side<0?.10:.405))],side<0?.62:2.52,.79],
      [rings[5][Math.round(n*.75)],4.73,.76],
      [rings[2][Math.floor(n*.24)],1.49,.65]
    ];
    kinds.forEach((k,i)=>{
      if((low&&i>=4)||(!full&&i===2&&(low||seed===19)))return;
      const [p,a,w]=sites[i];
      const s=w*(k===3?1.04:1)*Math.min(r*1.24,full?2.05:1.21);
      const anchor=i?lerp(p,base,.042):p;
      bloom(k,anchor,a,s,id+i*119);
    });
    // Short eelgrass roots and quieter mats of growth beneath the branches.
    const Q=rng(id*53+141);
    for(let i=0;i<(low?2:3);i++){
      const a=(i+.4)*TAU/5;
      const center=radial(base,r*(.94+.17*Q()),a,0);
      grass(center,Math.min(r*.71,.78)*(.73+.55*Q()),Q);
    }
  }
  if(full){
    // Rise behind the sand channel. The outer heads break the skyline into
    // two unequal ridges, opening to a second, deeper pool behind the chest.
    const high=v===1;
    head(-5.94,-5.1,2.66,high?2.65:4.93,1,high?[0,3,2,1,0,1]:[3,1,0,2,3,1]);
    head(5.45,-5.8,2.74,high?4.93:3.65,2,high?[3,0,1,2,0,1]:[0,3,1,2,1,1]);
    head(-9.14,-3.8,2.16,high?4.68:2.5,3,[0,2,3,1]);
    head(9.3,-2.9,2.34,high?2.96:4.72,4,[3,0,2,1]);
    head(-4.58,-1.18,1.53,high?1.35:2.02,5,[2,1,0,3]);
    head(4.89,-.58,1.88,high?2.9:1.63,6,[1,2,3,0]);
    head(-7.95,1.9,2.27,high?2.04:3.46,7,[3,1,2,0]);
    head(8.13,2.8,2.08,high?3.88:2.57,8,[0,3,1,1]);
    head(-3.2,2.45,.96,.38,9,[high?2:0,1]);
    head(3.34,3.45,.92,.48,10,[high?0:2,1]);
    head(-4.65,5.86,1.7,1.21,11,[1,3,2]);
    head(5.24,6.16,1.39,.79,12,[3,0,2]);
    head(-3.85,8.58,1.08,.55,13,[0,2]);
    head(4.96,8.75,1.07,.42,14,[1,2]);
  }else{
    const cave=mode==='cave';
    head(-3.37,2.45,.91,.42,5,[v===1?2:0,1]);
    head(3.81,3.28,1.11,.46,9,[v===1?0:2,1]);
    head(-4.48,5.46,1.47,.85,15,[3,1,2]);
    head(5.56,6.27,1.34,.81,19,[1,0,2]);
    head(-3.23,8.43,.91,.35,21,[2,0]);
    head(4.41,8.86,.94,.43,23,[3,2]);
    head(cave?-6.1:6.3,-4.9,1.17,.62,25,[1]);
  }
  const R=rng(50876+v);
  for(let i=0;i<(full?(low?10:17):(low?4:11));i++){
    const x=(i%2?-1:1)*(2.55+R()*2),z=(full?-7:.8)+R()*(full?16:8);
    grass([x,0,z],.31+.48*R(),R);
  }
  g.bend=0;
}
