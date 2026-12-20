// One indexed mesh per school, in body lengths. Nose +Z, spine along Z.
// Sections run nose to caudal peduncle [z, half beam, half height, center y].
// The eight freshwater silhouettes and markings follow the fishing cards.
import * as T from 'three';

const forms = {
  fish: { // ocean yellowtail
    skin:[0x0a345c,0x669fb6,0xe0f5ed], fins:[0x296588,0xf8c343], eye:[.366,.21,.025], gill:.248,
    body:[[.5,0,0,-.013],[.473,.024,.025,-.012],[.382,.054,.077,-.006],[.274,.077,.111,0],[.083,.087,.132,.005],[-.11,.063,.094,.003],[-.256,.026,.037,0],[-.335,.014,.019,0],[-.374,0,0,0]],
    tail:[-.322,.183,.111], dorsal:[[.22,.032,.055,.058,7],[.026,-.279,.073,.072,11]],
  },
  minnow: {
    skin:[0x485c55,0xb1bcb4,0xf2f6f8], fins:[0x91afb1,0xb9d1cc], eye:[.362,.21,.039], gill:.263,
    body:[[.5,0,0,-.01],[.467,.034,.041,-.016],[.362,.069,.091,-.003],[.218,.073,.12,.007],[.08,.071,.12,.008],[-.14,.046,.078,.006],[-.295,.022,.035,0],[-.359,0,0,0]],
    tail:[-.294,.136,.087], dorsal:[[.092,-.082,.08,.126,7]],
  },
  perch: {
    skin:[0x213a1c,0xaaa737,0xffdc8c], fins:[0x576428,0xe97225], eye:[.341,.189,.034], gill:.245,
    body:[[.5,0,0,-.048],[.476,.033,.053,-.044],[.375,.078,.105,-.008],[.26,.103,.158,.01],[.131,.111,.191,.017],[-.016,.103,.17,.016],[-.192,.061,.101,-.003],[-.31,.034,.054,0],[-.377,0,0,0]],
    tail:[-.301,.176,.058], dorsal:[[.199,-.066,.114,.046,10],[-.077,-.235,.081,.054,8]],
  },
  snapper: {
    skin:[0xb61d30,0xff9f35,0x6442a7], fins:[0xe12239,0xffb334], eye:[.334,.215,.043], gill:.204,
    body:[[.5,0,0,-.048],[.476,.042,.054,-.044],[.387,.073,.134,-.003],[.263,.114,.187,.017],[.11,.12,.211,.02],[-.035,.104,.191,.01],[-.18,.061,.092,.004],[-.278,.027,.037,0],[-.345,0,0,0]],
    tail:[-.274,.206,.087], dorsal:[[.248,-.16,.081,.065,12]],
  },
  eel: {
    skin:[0x7f4a15,0xd7a445,0xe5c88a], fins:[0x603111,0xe5aa52], eye:[.431,.29,.016], gill:.347,
    body:[[.5,0,0,-.009],[.48,.022,.027,-.005],[.421,.044,.048,0],[.35,.048,.054,0],[.25,.041,.048,0],[.08,.042,.051,0],[-.154,.036,.048,0],[-.342,.024,.033,0],[-.477,.009,.012,0],[-.5,0,0,0]],
    dorsal:[[.28,-.477,.022,.019,22]],
  },
  pike: {
    skin:[0x314d26,0x75883a,0xebeba7], fins:[0x526629,0xbb942d], eye:[.318,.34,.022], gill:.211,
    body:[[.5,0,0,-.03],[.477,.036,.023,-.029],[.405,.05,.036,-.024],[.309,.063,.076,-.003],[.21,.075,.093,0],[.056,.073,.095,0],[-.135,.057,.077,.007],[-.249,.037,.057,.003],[-.328,.024,.035,0],[-.402,0,0,0]],
    tail:[-.326,.126,.054], dorsal:[[-.133,-.282,.089,.051,8]],
  },
  carp: {
    skin:[0xa86109,0xf5ac21,0xffde84], fins:[0xd57d0e,0xfcbc36], eye:[.325,.165,.035], gill:.206,
    body:[[.5,0,0,-.046],[.468,.047,.052,-.04],[.382,.088,.118,-.016],[.261,.117,.181,.002],[.113,.137,.223,.007],[-.013,.129,.217,.009],[-.177,.077,.135,.001],[-.279,.039,.066,0],[-.351,0,0,0]],
    tail:[-.266,.212,.092], dorsal:[[.153,-.206,.089,.082,12]],
  },
  koi: {
    skin:[0x77a6c4,0xc8deef,0xffffff], fins:[0x87bfde,0xe0f5ff], eye:[.372,.27,.028], gill:.285,
    body:[[.5,0,0,-.037],[.469,.036,.045,-.026],[.386,.077,.098,-.004],[.28,.101,.133,.011],[.136,.108,.147,.017],[-.021,.069,.104,.006],[-.143,.041,.056,0],[-.242,0,0,0]],
    tail:[-.143,.202,.173], dorsal:[[.237,-.071,.137,.143,9]],
  },
  leviathan: {
    skin:[0x112339,0x14606c,0x71409b], fins:[0x38176d,0xb16bdd], eye:[.413,.248,.019], gill:.342,
    body:[[.5,0,0,-.023],[.47,.041,.048,-.019],[.407,.067,.072,0],[.353,.069,.074,.004],[.284,.049,.057,0],[.142,.062,.078,0],[-.063,.05,.065,0],[-.29,.033,.043,0],[-.374,.021,.025,0],[-.413,0,0,0]],
    tail:[-.37,.101,.054], dorsal:[[.414,-.351,.087,.064,17]],
  },
};

const {lerp,smoothstep} = T.MathUtils;
const swatches = new Map();
function paint(hex) {
  if (!swatches.has(hex)) swatches.set(hex,new T.Color(hex));
  return swatches.get(hex);
}
const mix = (a,b,u) => paint(a).clone().lerp(paint(b),u);
const rainbow = [0x532394,0x5141bf,0x116ed4,0x20b18a,0x86c723,0xffdb13,0xff7a10,0xf32729,0xac1532];

function flankColor(kind,z,h,x,skin,gill) {
  const [top,side,belly]=skin;
  const c=mix(top,side,smoothstep(-h,-1,.08)).lerp(paint(belly),smoothstep(-h,.18,1));
  // Adjust lateral lines and bars along each flank, independent of rig pose.
  if (kind==='fish'||kind==='minnow') {
    const silver=kind==='minnow';
    c.lerp(paint(silver?0xffedbb:0xd9f4ff),.74*smoothstep(h,.1,.26)*smoothstep(-h,-.78,-.24));
    c.lerp(paint(silver?0x34464e:0xeab337),.92*(1-smoothstep(Math.abs(h),.018,.198)));
  } else if (kind==='perch'||kind==='pike') {
    const pike=kind==='pike', bars=Math.cos((z-.057*h*h+.035*h)*(pike?72:41)+.12*Math.sin(8*h));
    c.lerp(paint(pike?0x283815:0x192014),smoothstep(.29-z,-.05,.05)*smoothstep(h,-.71,.13)*smoothstep(bars,-.08,.65));
    if(pike) c.lerp(paint(0xe8e98a),smoothstep(Math.cos(z*117+h*3)*Math.cos(h*11),.49,.91)*.75);
  } else if (kind==='snapper') {
    const v=T.MathUtils.clamp((h-z*.47+.91)*4.25,0,7.999);
    c.lerp(mix(rainbow[Math.floor(v)],rainbow[Math.ceil(v)],v%1),smoothstep(.47-z,.025,.253));
  } else if (kind==='eel') {
    const spots=Math.cos((z+.01*Math.sin(h*6))*72)*Math.cos(Math.atan2(h,x)*6);
    c.lerp(paint(0x27140a),smoothstep(spots,.055,.38)*smoothstep(.421-z,0,.07));
  } else if (kind==='carp') {
    c.lerp(paint(0xffdf71),.72*smoothstep(Math.sin(z*64+1.8*Math.cos(h*11)),.29,.92)*smoothstep(.28-z,0,.09));
  } else if (kind==='koi') {
    const patch=Math.cos(z*42-h*1.6+x*.6)+.28*Math.sin(z*74+h*8);
    c.lerp(paint(0x152e49),smoothstep(patch,-.16,.64)*smoothstep(h,-.4,.53)*smoothstep(.31-z,0,.095));
  } else {
    c.lerp(paint(0x53e5d2),.75*smoothstep(Math.cos(z*82+h*4)+h,1.08,1.68));
  }
  // Shade the recess under the gill cover and the edge of the back.
  const crease=smoothstep(Math.abs(z-gill+.04-.022*h*h),0,.04);
  return c.multiplyScalar((.78+.22*crease)*(1-.32*smoothstep(h,.5,1)));
}

export function fishForm(kind, low=false, balanced=false) {
  const {body,skin,fins,eye,gill,tail,dorsal}=forms[kind];
  const koi=kind==='koi', eel=kind==='eel', dragon=kind==='leviathan', teeth=dragon||kind==='pike';
  const pos=[],rgb=[],fin=[],scales=[],index=[];
  function point(x,y,z,c,flex=0,scaleMask=0) {
    pos.push(x,y,z); rgb.push(c.r,c.g,c.b); fin.push(flex); scales.push(scaleMask);
  }
  function stitch(a,b,n,wrap=false) {
    for(let j=0;j<(wrap?n:n-1);j++){
      const k=(j+1)%n;
      index.push(a+j,b+j,a+k,a+k,b+j,b+k);
    }
  }
  // Hermite interpolation with horizontal tangents at extrema. The face,
  // detached fin tips and bands below also follow this same skin surface.
  function section(z) {
    let i=0;
    while(i<body.length-2 && body[i+1][0]>z)i++;
    const a=body[i], b=body[i+1], dz=b[0]-a[0], t=(z-a[0])/dz;
    function slope(j,k) {
      const l=body[j-1]||a,r=body[j+1]||b,m=body[j];
      return (r[k]-m[k])*(m[k]-l[k])<0 ? 0 : (r[k]-l[k])/(r[0]-l[0]);
    }
    function at(k) {
      return lerp(a[k],b[k],t*t*(3-2*t))+t*(1-t)*dz*((1-t)*slope(i,k)-t*slope(i+1,k));
    }
    return [at(1),at(2),at(3)];
  }
  function surface(s,z,h,lift=0) {
    const [w,d,y]=section(z);
    return [s*(w*Math.sqrt(Math.max(0,1-h*h))+lift),y+d*h,z];
  }
  const sides=low?12:balanced?16:24;
  point(0,body[0][3],.5,paint(skin[1]));
  for(let i=1;i<body.length;i++) {
    const a=body[i-1][0],b=body[i][0], rows=Math.ceil((a-b)/(low?.082:balanced?.051:eel?.022:.028));
    for(let j=1;j<=rows;j++){
      const z=lerp(a,b,j/rows), [w,d,y]=section(z), o=fin.length;
      if(i===body.length-1&&j===rows) {
        point(0,y,z,paint(skin[1]));
        for(let k=0;k<sides;k++) index.push(o-sides+k,o,o-sides+(k+1)%sides);
        continue;
      }
      // Smooth faces and flexible membranes stay clear of the scale shader.
      const scaleMask=eel?0:smoothstep(gill-z,.005,.065);
      for(let k=0;k<sides;k++){
        const theta=k*2*Math.PI/sides, h=Math.sin(theta), x=Math.cos(theta);
        point(w*x,y+d*h,z,flankColor(kind,z,h,x,skin,gill),0,scaleMask);
      }
      if(o===1) for(let k=0;k<sides;k++) index.push(0,o+k,o+(k+1)%sides);
      else stitch(o-sides,o,sides,true);
    }
  }

  // Build two-sided fin membranes as fans. Each ray gets a ridge and a
  // weighted tip so the shader can flutter it separately from the spine.
  function fan(n,ray) {
    const steps=low?n:balanced?Math.ceil(n*1.5):n*2, width=low?2:balanced?3:4;
    for(let j=0;j<=steps;j++) {
      const u=j/steps, ridge=low||j%2===0, [a,b,c,d]=ray(u,ridge), o=fin.length;
      for(let k=0;k<width;k++){
        const v=k/(width-1), bow=v*(1-v)*(ridge?1:.45);
        point(lerp(a[0],b[0],v)+bow*.021,lerp(a[1],b[1],v),lerp(a[2],b[2],v)-bow*.019,
          mix(c,d,v).multiplyScalar(ridge?1:.62),v);
      }
      if(j) stitch(o-width,o,width);
    }
  }
  if(tail){
    const [root,span,fork]=tail;
    fan(12,(u,ridge)=>{
      const t=2*u-1,f=Math.abs(t), flute=koi?Math.sin(16*t):0;
      const edgeZ=-.5+fork*(1-f)*(.84+.34*f)+.052*flute*(1-f);
      const pointY=span*t*(1+(koi?.29:0)*(1-f));
      const c=kind==='snapper'?rainbow[Math.round(u*8)]:fins[0];
      return [surface(0,root+.017*f,t*.96),[.018*flute,pointY,edgeZ+(ridge?0:.004)],
        c,kind==='snapper'||kind==='perch'?fins[0]:fins[1]];
    });
  }
  function sail(a,b,height,sweep,n,sign=1) {
    const spines=dragon||(sign===1&&(kind==='perch'||kind==='snapper'));
    fan(n,(u,ridge)=>{
      const z=lerp(a,b,u), base=surface(0,z,sign*.84);
      const strength=dragon?1-u*.62:Math.pow(Math.sin(Math.PI*u),.55)*(1.25-u*.69);
      const h=height*strength*(spines&&!ridge?.57:1);
      const veil=koi?.015*Math.sin(u*14):0;
      const tip=[veil,base[1]+sign*(h+.012+veil*.7),z-sweep*(.11+.84*strength+u*.12)+.31*veil];
      const border=sign<0||koi||dragon?fins[1]:kind==='perch'?0x999234:skin[0];
      return [base,tip,sign<0?fins[1]:fins[0],border];
    });
  }
  for(const row of dorsal) sail(...row);
  if(eel) sail(-.018,-.484,.016,.014,14,-1);
  else if(!dragon) sail(koi?-.031:-.119,tail[0]+.014,koi?.07:.061,koi?.128:.041,7,-1);

  for(const s of [-1,1]) {
    function paired(z,h,reach,length,drop) {
      fan(8,(u,ridge)=>{
        const edge=Math.sin(Math.PI*u), root=surface(s,z-.013*u,h+.28*u,-.004);
        const ray=(koi?.75:.98)*Math.pow(edge,.62)+(koi?.095*Math.sin(u*15):0);
        return [root,[root[0]+s*reach*(.6+.4*edge),root[1]-drop*(1.13-.78*u+.22*edge),root[2]-length*(.48+.56*ray)-(ridge?.004:0)],
          kind==='snapper'?0xff4938:fins[0],fins[1]];
      });
    }
    if(!eel) paired(gill-.025,-.32,koi?.053:.035,koi?.242:dragon?.106:.152,koi?.167:.052);
    if(!eel&&!dragon) paired(koi?.038:.076,-.82,.039,koi?.153:.088,koi?.151:.065);
    if(dragon) {
      // Swept purple crown and ear frills.
      fan(6,(u,ridge)=>[surface(s,.412-u*.072,.69-.91*u,-.004),
        [s*(ridge?.105:.081),.128-u*.148,.317-(ridge?.046:.012)],fins[0],fins[1]]);
    }

    // Operculum seam, lip and teeth sit on the curved cheek.
    const strips=low?5:balanced?8:12;
    const lipTone=kind==='snapper'?0xff9363:skin[2];
    function seam(profile,lip) {
      for(let i=0;i<=strips;i++) {
        const [z,h,w]=profile(i/strips),o=fin.length;
        if(!low) {
          const edge=lip?.064:.008;
          point(...surface(s,z+(lip?0:edge),h+(lip?edge:0),.002),mix(skin[1],lipTone,.72));
        }
        point(...surface(s,z,h,.003),paint(0x211819));
        point(...surface(s,z+(lip?0:-w),h-(lip?w:0),.003),paint(0x20181b));
        point(...surface(s,z+(lip?0:-w*1.62),h-(lip?w*1.39:0),.003),paint(lipTone));
        const width=low?3:4;
        if(i) stitch(o-width,o,width);
      }
    }
    seam(u=>[gill-.029*Math.sin(Math.PI*u)+.024*u*u,.57-1.41*u,.001+.004*Math.sin(u*Math.PI)],false);
    const jaw=teeth?eye[0]-.024:eye[0]+.009;
    const lip=u=>[lerp(jaw,.499,u),-.28+.29*u*u,(teeth?.45:.092)*(.12+.88*Math.sin(u*2.62))];
    seam(lip,true);
    if(teeth&&!low) for(let i=0;i<8;i++){
      const u=.12+i*.095,o=fin.length;
      for(const v of [u,u+.04,u+.077]) {
        const [z,h,w]=lip(v);
        point(...surface(s,z,h-w*(v===u+.04?.72:0),.004),paint(0xffebc6));
      }
      index.push(o,o+1,o+2);
    }
    if(kind==='carp'){
      for(let i=0;i<=6;i++){
        const u=i/6,x=s*(.04+.032*Math.sin(u*2.75)),y=-.06-.107*u,z=.465-.041*u*u,o=fin.length;
        point(x,y,z,paint(0xf8d162)); point(x,y,z-.012*(1-.87*u),paint(0xcf7111));
        if(i)stitch(o-2,o,2);
      }
    }

    // Concentric convex eye: socket, iris, dark limbus and small corneal glint.
    const [ez,eh,size]=eye, r=size*.87, n=low?8:balanced?10:14, depth=section(ez)[1];
    const iris=koi?0x73bced:dragon?0xffdc39:0xf2bf57;
    if(!low){
      // Paired naris and a short reflective ridge above each orbit.
      const nz=lerp(ez,.5,.68), nr=teeth?.004:.005, o=fin.length;
      point(...surface(s,nz,.29,.002),paint(0x141a19));
      for(let i=0;i<8;i++){
        const a=i*Math.PI*.25;
        point(...surface(s,nz+nr*Math.cos(a),.29+.074*Math.sin(a),.002),mix(skin[0],skin[1],.08));
        index.push(o,o+1+i,o+1+(i+1)%8);
      }
      for(let i=0;i<=10;i++){
        const a=Math.PI*(.085+.85*i/10), z=ez-1.07*r*Math.cos(a);
        const h=eh+r/depth*((dragon?.73:1.015)*Math.sin(a)-(dragon?.44*i/10:0));
        const lift=.003+.003*Math.sin(a), offset=.049*Math.sin(a);
        point(...surface(s,z,h,lift),mix(skin[0],skin[1],.2));
        point(...surface(s,z,h+offset,lift+.001),mix(skin[1],skin[2],.44));
        if(i) stitch(fin.length-4,fin.length-2,2);
      }
    }
    const bands=low?[[1,0x211b16],[.81,iris],[.57,0x071017]] :
      [[1,0x151c19],[.86,0x473623],[.78,iris],[.59,iris],[.52,0x03070b]];
    for(const [radius,tint] of bands){
      const o=fin.length;
      for(let i=0;i<n;i++){
        const a=i*2*Math.PI/n;
        point(...surface(s,ez+r*radius*Math.cos(a),eh+r*radius*Math.sin(a)*(dragon?.61:1)/depth,
          .002+r*.43*(1-radius*radius)),paint(tint));
      }
      if(radius<1) stitch(o-n,o,n,true);
    }
    const o=fin.length;
    point(...surface(s,ez,eh,.002+r*.43),paint(0x050911));
    for(let i=0;i<n;i++) index.push(o-n+i,o,o-n+(i+1)%n);
    if(!low){
      for(const [dz,dy] of [[.15,.10],[.18,.36],[.40,.22]]){
        point(...surface(s,ez+dz*r,eh+dy*r/depth,.003+r*.44),paint(0xf8fffa));
      }
      index.push(o+1,o+2,o+3);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setAttribute('fin',new T.Float32BufferAttribute(fin,1));
  geo.setAttribute('scales',new T.Float32BufferAttribute(scales,1));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}
