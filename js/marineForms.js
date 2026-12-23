// A unit length along +Z. Hull stations give [z, half beam, back, belly].
// Fins use separate tapered foil sections, so their edges also read end-on.
import * as T from 'three';
import { whaleForms, whalePigment } from './whaleForms.js';

export const sharkKinds = ['shark','hammerhead','tiger','blacktip'];

const FORMS = {
  ...whaleForms,
  hammerhead: {
    skin:[0x273f46,0x719597,0xe2ece4],
    body:[[-.39,.006,.026,.015],[-.34,.014,.021,-.013],[-.27,.02,.026,-.024],
      [-.16,.031,.044,-.037],[-.04,.05,.061,-.05],[.092,.062,.078,-.067],
      [.193,.064,.073,-.063],[.27,.058,.061,-.057],[.327,.052,.046,-.05],
      [.37,.046,.036,-.042],[.419,.047,.023,-.035],[.463,.042,.012,-.026],
      [.491,.028,.003,-.02],[.5,.001,-.006,-.008]],
    dorsal:[[.043,.145,-.022,.014],[.081,.116,.006,.011],[.153,.084,.047,.008],
      [.209,.045,.017,.005],[.238,.012,-.01,.003],[.25,-.019,-.021,.001]],
    flipper:[[.04,.191,.074,.01,-.032],[.073,.154,.058,.012,-.05],[.14,.078,.038,.007,-.063],
      [.178,.025,.012,.005,-.073],[.194,-.012,-.014,.001,-.078]],
    eye:[.427,.1,.009],
  },
  tiger: {
    skin:[0x373d3d,0xa49d86,0xede6ce],
    body:[[-.387,.009,.021,.008],[-.34,.018,.022,-.016],[-.245,.024,.031,-.033],
      [-.137,.046,.055,-.054],[-.02,.065,.08,-.075],[.104,.082,.089,-.086],
      [.202,.094,.092,-.091],[.288,.091,.078,-.084],[.35,.084,.053,-.071],
      [.40,.079,.028,-.061],[.447,.073,.013,-.048],[.478,.059,.002,-.034],
      [.494,.035,-.01,-.024],[.5,.001,-.014,-.017]],
    dorsal:[[.055,.134,-.064,.018],[.093,.097,-.048,.014],[.146,.045,-.015,.01],
      [.166,.013,-.02,.008],[.179,-.017,-.031,.004],[.18,-.03,-.033,.001]],
    flipper:[[.054,.174,.021,.014,-.031],[.10,.15,.003,.013,-.047],[.143,.099,-.008,.011,-.06],
      [.186,.048,-.035,.009,-.072],[.223,-.021,-.063,.006,-.08],[.24,-.068,-.072,.001,-.082]],
    eye:[.396,-.008,.0078],
  },
  blacktip: {
    skin:[0x504636,0xb2a77d,0xf3efd9],
    body:[[-.386,.005,.024,.012],[-.34,.013,.022,-.013],[-.24,.024,.03,-.028],
      [-.112,.034,.041,-.039],[.02,.05,.059,-.054],[.17,.064,.068,-.068],
      [.264,.064,.059,-.066],[.328,.057,.049,-.054],[.396,.047,.027,-.04],
      [.45,.033,.009,-.027],[.48,.022,0,-.019],[.496,.009,-.005,-.014],[.5,.001,-.008,-.009]],
    dorsal:[[.036,.13,-.044,.014],[.074,.102,-.021,.011],[.12,.07,.011,.008],
      [.155,.034,.005,.006],[.179,.008,-.01,.004],[.182,-.012,-.014,.001]],
    flipper:[[.037,.206,.079,.011,-.024],[.071,.17,.04,.009,-.038],[.125,.104,.011,.008,-.055],
      [.167,.048,-.01,.007,-.069],[.201,-.007,-.032,.004,-.076],[.211,-.046,-.048,.001,-.081]],
    eye:[.364,.076,.009],
  },

  dolphin: {
    skin: [0x253e50, 0x7894a4, 0xe4e9df],
    body: [
      [-.436,.003,.004,-.004],[-.381,.012,.021,-.021],[-.31,.018,.030,-.031],
      [-.20,.035,.05,-.054],[-.08,.061,.077,-.074],[.05,.08,.094,-.088],
      [.16,.085,.10,-.087],[.24,.079,.099,-.076],[.295,.067,.09,-.065],
      [.337,.055,.076,-.055],[.365,.044,.052,-.048],[.384,.037,.018,-.044],
      [.40,.031,.003,-.041],[.45,.023,-.002,-.035],[.485,.017,-.002,-.029],
      [.497,.009,-.007,-.022],[.5,.001,-.014,-.015]],
    dorsal: [[.054,.063,-.137,.017],[.084,.026,-.121,.014],[.116,-.003,-.084,.009],
      [.148,-.038,-.082,.005],[.174,-.077,-.10,.003],[.184,-.108,-.111,.001]],
    flipper: [[.048,.205,.11,.014,-.042],[.084,.186,.079,.012,-.06],[.117,.146,.056,.009,-.079],
      [.15,.098,.038,.007,-.098],[.17,.056,.019,.004,-.109],[.181,.009,.005,.001,-.111]],
    fluke: [[0,-.361,-.445,.012,0],[.021,-.368,-.458,.013,0],[.073,-.384,-.457,.012,.004],
      [.119,-.408,-.456,.009,.006],[.157,-.442,-.466,.006,.003],[.181,-.477,-.483,.003,-.003],[.187,-.499,-.5,.001,-.006]],
    eye: [.301,-.135,.0081],
  },
  shark: {
    skin: [0x263543,0x758b98,0xf1eee2],
    body: [[-.39,.005,.036,.026],[-.34,.018,.026,-.015],[-.288,.025,.029,-.028],
      [-.213,.038,.039,-.041],[-.12,.058,.059,-.058],[.012,.082,.084,-.077],
      [.14,.093,.094,-.089],[.218,.09,.086,-.09],[.285,.084,.074,-.08],
      [.343,.073,.056,-.067],[.397,.058,.035,-.052],[.437,.043,.018,-.037],
      [.476,.024,.002,-.024],[.495,.01,-.006,-.018],[.5,.001,-.012,-.013]],
    dorsal: [[.054,.074,-.115,.017],[.09,.04,-.108,.014],[.142,.002,-.068,.009],
      [.185,-.036,-.064,.006],[.201,-.055,-.064,.003],[.202,-.061,-.062,.001]],
    flipper: [[.052,.177,.044,.016,-.035],[.107,.136,.002,.014,-.053],[.153,.088,-.018,.011,-.066],
      [.204,.015,-.055,.008,-.078],[.242,-.057,-.094,.005,-.085],[.257,-.102,-.111,.002,-.087],[.259,-.114,-.115,.001,-.086]],
    eye: [.366,.073,.0083],
  },
  whale: {
    skin: [0x172534,0x3d505f,0xb2c3c6],
    body: [[-.426,.005,.006,-.006],[-.377,.014,.024,-.022],[-.31,.023,.036,-.036],
      [-.23,.037,.054,-.052],[-.13,.06,.07,-.073],[.015,.091,.094,-.103],
      [.13,.107,.104,-.117],[.23,.106,.099,-.115],[.302,.097,.086,-.104],
      [.359,.086,.062,-.088],[.417,.07,.046,-.066],[.462,.049,.035,-.047],
      [.49,.027,.023,-.026],[.5,.003,.01,.006]],
    dorsal: [[.035,-.061,-.224,.019],[.066,-.104,-.216,.013],[.084,-.142,-.2,.008],
      [.1,-.166,-.188,.005],[.114,-.191,-.199,.003],[.114,-.199,-.2,.001]],
    flipper: [[.065,.218,.124,.018,-.042],[.118,.19,.085,.016,-.063],[.182,.12,.038,.013,-.083],
      [.246,.057,-.021,.011,-.098],[.298,-.004,-.065,.009,-.106],[.341,-.067,-.102,.006,-.113],
      [.365,-.108,-.12,.004,-.119],[.37,-.127,-.128,.001,-.121]],
    fluke: [[0,-.33,-.435,.014,0],[.016,-.336,-.463,.015,0],[.05,-.345,-.471,.016,.003],
      [.093,-.355,-.464,.014,.007],[.14,-.373,-.458,.011,.01],[.182,-.402,-.458,.009,.009],
      [.215,-.437,-.47,.006,.005],[.24,-.477,-.488,.003,0],[.248,-.499,-.5,.001,-.004]],
    eye: [.26,-.21,.0052],
  },
};
const { sin,cos,PI }=Math;
const mix=T.MathUtils.lerp, smooth=T.MathUtils.smoothstep;
function loft(rows, steps) {
  const out = [];
  for(let i=0;i<rows.length-1;i++) {
    const a=rows[Math.max(0,i-1)],b=rows[i],c=rows[i+1],d=rows[Math.min(rows.length-1,i+2)];
    for(let j=0;j<steps;j++) {
      const t=j/steps;
      out.push(b.map((v,k)=>v+(c[k]-v)*t*t*(3-2*t)+.5*t*(1-t)*((c[k]-a[k])*(1-t)-(d[k]-v)*t)));
    }
  }
  out.push(rows.at(-1));
  return out;
}

export function marineForm(kind,low=false,balanced=false) {
  const f=FORMS[kind], shark=sharkKinds.includes(kind), whale=kind==='whale';
  const hammer=kind==='hammerhead',tiger=kind==='tiger',blacktip=kind==='blacktip';
  const cetacean=!!whaleForms[kind];
  const [back,side,belly]=f.skin.map(x=>new T.Color(x));
  const dark=new T.Color(0x0b141c),lip=new T.Color(0x233039),silver=new T.Color(0xd7e6ea);
  const body=loft(f.body,tiger?(low?3:balanced?5:7):low?1:balanced?(cetacean?3:2):cetacean?6:shark?7:5), pos=[], col=[], idx=[], fin=[],jaw=[],enamel=[];
  function put(x,y,z,c,w=0,hinge=0,fang=0) {
    pos.push(x,y,z);col.push(c.r,c.g,c.b);fin.push(w);jaw.push(hinge);enamel.push(fang);
  }
  function tube(rows,n,vertex,reverse=false) {
    const base=fin.length;
    for(let j=0;j<rows.length;j++) for(let i=0;i<n;i++) {
      const a=i*2*PI/n;
      vertex(rows[j],cos(a),sin(a),j);
      if(!j)continue;
      const u=base+j*n+i,v=base+j*n+(i+1)%n;
      if(reverse)idx.push(u-n,u,v-n, u,v,v-n);
      else idx.push(u-n,v-n,u, u,v-n,v);
    }
    // Seal both end caps. Tip rings are small, but can fill pixels at close range.
    for(const end of [false,true]){
      const b=base+(end?rows.length-1:0)*n;
      for(let i=1;i<n-1;i++)if(end!==reverse)idx.push(b,b+i,b+i+1);else idx.push(b,b+i+1,b+i);
    }
  }
  // Locate face details on the same profile used by both detail levels.
  function surface(z,v,s=1){
    let i=1;
    while(i<body.length-1&&body[i][0]<z)i++;
    const a=body[i-1],b=body[i],t=(z-a[0])/(b[0]-a[0]);
    const r=mix(a[1],b[1],t),hi=mix(a[2],b[2],t),lo=mix(a[3],b[3],t);
    return [s*r*Math.sqrt(Math.max(0,1-v*v)),mix(lo,hi,.5+.5*v),z];
  }
  const tone=new T.Color();
  function paintBody(z,x,v,r=0){
    const ripple=.032*sin(z*47+v*4)+.021*sin(z*113+v*8)+.014*cos(z*227+v*11);
    let line=shark?-.21+.11*sin(12*z)+ripple : whale?-.56+ripple*1.6 : -.36+.11*sin(z*12)+.09*cos(z*19);
    tone.copy(back).lerp(side,1-smooth(v,-.11,.94));
    tone.lerp(belly,1-smooth(v-line,shark?-.095:-.20,shark?.075:.18));
    if(cetacean)whalePigment(kind,tone,z,r*x,v,'body',0);
    else if(tiger){
      // The vertical bars break into shorter strokes toward the lateral line.
      const band=sin(z*132+v*.83+sin(z*51)*.85+.34*sin(9*v+z*34));
      const fade=smooth(v+.17*sin(z*76),-.35,.47)*(1-smooth(z,.195,.33));
      tone.lerp(dark,.8*fade*smooth(band,.01,.83));
    }else if(blacktip){
      tone.lerp(silver,.84*(1-smooth(Math.abs(v+.14-.14*sin(11*z)),.02,.12)));
    }else if(whale) {
      const patch=.5+.3*sin(z*92+v*3)+.2*sin(z*149-v*13);
      tone.lerp(silver,.52*smooth(patch,.65,.95)*smooth(-v,.22,.86));
    } else if(!shark){
      // Dorsal cape, sweeping flank blaze and a dark line from the eye to the flipper.
      tone.lerp(back,.56*smooth(v,.17+.19*sin(10*z),.28+.19*sin(10*z)));
      tone.lerp(dark,.49*(1-smooth(Math.abs(v+.14+(.30-z)*2.95),.025,.18))*smooth(z,.12,.205));
    }
    tone.multiplyScalar(1+.038*sin(67*z+5*v)*cos(v*14+z*81));
  }
  // Split the underside of the head into a separate lower arc with matched
  // lip vertices. Inward-facing palate strips close the hinge in every pose.
  function sharkHead(){
    const nu=low?12:balanced?23:36,nl=low?6:balanced?10:16;
    const start=.27,end=.445;
    const width=z=>Math.min(1,Math.max(0,(z-start)/(end-start)));
    const line=z=>{const t=width(z);return -.245-.441*t-.314*t**5};
    const edge=z=>smooth(z,start,start+.026);
    const gum=new T.Color(0x904751),ink=new T.Color(0x250e1c),ivory=new T.Color(0xfff7d9);
    const arc=(bottom,count)=>{
      let prev=-1;
      for(const [z,r,hi,lo] of body){
        const row=fin.length, lip=Math.asin(line(z));
        for(let j=0;j<=count;j++){
          const a=bottom?PI-lip+(PI+2*lip)*j/count:lip+(PI-2*lip)*j/count;
          const open=edge(z)*(z<=end?1:0),w=bottom?open:0;
          // Pin the bottom to a point before the snout. The narrow seam
          // is bridged by the palate where the row meets the stationary tip.
          const v=sin(a),x=cos(a);
          let y=mix(lo,hi,.5+.5*v);
          paintBody(z,x,v);
          const rim=1-smooth(Math.min(j,count-j),0,bottom?1.7:1.03);
          if(z>start&&z<end)tone.lerp(lipInk,.83*rim*open);
          put(x*r,y,z,tone,0,w);
          if(prev!==-1&&j){const k=row+j,b=prev+j;idx.push(b-1,b,k-1,k-1,b,k)}
        }
        prev=row;
      }
    };
    const lipInk=new T.Color(0x2a2121);
    const where=body.findIndex(p=>p[0]>end);if(where>0){const a=body[where-1],b=body[where];if(end-a[0]>1e-5)body.splice(where,0,a.map((x,j)=>j===0?end:mix(x,b[j],(end-a[0])/(b[0]-a[0]))))}
    arc(false,nu);arc(true,nl);
    const rows=body.map(r=>r[0]).filter(z=>z>=start&&z<=end);
    for(const side of [-1,1]){
      let prev=-1;
      for(const z of rows){
        const [x,y]=surface(z,line(z),side);
        const k=fin.length;
        for(let j=0;j<=6;j++){
          const v=j/6;
          put(x*(1-.50*sin(v*PI)),y,z-.016*sin(PI*v),j===0||j===6?gum:ink,0,edge(z)*v,2);
          if(prev>=0&&j){const h=k+j,b=prev+j;idx.push(b-1,b,h-1,h-1,b,h)}
        }

        prev=k;
      }
      if(low)continue;
      const total=kind==='shark'?15:12;
      for(let tooth=0;tooth<total;tooth++)for(const lower of [false,true]){
        const f=(tooth+(lower?.9:.42))/total;
        const z=start+.021+(end-start-.024)*f;
        const [x,y]=surface(z,line(z),side);
        const w=(end-start-.026)*(.397+.016*sin(9*tooth))/total;
        const tall=(.005+.013*f)*(lower?.77:1)*(.95+.11*sin(tooth*7.2))*(1-.4*smooth(f,.82,1));
        const root=lower?1:0,k=fin.length;
        for(const dir of [-1,1]){
          const zz=z+w*dir,[xx,yy]=surface(zz,line(zz),side);
          put(xx*.995,yy,zz,ivory,0,root);
        }
        put(.959*x,y,z-w*.32,ivory,0,root,(lower?1:-1)*tall);
        put(x*1.003,y,z,ivory,0,root,(lower?1:-1)*tall*.32);
        idx.push(k,k+3,k+2,k+1,k+2,k+3,k,k+1,k+3);
      }
    }
  }
  if(shark&&!hammer)sharkHead();
  else tube(body,low?14:balanced?26:48,([z,r,hi,lo],x,v)=>{
    paintBody(z,x,v,r);
    put(r*x,mix(lo,hi,.5+.5*v),z,tone);
  });
  // A foil spans either Y (dorsal / caudal fins) or X (paired flippers / flukes).
  function foil(rows,s,vertical,part) {
    const pectoral=part==='arm',fluke=part==='fluke';
    const stations=loft(rows,low?1:balanced?(whale&&pectoral?3:2):whale&&pectoral?5:3);
    tube(stations,low?6:balanced?8:12,([span,front,rear,thick,y],u,v,j)=>{
      const t=j/(stations.length-1), grain=sin(t*63);
      let z=mix(rear,front,.5+.5*u);
      if(whale&&!low){
        if(pectoral&&u>.1)z+=.004*grain*u*t;
        if(fluke&&u<0)z+=.0025*grain*u*(1-t);
      }
      tone.copy(back).lerp(side,.32+.19*u);
      if(!vertical)tone.lerp(belly,.89*smooth(-v,-.24,.76));
      if(whale&&pectoral)tone.lerp(silver,smooth(t+.046*grain+.08*u,.09,.42)*(.82+.14*v));
      if(whale&&fluke)tone.lerp(silver,smooth(-v,.05,.89)*(.7+.28*grain));
      if(cetacean)whalePigment(kind,tone,z,vertical?thick*v:s*span,v,part,t);
      if(shark)tone.lerp(dark,.52*smooth(t,.58,.95));
      if(part==='caudal'){
        tone.copy(side).lerp(back,.16+.65*smooth(Math.abs(span),.015,.134));
        tone.lerp(belly,.82*(1-smooth(span,-.037,.006))*(1-smooth(-span,.015,.08)));
      }
      if(blacktip){
        const cap=t+.08*u;
        tone.lerp(silver,smooth(cap,.42,.65)).lerp(dark,smooth(cap,.63,.74));
      }
      if(vertical)put(thick*v,s*span,z,tone);
      else put(s*span,y+thick*v,z,tone,pectoral?t:0);
    },vertical?s<0:s>0);
  }
  foil(f.dorsal,1,true,'dorsal');
  if(shark){
    // A tall second dorsal for hammerheads. The long-tailed species
    // have a much smaller lower lobe than the crescent-tailed white.
    if(hammer)foil([[.02,-.16,-.269,.007],[.062,-.199,-.24,.006],[.099,-.252,-.256,.001]],1,true);
    else foil([[.02,-.178,-.26,.007],[.044,-.207,-.241,.005],[.068,-.241,-.245,.001]],1,true);
    // One continuous caudal foil from ventral lobe to dorsal tip, with
    // a rounded peduncle. The spine weights carry both lobes as a unit.
    if(kind!=='shark'){
      const rise=hammer?.216:tiger?.172:.188;
      foil([[-(tiger?.084:.106),-.425,-.428,.001],[-.049,-.364,-.399,.008],
        [-.022,-.323,-.399,.011],[.004,-.282,-.407,.016],[.048,-.32,-.396,.013],
        [rise*.66,-.384,-.438,.008],[rise*.82,-.425,-.447,.006],
        [rise*.9,-.453,-.48,.004],[rise,-.498,-.5,.0007]],1,true,'caudal');
    }else{
      foil([[-.139,-.438,-.44,.001],[-.103,-.407,-.425,.005],
        [-.06,-.369,-.411,.009],[-.035,-.335,-.4,.012],[-.017,-.296,-.397,.015],
        [.008,-.283,-.397,.019],[.034,-.315,-.402,.016],[.055,-.354,-.407,.014],
        [.10,-.39,-.439,.009],[.15,-.431,-.466,.006],[.177,-.463,-.48,.004],
        [.184,-.475,-.49,.003],[.196,-.498,-.5,.0008]],1,true,'caudal');
    }
  }
  function bead([x,y,z],rx,ry,rz,c,n=low?5:balanced?10:16) {
    tube(low?[-1,-.25,.55,1]:[-1,-.81,-.42,0,.42,.81,1],n,(k,u,v)=>{
      const r=Math.sqrt(1-.999*k*k);
      put(x+rx*u*r,y+ry*v*r,z+rz*k,c);
    });
  }
  function seam(s,curve,width,c,slit=false) {
    const base=fin.length;
    for(const [z,v] of (slit?loft(curve,low?1:3):curve)) {
      const [x,y]=surface(z,v,s);
      const r=width*(z===curve[0][0]||z===curve.at(-1)[0] ? .32 : 1);
      const a=fin.length;
      if(slit){
        put(x+s*.0016,y,z+r,c);put(x+s*.0016,y,z-r,c);
      }else{
        put(x+s*.0012,y+r,z,c);put(x+s*.00125,y-r,z,c);
      }
      if(a>base)idx.push(a-2,a-1,a, a,a-1,a+1);
    }
  }
  const mouth=f.mouth||(shark ? [[.296,-.36],[.319,-.43],[.344,-.57],[.37,-.66],[.393,-.74],[.417,-.84],[.437,-.99]]
    :whale?[[.232,-.28],[.27,-.32],[.31,-.33],[.35,-.34],[.394,-.31],[.42,-.23],[.452,-.12],[.477,.025],[.492,.12],[.5,.18]]
      :[[.312,-.41],[.328,-.377],[.344,-.408],[.36,-.458],[.372,-.42],[.38,-.32],[.39,-.14],[.4,-.035],[.43,-.055],[.47,-.12],[.49,-.23],[.5,-.3]]);
  for(const s of [-1,1]){
    foil(f.flipper,s,false,'arm');
    if(shark){
      foil([[.021,-.079,-.164,.008,-.045],[.051,-.117,-.162,.006,-.06],[.077,-.164,-.167,.001,-.067]],s,false,'arm');
      for(let i=0;i<5;i++){
        const z=.192+i*.015;
        if(!low)seam(s,[[z-.003,.256],[z+.001,.12],[z+.001,-.06],[z-.003,-.21],[z-.01,-.31]],.00145,side.clone().lerp(silver,.18),true);
        seam(s,[[z,.26],[z+.004,.12],[z+.004,-.06],[z,-.21],[z-.007,-.31]],.0019,dark,true);
      }
    }else foil(f.fluke,s,false,'fluke');
    if(hammer){
      // A flattened cephalofoil with a concave trailing edge and outboard eyes.
      const wing=[[.022,.496,.338,.027,-.008],[.048,.494,.352,.025,-.009],
        [.076,.49,.397,.021,-.011],[.115,.481,.414,.016,-.012],
        [.155,.458,.392,.014,-.013],[.179,.444,.38,.013,-.014],[.188,.436,.389,.01,-.014],
        [.19,.426,.41,.006,-.014]];
      tube(loft(wing,low?1:balanced?2:3),low?8:balanced?12:18,([x,front,rear,h,cy],u,v)=>{
        tone.copy(side).lerp(back,.86*smooth(v,.03,.95)).lerp(belly,smooth(-v,.10,.9));
        put(s*x,cy+v*h,mix(rear,front,.5+.5*u),tone);
      },s>0);
    }
    if(!shark||hammer)seam(s,mouth,shark?.0026:whale?.0016:kind==='orca'?.0018:kind==='blueWhale'?.0012:.001,dark);
    const [ez,ev,iris]=f.eye,r=iris*(shark?1.39:whale||cetacean?1.48:1.29),[x,y,z]=hammer?[s*.189,-.014,ez]:surface(ez,ev,s);
    bead([x,y,z],r*.67,r*1.22,r*1.7,lip);
    bead([x+s*r*.42,y,z],r*.68,r*.91,r*1.08,new T.Color(shark?0x131920:0x132730));
    if(!low){
      bead([x+s*r*.93,y,z+r*.1],r*.24,r*.67,r*.76,new T.Color(0x030a11));
      bead([x+s*r*1.09,y+r*.32,z+r*.28],r*.11,r*.19,r*.22,new T.Color(0xf0ffff),8);
    }
    if(!low){
      bead([x+s*r*1.02,y+r*.36,z+r*.22],r*.12,r*.15,r*.21,silver,6);
      if(shark&&!hammer)bead(surface(.433,-.26,s),.0025,.002,.006,dark,6);
      if(whale)for(let i=0;i<8;i++){
        const zz=.303+i*.024;
        bead(surface(zz,.24+.09*sin(i*3.3),s),.004,.005,.0055,side,6);
        if(i>1)bead(surface(zz,.83,s),.004,.005,.005,side,6);
      }
    }
  }

  if(!shark){
    for(const s of (whale||kind==='blueWhale'?[-1,1]:[0])){
      const [x,y,z]=surface(f.blowhole??(whale?.224:.271),1);
      bead([x+s*.008,y+.0002,z],s?.004:.009,.0018,s?.011:.004,dark);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  g.setAttribute('fin',new T.Float32BufferAttribute(fin,1));
  if(shark){g.setAttribute('mandible',new T.Float32BufferAttribute(jaw,1));g.setAttribute('enamel',new T.Float32BufferAttribute(enamel,1))}
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
