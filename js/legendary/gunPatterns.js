import {GOLD,LIGHT,BRONZE,IRON,ONYX,IVORY,METAL,LEATHER,FIRE,BONE,BLACK} from './smith.js';
const {sin,cos,PI}=Math, tau=2*PI, sides=[-1,1],black=0x07090f,silver=0xd5e2f3;
export const guns=Object.freeze({
 blunder:{length:1.16,stock:0x6c2419,trim:0xffb34c,barrel:0x48292c,glow:0xff5512,carve:cindermaw},
 dragoon:{length:1.30,stock:0x07505b,trim:0xf8c25c,barrel:0x116575,glow:0x16eff0,carve:riptide},
 navy:{length:1.42,stock:0x332159,trim:0xd0d9ff,barrel:0x453a79,glow:0xbc68ff,carve:nightwatch},
 bone:{length:1.36,stock:0x444231,trim:0xe4bb71,barrel:0x394830,glow:0x93ff46,carve:soulcatcher}
});
// Forged rings have sculpted shoulders. Internal bore has a dark, closed end.
function band(t,y,r,w,col,finish=METAL,x=.06){
 t.turn(x,y,0,[[-w*.6,r*.83],[-w*.42,r*.98],[-w*.32,r],[w*.32,r],[w*.42,r*.98],[w*.6,r*.83]],col,finish,t.low?7:14);
}
function mouth(t,l,diam,trim,glow){
 const {low,turn}=t;
 turn(.06,l,0,[[0,diam],[-.003,diam*.81],[-.04,diam*.72],[-.1,diam*.5],[-.105,0]],black,BLACK,low?9:18);
 turn(.06,l,0,[[-.015,diam*.96],[-.013,diam*1.1],[-.004,diam*1.13],[0,diam*1.07],[0,diam*.84],[-.005,diam*.8]],trim,METAL,low?9:18);
 turn(.06,l,0,[[-.009,diam*.826],[-.016,diam*.84]],glow,FIRE,low?9:18);
}
function socket(t,x,y,s,r,trim,glow,z=.049){
 const {loop,gem,orb,low}=t;
 orb(x,y,z*s,r*1.2,r*1.2,.009,ONYX,METAL,4);
 loop(x,y,(z+.006)*s,r,r,r*.133,trim);
 gem(x,y,(z+.01)*s,s,.74*r,.74*r,glow,low?5:8);
}
// Shared lock and grip anchors. Stock silhouettes, metal finishes, inscriptions,
// muzzle furniture and the silhouettes of the combs vary by design.
function action(t,d,profile,nose,r=.032){
 const {turn,loft,curve,line,plate,orb,low,gem,loop}=t;
 const {length:L,stock,trim,barrel,glow}=d;
 const end=nose;
 const woodRows=[...profile,[.205,-.037,.046,.05,.033],[.255,-.013,.036,.049,.032],[.32,.005,.045,.055,.036],[.41,.012,.048,.042,.034],[.49,.015,.041,.033,.031],[end-.06,.016,.035,.03,.027],[end,.023,.029,.023,.022],[end+.017,.026,.001,.001,.0001]];
 loft(woodRows,[BRONZE,stock,stock,stock,stock,BRONZE],LEATHER);
 turn(.06,.0,0,[[.255,0],[.26,.027],[.286,.043],[.357,.042],[.449,r*1.12],[end-.05,r],[L-.046,r],[L-.02,r*1.05],[L-.008,r*1.05]],barrel,METAL,low?9:16);
 // Polished spine, ramrod, support bands and thimbles.
 line([[.093,.39,0],[.06+r,.667,0],[.06+r,L-.042,0]],.0036,trim);
 turn(-.02,.0,0,[[.473,.004],[.507,.008],[end-.009,.008],[end+.035,.013],[end+.05,.011],[end+.052,0]],GOLD);
 for(const y of [.305,.421,end-.113,end-.015]){
  const rad=y<.462?.046:r+.008;
  band(t,y,rad,.025,trim);
  if(!low)band(t,y+.018,rad*.956,.008,LIGHT);
  if(y>.43)band(t,y,.013,.022,trim,METAL,-.02);
 }
 for(const s of sides){
  const contour=(upper)=>woodRows.slice(1,-1).map(([y,x,b,a,w])=>[x+upper*.71*(upper===1?a:b),y,w*s*.70]);
  for(const u of sides)line(contour(u),.004,trim);
  if(!low)for(let j=0;j<6;j++){
   const y=.185+j*.011;
   line([[-.085+j*.006,y-.012,s*.011],[-.05+j*.005,y,.034*s],[-.016+j*.004,y+.014,s*.031],[.004+j*.005,y+.022,.013*s]],.0034,j%2?BRONZE:trim,METAL,4);
  }
  plate([[-.024,.213],[.039,.274],[.053,.35],[.039,.451],[.004,.478],[-.026,.414],[-.037,.32]],.009,barrel,trim,.83,.035*s);
  for(const y of [.268,.405,.441])orb(.018,y,.046*s,.006,.006,.004,LIGHT,METAL,3);
  // Incised vine along the wrist.
  if(!low){
   const flourish=[[.008,.137,.037*s],[-.014,.17,.037*s],[-.019,.213,.036*s],[-.033,.187,.039*s],[-.015,.148,.04*s,.0001]];
   curve(flourish,.0028,LIGHT,METAL,10);
  }
  // Cock with hooked heel, flint, two jaws and the pivot jewel.
  curve([[.005,.32,.048*s,.017],[.054,.293,.051*s,.014],[.094,.266,.05*s,.011],[.113,.277,.049*s,.013],[.115,.316,.046*s,.005]],.01,trim,METAL,low?6:11);
  plate([[.11,.288],[.124,.305],[.138,.338],[.119,.348],[.105,.324]],.009,IRON,LIGHT,.76,.045*s);
  line([[.128,.281,.047*s],[.139,.294,.047*s],[.133,.328,.047*s]],.007,trim);
  line([[.108,.3,s*.049],[.151,.3,s*.049]],.005,trim);
  orb(.15,.30,s*.049,.006,.011,.006,trim,METAL,3);
  curve([[.062,.331,.045*s],[.071,.366,.046*s],[.102,.359,.045*s],[.137,.35,.045*s,.003]],.008,trim);
  socket(t,.013,.321,s,.031,trim,glow);
  if(!low)for(let i=0;i<5;i++){
   const l=i*.012+.343;
   line([[-.02,l,.044*s],[-.007,l+.009,.045*s,.0008]],.003,trim,METAL,4);
  }
 }
 curve([[-.04,.19,0,.003],[-.049,.244,0,.009],[-.091,.266,0,.011],[-.092,.326,0,.01],[-.041,.353,0,.008],[-.031,.403,0,.003]],.009,trim);
 curve([[-.028,.29,0,.011],[-.045,.308,0],[-.067,.303,0],[-.074,.279,0,.002]],.006,trim);
 // Link the two faces through the centre of the lock.
 for(const [x,y,w,c] of [[.121,.313,.012,IRON],[.073,.349,.009,trim],[.093,.267,.008,trim]])line([[x,y,-.049],[x,y,.049]],w,c,METAL,6);
 // Thick cast heel cap closing the wider end of the carved butt.
 const [y,x,b,a,z]=profile[0];
 turn(x,y,0,[[-.006,0,0],[-.005,(b+a)*.49,z*.92],[.003,(b+a)*.545,z*1.11],[.016,(b+a)*.498,z*1.05],[.022,(b+a)*.464,z*.98]],trim);
}
function helix(t,start,end,rad,count,twist,col,kind,width=.003){
 const n=t.low?11:31;
 for(let j=0;j<count;j++)t.line(Array.from({length:n+1},(_,i)=>{
  const f=i/n,a=tau*(f*twist+j/count),r=typeof rad==='function'?rad(f):rad;
  return [.06+cos(a)*r,start+(end-start)*f,sin(a)*r,width*(.42+.58*sin(PI*f))];
 }),width,col,kind,t.low?3:5);
}

// A dragon's flared bronze jaws. Overlapping crimson scales on the breech,
// ember vents in the bell and swept horns above the two fire opal eyes.
function cindermaw(t,d){
 const {turn,curve,gem,loop,line,low,orb,plate}=t,{length:L,trim,glow}=d;
 const ash=0x401619,ember=0xffb030,red=0xae3121;
 action(t,d,[[.008,-.092,.103,.103,.044],[.034,-.091,.096,.098,.045],[.092,-.075,.093,.089,.044],[.144,-.06,.067,.077,.04],[.165,-.056,.062,.068,.038]],.826,.04);
 const bell=[[.706,.042],[.769,.048],[.792,.058],[.919,.065],[.989,.072],[1.06,.088],[1.116,.11],[1.147,.115]];
 turn(.06,0,0,bell,ash,METAL,low?12:24);
 for(const [y,r] of [[.755,.053],[.907,.074],[1.115,.117]]){
  band(t,y,r,.036,trim);band(t,y-.027,r*.94,.009,glow,FIRE);
 }
 for(let j=0;j<12;j++){
  const a=tau*(j+.5)/12;
  const spiral=(th,delta)=>bell.slice(2).map(([y,r],i)=>[.06+cos(a+i*.175+delta)*(r+.001),y,sin(a+i*.175+delta)*(r+.001),th*(.33+sin(.4+i*.53))]);
  line(spiral(.004,0),.004,glow,FIRE,4);
  if(!low)line(spiral(.002,-.077),.002,GOLD,METAL,4);
 }
 mouth(t,L,.115,trim,glow);
 for(const s of sides){
  for(let i=0;i<5;i++){
   const y=.473+i*.055;
   plate([[.094,y],[.081,y+.075],[.042,y+.104],[.048,y+.04],[-.011,y+.018],[.037,y+.009]],.008,i%2?red:0x731b18,LIGHT,.76,s*.036);
   line([[.018,y+.012,.044*s],[.041,y+.024,s*.046],[.063,y+.018,.044*s,.001]],.003,glow,FIRE,4);
  }
  // Dragon cheek over the fluted bell and a long swept-back horn.
  plate([[.082,.82],[.126,.94],[.155,.989],[.107,.987],[.115,1.044],[.077,1.089],[.018,1.064],[-.034,.959],[.023,.978],[.015,.911],[.06,.951]],.016,red,trim,.78,s*.068);
  curve([[.079,.986,s*.081,.019],[.121,.934,s*.067,.019],[.154,.851,s*.063,.012],[.215,.786,s*.039,.0007]],.014,LIGHT);
  curve([[.064,.965,s*.083,.014],[.055,1.009,s*.089,.015],[.081,1.064,s*.095,.0004]],.01,ONYX);
  gem(.069,1.01,s*.098,s,.019,.027,glow,4);
  for(let j=0;j<3;j++){
   const y=1.091-j*.034;
   line([[.009,y,s*.087,.013],[-.035+j*.004,y-.019,s*.084,.006],[-.051+j*.009,y-.04,s*.07,.0004]],.01,IVORY,BONE,6)
  }
  // Sunwheel on the butt. The rays transition into scorched gold chevrons.
  for(let i=0;i<12;i++){
   const a=i*tau/12,from=(r,delta)=>[-.085+cos(a+delta)*r,.078+sin(a+delta)*r,s*(.049-r*.12)];
   line([[...from(.03,0),.009],[...from(.051,.34),.006],[...from(.067,.24),.001]],.007,i%2?GOLD:ember);
  }
  socket(t,-.085,.078,s,.04,trim,glow,.047);t.star(-.085,.078,s*.074,.018,s,LIGHT);
  line([[-.012,.026,.03*s],[-.014,.114,.032*s],[.008,.197,.018*s,.001]],.005,trim);
  if(!low)for(let i=0;i<7;i++)orb(-.17+.15*i/6,.028,s*.034,.004,.004,.004,trim,METAL,3);
 }
 for(let i=0;i<4;i++){
  const y=.815+i*.067,h=.116+i*.009;
  plate([[h-.014,y-.026],[h+.062,y-.072],[h+.04,y-.019],[h+.019,y+.028],[h-.018,y+.052]],.014,red,trim,.75);
 }
}
// Sea-serpent prow with split fins and a large spiral shell in the butt.
function riptide(t,d){
 const {turn,plate,orb,curve,line,low,gem,loop}=t,{length:L,glow,trim}=d;
 const blue=0x146b83,pearl=0xdefbff,deep=0x0d3341;
 action(t,d,[[.01,-.107,.098,.098,.042],[.049,-.079,.088,.106,.045],[.103,-.058,.078,.086,.041],[.169,-.048,.054,.068,.038]],.936,.034);
 helix(t,.41,1.07,.035,3,.92,glow,FIRE,.0036);
 helix(t,.437,1.076,.0355,3,1.21,trim,METAL,.0027);
 turn(.06,0,0,[[.955,.034],[.986,.044],[1.006,.052],[1.115,.048],[1.15,.039],[1.228,.048],[1.293,.048]],deep);
 for(const y of [.557,.703,.891,1.013,1.207,1.264]){
  const r=y<1?.041:.055;
  band(t,y,r,.022,trim);band(t,y-.017,r*.969,.008,glow,FIRE);
 }
 mouth(t,L,.05,trim,glow);
 for(const s of sides){
  const fx=-.082,fy=.09;
  let v=[];
  const N=low?18:49;
  for(let j=0;j<=N;j++){
   const f=j/N,a=14*f,r=.077*(1-f)+.004;
   v.push([fx+r*cos(a),fy+r*sin(a),s*(.03+.036*f),.011-.006*f]);
   if(!low&&j%4===0)orb(fx+r*cos(a),fy+r*sin(a),s*(.038+.03*f),.004,.004,.004,LIGHT,METAL,3);
  }
  line(v,.008,trim);line(v.map(([x,y,z,w])=>[x,y,z+s*w,w*.36]),.003,glow,FIRE,4);
  orb(fx,fy,s*.07,.015,.015,.014,pearl,BONE,5);
  curve([[-.178,.013,.027*s],[-.129,.109,.028*s],[-.071,.179,.033*s],[-.022,.186,.029*s],[-.009,.16,.035*s],[-.028,.145,.038*s,.001]],.006,trim);
  for(const off of [-.006,.011]){
   const n=low?11:25;
   line(Array.from({length:n+1},(_,i)=>[.022+off+.019*sin(4.5*PI*i/n),.425+.493*i/n,s*.034,.004]),.004,off<0?glow:trim,off<0?FIRE:METAL);
  }
  for(let i=0;i<5;i++){
   const y=.49+i*.092;
   if(!low)loop(.018,y,.037*s,.016,.025,.003,trim);
   gem(.018,y,.038*s,s,.009,.016,glow,4);
  }
  // High dorsal fin, side barbels and a forked crest.
  plate([[.052,.935],[.097,.992],[.112,1.116],[.104,1.227],[.057,1.276],[.011,1.194],[.027,1.128],[-.012,1.033],[.039,1.065]],.009,blue,LIGHT,.76,.046*s);
  curve([[.066,1.143,.055*s,.01],[.019,1.174,.066*s,.008],[-.022,1.103,.065*s,.006],[-.068,.99,.049*s,.003],[-.044,.942,.045*s,.001]],.007,trim);
  socket(t,.073,1.142,s,.025,trim,glow,.057);
  for(let j=0;j<3;j++){
   const x=.048+j*.027,y=1.098-j*.021;
   curve([[x,y,s*.051,.012],[x+.021,y-.072,s*(.072+j*.008),.016],[x+.044,y-.168,s*.051,.0006]],.011,j%2?GOLD:blue);
   curve([[x+.006,y,s*.066,.004],[x+.021,y-.072,s*(.088+j*.008),.003],[x+.044,y-.168,s*.051,.0004]],.003,glow,FIRE);
  }
  curve([[.087,1.244,.029*s],[.053,1.221,.055*s],[.037,1.171,.046*s,.001]],.005,pearl);
 }
 const wave=[[.083,1.154],[.137,1.118],[.169,1.063],[.177,1.008],[.211,.971],[.184,.982],[.143,1.029],[.157,.914],[.116,.987],[.09,1.015]];
 plate(wave,.015,blue,LIGHT,.8);
 for(const s of sides)curve([[.101,1.132,.015*s],[.14,1.094,.016*s],[.17,1.017,.013*s],[.198,.983,.006*s,.0001]],.004,glow,FIRE);
}
// A long, slim night-blue naval gun. Pairs of crescent sights, a working
// visual astrolabe and a sequence of silver star points down the rib.
function nightwatch(t,d){
 const {plate,line,curve,turn,star,loop,gem,orb,low}=t,{length:L,glow,trim}=d;
 const ink=0x221c49,periwinkle=0x8975de;
 action(t,d,[[.009,-.088,.082,.082,.041],[.027,-.072,.086,.099,.044],[.103,-.069,.064,.086,.04],[.144,-.056,.052,.09,.038],[.157,-.056,.05,.062,.036]],1.063,.031);
 turn(.06,0,0,[[.901,.032],[1.018,.037],[1.131,.036],[1.23,.028],[1.346,.039],[1.412,.041]],ink);
 for(const y of [.502,.794,.989,1.09,1.301,1.38]){
  const r=y<1?.039:.045;band(t,y,r,.025,trim);band(t,y-.019,r*.99,.008,GOLD);
 }
 helix(t,1.054,1.377,.037,4,.42,periwinkle,FIRE,.0035);
 mouth(t,L,.043,trim,glow);
 for(const s of sides){
  const x=-.073,y=.082;
  for(let j=0;j<8;j++){
   let a=tau*j/8,r=j%2?.06:.083;
   const p=(a,r)=>[x+cos(a)*r,y+sin(a)*r];
   plate([p(a-.51,.024),p(a,r),p(a+.51,.024),[x,y]],.007,trim,j%2?GOLD:LIGHT,.69,s*.044);
  }
  for(const r of [.05,.06])loop(x,y,.048*s,r,r,.0025,GOLD);
  socket(t,x,y,s,.028,trim,glow,.05);star(x,y,s*.075,.014,s,0xffedff);
  const pts=[[.03,.46],[.006,.524],[.026,.601],[.016,.677],[.046,.776],[.009,.868],[.025,.951],[.014,1.036]];
  line(pts.map(([x,y])=>[x,y,.035*s]),.0017,GOLD,METAL,4);
  for(const [x,y] of pts){
   star(x,y,.036*s,.018,s,trim);gem(x,y,.038*s,s,.006,.008,glow,4);
  }
  if(!low)for(let i=0;i<29;i++)orb(.058,.485+i*.019,s*.034,.0019,.0019,.0019,i%2?glow:LIGHT,FIRE,3);
  line([[.074,.443,.034*s],[.069,.738,.033*s],[.069,1.06,.035*s]],.003,glow,FIRE,4);
  // Crescent moon in a pierced orbital mount.
  const px=.059,py=1.202;
  loop(px,py,s*.036,.066,.085,.0037,trim);
  loop(px,py,s*.044,.046,.055,.006,GOLD,METAL,.53,5.76);
  star(px,py,s*.046,.047,s,trim,8);
  gem(px,py,s*.053,s,.019,.021,glow,6);
  for(const q of sides){
   const X=v=>px+q*v;
   plate([[X(.029),1.176],[X(.101),1.088],[X(.07),1.177],[X(.076),1.238],[X(.03),1.309],[X(.049),1.204]],.008,periwinkle,trim,.73,.024*s);
   curve([[X(.026),1.356,.026*s],[X(.077),1.278,.04*s],[X(.085),1.117,.038*s],[X(.031),1.045,.026*s,.0001]],.004,GOLD);
  }
 }
}

// The bleached rib cage is open between the vertebrae. A jade flame runs
// beneath the bones into the sockets of the ivory skull on each cheek.
function soulcatcher(t,d){
 const {turn,plate,orb,curve,line,low,gem,loop}=t,{length:L,glow,trim}=d;
 const ash=0x334036,old=0xb09871;
 action(t,d,[[.009,-.096,.098,.098,.042],[.052,-.091,.11,.113,.045],[.087,-.07,.088,.11,.043],[.149,-.067,.069,.085,.042],[.193,-.056,.057,.063,.038]],.938,.037);
 turn(.06,0,0,[[.461,.033],[.561,.038],[.887,.038],[1.05,.036],[1.19,.046],[1.269,.04],[1.35,.059]],ash);
 for(const y of [.533,.668,.817,.989,1.119,1.212,1.319]){
  const r=y<1.1?.045:y<1.3?.052:.063;
  band(t,y,r,.018,trim);band(t,y-.018,r*.933,.012,glow,FIRE);
 }
 helix(t,.44,1.29,.039,5,.486,glow,FIRE,.005);
 mouth(t,L,.059,IVORY,glow);
 for(const s of sides){
  // Skull in local coordinates. Teeth follow the angle of the curved stock.
  function skull(x,y,r,z){
   const point=(i,j,k=0,rad)=>[x+r*i,y+r*j,(z+k*r)*s,...(rad?[rad*r]:[])];
   const round=(i,j,k,w,h,l,col,m)=>orb(...point(i,j,k),w*r,h*r,l*r,col,m,low?3:5);
   round(.22,0,0,.79,.895,.38,IVORY,BONE);
   round(-.325,0,.077,.427,.72,.271,IVORY,BONE);
   for(const q of sides){
    round(-.018,.388*q,.354,.271,.278,.077,black,BLACK);
    round(-.045,.38*q,.427,.103,.12,.031,glow,FIRE);
    line([point(.073,.094*q,.375,.052),point(.301,.582*q,.345,.089),point(.29,.767*q,.211,.014)],.003,IVORY,BONE,6);
   }
   plate([[-.248,0],[-.54,.13],[-.483,0],[-.54,-.13]].map(([i,j])=>[x+i*r,y+j*r]),.003,black,old,.97,s*(z+.35*r));
   for(let j=-2;j<=2;j++)round(-.768,.199*j,.169,.217-.022*Math.abs(j),.089,.143,IVORY,BONE);
   if(!low)line([point(.94,-.13,.187,.026),point(.55,-.26,.358,.022),point(.61,-.055,.351,.021),point(.292,.024,.405,.006)],.001,old,BLACK,4);
  }
  skull(-.083,.093,.071,.048);
  for(let j=0;j<8;j++){
   const y=.467+j*.069,rx=.041+.006*sin(j);
   curve([[.103,y-.045,0,.008],[.088,y-.005,s*rx,.013],[.037,y+.012,s*.051,.012],[-.01,y+.002,s*.042,.009],[-.045,y-.045,s*.029,.0005]],.011,IVORY,BONE,low?5:12);
   if(!low)curve([[.081,y-.014,s*(rx+.008),.002],[.037,y+.005,s*.061,.002],[-.006,y-.007,s*.047,.001]],.002,old,METAL,6);
  }
  for(let j=0;j<3;j++){
   const x=.108-j*.038;
   curve([[x,1.273,s*.034,.016],[x+.019,1.209,s*.058,.018],[x+.016,1.101,s*.072,.014],[x+.061,1.026-j*.035,s*.047,.0001]],.015,IVORY,BONE);
  }
  skull(.064,1.211,.047,.06);
  curve([[-.157,.022,.035*s,.007],[-.169,.104,.041*s,.009],[-.103,.171,.044*s,.01],[-.099,.238,.034*s,.0001]],.006,IVORY,BONE);
  curve([[.004,.03,.036*s,.009],[.038,.091,.031*s,.008],[.016,.169,.029*s,.01],[.062,.227,.022*s,.0001]],.006,IVORY,BONE);
 }
 for(let i=0;i<5;i++){
  const y=.52+i*.112;
  line([[.09,y,0,.014],[.117,y-.008,0,.009],[.14,y-.039,0,.0001]],.01,IVORY,BONE,6);
 }
}
