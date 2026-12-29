// Shipyard paintwork. All marks are sewn into the existing UVs before the
// cloth/wood detail pass. No decal meshes, new samplers or per-frame work.
//         enamel  binding  thread   metal   lining
const dyes = {
  classic:   '39241b 91552c e6be78 4a4140 853f25',
  parchment: '4a2d20 9b542a ffde8f 624936 9d5733',
  blood:     '330d18 a0121b ffd381 46232a d93c32',
  midnight:  '0b1122 374465 d4e6fb 283349 659dc3',
  navy:      '091834 9e2632 ffd184 253957 c15143',
  degen:     '071d19 1e8252 89ffb7 1d4338 48da73',
  seagreen:  '073330 118378 9ce2b4 1e4647 49c7b5',
  coral:     '5c2134 bc4252 ffd8a1 315458 de7661',
  storm:     '132039 344777 c3eaff 313e57 589acf',
  admiral:   '101e44 29487a ffc96b 42547a ca8441',
  kraken:    '1b0c28 693786 e7b8ff 482a58 b56ccc',
  ghost:     '102638 255869 adf9da 34515a 66b49a',
  golden:    '431707 9d331c fff1a2 9a5721 b42120',
  flaming:   '210c0f 9f2418 ffc654 40221e fd6229',
  diamond:   '192251 7452a3 c7ffff 485787 92dce5',
  commodore: '082821 1c6254 ffe18d 1c4840 e5af54',
  opal:      '353063 7a729f ffe3ae 627098 c78fbb',
  celestial: '140f36 454281 ffe494 393457 a779cf',
  sunking:   '61261a a6591f fff3b8 a36623 c43119',
  leviathan: '061f31 157476 b2f2c5 125056 57b6a3',
  poseidon:  '0b2246 156a9a ffdd80 205379 5dd4ed'
};
const colors = Object.fromEntries(Object.entries(dyes).map(([id,row]) => [id,row.split(' ').map(c=>'#'+c)]));
export const plateColor = id => colors[id] ? parseInt(colors[id][3].slice(1),16) : undefined;
const tau = Math.PI * 2;
const rng = seed => () => ((seed = (Math.imul(1664525,seed) + 1013904223) >>> 0) / 4294967296);
function tools(g) {
  function path(points,c,w) {
    g.beginPath();g.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2) g.lineTo(points[i],points[i+1]);
    if(w){g.lineWidth=w;g.strokeStyle=c;g.stroke();}
    else {g.closePath();g.fillStyle=c;g.fill();}
  }
  function oval(x,y,r,s,c,w=0,angle=0) {
    g.beginPath();g.ellipse(x,y,r,s,angle,0,tau);
    if(w){g.strokeStyle=c;g.lineWidth=w;g.stroke();}
    else {g.fillStyle=c;g.fill();}
  }
  function mirror(f) {
    for(const d of [1,-1]) {g.save();g.scale(d,1);f();g.restore();}
  }
  function spiral(n,f) {
    for(let i=0;i<n;i++){g.save();g.rotate(i*tau/n);f(i);g.restore();}
  }
  function diamond(x,y,w,h,c) {path([x-w,y,x,y-h,x+w,y,x,y+h],c);}
  function band(y,h,c){g.fillStyle=c;g.fillRect(-320,y,640,h);}
  return {path,oval,mirror,spiral,diamond,band};
}

// The master is designed for a broad course, with a separate small-scale
// ensign. Use the actual transparent skull source at both resolutions.
export function paintColours(g,id,field,skull,flag=false,w=512,h=400) {
  const [ink,lace,gilt,,accent]=colors[id]||colors.classic;
  const {path,oval,mirror,spiral,diamond,band}=tools(g);
  const random=rng(id.length+id.charCodeAt(1)*41);
  g.save();g.scale(w/640,h/360);g.translate(320,180);
  g.lineJoin='round';g.lineCap='round';
  band(-180,360,field.bg);
  const ground=g.createLinearGradient(0,-180,0,180);
  ground.addColorStop(0,ink+'a0');ground.addColorStop(.28,lace+'1e');
  ground.addColorStop(.62,'#fff9da09');ground.addColorStop(1,ink+'9b');
  band(-180,360,ground);
  if(id==='blood'||id==='navy'||id==='admiral'||id==='commodore'){
    mirror(()=>{
      path([320,-180,320,180,0,0],ink+'a2');
      path([320,-176,320,-124,0,0],lace);path([320,176,320,124,0,0],lace);
      for(const d of [-1,1])path([300,d*119,105,d*42],gilt,3);
    });
  }
  if(id==='blood'){
    // Slashed crimson saltire with a dark, torn centre.
    for(let i=0;i<53;i++){
      const x=random()*600-300,y=Math.abs(x)*.38;
      path([x,-y,x+3,-y,x+1,y+random()*68],ink+'5c');
    }
  }
  if(id==='parchment'||id==='celestial'||id==='midnight'){
    g.save();g.globalAlpha=.47;
    const col=id==='parchment'?lace:gilt;
    for(let x of [-226,226]){
      g.save();g.translate(x,x<0?-70:62);
      spiral(16,i=>path([0,0,0,-470],col,i%2?1:1.8));oval(0,0,31,31,col,2);
      spiral(8,i=>path([-5,0,0,i%2?-24:-43,5,0],col));g.restore();
    }
    if(id!=='parchment')for(let i=0;i<75;i++) {
      const x=600*random()-300,y=308*random()-154,r=random()**4*5+1;
      diamond(x,y,r*.7,r,gilt);
    }
    g.restore();
  }
  if(id==='degen') {
    for(let i=0;i<17;i++){
      const x=-280+i*35,y=96-i*13+Math.sin(i*4.4)*24;
      const c=i%4===1?'#f47752':accent;
      path([x,y+33,x,y-44],c,2);path([x,y+14,x,y-27],c,17);
    }
  }
  if(id==='seagreen'||id==='poseidon'||id==='leviathan'||id==='opal'){
    const scale=id==='leviathan';
    for(let j=0;j<5;j++) for(let x=-333+(j%2)*27;x<356;x+=54){
      const y=(scale?-125:34)+j*(scale?57:31);
      g.fillStyle=(j%2?ink:lace)+'72';g.strokeStyle=gilt+'88';g.lineWidth=2;
      g.beginPath();g.moveTo(x-27,y);g.quadraticCurveTo(x,y+(scale?66:-40),x+27,y);
      g.lineTo(x+27,scale?y-27:y+36);g.lineTo(x-27,scale?y-27:y+36);g.fill();
      g.beginPath();g.moveTo(x-27,y);g.quadraticCurveTo(x,y+(scale?66:-40),x+27,y);g.stroke();
      if(scale)diamond(x,y+12,5,10,accent);
    }
  }
  if(id==='storm'||id==='diamond'||id==='flaming'){
    mirror(()=>{
      for(let i=0;i<6;i++){
        const x=i*50+16,y=random()*144;
        if(id==='flaming'){
          g.beginPath();g.moveTo(x,168);g.bezierCurveTo(x-13,85,x+39,90,x+22,-83+y);
          g.quadraticCurveTo(x+74,50,x+44,168);g.fillStyle=i%2?lace:accent;g.fill();
        } else {
          path([x,-180,x+50,-180,x+22,y-80],(i%2?lace:ink)+'85');
          path([x-15,175,x+24,175,x+70,y-150],accent+'77');
          path([x,175,x+70,y-150],gilt+'97',2);
        }
      }
    });
  }
  if(id==='coral'||id==='kraken'||id==='ghost'){
    mirror(()=>{
      for(let i=0;i<3;i++){
        const dx=14+i*53;
        g.save();g.translate(dx,0);g.scale(1-.17*i,1-.17*i);
        for(const [color,w] of [[ink,39],[accent,31],[lace,18]]){
          g.beginPath();g.moveTo(68,127);g.bezierCurveTo(267,112,119,-118,236,-107);
          g.bezierCurveTo(290,-103,265,-31,237,-60);
          g.strokeStyle=color;g.lineWidth=w;g.stroke();
        }
        for(let j=0;j<9;j++){
          const y=93-j*21,x=163+Math.sin((25-y)*.017)*22;
          if(id==='coral'){
            path([x,y,x+33,y-8,x+40,y-34],ink,8);oval(x+40,y-34,6,6,gilt);
          } else oval(x,y,6-j*.31,6-j*.31,gilt);
        }
        g.restore();
      }
    });
  }
  if(id==='sunking'||id==='golden'||id==='opal'){
    spiral(id==='sunking'?32:24,i=>{
      path([-10,-96,0,i%2?-190:-340,10,-96],(i%2?lace:gilt)+'b7');
    });
  }
  const wide=id==='navy'||id==='admiral'||id==='golden';
  if(wide&&!flag)mirror(()=>{
    for(let j=0;j<9;j++){
      const x=116+j*16,y=102-j*j*1.27;
      oval(x,y,9,22,gilt,0,-.51);oval(x+8,y+24,19,6,gilt,0,-.14*j);
    }
  });
  if(!flag) {
    for(const d of [-1,1]){
      g.save();g.scale(1,d);
      band(144,36,ink);band(148,3,gilt);band(166,6,lace);band(174,2,gilt);
      for(let x=-288;x<=288;x+=36)diamond(x,158,x%72?3:8,4,x%72?accent:gilt);
      g.restore();
    }
    mirror(()=>{path([303,-172,303,172],gilt,4);path([311,-176,311,176],ink,9);});
  } else {
    g.strokeStyle=ink;g.lineWidth=24;g.strokeRect(-320,-180,640,360);
    g.strokeStyle=gilt;g.lineWidth=5;g.strokeRect(-306,-166,612,332);
  }
  g.save();
  if(flag)g.scale(1.18,1.18);
  // Make the silhouette readable against both pearl white and pitch black.
  const angular=id==='diamond'||id==='admiral'||id==='degen'||id==='storm';
  const open=['blood','kraken','flaming','ghost','midnight','leviathan'].includes(id);
  if(angular){
    diamond(0,0,161,144,gilt);diamond(0,0,151,136,lace);diamond(0,0,142,129,ink);
    mirror(()=>{diamond(182,0,14,23,gilt);diamond(213,0,6,13,accent);});
  }else if(open){
    oval(0,0,103,109,ink+'bb');
    if(id==='midnight'||id==='ghost'){
      g.fillStyle=gilt;g.beginPath();g.arc(0,0,124,-1.44,1.44);
      g.bezierCurveTo(104,65,104,-65,16,-123);g.fill();
    }else{
      spiral(16,i=>diamond(0,-103,5,i%2?11:24,i%2?gilt:accent));
    }
  }else{
    oval(0,0,122,122,ink);oval(0,0,117,117,gilt,6);oval(0,0,99,99,lace,4);
    spiral(32,i=>diamond(0,-108,i%4?2:5,i%4?4:9,gilt));
    if(id==='parchment'||id==='celestial')spiral(8,i=>path([-7,-120,0,i%2?-144:-156,7,-120],gilt));
    if(id==='poseidon')mirror(()=>{
      path([166,89,166,-89,166,-26,138,-46,135,-75,138,-46,166,-26,194,-46,197,-75],gilt,7);
      for(const x of [135,166,197])diamond(x,x===166?-92:-76,9,19,gilt);
    });
  }
  if(skull){
    const width=(angular?147:open?185:164),h=width*skull.height/skull.width;
    g.drawImage(skull,-width/2,-h/2,width,h);
  }
  g.restore();
  weave(g,flag?8:12,random);
  g.restore();
}

function weave(g,count,random) {
  const {path,oval,band}=tools(g);
  const step=640/count;
  for(let i=0;i<count;i++){
    const x=-320+i*step;
    const grad=g.createLinearGradient(x,0,x+step,0);
    grad.addColorStop(0,'#0e060749');grad.addColorStop(.11,'#25191e0a');
    grad.addColorStop(.41,'#fff4d618');grad.addColorStop(.84,'#13081509');grad.addColorStop(1,'#180c1244');
    g.fillStyle=grad;g.fillRect(x,-180,step+.2,360);
    g.fillStyle='#ffedc538';g.fillRect(x+1,-180,1.5,360);
    if(count===12){
      oval(x+step/2,-164,4.6,5,'#f3d08b');oval(x+step/2,-164,2.9,3.2,'#281b16');
      // A line of tied reef points and the shadows of their loose ends.
      const u=x+step*.52,y=-106,len=14+random()*9,bend=random()*7;
      path([u-2,y,u-1,y+len,u+bend,y+len*.52], '#21111595',2.8);
      path([u,y,u+bend,y+len-5],'#fff0ce89',1.6);
    }
  }
  if(count===12){
    band(-110,7,'#24171640');band(-108,1.5,'#fce6c672');
    for(const d of [-1,1])for(let i=0;i<6;i++){
      const x=d*319;
      path([x,179,x-d*(68+i*16),98-i*random()*39,x-d*10,179],i%2?'#24140c20':'#fff5d820');
    }
  }
  g.save();g.setLineDash([3,3]);g.strokeStyle='#f4e5c77c';g.lineWidth=1.6;
  g.strokeRect(-310,-170,620,340);g.restore();
}

// Secondary yards and triangular stays use one fabric. Keep ornament at
// the foot and corners so that the diagonal UV cut never crops the crest.
export function trimCanvas(tex,id) {
  if(!colors[id]||!tex?.image?.getContext)return;
  const c=tex.image,g=c.getContext('2d'),[ink,lace,gilt,,accent]=colors[id];
  const {path,band,diamond,mirror,oval}=tools(g);
  g.save();g.scale(c.width/640,c.height/360);g.translate(320,180);
  const light=['admiral','parchment','opal','golden','sunking'].includes(id);
  if(id==='classic'){
    // Reinforced clews on the working sail. Keep the centre plain for dyes.
    mirror(()=>{
      path([320,180,320,112,230,180],'#70431f43');
      path([238,175,316,118],'#63463499',1.6);
      path([250,175,316,126],'#fff7d5ad',1.6);
      for(let y=-130;y<=130;y+=52){
        oval(312,y,3.6,5,'#825b30');oval(312,y,2,3,ink);
      }
    });
    g.restore();return;
  }
  band(-180,360,(light?lace:ink)+'25');
  band(115,65,ink);band(122,4,gilt);band(161,7,lace);band(171,4,gilt);
  mirror(()=>{
    path([320,-180,274,-180,288,76,153,116,320,116],ink);
    path([286,-180,299,86,210,111],gilt,4);
    for(let j=0;j<3;j++)diamond(295,46-j*32,6,12,accent);
    path([0,96,36,117,0,117],ink);
  });
  band(-179,23,ink);band(-160,4,gilt);
  for(let x=-280;x<=280;x+=40)diamond(x,144,6,9,x%80?accent:gilt);
  diamond(0,123,23,18,gilt);diamond(0,123,13,11,lace);
  g.restore();
}

// A carved running border and cheek moulding in the existing repeating
// timber. UV distances are measured from the rail and repeat every 5m.
export function dressPlanks(tex,id,upper) {
  if(!colors[id]||!tex?.image?.getContext)return;
  const [ink,lace,gilt,,accent]=colors[id],c=tex.image,g=c.getContext('2d');
  const {path,oval,diamond,band,mirror}=tools(g);
  g.save();g.scale(c.width/640,c.height/512);g.translate(320,0);
  if(!upper){
    // Salt at the waterline, scuffed boot topping and a scribed seam.
    const glaze=g.createLinearGradient(0,0,0,335);
    glaze.addColorStop(0,ink+'40');glaze.addColorStop(.35,ink+'17');
    glaze.addColorStop(.65,ink+'a3');glaze.addColorStop(1,'#0d111354');
    band(0,335,glaze);
    for(const y of [24,125,150]){band(y,4,ink);band(y,1.5,gilt);}
    g.restore();return;
  }
  if(id==='classic'||id==='blood'||id==='flaming'||id==='midnight'||id==='ghost'){
    // A working wale with through-bolts. No court gilding on tarred ships.
    const working=id==='classic',red=id==='blood'||id==='flaming';
    band(33,61,ink+'87');
    for(const y of [38,86,244]) {
      band(y,6,ink);band(y,red?4:1.75,working?'#ac8456':accent);
    }
    for(let x=-280;x<320;x+=80){
      if(red)path([x-13,45,x,45,x+13,82,x+1,82],lace);
      else {oval(x,64,5,5,ink);oval(x,63,3,3,gilt);}
    }
    g.restore();return;
  }
  if(['degen','seagreen','coral','kraken','poseidon','leviathan','storm','diamond'].includes(id)){
    const waves=['seagreen','poseidon','coral','kraken','leviathan'].includes(id);
    band(32,64,ink+'99');
    for(const y of [36,89,241]) {band(y,5,ink);band(y,2.4,gilt);}
    for(let x=-320;x<320;x+=80){
      if(waves){
        g.beginPath();g.moveTo(x,66);
        g.bezierCurveTo(x+33,66,x+32,38,x+59,45);
        g.bezierCurveTo(x+30,75,x+68,66,x+80,66);
        g.strokeStyle=accent;g.lineWidth=5;g.stroke();
        oval(x+42,73,7,4,gilt);
      }else{
        diamond(x+40,64,36,20,accent);diamond(x+40,64,26,15,ink);diamond(x+40,64,9,11,gilt);
      }
    }
    g.restore();return;
  }
  const y=64;
  band(y-31,62,ink+'a0');
  for(const sign of [-1,1]) {
    const h=y+sign*29;
    band(h-3,6,ink);band(h-2,2,accent);band(h,2,gilt);
    band(h+sign*6,2,ink);
  }
  g.translate(0,y);
  for(let x=-240;x<320;x+=160){
    g.save();g.translate(x,0);
    mirror(()=>{
      const vine=()=>{
        g.beginPath();g.moveTo(9,4);g.bezierCurveTo(34,1,40,-23,61,-14);
        g.bezierCurveTo(86,-3,56,18,53,1);
      };
      g.save();g.translate(0,3);vine();g.strokeStyle=ink;g.lineWidth=6;g.stroke();g.restore();
      vine();g.strokeStyle=gilt;g.lineWidth=4;g.stroke();
      oval(41,9,12,4,accent,0,-.35);
      path([13,-3,23,-15,35,-16,25,-9],gilt);
    });
    diamond(0,0,13,24,gilt);diamond(0,1,9,17,ink);diamond(0,-1,6,11,accent);
    g.restore();
  }
  {
    // The taller bow and stern sides expose more rows than the waist.
    g.translate(0,-y);
    band(104,128,ink+'38');
    for(let x=-320;x<320;x+=80){
      path([x,105,x+40,144,x+80,105],lace,4);
      path([x,110,x+40,149,x+80,110],gilt,1.7);
      diamond(x+40,158,4,9,gilt);
    }
    band(235,6,ink);band(241,4,gilt);band(246,2,lace);
  }
  g.restore();
}

// Pressed rims and recessed centres follow the UVs of the existing plates.
// Clone the canvas only once per livery. The iron cache also serves cannons.
export function plateMap(source,id) {
  if(!colors[id]||!source?.image?.getContext)return source;
  const [ink,,gilt,,accent]=colors[id];
  const c=document.createElement('canvas');c.width=256;c.height=128;
  const g=c.getContext('2d');g.drawImage(source.image,0,0,256,128);
  const patina=g.createLinearGradient(0,0,0,128);
  patina.addColorStop(0,ink+'c2');patina.addColorStop(.13,gilt+'25');
  patina.addColorStop(.37,'#cfc7b50d');patina.addColorStop(.85,ink+'77');patina.addColorStop(1,'#10090aab');
  g.fillStyle=patina;g.fillRect(0,0,256,128);
  for(const [d,width,col] of [[2,4,ink],[6,2,gilt],[10,3,ink],[14,1,accent]]){
    g.strokeStyle=col;g.lineWidth=width;g.strokeRect(d,d,256-2*d,128-2*d);
  }
  const t=new source.constructor(c);
  t.name=source.name;t.colorSpace=source.colorSpace;
  t.wrapS=source.wrapS;t.wrapT=source.wrapT;t.anisotropy=source.anisotropy;
  return t;
}

// Centre the crest in a fixed fraction of each panel's height. Absorb
// the change of aspect in the two flanks and leave the leech UVs pinned.
// Plane positions, folded poses, yard sockets and the flag are unchanged.
export function fitCourse(geo,width,height,ratio=16/9){
  if(!(width>0&&height>0))return;
  const U=geo.attributes.uv;
  const gain=Math.max(.72,Math.min(1.32,1.02*width/(height*ratio)));
  for(let i=0;i<U.count;i++){
    const x=U.getX(i)*2-1;
    const f=Math.max(0,Math.min(1,(.96-Math.abs(x))/.61));
    U.setX(i,.5+.5*x*(1+(gain-1)*f*f*(3-2*f)));
  }
}
