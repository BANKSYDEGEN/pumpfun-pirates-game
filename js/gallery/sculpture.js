// Two studies after Michelangelo and Rodin. Bake the clothed male V9 into
// independent static meshes so animation and equipment changes never reach the marble.
export async function studioModel(){
 const lib=Object.assign({},...await Promise.all(['pirateGLB','pirateItems','pirateV9'].map(p=>import('../'+p+'.js'))));
  const rig=await lib.PirateGLB.create({female:false,lod:'hi',body:'v9'});
  lib.requireV9(rig);
  for(const id of ['canvas_pants','boots_classic','hat_tricorn'])await lib.equip(rig,id);
  await lib.skullTextureReady();
  return rig;
}

function stone(T,map,kind=0){
 return new T.ShaderMaterial({
  vertexColors:kind==2||kind==5,defines:{KIND:kind},uniforms:{relief:{value:map||null}},side:T.DoubleSide,
  vertexShader:`attribute float access;
   varying float ao;varying vec3 world,nor,p; varying vec2 st;varying vec3 tint;
   void main(){
    ao=access;st=uv;p=position;tint=vec3(1.);
    #ifdef USE_COLOR
     tint=color;
    #endif
    vec4 w=modelMatrix*vec4(position,1.);
    world=w.xyz;nor=normalize(mat3(modelMatrix)*normal);
    gl_Position=projectionMatrix*viewMatrix*w;
   }`,
  fragmentShader:`
   uniform sampler2D relief;
   varying float ao;varying vec3 world,nor,p;varying vec2 st;varying vec3 tint;
   void main(){
    vec3 e=normalize(cameraPosition-world),n=normalize(nor);
    if(dot(n,e)<0.)n=-n;
    vec3 l=normalize(vec3(-.53,1.45,-.278)),k=normalize(vec3(-.66,.38,-.65));
    float edge=pow(max(0.,1.-max(dot(n,e),0.)),3.);
    float satin=pow(max(0.,dot(n,normalize(e+l))),18.);
    float sun=dot(n,l);
    float value=.612+.394*max(0.,sun)+.094*n.y+.127*max(0.,dot(n,k));
    vec3 pigment=vec3(1.,.958,.866);
    float t=dot(p,vec3(18.3,9.8,7.7))+.76*sin(13.*p.z-9.*p.y)+.36*sin(34.*p.x+20.*p.y)+.095*sin(dot(p,vec3(71.,43.,18.)));
    float veins=pow(abs(sin(t)),48.)*(.5+.5*sin(14.*p.x+16.*p.z));
    value+=.008*sin(t*.7)-.027*veins+.007*sin(dot(p,vec3(447.,651.,231.)))*sin(p.z*335.-p.y*173.);
    #if KIND == 1
     vec3 m=texture2D(relief,st).rgb;
     float a=dot(m,vec3(.37,.52,.11));
     pigment*=.44+.56*smoothstep(0.,.25,sqrt(a))+.065*smoothstep(.13,.6,a);
    #elif KIND == 2
     vec3 m=texture2D(relief,st).rgb;
     float a=max(m.r,m.g)*tint.r;
     pigment=mix(vec3(.869,.837,.791),vec3(1.,.647,.196)*1.18,smoothstep(.045,.23,a));
    #elif KIND == 5
     pigment*=.85+.14*smoothstep(.01,.21,tint.r);
     if(tint.r>.24&&tint.g>tint.b*2.9)pigment=vec3(1.156,.849,.455);
    #elif KIND == 3
     pigment=vec3(.783,.779,.746);
     value*=1.+.019*sin(7.*t+.32*sin(189.*p.y))+.015*cos(174.*p.x-152.*p.z+74.*p.y);
    #elif KIND == 4
     pigment=vec3(1.,.703,.34);
    #endif
    vec3 c=pigment*value+.13*edge*vec3(1.,.97,.93)+.105*satin+vec3(.003,.01,.023)*(1.-sun);
    vec3 stone=c*(.32+.68*ao)*(.64+.36*smoothstep(.004,.05,p.y));
    gl_FragColor=vec4(pow(max(stone,vec3(0.)),vec3(2.2))*.79,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`})
}

export function sculpt(T,rig,seated=false){
 const out=new T.Group(),V=(...v)=>new T.Vector3(...v),M=()=>new T.Matrix4();
 out.name=seated?'The Thinker':'David';
 const add=(g,m)=>{const o=new T.Mesh(g,m);out.add(o);return o};
 const skeleton=rig.atlasMeshes[0].skeleton;
 const bind=Object.fromEntries(skeleton.bones.map((b,i)=>[b.name,V().setFromMatrixPosition(skeleton.boneInverses[i].clone().invert())]));
 const place=(v)=>M().makeTranslation(v.x,v.y,v.z);
 const angle=(x=0,y=0,z=0)=>M().makeRotationFromEuler(new T.Euler(x,y,z,'YXZ'));
 const transform=(p,q,r)=>place(q).multiply(r).multiply(place(p.clone().negate()));
 const delta={};
 const hip=seated?V(0,.269,-.186):V(-.059,.411,0);
 delta.root=transform(bind.root,hip,seated?angle(.14,-.08):angle(-.036,-.165,-.172));
 delta.spine=transform(bind.spine,hip,seated?angle(.68,.355,.113):angle(-.037,.148,.111));
 delta.tails=delta.root;
 const neck=bind.head.clone().applyMatrix4(delta.spine);
 delta.head=transform(bind.head,neck,seated?angle(.32,-.153,-.052):angle(.017,.639,-.067));
 delta.braid=delta.head;
 // Carry radial thickness through the elbow bends. Stretch only along each segment.
 function segment(start,end,a,b,roll=0){
  const axis=end.clone().sub(start),dest=b.clone().sub(a),stretch=dest.length()/axis.length();
  axis.normalize();dest.normalize();
  const cross=V().crossVectors(axis,Math.abs(axis.y)<.9?V(0,1,0):V(1,0,0)).normalize();
  const basis=M().makeBasis(axis,cross,V().crossVectors(axis,cross));
  const spin=M().makeRotationAxis(dest,roll).multiply(M().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(axis,dest)));
  spin.multiply(basis).multiply(M().makeScale(stretch,1,1)).multiply(basis.clone().transpose());
  return transform(start,a,spin)
 }
 const arms=[];
 for(const side of ['L','R']){
  const left=side==='L',d=left?1:-1;
  const thigh='thigh'+side,shin='shin'+side,arm='upperarm'+side,fore='forearm'+side;
  const socket=bind[thigh].clone().applyMatrix4(delta.root);
  const knee=seated?(left?V(.124,.225,.065):V(-.169,.223,.009)):(left?V(.092,.224,.113):V(-.153,.224,-.014));
  delta[thigh]=segment(bind[thigh],bind[shin],socket,knee,d*.15);
  delta[shin]=transform(bind[shin],knee,angle(0,left?.284:-.256,0));
  const shoulder=bind[arm].clone().applyMatrix4(delta.spine);
  shoulder.x-=d*.021;shoulder.y+=.008;
  const elbow=seated?(left?V(.246,.356,.054):V(.084,.306,.105)):(left?V(.237,.633,.099):V(-.321,.605,-.044));
  if(!left||!seated)arms.push([shoulder,elbow]);
  const palm=seated?(left?V(.162,.254,.158):V(.045,.455,.268)):(left?V(.147,.789,.187):V(-.228,.442,.068));
  delta[arm]=segment(bind[arm],bind[fore],shoulder,elbow,d*.23);
  delta[fore]=segment(bind[fore],V(d*.447,.711,0),elbow,palm,seated?(left?1.475:-1.11):(left?-1.1:-1.12));
 }
 for(let f of (seated?['R']:['L','R']))delta['forearm'+f]=delta['upperarm'+f];
 const normalXF=Object.fromEntries(Object.entries(delta).map(([b,m])=>[b,new T.Matrix3().getNormalMatrix(m)]));
 rig.root.traverseVisible(o=>{
  if(!o.isSkinnedMesh)return;
  const g=o.geometry.clone(),{position:pos,normal:n,skinIndex:joints,skinWeight:weights}=g.attributes;
  const v=V(),nn=V(),sum=V(),norm=V(),tmp=V();
  const trim=new Set();
  for(let i=0;i<pos.count;i++){
   v.fromBufferAttribute(pos,i).applyMatrix4(o.bindMatrix);nn.fromBufferAttribute(n,i);
   sum.setScalar(0);norm.setScalar(0);
   for(let k=0;k<4;k++){
    const w=weights.getComponent(i,k);if(w<=0)continue;
    const b=o.skeleton.bones[joints.getComponent(i,k)].name;
    if((b.includes('arm'))&&w>.1&&(v.x<-.269||(!seated&&v.x>.269)))trim.add(i);
    sum.addScaledVector(tmp.copy(v).applyMatrix4(delta[b]),w);
    norm.addScaledVector(tmp.copy(nn).applyMatrix3(normalXF[b]),w)
   }
   if(o.name==='pirate_hi_body'&&v.y>.59&&v.y<.854&&(v.x<-.203||(!seated&&v.x>.203))&&Math.abs(v.z)<.10){
    const [a,b]=arms[v.x<0?arms.length-1:0],d=b.clone().sub(a);
    const h=Math.abs(v.x);
    if(h<.34)sum.lerp(tmp.copy(a).addScaledVector(d,.52),Math.max(0,Math.min(1,(h-.203)*14)));
   }
   if(seated&&v.x>.413&&v.y<.758&&v.y>.621){
    const bend=Math.min(1,(v.x-.413)/.08);
    sum.y-=.037*bend*bend;sum.z-=.046*bend*bend;
    norm.applyAxisAngle(V(1,0,0),.88*bend);
   }
   norm.normalize();pos.setXYZ(i,sum.x,sum.y,sum.z);n.setXYZ(i,norm.x,norm.y,norm.z)
  }
  if(trim.size){
   const a=g.index.array,b=[];
   for(let i=0;i<a.length;i+=3)if(!trim.has(a[i])&&!trim.has(a[i+1])&&!trim.has(a[i+2]))b.push(a[i],a[i+1],a[i+2]);
   g.setIndex(b)
  }
  g.deleteAttribute('skinIndex');g.deleteAttribute('skinWeight');g.computeBoundingSphere();g.computeBoundingBox();
  add(g,stone(T,o.material.map,o.name.includes('hat_')?2:o.material.map?1:5)).name=o.name;
 });
 const marble=stone(T),rock=stone(T,null,3),gold=stone(T,null,4);
 const orb=(x,y,z,w,h,d,m=marble)=>{const o=add(new T.SphereGeometry(1,30,22),m);o.position.set(x,y,z);o.scale.set(w,h,d);return o};
 const cord=(pts,r,m=marble)=>add(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p=>V(...p))),54,r,10),m);
 // Freeze the grip beyond the V9 elbow. The gameplay mesh has no finger bones.
 function forearm(a,b){
  const dir=b.clone().sub(a),len=dir.length(),up=V(0,1,0);
  const profile=[[.002,-.042],[.022,-.037],[.037,-.024],[.044,-.006],[.045,.009],[.049,.041],[.047,len*.52],[.034,len-.014],[.035,len],[.036,len+.015],[.009,len+.035]];
  const o=add(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),26),marble);
  o.quaternion.setFromUnitVectors(up,dir.normalize());o.position.copy(a);
 }
 for(const [shoulder,elbow] of arms){
  const dir=shoulder.clone().sub(elbow),len=dir.length();
  const profile=[[.001,-.045],[.023,-.04],[.037,-.028],[.046,-.009],[.046,len*.11],[.05,len*.28],[.057,len*.52],[.055,len*.75],[.063,len*.86],[.063,len],[.058,len+.023],[.044,len+.04],[.024,len+.051],[.001,len+.055]];
  const a=add(new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),32),marble);
  a.position.copy(elbow);a.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize());
 }
 function grip(x,y,z,spin,mirror=false,size=1){
  const g=new T.Group();g.position.set(x,y,z);g.rotation.set(...spin);g.scale.set((mirror?-1:1)*size,size,size);out.add(g);
  const part=o=>{g.add(o);return o};
  part(orb(0,0,0,.05,.05,.038));
  for(let i=0;i<4;i++){
   const u=.035-i*.0235,h=.016-.005*Math.abs(i-1.3);
   part(orb(u,h,.018,.014,.032-(i==3?.006:0),.019)).rotation.x=-.34;
   part(orb(u,h+.021,-.004,.0138,.016,.028)).rotation.x=.05;
  }
  part(cord([[.031,-.019,-.005],[.047,.002,-.019],[.038,.017,-.037],[.008,.025,-.039]],.014));
  part(orb(.009,.025,-.039,.017,.014,.014));
 }
 if(seated){
  forearm(V(.084,.306,.105),V(.055,.426,.242));
  grip(.045,.46,.257,[-.23,-.51,-.43],false,1.13);
  const g=new T.CylinderGeometry(.18,.234,.208,36,13),p=g.attributes.position;
  for(let i=0;i<p.count;i++){
   const x=p.getX(i),z=p.getZ(i),y=p.getY(i),a=1+.101*Math.sin(27*x-33*z+14*y)+.044*Math.cos(55*x+62*z-53*y)+.018*Math.sin(123*z-67*x+170*y);
   p.setXYZ(i,x*a,y*(1+.055*(y+.104)*Math.sin(x*71-z*47)),z*a)
  }
  g.computeVertexNormals();add(g,rock).position.set(0,.104,-.188);
 }else{
  forearm(V(.237,.633,.099),V(.198,.742,.165));
  grip(.187,.776,.178,[.15,.64,.32],true,.958);
  forearm(V(-.321,.605,-.044),V(-.305,.447,.03));
  grip(-.306,.407,.051,[.55,.92,3.12]);
  // The sling descends from the lifted hand diagonally across the back.
  const loop=[[.182,.76,.154],[.187,.83,.119],[.175,.86,.052],[.128,.846,-.055],[.092,.788,-.112],[.032,.716,-.148],[-.113,.577,-.118],[-.223,.435,-.042],[-.28,.405,.036]];
  cord(loop,.025);
  for(let side of [-1,1])cord(loop.map(([x,y,z])=>[x+.022*side,y+.006,z-.002]),.005,gold);
  cord([[.191,.773,.164],[.188,.725,.141],[.16,.679,.126],[.141,.632,.106]],.012);
  orb(.142,.638,.105,.019,.028,.012,gold);
  orb(-.28,.372,.08,.046,.039,.042,rock);
 }
 carveLight(T,out);
 return out
}

// Hemispherical visibility is baked once into the museum mesh. A small
// directional depth buffer catches occlusion from the tricorn, beard and folds.
function carveLight(T,group){
 group.updateWorldMatrix(true,true);
 const batch=[];let count=0,total=0;
 group.traverseVisible(o=>{
  if(!o.isMesh)return;
  const g=o.geometry.clone();g.applyMatrix4(o.matrixWorld);const v=g.attributes.position;
  batch.push({g,base:count,o});
  count+=v.count;total+=g.index?g.index.count:v.count;
 });
 const vec=(n=count)=>new Float32Array(n),tri=new Uint32Array(total);
 const x=vec(),y=vec(),z=vec(),nx=vec(),ny=vec(),nz=vec(),screenX=vec(),screenY=vec(),depth=vec(),sum=vec(),max=vec();
 let it=0;
 for(const {g,base} of batch){
  const v=g.attributes.position,n=g.attributes.normal;
  for(let i=0;i<v.count;i++){
   const j=i+base;
   x[j]=v.getX(i);y[j]=v.getY(i)-.69;z[j]=v.getZ(i);
   nx[j]=n.getX(i);ny[j]=n.getY(i);nz[j]=n.getZ(i)
  }
  if(g.index)for(const id of g.index.array)tri[it++]=base+id;
  else for(let i=0;i<v.count;i++)tri[it++]=base+i
 }
 const N=224,buff=vec(N*N),scale=114,res=48;
 for(let pass=0;pass<res;pass++){
  buff.fill(-10);
  const a=2.3999632*pass,ct=Math.cos(a),st=Math.sin(a),s=(pass+.5)*2/res-1,c=Math.sqrt(1-s*s);
  for(let i=0;i<count;i++){
   const u=x[i]*st+z[i]*ct;
   screenX[i]=N*.5+scale*(x[i]*ct-z[i]*st);
   screenY[i]=N*.5+scale*(y[i]*c-u*s);
   depth[i]=s*y[i]+c*u
  }
  for(let i=0;i<total;i+=3){
   const p=tri[i],q=tri[i+1],r=tri[i+2];
   const u=screenX[p],v=screenY[p],b=screenX[q],d=screenY[q],e=screenX[r],f=screenY[r];
   const u0=Math.ceil(Math.min(u,b,e)),u1=Math.floor(Math.max(u,b,e));
   if(u1<u0)continue;
   const v0=Math.ceil(Math.min(v,d,f)),v1=Math.floor(Math.max(v,d,f));
   if(v1<v0)continue;
   const det=(b-u)*(f-v)-(e-u)*(d-v);if(Math.abs(det)<1e-7)continue;
   const inv=1/det;
   for(let sy=v0;sy<=v1;sy++)for(let sx=u0;sx<=u1;sx++){
    const w1=((sx-u)*(f-v)-(sy-v)*(e-u))*inv,w2=((b-u)*(sy-v)-(d-v)*(sx-u))*inv;
    if(w1<0||w2<0||w1+w2>1)continue;
    const idx=sy*N+sx,l=depth[p]*(1-w1-w2)+depth[q]*w1+depth[r]*w2;
    if(l>buff[idx])buff[idx]=l
   }
  }
  for(let i=0;i<count;i++){
   const dot=(nx[i]*st+nz[i]*ct)*c+ny[i]*s;
   if(dot<=0)continue;
   const light=dot*(1+.42*s),dz=buff[Math.round(screenY[i])*N+Math.round(screenX[i])]-depth[i];
   max[i]+=light;
   if(dz>.006/Math.max(.12,dot)+.002)sum[i]+=light/(1+dz*.9)
  }
 }
 for(const {g,base,o} of batch){
  const a=vec(g.attributes.position.count);
  for(let i=0;i<a.length;i++)a[i]=1-sum[base+i]/Math.max(.001,max[base+i]);
  g.setAttribute('access',new T.BufferAttribute(a,1));o.geometry.dispose();o.geometry=g;
  o.removeFromParent();o.position.setScalar(0);o.rotation.set(0,0,0);o.scale.setScalar(1);group.add(o);
 }
}

export function pairedSculptures(T,rig){
 const pair=new T.Group();pair.name='Rear salon • marble';
 pair.position.set(-5.072,15.72,-40.865);pair.rotation.y=2.34;
 for(const side of [-1,1]){
  const statue=sculpt(T,rig,side>0);
  statue.position.set(side*1.774,1.024+(side>0?.237:0),0);
  statue.rotation.y=side<0?.053:-.556;
  statue.scale.setScalar(side<0?2.43:2.625);
  // Soft ground contact between carved soles, seat and polished plinth.
  const shadows=side<0?[[-.214,.004,.157,.191],[.156,.129,.155,.19]]:[[-.23,.021,.153,.193],[.186,.076,.151,.192],[.003,-.204,.231,.239]];
  for(const [x,z,w,h] of shadows){
   const g=new T.PlaneGeometry(w*2.5,h*2.5);
   const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`varying vec2 st;void main(){gl_FragColor=vec4(.012,.008,.014,.82*(1.-smoothstep(.11,.5,length(st-.5))));}`});
   const shade=new T.Mesh(g,mat);shade.rotation.x=-Math.PI/2;shade.position.set(x,.007,z);statue.add(shade)
  }
  pair.add(statue)
 }
 return pair
}

