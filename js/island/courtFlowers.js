// Bougainvillea. Local +Z points into the bed, and each cane grows over
// the front lip before gravity draws it down the face of the stonework.
const {sin,cos,hypot,PI}=Math;
const leaves=[0x335726,0x407336,0x335e33,0x366535,0x576e2f,0x41663f,0x637735];
const shade=[0x184432,0x30572a,0x315c35,0x204a29,0x274d23];
const newGrowth=[0x52852e,0x67a33c,0x729536,0x789a38];
const flowers=[
  [0xbf0f50,0xef246e,0xfd5085,0xe12b60,0xff7a98],
  [0x9c1458,0xd01271,0xee3487,0xea2b79,0xff65aa],
  [0xb41649,0xe62d5f,0xf94874,0xff6062,0xff8a8b],
];
const cross=([a,b,c],[u,v,w])=>[b*w-c*v,c*u-a*w,a*v-b*u];
function unit([a,b,c]){
  const d=1/hypot(a,b,c);
  return [a*d,b*d,c*d];
}

// The same seed selects branch lengths, attachment points and flower
// colours on both detail levels. Leaf UVs run from petiole to apex.
export function addVine(g,x,y,z,yaw,width,drop,seed,low){
  const cs=cos(yaw),sn=sin(yaw),scale=Math.max(.68,Math.min(1.3,width/1.35));
  let state=((65537*seed)|0)^0x7ea558ab;
  const rnd=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const pick=a=>a[Math.floor(rnd()*a.length)];
  const colour=pick(flowers),longest=Math.floor(3*rnd());
  const seedBase=state;
  const reset=i=>{state=(seedBase^Math.imul(i,0x605146a7))>>>0;};
  const at=([s,h,o],u=.5,v=.5)=>[x+cs*s+sn*o,y+h,z-sn*s+cs*o,u,v];

  // Mulch is tucked below the coping and crowned between the canes.
  // Keep its ends inset so it never hangs over a narrow stair planter.
  const rim=(i,j)=>{
    const s=i/6;
    const depth=[.06,.17,.285][j], arch=Math.sin(Math.PI*s);
    return at([(s-.5)*width*.97,-.033+arch*(j===1?.083:.049),depth],s,j*.5);
  };
  for(let i=0;i<6;i++)for(let j=0;j<2;j++)
    g.quad(rim(i,j),rim(i,j+1),rim(i+1,j+1),rim(i+1,j),j?0x473729:0x4e402d,'bark');

  // One fine ribbon for each section of cane. The connected nodes also
  // locate the leaf bases and the axillary clusters on the flowers.
  function cane(a,b,r,w){
    const d=unit(cross([b[0]-a[0],b[1]-a[1],b[2]-a[2]],[.24,.51,-1]));
    const p=(a,r,u,t)=>at([a[0]+d[0]*r,a[1]+d[1]*r,a[2]+d[2]*r],u,t);
    g.quad(p(a,-r,0,0),p(a,r,1,0),p(b,w,1,1),p(b,-w,0,1),r>.006?0x634532:0x4b5728,'wood');
  }

  // A shallow fold across a blade catches reflected light at the midrib.
  // The two shoulders have unequal heights and a small twist at the tip.
  function blade(o,d,r,n,len,w,fold,bend,tint,kind,steps=4){
    const p=(u,v,h)=>{
      const a=(u-.5)*w,b=v*len,c=h*len;
      return at([o[0]+a*r[0]+b*d[0]+c*n[0],o[1]+a*r[1]+b*d[1]+c*n[1],
        o[2]+a*r[2]+b*d[2]+c*n[2]],u,v);
    };
    const root=p(.5,0,0),tip=p(.398+.25*rnd(),1,bend),a=p(0,.33+.2*rnd(),fold),
      b=p(1,.39+.21*rnd(),fold*(.6+.4*rnd()));
    if(low||steps===2){
      g.tri(root,b,tip,tint,kind);g.tri(root,tip,a,tint,kind);
      return;
    }
    // A lifted centre rib and graduated shoulders give the leaf a
    // continuous silhouette. The smaller outer leaves use a shorter strip.
    const flower=kind==='bloom', raised=flower?.142:.014;
    const mid=p(.5,.46,raised);
    if(len<.115&&steps<6){
      g.tri(root,b,mid,tint,kind);g.tri(root,mid,a,tint,kind);
      g.tri(mid,b,tip,tint,kind);g.tri(mid,tip,a,tint,kind);
      return;
    }
    const l=p(.154,.741,fold*.8+bend*.25),q=p(.89,.68,fold*.61+bend*.25);
    const e=p(.136,.158,fold*.52),f=p(.874,.176,fold*.56);
    g.tri(root,f,mid,tint,kind);g.tri(root,mid,e,tint,kind);
    g.tri(e,mid,a,tint,kind);g.tri(f,b,mid,tint,kind);
    g.quad(mid,b,q,tip,tint,kind);g.quad(mid,tip,l,a,tint,kind);
  }

  function leaf(o,dx,dy,dz,len,bank,steps=4){
    const d=unit([dx,dy,dz]),r=unit(cross(d,[rnd()*.88-.44,.66+rnd()*.42,-.81]));
    const n=cross(r,d),l=len*scale*(low?1.16:1)*(.93+.14*rnd());
    blade(o,d,r,n,l,l*(.62+.24*rnd()),-.056-.069*rnd(),-.083-.133*rnd(),pick(bank),'leaf',steps);
  }

  // Three translucent-looking coloured bracts cup a white tubular flower.
  // Outer bracts point in different directions so a spray also reads from above.
  function floret(o,len,turn,pitch){
    const ca=cos(turn),sa=sin(turn),cp=cos(pitch),sp=sin(pitch);
    const n=[sa*cp,sp,-ca*cp],phase=rnd()*2*PI, l=len*scale*(low?1.16:1);
    for(let k=0;k<3;k++){
      const a=phase+2*k*PI/3+.24*(rnd()-.5),s=sin(a),c=cos(a);
      const d=[ca*c-sa*sp*s,cp*s,sa*c+ca*sp*s];
      const r=[-ca*s-sa*sp*c,cp*c,-sa*s+ca*sp*c];
      const h=l*(.84+.31*rnd()),tint=colour[(rnd()*3|0)+(s>.55?2:s<-.19?0:1)];
      blade(o,d,r,n,h,(.88+.25*rnd())*h,.31+.15*rnd(),.21+.35*rnd(),tint,'bloom',k!==1&&len>.1?6:4);
    }
    // Folded white corolla with a butter-yellow base.
    const p=(a,t,w)=>{
      const h=w*cos(a),v=w*sin(a);
      return at([o[0]+l*(h*ca-v*sa*sp+t*n[0]),o[1]+l*(v*cp+t*n[1]),
        o[2]+l*(h*sa+v*ca*sp+t*n[2])],.5+h,.5+v);
    };
    const a=p(phase,.333,.123),b=p(phase-2.1,.34,.134),c=p(phase+2.1,.32,.123);
    if(!low)g.tri(a,b,c,0xfffee5,'bloom');
    g.tri(at(o),b,c,0xffedbb,'bloom');
  }

  for(let i=0;i<3;i++){
    reset(1+i);
    const h=(.133+.097*rnd())*scale,centre=(i-1)*width*.282;
    const s=centre+(rnd()-.5)*width*.059,sign=rnd()<.5?1:-1;
    const radius=scale*(.099+.034*rnd());
    const root=[s,-.045,.17],heel=[s+.032*sign,h*.71,.163];
    const top=[s+.074*sign,h+.053,.105],lip=[s,h*.83,-.092],neck=[s-sign*.038,.017,-radius];
    cane(root,heel,.015,.012);cane(heel,lip,.012,.009);cane(heel,top,.009,.006);
    cane(lip,neck,.009,.008);
    // Broad shaded leaves fill the back of the bed behind the upright shoots.
    for(let j=0;j<6;j++){
      if(low&&j%2)continue;
      const a=PI*(j+.18*rnd())/3;
      leaf(heel,cos(a),j%2? .18 : .39,sin(a),.278,j%2?shade:leaves);
      if(!low&&j<3)leaf(heel,cos(a+.81),.34,sin(a+.81),.225,shade,2);
    }
    for(const side of [-1,1]){
      leaf(lip,side,-.55,-.49,.262,leaves);
      if(!low)leaf(top,side,.51,.23,.228,newGrowth,6);
    }
    // Several offset sprays along the lip leave room for green tips.
    reset(4+i);floret(top,.137,-.2*sign,1.05);
    reset(7+i);floret(lip,.148,.44*sign,.28);
    if(!low){
      const spur=[s+sign*.161,h*.94,.012];
      cane(heel,spur,.006,.004);
      floret(spur,.116,sign*.61,.63);
    }

    reset(i+10);
    const run=drop*(i===longest? .94 : .36+.39*rnd());
    const m=low?2:i===longest?5:3;
    const turn=.48+1.09*rnd(),drift=sign*(.064+.12*rnd())*scale;
    let prev=neck;
    for(let j=0;j<m;j++){
      const t=(j+1)/m, u=j/m;
      const end=[s+drift*t+sign*.063*sin(t*8+turn),.017*(1-t)-run*t,
        -radius-.04*sin(t*PI)-.027*sin(turn+t*7)];
      cane(prev,end,.0076-.0049*u,.0076-.0049*t);
      for(const side of [-1,1])leaf(prev,side,-.25-.92*rnd(),-.13-rnd()*.66,
        (.181-.078*u)*(low?1.22:1),j===m-1?newGrowth:leaves);
      if(!low)leaf(prev,(rnd()-.5)*.82,-1,-.24,.197-.096*u,shade,2);
      if(j===(i===longest?1:0))floret(prev,.103,sign*.54,.14);
      if(!low&&i===longest&&j===3)floret(prev,.069,-sign*.49,-.06);
      prev=end;
    }
    if(!low)leaf(prev,.21*sign,-1,-.11,.078,newGrowth);
  }
}
