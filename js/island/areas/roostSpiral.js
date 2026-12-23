// Step numbers are measured from the shoreward radial seam. The first
// 12-degree sector is already one riser up and the last exits due east.
const pitch=.192, N=90, angle=2*Math.PI/30, inner=1.88, outer=4.80;
const oak=[0xaa7145,0x995f36,0xb67b47,0xaa6e40,0x965b31,0x9e663b,0xb27142];
const teak=0x84502d,rose=0x552e1f,tar=0x332823,iron=0x313234,bronze=0xa16a31,
  brass=0xd29a46,light=0xffcb70,rope=0xb48a58,salt=0xf9d997;
const {sin,cos}=Math;
const polar=(i,r,h,t=0)=>[sin(i*angle)*r+cos(i*angle)*t,h,cos(i*angle)*r-sin(i*angle)*t];

// Two waist-high retreats connect to different windings. Geometry, guard
// rails, floor and musket cover all read the same measured sections.
export const lookouts=[[-1,21],[1,36]].map(([sign,start])=>{
  const y=(start+2)*pitch;
  const rail=(x,z,w,d,h)=>[sign*x,sign*z,w,d,0,y-.05,y+h];
  return {sign,start,y,rails:[
    rail(6.37,-1.45,3.82,.17,.86),rail(6.37,1.45,3.82,.17,.86),
    rail(8.20,-.69,.18,1.39,.58),rail(8.20,.72,.24,1.45,2.04)
  ]};
});
const openTread=i=>lookouts.some(p=>i>=p.start&&i<p.start+3);
function lookoutArt(P,p,palette,low,far){
  const {sign:s,y,rails}=p,{box:B,rod:R}=P;
  const boards=far?1:low?6:12;
  for(let i=0;i<boards;i++){
    const a=i/boards,b=(i+1)/boards;
    const z=3.04*((a+b)/2-.5);
    const start=Math.sqrt(4.78**2-z*z);
    B('wood',oak[i%oak.length],s*(8.31+start)/2,y-.085,z,8.31-start,.17,3.04/boards-.005);
  }
  for(const d of [-1,1]){
    B('wood',rose,s*6.37,y-.26,d*1.27,3.87,.21,.22);
    R('wood',teak,[s*2.93,y-1.94,d*1.26],[s*7.91,y-.28,d*1.26],.133,far?4:7);
    B('wood',teak,s*8.20,y+.38,d*1.45,.21,1.22,.21);
    if(!far)B('brass',brass,s*8.20,y+.967,d*1.45,.238,.076,.238);
  }
  for(const [x,z,w,d,,lo,hi] of rails){
    const h=hi-lo;
    B('wood',teak,x,(lo+hi)/2,z,w,h,d);
    B('wood',oak[2],x,hi-.037,z,w+.045,.084,d+.052);
    if(far)continue;
    B('paint',palette.enamel,x,hi-.167,z,w+.012,.117,d+.013);
    if(h>1.9){
      for(let i=-2;i<=2;i++)B('wood',oak[i+2],x,y+.9,z+i*.273,w+.03,1.77,.264);
      for(const k of [.23,1.64])B('iron',iron,x,y+k,z,w+.074,.083,d+.014);
      P.crest(x+s*.17,y+1.017,z,.851,salt,palette.enamel,s*Math.PI/2);
    }
  }
  B('wood',rose,s*8.2,y-.241,0,.27,.332,3.036);
  B('paint',palette.team,s*8.35,y-.241,0,.055,.177,3.02);
  if(!far){
    B('paint',palette.enamel,s*5.14,y+.009,0,.125,.018,2.68);
    for(const d of [-1,1])B('brass',brass,s*5.14,y+.015,d*.915,.145,.021,.25);
  }
}

export function roostSpiral(P,{low=false,far=false,palette}={}){
  for(const p of lookouts)lookoutArt(P,p,palette,low,far);
  const Q=P.quad,T=P.tri,R=P.rod,B=P.box,fine=!low&&!far;
  const {enamel,silk}=palette;
  const timber=(i,r,y,w,h,d,col,kind='wood',tilt=0)=>B(kind,col,...polar(i,r,y),w,h,d,i*angle,tilt);
  // Each block is self-supporting, with closed undersides so the next
  // flight reads as a real structure when viewed from below.
  function tread(i){
    const y0=i*pitch,y=(i+1)*pitch,j=i+1;
    const p=(s,r,h)=>polar(s,r,h);
    const a=p(i,inner,y),b=p(i,outer,y),c=p(j,outer,y),d=p(j,inner,y);
    const e=p(i,inner,y0),f=p(i,outer,y0),g=p(j,outer,y0),h=p(j,inner,y0);
    const wood=oak[(i*13+Math.floor(i/4))%oak.length];
    if(fine){
      // Three full-width cuts give each tread an eased nose, two
      // wedge-shaped planks and a dark caulking line without a gap.
      const edge=s=>[p(i+s,inner,y),p(i+s,outer,y)];
      const [u,v]=edge(.048),[w,x]=edge(.502),[z,k]=edge(.521);
      Q(i%5?'wood':'brass',i%5?0xbd8656:brass,a,b,v,u);
      Q('wood',wood,u,v,x,w);
      Q('wood',tar,w,x,k,z);
      Q('wood',oak[(i*19+4)%oak.length],z,k,c,d);
      for(const r of [2.334,4.378])for(const s of [.231,.755]){
        const q=i+s,l=.032,at=y+.003;
        Q('iron',iron,polar(q,r-l,at),polar(q,r,at,-l),polar(q,r+l,at),polar(q,r,at,l));
      }
    }else Q('wood',wood,a,b,c,d);
    Q('wood',teak,e,f,b,a);
    Q('wood',rose,f,g,c,b);
    Q('wood',tar,e,h,g,f);
    if(far)return;
    Q('wood',teak,h,e,a,d);
    Q('wood',rose,g,h,d,c);
    if(fine||i%5===0){
      const u=i-.003;
      Q(i%5?'wood':'brass',i%5?oak[0]:brass,p(u,inner,y-.067),p(u,outer,y-.067),p(u,outer,y-.029),p(u,inner,y-.029));
    }
  }

  // Helical band. Identical section points at the ends of neighboring
  // sectors prevent the handrail and stringer joints from opening up.
  function face(i,r1,h1,r2,h2,col,kind='wood',sag=0){
    const v=q=>q*pitch-sag*((q%3)*(3-q%3))*.5;
    const a=v(i),b=v(i+1);
    Q(kind,col,polar(i,r1,a+h1),polar(i+1,r1,b+h1),polar(i+1,r2,b+h2),polar(i,r2,a+h2));
  }
  function beam(i,r,w,h0,h1,col,bottom=false){
    const a=r-w,b=r+w;
    face(i,b,h0,b,h1,col);
    if(far)return;
    face(i,a,h1,a,h0,col);
    if(!bottom||fine)face(i,b,h1,a,h1,col);
    if(!bottom||fine)face(i,a,h0,b,h0,col);
    if(i===0||i===N-1){
      const j=i===0?i:N, y=j*pitch;
      const A=polar(j,a,y+h0),C=polar(j,b,y+h1),D=polar(j,a,y+h1),E=polar(j,b,y+h0);
      if(i===0)Q('wood',col,A,E,C,D);else Q('wood',col,A,D,C,E);
    }
  }
  function stringers(i){
    beam(i,4.678,.153,-.387,.017,far?enamel:teak,true);
    if(far)return;
    if(!low)beam(i,2.022,.138,-.387,-.033,rose,true);
    face(i,4.835,-.311,4.835,-.160,enamel,'paint');
    face(i,4.835,-.358,4.835,-.311,bronze,'copper');
    if(fine)face(i,4.835,-.083,4.835,-.033,tar);
  }
  function ropes(i,r,y){
    const w=.028,drop=.074;
    if(low){
      face(i,r,y-w,r,y+w,rope,'rope',drop);
      return;
    }
    face(i,r,y-w,r+w,y,rope,'rope',drop);
    face(i,r+w,y,r,y+w,rope,'rope',drop);
    face(i,r,y+w,r-w,y,0xc29f70,'rope',drop);
    face(i,r-w,y,r,y-w,0x947147,'rope',drop);
  }
  // Radial outriggers and inclined knees carry the weight to the trunk.
  // The steepest knee still clears the flight below it by over 3 metres.
  function bracket(i){
    const a=i+.34,y=i*pitch;
    timber(a,3.25,y-.32,.211,.209,3.04,rose);
    const height=Math.min(1.644,.496+y*.46),run=2.556,rx=-Math.atan2(height,run);
    timber(a,3.034,y-.366-height*.5,.196,.201,Math.hypot(run,height),teak,'wood',rx);
    if(!fine)return;
    timber(a,4.357,y-.317,.227,.224,.131,iron,'iron');
    timber(a,2.13,y-.322,.235,.241,.206,bronze,'brass');
    timber(a,3.034-run*.328,y-.366-height*.828,.207,.222,.105,iron,'iron',rx);
  }
  function post(i,r){
    const y=i*pitch;
    if(far){
      const p=(t,u)=>polar(i,r,y+u,t);
      Q('wood',rose,p(-.089,-.113),p(.089,-.113),p(.089,1.134),p(-.089,1.134));
      return;
    }
    timber(i,r,y+.453,.164,1.418,.161,teak);
    timber(i,r,y+.765,.178,.185,.179,i%6?rose:enamel,i%6?'wood':'cloth');
    if(fine){
      timber(i,r,y+.162,.177,.128,.178,iron,'iron');
      timber(i,r,y+1.134,.191,.068,.191,bronze,'brass');
      if(i%6===0)timber(i,r,y+.855,.186,.037,.189,brass,'brass');
    }
  }
  function lantern(i){
    const y=i*pitch;
    // Keep the outside rail entirely free for jumping.
    const r=1.99,v=h=>polar(i,r,y+h);
    if(far){timber(i,r,y+1.44,.207,.491,.207,light,'light');return;}
    const n=low?5:8;
    R('brass',bronze,v(1.158),v(1.265),.124,n,.188);
    R('light',light,v(1.265),v(1.556),.113,n,.149);
    R('copper',brass,v(1.556),v(1.74),.207,n,.053);
    if(fine){
      R('iron',iron,v(1.544),v(1.592),.21,n);
      R('iron',iron,v(1.74),v(1.804),.054,6);
      for(let j=0;j<4;j++){
        const a=j*Math.PI*.5+Math.PI*.25;
        R('iron',iron,polar(i,r+.135*cos(a),y+1.239,.135*sin(a)),
          polar(i,r+.162*cos(a),y+1.569,.162*sin(a)),.013,4);
      }
    }
    P.lamp(...v(1.425),.74);
  }
  // Short leeward swallowtails hang outside the spiral, above head
  // height for the climber one turn down. The two folded hems are gold.
  function pennant(i){
    const y=i*pitch;
    const pt=(x,h,r=.906)=>polar(i,4+r,y+h,x);
    if(!far){
      timber(i,4.796,y+.78,.086,.079,.239,bronze,'brass');
      timber(i,4.904,y+.783,.833,.078,.075,teak);
    }
    for(const s of [-1,1]){
      const edge=s*.361;
      const a=pt(0,.771),b=pt(edge,.771),c=pt(edge,-.676,.929),d=pt(0,-.357,.933);
      Q('cloth',s>0?silk:enamel,b,a,d,c);
      if(far)continue;
      const at=(x,h)=>pt(x,h,.943);
      Q('cloth',brass,at(edge,-.583),at(0,-.269),at(0,-.304),at(edge,-.619));
      if(fine)Q('cloth',bronze,at(edge,.726),at(edge-.027*s,.726),at(edge-.027*s,-.57),at(edge,-.6));
    }
    if(!far)P.crest(...pt(0,.242,.951),.549,salt,enamel,i*angle);
  }
  for(let i=0;i<N;i++){
    tread(i);
    stringers(i);
    if(!far){
      // The continuous inlay leads to the deck. Ivory chevrons point uphill.
      const y=(i+1)*pitch+.007;
      Q('paint',silk,polar(i,2.54,y),polar(i,2.69,y),polar(i+1,2.69,y),polar(i+1,2.54,y));
      if(i%5===1)for(const d of [-1,1]){
        const arrow=(s,r)=>polar(i+s,3.37+d*r,y+.002);
        Q('paint',salt,arrow(.23,.34),arrow(.43,.34),arrow(.84,0),arrow(.64,0));
      }
    }
    if(i%3===0&&(!far||i%6===0)){
      if(far)timber(i+.34,3.25,i*pitch-.31,.226,.213,3.04,rose);
      else bracket(i);
    }
    for(const r of [1.99,4.68]){
      if(r>4&&openTread(i))continue;
      beam(i,r,.074,.954,1.086,oak[3]);
      if(!far)ropes(i,r,.607);
    }
    if(!far&&!openTread(i))ropes(i,4.68,.369);
  }
  for(let i=0;i<=N;i+=3){
    post(i,1.99);post(i,4.68);
    if(i%15===0)lantern(i);
    if(i%15===9)pennant(i);
  }
}
