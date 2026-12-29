// Desktop V8, high mesh. Keep bind-space paint, UVs and attachment pivots.
import { BufferAttribute, BufferGeometry, Vector3, Vector2, Vector4 } from 'three';

const ramp = (a,b,x) => {
  const t = Math.max(0,Math.min(1,(x-a)/(b-a)));
  return t*t*(3-2*t);
};
const cache = new WeakMap();
export function useMaleUltra(p, flags) {
  return !!(p.v8 && !p.female && p.lod === 'hi' && flags.ultra && !flags.phoneMode && !flags.compact);
}

// Split UVs and hard normals produced little patches on the arms and cheeks.
// Group positions only for shading. Preserve author splits on the locks.
function finishNormals(g) {
  const {position:P,normal:N}=g.attributes;
  const count=P.count, ids=new Uint32Array(count), groups=new Map(), totals=[], shade=new Uint8Array(count);
  const v=new Vector3(), n=new Vector3(), edge=new Vector3();
  for(let i=0;i<count;i++){
    const x=P.getX(i), y=P.getY(i), z=P.getZ(i);
    const key=Math.round((x+1)*50000)*1e10+Math.round(y*50000)*1e5+Math.round((z+.5)*50000);
    let id=groups.get(key);
    if(id===undefined){id=totals.length;groups.set(key,id);totals.push([0,0,0,0,0]);}
    const t=totals[id];ids[i]=id;
    t[0]+=N.getX(i);t[1]+=N.getY(i);t[2]+=N.getZ(i);
  }
  for(const t of totals) {
    const k=1/(Math.hypot(t[0],t[1],t[2])||1);
    t[0]*=k;t[1]*=k;t[2]*=k;
  }
  const ix=g.index.array;
  // Concavity at the base of each sculpted tuft, averaged across atlas seams.
  // Do not use random per-pixel noise or a screen-aligned highlight.
  for(let i=0;i<ix.length;i+=3)for(let k=0;k<3;k++){
    const j=ix[i+k],t=totals[ids[j]];
    v.fromBufferAttribute(P,j);
    const d=edge.fromBufferAttribute(P,ix[i+(k+1)%3]).sub(v).normalize();
    t[3]+=d.x*t[0]+d.y*t[1]+d.z*t[2]; t[4]++;
  }
  const out=N.clone();
  for(let i=0;i<count;i++){
    const t=totals[ids[i]];
    const y=P.getY(i), z=P.getZ(i);
    const lock=ramp(.81,.91,y)*Math.max(1-ramp(-.12,-.06,z),ramp(1.08,1.17,y),1-ramp(.87,.97,y));
    n.fromBufferAttribute(N,i).lerp(v.set(t[0],t[1],t[2]),.96-.57*lock).normalize();
    out.setXYZ(i,n.x,n.y,n.z);
    shade[i]=Math.round(255*ramp(.015,.37,t[3]/(t[4]||1)));
  }
  g.setAttribute('normal',out);
  g.setAttribute('_v8Hollow',new BufferAttribute(shade,1,true));
}

// The arm is horizontal in bind space. Ease the collar into the deltoid
// and keep the elbow and head from pulling the armpit up when the arm drops.
function shoulderAttributes(g, bones) {
  const names=bones.map(b=>b.name.replace(/[^a-z]/gi,'').toLowerCase());
  const spine=names.indexOf('spine'),head=names.indexOf('head');
  const arms=['l','r'].map(s=>[names.indexOf('upperarm'+s),names.indexOf('forearm'+s)]);
  if(Math.min(spine,head,...arms.flat())<0)return null;
  const {position:P,normal:N,skinIndex:J,skinWeight:W}=g.attributes;
  const position=P.clone(), normal=N.clone(),skinIndex=J.clone(),skinWeight=W.clone();
  const n=new Vector3(),v=new Vector3();
  for(let i=0;i<P.count;i++){
    const x=P.getX(i),y=P.getY(i),z=P.getZ(i),a=Math.abs(x);
    const blend=ramp(.065,.119,a)*(1-ramp(.239,.307,a))*ramp(.603,.674,y)*
      (1-ramp(.799,.832,y))*(1-ramp(.086,.113,Math.abs(z)));
    if(!blend)continue;
    const [arm,fore]=arms[+(x<0)];
    let u=0,f=0,h=0,other=0;
    for(let k=0;k<4;k++){
      const j=J.getComponent(i,k),w=W.getComponent(i,k);
      if(j===arm)u+=w;else if(j===fore)f+=w;else if(j===head)h+=w;else if(j!==spine)other+=w;
    }
    if(other>.001 || (h>.995 && (y>.79 || z>.033)))continue;
    const upper=ramp(.651,.781,y);
    const shoulder=ramp(.119-.018*upper,.225+.006*upper,a);
    const elbow=ramp(.244,.361,a);
    u+=blend*(shoulder*(1-elbow)-u); f+=blend*(shoulder*elbow-f);
    h*=1-blend;
    const sum=Math.max(1,u+f+h);
    skinIndex.setXYZW(i,spine,head,arm,fore);
    skinWeight.setXYZW(i,1-(u+f+h)/sum,h/sum,u/sum,f/sum);
    const cap=ramp(.712,.783,y);
    const crown=Math.exp(-(((a-.156)/.04)**2));
    // Recess the raised tattoo backing into the same rounded sleeve as
    // the opposite shoulder. Keep the original ink and covered UVs intact.
    const shell=ramp(.123,.171,a)*(1-ramp(.221,.26,a))*ramp(.725,.773,y);
    const shellY=.790-.180*(a-.154)-.048*(1-Math.sqrt(Math.max(0,1-((z-.001)/.073)**2)));
    const bevel=Math.exp(-(((a-.198)/.032)**2));
    const dy=blend*(cap*(.013-.017*crown-.010*bevel+.006*ramp(.22,.26,a))+.004*(1-cap)+shell*(shellY-y)*.86);
    const dz=blend*(z-.002)*(.156+.062*cap);
    position.setXYZ(i,x,y+dy,z+dz);
    n.fromBufferAttribute(N,i);
    const round=ramp(.084,.145,a)*blend;
    v.set((.104-.36*cap*bevel)*Math.sign(x),(y-.729+.095*(a-.188))/.061,(z-.002)/.068).normalize();
    n.lerp(v,.92*round).normalize();
    normal.setXYZ(i,n.x,n.y,n.z);
  }
  return {position,normal,skinIndex,skinWeight};
}
// The original male face has long, nearly flat triangles spanning the
// nose. Subdivide only that small head-weighted patch, interpolating its
// existing atlas coordinates, weights and shading. No new material, texture
// or draw. Original source vertices and all surrounding triangles stay put.
function refineMaleNose(g,bones) {
  const P=g.attributes.position,N=g.attributes.normal,J=g.attributes.skinIndex,W=g.attributes.skinWeight;
  const head=bones.findIndex(b=>b.name.toLowerCase()==='head');
  if(head<0||!P||!N||!J||!W||!g.index||!(P.array instanceof Float32Array)||!(N.array instanceof Float32Array)||Object.keys(g.morphAttributes).length||g.groups.length>1||g.drawRange.start!==0||
     (Number.isFinite(g.drawRange.count)&&g.drawRange.count!==g.index.count))return;
  const attrs=Object.entries(g.attributes);
  if(attrs.some(([,a])=>a.isInterleavedBufferAttribute||a.count!==P.count))return;
  const old=P.count,ix=g.index.array,chosen=new Set(),NSTEP=8,WIDTH=2;
  for(let i=0;i<ix.length;i+=3){
    const a=ix[i],b=ix[i+1],c=ix[i+2];
    const ya=P.getY(a),yb=P.getY(b),yc=P.getY(c);
    if(Math.min(ya,yb,yc)>=1.041||Math.max(ya,yb,yc)<=.963)continue;
    const xa=P.getX(a),xb=P.getX(b),xc=P.getX(c),za=P.getZ(a),zb=P.getZ(b),zc=P.getZ(c);
    if(Math.min(xa,xb,xc)>=.031||Math.max(xa,xb,xc)<=-.031||
       Math.min(za,zb,zc)<=.139||Math.max(za,zb,zc)>=.181||
       J.getX(a)!==head||J.getX(b)!==head||J.getX(c)!==head||
       Math.min(W.getX(a),W.getX(b),W.getX(c))<.999)continue;
    chosen.add(i);
  }
  // A bounded profile of the approved V7 male source on each real LOD.
  if(chosen.size<8||chosen.size>16)return;
  const height=(x,y)=>{
    let z=0,dx=0,dy=0;
    for(const [cx,cy,rx,ry,h] of [[0,1.014,.021,.027,.010],[0,.988,.029,.024,.018]]){
      const u=(x-cx)/rx,v=(y-cy)/ry,k=Math.max(0,1-u*u-v*v);
      z+=h*k*k;dx-=4*h*k*u/rx;dy-=4*h*k*v/ry;
    }
    return [z,dx,dy];
  };
  // The patch must be zero on all original vertices; this also preserves
  // exact clothing/accessory alignment and the atlas seam endpoints.
  for(const i of chosen)for(const j of [ix[i],ix[i+1],ix[i+2]])
    if(height(P.getX(j),P.getY(j))[0]>1e-8)return;
  const per=NSTEP*(WIDTH+1)+1-3, count=old+chosen.size*per;
  if(ix instanceof Uint16Array&&count>65535)return;
  const arrays=new Map(attrs.map(([key,a])=>{const arr=new a.array.constructor(count*a.itemSize);arr.set(a.array);return [key,arr];}));
  const points=arrays.get('position'),normals=arrays.get('normal'),out=[];
  let next=old;
  function make(ids,w){
    const j=next++;
    for(const [key,a] of attrs){
      const arr=arrays.get(key),stride=a.itemSize;
      for(let k=0;k<stride;k++){
        const v=a.array[ids[0]*stride+k]*w[0]+a.array[ids[1]*stride+k]*w[1]+a.array[ids[2]*stride+k]*w[2];
        arr[j*stride+k]=arr instanceof Float32Array||arr instanceof Float64Array?v:Math.round(v);
      }
    }
    const [h,dx,dy]=height(points[j*3],points[j*3+1]);
    points[j*3+2]+=h;
    const nx=normals[j*3]-dx,ny=normals[j*3+1]-dy,nz=normals[j*3+2];
    const len=Math.hypot(nx,ny,nz)||1;
    normals[j*3]=nx/len;normals[j*3+1]=ny/len;normals[j*3+2]=nz/len;
    return j;
  }
  for(let i=0;i<ix.length;i+=3){
    const ids=[ix[i],ix[i+1],ix[i+2]];
    if(!chosen.has(i)){out.push(...ids);continue;}
    // Orient the strip from the edge with the smallest vertical span to
    // its opposite point. Adjacent long edges use the same height samples.
    const ys=ids.map(j=>P.getY(j));
    let k=0;
    for(let j=1;j<3;j++)if(Math.abs(ys[j]-ys[(j+1)%3])<Math.abs(ys[k]-ys[(k+1)%3]))k=j;
    const corners=[ids[k],ids[(k+1)%3],ids[(k+2)%3]],grid=[];
    for(let row=0;row<NSTEP;row++){
      grid[row]=[];
      const t=row/NSTEP;
      for(let col=0;col<=WIDTH;col++){
        const u=col/WIDTH;
        grid[row][col]=row===0&&col===0?corners[0]:row===0&&col===WIDTH?corners[1]:
          make(corners,[(1-t)*(1-u),(1-t)*u,t]);
      }
    }
    for(let row=0;row<NSTEP-1;row++)for(let col=0;col<WIDTH;col++){
      out.push(grid[row][col],grid[row][col+1],grid[row+1][col]);
      out.push(grid[row][col+1],grid[row+1][col+1],grid[row+1][col]);
    }
    for(let col=0;col<WIDTH;col++)out.push(grid[NSTEP-1][col],grid[NSTEP-1][col+1],corners[2]);
  }
  if(next!==count)return;
  g.setIndex(new BufferAttribute(new ix.constructor(out),1));
  for(const [key,a] of attrs)g.setAttribute(key,new BufferAttribute(arrays.get(key),a.itemSize,a.normalized));
  if(g.groups.length)g.groups=[{...g.groups[0],count:out.length}];
  if(Number.isFinite(g.drawRange.count))g.setDrawRange(0,out.length);
  g.userData.noseRefinement={sourceVertices:old,sourceTriangles:ix.length/3,faces:chosen.size,sourceFaceOffsets:[...chosen]};
}
export function maleV8Geometry(mesh) {
  const g=mesh.geometry;
  if(cache.has(g))return cache.get(g);
  if(!g.index || !g.attributes.skinWeight || !g.attributes.normal || !g.attributes._tint)return null;
  const view=new BufferGeometry();
  view.name=g.name;view.setIndex(g.index);view.groups=g.groups;view.drawRange={...g.drawRange};
  view.boundingBox=g.boundingBox?.clone()||null; view.boundingSphere=g.boundingSphere?.clone()||null;
  view.boundingBox?.expandByScalar(.023);if(view.boundingSphere)view.boundingSphere.radius+=.023;
  for(const [key,a] of Object.entries(g.attributes))view.setAttribute(key,a);
  finishNormals(view);
  refineMaleNose(view,mesh.skeleton.bones);
  const dressed={};
  for(const key of ['position','normal','skinIndex','skinWeight'])dressed[key]=view.attributes[key];
  const bare=shoulderAttributes(view,mesh.skeleton.bones);
  if(!bare)return null;
  for(const [key,a] of Object.entries(bare))view.setAttribute(key,a);
  const profile={view,dressed,bare}; cache.set(g,profile);return profile;
}
// Called only on a wardrobe-owned geometry wrapper. The sleeve was tailored
// against the original rig weights. Reuse those when a top is equipped.
export function setShoulderFit(profile,g,dressed){
  if(!profile||!g||g===profile.view)return;
  const attrs=dressed?profile.dressed:profile.bare;
  if(g.userData.basePos===attrs.position)return;
  for(const [key,a] of Object.entries(attrs))g.setAttribute(key,a);
  g.userData.basePos=attrs.position;
}

export function maleMotion(root) {
  return {root, baseline:null, hair:0, beard:0, uniform:{value:new Vector2()}};
}
// Follow the actual vertical stride of the animated root. No independent
// clock, wind or idle sway. Filter the beard a little more heavily.
export function stepMaleMotion(m,dt,clip,footState,hat=false,covered=false) {
  if(!(dt>0) || !Number.isFinite(dt))return;
  const y=m.root?.position.y;
  if(!Number.isFinite(y)||dt>.22||m.baseline===null){
    m.baseline=Number.isFinite(y)?y:null; m.hair=m.beard=0;
    m.uniform.value.set(0,0);return;
  }
  const stride=(clip==='walk'||clip==='run'||clip==='action')&&!/^(swim|tread|canoe|climb|zipline)$/.test(footState||'');
  m.baseline+=(y-m.baseline)*(1-Math.exp(-dt*8));
  const lag=stride?Math.max(-.034,Math.min(.034,m.baseline-y)):0;
  m.hair+=(lag*.38-m.hair)*(1-Math.exp(-dt*29));
  m.beard+=(lag*.34-m.beard)*(1-Math.exp(-dt*19));
  if(!stride&&Math.max(Math.abs(m.hair),Math.abs(m.beard))<.000015)m.hair=m.beard=0;
  m.uniform.value.set(hat?0:m.hair,covered?0:m.beard);
}

export function applyMaleMotion(s,m) {
  s.uniforms.uV8Bounce=m.uniform;
  s.vertexShader='uniform vec2 uV8Bounce; attribute float _v8Hollow; varying float vHollow8;\n'+s.vertexShader.replace('vBind7 = position;',`
    vBind7 = position;
    vHollow8 = _v8Hollow;
    // Smooth bind-space envelopes: coincide across duplicated UV vertices.
    // Pin the face, mouth, ears, scalp and the beard where it meets the jaw.
    float tip8 = max(smoothstep(1.19,1.39,position.y),
      smoothstep(.154,.258,-position.z)*smoothstep(.85,.99,position.y));
    float nape8 = smoothstep(.079,.147,-position.z)*smoothstep(.82,.893,position.y)
      *(1.-smoothstep(.925,1.035,position.y));
    float whiskers8 = smoothstep(.709,.746,position.y)*smoothstep(.115,.165,position.z)*(1.-smoothstep(.756,.902,position.y));
    float dyHair8 = max(tip8,nape8)*uV8Bounce.x;
    float dyBeard8 = whiskers8*uV8Bounce.y;
    transformed.y += dyHair8+dyBeard8;
    transformed.z += .22*dyBeard8-.13*dyHair8;`);
  // In this atlas the rectangular tattoo backing is missing skin tint,
  // and the teal capsule picks up skin dye. Follow the painted hues locally.
  s.fragmentShader='varying float vHollow8;\n'+s.fragmentShader.replace('vec3 base7 = diffuseColor.rgb;',`
      vec3 base7 = diffuseColor.rgb;
      vec3 badge8 = 1.-smoothstep(vec3(.070,.051,.077),vec3(.096,.071,.096),
        abs(vBind7-vec3(-.215,.761,-.006)));
      float warm8 = smoothstep(.07,.25,base7.r-max(base7.b,base7.g));
      float patch8 = badge8.x*badge8.y*badge8.z;
      mask7.r = mix(mask7.r,warm8,patch8);
      mask7.gb *= 1.-patch8;`);
}

export function fitMovingBeard(obj,id,m) {
  if(!obj||!m)return;
  obj.traverse(o=>{
    if(!o.isMesh)return;
    for(const mat of [o.material].flat()){
      const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey();
      const stache=id==='beard_moustache';
      mat.onBeforeCompile=function(s,r){
        compile.call(this,s,r);
        s.uniforms.uV8Bounce=m.uniform;
        s.vertexShader='uniform vec2 uV8Bounce;\n'+s.vertexShader.replace('#include <begin_vertex>',`
          #include <begin_vertex>
          float fringe8 = ${stache?'.27*smoothstep(.056,.14,abs(position.x))':'1.-smoothstep(.69,.902,position.y)'};
          transformed.yz += vec2(1.,.22)*fringe8*uV8Bounce.y;`);
        s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
          float curl8 = 1.-smoothstep(-.5,.66,inverseTransformDirection(normal,viewMatrix).y);
          outgoingLight *= .91-.19*curl8;
          #include <opaque_fragment>`);
      };
      mat.customProgramCacheKey=()=>key+'|v8-beard-'+(stache?'tips':'chin');
      mat.needsUpdate=true;
    }
  });
}



// The female body has a different shoulder line, a separate normal atlas
// and a painted hair region spanning the fringe, scalp and single plait.
const femaleCache=new WeakMap();
export function femaleUltraGeometry(g) {
  if(femaleCache.has(g))return femaleCache.get(g);
  const {position:P,_hairCover:C,_v8Plait:L}=g.attributes;
  if(!P||!C||!L||!g.index||!g.attributes.normal||![27268,8346].includes(P.count))return null;
  const out=new BufferGeometry();
  out.name=g.name;out.setIndex(g.index);out.groups=g.groups;out.drawRange=g.drawRange;
  for(const [k,a] of Object.entries(g.attributes))out.setAttribute(k,a);
  out.boundingBox=g.boundingBox?.clone()||null;out.boundingBox?.expandByScalar(.04);
  out.boundingSphere=g.boundingSphere?.clone()||null;if(out.boundingSphere)out.boundingSphere.radius+=.04;
  finishNormals(out);
  // Both shoulder bases retain the same face/hair UVs and authored
  // skin weights. Never replace a wearer's independently refitted plait.
  const dressed={position:P,normal:out.attributes.normal};
  const pos=P.clone(),normal=dressed.normal.clone(),axis=new Vector3(),n=new Vector3();
  for(let i=0;i<P.count;i++){
    const x=P.getX(i),a=Math.abs(x),y=P.getY(i),z=P.getZ(i);
    if(C.getX(i)>.001||L.getX(i)>.001)continue;
    const region=ramp(.082,.122,a)*(1-ramp(.18,.232,a))*ramp(.731,.786,y)*
      (1-ramp(.856,.882,y))*(1-ramp(.048,.071,Math.abs(z+.005)));
    if(!region)continue;
    const crown=ramp(.794,.844,y);
    const lift=.005-.008*Math.exp(-(((a-.143)/.028)**2));
    pos.setXYZ(i,x,y+region*crown*lift,z+region*(z+.005)*.109);
    axis.set(.22*Math.sign(x),(y-.803+.135*(a-.154))/.05,(z+.005)/.055).normalize();
    n.fromBufferAttribute(normal,i).lerp(axis,.74*region).normalize();
    normal.setXYZ(i,n.x,n.y,n.z);
  }
  const bare={position:pos,normal};
  out.setAttribute('position',pos);out.setAttribute('normal',normal);
  const profile={view:out,dressed,bare};
  femaleCache.set(g,profile);return profile;
}

export function stepFemaleMotion(m,flow,dt,clip,footState,dressed,cape) {
  stepMaleMotion(m,dt,clip,footState);
  if(!flow)return;
  const stride=clip==='walk'||clip==='run'||clip==='action';
  const active=stride&&!/^(swim|tread|canoe|climb|hop|zipline)$/.test(footState||'');
  const target=active?Math.max(-1,Math.min(1,(m.thigh?.quaternion.x||0)*2.45)):0;
  const k=dt>.22?1:1-Math.exp(-Math.max(0,dt)*10);
  m.sway+=(target-m.sway)*k;
  if(!active&&Math.abs(m.sway)<.0005)m.sway=0;
  const u=m.uniform.value;
  if(!active){u.multiplyScalar(1-k);if(u.lengthSq()<1e-10)u.set(0,0)}
  flow.offset.value.set(m.sway*(dressed?.014:.020),.011+Math.abs(u.x)*1.24,
    cape?.uLyT?.value||0,cape?.uLyB?.value?.y||0);
}
export function applyFemaleMotion(s,m) {
  s.uniforms.uV8Bounce=m.uniform;
  s.vertexShader='uniform vec2 uV8Bounce; attribute float _v8Hollow; varying float vHollow8;\n'+s.vertexShader.replace('vHairCover7 = _hairCover;',`
    vHairCover7 = _hairCover;
    vHollow8 = _v8Hollow;
    float braidEnd8 = 1.-smoothstep(.35,.91,position.y);
    float curlEnd8 = smoothstep(.068,.155,position.z) * smoothstep(.075,.151,abs(position.x))
       * (1.-smoothstep(.84,1.025,position.y));
    transformed.y += _hairCover*curlEnd8*uV8Bounce.x*.57;`);
  s.vertexShader=s.vertexShader.replace('transformed.x += _v8Plait',`
      transformed.y += _v8Plait * braidEnd8 * uV8Bounce.y;
      transformed.x += _v8Plait`);
  s.fragmentShader='varying float vHollow8;\n'+s.fragmentShader
    .replace('mask7.g = 0.0;', 'mask7.g = cover7;')
    .replace('normalize(mix(normal,nonPerturbedNormal,cover7))','normalize(mix(normal,nonPerturbedNormal,max(cover7,skinSoft8)))')
    .replace('normal = normalize(mix(normal,nonPerturbedNormal,max(cover7,skinSoft8)))',
      'float skinSoft8 = .68*smoothstep(.08,.78,mask7.r); normal = normalize(mix(normal,nonPerturbedNormal,max(cover7,skinSoft8)))');
}



// Face controls are per wearer. Brow height, outer tilt, cheeks and opening
// blend independently. The original eyes, lids, neutral paint and iris stay.
const moods={
  neutral:[0,0,0,0,0],smile:[.42,.24,1,.29,.65],focus:[-.32,.42,-.6,0,0],
  surprise:[1,.08,-.06,.78,-.89],hurt:[.28,-.92,-.91,.19,-.19],
  shout:[-.25,.72,-.18,1,.48]
};
// Opening, lip spread (negative rounds the lips), upper teeth, tongue.
const lips={closed:[0,0,0,0],aa:[.94,.18,.62,.66],ee:[.32,.92,.96,.18],
  oh:[.78,-.66,.17,.25],oo:[.43,-1,0,.18],fv:[.16,.34,.94,0],rest:[.09,0,.07,0]};
const speech=['closed','ee','aa','rest','oh','closed','fv','ee','rest','oo','aa','closed','rest','ee','oh','rest','closed'];
export function createPerformance() {
  return {mood:'neutral',time:0,hold:0,speaking:false,viseme:null,
    face:{value:new Vector4(0,0,0,0)},mouth:{value:new Vector4(0,0,0,0)}};
}
export function cueFace(r,name,hold=Infinity){
  if(!r)return;
  r.mood=Object.hasOwn(moods,name)?name:'neutral';r.hold=hold;
}
export function cueMouth(r,shape){
  if(r)r.viseme=Object.hasOwn(lips,shape)?shape:null;
}
export function stepPerformance(r,dt,voice,clip,{faceCovered=false,mouthCovered=false,chat=null}={}){
  if(!r||!(dt>0)||!Number.isFinite(dt))return;
  const d=Math.min(.1,dt),on=voice>0;
  if(!r.speaking&&on)r.time=0;
  r.speaking=on;
  if(on)r.time+=d;
  if(r.hold!==Infinity&&(r.hold-=d)<=0)r.mood='neutral';
  const auto=r.mood==='neutral';
  const key=auto?(clip==='cannon'?'focus':'neutral'):r.mood;
  const e=moods[key];
  const syllable=r.viseme|| (on?speech[Math.floor(r.time*8.7)%speech.length]:'closed');
  const live=!r.viseme&&chat&&chat.open>0;
  const v=live?[chat.open,chat.spread,.22+.5*chat.open,.18+.35*chat.open]:lips[syllable],talk=!!r.viseme||on||!!live;
  const open=talk?v[0]:e[3],spread=talk?v[1]:e[4];
  const f=r.face.value,m=r.mouth.value;
  const a=1-Math.exp(-d*15),b=1-Math.exp(-d*(open===0?40:25));
  const accent=talk && !faceCovered && !mouthCovered ? .13*v[0] : 0;
  f.x+=(e[0]+accent-f.x)*a;f.y+=(e[1]-f.y)*a;f.z+=(e[2]-f.z)*a;
  f.w+=((talk||key!=='neutral'?1:0)-f.w)*a;
  m.x+=(open-m.x)*b;m.y+=(spread-m.y)*b;
  m.z+=((talk?v[2]:key==='smile'?.98:key==='shout'?.64:.12)-m.z)*b;
  m.w+=((talk?v[3]:.57)-m.w)*b;
  if(!talk&&key==='neutral'&&f.w<.001){f.set(0,0,0,0);m.set(0,0,0,0)}
  // The paint/mask and dental props have independent authored meshes.
  // Preserve the compatible sculpt instead of drawing a moving jaw through
  // an unmoving skin decal or an additional row of shader-painted teeth.
  if(faceCovered)f.set(0,0,0,0);
  if(faceCovered||mouthCovered){f.w=0;m.set(0,0,0,0);}

}
export function applyFaceRig(s,r,female) {
  s.uniforms.v8Mood=r.face;s.uniforms.v8Lips=r.mouth;
  const vars='uniform vec4 v8Mood, v8Lips;\n';
  const mouthY=female?'.961':'.909', eyeY=female?'1.071':'1.029';
  s.vertexShader=vars+s.vertexShader.replace('vBind7 = position;',`
   vBind7 = position;
   vec3 rest8 = position;
   float front8 = smoothstep(.074,.141,rest8.z);
   float ax8 = abs(rest8.x);
   float brow8 = smoothstep(${eyeY}+.029,${eyeY}+.061,rest8.y)*
     (1.-smoothstep(${eyeY}+.08,${eyeY}+.128,rest8.y))*
     smoothstep(.008,.042,ax8)*(1.-smoothstep(.134,.182,ax8))*front8;
   float cheek8 = (1.-smoothstep(.025,.09,abs(ax8-.098))) *
     (1.-smoothstep(.006,.041,abs(rest8.y-(${eyeY}-.071))))*front8;
   float jaw8 = (1.-smoothstep(.044,.123,ax8))*smoothstep(.77,${mouthY}-.04,rest8.y)
     *(1.-smoothstep(${mouthY}-.022,${mouthY}+.008,rest8.y))*front8;
   float corner8 = smoothstep(.008,.046,ax8)*(1.-smoothstep(.047,.098,ax8))*
     (1.-smoothstep(.006,.034,abs(rest8.y-${mouthY})))*front8;
   transformed.y += brow8*(.018*v8Mood.x+.014*v8Mood.y*clamp((ax8-.089)*19.,-1.,1.))
     +.0045*cheek8*v8Mood.z + .005*corner8*v8Mood.z - jaw8*v8Lips.x*.010;
   transformed.x += sign(rest8.x)*corner8*v8Lips.y*.004;
   transformed.z += .002*cheek8*max(v8Mood.z,0.)+.004*jaw8*max(-v8Lips.y,0.);`);
  const start=s.fragmentShader.indexOf('vec2 m7 = (vBind7.xy');
  const end=s.fragmentShader.indexOf('// lip shadow',start);
  if(start<0||end<0)throw new Error('V8 mouth hook missing');
  // A local lip surface on the face. The lower edge travels farther than
  // the upper one. Corner lift and lip width are independent of jaw height.
  s.fragmentShader=vars+s.fragmentShader.slice(0,start).replace('v7Face.y > 0.001','v8Mood.w > 0.001')+`
    vec2 mouth8 = vBind7.xy - vec2(0.,${mouthY});
    float mouthPlane8=smoothstep(${female?'.126,.154':'.12,.145'},vBind7.z);
    float faceArea8=mouthPlane8*(1.-smoothstep(.062,.078,abs(mouth8.x)))*
       (1.-smoothstep(.030,.043,abs(mouth8.y)));
    float activation8=smoothstep(.001,.54,v8Mood.w);
    float lipOpen8=v8Lips.x;
    float lipWidth8=(${female?'.048':'.040'}+.009*v8Lips.y+.002*v8Mood.z);
    vec2 lip8=vec2(mouth8.x/lipWidth8,mouth8.y);
    float turn8=clamp(lip8.x*lip8.x,0.,1.);
    float halfH8=.0025+lipOpen8*${female?'.017':'.014'};
    float mid8=(${female?'.004':'.001'}+.008*v8Mood.z)*turn8 - .32*halfH8;
    lip8.y=(lip8.y-mid8)/halfH8;
    float edge8=dot(lip8,lip8);
    float aa8=clamp(fwidth(edge8)*.58,.025,.64);
    if(faceArea8>.001){
      ${female?`
      // Clear only the old smile ink before articulating a new lip line.
      float original8 = (1.-smoothstep(.008,.015,abs(mouth8.y-.010*pow(min(1.,abs(mouth8.x)/.046),2.))))
        *(1.-smoothstep(.047,.057,abs(mouth8.x)));
      vec3 fill8=mix(vec3(.93,.46,.278),v7Skin*1.14,v7On.r);
      diffuseColor.rgb=mix(diffuseColor.rgb,fill8,original8*activation8);
      `:`
      float old8=(1.-smoothstep(.006,.011,abs(mouth8.y)))*(1.-smoothstep(.034,.043,abs(mouth8.x)));
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.958,.475,.22),v7Skin*1.05,v7On.r),old8*activation8);
      `}
      vec3 mouthCol8=mix(vec3(.036,.004,.008),vec3(.16,.019,.025),smoothstep(.03,.9,-lip8.y));
      float tongue8=(1.-smoothstep(.41,.72,length((lip8-vec2(.0,-.86))*vec2(.83,1.32))))*v8Lips.w;
      mouthCol8=mix(mouthCol8,vec3(.68,.114,.143),tongue8);
      float teeth8=smoothstep(.55-.49*v8Lips.z,.67-.49*v8Lips.z,lip8.y+.145*turn8)*
        (1.-smoothstep(.63,.94,abs(lip8.x)))*smoothstep(.065,.245,v8Lips.z)*smoothstep(.064,.23,lipOpen8);
      mouthCol8=mix(mouthCol8,vec3(.91,.815,.677),teeth8);
      float inner8=1.-smoothstep(.66-aa8,.79+aa8,edge8);
      vec3 colour8=mix(vec3(.046,.006,.007),mouthCol8,inner8);
      float lipAlpha8=(1.-smoothstep(1.-aa8,1.+aa8,edge8))*activation8*faceArea8;
      diffuseColor.rgb=mix(diffuseColor.rgb,colour8,lipAlpha8);
      mask7.rg*=1.-lipAlpha8;
    }
    float glow8=1.-smoothstep(.009,.044,length(vec2(abs(vBind7.x)-.115,vBind7.y-(${eyeY}-.077))));
    diffuseColor.rgb*=1.+vec3(.073,-.063,-.052)*glow8*max(v8Mood.z,0.)*mouthPlane8*mask7.r;
    `+s.fragmentShader.slice(end);
}

