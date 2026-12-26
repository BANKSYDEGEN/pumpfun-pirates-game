// Great-white-specific anatomical mesh. Other marine species continue to use
// the unchanged original marineForms module. The white shark alone uses the
// rebuilt closed lip, arch/teeth and conical shoulder profile.
import * as T from 'three';
import { whaleForms, whalePigment } from './whaleForms.js';
const sharkKinds = ['shark'];
const FORMS = {
  shark: {
    // Broad, conical snout, high shoulders, loaded midsection and a narrow
    // caudal peduncle. Tail and rostrum still span exactly one game length.
    skin: [0x26383c,0x687273,0xe4e4d8],
    body: [[-.378,.002,.006,-.002],[-.362,.014,.015,-.012],[-.325,.021,.022,-.021],
      [-.274,.024,.028,-.028],[-.218,.032,.042,-.043],[-.142,.048,.064,-.062],
      [-.04,.075,.087,-.088],[.053,.091,.099,-.103],[.127,.099,.101,-.105],
      [.19,.101,.098,-.106],[.245,.099,.089,-.103],[.283,.096,.079,-.098],
      [.316,.091,.071,-.092],[.346,.086,.063,-.085],[.377,.08,.054,-.075],
      [.402,.073,.046,-.064],[.424,.066,.04,-.052],[.439,.06,.036,-.042],
      [.454,.054,.032,-.035],[.47,.046,.026,-.029],[.485,.035,.019,-.023],
      [.495,.022,.011,-.017],[.499,.01,.004,-.011],[.5,.001,-.003,-.005]],
    dorsal:[[.062,.102,-.089,.018],[.089,.084,-.087,.015],[.11,.064,-.067,.013],
      [.145,.034,-.059,.01],[.18,-.002,-.06,.006],[.197,-.025,-.059,.004],
      [.204,-.043,-.054,.002],[.205,-.05,-.051,.0006]],
    flipper:[[.06,.201,.048,.018,-.034],[.093,.185,.042,.017,-.043],
      [.132,.16,.025,.015,-.054],[.175,.126,.015,.012,-.065],
      [.213,.087,.004,.01,-.076],[.247,.044,-.008,.006,-.088],
      [.261,.014,-.017,.004,-.091],[.266,-.012,-.016,.001,-.091]],
    eye:[.383,.239,.0068],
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

export function whiteSharkForm(low=false,balanced=false) {
  const kind='shark';
  const f=FORMS[kind], shark=sharkKinds.includes(kind), whale=kind==='whale';
  const white=kind==='shark',hammer=kind==='hammerhead',tiger=kind==='tiger',blacktip=kind==='blacktip';
  const cetacean=!!whaleForms[kind];
  const [back,side,belly]=f.skin.map(x=>new T.Color(x));
  const dark=new T.Color(0x0b141c),lip=new T.Color(0x233039),silver=new T.Color(0xd7e6ea);
  const body=loft(f.body,white?(low?1:balanced?2:5):tiger?(low?3:balanced?5:7):low?1:balanced?(cetacean?3:2):cetacean?6:shark?7:5), pos=[], col=[], flank=[], idx=[], fin=[],jaw=[],enamel=[];
  function put(x,y,z,c,w=0,hinge=0,fang=0,level=3) {
    flank.push(level);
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
    if(white)line=-.25+.055*sin(13*z)+.55*ripple+.08*smooth(z,.32,.45);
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
  // The mouth is a U-shaped cut into the lower head. Its rim, gums and
  // teeth all use the same curve. A deep palate and tongue close the two
  // halves independently, leaving real parallax when seen through the teeth.
  function sharkHead(){
    const start=.282,end=white?.439:tiger?.436:.427;
    const upper=low?18:balanced?26:42, lower=low?8:balanced?10:20;
    const edge=z=>smooth(z,start,start+.031);
    const line=z=>{
      const t=Math.max(0,Math.min(1,(z-start)/(end-start)));
      return Math.max(-1,-.31-.19*t-.074*sin(t*PI)-.5*t**5);
    };
    // Include a station exactly at each corner and refine the turn at the
    // front of the mouth, even for the lightweight mesh.
    for(const z of [start,start+.018,end-.018,end-.007,end-.002,end]){
      const i=body.findIndex(p=>p[0]>=z);
      const a=body[i-1],b=body[i];
      if(Math.min(z-a[0],b[0]-z)>.00001)
        body.splice(i,0,a.map((x,j)=>j===0?z:mix(x,b[j],(z-a[0])/(b[0]-a[0]))));
    }
    const lipInk=new T.Color(0x352627), gum=new T.Color(0x9e5151);
    const throat=new T.Color(0x200f19), tongue=new T.Color(0x703339);
    const ivory=new T.Color(0xeee1c3),rootTone=new T.Color(0xb39677);
    function connect(prev,k,j){
      if(prev<0||!j)return;
      const b=prev+j;
      idx.push(b-1,b,k-1,k-1,b,k);
    }
    for(const bottom of [false,true]){
      const n=bottom?lower:upper;
      let prev=-1;
      for(const [z,r,hi,lo] of body){
        if(bottom&&z>end)break;
        const row=fin.length,lip=Math.asin(line(z)),open=z<=end?edge(z):0;
        // The two edges converge at the chin. Use one shared pole instead
        // of a collapsed ring with zero-area triangles and undefined normals.
        if(bottom&&z===end){
          paintBody(z,0,-1,r);
          put(0,lo,z,tone,0,1,0,-1);
          for(let j=1;j<=n;j++)idx.push(prev+j-1,prev+j,row);
          break;
        }
        for(let j=0;j<=n;j++){
          const a=bottom?PI-lip+(PI+2*lip)*j/n:lip+(PI-2*lip)*j/n;
          const v=sin(a),x=cos(a);
          let y=mix(lo,hi,.5+.5*v);
          // Carry the lower jaw's volume forward then round it into the chin.
          if(bottom&&z>start){
            const round=Math.sqrt(Math.max(0,1-((z-start)/(end-start))**10));
            const half=cos(lip),u=x/Math.max(.0001,half);
            y-=(white?.008:.009)*smooth(z,start,.412)*round*Math.sqrt(Math.max(0,1-u*u));
          }
          paintBody(z,x,v,r);
          const rim=1-smooth(Math.min(j,n-j),0,bottom?1.25:1.1);
          if(z>start&&z<=end)tone.lerp(lipInk,.88*rim*open);
          const keel=white?.012*smooth(z,-.386,-.331)*(1-smooth(z,-.312,-.217))*
            (1-smooth(Math.abs(v),0,.38)):0;
          put(x*(r+keel),y,z,tone,0,bottom?open:0,0,v);
          connect(prev,fin.length-1,j);
        }
        prev=row;
      }
      if(!bottom)for(let j=1;j<n-1;j++)idx.push(prev,prev+j,prev+j+1);
      // The roof arches into the skull. Each ring tucks in behind the lip
      // before turning towards the dark back of the throat.
      const nArch=low?8:balanced?12:24;
      prev=-1;
      for(const [z] of body){
        if(z<start||z>end)continue;
        const [width,y]=surface(z,line(z)),row=fin.length;
        if(z===end){
          put(0,y,z,gum,0,bottom?1:0,2);
          for(let j=1;j<=nArch;j++)idx.push(prev+j-1,prev+j,row);
          break;
        }
        for(let j=0;j<=nArch;j++){
          const u=2*j/nArch-1,deep=Math.min(1,(1-Math.abs(u))*width/.026,(end-z)/.027);
          const shade=1.-smooth(z,start,start+.051)*(1.-smooth(deep,.14,.96));
          tone.copy(gum).lerp(throat,shade).multiplyScalar(.58+.32*smooth(z,start,end));
          if(bottom)tone.lerp(tongue,.64*shade*smooth(z,.325,end)*(1-u*u));
          const ridge=.0047*Math.sin(PI*Math.min(deep*1.65,1))*(bottom?1:-1);
          const dy=edge(z)*(ridge+deep*(bottom?-.004+.008*shade:.025)*(1-.52*u*u));
          put(width*u,y+dy,z,tone,0,bottom?edge(z):0,2);
          connect(prev,fin.length-1,j);
        }
        prev=row;
      }
    }
    // Even spacing by distance along the arch prevents a gap between the
    // two front crowns and crowding near the hinge.
    const path=[],arc=[],from=start+.032;
    let dist=0;
    for(let i=0;i<=120;i++){
      const z=mix(from,end,1-(1-i/120)**2),p=surface(z,line(z));
      if(i)dist+=Math.hypot(...p.map((x,j)=>x-path[i-1][j]));
      path.push(p);arc.push(dist);
    }
    function sample(f,s){
      const d=Math.min(1,Math.max(0,f))*dist;
      let j=1;while(j<120&&arc[j]<d)j++;
      const p=path[j-1].map((x,k)=>mix(x,path[j][k],(d-arc[j-1])/(arc[j]-arc[j-1])));
      p[0]*=s;
      return p;
    }
    for(const s of [-1,1])for(const lower of [false,true]){
      const total=low?8:white?(lower?13:11):12,root=lower?1:0;
      for(let i=0;i<total;i++){
        const f=(i+.5+.068*sin(i*4.1+s))/total,span=(.48+.038*sin(i*4.71))/total;
        const [x,y,z]=sample(f,s),a=sample(f-span,s),b=sample(f+span,s);
        const h=(lower?.0135:.017)*(.32+.68*smooth(f,0,.76))*(1+.16*sin(i*4.5+s));
        const shift=.004+.0016*sin(i*8.5+s);
        const k=fin.length;
        for(const p of [a,b])put(p[0]*.95,p[1],p[2]-shift,rootTone,0,root,0);
        put(.923*x+.0017*sin(6.7*i+s),y,z-shift-.0035,ivory,0,root,(lower?1:-1)*h);
        put(.978*x,y,z-shift+.001,ivory,0,root,(lower?1:-1)*h*.35);
        idx.push(k,k+3,k+2,k+1,k+2,k+3,k,k+1,k+3,k+2,k+1,k);
      }
    }
  }

  if(shark&&!hammer)sharkHead();
  else tube(body,low?14:balanced?26:48,([z,r,hi,lo],x,v)=>{
    paintBody(z,x,v,r);
    put(r*x,mix(lo,hi,.5+.5*v),z,tone,0,0,0,v);
  });
  // A foil spans either Y (dorsal / caudal fins) or X (paired flippers / flukes).
  function foil(rows,s,vertical,part) {
    const pectoral=part==='arm',fluke=part==='fluke';
    const stations=loft(rows,low?1:balanced?(whale&&pectoral?3:2):whale&&pectoral?6:3);
    tube(stations,low?6:balanced?8:12,([span,front,rear,thick,y],u,v,j)=>{
      const t=j/(stations.length-1), grain=sin(t*63);
      // Clamp the smoothly lofted tip where a swept trailing edge doubles back.
      let z=Math.max(-.5,mix(rear,front,.5+.5*u));
      if(whale&&!low){
        if(pectoral&&u>.1)z+=.008*grain*u*(.38+.62*t);
        if(fluke&&u<0)z=Math.max(-.5,z+.0025*grain*u*(1-t));
      }
      tone.copy(back).lerp(side,.32+.19*u);
      if(!vertical)tone.lerp(belly,.89*smooth(-v,-.24,.76));
      if(whale&&pectoral)tone.lerp(silver,smooth(t+.046*grain+.08*u,.09,.42)*(.82+.14*v));
      if(whale&&fluke)tone.lerp(silver,smooth(-v,.05,.89)*(.7+.28*grain));
      if(cetacean)whalePigment(kind,tone,z,vertical?thick*v:s*span,v,part,t);
      if(shark)tone.lerp(dark,(white?.83:.52)*smooth(t,.58,.95));
      if(part==='caudal'){
        tone.copy(side).lerp(back,.16+.65*smooth(Math.abs(span),.015,.134));
        tone.lerp(belly,.82*(1-smooth(span,-.037,.006))*(1-smooth(-span,.015,.08)));
      }
      if(blacktip){
        const cap=t+.08*u;
        tone.lerp(silver,smooth(cap,.42,.65)).lerp(dark,smooth(cap,.63,.74));
      }
      if(vertical)put(thick*v,s*span,z,tone);
      else put(s*span,y+thick*v,z,tone,pectoral?t:0,0,0,pectoral?2:3);
    },vertical?s<0:s>0);
  }
  foil(f.dorsal,1,true,'dorsal');
  if(shark){
    // A tall second dorsal for hammerheads. The long-tailed species
    // have a much smaller lower lobe than the crescent-tailed white.
    if(hammer)foil([[.02,-.16,-.269,.007],[.062,-.199,-.24,.006],[.099,-.252,-.256,.001]],1,true);
    else if(white)foil([[.018,-.215,-.279,.006],[.039,-.226,-.266,.004],[.053,-.25,-.254,.001]],1,true);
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
      foil([[-.153,-.463,-.466,.001],[-.15,-.451,-.466,.003],
        [-.138,-.427,-.459,.005],[-.108,-.391,-.437,.008],
        [-.068,-.353,-.415,.011],[-.034,-.326,-.401,.013],
        [.004,-.294,-.394,.017],[.039,-.31,-.40,.016],[.069,-.35,-.413,.012],
        [.108,-.38,-.446,.009],[.146,-.416,-.47,.006],[.168,-.445,-.481,.004],
        [.179,-.463,-.495,.003],[.184,-.48,-.5,.002],[.185,-.495,-.498,.0006]],1,true,'caudal');
    }
  }
  function bead([x,y,z],rx,ry,rz,c,n=low?7:balanced?12:16) {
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
        const offset=low?.0016:.00075;
        put(x+s*offset,y,z+r,c);put(x+s*offset,y,z-r,c);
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

      foil([[.012,-.079,-.157,.009,-.032],[.051,-.117,-.162,.006,-.06],[.077,-.164,-.167,.001,-.067]],s,false,'arm');
      for(let i=0;i<5;i++){
        const z=(white?.187:.192)+i*(white?.018:.015);
        seam(s,[[z,.38-.026*i],[z+.004,.12],[z+.004,-.06],[z,-.21],[z-.007,-.41+.014*i]],.0019,dark,true);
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
    const [ez,ev,iris]=f.eye,r=iris*(shark?1.08:whale||cetacean?.94:1.03),[x,y,z]=hammer?[s*.189,-.014,ez]:surface(ez,ev,s);
    bead([x-s*r*.56,y,z],r*.69,r*1.27,r*1.52,lip);
    bead([x-s*r*.097,y,z],r*.49,r*.91,r*1.08,new T.Color(shark?0x131920:0x132730));
    if(!low){
      bead([x+s*r*.24,y,z+r*.1],r*.24,r*.67,r*.76,new T.Color(0x030a11));
      bead([x+s*r*.436,y+r*.32,z+r*.28],r*.082,r*.12,r*.152,new T.Color(0xf0ffff),8);
    }
    if(!low){
      bead([x+s*r*.405,y+r*.36,z+r*.22],r*.12,r*.15,r*.21,silver,6);
      if(shark&&!hammer)bead(surface(white?.453:.433,-.26,s),.0025,.002,.0058,dark,6);
      if(whale)for(let i=0;i<10;i++){
        const zz=.297+i*.021+.0032*sin(4.6*i+s),w=.0023+.0012*cos(zz*340);
        const nub=side.clone().lerp(silver,.16+.12*cos(zz*82));
        bead(surface(zz,.09+.17*sin(i*3.31+s),s),w,w*1.16,w*1.35,nub,7);
        if(i>1)bead(surface(zz,.82+.08*cos(2*i+s),s),w*1.3,w,w*1.64,nub,7);
      }
    }
  }

  if(!shark){
    for(const s of (whale||kind==='blueWhale'?[-1,1]:[0])){
      const [x,y,z]=surface(f.blowhole??(whale?.224:.271),1);
      bead([x+s*.008,y-.0012,z],s?.004:.009,.0021,s?.011:.004,dark);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(col,3));
  g.setAttribute('fin',new T.Float32BufferAttribute(fin,1));
  if(shark){g.setAttribute('mandible',new T.Float32BufferAttribute(jaw,1));g.setAttribute('enamel',new T.Float32BufferAttribute(enamel,1))}
  g.setAttribute('flank',new T.Float32BufferAttribute(flank,1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
