// Waterfall Hill: free-standing launch gantries, trestle crossing and lakeside detail.
// All static parts are baked directly into indexed buffers. No loaders, timers or per-frame work.
import * as T from 'three';
import { landingHeight, SUMMIT, summitPath, summitDistance, summitWaterY } from '../summit.js';

const TAU = Math.PI * 2, V = (x,y,z) => new T.Vector3(x,y,z);
const rand = seed => () => ((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const A = SUMMIT.castle, B = SUMMIT.skull;
const yaw = Math.atan2(B[0]-A[0],B[1]-A[1]);
const cx=(A[0]+B[0])/2, cz=(A[1]+B[1])/2;
const half = .5*Math.hypot(B[0]-A[0],B[1]-A[1])-4.5;
const rail = 2.06, width = 4.4;
const cross = (x,z) => [cx+Math.cos(yaw)*x+Math.sin(yaw)*z,cz-Math.sin(yaw)*x+Math.cos(yaw)*z];
function bridgeY(H) {
  // Match the ends to the bank and retain a dry threshold in the presence of shallow terrain edits.
  return Math.max(SUMMIT.y+.56,Math.min(H(...A),H(...B))+.044);
}
export function registerSummit(h) {
  const y=bridgeY(h.H);
  h.addDeck({id:'zip_summit_pad',x:cx,z:cz,y,yaw,minLayer:y-.55,hw:width/2,hl:half});
  for (const s of [-1,1]) {
    const [x,z]=cross(s*rail,0);
    // Keep the swim layer and the grotto unobstructed.
    h.addBox(x,z,.18,half*2-.52,yaw,{y0:y+.65,y1:y+1.03});
  }
  h.poi('summit_lake','Waterfall Hill',SUMMIT.x,SUMMIT.z,{clear:28.5});
}
const materials = new Map();
function finish(kind) {
  if(materials.has(kind)) return materials.get(kind);
  const m = kind==='lamp' ? new T.MeshBasicMaterial({vertexColors:true})
      : new T.MeshStandardMaterial({vertexColors:true,roughness:kind==='iron'?.38:kind==='wet'?.35:.86,
          metalness:kind==='iron'?.38:0,side:kind==='leaf'?T.DoubleSide:T.FrontSide});
  if(kind==='timber' || kind==='wet' || kind==='bank'){
    // A small repeating luminance field, grain along the long dimension of each timber.
    const wood=kind==='timber',N=128, bytes=new Uint8Array(N*N*4),rng=rand(72);
    const knots=new Float32Array(N*N);
    for(let i=0;i<knots.length;i++) knots[i]=rng()-.5;
    const noise=(x,y)=>{
      const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
      const a=(j&(N-1))*N,b=((j+1)&(N-1))*N,p=i&(N-1),q=(i+1)&(N-1);
      return ((1-u)*knots[a+p]+u*knots[a+q])*(1-v)+((1-u)*knots[b+p]+u*knots[b+q])*v;
    };
    for(let i=0;i<N;i++) for(let j=0;j<N;j++) {
      const s=j/N*TAU,t=i/N*TAU, r=i*N+j, d=j+1.8*Math.sin(t+s)+.68*Math.sin(3*t+2*s);
      const shade=wood? .84+.10*Math.sin(d*1.12+.8*Math.sin(5*s))+.25*noise(d,i/33)+.18*noise(.2*d,i/74)+knots[r]*.09:
         .88+noise(j/15,i/15)*.22+noise(j*.28,i*.28)*.17+knots[r]*.15;
      const l=Math.max(0,Math.min(255,Math.round(255*shade)));
      bytes[4*r]=bytes[4*r+1]=bytes[4*r+2]=l;bytes[4*r+3]=255;
    }
    const tex=new T.DataTexture(bytes,N,N); tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.anisotropy=4;
    tex.needsUpdate=true; m.map=tex;
    if(!wood){ m.bumpMap=tex; m.bumpScale=.124; }
  }
  m.userData.shared=true; materials.set(kind,m); return m;
}
const iron=0x3d4749, trim=0xdfa04d, rope=0xc39867, oak=0x79533b, cap=0x322c28;
class Batch {
  constructor(seed,low){ this.r=rand(seed); this.low=low; this.data={}; this.color=new T.Color(); }
  part(kind){
    return this.data[kind] || (this.data[kind]={points:[],uv:[],colors:[],indexes:[]});
  }
  put(b,p,color,s,u,v){
    b.points.push(p.x,p.y,p.z); b.uv.push(u,v);
    const c=this.color.setHex(color); b.colors.push(c.r*s,c.g*s,c.b*s);
  }
  face(b,a,c,d,e,col,s=1,u=0,v=0,w=1,h=1){
    const i=b.points.length/3;
    this.put(b,a,col,s,u,v); this.put(b,c,col,s,u+w,v); this.put(b,d,col,s,u+w,v+h);
    b.indexes.push(i,i+1,i+2);
    if(e){ this.put(b,e,col,s,u,v+h); b.indexes.push(i,i+2,i+3); }
  }
  // Cross section extruded along the chosen axis. Sides share no normals across bevels.
  section(kind,col,a,b,ring,phase=0,caps=3) {
    const part=this.part(kind),N=ring.length, u=this.r(),v=this.r();
    const axis=b.clone().sub(a),len=axis.length();if(len<.0001)return;axis.normalize();
    const right=V(0,1,0); if(Math.abs(axis.y)>.98)right.set(0,0,1);
    right.cross(axis).normalize();const up=axis.clone().cross(right);
    const lo=[],hi=[];
    for(const [x,y] of ring) {
      const q=right.clone().multiplyScalar(x).addScaledVector(up,y);
      lo.push(q.clone().add(a)); hi.push(q.add(b));
    }
    let offset=u;
    for(let i=0;i<N;i++){
      const j=(i+1)%N, size=lo[i].distanceTo(lo[j]);
      const gain=kind==='timber'? .96+.08*this.r():1;
      this.face(part,lo[i],lo[j],hi[j],hi[i],col,gain,offset,v,size*1.3,len*.33);
      offset+=size*1.3;
    }
    for(let i=1;i<N-1;i++){
      if(caps&1)this.face(part,lo[0],lo[i+1],lo[i],null,col,.78);
      if(caps&2)this.face(part,hi[0],hi[i],hi[i+1],null,col,.92);
    }
  }
  beam(a,b,w,d,col=oak,kind='timber',bevel=0){
    const x=w/2,y=d/2,e=this.low?0:Math.min(x*.5,y*.5,bevel);
    this.section(kind,col,a,b,e>0 ?
      [[-x+e,-y],[x-e,-y],[x,-y+e],[x,y-e],[x-e,y],[-x+e,y],[-x,y-e],[-x,-y+e]] :
      [[-x,-y],[x,-y],[x,y],[-x,y]]);
  }
  rod(a,b,r,col=rope,kind='timber',n=7,caps=3) {
    const N=this.low?Math.max(4,n-3):n,ring=[];
    for(let i=0;i<N;i++) ring.push([r*Math.cos(i*TAU/N),r*Math.sin(i*TAU/N)]);
    this.section(kind,col,a,b,ring,0,caps);
  }
  line(a,b,r,drop,col=rope) {
    const n=this.low?3:6;let p=a;
    for(let i=1;i<=n;i++){
      const t=i/n,q=a.clone().lerp(b,t);q.y-=4*drop*t*(1-t);
      // Interior rope tube ends are hidden by the adjoining segment; keep outside faces and terminal caps.
      this.rod(p,q,r,col,'timber',5,(i===1?1:0)|(i===n?2:0));p=q;
    }
  }
  lamp(x,y,z,scale=1) {
    const p=q=>V(x,y+q*scale,z);
    this.rod(p(0),p(.08),.175*scale,iron,'iron',8);
    this.rod(p(.08),p(.36),.131*scale,0xffc776,'lamp',8);
    this.rod(p(.36),p(.43),.18*scale,trim,'iron',8);
    this.rod(p(.43),p(.51),.12*scale,iron,'iron',8);
    if(!this.low) for(let i=0;i<4;i++) {
      const dx=Math.sin(i*TAU/4)*.135*scale, dz=Math.cos(i*TAU/4)*.135*scale;
      this.rod(V(x+dx,y+.08*scale,z+dz),V(x+dx,y+.36*scale,z+dz),.015*scale,iron,'iron',4);
    }
  }
  bake(name,wood=null) {
    const g=new T.Group(); g.name=name;
    for(const [kind,b] of Object.entries(this.data)) {
      if(!b.indexes.length) continue;
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(b.points,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(b.uv,2));
      geo.setAttribute('color',new T.Float32BufferAttribute(b.colors,3));
      geo.setIndex(b.indexes);geo.computeVertexNormals();geo.computeBoundingSphere();
      const mesh=new T.Mesh(geo,kind==='timber'&&wood?wood:finish(kind));mesh.name=name+'_'+kind;
      mesh.castShadow=!this.low && (kind==='timber'||kind==='bank');
      mesh.receiveShadow=kind!=='lamp'; g.add(mesh);
    }
    return g;
  }
}


const boards=[0xb47f51,0xb88556,0xaf7c4e,0xb58053,0xba885a];
const labels=new Map();
function plaque(title,tint){
  const key=title+tint;
  if(typeof document==='undefined') return null;
  if(labels.has(key)) return labels.get(key);
  const canvas=document.createElement('canvas'); canvas.width=768;canvas.height=160;
  const c=canvas.getContext?.('2d'); if(!c)return null;
  c.fillStyle='#'+tint.toString(16).padStart(6,'0'); c.fillRect(0,0,768,160);
  const r=rand(257);
  for(let i=0;i<800;i++){
    c.fillStyle=r()>.5?'rgba(255,215,154,.055)':'rgba(20,8,2,.105)';
    c.fillRect(768*r(),160*r(),6+r()*166,1.5*r());
  }
  c.lineWidth=5;c.strokeStyle='#c99748'; c.strokeRect(9,9,750,142);
  c.lineWidth=1.5;c.strokeRect(16,16,736,128);
  c.font='bold 80px Georgia,serif';c.textBaseline='middle';c.textAlign='center';
  c.fillStyle='#230f0a';c.fillText(title,385,87,576);
  c.fillStyle='#ffecbb';c.fillText(title,384,82,576);
  for (const x of [57,711]){
    c.fillStyle='#deb063';c.beginPath();
    for(let i=0;i<8;i++){
      const a=i*TAU/8, s=i%2===0?27:8;
      c.lineTo(x+s*Math.cos(a),80+s*Math.sin(a));
    }c.closePath();c.fill();
  }
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  const mat=new T.MeshStandardMaterial({map:tex,roughness:.73,emissiveMap:tex,emissive:0x33291f});mat.userData.shared=true;
  labels.set(key,mat);return mat;
}

// Keep wood pores, knots and checks in timber space, even on the braces.
// A single shared grain field. Skip per-pixel bump sampling on low.
function landingOak(low) {
  if(low){
    if(!materials.has('landingOakLow')){
      const m=landingOak(false).clone();
      m.bumpMap=null;m.userData.shared=true;materials.set('landingOakLow',m);
    }
    return materials.get('landingOakLow');
  }
  if(materials.has('landingOak'))return materials.get('landingOak');
  const n=256,data=new Uint8Array(n*n*4),r=rand(4021);
  const field=Float32Array.from({length:n*n},()=>r()-.5);
  const sample=(x,y,w,h)=>{
    x*=w;y*=h;
    const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
    const lo=(j&(h-1))*n,hi=((j+1)&(h-1))*n,k=i&(w-1),l=(i+1)&(w-1);
    return (field[lo+k]*(1-a)+field[lo+l]*a)*(1-b)+(field[hi+k]*(1-a)+field[hi+l]*a)*b;
  };
  const knots=[[.18,.27],[.67,.74],[.89,.45],[.45,.94]];
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=i/n,y=j/n,d=(j*n+i)*4;
    let s=x+.025*sample(x,y,8,4)+.006*sample(x,y,32,8),knot=0;
    for(const [u,v] of knots){
      const dx=x-u,dy=y-v;
      const q=dx*dx+dy*dy*3.2;
      s+=dx*.88*Math.exp(-q*185);
      knot+=Math.exp(-q*1850)*(.47+.15*Math.cos(Math.sqrt(q)*435));
    }
    const ring=TAU*(32*s+sample(s,y,8,4)*1.3), pore=sample(s,y,128,16);
    const check=Math.max(0,sample(s,y,256,4)-.32)*2.5;
    const wash=.49+sample(s,y,8,4);
    const value=.66+.36*sample(s,y,32,4)+.38*pore+.18*field[j*n+i]
      +.083*Math.sin(ring)+.061*Math.sin(ring*2)-check-knot;
    const tone=Math.min(1,Math.max(.10,value+.09*wash))*255;
    data[d]=tone;data[d+1]=tone*(.91+.09*wash);data[d+2]=tone*(.84+.16*wash);data[d+3]=255;
  }
  const map=new T.DataTexture(data,n,n);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.generateMipmaps=true;map.anisotropy=4;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true;
  const m=new T.MeshStandardMaterial({map,bumpMap:map,bumpScale:.042,roughness:.79,vertexColors:true});
  m.userData.shared=true;materials.set('landingOak',m);return m;
}
const woodColors=[0xaf8057,0xbc9169,0xa97e5e,0xb98a5e,0xb08969,0xbe946e];
const heart=0x694632, sap=0x97724d, pitch=0x36271f, bronze=0xc49651, lineGold=0xe0b673;
function planking(b,p,grade,far){
  const {top,back,front,half,apron,run,site}=p;
  const fort=site==='castle',peak=site==='peak',w=half-.14;
  if(far){
    b.beam(V(0,top-.103,-back),V(0,top-.103,front),half*2,.206,heart);
    b.beam(V(0,top-.09,-back),V(0,p.toe[3]-.09,-back-run),apron*2,.18,sap);
    return;
  }
  // A continuous dark caulking bed under the bevels and closely fitted transverse boards.
  b.beam(V(0,top-.082,-back),V(0,top-.082,front),half*2-.028,.146,pitch);
  const count=Math.ceil((front+back)/(b.low?.345:.232)),step=(front+back)/count;
  for(let i=0;i<count;i++){
    const z=-back+step*(i+.5);
    b.beam(V(-half,top-.064,z),V(half,top-.064,z),step-.003,.128,woodColors[Math.floor(b.r()*6)],'timber',.007);
    if(!b.low)for(const s of [-1,1]) {
      const x=(w-.068)*s;
      b.rod(V(x,top-.006,z),V(x,top+.003,z),.022,0x503d30,'iron',6,2);
    }
  }
  // Six lanes follow the bank independently. Each board meets the next
  // exactly along its edge and has a dark, recessed seam on the uphill side.
  const part=b.part('timber'), rows=Math.ceil(run/(b.low?.37:.22)), pitchZ=run/rows;
  for(let j=0;j<rows;j++){
    const z=-back-pitchZ*j, end=z-pitchZ;
    const col=woodColors[Math.floor(b.r()*6)],a=b.r(),v=b.r();
    for(let i=0;i<6;i++){
      const x=apron*(i/3-1),r=apron*((i+1)/3-1);
      const pt=(u,t,off=0)=>V(u,landingHeight(p,u,t)+off,t);
      const q=pt(x,z),t=pt(x,end),u=pt(r,end),h=pt(r,z);
      b.face(part,t,q,h,u,col,1,a,v+i*apron*.11,pitchZ*1.3,apron*.11);
      if(j===rows-1)b.face(part,t,u,pt(r,end,-.145),pt(x,end,-.145),heart);
      if(!i)b.face(part,q,t,pt(x,end,-.15),pt(x,z,-.15),sap);
      if(i===5)b.face(part,u,h,pt(r,z,-.15),pt(r,end,-.15),sap);
      if(!b.low)b.face(part,pt(x,z,.002),pt(r,z,.002),pt(r,z-.006,.002),pt(x,z-.006,.002),pitch);
    }
  }
  for(const s of [-1,1]){
    const u=s*w;
    b.beam(V(u,top-.218,-back),V(u,top-.218,front),.24,.236,heart,'timber',.018);
    if(fort){
      // Cantilever seats directly in the turret masonry at two heights.
      b.beam(V(s*1.1,-1.84,-1.66),V(s*1.1,top-.21,.36),.27,.28,heart,'timber',.021);
      b.beam(V(s*1.1,-1.92,-1.26),V(s*1.1,-.06,-1.26),.265,.24,sap,'timber',.02);
    }else{
      for(const z of [-back+.22,0,front-.24]){
        const foot=grade(u,z);
        if(foot<top-.31){
          b.beam(V(u,foot-.16,z),V(u,top-.17,z),.265,.28,heart,'timber',.016);
          b.beam(V(u,foot-.16,z),V(u,foot+.135,z),.43,.46,0x736d60,'bank',.05);
          b.beam(V(u,foot+.09,z),V(u,foot+.17,z),.3,.306,iron,'iron');
        }
      }
      // Irregular coursed stone cheek under the sloping approach. Sink
      // each footing into its own sample, leaving the trail untouched.
      for(let j=0;j<(peak?5:3);j++){
        const len=run/(peak?5:3),v=-back-(j+.5)*len;
        const x=s*(apron-.09),low=grade(x,v)-.095;
        const high=landingHeight(p,x,v)-.085;
        if(high-low>.025)b.beam(V(x,low,v),V(x,high,v),.24,len-.009,
          [0x807765,0x756f61,0x918673][j%3],'bank',.029);
      }
    }
    b.beam(V(s*.64,top-.17,-back+.05),V(s*.64,top-.17,front-.05),.16,.16,heart);
  }
  for(const v of [-back+.075,front-.075])
    b.beam(V(-half-.009,top-.211,v),V(half+.009,top-.211,v),.155,.172,sap,'timber',.018);
}

// Flush, two-tone compass rose points down the track. Inlaid flush enough
// that even the low camera sees continuous planks beneath the rider.
function compass(b,y){
  const face=b.part('iron'),c=-.90,pt=(r,a)=>V(r*Math.sin(a),y,c+r*Math.cos(a));
  const n=b.low?16:40;
  for(let i=0;i<n;i++){
    const a=TAU*i/n,d=a+TAU/n;
    b.face(face,pt(.428,a),pt(.46,a),pt(.46,d),pt(.428,d),bronze);
  }
  for(let i=0;i<8;i++){
    const a=i*TAU/8,mid=pt(0,0),outer=pt(!i?.614:i%2?.278:.399,a);
    b.face(face,mid,pt(.115,a-Math.PI/8),outer,null,lineGold);
    b.face(face,mid,outer,pt(.115,a+Math.PI/8),null,0x976631);
  }
}
function postLamp(b,u,y,z){
  const pt=(h,x=0,v=0)=>V(u+x,y+h,z+v);
  b.rod(pt(0),pt(.075),.151,iron,'iron',8);
  b.rod(pt(.065),pt(.096),.146,bronze,'iron',8);
  b.rod(pt(.095),pt(.34),.107,0xffca79,'lamp',8);
  b.rod(pt(.33),pt(.374),.162,iron,'iron',8);
  b.rod(pt(.37),pt(.42),.115,bronze,'iron',8);
  b.rod(pt(.416),pt(.47),.063,iron,'iron',8);
  if(!b.low){
    for(const s of [-1,1])for(const k of [-1,1]){
      const a=.086*s,d=.086*k;
      b.rod(pt(.08,a,d),pt(.35,a,d),.012,iron,'iron',5,0);
      b.rod(pt(.08,a,d),pt(.35,-a,d),.007,bronze,'iron',4,0);
    }
    b.rod(pt(.21),pt(.227),.115,bronze,'iron',8);
  }
}

function railing(b,p,side,far){
  const {post,railX,railStart,railEnd,top}=p;
  const x=side*post,u=side*railX;
  for(const z of railStart<0?[railStart,railEnd]:[railEnd]){
    const a=z<0?z:0, c=z<0?0:z;
    const start=z<0?u:x,end=z<0?x:u;
    // On the narrow balcony the forward iron shoe sits beside the main post.
    if(p.site==='castle' && z>0)continue;
    b.beam(V(u,top-.03,z),V(u,top+1.04,z),.188,.188,sap,'timber',.015);
    if(far){
      b.beam(V(start,top+.85,a),V(end,top+.85,c),.076,.076,sap);
      continue;
    }
    for(const dy of [.03,.935])
      b.beam(V(u,top+dy,z),V(u,top+dy+.11,z),.221,.221,iron,'iron',.009);
    if(p.site==='castle'||p.site==='peak'){
      b.beam(V(start,top+.95,a),V(end,top+.95,c),.117,.097,sap,'timber',.017);
    }else b.line(V(start,top+.86,a),V(end,top+.86,c),.041,.10,0xc2a176);
    b.line(V(start,top+.52,a),V(end,top+.52,c),.031,.09,0xab875e);
    if(!b.low)for(let i=0;i<4;i++){
      const h=top+.71+.048*i;
      b.rod(V(u,h,z),V(u,h+.046,z),.135,i%2?0x9b774f:0xb9986d,'timber',9,3);
    }
    if(z>0||p.site==='castle')postLamp(b,u,top+1.045,z);
  }
}

// Build the four local frames from the surveyed footprint. All joinery and
// hardware stay out of the central passage, including the trolley's swept volume.
export function buildLaunch({x,z,y,yaw,h,plan:p,grade,title,low=false,far=false,flagMaterial=null}){
  const {site,post,top}=p, fort=site==='castle',peak=site==='peak',east=site==='east';
  const b=new Batch(fort?617:peak?120: east?4117:5219,low);
  const tint=east||peak?0x74332c:0x205253;
  const rail=post+.37, header=h+.46, panel=post-.112;
  const poleSide=east||fort?-1:1;
  planking(b,p,grade,far);
  for(const side of [-1,1]){
    const u=side*post;
    b.beam(V(u,top-.09,0),V(u,h+1.14,0),.323,.346,heart,'timber',.022);
    b.beam(V(u,h-.56,0),V(u*.51,header,0),.163,.183,sap,'timber',.018);
    railing(b,p,side,far);
    if(far)continue;
    // Mortised timber with cast iron ferrules, bolted straps and worn paint.
    for(const [dy,t] of [[top,.26],[top+.46,.088],[h-.19,.11],[h+.62,.115],[h+1.09,.082]]){
      b.beam(V(u,dy,0),V(u,dy+t,0),.37,.386,iron,'iron',.011);
      if(!low)for(const f of [-1,1])
        b.rod(V(u,dy+t/2,.181*f),V(u,dy+t/2,.212*f),.04,bronze,'iron',6,2);
    }
    b.beam(V(u,top+.59,0),V(u,top+.96,0),.331,.353,tint,'timber',.01);
    for(const dy of [.584,.958])b.beam(V(u,top+dy,0),V(u,top+dy+.035,0),.343,.362,bronze,'iron');
    b.beam(V(u,h+1.167,0),V(u,h+1.224,0),.398,.407,bronze,'iron',.012);
    // Short, outboard knee and a matching angle shoe.
    const foot=fort?-1.06:peak?-.99:p.railEnd*.61;
    b.beam(V(u,top+.06,foot),V(u,1.42,0),.125,.147,sap,'timber',.014);
    b.beam(V(u,top,foot),V(u,top+.13,foot),.19,.29,iron,'iron');
    for(const s of [-1,1]){
      const px=s*.198;
      b.beam(V(u,header-.18,px),V(u,h+1.09,px),.115,.044,iron,'iron',.009);
      b.rod(V(u,header,px),V(u,header,s*.247),.06,bronze,'iron',8);
    }
  }
  b.beam(V(-rail,header,0),V(rail,header,0),.412,.30,sap,'timber',.023);
  b.beam(V(-panel,h+.881,0),V(panel,h+.881,0),.221,.584,tint,'timber',.022);
  // Stones bed the exposed side of the risers into the slope. Use the
  // same bank palette and grasses as the watercourse, outside the lane.
  if(!fort && !far){
    for(const side of [-1,1]){
      const reach=peak?3:1.10;
      for(let j=0;j<(low?4:9);j++){
        const v=peak?-p.back-p.run+.35+b.r()*reach:p.railEnd-.80+b.r()*reach;
        const outside=peak && v < -p.back?p.apron:p.half;
        const u=side*(outside+.06+b.r()*.28);
        const y0=grade(u,v)-.03, r=.082+b.r()*.175;
        rock(b,u,y0,v,r*.86,r,r*.59,b.r()*3,-100,true);
        if(j%2===0 || !low)clump(b,u,y0+.021,v,.14+b.r()*.235);
      }
    }
  }
  // Weather cap and a slender brass drip edge.
  b.beam(V(-post-.17,h+1.203,0),V(post+.17,h+1.203,0),.491,.081,heart,'timber',.012);
  if(!far){
    compass(b,top+.005);
    b.beam(V(-post-.176,h+1.15,0),V(post+.176,h+1.15,0),.495,.038,bronze,'iron');
    for(const side of [-1,1]){
      const u=side*.226;
      b.beam(V(u,h+.018,-.055),V(u,header,-.055),.067,.28,iron,'iron',.012);
      b.rod(V(u,h+.205,-.055),V(side*.311,h+.205,-.055),.066,bronze,'iron',9);
    }
    b.rod(V(-.19,h+.228,-.055),V(.19,h+.228,-.055),.072,iron,'iron',12);
    // The cable terminates in a socket behind the stopped trolley.
    b.beam(V(0,h+.018,-.301),V(0,h+.424,-.301),.138,.15,iron,'iron',.008);
    b.rod(V(0,h,-.408),V(0,h,-.155),.106,bronze,'iron',10);
  }
  if(!fort){
    const u=post*poleSide;
    b.rod(V(u,h+1.21,0),V(u,h+2.63,0),.043,sap,'timber',7);
    if(!far)b.rod(V(u,h+2.61,0),V(u,h+2.697,0),.068,bronze,'iron',8);
  }
  const g=b.bake('zip_station_'+site+(far?'_far':''),far?null:landingOak(low));
  g.position.set(x,y,z);g.rotation.y=yaw;
  const mat=far?null:plaque(title,tint);
  if(mat)for(const sign of [-1,1]){
    const plate=new T.Mesh(new T.PlaneGeometry(2*panel-.127,.502),mat);
    plate.position.set(0,h+.878,sign*.114);plate.rotation.y=sign>0?0:Math.PI;g.add(plate);
  }
  if(flagMaterial&&!fort){
    const geo=new T.PlaneGeometry(1.365,.904,low?5:12,low?1:4),P=geo.attributes.position;
    for(let i=0;i<P.count;i++){
      const u=.5+poleSide*P.getX(i)/1.365, v=P.getY(i);
      P.setXYZ(i,P.getX(i),v-.21*u+.052*u*Math.sin(u*11+v),.16*u*Math.sin(u*10+v*1.5));
    }
    geo.computeVertexNormals();
    const flag=new T.Mesh(geo,flagMaterial);
    flag.position.set((post+.69)*poleSide,h+2.085,0);g.add(flag);
  }
  return g;
}

export function buildSummitBridge(H,low=false,far=false) {
  const b=new Batch(417,low), y=bridgeY(H),n=low?32:63,step=(half*2)/n;
  if(far) {
    // At distance preserve the full deck and rail silhouette in one timber batch.
    b.beam(V(0,-.077,-half),V(0,-.077,half),width,.154,oak);
    for(const x of [-rail,rail]){
      b.beam(V(x,-.27,-half),V(x,-.27,half),.231,.35,oak);
      b.beam(V(x,1,-half),V(x,1,half),.105,.105,rope);
      for(let i=0;i<=8;i++){
        const z=(half-.29)*(i*.25-1);
        b.beam(V(x,-.42,z),V(x,1.13,z),.22,.22,oak);
      }
      for(const z of [-9.9,-5.9,9.85,12.1]){
        const bottom=Math.min(-.67,H(...cross(x,z))-y-.7);
        b.beam(V(x,bottom,z),V(x,-.18,z),.4,.4,cap);
      }
    }
    const g=b.bake('zip_station_connector_far');g.position.set(cx,y,cz);g.rotation.y=yaw;
    return g;
  }
  for(let i=0;i<n;i++) {
    // Keep the original random stream for the grain, posts and lamps.
    // The bevel marks each joint without a slot all the way to the water.
    const z=-half+(i+.5)*step, length=width*.5;
    b.r();
    b.beam(V(-length,-.077,z),V(length,-.077,z),step,.154,boards[Math.floor(b.r()*5)],'timber',.011);
    if(!low && i%2)for(const s of [-1,1]) b.rod(V(s*1.71,-.016,z),V(s*1.71,.008,z),.03,iron,'iron',5);
  }
  for(const s of [-1,1]){
    const x=s*rail;
    b.beam(V(x,-.27,-half),V(x,-.27,half),.231,.35,oak);
    b.beam(V(x*.34,-.27,-half),V(x*.34,-.27,half),.24,.32,cap);
    let prev;
    for(let i=0;i<=8;i++){
      const z=(half-.29)*(i*.25-1);
      b.rod(V(x,-.42,z),V(x,1.13,z),.122,oak,'timber',8);
      b.rod(V(x,1.08,z),V(x,1.19,z),.139,iron,'iron',8);
      if(!low)for(let j=0;j<3;j++){
        const q=.815+j*.07;
        b.rod(V(x,q,z),V(x,q+.061,z),.138,rope,'timber',8);
      }
      if(i%4===0)b.lamp(x,1.19,z);
      if(i>0){
        b.line(V(x,1,prev),V(x,1,z),.052,.165);
        b.line(V(x,.565,prev),V(x,.565,z),.035,.175);
      }
      prev=z;
    }
    // Twin turned piles well outside the rapids. Cross-bracing stops above the waterline.
    for(const z of [-9.9,-5.9,9.85,12.1]){
      const bottom=Math.min(-.67,H(...cross(x,z))-y-.7);
      b.rod(V(x,bottom,z),V(x,-.18,z),.209,cap,'timber',9);
      b.rod(V(x,-.6,z),V(x,-.43,z),.232,iron,'iron',10);
      if(bottom<-.96)b.beam(V(x,bottom+.06,z),V(x,-.2,z-Math.sign(z)*1.33),.18,.2,oak);
    }
  }
  const g=b.bake('zip_station_connector');g.position.set(cx,y,cz);g.rotation.y=yaw;
  return g;
}


// Broken gneiss shelves form small, irregular clusters rather than a ring of
// repeated boulders. The damp band is measured against the local stream level.
function rock(b,x,y,z,r,depth,height,a,water,pebble=false) {
  const n=pebble?5:(b.low||r<.60?6:8),sn=Math.sin(a),cs=Math.cos(a);
  const wet=y<water+.23, kind=wet?'wet':'bank', p=b.part(kind);
  const col=wet?[0x626a65,0x666661,0x695e53][Math.floor(b.r()*3)]:
     [0x928874,0xa29074,0x807769,0x9e9989,0x837d70][Math.floor(b.r()*5)];
  const s=b.r()*.32-.16,t=b.r()*.26-.13;
  const rows=pebble||b.low?[[1,-.62],[.91,.42],[.52,.91]]:[[.93,-.72],[1,.18],[.88,.66],[.6,.96]];
  const wav=[];
  for(let i=0;i<n;i++)wav.push(.82+b.r()*.36);
  let prev;
  for(const [w,q] of rows){
    const ring=[];
    for(let i=0;i<n;i++){
      const u=i*TAU/n, scale=wav[i]*w*(.91+b.r()*.17);
      const dx=r*(scale*Math.cos(u)+q*s),dz=depth*(scale*Math.sin(u)+q*t);
      ring.push(V(x+dx*cs-dz*sn,y+height*(q+.14*Math.sin(u+1)+.1*b.r()),z+dx*sn+dz*cs));
    }
    if(prev)for(let i=0;i<n;i++){
      const j=(i+1)%n;
      b.face(p,prev[i],ring[i],ring[j],prev[j],col,(q>.65?.87:.58)+.17*b.r(),.34*i,.25,r*.35,r*.32);
    }
    prev=ring;
  }
  const top=V(x,y+height*.995,z);
  for(let i=0;i<n;i++){
    const j=(i+1)%n;
    b.face(p,prev[j],prev[i],top,null,col,1+.06*b.r());
  }
}
function clump(b,x,y,z,size,rush=false){
  const p=b.part('leaf'), leaves=rush?(b.low?5:10):(b.low?5:8);
  const greens=rush?[0x9a923f,0xafb653,0x888d35,0xb3bf69]:[0x69913e,0x618936,0x74994a,0x3f7834];
  for(let i=0;i<leaves;i++) {
    const h=size*(.55+b.r()*.7), width=h*(rush?.032:.107), a=i*2.39+b.r()*.4;
    const u=Math.cos(a),v=Math.sin(a);
    const c=greens[Math.floor(b.r()*greens.length)];
    const root=V(x+.12*u,y-.055,z+.12*v);
    const reach=(rush?.19:.72)*h*(.6+b.r()*.74);
    const mid=V(x+reach*.53*u,y+h*.63,z+reach*.53*v);
    const tip=V(x+reach*u,y+h*(rush?1: .54+b.r()*.37),z+reach*v);
    const left=V(mid.x-v*width,mid.y-.057*h,mid.z+u*width);
    const right=V(mid.x+v*width,mid.y-.057*h,mid.z-u*width);
    const j=p.points.length/3;
    b.put(p,root,c,.26,0,.5);b.put(p,left,c,.91,.5,0);b.put(p,right,c,.67,.5,1);
    b.put(p,tip,c,1.32,1,.5);
    if(rush||b.low||h<.56)p.indexes.push(j,j+1,j+2,j+1,j+3,j+2);
    else {
      b.put(p,mid,c,1.14,.5,.5);
      p.indexes.push(j,j+1,j+4,j+4,j+1,j+3,j,j+4,j+2,j+4,j+3,j+2);
    }
  }
  if(rush && b.r()<.28) {
    const t=V(x+.08,y+size*1.3,z-.04);
    b.rod(V(x,y,z),t,.015,0x818441,'leaf',4);
    b.rod(t,t.clone().add(V(.018,size*.21,-.009)),.038,0x815336,'leaf',5);
  }
}
function pathDistance(x,z){
  let best=1e6;
  for(const p of summitPath){
    const d=(p[0]-x)**2+(p[1]-z)**2;
    if(d<best)best=d;
  }
  return Math.sqrt(best);
}
function shore(b,H){
  const seeds=b.low?44:62,r=rand(1638);
  for(let i=0;i<seeds;i++){
    // Project to the signed contour. The southern gap stays open to the outlet.
    const a=i*TAU/seeds+r()*.09;
    const dx=Math.cos(a),dz=Math.sin(a);
    let x=SUMMIT.x+dx*SUMMIT.rx,z=SUMMIT.z+dz*SUMMIT.rz;
    for(let n=0;n<3;n++){
      const d=summitDistance(x,z);
      x-=dx*d; z-=dz*d;
    }
    if(z>-225||Math.abs(summitDistance(x,z))>1.35)continue;
    // Preserve dry access for wading, including the shallower south beach.
    if((x<-222&&z>-239&&z<-231)||(x>-207&&z<-230&&z>-235))continue;
    const stony=Math.sin(5*a)+.52*Math.cos(8*a)>.15;
    const count=stony?(b.low?2:4):(b.low?3:5);
    for(let j=0;j<count;j++){
      const off=(r()-.46)*2.8, along=(r()-.5)*3;
      const px=x+dx*off+dz*along,pz=z+dz*off-dx*along;
      const w=summitWaterY(px,pz),py=H(px,pz);
      if(pathDistance(px,pz)<3.58 || py<w-.53)continue;
      if(stony||j===1){
        const radius=(.29+r()*.75)*(j?.64:1);
        rock(b,px,py-.05,pz,radius,radius*.69,radius*(.4+r()*.36),a+1.1+r()*.63,w);
      }else clump(b,px,py,pz,.61+r()*.66,py<w+.26);
    }
  }
  // Scattered gravel, with separate reeds at the two sides of the inlet.
  const count=b.low?27:72;
  for(let i=0;i<count;i++){
    const z=-230+r()*21,x=-208+(r()<.5?-1:1)*(4.16+r()*2.55);
    if(Math.abs((x-cx)*Math.cos(yaw)-(z-cz)*Math.sin(yaw))<2.42 || pathDistance(x,z)<3.18)continue;
    const y=H(x,z),w=summitWaterY(x,z);if(y<w-.26||y>w+1.05)continue;
    if(r()<.52)clump(b,x,y,z,.5+r()*.73,true);
    else rock(b,x,y,z,.31+r()*.48,.42,.22+r()*.17,r()*2,w);
  }
}
function path(b,H){
  const r=rand(214), pts=summitPath;
  for(let i=4;i<pts.length-4;i++){
    const [x,z]=pts[i], [ax,az]=pts[i-1], [bx,bz]=pts[i+1];
    const a=Math.atan2(bz-az,bx-ax);
    if(Math.hypot(x-A[0],z-A[1])<7||Math.hypot(x-B[0],z-B[1])<7)continue;
    // Low amber lamps follow alternate banks of the walk. Thin, worn stepping
    // stones sit just outside the traffic lane, with grasses banked behind.
    if(i%12===7) {
      const q=(i%24<12?1:-1)*2.94;
      const u=x+q*Math.sin(a),v=z-q*Math.cos(a),y=H(u,v);
      if(y>SUMMIT.y+.24) {
        b.rod(V(u,y-.33,v),V(u,y+.81,v),.104,oak,'timber',7);
        b.rod(V(u,y+.61,v),V(u,y+.723,v),.121,trim,'iron',8);
        b.lamp(u,y+.81,v,.86);
      }
    }
    for(let j=0;j<(b.low?2:4);j++){
      const side=r()>.5?1:-1, d=side*(2.95+r()*1.0),l=(r()-.5)*2.16;
      const u=x+l*Math.cos(a)+d*Math.sin(a),v=z+l*Math.sin(a)-d*Math.cos(a),y=H(u,v);
      if(y<SUMMIT.y+.23||pathDistance(u,v)<2.92)continue;
      if(j===0 && r()<.82)clump(b,u,y,v,.33+.54*r(),true);
      else if(r()<.57){
        const sz=.095+r()*.247;
        rock(b,u,y-.028,v,sz,sz*.63,.047+sz*.21,a+r()*.5,SUMMIT.y,true);
      }
    }
    if(i%2)continue;
    const q=-(3.7+r()*1.13),u=x+q*Math.sin(a),v=z-q*Math.cos(a);
    if(summitDistance(u,v)<3.5||pathDistance(u,v)<3.25)continue;
    const y=H(u,v);if(y<SUMMIT.y-.45||y>SUMMIT.y+6.7)continue;
    const scale=.86+r()*.67;
    clump(b,u,y,v,scale);
    if(b.low)continue;
    for(let j=0;j<3;j++){
      const e=u+(r()-.5)*1.95,f=v+(r()-.5)*1.95;
      if(pathDistance(e,f)>3.15)clump(b,e,H(e,f),f,scale*(.33+r()*.33));
    }
  }
}
function* buildSummitDetailsSteps({H,low=false}) {
  const b=new Batch(766,low);
  shore(b,H); yield;
  path(b,H); yield;
  const g=b.bake('summit_nature'); yield;
  g.add(buildSummitBridge(H,low));
  return g;
}
export function buildSummitDetails(ctx) {
  const steps=buildSummitDetailsSteps(ctx);let r;
  do r=steps.next();while(!r.done);
  return r.value;
}


// Build the bank dressing only as the camera approaches the upper watershed.
// The broad lagoon and its collectible/dock are still the original area.
export const summitNature = {
  id:'waterfall_summit', name:'Waterfall Hill detail', rect:[-239,-185,-267,-208],
  height:SUMMIT.landingY, detailLoad:[65,110],detailNear:[45,90],
  register(){},
  buildFar({H}) { return buildSummitBridge(H,true,true); },
  build({H,low,farPreview}) { return {near:buildSummitDetails({H,low}),far:farPreview||this.buildFar({H})}; },
  *buildSteps({H,low}) { const near=yield* buildSummitDetailsSteps({H,low}); return {near}; },
};
