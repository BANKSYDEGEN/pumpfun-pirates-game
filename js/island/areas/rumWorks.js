// North-facing still house. All dimensions in metres in the on-foot world.
// The walk surface is the valley itself. No platform, step or roof deck.
import * as T from 'three';
import { surface } from './frontierSurface.js';

const PI = Math.PI, sides = [-1, 1], v = (...a) => new T.Vector3(...a);
const beam = 0x926242, oak = 0xbf8853, end = 0x67432e, tar = 0x44312b;
const green = 0x25655b, white = 0xffedce, stone = 0xd3b795, soot = 0x514341;
const brass = 0xffc16a, iron = 0x4e4a46, copper = 0xed884b, verdigris = 0x498b79;
const tile = [0xad4f32,0xb14f2e,0xc26643,0xc9613b,0x9c442c];
const towerX = 122.4, towerZ = -314, axleY = 12.35;
const rows = [-318,-312.8,-307.6,-302.4];
const posts = [96.1,101.7,118.3];
const chimney = [98.6,-305.3];
const stillZ = -312.8;
const stacks = [[103.4,stillZ,3],[114.75,-304.4,4],[105.6,-304.4,4]];
const vats = [[116.1,stillZ,1.5],[115.8,-308.4,1.25],[99.1,stillZ,1.3]];

export function registerRumWorks(h) {
  for(const x of posts) for(const z of rows) h.addBox(x,z,.64,.64,0);
  for(const s of sides) {
    h.addBox(110+5.2*s,-302.4,6.2,.58,0);
    h.addBox(110+4.3*s,-318,.68,.68,0);
  }
  h.addBox(96.1,-310.2,.53,15.6,0);
  h.addBox(98.9,-302.4,5.6,.55,0);
  h.addBox(...chimney,2.7,2.7,0);
  h.addBox(106.4,-318.2,1.07,1.15,0);
  h.addCirc(towerX,towerZ,2.61);
  for(const [x,z,n] of stacks) h.addBox(x,z,n*.99,1.45,0);
  for(const [x,z,r] of vats) h.addCirc(x,z,r+.06);
  h.addCirc(110,stillZ,1.77);
  h.addBox(110,stillZ-1.64,1.39,.5,0);
  h.addCirc(106.75,stillZ,1.1);
  h.addBox(106.75,stillZ-1.28,.87,.74,0);
}

// Pack runs by finish. Only the moving sails and the hot coals need their own transforms.
function writer(group, low, material) {
  const batches = new Map(), unit = new T.BoxGeometry(), cylinders = new Map();
  const p=v(), n=v(), normal=new T.Matrix3(), color=new T.Color(), q=new T.Quaternion();
  const m=new T.Matrix4(), up=v(0,1,0), e=new T.Euler();
  function emit(geo,kind,tint,x,y,z,rot=null,w=1,h=1,d=1) {
    if(group.name.endsWith('_distant'))kind='wood';
    let b = batches.get(kind);
    if(!b) batches.set(kind,b={positions:[],normals:[],colors:[],uv:[],indices:[]});
    const {position:P,normal:N,uv:UV}=geo.attributes, offset=b.positions.length/3;
    color.setHex(tint);
    m.compose(p.set(x,y,z),rot || q.identity(),n.set(w,h,d));
    normal.getNormalMatrix(m);
    for(let i=0;i<P.count;i++) {
      p.fromBufferAttribute(P,i).applyMatrix4(m);
      n.fromBufferAttribute(N,i).applyNormalMatrix(normal);
      b.positions.push(p.x,p.y,p.z); b.normals.push(n.x,n.y,n.z);
      // Darken the soffits and the foot of the building. Preserve local grain along the timber.
      let f=(1+.24*Math.min(0,n.y))*(.64+.36*Math.min(1,Math.max(0,p.y)*1.1));
      if (kind==='hot'||kind==='sail') f=1;
      if (kind==='copper') {
        // Broad, warm bounce from the open bays and cool ribs reflected
        // across the metal. The PBR highlight remains view dependent.
        const bay=Math.pow(Math.max(0,n.x*.728-n.z*.686),26)
          +.7*Math.pow(Math.max(0,-n.x*.42-n.z*.906),40);
        f*=.77+.23*Math.sin(11*n.x+2*n.y)+.51*Math.max(0,n.y)+.65*bay;
        b.colors.push(color.r*f+.22*bay,color.g*f+.154*bay,color.b*f+.098*bay);
      } else b.colors.push(color.r*f,color.g*f,color.b*f);
      if(geo===unit) {
        const a=P.getX(i)*w, r=P.getZ(i)*d, c=P.getY(i)*h;
        const U=N.getX(i)?r:a,V=N.getY(i)?r:c;
        const turn=kind==='wood'&&h>w&&h>d;
        b.uv.push((turn?V:U)*.54+x,(turn?U:V)*.54+z);
      } else b.uv.push(UV.getX(i),UV.getY(i));
    }
    if(geo.index) for(const a of geo.index.array)b.indices.push(offset+a);
    else for(let i=0;i<P.count;i++)b.indices.push(offset+i);
  }
  const turn=(rx=0,ry=0,rz=0)=>q.setFromEuler(e.set(rx,ry,rz,'YXZ'));
  function box(k,c,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
    emit(unit,k,c,x,y,z,turn(rx,ry,rz),w,h,d);
  }
  function cyl(k,c,x,y,z,rt,rb,h,seg=low?10:16,rx=0,rz=0) {
    const id=rt/rb+'-'+seg;
    if(!cylinders.has(id)) cylinders.set(id,new T.CylinderGeometry(rt/rb,1,1,seg));
    emit(cylinders.get(id),k,c,x,y,z,turn(rx,0,rz),rb,h,rb);
  }
  function link(k,c,a,b,w,d=w) {
    const t=v(...b).sub(v(...a)), h=t.length(), o=v(...a).lerp(v(...b),.5);
    emit(unit,k,c,o.x,o.y,o.z,q.setFromUnitVectors(up,t.normalize()),w,h,d);
  }
  function pipe(k,c,points,r,steps=points.length*2) {
    const curve=new T.CatmullRomCurve3(points.map(a=>v(...a)));
    emit(new T.TubeGeometry(curve,steps,r,low?6:10,false),k,c,0,0,0);
  }
  function ring(k,c,x,y,z,r,width,vertical=false) {
    emit(new T.TorusGeometry(r,width,low?3:5,low?12:24),k,c,x,y,z,turn(vertical?0:PI/2));
  }
  function flush() {
    for(const [kind,b] of batches) {
      const g=new T.BufferGeometry();
      for(const [key,src,size] of [['position','positions',3],['normal','normals',3],['color','colors',3],['uv','uv',2]])
        g.setAttribute(key,new T.Float32BufferAttribute(b[src],size));
      g.setIndex(b.indices); g.computeBoundingSphere();
      const mesh=new T.Mesh(g,material(kind));
      mesh.name=group.name+'_'+kind;
      mesh.receiveShadow=true; mesh.castShadow=!low&&kind!=='hot';
      group.add(mesh);
    }
    batches.clear();
  }
  function stave(kind,t,a,b,c,d){
    const key=kind==='wood'?'wood':'metal';
    let g=batches.get(key);
    if(!g)batches.set(key,g={positions:[],normals:[],colors:[],uv:[],indices:[]});
    const i=g.positions.length/3;
    const ab=v(...b).sub(v(...a)),ac=v(...c).sub(v(...a));
    const nor=v().crossVectors(ab,ac).normalize();
    color.setHex(t);
    for(const u of d?[a,b,c,d]:[a,b,c]){
      const f=(key==='wood'?1.20:1.06)+.22*nor.y+.12*Math.sin(13*nor.x+2*nor.y);
      g.positions.push(...u);g.normals.push(nor.x,nor.y,nor.z);
      g.colors.push(color.r*f,color.g*f,color.b*f);
      const axis=Math.abs(nor.z)>.93;
      g.uv.push(axis?u[0]*.46:u[2]*.61,axis?u[1]*1.14:(u[1]+u[0]*.43)*1.14);
    }
    g.indices.push(i,i+1,i+2);if(d)g.indices.push(i,i+2,i+3);
  }
  return {box,cyl,link,emit,turn,pipe,ring,flush,stave};
}

function roof(w, far, low) {
  const {box,cyl,link}=w, ridge=10.4, run=9, rise=4.28, mid=-310.2;
  const angle=Math.atan2(rise,run), len=Math.hypot(run,rise);
  for(const s of sides) {
    const x=110+s*run/2, y=ridge-rise/2;
    box('stone',tile[1],x,y,mid,len,.21,17.52,0,0,-angle*s);
    box('wood',end,110+run*s,6.02,mid,.22,.35,17.6);
    box('wood',green,110+run*s,6.1,mid,.28,.13,17.7);
    if(!far) {
      // Rounded pan-tile ridges follow both falls of the roof.
      const count=low?30:59;
      for(let i=0;i<=count;i++)
        cyl('stone',tile[(i*7+3)%5],x+s*.057,y+.115,mid-8.66+17.32*i/count,.091,.097,len,5,0,PI/2-s*angle);
      if(!low) for(let i=1;i<19;i++) {
        const t=i/19;
        box('stone',tile[(i+2)%5],110+s*(run*t+.081),ridge-rise*t+.167,mid,.058,.058,17.48,0,0,-s*angle);
      }
      for(const z of rows){
        link('wood',beam,[110,10.16,z],[110+s*8.85,5.94,z],.25,.29);
        link('wood',oak,[110+s*8.3,4.77,z],[110+s*6.75,5.98,z],.2);
        link('wood',end,[110+s*4.8,6.13,z],[110+s*.1,9.72,z],.22);
        if(!low&&z===rows[0]) for(const t of [.28,.58,.86])
          box('wood',end,110+s*run*t,ridge-rise*t-.23,mid,.18,.25,17.41,0,0,-s*angle);
        // Longitudinal knees face inwards at either end.
        if(z!==rows[3])link('wood',beam,[110+s*8.3,4.85,z],[110+s*8.3,6,z+1.4],.23);
        if(z!==rows[0])link('wood',beam,[110+s*8.3,4.85,z],[110+s*8.3,6,z-1.4],.23);
      }
    }
    for(const z of [-318.92,-301.48]){
      box('wood',green,x,y-.05,z,len+.28,.4,.18,0,0,-s*angle);
      box('wood',white,x,y+.065,z,len+.28,.081,.22,0,0,-s*angle);
    }
  }
  cyl('stone',tile[2],110,ridge+.1,mid,.19,.19,17.84,8,PI/2);
  for(const z of rows){
    box('wood',beam,110,6.01,z,16.9,.35,.35);
    box('wood',oak,110,7.99,z,.28,4.08,.27);
  }
  for(const z of [rows[0],rows[3]]) {
    for(const s of sides){
      box('wood',green,110+4.3*s,7.07,z,.29,2.2,.27);
      link('wood',beam,[110+s*4.3,4.57,z],[110+s*2.95,6,z],.21);
      link('wood',beam,[110+s*4.3,4.57,z],[110+s*5.65,6,z],.21);
    }
    if(!far)for(let i=-12;i<=12;i++){
      const h=3.94-Math.abs(i)*.292;
      box('wood',[0x406959,0x477164,0x355749][(i+12)%3],110+i*.614,6.1+h/2,z,.6,h,.07);
    }
    box('wood',green,110,5.99,z,16.87,.47,.45);
    box('wood',brass,110,5.86,z,16.82,.047,.47);
  }
  // Western cooperage, lean-to with a pitched tile roof.
  box('stone',tile[0],98.65,5.35,mid,7.1,.21,17.51,0,0,.285);
  box('wood',end,95.25,4.22,mid,.24,.36,17.56);
  box('wood',green,98.65,5.24,-318.94,7.15,.38,.19,0,0,.285);
  if(!far) {
    for(let i=0;i<=(low?26:50);i++)
      cyl('stone',tile[(i*3)%5],98.61,5.47,-318.84+17.3*i/(low?26:50),.09,.09,7.1,5,0,PI/2+.285);
    for(const z of rows)box('wood',beam,98.65,5.11,z,7.1,.22,.27,0,0,.285);
  }
}

function house(w,far,low) {
  const {box,cyl,link}=w;
  roof(w,far,low);
  for(const x of [...posts,105.7,114.3])for(const z of x===105.7||x===114.3?[-318]:rows){
    const h=x===96.1?4.45:6.04;
    box('wood',x===105.7||x===114.3?green:beam,x,h/2,z,.365,h,.365);
    box('stone',stone,x,.28,z,.61,.95,.61);
    if(far)continue;
    box('stone',white,x,.77,z,.69,.18,.69);
    for(const y of [.95,h-.43]){
      box('metal',iron,x,y,z,.415,.135,.41);
      if(!low)cyl('metal',brass,x,y,z-.215,.046,.046,.045,6,PI/2);
    }
    if(z===-318&&x!==96.1) {
      box('metal',iron,x,3.68,z-.45,.09,.09,.68);
      cyl('metal',iron,x,3.47,z-.68,.026,.026,.46,6);
      cyl('metal',brass,x,3.19,z-.68,.08,.27,.17,6);
      cyl('hot',0xffaf58,x,2.88,z-.68,.195,.154,.5,6);
      cyl('metal',iron,x,2.64,z-.68,.215,.18,.12,6);
      if(!low)for(const s of sides)box('metal',iron,x+s*.13,2.88,z-.78,.033,.5,.04);
    }
  }
  // Brace the raised eaves over the loading bays. The end grain is
  // plated to protect the joinery above the still and barrel doors.
  if(!far&&!low)for(const x of [101.7,105.7,114.3,118.3]){
    for(const s of sides){
      if(x+s*1.46<101.6||x+s*1.46>118.4)continue;
      link('wood',oak,[x,4.41,-318.04],[x+s*1.432,5.915,-318.04],.206,.257);
      if(!low)link('wood',green,[x,4.78,-318.21],[x+s*1.03,5.92,-318.21],.094,.082);
    }
    box('wood',beam,x,4.534,-318.015,.481,.297,.473);
    box('metal',brass,x,4.552,-318.261,.281,.116,.046);
  }
  // Continuous rear wall leaves a 4.2 m cart exit at the centre.
  for(const s of sides) {
    const x=110+5.2*s;
    box('stone',white,x,2.94,-302.4,6.2,6.16,.49);
    box('stone',stone,x,.52,-302.4,6.22,1.24,.61);
    box('wood',green,110+2.15*s,3,-302.4,.24,6,.61);
    if(!far)for(const f of sides) {
      const z=-302.4+f*.26;
      box('wood',tar,x,3.2,z,3.52,3.3,.05);
      for(let i=-4;i<=4;i++)box('wood',green,x+i*.41,3.2,z+f*.04,.092,3.3,.11);
      for(let i=-4;i<=4;i++)box('wood',oak,x,3.2+i*.397,z+f*.046,3.52,.074,.1);
      box('stone',white,x,1.56,z,3.76,.18,.39);
    }
  }
  box('stone',stone,96.1,2.14,-310.2,.48,4.57,15.6);
  box('stone',stone,98.9,2.11,-302.4,5.6,4.48,.46);
  // Tall battered flue, darkened at the throat.
  const [cx,cz]=chimney;
  box('stone',0xa0573d,cx,2.62,cz,2.7,5.8,2.7);
  cyl('stone',0xca7752,cx,9.22,cz,.78,1.3,10,8);
  for(const [y,r,h,c] of [[5.4,1.37,.33,stone],[10.5,1.08,.18,stone],[13.72,.98,.21,soot],[14.05,1,.32,stone],[14.32,1.02,.23,soot],[14.44,.74,.03,tar]])
    cyl('stone',c,cx,y,cz,r,r,h,8);
  if(!low&&!far)for(let i=0;i<18;i++){
    const y=5.65+.45*i,r=1.25-.052*(y-5.65);
    cyl('stone',i%3?0xa85d41:0xb66e49,cx,y,cz,r,r+.004,.047,8);
  }
  if(far)return;
  // Large worn flags in the shaded work floor. Gaps expose the bedding.
  box('stone',0x846b55,107,.001,-310.2,22.6,.026,16);
  const nx=low?10:17,nz=low?9:15;
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
    const x=95.7+(i+.5)*22.6/nx;
    const c=[0xcfad87,0xcaa483,0xd6b899,0xc9ab91,0xc0a78b][(i*7+j*3+i*j)%5];
    box('stone',c,x,-.035,-318.2+(j+.5)*16/nz,22.6/nx-.018,.132+(i*3+j)%3*.003,16/nz-.018);
  }
}

function mill(w,far,low) {
  const {box,cyl,link,ring}=w, x=towerX,z=towerZ;
  const disk=(y,t,b,h,c,k='stone')=>cyl(k,c,x,y,z,t,b,h,low?14:24);
  disk(5.8,1.72,2.64,12.05,white);
  disk(1.75,2.4,2.66,3.86,stone);
  disk(3.69,2.52,2.54,.24,white);
  disk(10.28,2.03,2.04,.45,green,'wood');
  disk(11.67,2.28,2.24,.39,beam,'wood');
  disk(12.13,1.93,2.02,.97,green,'wood');
  disk(13.4,.8,2.32,1.94,tile[2]);
  disk(14.78,.08,.85,1.05,verdigris,'metal');
  disk(15.29,.15,.15,.38,brass,'metal');
  disk(8.5,2.42,2.21,.23,end,'wood');
  cyl('wood',beam,x,axleY,-316.78,.412,.412,5.53,12,PI/2);
  if(far)return;
  for(let i=0;i<16;i++){
    const a=i*PI/8,s=Math.sin(a),c=Math.cos(a);
    link('wood',beam,[x+1.95*s,7.85,z+1.95*c],[x+2.34*s,8.48,z+2.34*c],.118);
    box('wood',beam,x+2.33*s,9.04,z+2.33*c,.08,1,.08);
    if(i%4!==0)continue;
    for(const [y,r] of [[5.75,2.19],[7.19,2.08],[10.99,1.82]]) {
      box('wood',tar,x+r*s,y,z+r*c,.77,1.04,.12,0,a);
      box('stone',white,x+(r+.03)*s,y-.49,z+(r+.03)*c,.96,.14,.24,0,a);
      for(let j=-2;j<=2;j++)box('wood',green,x+(r+.086)*s,y+j*.161,z+(r+.086)*c,.69,.111,.064,.4,a);
    }
  }
  ring('wood',green,x,9.52,z,2.34,.07);
  if(!low)ring('wood',oak,x,9.1,z,2.34,.036);
  for(let i=0;i<6;i++)disk(12.68+i*.293,2.244-i*.23,2.28-i*.23,.064,tile[(i+2)%5]);
  box('wood',end,x,1.39,z-2.53,1.55,2.87,.27);
  for(let j=-3;j<=3;j++)box('wood',green,x+j*.209,1.37,z-2.69,.196,2.79,.062);
  for(const y of [.45,2.1])box('metal',iron,x,y,z-2.73,1.42,.14,.076);
}

function rotor(w,low,far) {
  const {box,cyl,link,emit}=w;
  for(let i=0;i<4;i++){
    const a=i*PI/2,c=Math.cos(a),s=Math.sin(a);
    const P=(x,y,z=0)=>[c*x-s*y,c*y+s*x,z];
    link('wood',end,P(0,0),P(0,7.74),.176,.19);
    link('wood',beam,P(1.4,2,.11),P(1.4,7.61,.14),.087,.071);
    // Sailcloth cupped under load, laced to two spars. It moves with the axle.
    const sheet=new T.PlaneGeometry(1,1,low?2:4,low?3:9), pos=sheet.attributes.position;
    for(let j=0;j<pos.count;j++){
      const u=pos.getX(j)+.5,t=pos.getY(j)+.5;
      pos.setXYZ(j,...P(.065+u*1.25,2.25+t*5.15,u*.13-Math.sin(u*PI)*(.19+.037*Math.cos(t*PI*10))));
    }
    sheet.computeVertexNormals();emit(sheet,'sail',0xffe3ad,0,0,0);
    const n=far?1:low?5:11;
    for(let j=0;j<=n;j++){
      const y=2+j*5.6/n;
      link('wood',beam,P(-.21,y,-.035),P(1.54,y,.106),.067,.067);
    }
    if(!far){
      link('wood',green,P(.08,2.74,-.075),P(1.36,2.74,.02),.24,.18);
      link('wood',green,P(.08,7.13,-.075),P(1.36,7.13,.02),.24,.18);
    }
  }
  cyl('wood',beam,0,0,0,.45,.52,.57,12,PI/2);
  cyl('wood',brass,0,0,-.29,.23,.32,.22,10,PI/2);
}

// Coopered barrel, local axis +y (rotated onto the rack by the writer).
// Four smooth stave rings and two flat end fans use exactly the old two
// overlapping cylinders' 96 triangles. Keep the original footprint and
// iron hoop/face/bung positions. Low keeps a compact eight-sided shape;
// Far remains the original simplified rack.
export function cooperageCaskGeometry(n=12) {
  const ys=[-.69,-.255,.255,.69],rs=[.441,.47,.47,.441];
  const p=[],normal=[],uv=[],idx=[];
  for(let i=0;i<ys.length;i++){
    const slope=-.058*ys[i]/(.69*.69);
    for(let j=0;j<=n;j++){
      const a=2*PI*j/n,c=Math.cos(a),s=Math.sin(a),l=Math.hypot(1,slope);
      p.push(rs[i]*c,ys[i],rs[i]*s);normal.push(c/l,-slope/l,s/l);uv.push(j/n,(ys[i]+.69)/1.38);
    }
  }
  for(let i=0;i<ys.length-1;i++)for(let j=0;j<n;j++){
    const a=i*(n+1)+j,b=a+1,c=a+n+1,d=c+1;idx.push(a,c,b,b,c,d);
  }
  for(const sign of sides){
    const center=p.length/3,y=sign*.69;
    p.push(0,y,0);normal.push(0,sign,0);uv.push(.5,.5);
    for(let j=0;j<n;j++){
      const a=2*PI*j/n,c=Math.cos(a),s=Math.sin(a);
      p.push(.441*c,y,.441*s);normal.push(0,sign,0);uv.push(.5+.5*c,.5+.5*s);
    }
    for(let j=0;j<n;j++){
      const a=center+1+j,b=center+1+(j+1)%n;
      if(sign>0)idx.push(center,b,a);else idx.push(center,a,b);
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
  return g;
}
// A cooper's head is made from fitted boards. Burnt maker initials and
// narrow board joints are shallow surface marks, not raised iron brackets.
// Use the existing wood finish and batch, with face-local UVs like the
// underlying cap. Both ends stay within the original rack footprint.
function headLines(segments) {
  const g=new T.BufferGeometry(), positions=[], normals=[], uv=[], indices=[];
  for(const [ax,ay,bx,by,width] of segments){
    const l=Math.hypot(bx-ax,by-ay), tx=-(by-ay)/l*width*.5, ty=(bx-ax)/l*width*.5;
    const i=positions.length/3;
    for(const [x,y] of [[ax-tx,ay-ty],[bx-tx,by-ty],[bx+tx,by+ty],[ax+tx,ay+ty]]){
      positions.push(x,y,0);normals.push(0,0,1);uv.push(.5+x/.758,.5-y/.758);
    }
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(indices);
  return g;
}

function cooperage(w,low,far) {
  const {box,cyl,ring,link,emit,turn}=w;
  const cask=!far?cooperageCaskGeometry(low?8:12):null;
  const seams=low||far?null:headLines([-.211,-.058,.147].map(x=>{
    const r=Math.sqrt(.351*.351-x*x);
    return [x,-r,x,r,.0045];
  }));
  const maker=low||far?null:headLines([
    // "GR" (Gallows Rum), a restrained burnt mark, not a floating label.
    [-.024,.119,-.081,.119,.01],[-.081,.119,-.081,.035,.01],
    [-.081,.035,-.024,.035,.01],[-.024,.035,-.024,.075,.01],
    [-.024,.075,-.049,.075,.01],[.024,.035,.024,.119,.01],
    [.024,.119,.081,.119,.01],[.081,.119,.081,.078,.01],
    [.081,.078,.024,.078,.01],[.045,.078,.087,.035,.01]
  ]);

  for(const [x,z,n] of stacks) {
    box('wood',end,x,.16,z,n,.29,1.4);
    if(far) { box('wood',oak,x,.94,z,n*.96,1.8,1.37);continue; }
    for(let row=0;row<2;row++)for(let i=0;i<n-row;i++) {
      const ox=x+(i-(n-1-row)/2)*.967,y=.76+row*.85;
      if(cask)emit(cask,'wood',low?(i%2?oak:beam):(i%2?0xc0874f:0x926039),ox,y,z,turn(PI/2));
      else cyl('wood',i%2?oak:beam,ox,y,z,.441,.441,1.38,8,PI/2);
      for(const s of sides){
        cyl('metal',iron,ox,y,z+.58*s,.477,.477,.123,low?8:12,PI/2);
        if(!low){
          cyl('wood',oak,ox,y,z+.685*s,.379,.379,.055,12,PI/2);
          // Head boards follow the actual vertical grain. The iron brand
          // varies slightly in strike, position and char between casks.
          emit(seams,'wood',0xa87e50,ox,y,z+.7145*s,turn(0,s<0?PI:0));
          const strike=(i+row*2+(n===4?2:0)+(x>110?1:0)+(s<0?2:0))%5;
          const skew=[-.105,.045,.112,-.058,.022][strike];
          emit(maker,'wood',[0x785235,0x6c4730,0x8b633e,0x745139,0x825b38][strike],
            ox+(.012*strike-.024)*s,y-.015+.009*strike,z+.7152*s,turn(0,s<0?PI:0,skew));
        }
        if(!low){
          cyl('metal',iron,ox,y,z+.255*s,.491,.491,.089,12,PI/2);
          cyl('wood',tar,ox,y-.187,z+.706*s,.053,.053,.047,6,PI/2);
        }
      }
      if(cask&&!low&&!row)for(const s of sides)
        box('wood',end,ox+s*.35,.366,z,.19,.154,1.19,0,0,s*.31);
    }
  }
  cask?.dispose();seams?.dispose();maker?.dispose();
  for(const [x,z,r] of vats){
    const h=1.68*r;
    if(low||far)cyl('wood',oak,x,h*.5,z,r*.96,r,h,low?12:20);
    else {
      // Producer's individually fitted vat staves; the existing top cover,
      // hoops and lower footprint stay, with no new draw batch.
      for(let j=0;j<24;j++){
        const post=(i,t,offset=0)=>[x+(r*(1-.04*t)+offset)*Math.sin(i*PI/12),h*t,z+(r*(1-.04*t)+offset)*Math.cos(i*PI/12)];
        w.stave('wood',[0x936539,0x93613a,0x764827,0x895338,0xa66f39][j%5],post(j,0),post(j+1,0),post(j+1,1),post(j,1));
        w.stave('wood',0x4a2f1d,post(j,0,.003),post(j+.045,0,.003),post(j+.045,1,.003),post(j,1,.003));
      }
    }
    for(const t of [.1,.52,.92])cyl('metal',iron,x,h*t,z,r*(1.04-.04*t),r*(1.04-.04*t),.13,low?12:20);
    if(far)continue;
    cyl('wood',0x58271a,x,h,z,r*.92,r*.92,.024,16);
    ring('wood',oak,x,h,z,r*.929,.066);
    if(!low){
      // Forged sampling spigot and lever, adapted from the handoff;
      // compact front clearance and existing metal/wood batches.
      const b=h*.33,k=z+r*.985-.08;
      cyl('metal',iron,x,b,k,.19,.19,.096,12,PI/2);
      cyl('metal',brass,x,b,k+.04,.126,.14,.074,12,PI/2);
      cyl('metal',brass,x,b,k+.168,.075,.094,.259,10,PI/2);
      cyl('metal',brass,x,b-.067,k+.29,.075,.059,.212,9);
      cyl('metal',iron,x,b+.09,k+.255,.034,.034,.191,8);
      cyl('wood',end,x,b+.191,k+.255,.042,.049,.368,9,0,0,PI/2);
    }
    box('wood',end,x,h+.09,z,2.16*r,.151,.32);
    cyl('metal',brass,x,h+.22,z,.24,.24,.16,10);
  }
  // Mill drive shaft runs above eye level, leaving the east passage unobstructed.
  cyl('wood',beam,119.1,4.6,stillZ,.154,.154,6.28,10,0,PI/2);
  cyl('metal',iron,116.1,3.53,stillZ,.147,.15,2.14,8);
  cyl('metal',brass,116.1,4.55,stillZ,.374,.374,.46,12);
}

function alembic(w,low,far) {
  const {cyl,box,pipe,ring,emit}=w,x=110,z=stillZ;
  const segments=far?8:low?14:30;
  cyl('stone',0xb26343,x,.62,z,1.63,1.77,1.48,segments);
  cyl('metal',soot,x,1.4,z,1.7,1.73,.21,segments);
  // Hammered single-belly pot and swan neck, narrowed above the vapour dome.
  const belly=far?[[1.19,1.43],[1.56,2.42],[1.3,3.2],[.38,3.87],[.58,4.51],[.17,5.28]]:[[1.19,1.43],[1.37,1.55],[1.51,1.88],[1.56,2.39],[1.52,2.71],[1.41,3.03],[1.27,3.24],[.98,3.47],[.65,3.58],[.46,3.71],[.37,3.9],[.42,4.2],[.61,4.38],[.62,4.6],[.47,4.87],[.24,5.06],[.17,5.28],[0,5.28]];
  emit(new T.LatheGeometry(belly.map(a=>new T.Vector2(...a)),segments),'copper',copper,x,0,z);
  if(!far)for(const [y,r,c] of [[1.58,1.416,iron],[2.46,1.615,brass],[3.57,.747,brass],[4.27,.538,brass]])
    cyl('copper',c,x,y,z,r,r,.123,segments);
  pipe('copper',copper,[[110,5.09,z],[109.97,5.45,z],[109.55,5.64,z],[106.9,4.98,z],[106.75,4.62,z],[106.75,4.24,z]],.15,low?9:17);
  cyl('wood',beam,106.75,.67,z,1,1.07,1.42,segments);
  if(far)return;
  for(const y of [.16,1.26])cyl('metal',iron,106.75,y,z,1.083,1.089,.157,segments);
  const turns=low?3:5,steps=turns*(low?9:16);
  const coil=[[106.75,4.34,z],[106.83,4.15,z],[107.4,4.04,z]];
  for(let i=0;i<=steps;i++)coil.push([106.75+.744*Math.cos(i/steps*turns*2*PI),3.93-2.64*i/steps,z+.744*Math.sin(i/steps*turns*2*PI)]);
  pipe('copper',0xffa761,coil,.095,steps+4);
  for(const t of sides)box('metal',verdigris,106.75+t*.79,2.68,z,.078,2.64,.085);
  pipe('copper',brass,[[106.75,1.08,z-.8],[106.75,1.07,z-1.23],[106.75,.91,z-1.31]],.072);
  cyl('copper',copper,106.75,.23,z-1.3,.4,.335,.5,12);
  cyl('wood',0x6b2b1d,106.75,.48,z-1.3,.36,.36,.017,12);
  // Sooted fire door with a brass arch and vertical grate.
  box('metal',iron,x,.56,z-1.62,1.43,1.17,.47);
  box('hot',0xff721e,x,.51,z-1.87,1.12,.73,.058);
  for(let i=-3;i<4;i++)box('metal',iron,x+i*.157,.53,z-1.915,.048,.79,.075);
  for(let i=0;i<9;i++){
    const a=PI*i/8;
    box('stone',i%2?0xcc7648:0xae654a,x+.792*Math.cos(a),.74+.56*Math.sin(a),z-1.651,.22,.29,.475,0,0,a);
  }
  cyl('copper',brass,x,2.65,z-1.58,.38,.38,.215,20,PI/2);
  cyl('stone',white,x,2.65,z-1.705,.298,.298,.05,20,PI/2);
  box('metal',tar,x+.067,2.727,z-1.74,.035,.272,.024,0,0,-.72);
  if(!low) {
    for(let i=-9;i<=9;i++){
      const a=i*.158;
      cyl('copper',0xffd987,x+1.619*Math.sin(a),2.46,z-1.619*Math.cos(a),.038,.038,.056,6);
    }
    for(let i=-5;i<=5;i++){
      const a=i*.239;
      box('metal',iron,x+.234*Math.sin(a),2.65+.234*Math.cos(a),z-1.742,.016,.05,.014,0,0,-a);
    }
  }
  pipe('copper',verdigris,[[111.3,2.32,z],[112.65,2.32,z],[112.89,2.53,z],[112.9,3.31,z],[113.18,3.57,z],[115.06,3.57,z],[115.26,3.3,z],[115.26,2.41,z]],.112);
  cyl('metal',brass,112.9,2.95,z-.31,.082,.082,.72,10,PI/2);
  ring('metal',0xb43921,112.9,2.95,z-.68,.427,.064,true);
  for(let i=0;i<3;i++)box('metal',0xb43921,112.9,2.95,z-.68,.85,.052,.052,0,0,i*PI/3);
}

function lantern(w) {
  const {box,cyl,ring}=w,x=106.4,z=-318.2;
  box('wood',oak,x,.54,z,1.05,1.14,1.08);
  for(const s of sides)for(const t of sides)box('wood',end,x+s*.47,.54,z+t*.49,.118,1.21,.14);
  for(const y of [.14,1.02])box('wood',beam,x,y,z,1.07,.166,1.15);
  box('wood',beam,x,.58,z-.563,.12,1.19,.079,0,0,-.79);
  cyl('metal',brass,x,1.22,z,.37,.41,.19,8);
  cyl('wood',tar,x,1.61,z,.296,.296,.72,8);
  for(let i=0;i<5;i++)box('metal',brass,x,1.4+.099*i,z-.274,.42,.055,.08,.4);
  for(const s of sides)box('metal',brass,x+s*.22,1.6,z-.241,.052,.65,.058);
  cyl('metal',brass,x,2,z,.096,.411,.247,8);
  ring('metal',iron,x,2.18,z,.106,.026,true);
}

// Paint once per loaded area. The hanging board and gilded edge are also present
// during headless collision checks, where there is no Canvas.
function lettering(group,low,materials){
  if(typeof document==='undefined')return;
  const canvas=document.createElement('canvas');
  canvas.width=low?512:1024;canvas.height=canvas.width/4;
  const c=canvas.getContext('2d');
  if(!c)return;
  c.scale(canvas.width/1024,canvas.height/256);
  c.fillStyle='#153931'; c.fillRect(0,0,1024,256);
  c.fillStyle='#a38754';c.fillRect(0,0,1024,5);c.fillRect(0,251,1024,5);
  c.strokeStyle='#b68946';c.lineWidth=3;c.strokeRect(11,12,1002,232);
  c.textAlign='center'; c.textBaseline='middle';
  c.fillStyle='#e0b26d'; c.font='bold 69px Georgia,serif';c.fillText('G A L L O W S',512,73);
  c.fillStyle='#ffe3a9'; c.font='bold 121px Georgia,serif';c.fillText('RUM WORKS',512,179);
  for(const side of sides) {
    c.save(); c.translate(512,73);c.scale(side,1);
    c.lineWidth=4;c.beginPath();c.moveTo(283,0);c.lineTo(419,0);c.stroke();
    c.translate(444,0);c.rotate(PI/4);c.fillStyle='#dcac5c';c.fillRect(-11,-11,22,22);c.restore();
  }
  const map=new T.CanvasTexture(canvas); map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const mat=new T.MeshBasicMaterial({map,toneMapped:false});
  materials.push(mat);
  const plaque=new T.Mesh(new T.PlaneGeometry(6.8,1.7),mat);
  plaque.rotation.y=PI;plaque.position.set(110,7.074,-318.391);
  plaque.name='gallows_rum_works_sign';
  group.add(plaque);
  return plaque;
}
function sign(w,far){
  const {box,cyl,ring}=w;
  box('wood',end,110,7.074,-318.19,7.14,1.93,.36);
  for(const s of sides){
    box('wood',oak,110,7.074+.917*s,-318.36,7.19,.106,.14);
    box('wood',brass,110+s*3.476,7.074,-318.36,.084,1.77,.14);
  }
  if(far)return;
  cyl('wood',green,110,8.82,-318.22,.758,.758,.176,20,PI/2);
  ring('metal',brass,110,8.82,-318.33,.693,.047,true);
  for(const s of sides){
    box('wood',brass,110+s*.059,8.77,-318.342,.062,.932,.046,0,0,s*.596);
    for(let i=0;i<3;i++)box('wood',brass,110+s*(.18+i*.059),8.91+i*.11,-318.35,.065,.27,.05,0,0,-s*(1.2-i*.29));
  }
}

// Soft, camera-facing vapour in one transparent draw. No point lights,
// framebuffer lookups or shadow-map allocation.
function vapour(low,materials) {
  const count=low?7:15,g=new T.BufferGeometry(),positions=[],uv=[],index=[],seed=[];
  for(let i=0;i<count;i++){
    const steam=i>=Math.ceil(count*.6);
    const x=steam?106.75:chimney[0],y=steam?1.43:14.5,z=steam?stillZ:chimney[1];
    for(let j=0;j<4;j++){
      positions.push(x,y,z);uv.push(j%2,j>>1);seed.push((i*.618034)%1,steam?1:0);
    }
    const k=i*4;index.push(k,k+1,k+2,k+2,k+1,k+3);
  }
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setAttribute('seed',new T.Float32BufferAttribute(seed,2));g.setIndex(index);
  g.computeBoundingSphere();g.boundingSphere.radius+=12;
  const mat=new T.ShaderMaterial({
    uniforms:{clock:{value:0},brewing:{value:0}},
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec2 seed;
      uniform float clock,brewing;
      varying vec2 tc;
      varying float alpha;
      void main(){
        tc=uv*2.-1.;
        float steam=seed.y, age=fract(seed.x+clock*mix(.168,.43,steam));
        float scale=mix(1.,.24,steam);
        vec3 drift=vec3(4.3*age*age+.32*sin(clock*1.7+seed.x*28.),8.5*age,.9*age*sin(9.*seed.x+clock));
        vec4 p=modelViewMatrix*vec4(position+drift*scale,1.);
        p.xy+=tc*scale*(.63+age*2.68);
        alpha=(1.-age)*smoothstep(.0,.18,age)*mix(.16,.45,brewing)*mix(1.,brewing,steam);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 tc;
      varying float alpha;
      void main(){
        float r=dot(tc,tc);
        gl_FragColor=vec4(.72,.69,.61,alpha*(1.-smoothstep(.0,1.,r)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  materials.push(mat);const mesh=new T.Mesh(g,mat);mesh.name='rum_flue_and_worm_vapour';return mesh;
}

export function createRumWorks({H,low=false}){
  const materials=[], cache=new Map(),rotors=[];
  function material(kind){
    if(cache.has(kind))return cache.get(kind);
    let mat;
    if(kind==='hot')mat=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
    else if(kind==='copper')mat=new T.MeshStandardMaterial({vertexColors:true,metalness:.29,roughness:.29,side:T.DoubleSide});
    else if(kind==='sail')mat=surface('cloth',low);
    else mat=surface(kind,low);
    if(kind==='hot'||kind==='copper')materials.push(mat);
    cache.set(kind,mat);return mat;
  }
  const base=H(110,stillZ);
  let plaque;
  function build(far){
    const group=new T.Group();group.name=far?'rum_works_distant':'rum_works';
    group.position.y=base;
    const finish=far?()=>material('wood'):material;
    const w=writer(group,low||far,finish);
    house(w,far,low);mill(w,far,low);sign(w,far);
    cooperage(w,low,far);alembic(w,low,far);
    if(!far){lantern(w);plaque=lettering(group,low,materials);}
    w.flush();
    const blades=new T.Group();blades.name='cane_mill_sails';
    const r=writer(blades,low||far,material);
    rotor(r,low,far);r.flush();blades.position.set(towerX,axleY,-319.5);
    group.add(blades);rotors.push(blades);return group;
  }
  const near=build(false),far=build(true);
  // The Far facade already carries this board and its frame. Share the
  // original two-triangle sign face, without painting/uploading another map.
  if(plaque)far.add(plaque.clone());
  const plume=vapour(low,materials);near.add(plume);
  // Finished bottles sit on the cooper's rack, clear of the furnace door
  // and the public work aisle. The rack already owns their footprint.
  const ready=new T.Group();ready.name='finished_rum';ready.visible=false;
  ready.position.set(-6.6,2.055,1.85);
  const bottles=writer(ready,low,material);
  for(let i=0;i<4;i++){
    const x=109.58+i*.28,z=stillZ-2.06;
    bottles.cyl('metal',green,x,.5,z,.093,.107,.29,8);
    bottles.cyl('metal',green,x,.69,z,.036,.093,.09,8);
    bottles.cyl('metal',brass,x,.762,z,.038,.038,.066,8);
    bottles.cyl('wood',white,x,.5,z,.109,.109,.124,8);
  }
  bottles.box('wood',oak,110,.192,stillZ-2.04,1.2,.376,.374);
  bottles.flush();near.add(ready);
  let phase='idle',next=-1;
  return {near,far,
    tick(t,cam){
      const angle=.59+.333*t+.033*Math.sin(t*.62);
      for(const o of rotors)o.rotation.z=angle;
      const close=!cam||Math.hypot(cam.x-110,cam.z-stillZ)<65;
      if(close&&(t>=next||next>t+1.1)){
        next=t+1;
        phase=globalThis.PFP_MM?.valleyPhase?.()||'idle';
        ready.visible=phase==='ready';
        plume.material.uniforms.brewing.value=phase==='brewing'?1:0;
      }
      plume.visible=close;
      plume.material.uniforms.clock.value=t;
      const bright=(phase==='brewing'?1.34:1)+.088*Math.sin(t*6.1)+.047*Math.sin(t*15.9);
      cache.get('hot').color.setRGB(bright,bright,bright);
    },
    onDispose(){for(const m of materials){m.map?.dispose();m.dispose();}}
  };
}
