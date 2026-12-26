// Green turtle in bind pose, head toward +Z. The carapace is rigid. Neck,
// paddle and tail weights are based on distance along the anatomical axis.
import * as T from 'three';

const {sin,cos,PI,abs,sqrt}=Math;
const smooth=T.MathUtils.smoothstep, mix=T.MathUtils.lerp;

function sections(rows,steps) {
  if(steps===1)return rows;
  const out=[];
  for(let i=0;i<rows.length-1;i++) {
    const a=rows[Math.max(0,i-1)],b=rows[i],c=rows[i+1],d=rows[Math.min(rows.length-1,i+2)];
    for(let j=0;j<steps;j++){
      const t=j/steps;
      out.push(b.map((v,k)=>v+(c[k]-v)*t*t*(3-2*t)+.5*t*(1-t)*((c[k]-a[k])*(1-t)-(d[k]-v)*t)));
    }
  }
  out.push(rows.at(-1));
  return out;
}

export function turtleForm(low=false,balanced=false) {
  const xyz=[],rgb=[],mark=[],joints=[],weights=[],tri=[];
  const tone=new T.Color();
  function vertex(x,y,z,c,m=0,j=0,k=0,t=0) {
    xyz.push(x,y,z);
    rgb.push(c.r,c.g,c.b);
    mark.push(m);
    joints.push(j,k,0,0);
    weights.push(1-t,t,0,0);
  }
  function band(a,b,n,flip=false){
    for(let i=0;i<n;i++) {
      const h=(i+1)%n;
      if(flip)tri.push(a+i,b+i,a+h, b+i,b+h,a+h);
      else tri.push(a+i,a+h,b+i, b+i,a+h,b+h);
    }
  }
  function tube(rows,n,point,flip=false) {
    const start=mark.length;
    for(const row of rows){
      const base=mark.length;
      for(let i=0;i<n;i++){
        const a=2*PI*i/n;
        point(row,cos(a),sin(a));
      }
      if(base!==start)band(base-n,base,n,flip);
    }
    const end=mark.length-n;
    for(let i=1;i<n-1;i++){
      if(flip)tri.push(start,start+i,start+i+1,end,end+i+1,end+i);
      else tri.push(start,start+i+1,start+i,end,end+i,end+i+1);
    }
  }

  // Both margins use the same edge samples as the adjacent panels. Bevel
  // each scute into its neighbour, preserving the dark seam at all detail levels.
  const div=low?1:balanced?2:3, rim=.858;
  const polar=(i,r=rim)=>[sin(i*PI/12)*r,cos(i*PI/12)*r];
  const arc=(a,b)=>Array.from({length:b-a+1},(_,i)=>polar(a+i));
  const left=([u,v])=>[-u,v];
  const shell=(u,v,y,c,m)=>vertex(.27*u*(1+.09*v-.09*v*v),y,.36*v-.015*smooth(v,.87,1),c,m);
  const bronze=new T.Color(0xad5823), umber=new T.Color(0x30160f), moss=new T.Color(0x473a20);
  const line=new T.Color(0x251b13), straw=new T.Color(0xc9a960), scuteStraw=new T.Color(0xd8ac68);
  const rings=low?[.63,.90,1]:balanced?[.42,.71,.92,1]:[.27,.55,.78,.90,.968,1];
  function plate(corners,margin=false) {
    let cx=0,cz=0,wind=0;
    for(let i=0;i<corners.length;i++){
      const [x,z]=corners[i],[nx,nz]=corners[(i+1)%corners.length];
      cx+=x;cz+=z;wind+=x*nz-z*nx;
    }
    cx/=corners.length;cz/=corners.length;
    if(wind>0)corners.reverse();
    const seed=cx*47+cz*17;
    const base=mark.length, n=corners.length*div;
    function sample(u,v,t) {
      const r2=u*u+v*v;
      const dome=.028+.141*(1-r2)+.009*v*(1-r2);
      const lift=(margin?.004:.009)*(1-smooth(t,.71,1))+.002*(1-t);
      const grain=sin(46*u+28*v+sin(v*13)*2)+cos(57*v-18*u+sin(23*u));
      tone.copy(umber).lerp(moss,.48+.30*sin(seed)).lerp(bronze,.32+.14*grain+.09*cos(8*t));
      tone.lerp(scuteStraw,(margin?.43:.24)*smooth(t,.80,.966));
      tone.multiplyScalar(.95+.15*sin(seed-11*t)+.07*sin(27*v+seed)+.075*grain);
      if(t===1)tone.copy(line);
      shell(u,v,dome+lift,tone,1);
    }
    sample(cx,cz,0);
    for(const t of rings){
      const start=mark.length;
      for(let i=0;i<corners.length;i++){
        const [x,z]=corners[i],[nx,nz]=corners[(i+1)%corners.length];
        for(let j=0;j<div;j++)sample(mix(cx,mix(x,nx,j/div),t),mix(cz,mix(z,nz,j/div),t),t);
      }
      if(start===base+1){
        for(let j=0;j<n;j++)tri.push(base,start+j,start+(j+1)%n);
      }else band(start-n,start,n,true);
    }
  }
  // Five vertebrals, four pairs of costals and twelve pairs of marginals.
  const spinal=[polar(1),[.20,.54],[.325,.36],[.22,.19],[.34,0],[.205,-.185],[.302,-.368],[.153,-.54],polar(11)];
  plate([...arc(-1,1),spinal[1],left(spinal[1])]);
  for(let i=1;i<7;i+=2) {
    const [a,b,c]=spinal.slice(i,i+3);
    plate([left(a),a,b,c,left(c),left(b)]);
  }
  plate([left(spinal[7]),spinal[7],...arc(11,13)]);
  const joins=[1,4,6,8,11];
  for(let i=0;i<4;i++){
    const corners=arc(joins[i],joins[i+1]);
    if(i<3)corners.push(spinal[i*2+2]);
    corners.push(spinal[i*2+1]);
    if(i>0)corners.push(spinal[i*2]);
    plate(corners);
    plate(corners.map(left));
  }
  for(let i=0;i<24;i++)plate([polar(i),polar(i,1),polar(i+1,1),polar(i+1)],true);

  // The rolled shell rim transitions into the broad cream plastron.
  const edge=[[1,.028,0x5a401e],[1.011,.018,0xcbab66],[1.005,.009,0xb7995a],
    [.97,-.002,0x5b532d],[.845,-.017,0x8e8150],[.767,-.039,0xcead64],
    [.61,-.060,0xe4cd85],[.39,-.076,0xe9d696],[.20,-.082,0xd4ba75]];
  const n=24*div;
  for(const [r,y,col] of low?[edge[0],edge[1],edge[3],edge[5],edge[7]]:edge){
    const first=mark.length;
    for(let i=0;i<24;i++)for(let j=0;j<div;j++){
      const [x,z]=polar(i),[nx,nz]=polar(i+1);
      const u=mix(x,nx,j/div)*r/rim,v=mix(z,nz,j/div)*r/rim;
      tone.setHex(col).multiplyScalar(.93+.07*sin(v*25+u*13)+.06*cos(26*u-4*v));
      shell(u,v,y+(r===1?.141*(1-u*u-v*v)+.009*v*(1-u*u-v*v):0),tone,0);
    }
    if(r!==1)band(first-n,first,n,true);
  }
  const origin=mark.length;
  vertex(0,-.083,0,tone.setHex(0xe3cb81));
  for(let j=0;j<n;j++)tri.push(origin,origin-n+(j+1)%n,origin-n+j);

  const skin=new T.Color(0x555b38), jade=new T.Color(0x626e41);
  const warm=new T.Color(0x9e8543), buff=new T.Color(0xf8e8bf);
  const dark=new T.Color(0x1f1c14), black=new T.Color(0x0e100e);
  // Span, leading and trailing boundary, thickness and resting camber.
  const front=sections([
    [.096,.253,.113,.044,.002],[.153,.266,.122,.048,.004],[.205,.267,.144,.041,.004],
    [.253,.262,.153,.034,-.002],[.311,.252,.129,.029,-.011],[.366,.233,.078,.026,-.019],
    [.424,.204,.019,.021,-.026],[.494,.158,-.038,.018,-.035],[.554,.107,-.081,.014,-.048],
    [.60,.056,-.117,.011,-.063],[.634,-.002,-.141,.008,-.073],[.650,-.057,-.145,.006,-.081],
    [.654,-.099,-.136,.004,-.083],[.653,-.115,-.120,.002,-.083],
  ],low?1:balanced?2:3);
  const rear=sections([
    [.060,-.158,-.279,.031,-.01],[.106,-.166,-.317,.033,-.011],[.165,-.184,-.362,.032,-.018],
    [.224,-.211,-.403,.023,-.030],[.264,-.242,-.426,.019,-.037],[.301,-.305,-.433,.014,-.043],
    [.316,-.353,-.416,.009,-.046],[.321,-.377,-.389,.004,-.046],
  ],low?1:balanced?2:3);
  for(const s of [-1,1]){
    for(const fore of [true,false]){
      const root=fore?(s>0?3:6):(s>0?9:10);
      tube(fore?front:rear,low?10:balanced?14:20,([x,f,a,h,cy],u,v)=>{
        const z=mix(a,f,(u+1)*.5);
        const y=cy+h*(v*(1+.14*u)-.29*u*u)+.012*u*smooth(x,.31,.64)*smooth(f-a,.004,.115);
        tone.copy(skin).lerp(jade,.5+.45*sin(32*z+4*x)).lerp(warm,.29+.22*cos(33*x));
        tone.lerp(buff,.92*smooth(-v,.01,.84)+.14*smooth(abs(u),.80,1));
        if(!fore)vertex(x*s,y,z,tone,2,0,root,smooth(x-z*.50,.17,.315));
        else if(x<.32)vertex(x*s,y,z,tone,2,0,root,smooth(x,.13,.239));
        else if(x<.46)vertex(x*s,y,z,tone,2,root,root+1,smooth(x,.325,.455));
        else vertex(x*s,y,z,tone,2,root+1,root+2,smooth(x,.46,.595));
      },s>0);
    }
  }
  const tail=[[-.427,.001,-.033],[-.392,.012,-.022],[-.35,.024,-.016],[-.26,.035,-.019]];
  tube(tail,low?6:balanced?9:12,([z,r,y],u,v)=>{
    tone.copy(jade).lerp(buff,smooth(-v,-.03,.88));
    vertex(u*r,y+v*r*.69,z,tone,2,0,11,smooth(-z,.31,.375));
  });

  // A single continuous throat, cranial vault and downturned beak.
  const skull=sections([
    [.195,.058,.071,-.028],[.255,.077,.080,-.040],[.312,.075,.080,-.037],
    [.345,.065,.063,-.028],[.376,.061,.067,-.021],[.399,.071,.087,-.023],
    [.428,.083,.109,-.025],[.461,.086,.117,-.023],[.489,.083,.115,-.020],
    [.510,.076,.105,-.014],[.531,.065,.091,-.007],[.546,.053,.081,-.001],
    [.558,.040,.072,.007],[.567,.024,.053,.013],[.571,.009,.035,.017],[.572,.001,.026,.022],
  ],low?1:balanced?2:3);
  tube(skull,low?16:balanced?24:36,([z,r,hi,lo],u,v)=>{
    tone.copy(skin).lerp(jade,.48+.29*sin(89*z)).lerp(warm,.43+.26*sin(z*47+v*5));
    tone.lerp(buff,.98*smooth(-v+.08*sin(40*z),.02,.70));
    tone.lerp(straw,.86*smooth(z,.524,.568));
    const fold=1+.026*cos(z*421)*smooth(z,.26,.322)*(1-smooth(z,.36,.412));
    tone.multiplyScalar(1+4*(fold-1));
    const y=mix(lo,hi,.5+.5*v*fold);
    if(z<.354)vertex(r*u*fold,y,z,tone,2,0,1,smooth(z,.238,.322));
    else vertex(r*u*fold,y,z,tone,2,1,2,smooth(z,.36,.436));
  });

  function detail(x,y,z,w,h,d,c,side=0) {
    const L=low?6:balanced?9:12, rows=low?[-.99,-.42,.42,.99]:[-.998,-.88,-.56,-.14,.25,.66,.91,.998];
    tube(rows,L,(t,u,v)=>{
      const q=sqrt(1-t*t);
      vertex(x+w*u*q-side*d*t,y+h*v*q,z+d*t,c,0,2);
    });
  }
  const iris=new T.Color(0xa57834),glint=new T.Color(0xe6fff7);
  for(const s of [-1,1]){
    // Lids sit slightly proud of the cheekbone. The eye follows the head
    // joint rigidly, keeping the iris aligned even at full neck extension.
    detail(s*.078,.068,.490,.013,.021,.023,straw,s*.22);
    detail(s*.082,.068,.490,.013,.017,.020,dark,s*.22);
    detail(s*.087,.068,.492,.011,.014,.015,iris,s*.22);
    detail(s*.09,.068,.493,.010,.0115,.012,black,s*.22);
    if(!low)detail(s*.099,.073,.497,.0017,.0029,.003,glint);
    detail(s*.016,.063,.56,.0055,.0037,.0052,dark);
    // Taper a mouth seam around both sides of the keratin beak.
    let last=-1;
    for(const [z,r,hi,lo] of skull){
      if(z<.453)continue;
      const v=-.32-.128*sin(smooth(z,.453,.552)*PI)+.23*smooth(z,.541,.572);
      const radius=.0022*(.20+.8*smooth(z,.451,.493))*(1-.72*smooth(z,.561,.572));
      const b=mark.length;
      for(const h of [-radius,radius]){
        const y=mix(lo,hi,.5+.5*v)+h,w=v+2*h/(hi-lo);
        vertex(s*(r*sqrt(1-w*w)+.0009),y,z,dark,0,2);
      }
      if(last>=0){
        if(s===1)tri.push(last,last+1,b,b,last+1,b+1);
        else tri.push(last,b,last+1,b,b+1,last+1);
      }
      last=b;
    }
  }
  const g=new T.BufferGeometry();
  for(const [name,data,size] of [['position',xyz,3],['color',rgb,3],['mark',mark,1],
    ['skinIndex',joints,4],['skinWeight',weights,4]])g.setAttribute(name,new T.Float32BufferAttribute(data,size));
  g.setIndex(tri);
  g.computeVertexNormals();
  return g;
}

// Evaluate the shell grain and the flipper scales in bind space. The markings
// stay attached on the recovery stroke and fade out before subpixel aliasing.
export const turtleDetail = `
  if(vMark>.5 && vMark<1.5){
    vec2 p=vRest.xz*vec2(74.,57.);
    p+=.43*vec2(cos(p.y*.66+p.x*.72),sin(p.x*.87-p.y*.33));
    float web=sin(p.x+p.y*.48)+.8*cos(p.y+p.x*.33)+.6*sin(2.*p.y-p.x);
    float fibre=sin(p.x*3.+p.y*2.+web)*cos(p.y*.6+web);
    float fade=1.-smoothstep(.29,1.96,length(fwidth(p)));
    diffuseColor.rgb*=1.+fade*(.14*web+.16*fibre);
    diffuseColor.rgb+=vec3(.088,.041,.006)*fade*smoothstep(1.26,2.42,web);
  }else if(vMark>1.5){
    vec2 p=vec2(abs(vRest.x),vRest.z)*vec2(24.,31.);
    if(abs(vRest.x)<.099 && vRest.z>.304){
      p=vec2(atan(abs(vRest.x),vRest.y-.046)*2.08,vRest.z*26.);
    }else p.y+=p.x*.46;
    p+=.16*vec2(sin(p.y*2.3+p.x),cos(p.x*1.92-p.y*.8));
    vec2 stride=vec2(1.,1.73205);
    vec2 a=mod(p,stride)-stride*.5;
    vec2 b=mod(p+stride*.5,stride)-stride*.5;
    vec2 uv=abs(dot(a,a)<dot(b,b)?a:b);
    float edge=max(uv.x,dot(uv,vec2(.5,.866025)));
    float aa=clamp(.47*length(fwidth(p)),.01,.24);
    float seam=smoothstep(.455-aa,.455+aa,edge);
    float cover=(1.-smoothstep(.105,.24,aa))*(1.-smoothstep(.17,.53,diffuseColor.r));
    float mottling=sin(p.x*2.+p.y)*cos(p.x-p.y*1.34);
    diffuseColor.rgb*=1.+cover*(.29*mottling-.15+.33*edge);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.68,.56,.305),.72*seam*cover);
  }else if(vRest.y<0. && abs(vRest.z)<.34){
    // Paired plastron plates. Their seams curve across the lower shell.
    float x=abs(vRest.x), z=vRest.z;
    float span=min(x,abs(z-.212+.28*x));
    span=min(span,min(abs(z-.103+.17*x),abs(z-.018+.22*x)));
    span=min(span,min(abs(z+.127-.14*x),abs(z+.213-.27*x)));
    float aa=clamp(.64*fwidth(span),.00024,.007);
    float seam=(1.-smoothstep(.0013-aa,.0013+aa,span))*smoothstep(.009,.040,-vRest.y);
    diffuseColor.rgb*=1.-.37*seam*(1.-smoothstep(.003,.007,aa));
  }
`;
