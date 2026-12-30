import {finishMaterial,dressPoker} from './doubloonFinish.js';
import * as T from 'three';
import {WALLS,FLATS,LANDINGS,BALCONY,STAIRS,LIFT,RISE,POKER,BANK,CLUB_ACTORS} from './casinoClub.js';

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
  // The hall's raised ceiling had pulled apart the individual angled
  // mouldings. Retire only complete trim triangles in the old rear arch
  // and keep all index offsets used by the existing wall cut lists.
  const arch=new Uint8Array(p.count);
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(matrix);
    // Carry the existing roof hip and all nine slate courses uphill.
    // Move only the west ends of the spans, leaving chimney and cupola
    // vertices in place. Both hall detail levels use these same eaves.
    if(v.x< -7.34&&v.y>9.78&&v.y<13.04&&geo.attributes.uv){
      const id=Math.floor(geo.attributes.uv.getX(i)*16);
      if(id===9||id===10&&v.x< -7.5){
        v.x-=23.4;
        if(v.z< -6.18)v.z-=.84;
      }
    }
    v.y=raisedY(v.y,v.z,v.x);
    if(Math.abs(v.x)<6.74 && v.z< -6.205 && v.z> -7.86 && v.y>1.78 && v.y<8.55)arch[i]=1;
    v.applyMatrix4(back).toArray(out,3*i);
  }
  if(geo.index){
    const a=geo.index.array;
    for(let j=0;j<a.length;j+=3)if(arch[a[j]]&&arch[a[j+1]]&&arch[a[j+2]])a[j]=a[j+1]=a[j+2]=0;
    geo.index.needsUpdate=true;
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
function batch(low,source=null){
  const v=[],idx=[],rgb=[],texcoords=[],normals=[],trim=[],P=new T.Vector3(),N=new T.Vector3(),C=new T.Color(),outsideC=new T.Color(),q=new T.Quaternion(),e=new T.Euler();
  const cube=new T.BoxGeometry(),ring=new T.TorusGeometry(1,.042,low?4:7,low?20:36);
  const cylinder=new T.CylinderGeometry(1,1,1,low?8:14), round=new T.CylinderGeometry(1,1,1,low?24:48);
  const cone=new T.CylinderGeometry(.12,1,1,low?8:16),bead=new T.SphereGeometry(1,low?6:10,low?4:7);
  let offsetY=0;
  function put(geo,x,y,z,w,h,d,color,ry=0,rx=0,rz=0,outside=null){
    y+=offsetY;
    q.setFromEuler(e.set(rx,ry,rz,'YXZ'));
    const {position,normal}=geo.attributes,first=v.length/3,src=geo.index.array;
    C.setHex(color);
    if(outside)outsideC.setHex(outside.color);
    const lit=color===light||color===warm||color===ivory;
    const wood=color===walnut||color===oak||h===.012;
    const kind=lit?1:wood?-1:color===stone?-2:color===teal&&h>.38?-3:
      (color===red||color===leather)?(h<=.026?-4:-5):0;
    // Keep each casting on its entrance library layer. Stone defaults
    // to dressed block, brass and fired clay use their baked colour.
    const code=!source?0:color===0xffc46b?0:color===0x2a2e35?10:color===0x442918||color===0x39160f?6:
      color===0x6e1420?12:color===0xd4a537||color===0xc8961e||color===0xffc93c||
      color===0xba512a||color===0x37843c||color===0x326e31||color===0xcf212e?0:2;
    for(let i=0;i<position.count;i++){
      P.fromBufferAttribute(position,i); N.fromBufferAttribute(normal,i); N.set(N.x/w,N.y/h,N.z/d).normalize().applyQuaternion(q);
      const outer=outside?.axis && (N[outside.axis]*outside.sign>.9 || outside.backCap&&N.z<-.9);
      normals.push(N.x,N.y,N.z);trim.push(outer?.05:color===gold?1:color===copper?.74:lit?0:.05,outer?0:kind);
      const ao=.91+.15*P.y;
      P.set(P.x*w,P.y*h,P.z*d).applyQuaternion(q);
      v.push(x+P.x,y+P.y,z+P.z);
      const fx=x+P.x,fy=y+P.y,fz=z+P.z;
      if(source){
        texcoords.push((16*code+4)/255,128/255);
      }
      else if(wood&&!outer){
        const horiz=Math.abs(N.y)>.6;
        texcoords.push(horiz?fx*.93:(Math.abs(N.x)>.6?fz:fx)*.85,horiz?fz*.29:fy*.3);
      }else texcoords.push(.5/256,.5/256);
      // Warm pools around the pendants, darker at floor/wall seams.
      let illum=1;
      if(!outer&&fy>2.55&&fy<12.05&&fx<-8.4&&fz<6.94){
        const fall=Math.min((fx+26.5)**2+(fz-1.35)**2,(fx+13.72)**2+(fz+7.75)**2,(fx+20.6)**2+(fz-.5)**2);
        illum=.66+.61/(1+fall*.088)+.32/(1+.12*((fx+15)**2+(fz+17.62)**2));
        if(fz<-4.77&&fx<-21)illum+=.38;
        if(fy>9.8)illum*=.78;
      }
      const l=source&&color===0xffc46b?1:source?(1+.42*P.y/h)*(.95+.05*N.z):outer?ao:lit?1:illum*ao*(.83+.19*N.x+.34*N.y+.18*N.z)*(wood?1.08:1);
      const col=outer?outsideC:C;
      rgb.push(col.r*l,col.g*l,col.b*l);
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
  // Swept mouldings have continuous inner, outer and soffit faces. Keep
  // the colour and trim channels identical to those of the built-in solids.
  function quad(a,b,c,d,color,lightness=1,finish=0,smooth=null){
    const j=v.length/3, normal=new T.Vector3().subVectors(bv(b),bv(a))
      .cross(new T.Vector3().subVectors(bv(c),bv(a))).normalize();
    C.setHex(color);
    const wood=color===oak||color===walnut,brass=color===gold||color===copper;
    const lightScale=lightness*(.85+.12*normal.y+.08*normal.z);
    let i=0;
    for(const p of d?[a,b,c,d]:[a,b,c]){
      const n=smooth?.[i++];
      v.push(...p);normals.push(...(n||normal.toArray()));
      if(source)texcoords.push(finish===3?4/255:36/255,128/255);
      else if(finish)texcoords.push(.5/256,.5/256);
      else texcoords.push((p[0]+p[2])*.65,p[1]*.45);
      trim.push(finish===1?.26:brass?.86:.08,wood?-1:0);
      const l=source?((p===a||p===b) ? .79 : 1.21):n?lightness*(.87+.11*n[0]+.13*n[1]+.06*n[2]):lightScale;
      rgb.push(C.r*l,C.g*l,C.b*l);
    }
    idx.push(j,j+1,j+2);if(d)idx.push(j,j+2,j+3);
  }
  const bv=p=>new T.Vector3(...p);


  // Append a complete ornament to the same indexed draw as the masonry.
  // Non-uniform fits use inverse scale for the normals. Set side for -X.
  function stamp(part,x,y,z,ox,oy,oz,sx=1,sy=1,sz=1,side=false){
    if(!part)return;
    const first=v.length/3;
    for(const [px,py,pz,nx,ny,nz,r,g,b,u,w] of part.vertices){
      const dx=(px-ox)*sx,dz=(pz-oz)*sz;
      v.push(x+(side?-dz:dx),y+(py-oy)*sy,z+(side?dx:dz));
      N.set(nx/sx,ny/sy,nz/sz).normalize();
      normals.push(side?-N.z:N.x,N.y,side?N.x:N.z);
      rgb.push(r,g,b);texcoords.push(u,w);
    }
    for(const i of part.indices)idx.push(first+i);
  }
  function mesh(name){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(v,3));
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    if(!source)g.setAttribute('trimKind',new T.Float32BufferAttribute(trim,2));
    g.setAttribute('uv',new T.Float32BufferAttribute(texcoords,2));
    g.setIndex(idx);g.computeBoundingSphere();
    if(source){
      // libMaterial and the hall finish sample object-space position. Keep the
      // compressed hall's local scale & origin, even across separate draws.
      source.updateMatrix();
      g.applyMatrix4(source.matrix.clone().invert());
      const wall=new T.Mesh(g,source.material);
      source.matrix.decompose(wall.position,wall.quaternion,wall.scale);
      wall.receiveShadow=source.receiveShadow;wall.castShadow=false;
      wall.name=name;
      return wall;
    }
    const m=new T.Mesh(g,finishMaterial(new T.MeshBasicMaterial({vertexColors:true,map:surfaceMap()}),low,true));m.name=name;
    return m;
  }
  return {quad,stamp,shift:y=>offsetY=y,B,D,ball,hoop,beam,arch,mesh,roof:(x,y,z,r,h,col)=>put(cone,x,y,z,r,h,r,col)};
}

// One typeset atlas for the whole house. Pair dark enamel with fine gilt rules.
function inscriptions(low){
  const cv=globalThis.document?.createElement?.('canvas'),c=cv?.getContext?.('2d');
  if(!c)return null;
  const u=low?320:768,h=u/4;
  const rows=19;
  cv.width=u;cv.height=h*rows;
  const pos=[],uv=[],indices=[];
  const signs=[
    ['DICE','D E A D    M A N ’ S    D I C E'],
    ['THE COPPER BAR','D I C E    •    D R I N K S'],
    ['HILL STREET','E X I T    T O    T H E    H A R B O R'],
    ['TREASURE SLOTS','T H E    G O L D E N    D O U B L O O N'],
    ['CREW BOARD','S Q U A D S    •    I N V I T E S'],
    ['THE HIGH SEAS ROOM','◆    T H E   G O L D E N   D O U B L O O N    ◆'],
    ['THE GRAND SALOON','◆    H I L L   S T R E E T    ◆'],
    ['TREASURE SLOTS','C O R A L   •   P E A R L   •   E M E R A L D'],
    ['',''], // Anchor crest
    ['BLACKJACK','T W E N T Y   O N E'],
    ['ROULETTE','T H E    W H E E L'],
    ['THE GOLDEN DOUBLOON','♦     H I G H    S E A S     ♦'],
    ['',''], // Panoramic glass
    ['CORAL','T R E A S U R E'],['PEARL','T R E A S U R E'],['EMERALD','T R E A S U R E']
  ];
  signs.push(['',''],['',''],['','']);
  signs.forEach(([title,sub],i)=>{
    c.save();c.translate(0,i*h);c.scale(u/512,u/512);
    const grad=c.createLinearGradient(0,0,0,128),wine=[1,3,6,10,13].includes(i);
    grad.addColorStop(0,wine?'#8f3831':'#206459');grad.addColorStop(1,wine?'#36111e':'#08262d');
    c.fillStyle=grad;c.fillRect(0,0,512,128);c.strokeStyle='#e3b366';c.lineWidth=3;c.strokeRect(6,6,500,116);
    c.lineWidth=1;c.strokeRect(12,12,488,104);c.textAlign='center';c.fillStyle='#fbdf9e';
    if(i===16){
      // Hand-drawn chart, lighthouse and moonlight miniatures fit
      // in two rows of the existing lettering atlas.
      const parchment=c.createRadialGradient(228,64,12,238,62,233);
      parchment.addColorStop(0,'#fae2a7');parchment.addColorStop(.82,'#c59c66');parchment.addColorStop(1,'#836039');
      c.fillStyle=parchment;c.fillRect(0,0,512,128);
      c.save();c.scale(2,1);
      c.strokeStyle='#74503477';c.lineWidth=.6;
      for(let x=10;x<256;x+=17)c.strokeRect(x,0,.11,128);
      for(let y=8;y<128;y+=17)c.strokeRect(0,y,256,.11);
      c.strokeStyle='#774d2a';c.lineWidth=1;c.strokeRect(5,5,246,118);
      function island(x,y,w,h,seed){
        for(let n=2;n>=0;n--){
          c.strokeStyle=n?'#55635799':'#50412d';c.fillStyle=n?'#86a49c':'#6a804f';c.beginPath();
          for(let j=0;j<54;j++){
            const a=j*TAU/54,r=.81+.128*Math.cos(3*a+seed)+.103*Math.sin(6*a+1)+.065*Math.cos(11*a)+.1*n;
            c.lineTo(x+w*Math.cos(a)*r,y+h*Math.sin(a)*r);
          }
          c.closePath();c.fill();c.stroke();
        }
        c.fillStyle='#484735';
        for(let k=-1;k<=1;k++){
          const a=x+k*w*.286,b=y+6*Math.cos(k+seed);
          c.beginPath();c.moveTo(a-4,b);c.lineTo(a,b-7);c.lineTo(a+5,b);c.fill();
        }
      }
      island(50,45,37,29,1);island(123,89,45,21,3);island(190,49,27,19,4);island(91,44,10,7,7);
      c.strokeStyle='#943b26';c.lineWidth=1.7;c.setLineDash([4,3]);c.beginPath();
      c.moveTo(43,42);c.bezierCurveTo(46,96,96,64,128,53);c.bezierCurveTo(177,36,137,100,195,51);c.stroke();c.setLineDash([]);
      c.lineWidth=3;c.beginPath();c.moveTo(184,43);c.lineTo(202,59);c.moveTo(202,43);c.lineTo(184,59);c.stroke();
      c.translate(217,94);c.scale(.83,1);c.lineWidth=1.3;c.strokeStyle='#614734';
      for(let r of [15,18]){c.beginPath();c.arc(0,0,r,0,TAU);c.stroke()}
      for(let j=0;j<8;j++){
        c.rotate(PI/4);c.fillStyle=j%2?'#643724':'#77432d';c.beginPath();
        c.moveTo(-3,0);c.lineTo(0,j%2?22:12);c.lineTo(3,0);c.fill();
      }
      c.restore();c.restore();return;
    }
    if(i===18){
      for(const j of [0,1]){
        c.save();c.translate(j*256,0);c.beginPath();c.rect(0,0,256,128);c.clip();
        const sky=c.createLinearGradient(0,0,0,128);
        const ink=j?'#161c31':'#192239';
        sky.addColorStop(0,j?'#20283b':'#22374d');sky.addColorStop(.644,j?'#866c79':'#80adad');
        sky.addColorStop(.65,j?'#505372':'#3c7d86');sky.addColorStop(1,ink);
        c.fillStyle=sky;c.fillRect(0,0,256,128);
        const polygon=(color,...pts)=>{
          c.beginPath();for(const p of pts)c.lineTo(...p);c.closePath();c.fillStyle=color;c.fill();
        };
        for(let k=0;k<86;k++){
          const x=k*97%256,y=k*37%73;
          c.fillStyle=j?'#ffeab489':'#f3e3c328';c.fillRect(x,y,j?1:28,j?1:2);
          c.fillStyle=k%3===0?'#dcdebb52':'#0415214a';c.fillRect(x,86+k*157%43,3+k%22,1);
        }
        if(j){
          c.fillStyle='#ffe2a6';c.beginPath();c.arc(66,36,14,0,TAU);c.fill();
          polygon(ink,[0,78],[21,66],[53,82],[110,81],[121,77],[180,65],[256,58],[256,97],[175,83],[139,91],[91,81],[0,91]);
          c.fillStyle=ink;c.fillRect(136,58,82,21);c.fillRect(152,43,26,26);c.fillRect(202,40,24,34);
          for(let k=0;k<6;k++){
            c.fillRect(151+5*k,39,3,7);c.fillRect(201+5*k,36,3,7);
            c.fillStyle='#efaa68';c.fillRect(144+12*k,65,k%2+2,4);c.fillStyle=ink;
          }
          c.fillRect(213,21,2,21);polygon('#c55335',[214,21],[230,26],[214,29]);
          for(let k=0;k<12;k++){c.fillStyle='#efd29677';c.fillRect(63+14*Math.sin(k*12),84+k*3,9+k%6,1)}
        }else{
          polygon(ink,[0,55],[30,68],[71,75],[126,84],[0,92]);
          polygon('#35414e',[256,50],[218,61],[198,55],[174,69],[143,82],[256,89]);
          polygon(ink,[49,82],[86,88],[171,86],[206,73],[177,95],[82,96]);
          polygon('#cb6239',[114,16],[110,79],[53,76],[92,55]);
          polygon('#e5c595',[119,22],[169,65],[187,74],[122,81]);
          polygon('#bd8c62',[120,39],[122,80],[142,78]);
          c.fillStyle=ink;c.fillRect(115,13,3,76);
          polygon('#bd4436',[116,13],[76,16],[92,19],[78,25],[116,21]);
          for(let i=0;i<14;i++){c.fillStyle='#dbe6d0aa';c.fillRect(25+i*11,96+3*Math.sin(i*4),21,1.55)}
        }
        c.restore();
      }
      c.restore();return;
    }

    if(i===17){
      for(const j of [0,1]){
        c.save();c.translate(j*256,0);c.beginPath();c.rect(0,0,256,128);c.clip();
        const grad=c.createLinearGradient(0,0,0,128);
        const sky=j?['#1c253e','#774a6e','#f1946a','#6d525f','#27253b']:['#152a3f','#526c80','#dac699','#385c66','#112a3b'];
        [0,.42,.643,.649,1].forEach((v,k)=>grad.addColorStop(v,sky[k]));
        c.fillStyle=grad;c.fillRect(0,0,256,128);
        const shape=(pts,col)=>{
          c.beginPath();for(const [x,y] of pts)c.lineTo(x,y);c.closePath();c.fillStyle=col;c.fill();
        };
        const sun=j?72:170;
        c.beginPath();c.arc(sun,55,12,0,TAU);c.fillStyle=j?'#ffd698':'#f8ecbc';c.fill();
        for(let k=0;k<104;k++){
          const t=Math.sin(k*11)*.5+.5;
          c.fillStyle=k%3?'#ffedb34c':'#18192c55';
          c.fillRect(k%4?256*t:sun-20+t*27,85+41*(k%23)/23,4+t*19,1);
        }
        shape([[-1,68],[26,74],[49,65],[100,83],[-1,89]],'#253343');
        shape([[256,64],[225,76],[210,71],[150,84],[256,91]],'#33303d');
        if(!j){
          shape([[0,74],[33,68],[65,75],[108,103],[86,97],[61,101],[25,92],[0,103]],'#1a1e2b');
          shape([[36,72],[41,34],[52,34],[58,76]],'#e2b987');
          shape([[39,58],[40,49],[54,49],[56,58]],'#76372e');
          shape([[34,24],[46,13],[59,24]],'#382732');
          c.fillStyle='#311e28';c.fillRect(38,24,17,11);c.fillStyle='#ffce74';c.fillRect(41,25,11,8);
          shape([[50,27],[224,11],[227,34],[50,31]],'#ffdd9059');
        }else{
          const ink='#241e2b';
          shape([[106,81],[141,84],[179,79],[204,77],[191,89],[124,92]],ink);
          for(const [x,y] of [[132,41],[154,23],[177,31]]){
            c.fillStyle=ink;c.fillRect(x,y,2,85-y);
            for(let k=0;k<3;k++){
              const v=y+7+(73-y)*k/3,w=7+k*2;
              shape([[x-w,v],[x+w,v-2],[x+w+1,v+11],[x,v+12],[x-w+2,v+10]],k===1?'#4c3040':ink);
            }
            shape([[x,y],[x-18,y-2],[x-9,y+2],[x-18,y+4],[x,y+4]],'#aa4839');
          }
        }
        for(const [x,y] of [[92,29],[107,24],[117,34],[198,38]])shape([[x-5,y-2],[x,y],[x+5,y-3],[x,y+2]],'#161822');
        c.restore();
      }
      c.restore();return;
    }

    if(i===12){
      // One panoramic painted glass seascape, split by the three window cases.
      const sunset=c.createLinearGradient(0,0,0,128);
      for(const [stop,color] of [[0,'#3f4260'],[.29,'#cf7355'],[.53,'#ffd48a'],[.61,'#ffb354'],[.62,'#72646d'],[1,'#173a4a']])
        sunset.addColorStop(stop,color);
      c.fillStyle=sunset;c.fillRect(0,0,512,128);
      const disk=c.createRadialGradient(215,66,5,215,66,62);
      disk.addColorStop(0,'#ffeda6');disk.addColorStop(1,'#ffc36c00');
      c.fillStyle=disk;c.fillRect(148,0,133,83);
      c.fillStyle='#fff3bf';c.beginPath();c.ellipse(215,66,14,10,0,0,TAU);c.fill();
      for(let j=0;j<29;j++){
        c.fillStyle=j%2?'#ffd88f9c':'#f3985963';
        c.fillRect(216+Math.sin(j*4)*j-11,80+j*1.6,12+Math.cos(j*12)*9,1);
      }
      for(let j=0;j<12;j++){
        c.fillStyle='#ffdfaf40';c.fillRect(42*j,27+17*Math.cos(j*13),j%2?64:29,2);
      }
      const shape=(pts,col)=>{
        c.fillStyle=col;c.beginPath();for(const [x,y] of pts)c.lineTo(x,y);c.closePath();c.fill();
      };
      shape([[0,22],[43,49],[75,45],[118,62],[142,59],[193,79],[0,83]],'#854944');
      shape([[0,39],[49,51],[75,73],[92,67],[126,83],[0,98]],'#442e3d');
      shape([[512,16],[446,61],[427,58],[407,71],[382,65],[327,80],[512,85]],'#5f3942');
      shape([[512,52],[456,62],[427,89],[512,102]],'#392638');
      const ink='#352334';
      shape([[250,79],[266,81],[306,80],[315,76],[305,87],[269,88],[258,84]],ink);
      for(const [x,y] of [[276,40],[291,27],[305,44]]){
        c.fillStyle=ink;c.fillRect(x,y,1.8,55-(y-27));
        for(let k=0;k<2;k++){
          const w=k?9:6,v=y+6+(k?12:0);
          shape([[x-w,v],[x+w,v],[x+w+2,v+11],[x,v+9],[x-w,v+11],[x-w+2,v+6]],ink);
        }
        shape([[x,y],[x-12,y-2],[x-9,y+2],[x-14,y+4],[x,y+4]],ink);
      }
      for(const [x,y] of [[108,32],[116,25],[356,46],[380,36],[391,32]]){
        shape([[x-7,y-2],[x,y],[x+6,y-3],[x,y+2]],ink);
      }
      c.restore();return;
    }
    if(i===8){
      // The rum bar crest. A fouled anchor, flanked by waves and stars.
      c.strokeStyle='#f1c678';c.lineWidth=5;c.lineCap='round';
      c.beginPath();c.arc(256,32,9,0,TAU);c.moveTo(256,41);c.lineTo(256,104);
      c.moveTo(230,51);c.lineTo(282,51);c.moveTo(203,70);
      c.quadraticCurveTo(221,100,256,104);c.quadraticCurveTo(291,100,309,70);c.stroke();
      for(const x of [203,309]){
        c.beginPath();c.moveTo(x,67);c.lineTo(x-4,89);c.lineTo(x+(x<256?19:-19),76);c.fill();
      }
      c.lineWidth=2.4;
      for(const k of [-1,1])for(let j=-1;j<=1;j++){
        const x=256+k*138,y=63+j*11;
        c.beginPath();c.moveTo(x-53,y);c.bezierCurveTo(x-16,y+15,x+5,y-15,x+53,y);c.stroke();
        c.beginPath();c.arc(x+j*26,32+6*Math.abs(j),j?2.8:4.2,0,TAU);c.fill();
      }
      c.restore();return;
    }


    c.font='bold 43px Georgia,serif';c.fillText(title,256,62,430);
    c.font='bold 18px Georgia,serif';c.fillText(sub,256,96,409);
    for(const x of [28,484]){c.beginPath();c.moveTo(x,51);c.lineTo(x+6,64);c.lineTo(x,77);c.lineTo(x-6,64);c.fill();}
    c.restore();
  });
  function sign(i,x,y,z,w,a=0,h=w/4,section=0,count=1){
    const cs=Math.cos(a),sn=Math.sin(a),s=pos.length/3;
    for(const [dx,dy] of [[-1,-1],[1,-1],[1,1],[-1,1]]) {
      pos.push(x+cs*w*dx/2,y+h*dy/2,z-sn*w*dx/2);
      uv.push((section+.5+.494*dx)/count,1-(i+.5-dy*.485)/rows);
    }
    indices.push(s,s+1,s+2,s,s+2,s+3);
  }
  // Interior enamel, chart, paintings and painted glass.
  sign(1,-26.14,6.32,-7.16,5.65);sign(4,-27.24,5.12,6.355,4.26,PI);
  for(let i=0;i<3;i++)sign(12,-30.965,5.84,[4.22,.12,-3.83][i],2.475,PI/2,2.743,i,3);
  sign(7,-15,6.59,-21.68,6.75);
  sign(11,0,3.67,-32.24,4.3);
  sign(2,0,5.552,6.267,5.714,PI,.857);
  sign(16,7.659,3.02,-4.125,2.535,-PI/2,1.544);
  sign(16,7.303,3.02,-27.9,2.535,-PI/2,1.544);
  sign(17,7.659,3.02,1,2.533,-PI/2,1.544,0,2);
  sign(18,7.303,3.02,-10.58,2.537,-PI/2,1.544,1,2);
  sign(17,7.303,3.02,-16.825,2.177,-PI/2,1.51,0,2);
  sign(18,7.303,2.976,-22.35,1.785,-PI/2,1.161,0,2);
  for(const d of [-1,1])sign(17,d*5.15,3.02,-32.754,2.537,0,1.544,d>0?1:0,2);
  sign(12,0,7.23,6.104,6.424,PI,2.181);
  sign(3,7.547,6.671,-4.2,3.43,-PI/2);
  sign(10,7.547,6.671,1.4,3.43,-PI/2);
  sign(5,0,6.739,-6.193,6.78);
  sign(6,0,6.739,-7.707,6.78,PI);
  sign(8,0,5.675,-32.528,3.36,0,1.26);
  for(const [index,z] of [[10,-11],[9,-16.8],[0,-22.6]])
    sign(index,7.205,6.75,z,3.43,-PI/2);
  sign(3,7.224,6.75,-27.4,3.197,-PI/2,.769);
  for(const [id,z,w,j] of [[10,-22.551,2.585,2],[3,-27.84,3.212,1]]){
    sign(id,-6.898,6.82,z,w-.07,PI/2,.975);
    sign(18,-6.944,3.635,z,w-.272,PI/2,1.591,j-1,2);
  }
  // The live cabinets carry their own names just below the house sign.
  if(legacySlots())for(let k=0;k<3;k++)sign(13+k,BANK[0]+(k-1)*1.3,RISE+2.76,BANK[1]+.46,1.14);
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=low?2:4;
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);
  const m=new T.Mesh(g,new T.MeshBasicMaterial({map:tex,toneMapped:false}));m.name='Doubloon lettering';return m;
}

// The High Seas Room. All measurements are in hall space, relative to
// the playing floor. The span is clear between the original wall returns.
function highSeas({B,D,ball,beam,quad:Q},low){
  const z0=-6.95,steps=low?24:48;
  const rail=0x092e32, inset=0x104744, shadow=0x211316, burnished=0xb57032;
  const curve=x=>4.69-1.51*Math.pow(x/6,2)-.22*Math.pow(x/6,8);
  for(const s of [-1,1]){
    const x=s*6.24;
    B(x,1.63,z0,.57,3.24,1.17,walnut);
    for(const [y,w,h,d,col] of [[.16,.66,.31,1.32,walnut],[.349,.65,.081,1.34,gold],
      [.48,.61,.18,1.27,oak],[.61,.62,.065,1.29,copper],[2.78,.63,.087,1.27,gold],
      [2.92,.68,.177,1.31,oak],[3.071,.73,.12,1.37,walnut],[3.174,.75,.065,1.39,gold]]){
      B(x,y,z0,w,h,d,col);
    }
    for(const f of [-1,1]){
      const z=z0+f*.61;
      B(x,1.69,z,.423,2.107,.061,rail);
      for(const t of [-1,1])B(x+t*.19,1.69,z+f*.04,.039,2.074,.039,burnished);
      if(!low)for(let j=-2;j<=2;j++)B(x+j*.062,1.667,z+f*.05,.029,1.974,.037,oak);
      // Wall lamp carried on an iron crook. The upper arm seats in a
      // raised boss on the column, outside the player and camera lane.
      const iz=z0+f*.92;
      B(x,2.768,z0+f*.761,.078,.09,.44,shadow);
      D(x,2.632,iz,.028,.27,copper);
      D(x,2.237,iz,.164,.474,light);
      for(const y of [1.96,2.5])D(x,y,iz,.208,.09,gold);
      for(const u of [-1,1])for(const v of [-1,1])B(x+u*.125,2.231,iz+v*.126,.031,.498,.031,shadow);
      if(!low)ball(x,1.856,iz,.071,copper,.114);
    }
  }

  // A solid reveal and graduated ribs replace the separated GLB braces.
  for(let i=0;i<steps;i++){
    const a=12*i/steps-6,b=12*(i+1)/steps-6;
    const part=(x,o,d)=>[x,curve(x)+o,z0+d];
    Q(part(a,0,-.6),part(b,0,-.6),part(b,0,.6),part(a,0,.6),walnut,.79);
    for(const s of [-1,1]){
      const lo=s>0?a:b,hi=s>0?b:a;
      const pt=(x,y,d)=>part(x,y,d*s);
      Q(pt(lo,.03,.518),pt(hi,.03,.518),[hi,6.18,z0+.518*s],[lo,6.18,z0+.518*s],rail);
      const rib=(y,h,d,c)=>{
        Q(pt(lo,y,d),pt(hi,y,d),pt(hi,y+h,d),pt(lo,y+h,d),c);
        Q(pt(lo,y,.51),pt(hi,y,.51),pt(hi,y,d),pt(lo,y,d),c,.63);
        Q(pt(lo,y+h,d),pt(hi,y+h,d),pt(hi,y+h,.51),pt(lo,y+h,.51),c,1.28);
      };
      rib(0,.41,.626,oak);
      rib(.036,.071,.648,gold);
      rib(.155,.167,.638,walnut);
      rib(.366,.063,.654,gold);
      rib(.447,.127,.579,inset);
      if(!low)rib(.56,.03,.588,copper);
    }
  }
  for(let i=1;i<12;i++){
    const x=i-6,y=curve(x);
    for(const s of [-1,1])B(x,y+.242,z0+s*.661,.091,.091,.036,gold,0,0,PI/4);
    if(!low)B(x,y-.017,z0,.041,.057,1.177,burnished,0,0,-.086*x);
  }
  for(const f of [-1,1]){
    const z=d=>z0+f*d;
    B(0,5.91,z(.561),12.87,.43,.218,walnut);
    B(0,5.733,z(.694),12.99,.059,.064,copper);
    B(0,6.105,z(.634),13.04,.11,.205,gold);
    for(const s of [-1,1]){
      const x=s*6.211;
      B(x,4.456,z(.628),.466,2.534,.231,oak);
      B(x,4.465,z(.748),.25,2.392,.028,walnut);
      B(x,4.465,z(.779),.056,2.354,.027,gold);
      for(let j=0;j<7;j++){
        const u=s*(3.86+j*.31),y=curve(u)+.665;
        B(u,(5.666+y)/2,z(.548),.09,5.666-y,.073,inset);
      }
      // A shell fan in each spandrel, cut in two tones.
      for(let j=0;j<=8;j++){
        const a=.16+j*.155, r=.96-.23*Math.cos(a*2);
        beam([s*5.614,4.508,z(.62)],[s*(5.614-r*Math.cos(a)),4.508+r*Math.sin(a),z(.62)],j%2?.032:.057,.042,j%2?burnished:gold);
      }
      B(s*5.606,4.493,z(.664),.215,.215,.107,gold,0,0,PI/4);
    }
    // Frames seat against the gallery beam. The lettering is one
    // opaque atlas, clear of the raised rims when viewed at a slant.
    B(0,6.739,z(.606),6.95,1.763,.261,walnut);
    for(const s of [-1,1]){
      B(0,6.739+s*.846,z(.738),7.026,.092,.116,gold);
      B(s*3.432,6.739,z(.745),.105,1.74,.133,gold);
      B(s*3.635,6.739,z(.611),.319,.319,.253,copper,0,0,PI/4);
      if(!low)for(let j=0;j<7;j++)ball(s*(.446+j*.448),7.672,z(.709),.044,light);
    }
    // Eight-point sea star in a bronze mounting under the nameboard.
    const y=5.236;
    B(0,y,z(.626),.79,.79,.244,walnut,0,0,PI/4);
    B(0,y,z(.763),.701,.701,.064,gold,0,0,PI/4);
    B(0,y,z(.798),.611,.611,.023,rail,0,0,PI/4);
    for(let j=0;j<8;j++){
      const a=j*PI/4, p=(t,r,d)=>[f*Math.cos(t)*r,y+Math.sin(t)*r,z(d)];
      Q(p(a,0,.849),p(a-.501,.091,.824),p(a,j%2?.226:.385,.825),p(a+.501,.091,.824),j%2?gold:light);
    }
  }
}


function legacyHouse(low){
  const kit=batch(low);
  highSeas(kit,low);
  const {B,D,ball,hoop,beam,arch,roof,mesh,shift,quad:Q}=kit;
  // Shallow ashlar facing is baked into the original single shell batch.
  // Nothing is placed across a window/entrance: panels sit behind the existing trims.
  // All indoor faces and collision geometry are left alone.
  const facePalette=[0xa79d8b,0xaaa08e,0xa59b89,0xaca18e,0xa89d8c,0xa39a88];
  function masonryFace(axis,sign,edge,a,b,y0,y1,exclude=null){
    const dx=low?1.62:.91,dy=low?.60:.43,eps=.023,m=.0125;
    const rows=Math.ceil((y1-y0)/dy),step=(y1-y0)/rows;
    const pos=(u,y)=>axis==='x'?[edge+sign*eps,y,u]:[u,y,edge+sign*eps];
    for(let row=0;row<rows;row++){
      const floor=y0+row*step,ceil=floor+step;
      let u=a;let n=0;
      while(u<b-.001){
        const hash=(Math.imul(row+11,0x27d4eb2d)^Math.imul(n+17,0x45d9f3b)^Math.imul(Math.round(a*23),0x9e3779b1))>>>0;
        const end=Math.min(b,u+((n===0&&row%2)?dx*.5:dx*(.88+.24*((hash>>>8)&255)/255))),lo=u+m,hi=end-m;
        const obscures=exclude&&hi>exclude[0]&&lo<exclude[1]&&ceil>exclude[2]&&floor<exclude[3];
        if(hi>lo&&!obscures){
          const col=facePalette[((hash^(hash>>>15))>>>0)%facePalette.length];
          const A=pos(lo,floor+m),Bv=pos(hi,floor+m),C=pos(hi,ceil-m),D=pos(lo,ceil-m);
          // The face winding is outward for +Z and -X.
          if(axis==='z'&&sign>0||axis==='x'&&sign<0)Q(A,Bv,C,D,col,1.08,2);
          else Q(Bv,A,D,C,col,1.08,2);
        }
        u=end;n++;
      }
    }
  }
  // On phones the complete opaque wall is still the stone-colored backing.
  // Sparse baked mortar seams give ashlar coursing without shading a second full wall.
  function mortarSeams(axis,sign,edge,a,b,y0,y1){
    const eps=.032,dy=.73,dx=1.69,m=.034,col=0x9a8f7d;
    const rows=Math.ceil((y1-y0)/dy),step=(y1-y0)/rows;
    const pos=(u,y)=>axis==='x'?[edge+sign*eps,y,u]:[u,y,edge+sign*eps];
    const band=(u0,u1,v0,v1)=>{
      const A=pos(u0,v0),Bv=pos(u1,v0),C=pos(u1,v1),D=pos(u0,v1);
      if(axis==='z'&&sign>0||axis==='x'&&sign<0)Q(A,Bv,C,D,col,1.0,2);
      else Q(Bv,A,D,C,col,1.0,2);
    };
    for(let row=0;row<rows;row++){
      const floor=y0+row*step,ceil=floor+step;
      if(row>0)band(a,b,floor-m,floor+m);
      for(let x=a+((row%2)?dx*.5:dx);x<b-m;x+=dx)band(x-m,x+m,floor+m,ceil-m);
    }
  }
  for(const [i,[l,r,b,f]] of WALLS.entries()){
    const x=(l+r)/2,z=(b+f)/2;
    // Repaint only the exposed outer face of the original shared wall.
    // Keep its inward silk, wood and brass, and keep every triangle.
    const axis=i===2||i===4?'x':'z',sign=i<2?1:-1;
    const outer={axis,sign,backCap:i===2||i===4,color:0x998e7d};
    B(x,3.35+LIFT/2,z,r-l,11.64+LIFT,f-b,teal,0,0,0,outer);
    if(i===3||i===4||i===5){
      const h=11.64+LIFT,cy=3.35+LIFT/2;
      (low?mortarSeams:masonryFace)(axis,sign,axis==='x'?l:b,axis==='x'?b:l,axis==='x'?f:r,cy-h*.5,cy+h*.5);
    }
    for(const [y,h,col] of [[2.58,.22,walnut],[3.28,1.2,oak],[3.92,.18,walnut],[4.045,.06,gold],[8.56+LIFT,.22,oak],[8.74+LIFT,.075,gold]])
      B(x,y,z,r-l+.07,h,f-b+.07,col,0,0,0,{axis,sign,backCap:i===2||i===4,color:0x968b79});
  }
  // Close the rear section beyond the end of the mezzanine. The long span
  // above the railing is clear from the front arch through the rear staircase.
  B(-7.8,5.04,-27.75,.69,11.6,11.62,walnut,0,0,0,{axis:'x',sign:-1,backCap:true,color:0x998e7d});
  if(!low)masonryFace('x',-1,-8.145,-33.56,-21.94,-.76,10.84,[-26.35,-23.55,2.45,6.65]);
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
    B(-8.04,base-.097,(b+f)/2,1.28,.054,f-b,walnut);
    for(const t of [-1,1])B(-8.04+t*.511,base-.127,(b+f)/2,.064,.051,f-b,copper);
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
      // Single exposed tread. The oak riser ends at the underside of the
      // stone cap instead of competing with it across both visible margins.
      B(x,(y-.072-.21)/2,z,w,y-.072+.21,f-b-.014,oak);
      B(x+.009,y-.036,z,w+.018,.072,f-b,i%3?0xcbb28e:0xc8af8b);
      // Wrap the velvet over each nosing. The brass rods sit above
      // the braid and the return conceals the back edge of the next pad.
      const nose=x+w/2,drop=i?h:h*.5;
      B(x+.015,y+.009,z,w+.03,.018,1.65,red);
      B(nose+.024,y-drop/2+.012,z,.014,drop,1.65,0x771827);
      for(const s of [-1,1]){
        const edge=z+s*.742;
        B(x+.015,y+.022,edge,w+.03,.008,.029,gold);
        if(!low)B(nose+.034,y-drop/2+.013,edge,.007,drop,.029,copper);
      }
      B(nose+.008,y+.031,z,.032,.011,1.71,gold);
    }
    for(const u of [b-.065,f+.065]){
      B((l+r)/2,RISE/2-.011,u,r-l,RISE+.018,.104,walnut);
      B((l+r)/2,RISE/2-.06,u,r-l,.122,.14,walnut);
      B((l+r)/2,RISE/2+.044,u,r-l,.073,.12,gold);
      for(let i=0;i<n;i++){
        const x=r-(i+.5)*w,y=RISE+.03;
        // The open stair has a guard on the level side as well as a
        // separate sloping handrail, with its posts bedded into each tread.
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
  const cream=0xa79d8b,ash=0x9f9380,trim=0x9b907d,lead=0x67717c,iron=0x292728,port=0x65172a;
  const cx=-20.6,mid=-20.075,wide=23.45;
  // One continuous high window band. Recessed inner panes sit in front
  // of the old fascia so the facade and the indoor trim line up on both bays.
  B(-11.71,10.919,7.38,40.18,2.782,.55,cream);
  masonryFace('z',1,7.655,-31.8,8.38,10.919-1.391,10.919+1.391);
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

  B(mid,9.43,-.41,wide,.61,15.3,0xd8cbb4);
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
  const stones=[0xaaa08d,0xa39885,0xb0a592,0xa49a87];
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
  masonryFace('x',-1,-31.906,-8.205,7.365,4.48+LIFT/2-(10.17+LIFT)/2,4.48+LIFT/2+(10.17+LIFT)/2);
  B(-31.86,9.56+LIFT,-.42,.44,.39,16.19,cream);
  B(-31.873,6.04,-.42,.29,.22,16.07,trim);
  B(-20.09,7.68,7.32,23.6,3.39,.22,cream);
  masonryFace('z',1,7.43,-31.89,-8.29,7.68-1.695,7.68+1.695);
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

function house(low,stonework,farStonework=null){
  const kit=batch(low);
  highSeas(kit,low);
  const {D,ball,hoop,beam,arch,roof,mesh,quad:Q}=kit;
  const cream=0xcdc4b1,ash=0xbdb5a1,trim=0xb5ac98,mortar=0x8f877a;
  const B=(...a)=>((a[6]===cream||a[6]===ash||a[6]===trim||a[6]===mortar)&&stonework?stonework:kit).B(...a);
  const shift=y=>{kit.shift(y);stonework?.shift(y);};
  // Same 50 cm bond, 4 cm reveals and packed stone_trim selector as
  // the arched entrance. Keep relief on the street, flat courses at the rear.
  const blocks=[0xc9c0ae,0xd0c7b4,0xcac1af,0xc6bdaa,0xd2c9b6,0xcec5b2];
  function masonryFace(axis,sign,edge,a,b,y0,y1,exclude=null,face=stonework||kit,compact=low){
    const front=axis==='z'&&sign===1;
    // The high frieze is viewed from below. Discard its buried backs and
    // sides. Use longer stones on distant returns on small devices only.
    const solid=front&&!compact&&y0<9.5,depth=solid ? .07 : .052;
    const distant=compact&&!front;
    if(!front)y0=Math.max(0,y0);
    const pos=(u,y)=>axis==='x'?[edge+sign*depth,y,u]:[u,y,edge+sign*depth];
    if(front&&edge===7.25){
      // The smaller GLB bakes pale plaster into its flat front plane.
      // A recessed mortar bed follows only these solid, window-free spans.
      const z=edge+.013;
      face.quad([a,y0,z],[b,y0,z],[b,y1,z],[a,y1,z],mortar,1,2);
    }
    for(let row=Math.floor(y0*2);row<y1*2;row++){
      const base=Math.max(y0,row*.5)+.02,top=Math.min(y1,(row+1)*.5)-.02;
      if(top-base<.04)continue;
      let u=a,n=0;
      while(u<b-.001){
        const hash=(Math.imul(row+11,0x27d4eb2d)^Math.imul(n+17,0x45d9f3b)^Math.imul(Math.round(a*23),0x9e3779b1))>>>0;
        let end=Math.min(b,u+(n===0&&row%2 ? .5 : (distant?1.47:.8)+.45*((hash>>>8)&255)/255));
        if(b-end<.26)end=b;
        const lo=u+.02,hi=end-.02;
        const obscures=exclude&&hi>exclude[0]&&lo<exclude[1]&&top>exclude[2]&&base<exclude[3];
        if(hi>lo&&!obscures){
          const col=blocks[((hash^(hash>>>15))>>>0)%blocks.length];
          if(solid)face.B((lo+hi)/2,(base+top)/2,edge+depth/2,hi-lo,top-base,depth,col);
          else if(front||axis==='x'&&sign<0)face.quad(pos(lo,base),pos(hi,base),pos(hi,top),pos(lo,top),col,1,2);
          else face.quad(pos(hi,base),pos(lo,base),pos(lo,top),pos(hi,top),col,1,2);
        }
        u=end;n++;
      }
    }
  }
  for(const [i,[l,r,b,f]] of WALLS.entries()){
    const x=(l+r)/2,z=(b+f)/2;
    // Repaint only the exposed outer face of the original shared wall.
    // Keep its inward silk, wood and brass, and keep every triangle.
    const axis=i===2||i===4?'x':'z',sign=i<2?1:-1;
    const outer={axis,sign,backCap:i===2||i===4,color:0x998e7d};
    B(x,3.35+LIFT/2,z,r-l,11.64+LIFT,f-b,teal,0,0,0,outer);
    if(i===3||i===4||i===5){
      const h=11.64+LIFT,cy=3.35+LIFT/2;
      masonryFace(axis,sign,axis==='x'?l:b,axis==='x'?b:l,axis==='x'?f:r,cy-h*.5,cy+h*.5);
    }
    for(const [y,h,col] of [[2.58,.22,walnut],[3.28,1.2,oak],[3.92,.18,walnut],[4.045,.06,gold],[8.56+LIFT,.22,oak],[8.74+LIFT,.075,gold]])
      B(x,y,z,r-l+.07,h,f-b+.07,col,0,0,0,{axis,sign,backCap:i===2||i===4,color:0x968b79});
  }
  // Close the rear section beyond the end of the mezzanine. The long span
  // above the railing is clear from the front arch through the rear staircase.
  B(-7.8,5.04,-27.75,.69,11.6,11.62,walnut,0,0,0,{axis:'x',sign:-1,backCap:true,color:0x998e7d});
  masonryFace('x',-1,-8.145,-33.56,-21.94,-.76,10.84,[-26.35,-23.55,2.45,6.65]);
  B(-7.425,5.01,-27.75,.07,10,11.62,leather);
  for(const [y,h,col] of [[.66,1.29,walnut],[1.32,.09,gold],[.13,.2,oak],[9.62,.28,oak]])
    B(-7.37,y,-27.75,.113,h,11.62,col);
  for(const [z,h] of [[-7.65,6.4],[-21.94,5.92],[6.59,6.34]]){
    B(-8.075,h,z,.67,11.77,.38,walnut);
    for(const y of [3.87,9.48,9.84])B(-8.075,y,z,.77,.119,.48,gold);
  }
  // Close the reveal between the post and the return of the teal wall.
  B(-8.412,7.37,6.705,.205,9.68,.278,walnut);
  for(const [b,f,base] of [[-22.22,-7.3,9.89],[-7.3,6.99,11.05]]){
    B(-8.035,(base+12.64)/2,(b+f)/2,1.22,12.64-base,f-b,walnut);
    B(-8.035,base,(b+f)/2,1.34,.112,f-b,gold);
    B(-8.04,base-.097,(b+f)/2,1.28,.054,f-b,walnut);
    for(const t of [-1,1])B(-8.04+t*.511,base-.127,(b+f)/2,.064,.051,f-b,copper);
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
      // Single exposed tread. The oak riser ends at the underside of the
      // stone cap instead of competing with it across both visible margins.
      B(x,(y-.072-.21)/2,z,w,y-.072+.21,f-b-.014,oak);
      B(x+.009,y-.036,z,w+.018,.072,f-b,i%3?0xcbb28e:0xc8af8b);
      // Wrap the velvet over each nosing. The brass rods sit above
      // the braid and the return conceals the back edge of the next pad.
      const nose=x+w/2,drop=i?h:h*.5;
      B(x+.015,y+.009,z,w+.03,.018,1.65,red);
      B(nose+.024,y-drop/2+.012,z,.014,drop,1.65,0x771827);
      for(const s of [-1,1]){
        const edge=z+s*.742;
        B(x+.015,y+.022,edge,w+.03,.008,.029,gold);
        if(!low)B(nose+.034,y-drop/2+.013,edge,.007,drop,.029,copper);
      }
      B(nose+.008,y+.031,z,.032,.011,1.71,gold);
    }
    for(const u of [b-.065,f+.065]){
      B((l+r)/2,RISE/2-.011,u,r-l,RISE+.018,.104,walnut);
      B((l+r)/2,RISE/2-.06,u,r-l,.122,.14,walnut);
      B((l+r)/2,RISE/2+.044,u,r-l,.073,.12,gold);
      for(let i=0;i<n;i++){
        const x=r-(i+.5)*w,y=RISE+.03;
        // The open stair has a guard on the level side as well as a
        // separate sloping handrail, with its posts bedded into each tread.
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
  const lead=0x67717c;
  const cx=-20.6,mid=-20.075,wide=23.45;
  // One continuous high window band. Recessed inner panes sit in front
  // of the old fascia so the facade and the indoor trim line up on both bays.
  B(-11.71,10.919,7.38,40.18,2.782,.55,mortar);
  masonryFace('z',1,7.655,-31.8,8.38,10.919-1.391,10.919+1.391);
  B(-11.71,10.685,6.62,40.04,3.11,.65,teal);
  B(-11.71,9.61,7.611,40.29,.13,.31,trim);
  for(const [z,col] of [[7.71,ash],[6.216,walnut]]){
    const s=z>7?1:-1;
    B(-11.71,9.627,z,40.1,.113,.217,col);
    B(-11.71,9.736,z,40.1,.044,.247,gold);
    if(s<0)for(let j=0;j<13;j++){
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

  B(mid,9.43,-.41,wide,.61,15.3,0xd8cbb4);
  B(-14.32,9.24,-15.28,12.8,.44,14.6,walnut);
  for(const s of [-1,1])B(-14.25+s*3.16,10.17,-15.2,6.62,.24,14.8,slate,0,0,-s*.27);
  // The extended hall roof closes directly over the wing ceiling.
  B(-20.13,9.794,-.415,23.88,.119,15.947,lead);
  for(const [y,d,h,col] of [[9.36,.55,.13,trim],[9.57,.92,.25,cream],[9.76,1.02,.066,gold],[9.85,.83,.1,lead]])
    B(-11.74,y,7.45,40.7,h,d,col);
  for(let i=0;i<98;i++)B(-31.9+i*.416,9.32,7.66,.164,.17,.29,cream);
  shift(0);
  // Limestone foundation follows the rising street. Individual stones use
  // alternating bond and offset joints and wrap the uphill corner.
  for(const [l,r] of [[-31.8,-22],[-19.2,-8.35]]){
    B((l+r)/2,2.73,7.31,r-l,6.54,.13,mortar);
    masonryFace('z',1,7.375,l,r,0,6);
  }
  // Close the reveal behind the meeting pilasters at oblique views.
  B(-8.338,4.59,7.315,.195,9.78,.15,ash);
  // The lightweight packed model omits the entrance relief. Its LOD1
  // is also used by desktop past 55m, not just by mobile. Only the far
  // batch gets the missing courses on desktop: the near relief stays intact.
  // Continue around both open grilles without closing the arch or the glass.
  if(low||farStonework){
    const face=low?(stonework||kit):farStonework;
    for(const side of [-1,1]){
      const span=(a,b,y0,y1)=>masonryFace('z',1,7.25,side<0?-b:a,side<0?-a:b,y0,y1,null,face,true);
      span(2.5,4.82,0,4.05);span(6.38,8.35,0,4.05);
      span(4.82,6.38,0,1);span(2.5,8.35,4.05,6);
    }
    masonryFace('z',1,7.25,-2.5,2.5,4.4,6,null,face,true);
  }
  for(const [a,b] of [[-8.34,-6.22],[-4.98,-3.52],[-2.28,-.82],[.82,2.28],[3.52,4.98],[6.22,8.34]])
    masonryFace('z',1,7.25,a,b,6,9.5);
  B(-31.846,4.48+LIFT/2,-.42,.12,10.17+LIFT,15.57,ash);
  masonryFace('x',-1,-31.906,-8.205,7.365,4.48+LIFT/2-(10.17+LIFT)/2,4.48+LIFT/2+(10.17+LIFT)/2);
  B(-31.86,9.56+LIFT,-.42,.44,.39,16.19,cream);
  B(-31.873,6.04,-.42,.29,.22,16.07,trim);
  B(-20.09,7.68,7.32,23.6,3.39,.22,mortar);
  masonryFace('z',1,7.43,-31.89,-8.29,7.68-1.695,7.68+1.695);
  B(cx,5.86,7.08,4.83,.32,.72,walnut);
  for(const x of [-31.39,-28.1,-25.1,-22.42,-18.78,-16,-12.97,-9.06]){
    B(x,3.33,7.475,.59,5.39,.32,cream);
    for(const y of [2.63,5.54,5.83])B(x,y,7.55,.87,.183,.51,trim);
    if(!low)for(const o of [-.16,0,.16])B(x+o,4.14,7.65,.047,2.49,.066,ash);
  }
  B(mid,6.035,7.413,wide,.26,.374,trim);
  // The quieter secondary door has a brass fanlight. Keep the original
  // 4.8 m clear internal lobby and a straight 2.8 m street opening.
  for(const a of [-1,1]){
    const x=cx+a*1.45;
    B(x,4.166,7.04,.21,3.15,.88,walnut);
    B(x,4.16,7.53,.072,3.14,.05,gold);
  }
  B(cx,5.524,7.374,2.73,.56,.153,walnut);

  // Threshold blends onto the existing street without a vertical step.
  B(cx,RISE-1.52,7.31,3.32,2.95,.9,ash);
  B(cx,RISE-.083,7.31,3.32,.18,.9,trim);
  B(cx,RISE+.016,7.243,2.65,.025,.831,red);
  return mesh('Doubloon shell');
}
function salon(low){
  const {B,D,ball,hoop,beam,arch,roof,mesh,shift,quad:Q}=batch(low),Y=RISE;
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
    for(const t of [-1,1]){
      B(x+.318,5.84,z+t*1.26,.127,2.884,.12,oak);
      B(x+.372,5.84,z+t*1.185,.052,2.82,.037,gold);
      B(x+.32,5.84+t*1.38,z,.139,.088,2.49,oak);
      B(x+.326,5.84,z+t*.441,.076,2.77,.057,walnut);
    }
    for(const y of [5.28,6.333])B(x+.338,y,z,.086,.055,2.45,walnut);
    B(x+.21,7.521,z,.47,.113,3.11,oak);
    B(x+.24,7.458,z,.471,.045,3.056,gold);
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
  // Fitted service duckboard remains within the closed counter footprint.
  B(-25.4,RISE+.186,-6.32,2.111,.381,.822,walnut);
  for(let i=-3;i<=3;i++)B(-25.4+i*.296,RISE+.367,-6.32,.286,.02,.82,oak);
  B(ax,4.97,-7.46,9.37,4.71,.26,walnut);
  B(ax,4.79,-7.288,9.05,4.13,.08,teal);
  arch(ax,6.07,-7.19,3.07,.139,.122,gold);
  for(const x of [-30.68,-28.52,-23.74,-21.59]){
    B(x,4.84,-7.1,.15,4.39,.36,oak);B(x,4.84,-6.911,.035,4.4,.026,gold);
  }
  function bottle(x,y,z,k){
    if(!low){
      // The Realistic Props study surveyed seven historic glass shapes.
      // One connected shoulder/neck loft, front labels and painted glints
      // instead of floating cylinders, spheres and disconnected labels.
      const id=Math.abs(k)%7,r=[.097,.104,.083,.114,.091,.086,.094][id],
        h=[.438,.494,.508,.418,.469,.486,.533][id];
      const hue=[0x1e5642,0x8c471d,0x185159,0x566139,0x653125,0x1f615d,0x75642d][id];
      const paper=[0xd9b273,0xe7cf98,0xc6b989,0xd2a65e,0xd7c590,0xeddbb2,0xcfba7a][id];
      const seal=[0x732620,0x263d37,0x203447,0x832921,0x343739,0x892d26,0x472920][id];
      const neck=[.287,.343,.372,.295,.38,.314,.312][id],shoulder=[.48,.56,.61,.446,.49,.514,.637][id];
      const n=12,step=TAU/n,yaw=.075*(id-3),profile=[[0,.84],[.056,1],[shoulder,1],
        [shoulder+.066,.91],[.76,neck],[.907,neck],[.924,neck*1.33],[.971,neck*1.33],[1,neck*.91]];
      const point=(j,t,w)=>[x+r*w*Math.sin(yaw+j*step),y+h*t,z+r*w*Math.cos(yaw+j*step)];
      const tint=(c,l)=>Math.min(255,Math.round((c>>16)*l))*65536+
        Math.min(255,Math.round((c>>8&255)*l))*256+Math.min(255,Math.round((c&255)*l));
      for(let j=0;j<n;j++){
        const a=j-.5,b=j+.5;
        for(let i=1;i<profile.length;i++){
          const [t,w]=profile[i-1],[u,W]=profile[i];
          const stop=i===profile.length-1,c=stop?0xa4794b:i===profile.length-2?seal:
            tint(hue,([.77,1,1.11,1.03,.91,1.23][i-1]||1));
          const slope=(w-W)*r/((u-t)*h),norm=j=>{const a=yaw+j*step,m=Math.hypot(1,slope);return [Math.sin(a)/m,slope/m,Math.cos(a)/m]};
          Q(point(a,t,w),point(b,t,w),point(b,u,W),point(a,u,W),c,1.06,stop?2:1,[norm(a),norm(b),norm(b),norm(a)]);
        }
        Q(point(a,1,neck*.91),point(b,1,neck*.91),point(0,1,0),null,0xb3885b,.86,2);
      }
      const top=shoulder-.059,base=.111+.019*(id%3);
      const label=(a,b,l,u,w,c)=>Q(point(a,l,w),point(b,l,w),point(b,u,w),point(a,u,w),c,.95,2);
      for(let i=-2;i<=2;i++){
        label(i-.5,i+.5,base,top,1.014,paper);
        if(id===1||id===2)for(const lo of [base+.028,top-.046])label(i-.5,i+.5,lo,lo+.013,1.021,seal);
      }
      const dot=(a,t)=>point(a,(base+top)*.5+t,1.03*Math.cos(step*.5)/Math.cos(a*step));
      if(id%3===0)Q(dot(-.44,0),dot(0,-.081),dot(.44,0),dot(0,.081),seal,.9,2);
      else if(id%3===1)Q(dot(-.41,-.053),dot(.41,-.053),dot(.41,.056),dot(-.41,.056),seal,.9,2);
      else Q(dot(-.39,-.066),dot(.39,-.066),dot(0,.081),null,seal,.9,2);
      for(const i of [4,5]){
        const [a,w]=profile[i-1],[b,W]=profile[i],j=-.74;
        const edge=(k,t,v)=>point(k,t,1.023*v*Math.cos(step*.5)/Math.cos((k-Math.round(k))*step));
        Q(edge(j,a,w),edge(j+.081,a,w),edge(j+.081,b,W),edge(j,b,W),0x8ea783,1,1);
      }
      return;
    }
    const c=[0x379978,0xd17227,0x80afaa,0x782e41,0xdca043][k%5];
    D(x,y+.152,z,.1,.32,c);D(x,y+.384,z,.046,.194,c);
    const label=[0xe7ba79,0xf7dca1,0xd5a15b,0xecc386][k%4];
    D(x,y+.162,z,.103,.136,label);
    if(!low){
      B(x,y+.167,z+.105,.055,.055,.014,k%2?leather:teal,0,0,PI/4);
      D(x,y+.39,z,.05,.046,copper);
    }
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
    D(x,3.851,-5.45,.186,.036,copper);
    D(x,3.88,-5.45,.15,.027,gold);
    D(x,4.011,-5.45,.095,.238,0xffc169);
    D(x,4.13,-5.45,.129,.032,gold);
    D(x,4.157,-5.45,.078,.039,copper);
    if(!low){
      for(let i=0;i<4;i++){
        const a=i*PI*.5+.63;
        D(x+.109*Math.cos(a),4.01,-5.45+.109*Math.sin(a),.012,.253,copper);
      }
      ball(x,4.194,-5.45,.039,gold);
      D(x,4.01,-5.45,.1,.012,gold);
      D(x,3.905,-5.45,.105,.021,light);
    }
    bottle(x+.32,3.84,-5.69,Math.floor(-x));
  }
  B(-27.24,4.62,6.602,4.62,2.77,.353,oak);
  for(let i=0;i<5;i++){
    const a=.051*(2-i),x=-28.82+.792*i,y=4.066+.052*Math.sin(i*2);
    const slip=(u,v,z,w,h,d,col)=>B(x+u*Math.cos(a)-v*Math.sin(a),y+v*Math.cos(a)+u*Math.sin(a),z,w,h,d,col,0,0,a);
    slip(0,0,6.405,.55,.795,.05,i%2?0xc69a62:0xe2c189);
    slip(0,.219,6.37,.356,.051,.017,walnut);
    for(let k=0;k<4;k++){
      const w=.325+.078*Math.sin(k+i);
      slip(.2-w*.5,.105-.074*k,6.365,w,.019,.016,0x71422d);
    }
    ball(x-.31*Math.sin(a),y+.311,6.352,.031,gold);
    ball(x-.11,y-.233,6.357,.066,0x941d23);
    slip(-.1,-.299,6.368,.063,.102,.017,leather);
  }
  B(-15,6.61,-21.8,7.2,1.9,.19,walnut);
  // Old banks keep their fitted decoration only in legacy static-table mode.
  // Standing 3D cabinets have their own sign and brass furniture.
  const oldSlots=legacySlots();
  if(oldSlots)for(let k=0;k<3;k++){
    const x=BANK[0]+(k-1)*1.3,z=BANK[1];
    B(x,Y+2.764,z,1.227,.43,.79,walnut);
    for(const s of [-1,1])B(x+.599*s,Y+1.43,z+.412,.041,2.82,.06,[0xde6554,ivory,green][k]);
  }
  if(oldSlots)for(const [x,z] of [[7.3,-4.2],[-6.95,-27.4],[6.95,-27.4]]){
    B(x,2.773,z,.47,.179,3.957,walnut);
    for(let k=-7;k<=7;k++)ball(x-Math.sign(x)*.26,2.784,z+k*.25,.047,k%2?light:warm);
  }
  // Only the legacy GLB bank needs stand-ins. Live cabinets share one batch.
  if(oldSlots)for(const x of [-18.7,-10.75]){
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
  // The High Seas bar, backboard and stacked brass-banded shelves.
  B(0,3.68,-32.4,4.54,1.243,.24,walnut);
  // Shadowed kick plate, moulded lip and brass supports for the foot rail.
  B(0,.115,-31.196,6.09,.189,.148,walnut);
  B(0,1.038,-31.098,6.138,.056,.114,copper);
  B(0,1.092,-31.048,6.226,.032,.053,gold);
  for(let i=-2;i<=2;i++){
    const x=i*1.412;
    B(x,.219,-31.117,.055,.056,.201,copper);
    D(x,.139,-31.029,.042,.189,gold);
    D(x,.061,-31.029,.089,.044,copper);
  }
  for(const t of [-1,1]){
    B(t*2.995,.651,-31.205,.147,.747,.125,walnut);
    B(t*2.994,.637,-31.132,.041,.804,.063,gold);
    B(t*2.957,2.287,-32.51,.164,2.45,.252,walnut);
    B(t*2.957,2.278,-32.376,.053,2.415,.041,gold);
    D(t*2.957,3.483,-32.51,.156,.066,copper);
    ball(t*2.957,3.599,-32.51,.115,gold);
    for(let i=0;i<2;i++){
      const x=t*(2.273+.261*i);
      D(x,1.198,-31.348,.071,.044,gold);
      D(x,1.277,-31.348,.021,.132,copper);
      D(x,1.377,-31.348,.089,.129,0xdcb389);
      D(x,1.45,-31.348,.094,.019,gold);
    }
  }
  for(let k=0;k<3;k++){
    const y=1.28+k*.602;
    B(0,y,-32.622,5.89,.086,.33,oak);
    B(0,y,-32.438,5.89,.031,.026,gold);
    B(0,y+.052,-32.479,5.807,.023,.041,warm);
    for(let i=0;i<14;i++)if((i+k)%4)bottle(-2.57+i*.397,y+.05,-32.58,i+k);
  }
  // Boxwood compass roses inset into the four roundels. Face up, with
  // a narrow step between the field and the cut points to avoid shimmer.
  for(const z of [-.05,-13.9,-19.7,-25]){
    const r=z===-.05?.876:.692;
    D(0,.092,z,r+.056,.017,walnut,r+.056,true);
    D(0,.106,z,r+.024,.013,gold,r+.024,true);
    D(0,.117,z,r,.011,teal,r,true);
    for(let j=0;j<8;j++){
      const a=j*PI/4, reach=(j%2?.687:.922)*r;
      const p=(a,d,y)=>[Math.cos(a)*d,y,z+Math.sin(a)*d];
      const A=p(a,.032,.133),E=p(a,reach,.134);
      const L=p(a-.40,r*.249,.131),R=p(a+.40,r*.249,.131);
      Q(A,R,E,L,j%2?copper:gold,.89);
      if(!low)Q(p(a,.046,.141),p(a+.22,.092,.14),p(a+.4,.23*r,.141),p(a+.01,reach-.025,.142),0x975628);
    }
    D(0,.146,z,.078,.018,light);
  }
  // Lining on the gallery side of the lintel, including the end grain.
  B(-8.701,11.115,-.205,.178,1.714,13.887,walnut);
  B(-8.806,11.265,-.205,.112,.576,13.893,oak);
  for(const y of [10.348,10.976,11.571])B(-8.87,y,-.205,.081,.062,13.89,gold);
  B(-8.735,11.214,-7.193,.38,1.735,.14,walnut);
  B(-8.735,11.214,6.656,.38,1.735,.14,walnut);
  // A continuous head rail catches every coffer on the open side.
  // The end posts land on the existing gallery parapet, clear of both stairs.
  for(const [a,b,y] of [[-32.94,-7.04,8.68],[-7.04,6.83,10.025]]){
    const z=(a+b)/2,d=b-a;
    B(-7.599,y+.54,z,.855,1.344,d,walnut);
    B(-7.157,y+.345,z,.08,.41,d,oak);
    for(const h of [-.091,.119,.563,1.101])B(-7.115,y+h,z,.157,.063,d,gold);
    B(-7.995,y-.113,z,1.101,.132,d,oak);
    B(-8.532,y-.041,z,.062,.093,d,copper);
    for(let q=a+.42;q<b-.17;q+=.664)
      B(-7.113,y+.346,q,.072,.128,.128,copper,PI/4);
  }
  for(const z of [-10.46,-13.66,-16.87,-20.07,-23.28,-26.49,-29.69]){
    B(-7.121,8.563,z,.913,.15,.439,oak);
    B(-7.093,8.46,z,.848,.064,.427,gold);
    B(-7.223,8.339,z,.588,.196,.338,walnut);
    B(-7.247,8.25,z,.412,.093,.374,copper);
  }
  // The back wall of the gallery replaces the part of the old hall
  // cladding that was cut through when the upper room was opened.
  const hx=-7.229,center=-26.815;
  B(-7.225,.672,center,.356,1.32,12.186,walnut);
  B(-7.005,1.345,center,.251,.142,12.221,oak);
  B(-6.858,1.411,center,.063,.059,12.223,gold);
  B(-7.015,4.794,-20.948,.203,7.51,.312,walnut);
  B(-6.898,4.956,-20.908,.073,7.037,.054,copper);
  B(-7.001,4.224,-21.027,.238,6.124,.205,walnut);
  B(-6.856,4.34,-21.027,.06,5.817,.057,copper);
  B(hx,4.922,center,.168,7.66,12.12,leather);
  for(const [y,h,c] of [[1.342,.14,walnut],[1.414,.038,gold],[5.51,.159,oak],[5.646,.061,gold],
                          [5.94,.432,walnut],[6.153,.042,copper],[7.96,.237,oak],[8.094,.036,gold]])
    B(-7.087,y,center,.158,h,12.172,c);
  for(const z of [-21.027,-24.047,-25.982,-29.79,-32.487]){
    B(-7.047,4.85,z,.245,7.085,.222,walnut);
    B(-6.916,4.86,z,.043,7.056,.044,copper);
    for(const y of [1.546,5.682,8.144])B(-7.013,y,z,.288,.14,.358,gold);
  }
  for(const z of [-22.551,-27.84]){
    const w=z===-22.551?2.585:3.212;
    B(-7.007,6.82,z,.19,1.161,w+.13,walnut);
    for(const s of [-1,1]){
      B(-6.898,6.82+s*.518,z,.085,.066,w+.108,gold);
      B(-6.894,6.82,z+s*w/2,.083,1.088,.071,gold);
      B(-6.878,6.82,z+s*(w/2+.093),.084,.178,.178,copper,PI/4);
    }
    // A pair of framed painted-glass vignettes under the game names.
    B(-7.064,3.635,z,.183,1.836,w-.014,walnut);
    for(const s of [-1,1]){
      B(-6.949,3.635+s*.81,z,.099,.103,w-.115,gold);
      B(-6.941,3.635,z+s*(w/2-.119),.092,1.682,.106,gold);
    }
    B(-6.873,4.777,z,.293,.093,1.292,oak);
    B(-6.815,4.712,z,.203,.055,1.165,warm);
    for(let i=0;i<7;i++)ball(-6.956,7.491,z+(i-3)*.273,.043,gold);
  }
  // Recess the old corner marquee behind the compass panel.
  B(7.531,6.62,5.086,.205,3.506,2.934,walnut);
  B(7.419,6.62,5.086,.054,3.222,2.727,leather);
  for(const d of [-1,1]){
    B(7.362,6.62,5.086+d*1.312,.068,3.17,.058,copper);
    B(7.354,6.62+d*1.548,5.086,.071,.053,2.66,gold);
  }
  for(const [r,col,x] of [[1.36,gold,7.361],[1.237,teal,7.317]])
    B(x,6.623,5.086,.052,r,r,col,0,PI/4);
  for(let j=0;j<8;j++){
    const a=j*PI/4,l=j%2?.517:.734;
    const p=(t,r)=>[7.258,6.623+r*Math.sin(t),5.086+r*Math.cos(t)];
    Q(p(a,0),p(a-.517,.18),p(a,l),p(a+.517,.18),j%2?copper:gold);
  }
  // Street-side transom and full-height entrance casements. They
  // conceal the elongated plaque finials and the seams of the stone.
  B(0,7.243,6.269,6.772,2.444,.236,walnut);
  for(const s of [-1,1]){
    B(s*3.247,7.23,6.134,.086,2.345,.087,gold);
    B(0,7.23+s*1.11,6.138,6.566,.081,.088,gold);
    B(s*3.365,7.23,6.129,.122,2.542,.151,oak);
    B(s*3.296,7.23,6.08,.198,.198,.081,gold,0,0,PI/4);
    const x=s*5.6;
    B(x,2.655,6.397,1.84,3.421,.256,walnut);
    for(let i=0;i<3;i++)for(let j=0;j<5;j++){
      const y=1.517+j*.557,u=x+(i-1)*.478;
      B(u,y,6.237,.439,.517,.085,[0x874637,0xb96637,0xd38949,0xe6a555,0xf8c374][j]);
      if(!low)B(u-.13,y+.175,6.187,.159,.036,.023,0xf1b264);
    }
    for(const t of [-1,1]){
      B(x+t*.775,2.636,6.19,.105,3.042,.236,gold);
      B(x+t*.875,2.636,6.211,.105,3.181,.267,oak);
      B(x,2.636+t*1.45,6.22,1.642,.074,.147,gold);
    }
    B(x,1.06,6.134,2.08,.139,.564,oak);
    B(x,4.223,6.144,2.074,.173,.434,oak);
    B(x,4.149,6.097,1.989,.064,.449,gold);
    // Gathered entrance curtains run up to the underside of the lintel.
    B(s*3.246,2.187,6.278,1.095,4.364,.473,walnut);
    B(s*2.724,2.246,6.002,.097,4.489,.111,gold);
    const folds=low?10:22;
    const pt=(j,u)=>{
      const a=j/folds,k=Math.cos(a*PI*10);
      const width=.97-.433*Math.exp(-Math.pow((u-.664)*6,2));
      return [s*(3.756-width*a),4.492-u*4.43+.076*Math.sin(a*PI)*u,5.916+.079*k+.11*Math.sin(u*PI*2)];
    };
    const levels=[0,.16,.33,.48,.589,.663,.733,.858,.97,1];
    for(let j=0;j<folds;j++)for(let i=1;i<levels.length;i++){
      const a=levels[i-1],b=levels[i],k=s>0?j:j+1,l=s>0?j+1:j;
      Q(pt(k,a),pt(k,b),pt(l,b),pt(l,a),i===9?copper:0x861b30,.99-.31*Math.cos((j+.5)/folds*PI*10));
    }
    B(s*3.471,1.554,5.739,.798,.135,.085,gold);
    B(s*3.471,1.554,5.687,.812,.044,.052,copper);
    D(s*3.288,1.338,5.722,.023,.435,gold);
    ball(s*3.288,1.09,5.716,.071,copper,.144);
    B(s*3.272,4.477,6.024,1.376,.226,.721,oak);
    B(s*3.272,4.404,5.645,1.411,.071,.074,gold);
  }

  // Swagged velvet falls on the side casements. Pleats draw into the
  // brass ties at shoulder height, open out over the sill and turn under.
  function drapes(side,z){
    const n=low?8:20, count=low?2:4;
    for(const edge of [-1,1]){
      const p=(j,u)=>{
        const r=j/n,f=Math.cos(count*r*TAU);
        const tie=Math.exp(-Math.pow((u-.6)*5.4,2));
        const a=.57-.312*tie-.058*u;
        const dz=edge*(1.19-a*(1-r)-.073*u)*(side<0?.78:1);
        const x=side*(7.054+.058*f+.046*Math.cos(PI*u*1.6)-.054*Math.sin(r*PI));
        return [x,6.08-2.954*u+.139*Math.sin(r*PI)*u*u+.025*f*u,z+dz];
      };
      const y=[0,.21,.408,.52,.6,.685,.835,.975,1];
      for(let i=0;i<n;i++)for(let l=1;l<y.length;l++){
        const a=y[l-1],b=y[l],t=side*edge>0?i:i+1,w=side*edge>0?i+1:i;
        const dark=Math.cos(count*(i+.5)/n*TAU);
        Q(p(t,a),p(t,b),p(w,b),p(w,a),l===8?gold:0x962035,1.18-.38*dark);
      }
      B(side*6.924,4.343,z+edge*(side<0?.795:.983),.114,.113,.337,gold);
      if(!low){
        D(side*6.877,4.157,z+edge*(side<0?.8:.96),.027,.292,copper);
        ball(side*6.877,3.992,z+edge*(side<0?.8:.96),.045,gold,.105);
      }
    }
    B(side*7.03,6.188,z,.292,.147,2.823,walnut);
    B(side*6.865,6.154,z,.066,.038,2.891,gold);
    for(const s of [-1,1])ball(side*6.94,6.184,z+s*1.441,.08,gold);
  }

  // Recessed tracery in the wing and lined portières on either side.
  // Stop above the framed pictures and the game lamps.
  for(const z of [-13.9,-19.7,-25]){
    B(7.293,4.613,z,.105,3.068,1.347,walnut);
    for(let j=0;j<4;j++)for(let k=0;k<2;k++){
      const y=3.647+j*.677;
      B(7.225,y,z+(k-.5)*.531,.05,.638,.498,
        [0x9f522d,0xce7843,0xe89953,0xffbf6f][j]);
      if(!low)B(7.188,y+.238,z+(k-.5)*.531,.038,.037,.48,0xffcd90);
    }
    for(const s of [-1,1]){
      B(7.16,4.639,z+s*.591,.166,3,.107,gold);
      B(7.125,4.639+s*1.447,z,.18,.128,1.527,gold);
    }
    B(7.17,3.12,z,.412,.131,1.61,oak);
    drapes(1,z);
  }
  for(let j=0;j<4;j++){
    const y=3.647+j*.677;
    B(-7.066,y,-25,.139,.65,1.139,[0x985431,0xc8713e,0xe89953,0xfbba6d][j]);
    B(-6.977,y,-25,.069,.695,.062,walnut);
  }
  drapes(-1,-25);
  for(const z of [-25.594,-24.406])B(-6.954,4.661,z,.101,2.811,.065,gold);
  B(-6.955,3.237,-25,.328,.119,1.418,oak);
  // Paneled cornice with a carved scallop on both sides of the arch.
  for(const f of [-1,1])for(const s of [-1,1]){
    const z=-6.95+f*(f>0?.489:.658);
    B(s*4.943,6.857,z,2.524,1.348,.09,walnut);
    B(s*4.943,6.857,z+f*.053,2.32,1.158,.042,0x6a1c29);
    for(const t of [-1,1]){
      B(s*4.943,6.857+t*.58,z+f*.084,2.41,.041,.053,copper);
      B(s*4.943+t*1.169,6.857,z+f*.086,.042,1.19,.057,copper);
      B(s*4.943+t*.665,6.857,z+f*.11,.676,.037,.051,gold);
    }
    B(s*4.943,6.857,z+f*.118,.45,.45,.108,gold,0,0,PI*.25);
    B(s*4.943,6.857,z+f*.18,.32,.32,.047,teal,0,0,PI*.25);
    B(s*4.943,6.857,z+f*.209,.149,.149,.038,warm,0,0,PI*.25);
  }
  // Face the original limestone tie at the back of the arch.
  B(0,7.469,-7.531,15.33,.663,.086,walnut);
  B(0,7.773,-7.58,15.32,.061,.065,gold);
  B(-7.837,7.59,-6.98,1.327,7.981,1.596,walnut);
  B(-8.514,7.186,-6.98,.101,7.128,1.639,oak);
  B(-8.59,7.186,-6.98,.101,6.674,1.204,teal);
  for(const t of [-1,1])B(-8.654,7.186,-6.98+t*.629,.058,6.783,.077,gold);
  for(const y of [3.734,4.048,8.413,10.437]){
    B(-7.912,y,-6.98,1.586,.175,1.877,oak);
    B(-7.912,y+.114,-6.98,1.634,.057,1.922,gold);
  }
  for(const s of [-1,1]){
    B(-7.85,7.452,-6.98+s*.81,.883,7.726,.117,oak);
    B(-7.85,7.452,-6.98+s*.883,.098,7.71,.051,gold);
  }
  // Finish the two open edges of the wall at the stair balcony.
  for(const z of [-6.95]){
    B(-7.34,7.739,z,.43,5.167,1.04,walnut);
    B(-7.113,7.717,z,.047,5.139,.594,teal);
    for(const s of [-1,1])B(-7.08,7.737,z+s*.384,.055,5.177,.082,gold);
  }
  for(const [k,z] of [-.05,-9,-13.9,-19.7,-25].entries()){
    const y=k?9.89:11.064,r=k?1.26:2.115;
    D(0,y,z,r,.121,walnut,r,true);
    D(0,y-.08,z,r-.09,.058,copper,r-.09,true);
    D(0,y-.117,z,r-.167,.041,teal,r-.167,true);
    if(!low){
      for(let j=0;j<12;j++){
        const a=j*PI/6;
        B(.55*r*Math.sin(a),y-.163,z+.55*r*Math.cos(a),.053,.053,r*.59,gold,a);
      }
    }
    D(0,y-.19,z,.349,.166,gold);
  }


  return mesh('Doubloon furnishings');
}

const legacySlots=()=>typeof location!=='undefined' && new URLSearchParams(location.search).get('table3d')==='0';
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

function contactShadows(placements){
  const spans=[[0,-31.398,4.58,1.151,.038],...POKER.flatMap(([x,z])=>[-1,1].map(s=>[x+s*1.04,z-2.17,.623,.62,RISE+.065])),
    ...POKER.map(([x,z])=>[x,z,2.55,1.72,RISE+.097]),[-26,-5.13,6.5,2.3,RISE+.051],
    ...[-29.65,-28.25,-22.65].map(x=>[x,-4.61,.64,.51,RISE+.056]),[-15,-20.8,4.6,1.5,RISE+.06],
    ...CLUB_ACTORS.filter(a=>a[4]===4).map(([x])=>[x,-20.8,1.4,1.48,RISE+.06])];
  // The local positions are the plinths and seats of the static GLB kit.
  const bases={
    blackjack:[[0,.5,1.72,.925],[-1.34,1.41],[-.72,1.81],[.72,1.81],[1.34,1.41]],
    roulette:[[0,0,2.43,1.29],[-1.30,1.14],[-.60,1.14]],
    dice:[[0,0,2.11,1.32]],
    slots:[[0,0,2.44,1.13]]
  };
  for(const [kind,x,z,a,lift=0] of placements){
    if(lift!==0)continue;
    for(const [u,v,w=.546,d=.546] of bases[kind]||[]){
      spans.push([x+u*Math.cos(a)+v*Math.sin(a),z+v*Math.cos(a)-u*Math.sin(a),d,w,.038]);
    }
  }
  const g=new T.PlaneGeometry(2,2);g.rotateX(-PI/2);
  const n=64,bytes=new Uint8Array(n*n*4);
  for(let i=0;i<n*n;i++){
    const r=Math.hypot(i%n-31.5,Math.floor(i/n)-31.5)/32;
    bytes[4*i+3]=Math.round(166*Math.max(0,1-r*r)**2);
  }
  const map=new T.DataTexture(bytes,n,n);map.magFilter=T.LinearFilter;map.needsUpdate=true;
  const m=new T.InstancedMesh(g,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}),spans.length);
  spans.forEach(([x,z,w,d,y],i)=>m.setMatrixAt(i,new T.Matrix4().makeScale(w,1,d).setPosition(x,y,z)));
  m.renderOrder=4;
  m.name='Doubloon contact shadows';return m;
}

// Lift the actual entrance ornaments out of the packed hall. Classification
// is done once per source vertex in building coordinates, after raiseShell.
// Keep whole triangles only. The grille, panes, foliage and their lighting
// share the source normals, material selectors and baked vertex colours.
export function galleryPatterns(mesh,lit){
  const parts={};
  const g=mesh?.geometry;
  if(!g?.index||!g.attributes.color||!g.attributes.position)return parts;
  mesh.updateMatrix();
  const {position,normal,color,uv}=g.attributes;
  const a=g.index.array,m=mesh.matrix,v=new T.Vector3(),n=new T.Vector3();
  const tag=new Uint8Array(position.count);
  const names=['','arch','sash','lamp','dormer','planter','roundel','scallops','finial'];
  const nm=new T.Matrix3().getNormalMatrix(m);
  for(let i=0;i<position.count;i++){
    v.fromBufferAttribute(position,i).applyMatrix4(m);
    const {x,y,z}=v;
    if(z<4.98||x> -2.27||x< -8.2)continue;
    const code=uv?Math.floor(uv.getX(i)*16):0;
    const dx=Math.abs(x+5.6);
    if(y>=13.17&&y<15.78&&Math.abs(x+3.3)<1.01&&z>=4.98&&
       (lit||code===2||code===4||code===6||code===9))tag[i]=4;
    else if(!lit&&code===10&&y>15.98&&Math.abs(x+7.3)<.031&&z>6.29)tag[i]=8;
    else if(Math.abs(x+7.95)<.179&&z>7.375&&y>2.8&&y<4.23&&(lit||code===10||!code))tag[i]=3;
    else if(dx<1.18&&y>.6&&y<4.49&&z>6.88){
      // Exclude the wall behind the arch. The dressed stones of the ring
      // stand proud of the blocks, with both their ends on distinct planes.
      if(lit||code===10||(!code&&y<3.92)||
         ((code===2||!code)&&((y<1.01&&z>7.17&&Math.abs(z-7.32)>.01)||
          (y>3.08&&(Math.abs(z-7.17)<.009||Math.abs(z-7.43)<.009||Math.abs(z-7.55)<.009)))))tag[i]=1;
    }else if(dx<.77&&y>6.69&&y<8.61&&z>6.9&&z<7.5&&(lit||code===6||code===12))tag[i]=2;
    else if(!lit&&!code&&dx<.32&&y>6.24&&y<7.01&&z>7.36&&z<7.96)tag[i]=5;
    else if(!lit&&Math.abs(x+6.5)<.25&&y>6.52&&y<7.04&&z>8.218&&z<8.342)tag[i]=6;
    else if(!lit&&x>=-7.11&&x<=-5.514&&y>5.72&&y<6.03&&z>=8.30)tag[i]=7;
  }
  const local=new Map();
  for(let j=0;j<a.length;j+=3){
    const part=tag[a[j]];
    if(!part||a[j]===a[j+1]||tag[a[j+1]]!==part||tag[a[j+2]]!==part)continue;
    const key=names[part],dst=parts[key]??={vertices:[],indices:[]};
    for(let k=j;k<j+3;k++){
      const i=a[k];
      if(!local.has(i)){
        v.fromBufferAttribute(position,i).applyMatrix4(m);
        if(normal)n.fromBufferAttribute(normal,i).applyNormalMatrix(nm);else n.set(0,0,1);
        local.set(i,dst.vertices.length);
        dst.vertices.push([v.x,v.y,v.z,n.x,n.y,n.z,color.getX(i),color.getY(i),color.getZ(i),uv?.getX(i)||0,uv?.getY(i)||0]);
      }
      dst.indices.push(local.get(i));
    }
  }
  return parts;
}

// Shared fittings for the old entrance and the extension.
export const streetLamps=[
  ...[-31.39,-25.1,-22.42,-18.78,-16,-12.97].map(x=>[x,4.291,7.655]),
  [-7.95,3.2,7.551],[7.95,3.2,7.551],[-3.35,3.55,7.551],[3.35,3.55,7.551]
];

function fitLanterns(low,wall,glass,solid,glow){
  const {B,quad:Q}=wall,iron=0x2a2e35;
  for(const [x,y,z] of streetLamps){
    if(x< -8.35){
      wall.stamp(solid.lamp,x,y,z,-7.95,3.2,7.551);
      glass.stamp(glow.lamp,x,y,z,-7.95,3.2,7.551);
    }
    if(!low){
      B(x,y+.709,z+.25,.046,.149,.051,iron);
      continue;
    }
    // A continuous hanger, folded tin shade and two front stiles still
    // give the phone model a complete silhouette against the light.
    const t=z+.6;
    B(x,y+.54,z,.168,.283,.044,iron);
    B(x,y+.533,t,.032,.227,.032,iron);
    for(let j=0;j<4;j++){
      const p=i=>[x+(i===0||i===3?-.166:.166),y+.23,t+(i<2?.166:-.166)];
      Q(p(j),p((j+1)%4),[x,y+.453,t],null,iron,.8,3);
    }
    for(const k of [-1,1])B(x+k*.119,y,t+.126,.028,.42,.031,iron);
  }
}

// Potted geraniums sit behind the ironwork. Keep the hall's fired clay
// and foliage, then add folded leaves, flower clusters and honey centres.
function flowerHeads(wall,x,z,low){
  const Q=wall.quad;
  const leafCount=low?6:11;
  for(let i=0;i<leafCount;i++){
    const a=i*2.4+x*.77,c=Math.cos(a),s=Math.sin(a),len=.254+.093*(i%3)/2;
    const pt=(r,h,side)=>[x+c*r-s*side,6.606+h,z+s*r+c*side];
    const root=pt(0,-.042,0),tip=pt(len,.029+.101*(i%4),0),fold=pt(len*.54,.124+.055*(i%4),0);
    const l=pt(len*.59,.077+.055*(i%4),-.089),r=pt(len*.59,.077+.055*(i%4),.089);
    Q(root,fold,l,null,0x50923b,1,3);Q(l,fold,tip,null,0x67a440,1,3);
    Q(root,r,fold,null,0x236235,1,3);Q(fold,r,tip,null,0x428736,1,3);
  }
  const heads=low?[[-.1,.972,.165,.122],[.11,1.025,.125,.107]]:
    [[-.16,.916,.16,.102],[.128,.92,.179,.111],[-.036,1.068,.088,.119],[.2,.854,-.041,.089],[-.087,.826,.249,.093]];
  for(const [dx,h,d,r] of heads){
    const y=6+h+.023*Math.sin(x*7+dx),cx=x+dx,cz=z+d;
    const count=low?4:5;
    const pt=(a,k,b)=>[cx+Math.cos(a)*r*k,y+Math.sin(a)*r*k*.93,cz-Math.sin(a)*r*k*.34+b];
    const heart=[cx,y,cz+.026],back=[cx,y-r*.69,cz-r*.73];
    Q([x-.009,6.62,z],[x+.009,6.62,z],[cx+.008,y,cz-.05],[cx-.008,y,cz-.05],0x346e34,1,3);
    for(let i=0;i<count;i++){
      const a=i*TAU/count+x+h*4,step=TAU/count;
      const u=pt(a,.55,0),v=pt(a+step,.55,0);
      const l=pt(a+.2*step,.93,.013),m=pt(a+.5*step,1.033,.031),p=pt(a+.8*step,.93,.016);
      Q(heart,u,l,m,i%2?0xf43e34:0xd62637,1,3);
      Q(heart,m,p,v,i%2?0xdc1831:0xff5037,1,3);
      if(!low)Q(back,p,m,l,0xa91d36,1,3);
    }
    Q([cx-r*.211,y,cz+.041],[cx,y-r*.22,cz+.047],[cx+r*.211,y,cz+.041],[cx,y+r*.22,cz+.036],0xffc04c,1,3);
  }
}

// Details are kept together with the gallery even when the base hall
// switches LOD. Its static glow batch uses the original untonemapped glass.
function dressGallery(low,wall,glass,solid,glow){
  const both=(key,...a)=>{wall.stamp(solid[key],...a);glass.stamp(glow[key],...a);};
  const {B,stamp}=wall;
  const iron=0x2a2e35,oak=0x442918,wood=0x39160f,brass=0xd4a537,velvet=0x6e1420;
  // The mansard itself is the original roof extended as one continuous
  // slope. The lit dormer, leadwork and crest pickets follow its pitch.
  for(const x of [-30.3,-27.15,-24,-20.85,-17.7,-14.55,-11.4,-8.7])
    both('dormer',x,0,0,-3.3,0,0);
  if(!low)for(let i=1;i<=78;i++)stamp(solid.finial,-7.3-i*.3,0,0,-7.3,0,0);

  // Bring the original grille and amber glass forward onto the solid
  // street wall. Shorten the reveal so the sill is clear of the hillside.
  const arch=(x,z,side=false)=>{
    both('arch',x,2.789,z,-5.6,1,6.90,1,.805,.47,side);
  };
  for(const x of [-29.76,-26.6,-23.77,-17.37,-14.48,-11.07])arch(x,7.467);
  const sash=(x,y,z,sx=1,sy=1,side=false)=>{
    wall.stamp(solid.sash,x,y,z,-5.6,6.92,6.92,sx,sy,.49,side);
    glass.stamp(glow.sash,x,y+.042*sy,z,-5.6,6.92,6.92,sx*.97,sy*.943,.49,side);
  };
  for(const z of [-6.13,-2.53,1.08,4.68]){
    arch(-31.982,z,true);sash(-31.982,6.91,z,1,1,true);
  }
  for(const x of [-30.04,-27.1,-24.03,-20.6,-17.5,-14.64,-11.35]){
    sash(x,6.92,7.528);
    // Match the paired braces below the original gallery windows.
    if(!low)for(const sign of [-1,1])B(x+sign*.68,6.64,7.53,1.45,.13,.133,oak,0,0,-sign*.31);
  }
  for(const x of [-31.58,-28.57,-25.56,-22.33,-19.05,-16.07,-12.99,-9.63])
    B(x,7.89,7.54,.22,3.37,.16,oak);
  for(const y of [6.38,8.63,9.42])B(-20.085,y,7.552,23.55,.17,.17,oak);
  // Pair the same lacquered windows under the eaves, on both wings.
  for(let j=0;j<13;j++){
    const x=-30.225+j*3.083;
    for(const k of [-1,1])sash(x+k*.579,9.995,7.735,.925,.772);
    B(x,10.531,7.807,.065,1.301,.061,oak);
  }

  // Continue the carved stone dentils from the original cornice.
  if(!low)for(let k=1;k<=56;k++)B(-8.3-.42*k,9.461,7.685,.18,.2,.203,0xb3a893);
  glass.B(-20.6,5.489,7.476,2.54,.39,.044,0xffc46b);
  B(-20.6,5.489,7.514,2.57,.028,.032,iron);
  for(let i=-5;i<=5;i++)B(-20.6+i*.222,5.489,7.514,.031,.42,.031,iron);

  // The arch rail's brass cap, dark vertical pickets, roundels, gold bosses
  // and two-colour scallops. Join the old end post along its existing axis.
  const l=-31.55,r=-7.1,w=r-l,mid=(r+l)/2,z=8.25;
  B(mid,6.16,7.774,w,.2,1.05,wood);
  B(mid,7.26,z,w,.08,.12,brass);
  B(mid,6.36,z,w,.06,.07,iron);
  B(l,6.78,z,.1,1.04,.1,iron);
  B(l,7.26,7.775,.08,.08,1.05,brass);
  const bars=Math.floor(w/(low?.6:.16));
  for(let i=1;i<bars;i++)B(l+i*w/bars,6.81,z,.03,.9,.03,iron);
  if(!low)for(let i=0;i<20;i++)stamp(solid.roundel,l+.66+i*1.2,0,0,-6.5,0,0);
  B(mid,6.13,8.33,w,.22,.05,velvet);
  B(mid,6.2,8.36,w,.05,.07,0xc8961e);
  const span=w/16;
  for(let i=0;i<16;i++)stamp(solid.scallops,l+i*span,0,0,-7.1,0,0,span/(14.2/9));
  for(const x of [-31.39,-28.1,-25.1,-22.42,-18.78,-16,-12.97,-9.06]){
    B(x,5.94,7.738,.3,.26,.93,0xb3a893);
    B(x,5.61,7.546,.28,.30,.51,0xb3a893);
    B(x,5.63,7.737,.8,.082,.06,0xffc93c);
  }
  // The pot and red blooms are copied from the actual balcony. The small
  // model omits its pots, so fill both sections there with one low detail set.
  const blooms=[-30.04,-27.1,-24.03,-17.5,-14.64,-11.35];
  if(solid.planter){
    for(const x of blooms)stamp(solid.planter,x,0,.034,-5.6,0,0);
  }else{
    for(const x of [...blooms,-5.6,-2.9,2.9,5.6]){
      wall.D(x,6.41,7.7,.196,.3,0xba512a);
      wall.ball(x+.092,6.685,7.68,.177,0x37843c);
      wall.ball(x-.071,6.731,7.575,.154,0x326e31);
      wall.ball(x-.055,6.822,7.765,.139,0xcf212e);
    }
  }
  for(const x of [...blooms,-5.6,-2.9,2.9,5.6])flowerHeads(wall,x,x< -8?7.681:7.647,low);
  // The walkway climbs almost three metres. All lanterns on the extension
  // share the same mount height relative to its upper entrance.
  fitLanterns(low,wall,glass,solid,glow);
}

export function buildDoubloon(low,probe,placements=[],source=null,litSource=null,farLevel=null,renderProbe=null){
  const root=new T.Group();root.name='Doubloon';
  const solidParts=source&&galleryPatterns(source,false),glowParts=litSource&&galleryPatterns(litSource,true);
  const ready=!!(solidParts?.arch&&solidParts?.lamp&&solidParts?.sash&&solidParts?.dormer&&glowParts?.arch&&glowParts?.lamp&&glowParts?.sash&&glowParts?.dormer);
  const exterior=ready?batch(low,source):null;
  // Use the original compact model's material and transform. Attach to its
  // actual LOD group so there is no competing threshold or old-face flash.
  const farSource=!low&&exterior&&farLevel?.children.find(o=>o.material===source.material);
  const farStonework=farSource?batch(true,farSource):null;
  root.add(exterior?house(low,exterior,farStonework):legacyHouse(low));
  if(farStonework)farLevel.add(farStonework.mesh('Doubloon distant entrance ashlar'));
  if(exterior){
    const glass=batch(low,litSource);
    dressGallery(low,exterior,glass,solidParts,glowParts);
    root.add(glass.mesh('Doubloon gallery glass'));
  }
  if(exterior)root.add(exterior.mesh('Doubloon exterior masonry'));
  const signs=inscriptions(low);if(signs)root.add(signs);
  // Keep the shell visible but stage authored furnishings only when needed.
  // The stand-alone art preview without a walk probe can still paint at once.
  const gate=new T.LOD(),near=new T.Group();near.name='Doubloon detailed rooms';
  gate.addLevel(near,0);gate.addLevel(new T.Group(),low?52:68);root.add(gate);
  const jobs=[
    ()=>near.add(salon(low),contactShadows(placements)),
    ...POKER.map(([x,z])=>()=>dressPoker(near,x,z,RISE+1.074,low,x>-20)),
    ()=>{if(legacySlots()){const reels=houseReels();if(reels)near.add(reels);}}
  ];
  let pending=false;
  // A real walker over a room keeps its visual detail regardless of jump
  // height. Porch/standalone previews still obey the original distance gate.
  const available=()=>renderProbe?.()===true || (gate.getCurrentLevel()===0&&probe?.()!==false);
  function step(){
    pending=false;
    if(!available())return;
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
    near.visible=available();
    if(near.visible)queue();
  };
  return root;
}
