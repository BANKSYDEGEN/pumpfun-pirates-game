// Masonry, lantern frames and roofs share the stair survey. All heights are
// local to the lighthouse root. The clear gallery starts at the lantern wall.
const TAU = Math.PI * 2;
const polar = (a, r, y, u = 0) =>
  [Math.cos(a)*r - Math.sin(a)*u, y, -Math.sin(a)*r - Math.cos(a)*u];
const seed = n => { const f = Math.sin(78.233*n + 13.8)*43758.5453; return f - Math.floor(f); };

export function buildBeaconArchitecture(P, d) {
  const {height,low,far,stone,yaw,y0,R0,R1,floor,RL,Rg} = d;
  const medium=!!d.mid, fine = !far && !low && !medium, n = far ? 12 : medium ? 18 : low ? 22 : 44;
  const iron = 0x253338, trim = stone ? 0x115357 : 0x233d42;
  const chalk = 0xf3e7ce, ochre = 0xc9a270, brick = 0xa7372a;
  const dress = stone ? 0xecd0a0 : 0xcbbb9f, gold = 0xe1ac53;
  const roof = stone ? 0xa34f31 : 0x39837a, seam = stone ? 0xca7140 : 0x68a791;
  const toe = y0 + 1.7, crown = toe + height;
  const rAt = y => R0+(R1-R0)*Math.min(1,Math.max(0,(y-toe)/height));
  const face = (a,r,y,u,w,h,t,k,c) => P.box(k,c,...polar(a,r,y,u),t,h,w,a);

  const openings=emit=>{
    const faces=stone?3:4;
    for(let row=0;row<3;row++)for(let i=0;i<faces;i++){
      if(!fine && i%2)continue;
      const a=yaw+(i+(row%2?.5:0))*TAU/faces;
      const start=toe+[.237,.455,.66][row]*height;
      emit(a,start,stone?.53:.61,stone?.82:1.02,false,(i+row)%3===0);
    }
  };

  // Revolve successive segments of the section, including real soffits
  // and drip edges. Repeating sectors share precisely the same vertices.
  function strip(kind, c, y, r, Y, R, count=n, variation=0, shift=yaw) {
    const step=TAU/count;
    for(let i=0; i<count; i++) {
      const a=shift+i*step,b=a+step;
      const tone=1-variation*seed(i+Math.floor(y*8));
      P.quad(kind,c,polar(a,r,y),polar(b,r,y),polar(b,R,Y),polar(a,R,Y),tone);
    }
  }
  function lid(kind,c,y,r,up=true,count=n){
    for(let i=0;i<count;i++){
      const a=yaw+i*TAU/count;
      const p=polar(a,r,y), q=polar(a+TAU/count,r,y);
      P.tri(kind,c,[0,y,0],up?p:q,up?q:p);
    }
  }
  // A course has a dressed face, darker lower bevel and an exposed
  // upper arris. A continuous backup shows through the raked joints.
  function course(y,Y,r,R,c,count,index) {
    // Keep this inner backing on one grid, even though every other
    // course is offset half a stone. Sky cannot leak through the joints.
    strip('stone',0x695d51,y,r-.054,Y,R-.054,n);
    const a0=yaw+index*Math.PI/count;
    for(let i=0;i<count;i++){
      const a=a0+i*TAU/count+.008/r, b=a0+(i+1)*TAU/count-.008/r;
      const v=seed(i+index*133), l=r+.008+v*.016, h=R+.003+.016*v;
      const p=polar(a,l,y+.018), q=polar(b,l,y+.018);
      const t=polar(a,h,Y-.021), u=polar(b,h,Y-.021);
      P.quad('stone',c,p,q,u,t,.79+.21*v);
      P.quad('stone',c,t,u,polar(b,R-.07,Y),polar(a,R-.07,Y),.92+.08*v);
      if(fine) P.quad('stone',c,polar(a,r-.07,y),polar(b,r-.07,y),q,p,.64);
    }
  }

  if(y0>0){
    if(far){
      strip('stone',0x968068,-.32,4.6,y0,4.17);
      strip('stone',dress,y0,4.17,y0,R0+1.26);
    }
    else {
      const levels=[-.32,.08,.43,.84,y0];
      for(let i=0;i<4;i++){
        const a=levels[i],b=levels[i+1],r=4.6-i*.112;
        const c=[0x655f50,0x9d8469,0xb29a76,0xcfb890][i];
        if(fine)course(a,b,r,r-.09,c,32,i);
        else strip('stone',c,a,r,b,r-.09,n,.14);
        strip('stone',c,b,r-.09,b,i===3?R0+1.24:r-.155);
      }
    }
  }
  if(far) {
    strip('stone',dress,y0,R0+1.28,toe,R0);
  } else {
    // Deeply battered splash course and a rolled limestone water table.
    const foot=R0+1.26;
    strip('stone',0x665e50,y0-.04,foot,y0+.21,foot-.02);
    for(let i=0;i<3;i++) {
      const s=y0+.21+i*.38, t=s+.38, r=foot-.02-i*.195;
      const col=stone?[0x99846a,0xa99070,0xc19e73][i]:[0x83796b,0x958876,0xb3a38a][i];
      if(fine)course(s,t,r,r-.195,col,32,i);
      else strip('stone',col,s,r,t,r-.195,n,.17);
    }
    strip('shadow',0x685946,y0+1.35,R0+.59,y0+1.41,R0+.74);
    strip('stone',dress,y0+1.41,R0+.74,y0+1.55,R0+.74);
    strip('stone',dress,y0+1.55,R0+.74,toe,R0+.33);
    strip('stone',dress,toe,R0+.33,toe,R0-.07);
  }
  if(stone) {
    // Alternating courses read as sawn stone at stair distance. Smaller
    // blocks near the lantern keep the scale consistent despite taper.
    const rows=far?2:medium?9:low?16:27;
    for(let i=0;i<rows;i++) {
      const y=toe+i*height/rows, t=toe+(i+1)*height/rows;
      const c=[ochre,0xc8a878,0xc09b69,0xd0ad7b,0xc7a272][i%5];
      if(fine)course(y,t,rAt(y),rAt(t),c,i<12?22:18,i);
      else strip('stone',c,y,rAt(y),t,rAt(t),n,.16,yaw);
    }
  } else {
    // Oxblood daymarks brushed over chalkwash. The short darker strips
    // below the joints and cornice anchor the caps in indirect light.
    const limits=[0,.19,.39,.61,.81,1];
    for(let i=0;i<5;i++) {
      const y=toe+height*limits[i], t=toe+height*limits[i+1];
      strip('paint',i%2?brick:chalk,y,rAt(y),t,rAt(t),n,far?0:.058);
    }
  }
  if(!far) {
    for(const f of stone?[.32,.72]:[.19,.81]){
      const y=toe+height*f,r=rAt(y);
      strip('iron',iron,y-.087,r-.06,y-.064,r+.051);
      strip('iron',trim,y-.064,r+.051,y+.064,r+.048);
      if(fine)strip('brass',gold,y-.032,r+.054,y-.01,r+.053);
      strip('iron',iron,y+.064,r+.048,y+.086,r-.06);
    }

    // Clockwise tangent and height form the local plane of the masonry.
    // The recessed fanlight, stone arch and intrados follow the taper.
    function opening(a,sill,width,h,door,lit) {
      const w=width/2, t=door?.245:.126, spring=sill+h, mid=sill+h*.5;
      const reveal=stone?.12:.102;
      const uv=(x,y,z)=>polar(a,rAt(y)+z,y,x);
      const rect=(x,y,z,b,l,th,kind,c)=>face(a,rAt(y)+z,y,x,b,l,th,kind,c);
      const edge=door?trim:iron;
      const glass=lit?0xffbd5d:0x25454d;
      const splits=door?7:3;
      const mould=stone?0xf0d5aa:0xf4dfb9;
      rect(0,mid,.028,width+.09,h+.04,.112,'shadow',0x382820);
      if(door){
        const c=stone?0x264e4d:0x6a3823;
        for(let i=0;i<splits;i++){
          rect(-w+(i+.5)*width/splits,mid,.082,width/splits-.013,h,.058,'wood',i%2?c:stone?0x325c55:0x774227);
        }
        for(const f of [.17,.81]) {
          const y=sill+h*f;
          rect(-w*.44,y,.14,w*1.24,.092,.061,'iron',iron);
          if(fine)for(let j=0;j<3;j++)rect(w*(-.8+.38*j),y,.183,.038,.038,.025,'brass',gold);
        }
        rect(w*.61,sill+h*.47,.15,.14,.31,.078,'iron',iron);
        rect(w*.61,sill+h*.47,.202,.095,.12,.07,'brass',gold);
      } else {
        rect(0,mid,.074,width-.055,h-.065,.038,lit?'light':'window',glass);
        rect(0,mid,.12,.058,h,.075,'iron',edge);
        for(const f of fine?[.33,.66]:[.55])rect(0,sill+h*f,.126,width,.048,.068,'iron',edge);
      }
      for(const side of [-1,1]){
        const x=side*(w+t*.5), cuts=fine?(door?5:3):1;
        for(let j=0;j<cuts;j++){
          const yy=sill+h*(j+.5)/cuts;
          rect(x,yy,.088,t,h/cuts-.008,.25,'stone',j%2?mould:dress);
        }
        if(fine || door)rect(side*(w-.012),mid,.136,.055,h,.07,'iron',edge);
        rect(x,spring-.045,.128,t+.073,.094,.265,'stone',dress);
      }
      rect(0,sill-.09,.123,width+t*2+.15,.18,.36,'stone',dress);
      rect(0,spring,.136,width,.067,.088,'iron',edge);
      const pieces=fine?(door?11:7):medium?3:5;
      const arch=(angle,r,z)=>uv(Math.cos(angle)*r,spring+Math.sin(angle)*r,z);
      for(let i=0;i<pieces;i++){
        const s=Math.PI*i/pieces,b=Math.PI*(i+1)/pieces;
        const key=i===(pieces-1)/2, rr=w+t+(key?.066:0), z=key?.251:.208;
        const p=arch(s,rr,z), q=arch(b,rr,z), u=arch(s,w,z), v=arch(b,w,z);
        const colour=key?mould:i%2?dress:mould;
        P.tri(lit||door?'light':'window',lit||door?0xffc16f:glass,uv(0,spring,.083),arch(s,w,.083),arch(b,w,.083));
        P.quad('stone',colour,p,q,v,u);
        P.quad('stone',colour,p,arch(s,rr,-.24),arch(b,rr,-.24),q,.88);
        P.quad('stone',dress,u,v,arch(b,w,.068),arch(s,w,.068),.54);
        if((fine||door)&&i>0&&i%2)P.rod('iron',edge,uv(0,spring,reveal),arch(s,w,reveal),.018,4);
      }
    }
    opening(yaw,toe+.048,1.26,1.81,true,true);
    // Short threshold laid entirely within the solid buffer of the base.
    for(let i=0;i<4;i++){
      const level=y0+.19+i*.39;
      face(yaw,R0+.718-i*.12,level,0,1.82-i*.06,.395,.968,'stone',i%2?dress:0xb3a382);
    }
    openings(opening);
  } else {
    // Keep the same door and window positions across the distance switch.
    // Flat insets read at sea without the close dressing, glass or hardware.
    function opening(a,sill,width,h,door,lit){
      const w=width*.5, top=sill+h;
      // The taper is a tangent plane outside the faceted shaft.
      const uv=(u,y)=>polar(a,rAt(y)+.063,y,u);
      const color=door?(stone?0x264e4d:0x6a3823):lit?0xffbd5d:0x25454d;
      const kind=door?'wood':lit?'light':'window';
      P.quad(kind,color,uv(-w,sill),uv(w,sill),uv(w,top),uv(-w,top));
      const arch=i=>uv(Math.cos(i*Math.PI/3)*w,top+Math.sin(i*Math.PI/3)*w);
      for(let i=0;i<3;i++)P.tri(kind,door?0xffc16f:color,uv(0,top),arch(i),arch(i+1));
    }
    opening(yaw,toe+.048,1.26,1.81,true,true);
    openings(opening);
  }

  // Cornice and curved cantilevers below the balcony. The gallery has
  // continuous caps on both sides, including the spiral's final approach.
  if(!far){
    const count=fine?16:medium?7:10;
    for(let i=0;i<count;i++){
      const a=yaw+(i+.5)*TAU/count;
      const outline=[[R1-.08,crown-1.28],[R1+.18,crown-1.28],[R1+.22,crown-.95],
        [R1+.42,crown-.69],[R1+.79,crown-.51],[R1+.87,crown-.14],[R1-.08,crown-.14]];
      const edge=(j,sign)=>polar(a,outline[j][0],outline[j][1],sign*.137);
      for(let j=0;j<outline.length-1;j++){
        P.quad('stone',dress,edge(j,-1),edge(j,1),edge(j+1,1),edge(j+1,-1),.87);
        if(j>0){
          P.tri('stone',dress,edge(6,-1),edge(j-1,-1),edge(j,-1));
          P.tri('stone',dress,edge(6,1),edge(j,1),edge(j-1,1));
        }
      }
    }
    strip('stone',dress,crown-1.39,R1+.02,crown-1.28,R1+.241);
    strip('stone',dress,crown-1.28,R1+.241,crown-1.18,R1+.237);
    strip('stone',dress,crown-1.18,R1+.237,crown-1.12,R1+.00);
  }
  lid('iron',iron,floor-.32,Rg,false);
  strip('iron',trim,floor-.32,Rg,floor,Rg);
  if(!far)strip('brass',gold,floor-.13,Rg+.013,floor-.071,Rg+.013);
  lid('slate',0x8a8477,floor,Rg);
  // A weatherproof sill below the rotating Fresnel assembly.
  strip('iron',trim,floor,RL,floor+.70,RL);
  lid('iron',iron,floor+.70,RL);
  if(!far){
    strip('iron',iron,floor+.024,RL+.069,floor+.145,RL+.067);
    strip('brass',gold,floor+.583,RL+.046,floor+.658,RL+.045);
    strip('iron',iron,floor+.658,RL+.045,floor+.725,RL);
    const posts=fine?12:8;
    for(let i=0;i<posts;i++){
      const a=yaw+(i+.5)*TAU/posts;
      face(a,RL,floor+1.85,0,.088,2.33,.108,'iron',iron);
      if(fine){
        for(const y of [.775,2.907])face(a,RL,floor+y,0,.132,.15,.156,'brass',gold);
        P.rod('iron',trim,polar(a,RL+.012,floor+2.94),polar(a+TAU/posts,RL+.012,floor+2.43),.023,4);
      }
    }
    if(fine)strip('iron',trim,floor+2.395,RL+.013,floor+2.458,RL+.013);
  } else for(let i=0;i<6;i++){
    face(yaw+i*TAU/6,RL,floor+1.85,0,.116,2.31,.11,'iron',iron);
  }
  lid('iron',iron,floor+3,RL+.184,false);
  strip('iron',iron,floor+3,RL+.184,floor+3.24,RL+.184);
  if(!far){
    strip('brass',gold,floor+3.106,RL+.191,floor+3.16,RL+.191);
    strip('copper',roof,floor+3.24,RL+.184,floor+3.30,RL+.342);
  }
  const base=floor+(far?3.24:3.30), over=RL+(far?.178:.342);
  const rise=stone?2.67:2.03;
  // The two daymarks can be identified by silhouette at sea. Both the
  // raised battens and rolled eave lip follow the roof's spun profile.
  const profile=stone
    ? [[1,0],[.91,.065],[.76,.19],[.143,1]]
    : far?[[1,0],[.82,.14],[.58,.78],[.16,1]]
    : [[1,0],[.976,.069],[.862,.15],[.802,.282],[.766,.506],[.688,.694],[.555,.837],[.328,.952],[.164,1]];
  for(let j=1;j<profile.length;j++){
    const [r,y]=profile[j-1], [R,Y]=profile[j];
    strip('copper',roof,base+y*rise,r*over,base+Y*rise,R*over,n,.148);
    if(fine)for(let i=0;i<11;i++){
      const a=yaw+i*TAU/11;
      const q=(r,y,da)=>polar(a+da*.027/(over*r),r*over+(da?-.009:.024),base+rise*y+(da?-.012:.017));
      P.quad('copper',seam,q(r,y,-1),q(r,y,0),q(R,Y,0),q(R,Y,-1));
      P.quad('copper',seam,q(r,y,0),q(r,y,1),q(R,Y,1),q(R,Y,0));
    }
  }
  const tip=base+rise, stem=profile[profile.length-1][0]*over;
  strip('iron',iron,tip,stem,tip+.284,stem,12);
  if(!far)for(let j=0;j<3;j++) strip('brass',gold,tip+j*.084,stem+.021,tip+j*.084+.035,stem+.021,12);
  strip('copper',roof,tip+.284,stem+.052,tip+.464,.087,12);
  const cap=tip+.464, angle=yaw+(stone?1.24:1.02);
  P.rod('brass',gold,[0,cap-.012,0],[0,cap+1.486,0],.048,6,.029);
  if(!far){
    const profileBall=[[.032,0],[.128,.066],[.156,.146],[.128,.225],[.032,.292]];
    for(let j=1;j<profileBall.length;j++){
      const [r,y]=profileBall[j-1],[R,Y]=profileBall[j];
      strip('brass',gold,cap+y,r,cap+Y,R,12);
    }
    for(const a of [angle,angle+Math.PI/2]) {
      P.rod('iron',trim,polar(a,-.505,cap+.53),polar(a,.505,cap+.53),.022,5);
      for(let i=-1;i<=1;i+=2)P.rod('brass',gold,polar(a,.504*i,cap+.5),polar(a,.504*i,cap+.633),.038,5);
    }
  }
  const vane=cap+1.019;
  P.rod('brass',gold,polar(angle,-.91,vane),polar(angle,.87,vane),.049,5);
  P.rod('brass',gold,polar(angle,.72,vane),polar(angle,1.138,vane),.164,5,.003);
  // A swallowtail of weathered brass cut from sheet, visible on either tack.
  const tail=[[-.35,0],[-1.08,.27],[-.896,.013],[-1.08,-.223]];
  const flags=tail.map(([r,h])=>polar(angle,r,vane+h));
  for(let j=1;j<3;j++){
    P.tri('brass',gold,flags[0],flags[j],flags[j+1]);
    P.tri('brass',gold,flags[0],flags[j+1],flags[j]);
  }
  return cap+1.486;
}
