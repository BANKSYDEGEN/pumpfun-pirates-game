import {finishMaterial,dressPoker} from './doubloonFinish.js';
import * as T from 'three';
import {WALLS,FLATS,LANDINGS,BALCONY,STAIRS,LIFT,RISE,POKER,BANK} from './casinoClub.js';

// Keep the walking surface, doors and game furniture at their original heights.
// Lift the upper storey, following the roof line on the Hill Street elevation.
export function raisedY(y,z,x){
  if(z>=6.69 || (z>=5.96 && y<=6.14)){
    // Keep the carved CASINO plaque whole, including its top row of bulbs.
    // The horizontal attic soffit spans the entire plan at 9.50 m.
    const plaque=Math.abs(x)<1.74&&z>7.29;
    return y+(y>(plaque?9.55:9.47)?LIFT:0);
  }
  if(y<=3.45)return y;
  // Preserve the proportions of the chandeliers, pendant shades and signs.
  if(Math.abs(x)<1.66 && y>3.8 && (Math.abs(z)<1.76 ||
     Math.abs(Math.abs(z)-4.75)<1.1 || (z< -7.65 && z> -26.45)))return y+LIFT;
  if(y<4.94)return y+1.25*(y-3.45)/1.49;
  return y+1.25+(LIFT-1.25)*Math.max(0,Math.min(1,(y-6.12)/.84));
}
export function raiseShell(geo,matrix){
  if(geo.userData.lifted)return;
  const p=geo.getAttribute('position'),out=new Float32Array(p.count*3);
  const v=new T.Vector3(),back=matrix.clone().invert();
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(matrix);
    v.y=raisedY(v.y,v.z,v.x);
    v.applyMatrix4(back).toArray(out,3*i);
  }
  geo.setAttribute('position',new T.BufferAttribute(out,3));
  geo.computeBoundingBox();geo.computeBoundingSphere();
  geo.userData.lifted=true;
}

const PI=Math.PI,TAU=PI*2;
const oak=0x6e3727, walnut=0x3c1d1d, black=0x211720, gold=0xd7a052, light=0xffdf90, ivory=0xfff2cc,
  sea=0x116057, teal=0x103f40, green=0x237b66, red=0x852f3a, leather=0x501e28, copper=0x99522a,
  stone=0xdec5a0, limestone=0xdbb58b, slate=0x254555, warm=0xffbb54;

// Bake the joinery, brass and lamp light into indexed vertex colours. No
// per-prop objects, additional lights, shadow passes or animation loops.
let grain;
function surfaceMap(){
  if(grain)return grain;
  const size=256,pixels=new Uint8Array(size*size*4);
  let seed=93;
  for(let z=0;z<size;z++)for(let x=0;x<size;x++){
    const u=x*TAU/size,v=z*TAU/size,n=Math.sin(u*3+Math.cos(v*2));
    const t=u*22+Math.sin(v+u*2)+n*1.7+.53*Math.cos(4*v-5*u);
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const g=209+17*Math.sin(t)+12*Math.sin(t*3)+7*n+19*(seed/4294967296-.5);
    const a=(z*size+x)*4;
    pixels[a]=pixels[a+1]=pixels[a+2]=Math.round(g);pixels[a+3]=255;
  }
  pixels.fill(255,0,4);
  grain=new T.DataTexture(pixels,size,size);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.magFilter=T.LinearFilter;
  grain.generateMipmaps=true;grain.minFilter=T.LinearMipmapLinearFilter;grain.needsUpdate=true;
  return grain;
}
function batch(low){
  const v=[],idx=[],rgb=[],texcoords=[],normals=[],trim=[],P=new T.Vector3(),N=new T.Vector3(),C=new T.Color(),q=new T.Quaternion(),e=new T.Euler();
  const cube=new T.BoxGeometry(),ring=new T.TorusGeometry(1,.042,low?4:7,low?20:36);
  const cylinder=new T.CylinderGeometry(1,1,1,low?8:14), round=new T.CylinderGeometry(1,1,1,low?24:48);
  const cone=new T.CylinderGeometry(.12,1,1,low?8:16),bead=new T.SphereGeometry(1,low?6:10,low?4:7);
  let offsetY=0;
  function put(geo,x,y,z,w,h,d,color,ry=0,rx=0,rz=0){
    y+=offsetY;
    q.setFromEuler(e.set(rx,ry,rz,'YXZ'));
    const {position,normal}=geo.attributes,first=v.length/3,src=geo.index.array;
    C.setHex(color);
    const lit=color===light||color===warm||color===ivory;
    const wood=color===walnut||color===oak||h===.012;
    const kind=lit?1:wood?-1:color===stone?-2:color===teal&&h>.38?-3:
      (color===red||color===leather)?(h<=.026?-4:-5):0;
    for(let i=0;i<position.count;i++){
      P.fromBufferAttribute(position,i); N.fromBufferAttribute(normal,i); N.set(N.x/w,N.y/h,N.z/d).normalize().applyQuaternion(q);
      normals.push(N.x,N.y,N.z);trim.push(color===gold?1:color===copper?.74:lit?0:.05,kind);
      const ao=.91+.15*P.y;
      P.set(P.x*w,P.y*h,P.z*d).applyQuaternion(q);
      v.push(x+P.x,y+P.y,z+P.z);
      const fx=x+P.x,fy=y+P.y,fz=z+P.z;
      if(wood){
        const horiz=Math.abs(N.y)>.6;
        texcoords.push(horiz?fx*.93:(Math.abs(N.x)>.6?fz:fx)*.85,horiz?fz*.29:fy*.3);
      }else texcoords.push(.5/256,.5/256);
      // Warm pools around the pendants, darker at floor/wall seams.
      let illum=1;
      if(fy>2.55&&fy<12.05&&fx<-8.4&&fz<6.94){
        const fall=Math.min((fx+26.5)**2+(fz-1.35)**2,(fx+13.72)**2+(fz+7.75)**2,(fx+20.6)**2+(fz-.5)**2);
        illum=.66+.61/(1+fall*.088)+.32/(1+.12*((fx+15)**2+(fz+17.62)**2));
        if(fz<-4.77&&fx<-21)illum+=.38;
        if(fy>9.8)illum*=.78;
      }
      const l=lit?1:illum*ao*(.83+.19*N.x+.34*N.y+.18*N.z)*(wood?1.08:1);
      rgb.push(C.r*l,C.g*l,C.b*l);
    }
    for(let i=0;i<src.length;i++)idx.push(src[i]+first);
  }
  const B=(...a)=>put(cube,...a);
  const D=(x,y,z,r,h,color,d=r,fine=false)=>put(fine?round:cylinder,x,y,z,r,h,d,color);
  const ball=(x,y,z,r,col,h=r)=>put(bead,x,y,z,r,h,r,col);
  const hoop=(x,y,z,w,d,col)=>put(ring,x,y,z,w,d,.55,col,0,PI/2);
  function beam(a,b,width,depth,col){
    const [x,y,z]=a,dx=b[0]-x,dy=b[1]-y,dz=b[2]-z;
    B(x+dx/2,y+dy/2,z+dz/2,width,Math.hypot(dx,dy,dz)+.012,depth,col,Math.atan2(dx,dz),Math.atan2(Math.hypot(dx,dz),dy));
  }
  function arch(x,y,z,r,w,d,col){
    const pt=a=>[x+r*Math.cos(a),y+r*Math.sin(a),z];
    const n=low?12:24;
    for(let i=0;i<n;i++)beam(pt(i*PI/n),pt((i+1)*PI/n),d,w,col);
  }
  function mesh(name){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(v,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));g.setAttribute('trimKind',new T.Float32BufferAttribute(trim,2));
    g.setAttribute('uv',new T.Float32BufferAttribute(texcoords,2));
    g.setIndex(idx);g.computeBoundingSphere();
    const m=new T.Mesh(g,finishMaterial(new T.MeshBasicMaterial({vertexColors:true,map:surfaceMap()}),low,true));m.name=name;
    return m;
  }
  return {shift:y=>offsetY=y,B,D,ball,hoop,beam,arch,mesh,roof:(x,y,z,r,h,col)=>put(cone,x,y,z,r,h,r,col)};
}

// One typeset atlas for the whole house. Pair dark enamel with fine gilt rules.
function inscriptions(low){
  const cv=globalThis.document?.createElement?.('canvas'),c=cv?.getContext?.('2d');
  if(!c)return null;
  const u=low?256:512,h=u/4;
  cv.width=u;cv.height=h*16;
  const pos=[],uv=[],indices=[];
  const signs=[
    ['HILL STREET','S A L O O N'],
    ['THE COPPER BAR','D I C E    •    D R I N K S'],
    ['FIVE-CARD DRAW','P E A R L    &    F L I N T'],
    ['FIVE-CARD DRAW','R E D   J A C K    &    M A R I S'],
    ['CREW BOARD','S Q U A D S    •    I N V I T E S'],
    ['LANTERN GALLERY','S L O T S    •    H I G H   S E A S'],
    ['POKER & BAR','U P   T H E   S T A I R S'],
    ['TREASURE SLOTS','C O R A L   •   P E A R L   •   E M E R A L D'],
    ['HIGH SEAS ROOM','T A B L E S    D O W N S T A I R S'],
    ['POKER','F I V E   C A R D   D R A W'],
    ['THE BAR','S H I P   •   C A P T A I N   •   C R E W'],
    ['THE GOLDEN DOUBLOON','♦     H I G H    S E A S     ♦'],
    ['GALLERY','S L O T S    &    P O K E R'],
    ['CORAL','T R E A S U R E'],['PEARL','T R E A S U R E'],['EMERALD','T R E A S U R E']
  ];
  signs.forEach(([title,sub],i)=>{
    c.save();c.translate(0,i*h);c.scale(u/512,u/512);
    const grad=c.createLinearGradient(0,0,0,128),wine=[1,3,6,10,13].includes(i);
    grad.addColorStop(0,wine?'#8f3831':'#206459');grad.addColorStop(1,wine?'#36111e':'#08262d');
    c.fillStyle=grad;c.fillRect(0,0,512,128);c.strokeStyle='#e3b366';c.lineWidth=3;c.strokeRect(6,6,500,116);
    c.lineWidth=1;c.strokeRect(12,12,488,104);c.textAlign='center';c.fillStyle='#fbdf9e';
    c.font='bold 45px Georgia,serif';c.fillText(title,256,63,430);
    c.font='bold 18px Georgia,serif';c.fillText(sub,256,96,409);
    for(const x of [28,484]){c.beginPath();c.moveTo(x,51);c.lineTo(x+6,64);c.lineTo(x,77);c.lineTo(x-6,64);c.fill();}
    c.restore();
  });
  function sign(i,x,y,z,w,a=0){
    const cs=Math.cos(a),sn=Math.sin(a),s=pos.length/3;
    for(const [dx,dy] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
      pos.push(x+cs*w*dx/2,y+w*dy/8,z-sn*w*dx/2);
      uv.push(.5+.494*dx,1-(i+.5-dy*.485)/16);
    }
    indices.push(s,s+1,s+2,s,s+2,s+3);
  }
  // The only exterior lettering is the original entrance marquee.
  sign(1,-26.14,6.32,-7.16,5.65);sign(4,-27.24,5.12,6.355,4.26,PI);
  sign(7,-15,6.59,-21.68,6.75);
  sign(11,0,3.67,-32.24,4.3);
  for(let k=0;k<3;k++)sign(13+k,BANK[0]+(k-1)*1.3,RISE+2.76,BANK[1]+.46,1.14);
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=low?2:4;
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);
  const m=new T.Mesh(g,new T.MeshBasicMaterial({map:tex,toneMapped:false}));m.name='Doubloon lettering';return m;
}

function house(low){
  const {B,D,ball,hoop,beam,arch,roof,mesh,shift}=batch(low);
  for(const [l,r,b,f] of WALLS){
    const x=(l+r)/2,z=(b+f)/2;
    B(x,3.35+LIFT/2,z,r-l,11.64+LIFT,f-b,teal);
    for(const [y,h,col] of [[2.58,.22,walnut],[3.28,1.2,oak],[3.92,.18,walnut],[4.045,.06,gold],[8.56+LIFT,.22,oak],[8.74+LIFT,.075,gold]])
      B(x,y,z,r-l+.07,h,f-b+.07,col);
  }
  // Close the rear section beyond the end of the mezzanine. The long span
  // above the railing is clear from the front arch through the rear staircase.
  B(-7.8,5.04,-27.75,.69,11.6,11.62,walnut);
  B(-7.425,5.01,-27.75,.07,10,11.62,leather);
  for(const [y,h,col] of [[.66,1.29,walnut],[1.32,.09,gold],[.13,.2,oak],[9.62,.28,oak]])
    B(-7.37,y,-27.75,.113,h,11.62,col);
  for(const [z,h] of [[-7.65,6.4],[-21.94,5.92],[6.59,6.34]]){
    B(-8.075,h,z,.67,11.77,.38,walnut);
    for(const y of [3.87,9.48,9.84])B(-8.075,y,z,.77,.119,.48,gold);
  }
  for(const [b,f,base] of [[-22.22,-7.3,9.89],[-7.3,6.99,11.05]]){
    B(-8.035,(base+12.64)/2,(b+f)/2,1.22,12.64-base,f-b,walnut);
    B(-8.035,base,(b+f)/2,1.34,.112,f-b,gold);
    B(-8.04,base-.097,(b+f)/2,1.28,.054,f-b,light);
  }
  for(const [l,r,b,f] of [...FLATS,...LANDINGS]){
    const y=r>-8?0:RISE;
    B((l+r)/2,y-.26,(b+f)/2,r-l,.526,f-b,walnut);
  }
  const newel=(x,y,z)=>{
    D(x,y+.5,z,.098,1,walnut);
    for(const k of [.105,.86,1.02])D(x,y+k,z,.119,.071,gold);
    ball(x,y+1.147,z,.111,gold);
  };
  for(const [b,f] of BALCONY){
    const z=(b+f)/2,d=f-b;
    B(-7.975,1.202,z,.69,2.81,d,oak);
    B(-7.61,1.218,z,.09,2.28,d,teal);
    for(const y of [.16,2.32,RISE])B(-7.6,y,z,.194,.092,d,walnut);
    for(const y of [.22,2.26,RISE-.05])B(-7.494,y,z,.032,.038,d,gold);
    const n=Math.ceil(d/1.35),w=d/n;
    for(let j=0;j<n;j++){
      const u=b+(j+.5)*w;
      B(-7.547,1.24,u,.089,1.86,w-.16,walnut);
      B(-7.49,1.24,u,.03,1.67,w-.31,leather);
      B(-7.455,1.24,u,.032,.24,.24,gold,0,PI/4);
    }
    for(const [h,r,col] of [[.057,.12,walnut],[.18,.04,gold],[.895,.046,gold],[.99,.114,walnut],[1.055,.019,gold]])
      B(-8.16,RISE+h,z,.15,r,d,col);
    const posts=Math.ceil(d/2.6),spacing=d/posts;
    for(let j=0;j<=posts;j++){
      const q=b+j*spacing;
      newel(-8.16,RISE,q);
      if(j===posts)break;
      const k=low?5:8;
      for(let i=1;i<k;i++){
        const u=q+i*spacing/k;
        D(-8.16,RISE+.53,u,.023,.74,gold);
        if(!low)B(-8.16,RISE+.53,u,.045,.097,.097,copper,0,PI/4);
      }
    }
  }
  for(const [l,r,b,f] of STAIRS){
    const n=18,z=(b+f)/2,w=(r-l)/n,h=RISE/n;
    for(let i=0;i<n;i++){
      const x=r-(i+.5)*w,y=(i+.5)*h;
      B(x,y/2-.105,z,w+.001,y+.21,f-b,oak);
      B(x,y-.036,z,w+.035,.072,f-b,stone);
      B(x,y+.01,z,w,.021,1.65,red);
      B(x+w/2-.012,y+.021,z,.027,.023,1.71,gold);
      for(const s of [-1,1])B(x,y+.022,z+s*.742,w,.008,.029,gold);
    }
    for(const u of [b-.065,f+.065]){
      B((l+r)/2,RISE/2-.06,u,r-l,.122,.14,walnut);
      B((l+r)/2,RISE/2+.044,u,r-l,.073,.12,gold);
      for(let i=0;i<n;i++){
        const x=r-(i+.5)*w,y=RISE+.03;
        // The open stair has a guard on the level side as well as a
        // separate sloping handrail, with its posts bedded into each tread.
        B(x,RISE/2-.011,u,w+.002,RISE+.018,.104,walnut);
        D(x,y+.45,u,.021,.93,gold);
        D(x,(i+.5)*h+.48,u+(z>u?.106:-.106),.024,.95,gold);
      }
      for(const [y,th,c] of [[.95,.107,walnut],[1.017,.034,gold]]){
        const v=u+(z>u?.106:-.106);
        beam([r,y,v],[l,RISE+y,v],th,th,c);
        B((l+r)/2,RISE+y,u,r-l,th,th,c);
      }
      newel(l,RISE,u);newel(r,0,u+(z>u?.17:-.17));
    }
  }

  // The Hill Street elevation is one continuous mansard, balcony and cornice.
  // The existing central cupola, main sign and primary arch stay on the lower bay.
  const cream=0xf4e4c8,ash=0xd8cbb4,trim=0xc4b59c,lead=0x67717c,iron=0x292728,port=0x65172a;
  const cx=-20.6,mid=-20.075,wide=23.45;
  // One continuous high window band. Recessed inner panes sit in front
  // of the old fascia so the facade and the indoor trim line up on both bays.
  B(-11.71,10.919,7.38,40.18,2.782,.55,cream);
  B(-11.71,10.685,6.62,40.04,3.11,.65,teal);
  B(-11.71,9.61,7.611,40.29,.13,.31,trim);
  for(const [z,col] of [[7.71,ash],[6.216,walnut]]){
    const s=z>7?1:-1;
    B(-11.71,9.627,z,40.1,.113,.217,col);
    B(-11.71,9.736,z,40.1,.044,.247,gold);
    for(let j=0;j<13;j++){
      const x=-30.225+j*3.083,y=10.523;
      B(x,y,z,2.475,1.454,.19,col);
      B(x,y,z+s*.105,2.248,1.322,.074,walnut);
      B(x,y,z+s*.152,2.053,1.15,.043,j%3===1?light:warm);
      for(const k of [-1,0,1])B(x+k*.524,y,z+s*.193,.047,1.213,.058,copper);
      B(x,y+.157,z+s*.19,2.118,.054,.063,walnut);
      B(x,y-.752,z+s*.11,2.585,.11,.26,col);
      if(!low)for(const k of [-1,1])B(x+k*.52,y+.148,z+s*.218,.166,.166,.06,gold,0,0,PI/4);
    }
  }
  B(-11.71,11.74,7.598,40.25,.11,.42,trim);
  B(cx,7.49,6.96,2.95,4.05,.39,teal);
  B(cx,5.879,6.69,3.24,.31,.18,walnut);
  for(const side of [-1,1])B(cx+side*1.37,7.64,6.655,.089,3.72,.09,oak);
  // The full roof assembly moves together, including dormers and flashing.
  shift(LIFT);

  B(mid,9.43,-.41,wide,.61,15.3,ash);
  B(-14.32,9.24,-15.28,12.8,.44,14.6,walnut);
  for(const s of [-1,1])B(-14.25+s*3.16,10.17,-15.2,6.62,.24,14.8,slate,0,0,-s*.27);
  // Stepped slate courses meet the existing pitch at exactly 9.85 and 12.60 m.
  const rows=low?8:15;
  for(let i=0;i<rows;i++){
    const t=(i+.5)/rows,w=1.2*t;
    B(-19.67+w/2,9.85+t*2.75,-.423,24.63-w,2.75/rows+.012,15.96-2*w,[0x515b64,0x57616a,0x48525b,0x525b64][i%4]);
    if(!low)for(let j=0;j<32;j++){
      const x=-31.87+w+j*.755+(i%2)*.36;
      if(x<-7.4)B(x,9.85+t*2.75,7.566-w,.012,.174,.024,0x3e474f);
    }
  }
  B(-19.09,12.69,-.44,23.66,.18,13.72,lead);
  for(const [y,d,h,col] of [[9.36,.55,.13,trim],[9.57,.92,.25,cream],[9.76,1.02,.066,gold],[9.85,.83,.1,lead]])
    B(-11.74,y,7.45,40.7,h,d,col);
  for(let i=0;i<98;i++)B(-31.9+i*.416,9.32,7.66,.164,.17,.29,cream);
  for(const x of [-30.02,-26.96,-23.86,-20.6,-17.4,-14.28,-11.1]){
    B(x,11.035,6.27,1.52,1.73,2.21,cream);B(x,11.017,7.399,.99,1.26,.085,walnut);
    B(x,11.02,7.451,.792,1.08,.03,warm);
    for(const s of [-1,1]){
      B(x+s*.454,12.16,6.32,1.23,.137,2.51,slate,0,0,-s*.59);
      B(x+s*.455,12.13,7.619,1.17,.092,.092,cream,0,0,-s*.59);
    }
    B(x,11.01,7.493,.045,1.14,.065,oak);B(x,11.01,7.493,.84,.063,.065,oak);
    B(x,10.3,7.49,1.72,.148,.36,trim);
  }
  shift(0);
  // Limestone foundation follows the rising street. Individual stones use
  // alternating bond and offset joints and wrap the uphill corner.
  const stones=[0xddd3bf,0xd3c8b2,0xe2d8c4,0xcfc4ad];
  for(const [l,r] of [[-31.8,-22],[-19.2,-8.35]]){
    B((l+r)/2,2.73,7.31,r-l,6.54,.13,0x827466);
    for(let k=0;k<14;k++){
      let x=l;
      while(x<r-.002){
        const w=Math.min(x===l&&k%2?.53:low?1.91:1.08,r-x);
        if(w>.025)B(x+w/2,-.37+(k+.5)*.455,7.397,w-.019,.435,.102,stones[(k+Math.floor(-x))%4]);
        x+=w;
      }
    }
  }
  B(-31.846,4.48+LIFT/2,-.42,.12,10.17+LIFT,15.57,ash);
  B(-31.86,9.56+LIFT,-.42,.44,.39,16.19,cream);
  B(-31.873,6.04,-.42,.29,.22,16.07,trim);
  B(-20.09,7.68,7.32,23.6,3.39,.22,cream);
  B(cx,5.86,7.08,4.83,.32,.72,walnut);
  for(const x of [-31.39,-28.1,-25.1,-22.42,-18.78,-16,-12.97,-9.06]){
    B(x,3.33,7.475,.59,5.39,.32,cream);
    for(const y of [2.63,5.54,5.83])B(x,y,7.55,.87,.183,.51,trim);
    if(!low)for(const o of [-.16,0,.16])B(x+o,4.14,7.65,.047,2.49,.066,ash);
  }
  function windowBay(x,y,z=7.5,angle=0){
    const sn=Math.sin(angle),cs=Math.cos(angle);
    const box=(dx,dy,dz,w,h,d,col)=>B(x+dx*cs+dz*sn,y+dy,z-dx*sn+dz*cs,w,h,d,col,angle);
    box(0,0,0,1.61,2.31,.15,trim);box(0,0,.096,1.43,2.19,.12,walnut);
    box(0,0,.177,1.21,1.91,.048,0xd4934b);
    for(const a of [-.4,0,.4])box(a,0,.22,.054,2.01,.061,walnut);
    for(const b of [-.44,.07,.55])box(0,b,.22,1.33,.063,.059,walnut);
    for(const a of [-.67,.67])box(a,0,.23,.094,2.05,.14,oak);
    box(0,-1.18,.112,1.92,.14,.49,cream);
    box(0,1.18,.097,1.89,.132,.36,cream);
    if(!low){box(-.48,.07,.235,.021,1.68,.032,ivory);box(.514,0,.238,.173,1.93,.056,port);}
  }
  for(const x of [-29.76,-26.6,-23.77,-17.37,-14.48,-11.07])windowBay(x,4.143);
  for(const z of [-6.13,-2.53,1.08,4.68])for(const y of [4.38,7.85])windowBay(-31.95,y,z,-PI/2);
  for(const x of [-30.04,-27.1,-24.03,-20.6,-17.5,-14.64,-11.35]){
    windowBay(x,7.655);
    for(const a of [-1.38,1.38])B(x+a,7.723,7.479,.126,3.36,.141,walnut);
  }
  for(const y of [6.29,8.935,9.161])B(mid,y,7.516,wide,.136,.144,oak);
  // A long shared gallery. The marquee on the original arch is the only street nameplate.
  B(-20.02,6.095,7.908,24.03,.26,1.59,trim);
  B(-20.02,6.21,8.684,24.03,.083,.17,gold);
  const railZ=8.62;
  for(const y of [6.42,7.172])B(-19.96,y,railZ,24.16,.077,.098,iron);
  B(-19.96,7.234,railZ,24.16,.045,.128,gold);
  for(let i=0;i<=80;i++){
    const x=-31.96+i*.3;
    B(x,6.706,railZ,.037,1.02,.041,iron);
    if(i%5===0){D(x,6.72,railZ,.064,1.05,iron);ball(x,7.295,railZ,.082,gold);}
    if(!low&&i<80)B(x+.15,6.8,railZ,.03,.727,.043,iron,0,0,i%2?.37:-.37);
  }
  for(let k=0;k<47;k++){
    const x=-31.76+k*.511;
    B(x,5.94,8.69,.505,.257,.126,k%2?port:0x8a2630);
    ball(x,5.825,8.69,.068,warm);
  }
  // The quieter secondary door has a brass fanlight. Keep the original
  // 4.8 m clear internal lobby and a straight 2.8 m street opening.
  for(const a of [-1,1]){
    const x=cx+a*1.45;
    B(x,4.166,7.04,.21,3.15,.88,walnut);
    B(x,4.16,7.53,.072,3.14,.05,gold);
    const lx=cx+a*1.824;
    B(lx,4.779,7.846,.095,.11,.7,iron);D(lx,4.367,8.126,.176,.49,light);
    for(const y of [4.075,4.659])D(lx,y,8.126,.22,.107,iron);
    for(let i=0;i<4;i++)D(lx+.14*Math.sin(i*PI/2+.77),4.37,8.126+.14*Math.cos(i*PI/2+.77),.016,.572,iron);
  }
  B(cx,5.524,7.374,2.73,.56,.153,walnut);B(cx,5.498,7.473,2.57,.394,.045,warm);
  for(let i=-5;i<=5;i++)B(cx+i*.222,5.504,7.526,.044,.42,.064,gold);
  // Threshold blends onto the existing street without a vertical step.
  B(cx,RISE-1.52,7.31,4.88,2.95,.9,walnut);
  B(cx,RISE-.083,7.31,4.88,.18,.9,oak);
  B(cx,RISE+.016,7.31,3.81,.025,.88,red);
  return mesh('Doubloon shell');
}
function salon(low){
  const {B,D,ball,hoop,beam,arch,roof,mesh,shift}=batch(low),Y=RISE;
  // Staggered walnut planks with interrupted seams. The two aisles are carpeted.
  for(const [l,r,b,f] of FLATS){
    const n=Math.ceil((r-l)/(low?.54:.32)),w=(r-l)/n;
    for(let i=0;i<n;i++){
      const x=l+(i+.5)*w;
      let u=b,j=i;
      while(u<f){
        const t=low?f:Math.min(f,u+2.3+((j*7)%5)*.69);
        B(x,Y+.009,(u+t)/2,w-.009,.012,t-u-.012,[0x874930,0x834128,0x783924,0x7a4029,0x743623][j++%5]);
        u=t;
      }
    }
  }
  function carpet(x,z,w,d){
    B(x,Y+.024,z,w,.016,d,leather);
    for(const s of [-1,1]){
      B(x+s*(w/2-.12),Y+.034,z,.051,.008,d-.21,gold);
      B(x+s*(w/2-.217),Y+.034,z,.015,.008,d-.21,gold);
    }
    for(let j=0;j<d-1;j+=.63)for(const s of [-1,1])
      B(x+s*(w/2-.36),Y+.036,z-d/2+.4+j,.107,.006,.107,copper,PI/4);
  }
  carpet(-20.6,.47,3.64,12.8);carpet(-18.26,-13.29,2.71,14.44);
  for(const [x,z] of POKER){
    D(x,Y+.026,z,3.58,.018,black,2.76,true);
    D(x,Y+.039,z,3.5,.012,red,2.69,true);
    D(x,Y+.047,z,3.26,.01,leather,2.45,true);
    hoop(x,Y+.061,z,3.35,2.54,gold);
    D(x,Y+.083,z,1.65,.064,walnut,.87,true);
    for(const side of [-1,1]){
      D(x+side*.87,Y+.47,z,.29,.78,oak);
      for(const h of [.18,.28,.69,.8])D(x+side*.87,Y+h,z,.35,.064,gold);
    }
    D(x,Y+.8,z,1.8,.22,walnut,1.1,true);
    D(x,Y+.906,z,1.817,.05,gold,1.115,true);
    D(x,Y+.981,z,1.85,.128,leather,1.14,true);
    D(x,Y+1.054,z,1.662,.027,x<-20?green:teal,.951,true);
    for(let j=0;j<10;j++){
      const a=TAU*j/10;
      D(x+1.751*Math.cos(a),Y+1.05,z+1.049*Math.sin(a),.066,.014,gold);
      D(x+1.751*Math.cos(a),Y+1.06,z+1.049*Math.sin(a),.054,.011,black);
    }
    for(const dx of [-1.04,1.04]){
      const a=x+dx; // Pull the seats back so standing players clear the cushions.
      D(a,Y+.13,z-2.17,.336,.092,walnut);
      D(a,Y+.39,z-2.17,.094,.5,gold);
      D(a,Y+.6,z-2.17,.36,.15,leather);
      B(a,Y+.95,z-2.53,.706,.743,.135,walnut);
      B(a,Y+1,z-2.45,.596,.517,.073,red);
      for(const s of [-1,1])ball(a+s*.321,Y+1.34,z-2.53,.073,gold);
    }
  }
  // A brass compass set into the runner, paired framed hull windows.
  D(-20.6,Y+.04,.51,1.27,.012,teal,1.27,true);
  for(const r of [1.24,1.07])hoop(-20.6,Y+.06,.51,r,r,gold);
  for(let i=0;i<16;i++){
    const a=i*PI/8;
    B(-20.6+.72*Math.sin(a),Y+.059,.51+.72*Math.cos(a),.066,.01,i%2?.4:.77,i%2?copper:gold,a);
  }
  D(-20.6,Y+.077,.51,.314,.03,gold);
  for(const side of [-1])for(const z of [-3.83,.12,4.22]){
    const x=side===1?-8.86:-31.25;
    B(x,5.84,z,.13,3.32,2.94,walnut);
    B(x-side*.089,5.84,z,.073,3.11,2.76,copper);
    B(x-side*.16,5.84,z,.094,2.85,2.53,teal);
    for(let i=0;i<3;i++)for(let j=0;j<3;j++)B(x-side*.23,4.99+j*.856,z+(i-1)*.77,.066,.736,.682,(i+j)%3?warm:light);
    B(x-side*.25,4.19,z,.54,.11,3.22,oak);
  }
  shift(LIFT);
  // Fluted pilasters and a coffered overhead with tiered glass pendants.
  for(const x of [-30.84,-23.73,-17.5,-9.32]){
    B(x,8.68,-.45,.34,.62,15.2,walnut);B(x,8.35,-.45,.12,.08,15.2,gold);
  }
  for(const z of [-6.93,-3.83,3.6,6.37]){
    B(-20.05,8.67,z,22.9,.49,.29,oak);B(-20.05,8.385,z,22.9,.063,.132,copper);
  }
  // Cove lighting picks out the ceiling's recessed panels above the clear aisle.
  for(const z of [-10.8,-14.4,-18,-21.54]){
    B(-14.31,8.78,z,12.43,.47,.27,oak);
    B(-14.31,8.523,z,12.43,.044,.069,gold);
  }
  for(const x of [-30.84,-20.61,-9.14]){
    B(x,8.98,-.35,.135,.144,14.45,light);
  }
  for(const x of [-19.82,-8.83]){
    B(x,8.87,-14.72,.32,.32,14.72,walnut);
    B(x,8.69,-14.72,.08,.043,14.72,warm);
  }
  for(const [x,z] of [[-20.6,.46],...POKER,[-15,-17.62]]){
    const large=x===-20.6,y=large?5.83:6.63,r=large?1.49:1.01;
    D(x,(9.16+y)/2,z,.05,9.16-y,gold);
    D(x,8.952,z,r*.72,.151,walnut,r*.72,true);
    hoop(x,8.87,z,r*.64,r*.64,gold);
    for(let k=0;k<2;k++){
      const a=r*(1-.38*k),h=y-.49*k;
      hoop(x,h,z,a,a,gold);
      for(let j=0;j<(low?8:16);j++){
        const angle=j*TAU/(low?8:16),p=x+a*Math.sin(angle),q=z+a*Math.cos(angle);
        if(j%2===0)beam([x,h+.85,z],[p,h,q],.039,.038,copper);
        D(p,h+.112,q,.064,.265,j%2?ivory:warm);
        ball(p,h-.17,q,.065,light,.178);
      }
    }
    ball(x,y-.69,z,.231,warm,.3);
  }
  shift(0);
  for(const x of [-30.94,-21.12]){
    const z=-7.38;
    D(x,7.03,z,.222,8.8,walnut);
    for(const y of [2.94,3.98,10.93,11.29])D(x,y,z,.306,.167,gold);
    for(let i=0;i<8;i++)D(x+.225*Math.sin(i*PI/4),7.36,z+.225*Math.cos(i*PI/4),.029,6.82,copper);
  }
  // Framed silk wall bays along the high perimeter and the back of the bar.
  const apron=(cx,y,z,w,h,dir=1)=>{
    B(cx,y,z,w,h,.082,walnut);
    B(cx,y,z+dir*.055,w-.21,h-.21,.044,teal);
    for(const k of [-1,1]){
      B(cx+k*(w/2-.17),y,z+dir*.092,.029,h-.311,.035,gold);
      B(cx,y+k*(h/2-.17),z+dir*.092,w-.311,.029,.035,gold);
    }
    const half=Math.min(w,h)*.181;
    for(const [dz,r,c] of [[.119,half,gold],[.143,half*.87,leather],[.169,half*.29,gold]])
      B(cx,y,z+dir*dz,r,r,.032,c,0,0,PI/4);
  };
  for(const x of [-29.41,-26.15,-22.89])apron(x,9.68,-7.548,3.04,2.41);
  for(const x of [-18.33,-15,-11.67])apron(x,9.46,-21.84,3.15,2.89);
  for(const x of [-29.23,-25.42,-16.55,-13.36,-10.17])apron(x,7.18,6.714,2.84,3.42,-1);
  for(const [l,r,z] of [[-31.29,-20.57,-7.48],[-20.12,-8.61,-21.79]]){
    for(const [y,h,d,c] of [[8.245,.156,.207,walnut],[8.37,.052,.211,gold],[8.412,.025,.219,warm],[11.25,.18,.238,oak]])
      B((l+r)/2,y,z,r-l,h,d,c);
  }
  // An inlaid compass above the Copper Bar, between the high window bays.
  const bx=-26.13;
  for(const side of [-1,1]){
    const px=bx+side*3.384;
    B(px,6.27,-7.143,1.97,1.88,.1,walnut);
    B(px,6.27,-7.082,1.75,1.67,.064,leather);
    for(const dx of [-.56,0,.56])B(px+dx,6.23,-7.037,.046,1.59,.046,gold);
  }
  for(let i=0;i<16;i++){
    const theta=i*PI/8;
    B(bx+.347*Math.cos(theta),7.35+.347*Math.sin(theta),-7.139,.521,.059,.058,i%2?copper:gold,0,0,theta);
  }
  ball(bx,7.35,-7.129,.137,light);

  // Bottle gallery with a mirrored arch and lit alternating shelves.
  const ax=-26.13;
  B(ax,4.97,-7.46,9.37,4.71,.26,walnut);
  B(ax,4.79,-7.288,9.05,4.13,.08,teal);
  arch(ax,5.97,-7.19,2.14,.157,.139,gold);
  for(const x of [-30.68,-28.52,-23.74,-21.59]){
    B(x,4.84,-7.1,.15,4.39,.36,oak);B(x,4.84,-6.911,.035,4.4,.026,gold);
  }
  function bottle(x,y,z,k){
    const c=[0x379978,0xd17227,0x80afaa,0x782e41,0xdca043][k%5];
    D(x,y+.152,z,.1,.32,c);D(x,y+.384,z,.046,.194,c);
    D(x,y+.162,z,.103,.136,ivory);
    if(!low){D(x,y+.469,z,.051,.042,gold);ball(x,y+.298,z,.098,c,.062);}
  }
  for(let j=0;j<4;j++){
    const y=3.64+.76*j;
    B(ax,y,-7.041,9.11,.127,.432,oak);B(ax,y+.019,-6.81,9.11,.028,.028,warm);
    for(let k=0;k<23;k++){
      if((j===3&&k>=5&&k<=17)||(k+j*2)%7===2||(low&&k%2))continue;
      bottle(ax+(k-11)*.381,y+.07,-7.017,k+j*3);
    }
  }
  B(ax,3.12,-5.49,9.47,1.05,.792,oak);
  for(let i=-4;i<=4;i++){
    B(ax+i*1.032,3.147,-5.064,.93,.828,.083,walnut);
    B(ax+i*1.032,3.147,-5.012,.795,.665,.053,teal);
    B(ax+i*1.032,3.147,-4.976,.195,.195,.052,gold,0,0,PI/4);
  }
  for(const [y,col,w] of [[2.71,walnut,1.02],[3.62,gold,1.135],[3.72,walnut,1.212],[3.78,stone,1.24]])B(ax,y,-5.53,9.63,.104,w,col);
  B(ax,2.83,-4.854,9.37,.065,.065,gold);
  for(const x of [-29.65,-28.25,-22.65]){
    D(x,2.72,-4.61,.318,.104,walnut);D(x,3.004,-4.61,.059,.642,gold);
    hoop(x,2.92,-4.61,.247,.247,gold);D(x,3.36,-4.61,.34,.148,red);
  }
  for(const x of [-29.6,-27.1,-24.18,-22.63]){
    D(x,3.87,-5.45,.196,.067,gold);D(x,4,-5.45,.119,.239,ivory);
    bottle(x+.32,3.84,-5.69,Math.floor(-x));
  }
  B(-27.24,4.62,6.602,4.62,2.77,.353,oak);
  for(let i=0;i<5;i++)B(-28.82+.792*i,4.06,6.405,.55,.795,.05,ivory,0,0,.04*(2-i));
  B(-15,6.61,-21.8,7.2,1.9,.19,walnut);
  // Old banks keep their fitted decoration only in legacy static-table mode.
  // Standing 3D cabinets have their own sign and brass furniture.
  const oldSlots=typeof location!=='undefined' && new URLSearchParams(location.search).get('table3d')==='0';
  if(oldSlots)for(let k=0;k<3;k++){
    const x=BANK[0]+(k-1)*1.3,z=BANK[1];
    B(x,Y+2.764,z,1.227,.43,.79,walnut);
    for(const s of [-1,1])B(x+.599*s,Y+1.43,z+.412,.041,2.82,.06,[0xde6554,ivory,green][k]);
  }
  if(oldSlots)for(const [x,z] of [[7.3,-4.2],[-6.95,-27.4],[6.95,-27.4]]){
    B(x,2.773,z,.47,.179,3.957,walnut);
    for(let k=-7;k<=7;k++)ball(x-Math.sign(x)*.26,2.784,z+k*.25,.047,k%2?light:warm);
  }
  // The two narrower machines at the ends of the bank belong to NPCs.
  for(const x of [-18.7,-10.75]){
    const z=-21.32;
    B(x,Y+1.19,z,1.32,2.34,1.01,walnut);
    B(x,Y+.63,z+.518,1.16,1.02,.075,teal);
    B(x,Y+1.73,z+.54,1.17,.934,.13,gold);
    B(x,Y+1.73,z+.62,1.08,.794,.057,black);
    for(const s of [-1,1])B(x+s*.609,Y+1.18,z+.55,.05,2.28,.06,gold);
    B(x,Y+1.123,z+.638,1.38,.11,.35,gold);
    for(let i=-3;i<=3;i++)ball(x+i*.162,Y+2.295,z+.58,.048,light);
    D(x,Y+2.38,z,.571,.08,gold);
    ball(x,Y+2.55,z,.168,warm,.23);
    ball(x+.474,Y+1.23,z+.778,.089,red);
  }
  // Original High Seas bar, backboard and stacked brass-banded shelves.
  B(0,3.68,-32.4,4.54,1.243,.24,walnut);
  for(let k=0;k<3;k++){
    const y=1.28+k*.602;
    B(0,y,-32.622,5.89,.086,.33,oak);
    B(0,y,-32.438,5.89,.031,.026,gold);
    for(let i=0;i<14;i++)if((i+k)%4)bottle(-2.57+i*.397,y+.05,-32.58,i+k);
  }
  return mesh('Doubloon furnishings');
}

// Two independent, purely local reels. Never call the live feed or
// a table renderer. Update a single batch only while the gallery is on screen.
function houseReels(){
  const cv=globalThis.document?.createElement?.('canvas'),g=cv?.getContext?.('2d');
  if(!g)return null;
  cv.width=384;cv.height=192;
  const pos=[],idx=[],uv=[];
  for(const [i,x] of [-18.7,-10.75].entries()){
    for(const [dx,dy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      pos.push(x+dx*.499,RISE+1.73+dy*.324,-20.66);
      uv.push(.5+dx*.49,1-(i+.5-dy*.485)/2);
    }
    const n=i*4;idx.push(n,n+1,n+2,n,n+2,n+3);
  }
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;
  tex.generateMipmaps=false;tex.minFilter=T.LinearFilter;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx);
  const reels=new T.Mesh(geo,new T.MeshBasicMaterial({map:tex}));
  reels.name='NPC cabinets';
  const tabs=Array.from({length:2},()=>({next:0,symbols:[1,4,5]}));
  let last=-1;
  function draw(now){
    if(now-last<92)return;last=now;
    for(const [i,t] of tabs.entries()){
      if(!t.next||now>t.next){t.next=now+4600+Math.random()*3000;t.start=now+i*650;}
      const elapsed=now-t.start;if(elapsed>1690||elapsed<0&&t.painted)continue;
      for(let n=0;n<3;n++)if(elapsed>0&&elapsed<750+n*370)t.symbols[n]=Math.floor(Math.random()*6);
      const win=t.symbols.every(v=>v===t.symbols[0]);
      g.fillStyle=win?'#70e6ad':'#f9dfa5';g.fillRect(0,i*96,384,96);
      g.font='bold 78px Georgia,serif';g.textAlign='center';
      t.symbols.forEach((v,k)=>{g.fillStyle=['#be2430','#14292a','#b42336','#227065','#1d1c28','#bb7122'][v];g.fillText('7♠♦♣★⚓'[v],64+k*128,76+i*96);});
      t.painted=true;tex.needsUpdate=true;
    }
  }
  draw(120);reels.onBeforeRender=()=>draw(performance.now());
  return reels;
}

function contactShadows(){
  const spans=[...POKER.map(([x,z])=>[x,z,2.55,1.72,RISE+.097]),[-26,-5.13,6.5,2.3,RISE+.051],
    ...[-29.65,-28.25,-22.65].map(x=>[x,-4.61,.64,.51,RISE+.056]),[-15,-20.8,4.6,1.5,RISE+.06]];
  const g=new T.PlaneGeometry(2,2);g.rotateX(-PI/2);
  const n=64,bytes=new Uint8Array(n*n*4);
  for(let i=0;i<n*n;i++){
    const r=Math.hypot(i%n-31.5,Math.floor(i/n)-31.5)/32;
    bytes[4*i+3]=Math.round(166*Math.max(0,1-r*r)**2);
  }
  const map=new T.DataTexture(bytes,n,n);map.magFilter=T.LinearFilter;map.needsUpdate=true;
  const m=new T.InstancedMesh(g,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}),spans.length);
  spans.forEach(([x,z,w,d,y],i)=>m.setMatrixAt(i,new T.Matrix4().makeScale(w,1,d).setPosition(x,y,z)));
  m.name='Doubloon contact shadows';return m;
}
export function buildDoubloon(low,probe){
  const root=new T.Group();root.name='Doubloon';
  const shell=house(low);root.add(shell);
  const signs=inscriptions(low);if(signs)root.add(signs);
  // Keep the shell visible but stage authored furnishings only when needed.
  // The stand-alone art preview without a walk probe can still paint at once.
  const gate=new T.LOD(),near=new T.Group();near.name='Doubloon detailed rooms';
  gate.addLevel(near,0);gate.addLevel(new T.Group(),low?52:68);root.add(gate);
  const jobs=[
    ()=>near.add(salon(low),contactShadows()),
    ...POKER.map(([x,z])=>()=>dressPoker(near,x,z,RISE+1.074,low,x>-20)),
    ()=>{const reels=houseReels();if(reels)near.add(reels);}
  ];
  let pending=false;
  function step(){
    pending=false;
    if(gate.getCurrentLevel()!==0 || probe?.()===false)return;
    jobs.shift()?.();
    queue();
  }
  function queue(){
    if(pending||!jobs.length)return;
    pending=true;
    if(typeof requestAnimationFrame==='function')requestAnimationFrame(()=>setTimeout(step,0));
    else setTimeout(step,16);
  }
  if(!probe)while(jobs.length)jobs.shift()();
  const update=gate.update.bind(gate);
  gate.update=cam=>{
    update(cam);
    near.visible=gate.getCurrentLevel()===0&&probe?.()!==false;
    if(near.visible)queue();
  };
  return root;
}
