import { fishSkinUv } from "./fishDisplaySkin.js";
// Tide hall. Street coordinates relative to the old ice counter building.
// The doorway has no jamb inside its 4.4 m opening, even on the horizon mesh.
const sides=[-1,1], pi=Math.PI;
const palettes=[
  [0x144e64,0x328396,0x84c6c6,0xd3f2df,0xc28e43],
  [0x922b25,0xe15736,0xff9473,0xffd9b2,0xbb4124],
  [0x2d6053,0x63a987,0xe4b858,0xfcf2cf,0xc69432],
  [0x254258,0x547988,0x9abbbf,0xeee9d5,0x456679]
];
export const fishProps=[
  [0,-2.35,24.4,1.64],
  ...sides.flatMap(s=>[[14.93*s,-.75,1.55,6.8],[9.4*s,4.86,11.38,1.23]])
];

export function fishHall(P,{low,far,facade=false,facadeHigh=false}) {
  const B=P.box,R=P.rod,Q=P.quad,T=P.tri;
  const ivory=0xf2e3bb, chalk=0xf7f0da, stone=0xb9a27f, blue=0x116564, deep=0x104145;
  const navy=0x123746, mist=0x9ebdb3, brass=0xdaac59, amber=0xffce76, iron=0x253539;
  const teak=0x895032, oak=0xbd814c, shadow=0x48291e, clay=0xb35a35;
  const fine=!low&&!far;
  const rand=i=>{let x=Math.sin(i*4.8+39.28)*45782.23;return x-Math.floor(x)};
  function board(label,x,y,z,w,h,bg=deep,fg=ivory){
    B('brass',brass,x,y,z,w+.14,h+.14,.13);
    B('paint',bg,x,y,z+.05,w,h,.12);
    P.sign(label,x,y,z+.12,w-.055,h-.045,fg,bg);
  }
  function lantern(x,y,z,hang) {
    R('iron',iron,[x,y+.264,z],[x,hang,z],.025,5);
    B('brass',brass,x,y+.23,z,.4,.09,.4);
    B('light',amber,x,y,z,.27,.39,.27);
    B('iron',iron,x,y-.24,z,.35,.09,.35);
    if(fine)for(const a of sides)for(const b of sides)
      B('iron',iron,x+a*.142,y,z+b*.142,.024,.41,.024);
    P.lamp(x,y,z,.88);
  }

  // Fish are lofted from anatomical sections. The bright stripe comes
  // from the scales along the lateral line. Local +X points to the nose.
  function catchModel(X,Y,Z,L,kind,angle=0,roll=0,sword=false,painted=false) {
    painted=painted&&fine&&!!P.localUv;
    const [dorsal,flank,line,belly,tail]=palettes[kind];
    const finTints=painted?[[0x315868,0x4d7780,0x355f71],[0x8c4d3e,0xa46852,0x9c5b49],
      [0x6c7850,0x927c58,0x647c5a],[0x465f74,0x657d8b,0x4f687b]][kind]:null;
    const tailColor=finTints?finTints[0]:tail,finColor=finTints?finTints[2]:flank;
    const co=Math.cos(angle),sn=Math.sin(angle),u=Math.cos(roll),v=Math.sin(roll);
    const p=(x,y,z=0)=>{
      const a=(x*u-y*v)*L,b=(x*v+y*u)*L;
      return [X+co*a+sn*z*L,Y+b,Z-sn*a+co*z*L];
    };
    const part=(c,...vs)=>{
      T('fish',c,vs[0],vs[1],vs[2]);T('fish',c,vs[2],vs[1],vs[0]);
    };
    // Top, bottom and offset along the spine.
    const rows=[[-.34,.019,-.024],[-.20,.072,-.009],[.05,.118,.006],[.26,.096,.01],[.42,.048,-.007],[.48,.012,-.018]];
    const n=(low&&!sword)?4:8;
    const rings=rows.map(([x,h,o])=>Array.from({length:n},(_,i)=>{
      const a=2*pi*i/n;
      return p(x,o+h*Math.cos(a),h*.69*Math.sin(a));
    }));
    const color=n===4?[flank,belly,belly,dorsal]:[dorsal,flank,line,belly,belly,line,flank,dorsal];
    // Smooth normals from the existing authored ring tangents; seam
    // vertices share a radial normal. Compute each once, not per face.
    const skin=painted?rows.map((row,r)=>Array.from({length:n+1},(_,t)=>{
      const uv=fishSkinUv((row[0]+.34)/.82,t/n,kind);
      const prev=rows[Math.max(0,r-1)],next=rows[Math.min(rows.length-1,r+1)];
      const d=next[0]-prev[0],dh=(next[1]-prev[1])/d,offset=(next[2]-prev[2])/d;
      const a=2*pi*(t%n)/n,ca=Math.cos(a),sa=Math.sin(a);
      const dy=offset+dh*ca,dz=.69*dh*sa;
      const nx=-sa*dz-.69*ca*dy,ny=.69*ca,nz=sa;
      const l=Math.hypot(nx,ny,nz)||1,rx=nx*u-ny*v,ry=nx*v+ny*u;
      return [...uv,(co*rx+sn*nz)/l,ry/l,(-sn*rx+co*nz)/l];
    })):null;
    for(let j=1;j<rings.length;j++)for(let i=0;i<n;i++) {
      const a=rings[j-1],b=rings[j],k=(i+1)%n;
      if(skin)Q('fish',0xffffff,a[i],a[k],b[k],b[i],j===4?.9:1,[skin[j-1][i],skin[j-1][i+1],skin[j][i+1],skin[j][i]]);
      else Q('fish',color[i],a[i],a[k],b[k],b[i],j===4?.9:1);
    }
    for(const i of [0,5]){
      const ring=rings[i];for(let k=1;k<n-1;k++)
        T('fish',i===0?tailColor:shadow,ring[0],ring[i?k:k+1],ring[i?k+1:k]);
    }
    const t=p(-.429,-.021);
    for(const s of sides) {
      const a=p(-.312,-.024+.026*s);
      part(finTints&&s<0?finTints[1]:tailColor,a,p(-.53,-.021+s*(sword?.185:.122)),t);
      if(s===1)part(tailColor,t,p(-.312,-.05),a);
      part(finColor,p(.27,.012,.051*s),p(.18,-.028,.064*s),p(.025,-.119,.117*s));
    }
    part(finTints?tailColor:dorsal,p(-.117,.073),p(.113,sword?.253:.167),p(.183,.08));
    if(sword) {
      R('brass',brass,p(.43,-.005),p(.768,.046),L*.025,6,.003);
      for(let i=0;i<6;i++) {
        const x=i*.035-.094;
        R('brass',brass,p(x,.094,.012),p(x+.015,.15+i*.019),L*.004,4);
      }
    }
    if((fine||sword)&&!painted) {
      R('fish',amber,p(.354,.018,.028),p(.354,.018,.057),.023*L,7);
      R('glass',navy,p(.354,.018,.056),p(.354,.018,.061),.014*L,6);
      if(sword) {
        R('brass',brass,p(.281,.081,.033),p(.247,.005,.074),L*.0045,5);
        R('brass',brass,p(.247,.005,.074),p(.29,-.056,.055),L*.0045,5);
      }
    }
  }

  // Salt-dressed shell. A wood soffit covers the same weather box as the
  // room below, leaving the full market clear from front to rear counter.
  B('stone',0x8d8d82,0,-.092,0,32.58,.22,11.98);
  B('plaster',ivory,0,2.28,-5.75,32.6,4.64,.5);
  for(const s of sides){
    B('plaster',ivory,s*16.05,2.28,0,.5,4.64,11.5);
    B('plaster',ivory,s*9.25,2.28,5.75,14.1,4.64,.5);
    B('stone',stone,s*9.3,.402,5.98,14.18,.8,.186);
    B('stone',stone,s*16.24,.402,0,.22,.8,12);
    B('paint',deep,s*9.21,.878,6.115,14.018,.158,.21);
  }
  B('wood',teak,0,4.54,0,31.77,.1,11.18);
  B('plaster',chalk,0,4.15,5.75,4.4,.9,.5);
  B('paint',blue,0,6.065,0,32.6,3.03,12);
  B('stone',stone,0,4.58,0,32.78,.35,12.42);
  B('wood',deep,0,4.848,6.184,32.8,.186,.244);
  B('wood',shadow,0,7.53,6,32.76,.232,.48);

  // Two pitched roof wings and a raised, timber-framed drying loft.
  for(const s of sides){
    const x=10.24*s;
    for(const b of sides){
      B('tile',clay,x,8.685,b*3.195,12.52,.222,7.02,0,b*.377);
      if(!far)for(let i=1;i<(low?8:14);i++){
        const z=6.46*i/(low?8:14);
        B('tile',i%3===1?0xb76040:0xd17a54,x,10.074-.396*z,b*z,12.55,.103,.155,0,b*.377);
      }
    }
    if(!far)R('tile',0xc8683e,[x-6.18,9.996,0],[x+6.18,9.996,0],.195,8);
    T('plaster',ivory,[16.30*s,7.576,-6*s],[16.30*s,9.958,0],[16.30*s,7.576,6*s]);
    B('wood',deep,s*4.314,8.22,-.03,.22,2.98,12.68);
    B('tile',0xa75534,2.34*s,10.63,0,5.446,.216,13.755,0,0,-s*.533);
    B('paint',deep,2.34*s,10.63,6.843,5.506,.33,.196,0,0,-s*.533);
    if(!far){
      B('brass',brass,2.34*s,10.685,6.948,5.486,.06,.04,0,0,-s*.533);
      for(let i=1;i<(low?6:11);i++){
        const x=4.601*i/(low?6:11);
        B('tile',0xc6704c,s*x,12.105-.589*x,0,.128,.116,13.718,0,0,-s*.533);
      }
    }
    const z=s*6.39;
    T('paint',mist,[-4.42*s,9.376,z],[4.42*s,9.376,z],[0,11.989,z]);
  }
  B('paint',mist,0,7.02,0,8.694,4.908,12.774);
  if(!far){
    for(let i=-12;i<=12;i++){
      const x=i*.334,h=4.13-.598*Math.abs(x);
      B('wood',0x72a099,x,7.694+h/2,6.413,.039,h,.053);
    }
    B('wood',deep,0,9.394,6.453,8.83,.135,.175);
    for(const s of sides){
      B('wood',deep,s*4.227,7.076,6.476,.3,4.9,.275);
      B('brass',brass,s*4.227,7.636,6.61,.425,.127,.164);
      B('wood',deep,1.766*s,10.029,6.461,3.516,.131,.128,0,0,-s*.391);
    }
    R('tile',0xc57041,[0,12.057,-6.894],[0,12.057,6.922],.181,9);
  }
  // The marlin is the sign's carved silhouette, visible from the docks.
  board('FISH MARKET',0,6.37,6.575,8.01,1.77,deep,chalk);
  if(!far)catchModel(-.452,8.539,6.889,5.302,0,0,.098,true);
  else {
    T('brass',brass,[-2.51,8.42,6.51],[2.79,8.7,6.51],[-.5,9.15,6.51]);
    T('brass',brass,[-2.14,8.53,6.51],[-3.15,9.15,6.51],[-3.15,7.98,6.51]);
  }
  // Hinged shutters and fanlights are visible even on the compact version.
  function windowBay(x,y,up){
    const w=up?1.403:2.176,h=up?1.46:1.596, z=6.1;
    B('wood',up?ivory:deep,x,y,z,w+.232,h+.236,.182);
    const golden=up&&(x>13||x < -9&&x>-11);
    B('window',golden?0x99633c:up?0x446a71:0x22434a,x,y,z+.109,w,h,.076);
    if(!far){
      // The lintel shades the top of the recessed sash. A few shades
      // are left partway down in the rooms above the counter.
      const tint=golden?0xeab673:up?0x769194:0x4e727d;
      const left=x-w/2,right=x+w/2;
      const pane=(bottom,top,c,d)=>Q('window',c,[left,bottom,d],[right,bottom,d],[right,top,d],[left,top,d]);
      pane(y+.055,y+h*.474,tint,z+.152);
      if(up&&Math.abs(x)>10)pane(y+h*.277,y+h*.476,golden?0xcd995f:0x96a8a2,z+.158);
    }
    B('stone',stone,x,y-h*.5-.12,z+.031,w+.521,.176,.421);
    if(far)return;
    B('paint',chalk,x,y,z+.167,.063,h,.068);
    B('paint',chalk,x,y+.064,z+.167,w,.066,.068);
    if((fine||facadeHigh)&&!up)for(const s of sides) B('paint',chalk,x+s*.523,y,z+.164,.053,h,.069);
    if(up) {
      for(const s of sides) {
        const hinge=x+s*(w*.5+.391);
        B('paint',deep,hinge,y,z+.143,.598,h+.11,.116,-s*.294);
        if(fine)for(let i=-4;i<=4;i++)
          B('wood',i%2?0x42877d:0x438078,hinge+s*.025,y+.129*i,z+.226,.505,.091,.092,-s*.294,.312);
        if(facadeHigh)for(let i=-4;i<=4;i++){
          const x=hinge+s*.025,Y=y+.129*i,Z=z+.275;
          Q('wood',0x438078,[x-.24,Y-.03,Z],[x+.24,Y-.03,Z],[x+.24,Y+.03,Z],[x-.24,Y+.03,Z]);
        }
      }
    }else {
      for(const s of sides)B('paint',blue,x+s*(w*.5+.304),y,z+.124,.326,h+.127,.104);
    }
    if(fine||facadeHigh) {
      const spring=y+h*.50+.115;
      for(let i=0;i<10;i++){
        const a=i*pi*.1,b=a+pi*.1;
        const pt=t=>[x+Math.cos(t)*w*.505,spring+Math.sin(t)*(up?.46:.643),z+.105];
        T('window',navy,[x,spring,z+.105],pt(a),pt(b));
        if(facadeHigh){
          const edge=t=>[x+Math.cos(t)*(w*.505+.061),spring+Math.sin(t)*((up?.46:.643)+.061),z+.11];
          Q('paint',up?chalk:deep,pt(a),edge(a),edge(b),pt(b));
          if(i%2){const v=pt(a),u=[x,spring,z+.122],dx=.014*Math.sin(a),dy=.014*Math.cos(a);
            Q('brass',brass,[u[0]-dx,u[1]+dy,u[2]],[v[0]-dx,v[1]+dy,z+.122],[v[0]+dx,v[1]-dy,z+.122],[u[0]+dx,u[1]-dy,u[2]]);
          }
        }else{
          R('paint',up?chalk:deep,pt(a),pt(b),.053,5);
          if(i%2)R('brass',brass,[x,spring,z+.121],pt(a),.014,4);
        }
      }
    }
  }
  for(const s of sides){
    for(const x of [5.512,9.656,13.804])windowBay(s*x,2.195,false);
    for(const x of [6.597,10.273,13.951])windowBay(s*x,5.98,true);
    for(const x of [2.449,7.564,11.791,15.932]){
      B('paint',deep,s*x,2.184,6.158,.495,4.412,.286);
      if(!far)for(const y of [.528,3.812,4.201])
        B('stone',stone,x*s,y,6.218,.72,.185,.453);
    }
    if(!far){
      B('wood',oak,s*2.715,1.849,6.327,.487,3.28,.185);
      B('iron',iron,s*2.467,3.588,6.526,.096,.091,.685);
      lantern(s*2.467,3.015,6.803,3.595);
      for(let j=0;j<4;j++) B('iron',iron,s*2.695,.498+j*.864,6.437,.624,.09,.049);
    }
  }
  // Scalloped, alternating bolts over the side windows. No posts in the street.
  for(const s of sides)for(let i=0;i<12;i++){
    const x0=3.167+i*1.05, color=i%2?0x11797a:chalk;
    const at=(a,t)=>[s*(x0+a*1.05),4.374-.504*t-.12*Math.sin(t*pi),6.074+1.71*t];
    const panels=far?1:low?2:4;
    const sheet=(a,b,c,d,tint=1)=>{
      Q('cloth',color,a,b,c,d,tint);Q('cloth',color,d,c,b,a,tint*.73);
    };
    for(let j=0;j<panels;j++)sheet(at(0,j/panels),at(0,(j+1)/panels),at(1,(j+1)/panels),at(1,j/panels));
    const tabs=far?1:low?2:5;
    const hem=t=>[s*(x0+t*1.05),3.703-.22*Math.sin(pi*t),7.784];
    for(let k=0;k<tabs;k++)sheet(at(k/tabs,1),hem(k/tabs),hem((k+1)/tabs),at((k+1)/tabs,1));
  }
  if(!far)for(const s of sides){
    R('wood',teak,[s*3.14,3.835,7.721],[s*15.803,3.835,7.721],.059,6);
    for(let i=0;i<4;i++)R('iron',deep,[s*(3.2+4.16*i),3.24,6.204],[s*(3.2+4.16*i),3.848,7.731],.049,5);
  }
  B('paint',blue,0,4.128,6.236,5.385,.604,.421);
  B('brass',brass,0,3.83,6.433,5.572,.088,.122);
  if(far||facade) {
    B('wood',shadow,0,.497,-2.35,24.112,.929,1.465);
    B('paint',deep,0,.568,-1.613,24.212,.806,.115);
    B('marble',ivory,0,1.039,-2.35,24.381,.164,1.627);
    B('glass',0xbbd9cd,0,1.226,-2.35,24.21,.122,1.445);
    if(facade){
      for(let j=-4;j<=4;j++)catchModel(j*2.42,1.41,-2.35,.8,(j+4)%4,0,.08);
      B('paint',blue,0,1.054,-5.46,31.56,2.11,.106);
      B('wood',teak,0,2.131,-5.367,31.66,.115,.151);
      B('paint',navy,0,2.904,-5.36,4.344,2.051,.15);
      board('SELL FISH',0,2.877,-5.202,3.956,.944,deep,0xffd691);
      for(const s of sides){
        const x=s*5.109;
        lantern(s*2.38,3.217,-1.089,4.144);
        B('wood',deep,x,2.837,-5.291,4.374,1.995,.134);
        B('wood',oak,x,3.798,-5.084,4.445,.179,.237);
        B('wood',teak,x,1.885,-5.062,4.402,.172,.47);
        for(let j=-1;j<=1;j++)catchModel(x+j*.84,2.777,-4.91,.93,0,0,-pi*.5);
        for(const d of sides)for(let i=-5;i<=5;i++){
          const shift=.58*i,L=Math.max(-2.052,shift-.79),R=Math.min(2.052,shift+.79);
          if(L>=R)continue;
          const y=v=>2.861+d*(v-shift);
          Q('rope',0xc1a175,[x+L,y(L)-.012,-5.126],[x+R,y(R)-.012,-5.126],[x+R,y(R)+.012,-5.126],[x+L,y(L)+.012,-5.126]);
        }
      }
    }
    return;
  }

  // Flush salt-washed pavers, a brass drainage channel and a small inlaid
  // compass at the trading spot. Leave the whole aisle unencumbered.
  if(fine)for(let i=0;i<12;i++)for(let j=0;j<24;j++){
    const x=(j-11.5)*1.311,z=(i-5.5)*.919;
    const c=[0xb0ab91,0xc8c3a8,0xc2bca3,0xb5b6a2,0xb8b69f][(i*7+j+Math.floor(j*.39))%5];
    const p=[x-.649,.032,z-.452], q=[x-.649,.032,z+.452];
    Q('marble',c,p,q,[x+.649,.032,z+.452],[x+.649,.032,z-.452]);
  }
  for(const s of sides) {
    B('tile',deep,s*2.402,.026,1.922,.184,.02,7.072);
    B('brass',brass,s*2.258,.028,1.922,.055,.02,7.072);
  }
  R('tile',deep,[0,.029,.5],[0,.039,.5],1.232,32);
  R('tile',ivory,[0,.037,.5],[0,.041,.5],1.106,32);
  for(let j=0;j<8;j++){
    const a=j*pi/4,l=j%2?.68:1.027;
    const tip=[Math.sin(a)*l,.046,.5+Math.cos(a)*l];
    const at=b=>[.233*Math.sin(b),.046,.5+.233*Math.cos(b)];
    const hub=[0,.046,.5];
    T('tile',blue,hub,tip,at(a+.39));
    T('brass',brass,hub,at(a-.39),tip);
  }
  B('wood',shadow,0,4.36,0,31.76,.29,.24);
  for(const z of [-4.792,-1.079,2.292,5.14])B('wood',teak,0,4.392,z,31.73,.194,.23);
  if(fine)for(let i=-18;i<=18;i++)B('wood',0x6e4129,i*.84,4.443,0,.096,.15,10.972);
  for(const s of sides){
    B('paint',blue,s*15.789,.842,0,.106,1.635,11.034);
    B('wood',teak,s*15.77,1.724,0,.153,.125,11.091);
    for(const x of [2.38,7.59,12.77,15.668]){
      B('wood',shadow,s*x,4.224,0,.25,.371,11.072);
      for(const end of sides) {
        B('wood',teak,s*x,2.089,end*5.414,.268,4.16,.258);
        B('wood',oak,s*x,3.56,end*4.867,.154,.156,1.57,0,end*pi/4);
        if(fine)for(const y of [1.47,2.791,3.535])B('iron',iron,s*x,y,end*5.42,.317,.082,.292);
      }
    }
    if(fine)for(const x of [4.66,9.65,14.145]){
      B('wood',deep,s*x,2.604,5.466,2.206,1.718,.105);
      B('glass',0x7cabaa,s*x,2.604,5.395,1.98,1.517,.056);
      B('wood',ivory,s*x,2.604,5.353,2.035,.065,.05);
      for(const d of [-.54,0,.54])B('wood',ivory,s*x+d,2.604,5.349,.061,1.543,.066);
    }
    for(const x of [2.38,7.59,12.77]){
      if(fine||x<10)lantern(x*s,3.217,-1.089,4.144);
    }
  }
  // Rear wall, two net panels and timber racks. Each net is laced on
  // both diagonals, clipped below the spars, with brass float weights.
  B('paint',blue,0,1.054,-5.46,31.56,2.11,.106);
  B('wood',teak,0,2.131,-5.367,31.66,.115,.151);
  B('paint',navy,0,2.904,-5.36,4.344,2.051,.15);
  board('SELL FISH',0,2.877,-5.202,3.956,.944,deep,0xffd691);
  for(const s of sides){
    const x=s*5.109;
    B('wood',deep,x,2.837,-5.291,4.374,1.995,.134);
    B('wood',oak,x,3.798,-5.084,4.445,.179,.237);
    B('wood',teak,x,1.885,-5.062,4.402,.172,.47);
    if(fine){
      for(const d of sides)for(let i=-8;i<=8;i++){
        const shift=.366*i, left=Math.max(-2.052,shift-.79),right=Math.min(2.052,shift+.79);
        if(right<=left)continue;
        const e=k=>[x+k,2.861+d*(k-shift),-5.126+.11*k*k/4.3];
        R('rope',0xc1a175,e(left),e(right),.014,3);
      }
      for(let j=-3;j<=3;j++)R('brass',brass,[x+j*.646,3.602,-5.076],[x+j*.646,3.736,-5.076],.053,5);
    }
    // Each catch is hooked by the tail against the netting.
    for(let j=-2;j<=2;j++){
      if(low&&j%2)continue;
      const X=x+j*.763,L=.862+rand(j*s)*.433,Y=2.777+rand(j+s)*.161;
      R('rope',0xe1c78f,[X,3.83,-4.91],[X,Y+.258*L,-4.91],.019,4);
      catchModel(X,Y,-4.91,L,j%2?3:0,0,-pi*.5);
    }
    const xx=10.187*s;
    B('wood',shadow,xx,2.551,-5.371,4.486,2.395,.164);
    board(s<0?'DAILY LANDING':'SALT & SMOKE',xx,3.483,-5.096,3.88,.48,navy,ivory);
    B('wood',oak,xx,3.095,-4.972,4.386,.152,.251);
    for(let j=-2;j<=2;j++){
      const X=xx+j*.7;
      if(low&&j%2)continue;
      R('rope',0xdfc895,[X,3.132,-4.956],[X,2.669,-4.956],.023,4);
      catchModel(X,2.237,-4.932,.965,j%2?2:1,0,-pi*.5);
    }
  }

  // A deep ice trough with broad stone rim and brass drain fittings.
  B('wood',shadow,0,.497,-2.35,24.112,.929,1.465);
  B('paint',deep,0,.568,-1.613,24.212,.806,.115);
  for(const y of [.151,.917])B('wood',teak,0,y,-1.602,24.229,.148,.141);
  for(let i=-10;i<=10;i++){
    const x=i*1.195;
    B('wood',oak,x,.528,-1.528,.054,.756,.052);
    if(fine){
      B('brass',brass,x,.827,-1.492,.091,.101,.049);
      if(i<10)B('paint',blue,x+.597,.523,-1.541,1.047,.544,.073);
    }
  }
  B('marble',ivory,0,1.039,-2.35,24.381,.164,1.627);
  B('brass',brass,0,.977,-1.529,24.317,.062,.054);
  for(const s of sides)for(const x0 of [4.41,9.54]){
    const x=s*x0;
    B('iron',0x637577,x,1.178,-2.35,5.069,.113,1.443,0,.181);
    B('glass',0xcfebea,x,1.238,-2.35,4.953,.095,1.335,0,.181);
    for(const side of sides) {
      B('wood',teak,x+side*2.491,1.223,-2.35,.097,.211,1.414,0,.181);
      B('iron',0x5a6e67,x,1.252-side*.129,-2.35+side*.697,4.954,.224,.072);
    }
    for(let i=0;i<(low?8:33);i++){
      const n=(s+2)*i+x,a=x+4.752*(rand(n)-.5),z=(rand(n+3.05)-.5)*1.199;
      const r=.054+rand(n*3)*.061;
      B('glass',i%3===0?0xedffff:0xb9dbde,a,1.273-.181*z,z-2.35,r*1.51,r,r*1.23,n,.51,n*.2);
    }
    for(let i=0;i<(low?4:8);i++){
      const X=x+(i%4-1.5)*1.199,z=i<4?.269:-.279,L=.908+rand(i+x)*.287;
      catchModel(X,1.289-.181*z+.105*L,z-2.35,L,(i+(s>0?2:0)+(x0<5?0:1))%4,.31+(.5-rand(i+x))*.302,0,false,true);
    }
  }
  // A suspended balance above the counter shelf. Its arm and two pans
  // sit entirely to the right of the fishmonger's face.
  const x=2.86,z=-2.36;
  B('wood',teak,x,4.246,z,.142,.233,3.671);
  R('brass',brass,[x,4.239,z],[x,2.694,z],.023,6);
  B('brass',brass,x,2.623,z,1.253,.061,.08);
  R('brass',brass,[x,2.631,z-.087],[x,2.631,z+.082],.145,10);
  for(const s of sides){
    const cx=x+.51*s;
    for(let i=0;i<3;i++)R('rope',0xd0a135,[cx,2.643,z],[cx+.26*Math.cos(i*2*pi/3),2.024,z+.26*Math.sin(i*2*pi/3)],.013,3);
    R('brass',brass,[cx,1.935,z],[cx,2.041,z],.122,10,.271);
  }
  if(fine)catchModel(x-.51,2.117,z,.539,1,.043);

  // Coopered barrels, woven creels and ice crates in the side bays.
  function barrel(x,z,h,n){
    const r=h*.42,k=low?7:11;
    const band=(a,b,rad,end,kind,c)=>R(kind,c,[x,.032+a*h,z],[x,.032+b*h,z],r*rad,k,r*end);
    band(0,.48,.866,1,'wood',teak);band(.48,1,1,.865,'wood',n%2?oak:0x91593a);
    for(const y of (low?[.117,.882]:[.092,.397,.625,.899])){
      const rad=1.023-.266*Math.abs(.49-y);
      band(y,y+.058,rad,rad,'iron',iron);
    }
    band(.99,1.006,.857,.851,'wood',oak);
    if(fine)for(let j=0;j<k;j++){
      const a=j*2*pi/k;
      const at=(p,d)=>[x+r*d*Math.cos(a),h*p+.032,z+r*d*Math.sin(a)];
      R('wood',shadow,at(.035,.864),at(.473,.977),.012,3);
      R('wood',shadow,at(.473,.977),at(.977,.864),.012,3);
    }
  }
  function basket(x,y,z,i){
    if(!fine){
      R('rope',0xb17c3f,[x,y,z],[x,y+.377,z],.239,8,.395);
      R('rope',0x693b29,[x,y+.371,z],[x,y+.379,z],.386,8);
      return;
    }
    // Reed skeps. Alternate the lay around the stakes and finish with
    // an oval top wale. Both tiers share the same shaded hollow.
    const n=12,rows=5;
    const p=(j,k,w=0)=>{
      const a=j*2*pi/n,b=(.232+.149*k+w)*(1+.025*Math.sin(3*a+i));
      return [x+b*Math.cos(a)*1.072,y+.376*k,z+b*Math.sin(a)*.94];
    };
    for(let j=0;j<n;j++){
      for(let t=0;t<rows;t++){
        const u=t/rows,v=(t+1)/rows,f=((j+t)%2)*.006;
        Q('rope',t===0?0x825333:f?0xb6864b:0xc69654,p(j,u,f),p(j,v,.006-f),p(j+1,v,f),p(j+1,u,.006-f));
      }
      Q('rope',0x80471f,p(j,.94,.022),p(j,1.05,.026),p(j+1,1.05,.026),p(j+1,.94,.022));
      Q('rope',0xe0b170,p(j,1.05,.026),p(j,1.05,-.022),p(j+1,1.05,-.022),p(j+1,1.05,.026));
      T('fish',j%2?0xa2c9cb:0x91b5c1,p(j,1.05,-.022),[x,y+.366,z],p(j+1,1.05,-.022));
      if(fine){
        const at=j=>[p(j,0,.035)[0],y+.001,p(j,0,.035)[2]];
        T('wood',0x56341e,at(j),[x,y+.001,z],at(j+1));
        if((i+j)%2===0){
          const m=p(j,.99,-.122);
          T('fish',0xd9eced,p(j,1.044,-.034),[m[0],y+.416,m[2]],p(j+1,1.044,-.036));
        }
      }
      if(fine){
        Q('rope',0x81502c,p(j,.018,.012),p(j,.94,.012),p(j+.083,.94,.012),p(j+.083,.018,.012));
        for(let m=1;m<5;m++){
          const k=m/5,w=j%2?.015:.01;
          Q('rope',m%2?0x90552a:0xe2af65,p(j,k,w),p(j,k+.039,w),p(j+1,k+.039,.025-w),p(j+1,k,.025-w));
        }
      }
    }

    catchModel(x,y+.433,z,.668,i%4,i*.47);
  }
  for(const s of sides) {
    const X=s*14.94;
    for(let i=0;i<5;i++)barrel(X,-3.604+i*1.306,1.03+rand(s+i)*.254,i);
    B('wood',teak,s*9.4,.514,4.882,11.34,.965,1.111);
    B('wood',oak,s*9.4,1.041,4.882,11.391,.114,1.21);
    for(let i=0;i<9;i++){
      const a=s*(4.701+i*1.18);
      B('wood',shadow,a,.536,4.289,.063,.989,.123);
      if(low&&i%2)continue;
      if(i%3===0) {
        B('wood',teak,a,1.345,4.832,1.119,.496,.861);
        B('glass',0xc9ebe9,a,1.591,4.832,.998,.066,.74);
        if(fine)for(const j of [-1,1])catchModel(a,1.712,4.832+.149*j,.714,i%4,-.104);
      } else basket(a,1.098,4.893,i);
    }
  }
}
