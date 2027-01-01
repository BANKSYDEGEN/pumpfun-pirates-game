import {galleryPlan,flagship,armillaryBase} from './rooms.js';
// The Captains' Gallery • lot-local metres. +Z looks out to Hill Street.
export const rooms=[
 {name:"Grand Gallery",x:0,z:0,w:15.8,d:13.6,y:0,h:8.38,base:'#125755',silk:'#26726a'},
 {name:"Fleet Salon",x:-19.85,z:-.425,w:23,d:14.45,y:0,h:8.38,base:'#762333',silk:'#a14040'},
 {name:"Celestial Room",x:-14.2,z:-15.025,w:11.8,d:13.85,y:0,h:8.38,base:'#193c68',silk:'#395b8e'},
 {name:"High Seas Hall",x:0,z:-20.075,w:14.9,d:25.65,y:0,h:8.38,base:'#293950',silk:'#344d68'},
 {name:"Main Street",y:-.03}
];
// The register belongs to the collection, independent of repeat hangings
// in the side bays. Keep one physical reference per release number.
export function portraitRegister(ids,art){
 return ids.map(id=>{
  const entry=art.find(item=>item.id===id);
  if(!entry)throw new Error('Missing gallery portrait '+id);
  return entry
 })
}
export function buildGallery(T,{images,skull,low=false,site}){
 const root=new T.Group(),pi=Math.PI,tau=pi*2,V=(...a)=>new T.Vector3(...a);
 const art=[],barriers=[],lights=[],glows=[],pools=[],occluders=[];
 let g=root,seed=661;
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 function within(x,y,z,angle,fn){let prev=g;g=new T.Group();prev.add(g);g.position.set(x,y,z);g.rotation.y=angle;fn(g);g=prev}
 function paint(w,h,fn){let c=document.createElement('canvas');c.width=w;c.height=h;let b=c.getContext('2d');fn(b,w,h);let t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=low?2:8;return t}
 function grain(b,w,h,k=8){let v=b.getImageData(0,0,w,h),a=v.data;for(let i=0;i<a.length;i+=4){let n=k*(rand()-.5);a[i]+=n;a[i+1]+=n;a[i+2]+=n}b.putImageData(v,0,0)}
 const blank=paint(1,1,b=>{b.fillStyle='white';b.fillRect(0,0,1,1)});
 const daylight={value:1};
 let hemi;
 function skyLight(renderer,scene){
  if(!hemi)hemi=scene.children.find(o=>o.isHemisphereLight);
  if(hemi)daylight.value=T.MathUtils.smoothstep(hemi.color.g*hemi.intensity,.24,.95);
 }
 const clip={value:-1000},mirror={value:null},matrix={value:new T.Matrix4()},reflectOn={value:0};
 const vertexShader='varying vec2 v;varying vec3 camLocal;varying vec3 P,N; varying vec3 shade; void main(){v=uv;P=position;N=normal;camLocal=(cameraPosition-modelMatrix[3].xyz)*mat3(modelMatrix);shade=color;gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.);}';
 const fragmentShader=[
 'varying vec2 v; varying vec3 camLocal;varying vec3 P,N,shade; uniform float daylight; uniform sampler2D tex;uniform float clipY;',
 '#ifdef STONE','uniform sampler2D reflected;uniform mat4 reflectionMatrix;uniform float on;','#endif',
 'void main(){if(P.y<clipY) discard;vec4 pic=texture2D(tex,v);if(pic.a<.35)discard;',
 'vec3 n=normalize(N);vec3 eye=normalize(camLocal-P);vec3 R=reflect(-eye,n);float facing=min(1.,abs(dot(n,eye)));',
 'vec3 c=shade*pic.rgb;',
 '#ifdef VELVET',
 'float nap=.82+.18*max(0.,n.y);',
 'float light=.905+.064*cos(P.y*1.13);',
 'c*=vec3(1.07,1.,.97)*nap*light;c+=vec3(.056,.021,.013)*pow(1.-facing,2.);',
 '#endif',
 '#ifdef PORTRAIT',
 'vec2 st=(fract(v*vec2(5.,4.))*224.-16.)/192.;',
 'vec2 edge=min(st,1.-st);float inset=smoothstep(0.,.064,min(edge.x,edge.y));',
 'float lamp=exp(-4.*dot(st-vec2(.5,.98),st-vec2(.5,.98)));',
 'c*= (.83+.17*inset)*(.88+.10*st.y)+vec3(.12,.086,.048)*lamp;',
 'float shine=1.-smoothstep(0.,.25,abs(R.y+.22*R.x-.27));',
 'c+=vec3(.78,.9,1.)*(.026+.057*shine)*pow(1.-facing,1.5);',
 '#endif',
 '#ifdef METAL',
 'float a=R.x*.34+R.z*.26+R.y*.8;float spec=pow(abs(sin(4.1*a+.55)),6.);float rim=pow(1.-facing,3.);',
 'c*=vec3(1.04,.97,.84)*(.39+.21*(n.y+1.)+.13*sin(a*14.)+.20*spec+.24*rim);c+=vec3(1,.84,.48)*(.15*spec+.079*rim);',
 '#endif',
 '#ifdef MATTE',
 'float h=P.y;float b=.79+.14*n.y+.07*n.x+.035*n.z;',
 'b*=.77+.23*smoothstep(0.,1.3,h);c*=b;c+=vec3(.067,.048,.037)*pow(1.-facing,3.);',
 '#endif',
 '#ifdef STONE',
 'if(on>.5){vec4 m=reflectionMatrix*vec4(P,1.);vec2 u=.5+.5*m.xy/m.w;u+=vec2(pic.g-pic.r,pic.b-pic.g)*.006;',
 'vec3 ref=texture2D(reflected,u,2.02).rgb; c=mix(c,ref, .128+.172*pow(1.-facing,2.))+ref*ref*.097;}',
 '#endif',
 '#if defined(MATTE) || defined(METAL)',
 'bool u=P.x<-8.18; bool rear=P.z<-7.8; vec2 V=u?(rear?vec2(-14.2,-15.025):vec2(-19.85,-.425)):(rear?vec2(0.,-20.075):vec2(0.));',
 'vec2 room=u?(rear?vec2(5.9,6.925):vec2(11.5,7.225)):(rear?vec2(7.45,12.825):vec2(7.9,6.8));',
 'vec2 rel=P.xz-V;vec2 edge=room-abs(rel);float h0=P.y;float top=8.38-h0;',
 'vec3 delta=vec3(-rel.x,(u?4.87:5.74)-h0,-rel.y);if(u&&!rear)delta.x+=sign(rel.x)*5.84;',
 'float power=1./(1.+.032*dot(delta,delta));float lam=max(0.,dot(n,normalize(delta)));',
 'float ao=.77+.23*smoothstep(-.1,1.21,h0);ao*=.78+.22*smoothstep(-.04,1.36,top);ao*=.81+.19*smoothstep(.4,2.17,max(edge.x,edge.y));',
 'float nearwall=min(edge.x,edge.y);float pool=.17*exp(-.24*(h0-3.)*(h0-3.))*(1.-smoothstep(.25,1.32,nearwall));',
 'float intensity=ao*(.63+.33*lam+.42*power+pool);if(P.z>7.07)intensity=(.92+.12*n.y+.10*n.x)*(.77+.23*smoothstep(0.,1.36,abs(P.y-6.36)));',
 'if(P.y>9.35)intensity=.96+.12*n.y+.055*n.x;else if(P.z< -8. && abs(P.x)<2.51)intensity=.91+.13*n.y;',
 'c*=mix(vec3(.8,.85,.97),vec3(1.08,1.,.925),smoothstep(.45,1.22,intensity))*intensity;',
 '#endif',
 'vec3 radiance=pow(max(vec3(0.),c),vec3(2.2))*.78;',
 '#ifdef BULB',
 'radiance*=2.32;',
 '#else',
 'if(P.z>7.07 && P.y<9.35){',
 ' float dx=P.x< -7.794 ? mod(P.x+7.794+2.3567,4.7134)-2.3567 : abs(P.x)-2.766;',
 ' float dy=P.y-(P.x< -7.794?4.39:2.94);',
 ' float pool=exp(-.44*dx*dx-.25*dy*dy);',
 ' float lettering=.32*exp(-3.*(P.y-7.38)*(P.y-7.38));',
 ' vec3 street=vec3(.255,.234,.242)+vec3(1.,.675,.35)*(.81*pool+lettering+.11*exp(-.6*abs(P.y-5.33)));',
 ' radiance*=mix(street,vec3(.89,.87,.85),daylight);',
 '#ifdef LIT',
 ' radiance+=pow(pic.rgb,vec3(2.2))*.37*(1.-daylight);',
 '#endif',
 '}else if(P.y>21.67 || (P.y>9.35 && P.z>4.59)){radiance*=mix(vec3(.36,.34,.34),vec3(.85),daylight);}',
 '#endif',
 'gl_FragColor=vec4(radiance,1.);',
 '#include <tonemapping_fragment>',
 '#include <colorspace_fragment>',
 '}'
 ].join('\n');
 function material(mode='MATTE',tex=blank){const m=new T.ShaderMaterial({vertexShader,fragmentShader,vertexColors:true,side:T.DoubleSide,defines:{[mode]:1},uniforms:{daylight,tex:{value:tex},clipY:clip,...(mode==='STONE'?{reflected:mirror,reflectionMatrix:matrix,on:reflectOn}:{})}});m.onBeforeRender=skyLight;return m}
 const basic=material(),metal=material('METAL'),flat=material('BULB');
 function surface(color,m=basic){return {color,m}}
 const gold=surface(0xf0b855,metal),pale=surface(0xffd982,metal),antique=surface(0xb07130,metal),dark=surface(0x734021,metal),onyx=surface(0x162127),obs=surface(0x100f14),white=surface(0xffe9bb,flat),hot=surface(0xecba65,flat),walnut=surface(0x522921),oak=surface(0x321a19),ivory=surface(0xf9dfb1),ink=surface(0x17292c),wine=surface(0x98223a);
 const geometries=new Map();
 function geo(key,fn){if(!geometries.has(key))geometries.set(key,fn());return geometries.get(key)}
 function put(shape,s,x,y,z){let o=new T.Mesh(shape,s.m);o.position.set(x,y,z);o.userData.tint=s.color;g.add(o);return o}
 function box(x,y,z,w,h,d,s){let o=put(geo('b',()=>new T.BoxGeometry()),s,x,y,z);o.scale.set(w,h,d);return o}
 function plane(x,y,z,w,h,s){let o=put(geo('p',()=>new T.PlaneGeometry()),s,x,y,z);o.scale.set(w,h,1);return o}
 function cyl(x,y,z,r,h,s,k=24,ratio=1){if(low&&k>8&&r<.4)k=Math.max(8,Math.ceil(k*.65));let o=put(geo('c'+k+'/'+ratio,()=>new T.CylinderGeometry(ratio,1,1,k)),s,x,y,z);o.scale.set(r,h,r);return o}
 function ball(x,y,z,r,s,height=r,depth=r,k=10){if(low)k=Math.max(5,Math.floor(k*.68));else if(r<.093)k=Math.min(k,7);let o=put(geo('s'+k,()=>new T.SphereGeometry(1,k,Math.max(5,k/2))),s,x,y,z);o.scale.set(r,height,depth);return o}
 function ring(x,y,z,r,t,s,arc=tau,k=48){if(low)k=Math.max(9,Math.ceil(k*.65));return put(geo([r,t,arc,k].join(),()=>new T.TorusGeometry(r,t,low?4:t<.05?5:8,k,arc)),s,x,y,z)}
 function hoop(x,y,z,r,t,s){let o=ring(x,y,z,r,t,s);o.rotation.x=-pi/2;return o}
 function rod(a,b,t,s,k=8){let u=V(...a),v=V(...b),mid=u.clone().lerp(v,.5),o=cyl(mid.x,mid.y,mid.z,t,u.distanceTo(v),s,k);o.quaternion.setFromUnitVectors(V(0,1,0),v.sub(u).normalize());return o}
 function curve(a,r,s,k=22){return put(new T.TubeGeometry(new T.CatmullRomCurve3(a.map(v=>V(...v))),low?Math.max(5,Math.floor(k*.55)):k,r,low?4:6,false),s,0,0,0)}
 const imageMat=tex=>surface(0xffffff,material('LIT',tex));
 const glowMap=paint(128,128,b=>{let a=b.createRadialGradient(64,64,0,64,64,64);for(let [p,v] of [[0,1],[.08,.66],[.19,.31],[.45,.10],[1,0]])a.addColorStop(p,'rgba(255,255,255,'+v+')');b.fillStyle=a;b.fillRect(0,0,128,128)});
 // Record light positions during the bake. One camera-facing instance per
 // candle avoids a transparent draw and scene node for each glass drop.
 function glow(x,y,z,r){
  const point=V(x,y,z);
  g.updateWorldMatrix(true,false);
  glows.push({point:point.applyMatrix4(g.matrixWorld),r})
 }
 function haloBatch(){
  const mat=new T.ShaderMaterial({
   uniforms:{mist:{value:glowMap}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   vertexShader:`varying vec2 v;
    void main(){
     v=uv;
     vec4 p=modelViewMatrix*instanceMatrix[3];
     p.xy+=position.xy*instanceMatrix[0].x;
     gl_Position=projectionMatrix*p;
    }`,
   fragmentShader:`uniform sampler2D mist;
    varying vec2 v;
    void main(){
     gl_FragColor=vec4(1.,.61,.21,texture2D(mist,v).a*.39);
     #include <tonemapping_fragment>
     #include <colorspace_fragment>
    }`
  });
  const halo=new T.InstancedMesh(new T.PlaneGeometry(),mat,glows.length);
  const matrix=new T.Matrix4();
  glows.forEach(({point,r},i)=>halo.setMatrixAt(i,matrix.makeScale(r,r,r).setPosition(point)));
  halo.name='Gallery candlelight';root.add(halo)
 }
 function sign(str,w,h,size=66,color='#f8d796',bg='',icon=false){return imageMat(paint(w,h,(b,w,h)=>{if(bg){b.fillStyle=bg;b.fillRect(0,0,w,h)}b.fillStyle=color;b.textAlign='center';b.textBaseline='middle';b.font='bold '+size+'px Georgia,serif';if(icon){b.drawImage(skull,0,0,h,h);b.globalCompositeOperation='source-in';b.fillRect(0,0,w,h)}else b.fillText(str,w*.5,h*.53,w*.96)}))}
 const crest=sign('',256,256,60,'#ffda8e','',true);
 const wood=surface(0xffffff,material('MATTE',paint(256,256,(b,w,h)=>{b.fillStyle='#552a22';b.fillRect(0,0,w,h);for(let i=0;i<850;i++){b.fillStyle=rand()>.55?'#ef93500d':'#15050218';b.fillRect(0,rand()*h,w,.3+rand()*2)}grain(b,w,h,10)})));
 function marble(b,w,h,scale=17){
  const v=b.createImageData(w,h),d=v.data;
  const waves=Array.from({length:14},(_,j)=>{let f=Math.pow(1.6,j);return [Math.round(f*.83),Math.round(f*(rand()*2-1)),rand()*tau,1/Math.pow(f,.73)]});
  for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
   let a=0;for(let [u,t,p,k] of waves)a+=Math.sin(tau*(x*u/w+y*t/h)+p)*k;
   let q=scale*(.6*a-Math.pow(Math.max(0,1-Math.abs(a)*3),4)*1.8)+rand()*8-4;
   d[i]=234+q;d[i+1]=215+q;d[i+2]=179+q;d[i+3]=255
  }b.putImageData(v,0,0)
 }
 const stoneTile=paint(512,512,marble),marbleMat=surface(0xffffff,material('MATTE',stoneTile));
 function vignette(b,x,y,rx,ry,c){b.save();b.translate(x,y);b.scale(rx,ry);let grad=b.createRadialGradient(0,0,0,0,0,1);grad.addColorStop(0,c);grad.addColorStop(1,'transparent');b.fillStyle=grad;b.fillRect(-1,-1,2,2);b.restore()}
 function damask(R){return paint(180,240,(b,w,h)=>{
  b.fillStyle=R.base;b.fillRect(0,0,w,h);b.strokeStyle=b.fillStyle=R.silk;b.lineWidth=2;b.globalAlpha=.59;
  for(let [x,y] of [[0,0],[0,240],[180,0],[180,240],[90,120]])for(let flip of [1,-1]){
   b.save();b.translate(x,y);b.scale(flip,1);
   b.beginPath();b.moveTo(0,-107);b.bezierCurveTo(10,-50,90,-54,69,-8);b.bezierCurveTo(57,11,40,2,49,-9);b.bezierCurveTo(72,-27,36,-35,17,-19);b.bezierCurveTo(47,-27,18,0,45,14);b.bezierCurveTo(66,26,83,2,75,-11);b.bezierCurveTo(98,27,29,46,0,108);b.stroke();
   b.beginPath();b.moveTo(0,-69);b.bezierCurveTo(30,-33,-4,-18,10,17);b.bezierCurveTo(18,-38,48,2,28,2);b.bezierCurveTo(40,17,5,18,0,50);b.fill();b.beginPath();b.ellipse(20,39,6,20,.8,0,tau);b.fill();b.restore()
  }grain(b,w,h,9)
 }).image}
 const silks=rooms.slice(0,4).map(damask);
 function wallpaper(i,w,h,works){
  let W=Math.round(w*94),H=Math.round(h*94);
  const scale=low?.625:1;
  return imageMat(paint(Math.ceil(W*scale),Math.ceil(H*scale),b=>{
   b.scale(scale,scale);
   if(low)b.imageSmoothingQuality='high';
   b.fillStyle=b.createPattern(silks[i],'repeat');b.fillRect(0,0,W,H);
   let grad=b.createLinearGradient(0,0,0,H);for(let [p,c] of [[0,.95],[.16,.53],[.33,.24],[.78,.41],[1,.93]])grad.addColorStop(p,'rgba(7,6,10,'+c+')');b.fillStyle=grad;b.fillRect(0,0,W,H);
   for(let flip of [0,1]){let x=W*flip,gr=b.createLinearGradient(x,0,x+(flip?-85:85),0);gr.addColorStop(0,'#080409cf');gr.addColorStop(1,'#08040800');b.fillStyle=gr;b.fillRect(flip?W-85:0,0,85,H)}
   for(let [pos,id,s=2,y=2.86] of works){
    let x=W/2+pos*94,top=H-(y+s*.5+.38)*94;
    vignette(b,x,top+45,s*95,s*102,'#ffbf5f5e');vignette(b,x,top,s*62,62,'#ffda7dbe');
    vignette(b,x,top+100,s*81,183,'#ffdc8c38');
    b.shadowColor='#060207';b.shadowBlur=29;b.shadowOffsetY=20;b.fillStyle='#180e0e';b.fillRect(x-(s+.35)*47,H-(y+(s+.35)/2)*94,(s+.35)*94,(s+.35)*94);b.shadowBlur=b.shadowOffsetY=0;
   }
  }))
 }
 function rect(w,h,z,b,t,s,x=0,y=0){
  for(let d of [-1,1]){
   box(x,y+d*(h-b)/2,z,w,b,t,s);box(x+d*(w-b)/2,y,z,b,h-b*2,t,s)
  }
 }
 // One padded sheet for the entire release set, shared by all three floors.
 // Keep the original 192px scans intact. World-space highlights live on
 // the glass, never on the source images or on the lettering underneath.
 const ids=Object.keys(images).map(Number).sort((a,b)=>a-b);
 const portraits=new Map();
 const scans=paint(1120,896,b=>{
  for(const [i,id] of ids.entries()){
   const x=i%5*224+16,y=Math.floor(i/5)*224+16,img=images[id];
   b.drawImage(img,x,y,192,192);
   // Extrude edge pixels into the gutter so mip levels stay independent.
   for(let side of [0,1]){
    const d=side?192:-16;
    b.drawImage(img,side*(img.width-1),0,1,img.height,x+d,y,16,192);
    b.drawImage(b.canvas,x-16,y+side*191,224,1,x-16,y+d,224,16)
   }
  }
 });
 const labels=paint(1600,384,b=>{
  b.fillStyle='#976133';b.fillRect(0,0,1600,384);
  for(const [i,id] of ids.entries()){
   b.save();b.translate(i%5*320+8,Math.floor(i/5)*96+16);
   let gild=b.createLinearGradient(0,0,304,40);
   for(const [t,c] of [[0,'#b47a34'],[.25,'#ffe4a1'],[.63,'#d9a957'],[1,'#f8cf80']])gild.addColorStop(t,c);
   b.fillStyle=gild;b.fillRect(0,0,304,64);
   b.strokeStyle='#785329';b.lineWidth=2;b.strokeRect(4,4,296,56);
   b.fillStyle='#241711';b.font='bold 32px Georgia,serif';b.textAlign='center';b.textBaseline='middle';
   b.fillText('CAPTAIN  № '+String(id).padStart(3,'0'),152,34,252);
   for(let x of [15,289]){b.beginPath();b.arc(x,32,3.8,0,tau);b.fill()}
   b.restore()
  }
 });
 function windowUV(tex,x,y,w,h){
  const plane=new T.PlaneGeometry(),uv=plane.attributes.uv;
  for(let j=0;j<4;j++)uv.setXY(j,(x+.5+uv.getX(j)*(w-1))/tex.image.width,1-(y+.5+(1-uv.getY(j))*(h-1))/tex.image.height);
  return plane
 }
 const varnish=surface(0xffffff,material('PORTRAIT',scans)),engraved=imageMat(labels);
 for(const [i,id] of ids.entries()){
  const x=i%5,y=Math.floor(i/5);
  portraits.set(id,{work:windowUV(scans,x*224+16,y*224+16,192,192),tag:windowUV(labels,x*320+8,y*96+16,304,64)})
 }
 function portrait(id,x,y,z,w,tag=false){
  const {work,tag:badge}=portraits.get(id);
  const p=put(tag?badge:work,tag?engraved:varnish,x,y,z);
  p.scale.set(w,tag?w*.21:w,1);return p
 }
 function frame(i,x,id,s=2,y=2.86){
  within(x,y,.07,0,group=>{
   const a=s+.58,b=s+.52;
   box(0,0,.038,a,a,.12,oak);
   for(let [off,t,d,q] of [[.58,.043,.165,antique],[.51,.044,.206,pale],[.43,.097,.166,gold],[.32,.05,.201,antique],[.25,.039,.216,pale],[.18,.089,.141,obs],[.08,.034,.159,gold]]){
    rect(s+off,s+off,d,t,.072,q)
   }
   let n=Math.round(b/(low?.26:.143));
   for(let j=1;j<n;j++)for(let p of [-1,1]){
    let u=(j/n-.5)*(s+.348);let v=p*(s+.348)/2;
    const stud=geo('stud',()=>new T.OctahedronGeometry(.024));
    put(stud,pale,u,v,.22);put(stud,pale,v,u,.22)
   }
   for(let j of [-1,1])for(let k of [-1,1]){
    let X=j*(s+.38)*.5,Y=k*(s+.38)*.5;
    box(X,Y,.25,.169,.169,.037,antique).rotation.z=pi/4;
    ring(X,Y,.276,.068,.013,pale,tau,16);ball(X,Y,.28,.047,gold)
   }
   const pic=portrait(id,0,0,.138,s+.019);
   box(0,-a/2-.196,.057,1.42,.36,.115,oak);
   box(0,-a/2-.193,.124,1.366,.312,.046,antique);
   portrait(id,0,-a/2-.193,.149,1.32,true);
   for(let q of [-1,1])rod([q*s*.23,a/2-.044,.06],[q*s*.23,a/2+.18,.48],.021,antique);
   let l=s*.8;
   rod([-l*.5,a/2+.16,.49],[l*.5,a/2+.16,.49],.069,gold,16);
   box(0,a/2+.105,.49,l*.95,.026,.09,white);
   for(let d of [-1,1])ball(d*l*.5,a/2+.16,.49,.072,antique);
   group.updateWorldMatrix(true,true);let point=pic.getWorldPosition(V()),normal=V(0,0,1).transformDirection(group.matrixWorld);
   art.push({id,i,s,point,normal,pic})
  })
 }
 function pilaster(x,h,style=0){
  let mt=style?marbleMat:wood;
  box(x,h*.5,.165,.46,h-.12,.34,mt);box(x,h*.5,.341,.31,h-.34,.028,style?ivory:oak);
  for(let k=-2;k<=2;k++)box(x+k*.068,h*.5,.37,.027,h-1.65,.049,k===-2||k===2?gold:style?marbleMat:walnut);
  for(let t of [0,1])for(let [m,w,H,s] of [[.21,.69,.42,mt],[.49,.73,.12,antique],[.575,.62,.08,gold],[.68,.53,.13,mt],[.789,.56,.05,pale]]){
   box(x,t?h-m:m,.21,w,H,w*.68,s)
  }
 }
 function arch(x,y,z,r,s,t=.084){
  ring(x,y,z,r,t,s,pi);
  for(let d of [-1,1])cyl(x+d*r,y/2,z,t,y,s,12)
 }
 function shell(i,x,z,angle,w,works=[],div=[],style=0){
  let R=rooms[i],h=R.h;
  within(x,R.y,z,angle,()=>{
   for(const a of works)a[3]=Math.max(a[3],a[2]*.5+1.986);
   box(0,h/2,-.19,w,h,.36,oak);
   plane(0,h/2,0,w,h,wallpaper(i,w,h,works));
   g.updateWorldMatrix(true,false);
   const center=g.getWorldPosition(V()),axis=V(1,0,0).transformDirection(g.matrixWorld);
   occluders.push({x:center.x,z:center.z,y:0,w:w*1.51,d:3.46,angle:Math.atan2(-axis.z,axis.x)});
   box(0,.57,.034,w,1.14,.083,wood);
   let n=Math.max(1,Math.round(w/1.38)),l=w/n;
   for(let j=0;j<n;j++){
    let q=(j+.5)*l-w*.5;
    box(q,.567,.082,l-.17,.7,.015,oak);rect(l-.19,.68,.096,.024,.024,antique,q,.56);
    rect(l-.26,.59,.10,.023,.026,walnut,q,.56)
   }
   for(let [p,H,d,s] of [[.082,.158,.31,obs],[.175,.05,.23,antique],[1.02,.045,.17,gold],[1.12,.125,.24,walnut],[1.206,.047,.26,pale],[h-.9,.06,.16,antique],[h-.68,.307,.139,wood],[h-.48,.095,.27,pale],[h-.36,.106,.46,antique],[h-.23,.13,.575,wood],[h-.138,.048,.702,gold],[h-.04,.075,.79,hot]])box(0,p,d*.5,w,H,d,s);
   for(let j=-w/2+.22;j<w/2-.08;j+=.35)box(j,h-.65,.129,.137,.169,.173,antique);
   for(let q of div)pilaster(q,h,style);
   for(let a of works)frame(i,...a)
  })
 }
 function doorway(x,y,z,ang,w,h,spring,depth=.4){
  within(x,y,z,ang,()=>{
   let r=w/2-.08;
   const outline=new T.Shape();outline.moveTo(-w/2,h);outline.lineTo(-w/2,spring);outline.lineTo(-r,spring);outline.absarc(0,spring,r,pi,0,true);outline.lineTo(w/2,spring);outline.lineTo(w/2,h);outline.closePath();
   put(new T.ExtrudeGeometry(outline,{depth,bevelEnabled:false,curveSegments:30}),wood,0,0,-depth);
   for(let [off,t,m,d] of [[-.02,.095,antique,.045],[.065,.031,pale,.097],[.15,.049,gold,.035]])arch(0,spring,d,r+off,m,t);
   for(let d of [-1,1])for(let [v,H,s] of [[.23,.46,walnut],[.49,.07,gold],[spring,.105,pale]])box(d*r,v,0,.37,H,.5,s);
   box(0,spring+r,.116,.24,.39,.18,gold);
  })
 }
 function plaque(x,y,z,angle,str,w){
  within(x,y,z,angle,()=>{
   box(0,0,0,w,.57,.12,onyx);rect(w,.57,.064,.038,.05,gold);
   plane(0,0,.07,w-.22,.412,sign(str,1024,128,83))
  })
 }
 function stanchion(x,z){
  cyl(x,.055,z,.197,.102,antique,18,.58);cyl(x,.118,z,.126,.044,gold);
  cyl(x,.531,z,.039,.815,gold,12);cyl(x,.858,z,.067,.054,antique,12);ball(x,.989,z,.103,pale)
 }
 function velvet(points){
  points.forEach(p=>stanchion(...p));
  for(let j=1;j<points.length;j++){
   let [a,b]=points[j-1],[c,d]=points[j];curve([[a,.89,b],[(a+c)*.5,.57,(b+d)*.5],[c,.89,d]],.041,wine)
  }
 }
 // Reuse one feathered contact map for the furniture, pedestal bases,
 // and stair feet. Draw with depth testing so it never crosses a stairwell.
 const shadowMap=paint(128,128,(b,w,h)=>{
  const t=b.createRadialGradient(64,64,0,64,64,64);
  t.addColorStop(0,'#000c');t.addColorStop(.54,'#0009');t.addColorStop(.81,'#0003');t.addColorStop(1,'#0000');
  b.fillStyle=t;b.fillRect(0,0,w,h);
 });
 const contactMat=surface(0xffffff,new T.MeshBasicMaterial({map:shadowMap,color:0x211416,transparent:true,opacity:.79,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2}));
 function contact(x,y,z,w,d,angle=0){
  occluders.push({x,z,y,w,d,angle});
  within(x,y+.018,z,angle,()=>{plane(0,0,0,w,d,contactMat).rotation.x=-pi/2});
 }
 function bench(x,y,z,angle){
  contact(x,y,z,4.48,1.99,angle);
  site.platform(x,z,angle,3.12,1.05,y,y+.61);
  within(x,y,z,angle,()=>{
   box(0,.282,0,2.97,.147,1.019,wood);box(0,.314,0,3,.042,1.05,gold);
   for(let a of [-1,1])for(let b of [-1,1]){
    cyl(a*1.29,.147,b*.38,.074,.26,antique,12,1.42);ball(a*1.29,.05,b*.38,.082,gold,.054)
   }
   box(0,.441,0,2.94,.21,1.03,wine);
   for(let j=-3;j<=3;j++)for(let l=-1;l<=1;l++){
    ball(j*.405,.507,l*.315,.323,wine,.107,.254,12);
    if(j<3&&l<1)ball((j+.5)*.405,.551,(l+.5)*.315,.035,gold,.024)
   }
   for(let d of [-1,1]){rod([1.41*d,.53,-.45],[1.41*d,.53,.45],.139,wine,18);for(let p of [-1,1])ball(1.41*d,.53,.46*p,.087,gold,.087,.03)}
  });
  let u=angle?.69:1.65,v=angle?1.65:.69;barriers.push([x-u,x+u,z-v,z+v])
 }
 function palm(x,y,z){
  if(z<7)contact(x,y,z,1.98,1.98);
  site.platform(x,z,0,.85,.85,y,y+1.04);
  within(x,y,z,0,()=>{
   let tmp=surface(0x164044);
   box(0,.08,0,.832,.16,.832,onyx);
   for(let [p,r,h,q,m] of [[.19,.35,.07,.8,gold],[.29,.23,.21,.64,antique],[.61,.16,.5,2.82,tmp],[.88,.462,.082,.93,gold],[.966,.405,.113,1.12,tmp],[1.032,.48,.069,1,pale]])cyl(0,p,0,r,h,m,24,q);
   const compact=z<7&&y<21;
   for(let j=0;j<27;j++){
    let t=j*2.4,L=.385+rand()*.57,H=2.35+rand()*1.34-L*.91;
    if(compact){L*=.76;H=.95+(H-.95)*.563}
    within(0,0,0,t,()=>{
     curve([[0,.91,0],[.123,H*.76,0],[L*.66,H,0],[L,H-.16,0]],.014,surface(0x83913a),10);
     let leaf=surface([0x438342,0x287049,0x538337,0x175538][j%4]);
     for(let a of [-1,1])for(let k=0;k<11;k++){
      let u=k/11,p=(.21+.78*u)*L,h=H-(.68-u)*(.68-u)*.94,r=.28*Math.sin(pi*(.15+.84*u));
      let w=.045+.047*Math.sin(u*pi),slope=.36+.43*u,f=r*1.42;
      let verts=[0,0,0, .135-w,-f*slope*.44,a*f*.48, .136,-f*slope*.24,a*f*.5, .135+w,-f*slope*.44,a*f*.48, .33,-f*slope*1.7,a*f];
      let shape=new T.BufferGeometry();shape.setAttribute('position',new T.Float32BufferAttribute(verts,3));shape.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(10),2));
      shape.setIndex(a===1?[0,1,2,0,2,3,1,4,2,2,4,3]:[0,2,1,0,3,2,1,2,4,2,3,4]);shape.computeVertexNormals();put(shape,leaf,p,h,0)
     }
    })
   }
  });barriers.push([x-.48,x+.48,z-.48,z+.48])
 }
 function chandelier(x,y,z,r,drop){
  pools.push({x,z,y,r});
  within(x,y,z,0,()=>{
   let cut=surface(0xffecc0,metal);
   cyl(0,drop/2,0,.029,drop,antique,10);cyl(0,drop-.09,0,.31,.137,gold,24,.71);
   for(let [h,w] of [[1.18,.26],[.83,.17],[.48,.32],[.12,.38],[-.06,.27],[-.28,.19]]){cyl(0,h,0,w*r,.124,gold,24,.7);ball(0,h-.095,0,w*r*.7,cut,w*.76,w*r*.7)}
   for(let [h,w,t,s] of [[0,1,.055,antique],[.066,1,.016,pale],[-.061,1,.017,pale],[.77,.64,.043,gold],[1.43,.258,.042,pale],[-.47,.57,.027,gold]])hoop(0,h,0,r*w,t,s);
   const facets=low?8:16;
   const droplet=geo('crystal',()=>new T.OctahedronGeometry(1));
   for(let i=0;i<facets;i++)within(0,0,0,i*tau/facets,()=>{
    let p=i%2===0;
    if(p)curve([[0,.1,0],[.49*r,.18,0],[.86*r,-.01,0],[r,.022,0]],.035,gold);
    for(let k=0;k<=12;k++){
     let u=k/12,d=r*(.24+.76*u*u),h=1.46-u*1.42;
     put(droplet,k%3?cut:white,d,h,0).scale.set(.041,.07,.041)
    }
    curve([[r,0,0],[.86*r,-.26,0],[.56*r,-.48,0],[.13*r,-.65,0]],.011,gold,10);
    for(let j=1;j<=7;j++)put(droplet,j%3?cut:white,r*(1-j*.102),-.646*Math.sqrt(j/8),0).scale.set(.047,.089,.047);
    for(let [q,h] of (p?[[1,0],[.64,.77]]:[[1,0]])){
     cyl(q*r,h+.091,0,.048,.12,gold,10,2.12);cyl(q*r,h+.263,0,.04,.24,ivory,10);
     ball(q*r,h+.436,0,.059,white,.116,.059,8);
     // Low uses one soft halo per fixture. Overlapping half-pixel halos
     // can round differently in the blended buffer on successive frames.
     if(!low)glow(q*r,h+.44,0,.865);
     cyl(q*r,h-.119,0,.009,.21,gold,6);
     put(geo('cut',()=>new T.OctahedronGeometry(.081)),cut,q*r,h-.262,0).scale.y=2
    }
   });
   ball(0,-.66,0,.152,white,.214,.152);glow(0,.31,0,r*(low?3.88:3.1))
  })
 }
 function skylight(i,x,z,r){
  let y=rooms[i].y+rooms[i].h;
  within(x,y-.294,z,0,()=>{
   function glass(b,w,h){
    let R=w/2;b.translate(R,R);let grad=b.createRadialGradient(0,0,0,0,0,R);
    for(let [u,c] of [[0,'#fffcec'],[.53,'#ffedbd'],[.75,'#bcdbde'],[.77,'#fffadf'],[.95,'#f7c877'],[1,'#fff1cf']])grad.addColorStop(u,c);
    b.fillStyle=grad;b.fillRect(-R,-R,w,h);
    for(let j=0;j<32;j++){b.rotate(pi/16);b.strokeStyle='#613815';b.lineWidth=3;b.beginPath();b.moveTo(0,0);b.lineTo(0,R);b.stroke();
     b.strokeStyle='#ac762b';b.lineWidth=6;b.beginPath();b.ellipse(0,R*.612,R*.065,R*.268,0,0,tau);b.stroke();
     b.fillStyle='#267079';b.beginPath();b.ellipse(0,R*.72,R*.028,R*.097,0,0,tau);b.fill()
    }grain(b,w,h,14)
   }
   let q=put(new T.CircleGeometry(r,96),imageMat(paint(768,768,glass)),0,0,0);q.rotation.x=pi/2;
   for(let [k,t,m] of [[1.12,.12,antique],[1.064,.045,hot],[1,.113,gold],[.93,.052,antique],[.77,.023,gold],[.39,.033,antique],[.23,.055,gold]])hoop(0,-.043,0,r*k,t,m)
  })
 }

 function brig(){
  const [x,z]=flagship,y=.058;
  within(x,y,z,0,()=>{
   for(let [v,h,w,l,s] of [[.126,.24,5.76,2.31,obs],[.251,.072,5.64,2.21,antique],[.641,.73,5.44,2,wood],[1,.072,5.63,2.09,gold],[1.1,.143,5.85,2.32,onyx],[1.173,.034,5.87,2.35,onyx]])box(0,v,0,w,h,l,s);
   for(let q of [0,pi])within(0,0,0,q,()=>{rect(5.18,.536,1.017,.022,.033,antique,0,.638);plane(0,.641,1.039,3.4,.308,sign('T H E   F L A G S H I P',920,96,68))});
   for(let q of [-1,1])cyl(q*1.21,1.456,0,.117,.565,antique);
   const levels=[[1.47,.12,1.4],[1.66,.37,1.81],[1.95,.56,2.13],[2.21,.54,2.34],[2.305,.57,2.39]];
   for(let q of [-1,1])for(let k=0;k<levels.length-1;k++){
    const [h,r,l]=levels[k],[H,R,L]=levels[k+1];
    let path=[],arr=[];
    for(let j=0;j<=20;j++){
     let a=j*pi/20,v=Math.pow(Math.sin(a),.66)*q,u=Math.cos(a),up=.224*u*u;
     let A=[u*l,h+up,v*r],B=[u*L,H+up,v*R];
     if(j>0)arr.push(...path.at(-2),...A,...B,...path.at(-2),...B,...path.at(-1));
     path.push(A,B)
    }
    let shape=new T.BufferGeometry();shape.setAttribute('position',new T.Float32BufferAttribute(arr,3));shape.computeVertexNormals();shape.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(arr.length/3*2),2));
    put(shape,k===2?onyx:walnut,0,0,0);curve(path.filter((_,j)=>j%2),k===3?.038:.024,gold)
   }
   ball(0,2.294,0,2.30,walnut,.051,.536,26);
   for(let p of [-1,1])for(let j=-6;j<=6;j++){
    let X=j*.264,Y=2.082+.206*(X/2.2)**2,Z=p*.561*Math.pow(1-(X/2.19)**2,.33);
    box(X,Y,Z,.143,.142,.061,gold);box(X,Y,Z+.031*p,.112,.103,.022,obs)
   }
   rod([1.46,2.31,0],[2.969,2.965,0],.042,antique);
   const sail=imageMat(paint(256,256,(b,w,h)=>{
    let a=b.createLinearGradient(0,0,30,h);for(let [p,c] of [[0,'#594229'],[.15,'#e6b963'],[.48,'#fff0bf'],[.82,'#c69a5a'],[1,'#805228']])a.addColorStop(p,c);b.fillStyle=a;b.fillRect(0,0,w,h);
    for(let p=0;p<w;p+=32){b.fillStyle='#61391b55';b.fillRect(p,0,1.5,h)}grain(b,w,h,14)
   }));
   for(let [X,H,W] of [[-1.358,4.29,.93],[-.184,5.023,1.48],[1.181,4.679,1.21]]){
    cyl(X,(H+2.24)/2,0,.045,H-2.24,antique,10,.55);
    for(let p of [-1,1])for(let j=-1;j<=1;j++)rod([X+j*.334,2.329,p*.442],[X,H-.54,0],.008,oak,5);
    let a=.56,b=Math.sqrt(1-a*a),count=X<-1?2:3;
    for(let j=0;j<count;j++){
     let h=(H-2.75)/count,w=W*(1-.177*j),Y=2.56+(j+.5)*h;
     rod([X-w*.57*b,Y+h*.5,-w*.57*a],[X+w*.57*b,Y+h*.5,w*.57*a],.022,gold);
     let geom=new T.PlaneGeometry(w,h*.946,12,10),p=geom.attributes.position;
     for(let k=0;k<p.count;k++){
      let v=p.getY(k)/h,u=p.getX(k)/w;
      p.setXYZ(k,p.getX(k)*(1-v*.18),p.getY(k)-.066*u*u,.08+.25*w*(.25-v*v)*3.6-.04*u*u)
     }
     put(geom,sail,X,Y,0).rotation.y=-.595
    }
    cyl(X,H-.12,0,.122,.106,gold,12,1.32);ball(X,H,0,.068,pale);
    box(X-.267,H-.086,0,.526,.268,.035,onyx);plane(X-.267,H-.086,.02,.242,.242,crest)
   }
   for(let [a,b] of [[[-2.27,2.56,0],[-1.36,4.23,0]],[[-1.36,4.23,0],[-.18,4.95,0]],[[-.18,4.95,0],[1.18,4.61,0]],[[1.18,4.61,0],[2.96,2.95,0]]])rod(a,b,.012,oak);
  });
  barriers.push([x-3,x+3,z-1.28,z+1.28])
 }
 // Matched fluted plinths flank the compass rose.
 function court(x,y,z,kraken=false){
  const cast=new T.ShaderMaterial({vertexShader,vertexColors:true,side:T.DoubleSide,uniforms:{clipY:clip},fragmentShader:`
   varying vec3 camLocal;varying vec3 P,N,shade;uniform float clipY;
   void main(){
    if(P.y<clipY)discard;
    vec3 eye=normalize(camLocal-P);
    vec3 n=normalize(N);if(dot(n,eye)<0.)n=-n;
    vec3 l=normalize(vec3(.9,1.4,.13)),r=reflect(-eye,n);
    float f=1.-max(0.,dot(n,eye)),high=max(0.,dot(r,l)),back=max(0.,dot(r,normalize(vec3(-.73,.55,-.79))));
    float flake=sin(dot(P,vec3(28.,37.,61.))+sin(43.*P.y)*.7)*sin(P.x*27.+P.y*68.-P.z*51.);
    float sheen=.31+.61*max(0.,dot(l,n))+.22*max(0.,n.y)+.15*f+.013*flake;
    float verdigris=step(shade.r*1.5,shade.g)*step(.20,shade.g);
    float edge=pow(1.-abs(dot(n,normalize(vec3(.36,.86,.73)))),3.);
    vec3 color=mix(shade,vec3(.69,.37,.12),verdigris*(.075+.43*edge+.025*flake))*sheen;
    color+=vec3(1.,.77,.42)*(.47*pow(high,24.)+.55*pow(high,78.)+.1*pow(high,4.));
    color+=vec3(.5,.88,.97)*(.41*pow(back,12.)+.58*pow(back,62.));
    color+=vec3(.85,.71,.4)*(.36*pow(f,4.)+.07*pow(f,2.));
    color+=shade*.22*smoothstep(.82,1.,abs(r.y));
    gl_FragColor=vec4(pow(max(color,vec3(0.)),vec3(2.2))*.81,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`});
  const gilt=surface(0xffbf54,cast),rim=surface(0xffdb87,cast),bronze=surface(0xc57834,cast),deep=surface(0x0b2132,cast),base=surface(0x102833,cast),black=surface(0x080d17,cast);
  contact(x,y+.082,z,kraken?5.03:9.43,kraken?5.03:4.58,kraken?.37:2.34);
  if(kraken){
   // The Fouled Anchor. Cast in one mesh with the chased octagon,
   // eight tapered arms and raised brass suckers along their inner curves.
   const patina=surface(0x269d90,cast),teal=surface(0x147267,cast),sea=surface(0x65d9b6,cast);
   site.platform(x,z,.37,3.45,3.45,y,y+.79);
   site.solid(x,z,.37,2.22,1.85,y+.78,y+3.85);
   within(x,y+.08,z,.37,()=>{
    for(const [u,r,d,m,t] of [[.063,1.92,.134,black,1],[.147,1.88,.063,gilt,1],[.214,1.84,.073,base,.91],[.394,1.65,.351,deep,1],[.594,1.71,.062,bronze,1.062],[.653,1.822,.08,black,1],[.704,1.819,.036,deep,1]])cyl(0,u,0,r,d,m,48,t);
    for(let j=0;j<48;j++)within(0,0,0,j*tau/48,()=>{
     box(0,.392,1.653,.068,j%4?.132:.244,.038,j%4?bronze:gilt).rotation.z=pi/4
    });
    hoop(0,.708,0,1.82,.021,gilt);
    for(const r of [1.27,1.57,1.721])hoop(0,.726,0,r,.02,bronze);
    // The inlaid nameplate follows the arc of the pedestal.
    within(0,.39,1.675,0,()=>{
     box(0,0,0,1.41,.353,.074,deep);
     rect(1.383,.326,.043,.027,.018,bronze);
     plane(0,0,.054,1.267,.237,sign('THE KRAKEN',604,120,82,'#ffda88','#0d1b24'))
    });
    // Hammered stock, shank, curved flukes and rope eye.
    within(0,0,-.27,0,anchor=>{
     anchor.rotation.z=-.28;
     cyl(0,2.51,0,.174,3.511,gilt,10,.76);
     ring(0,4.585,0,.331,.098,gilt,tau,40);
     rod([-1.116,3.91,0],[1.116,3.91,0],.122,bronze,12);
     for(const side of [-1,1]){
      for(const a of [1.08,.84,.169])rod([side*a,3.91,0],[side*(a-.074),3.91,0],.154,rim,12);
      ball(side*1.123,3.91,0,.147,gilt);
      curve([[0,.84,0],[side*.7,1.046,0],[side*1.199,1.542,0],[side*1.42,2.025,0]],.154,gilt);
      const fluke=new T.Shape();fluke.moveTo(0,.461);fluke.lineTo(-.363,-.32);fluke.lineTo(0,-.226);fluke.lineTo(.319,-.32);fluke.closePath();
      put(new T.ExtrudeGeometry(fluke,{depth:.085,bevelThickness:.032,bevelSize:.039,bevelSegments:2}),rim,side*1.4,2.044,-.043).rotation.z=side*-.31;
     }
     for(let k=0;k<6;k++)hoop(0,3.324+k*.063,0,.155,.038,k%2?gilt:bronze).rotation.z=.117;
    });
    // Mantle, siphon and swept brows. An asymmetrical silhouette stays
    // readable from the grand staircase as well as from the far aisle.
    ball(-.382,2.693,-.017,.883,patina,1.08,.764,28).rotation.z=.361;
    ball(-.142,2.014,.193,.816,teal,.74,.835,24);
    for(let q of [-1,1]){
     ball(-.14+q*.48,2.272,.831,.345,teal,.298,.23,18);
     ball(-.14+q*.48,2.242,1.01,.211,gilt,.175,.121,18);
     ball(-.14+q*.476,2.242,1.113,.107,black,.046,.031,14);
     curve([[-.14+q*.134,2.28,1.003],[-.14+q*.461,2.491,1.019],[-.14+q*.712,2.512,.82],[-.14+q*.763,2.447,.455]],.092,patina,13);
     for(let j=0;j<6;j++)ball(-.14+q*(.194+.064*j),2.535+.067*j,.779-.029*j,.043-j*.004,sea,.052,.039,7);
    }
    const paths=[
     [[-.61,1.96,.57],[-1.18,1.73,.661],[-1.92,2.02,.36],[-2.21,2.98,.13],[-1.98,3.571,.05],[-1.584,3.4,.044],[-1.691,3.132,.026],[-1.89,3.244,.01]],
     [[.27,1.931,.626],[.939,1.8,.71],[1.336,2.09,.518],[1.19,2.743,.24],[.742,3.029,.014],[.511,3.32,-.15],[.759,3.637,-.176],[1.066,3.571,-.23]],
     [[-.282,1.81,.725],[-.679,1.343,1.197],[-1.01,1.014,1.213],[-1.477,1.223,1.086],[-1.41,1.47,1.099],[-1.244,1.36,1.148]],
     [[.062,1.68,.739],[.212,1.366,1.165],[.8,.968,1.26],[1.48,.936,.874],[1.94,1.29,.376],[1.91,1.74,.172],[1.643,1.68,.271],[1.636,1.491,.394]],
     [[-.343,1.64,.389],[-.603,1.18,.769],[-.29,.939,1.412],[.231,.792,1.661],[.513,.901,1.478],[.35,1.061,1.472]],
     [[-.655,1.847,-.02],[-1.103,1.131,-.103],[-1.64,1.064,-.389],[-1.943,1.38,-.678],[-1.823,1.675,-.673],[-1.592,1.545,-.702]],
     [[-.214,1.791,-.287],[.257,1.406,-.99],[.93,1.336,-1.023],[1.397,1.641,-.865],[1.763,2.34,-.589],[1.511,2.619,-.45],[1.331,2.416,-.544]],
     [[-.36,1.77,-.174],[-.873,1.344,-.724],[-.55,.986,-1.24],[.093,.863,-1.506],[.473,1.07,-1.295],[.282,1.29,-1.271]]
    ];
    paths.forEach((pts,j)=>{
     const path=new T.CatmullRomCurve3(pts.map(p=>V(...p)));
     const n=low?24:46,k=low?7:11;
     const tube=new T.TubeGeometry(path,n,1,k,false),pos=tube.attributes.position;
     const radius=t=>.018+.241*(1-t)**.816;
     for(let i=0;i<=n;i++){
      const t=i/n,v=path.getPointAt(t),r=radius(t);
      for(let q=0;q<=k;q++){
       const a=i*(k+1)+q,u=V().fromBufferAttribute(pos,a).multiplyScalar(r).add(v.clone().multiplyScalar(1-r));
       pos.setXYZ(a,u.x,u.y,u.z);
      }
      if(i>n*.15&&i<n*.92&&i%(low?2:3)===0){
       const tangent=path.getTangentAt(t),face=V(0,-.26,j<5?1:-1);
       face.addScaledVector(tangent,-face.dot(tangent)).normalize();
       const p=v.clone().addScaledVector(face,r*.953);
       const cup=ring(p.x,p.y,p.z,r*.251,r*.098,bronze,tau,8);
       cup.quaternion.setFromUnitVectors(V(0,0,1),face);
      }
     }
     put(tube,j%2?patina:teal,0,0,0);
    });
   });
   return;
  }
  within(x,y+.08,z,2.34,()=>{
   for(const side of [-1,1])within(side*1.774,0,0,-side*.136,()=>{
    const lift=side>0?.237:0;
    for(const [l,r,h,m,k] of [[-.036,1.417,.08,black,1],[.047,1.391,.094,base,1],[.109,1.383,.033,gilt,1],[.182,1.35,.128,deep,.935],[.249,1.262,.041,bronze,.96],[.497+lift*.5,1.176,.474+lift,base,1],[.741+lift,1.193,.057,gilt,1.049],[.832+lift,1.242,.132,black,1.09],[.921+lift,1.356,.043,rim,1],[.975+lift,1.352,.083,base,.975]])cyl(0,l,0,r,h,m,80,k);
    for(let j=0;j<60;j++)within(0,0,0,j*tau/60,()=>{
     if(Math.abs(Math.sin(j*tau/60))>.57)box(0,.502+lift/2,1.171,.034,.427+lift,.043,j%3?bronze:gilt)
    });
    const tag=sign(side<0?'DAVID':'THE THINKER',768,148,90,'#ffdb84','#0b1720');
    for(let a of [0,pi])within(0,0,0,a,()=>{
     box(0,.498+lift/2,1.145,1.57,.384,.152,bronze);box(0,.498+lift/2,1.233,1.537,.358,.034,gilt);box(0,.498+lift/2,1.25,1.486,.307,.007,black);
     plane(0,.498+lift/2,1.255,1.343,.307,tag);
     for(let q of [-1,1])ball(q*.71,.498+lift/2,1.261,.021,rim)
    });
    cyl(0,1.019+lift,0,1.244,.012,bronze,80);cyl(0,1.026+lift,0,1.214,.014,deep,80);
   });
   let posts=Array.from({length:12},(_,i)=>[3.71*Math.sin((i+.5)*pi/6),2.25*Math.cos((i+.5)*pi/6)]);
   for(let j of [1,2,3,4,7,8,9,10]){let [a,b]=posts[j];
    cyl(a,-.026,b,.158,.062,deep,24);
    cyl(a,.039,b,.15,.078,bronze,24,.85);cyl(a,.114,b,.112,.084,gilt,24,.56);
    cyl(a,.453,b,.033,.615,gilt,16,.77);cyl(a,.765,b,.055,.064,bronze);
    ball(a,.86,b,.078,rim,.096,.078,20)
   }
   for(let i=0;i<posts.length;i++){
    if(i===5||i===11||i===0||i===4||i===6||i===10)continue;
    let [a,b]=posts[i],[c,d]=posts[(i+1)%posts.length];
    curve([[a,.815,b],[(a+c)*.511,.511,(b+d)*.511],[c,.815,d]],.033,wine)
   }
  })
 }
 function armillary(){
  const [x,z]=armillaryBase;
  within(x,.058,z,0,()=>{
   for(let [h,r,t,m,f] of [[.078,1.3,.156,onyx,1],[.202,1.23,.09,gold,.82],[.309,.806,.128,marbleMat,.84],[.657,.68,.58,marbleMat,.91],[.994,.73,.15,antique,1.27],[1.142,.97,.147,onyx,1],[1.29,.311,.28,gold,.56]])cyl(0,h,0,r,t,m,40,f);
   let h=2.67;ball(0,h,0,.438,gold,.438,.438,32);hoop(0,h,0,1.34,.062,gold);
   for(let j=0;j<5;j++)ring(0,h,0,1.33-j*.104,j===1?.061:.033,j%2?pale:antique,tau,80).rotation.set(.25*j,.77*j,j*.42);
   for(let j=0;j<72;j++)within(0,h,0,tau*j/72,()=>{box(1.342,.066,0,j%6?.079:.191,.026,.023,pale);if(j%6===0)ball(1.34,.105,0,.05,white)});
   rod([-.53,1.22,0],[.53,4.12,0],.029,gold);ball(.53,4.12,0,.096,pale);
  });barriers.push([x-1.35,x+1.35,z-1.38,z+1.38])
 }
 function sconces(x,y,z,angle=0){
  within(x,y,z,angle,()=>{
   box(0,0,0,.177,.72,.108,antique);rod([0,-.29,.04],[0,-.25,.4],.036,gold);
   cyl(0,-.18,.4,.077,.18,gold,12,2.6);cyl(0,.132,.4,.151,.489,white,12,1.15);
   for(let i=0;i<4;i++)within(0,0,.4,i*pi/2,()=>{rod([.152,-.111,0],[.179,.364,0],.015,gold)});
   cyl(0,.392,.4,.22,.111,antique,12,.36);ball(0,.491,.4,.052,gold);glow(0,.13,.46,1.66)
  })
 }
 // One great hall. All paintings, lighting rails and wainscoting face
 // inward from the perimeter. There are no threshold or room colliders.
 function greatHall(){
  const y=.058;
  for(let q of [-1,1]){
   shell(0,q*5.113,6.8,pi,5.58,[],[-2.21,2.21],1);
   for(let j=0;j<2;j++)arch(q*5.113,4.73,6.74-j*.04,1.56+j*.097,j?gold:antique,.04);
   plane(q*5.113,3.577,6.69,1.56,1.56,crest).rotation.y=pi;
   sconces(q*3.05,2.76,6.381,pi)
  }
  shell(0,7.87,-.12,-pi/2,13.84,[[-4.42,224,2.36,3],[0,74,2.58,3.11],[4.42,321,2.36,3]],[-6.46,-2.26,2.26,6.46]);
  doorway(0,0,6.8,pi,4.65,8.38,2.36,.54);plaque(0,5.55,6.581,pi,'H I L L   S T R E E T',3.34);
  // The five gilded portrait runs follow the actual western and rear returns.
  function hang(i,a,b,ids){
   const [x,z]=a,[u,v]=b,w=Math.hypot(u-x,v-z),s=w/ids.length;
   const works=ids.map((id,j)=>[(j+.5)*s-w*.5,id,Math.min(2.89,s-1.53),3.23]).filter(work=>work[1]);
   shell(i,(x+u)/2,(z+v)/2,Math.atan2(z-v,u-x),w,works,ids.map((_,j)=>s*j-w/2+.12),1);
  }
  hang(1,[-7.86,6.8],[-31.34,6.8],[310,307,100,250]);
  // The last bay faces the return stair. Keep its handrail and landing
  // clear and move No. 172 to the full-height bay opposite the stair.
  hang(1,[-31.34,6.8],[-31.34,-15.59],[106,333,33,null]);
  within(-31.336,0,-12.26,pi/2,()=>{
   relief(0,2.36,.036,4.37,1.89);
   plaque(0,6.753,.104,0,'F L E E T   S A L O N',3.82);
   for(let q of [-1,1])sconces(q*1.78,5.785,.215)
  });
  hang(2,[-31.34,-15.59],[-21.04,-25.93],[12,253,1]);
  hang(2,[-21.04,-25.93],[-17.26,-33.31],[325,11]);
  hang(0,[-17.26,-33.31],[-17.14,-50.55],[13,15,16]);
  shell(3,7.47,-10.33,-pi/2,6.72,[[.025,10,3.19,3.49]],[-2.76,2.76],1);
  for(let j=0;j<8;j++){
   const z=-16.997-j*6.63;
   shell(3,j<3?7.47:7.11,z,-pi/2,6.63,[[0,[172,325,224,74,250,1,333,15][j],3.27,3.51]],[-2.91,2.91],1);
  }
  // Close the wall returns where the street survey steps in. They extend
  // behind the cornice without pushing the visible pilasters sideways.
  for(const [x,z] of [[7.7,-7],[7.31,-33.56],[7.29,-66.72],[-17.39,-50.61],[-31.49,-15.64]]){
   box(x,4.19,z,.56,8.38,.556,wood)
  }
  brig();armillary();
  contact(flagship[0],y,flagship[1],8.322,4.311);
  contact(armillaryBase[0],y,armillaryBase[1],4.28,4.28);
  contact(0,y,-13.41,6.36,9.35);
  contact(0,y,-19.35,5.92,11.74);
  contact(-25.67,y,-10.95,9.86,4.43);
  bench(5.86,y,1,pi/2);
  bench(-15.17,y,4.66,0);
  for(let q of [-1,1]){
   if(q>0)palm(6.53,y,-7.089);
   bench(4.32*q,y,-21.72,pi/2);
   bench(4.32*q,y,-26.79,pi/2);
  }
  for(const [x,z] of [[-29.74,5.29],[-20.45,-24.69],[-15.93,-33.41],[5.85,-33.49],[-15.48,-49.67],[5.91,-59.81]])palm(x,y,z);
  for(const x of [-13.79,4.54])for(const z of [-38.96,-46.95])bench(x,y,z,pi/2);
  // A single portrait collection on the angled back wall, visible down both aisles.
  const rearA=[-17.14,-50.55],rearB=[7.11,-66.72];
  const yaw=Math.atan2(rearA[1]-rearB[1],rearB[0]-rearA[0]);
  within(-5.015,0,-58.635,yaw,()=>{
   shell(2,0,0,0,14.45,[],[-6.78,6.78],1);
   plaque(0,7.141,.793,0,'T H E   T W E N T Y   C A P T A I N S',7.94);
   for(let q of [-1,1]){
    shell(2,10.94*q,0,0,7.43,[[0,q<0?307:106,3.1,3.48]],[-3.25,3.25],1);
    sconces(6.79*q,3.48,.39)
   }
   within(0,0,.12,0,()=>{
   box(0,7.141,.342,7.85,.48,.572,oak);
   const w=12.22,h=5.33;
   box(0,3.924,0,w,h,.14,oak);
   box(0,3.924,.09,w-.22,h-.2,.079,ink);
   rect(w,h,.119,.071,.102,gold,0,3.924);
   rect(w-.187,h-.171,.133,.031,.052,pale,0,3.924);
   const register=portraitRegister(ids,art);
   for(let col=-2;col<=2;col++){
    const x=col*2.36;
    box(x,3.924,.147,2.29,4.96,.036,onyx);
    if(col<2)box(x+1.18,3.924,.163,.023,4.96,.042,antique);
    for(let j=0;j<4;j++){
     const a=register[j*5+col+2],X=x-.521,Y=3.924+(1.5-j)*1.23;
     rect(1.12,1.12,.199,.055,.062,antique,X,Y);
     rect(1.026,1.026,.241,.024,.028,pale,X,Y);
     portrait(a.id,X,Y,.226,1.006);
     portrait(a.id,x+.583,Y-.044,.202,1.018,true);
     for(let q of [-1,1])box(x+.583,Y+q*.24,.199,.816,.017,.028,antique);
     box(x+.583,Y+.241,.223,.09,.09,.026,pale).rotation.z=pi/4;
     g.updateWorldMatrix(true,false);
     a.groupPoint=V(X,Y,.226).applyMatrix4(g.matrixWorld)
    }
    for(let q of [-1,1])rod([x+q*.568,6.61,.05],[x+q*.568,6.789,.52],.021,antique);
    box(x,6.798,.518,1.91,.102,.166,antique);
    box(x,6.734,.522,1.84,.034,.138,white);
    glow(x,6.706,.54,1.35)
   }
  });
  });
  for(const [x,z,r] of [[0,0,4.18],[...flagship,3.53],[...armillaryBase,3.34],[-5.064,-41.72,4.16]])skylight(0,x,z,r);
  for(const [x,z,r] of [[0,0,1.36],[...flagship,1.11],[-12,-.5,1],[...armillaryBase,1.06],[-12,-27,1],[-5.064,-41.72,1.41],[-10,-50.76,.94],[1.4,-53.4,1.04],[1,-34.56,.92]]){
   chandelier(x,x===flagship[0]?6.446:5.94,z,r,2.41);
  }
  for(const x of [-4.83,4.83])for(const z of [-16.52,-25.62])chandelier(x,5.94,z,.895,2.87);
 }
 // Carved exterior shutters keep the portraits private from Hill Street.
 function relief(x,y,z,w,h){
  plane(x,y,z,w,h,wood);
  box(x,y,z+.012,w-.24,h-.287,.043,surface(0x44766c));
  rect(w-.14,h-.17,z+.026,.053,.041,antique,x,y);
  const r=Math.min(w,h)*.267;
  ring(x,y,z+.061,r,.037,gold,tau,36);
  ring(x,y,z+.06,r*.826,.018,antique,tau,36);
  for(let j=0;j<8;j++)within(x,y,z+.076,0,o=>{
   o.rotation.z=j*pi/4;
   const l=r*(j%2?.57:1.19);
   rod([0,0,0],[0,l,0],.026,j%2?antique:pale,5)
  });
  ball(x,y,z+.088,r*.188,gold);
  if(h>3)for(let k of [-1,1])box(x,y+h*.346*k,z+.081,w*.58,.047,.047,antique);
 }
 function facade(){

  box(0,-.014,7.326,4.75,.144,1.078,marbleMat);box(0,.021,7.906,4.78,.06,.082,gold);
  for(let q of [-1,1]){
   box(q*5.315,4.637,7.24,6.056,9.335,.35,marbleMat);
   for(let j=0;j<14;j++)box(q*5.32,j*.62+.28,7.447,6,.594,.071,marbleMat);
   for(let x of [2.78,7.794])within(x*q,-.03,7.51,0,()=>pilaster(0,8.7,1));
   let X=q*5.29;
   box(X,2.421,7.54,3.205,4.384,.143,onyx);
   put(new T.CircleGeometry(1.59,48,0,pi),onyx,X,4.605,7.613);
   arch(X,4.61,7.68,1.676,antique,.101);arch(X,4.61,7.71,1.552,gold,.033);
   arch(X,4.61,7.703,1.283,antique,.027);
   // Fluted glazing and a brass sunburst in the two former poster recesses.
   relief(X,2.426,7.722,2.885,4.29);
   ring(X,4.608,7.764,.74,.049,gold,pi,32);
   box(X,4.67,7.761,2.78,.081,.055,antique);
   palm(6.917*q,q<0?.047:.011,8.549);sconces(q*2.766,2.813,7.952);
   box(q*3.1,.07,7.542,1.25,.14,.339,walnut)
  }
  doorway(0,0,7.46,0,4.65,9.31,2.36,.16);
  box(0,7.39,7.87,16.71,1.57,.997,onyx);
  for(let [h,w,t,m] of [[6.41,16.95,.18,antique],[6.52,16.92,.07,gold],[6.63,16.83,.13,wood],[8.14,16.92,.112,gold],[8.28,16.92,.161,antique],[8.52,16.92,.26,marbleMat],[8.7,16.92,.115,gold],[8.97,16.92,.419,marbleMat]])box(0,h,7.82,w,t,1.18,m);
  rect(16.27,1.075,8.397,.031,.045,antique,0,7.393);
  plane(0,7.698,8.428,6.08,.418,sign('P U M P F U N    P I R A T E S',1470,122,91));
  plane(0,7.213,8.428,10.61,.68,sign('THE  CAPTAINS’  GALLERY',1760,133,115));
  for(let q of [-1,1]){box(q*6.687,7.4,8.423,1.718,.028,.026,antique);box(q*6.688,7.401,8.456,.194,.194,.028,gold).rotation.z=pi/4}
  for(let j=-20;j<=20;j++)box(j*.403,8.924,8.426,.184,.24,.166,antique);
  // The same fluted piers, stone courses and radial fanlights run the length of Hill Street.
  const edgeX=-7.794, endX=-31.361,bay=(edgeX-endX)/5;
  box(-20.04,4.594,7.204,23.425,9.31,.347,marbleMat);
  for(let j=0;j<5;j++){
   const X=edgeX-(j+.5)*bay,base=[1.25,2.019,2.628,2.985,3.168][j],spring=4.61,H=spring-base;
   for(let k=0;k<14;k++)box(X,k*.62+.28,7.448,bay-.012,.594,.07,marbleMat);
   box(X,(spring+base)*.5,7.54,3.205,H+.056,.143,onyx);
   put(new T.CircleGeometry(1.59,48,0,pi),onyx,X,spring,7.613);
   within(X,base,0,0,()=>{
    arch(0,H,7.68,1.676,antique,.101);arch(0,H,7.71,1.552,gold,.033);
    arch(0,H,7.703,1.283,antique,.027);
    relief(0,H*.5,7.722,2.885,H);
    ring(0,H,7.764,.74,.049,gold,pi,32);
    box(0,H+.072,7.76,2.78,.081,.055,antique);
    box(0,-.138,7.713,3.63,.206,.586,marbleMat);
    box(0,-.017,7.714,3.586,.063,.521,antique)
   });
   const A=edgeX-(j+1)*bay,ground=[.838,1.605,2.19,2.568,2.744][j];
   within(A,ground,7.51,0,()=>pilaster(0,6.505-ground,1));
   box(A,ground/2,7.621,.657,ground,.444,marbleMat);
   if(j<5)sconces(A,4.27,7.943)
  }
  const left=-31.89,right=-8.475,W=right-left,C=(left+right)/2;
  box(C,7.39,7.87,W+.246,1.57,.995,onyx);
  for(const [h,t,m] of [[6.41,.18,antique],[6.52,.07,gold],[6.63,.13,wood],[8.14,.112,gold],[8.28,.161,antique],[8.52,.26,marbleMat],[8.7,.115,gold],[8.97,.419,marbleMat]])box(C,h,7.82,W,t,1.18,m);
  for(let j=0;j<5;j++){
   const X=C+(j-2)*(W-.336)/5;
   rect((W-.49)/5-.124,1.075,8.397,.031,.045,antique,X,7.393);
   for(let q of [-1,1])box(X+q*.999,7.4,8.424,1.44,.028,.026,antique);
   box(X,7.401,8.45,.212,.212,.028,gold).rotation.z=pi/4
  }
  for(let j=0;j<58;j++)box(C+(j-28.5)*.403,8.924,8.426,.184,.24,.166,antique);
 }
 // Exterior for the full island camera. Roofs and plinths follow the four existing lots.
 function finishLot(){
  // Static lighting atlas. Each storey gets a separate quadrant so an
  // upstairs chandelier never lights the room below it. R is diffuse light,
  // G is contact occlusion and B is the soft image of the chandelier.
  const roomLight={value:null};
  function bakeLight(){
   const k=low?5:10;
   roomLight.value=paint(96*k,160*k,b=>{
    b.scale(k,k);
    for(let i=0;i<4;i++){
     b.save();b.translate(35+48*(i%2),70+80*Math.floor(i/2));
     b.beginPath();b.rect(-35,-70,48,80);b.clip();b.fillStyle='#00ff00';b.fill();
     b.globalCompositeOperation='lighter';
     const level=y=>y<9?0:y<15.44?1:y<21.46?2:3;
     for(const {x,y,z,r} of pools)if(level(y)===i){
      const spread=(i?6.9:9.05)*(.78+.26*r);
      vignette(b,x,z,spread,spread,'#ed0000');
      vignette(b,x,z,2.28*r,2.28*r,'#0000e0');
      vignette(b,x,z,1.19*r,1.19*r,'#0000ce')
     }
     if(i===0){
      vignette(b,0,-10.3,4.31,6.74,'#c00000');
      vignette(b,-29.4,-12.2,6.92,5.48,'#c00000');
      vignette(b,0,5.5,4.9,5.15,'#a90000')
     }
     if(i===1)vignette(b,-23.86,-21.13,8.89,7.12,'#ed0000');
     b.globalCompositeOperation='source-over';
     for(const {x,y,z,w,d,angle} of occluders)if(level(y)===i){
      b.save();b.translate(x,z);b.rotate(-angle);
      vignette(b,0,0,w*.76,d*.76,'#0000007a');
      vignette(b,0,0,w*.49,d*.49,'#00000060');
      b.restore()
     }
     b.restore()
    }
   });
   roomLight.value.wrapS=roomLight.value.wrapT=T.ClampToEdgeWrapping;
   roomLight.value.anisotropy=1
  }
  // Lamp pools in building metres. Keep the exterior under the game's sky
  // light, and shade sheltered stone using the nearest chandelier instead.
  function galleryFinish(m,floor=false){
   m.onBeforeRender=skyLight;
   m.onBeforeCompile=shader=>{
    shader.uniforms.daylight=daylight;
    shader.uniforms.roomLight=roomLight;
    shader.vertexShader='varying vec3 galleryP,galleryN,galleryEye;\n'+shader.vertexShader.replace('#include <color_vertex>',`#include <color_vertex>
      galleryP=position; galleryN=normal;
      galleryEye=(cameraPosition-modelMatrix[3].xyz)*mat3(modelMatrix)-position;
      vColor.rgb=pow(vColor.rgb,vec3(2.2));`);
    shader.fragmentShader='uniform float daylight; uniform sampler2D roomLight; varying vec3 galleryP,galleryN,galleryEye;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 P=galleryP;
      bool rear=P.z< -20.42;
      float base=P.y<9.35 ? 0. : (rear && P.y>=15.43?15.64:9.54);
      bool indoors=P.z<(base<1.?7.1:4.59) && P.x<7.77 && P.x> -31.57 && P.y<(rear?21.61:14.99);
      if(indoors){
       vec3 N=normalize(galleryN);
       vec2 offset=base<1.?vec2(0.):base<15.?vec2(48.,0.):vec2(0.,80.);
       vec2 uv=(P.xz+vec2(35.,70.)+offset)/vec2(96.,160.);
       vec3 light=texture2D(roomLight,vec2(uv.x,1.-uv.y)).rgb;
       float pool=light.r*light.r;
       float h=P.y-base;
       float wash=.33+.67*smoothstep(.0,.9,h);
       float shade=light.g;
       vec3 V=normalize(galleryEye);
       vec3 warm=vec3(1.17,.94,.69),cool=vec3(.63,.81,1.13);
       float facing=max(0.,dot(N,normalize(vec3(-.38,.83,.36))));
       float bounce=.228+.061*N.y+.117*facing;
       vec3 ambient=mix(cool,warm,.32+.5*light.r);
       vec3 localLight=diffuseColor.rgb*(bounce*ambient+warm*pool*(.41+.39*facing));
       ${floor?`
       vec2 ray=P.xz-V.xz*((base<1.?5.75:3.61)/max(.07,V.y));
       vec2 st=(clamp(ray,vec2(-34.,-69.),vec2(12.,9.))+vec2(35.,70.)+offset)/vec2(96.,160.);
       float image=texture2D(roomLight,vec2(st.x,1.-st.y),.94).b;
       float gloss=.015+.16*pow(1.-clamp(V.y,0.,1.),2.);
       float reflection=image*gloss*(1.-smoothstep(18.,40.,length(ray-P.xz)));
       localLight+=warm*(.028*light.b+reflection);
       localLight*=mix(.17,.86,shade);
       `:`
       float cut=.5+.5*dot(N,normalize(vec3(.44,.68,.61)));
       float cove=pow(max(0.,-N.y),2.);
       localLight*=.79+.56*cut;
       localLight+=vec3(.012,.007,.004)*(.46+light.r)+warm*cove*(.026*light.r+.128*light.b);
       localLight+=cove*diffuseColor.rgb*vec3(.29,.45,.49);
       localLight+=.046*vec3(1.,.72,.38)*pow(1.-abs(dot(N,V)),4.);
       localLight*=mix(.54,1.,shade)*(.76+.24*wash);
       `}
       outgoingLight=localLight+min(outgoingLight,vec3(.8))*.032;
      }else{
       float dx=mod(P.x+31.35+3.3,6.6)-3.3;
       vec3 delta=vec3(dx,P.y-11.78,P.z-8.21);
       float spill=exp(-.255*dot(delta,delta));
       vec3 amber=vec3(1.,.71,.42);
       outgoingLight+=diffuseColor.rgb*(vec3(.064,.062,.079)+amber*(.042+.47*spill))*(1.-.84*daylight);
      }
      #include <opaque_fragment>`);
   };
   m.customProgramCacheKey=()=>floor?'gallery-floor':'gallery-joinery';
   return m
  }
  const enamel=galleryFinish(new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.65,metalness:.07}));
  const stone=surface(0xbba57c,enamel),ashlar=surface(0x8c7963,enamel),trim=surface(0xe1c796,enamel),soot=surface(0x332021,enamel),green=surface(0x244748,enamel),brass=surface(0xc19855,enamel),black=surface(0x0c161a,enamel),copper=surface(0x19585a,enamel);
  function metalPaint(glass=false){
   let map=paint(512,512,(b,w,h)=>{
    b.fillStyle=glass?'#5a8f94':'#256563';b.fillRect(0,0,w,h);
    for(let j=0;j<8;j++){
     let x=64*j;
     let a=b.createLinearGradient(x,0,x+64,0);
     for(let [p,k] of [[0,'#05141d89'],[.067,'#08242780'],[.105,'#aec5a56a'],[.156,'#142d371c'],[.85,'#030e193b'],[.919,'#183a3c44'],[.95,'#b9c68d80'],[1,'#08060b99']])a.addColorStop(p,k);
     b.fillStyle=a;b.fillRect(x,0,64,h);
     for(let l=0;l<4;l++){
      b.fillStyle=rand()<.5?'#efa3590b':'#17233819';b.fillRect(x,l*128,64,128);
      b.fillStyle='#090b167a';b.fillRect(x,l*128,64,2);
      b.fillStyle='#aebd9775';b.fillRect(x,l*128+2,64,1.4)
     }
     for(let i=0;i<75;i++){b.fillStyle=rand()>.5?'#ffffff0d':'#1e1d180e';b.fillRect(x+rand()*64,rand()*512,rand()*3,rand()*105)}
    }
    grain(b,w,h,17)
   });map.colorSpace=T.SRGBColorSpace;
   return surface(0xffffff,new T.MeshStandardMaterial({map,side:T.DoubleSide,vertexColors:true,metalness:.17,roughness:.52}))
  }
  const roof=metalPaint(),glass=metalPaint(true);
  const masonry=paint(512,512,(b,w,h)=>{
   b.fillStyle='#7d6a54';b.fillRect(0,0,w,h);
   for(let j=0;j<12;j++)for(let i=-1;i<6;i++){
    let x=(i+j%2*.5)*w/6,z=h/12*j;let a=rand()*23-17;
    b.fillStyle='#ebdcb9';b.fillRect(x+1,z+1,84,41.4);b.fillStyle='rgb('+(208+a)+','+(181+a)+','+(141+a)+')';b.fillRect(x+1.9,z+2.4,82.7,40);
   }
   for(let j=0;j<16000;j++){b.fillStyle=rand()>.5?'#1f0a0014':'#fffdde18';b.fillRect(w*rand(),h*rand(),rand()*8,rand()*4)}
   grain(b,w,h,34)
  });masonry.colorSpace=T.SRGBColorSpace;
  const block=surface(0xffffff,new T.MeshStandardMaterial({map:masonry,vertexColors:true,roughness:.93,side:T.DoubleSide}));

  // Back and side elevations with individual fanlights and rusticated piers.
  function arcade(x,z,yaw,width,count,top,grade=false){
   within(x,0,z,yaw,()=>{
    const bottom=-1.35,step=width/count;
    box(0,(top+bottom)*.5,-.009,width,top-bottom,.175,ashlar);
    for(let j=0;j<count;j++){
     let X=(j+.5)*step-width/2;
     plane(X,(top+bottom)*.5,.081,step+.002,top-bottom,block);
     if(!count)continue;
     let radius=Math.min(1.33,.339*step),spring=top-2.925,base=grade?Math.max(2.372,5.98-(count-1-j)*.737):top-6.331;
     {
      const h=spring-base;
      box(X,spring-h/2,.106,radius*2.17,h+.139,.096,soot);
      plane(X,spring-h/2,.165,radius*1.943,h,green);
      rect(radius*1.79,h-.15,.19,.045,.041,brass,X,spring-h/2);
      put(new T.CircleGeometry(radius,32,0,pi),green,X,spring,.16);
      ring(X,spring,.196,radius+.047,.095,trim,pi,32);ring(X,spring,.237,radius-.052,.049,brass,pi,32);
      for(let side of [-1,1]){
       box(X+side*radius,spring-h/2,.194,.169,h,.156,trim);
       box(X+side*radius,spring,.216,.299,.142,.251,stone)
      }
      for(let k=0;k<9;k++){
       let a=k*pi/8;
       rod([X,spring,.197],[X+radius*.945*Math.cos(a),spring+radius*.945*Math.sin(a),.197],.026,brass,6)
      }

      box(X,spring+radius,.22,.274,.35,.222,trim);box(X,base,.175,radius*2.36,.176,.41,trim)
     }
    }
    for(let j=0;j<=count;j++){
     let X=j*step-width/2;
     box(X,top-3.75,.152,.262,6.42,.24,trim);
     for(let [d,t,h] of [[.94,.48,.275],[1.163,.377,.13],[6.43,.433,.229],[6.717,.512,.302]])box(X,top-d,.181,t,h,.341,stone)
    }
    for(let [d,t,h,m] of [[.06,.518,.21,brass],[.321,.44,.321,green],[.572,.363,.133,trim],[.763,.296,.186,soot],[6.92,.28,.163,stone],[7.1,.252,.198,ashlar]])box(0,top-d,.122,width+.118,h,t,m)
   })
  }
  // The extension follows the tangent of the arena, clear of its outer wall.
  arcade(7.943,-20.198,pi/2,26.15,7,9.33);
  arcade(8.296,-.001,pi/2,14.457,4,9.344);
  arcade(-31.785,-4.256,-pi/2,23.12,6,9.375);
  rearBay(-31.785,-15.816,-21.446,-26.157,4);
  rearBay(-21.446,-26.157,-18.04,-33.36,2);
  function rearBay(x,z,u,v,n){
   arcade((x+u)*.5,(z+v)*.5,Math.atan2(v-z,x-u),Math.hypot(x-u,z-v),n,9.346)
  }
  function quad(A,B,C,D,m,length,slant){
   const shape=new T.BufferGeometry(),pts=[...A,...B,...C,...D];
   shape.setAttribute('position',new T.Float32BufferAttribute(pts,3));shape.setIndex([0,1,2,0,2,3]);shape.computeVertexNormals();
   const h=slant/6.4,w=length/5.53,dx=V(...D).distanceTo(V(...C))/5.53;
   shape.setAttribute('uv',new T.Float32BufferAttribute([0,0,w,0,(w+dx)*.5,h,(w-dx)*.5,h],2));
   put(shape,m,0,0,0)
  }
  function hip(x,z,w,d,y,rise,inset){
   const W=w*.5,D=d*.5,u=W-inset,v=D-inset;
   site.platform(x,z,0,w,d,y-.31,y+rise,(a,b)=>y+rise*Math.min(1,(W-a)/inset,(D-b)/inset));
   within(x,y,z,0,()=>{
    box(0,-.093,0,w,.224,d,green);
    box(0,-.262,0,w-.16,.124,d-.16,trim);
    box(0,-.018,0,w+.146,.072,d+.146,brass);
    let outer=[[-W,0,D],[W,0,D],[W,0,-D],[-W,0,-D]],inner=[[-u,rise,v],[u,rise,v],[u,rise,-v],[-u,rise,-v]];
    for(let j=0;j<4;j++){
     let a=outer[j],b=outer[(j+1)%4],c=inner[(j+1)%4],e=inner[j];
     quad(a,b,c,e,roof,j%2?d:w,Math.hypot(inset,rise));
     rod(a,e,.091,brass,8);rod(a,b,.056,copper,8);rod(e,c,.102,brass,8);
    }
    box(0,rise-.076,0,2*u,.152,2*v,copper);
   })
  }

  hip(0,-13.805,16.29,13.41,14.401,1.365,2.914);
  hip(-14.31,-13.992,12.676,12.89,14.827,1.38,2.672);
  hip(-11.691,-.061,40.463,16.45,15.348,1.84,3.412);
  function barrel(x,z,yaw,w,d,y,ht){
   // Interpolate the same twelve facets as the ribs. Slab and curb are
   // separate so neither the arched ends nor the overhang are hollow.
   site.platform(x,z,yaw,w+.14,d+.14,y-.03,y+.37);
   site.platform(x,z,yaw,w,d,y+.28,y+.36+ht,u=>{
    const a=Math.min(1,u*2/w),k=Math.min(5,Math.floor(Math.acos(a)*12/pi));
    const t=k*pi/12,r=t+pi/12;
    const f=(Math.cos(t)-a)/(Math.cos(t)-Math.cos(r));
    return y+.387+ht*((1-f)*Math.sin(t)+f*Math.sin(r));
   });
  }
  function lantern(x,z,y,w,d,ht,location=[x,z,0,y]){
   barrel(location[0],location[1],location[2],w,d,location[3],ht);
   within(x,y,z,0,()=>{
    box(0,.168,0,w,.38,d,green);box(0,.335,0,w+.158,.087,d+.158,brass);
    let W=w*.5,D=d*.5,H=.36;
    const cross=t=>[W*Math.cos(t),H+ht*Math.sin(t)];
    for(let k=0;k<12;k++){
     let [a,b]=cross(pi*k/12),[c,f]=cross(pi*(k+1)/12);
     quad([a,b,D],[a,b,-D],[c,f,-D],[c,f,D],glass,d,.72);
     if(k%3===0)rod([a,b,D],[a,b,-D],.043,brass)
    }
    let n=Math.max(2,Math.round(d/1.452));
    for(let j=0;j<=n;j++){
     let Z=(j/n-.5)*d;
     curve(Array.from({length:13},(_,a)=>[...cross(pi*a/12),Z]),j===0||j===n?.092:.046,brass,22);
     if(j===0||j===n){
      let o=put(new T.CircleGeometry(1,24,0,pi),green,0,H,Z);o.scale.set(W,ht,1);
      for(let k=1;k<8;k++)rod([0,H,Z],[...cross(pi*k/8),Z],.039,brass)
     }
    }
    for(let q of [-1,1]){ball(0,H+ht+.117,D*q,.173,brass);cyl(0,H+ht+.465,D*q,.088,.589,brass,10,.012)}
   })
  }
  lantern(0,-13.805,15.76,5.66,6.235,1.314);
  lantern(-14.31,-13.992,16.201,3.51,5.017,1.031);
  within(-20.06,17.188,-.386,pi/2,()=>lantern(0,0,0,5.132,13.632,1.436,[-20.06,-.386,pi/2,17.188]));
  // Full salon, upper sculpture gallery and open terrace.
  const Y=9.54,M=15.64,H=21.74;
  const oakbeam=surface(0x4b2a20,enamel),wrought=surface(0x182632,enamel),gilt=surface(0xd2a767,enamel),edge=surface(0x925734,enamel),chalk=surface(0xe6d5b4,enamel);
  const deckTexture=paint(512,512,(b,w,h)=>{
   b.fillStyle='#836e51';b.fillRect(0,0,w,h);
   for(let i=0;i<6;i++)for(let j=0;j<6;j++){
    let x=i*w/6,z=j*h/6,v=rand()*15-9;
    b.fillStyle='#fff1d4';b.fillRect(x+.6,z+.6,84.4,84.4);
    b.fillStyle='rgb('+(217+v)+','+(191+v)+','+(154+v)+')';b.fillRect(x+1.51,z+1.51,83.2,83.2)
   }
   for(let i=0;i<7;i++)for(let j=0;j<7;j++){
    b.save();b.translate(i*w/6,j*h/6);b.rotate(pi/4);b.fillStyle='#313937';b.fillRect(-7,-7,14,14);b.restore()
   }
   // Fine calcite veining over the large stone cuts. Use the periodic
   // marble sampler so there is no hard edge where the pattern repeats.
   b.globalAlpha=.37;b.globalCompositeOperation='multiply';
   b.drawImage(stoneTile.image,0,0,w,h);
   b.globalAlpha=1;b.globalCompositeOperation='source-over';
   grain(b,w,h,13);
  });deckTexture.colorSpace=T.SRGBColorSpace;
  const tile=surface(0xffffff,galleryFinish(new T.MeshStandardMaterial({map:deckTexture,side:T.DoubleSide,vertexColors:true,roughness:.72}),true));
  const boxLoop=(l,r,b,f)=>[[l,b],[r,b],[r,f],[l,f]];
  function deck(outline,y,cut=[],lower=.35,register=true){
   if(register)site.slab(outline,y,cut,lower);
   const loop=a=>a.map(([x,z])=>new T.Vector2(x,-z)),shape=new T.Shape(loop(outline));
   for(const hole of cut)shape.holes.push(new T.Path(loop(hole).reverse()));
   let slab=new T.ExtrudeGeometry(shape,{bevelEnabled:false,depth:lower});
   put(slab,stone,0,y-lower,0).rotation.x=-pi/2;
   let a=new T.ShapeGeometry(shape),uv=a.attributes.uv;
   for(let i=0;i<uv.count;i++){let x=uv.getX(i),z=uv.getY(i);uv.setXY(i,(x+z)/6.54,(z-x)/6.54)}
   put(a,tile,0,y+.007,0).rotation.x=-pi/2
  }
  const plan=galleryPlan();
  const wells=[boxLoop(-31.4,-22.17,-14.887,-9.639),boxLoop(-2.24,2.24,-28.1,-16.8)];
  deck(plan,Y,wells,1.16);
  // Continuous marble from the threshold to the angled wall. The lower
  // deck is already registered by makeSite before render assets load.
  const hall=galleryPlan(7.24);
  deck(hall,.058,[],1.27,false);
  const vault=new T.Shape(hall.map(([x,z])=>new T.Vector2(x,-z)));
  for(const cut of wells)vault.holes.push(new T.Path(cut.map(([x,z])=>new T.Vector2(x,-z)).reverse()));
  // Finish the underside only. A second extruded edge coplanar with
  // the marble slab shimmers along the arena-facing cornice.
  put(new T.ShapeGeometry(vault),green,0,8.362,0).rotation.x=-pi/2;
  const panels=[
   [-31.39,7.9,-9.63,6.8,14,6],[-29.92,-22.17,-16.79,-14.89,3,1],[-22.17,7.51,-16.8,-9.63,11,3],
   [-17.23,-2.24,-28.1,-16.8,6,4],[-21.3,-17.23,-25.9,-16.8,2,3],[2.24,7.51,-28.1,-16.8,2,4],
   [-17.2,7.15,-50.6,-28.1,9,8],[-9.85,7.09,-55.26,-50.6,6,2],
   [-3.07,7.09,-59.88,-55.26,4,2],[3.326,7.09,-64.05,-59.88,2,2]
  ];
  for(const [a,b,c,d,n,k] of panels)panelCeiling((a+b)/2,(c+d)/2,b-a,d-c,n,k,8.37);
  deck([[-18,-20.44],[-18,-51.035],[7.96,-68.312],[7.96,-20.44]],M,[boxLoop(-12.13,2.32,-24.03,-20.93)],.55);
  deck([[-18.047,-20.27],[-18.047,-51.058],[8.007,-68.39],[8.007,-20.27]],H,[boxLoop(-12.13,.15,-26.89,-24.06)],.52);
  function rail(x,z,x1,z1,y,style=0){
   site.guard(x,z,x1,z1,y,.175,1.105);
   const length=Math.hypot(x1-x,z1-z),n=length>39&&length<40?24:length>24?Math.round(length/2.586):length>12.04&&length<12.55?6:length>15&&length<16?10:Math.max(1,Math.round(length/2.73)),d=length/n;
   within(x,y,z,Math.atan2(z-z1,x1-x),()=>{
    for(let [h,w,t,m] of [[.09,.145,.263,trim],[.221,.066,.115,green],[.922,.053,.081,wrought],[1.019,.065,.098,oakbeam],[1.058,.019,.099,brass]])box(length/2,h,0,length,w,t,m);
    for(let j=0;j<=n;j++){
     let a=j*d;
     if(!style||j%2===0||j===n){
      box(a,.538,0,.251,1.057,.251,stone);
      box(a,.173,0,.34,.266,.34,trim);
      box(a,.98,0,.298,.093,.298,brass);
      box(a,1.055,0,.334,.113,.334,trim);
      if(!style)ball(a,1.19,0,.095,brass,.127)
     }else box(a,.56,0,.083,.94,.083,brass);
     if(j===n)continue;
     const k=Math.max(4,Math.round(d/.215));
     for(let l=1;l<k;l++)box(a+d*l/k,.582,0,.035,.807,.045,wrought);
     for(let u of [.25,.75]){
      let c=a+u*d;
      for(let dir of [-1,1]){
       rod([c,.257,.024],[c+dir*d*.236,.571,.024],.018,brass,5);
       rod([c,.911,.024],[c+dir*d*.236,.571,.024],.018,brass,5)
      }
      box(c,.588,.037,.108,.108,.057,gilt).rotation.z=pi/4
     }
    }
   })
  }
  // A single woven pattern carries over the treads and returns. Generate
  // the pattern once, with scale set in metres instead of per tread.
  const clothPile=surface(0xffffff,material('VELVET',paint(512,512,(b,w,h)=>{
   b.fillStyle='#861d38';b.fillRect(0,0,w,h);
   for(let i=0;i<=4;i++)for(let j=0;j<=4;j++){
    const x=128*i,y=128*j;
    b.save();b.translate(x,y);b.rotate(pi/4);
    b.strokeStyle='#bb4654';b.lineWidth=3;b.strokeRect(-43,-43,86,86);
    b.fillStyle='#e8b470';b.fillRect(-4,-4,8,8);
    b.fillStyle='#a03245';for(let a=0;a<4;a++){
     b.rotate(pi/2);b.beginPath();b.ellipse(0,19,5,10,0,0,tau);b.fill()
    }
    b.restore()
   }
   grain(b,w,h,23)
  })));
  function carpet(x,h,z,w,t,d,grade=0,turn=false){
   // Unwrap over the actual folded length (run plus rise), including
   // the vertical faces. Use the same coordinates on both landings.
   const o=box(x,h,z,w,t,d,clothPile);
   o.userData.weave={grade,turn}
  }
  function flight(a,b,z,y,end,d,n,alongZ=false){
   if(alongZ)site.flight(a,b,-z,y,end,d,n,true);
   else site.flight(a,b,z,y,end,d,n);
   const dx=(b-a)/n,dy=(end-y)/n;
   for(let i=0;i<n;i++){
    let x=a+dx*(i+.5),h=y+(i+1)*dy;
    box(x,h-.167,z,Math.abs(dx)+.008,.334,d,stone);
    box(x,h-.028,z,Math.abs(dx)+.024,.056,d+.042,trim);
    if(y<9){
     carpet(x,h-.016,z,Math.abs(dx)+.015,.056,d*.614,Math.sign(dx));
     carpet(x-dx*.5,h-dy/2,z,.041,dy+.004,d*.614,Math.sign(dx));
      for(const s of [-1,1]){
       box(x-dx*.5,h-dy/2,z+s*d*.276,.045,dy,.035,gold);
       box(x,h+.013,z+s*d*.294,Math.abs(dx),.004,.018,pale)
      }
     for(let s of [-1,1])box(x,h+.016,z+d*.276*s,Math.abs(dx),.007,.035,gold)
    }
    for(const s of [-1,1])box(x-dx*.5,h-.039,z+s*d*.404,.028,.033,d*.196,brass);
     if(y<9&&i%3===0)rod([x-dx*.5,h-.129,z-d*.314],[x-dx*.5,h-.129,z+d*.314],.015,gold);
    for(let s of [-1,1]){
     let Z=z+s*(d/2-.068);
     if(i%2===0){
      cyl(x,h+.459,Z,.032,.939,wrought,8);
      cyl(x,h+.424,Z,.061,.229,brass,6,.55);
      for(let y of [.259,.64])cyl(x,h+y,Z,.053,.064,gold,8)
     }
    }
   }
   const run=Math.hypot(end-y,b-a);
   // A finished underside follows the line of the steps, including the
   // intermediate landing. The low edge sits just below the tread blocks.
   const angle=Math.atan2(end-y,b-a),middle=(a+b)*.5,high=(y+end)*.5;
   box(middle,high-.271,z,run,.142,d-.138,green).rotation.z=angle;
   for(const j of [-1,1])box(middle,high-.363,z+j*(d*.5-.208),run,.032,.053,brass).rotation.z=angle;
   for(let v of [-1,1]){
    const Z=z+v*(d*.5-.05);
    box((a+b)*.5,(y+end)*.5-.103,Z,run+.043,.356,.158,oakbeam).rotation.z=Math.atan2(end-y,b-a);
    box((a+b)*.5,(y+end)*.5-.229,Z,run+.043,.052,.196,gilt).rotation.z=Math.atan2(end-y,b-a)
   }
   for(const s of [-1,1]){
    const Z=z+s*(d/2-.068);
    for(let [x,h] of [[a,y],[b,end]]){
     box(x,h+.514,Z,.136,1.084,.136,green);
     ball(x,h+1.088,Z,.115,gold,.139)
    }
    for(let [r,h,m] of [[.129,-.116,oakbeam],[.073,.982,oakbeam],[.043,1.049,gold]])rod([a,y+h,Z],[b,end+h,Z],r,m)
   }
  }
  // Pier pairs take the weight of the landings, leaving the centre and
  // the route beneath the stair open. Vertical solids use site.structure.
  function pier(x,z,h){
   contact(x,.058,z,1.822,1.822);
   within(x,.058,z,0,()=>{
    box(0,h/2,0,.417,h,.417,marbleMat);
    for(const [H,d,t,m] of [[.124,.716,.248,oakbeam],[.281,.652,.066,gold],[.393,.576,.165,marbleMat],[.514,.597,.075,antique],[h-.373,.546,.104,antique],[h-.258,.633,.148,trim],[h-.094,.771,.183,oakbeam]])box(0,H,0,d,t,d,m);
    for(let q of [-1,1])for(let v of [-1,1])box(q*.191,h*.5,v*.191,.055,h-.841,.055,brass)
   })
  }
  for(let s of [-1,1]){
   pier(s*1.909,-19.335,4.352);
   pier(-29.536,-12.259+s*2.22,4.382)
  }
  box(0,4.236,-19.341,4.488,.272,.572,oakbeam);
  box(0,4.153,-19.341,4.506,.042,.584,brass);
  box(-29.536,4.235,-12.259,.53,.295,5.19,oakbeam);
  box(-29.536,4.153,-12.259,.551,.041,5.196,brass);
  // Two straight runs on the entrance axis. The landing and the cutout
  // on the next floor use the same edges as the walk surfaces.
  within(0,0,0,-pi/2,()=>{
   flight(-10.6,-18.5,0,.058,4.8,4.48,27,true);
   flight(-20.2,-28.1,0,4.8,Y,4.48,27,true);
  });
  deck(boxLoop(-2.24,2.24,-20.202,-18.498),4.8);
  box(0,4.438,-19.35,4.378,.041,1.716,green);
  for(let k of [-1,1])box(k*2.032,4.411,-19.35,.043,.015,1.716,brass);
  for(let z of [-20.19,-19.35,-18.51])box(0,4.392,z,4.39,.041,.058,edge);
  carpet(0,4.813,-19.35,2.753,.017,1.71,-1,true);
  for(const q of [-1,1]){
   rail(q*2.174,-20.2,q*2.174,-18.5,4.8,1);
   // Both gilded diamond faces look in toward the well.
   rail(q*2.302,q>0?-28.13:-16.77,q*2.302,q>0?-16.77:-28.13,Y,1);
   box(q*2.31,8.812,-22.45,.15,.864,11.31,green);
   box(q*2.31,8.567,-22.45,.178,.064,11.31,brass);
   box(q*1.236,4.827,-19.35,.032,.014,1.714,gold);
   for(const z of [-10.6,-18.5,-28.1]){
    const h=z===-10.6?.058:z===-18.5?4.8:Y;
    const x=q*2.172;
    for(const [v,r,t,m] of [[.125,.17,.25,marbleMat],[.287,.142,.083,gold],[.879,.133,.073,antique],[.974,.151,.105,gold]])cyl(x,h+v,z,r,t,m,8);
    if(z!==-18.5){lamp(x,h+1.083,z);glow(x,h+1.51,z,2.27)}
   }
  }
  rail(-2.302,-16.77,2.302,-16.77,Y,1);
  box(0,8.861,-16.736,4.633,.963,.16,green);
  plaque(0,8.854,-16.946,pi,'H I L L   S T R E E T',3.504);
  plaque(0,8.873,-16.609,0,'T H E   S A L O N',3.204);
  flight(-22.17,-29.12,-10.949,.058,4.8,2.62,27);
  deck(boxLoop(-31.402,-29.118,-14.89,-9.635),4.8);
  flight(-29.12,-22.17,-13.572,4.8,Y,2.622,27);
  carpet(-30.253,4.823,-12.25,2.267,.032,4.237);
  for(let s of [-1,1])box(-30.25,4.845,-12.25+s*2.028,2.255,.018,.033,gold);
  rail(-31.39,-9.6,-22.14,-9.6,Y,1);rail(-31.39,-14.926,-22.14,-14.926,Y,1);
  rail(-22.14,-9.6,-22.14,-12.22,Y,1);
  flight(-12.13,.15,-22.464,Y,M,3.058,38);
  flight(.15,-12.13,-25.474,M,H,2.805,38);
  deck(boxLoop(.15,2.32,-24.034,-20.926),M);
  for(let y of [M,H]){
   const high=y===H,front=high?-24.02:-20.9,back=high?-26.944:-24.054;
   rail(-12.14,front,.15,front,y,1);rail(-12.14,back,.15,back,y,1);
   rail(high?.18:-12.15,front,high?.18:-12.15,back,y,1)
  }
  // Inside faces have silk panels, a gilded rebate and a hooded picture light.
  const catalogue=[11,333,74,13,250,1,310,16,321,224,172,325,33,10,12,307,253,100,15,106];
  let cursor=3;
  const panelsBySize=new Map();
  function salonPanel(width,h,i){
   const size=Math.min(2.42,width-.89,h-1.36),mid=.5*h+.079,id=catalogue[cursor++%catalogue.length];
   if(size<1.09){
    // A compass fills the short arches without a false frame shadow.
    relief(0,h*.5,.027,width-.106,h-.174);
    return
   }
   const key=[width,h,i].join('/');
   if(!panelsBySize.has(key))panelsBySize.set(key,wallpaper(i,width,h,[[0,id,size,mid]]));
   plane(0,h*.5,.01,width,h,panelsBySize.get(key));
   rect(width-.089,h-.13,.024,.036,.025,antique,0,h/2);
   within(0,mid,.025,0,()=>{
    const a=size+.388;
    box(0,0,.035,a,a,.083,oak);
    rect(a,a,.083,.063,.065,antique);
    rect(a-.095,a-.095,.121,.067,.083,gold);
    rect(size+.046,size+.046,.133,.043,.048,pale);
    for(let u of [-1,1])for(let v of [-1,1])box(u*(a-.1)*.5,v*(a-.1)*.5,.165,.116,.116,.042,pale).rotation.z=pi/4;
    portrait(id,0,0,.111,size+.006);
    box(0,-a/2-.174,.056,1.19,.281,.096,walnut);
    portrait(id,0,-a/2-.174,.113,1.134,true);
    for(let q of [-1,1])rod([q*.36,a/2,.052],[q*.36,a/2+.16,.372],.026,antique);
    box(0,a/2+.16,.372,1.27,.089,.132,gold);
    box(0,a/2+.119,.375,1.203,.028,.117,white);
   })
  }
  // Limestone arcade with independent jambs and a true opening under every arch.
  function loggia(x,z,angle,w,n,y,height,front=false,glazed=false){
   within(x,y,z,angle,()=>{
    let span=w/n,r=span/2-.263,spring=height-r-.81;
    for(let j=0;j<=n;j++){
     let u=-w/2+j*span;
     box(u,spring*.5,0,.445,spring,.48,stone);
     occluders.push({x:x+Math.cos(angle)*u,z:z-Math.sin(angle)*u,y,w:2.95,d:2.95,angle});
     for(let [h,d,c,m] of [[.188,.677,.38,trim],[.417,.559,.091,brass],[spring-.357,.494,.068,brass],[spring-.235,.566,.132,trim],[spring-.116,.59,.083,green],[spring-.024,.711,.126,trim]])box(u,h,0,d,c,d,m);
     for(let dir of [-1,1])for(let k of [-1,0,1])box(u+.116*k,spring/2+.052,dir*.242,.035,spring-.978,.052,trim);
     if(j===n)continue;
     let X=u+span*.5;
     if(glazed===true||Array.isArray(glazed)&&glazed.includes(j)){
      const w=2*r+.15;
      box(X,spring*.5,0,w,spring,.253,green);
      put(new T.CircleGeometry(r+.019,30,0,pi),green,X,spring,0);
      rect(w-.24,spring-.33,.145,.043,.034,brass,X,spring*.5);
      rect(w-.43,spring-.56,.148,.048,.036,oakbeam,X,spring*.5);
      for(const side of [-1,1]){
       ring(X,spring,.151*side,r*.44,.043,brass,pi,28);
       ring(X,spring,.151*side,r-.042,.035,brass,pi,28);
       for(let k=1;k<10;k++){
        const a=k*pi/10;
        rod([X+r*.44*Math.cos(a),spring+r*.44*Math.sin(a),.14*side],[X+(r-.04)*Math.cos(a),spring+(r-.04)*Math.sin(a),.14*side],.019,brass,5)
       }
      }
      within(X,0,-.14,pi,()=>salonPanel(w,spring,y===M?1:0));
     }
     const a=new T.Shape();
     a.moveTo(-span/2,height-.353);a.lineTo(-span/2,spring);a.lineTo(-r,spring);a.absarc(0,spring,r,pi,0,true);a.lineTo(span/2,spring);a.lineTo(span/2,height-.353);a.closePath();
     put(new T.ExtrudeGeometry(a,{depth:.452,bevelEnabled:false,curveSegments:18}),stone,X,0,-.226);
     for(let k of [-1,1]){
      ring(X,spring,.237*k,r+.073,.089,trim,pi,32);ring(X,spring,.265*k,r+.213,.026,brass,pi,32);
      if(front)for(let l=1;l<12;l++){
       let t=pi*l/12;
       box(X+(r+.151)*Math.cos(t),spring+(r+.151)*Math.sin(t),.25*k,.036,.255,.066,ashlar).rotation.z=t-pi/2
      }
     }
     box(X,spring+r+.111,0,.265,.377,.652,trim)
    }
    for(let [h,t,d,m] of [[.113,.186,.841,brass],[.234,.136,.747,green],[.36,.121,.655,trim],[.459,.074,.606,oakbeam]])box(0,height-h,0,w+.666,t,d,m)
   })
  }
  // Exterior paneling and matching recessed portrait bays.
  function sash(x,z,yaw,width,count,b,t,bright=false){
   within(x,b,z,yaw,()=>{
    let h=t-b,d=width/count,a=bright?trim:oakbeam,m=bright?stone:edge;
    box(0,h/2,-.129,width,h,.286,a);
    for(let i=0;i<count;i++){
     let X=(i+.5)*d-width/2,w=d*.717,H=h-1.461,L=.586+H*.5;
     plane(X,h/2,.025,d-.119,h-.074,block);
     box(X,L,.145,w+.218,H+.215,.235,oakbeam);
     plane(X,L,.282,w,H,green);
     rect(w+.065,H+.065,.299,.048,.059,brass,X,L);
     rect(w-.41,H-.41,.311,.034,.031,oakbeam,X,L);
     box(X,.525,.229,w+.52,.173,.491,m);
     box(X,.626,.248,w+.403,.055,.451,gilt);
     box(X,h-.781,.199,w+.391,.144,.366,a);
     for(let dir of [-1,1])box(X+dir*(w*.5+.13),L,.197,.132,H+.231,.226,a)
    }
    for(let k=0;k<=count;k++){
     let X=k*d-width/2;
     box(X,h*.5,.096,.235,h,.273,a);
     if(count===6&&k%2===0){
      box(X,h*.5,.253,.345,h,.283,oakbeam);
      box(X,h*.5,.413,.21,h-.85,.043,edge);
      for(let y of [.278,.549,h-.829])box(X,y,.257,.511,.113,.461,brass)
     }
     box(X,h-.619,.189,.385,.181,.381,m);
     box(X,h-.343,.261,.331,.45,.502,a)
    }
    for(let [j,c,q,p] of [[.117,.206,.207,m],[.261,.138,.227,a],[h-.612,.166,.431,m],[h-.433,.225,.544,a],[h-.283,.074,.568,brass]])box(0,j,.116,width+.233,c,q,p)
   })
  }

  sash(-31.566,-1.642,-pi/2,12.553,4,Y,15.348,true);
  sash(-31.528,-11.755,-pi/2,7.553,2,Y,14.049,true);
  sash(8.109,-1.253,pi/2,11.94,3,Y,15.348,true);
  sash(7.721,-13.783,pi/2,13.01,3,Y,14.401,true);
  // The salon sash ends at -20.288 and the arcade starts at -20.486.
  // Carry a solid return through the full joint to close oblique views.
  box(7.575,12.295,-20.371,.461,5.51,.395,stone);
  box(7.328,11.962,-20.371,.047,4.844,.213,oakbeam);
  for(const s of [-1,1])box(7.299,11.962,-20.371+s*.081,.026,4.844,.028,brass);
  const streetTop=15.348;
  // One continuous, twelve-arch street balcony below a unified copper roof.
  loggia(-11.55,7.702,0,39.6,12,Y,streetTop-Y,true);
  rail(-31.51,8.764,8.168,8.764,Y,1);
  box(-11.718,9.241,8.645,40.28,.106,.752,green);
  box(-11.718,9.473,8.954,40.335,.096,.11,brass);
  for(let j=0;j<=12;j++){
   const x=j*3.3-31.35;
   if(j%2===0)sconces(x,11.63,7.968);
   box(x,8.984,8.554,.343,.426,.437,trim);
   box(x,9.071,8.707,.384,.259,.333,gilt)
  }
  for(let side of [-1,1]){
   sash(side*5.025,4.661,0,5.75,2,Y,streetTop,true);
   sconces(side*1.955,Y+2.173,5.091)
  }
  rail(8.168,4.736,8.168,8.764,Y,1);
  rail(-31.51,4.736,-31.51,8.764,Y,1);
  doorway(0,Y,4.674,0,4.304,5.808,2.561,.345);
  for(let side of [-1,1]){
   let x=-19.804+side*6.956;
   sash(x,4.661,0,9.75,3,Y,streetTop,true);
   wainscot(x,4.336,pi,9.75,3,Y,5.808);
   sconces(-19.804+side*2.35,Y+2.173,5.083)
  }
  doorway(-19.804,Y,4.674,0,4.164,5.808,2.561,.345);
  for(let [x,z,w,d,y] of [[0,-1.404,16.411,12.4,15.348],[-20.011,-.34,23.47,15.641,15.348],[-14.247,-14.057,12.485,12.964,14.827],[0,-13.939,15.913,13.52,14.401]]){
   box(x,y-.354,z,w,.367,d,green);
   for(let i=0;i<Math.ceil(w/3);i++)box(x-w/2+(i+.5)*w/Math.ceil(w/3),y-.583,z,.24,.131,d,oakbeam);
  }
  // Lintels close the changes of height over the second-floor promenade.
  box(-17.594,14.722,-26.85,.382,1.707,12.471,green);box(-20.024,14.653,-8.009,23.434,1.42,.277,green);
  box(-14.273,14.06,-20.265,12.7,1.387,.322,green);
  box(-8.044,14.297,-13.749,.27,1.068,12.906,green);
  box(-25.952,13.781,-11.879,11.65,.44,7.627,green);
  hip(-26.065,-11.929,11.814,7.79,14.042,1.216,2.061);
  loggia(-26.04,-15.478,pi,10.946,3,Y,4.502);
  loggia(-20.322,-14.015,-pi/2,11.846,3,Y,5.288);
  loggia(-14.228,-19.954,pi,11.908,3,Y,5.288);
  for(let [x,z,angle] of [[-25.977,-7.724,pi],[-14.283,-7.724,pi]]){
   loggia(x,z,angle,11.518,3,Y,5.752)
  }
  loggia(-8.099,-1.348,-pi/2,11.581,3,Y,4.667);
  loggia(0,-7.233,pi,15.564,4,Y,4.864);box(0,14.73,-7.393,16.23,1.223,.31,green);
  // Floor trim and a brass compass mosaic on the open belvedere.
  // Flush stone and brass marquetry. Bake the engraving, tick marks and
  // shaded leaves into one face to avoid stacked, near-coplanar discs.
  const roseSize=low?512:1024;
  const rose=paint(roseSize,roseSize,(b,w,h)=>{
   b.save();b.translate(w/2,h/2);b.scale(w/1024,h/1024);
   b.fillStyle='#191e1c';b.fillRect(-512,-512,1024,1024);
   const disk=(r,fill)=>{b.fillStyle=fill;b.beginPath();b.arc(0,0,r,0,tau);b.fill()};
   const brass=b.createLinearGradient(-438,-320,330,450);
   for(const [t,c] of [[0,'#8e5b2b'],[.26,'#ffdfa0'],[.56,'#bc8439'],[.82,'#ffe69d'],[1,'#9f6521']])brass.addColorStop(t,c);
   for(let [r,color] of [[508,'#1a201f'],[500,brass],[489,'#143336'],[477,brass],[472,'#111e27'],[435,brass],[427,'#134042'],[375,brass],[370,'#0f222b'],[302,brass],[296,'#155255'],[253,brass],[247,'#0b2b33']])disk(r,color);
   for(let i=0;i<96;i++){
    b.rotate(tau/96);b.fillStyle=brass;
    const l=i%4===3?30:i%2===1?20:10;
    b.fillRect(-2,-470,4,l);
    if(i%3===2){
     b.beginPath();b.moveTo(0,-423);b.lineTo(11,-401);b.lineTo(0,-379);b.lineTo(-11,-401);b.closePath();b.fill()
    }
   }
   for(let i=0;i<32;i++){
    b.rotate(tau/32);const r=i%2===0?199:i%4===1?272:i%8===3?335:419;
    const span=i%2===0?19:i%4===1?28:49;
    for(let q of [-1,1]){
     b.fillStyle=q<0?'#bb8238':'#ffe4a6';
     b.strokeStyle='#62401d';b.lineWidth=2;
     b.beginPath();b.moveTo(0,-r);b.lineTo(span*q,-81);b.lineTo(0,-36);b.closePath();b.fill();b.stroke()
    }
   }
   disk(88,brass);disk(74,'#112e35');disk(61,brass);disk(53,'#1d2931');
   b.drawImage(skull,-39,-39,78,78);
   b.restore();
   b.globalCompositeOperation='multiply';b.globalAlpha=.6;
   b.drawImage(stoneTile.image,0,0,w,h);b.globalCompositeOperation='source-over';b.globalAlpha=1;
   grain(b,w,h,18)
  });
  rose.wrapS=rose.wrapT=T.ClampToEdgeWrapping;
  const inlay=imageMat(rose);
  function compass(x,y,z,r){
   const mesh=put(geo('rose',()=>new T.CircleGeometry(1,96)),inlay,x,y+.023,z);
   mesh.rotation.x=-pi/2;mesh.scale.set(r,r,1)
  }
  // Lead from the entrance medallion to the stair in the same wool
  // and bound brass braid as the main flight.
  carpet(0,.076,-6.85,2.751,.014,7.51,-1,true);
  for(const q of [-1,1]){
   for(const [x,w,m] of [[1.332,.025,pale],[1.236,.048,gold],[1.179,.014,antique]])box(x*q,.086,-6.85,w,.005,7.51,m);
   for(let i=0;i<12;i++)box(1.286*q,.089,-3.376-i*.633,.053,.006,.053,gold).rotation.y=pi/4;
   box(0,.086,-3.168+q*.036,2.68,.005,.024,gold)
  }
  compass(0,.066,0,2.94);compass(-5.064,.066,-41.72,4.16);
  compass(-19.221,Y,-.044,3.723);compass(-5.32,H,-29.723,2.606);
  for(let [x,z] of [[-25,0],[-14,0],[0,-13.5],[0,-.61]])chandelier(x,Y+3.37,z,.718,x<-10?1.84:.81);
  function planter(x,y,z){
   let n=barriers.length;palm(x,y,z);barriers.length=n
  }
  for(let [x,z] of [[-15.86,-21.89],[5.194,-22.41],[-15.045,-31.384],[5.043,-31.51]])planter(x,H,z);
  for(let [x,z] of [[-27.83,-17.184],[-7.43,2.914],[6.93,2.61],[-30.146,5.879],[-9.944,5.93]])planter(x,Y,z);
  for(let [x,z,y,r] of [[-24.97,3.11,Y,0],[-14.85,3.11,Y,0],[3.27,-29.79,M,0],[-13.88,-29.79,M,0],[4.074,-25.74,H,pi/2],[-14.989,-25.74,H,pi/2]]){
   const n=barriers.length;bench(x,y,z,r);barriers.length=n
  }
  // Upper promenade. Recessed portraits face the interior.
  function wainscot(x,z,ang,w,n,y,h){
   within(x,y,z,ang,()=>{
    let d=w/n;
    box(0,h*.5,.01,w,h,.117,green);
    for(let i=0;i<n;i++){
     let X=(i+.5)*d-w/2;
     within(X,.285,.08,0,()=>salonPanel(d-.32,h-.942,2));
     if(i) {
      box(X-d/2,h/2,.167,.321,h,.247,oakbeam);
      if(i%2)sconces(X-d/2,2.41,.284)
     }
    }
    for(let [a,b,m] of [[.096,.19,oakbeam],[.231,.061,brass],[h-.333,.451,oakbeam],[h-.558,.046,brass]])box(0,a,.143,w,b,.211,m)
   })
  }

  wainscot(-31.253,-1.66,pi/2,12.445,4,Y,5.708);
  wainscot(-31.232,-11.771,pi/2,7.53,2,Y,4.49);
  wainscot(7.79,-1.346,-pi/2,11.821,3,Y,5.808);
  wainscot(7.405,-13.754,-pi/2,12.991,3,Y,4.861);
  for(let side of [-1,1])wainscot(side*5.025,4.336,pi,5.75,2,Y,5.808);
  function panelCeiling(x,z,w,d,n,k,y){
   for(let i=0;i<n;i++)for(let j=0;j<k;j++){
    const X=x+((i+.5)/n-.5)*w,Z=z+((j+.5)/k-.5)*d;
    box(X,y,Z,w/n-.065,.081,d/k-.067,oakbeam);
    box(X,y-.046,Z,w/n-.211,.062,d/k-.211,gilt);
    box(X,y-.087,Z,w/n-.271,.047,d/k-.271,green);
    box(X,y-.111,Z,.201,.069,.201,gilt).rotation.y=pi/4
   }
  }
  panelCeiling(-19.87,-.484,22.61,14.131,8,5,14.68);
  panelCeiling(0,-1.417,15.53,11.671,5,4,14.68);
  panelCeiling(-14.12,-13.87,11.99,11.644,4,4,14.143);
  panelCeiling(.07,-13.899,15.037,12.73,5,4,13.756);
  panelCeiling(-26.101,-11.713,10.691,7.325,4,3,13.52);
  // Carry the coffer field right to the stair opening and finish the
  // exposed return without bridging the cut-out.
  for(const [x,w] of [[-14.978,5.361],[4.967,5.063]]){
   box(x,14.953,-24.113,w,.108,.355,oakbeam);
   box(x,14.898,-24.113,w,.035,.052,gilt)
  }
  for(let [x,z,w,d,n,k,y] of [[-5.03,-28.583,24.947,8.54,8,3,15.018],[-5.03,-30.015,24.947,5.713,8,2,21.168],[4.967,-22.359,5.063,3.093,2,1,15.019],[-14.978,-22.383,5.361,3.105,2,1,15.019],[-5.04,-22.434,24.81,3.087,8,1,21.172]])panelCeiling(x,z,w,d,n,k,y);
  // Box lanterns set into the piers frame the coliseum view.
  function lamp(x,y,z){
   within(x,y,z,0,()=>{
    box(0,.088,0,.358,.156,.358,green);box(0,.163,0,.376,.047,.376,brass);
    box(0,.411,0,.247,.47,.247,white);
    for(let a of [-1,1])for(let b of [-1,1])box(a*.135,.403,b*.135,.035,.491,.035,oakbeam);
    box(0,.664,0,.385,.078,.385,green);
    cyl(0,.776,0,.277,.155,brass,4,.178).rotation.y=pi/4;
    ball(0,.882,0,.058,brass);
   })
  }
  for(let i=0;i<=5;i++){
   const X=-17.594+i*25.136/5;
   if(i%2===1)sconces(X,M+2.016,-32.672);
   else sconces(X,M+2.104,-33.238,pi);
   
  }
  for(let x of [-16.204,-12.363,-8.523]){
   sconces(x,Y+2.132,-7.361);
  }
  // A narrow stone return and planting follow the angled edge of the stair court.
  function planterBox(x,y,z,angle,len){
   contact(x,y,z,len+1.33,1.83,angle);
   site.platform(x,z,angle,len+.1,.828,y,y+.797);
   within(x,y,z,angle,()=>{
    box(0,.299,0,len,.578,.764,green);
    box(0,.098,0,len+.167,.166,.865,stone);
    box(0,.558,0,len+.118,.083,.806,brass);
    box(0,.611,0,len,.086,.723,oakbeam);
    // Individual folded leaves, stems and ivory blossoms instead of spherical shrubs.
    const foliage=[0x16483a,0x32643b,0x557940,0x779947,0x2b5d45].map(c=>surface(c,enamel));
    for(let j=0;j<len*13;j++){
     const a=(rand()-.5)*(len-.166),c=(rand()-.5)*.537,k=.16+.285*rand(),phi=rand()*tau;
     rod([a,.585,c],[a,.593+k,c],.009,foliage[0],4);
     for(let d=0;d<14;d++){
      const yaw=phi+d*2.4,U=.141+.231*rand(),W=.053+.046*rand(),V=U*(rand()*1.12-.404);
      const pts=[0,0,0,U*.361,V*.51+.051,W,U*.446,V*.53+.102,0,U*.361,V*.51+.051,-W,U,V,0];
      const q=new T.BufferGeometry();q.setAttribute('position',new T.Float32BufferAttribute(pts,3));q.setAttribute('uv',new T.BufferAttribute(new Float32Array(10),2));
      q.setIndex([0,1,2,0,2,3,1,4,2,2,4,3]);q.computeVertexNormals();
      put(q,foliage[(d>8?2:0)+Math.floor(rand()*3)],a,.587+k*(d/17+.24),c).rotation.y=yaw
     }
     if(j%3===1){
      let y=.66+k;
      for(let j=0;j<5;j++)ball(a+Math.cos(j*tau/5)*.054,y,c+Math.sin(j*tau/5)*.054,.048,trim,.049,.051,5);
      ball(a,y+.049,c,.032,gilt,.038,.032,5)
     }
    }
   })
  }
  planterBox(-25.686,Y,-19.24,pi/4,6.096);

  for(let [x,z] of [[-10.73,-21.502],[.942,-21.502]])planterBox(x,H,z,0,3.235);

  // Apertures in the roof remain clear of seating and greenery.
  for(let [x,z,y,a] of [[4.266,-14.231,Y,pi/2],[-27.78,.45,Y,pi/2],[-5.446,1.213,Y,pi/2],[5.251,1.213,Y,pi/2]]){
   let n=barriers.length;bench(x,y,z,a);barriers.length=n
  }
  for(let y of [Y,M]){
   for(let x of [-11.487,1.497])chandelier(x,y+3.69,-29.84,.782,1.984)
  }
  // The Fish Market stair comes in at an angle. Follow its west curb and leave the gate open.
  const A=-17.594,B=7.542,F=-20.726,L=-50.795,R=-67.535;
  const along=Math.hypot(B-A,L-R),slant=Math.atan2(R-L,A-B);
  const envelope=[[A,F],[A,L],[B,R],[B,F]];
  // The angled return above the open hall.
  function slab(poly,level,thick,finish){
   const shape=new T.Shape(poly.map(([x,z])=>new T.Vector2(x,-z)));
   put(new T.ExtrudeGeometry(shape,{depth:thick,bevelEnabled:false}),finish,0,level-thick,0).rotation.x=-pi/2
  }
  // Carry the copper eave out to the full lower wall at the arena bend.
  const wedge=[[-31.96,-15.746],[-21.566,-26.255],[-18.033,-33.736],[-17.524,-33.736],[-17.524,-20.149],[-20.20,-20.149],[-20.20,-15.686]];
  site.slab(wedge,14.073,[],.443);
  // Solid timber cornice over the stepped junction to the corner room.
  for(const [x,z,u,v] of [[-31.59,-15.75,-21.35,-26.066],[-21.35,-26.066,-17.66,-33.34]]){
   within((x+u)/2,13.62,(z+v)/2,Math.atan2(z-v,u-x),()=>{
    const len=Math.hypot(u-x,v-z);
    box(0,-.08,0,len,.203,.609,oakbeam);
    box(0,-.175,0,len,.047,.674,brass)
   })
  }
  // Keep transverse trim behind the openings of the west arches.
  box(-17.928,14.29,-26.7,.55,1.309,12.83,green);
  box(-17.935,14.855,-26.7,.58,.085,12.83,brass);
  slab(wedge,14.035,.405,green);slab(wedge,14.073,.068,copper);
  for(let i=0;i<2;i++){let [x,z]=wedge[i],[u,v]=wedge[i+1];rod([x,14.104,z],[u,14.104,v],.084,brass)}
  function cornerRoom(x,z,u,v,n){
   const azi=Math.atan2(v-z,x-u),w=Math.hypot(u-x,v-z);
   loggia((x+u)/2,(z+v)/2,azi,w,n,Y,14.057-Y,false,true)
  }
  cornerRoom(-31.695,-15.68,-21.348,-26.035,4);
  cornerRoom(-21.348,-26.035,-17.603,-33.394,2);
  // The long wall behind the shops reaches the ramp. Upper arches have fitted glazing.
  arcade(A,(L-33.32)/2,-pi/2,-33.32-L,5,9.33);
  arcade(B,(R-33.32)/2,pi/2,-33.32-R,9,9.33);
  arcade((A+B)*.5,(L+R)*.5,slant,along,7,9.33,true);
  for(let y of [Y,M]){
   loggia(A,(F+L)*.5,-pi/2,F-L,8,y,6.10,false,y===M?true:([0,1,2,3,4]));
   loggia(B,(F+R)*.5,pi/2,F-R,12,y,6.10,false,true);
   loggia((A+B)*.5,(L+R)*.5,slant,along,7,y,6.10,false,true);
   if(y===M)loggia((A+B)*.5,F,0,B-A,6,y,6.10,false,true);
   else{
    loggia((A-2.67)*.5,F,0,-2.67-A,3,y,6.1);
    loggia((B+2.67)*.5,F,0,B-2.67,1,y,6.1);
   }
   // Transverse arches are interior thresholds.
   if(y===M)loggia((A+B)*.5,-32.956,pi,B-A,5,y,6.1);
   for(let [x,z,ang] of [[-15.607,-37.6,pi/2],[-15.607,-45.817,pi/2],[5.642,-42.132,pi/2],[5.642,-53.213,pi/2],[-2.67,-52.843,0]]){
    let n=barriers.length;bench(x,y,z,ang);barriers.length=n
   }
   for(let [x,z] of [[-16.34,y===M?-32.46:-31.37],[6.36,-32.46],[-16.28,-50.13],[6.21,-64.83]])planter(x,y,z);
   for(let X of [-10.67,.604])chandelier(X,y+3.985,y===M?(X<0?-45.2:-37.62):-40.818,.848,1.554);
   chandelier(y===Y?-11.863:-3.177,y+3.811,y===Y?-50.621:-53.865,.943,1.751);
   panelCeiling(-5.024,-40.896,24.89,15.485,8,5,y+5.43);
   panelCeiling(-2.98,-52.059,20.313,5.457,7,2,y+5.43);
   // Finish the triangular end of the coffer field right to the canted wall.
   slab([[A,L],[B,R],[B,-48.56],[A,-48.56]],y+5.527,.039,green);
   within((A+B)/2,y+5.335,(L+R)/2,slant,()=>{
    for(const inset of [-.74,-1.036]){
     box(0,.047,inset,along-1.13,.129,.158,oakbeam);
     box(0,-.031,inset,along-1.13,.042,.09,brass)
    }
   });
   compass(-5.072,y,-40.865,3.988);
   for(let i=1;i<7;i++){
    let k=i/7;
    sconces(A+(B-A)*k-.153,y+2.471,L+(R-L)*k-.232,slant)
   }
  }
  // The stair behind the landing is easy to miss. An unbroken woven
  // runner leads from the arrival to its first tread without blocking the salon.
  function salonRunner(){
   const mat=imageMat(paint(256,256,(b,w,h)=>{
    b.fillStyle='#8b1d35';b.fillRect(0,0,w,h);
    for(let i of [0,1]){
     b.save();if(i){b.translate(w,0);b.scale(-1,1)}
     for(let [x,k,c] of [[0,8,'#4d1123'],[8,3,'#d3a45b'],[11,17,'#661024'],[28,2,'#ecc782']]){
      b.fillStyle=c;b.fillRect(x,0,k,h)
     }
     b.fillStyle='#dba959';
     for(let j=0;j<8;j++){b.save();b.translate(19.5,16+j*32);b.rotate(pi/4);b.fillRect(-4,-4,8,8);b.restore()}
     b.restore()
    }
    grain(b,w,h,10)
   }));
   const way=[],pos=[],uv=[],idx=[];
   let dist=0;
   function segment(x,z,a){
    if(way.length)dist+=Math.hypot(x-way.at(-1)[0],z-way.at(-1)[1]);
    way.push([x,z]);
    const i=pos.length/3;
    for(const q of [-1,1]){
     pos.push(x+q*.925*Math.cos(a),Y+.033,z+q*.925*Math.sin(a));
     uv.push((q+1)/2,dist*.54)
    }
    if(i>0)idx.push(i-2,i-1,i,i-1,i+1,i);
   }
   function turn(x,z,r,start){
    for(let j=0;j<=20;j++){
     const a=start-j*pi/40;
     segment(x+r*Math.cos(a),z+r*Math.sin(a),a)
    }
   }
   segment(0,-28.099,0);turn(-1.846,-28.274,1.846,0);
   turn(-12.39,-28.324,1.796,-pi/2);turn(-12.39,-24.26,1.796,-pi);
   segment(-12.13,-22.464,-pi*1.5);
   const cloth=new T.BufferGeometry();
   cloth.setAttribute('position',new T.Float32BufferAttribute(pos,3));
   cloth.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
   cloth.setIndex(idx);cloth.computeVertexNormals();put(cloth,mat,0,0,0)
  }
  salonRunner();
  function hanging(x,y,z,yaw,w,message){
   within(x,y,z,yaw,()=>{
    for(let q of [-1,1])cyl(q*w*.38,1.303,0,.024,2.608,brass,8);
    box(0,0,0,w,.697,.078,green);
    for(let a of [0,pi])within(0,0,0,a,()=>{
     rect(w-.043,.642,.07,.044,.038,brass);
     rect(w-.14,.555,.065,.016,.014,pale);
     const copy=a===0?message:'THE CAPTAINS’ GALLERY';
     plane(0,.002,.061,w-.26,.442,sign(copy,1024,128,78))
    })
   })
  }
  hanging(3.39,18.56,-22.55,-pi/2,3.2,'←  ROOF TERRACE');
  court(-5.072,Y,-40.865,true);
  court(-5.072,M,-40.865);
  // Continuous guards on every side of the roof terrace.
  rail(A,L,A,F,H,1);rail(B,R,B,F,H,1);
  rail(A,L,B,R,H,1);rail(A,F,B,F,H,1);
  for(let i=0;i<4;i++){
   const [x,z]=envelope[i],[u,v]=envelope[(i+1)%4];
   within((x+u)/2,0,(z+v)/2,Math.atan2(v-z,x-u),()=>{
    for(let y of [M,H])for(let [off,h,m] of [[-.496,.082,oakbeam],[-.394,.07,brass],[-.257,.179,green],[-.138,.041,brass],[-.071,.074,trim]])box(0,y+off,.489,Math.hypot(u-x,v-z)+.77,h,.314,m)
   })
  }
  // The ribbed lantern breaks up the long roof without crossing the arena sightline.
  site.platform(-5.063,-42.126,0,10.59,14.58,H,H+.53);
  within(-5.063,H,-42.126,0,()=>{
   for(let [y,w,h,d,m] of [[.085,10.631,.168,14.61,stone],[.18,10.443,.122,14.482,trim],[.34,10.034,.265,14.127,green],[.488,10.12,.095,14.212,brass]])box(0,y,0,w,h,d,m);
   lantern(0,0,.512,9.966,14.056,2.262,[-5.063,-42.126,0,H+.512])
  });
  for(let [x,z] of [[-14.477,-48.798],[4.884,-62.733],[4.84,-37.21],[-14.421,-36.471],[-1.29,-51.744]])planter(x,H,z);
  for(let [x,z,a] of [[-13.36,-39.97,pi/2],[-13.36,-46.013,pi/2],[2.694,-39.97,pi/2],[2.694,-46.013,pi/2],[-9.035,-51.78,0],[3.865,-56.127,pi/2]]){
   const n=barriers.length;bench(x,H,z,a);barriers.length=n
  }
  for(let i=0;i<4;i++){
   const [x,z]=envelope[i],[u,v]=envelope[(i+1)%4],n=[6,6,10,6][i];
   for(let j=0;j<n;j++)lamp(x+(u-x)*j/n,H+1.093,z+(v-z)*j/n)
  }
  compass(-1.498,H,-55.756,2.647);
  for(let x of [6.703,-16.748])for(let z of [-38.487,-45.136,-49.457])planterBox(x,H,z,pi/2,3.729);
  for(let i=0;i<4;i++){
   let k=(i+.5)/4;planterBox(A+(B-A)*k+1.023,H,L+(R-L)*k+1.597,slant,4.82)
  }
  bakeLight();
  // Main rotunda, copper ribs and gilded navigation finial
  site.platform(0,0,0,9.39,9.39,17.14,21.19,(x,z)=>{
   const radius=Math.hypot(x,z);
   if(radius>4.69)return null;
   return 17.946+3.244*Math.sqrt(Math.max(0,1-(radius/4.635)**2));
  });
  site.platform(0,0,0,1.83,1.83,21.02,22.34);
  site.platform(0,0,0,.22,.22,22.34,23.61);
  within(0,17.153,0,0,()=>{
   cyl(0,.381,0,4.631,.827,green,48);hoop(0,.052,0,4.692,.087,brass);
   for(let j=0;j<32;j++)within(0,0,0,j*tau/32,()=>{
    box(0,.409,4.616,.073,.715,.114,brass);
    if(j%2===0)ball(.464,.422,4.611,.098,brass)
   });
   hoop(0,.809,0,4.677,.137,brass);
   put(new T.SphereGeometry(1,48,19,0,tau,0,pi/2),roof,0,.793,0).scale.set(4.635,3.244,4.635);
   for(let j=0;j<24;j++)within(0,.808,0,tau*j/24,()=>{
    curve(Array.from({length:14},(_,k)=>[Math.sin(k*pi/26)*4.65,Math.cos(k*pi/26)*3.26,0]),.046,brass,19)
   });
   cyl(0,4.112,0,.95,.449,green,32,.845);hoop(0,4.223,0,.938,.079,brass);
   cyl(0,4.59,0,.716,.568,green,24,.86);
   cyl(0,4.961,0,.926,.512,brass,28,.41);cyl(0,5.437,0,.079,.776,brass);
   ball(0,5.663,0,.235,brass);cyl(0,6.121,0,.098,.677,brass,12,.032);
  });
 }
 // Bake fixed ornament by material and room to bound draw calls.
 const chunks=[];
 function batch(build){
  let first=root.children.length;
  within(0,0,0,0,group=>{
   build();group.updateMatrixWorld(true);let sets=new Map();
   group.traverse(o=>{if(o.isMesh){site.structure(o);if(!sets.has(o.material))sets.set(o.material,[]);sets.get(o.material).push(o)}});
   root.remove(group);
   for(let [m,items] of sets){
    let n=0,f=0;for(let {geometry:a} of items){n+=a.attributes.position.count;f+=a.index?.count||a.attributes.position.count}
    let pos=new Float32Array(n*3),norm=new Float32Array(n*3),col=new Uint8Array(n*3),uv=new Float32Array(n*2),idx=n>65535?new Uint32Array(f):new Uint16Array(f);
    let i=0,j=0,u=V(),normalMat=new T.Matrix3();
    for(let o of items){
     let a=o.geometry,{position:p,normal:q,uv:t}=a.attributes,c=o.userData.tint;
     normalMat.getNormalMatrix(o.matrixWorld);
     if(a.index)for(let x of a.index.array)idx[j++]=i+x;else for(let x=0;x<p.count;x++)idx[j++]=i+x;
     uv.set(t.array,2*i);
     if(o.userData.weave){
      const {grade,turn}=o.userData.weave;
      const m=o.matrix;
      for(let k=0;k<p.count;k++){
       u.fromBufferAttribute(p,k).applyMatrix4(m);
       uv[2*(i+k)]=((turn?u.z:u.x)+grade*u.y)/2.24;
       uv[2*(i+k)+1]=(turn?-u.x:u.z)/2.24
      }
     }
     for(let k=0;k<p.count;k++,i++){
      u.fromBufferAttribute(p,k).applyMatrix4(o.matrixWorld).toArray(pos,3*i);
      u.fromBufferAttribute(q,k).applyMatrix3(normalMat).normalize().toArray(norm,3*i);
      col[3*i]=c>>16;col[3*i+1]=c>>8&255;col[3*i+2]=c&255
     }
    }
    let geom=new T.BufferGeometry();
    for(let [name,a,size] of [['position',pos,3],['normal',norm,3],['uv',uv,2],['color',col,3]])geom.setAttribute(name,new T.BufferAttribute(a,size,name==='color'));
    geom.setIndex(new T.BufferAttribute(idx,1));
    let obj=new T.Mesh(geom,m);obj.castShadow=false;obj.receiveShadow=true;if(m.isMeshStandardMaterial&&!Object.hasOwn(m,"onBeforeCompile")){m.onBeforeCompile=s=>s.vertexShader=s.vertexShader.replace("#include <color_vertex>","#include <color_vertex>\n vColor.rgb=pow(vColor.rgb,vec3(2.2));")};root.add(obj);
    if(m.defines?.STONE)lights.push(obj)
   }
  });chunks.push(root.children.slice(first))
 }
 batch(greatHall);batch(facade);batch(finishLot);haloBatch();
 return {root,art,barriers};
}
