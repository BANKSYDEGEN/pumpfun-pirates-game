import * as T from 'three';
import {slotFace} from '../island/casinoClub.js';
import {iconUrl,finishes,finishFor,reelOrder} from './slotMarks.js';
export const order=reelOrder;
const turn=2*Math.PI;
export const PITCH=turn/7;
export const stopAngle=key=>((7-order.indexOf(key))%7)*PITCH;
export const displayedKeys=reels=>reels.map(m=>order[((-Math.round(m.rotation.x/PITCH)%7)+7)%7]);
const kits=new Map();
function texture(w,h,paint,low) {
 const c=document.createElement('canvas');c.width=w;c.height=h;
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=low?2:4;
 paint(c.getContext('2d'),map);
 return new T.MeshBasicMaterial({map,toneMapped:false});
}
// One atlas for all five vitreous enamel faces. The title and two sizes
// of inlaid panel share a tile, including the panels on the sides.
function enamel(low) {
 const tile=low?256:512;
 return texture(tile*3,tile*2,c=>{
  c.scale(tile/512,tile/512);
  Object.entries(finishes).forEach(([name,f],i)=>{
   c.save();c.translate(i%3*512,Math.floor(i/3)*512);
   const grad=(x,y,X,Y,...cs)=>{
    const g=c.createLinearGradient(x,y,X,Y);cs.forEach((s,k)=>g.addColorStop(k/(cs.length-1),s));return g;
   };
   const path=(d,fill,stroke,w=2)=>{
    const p=new Path2D(d);
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke(p)}
   };
   function dot(x,y,r,fill,stroke){
    c.beginPath();c.arc(x,y,r,0,turn);c.fillStyle=fill;c.fill();
    if(stroke){c.strokeStyle=stroke;c.lineWidth=3;c.stroke()}
   }
   c.lineJoin='round';c.lineCap='round';
   const gold=grad(90,0,375,330,'#986333','#ffebad','#d8a559','#fff6be','#a36829','#ffdd98');
   c.fillStyle=grad(0,0,0,128,f.shade,'#070f1c',f.shade);c.fillRect(0,0,512,128);
   path('M32 12H480L500 32V96L480 116H32L12 96V32Z',null,gold,3);
   for(const x of [35,477])path('M'+x+' 45l10 19 -10 19 -10 -19Z',f.light,gold,2);
   c.textAlign='center';c.fillStyle=grad(0,20,0,95,'#fffefa','#fff5cb','#ffce73');
   c.shadowColor='#000c';c.shadowBlur=5;c.shadowOffsetY=3;
   c.font='bold 76px Georgia,serif';c.fillText(name,256,91,372);
   c.shadowBlur=0;c.shadowOffsetY=0;
   c.translate(256,320);
   c.fillStyle=grad(0,-190,0,190,'#080d18',f.shade,f.shade,'#0c0b16');
   c.fillRect(-256,-192,512,384);
   // Recessed corner cuts, graduated sun rays, enamel medallion.
   const rim=grad(-190,-100,153,124,'#ac6c33','#fff4b7','#ae662e','#fff5b7','#ae6b34','#ffe59d');
   c.save();c.globalAlpha=.105;c.beginPath();c.rect(-256,-192,512,384);c.clip();
   for(let j=0;j<28;j++){
    c.rotate(turn/28);path('M0 0L-19 -340H19Z',f.light);
   }
   c.restore();
   for(const k of [1,.958]){
    c.save();c.scale(k,k);
    path('M-202 -170H202Q202 -135 234 -135V135Q202 135 202 170H-202Q-202 135 -234 135V-135Q-202 -135 -202 -170Z',null,rim,k===1?4:2);
    c.restore();
   }
   for(const side of [-1,1]){
    c.save();c.scale(side,1);
    for(const h of [-1,1]){
     c.save();c.scale(1,h);
     path('M65 134H139L200 73V34M100 134L204 30M145 145L211 79',null,rim,3);
     path('M163 55L183 17H152L194 -6H137',null,rim,4);
     dot(199,134,6,f.light,rim);c.restore();
    }
    c.restore();
   }
   dot(0,0,143,'#1a1114',rim);dot(0,0,130,rim);
   dot(0,0,121,grad(-30,-121,15,125,f.shade,'#040f19',f.shade),'#5b3319');
   for(let j=0;j<32;j++)dot(Math.cos(j*turn/32)*137,Math.sin(j*turn/32)*137,j%4?3:4.5,'#ffdf97');
   const jewel=grad(-46,-84,41,79,'#fff',f.light,f.gem,f.shade,f.gem);
   if(name==='CORAL'){
    // Branching red coral above a pair of tides.
    const d='M0 78Q-19 37 6 5L-8 -33L8 -89M-2 38L-55 4L-62 -35M-36 14L-74 8L-90 -9M-4 -26L-35 -53L-34 -69M4 3L41 -24L49 -64M43 -35L71 -44M-7 56L59 27L78 -4M56 28L81 27';
    path(d,null,rim,20);path(d,null,jewel,12);
    path('M-66 68Q-44 56 0 73T69 66M-37 87Q0 106 36 90',null,rim,6);
   }else if(name==='PEARL'){
    for(let n=-3;n<=3;n++){
     c.save();c.translate(0,55);c.rotate(n*.312);
     const l=155-7*n*n;
     path('M0 0L-22 -'+(l-23)+'Q-26 -'+l+' 0 -'+l+'Q26 -'+l+' 22 -'+(l-23)+'Z',jewel,rim,3);
     c.restore();
    }
    const orb=c.createRadialGradient(-11,7,1,0,23,44);
    ['white','#f8f9f0','#a2d5f2','#908dc1','#ffeeec'].forEach((s,k)=>orb.addColorStop(k/4,s));
    dot(0,23,44,orb,rim);path('M-69 51Q0 86 69 51Q0 127 -69 51Z',rim);
   }else if(name==='EMERALD'){
    path('M-42 -94H42L79 -58V58L42 94H-42L-79 58V-58Z',jewel,rim,6);
    path('M-42 -94L-23 -65H23L42 -94M-79 -58L-48 -38V38L-79 58M42 94L23 65H-23L-42 94M79 58L48 38V-38L79 -58',f.shade,f.light,2);
    path('M-23 -65H23L48 -38V38L23 65H-23L-48 38V-38Z',grad(0,-65,36,70,'#00684e',f.gem,'#003d34'),f.light,3);
    path('M-47 -39L-24 -65H24Z','#eaffff');
   }else if(name==='SAPPHIRE'){
    dot(0,0,70,f.shade,rim);
    for(let i=0;i<8;i++){
     c.save();c.rotate(i*turn/8);const len=i%2?67:108;
     path('M-19 0L0 -'+len+'L19 0Z',rim);path('M0 0V-'+len+'L19 0Z',jewel);c.restore();
    }
    dot(0,0,21,jewel,rim);
   }else{
    path('M-95 -40L-42 -11L0 -76L42 -11L95 -40L70 45Q0 26 -70 45Z',rim);
    path('M-64 63Q0 47 64 63',null,rim,12);
    for(const x of [-93,0,93])dot(x,x?-44:-78,11,f.gem,rim);
    path('M0 -43L23 -7L0 26L-23 -7Z',jewel,f.shade,4);
   }
   c.restore();
  });
 },low);
}

function facePanels(poses){
 const verts=[],uv=[],indices=[];
 for(const root of poses){
  const tile=Object.keys(finishes).indexOf(slotFace(root.name));
  const quad=(x,y,z,w,h,side,top,bottom)=>{
   const start=verts.length/3;
   for(const s of [-1,1])for(const d of [-1,1]){
    const p=new T.Vector3(x+(side?0:d*w/2),y+s*h/2,z-side*d*w/2).applyMatrix4(root.matrix);
    verts.push(p.x,p.y,p.z);
    uv.push((tile%3+.5+d*.489)/3,1-(Math.floor(tile/3)+(s>0?top:bottom)/512)/2);
   }
   for(const j of [0,1,2,2,1,3])indices.push(start+j);
  };
  quad(0,1.742,.486,.867,.207,0,4,124);
  quad(0,.49,.435,.727,.531,0,133,507);
  for(const side of [-1,1])quad(side*.474,.49,-.015,.66,.49,side,133,507);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(verts,3));
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);
 return g;
}

function resources(low){
 const tile=low?128:256;
 const band=texture(tile,7*tile,(c,map)=>{
  const g=c.createLinearGradient(0,0,tile,0);
  ['#8a592f','#f5d599','#fff6d7','#ffeec1','#bc874f'].forEach((s,i)=>g.addColorStop(i/4,s));
  c.fillStyle=g;c.fillRect(0,0,tile,7*tile);
  order.forEach((s,i)=>{
   const y=tile*i;c.fillStyle='#b18952';c.fillRect(0,y,tile,2);
   const img=new Image();img.onload=()=>{c.save();c.shadowColor='#502800aa';c.shadowBlur=7;c.shadowOffsetY=6;c.drawImage(img,tile*.061,y+tile*.061,tile*.878,tile*.878);c.restore();map.needsUpdate=true};
   img.src=iconUrl(s);
  });
 });
 const drum=new T.BufferGeometry(),v=[],uv=[],idx=[];
 const segments=low?8:12;
 for(let j=0;j<=7*segments;j++){
  const a=(j/segments-.5)*PITCH;
  for(const x of [-.108,.108]){v.push(x,-.238*Math.sin(a),.238*Math.cos(a));uv.push(x>0?1:0,1-j/(7*segments))}
  const n=2*j;if(j)idx.push(n-2,n,n-1,n-1,n,n+1);
 }
 drum.setAttribute('position',new T.Float32BufferAttribute(v,3));drum.setAttribute('uv',new T.Float32BufferAttribute(uv,2));drum.setIndex(idx);drum.computeVertexNormals();
 const glass=texture(512,384,c=>{
  const shade=c.createLinearGradient(0,0,0,384);
  ['#150600f0','#30140080','#53260021','#ffffff05','#ffffff00','#160b0030','#12050090','#080300fd'].forEach((s,i)=>shade.addColorStop(i/7,s));
  c.fillStyle=shade;c.fillRect(0,0,512,384);
  c.fillStyle='#ffffff17';c.beginPath();c.moveTo(0,141);c.lineTo(0,105);c.lineTo(512,15);c.lineTo(512,22);c.fill();
  for(let x=0;x<=512;x+=512/3){const g=c.createLinearGradient(x-28,0,x+28,0);g.addColorStop(0,'#210c0000');g.addColorStop(.5,'#1a090086');g.addColorStop(1,'#210c0000');c.fillStyle=g;c.fillRect(x-28,0,56,384)}
 });
 glass.transparent=true;glass.depthWrite=false;
 const grain=texture(256,256,c=>{
  const im=c.createImageData(256,256);let seed=12;
  for(let y=0;y<256;y++)for(let x=0;x<256;x++){
   const f=x+3*Math.sin(.038*y+.02*x)+Math.sin(y*.106+x*.1),i=(y*256+x)*4;
   seed=seed*16807%2147483647;
   const a=197+7*Math.sin(.32*f)+4*Math.sin(1.48*f)+20*seed/2147483647+12*Math.sin(y*.019);
   im.data[i]=im.data[i+1]=im.data[i+2]=a;im.data[i+3]=255;
  }c.putImageData(im,0,0);
 },low);
 grain.vertexColors=true;
 const bright=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
 const parts=[[],[]],gold='#cd8b3e',ink='#180e0a',light='#ffe39b';
 function add(geo,x,y,z,col,wood=false){
  const g=geo.index?geo.toNonIndexed():geo;g.translate(x,y,z);
  const c=new T.Color(col),p=g.attributes.position,n=g.attributes.normal;
  const rgb=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){
   const a=p.getX(i),b=p.getY(i),u=n.getX(i),w=n.getY(i),d=n.getZ(i);
   let l=.55+.29*w+.19*d-.13*u;
   if(wood) l*=1+.42*Math.cos(a*6+b*2)+.27*w;
   else if(col===gold||col===light)l+=Math.pow(.5+.5*Math.cos(a*17+b*9+u*4+w*7),6)*1.25+Math.pow(Math.max(0,d*.8+w*.56-u*.22),24)*1.6;
   else if(col!==ink){const spec=Math.pow(Math.max(0,d*.78+w*.52-u*.35),21)*1.1;
    if(col==='#e2f9ff'){
     const sheen=Math.max(0,1-d)*.47;
     rgb[i*3]=c.r*l+spec+sheen*.7;rgb[i*3+1]=c.g*l+spec+sheen*.21;rgb[i*3+2]=c.b*l+spec+sheen;
    }else{rgb[i*3]=c.r*l+spec;rgb[i*3+1]=c.g*l+spec;rgb[i*3+2]=c.b*l+spec}
    continue}
   rgb[i*3]=c.r*l;rgb[i*3+1]=c.g*l;rgb[i*3+2]=c.b*l;
  }
  g.setAttribute('color',new T.BufferAttribute(rgb,3));parts[+wood].push(g);
 }
 const box=(x,y,z,w,h,d,c=gold)=>add(new T.BoxGeometry(w,h,d),x,y,z,c||'#fff',!c);
 const ball=(x,y,z,r,c)=>add(r<.024?new T.IcosahedronGeometry(r,0):new T.SphereGeometry(r,low?5:8,low?3:5),x,y,z,c);
 const bar=(x,y,z,r,h,c,across=false)=>add(new T.CylinderGeometry(r,r,h,low?5:8,1,r<.033).rotateZ(across?Math.PI/2:0),x,y,z,c);
 box(0,.45,-.015,.94,.9,.8,null);box(0,.07,0,1,.12,.88,ink);
 box(0,.14,0,.98,.035,.85);box(0,.49,.4,.776,.58,.034,ink);box(0,.49,.418,.752,.555,.022);
 for(const s of [-1,1])box(.47*s,.49,-.015,.005,.515,.688);
 box(0,.95,.035,1,.14,.94,null);box(0,.89,.04,1.005,.022,.95);bar(0,1.016,.505,.012,1,gold,true);
 box(0,.954,.51,.36,.091,.012);box(0,.954,.518,.337,.075,.008,ink);
 box(0,.854,.415,.918,.046,.039,ink);bar(0,.839,.436,.012,.91,gold,true);
 box(0,.906,.547,.365,.026,.098,gold);box(0,.92,.54,.335,.005,.066,ink);
 for(const s of [-1,1])box(s*.175,.928,.545,.015,.039,.097,gold);
 box(0,1.39,-.115,.93,.86,.52,null);box(0,1.36,.16,.85,.7,.08,ink);
 for(const s of [-1,1]){
  box(s*.424,1.38,.24,.125,.81,.37,null);
  bar(s*.436,1.37,.431,.032,.73,gold);
  for(const y of [1.05,1.68])bar(s*.436,y,.431,.043,.043,light);
  for(const x of [.112,.34])bar(s*x,1.36,.429,.009,.505,gold);
  add(new T.ConeGeometry(.032,.047,3).rotateZ(s*Math.PI/2),s*.368,1.36,.47,light);
 }
 for(const y of [1.107,1.613]){box(0,y,.325,.743,.048,.26,ink);bar(0,y,.456,.012,.75,gold,true)}
 for(const y of [1.26,1.46])box(0,y,.462,.704,.0045,.005,light);
 box(0,1.742,.075,1,.25,.76,null);box(0,1.742,.467,.887,.225,.035);
 box(0,1.889,.05,1.04,.055,.84,ink);bar(0,1.918,.461,.017,1.04,gold,true);
 for(let i=low?-4:-8;i<=(low?4:8);i++)ball(i*(low?.112:.056),1.885,.475,.012,'#fff6b2');
 for(let i=-1;i<=1;i++)box(i*.085,.955,.526,.061,.013,.01,gold);
 bar(.247,1.026,.437,.066,.022,ink);
 bar(.247,1.042,.437,.061,.018,gold);
 bar(.247,1.055,.437,.055,.013,light);
 bar(.518,1.12,.21,.115,.057,ink,true);
 bar(.536,1.12,.21,.097,.049,gold,true);
 bar(.544,1.12,.21,.078,.04,ink,true);
 ball(.55,1.12,.21,.067,gold);
 // The bronze sill follows the bottom of the reel window. Its stepped
 // inner lip covers the gap left under the curved drums at high angles.
 box(0,1.135,.421,.716,.069,.051,ink);
 box(0,1.153,.449,.707,.024,.008,gold);
 bar(0,1.167,.449,.007,.705,light,true);
 for(const s of [-1,1]){
  box(s*.488,1.457,.025,.015,.824,.732,gold);
  box(s*.497,1.457,.025,.009,.795,.705,ink);
  for(let i=-1;i<=1;i++)box(s*.511,1.42+i*.052,.025,.009,.015,.365-.065*Math.abs(i),gold);
 }
 function join(gs){
  const g=new T.BufferGeometry();
  const count=gs.reduce((n,part)=>n+part.attributes.position.count,0);
  for(const key of ['position','uv','color']){
   const size=key==='uv'?2:3,values=new Float32Array(count*size);
   let offset=0;
   for(const part of gs){
    const src=part.attributes[key].array;values.set(src,offset);offset+=src.length;
   }
   g.setAttribute(key,new T.BufferAttribute(values,size));
  }
  return g;
 }
  // Brass and enamel crest castings share the static hardware shader.
 // All dimensions stay below the mezzanine's separate wall plaques.
 const crests={};
 const casting=(points,z,depth,col)=>{
  const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)));
  add(new T.ExtrudeGeometry(shape,{depth,bevelSegments:1,bevelThickness:.006,bevelSize:.005}),0,1.929,z,col);
 };
 function jewel(x,y,z,r,col){
  const g=r<.041 ? new T.IcosahedronGeometry(r,0) : new T.SphereGeometry(r,low?9:16,low?6:10).scale(1,1,.84);
  add(g,x,1.929+y,z,col);
 }
 function rod(a,b,r,col,z=.36){
  const dx=b[0]-a[0],dy=b[1]-a[1];
  add(new T.CylinderGeometry(r,r,Math.hypot(dx,dy),low?4:6,1,true).rotateZ(-Math.atan2(dx,dy)),a[0]+dx/2,1.929+a[1]+dy/2,z,col);
 }
 const main=join(parts[0]);
 for(const [name,f] of Object.entries(finishes)){
  parts[0]=[];
  const plate=(pts,col,scale=.86)=>{
   casting(pts,.19,.16,gold);
   casting(pts.map(([x,y])=>[x*scale,.024+(y-.024)*scale]),.356,.012,col);
  };
  const stud=(x,y,r,col)=>{
   jewel(x,y,.383,r*1.28,gold);jewel(x,y,.383+r*.51,r,col);
  };
  box(0,1.936,.235,.85,.052,.38,gold);
  box(0,1.968,.248,.814,.026,.36,f.shade);
  for(const s of [-1,1]){
   for(const y of [.25,.745])ball(s*.397,y,.394,.017,light);
   bar(s*.425,.51,.4,.018,.671,gold);
   box(s*.448,.496,.4,.023,.681,.016,f.shade);
   for(const y of [.186,.82])bar(s*.425,y,.405,.027,.048,light);
   box(s*.504,1.457,.025,.01,.768,.673,f.shade);
   for(const z of [-.272,.319])box(s*.512,1.457,z,.008,.683,.009,gold);
   for(const y of [1.12,1.794])box(s*.512,y,.024,.008,.01,.598,gold);
   box(s*.436,1.383,.427,.091,.509,.011,f.shade);
   for(let i=0;i<3;i++)ball(s*(.387-i*.04),.955,.519,.012,i===1?f.light:gold);
  }
  bar(.247,1.071,.437,.047,.024,f.gem);
  if(name==='CORAL'){
   // Red sea fans, cast around a central five-armed star.
   for(const s of [-1,1]){
    const lines=[[[.07,.029],[.213,.142],[.207,.27],[.268,.34]],
     [[.214,.143],[.336,.164],[.39,.235]],[[.21,.225],[.133,.286],[.133,.35]],
     [[.311,.16],[.306,.256]],[[.17,.096],[.327,.079],[.414,.118]]];
    for(const branch of lines){
     const path=branch.map(([x,y])=>[x*s,y]);
     for(let j=1;j<path.length;j++)rod(path[j-1],path[j],.022,f.gem,.282);
     for(const [x,y] of path)jewel(x,y,.282,.024,f.gem);
     const [x,y]=path.at(-1);jewel(x,y,.29,.022,light);
    }
   }
   plate(Array.from({length:10},(_,i)=>{
    const a=i*turn/10,r=i%2?.078:.19;return [r*Math.sin(a),.13+r*Math.cos(a)];
   }),f.gem,.77);
   stud(0,.13,.048,light);
  }else if(name==='PEARL'){
   for(let j=-3;j<=3;j++){
    const a=.33*j,l=.398-.009*j*j;
    const lobe=[[0,0],[-.062,l-.076],[-.05,l-.019],[0,l],[.05,l-.019],[.062,l-.076]];
    const shell=(w,h)=>lobe.map(([x,y])=>[x*w*Math.cos(a)+y*h*Math.sin(a),y*h*Math.cos(a)]);
    casting(shell(1,1),.18,.159,gold);
    casting(shell(.79,.969),.345,.013,j%2?'#77c8dd':'#f9f6d8');
   }
   for(const s of [-1,1])for(let i=0;i<4;i++)stud(s*(.155+.066*i),.056-.002*i,.034-i*.004,f.gem);
   jewel(0,.119,.387,.134,gold);jewel(0,.127,.426,.118,f.gem);
  }else if(name==='EMERALD'){
   for(let i=-4;i<=4;i++){
    const x=i*.088,h=.392-Math.abs(i)*.078;
    box(x,1.929+h/2,.255,.085,h,.122,gold);
    box(x,1.935+h/2,.32,.06,h-.025,.014,f.shade);
    box(x,1.94+h/2,.33,.014,h-.048,.011,f.light);
   }
   const cut=[[-.088,.037],[-.151,.101],[-.151,.257],[-.087,.327],[.087,.327],[.151,.257],[.151,.101],[.088,.037]];
   casting(cut,.206,.158,gold);
   // Taper the facets into a raised table. Shared edges leave no slits.
   const ring=(scale,z)=>cut.map(([x,y])=>[x*scale,1.929+.182+(y-.182)*scale,z]);
   const rim=ring(.93,.374), table=ring(.69,.421),mid=[0,2.111,.421];
   const stones=['#13cf8a','#037955','#00a357','#98ffcd','#fbfff4','#56eaa0','#066045','#009664'];
   const colors=['#064731','#0a8a55','#11b377','#09604f','#14e789','#0cd580','#08372c','#005839'];
   const xyz=[],rgb=[],uv=[];
   function facet(a,b,c,...tints){
    xyz.push(...a,...b,...c);uv.push(0,0,0,0,0,0);
    for(const col of tints)rgb.push(...new T.Color(col).toArray());
   }
   for(let i=0;i<8;i++){
    const j=(i+1)%8;
    facet(rim[i],table[i],rim[j],stones[i],stones[i],stones[i]);
    facet(rim[j],table[i],table[j],stones[i],stones[i],stones[i]);
    facet(mid,table[j],table[i],'#03503b',colors[j],colors[i]);
   }
   const g=new T.BufferGeometry();
   g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
   g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
   g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));parts[0].push(g);
  }else if(name==='SAPPHIRE'){
   for(const s of [-1,1])for(let j=0;j<3;j++){
    const h=.24-.073*j;
    plate([[.08*s,h-.07],[(.355-j*.05)*s,h-.05],[(.413-j*.05)*s,h],[.08*s,h]],f.case,.81);
   }

   add(new T.CylinderGeometry(.176,.176,.166,24).rotateX(Math.PI/2),0,2.102,.286,gold);
   add(new T.CylinderGeometry(.154,.154,.024,24).rotateX(Math.PI/2),0,2.102,.376,f.shade);
   for(let i=0;i<8;i++){
    const a=i*turn/8,r=i%2?.121:.21;
    casting([[-.028,.029],[0,r],[.028,.029]].map(([x,y])=>[x*Math.cos(a)+y*Math.sin(a),.173+y*Math.cos(a)-x*Math.sin(a)]),.398,.018,i%2?f.light:light);
   }
   jewel(0,.173,.439,.05,f.gem);
  }else{
   plate([[-.29,.036],[-.368,.305],[-.189,.188],[0,.381],[.189,.188],[.368,.305],[.29,.036]],f.case);
   for(const s of [-1,1])stud(.365*s,.293,.036,f.gem);
   stud(0,.383,.042,f.gem);stud(0,.17,.064,f.light);
   for(let i=-4;i<=4;i++)stud(i*.063,.052,.022,light);
  }
  crests[name]=join(parts[0]);
 }
 const knobs={};
 for(const [name,f] of Object.entries(finishes)){
  knobs[name]=new T.MeshStandardMaterial({color:f.gem,roughness:.2,emissive:f.gem,emissiveIntensity:.24});
 }
 return {drum,band,bright,crests,knobs,atlas:enamel(low),staticParts:[[main,bright],[join(parts[1]),grain,true],[new T.PlaneGeometry(.681,.429).translate(0,1.38,.455),glass]],
 shaft:new T.CylinderGeometry(.019,.026,.397,low?6:10).translate(0,.198,0),knob:new T.SphereGeometry(.066,low?8:16,low?5:10).translate(0,.402,0),brass:new T.MeshStandardMaterial({color:0xffc36a,metalness:.42,roughness:.23,emissive:0x734411})};
}
export function machines(host,stations,low=false){
 if(!kits.has(low))kits.set(low,resources(low));
 const k=kits.get(low),bank=new T.Group();bank.name='Treasure bank';host.add(bank);
 const poses=stations.map(({id,x,y=0,z,yaw})=>{
  const root=new T.Group();root.name=id;root.position.set(x,y,z);root.rotation.y=yaw;bank.add(root);root.updateMatrix();
  const style=slotFace(id),f=finishFor(id);
  const lever=new T.Group();lever.position.set(.578,1.12,.21);lever.rotation.x=.29;lever.add(new T.Mesh(k.shaft,k.brass),new T.Mesh(k.knob,k.knobs[style]));root.add(lever);
  const reels=[-1,0,1].map((s,i)=>{const m=new T.Mesh(k.drum,k.band);m.position.set(.226*s,1.36,.212);m.rotation.x=stopAngle(f.idle[i]);root.add(m);return m});
  root.userData.treasure={lever,reels,style};return root;
 });
 function batch(geo,mat,roots,tint=false){
  if(!roots.length)return;
  const m=new T.InstancedMesh(geo,mat,roots.length);
  roots.forEach((o,i)=>{
   m.setMatrixAt(i,o.matrix);
   if(tint)m.setColorAt(i,new T.Color(finishFor(o.name).case));
  });
  m.computeBoundingSphere();bank.add(m);
 }
 for(const [geo,mat,tint] of k.staticParts)batch(geo,mat,poses,tint);
 for(const [style,g] of Object.entries(k.crests))batch(g,k.bright,poses.filter(o=>o.userData.treasure.style===style));
 if(poses.length)bank.add(new T.Mesh(facePanels(poses),k.atlas));
 return bank;
}
