// Fishing supply, local to the boathouse. The separate journal prompt is
// outside on the porch, and the rod/scuba fitting aisle remains open.
const bench=[0,-3.04,5.05,1.09], rodBay=[-3.69,-3.15,2.04,.88], diveBay=[3.69,-3.15,2.04,.88];
export const gillyFittings=[bench,rodBay,diveBay,[-4.41,.45,.78,4.95],[4.54,.45,.54,4.95]];
const ink=0x201b1b,walnut=0x502716,teak=0x904920,honey=0xc37d43,rust=0xa13827,
  red=0xbd3528,coral=0xeb6448,oldGold=0xae7029,brass=0xe1a64e,gilt=0xffdf89,
  ivory=0xffe5ae,linen=0xefd6a4,storm=0x243e46,teal=0x196364,lagoon=0x2c9190,
  dark=0x102b33,black=0x151a1c,steel=0x657479,pewter=0xbbcbbe,seaglass=0x68d8ce;
const {PI,sin,cos}=Math,tau=2*PI,both=[-1,1];

export function gillyTackle(P,{low=false,far=false}={}){
  const B=P.box,Q=P.quad,T=P.tri,R=P.rod,fine=!low&&!far;
  const N=fine?16:8;
  for(const [x,z,w,d] of gillyFittings){
    const h=z===bench[1]?1.038:z===rodBay[1]?.359:.864;
    B('wood',walnut,x,h/2,z,w-.061,h,d-.055);
    B('wood',honey,x,h+.044,z,w,.088,d);
    if(!far)B('wood',ink,x,.065,z,w-.014,.13,d-.021);
  }
  if(far){
    B('paint',teal,0,2.755,-3.56,4.65,1.783,.144);
    B('brass',brass,-1.65,1.408,-2.977,.526,.57,.53);
    B('iron',dark,3.702,1.114,-3.186,1.367,1.27,.555);
    for(let i=-2;i<=2;i++)B('wood',honey,-3.694+i*.351,1.94,-3.064,.055,3.14,.058);
    return;
  }
  function upright(k,c,x,y,z,r,h,n=6,t=r){R(k,c,[x,y,z],[x,y+h,z],r,n,t);}
  function button(k,c,x,y,z,r,d,n=8){R(k,c,[x,y,z],[x,y,z+d],r,n);}
  function face(k,c,x,y,z,w,h){
    Q(k,c,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]);
  }
  function panel(x,y,z,w,h,c){
    face('paint',c,x,y,z,w,h);
    for(const d of both){
      face('brass',brass,x,y+d*(h/2-.037),z+.003,w-.059,.017);
      face('brass',brass,x+d*(w/2-.037),y,z+.003,.017,h-.057);
    }
  }
  function ring(k,c,x,y,z,rx,ry,t,n=N){
    const at=(i,b)=>[x+(rx-b)*cos(tau*i/n),y+(ry-b)*sin(tau*i/n),z];
    for(let i=0;i<n;i++)Q(k,c,at(i,0),at(i+1,0),at(i+1,t),at(i,t));
  }
  function lathe(k,x,y,z,profile,n=N){
    const at=(i,j)=>[x+profile[j][1]*sin(tau*i/n),y+profile[j][0],z+profile[j][1]*cos(tau*i/n)];
    const last=profile.length-1;
    for(let i=0;i<n;i++){
      for(let j=1;j<=last;j++){
        const c=profile[j][2];
        Q(k,c,at(i,j-1),at(i+1,j-1),at(i+1,j),at(i,j),.897+.094*cos((i+.5)*tau/n));
      }
      T(k,profile[last][2],at(i,last),at(i+1,last),[x,y+profile[last][0],z]);
    }
  }
  // Lacquered dorado mounted forward of an oval plaque, with a raised
  // spined dorsal and a sweeping crescent-shaped tail.
  {
    const y=2.909,z=-3.383,n=fine?48:22;
    const p=i=>[2.412*cos(tau*i/n),y+1.107*sin(tau*i/n),z];
    for(let i=0;i<n;i++){
      const a=p(i),b=p(i+1);
      T('velvet',dark,[0,y,z],a,b);
      Q('wood',walnut,b,a,[a[0],a[1],-3.685],[b[0],b[1],-3.685]);
    }
    ring('wood',teak,0,y,z+.007,2.412,1.107,.137,n);
    ring('brass',brass,0,y,z+.013,2.396,1.091,.041,n);
    ring('brass',gilt,0,y,z+.014,2.263,.958,.017,n);
    const spine=[[-1.514,-.01,.051,.046],[-1.444,.052,.249,.117],[-1.317,.088,.346,.169],
      [-1.106,.086,.414,.199],[-.818,.071,.433,.211],[-.39,.036,.417,.211],
      [.187,-.018,.34,.169],[.657,-.053,.241,.121],[1.12,-.049,.138,.079],[1.481,-.024,.087,.048]];
    const waterline=-3.138,m=fine?12:8;
    const flank=(s,j)=>{
      const [x,cy,r,a]=spine[s],t=tau*j/m;
      return [x,y+cy+r*cos(t),waterline+a*sin(t)];
    };
    const colors=[0x115168,0x247870,0x54af8b,0xc9ce50,0xf2bc3d,0xf5d779,0xded8ba];
    for(let s=1;s<spine.length;s++)for(let j=0;j<m;j++){
      const h=Math.round(Math.min(j+.5,m-j-.5)*12/m-.5);
      Q('fish',colors[h],flank(s-1,j),flank(s,j),flank(s,j+1),flank(s-1,j+1));
    }
    for(const i of [0,spine.length-1])for(let j=0;j<m;j++)
      T('fish',honey,flank(i,j),flank(i,j+1),[spine[i][0],y+spine[i][1],waterline]);
    const fin=(a,b,c,col,t=0)=>T('fish',col,...[a,b,c].map(([u,v])=>[u,y+v,waterline+t]));
    const ridge=i=>{
      const [u,v,r]=spine[i];return [u,y+v+r+.085+.16*(1-i/9),waterline+.013];
    };
    for(let i=3;i<9;i++){
      Q('fish',i%2?teal:0x248c91,flank(i,0),flank(i+1,0),ridge(i+1),ridge(i));
      if(fine)R('fish',seaglass,flank(i,0),ridge(i),.012,4,.003);
    }
    T('fish',lagoon,flank(1,0),flank(3,0),ridge(3));
    for(const s of both){
      fin([1.408,.051*s],[1.824,.496*s],[1.678,.182*s],brass);
      fin([1.408,.051*s],[1.678,.182*s],[1.597,-.016],0xe4b12d);
      fin([1.359,-.081*s],[1.408,.051*s],[1.597,-.016],0xc39e2d);
    }
    fin([-.27,-.34],[.736,-.27],[.924,-.414],0xca9c3a);
    fin([-.966,.025],[-.767,.048],[-.309,-.215],0x136477,.221);
    fin([-.966,.025],[-.135,-.123],[-.309,-.215],0x20918e,.222);
    button('brass',gilt,-1.244,y+.156,-2.991,.091,.059,N);
    button('glass',black,-1.244,y+.156,-2.929,.066,.016,N);
    button('glass',ivory,-1.265,y+.181,-2.911,.015,.007,6);
    if(fine){
      for(let i=0;i<5;i++){
        const cheek=j=>[-1.10+.109*sin(PI*j/5),y+.235-j*.096,-2.929-.036*Math.abs(j-2.5)];
        R('fish',oldGold,cheek(i),cheek(i+1),.015,5);
      }
      for(let i=3;i<9;i++)for(let j=0;j<3;j++){
        const [x,cy,r,depth]=spine[i],h=cy+.253*r*(j-1);
        for(let a=0;a<2;a++){
          const u=x-.095+a*.128+.043*(j%2);
          face('fish',j===0?0x43774a:0xc4f1d3,u,y+h,waterline+depth+.009,.039,.024);
        }
      }
      R('iron',dark,[-1.495,y-.028,-3.083],[-1.283,y-.068,-2.971],.014,5);
    }
    B('wood',walnut,0,1.93,-3.329,1.832,.303,.16);
    P.sign('GOLDEN DORADO',0,1.929,-3.238,1.74,.237,gilt,teal);
  }
  // Inlaid teak sales desk and split leather ledger.
  {
    const f=-2.519;
    for(const s of both){
      B('wood',teak,0,.573+s*.431,f,5.042,.094,.089);
      B('brass',oldGold,0,.573+s*.376,f+.04,5.004,.024,.04);
      const x=s*1.955;
      panel(x,.574,f+.014,.914,.714,teal);
      P.crest(x,.574,f+.024,.615,ivory,teal);
      for(const a of [1.443,2.445]){
        B('wood',honey,a*s,.566,f,.125,.792,.10);
        if(fine)for(const d of both)
          B('brass',brass,a*s,.566+.276*d,f+.058,.071,.071,.019,0,0,PI/4);
      }
    }
    panel(0,.574,f+.017,2.729,.718,dark);
    P.sign('RODS & SCUBA',0,.565,f+.032,2.548,.513,gilt,teal);
    B('velvet',rust,-.119,1.143,-2.793,.798,.034,.455);
    for(const s of both){
      const x=-.119+s*.187;
      B('cloth',linen,x,1.208,-2.793,.359,.079,.415,0,0,-s*.095);
      if(fine)for(let i=0;i<6;i++){
        const v=-2.948+i*.06;
        B('shadow',i?teak:rust,x,1.251,v,i===5?.169:.266,.004,i===0?.016:.007,0,0,-s*.095);
      }
    }
    B('cloth',red,-.12,1.236,-2.693,.033,.007,.38);
    B('cloth',red,-.12,1.162,-2.503,.033,.149,.005);
    lathe('brass',.738,1.127,-2.841,[[0,.175],[.036,.174,oldGold],[.041,.14,ink],
      [.089,.128,gilt],[.139,.095,brass],[.158,.038,gilt]]);
    upright('brass',oldGold,.738,1.285,-2.841,.025,.063);
    upright('brass',gilt,.738,1.341,-2.841,.046,.02);
  }
  // Copper hardhat with an elliptical mantle, porthole lugs, grille and
  // side inspection lenses. Distinct from the compressed-air sets opposite.
  {
    const x=-1.603,y=1.127,z=-2.976;
    B('wood',walnut,x,y+.054,z,1.06,.106,.818);
    B('brass',brass,x,y+.082,z+.412,.421,.047,.016);
    const a=y+.106;
    const hat=[[0,.458],[.062,.437,oldGold],[.107,.304,0xbb5c2d],[.134,.339,brass],[.172,.33,gilt],
      [.197,.292,oldGold],[.313,.349,0xab5125],[.502,.375,0xc26b35],[.688,.308,0xd08042],
      [.767,.204,0xe2924b],[.801,.086,0xd98647],[.819,.036,brass]];
    lathe('copper',x,a,z,hat,fine?22:11);
    const py=a+.424;
    for(const d of both){
      R('brass',oldGold,[x+.25*d,py,z],[x+.405*d,py,z],.173,fine?12:6);
      R('glass',dark,[x+.403*d,py,z],[x+.414*d,py,z],.128,fine?12:6);
      R('brass',brass,[x+.236*d,a+.558,z],[x+.246*d,a+.688,z],.054,6);
    }
    button('brass',oldGold,x,py,z+.237,.283,.168,N);
    button('brass',gilt,x,py,z+.402,.258,.026,N);
    button('glass',0x173d45,x,py,z+.424,.204,.013,N);
    for(let i=-1;i<2;i++){
      const d=i*.107,h=Math.sqrt(.205*.205-d*d);
      B('brass',brass,x+d,py,z+.441,.015,2*h,.012);
      B('brass',brass,x,py+d,z+.45,2*h,.015,.012);
    }
    if(fine)for(let i=0;i<12;i++){
      const u=tau*i/12;
      button('brass',oldGold,x+.234*cos(u),py+.234*sin(u),z+.428,.013,.021,5);
    }
  }
  // Cork grips, tapered split-cane tips and individual machined reels.
  for(const side of both){
    const x=3.69*side;
    B('wood',teak,x,2.161,-3.601,2.11,3.617,.15);
    panel(x,2.066,-3.515,1.919,3.141,dark);
    for(const d of both){
      B('wood',honey,x+d*.983,2.137,-3.295,.121,3.518,.636);
      B('brass',brass,x+d*.982,2.138,-2.964,.043,3.494,.029);
    }
    B('wood',walnut,x,3.726,-3.196,2.106,.475,.916);
    P.sign(side<0?'RODS':'DIVING',x,3.727,-2.729,1.92,.396,gilt,side<0?teal:rust);
    B('wood',honey,x,3.996,-3.187,2.167,.119,.96);
    B('brass',brass,x,3.456,-3.18,2.087,.039,.931);
    B('light',0xffce78,x,3.407,-3.027,1.788,.049,.083);
    P.lamp(x,3.317,-2.981,.66);
    face('paint',teal,x,.232,-2.723,1.919,.176);
    if(side===-1){
      for(const h of [.538,2.11]){
        B('wood',teak,x,h,-3.191,1.966,.122,.624);
        B('brass',brass,x,h,-2.874,1.97,.027,.027);
      }
      const n=fine?6:5;
      for(let i=0;i<n;i++){
        const u=x+(i-(n-1)*.5)*(fine?.305:.364),v=-3.03,tip=3.256+(i%3)*.084;
        const c=[brass,coral,pewter,seaglass,red,gilt][i];
        upright('wood',honey,u,.574,v,.054,.482,7,.046);
        upright('iron',steel,u,1.051,v,.043,.32);
        upright('wood',ivory,u,1.367,v,.048,.209,6,.039);
        upright('wood',c,u,1.574,v,.028,tip-1.574,6,.009);
        B('iron',steel,u+.047,1.218,v+.058,.038,.136,.115);
        button('brass',brass,u+.053,1.207,v+.108,.112,.081,fine?12:7);
        button('paint',i%2?teal:rust,u+.053,1.207,v+.19,.087,.013,fine?9:6);
        if(fine){
          for(const cy of [.649,.935,1.057,1.358,1.537,2.267,2.776,tip-.049])
            upright('brass',brass,u,cy,v,cy<1.6?.054:.029,.035,5);
          B('brass',gilt,u+.018,1.232,v+.209,.124,.021,.018,0,0,-.527);
          button('wood',honey,u-.017,1.249,v+.211,.024,.041,6);
          for(let j=0;j<5;j++){
            const a=j*tau/5;
            face('iron',ink,u+.053+.064*cos(a),1.207+.064*sin(a),v+.204,.018,.018);
          }
          for(const cy of [1.688,2.231,2.716,tip-.027]){
            ring('iron',pewter,u+.046,cy,v,.029,.032,.012,7);
            face('iron',steel,u+.027,cy,v,.044,.019);
          }
          R('rope',linen,[u+.046,1.197,v+.078],[u+.046,tip,v],.004,4);
        }
      }
    }else{
      B('wood',teak,x,2.534,-3.188,1.962,.126,.636);
      // Brass manifold, hose loop, depth gauge and harness straps.
      for(const s of both){
        const u=x+.427*s,v=-3.169,col=s>0?0xc3822e:lagoon;
        lathe('iron',u,.455,v,[[0,.231],[.109,.253,black],[.188,.234,black],[1.08,.234,col],
          [1.236,.187,col],[1.303,.097,col],[1.316,.061,steel]],fine?13:8);
        for(const h of [.728,1.298]){
          upright('iron',black,u,h,v,.243,.085,fine?13:8);
          B('brass',brass,u,h+.042,v+.234,.126,.078,.039);
        }
        upright('brass',brass,u,1.768,v,.064,.19);
        R('brass',oldGold,[u-.143,1.87,v],[u+.143,1.87,v],.056,6);
        R('paint',red,[u-.188,1.871,v],[u-.133,1.871,v],.085,6);
        const count=fine?13:6;
        const hose=j=>[u+.134+.238*sin(PI*j/count),1.876+.332*sin(PI*j*2/count)-.73*j/count,v+.308*j/count];
        for(let i=0;i<count;i++)R('iron',black,hose(i),hose(i+1),.027,5);
        button('iron',black,u+.131,1.151,v+.257,.096,.083,9);
        button('paint',ivory,u+.131,1.151,v+.342,.068,.015,9);
        if(fine){
          B('paint',red,u+.118,1.165,v+.363,.055,.013,.008,0,0,-.83);
          face('brass',gilt,u,1.032,v+.236,.226,.208);
          face('paint',dark,u,1.033,v+.239,.187,.173);
          face('paint',ivory,u,1.033,v+.242,.107,.027);
        }
        // Split lens rubber masks hang above their matching air sets.
        B('iron',black,u,2.94,-3.219,.681,.239,.294);
        for(const d of both){
          button('iron',black,u+d*.154,2.916,-3.117,.181,.101,9);
          button('brass',brass,u+d*.154,2.916,-3.014,.155,.049,9);
          button('glass',lagoon,u+d*.154,2.916,-2.961,.123,.017,9);
          if(fine)B('glass',seaglass,u+d*.154,2.933,-2.942,.036,.147,.007,0,0,-.64);
        }
        T('iron',black,[u,2.908,-2.936],[u-.094,2.693,-2.987],[u+.094,2.693,-2.987]);
        B('wood',honey,u,2.708,-3.209,.209,.243,.139);
      }
    }
  }
  // The counter sampler keeps the different painted corks together.
  B('wood',teak,1.683,1.191,-2.973,1.13,.13,.566);
  for(let i=0;i<5;i++){
    const u=1.264+i*.21,y=1.256,v=-2.91+.066*(i%2),d=.146+i%3*.039;
    const c=[teal,red,honey,lagoon,coral][i];
    lathe('paint',u,y,v,[[0,.022],[d*.28,.084,ivory],[d*.67,.084,c],[d,.028,c]],fine?9:6);
    upright('wood',honey,u,y+d,v,.018,.112,5);
    if(fine)upright('paint',red,u,y+d+.074,v,.022,.042,5);
  }
  // The cabinets share the same construction on the east and west walls.
  // Coordinates below run along the wall, upward, then toward the aisle.
  for(const s of both){
    const yaw=-s*PI/2;
    const loc=(u,v,w)=>[s*(4.84-w),v,.45+s*u];
    const box=(k,c,u,v,w,a,b,d,r=0)=>B(k,c,...loc(u,v,w),a,b,d,yaw,0,r);
    const dot=(k,c,u,v,w,r,d,n=6)=>R(k,c,loc(u,v,w),loc(u,v,w+d),r,n);
    const edge=(k,c,u,v,w,u1,v1,w1,r,n=5)=>R(k,c,loc(u,v,w),loc(u1,v1,w1),r,n);
    const stripe=(c,x,y,z,w,h)=>Q('paint',c,loc(x-w/2,y-h/2,z),loc(x+w/2,y-h/2,z),loc(x+w/2,y+h/2,z),loc(x-w/2,y+h/2,z));
    const lip=s<0?.822:.562;
    for(let i=0;i<6;i++)for(const row of [0,1]){
      const u=(i-2.5)*.815,v=.314+row*.334;
      box('wood',i%2===row?teak:0x6e391f,u,v,lip-.026,.771,.298,.051);
      stripe(brass,u,v,lip+.007,.221,.108);
      stripe(linen,u,v+.015,lip+.009,.167,.048);
      if(fine){
        box('iron',ink,u,v-.056,lip+.045,.184,.043,.046);
        for(const d of both)box('brass',brass,u+d*.078,v-.05,lip+.028,.025,.045,.067);
      }
    }
    box('wood',teak,0,2.444,.061,4.91,2.693,.116);
    box('velvet',s<0?dark:0x55271e,0,2.415,.126,4.714,2.439,.025);
    box('wood',teak,0,2.497,.189,.099,2.416,.119);
    for(const d of both){
      box('wood',honey,d*2.371,2.415,.166,.124,2.529,.125);
      box('brass',oldGold,d*2.371,2.415,.233,.041,2.388,.017);
      box('wood',walnut,0,2.439+d*1.188,.173,4.79,.122,.19);
      box('brass',brass,0,2.439+d*1.188,.277,4.733,.033,.018);
      box('wood',teak,0,2.426+d*.625,.194,4.759,.073,.112);
      const u=d*1.184;
      const label=s>0?(d===1?'FINS':'SPOOLS'):(d===1?'LURES':'FLOATS');
      box('paint',teal,u,3.305,.191,2.119,.395,.089);
      P.sign(label,...loc(u,3.31,.244),1.998,.358,ivory,teal,yaw);
      P.crest(...loc(u,1.522,.152),.393,gilt,s<0?teal:rust,yaw);
      for(const dir of both)stripe(brass,u+.622*dir,1.522,.15,.643,.023);
      if(s<0&&d===1){
        // Individual hand-painted spoon lures with a feather skirt and hook.
        for(let i=0;i<5;i++){
          const x=u+(i-2)*.394,col=[brass,lagoon,red,coral,pewter][i],h=2.42+(i%2)*.064;
          dot('brass',gilt,x,2.94,.138,.027,.132);
          edge('rope',linen,x,2.954,.264,x,h+.156,.264,.009,4);
          const pt=(a,b)=>loc(x+a,h+b,.251);
          const oval=[[0,.226],[.083,.154],[.094,.017],[.041,-.132],[0,-.186],[-.063,-.103],[-.086,.092]];
          for(let j=0;j<oval.length;j++){
            T('fish',j<3?col:ivory,pt(...oval[j]),pt(...oval[(j+1)%oval.length]),loc(x,h,.32));
          }
          dot('glass',black,x+.019,h+.117,.292,.019,.022);
          for(const a of both)T('cloth',a>0?rust:ivory,pt(0,-.146),pt(a*.092,-.348),pt(a*.036,-.290));
          if(fine){
            const hook=i=>loc(x+.061*(1-cos(PI*i/6)),h-.364-.079*sin(PI*i/6),.252);
            edge('iron',pewter,x,h-.16,.252,x,h-.365,.252,.009,4);
            for(let j=0;j<6;j++)R('iron',pewter,hook(j),hook(j+1),.009,4);
          }
        }
      }else if(s<0){
        for(let i=0;i<4;i++){
          const u0=u+(i-1.5)*.491,y=2.203+.228*(i%2);
          const [x,v,z]=loc(u0,y,.364);
          dot('brass',oldGold,u0,2.953,.134,.026,.248);
          upright('rope',linen,x,y,z,.015,2.952-y,5);
          const c=[red,teal,coral,lagoon][i];
          lathe('paint',x,y-.248,z,[[0,.044],[.136,.143,c],[.273,.152,ivory],[.412,.112,c],[.487,.042,c]],fine?11:6);
        }
      }else if(d===1){
        for(const a of both){
          const ux=u+.391*a;
          const point=(x,y,z)=>loc(ux+x,y,z);
          const c=a>0?teal:steel;
          for(const j of both){
            Q('iron',c,point(0,1.924,.205),point(j*.257,1.869,.166),point(j*.139,2.609,.238),point(0,2.668,.314));
            edge('iron',black,ux+j*.258,1.862,.173,ux+j*.132,2.624,.247,.021,5);
          }
          box('iron',black,ux,2.69,.242,.322,.416,.157);
          stripe(storm,ux,2.727,.326,.233,.265);
          stripe(brass,ux,2.53,.33,.309,.04);
          if(fine)for(const j of both)edge('paint',lagoon,ux+.094*j,1.943,.205,ux+j*.056,2.498,.294,.012);
        }
      }else{
        for(const h of [2.123,2.68]){
          box('wood',teak,u,h-.229,.286,2.146,.071,.353);
          for(let j=0;j<4;j++){
            const [x,y,z]=loc(u+(j-1.5)*.493,h-.194,.296);
            const c=[linen,lagoon,coral,honey][j];
            lathe('rope',x,y,z,[[0,.175],[.047,.175,honey],[.049,.137,walnut],[.263,.137,c],
              [.276,.175,teak],[.311,.175,honey]],fine?9:6);
            if(fine)upright('wood',ink,x,y+.312,z,.064,.005,7);
          }
        }
      }
    }
    // A shallow reed creel sits below the float display. Alternating
    // rush bands, vertical cane battens and a bent ash carrying handle.
    if(s<0)for(let j=0;j<2;j++){
      const [x,y,z]=loc(-1.457+j*.696,.953,.412),n=fine?16:8;
      lathe('rope',x,y,z,[[0,.207],[.12,.244,honey],[.236,.267,oldGold],[.335,.281,honey],[.381,.293,brass]],n);
      upright('shadow',ink,x,y+.381,z,.261,.007,n);
      if(fine){
        for(let i=0;i<12;i++){
          const a=i*tau/12;
          R('wood',teak,[x+.214*sin(a),y,z+.214*cos(a)],[x+.293*sin(a),y+.366,z+.293*cos(a)],.011,4);
        }
        for(let i=0;i<10;i++){
          const p=k=>[x,y+.366+.271*sin(PI*k/10),z+.281*cos(PI*k/10)];
          R('wood',honey,p(i),p(i+1),.022,5);
        }
      }
    }
  }
  // Sailcloth runner and a two-tone compass rose flush to the planks.
  {
    const flat=(col,x,y,z,w,d)=>Q('cloth',col,[x-w/2,y,z-d/2],[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2]);
    flat(dark,.55,.008,.17,4.463,3.146);
    for(const s of both){
      flat(brass,.55,.009,.17+s*1.447,4.234,.044);
      flat(brass,.55+s*2.095,.009,.17,.043,2.866);
      flat(teal,.55,.01,.17+s*1.309,3.897,.094);
      flat(teal,.55+s*1.902,.01,.17,.094,2.518);
      for(let j=-2;j<=2;j++){
        const x=.55+s*1.459,z=.17+j*.371;
        Q('cloth',j===0?coral:ivory,[x,.012,z-.104],[x-.086,.012,z],[x,.012,z+.104],[x+.086,.012,z]);
      }
    }
    for(let i=0;i<8;i++){
      const a=i*PI/4,r=i%2?.791:1.103;
      const p=(theta,d)=>[.55+sin(theta)*d,.013,.17+cos(theta)*d];
      T('cloth',i%2?teal:brass,p(0,0),p(a,r),p(a+PI/8,.281));
      T('cloth',i%2?lagoon:ivory,p(0,0),p(a-PI/8,.281),p(a,r));
    }
  }
}
