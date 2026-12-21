import {GOLD,LIGHT,BRONZE,IRON,ONYX,IVORY,METAL,LEATHER,STONE,FIRE,BONE,BLACK} from './smith.js';
const {PI,sin,cos}=Math, sides=[-1,1],tau=PI*2;
const hot=0xff521c, ember=0xffb331, tide=0x10e7de, sea=0x057988, ice=0xccffff, violet=0x9941ff, opal=0xf3b7ff,
 silver=0xc1cede,moon=0x887abc, ink=0x201f45, ghost=0xa8ff44, decay=0x545e34, steel=0x66788d;

// Split-backed cleaver. The edge steps into the spine at the fracture line.
function emberwake({low,loft,line,curve,plate,gem,orb,turn,grip,star,loop}){
 grip(0x4a181a,0xd67733,hot);
 const edge=[0xffd49b,0xa44022,0x321e24,0x311a23,0x6e3429,0xffa553];
 const rows=[
  [.09,0,.036,.034,.026],[.168,.002,.063,.059,.026],[.248,.006,.059,.071,.027],
  [.29,.009,.054,.048,.025],[.485,.022,.066,.061,.024],[.58,.03,.074,.074,.023],
  [.602,.035,.075,.046,.023],[.614,.036,.076,.08,.023],[.768,.058,.082,.093,.023],
  [.776,.06,.082,.059,.023],[.819,.069,.079,.084,.023],[.924,.102,.055,.077,.019],
  [.984,.138,.03,.051,.012],[1.054,.203,.0001,.0001,.0004]];
 loft(rows,edge);
 const embers=[[0,.123],[.015,.219],[-.009,.274],[.026,.33],[.013,.422],[.061,.495],[.015,.554],[.066,.62],[.037,.682],[.082,.721],[.071,.799],[.116,.857],[.112,.917],[.183,1.028]];
 for(const s of sides){
  const path=embers.map(([x,y],i)=>[x,y,s*(y<.58?.025:y<.87?.023:y<.95?.02:.006),i===13?.0006:.004+.002*sin(1.24*i)]);
  line(path,.005,hot,FIRE);line(path.map(([x,y,z,r])=>[x,y,z+s*.002,r*.46]),.002,ember,FIRE);
  if(!low)for(let i=2;i<11;i++){
   const [x,y,w]=path[i],q=x>.146*y*y-.005?-1:1;
   line([[x,y,w,.0038],[x+.024*q,y+.028,w*.92,.002],[x+.032*q,y+.031,w*.75,.0015],[x+.046*q,y+.057,w*.63,.0001]],.002,hot,FIRE,4);
  }
  if(!low)for(const q of sides){
   const vs=rows.slice(2,-1).map(([y,x,l,r,h])=>[x+q*(q>0?r:l)*.65,y,s*h*.77]);
   line(vs,.00145,0xe28b55,METAL,4);
  }
  for(let i=0;i<3;i++){
   const y=.136+i*.033;
   plate([[-.063,y-.022],[0,y+.01],[.065,y-.023],[.049,y+.004],[0,y+.026],[-.05,y+.004]],.005,i===2?GOLD:BRONZE,LIGHT,.83,s*.025);
  }
 }
 // The opposing brass beaks are swept in different directions like a spark.
 for(const q of sides){
  const X=x=>q*x, Y=y=>.098+(q===1?1:-1)*y;
  const outline=[[.012,-.036],[.129,-.026],[.167,.003],[.202,.085],[.138,.04],[.089,.034],[.024,.061]];
  plate(outline.map(([x,y])=>[X(x),Y(y)]),.033,0x8a2922,LIGHT,.78);
  for(const s of sides){
   plate([[.051,.009],[.138,-.013],[.171,.039],[.128,.017]].map(([x,y])=>[X(x),Y(y)]),.006,ONYX,GOLD,.66,s*.031);
   curve([[X(.034),Y(.035),s*.026],[X(.126),Y(.052),s*.018],[X(.164),Y(.101),s*.014,.001]],.009,GOLD);
   gem(X(.122),Y(.006),s*.036,s,.012,.009,hot,4);
  }
 }
 turn(0,.103,0,[[-.063,.017],[-.047,.046],[.017,.065],[.043,.046],[.048,.03]],BRONZE,METAL,10);
 for(const s of sides){
  for(let i=0;i<10;i++){
   const a=i*tau/10;
   line([[.044*sin(a),.109+.044*cos(a),s*.04,.012],[.081*sin(a+.21),.109+.081*cos(a+.21),s*.025,.0005]],.007,GOLD,METAL,5);
  }
  loop(0,.109,.057*s,.049,.049,.007,0xffb65d);
  loop(0,.109,.06*s,.04,.04,.004,IRON);
  for(const q of sides){
   const y=.109+.026*q;
   for(let i=0;i<4;i++){
    const z=Math.abs(.065+i*.016);
    orb(q*z,.11+q*(-.018+i*.003),s*.034,.0033,.0033,.0033,LIGHT,METAL,3);
   }
  }
  gem(0,.109,s*.063,s,.032,.035,hot,8);
  star(0,.109,.09*s,.017,s,0xfff19a);
 }
 return [.203,1.054];
}

// A bowed cutting edge, three open breakers and a nautilus knuckle bow.
function tidebreaker({low,loft,line,curve,plate,gem,orb,turn,grip,loop}){
 grip(0x144651,GOLD,tide);
 const center=t=>.224*t*t*t-.047*sin(PI*t), width=t=>.049+.018*sin(PI*t)+.038*t*t;
 const rows=[];
 for(let i=0;i<=19;i++){
  const t=i/19,x=center(t),y=.096+.914*t,r=width(t);
  rows.push([y,x,r*Math.min(1,(1-t)*4.6)+.0001,r*Math.min(1,(1-t)*9)+.0001,.024*Math.min(1,(1-t)*4)+.0002]);
 }
 loft(rows,[0xfaffff,0x78c8ce,0x134557,0x10637a,0x14657c,0xffda82]);
 for(const s of sides){
  const wave=(shift,amp,freq,size,col,mat)=>{
   const pts=[];
   for(let i=0;i<=36;i++){
    const t=.036+i*.913/36,scale=Math.min(1,(1-t)*4.6),bias=shift+amp*sin(t*freq);
    pts.push([center(t)+scale*bias*width(t),.096+.914*t,s*(.0245-.008*Math.abs(bias))*Math.min(1,(1-t)*4),size*scale]);
   }
   line(pts,size,col,mat,low?3:5);
  };
  wave(.46,0,1,.0024,GOLD,METAL);wave(-.41,.022,28,.0018,ice,METAL);
  wave(.03,.115,26,.004,tide,FIRE);
  if(!low)for(let k=0;k<5;k++){
   const t=.136*k+.13,d=.096+.914*t,x=center(t);
   for(const q of sides) curve([[x,d,s*.024,.001],[x+q*.016,d+.027,s*.024],[x+q*.017,d+.053,s*.023],[x+q*.006,d+.064,s*.0235,.0002]],.0026,q>0?LIGHT:tide,q>0?METAL:FIRE,8);
  }
 }
 for(const q of sides){
  const path=[[.002,.065],[.11,.04],[.16,.087],[.129,.091],[.158,.147],[.118,.134],[.134,.198],[.086,.173],[.081,.244],[.039,.167]];
  plate(path.map(([x,y])=>[x*q,y]),.021,0x057b8b,LIGHT,.73);
  for(const s of sides)for(let i=0;i<3;i++){
   const x=.149-.032*i,y=.095+i*.062;
   curve([[q*.015,.086,s*.032],[q*(x-.047),y-.04,s*.03],[q*x,y,s*.006,.0003]],.006,i===1?ice:GOLD);
  }
 }
 const bow=[[0,-.121,0,.014],[-.077,-.131,0,.013],[-.149,-.094,0,.016],[-.184,-.016,0,.021],[-.18,.073,0,.014],[-.128,.106,0,.016],[-.111,.064,0,.005]];
 curve(bow,.013,GOLD,METAL,low?14:30);
 for(const s of sides){
  curve(bow.map(([x,y,z,r])=>[x,y,r*s,.0038]),.004,tide,FIRE,18);
  curve([[.054,.08,s*.03],[.123,.053,s*.026],[.175,.074,s*.017],[.192,.111,s*.005],[.162,.13,s*.008,.003]],.012,GOLD);
  for(const q of sides){
   for(let k=0;k<3;k++){
    const r=.017-k*.002;
    curve([[q*.039,.095,s*.027],[q*(.091-k*.018),.077+k*.037,s*.028],[q*(.116-k*.023),.119+k*.041,s*.023,.001]],.005,k===1?LIGHT:0x7df9e2,METAL,6);
   }
  }
  for(let i=0;i<8;i++){
   const a=-2.5+i*.72;
   orb(sin(a)*.057,.107+cos(a)*.057,s*.042,.009,.009,.007,0xe2fcff,METAL,4);
  }
  loop(0,.108,s*.039,.054,.057,.014,GOLD);
  loop(0,.108,s*.057,.043,.047,.004,BRONZE);
  gem(0,.108,s*.059,s,.037,.041,tide,8);
  if(!low)for(let q of sides)loop(q*.091,.062,s*.024,.02,.019,.0035,LIGHT,METAL,.1,5.6,14);
 }
 return [.224,1.01];
}

// Cathedral fuller and a pierced, swept basket tracking the orbits of stars.
function starfall({low,tri,loft,line,curve,plate,gem,orb,turn,grip,loop,star}){
 grip(0x382449,silver,violet);
 loft([[.092,0,.027,.027,.018],[.183,0,.05,.05,.023],[.226,0,.038,.038,.022],[.255,0,.051,.051,.021],[.33,0,.032,.032,.016],[.774,0,.023,.023,.012],[.885,0,.029,.029,.013],[1.082,0,.0002,.0002,.0001]],
  [0xf5efff,0x978de2,0x302861,0x473981,0xc3bcff,0xf3e9ff]);
 for(const s of sides){
  line([[0,.125,s*.022,.009],[0,.243,s*.022,.007],[0,.345,s*.016,.0035],[0,.78,s*.012,.0026],[0,.885,s*.013,.004],[0,1.073,s*.001,.0001]],.004,0xd281ff,FIRE);
  for(const y of [.24,.337,.54,.738,.889]){
   const z=y<.27?.024:y<.6?.017:.013;
   star(0,y,s*z,y===.24?.041:y>.84?.028:.016,s,LIGHT);
   if(!low||y===.24)gem(0,y,s*(z+.003),s,y===.24?.014:.006,y===.24?.023:.009,violet,4);
  }
  for(const q of sides){
   if(!low)for(let k=0;k<4;k++){
    const h=.34+k*.137;
    curve([[0,h,s*.016,.0008],[q*.012,h+.033,s*.016,.0021],[0,h+.099,s*.014,.0008]],.0015,LIGHT,METAL,8);
   }
   const wing=[[.015,.068],[.119,.096],[.19,.154],[.13,.129],[.132,.159],[.074,.123],[.115,.235],[.054,.172],[0,.156]];
   plate(wing.map(([x,y])=>[q*x,y]),.014,moon,silver,.7,s*.017);
   curve([[q*.02,.114,s*.038],[q*.067,.138,s*.034],[q*.105,.213,s*.02,.001]],.008,LIGHT);
   curve([[q*.012,.078,s*.031],[q*.13,.084,s*.028],[q*.174,.041,s*.012],[q*.151,.013,s*.02],[q*.131,.03,s*.034,.002]],.0065,silver);
   line([[0,.094,s*.033,.012],[q*.151,.108,s*.032,.006],[q*.223,.144,s*.005,.0001]],.007,LIGHT);
   gem(.127*q,.105,s*.036,s,.011,.018,violet,4);
  }
  for(const q of sides){
   const arch=[[0,-.096,s*.014,.003],[q*.075,-.061,s*.028],[q*.095,.009,s*.074],[q*.033,.057,s*.089],[0,.099,s*.05]];
   curve(arch,.0055,q===1?GOLD:silver,METAL,low?10:21);
  }
  loop(0,.112,s*.044,.066,.066,.004,LIGHT);
  for(let i=0;i<8;i++){
   const a=tau/8*i,r=i%2?.069:.097;
   const X=sin(a),Y=cos(a);
   const o=[X*.03,.112+Y*.03,s*.068],b=[X*r,.112+Y*r,s*.042];
   for(let q of sides)tri(o,b,[X*.035+q*.017*Y,.112+Y*.035-q*.017*X,s*.041],q>0?LIGHT:moon);
  }
  gem(0,.112,s*.069,s,.029,.043,violet,4);
  star(0,.112,s*.094,.018,s,opal);
 }
 return [0,1.082];
}

// Whalebone saw, rib quillons and a double-sided carved skull.
function oath({low,tri,loft,line,curve,plate,gem,orb,turn,grip,loop,star}){
 grip(0x243229,BRONZE,ghost);
 const rows=[[.09,0,.044,.04,.025],[.182,-.006,.076,.075,.028],[.24,-.009,.05,.055,.024]];
 for(let i=0;i<6;i++){
  const t=i/6, y=.246+i*.104,x=-.009+.042*t*t,fang=[.02,.001,.013,-.004,.017,.004][i];
  rows.push([y,x,.049+.012*t,.052,.023],[y+.063,x+.003,.057+.01*t,.067+.018*t,.024],[y+.088,x+.006,.061+.01*t,.081+.019*t+fang,.024],[y+.098,x+.007,.061+.01*t,.046,.022]);
 }
 rows.push([.903,.045,.065,.067,.021],[.956,.061,.049,.047,.014],[1.055,.114,.0001,.0001,.0001]);
 loft(rows,[IVORY,0x897655,0x1c332b,0x233e28,0x695738,IVORY]);
 for(const s of sides){
  for(let i=0;i<7;i++){
   const t=i/7,x=-.009+.052*t*t,y=.204+.1*i;
   line([[x,y,.024*s,.006],[x-.006,y+.032,.025*s,.004],[x+.008,y+.06,.024*s,.003],[x+.012,y+.105,.024*s,.005]],.004,ghost,FIRE,4);
   for(const q of sides)curve([[x,y,.024*s,.006],[x+q*.023,y+.021,.023*s,.0065],[x+q*.042,y+.044,.018*s,.003],[x+q*.05,y+.075,.008*s,.0001]],.004,IVORY,BONE,low?3:6);
  }
  for(const q of sides)for(let j=0;j<3;j++){
   const reach=.19-j*.037;
   const rib=[[q*.024,.088+j*.015,s*.012,.018],[q*.086,.061+j*.034,s*.021,.017],[q*reach,.089+j*.041,s*.018,.012],[q*(reach+.015),.046+j*.052,s*.015,.009],[q*reach,.007+j*.066,s*.015,.001]];
   curve(rib,.014,IVORY,BONE,low?6:15);
   orb(q*.086,.06+j*.034,.021*s,.014,.014,.013,0x9a7c46,METAL,4);
   if(!low){
    line([[q*.105,.069+j*.036,s*.036,.001],[q*(reach-.01),.085+j*.041,s*.031,.0025],[q*reach,.084+j*.041,s*.029,.001]],.002,BRONZE,METAL,4);
   }
  }
  for(const q of sides)curve([[.035*q,.117,s*.034,.025],[.081*q,.15,s*.03,.021],[.089*q,.226,s*.014,.012],[.061*q,.27,s*.026,.0005]],.012,0xf1d69e,BONE);
  // Cranium, deep sockets, nasal opening, teeth and a gilt brow.
  orb(0,.124,s*.043,.066,.068,.039,IVORY,BONE);
  plate([[-.055,.139],[.055,.139],[.057,.089],[.031,.066],[-.029,.066],[-.057,.089]],.01,IVORY,0xaa8952,.82,.063*s,BONE);
  for(const q of sides){
   orb(.027*q,.116,.08*s,.023,.02,.008,0x04100a,BLACK);
   orb(.026*q,.116,.089*s,.008,.008,.002,ghost,FIRE,4);
   line([[q*.004,.123,s*.09,.006],[q*.037,.141,s*.083,.007],[q*.059,.151,s*.068,.001]],.005,IVORY,BONE);
  }
  tri([0,.105,s*.083],[-.009,.084,s*.078],[.009,.084,s*.078],0x101619,BLACK);
  for(let i=-2;i<=2;i++)orb(i*.012,.066+Math.abs(i)*.003,s*.067,.0056,.015,.008,IVORY,BONE,4);
  curve([[-.061,.144,s*.059],[0,.157,s*.08],[.061,.144,s*.059]],.006,GOLD);
  gem(0,.158,s*.086,s,.011,.016,ghost,4);
 }
 return [.114,1.055];
}
export const patterns={rusty:emberwake,cutlass:tidebreaker,rapier:starfall,bone:oath};
