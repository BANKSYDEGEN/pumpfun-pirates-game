// The old joint shop's display sockets are relative to (−44, −36) in town.
// Keep the street floor continuous through the arches and the cross aisle.
const windows=[-8.05,-1.95], cases=[2.7,7.3], racks=[1.45,-4.53];
export const atelierProps=[
  ...windows.map(x=>[x,4.35,1.27,1.22]),
  [-5,-1,2.61,1.47],
  ...racks.map(z=>[-8.81,z,1.32,4.22]),
  [-1.05,1.54,1.06,3.33],[-.85,-6.71,.57,3.08],
  [-8.31,-9.92,2.11,2.8],[-1.48,-9.83,1.78,2.46],
  [-5,-9.2,5.59,1.36],[5,-9.2,5.59,1.36],
  [-5,-11.17,5.9,.65],[5,-11.17,5.9,.65],
  [1.00,2.02,.98,4.31],[1.01,-6.4,.99,2.94],
  [8.89,-2.15,1.2,11.97],[8.65,-9.965,1.28,1.24],
  ...cases.flatMap(x=>[.48,-4.75].map(z=>[x,z,1.37,1.77])),
];

// The material categories keep the brass, velvet and salt-weathered wood
// on one shared draw, including the curved pieces and the cloth folds.
export function atelierHall(P,{low=false,far=false,facade=false}={}){
  const fine=!low&&!far, {sin,cos,PI}=Math, full=2*PI;
  const B=(...a)=>P.box(...a), Q=(...a)=>P.quad(...a), T=(...a)=>P.tri(...a);
  const walnut=0x523024, oak=0x824b30, cherry=0x71322c, dark=0x321e1b;
  const bone=0xead8b1,lime=0xf4e6c9,putty=0xc6a87d,brass=0xd2a354,gilt=0xffd37b;
  const bronze=0x885a35, iron=0x262327,panes=0x294043,claret=0x80233a,plum=0x4e294f;
  const chestnut=0x8f5836, shell=0xf1c782, ebony=0x221d27, teal=0x285a60;
  const swatch=[0x2e455a,0xc7864e,0x982f38,0xdad0b0,0x12625b,0x624c70,0xb38557,0x29323c];
  const D=[-1,1];
  const rod=(...a)=>P.rod(...a);
  const post=(k,c,x,y,z,r,h,n=6,b=r)=>rod(k,c,[x,y,z],[x,y+h,z],r,n,b);
  // A gold pinstripe on a deep ebony return.
  function board(text,x,y,z,w,h,color){
    B('wood',dark,x,y,z,w+.24,h+.25,.175);
    B('brass',brass,x,y,z+.075,w+.115,h+.115,.09);
    B('wood',color,x,y,z+.115,w+.028,h+.028,.052);
    P.sign(text,x,y,z+.148,w,h,0xffde97,color);
  }
  // The two street archivolts and the connecting door are masonry all the
  // way through. This leaves a clean edge looking out from either shop.
  function arch(x,z,r,rise,y,head,gap=false){
    const ns=far?9:low?14:24;
    const pt=(u,v,w)=>gap?[w,v,z-u]:[x+u,v,z+w];
    const arc=(a,e,w)=>pt(cos(a)*(r+e),y+sin(a)*(rise+e),w);
    const side=gap?.5:.25;
    for(let i=0;i<ns;i++){
      const a=i*PI/ns,b=(i+1)*PI/ns;
      const u=arc(a,0,side), v=arc(b,0,side), j=pt(cos(a)*r,head,side),l=pt(cos(b)*r,head,side);
      Q('plaster',bone,u,j,l,v);
      if(!far){
        Q('wood',oak,u,v,arc(b,0,-side),arc(a,0,-side));
        Q('plaster',putty,arc(a,0,-side),arc(b,0,-side),pt(cos(b)*r,head,-side),pt(cos(a)*r,head,-side));
        const key=Math.abs((i+.5)/ns-.5)<.048;
        for(const sign of (gap?D:[1])){
          const front=sign*(side+(key?.235:.155)), edge=key?.36:.26;
          const p=arc(a,0,front),q=arc(b,0,front),h=arc(b,edge,front),k=arc(a,edge,front);
          const col=key?brass:i%2?bone:lime;
          if(sign>0)Q('stone',col,p,k,h,q);else Q('stone',col,p,q,h,k);
          if(sign>0)Q('wood',cherry,p,q,arc(b,0,sign*side),arc(a,0,sign*side));
          else Q('wood',cherry,p,arc(a,0,sign*side),arc(b,0,sign*side),q);
          if(fine){
            const rim=front+.018*sign;
            const v0=arc(a,.074,rim),v1=arc(b,.074,rim),v2=arc(b,.026,rim),v3=arc(a,.026,rim);
            if(sign>0)Q('brass',brass,v0,v1,v2,v3);else Q('brass',brass,v0,v3,v2,v1);
          }
        }
      }
    }
  }
  function lamp(x,y,z,f=1){
    B('light',0xffc675,x,y,z,.31*f,.48*f,.31*f);
    for(const s of D)B('brass',bronze,x,y+s*.266*f,z,.39*f,.08*f,.39*f);
    post('iron',iron,x,y+.3*f,z,.31*f,.22*f,4,.083*f);
    if(fine)for(const s of D)for(const t of D)
      B('iron',iron,x+s*.15*f,y,z+t*.15*f,.032*f,.5*f,.032*f);
    P.lamp(x,y,z,f);
  }
  // Ground storey. The splays of the actual entrances remain clear.
  B('plaster',putty,0,2.55,-11.75,20,5.38,.5);
  for(const s of D)B('plaster',s>0?0xe7d3cc:bone,9.75*s,2.55,-3,.5,5.38,17);
  for(const [x,w] of [[-9.15,1.7],[0,3.4],[9.15,1.7]]){
    B('plaster',0xd8b481,x,2.55,5.75,w,5.4,.5);
    B('stone',putty,x,.22,6,w+.14,.5,.38);
    if(far)continue;
    for(const s of D){
      const u=x+s*(w/2-.21);
      B('wood',walnut,u,2.95,6.11,.46,4.91,.22);
      B('wood',cherry,u,1.54,6.15,.52,2.06,.31);
      B('stone',lime,u,2.59,6.22,.65,.21,.39);
      B('brass',brass,u,2.46,6.21,.57,.082,.34);
      if(fine)for(const m of D)B('brass',brass,u+m*.16,1.49,6.31,.034,1.71,.027);
    }
    B('wood',walnut,x,3.09,6.18,.11,1.24,.17);
    B('iron',iron,x,3.67,6.48,.09,.10,.75);
    lamp(x,3.03,6.77,1.25);
  }
  for(const s of D)arch(5*s,5.75,3.3,2.28,2.58,5.28);
  B('wood',walnut,0,5.37,-3,20,.34,18);
  B('plaster',0xd7b595,0,7.45,-3,20,3.94,18);
  for(const [y,h,w,col] of [[5.31,.21,20.15,walnut],[5.48,.09,20.3,brass],[6.71,.2,20.42,walnut],[9.36,.21,20.36,cherry],[9.56,.16,20.48,putty]])
    B('wood',col,0,y,-3,w,h,18.54);
  B('wood',cherry,0,6.08,6.05,20,1.12,.18);
  board('CLOTHING',-5,6.07,6.24,7.7,.98,0x5c1727);
  board('ACCESSORIES',5,6.07,6.24,7.7,.98,0x392039);
  // Shuttered windows above the shop. Alternating reflected lights and
  // closed louvers give the upper floor a distinct rhythm.
  for(const x of [-8.02,-5.07,-2.17,2.17,5.07,8.02]){
    B('wood',walnut,x,8.06,6.037,1.78,2.22,.145);
    B('window',panes,x,8.05,6.14,1.51,1.98,.101);
    for(const s of D)B('wood',teal,x+.979*s,8.055,6.13,.42,2.18,.18);
    if(far)continue;
    B('wood',bone,x,8.05,6.2,.061,2,.091);
    for(const s of D){
      B('wood',bone,x,8.05+s*.357,6.2,1.54,.057,.082);
      B('stone',lime,x,8.05+s*1.071,6.204,2.18,.148,.49);
      if(fine)for(let i=0;i<8;i++)B('paint',0x48736d,x+.979*s,7.22+.237*i,6.233,.322,.141,.06,0,-.18);
    }
    B('iron',iron,x,7.9,6.51,1.91,.064,.069);
    for(let i=-3;i<=3;i++)B('iron',iron,x+i*.302,7.42,6.51,.042,.94,.042);
    for(const s of D)B('iron',iron,x+s*.905,7.9,6.248,.048,.068,.55);
  }
  // Recessed upper lights continue around the building. Each aperture
  // is assembled in its own wall plane, with shutters against the plaster.
  function upperLight(x,z,turn){
    const sx=cos(turn),sz=sin(turn);
    function strip(k,c,u,y,t,w,h,d){B(k,c,x+u*sx+t*sz,y,z-u*sz+t*sx,w,h,d,turn);}
    strip('wood',walnut,0,8,.049,1.83,2.22,.117);
    strip('window',panes,0,8,.116,1.594,2.04,.042);
    if(far)return;
    for(const j of D)strip('wood',teal,j*.976,8,.143,.423,2.18,.078);
    strip('wood',bone,0,8,.15,.062,2.064,.068);
    strip('stone',lime,0,6.922,.121,2.309,.126,.273);
    if(fine)for(const j of D){
      strip('wood',bone,0,8+j*.352,.162,1.595,.054,.058);
      for(let i=0;i<6;i++)strip('paint',0x477769,j*.976,7.173+.324*i,.211,.321,.183,.058);
    }
  }
  for(let j=-2;j<=2;j++){
    upperLight(j*3.58,-12,PI);
    for(const s of D)upperLight(s*10,-3+j*3.28,s*PI/2);
  }
  // Hipped roof with a broad ridge and a sculpted finial over each arch.
  const e=10.18,f=6.55,b=-12.18,h=9.595,peak=12.63,rr=5.72;
  const roof=0x344447, ridge=0x77503b;
  const corners=[[-e,h,f],[e,h,f],[e,h,b],[-e,h,b]], top=[[-rr,peak,-3],[rr,peak,-3]];
  Q('slate',roof,corners[0],corners[1],top[1],top[0]);
  Q('slate',roof,corners[2],corners[3],top[0],top[1]);
  T('slate',0x465758,corners[1],corners[2],top[1]);T('slate',0x465758,corners[3],corners[0],top[0]);
  B('copper',ridge,0,h,-2.84,20.5,.12,18.86);
  if(!far){
    rod('copper',ridge,top[0],top[1],.15);
    for(const [i,v] of corners.entries())rod('copper',ridge,v,top[i===0||i===3?0:1],.093);
    if(fine)for(let i=-17;i<=17;i++){
      const x=i*.56,t=Math.max(0,(Math.abs(x)-rr)/(e-rr));
      rod('copper',0x485558,[x,h,f],[x,peak-t*(peak-h),-3+t*(f+3)],.036,4);
    }
    for(const s of D)post('brass',brass,s*rr,peak,-3,.105,.69,7,.014);
  }
  // The double shears are a silhouette, not a printed store icon.
  const disk=(x,y,z,r,depth,k,col,n)=>rod(k,col,[x,y,z],[x,y,z+depth],r,n);
  disk(0,7.98,6,1.17,.27,'brass',brass,far?10:24);
  disk(0,7.98,6.27,1.09,.064,'wood',dark,far?10:24);
  if(far){
    B('brass',brass,0,7.98,6.36,.15,1.62,.1,0,0,.58);
    B('brass',brass,0,7.98,6.35,.15,1.62,.1,0,0,-.58);
    return;
  }
  for(const s of D){
    disk(s*.368,7.51,6.34,.25,.053,'brass',gilt,12);
    disk(s*.368,7.51,6.393,.136,.025,'wood',dark,12);
    rod('brass',gilt,[s*.29,7.62,6.38],[-s*.55,8.68,6.38],.087,6,.017);
    // Brass flutes on the central trumeau.
    B('brass',brass,s*.67,3.74,6.09,.075,2.96,.09);
  }
  disk(0,7.98,6.439,.079,.02,'brass',brass,9);
  if(facade){
    // Keep the entrance backlit by the same shop colours, not a black dead end.
    B('wood',dark,0,-.066,-3.04,19.1,.17,17.94);
    for(const x of [-5,5]){
      B('wood',walnut,x,.55,-9.2,5.32,1.05,1.14);
      B('marble',bone,x,1.13,-9.2,5.59,.135,1.36);
      B('wood',walnut,x,2.018,-11.31,5.88,4,.39);
      for(const y of [.28,1.23,2.03,2.93,3.85])B('wood',oak,x,y,-11.164,5.99,.09,.621);
      for(let i=0;i<8;i++)for(let j=0;j<2;j++)
        B('cloth',swatch[(i*5+j+2)%8],x+(i-3.5)*.674,2.428+.90*j,-11,.511,.691,.283);
      board(x<0?'THE TAILOR':'THE HATTER',x,4.211,-11.08,4.86,.42,dark);
      B('velvet',x<0?claret:plum,x,.02,-1.67,3.58,.035,13.52);
      lamp(x,3.35,2,.8);
    }
    return;
  }
  // Connecting arch x=0, z −4.60 .. −.80.
  B('plaster',bone,0,2.57,2.35,1,5.26,6.3);
  B('plaster',bone,0,2.57,-8.05,1,5.26,6.9);
  arch(0,-2.7,1.9,1.62,2.64,5.2,true);

  // Half-round fanlights, above the merchandise on both side walls.
  for(const s of D){
    B('wood',walnut,s*9.432,3.286,-3,.131,.151,16.994);
    for(const [z,d] of [[2.343,6.297],[-8.051,6.895]]){
      B('wood',oak,s*.567,3.277,z,.135,.172,d);
      if(fine)B('brass',brass,s*.639,3.201,z,.054,.039,d);
    }
    for(let j=-2;j<=2;j++){
      const z=-3+j*3.28, r=1.151;
      const at=(x,a,R)=>[x*s,3.56+sin(a)*R*.819,z+cos(a)*R];
      const n=fine?12:6;
      for(let i=0;i<n;i++){
        const a=PI*i/n,b=PI*(i+1)/n;
        const p=at(9.48,a,r),q=at(9.48,b,r),hub=at(9.48,a,0);
        T('glass',0xb7c8bc,hub,s>0?p:q,s>0?q:p,i%2?.8:1);
        const v=at(9.459,a,r+.096),w=at(9.459,b,r+.096);
        if(s>0)Q('wood',walnut,p,v,w,q);
        else Q('wood',walnut,q,w,v,p);
        if(fine&&i%2===0&&i)rod('brass',brass,at(9.442,a,0),at(9.442,a,r),.025,4);
      }
      B('wood',walnut,9.414*s,3.527,z,.179,.114,2.772);
      if(fine){
        B('stone',bone,s*10.078,3.974,z,.157,1.231,2.398);
        B('window',panes,s*10.179,3.974,z,.053,1.052,2.201);
        for(let i=-1;i<=1;i++)B('iron',iron,s*10.226,3.974,z+i*.563,.047,1.046,.055);
      }
    }
  }

  // Warm plank floor, limestone-and-onyx check and double woven runners.
  B('wood',dark,0,-.066,-3.04,19.1,.17,17.94);
  function flat(k,c,x,y,z,w,d){
    const a=x-.5*w,b=x+.5*w,u=z+d*.5,v=z-d*.5;
    Q(k,c,[a,y,u],[b,y,u],[b,y,v],[a,y,v]);
  }
  for(let i=0;i<22;i++){
    const x=-9.5+(i+.5)*.431;
    const n=fine?5:1;
    for(let j=0;j<n;j++)flat('wood',[0x9f633e,0x895939,0x985f3e,0xa06747][(i*3+j)%4],x,.032,5.89-(j+.5)*17.39/n,.423,17.39/n-.012);
  }
  for(let i=0;i<12;i++)for(let j=0;j<22;j++)
    flat('marble',(i+j)%2?0x59454c:0xcabcaa,(i+.5)*.792,.032,5.89-(j+.5)*.79,.783,.782);
  for(const s of D){
    const x=s*5, dye=s===1?plum:claret;
    flat('velvet',dye,x,.044,-1.67,3.58,13.52);
    flat('brass',brass,x,.039,5.63,6.57,.156);
    for(const j of D){
      flat('cloth',brass,x+j*1.62,.051,-1.67,.113,13.31);
      flat('cloth',putty,x,.052,-1.67+6.48*j,3.38,.091);
      if(fine)for(let i=0;i<34;i++){
        const a=x+j*1.42,z=4.63-i*.38,y=.053;
        Q('cloth',putty,[a,y,z+.13],[a+.065,y,z],[a,y,z-.13],[a-.065,y,z]);
      }
    }
    // Stained beams, cornice strips and pendants.
    B('plaster',bone,x,5.17,-3,9,.08,17.12);
    for(const j of D){
      B('wood',walnut,x+j*4.33,4.95,-3,.351,.396,17.08);
      B('brass',brass,x+j*4.237,4.788,-3,.193,.119,17.03);
    }
    for(let i=0;i<7;i++)B('wood',oak,x,5.014,4.69-2.55*i,9,.261,.25);
    for(const z of [2,-3.4,-8.2]){
      post('brass',brass,x,3.69,z,.043,1.49,5);
      post('brass',brass,x,3.65,z,.12,.26,8,.57);
      post('iron',walnut,x,3.91,z,.61,.11,8);
      if(fine){
        for(let j=0;j<6;j++){
          const a=full*j/6,u=x+.51*cos(a),v=z+.51*sin(a);
          post('light',0xffdd95,u,4.01,v,.082,.294,5,.062);
        }
        for(let j=0;j<3;j++){
          const a=full*j/3;
          rod('brass',brass,[x,4.77,z],[x+.57*cos(a),4,z+.57*sin(a)],.027,4);
        }
      }else post('light',0xffda89,x,4.02,z,.49,.171,7,.46);
      P.lamp(x,4.185,z,1.33);
    }
    // Both walk-up counters use the same .54 m clear rear merchant aisle.
    B('wood',walnut,x,.55,-9.2,5.32,1.05,1.14);
    B('marble',bone,x,1.13,-9.2,5.59,.135,1.36);
    B('brass',brass,x,1.061,-9.2,5.6,.042,1.37);
    B('wood',dark,x,.105,-9.2,5.44,.19,1.22);
    for(let i=-2;i<=2;i++){
      B('wood',oak,x+i*1.04,.625,-8.609,.92,.764,.077);
      if(fine){
        B('velvet',dye,x+i*1.04,.626,-8.563,.812,.665,.043);
        B('brass',brass,x+i*1.04,.626,-8.536,.248,.248,.045,0,0,PI/4);
      }
    }
    B('wood',walnut,x,2.018,-11.31,5.88,4,.39);
    for(const y of [.28,1.23,2.03,2.93,3.85])
      B('wood',oak,x,y,-11.164,5.99,.09,.621);
    if(fine)for(let i=-2;i<=2;i++)B('wood',dark,x+i*1.41,2.06,-11.189,.088,3.62,.59);
    for(let i=0;i<8;i++){
      const u=x+(i-3.5)*.674;
      for(let j=0;j<2;j++){
        const y=2.08+.90*j,c=swatch[(i*5+j+2)%8];
        if(s<0){
          B('cloth',c,u,y+.348,-11,.511,.691,.283,0,0,.088);
          if(fine)B('cloth',bone,u,y+.46,-10.847,.489,.068,.04,0,0,.088);
        }else{
          B('cloth',c,u,y+.22,-11,.53,.46,.32);
          if(fine)B('brass',putty,u,y+.451,-11,.571,.08,.349);
        }
      }
    }
    board(s<0?'THE TAILOR':'THE HATTER',x,4.211,-11.08,4.86,.42,dark);
    // Textile samples, ledger, a turned brass desk light. Keep service clear.
    for(let j=0;j<4;j++)B('cloth',swatch[j+(s===1?2:0)],x-1.55,1.255+j*.105,-9.018,.994,.102,.742,j*.055);
    B('wood',dye,x+.96,1.231,-9.1,.591,.065,.773,-.27);
    B('cloth',bone,x+.96,1.273,-9.1,.535,.025,.723,-.27);
    post('brass',bronze,x+2.14,1.2,-9.25,.22,.192,6,.102);
    lamp(x+2.14,1.64,-9.25,.829);
  }
  // Three-piece raised clothing displays use the shared V8 mounting points.
  for(const x of windows) {
    post('wood',walnut,x,.019,4.35,.631,.149,12);
    post('brass',brass,x,.168,4.35,.627,.032,12,.60);
  }
  B('wood',walnut,-5,.102,-1,2.61,.153,1.47);
  B('brass',brass,-5,.18,-1,2.59,.04,1.45);
  flat('velvet',claret,-5,.201,-1,2.45,1.30);
  // A hanger, two sleeves and the folds of a coat. Put the bright face
  // toward the aisle. Radii vary to break up the repeated hem.
  function coat(x,z,side,j){
    const col=swatch[(j*5+1)%8],h=j%3?.65:.445;
    const top=2.32;
    B('brass',brass,x,top+.121,z,.032,.252,.034);
    const point=(k,y,r)=>[x+.776*(k-.5),y,z+sin(k*PI)*r];
    const n=low?2:6;
    for(let i=0;i<n;i++){
      const a=i/n,b=(i+1)/n;
      const seam=(u,e)=>point(u,h+.09*sin(u*7+j),.09+.043*(e%2));
      const a0=seam(a,i),b0=seam(b,i+1),a1=point(a,top-.18*Math.abs(a-.5),.075),b1=point(b,top-.18*Math.abs(b-.5),.075);
      Q('velvet',col,a0,b0,b1,a1,i%2?.84:1);
      Q('velvet',col,b0,a0,a1,b1,.62);
    }
    for(const s of D){
      rod('cloth',col,[x+.306*s,top-.121,z],[x+.437*s,1.14,z-.019],.131,low?4:6,.092);
      if(fine)rod('cloth',bone,[x+.435*s,1.13,z-.019],[x+.43*s,1.251,z-.019],.101,5,.104);
    }
    if(fine){
      rod('brass',brass,[x,top+.013,z],[x+side*.15,top-.56,z+.096],.039,5);
      B('velvet',bronze,x,1.41,z+.067,.736,.135,.093);
      B('brass',brass,x,1.41,z+.121,.151,.138,.033);
    }
  }
  for(const z of racks){
    B('wood',walnut,-8.86,.205,z,1.27,.368,4.22);
    B('wood',walnut,-8.86,2.731,z,1.27,.181,4.22);
    for(const s of D)B('wood',oak,-8.84,1.52,z+s*2.033,1.24,2.34,.12);
    rod('brass',brass,[-8.824,2.45,z-2],[-8.824,2.45,z+2],.054,6);
    const n=fine?8:5;
    for(let i=0;i<n;i++)coat(-8.824,z+(i-(n-1)/2)*(3.72/n),1,i+(z<0?3:0));
  }
  // Fitting booth and gold-framed triptych mirror.
  B('wood',walnut,-8.31,1.779,-9.92,2.11,3.54,2.8);
  function curtain(x,y,z,w,h,c){
    const n=fine?30:12;
    const pt=(i,k)=>[x-w/2+w*i/n,y+h*k+.038*sin(i*.8)*(1-k),z+.089*sin(i*1.8)+.14];
    for(let i=0;i<n;i++)Q('velvet',c,pt(i,0),pt(i+1,0),pt(i+1,1),pt(i,1),.78+.21*cos(i*1.8));
    B('brass',brass,x,y+h+.023,z+.171,w+.061,.126,.13);
  }
  curtain(-8.31,.17,-8.49,1.94,3.12,claret);
  for(const i of [-1,0,1]){
    B('brass',brass,-.697,1.689,-6.67+i*.878,.22,2.772,.86);
    B('glass',0x8da9a7,-.815,1.689,-6.67+i*.878,.078,2.62,.747);
  }
  // Footwear display. A rolled cuff and stepped heel catch the lamp.
  for(const [x,z,w,d] of [[-1.08,1.49,1,3.35],[-1.462,-9.865,1.64,2.337]]){
    B('wood',walnut,x,.635,z,w,1.25,d);
    B('wood',chestnut,x,1.263,z,w+.034,.092,d+.039);
    const n=z>0?5:3;
    for(let i=0;i<n;i++){
      const v=z+(i-(n-1)*.5)*.569, c=i%2?dark:chestnut;
      B('wood',ebony,x-.151,1.37,v,.592,.112,.277);
      post('wood',c,x-.02,1.41,v,.151,.582,low?5:8,.173);
      B('wood',c,x-.201,1.504,v,.417,.192,.273);
      if(fine){
        post('wood',chestnut,x-.02,1.94,v,.197,.178,8,.223);
        B('brass',brass,x-.18,1.619,v,.063,.094,.133);
      }
    }
  }

  // Three upturned corners on a broad brim, bound with a brass braid.
  function tricorn(x,y,z,r,c,turn=0){
    const n=fine?18:9;
    function rim(i,edge,rise=0){
      const a=i*full/n, scallop=cos(a*3);
      const s=r*(edge?1+.18*scallop:.51);
      return [x+s*cos(a+turn),y+r*(edge?.265*(1-scallop):0)+rise,z+s*sin(a+turn)];
    }
    for(let i=0;i<n;i++){
      const a=rim(i,1),b=rim(i+1,1),u=rim(i,0),v=rim(i+1,0);
      Q('velvet',c,u,v,b,a);
      Q('velvet',c,u,a,b,v,.73);
      if(fine){
        const h=r*.077;
        Q('brass',brass,a,rim(i,1,h),rim(i+1,1,h),b);
        Q('brass',brass,b,rim(i+1,1,h),rim(i,1,h),a);
      }
    }
    post('velvet',c,x,y-.021,z,r*.63,r*.651,n,.489*r);
    if(fine){
      post('brass',gilt,x,y+.081*r,z,r*.625,r*.118,9,.61*r);
      const plume=(dx,dy,dz)=>[x+(dx*cos(turn)-dz*sin(turn))*r,y+dy*r,z+(dx*sin(turn)+dz*cos(turn))*r];
      for(let j=0;j<3;j++){
        const a=plume(.42,.21,-.19),b=plume(.69,.67,.02+j*.17),d=plume(.93,1.1-j*.117,.22+j*.32);
        rod('cloth',j===1?claret:bone,a,b,.016,4,.092*r);
        rod('cloth',j===1?claret:bone,b,d,.092*r,4,.007);
      }
    }
  }
  // The hat stands support the felt while the streamable busts load.
  B('wood',walnut,.973,.484,2.02,.967,.917,4.29);
  B('wood',chestnut,.973,1.844,2.02,.99,.142,4.3);
  B('wood',walnut,.973,2.921,2.02,.99,.135,4.3);
  for(let i=0;i<5;i++)B('wood',oak,.94,1.89,-.088+i*1.054,.91,1.93,.065);
  for(let i=0;i<4;i++){
    const z=.45+1.05*i,x=.94;
    B('velvet',plum,x,1.043,z,.76,.208,.851);
    B('brass',brass,x+.39,1.05,z,.035,.107,.173);
    post('wood',dark,x,1.915,z,.052,.37);
    tricorn(x,2.263,z,.318,[0x512b27,iron,plum,teal][i],.13*i);
  }
  post('wood',walnut,8.65,.02,-9.965,.62,.22,8,.515);
  post('wood',chestnut,8.65,.24,-9.965,.514,.98,8,.354);
  post('brass',brass,8.65,1.22,-9.965,.497,.125,8,.615);
  post('wood',dark,8.65,1.345,-9.965,.079,.63);
  tricorn(8.65,1.945,-9.965,.524,ebony,1.38);

  // Banks of apothecary-style drawers, one per brooch or pocket watch.
  B('wood',dark,.945,1.523,-6.4,.891,2.995,2.922);
  for(const y of [.18,1.352,2.97])B('wood',oak,.985,y,-6.4,1.025,.131,3.033);
  for(let j=0;j<4;j++)for(let i=0;i<6;i++){
    const y=.365+.276*j,z=-7.56+i*.466;
    B('wood',(j+i)%2?chestnut:oak,1.41,y,z,.08,.244,.437);
    if(fine)B('brass',brass,1.464,y,z,.057,.077,.179);
  }
  for(let j=0;j<3;j++){
    const z=-7.307+.9*j;
    B('velvet',plum,1.409,2.163,z,.117,1.302,.822);
    if(fine){
      for(const s of D)rod('brass',brass,[1.49,2.677,z+s*.271],[1.489,2.03,z],.017,4);
      rod('brass',gilt,[1.47,1.902,z],[1.532,1.902,z],.19,12);
      rod('marble',bone,[1.528,1.902,z],[1.544,1.902,z],.153,12);
      B('iron',ebony,1.562,1.951,z+.022,.021,.13,.021,0,.408);
    }
  }
  // The eastern wall alternates cloak rails with stacks of hat boxes.
  for(let j=0;j<3;j++){
    const z=1.78-3.94*j;
    B('wood',walnut,8.902,.326,z,1.216,.61,3.91);
    B('wood',walnut,8.902,3.03,z,1.216,.135,3.91);
    for(const s of D)B('wood',oak,8.89,1.76,z+s*1.876,1.213,2.31,.129);
    if(j===1){
      rod('brass',brass,[8.802,2.45,z-1.9],[8.802,2.45,z+1.9],.054,6);
      const n=fine?7:4;
      for(let i=0;i<n;i++)coat(8.802,z+(i-(n-1)*.5)*3.36/n,-1,i+3);
    }else{
      for(const y of [1.406,2.214])B('wood',oak,8.88,y,z,1.121,.086,3.885);
      for(let i=0;i<4;i++){
        const v=z+(i-1.5)*.889;
        for(let a=0;a<2;a++){
          const y=a===0?.634:1.449;
          post('cloth',swatch[(j*3+i+a)%8],8.801,y,v,.365,.432,fine?10:5);
          if(fine)post('cloth',shell,8.801,y+.432,v,.382,.11,10);
        }
        if(fine)tricorn(8.812,2.306,v,.333,swatch[(i+j)%8],PI);
      }
    }
  }
  // Velvet-lined vitrines. Finger rings and pendants are built as open
  // hoops so the inset lining is visible from above.
  function jewel(x,y,z,c,r){
    const n=fine?10:6;
    for(let i=0;i<n;i++){
      const a=full*i/n,b=full*(i+1)/n;
      const ring=(t,s,h)=>[x+cos(t)*s*r,y+h,z+sin(t)*s*r];
      Q('brass',gilt,ring(a,1,0),ring(a,1,.031),ring(b,1,.031),ring(b,1,0));
      Q('brass',brass,ring(a,1,.031),ring(a,.78,.031),ring(b,.78,.031),ring(b,1,.031));
    }
    post('ceramic',c,x,y+.031,z+r,.051,.083,5,.023);
  }
  for(const x of cases)for(const z of [.48,-4.75]){
    B('wood',dark,x,.151,z,1.351,.235,1.75);
    B('wood',oak,x,.64,z,1.188,.809,1.591);
    B('wood',walnut,x,1.096,z,1.375,.149,1.779);
    B('velvet',plum,x,1.18,z,1.293,.052,1.674);
    for(const s of D){
      B('brass',brass,x+s*.658,1.213,z,.044,.091,1.758);
      B('brass',brass,x,1.213,z+s*.854,1.298,.091,.042);
      if(fine){
        B('wood',cherry,x,.635,z+s*.798,.99,.683,.064);
        B('brass',brass,x,.635,z+s*.835,.233,.224,.043,0,0,PI/4);
      }
    }
    if((x<5)===(z>0)){
      post('brass',brass,x,1.204,z,.242,.091,8,.149);
      post('wood',walnut,x,1.295,z,.074,.337,6,.109);
      tricorn(x,1.613,z,.475,x<5?cherry:teal,1.31);
      for(const s of D)jewel(x+.311*s,1.21,z+.561,0x259588,.114);
    }else{
      for(let j=-1;j<2;j++)for(const s of D){
        const u=x+s*.289,v=z+.508*j;
        B('velvet',j%2?teal:claret,u,1.238,v,.519,.07,.46);
        jewel(u,1.275,v,[0xbf3042,0x1ba28b,0x48a9c9][j+1],.149);
      }
    }
  }
}
