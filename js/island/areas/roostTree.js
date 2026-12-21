// A ceiba with a tall unbranched shaft. Every detail tier grows from the
// same fork coordinates, including the smaller, off-centre upper crown.
const {sin,cos,PI,abs,pow,hypot}=Math, tau=2*PI;
const pair=[-1,1];
const add=(p,v)=>[p[0]+v[0],p[1]+v[1],p[2]+v[2]];
const sub=(p,v)=>[p[0]-v[0],p[1]-v[1],p[2]-v[2]];
const mul=(p,t)=>[p[0]*t,p[1]*t,p[2]*t];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const normal=v=>mul(v,1/(hypot(...v)||1));
const lerp=(p,v,t)=>add(p,mul(sub(v,p),t));
const polar=(a,d,h)=>[d*cos(a),h,d*sin(a)];
const sat=v=>Math.min(1,Math.max(0,v));
// Address each growing tip independently so thinning an inner branch cannot
// move a single bough or disturb the asymmetry of the tree at a distance.
function rand(i){
  let h=Math.imul(i+157,0x7feb352d);
  h=Math.imul(h^(h>>>14),0x846ca68b);
  return ((h^(h>>>16))>>>0)/4294967296;
}
const bark=[0x72573d,0x877257,0x745536,0x79644c,0x83654b,0x635740,0x86694c,0x715943];
const shade=[0x285136,0x315d40,0x335940,0x25493a,0x436037];
const middle=[0x527239,0x416639,0x3a6b3e,0x4a753c,0x5f7e40];
const light=[0x689342,0x94ad51,0x729941,0x689147,0x83a548];
const pick=(arr,key)=>arr[Math.floor(rand(key)*arr.length)];
export function roostTree(P,{low=false,far=false}={}){
  const high=!low&&!far, q=P.quad,t=P.tri;
  const faces=far?16:low?28:52;
  const levels=far?[-5.05,.05,12,22.92,24.8]:
    low?[-5.05,.01,1.63,4.73,7.15,10.04,13.68,17.21,20.31,22.92,24.8]:
    [-5.05,-.09,.48,1.49,2.83,4.33,5.85,7.6,9.16,11.05,12.5,13.97,15.8,17.34,19.16,21.06,22.92,23.97,24.8];
  // Fine longitudinal ridges are integral to the trunk. Deep shadow grooves
  // and warmer outer flutes meander together between rings of the mesh.
  function shaft(i,j){
    const a=tau*(i%faces)/faces;
    const h=levels[j]+(j>2&&j<levels.length-3?.32*sin(a*5+j*3.73):0);
    const u=a+.025*sin(h*.57+a*3)+.028*sin(h*.27+a*4);
    const r=1.912+.017*cos(7*a-.31*h)+.012*sin(11*a+h*.43)+.011*cos(a*19+h*.76);
    return polar(u,r-Math.max(0,h-22.92)*.157,h);
  }
  for(let i=0;i<faces;i++){
    const key=i*61+31;
    for(let j=1;j<levels.length;j++){
      const a=shaft(i,j-1),b=shaft(i,j),c=shaft(i+1,j),d=shaft(i+1,j-1);
      const lichen=sin(i*1.831+.35*j)+cos(i*.421-.83*j);
      const w=.68+.32*sat(levels[j]/4)+.07*rand(i*20+j);
      const value=w*(.83+.21*rand(key+2)+.07*sin(j*.87+i));
      const color=lichen>1.67?0x616347:pick(bark,key);
      q('wood',color,a,b,c,d,value);
      if(j===levels.length-1)t('wood',color,b,[0,b[1],0],c);
      if(high&&j>=3&&j<levels.length-2&&rand(key+j*7)>.52){
        // Broken slivers of old bark lift away into the light, with one
        // edge in contact and a narrow, irregular dark fissure beneath it.
        const off=polar(tau*(i+.5)/faces,.016,0);
        const A=lerp(a,d,.20),B=lerp(b,c,.23),C=lerp(a,d,.62),D=lerp(b,c,.49);
        const p=lerp(A,B,.12),e=lerp(C,D,.81),f=add(lerp(A,B,.46),off);
        t('wood',0x4c3a29,p,f,e,.84);
        t('wood',0x986f49,e,f,lerp(B,D,.72),value);
      }
    }
  }
  // Spreading root ridges are almost entirely in the soil to leave the
  // stair toe clear. The canopy never projects into the roof below 22.9 m.
  if(!far)for(let i=0;i<9;i++){
    const a=tau*i/9+.21*rand(i*47),k=2.97+rand(i*17)*1.55;
    const x=polar(a,1.856,.09),y=polar(a+.08,k*.79,.031),z=polar(a+.056,k,-.37);
    for(const s of pair){
      const b=polar(a+s*.19,1.801,-.37),c=polar(a+.075+s*.068,k*.786,-.22);
      q('wood',bark[i%8],x,y,c,b,.73);t('wood',bark[i%8],c,y,z,.7);
    }
  }
  // Scandent philodendrons follow the cylinder. All their tips, stems and
  // folds stay inside the 1.99 m clearance surface of the spiral stair.
  if(!far)for(let k=0;k<(high?4:2);k++){
    const a=.47+k*2.383,steps=high?27:16;
    const at=(u,d,r)=>polar(a+sin(u*8+k)*.30+.34*u+.077*cos(17*u+2*k)+d,r,u*23.9-.41);
    for(let i=0;i<steps;i++){
      const u=i/steps,v=(i+1)/steps,key=k*291+i*13;
      for(const s of pair)q('wood',s>0?0x566135:0x424125,
        at(u,0,1.977),at(v,0,1.977),at(v,s*.024,1.902),at(u,s*.024,1.902));
      if(!high&&i%2)continue;
      for(const s of pair){
        const w=.26+.51*rand(key+s),A=at(v,0,1.973),axis=a+sin(v*8+k)*.30+.34*v+.077*cos(17*v+2*k);
        const leaf=(f,h,d,r)=>polar(axis+s*f*w*.57+d,r,A[1]+h*w);
        const b=leaf(.28,.083,0,1.984),c=leaf(.48,-.166,0,1.983),d=leaf(.63,-.58,0,1.973);
        const h=leaf(.25,-.202,-s*.038,1.97),e=leaf(.46,.18,s*.04,1.957);
        t('leaf',0x597727,A,b,h);t('leaf',0x42622a,b,c,h);
        t('leaf',0x73963d,h,c,d);t('leaf',0x739642,A,e,b);
        t('leaf',0x557f2a,b,e,c);t('leaf',0x587535,e,d,c);
      }
    }
  }
  // A swept ring turns with each elbow, preserving the grain and avoiding
  // the cap seams produced by stacking separate cylinders along a limb.
  function limb(path,radii,n,key){
    let up=[1,0,0],past=null;
    for(let j=0;j<path.length;j++){
      const p=path[j],prev=path[Math.max(0,j-1)],next=path[Math.min(j+1,path.length-1)];
      const axis=normal(sub(next,prev));
      if(!j&&abs(axis[0])>.83)up=[0,0,1];
      const side=normal(cross(axis,up));up=normal(cross(side,axis));
      const ring=[];
      for(let i=0;i<n;i++){
        const a=tau*i/n;
        const d=add(mul(up,cos(a)),mul(side,sin(a)));
        const radius=radii[j]*(.946+.102*rand(i+key)+.048*sin(3*a+j*.48));
        ring.push(add(p,mul(d,radius)));
      }
      if(past)for(let i=0;i<n;i++){
        const v=(i+1)%n;
        q('wood',pick(bark,key+i),past[i],past[v],ring[v],ring[i],.82+.19*rand(i+key));
      }
      past=ring;
    }
    for(let j=2;j<n;j++)t('wood',bark[key%8],past[0],past[j-1],past[j]);
  }
  // Folded terminal sprays with deep alternating margins. Large dark areas
  // underneath carry the mass of the crown, while the sunlit outer tips
  // have a finely broken outline. No billboard or alpha texture required.
  function tuft(origin,turn,span,key){
    const count=far?5:low?6:7;

    for(let i=0;i<count;i++){
      const rows=far?2+i%2:low?6:8;
      const id=key*491+i*49,az=turn+i*2.39996+.39*(rand(id)-.5);
      const long=span*(.72+.34*rand(id+1))*(far?1.12:low?1.045:1);
      const width=long*(.302+.147*rand(id+2))*(far?1.4:low?1.16:1);
      const rise=[.17,.48,-.29,.08,.56,-.37,.32][i]+.33*(rand(id+3)-.5);
      const bank=(rand(id+4)-.5)*1.75;
      const tint=rand(id+5)*.27;
      const arc=(u,v,h)=>{
        const y=long*(u*rise+.69*u*(1-u))+.24*v*bank*width+h;
        return add(origin,add(polar(az,long*u,y),polar(az+PI/2,v*width+.214*sin(4*u),0)));
      };
      const ridge=u=>arc(u,0,0);
      let prev=ridge(0);
      for(let j=0;j<rows;j++){
        const u=j/rows,v=(j+1)/rows;
        const tip=ridge(v);
        const atLight=.40*sat((origin[1]-25)/7)+.35*rise+tint+.22*v;
        const range=atLight<.31?shade:atLight<.70?middle:light;
        for(const s of pair){
          const leafKey=id+s*113+j*7;
          const wide=x=>pow(Math.max(0,sin(PI*(.095+x*.905))),.61);
          const wing=(w,k)=>arc(w,s*wide(w)*(.56+.47*rand(k)),long*(-.07-.075*rand(k+2)));
          const a=wing(u,leafKey),b=wing(v,leafKey+7);
          const c=pick(range,id+s*211+Math.floor(j/3));
          const bright=.76+.24*rand(leafKey)+.10*v;
          if(j===rows-1)t('leaf',c,prev,a,tip,bright);
          else if(s>0)q('leaf',c,prev,a,b,tip,bright);
          else q('leaf',c,prev,tip,b,a,bright);
          if(high&&j>3&&j<rows-1&&rand(leafKey+39)>.5){
            const e=lerp(a,b,.56);
            const petal=add(e,polar(az+s*.75,.39+.24*rand(leafKey+19),.51*rand(leafKey+20)-.28));
            const fold=add(lerp(e,petal,.49),[0,.112,0]);
            const edge=add(lerp(e,petal,.43),polar(az+s*1.5,.133,.013));
            t('leaf',pick(range,leafKey+11),e,edge,fold,bright);
            t('leaf',pick(range,leafKey+11),edge,petal,fold,bright);
            t('leaf',pick(range,leafKey+12),b,fold,petal,bright);
            t('leaf',pick(range,leafKey+12),b,e,fold,bright);
          }
        }
        prev=tip;
      }
    }
  }
  // Fleshy bromeliad rosettes nest in crotches over the eaves. Blades bend
  // outward from the socket, with smaller vermilion bracts at the centre.
  function airPlant(center,key){
    const count=high?13:7;
    for(let i=0;i<count;i++){
      const a=key+2.39996*i,reach=.38+.68*rand(key+i),h=.285+rand(key+53+i)*.65;
      const e=add(center,polar(a,reach,h*.36)),b=add(center,polar(a,reach*.59,h));
      const D=add(b,polar(a+PI/2,.106,-.061)),F=add(b,polar(a-PI/2,.11,-.061));
      q('leaf',pick(middle,key+i),D,e,b,center);
      q('leaf',pick(light,key+i),F,center,b,e);
      if(i<4){
        const tip=add(center,polar(a,.195,.93+rand(key+i)*.31));
        t('leaf',i%2?0xca461f:0xf19426,center,tip,add(center,polar(a+.82,.193,.64)));
      }
    }
  }
  // Eight long boughs make a flat lower tier, then five steep forks rise
  // through the gaps. The crown is visibly different from each approach.
  const leader=[[0,23.61,0],[.19,25.24,-.18],[-.16,27.42,.23],[.31,29.65,.62],[-.28,31.18,.53],[.29,32.85,.035]];
  limb(leader,[1.77,1.47,1.02,.61,.341,.12],far?5:low?8:12,23);
  for(let i=0;i<13;i++){
    const upper=i>=8,key=100+i*127;
    const a=upper?.69+(i-8)*tau/5+.23*rand(key):.103+i*tau/8+.19*rand(key);
    const dist=upper?5.85+rand(key+1)*1.93:10.42+rand(key+1)*1.84;
    const y0=upper?26.39+rand(key+2)*1.59:23.92+rand(key+2)*.86;
    const y1=upper?30.41+rand(key+3)*1.7:26.37+rand(key+3)*1.78;
    const side=i%2?1:-1;
    const at=(u,d,y)=>add(polar(a,dist*u,y),polar(a+PI/2,d,0));
    const origin=at(.048,0,y0),heel=at(.22,-side*.22,y0+(y1-y0)*.26);
    const joint=at(.48,side*.49,y0+(y1-y0)*.54);
    const bend=at(.763,side*.63,y0+(y1-y0)*.585);
    const tip=at(1,-side*.27,y1);
    const size=(upper?.55:.77)*(.87+.21*rand(key+5));
    if(far)limb([origin,joint,tip],[size,.64*size,.154],4,key);
    else limb([origin,heel,joint,bend,tip],[size,.85*size,.674*size,.38*size,.116],low?5:8,key);
    tuft(tip,a,upper?2.68:3.36,key+14);
    const buds=upper?[
      [joint,at(.75,side*2.49,y1+.406),a+side*.84,2.88],
      [bend,at(.83,-side*2.22,y1-.49),a-side*.64,2.64]
    ]:[
      [joint,at(.653,-side*2.27,y1+.975),a-side*.81,2.9],
      [bend,at(.888,side*2.87,y1+.29),a+side*.97,3.01],
      [joint,at(.577,side*1.13,y1+2.31),a+side*.32,2.95]
    ];
    for(const [j,[base,bud,dir,span]] of buds.entries()){
      const v=key+31+j*17;
      if(!far){
        const p=add(lerp(base,bud,.43),polar(dir+PI/2,.37,.073));
        const f=add(lerp(base,bud,.76),polar(dir+.37,.28,.391));
        if(low)limb([base,p,bud],[size*.498,.153,.052],4,v);
        else limb([base,p,f,bud],[size*.498,size*.31,.128,.056],5,v);
      }else limb([base,bud],[size*.433,.11],3,v);
      tuft(bud,dir,span,v);
    }
    if(far)continue;
    if(!upper||high)airPlant(add(joint,[0,.28,0]),key);
    if(upper)continue;
    // Catenary lianas between the lower branch forks stay above the roof.
    const end=buds[1][1],segments=low?6:11;
    for(let j=0;j<(low?1:2);j++){
      const point=u=>add(lerp(bend,end,u),polar(a+PI/2,
        .22*sin(PI*2*u+j)*sin(PI*u),-(1.51+j*.58)*4*u*(1-u)));
      for(let k=0;k<segments;k++){
        const p=point(k/segments),f=point((k+1)/segments);
        const off=polar(a,.064,0);
        q('wood',0x53542a,p,add(p,off),add(f,off),f);
        if(high&&(k+j)%2===0)for(const s of pair){
          const leaf=add(p,polar(a+s*1.07,.32,-.18)),edge=add(p,polar(a+s*1.68,.22,-.026));
          t('leaf',pick(middle,key+k+s),p,edge,leaf);
        }
      }
    }
  }
  tuft(leader[5],-.29,2.86,51);
  for(let k=0;k<3;k++){
    const a=tau*k/3-.144,v=polar(a,2.82,32+.84*rand(k*19));
    const f=leader[3],d=add(lerp(f,v,.49),polar(a+.95,.6,.36));
    limb([f,d,v],[.45,.298,.085],far?3:low?4:6,201+k);
    tuft(v,a,2.82,31+k);
  }
}
