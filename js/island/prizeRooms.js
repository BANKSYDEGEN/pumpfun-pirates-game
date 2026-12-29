// Salvage office (L0) and bounty registry (L1). Shapes stay in shop
// coordinates. The caller applies the same street grade to all components.
const sides=[-1,1], pi=Math.PI, {sin,cos}=Math;
const clerkDesk=[0,-2.03,5.56,1.17], noticeDesk=[0,-2.855,5.42,1.00];
const plinth=[0,-3.22,1.92,1.03];
export const wantedSockets=[-1.50,0,1.50].map(x=>({x,y:2.095,z:-3.32,w:1.12,h:1.456}));

// The central aisle runs straight from the street through each trigger.
// The rear recess contains the vault, clerk platform, shelving and joinery.
export function prizeProps(s){
  const trader=s.id==='rent_1', half=s.w*.5-.5;
  return [
    trader?clerkDesk:noticeDesk,
    ...(trader?[plinth,[0,-3.962,8.94,.43]]:[[0,-3.525,8.56,.49]]),
    ...sides.flatMap(k=>[
      [k*(half-.62),-2.996,1.20,trader?2.26:1.55],
      [k*(half-.659),.876,1.285,4.11]
    ])
  ];
}

export function prizeRooms(P,s,{low=false,far=false}={}){
  const trader=s.id==='rent_1', fine=!low&&!far, hw=s.w*.5-.5, hd=s.d*.5-.5;
  const box=P.box, q=P.quad, tri=P.tri, rod=P.rod;
  const ebony=0x281d18, walnut=0x603420, oak=0x97562f, maple=0xba7948,
    gold=0xc99843, gilt=0xffde86, darkGold=0x89572c, silver=0xbfc6be,
    red=0x84232c, blue=0x17383a, leaf=0x20554b, paper=0xffecbb, hide=0xb67a51,
    umber=0x572a27, steel=0x485458, iron=0x252b2c, wax=0xb33123;
  const trim=trader?gold:0xc89758, velvet=trader?leaf:red, dark=trader?blue:0x4d1c21;
  const timber=(c,...args)=>box('wood',c,...args);
  const rim=(c,...args)=>box('brass',c,...args);
  const plate=(kind,c,x,y,z,w,h,angle=0)=>{
    const a=cos(angle), b=sin(angle), v=(dx,dy)=>[x+(a*dx-b*dy)*w*.5,y+(a*dy+b*dx)*h*.5,z];
    q(kind,c,v(-1,-1),v(1,-1),v(1,1),v(-1,1));
  };
  const upright=(kind,c,x,y,z,r,h,r1=r,n=fine?10:6)=>rod(kind,c,[x,y,z],[x,y+h,z],r,n,r1);
  const disk=(kind,c,x,y,z,r,h,n=fine?20:10)=>rod(kind,c,[x,y,z],[x,y,z+h],r,n);
  function arc(kind,c,x,y,z,r,t,n=24,sweep=2*pi,phase=0) {
    const at=(a,d)=>[x+d*cos(a),y+d*sin(a),z];
    for(let i=0;i<n;i++){
      const a=phase+i*sweep/n,b=a+sweep/n;
      q(kind,c,at(a,r-t),at(a,r),at(b,r),at(b,r-t));
    }
  }
  function spark(x,y,z,r,c,b=c,n=4,aspect=1){
    for(let i=0;i<n;i++){
      const a=2*pi*i/n;
      const at=(v,t)=>[x+t*r*cos(v),y+t*r*sin(v)*aspect,z];
      tri('brass',c,[x,y,z],at(a-pi/n,.35),at(a,1));
      tri('brass',b,[x,y,z],at(a,1),at(a+pi/n,.35));
    }
  }

  // Two recessed heraldic panels. The emblem faces the street on both lots.
  for(const k of sides){
    const x=k*(hw*.5+s.door*.25+.13),z=s.d*.5;
    timber(ebony,x,1.842,z+.04,1.66,2.13,.075);
    box('paint',dark,x,1.84,z+.084,1.52,1.983,.044);
    for(const side of sides){
      rim(trim,x+.792*side,1.842,z+.104,.042,2.113,.023);
      timber(oak,x,1.842+1.055*side,z+.079,1.82,.125,.153);
    }
    if(far)continue;
    if(trader){
      // Brass sunburst and cut gemstone over a panel of green lacquer.
      const gem=(xx,yy)=>[x+xx,1.835+yy,z+.149];
      for(let i=0;i<(fine?24:12);i++){
        const a=2*pi*i/(fine?24:12);
        const star=(r,a)=>[x+r*cos(a),1.835+r*sin(a),z+.115];
        tri('brass',i%2?gold:gilt,star(.397,a-.057),star(i%2?.599:.707,a),star(.397,a+.057));
      }
      arc('brass',trim,x,1.835,z+.121,.43,.04,30);
      tri('glass',0x73ebe0,gem(-.36,.086),gem(-.19,.267),gem(0,.08));
      tri('glass',0x91f5d3,gem(0,.08),gem(.19,.267),gem(.36,.086));
      tri('glass',0x47d9c5,gem(.19,.267),gem(0,.08),gem(-.19,.267));
      tri('glass',0x1c9eac,gem(-.36,.086),gem(0,-.332),gem(0,.08));
      tri('glass',0x0f7886,gem(.36,.086),gem(0,.08),gem(0,-.332));
    }else{
      for(const side of sides){
        rim(trim,x+.675*side,1.847,z+.118,.033,1.80,.012);
        plate('cloth',red,x,1.831+side*.518,z+.126,1.31,.38);
        spark(x,1.829+side*.68,z+.139,.138,gilt,gold,5);
      }
      P.crest(x,1.83,z+.141,.99,paper,red);
    }
    if(fine)for(const a of sides)for(const b of sides)
      disk('brass',gilt,x+a*.69,1.842+b*.93,z+.114,.048,.014,7);
  }

  const [cx,cz,cw,cd]=trader?clerkDesk:noticeDesk,front=cz+cd*.5;
  timber(walnut,cx,.517,cz,cw-.158,.999,cd-.113);
  if(far)return;

  function lantern(x,y,z,r){
    const h=r*2.11;
    upright('iron',iron,x,y-h*.5-r*.3,z,r*1.12,r*.32,r*1.27,6);
    upright('light',0xffbf63,x,y-h*.5,z,r*.945,h,r*1.065,6);
    upright('brass',trim,x,y+h*.5,z,r*1.32,r*.72,r*.33,6);
    upright('brass',trim,x,y-r*1.84,z,r*.32,r*.49,r*.75,6);
    if(fine)for(let i=0;i<6;i++){
      const a=i*pi/3;
      rod('iron',iron,[x+r*sin(a),y-.5*h,z+r*cos(a)],[x+1.103*r*sin(a),y+.5*h,z+1.103*r*cos(a)],.018,4);
    }
    P.lamp(x,y,z,r*6);
  }

  // Rafters throw warm shade along the wall, leaving the boards unobscured.
  for(const z of [-2.36,.18,2.75]){
    timber(walnut,0,4.57,z,2*hw+.01,.252,.235);
    rim(trim,0,4.441,z,hw*2,.034,.126);
    for(const k of sides){
      timber(ebony,k*(hw-.136),2.296,z,.241,4.32,.26);
      timber(oak,k*(hw-.423),4.09,z,.171,1.05,.237,0,0,-k*.812);
      if(fine){
        for(const y of [.344,3.684,4.288])
          rim(trim,k*(hw-.154),y,z,.268,.071,.28);
        rim(gold,k*(hw-.28),2.104,z,.032,3.28,.036);
      }
    }
  }
  for(const k of sides){
    const x=k*(hw-.1);
    timber(walnut,x,1.509,.15,.155,2.97,hd*2-.39);
    for(const y of [.216,1.168,2.933]){
      timber(oak,x,y,.15,.263,.09,hd*2-.39);
      rim(trim,k*(hw-.233),y,.15,.025,.043,hd*2-.39);
    }
    for(const z of [-2.36,2.75]){
      const lx=k*(trader?2.796:2.808);
      upright('iron',iron,lx,3.485,z,.027,.963);
      lantern(lx,3.186,z,.191);
    }
  }

  // Counter and front panels. No loose coins in the clear sign or actor slots.
  const top=1.032;
  timber(ebony,0,.131,cz,cw,.182,cd);
  box('marble',trader?0x344039:0x645042,0,top-.063,cz,cw,.126,cd);
  rim(trim,0,.932,cz,cw-.008,.048,cd-.01);
  const bay=cw/5;
  for(let i=-2;i<=2;i++){
    const x=bay*i;
    plate('wood',oak,x,.56,front-.052,bay-.074,.62);
    plate('velvet',dark,x,.56,front-.049,bay-.16,.552);
    for(const j of sides){
      rim(trim,x,.56+j*.272,front-.047,bay-.162,.022,.016);
      rim(trim,x+j*(bay*.5-.088),.56,front-.046,.023,.551,.016);
      if(fine)for(const e of sides)
        plate('brass',gold,x+j*bay*.323,.56+e*.183,front-.033,.061,.062,pi*.25);
    }
    if(!i)P.crest(x,.56,front-.022,.489,gilt,dark);
    else spark(x,.56,front-.028,.202,gilt,darkGold,trader?8:4);
  }
  for(const e of sides)for(let k=0;k<3;k++){
    const x=(k+.5)*bay*e;
    timber(maple,x,.55,front-.072,.08,.743,.122);
    if(fine)for(const y of [.241,.863])rim(gold,x,y,front-.057,.12,.064,.109);
  }

  // A woven carpet lies just over the continuous graded floor.
  const rugCenter=(front+hd-.46)*.5, len=hd-.36-front;
  box('velvet',velvet,0,.046,rugCenter,2.78,.019,len);
  for(const k of sides){
    box('cloth',dark,1.238*k,.059,rugCenter,.201,.014,len-.021);
    for(const x of [1.131,1.342])box('cloth',gold,x*k,.068,rugCenter,.025,.009,len-.031);
    if(fine)for(let i=0;i<22;i++)
      box('cloth',i%2?gilt:trim,1.233*k,.069,rugCenter+(i-10.5)*(len-.17)/22,.074,.01,.074,pi*.25);
  }

  function paperRoll(x,y,z,width,radius,axis=0){
    const dx=width*cos(axis)*.5,dz=width*sin(axis)*.5;
    rod('cloth',paper,[x-dx,y,z-dz],[x+dx,y,z+dz],radius,fine?9:6);
    const u=.073;
    rod('velvet',red,[x-u*dx,y,z-u*dz],[x+u*dx,y,z+u*dz],radius*1.05,7);
    if(fine)for(const k of sides){
      rod('wood',hide,[x+k*.998*dx,y,z+k*.998*dz],[x+k*1.026*dx,y,z+k*1.026*dz],radius*.681,7);
    }
  }
  function books(x,y,z,num,scale,axis=0){
    const tones=[0x372b22,0x8f3426,0x203d44,0xd39250,0x365b4d,0x62433a];
    for(let i=0;i<num;i++){
      const u=(i-(num-1)*.5)*.151*scale, dx=u*cos(axis),dz=-u*sin(axis);
      const h=(.39+((i*17+2)%9)*.019)*scale,w=(.106+((i*11)%5)*.009)*scale;
      box('cloth',tones[i%6],x+dx,y+.5*h,z+dz,w,h,.26*scale,axis);
      if(fine)for(const f of [.207,.814])
        rim(gold,x+dx+.132*scale*sin(axis),y+h*f,z+dz+.132*scale*cos(axis),w+.002,.019,.009,axis);
    }
  }
  function tray(x,y,z,w,d){
    box('velvet',dark,x,y+.014,z,w,.025,d);
    for(const k of sides){
      timber(maple,x+.5*k*w,y+.037,z,.042,.071,d);
      timber(oak,x,y+.037,z+.5*d*k,w+.031,.072,.04);
    }
  }
  // The two sideboards match the cabinet collision volumes.
  for(const k of sides){
    const x=k*(hw-.659),z=.876;
    timber(ebony,x,.436,z,1.16,.838,3.941);
    timber(oak,x,.898,z,1.274,.108,4.076);
    rim(trim,x,.846,z,1.284,.031,4.087);
    for(const j of [-1,0,1]){
      const p=z+1.294*j;
      timber(walnut,x-k*.576,.477,p,.058,.613,1.22);
      box('paint',dark,x-k*.608,.474,p,.013,.488,1.103);
      rim(gold,x-k*.644,.499,p,.066,.075,.189);
    }
    // The rear cabinets keep the lamp posts and wall brackets outside
    // the playable lane. Place the fitting legs under each actual cabinet.
    const back=trader?-2.996:-2.914, dep=trader?2.226:1.366;
    timber(walnut,x,.507,back,1.102,.995,dep-.061);
    timber(ebony,x,1.045,back,1.18,.104,dep);
    rim(trim,x,1.102,back,1.166,.016,dep-.018);
    for(const y of [.201,.481,.761]){
      plate('wood',oak,x,y,back+dep*.5-.018,.919,.241);
      rim(gold,x,y,back+dep*.5-.002,.187,.053,.057);
      if(fine)for(const u of sides)
        disk('brass',trim,x+.361*u,y,back+dep*.5-.016,.034,.022,6);
    }
  }

  if(trader){
    const [x,z,w,d]=plinth;
    timber(walnut,x,.159,z,w,.272,d);
    for(const k of sides)rim(trim,x+k*(w*.5-.036),.281,z,.038,.032,d+.01);

    // Raised cast-iron vault. Recessed rings and lock bolts are actual relief.
    const rear=-hd, hub=2.363;
    timber(ebony,0,2.157,rear+.091,4.72,4.185,.18);
    box('iron',steel,0,hub,rear+.128,4.32,3.636,.191);
    disk('brass',darkGold,0,hub,rear+.2,1.733,.068,fine?42:20);
    disk('iron',iron,0,hub,rear+.245,1.591,.066,fine?40:20);
    disk('paint',blue,0,hub,rear+.29,1.424,.052,fine?40:20);
    for(const r of [1.352,1.463,1.649])arc('brass',gold,0,hub,rear+.356,r,.033,fine?42:22);
    for(let i=0;i<(fine?24:12);i++){
      const a=i*2*pi/(fine?24:12);
      if(fine)disk('brass',gilt,1.538*cos(a),hub+1.538*sin(a),rear+.323,.044,.045,6);
      const h=i%(fine?3:2)===0?.269:.128;
      rim(trim,1.146*cos(a),hub+1.146*sin(a),rear+.353,h,.033,.042,0,0,a);
    }
    spark(0,hub,rear+.376,.99,gilt,gold,8);
    disk('iron',iron,0,hub,rear+.37,.694,.058,fine?26:13);
    arc('brass',trim,0,hub,rear+.431,.663,.041,fine?34:18);
    P.crest(0,hub,rear+.437,1.163,paper,iron);
    for(const k of sides){
      timber(oak,k*2.18,2.131,rear+.28,.221,4.016,.19);
      for(const h of [.54,2.17,3.95])rim(trim,2.18*k,h,rear+.289,.289,.113,.261);
      const at=3.461*k;
      timber(ebony,at,2.011,rear+.178,2.17,3.982,.35);
      for(const y of [.6,1.352,2.091,2.883,3.689])
        timber(oak,at,y,rear+.317,2.179,.09,.469);
      for(const j of sides)timber(oak,at+j*.981,2.009,rear+.295,.123,3.914,.457);
      if(fine){
        books(at,.656,rear+.34,9,.995);
        books(at,2.943,rear+.34,8,1.061);
      }
    }

    function gem(x,y,z,r,c,n=fine?7:4){
      const point=(a,f=1,up=0)=>[x+f*r*cos(a),y+up*r,z-f*r*sin(a)];
      for(let i=0;i<n;i++){
        const a=2*pi*i/n,b=a+2*pi/n;
        q('glass',c,point(a),point(b),point(b,.49,.457),point(a,.49,.457),i%2?.74:1);
        tri('glass',c,point(a,.49,.457),point(b,.49,.457),[x,y+r*.457,z],1.28);
        tri('glass',c,point(b),point(a),[x,y-r*.693,z],i%2?.59:.83);
      }
    }
    function bullion(x,y,z,rows,scl){
      for(let i=0;i<rows;i++)for(let j=0;j<rows-i;j++){
        const a=x+(j-(rows-i-1)*.5)*.261*scl,b=y+i*.112*scl;
        const corner=(u,v,d)=>[a+u*(v?.094:.125)*scl,b+.112*v*scl,z+d*(v?.16:.19)*scl];
        for(const k of sides){
          q('brass',k===1?gold:darkGold,corner(-k,0,k),corner(k,0,k),corner(k,1,k),corner(-k,1,k));
          q('brass',trim,corner(k,0,k),corner(k,0,-k),corner(k,1,-k),corner(k,1,k));
        }
        q('brass',gilt,corner(-1,1,1),corner(1,1,1),corner(1,1,-1),corner(-1,1,-1));
        if(fine)rim(gold,a,b+.114*scl,z,.098*scl,.007,.052*scl);
      }
    }
    function coffer(x,y,z,a){
      // Quarter-round staves encircle a sloping, leather-lined open lid.
      const pt=(i,u,v)=>{
        const t=i*pi*.55;
        return [x+u*a,y+(.47+.536*sin(t)+.12*(1-cos(t))+v*sin(t))*a,
          z+(-.274-.121*sin(t)-.226*(1-cos(t))-v*cos(t))*a];
      };
      const n=fine?8:4;
      for(let i=0;i<n;i++){
        const a=i/n,b=(i+1)/n;
        q('wood',i%2?oak:walnut,pt(a,-.617,0),pt(a,.617,0),pt(b,.617,0),pt(b,-.617,0));
        for(const k of sides){
          q('brass',trim,pt(a,k*.39,-.015),pt(a,k*.47,-.015),pt(b,k*.47,-.015),pt(b,k*.39,-.015));
          if(fine)rod('brass',gold,pt(a,k*.607,0),pt(b,k*.607,0),.029,4);
        }
      }
      rod('brass',trim,pt(1,-.61,0),pt(1,.61,0),.028*a,5);
      timber(ebony,x,y+.235*a,z,1.238*a,.47*a,.671*a);
      for(let j=0;j<3;j++)
        timber(j%2?oak:walnut,x,y+(.115+.117*j)*a,z+.333*a,1.221*a,.104*a,.037*a);
      for(const k of sides){
        rim(gold,x+.43*k*a,y+.236*a,z,.087*a,.487*a,.713*a);
        if(fine)for(const j of [.106,.234,.346])
          disk('brass',gilt,x+.43*k*a,y+j*a,z+.347*a,.028*a,.029*a,6);
      }
      rim(trim,x,y+.295*a,z+.368*a,.186*a,.236*a,.036*a);
      disk('iron',iron,x,y+.318*a,z+.391*a,.035*a,.016*a,7);
      if(fine)for(const s of sides){
        const f=x+s*.585*a;
        rim(trim,f,y+.101*a,z+.361*a,.062*a,.192*a,.044*a);
        rim(trim,f-s*.074*a,y+.04*a,z+.361*a,.176*a,.049*a,.044*a);
        disk('brass',gilt,f,y+.109*a,z+.381*a,.017*a,.024*a,6);
        disk('brass',trim,x+s*.055*a,y+.365*a,z+.388*a,.012*a,.015*a,6);
        disk('brass',trim,x+s*.055*a,y+.219*a,z+.388*a,.012*a,.015*a,6);
      }
      plate('iron',iron,x,y+.284*a,z+.404*a,.039*a,.074*a);
      for(const k of sides)rim(gold,x,y+.481*a,z+.308*k*a,1.273*a,.042*a,.052*a);
      box('velvet',red,x,y+.462*a,z,1.176*a,.047*a,.606*a);
      const tones=[0xffc94f,0xf7ab32,0xf9dc73,0xd99731];
      // Preserve the compact stack arrangement; use the producer's
      // differentiated rimmed stacks on the detailed counter only.
      const coinSpread=fine?46:58;
      for(let i=0;i<(fine?46:21);i++){
        const u=.478*sin(i*4.51)*Math.sqrt((i+.5)/coinSpread),v=.227*cos(i*4.51)*Math.sqrt((i+.5)/coinSpread);
        const h=a*(.036+.118*(1-i/coinSpread)+.033*cos(i*2.1));
        upright('brass',tones[i%4],x+u*a,y+.484*a,z+v*a,.081*a,h,.08*a,fine?7:5);
        if(fine&&i%11===1){
          for(const t of [.31,.62])
            upright('brass',0xa56a28,x+u*a,y+.484*a+t*h,z+v*a,.082*a,.008,.082*a,7);
          upright('brass',0xffdf86,x+u*a,y+.484*a+h,z+v*a,.055*a,.004,.055*a,7);
        }
      }
      for(const [u,v,col] of [[-.255,.101,0x0ebbbf],[.259,.097,0xd52f53],[.081,-.074,0x2a68cf]])
        gem(x+u*a,y+.653*a,z+v*a,.093*a,col);
    }

    // The counter showcases an open salvage chest and a jeweller's scale.
    coffer(-1.927,top,-1.992,.976);
    bullion(-.926,top,-1.998,2,.84);
    tray(.977,top,-2.074,.859,.64);
    for(let i=0;i<4;i++)gem(.684+i*.192,top+.12,-2.048,.117,[0x0fc9bc,0x7bc354,0xa54ac1,0xd84863][i]);
    const sx=2.027,sy=top+.893,sz=-2.013;
    upright('brass',gold,sx,top,sz,.214,.114,.116);
    upright('brass',trim,sx,top+.108,sz,.041,.826);
    rim(gold,sx,sy,sz,1.072,.057,.051);
    disk('brass',gilt,sx,sy,sz,.082,.058,8);
    for(const k of sides){
      const a=sx+.431*k;
      upright('brass',gold,a,sy-.46,sz,.081,.108,.251);
      for(let j=0;j<3;j++)rod('rope',gilt,[a,sy,sz],[a+.237*cos(2*pi*j/3),sy-.355,sz+.237*sin(2*pi*j/3)],.009,4);
    }
    for(const k of sides){
      const ax=3.461*k,az=-hd+.357;
      bullion(ax,1.409,az,4,.956);
      for(let i=-2;i<=2;i++)gem(ax+.299*i,2.245,az,.129,[0x0ca983,0x318fdd,0xfdce65,0xbd355f,0x6ba8c7][i+2]);
      const bx=(hw-.66)*k;
      tray(bx,.96,1.98,.971,1.716);
      for(let i=0;i<5;i++){
        const x=bx+.197*sin(i*1.04),z=1.362+i*.291;
        gem(x,1.109,z,.155,[0x8beec5,0x20987c,0xffc73e,0x3eb1da,0xc24472][i]);
      }
      bullion(bx,.96,.368,3,1.035);
      if(fine)coffer(bx,.959,-.437,.906);
      else bullion(bx,.955,-.426,3,1.036);
    }

    // Two wreck finds on velvet museum plinths. A riveted copper helmet
    // with a domed crown and brass face cage stands opposite a stock anchor.
    for(const k of sides){
      const x=k*(hw-.659),z=-2.653;
      box('velvet',dark,x,1.129,z,.942,.04,1.114);
      if(k<0){
        const copper=0xb46838, salt=0x64867b, r=.407, cy=1.806;
        upright('copper',copper,x,1.149,z,.492,.148,.289);
        upright('brass',gold,x,1.297,z,.311,.058);
        upright('copper',copper,x,1.355,z,.312,.241,r);
        upright('copper',copper,x,1.596,z,r,.21);
        const slices=fine?8:4, n=fine?20:11;
        for(let j=0;j<slices;j++){
          const a=pi*.481*j/slices,b=pi*.481*(j+1)/slices;
          upright('copper',j===0?salt:copper,x,cy+r*sin(a),z,r*cos(a),r*(sin(b)-sin(a)),r*cos(b),n);
        }
        upright('brass',trim,x,cy+r-.004,z,.076,.039,.066);
        for(const e of sides){
          rod('brass',gold,[x+e*.302,cy,z],[x+e*.471,cy,z],.168,n);
          rod('glass',blue,[x+e*.466,cy,z],[x+e*.489,cy,z],.127,n);
        }
        disk('brass',gold,x,cy,z+.233,.296,.223,n);
        disk('glass',blue,x,cy,z+.451,.236,.019,n);
        arc('brass',gilt,x,cy,z+.473,.23,.024,n);
        for(let i=-1;i<=1;i++){
          const half=Math.sqrt(.045-.01*i*i);
          rim(gold,x+i*.1,cy,z+.489,.025,2*half,.031);
          rim(trim,x,cy+i*.1,z+.493,2*half,.024,.028);
        }
        if(fine)for(let i=0;i<14;i++){
          const a=pi*i/7;
          disk('iron',iron,x+.258*cos(a),cy+.258*sin(a),z+.449,.019,.026,6);
        }
      }else{
        timber(ebony,x,1.255,z,.78,.212,.593);
        rim(trim,x,1.343,z,.805,.044,.612);
        upright('iron',steel,x,1.354,z,.079,1.01,.058);
        rim(trim,x,2.089,z,.764,.081,.13);
        upright('brass',gold,x,2.258,z,.084,.109,.085);
        const n=fine?22:12;
        for(let i=0;i<n;i++){
          const at=a=>[x+.128*cos(a),2.46+.128*sin(a),z];
          rod('iron',iron,at(2*pi*i/n),at(2*pi*(i+1)/n),.036,5);
        }
        for(const e of sides){
          const arm=[[0,1.398],[.191,1.413],[.379,1.566],[.459,1.736]];
          const at=([u,y])=>[x+e*u,y,z];
          for(let i=0;i<3;i++)rod('iron',steel,at(arm[i]),at(arm[i+1]),.057,6);
          tri('iron',silver,at([.306,1.669]),at([.516,1.877]),at([.52,1.604]));
          disk('brass',gilt,x+.327*e,2.089,z+.064,.053,.022,7);
        }
      }
    }
  }else{
    // Three warrant pockets. Leave texture ownership and updates to the
    // existing bounty service. Wax seals and hanging tacks sit outside the ink.
    timber(ebony,0,2.322,-3.658,5.52,4.298,.24);
    timber(walnut,0,2.364,-3.541,5.34,4.052,.18);
    for(const k of sides){
      timber(oak,k*2.612,2.32,-3.43,.2,4.233,.23);
      rim(trim,k*2.612,2.32,-3.312,.043,4.234,.015);
      for(const h of [.891,3.172,4.153])
        rim(gold,k*2.612,h,-3.423,.301,.124,.262);
    }
    for(const y of [1.055,3.244,4.321]){
      timber(ebony,0,y,-3.388,5.614,.13,.188);
      rim(trim,0,y,-3.279,5.682,.044,.049);
    }
    for(const {x,y,z,w,h} of wantedSockets){
      box('velvet',dark,x,y,z-.096,1.423,2.024,.107);
      timber(oak,x,y,z-.065,w+.196,h+.176,.058);
      box('cloth',hide,x,y,z-.039,w+.082,h+.077,.046);
      for(const k of sides){
        const v=y+k*(h*.5+.045);
        rod('cloth',paper,[x-w*.54,v,z-.006],[x+w*.54,v,z-.006],.041,7);
        for(const side of sides)disk('brass',gold,x+side*(w*.5+.05),v,z-.038,.047,.083,7);
      }
      for(const k of sides)box('cloth',red,x+k*.039,1.187,z+.035,.081,.215,.012,0,0,k*.306);
      disk('velvet',wax,x,1.284,z,.119,.061,11);
      if(fine)arc('brass',gold,x,1.284,z+.066,.09,.014,14);
      spark(x,1.284,z+.069,.061,paper,gold,5);
      for(const e of sides)spark(x+e*.337,3.018,z+.022,.077,gold,gilt,4);
      spark(x,3.018,z+.022,.114,gilt,gold,5);
    }
    // Crown rail and two pleated maroon swallowtail pennants on iron rods.
    timber(ebony,0,3.785,-3.392,3.56,.769,.185);
    P.sign('BOUNTIES',0,3.784,-3.29,3.393,.716,paper,red);
    for(const k of sides){
      P.crest(2.133*k,3.779,-3.323,.724,paper,dark);
      const xx=k*3.623;
      rod('brass',trim,[xx-.797,4.115,-3.408],[xx+.797,4.115,-3.408],.043,7);
      for(const e of sides){
        disk('brass',gold,xx+e*.786,4.115,-3.77,.038,.395,7);
        disk('brass',gilt,xx+e*.786,4.115,-3.408,.079,.081,8);
      }
      const folds=fine?22:10;
      const at=(i,v)=>{
        const u=i/folds-.5;
        return [xx+u*1.369,4.112-(2.81+.72*Math.abs(u))*v,-3.389+.083*cos(u*7*pi)+.061*v];
      };
      for(let j=0;j<folds;j++){
        q('velvet',j===0||j===folds-1?gold:red,at(j,.984),at(j+1,.984),at(j+1,0),at(j,0));
        q('brass',gold,at(j,1),at(j+1,1),at(j+1,.984),at(j,.984),.915);
      }
      P.crest(xx,2.758,-3.207,1.013,paper,red);
      spark(xx,1.846,-3.202,.284,gold,gilt,4,1.434);
    }
    // Public writing desk with rolled and tied writs, inkwells and quills.
    for(const k of sides){
      const x=1.894*k;
      tray(x,top,cz,.995,.66);
      for(let row=0;row<3;row++)for(let j=0;j<3-row;j++)
        paperRoll(x,top+.116+.149*row,cz+(j-(2-row)*.5)*.179,.935-.045*row,.084);
      const a=2.535*k;
      upright('glass',blue,a,top,cz,.092,.21,.131);
      upright('brass',gold,a,top+.21,cz,.139,.052,.089);
      const foot=[a,top+.118,cz],tip=[a+.101*k,top+.848,cz-.034];
      rod('wood',hide,foot,tip,.016,4);
      for(const d of sides){
        const b=[a+.033*k,top+.344,cz];
        const peak=[a+.088*k+.086*d,top+.684-.025*d,cz-.015];
        tri('cloth',d===1?paper:0xcaa580,b,peak,tip);
      }
    }
    // A pair of document pigeonholes along the side walls. All open scroll
    // tubes follow the interior's left or right wall normal.
    for(const k of sides){
      const x=k*(hw-.466);
      timber(walnut,x+.236*k,2.312,.917,.24,2.766,3.288);
      for(let i=0;i<4;i++){
        const y=1.021+i*.827;
        timber(oak,x,y,.917,.622,.068,3.384);
        if(i===3)continue;
        for(let j=0;j<4;j++){
          const z=-.24+.762*j;
          if((i+j)%2===0)books(x,y+.04,z,4,1.001,-k*pi*.5);
          else for(let r=0;r<(fine?3:2);r++)for(let l=0;l<3-r;l++)
            paperRoll(x,y+.14+.169*r,z+(l-(2-r)*.5)*.212,.591,.101,pi*.5);
        }
      }
      for(let j=0;j<=4;j++)timber(ebony,x,2.268,-.62+j*.762,.632,2.51,.065);
    }
  }
}
