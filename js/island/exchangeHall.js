// Harbor Exchange, in metre units about town (47,-36). Only counters occupy
// the floor. The auction compass and doorway are on the public trade route.
const sides=[-1,1];
export const exchangeProps=[
  [0,-3.47,10.4,1.70],
  ...sides.flatMap(s=>[[s*7.5,-2.6,1.5,3.2],[s*7.5,1.4,1.5,3.2],[s*4.7,8.1,3.7,1.6]])
];

export function exchangeHall(P,{low=false,far=false,facade=false,facadeHigh=false}={}){
  const {cos,sin,PI}=Math, full=!low&&!far, tau=2*PI;
  const b=P.box,q=P.quad,t=P.tri,r=P.rod;
  const cream=0xf1dab0, sand=0xd4b282, rust=0xbc643e, gold=0xe4a948, gilt=0xfadc83,
    green=0x15443f, pine=0x275e50, mahogany=0x602f1b, oak=0x945330, dark=0x371f17,
    red=0x9e3431, iron=0x273032, ebony=0x292322, wine=0x842738, saffron=0xd68728;
  const wood=(c,...args)=>b('wood',c,...args);
  const stone=(c,...args)=>b('stone',c,...args);
  const trim=(c,...args)=>b('brass',c,...args);
  const disc=(kind,c,x,y,z,base,height,top=base,n=full?12:7)=>
    r(kind,c,[x,y,z],[x,y+height,z],base,n,top);
  function panel(kind,c,x,y,z,w,h) {
    q(kind,c,[x-w/2,y-h/2,z],[x+w/2,y-h/2,z],[x+w/2,y+h/2,z],[x-w/2,y+h/2,z]);
  }
  function diamond(c,x,y,z,w,h){
    q('brass',c,[x,y-h,z],[x+w,y,z],[x,y+h,z],[x-w,y,z]);
  }
  function mould(x,w,y,z,c,depth=.21,h=.12) { stone(c,x,y,z,w,h,depth); }
  function lantern(x,y,z){
    if(far)return;
    const glow=0xffc36a;
    disc('brass',gold,x,y-.357,z,.11,.14,.21);
    disc('light',glow,x,y-.22,z,.156,.44,.185);
    disc('brass',gold,x,y+.22,z,.24,.16,.065);
    if(full)for(let i=0;i<4;i++){
      const dx=.166*cos(i*PI/2+.785), dz=.166*sin(i*PI/2+.785);
      r('iron',iron,[x+dx,y-.24,z+dz],[x+dx,y+.24,z+dz],.021,4);
    }
    P.lamp(x,y,z,.88);
  }

  // Radiating stone voussoirs, a curved reveal and a flat backing only in
  // glazed openings. Front face points towards the market square (+z).
  function arch(x,y,z,w,h,thick,entry=false){
    const n=far?8:low?10:16;
    const pos=(a,offset=0,depth=0)=>[x+cos(a)*(w+offset),y+sin(a)*(h+offset),z+depth];
    for(let i=0;i<n;i++){
      const a=PI*i/n, aa=PI*(i+1)/n, p=pos(a), u=pos(aa);
      const c=i%3===0?sand:cream;
      q('stone',c,p,pos(a,thick),pos(aa,thick),u);
      if(entry){
        q('stone',sand,pos(a,0,-.91),p,u,pos(aa,0,-.91));
        const top=v=>[x+cos(v)*w,4.86,z-.4];
        q('plaster',cream,pos(a,0,-.4),top(a),top(aa),pos(aa,0,-.4));
        q('plaster',sand,pos(aa,0,-.9),[top(aa)[0],4.86,z-.9],[top(a)[0],4.86,z-.9],pos(a,0,-.9));
      } else {
        t('window',0x293736,[x,y,z-.06],pos(a,0,-.06),pos(aa,0,-.06));
        if(full&&i%2)r('brass',gold,[x,y,z],p,.022,4);
      }
      if(!far){
        q('stone',sand,pos(a,thick),pos(a,thick,-.40),pos(aa,thick,-.40),pos(aa,thick));
        if(full){
          q('shadow',dark,pos(a,0,.004),pos(a,thick,.004),pos(a+.009,thick,.004),pos(a+.009,0,.004));
          if(!entry)q('stone',sand,pos(a,0,-.065),p,u,pos(aa,0,-.065));
        }
      }
    }
    stone(cream,x,y+h+thick*.46,z,.24,thick+.14,.13);
  }

  // Lower arcade. The opening is 3.4 m, the ceiling underside 4.79 m.
  b('plaster',0xe1bd86,0,2.435,-5.75,18,4.93,.5);
  for(const s of sides){
    b('plaster',0xe9cc9c,s*8.75,2.435,0,.5,4.93,12);
    b('plaster',rust,s*5.35,2.435,5.751,7.3,4.93,.502);
    stone(sand,s*5.35,.25,5.96,7.3,.58,.42);
    stone(cream,s*5.35,.60,6.10,7.3,.13,.22);
    for(const x of [s*1.96,s*8.6]){
      stone(sand,x,2.39,6.12,.51,4.76,.48);
      if(full)for(let i=0;i<7;i++)stone(i%3?cream:0xe7c99b,x,.91+i*.51,6.28,.49,.490,.24);
      stone(cream,x,.32,6.17,.61,.64,.50);
      mould(x,.69,4.47,6.23,cream,.51,.27);
      if(!far)mould(x,.61,3.04,6.23,cream,.48,.14);
    }
    if(!far){
      wood(green,s*2.92,1.52,6.13,1.33,3,.19);
      for(const y of [.39,1.69,2.68])wood(pine,s*2.92,y,6.25,1.37,.115,.16);
      for(const j of sides)wood(pine,s*2.92+j*.58,1.53,6.25,.104,2.95,.16);
      trim(gold,s*3.39,1.32,6.35,.092,.26,.08);
      wood(dark,s*2.56,3.69,6.49,.10,.12,1);
      r('iron',iron,[s*2.56,3.17,6.3],[s*2.56,3.7,6.93],.041,5);
      lantern(s*2.56,3.29,6.91);
    }
    for(const j of [-1,1]){
      const x=s*(5.94+j*1.07);
      wood(dark,x,2.06,6.063,1.81,2.72,.10);
      panel('window',0x393e33,x,2.09,6.121,1.59,2.52);
      if(!far){
        arch(x,3.39,6.188,.83,.69,.115);
        for(const v of [-.53,0,.53])wood(pine,x+v,2.06,6.16,.082,2.63,.09);
        for(const y of [1.51,2.49,3.33])wood(pine,x,y,6.17,1.69,.075,.09);
      }
    }
  }
  arch(0,3.04,6.4,1.70,1.38,.31,true);
  wood(0x945b38,0,4.844,0,17.75,.108,11.7);
  for(const y of [4.69,4.96])mould(0,18.29,y,6.16,y>4.8?sand:cream,.55,.18);

  // Recessed shuttered upper floor, lookout balconies and sandstone parapet.
  b('plaster',rust,0,6.94,-.4,17.98,4.18,11.2);
  wood(mahogany,0,4.91,5.92,17.94,.17,1.8);
  wood(green,0,8.91,0,18.30,.36,12.63);
  for(const s of sides){
    for(const a of [3.70,5.95,8.21]){
      const x=s*a;
      wood(cream,x,6.89,6.2,.205,3.86,.245);
      if(!far){
        wood(green,x,5.19,6.2,.36,.39,.38);
        wood(cream,x,8.47,6.2,.40,.39,.39);
        for(const e of sides)
          wood(pine,x+e*.36,8.29,6.21,.115,1.04,.17,0,0,-e*.79);
      }
    }
    for(const a of [4.82,7.10]){
      const x=a*s;
      wood(ebony,x,6.42,5.23,1.75,2.94,.10);
      if(!far){
        arch(x,7.76,5.35,.875,.61,.13);
        for(const e of sides){
          wood(pine,x+e*.48,6.47,5.32,.79,2.49,.09);
          if(full)for(let i=0;i<12;i++)wood(green,x+e*.48,5.46+.19*i,5.397,.67,.099,.075,0,.30);
          if(facadeHigh)for(let i=0;i<12;i++)panel('wood',green,x+e*.48,5.46+.19*i,5.402,.67,.099);
        }
      }
    }
    wood(green,s*5.93,6.05,6.57,5.65,.14,.18);
    if(!far){
      wood(green,s*5.93,5.21,6.57,5.65,.095,.14);
      const count=low?12:23;
      for(let j=0;j<=count;j++)wood(pine,s*(3.15+j*5.55/count),5.63,6.57,.058,.88,.078);
      for(let j=0;j<4;j++)wood(green,s*(3.4+1.72*j),4.49,6.37,.19,.93,.17,0,.90);
    }
  }
  // Hipped tile roof, raised ridge and a narrow run of clay ridges.
  const a=[-9.15,9.06,6.52],c=[9.15,9.06,6.52],e=[9.15,9.06,-6.23],f=[-9.15,9.06,-6.23];
  const g=[-5.5,11.35,-.22], h=[5.5,11.35,-.22];
  q('tile',0xa5452a,a,c,h,g);q('tile',0x893820,e,f,g,h);
  t('tile',0xc05d38,c,e,h);t('tile',0xc05d38,f,a,g);
  for(const [u,v] of [[a,g],[f,g],[c,h],[e,h],[g,h]])r('tile',0xd57848,u,v,.13,far?4:8);
  if(!far){
    const N=low?8:17;
    for(let j=1;j<N;j++){
      const f=j/N,w=9.15-3.65*f,y=9.062+f*2.29,z=6.52-6.74*f;
      wood(0x873e25,0,y,z,w*2,.042,.078);
    }
    if(full)for(let i=-27;i<=27;i++){
      const x=i*.332,f=Math.min(1,(9.15-Math.abs(x))/3.65);
      r('tile',i%4?0xbb522c:0xca6944,[x,9.051,6.51],[x,9.05+2.29*f,6.51-6.74*f],.055,5);
    }
  }
  mould(0,18.54,9.037,6.31,cream,.49,.18);
  // Crown above the exchange. The balance sits in a recessed green field.
  b('plaster',cream,0,7.56,6.02,6.33,5.14,1.73);
  wood(green,0,7.867,6.92,5.42,4.31,.14);
  for(const s of sides){
    stone(sand,s*2.922,7.756,6.99,.376,4.33,.32);
    stone(cream,s*2.922,7.756,7.121,.232,4.33,.17);
    if(!far)for(const y of [6.42,9.67])mould(s*2.92,.60,y,7,cream,.51,.24);
  }
  mould(0,6.83,10.036,6.86,cream,.79,.27);
  t('plaster',cream,[-3.27,10.14,7.06],[3.27,10.14,7.06],[0,11.86,7.06]);
  t('plaster',rust,[3.27,10.14,5.32],[-3.27,10.14,5.32],[0,11.86,5.32]);
  for(const s of sides){
    wood(green,1.68*s,11.01,6.15,4,.206,2.11,0,0,-s*.483);
    if(!far)trim(gold,s*1.68,10.937,7.253,3.92,.08,.112,0,0,-s*.483);
  }
  diamond(gold,0,10.83,7.105,.48,.49);
  diamond(green,0,10.83,7.117,.284,.293);
  wood(mahogany,0,5.54,6.92,8.47,1.46,.57);
  for(const s of sides)trim(gold,0,5.54+s*.67,7.256,8.56,.095,.17);
  P.sign('MARKETPLACE',0,5.54,7.222,8.14,1.17,0xffdd96,0x153a34);

  function scales(x,y,z,k){
    const at=(u,v,w=0)=>[x+u*k,y+v*k,z+w*k];
    const wire=(u,v,w,q,h)=>r('brass',gilt,at(u,v),at(w,q),k*h,far?4:7);
    trim(gold,x,y+.088*k,z,2.2*k,.176*k,.29*k);
    wire(0,.12,0,2.80,.088);
    wire(-1.61,2.23,0,2.43,.070);wire(1.61,2.23,0,2.43,.070);
    diamond(gilt,x,y+k*2.43,z+.125*k,k*.17,k*.22);
    for(const s of sides){
      const u=s*1.53;
      const n=far?6:full?16:10;
      disc('brass',gold,x+u*k,y+.63*k,z,.16*k,.18*k,.61*k,n);
      disc('brass',gilt,x+u*k,y+.81*k,z,.62*k,.053*k,.62*k,n);
      wire(u-.57,.85,u,2.24,.025);wire(u+.57,.85,u,2.24,.025);
      if(full){
        wire(.13*s,.28,.66*s,.12,.048);
        r('brass',gilt,at(u,2.24),at(u,.85,.57),.018*k,5);
        wire(.13*s,2.19,1.21*s,2.29,.032);
      }
    }
  }
  scales(0,6.62,7.29,1);

  // The two street concessions occupy the old stall pads. The valances
  // sag towards the hanging rods. No supports in the walking lanes.
  function canopy(x){
    const count=far?7:11, steps=far?1:low?3:7;
    const cloth=(i,v)=>[x+(i/count-.5)*4.67,4.53-.99*v-.146*sin(PI*v),6.22+2.965*v];
    for(let i=0;i<count;i++){
      const col=i%2?0xf2dfb7:(x>0?0xcb7b24:0xb03428);
      for(let j=0;j<steps;j++){
        const v=j/steps,t=(j+1)/steps;
        const a=cloth(i,v), u=cloth(i+1,v),c=cloth(i+1,t),e=cloth(i,t);
        q('cloth',col,a,e,c,u);q('cloth',col,a,u,c,e,.66);
      }
      const u=cloth(i,1),v=cloth(i+1,1),a=[u[0],3.245,u[2]],c=[v[0],3.245,u[2]];
      q('cloth',col,u,a,c,v); t('cloth',col,a,[(u[0]+v[0])/2,3.116,u[2]],c);
      if(!far)q('cloth',col,u,v,c,a,.66);
    }
    if(!far){
      wood(dark,x,3.472,9.127,4.66,.118,.112);
      for(const s of sides){
        const u=x+s*2.194;
        wood(mahogany,u,3.942,7.605,.095,.13,3.177,0,.315);
        r('iron',iron,[u,2.805,6.066],[u,3.45,9.13],.045,6);
      }
    }
  }

  // Turned spice bowls and glazed storage jars. Each profile runs from
  // the base to the rim. The top is closed by a recess or spice mound.
  function vessel(x,y,z,h,c,spice){
    const n=full?11:6;
    const rings=spice?[[.35,0],[.72,.41],[.73,.52]]:full?
      [[.26,0],[.35,.18],[.39,.53],[.33,.72],[.164,.82],[.136,.96],[.19,1]]:
      [[.26,0],[.4,.48],[.156,.845],[.155,1]];
    const pt=(radius,y1,i)=>[x+cos(i*tau/n)*h*radius,y+h*y1,z-sin(i*tau/n)*h*radius];
    for(let k=1;k<rings.length;k++)for(let i=0;i<n;i++){
      const a=rings[k-1],u=rings[k];
      q('ceramic',k===rings.length-1?gold:c,pt(...a,i),pt(...a,i+1),pt(...u,i+1),pt(...u,i));
    }
    const last=rings[rings.length-1];
    for(let j=0;j<n;j++)t(spice?'cloth':'shadow',spice||dark,pt(...last,j),pt(...last,j+1),[x,y+h*(spice?.99:1),z]);
  }
  function chest(x,y,z,w=1){
    wood(0x824320,x,y+.225*w,z,1.19*w,.45*w,.715*w);
    const n=full?8:4;
    const arc=(i,x1,rad=.359)=>[x+x1*w,y+(.45+sin(i*PI/n)*(.27+.9*(rad-.359)))*w,z+cos(i*PI/n)*rad*w];
    for(let j=0;j<n;j++){
      q('wood',j%2?oak:0xa46536,arc(j,-.60),arc(j,.60),arc(j+1,.6),arc(j+1,-.60));
      for(const s of sides){
        t('wood',mahogany,[x+.6*w*s,y+.45*w,z],arc(j+(s>0?1:0),s*.6),arc(j+(s>0?0:1),s*.6));
        if(full)q('brass',gold,arc(j,s*.406,.373),arc(j,s*.406+.057,.373),arc(j+1,s*.406+.057,.373),arc(j+1,s*.406,.373));
      }
    }
    for(const s of sides)trim(gold,x+w*s*.407,y+.224*w,z,.079*w,.448*w,.746*w);
    trim(gold,x,y+.45*w,z,1.24*w,.054*w,.748*w);
    trim(gold,x,y+.399*w,z+.399*w,.164*w,.208*w,.091*w);
    if(full)wood(ebony,x,y+.409*w,z+.447*w,.051*w,.07*w,.02);
  }
  function silks(x,y,z){
    for(let i=0;i<3;i++){
      const h=y+(i===2?.375:.131),v=z+(i-1)*.281;
      const l=(i===2?z-.14:v);
      const tube=(c,a,m,radius)=>r('cloth',c,[x+a,h,l],[x+m,h,l],radius,full?10:6);
      tube([green,wine,saffron][i],-.55,.55,.132);
      if(full)for(const s of sides)tube(gilt,s*.4-.034,s*.4+.034,.137);
    }
  }

  for(const s of sides){
    const x=4.7*s;
    canopy(x);
    wood(mahogany,x,.51,8.1,3.54,.998,1.45);
    wood(oak,x,1.05,8.1,3.68,.11,1.59);
    b('cloth',s<0?wine:green,x,.746,8.86,3.54,.711,.092);
    if(far)continue;
    for(const y of [.47,1])panel('cloth',gold,x,y,8.91,3.53,.046);
    for(let j=-4;j<=4;j++){
      diamond(gilt,x+.38*j,.735,8.916,.15,.19);
      diamond(s<0?red:green,x+.38*j,.735,8.921,.118,.153);
    }
    if(s<0){
      for(let i=0;i<4;i++){
        const u=x-1.31+i*.86;
        vessel(u,1.11,7.858,i%2?.85:.67,[pine,0x2c7891,0x983e31,0x914827][i]);
        vessel(u,1.11,8.50,.52,0xb47b45,[0xeaaa1f,0x7a9534,0xd5491f,0xefe4b6][i]);
      }
    }else{
      chest(x+.85,1.106,8.13,1.16);
      silks(x-.86,1.107,8.43);
      if(full)silks(x-.86,1.107,7.84);
    }
  }
  if(far||facade){
    if(facade){
      wood(mahogany,0,.54,-3.55,10.21,1.025,1.465);
      wood(oak,0,1.074,-3.55,10.395,.119,1.524);
      lantern(0,3.423,0);
      panel('wood',mahogany,0,2.427,-5.456,16.94,4.78);
      wood(green,0,2.78,-5.346,5.68,3.405,.134);
      for(let j=-3;j<=3;j++){
        const x=j*1.424;
        panel('velvet',wine,x,.56,-2.649,1.187,.609);
        diamond(gold,x,.56,-2.641,.333,.273);diamond(red,x,.56,-2.633,.243,.197);
      }
      for(const s of sides)for(let j=0;j<3;j++){
        const x=s*(3.433+1.826*j);
        panel('velvet',[wine,0x184967,saffron][j],x,2.637,-5.26,1.58,3.628);
        diamond(gold,x,2.641,-5.25,.66,1.02);
      }
      P.sign('TRADE',0,3.19,-5.255,4.32,1.18,0xffda8c,0x15443f);
      b('stone',0xb9a384,0,.005,0,17.54,.044,11.73);
    }
    return;
  }

  // Paving and a flush, four-colour mariner's rose on the trade floor.
  b('stone',0xb9a384,0,.005,0,17.54,.044,11.73);
  stone(0xdac399,0,-.028,5.994,3.40,.115,.82);
  const tile=(x,z,col,w,d,y=.035)=>q('marble',col,[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]);
  const n=low?10:20;
  for(let i=0;i<n;i++)for(let j=0;j<n*.6;j++){
    const size=17/n,x=(i+.5)*size-8.5,z=(j+.5)*size-5.1;
    tile(x,z,(i+j)%2?0xe6ceaa:0xcdad80,size-.016,size-.016,.032);
  }
  for(const s of sides){
    tile(s*2.85,.12,0x424e45,.224,10.91);tile(s*2.67,.12,gold,.054,10.91);
    tile(0,s*2.645,0x424e45,5.27,.184);
  }
  const pt=(r,i,y)=>[r*cos(i*PI/16),y,-r*sin(i*PI/16)];
  for(let i=0;i<32;i++){
    t('marble',i%2?0x2a5755:green,[0,.034,0],pt(2.171,i,.034),pt(2.171,i+1,.034));
    q('brass',i%2?gold:cream,pt(2.17,i,.034),pt(2.39,i,.034),pt(2.39,i+1,.034),pt(2.17,i+1,.034));
    if(i%4===0){
      const tip=pt(i%8===0?2.16:1.54,i,.038);
      t('brass',gilt,[0,.038,0],tip,pt(.74,i+2,.038));
      t('brass',0xaa672e,[0,.038,0],pt(.74,i-2,.038),tip);
    }
  }
  // Beamed ceiling. Chain suspension points land directly on the beams.
  for(const z of [-4.30,-2.13,0,2.13,4.30]){
    wood(mahogany,0,4.651,z,17.24,.295,.29);
    if(full)trim(gold,0,4.507,z,17.12,.042,.10);
  }
  for(const x of [-7.95,-3.45,3.45,7.95]){
    wood(oak,x,4.674,0,.23,.228,11.5);
  }
  for(const x of [-4.96,4.96])for(const z of [-2.13,2.13]){
    r('iron',iron,[x,4.57,z],[x,3.988,z],.023,4);
    lantern(x,3.635,z);
  }
  const links=full?16:8;
  for(let i=0;i<links;i++){
    const station=a=>[1.149*cos(a*tau/links),3.796,1.149*sin(a*tau/links)];
    const p=station(i),u=station(i+1);
    r('brass',gold,p,u,.069,5);
    if(i%(links/4)===0){
      r('brass',gilt,[0,4.565,0],p,.029,4);
      disc('light',0xffd173,p[0],3.846,p[2],.068,.189,.04,6);
    }
  }
  r('brass',gold,[0,4.55,0],[0,3.795,0],.041,6);lantern(0,3.423,0);

  // Four concessions and a long counting desk. Preserve the clear aisle
  // behind the desk for the shopkeeper and the public floor in front.
  for(const s of sides)for(const z of [-2.6,1.4]){
    const x=s*7.50,col=(z>0?(s>0?pine:wine):(s>0?0x204969:saffron));
    wood(mahogany,x,.53,z,1.378,1,3.05);
    wood(oak,x,1.051,z,1.5,.11,3.18);
    b('velvet',col,s*6.785,.745,z,.066,.72,2.64);
    for(const v of [.46,.98])trim(gold,s*6.751,v,z,.043,.045,2.63);
    if(full)for(let i=-2;i<=2;i++)trim(gold,s*6.758,.724,z+.50*i,.062,.178,.178,0,.785);

    // Pleated dye samples on the wall, with a woven gold selvedge.
    const cloth=(i,h)=>[s*(8.226+.102*cos(i*.91+.28*h)),h,z+1.38*s*(2*i/18-1)];
    const step=low?3:1;
    for(let i=0;i<18;i+=step){
      for(const [a,e,c] of [[1.05,1.42,col],[1.42,1.53,gilt],[1.53,3.8,col],[3.8,3.93,gold],[3.93,4.19,col]])
        q('velvet',c,cloth(i,a),cloth(i+step,a),cloth(i+step,e),cloth(i,e));
    }
    r('brass',gold,[s*8.24,4.19,z-1.58],[s*8.24,4.19,z+1.58],.05,6);
    for(let i=0;i<3;i++){
      const v=z+.94*(i-1);
      if(z<0&&s<0)chest(x,1.107,v,.886);
      else if(z>0&&s>0)silks(x,1.107,v);
      else{
        vessel(x+s*.134,1.107,v,.724+.173*i,[pine,0x1d637b,rust][i]);
        if(full)vessel(x-s*.427,1.107,v,.329,oak,[cream,saffron,red][i]);
      }
    }
  }
  wood(mahogany,0,.54,-3.55,10.21,1.025,1.465);
  wood(oak,0,1.074,-3.55,10.395,.119,1.524);
  for(const y of [.135,.981])trim(gold,0,y,-2.784,10.221,.079,.109);
  for(let j=-3;j<=3;j++){
    const x=j*1.424;
    wood(dark,x,.555,-2.778,1.308,.717,.132);
    b('velvet',wine,x,.555,-2.694,1.187,.609,.076);
    diamond(gold,x,.56,-2.649,.333,.273);diamond(red,x,.56,-2.641,.243,.197);
    if(full)diamond(cream,x,.56,-2.630,.109,.112);
  }
  scales(-2.53,1.138,-3.41,.391);
  // Scales, calibration weights and fresh stacks of doubloons.
  if(full)for(const s of sides){
    const a=s*1.148;
    wood(dark,a,1.172,-3.33,.879,.067,.542);
    for(let i=0;i<4;i++){
      const x=a+(i-1.5)*.186,h=.078+.046*((i+(s+1)*2)%5);
      const y=1.206,z=-3.33;
      if(s<0){
        disc('brass',0x845120,x,y,z,.084,.021,.081);
        disc('brass',gold,x,y+.021,z,.077,h-.021,.052);
        disc('brass',gilt,x,y+h,z,.061,.015,.056);
        disc('brass',0x9c6c31,x,y+h+.015,z,.019,.032,.027);
        disc('brass',gold,x,y+h+.047,z,.034,.027,.027);
        if(full){
          panel('iron',iron,x,y+.51*h,z+.073,.061,.035);
          // One to four stamped brass strokes, in ascending order of mass.
          for(let j=0;j<=i;j++)panel('brass',gilt,x+(j-i*.5)*.013,y+.51*h,z+.075,.006,.022);
        }
      }else{
        const n=full?Math.round(h/.026):1;
        for(let j=0;j<n;j++){
          const a=x+.004*Math.sin(2*j);
          disc('brass',j%2?gold:0xd1903d,a,y+j*h/n,z,.076,h/n,.077,full?10:7);
          if(full)disc('brass',0x936126,a,y+j*h/n,z,.078,.006,.079,10);
        }
        if(full)disc('brass',gilt,x,y+h,z,.059,.004,.059);
      }
    }
  }
  chest(3.91,1.14,-3.45,1.24);
  silks(-4.15,1.14,-3.42);
  for(let i=0;i<4;i++){
    const yaw=.082*Math.sin(i*2.06);
    b('cloth',i%2?wine:green,2.19,1.198+.138*i,-3.51,.97,.139,.65,yaw);
    b('cloth',cream,2.19,1.198+.138*i,-3.51,.96,.09,.658,yaw);
  }
  panel('wood',mahogany,0,2.427,-5.456,16.94,4.78);
  wood(green,0,2.78,-5.346,5.68,3.405,.134);
  for(const s of sides){
    wood(oak,2.805*s,2.76,-5.134,.26,3.668,.31);
    trim(gold,0,3.17+s*.751,-5.211,4.903,.078,.108);
    for(let i=0;i<3;i++){
      const x=s*(3.433+1.826*i),c=[wine,0x184967,saffron][i];
      b('velvet',c,x,2.637,-5.333,1.58,3.628,.116);
      for(const y of [1.15,1.38,3.90,4.12])panel('cloth',gold,x,y,-5.264,1.58,.068);
      diamond(gold,x,2.641,-5.256,.661,1.02);
      diamond(c,x,2.641,-5.242,.532,.83);
      if(full)diamond(cream,x,2.641,-5.234,.205,.411);
    }
  }
  P.sign('TRADE',0,3.19,-5.255,4.32,1.18,0xffda8c,0x15443f);
}
