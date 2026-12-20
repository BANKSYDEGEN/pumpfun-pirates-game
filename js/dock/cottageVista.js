// Two bearings from the island. Paths are in the same 4:3 space at both
// resolutions and use local seeds, so coming home never reshuffles the bay.
export function paintHarbor(ctx,w,h,side=0) {
  const east=!!(side&1), horizon=401, sun=east?399:676;
  let seed=east?39538:69338;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const {sin,PI}=Math;
  ctx.save();
  ctx.scale(w/1024,h/768);
  ctx.lineJoin=ctx.lineCap='round';
  function gradient(x,y,a,b,...colors) {
    const g=ctx.createLinearGradient(x,y,a,b);
    colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
    return g;
  }
  function glow(x,y,r,core,mid) {
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,core);g.addColorStop(.29,mid);g.addColorStop(1,'#fff7cf00');
    rect(g,x-r,y-r,r*2,r*2);
  }
  function rect(color,x,y,a,b) {ctx.fillStyle=color;ctx.fillRect(x,y,a,b);}
  function oval(color,x,y,a,b) {
    ctx.beginPath();ctx.ellipse(x,y,a,b,0,0,PI*2);fill(color);
  }
  function fill(color) {ctx.fillStyle=color;ctx.fill();}
  function trace(coords) {
    ctx.beginPath();ctx.moveTo(coords[0],coords[1]);
    for(let i=2;i<coords.length;i+=2)ctx.lineTo(coords[i],coords[i+1]);
  }
  function poly(color,...coords) {trace(coords);fill(color);}
  function line(color,width,...coords) {
    trace(coords);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  function local(x,y,s,flip=false) {ctx.save();ctx.translate(x,y);ctx.scale(flip?-s:s,s);}

  rect(gradient(0,0,0,416,'#2384bd','#70c8ee','#bbebf0','#feedd1'),0,0,1024,405);
  glow(sun,229,425,'#fffabde6','#fffad672');
  function cloud(x,y,s) {
    local(x,y,s);
    for(let pass=0;pass<3;pass++){
      ctx.beginPath();ctx.moveTo(-177,4);
      for(let i=0;i<15;i++){
        const u=(i-7)/7,r=1-u*u,v=18+pass*13;
        const dx=(i-7)*24,dy=-(57-pass*20)*r-rand()*v*r+pass*3;
        ctx.bezierCurveTo(dx-17,dy-7,dx+12,dy-4,dx+20,dy+13*r);
      }
      ctx.quadraticCurveTo(93,17,-177,4);
      fill(['#fffbefc9',gradient(0,-58,0,15,'#fffbeed9','#d5e7e8ca'),'#b5d3df5c'][pass]);
    }
    for(let i=0;i<8;i++) oval('#fffdf391',rand()*400-206,rand()*19-2,10+rand()*53,.3+rand()*2);
    ctx.restore();
  }
  cloud(91,187,1.4);cloud(460,306,.69);cloud(879,211,1.18);cloud(720,330,.51);
  glow(sun,229,156,'#fffefa','#fff9c981');
  oval('#fffff6',sun,229,24,24);
  // Layered volcanic ridges. Cliff faces and the tree line share one contour.
  function ridge(points,shade,light,rough) {
    const row=[];
    for(let i=2;i<points.length;i+=2) {
      const ax=points[i-2], ay=points[i-1], bx=points[i], by=points[i+1];
      const n=Math.ceil((bx-ax)/7);
      for(let j=0;j<n;j++) row.push(ax+j/n*(bx-ax),ay+j/n*(by-ay)+(rand()-.5)*rough);
    }
    const end=points.length-2, y=points[end+1];
    poly(shade,...row,points[end],y,points[0],y);
    if(light)for(let i=2;i<row.length-4;i+=2){
      const x=row[i],z=row[i+1];
      if(rand()>.4)poly(light,x,z,row[i+2],row[i+3],x-6-rand()*16,z+(y-z)*rand());
      oval(rand()>.5?'#d0dc7061':'#1b625967',x,z,3+rand()*6,1+rand()*4);
    }
  }
  ridge([0,297,98,337,171,275,213,311,253,325,360,379,446,349,545,386,568,404],
    gradient(0,291,0,404,'#78a5b6','#c0d7cf'),null,7);
  ridge([444,404,546,363,594,358,678,314,744,344,786,330,878,238,966,306,1028,404],
    gradient(0,249,0,404,'#80a8b6','#cddbd1'),null,6);
  ridge([0,264,43,270,74,322,131,316,199,366,277,383,307,405],'#528d99',null,6);
  ridge([680,405,760,373,815,352,890,353,966,293,1025,405],'#609596',null,5);
  const sea=gradient(0,horizon,0,768,'#4b99b5','#169aba','#14b7b9','#59cfbd','#2fa7ac');
  rect(sea,0,horizon,1024,368);
  glow(sun,403,263,'#ffeeafaa','#ffefb55f');
  // Batch the small sea marks by pigment. Fewer state changes and fills
  // on mobile, without introducing a second canvas or a texture dependency.
  const inks=['#0255812e','#b1ffef52','#fff9c829','#03517832','#fffee795','#fffff8'];
  const marks=inks.map(()=>[]);
  for(let i=0;i<350;i++) {
    const x=rand()*1024,v=rand(),y=horizon+v*361,l=(.3+v)*rand()*89+3;
    marks[i%4].push([x,y,x+l*.5,y-v*(3+rand()*4),x+l,y,x+l*.33,y+rand()*v*3]);
  }
  for(let i=0;i<165;i++){
    const v=rand(),x=sun+(rand()-rand())*(65+v*146),y=horizon+v*361;
    const r=rand()*18+1,t=.5+v*1.7;
    marks[i%3?4:5].push([x-r,y,x,y-t,x+r,y,x,y+t]);
  }
  marks.forEach((paths,i)=>{
    ctx.beginPath();
    for(const p of paths) {
      ctx.moveTo(p[0],p[1]); ctx.lineTo(p[2],p[3]); ctx.lineTo(p[4],p[5]); ctx.lineTo(p[6],p[7]); ctx.closePath();
    }
    fill(inks[i]);
  });
  function palm(x,y,s) {
    local(x,y,s);
    const bend=rand()*42-21;
    poly('#6b533c',-3,0,bend-1,-67,bend+2,-67,3,0);
    ctx.translate(bend,-67);
    for(let i=-4;i<=4;i++){
      const a=i*.43;
      ctx.save();ctx.rotate(a);
      const r=23+rand()*17;
      ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(-9,-r*.74,11,-r);
      ctx.quadraticCurveTo(3,-r*.4,0,0);fill(i%2?'#2b6952':'#438458');ctx.restore();
    }
    ctx.restore();
  }
  function port() {
    ridge([510,458,565,425,625,411,679,327,722,307,745,324,775,268,824,264,844,302,896,227,948,194,1029,230,1034,458],
      gradient(702,287,743,455,'#467e6c','#31775c','#27635b'),'#b3d37b62',13);
    for(let r=0;r<4;r++)for(let i=0;i<8;i++){
      const x=613+53*i-r*13+rand()*10,y=388+17*r-sin(i*.4)*34*(1-r/3);
      const b=10+rand()*20,d=9+rand()*22;
      rect('#d7be92',x,y-d,b+11,d);
      rect('#fff0cc',x,y-d,b,d);
      poly(i%2?'#c66539':'#a64432',x-3,y-d,x+8,y-d-10,x+b+5,y-d-10,x+b+14,y-d);
      for(let j=3;j<b-2;j+=7)rect('#386364',x+j,y-d+3,3,6);
      if(i%3===1) palm(x-2,y,.34+r*.076);
    }
    rect('#e8debd',745,315,22,73);rect('#b89366',764,315,8,73);
    poly('#ba5637',740,316,757,294,777,316);
    oval('#4b5352',755,327,4,7);
    for(let i=0;i<32;i++) {
      const x=565+i*15;
      oval(i%2?'#649351':'#306e55',x,441-rand()*13,6+rand()*18,5+rand()*9);
    }
    poly('#72674b',506,454,586,427,660,447,885,434,1028,420,1028,456);
    poly('#f5d090',512,455,745,439,1024,451,1024,462,808,456,657,467);
    for(let i=0;i<3;i++)palm(880+i*47,444,.9+rand()*.65);
  }
  function beacon(){
    ridge([-18,264,7,261,60,318,108,313,150,352,206,355,306,390,382,457],
      gradient(0,300,0,460,'#487a48','#497c61','#435b51'),'#f1d3936e',12);
    local(238,388,1);
    poly('#624a36',-36,9,-29,-13,29,-13,37,9);
    poly(gradient(-23,0,22,0,'#927965','#e1cfab','#fff5cd'),-26,0,-14,-130,14,-130,26,0);
    for(let i=0;i<2;i++){
      const r=18+i*5,y=-104+i*54;
      poly('#ad4134',-r,y,r,y,r+2,y+20,-r-2,y+20);
      rect('#243e43',5,y+9,5,8);
    }
    rect('#3a4547',-22,-136,44,8);rect('#f9db80',-12,-164,24,28);
    for(const x of [-14,4,12])rect('#455051',x,-163,3,30);
    poly('#8c4037',-21,-162,0,-180,20,-162);
    line('#4c4c40',2,0,-176,0,-189);glow(4,-151,35,'#fff6ae','#fff69355');
    ctx.restore();
    ridge([-6,417,71,381,128,398,223,370,259,403,330,397,410,467],
      gradient(0,383,0,466,'#645f42','#445959','#224858'),'#e9bc7d76',16);
    for(const [x,y] of [[52,394],[84,398],[153,396],[325,428]])palm(x,y,1.12);
  }
  if(east)beacon();else port();
  // A broken waterline below the headland, with ribbons of reflected colour.
  local(east?0:1024,0,1,!east);
  const shore=east?466:458;
  poly('#15575f88',0,shore-8,130,shore-3,406,shore-3,445,shore+3,247,shore+14,325,shore+18,0,shore+34);
  for(let i=0;i<47;i++){
    const u=rand(),x=rand()*(431-u*80);
    poly(['#9cffe967','#77dab485','#205d6897','#fff7bb6e'][i%4],x,shore+u*37,x+7,shore+u*37-3,x+rand()*87,shore+u*37-1,x+22,shore+u*38);
  }
  line('#fff5d3a1',2,0,shore-6,80,shore,130,shore-4,210,shore,270,shore-3,371,shore+1,461,shore);
  ctx.restore();
  function frigate(x,y,s,flip) {
    local(x,y,s,flip);
    const rope='#443527', rail='#ecc878',red='#aa3929';
    for(let i=0;i<36;i++)rect(i%3?'#20444c70':'#fff9e67a',rand()*200-125,rand()*29-2,rand()*45+3,rand()*2+1);
    oval('#ecfff3cf',2,0,157,3);
    const masts=[[-86,-185,.7],[-14,-286,1],[69,-232,.84]];
    line(rope,3,-126,-84,-86,-185,-14,-286,69,-232,170,-71);
    line(rope,4,85,-35,187,-77);
    line(rope,1.8,109,-12,173,-72);
    for(const [u,v,k] of masts) {
      line(rope,5*k,u,-36,u,v);
      poly(red,u,v,u-28*k,v-2,u-51*k,v+9,u-23*k,v+7,u,v+14);
      for(const a of [-1,1])line(rope,1.6,u+a*48*k,-30,u,v+22);
      for(const d of [-1,0,1])line(rope,1.25,u+d*18,-28,u,v+64);
      rect(rope,u-9,v+81*k,18,5);
    }
    for(const [u,v,k] of masts) {
      local(u,v,k);
      for(const [yy,r,d] of [[23,25,48],[82,36,58],[155,47,66]]) {
        const left=-r*.92,right=r*1.04;
        line(rope,3,-r-3,yy+3,r+7,yy-6);
        ctx.beginPath();ctx.moveTo(left,yy+4);
        ctx.lineTo(right,yy-5);
        ctx.quadraticCurveTo(right+19,yy+d*.48,right+6,yy+d-5);
        ctx.quadraticCurveTo(9,yy+d-11,left-6,yy+d+5);
        ctx.quadraticCurveTo(left+12,yy+.52*d,left,yy+4);
        fill(gradient(left,yy,right+8,yy+d*.38,'#b49063','#f1d6a3','#fff9dd','#fff0bb'));
        for(let col=0;col<5;col++){
          const t=col/5,xx=t*r*2+left;
          ctx.beginPath();ctx.moveTo(xx,yy+4-t*9);
          ctx.quadraticCurveTo(xx+15,yy+d*.5,xx+t*11-6,yy+d+4-t*13);
          ctx.strokeStyle='#9c7d5359';ctx.lineWidth=.85;ctx.stroke();
        }
      }
      ctx.restore();
    }
    line(rope,1.2,69,-221,163,-70);
    poly('#f9e4b4',110,-166,162,-76,100,-58);
    poly('#f1ce94',136,-119,181,-77,133,-64);
    line(rope,1.4,-86,-185,-146,-64,-123,-63);
    poly('#ffe5af',-112,-128,-144,-65,-103,-63);
    poly(gradient(0,-73,0,0,'#612e20','#5e3522','#241e1e'),-136,-72,-95,-65,-84,-51,6,-42,130,-51,103,-12,69,1,-84,2,-119,-16);
    line(rail,4,-135,-69,-97,-62,-85,-48,6,-40,127,-49);
    line(rail,4,-124,-39,-81,-29,5,-23,118,-34);
    for(let i=0;i<13;i++)rect('#151e20',-97+i*15,-23+sin(i*.25)*5,7,6);
    for(let i=0;i<5;i++)rect(rail,-126+i*8,-59+i*.85,5,11);
    line('#eaffef',3,-161,-2,-118,-1,-51,4,84,1,113,-10,125,-3,158,0);
    ctx.restore();
  }
  if(east)frigate(663,503,.77,true);
  else frigate(363,544,1.09,false);
  frigate(east?495:141,429,.25,!east);
  for(let i=0;i<6;i++) {
    local((east?466:584)+rand()*133,125+rand()*140,.4+rand()*.68);
    ctx.rotate(rand()*.4-.2);
    ctx.beginPath();ctx.moveTo(-19,-6);
    ctx.quadraticCurveTo(-7,-9,0,0);ctx.quadraticCurveTo(6,-10,22,-7);
    ctx.quadraticCurveTo(5,-6,0,5);ctx.quadraticCurveTo(-6,-6,-19,-6);
    fill(i%2?'#3a6574':'#fffdf3');ctx.restore();
  }
  ctx.restore();
}

// One atlas for the three framed works. They are painted in a quieter
// palette than the bright daylight beyond the adjacent windows.
function galleryAtlas(c,w,h) {
  c.save(); c.scale(w/960,h/320);
  let seed=521;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const {sin,cos,PI}=Math;
  function mark(col,...xy) {
    c.beginPath();c.moveTo(xy[0],xy[1]);
    for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);
    c.fillStyle=col;c.fill();
  }
  function stroke(col,x,y,u,v,b=1) {
    c.strokeStyle=col;c.lineWidth=b;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
  }
  function ring(x,y,r,col,solid=false,width=1) {
    c.beginPath();c.arc(x,y,r,0,2*PI);
    if(solid){c.fillStyle=col;c.fill();}else{c.lineWidth=width;c.strokeStyle=col;c.stroke();}
  }
  const cream='#fff1bc',gilt='#e3ac59',ink='#252530';
  // Sunset broadside, observed from the breakwater.
  const sky=c.createLinearGradient(0,0,0,320);
  ['#182c44','#69738d','#de7f54','#ffc75f','#b66645','#182b42','#10303b'].forEach((v,i)=>sky.addColorStop(i/6,v));
  c.fillStyle=sky;c.fillRect(0,0,480,320);
  const light=c.createRadialGradient(344,134,4,344,134,147);
  light.addColorStop(0,'#fffada');light.addColorStop(.37,'#ffc959bf');light.addColorStop(1,'#fc8c3600');
  c.fillStyle=light;c.fillRect(0,0,480,320);
  ring(344,134,29,'#fffbd5',true);
  for(let i=0;i<126;i++) {
    const x=rand()*441,y=rand()*156,q=rand()*67;
    mark(i%2?'#fff1b74d':'#67254c38',x,y,x+q*.61,y-rand()*9,x+q,y);
  }
  mark('#4d4054',0,159,44,166,78,151,109,183,204,198,0,200);
  mark('#724653',360,189,410,164,426,169,451,142,480,134,480,191);
  for(let i=0;i<164;i++) {
    const x=rand()*451,y=190+rand()*133;
    stroke(i%3?'#1d344a91':'#ffd58099',x,y,x+rand()*43,y-2,rand()*3);
    if(i%3===0)stroke('#ffd984a6',309+rand()*42,y,350+rand()*36,y-1,rand()*4);
  }
  function convoy(x,y,scale) {
    c.save();c.translate(x,y);c.scale(scale,scale);
    stroke(ink,89,-11,137,-48,3);
    for(const [dx,dy,k] of [[-71,-138,.68],[-14,-199,1],[56,-164,.82]]) {
      stroke(ink,dx,dy,dx,-10,4);
      mark('#ae3326',dx,dy,dx-48,dy+7,dx,dy+10);
      stroke(ink,dx,dy+19,-104,-43);stroke(ink,dx,dy+19,119,-37);
      for(let j=0;j<3;j++) {
        const v=dy+(21+j*51)*k,a=(21+7*j)*k,b=v+41*k;
        stroke(ink,dx-a-6,v+1,dx+a+6,v-3,3);
        const sail=c.createLinearGradient(dx-a,v,dx+a,v);
        sail.addColorStop(0,'#775244');sail.addColorStop(.65,'#ffe49b');sail.addColorStop(1,'#fff5c9');
        c.fillStyle=sail;c.beginPath();c.moveTo(dx-a,v+2);c.lineTo(dx+a,v-2);
        c.quadraticCurveTo(dx+a+11,b-22,dx+a+5,b);
        c.quadraticCurveTo(dx,b-8,dx-a,b+3);c.quadraticCurveTo(dx-a+10,v+15,dx-a,v+2);c.fill();
      }
    }
    mark(cream,87,-108,121,-45,89,-38);
    mark(ink,-116,-52,-66,-43,-53,-32,67,-28,110,-41,70,0,-67,0,-104,-12);
    stroke(gilt,-105,-26,-22,-16,3);stroke(gilt,-22,-16,94,-25,3);
    for(let i=-90;i<70;i+=11)stroke(gilt,i,-11,i+4,-11,3);
    stroke(cream,-124,0,102,-2,3);c.restore();
  }
  convoy(371,211,.37);convoy(55,214,.28);convoy(193,246,1.04);
  // Companion plates, one celestial and one maritime.
  for(let j=0;j<2;j++){
    c.save(); c.translate(600+240*j,160);
    c.fillStyle=j?'#8c4936':'#173f4c';c.fillRect(-120,-160,240,320);
    for(const v of [11,16]){
      c.lineWidth=v===11?3:1;c.strokeStyle=gilt;c.strokeRect(-120+v,-160+v,240-2*v,320-2*v);
    }
    for(let i=0;i<80;i++)ring(rand()*186-93,rand()*264-132,.5+rand(),cream,true);
    ring(0,0,93,gilt,false,2);ring(0,0,82,gilt);
    for(let k=0;k<48;k++) {
      const a=k*PI/24,t=k%4===0?72:83;
      stroke(gilt,cos(a)*92,sin(a)*92,cos(a)*t,sin(a)*t,1.6);
    }
    for(const y of [-117,117]) {
      stroke(gilt,-71,y,71,y);mark(cream,-14,y,0,y-8,14,y,0,y+8);
    }
    if(j) {
      ring(0,-56,14,cream,false,6);stroke(cream,0,-42,0,63,10);
      stroke(gilt,-37,-27,37,-27,8);
      for(const sign of [-1,1]) {
        mark(cream,0,68,sign*47,36,sign*62,45,sign*61,10,sign*28,25,sign*40,33,0,47);
      }
    } else {
      for(let i=0;i<8;i++) {
        c.rotate(PI/4);const r=i%2?89:58;
        mark(cream,0,-r,-13,-15,0,0);mark(gilt,0,-r,13,-15,0,0);
      }
      ring(0,0,17,ink,true);ring(0,0,11,gilt,true);
    }
    c.restore();
  }
  c.restore();
}

export function furnishGallery(kit,W,D) {
  const {THREE,m,box,geo,canvasTex,low}=kit;
  const scale=low ? .5 : 1;
  const map=canvasTex('captain-gallery-'+scale,960*scale,320*scale,galleryAtlas,{wrap:false});
  const art=new THREE.MeshStandardMaterial({map:map||null,color:map?0xffffff:0x1d4654,roughness:.74,emissive:0x30180a,emissiveIntensity:.15});
  art.userData.key='hs-gallery';
  function frame(k,z,y,width,height,lo,hi) {
    const yaw=-k*Math.PI/2,X=d=>k*(W/2-d);
    const layer=(mat,margin,d,t)=>box(mat,X(d),y,z,t,height+2*margin,width+2*margin);
    layer(m.timber,.115,.109,.065);
    layer(m.brass,.1,.152,.045);
    layer(m.woodD,.075,.176,.021);
    layer(m.gold,.031,.19,.016);
    const picture=new THREE.PlaneGeometry(width,height),uv=picture.attributes.uv;
    for(let i=0;i<uv.count;i++) uv.setX(i,(lo+3+(hi-lo-6)*uv.getX(i))/960);
    geo(art,picture,X(.2),y,z,yaw);
    if(!low)for(const a of [-1,1])for(const b of [-1,1]){
      box(m.gold,X(.202),y+a*(height/2+.064),z+b*(width/2+.064),.023,.067,.067,0,Math.PI/4);
    }
  }
  const half=D/2,wide=Math.min(2.3,half-2.38);
  frame(1,-(half+1.18)/2,2.83,wide,1.24,0,480);
  // Size each print to the remaining bay between draperies and furniture.
  for(const k of [-1,1]) {
    const begin=k<0?1.29:1.56,end=half-(k<0?2.38:2.08);
    const width=Math.min(.86,end-begin-.24);
    if(width>.32)frame(k,(begin+end)/2,2.51,width,width*1.4,k<0?480:720,k<0?720:960);
  }
}
