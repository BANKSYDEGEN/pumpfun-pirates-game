// The Macaw House. The fixed birds are part of the room batch. The dock
// renderer owns the moving flock, the keeper and the original pet trigger.
import { PET_STORE, PET_PROPS } from '../pumpfun/site.js';

const {PI,cos,sin,sqrt}=Math, sides=[-1,1];
const S=PET_STORE, Z=(S.z0+S.z1)/2, X=(S.x0+S.x1)/2;
const door=Z-S.door.lz, radius=S.door.w/2, spring=S.door.h;
const front=(S.x1-S.x0)/2, half=(S.z1-S.z0)/2;
const sand=0xd7b88a, ivory=0xf3dfbb, buff=0xc4a179, rust=0x9f4629,
  teal=0x0d544f, pine=0x103634, sea=0x3f887d, patina=0x267065,
  brass=0xd9a748, gilt=0xffdf8a, bronze=0x825329, ink=0x1c272b,
  dark=0x3a2016, mahogany=0x683420, wood=0x964e28, teak=0xb86f39,
  coral=0xbf3a28, yellow=0xf7ad2c, blue=0x25639a, jade=0x398751;
const plumage=[
  [0xd43920,0xb6241b,0xf24c2b,0xf5bc23,0x206699,0x173a6f,0xe9dabb],
  [0xf4ad24,0x2a78a3,0x2c9981,0x2095ba,0x125389,0x153865,0x24252a],
  [0x5fa838,0x2b763f,0x46a951,0x1b8c7c,0x256a99,0x174667,0xf2b447],
];

// Axial sections run from the rump through the breast. The crown and
// overlapping mandibles use a separate set of vertical sections.
function macaw(P,x,y,z,scale,yaw,palette,detail) {
  const [chest,back,crown,wing,primary,tip,bill]=plumage[palette];
  const c=cos(yaw),s=sin(yaw), n=detail?10:6;
  const v=(a,b,d=0)=>[x+scale*(a*c+d*s),y+scale*b,z+scale*(d*c-a*s)];
  const q=(col,...p)=>P.quad('paint',col,...p);
  const t=(col,...p)=>P.tri('paint',col,...p);
  function section(rows,base,top=base,count=n){
    let last;
    for(const [h,cx,rx,rz] of rows){
      const ring=Array.from({length:count},(_,i)=>v(cx+rx*cos(i*2*PI/count),h,rz*sin(i*2*PI/count)));
      if(last)for(let i=0;i<count;i++){
        const j=(i+1)%count;
        q(cos((i+.5)*2*PI/count)<-.2?top:base,last[i],ring[i],ring[j],last[j]);
      }
      last=ring;
    }
    for(let i=1;i<count-1;i++)t(top,last[0],last[i+1],last[i]);
  }
  section([[.065,-.025,.035,.042],[.13,-.042,.118,.081],[.226,.004,.146,.111],
    [.328,.034,.106,.096],[.377,.077,.056,.064]],chest,back);
  section([[.305,.071,.078,.068],[.37,.098,.113,.097],[.446,.101,.106,.09],
    [.503,.101,.066,.059],[.52,.097,.024,.02]],crown,back);
  // Curved upper bill and short dark lower mandible.
  section([[.323,.197,.02,.025],[.36,.204,.056,.048],[.397,.19,.029,.038]],ink,ink,5);
  section([[.328,.28,.006,.008],[.388,.24,.054,.047],[.439,.211,.045,.047],[.46,.182,.017,.019]],bill,bill,6);
  for(const k of sides){
    const a=(u,h,w)=>v(u,h,k*w);
    const eye=(u,h,w,r,col,m)=>{
      const p=a(u,h,w);
      for(let i=0;i<m;i++){
        const f=j=>a(u+r*cos(j*2*PI/m),h+r*sin(j*2*PI/m),w-.002);
        t(col,p,f(i),f(i+1));
      }
    };
    eye(.143,.408,.096,.055,0xf7e8cb,n);
    eye(.145,.419,.099,.022,ink,detail?9:6);
    if(detail){
      eye(.146,.42,.102,.015,yellow,8);eye(.146,.42,.105,.01,ink,7);
      eye(.15,.424,.108,.0045,0xffffff,6);
      for(let j=0;j<3;j++)t(ink,a(.105,.39-j*.008,.098),a(.154,.394-j*.008,.098),a(.136,.398-j*.008,.099));
    }
    const shoulder=a(.067,.29,.104), backEdge=a(-.112,.304,.066);
    t(back,backEdge,a(-.155,.148,.063),shoulder);
    const rows=[
      [tip,-.123,.196,-.065,.124,-.302,-.006],
      [primary,-.125,.247,.006,.164,-.268,.048],
      [wing,-.124,.283,.045,.216,-.208,.116],
      [back,-.106,.309,.068,.271,-.109,.189],
    ];
    for(const [i,[col,u,h,uu,hh,ex,ey]] of rows.entries()){
      const count=detail?6:3;
      for(let j=0;j<count;j++){
        const f=j=>a(u+(uu-u)*j/count,h+(hh-h)*j/count,.103+.007*i);
        const edge=j=>a(ex+j/count*.115,ey-j/count*.043+.028*sin(j/count*PI),.058+.017*i);
        q(col,f(j),f(j+1),edge(j+1),edge(j));
        t(col,edge(j),edge(j+1),a(ex+(j+.5)/count*.115-.026,ey-(j+.5)/count*.043-.021+.028*sin((j+.5)/count*PI),.045+.014*i));
      }
    }
    P.rod('iron',ink,a(-.02,.135,.047),a(.014,.012,.052),scale*.018,4);
    t(ink,a(-.031,.003,.059),a(.065,-.017,.069),a(.019,.035,.049));
  }
  for(let i=-2;i<=2;i++){
    const r=.57-Math.abs(i)*.07;
    q(i===0?back:primary,v(-.15,.184,(i-.64)*.026),v(-.15,.184,(i+.64)*.026),
      v(-r,-.18+Math.abs(i)*.056,(i+.57)*.054),v(-r,-.18+Math.abs(i)*.056,(i-.57)*.054));
  }
}

export function pirateAviary(P,_site,{low=false,far=false}={}){
  const B=P.box,Q=P.quad,R=P.rod,T=P.tri;
  const fine=!low&&!far,F=front,A=half,H=S.top,beam=S.ceil;
  const slab=(kind,col,x,y,z,w,h)=>Q(kind,col,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]);
  const tile=(kind,col,x,y,z,w,d)=>Q(kind,col,[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]);
  const post=(k,c,x,z,y0,y1,r,n=8,r1=r)=>R(k,c,[x,y0,z],[x,y1,z],r,n,r1);
  const arc=(x,y,z,r,a)=>[x+r*cos(a),y+r*sin(a),z];
  function hoop(x,y,z,r,w,col,full=true,n=fine?24:12){
    for(let i=0;i<n;i++){
      const a=i*(full?2:1)*PI/n,b=(i+1)*(full?2:1)*PI/n;
      Q('brass',col,arc(x,y,z,r,a),arc(x,y,z,r+w,a),arc(x,y,z,r+w,b),arc(x,y,z,r,b));
    }
  }
  function lamp(x,y,z,f=1){
    B('light',0xffcc79,x,y,z,.245*f,.397*f,.244*f);
    B('iron',ink,x,y-.223*f,z,.36*f,.069*f,.34*f);
    post('brass',brass,x,z,y+.202*f,y+.37*f,.284*f,6,.071*f);
    if(fine)for(const i of sides)for(const j of sides)B('iron',ink,x+.127*i*f,y,z+.117*j*f,.024*f,.413*f,.024*f);
    P.lamp(x,y,z,f);
  }
  function plaque(text,x,y,z,w,h){
    B('wood',dark,x,y,z,w+.25,h+.24,.205);
    B('brass',brass,x,y,z+.086,w+.119,h+.116,.068);
    B('paint',pine,x,y,z+.123,w+.03,h+.03,.068);
    P.sign(text,x,y,z+.168,w,h,gilt,pine);
  }
  function fronds(x,y,z,f,seed,count){
    for(let j=0;j<count;j++){
      const a=j*2.399+seed, b=f*(.78+.22*cos(j*2.24));
      const p=(r,h,w)=>[x+b*(cos(a)*r-sin(a)*w),y+b*h,z+b*(sin(a)*r+cos(a)*w)];
      const stem=p(0,0,0),L=p(.271,.5,-.13),M=p(.31,.55,0),U=p(.27,.5,.13);
      const point=p(.54,.48+cos(j)*.34,0);
      const col=[0x498c39,0x2a7254,0x3c954d,0x799743][j%4];
      Q('leaf',col,stem,L,point,M);Q('leaf',col,stem,M,point,U,.75);
    }
  }
  // Shell exactly follows PET_WALLS including the asymmetrical entrance.
  B('wood',dark,0,-.16,0,A*2,.323,F*2);
  B('stone',sand,0,(H-1.45)/2,-F+.25,A*2,H+1.45,.5);
  B('wood',dark,0,beam+.09,0,A*2-.95,.18,F*2-1);
  for(const k of sides){
    B('stone',sand,k*(A-.25),(H-1.45)/2,0,.5,H+1.45,F*2-1);
    const edge=door+k*radius;
    B('plaster',ivory,(edge+k*A)/2,(H-1.45)/2,F-.25,A-k*edge,H+1.45,.5);
    B('stone',buff,door+k*(radius+.155),spring/2-.36,F+.095,.31,spring+.72,.216);
    B('stone',buff,k*(A-.144),H/2-.39,F+.048,.302,H+.78,.14);
    B('paint',teal,k*(A+.028),.25,0,.072,1.25,F*2);
    B('paint',pine,k*(A+.041),H-.43,0,.121,.71,F*2);
  }
  // Each cut stone is seated on the next. A continuous intrados joins
  // both faces, so the arch is solid from the inside and from the quay.
  const segments=far?8:low?12:20;
  for(let i=0;i<segments;i++){
    const a=i*PI/segments,b=(i+1)*PI/segments;
    const spot=(r,theta,z)=>arc(door,spring,F+z,r,theta);
    for(const z of [0,-.5]){
      const c=spot(radius,a,z),d=spot(radius,b,z);
      Q('plaster',ivory,c,[c[0],H,F+z],[d[0],H,F+z],d);
    }
    Q('stone',sand,spot(radius,a,-.5),spot(radius,a,.205),spot(radius,b,.205),spot(radius,b,-.5));
    Q('stone',i%2?buff:sand,spot(radius,a,.206),spot(radius+.31,a,.206),spot(radius+.31,b,.206),spot(radius,b,.206));
    Q('stone',buff,spot(radius+.31,a,.206),spot(radius+.31,a,0),spot(radius+.31,b,0),spot(radius+.31,b,.206));
  }
  const peak=H+2.94, eave=A+.19;
  for(const k of sides){
    T('paint',teal,[-A,H,k*F],[A,H,k*F],[0,peak,k*F]);
    B('wood',dark,0,H-.087,k*(F+.06),A*2+.247,.258,.28);
    const h0=H+.025,hr=peak+.21;
    B('copper',patina,k*eave*.5,(hr+h0)/2,0,Math.hypot(eave,hr-h0),.175,F*2+.82,0,0,-k*Math.atan2(hr-h0,eave));
    R('brass',brass,[k*eave,h0,F+.446],[0,hr,F+.446],.076,6);
    B('paint',teal,k*(A+.13),H-.144,0,.196,.312,F*2+.79);
    if(!far)for(let i=0;i<=(low?8:18);i++){
      const z=(F+.37)*(2*i/(low?8:18)-1);
      R('copper',sea,[k*eave,H+.13,z],[0,peak+.31,z],.039,4);
    }
  }
  B('copper',bronze,0,peak+.298,0,.239,.235,F*2+1);
  B('paint',teal,0,5.71,F+.06,A*2-.19,1.313,.17);
  plaque('PET SHOP',0,5.69,F+.211,5.25,.955);
  if(far){
    // Keep the entrance open. At distance, the display behind it is a
    // few colored surfaces rather than the blank limestone back wall.
    B('paint',pine,0,2.75,-F+.57,A*2-1.03,4.70,.08);
    B('wood',mahogany,0,.55,-F+2.1,Math.min(A*1.55,5.4),1.1,.87);
    B('wood',teak,0,1.13,-F+2.1,Math.min(A*1.55,5.4),.12,.99);
    for(const y of [1.9,3.1])B('wood',teak,0,y,-F+.74,A*2-1.22,.12,.33);
    lamp(0,3.55,-F+1.05,.8);
    for(const k of sides){
      const x=k===1?2.51:-3.36;
      B('window',pine,x,2.15,F+.041,k===1?1.8:1.02,2.13,.091);
    }
    B('paint',pine,0,7.35,F+.11,6.48,1.665,.147);
    B('brass',brass,0,6.48,F+.24,6.56,.14,.24);
    for(const k of sides){
      B('window',0x3b6f76,k*2.65,7.289,F+.2,1.73,1.51,.07);
      B('wood',mahogany,k*1.187,6.5,F+.47,.114,.111,1.021);
    }
    B('wood',dark,0,6.52,F+.973,3.27,.133,.19);
    hoop(0,9.445,F+.103,.813,.118,gilt,true,10);
    macaw(P,.263,6.578,F+.963,3.715,.085,0,false);
    return;
  }
  // The sign is an actual polychrome carving, perched in front of a
  // glazed clerestory. Thin gilding runs along the edge of the copper roof.
  B('paint',pine,0,7.291,F+.102,6.832,1.775,.129);
  for(const k of sides){
    const x=k*2.653;
    slab('window',0x3b6f76,x,7.33,F+.181,1.81,1.59);
    for(let i=-2;i<=2;i++)B('wood',brass,x+i*.458,7.33,F+.222,.051,1.659,.097);
    B('brass',brass,x,7.36,F+.224,1.874,.047,.092);
    for(const y of [6.41,8.16])B('wood',teak,x,y,F+.191,1.947,.112,.177);
    B('wood',dark,x,7.33,F+.17,.082,1.67,.286);
    B('wood',pine,k*3.485,5.685,F+.214,1.1,1.085,.121);
    P.crest(k*3.485,5.685,F+.284,.98,gilt,pine);
    B('wood',teal,k*3.9,6.78,F+.174,.281,3.109,.163);
    B('wood',brass,k*3.9,6.8,F+.262,.047,3.205,.034);
    for(const y of [5.025,6.362,8.206])B('brass',brass,k*2.122,y,F+.185,4.248,.064,.146);
    R('brass',brass,[k*3.923,8.437,F+.055],[0,11.09,F+.055],.067,5);
    post('brass',brass,k*(A+.086),F+.161,H-.07,H+.52,.088,7,.02);
    B('wood',mahogany,k*1.187,6.5,F+.47,.114,.111,1.021);
  }
  // The elliptical rose is a real radial grille rather than an alpha cutout.
  const glass=0x345d68;
  for(let i=0;i<16;i++){
    const c=[0,9.445,F+.065],a=i*PI/8,b=(i+1)*PI/8;
    T('window',i%2?glass:0x42707a,c,arc(...c,.844,a),arc(...c,.844,b));
    if(i%2===0)R('brass',brass,[0,9.445,F+.104],arc(0,9.445,F+.104,.834,a),.03,4);
  }
  hoop(0,9.445,F+.103,.823,.112,gilt);
  B('brass',brass,0,9.445,F+.11,.26,.26,.091,0,0,PI/4);
  B('wood',dark,0,6.52,F+.973,3.27,.133,.19);
  B('brass',brass,0,6.557,F+1.066,3.3,.053,.045);
  macaw(P,.263,6.578,F+.963,3.715,.085,0,true);
  for(const k of sides){
    const x=k===1?2.589:-3.355,r=k===1?.912:.448;
    const center=(door+k*radius+k*A)/2,w=A-k*(door+k*radius);
    B('stone',buff,center,.117,F+.063,w,1.532,.139);
    B('brass',bronze,center,.795,F+.157,w,.105,.144);
    slab('window',glass,x,2.16,F+.076,2*r,1.946);
    for(let i=0;i<8;i++){
      const a=i*PI/8,b=(i+1)*PI/8;
      T('window',glass,[x,3.129,F+.076],arc(x,3.129,F+.076,r,a),arc(x,3.129,F+.076,r,b));
      if(fine&&!(i%2))R('brass',brass,[x,3.129,F+.099],arc(x,3.129,F+.099,r,a),.021,4);
    }
    hoop(x,3.129,F+.132,r,.104,bronze,false);
    for(const i of sides)B('wood',teal,x+i*(r+.047),2.15,F+.112,.122,2.012,.085);
    for(let i=-1;i<=1;i++)B('brass',brass,x+r*i*.5,2.144,F+.123,.036,1.97,.066);
    for(const y of [2.12,3.106])B('wood',teal,x,y,F+.135,2*r,.059,.06);
    B('wood',pine,x,1.115,F+.173,r*2+.147,.383,.404);
    B('brass',brass,x,1.28,F+.205,r*2+.22,.068,.421);
    if(fine)for(let j=0;j<6;j++)B('wood',sea,x+(j-2.5)*r*.315,1.116,F+.379,.038,.3,.042);
    for(let i=-1;i<=1;i++)fronds(x+i*r*.64,1.284,F+.254,.67,i*x,fine?11:6);
    for(const y of [.37,spring])B('stone',sand,door+k*(radius+.17),y,F+.145,.418,.182,.37);
    const px=door+k*(radius+.179);
    B('iron',ink,px,2.57,F+.482,.084,.073,.661);
    lamp(px,2.23,F+.725,.91);
    B('wood',teal,center,4.662,F+.106,w,.216,.217);
    if(fine)for(let i=0;i<7;i++){
      const y=.192+i*.61;
      B('stone',i%2?sand:buff,k*(A-.143),y,F+.102,.304,.565,.144);
    }
    if(fine)for(let j=0;j<5;j++){
      const z=(j-2)*2.83;
      B('stone',buff,k*(A+.046),4.187,z,.099,6.833,.239);
      B('window',glass,k*(A+.025),5.524,z+1.31,.065,2.142,1.591);
      for(const y of [4.45,5.6,6.58])B('wood',teal,k*(A+.065),y,z+1.31,.116,.093,1.702);
      B('wood',teal,k*(A+.067),5.517,z+1.31,.126,2.143,.066);
    }
  }
  B('stone',sand,door,4.527,F+.157,.558,.619,.257);
  B('brass',brass,door,4.526,F+.314,.297,.3,.081,0,0,PI/4);
  hoop(door,spring,F+.226,radius+.042,.036,brass,false);
  // The complete compact exterior is retained independently of the room.
  P.phase?.('interior');
  // Traction strip crosses the threshold with no lip or protruding step.
  tile('slate',buff,door,.013,F-.277,2*radius,.628);
  for(let i=-11;i<=11;i++){
    const x=i*.335;
    for(let j=0;j<(fine?5:1);j++)tile('wood',[teak,wood,0x9f6130,0xae6136][(i+j*3+12)%4],
      x,.012,(j-(fine?2:0))*(fine?2.666:13.33),.329,fine?2.66:13.33);
  }
  tile('velvet',teal,door,.023,2.366,2.565,8.218);
  for(const k of sides){
    tile('cloth',brass,door+k*1.177,.025,2.366,.087,8.069);
    tile('cloth',brass,door,.026,2.366+k*3.988,2.371,.089);
    if(fine)for(let j=0;j<19;j++){
      const x=door+k*.979,z=-1.347+j*.405;
      Q('cloth',0xd9b66c,[x-.059,.027,z],[x,.027,z+.115],[x+.059,.027,z],[x,.027,z-.115]);
    }
    B('wood',mahogany,k*(A-.467),.674,0,.077,1.325,13.362);
    B('brass',brass,k*(A-.419),1.346,0,.07,.088,13.377);
    B('plaster',ivory,k*(A-.481),4.19,0,.042,5.585,13.366);
    for(let i=-2;i<=2;i++){
      const z=i*2.572;
      B('wood',mahogany,k*(A-.402),3.815,z,.118,5.783,.165);
      B('wood',dark,k*3.264,6.274,z,.155,.159,1.308,0,0,k*.836);
      if(i===2)continue;
      B('window',0x466972,k*3.814,4.41,z+1.293,.055,2.854,1.438);
      for(const m of sides)B('wood',teal,k*3.763,4.41,z+1.293+m*.74,.114,3,.106);
      for(const y of [2.961,4.677,5.852])B('wood',teal,k*3.758,y,z+1.293,.135,.078,1.563);
      B('brass',brass,k*3.747,4.41,z+1.293,.047,2.86,.036);
    }
  }
  for(let j=-2;j<=2;j++)B('wood',mahogany,0,6.836,j*2.572,7.71,.294,.206);
  B('wood',mahogany,0,6.815,0,.259,.324,13.415);
  // Two suspended hoops of lamps clear the entire live macaw flight path.
  for(const z of [-1.741,3.321]){
    post('iron',ink,0,z,5.28,6.925,.035,5);
    const n=fine?16:8;
    for(let i=0;i<n;i++){
      const v=(j,y,r)=>[r*cos(2*PI*j/n),y,z+r*sin(2*PI*j/n)];
      R('brass',brass,v(i,4.906,.824),v(i+1,4.906,.824),.046,4);
      if(i%(n/4)===0){
        const [x,y,p]=v(i,4.906,.824);
        R('iron',ink,[x,y,p],[0,5.862,z],.022,4);
        lamp(x,y-.264,p,.731);
      }
    }
  }
  function jar(x,y,z,r,h,col){
    post('ceramic',col,x,z,y,y+h*.8,r,fine?9:6,.86*r);
    post('brass',brass,x,z,y+h*.8,y+h,.92*r,fine?8:5,.73*r);
    if(fine)slab('cloth',ivory,x,y+h*.4,z+.944*r,r*1.09,h*.318);
  }
  function rail(x,y,z,r,h,col,n){
    for(let j=0;j<n;j++){
      const v=(a,b)=>[x+r*cos(2*PI*a/n),b,z+r*sin(2*PI*a/n)];
      Q('brass',col,v(j,y),v(j,y+h),v(j+1,y+h),v(j+1,y));
    }
  }
  function cage(x,z,big,i){
    const r=big?.579:.439,base=big?.911:.846,shoulder=base+(big?1.501:1.056),n=fine?18:10;
    if(big){
      B('wood',mahogany,x,.427,z,1.231,.818,1.526);
      B('brass',brass,x,.836,z,1.281,.062,1.569);
      B('wood',dark,x,.879,z,1.264,.056,1.552);
      for(const k of sides){
        B('paint',teal,x,.432,z+k*.765,.957,.546,.032);
        B('paint',teal,x+k*.616,.432,z,.026,.552,1.29);
        B('brass',brass,x,.456,z+k*.799,.124,.124,.051,0,0,PI/4);
        B('brass',brass,x+k*.644,.456,z,.037,.129,.129,PI/2,0,PI/4);
      }
    }else{
      post('wood',mahogany,x,z,.013,.174,.348,n,.262);
      post('wood',teak,x,z,.169,.732,.092,8,.148);
      post('wood',dark,x,z,.723,.824,.255,n,.457);
    }
    post('wood',sand,x,z,base-.035,base+.021,r,n);
    for(const y of [base+.012,shoulder-.075])rail(x,y,z,r,.079,brass,n);
    rail(x,base+.156,z,r,.019,bronze,n);
    for(let j=0;j<n;j++){
      const a=2*PI*j/n;
      const pos=(y,r)=>[x+r*cos(a),y,z+r*sin(a)];
      const step=(b)=>pos(shoulder+r*sin(b)*1.13,r*cos(b));
      // Two open inspection doors keep the resident visible.
      if(j!==0&&Math.abs(a-PI)>.19){
        if(fine)R('brass',brass,pos(base+.032,r),pos(shoulder,r),.011,4);
        else{
          const p=pos(base+.025,r),v=pos(shoulder,r);
          const shift=(q)=>[q[0]-.018*sin(a),q[1],q[2]+.018*cos(a)];
          Q('brass',brass,p,shift(p),shift(v),v);
        }
      }
      for(let row=0;row<(fine?4:2);row++){
        const da=PI/(fine?8:4);
        const p=step(row*da),v=step((row+1)*da);
        const shift=(q)=>[q[0]-.021*sin(a),q[1],q[2]+.021*cos(a)];
        Q('brass',brass,p,shift(p),shift(v),v);
      }
    }
    rail(x,shoulder+.788*r,z,.713*r,.026,brass,n);
    const finial=shoulder+r*1.13;
    post('brass',brass,x,z,finial-.048,finial+.137,.114,7,.035);
    if(fine)hoop(x,finial+.231,z,.081,.021,brass,true,9);
    const y=base+(big?.706:.466);
    R('wood',wood,[x,y,z-r],[x,y,z+r],.033,6);
    macaw(P,x,y+.036,z,big?1.205:.934,i===0?.15:-PI+.19,i===0?0:1,fine);
    if(fine){
      post('copper',bronze,x+.276,z,base+.021,base+.168,.1,7,.13);
      post('ceramic',0x5faeb6,x+.276,z,base+.165,base+.173,.102,7);
    }
  }
  let cageId=0;
  for(const [kind,lx,lz,length,width] of PET_PROPS){
    const x=Z-lz,z=lx-X;
    switch(kind){
      case 'counter': {
        // A low sill keeps the shopkeeper's face and shoulders in view.
        B('wood',dark,x,.481,z,width,.925,length);
        B('wood',mahogany,x,.934,z,width+.069,.113,length+.079);
        B('brass',brass,x,.865,z,width+.04,.036,length+.06);
        B('wood',teak,x,.992,z,width+.084,.025,length+.111);
        for(let j=-2;j<=2;j++){
          const u=x+j*1.093;
          slab('brass',brass,u,.479,z+.508,.987,.681);
          slab('paint',teal,u,.479,z+.512,.928,.619);
          if(j===0)P.crest(u,.478,z+.524,.592,gilt,teal);
          else {
            B('brass',brass,u,.489,z+.532,.209,.209,.062,0,0,PI/4);
            if(fine)B('paint',pine,u,.489,z+.561,.139,.139,.031,0,0,PI/4);
          }
        }
        for(const k of sides){
          B('wood',wood,x+k*2.689,.526,z+.49,.129,.796,.088);
          B('brass',brass,x+k*2.689,.759,z+.528,.155,.137,.097);
        }
        const till=x-1.916;
        B('wood',dark,till,1.14,z,.661,.27,.487);
        B('brass',bronze,till,1.34,z-.019,.563,.232,.345,.0,-.398);
        if(fine){
          for(let j=0;j<3;j++)for(let m=0;m<5;m++)
            B('brass',gilt,till-.199+m*.1,1.334+j*.061,z+.178-j*.026,.058,.029,.035,0,-.41);
          B('brass',brass,till,1.146,z+.264,.127,.044,.039);
          B('wood',dark,till,1.486,z-.15,.517,.195,.117);
        }
        jar(x+2.071,1.006,z,.163,.387,blue);
        jar(x+1.708,1.006,z+.083,.139,.287,coral);
        jar(x+2.412,1.006,z-.083,.132,.276,teal);
        tile('cloth',ivory,x+.717,1.007,z,.611,.405);
        R('brass',bronze,[x+.45,1.022,z-.155],[x+.87,1.022,z+.142],.013,4);
        break;
      }
      case 'shelf': {
        B('wood',dark,x,1.578,z-.269,width,3.14,.063);
        for(const i of [-1,0,1])B('wood',mahogany,x+i*(width*.5-.094),1.562,z,.166,3.109,length);
        for(let j=0;j<5;j++){
          const a=j*.582+.409;
          B('wood',teak,x,a,z,width,.106,length);
          if(fine)B('brass',brass,x,a+.002,z+.302,width,.026,.025);
          if(j%2===0){
            for(let k=0;k<(fine?12:6);k++){
              const u=x+(k-(fine?5.5:2.5))*(fine?.491:.951);
              jar(u,a+.053,z+.055,fine?.136:.161,.37+(k%3)*.042,[teal,rust,brass,blue][(k+j)%4]);
            }
          }else for(const d of [-2.446,-1.615,-.782,.782,1.615,2.446]){
            B('cloth',d>0?sand:ivory,x+d,a+.241,z,.617,.376,.449);
            slab('paint',d>0?coral:teal,x+d,a+.256,z+.228,.44,.188);
          }
        }
        plaque('THE MACAW HOUSE',x,3.693,z+.153,5.886,.856);
        P.crest(0,5.417,-F+.553,1.749,gilt,pine);
        for(const k of sides){
          const u=k*1.588;
          B('velvet',k<0?coral:teal,u,5.409,-F+.555,.878,2.014,.046);
          B('brass',brass,u,6.421,-F+.579,1.004,.087,.071);
          B('brass',brass,u,5.444,-F+.602,.343,.343,.032,0,0,PI/4);
          T('cloth',k<0?coral:teal,[u-.439,4.407,-F+.574],[u,4.032,-F+.574],[u+.439,4.407,-F+.574]);
        }
        break;
      }
      case 'tree': {
        post('copper',bronze,x,z,.018,.437,.423,fine?14:8,.625);
        post('brass',brass,x,z,.395,.468,.625,fine?14:8);
        post('wood',dark,x,z,.451,.476,.577,10);
        R('wood',wood,[x,.46,z],[x+.084,2.07,z-.218],.124,7,.078);
        for(let j=0;j<3;j++){
          const y=1.06+j*.687,t=z+.421-j*.409;
          R('wood',wood,[x,y-.52,z-.077],[x-.245,y-.06,t],.069,6,.051);
          B('wood',teak,x-.046,y,t,.936,.087,.086);
          if(fine||j===1)macaw(P,x-.263,y+.043,t,1.13,j===1?.079:.58,j===1?2:0,fine);
          if(j===2){
            R('rope',buff,[x+.23,y,t],[x+.23,y-.368,t],.014,4);
            B('paint',coral,x+.23,y-.402,t,.124,.122,.124,.3,0,.19);
          }
        }
        for(const k of sides)fronds(x+.27*k,.476,z+.127,.67,k*2.8,fine?9:6);
        break;
      }
      case 'bigcage':
      case 'cage':
        cage(x,z,kind==='bigcage',cageId++%2);
        break;
      case 'toyrack': {
        B('wood',mahogany,x-.258,1.252,z,.139,2.47,length);
        B('wood',teak,x,.36,z,width,.691,length);
        for(let j=0;j<3;j++){
          const y=1.07+.512*j;
          B('wood',wood,x,y,z,.466,.064,length);
          for(let k=0;k<5;k++){
            const v=z-.728+.363*k;
            if(j===2&&fine){
              post('rope',buff,x,v,y+.043,y+.336,.015,4);
              for(let i=0;i<3;i++)B('paint',[teal,coral,brass][(k+i)%3],x,y+.081+i*.101,v,.099,.093,.1,i*.43);
            }else B('paint',[teal,yellow,ivory,coral][(k+j)%4],x,y+.181,v,.221,.29,.203,0,.06);
          }
        }
        break;
      }
      case 'perch':
      case 'stand': {
        const stand=kind==='stand',h=stand?1.437:1.779;
        post('wood',mahogany,x,z,.02,.169,stand?.265:.449,8,.225);
        post('wood',teak,x,z,.157,h,.074,6,.06);
        B('wood',teak,x,h,z,stand?.574:1.143,.062,.067);
        if(fine||stand){
          const v=stand?.02:x>0?.293:-.292;
          macaw(P,x+v,h+.036,z,stand?.943:1.184,x>0?-PI+.374:.487,stand?2:x>0?1:0,fine);
        }
        break;
      }
      case 'sacks': {
        for(const k of sides){
          const v=z+k*length*.211;
          post('cloth',k<0?sand:ivory,x,v,.023,.568,.213,7,.224);
          post('cloth',buff,x,v,.565,.722,.223,7,.117);
          post('rope',bronze,x,v,.691,.737,.166,7);
        }
        break;
      }
    }
  }
  // The hanging ring and its crossbar share one real, supported attachment.
  for(const k of sides){
    const x=2.374*k,z=5.144;
    post('iron',ink,x,z,5.404,6.781,.021,5);
    hoop(x,4.733,z,.641,.039,brass,true,fine?22:14);
    B('wood',wood,x,4.443,z,1.169,.068,.068);
    if(fine)macaw(P,x,4.477,z,1.318,k===1?-PI+.314:.181,k===1?0:1,true);
  }
}
