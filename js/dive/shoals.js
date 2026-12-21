// Five local reef species. Every fish faces +X, its spine runs down -X.
// A school shares one skeleton shader, with phase, beat rate and tint per fish.
import * as T from 'three';
const PI=Math.PI,TAU=PI*2,sin=Math.sin,cos=Math.cos;
const kinds=[
 // forked yellowback fusilier, Lyretail anthias, Moorish idol, blue tang, copperband
 ['fusilier',.093,.059,0xfad842,0x479fc1],
 ['anthias',.126,.071,0xff843b,0xe04378],
 ['idol',.253,.058,0x10172a,0xfff0c6],
 ['tang',.172,.065,0xffdc22,0x0e2152],
 ['copperband',.242,.074,0xffb348,0xf04a1a]
];
const vs=`
  attribute vec3 cycle;
  attribute float lobe;
  varying vec4 skinPoint;
  varying vec2 waterMark;
  uniform float swimClock;
`;
const bend=`
  skinPoint = vec4(position,lobe);
  float q=.46-position.x;
  float beat=swimClock*cycle.y+cycle.x;
  float swing=sin(beat-q*5.35);
  float waving=.009+.119*q*q;
  transformed.z+=waving*swing;
  transformed.y+=.008*cos(beat*.5-q*2.)*q;
  transformed.x+=.026*q*q*swing*swing;
  if(lobe>1.5) transformed.z+=.035*sign(position.z)*sin(beat*.72)*smoothstep(.03,.16,abs(position.z));
  waterMark=vec2(cycle.z,sin(swimClock*1.64+cycle.x+position.x*3.4+position.y*2.));
`;
const pigment=`
  vec3 p=skinPoint.xyz;
  float x=p.x,y=p.y;
  float h=clamp(.5+y*.5/fishHeight,0.,1.);
  vec3 ink=vec3(.006,.012,.027), milk=vec3(.94,.98,.93);
  vec3 c=diffuseColor.rgb;
  if(skinPoint.w<.5) {
    if(species<.5) {
      c=mix(milk,vec3(.025,.23,.46),smoothstep(.16,.8,h));
      c=mix(c,vec3(.037,.68,.98),exp(-abs(h-.48)*18.));
      c=mix(c,vec3(1.,.69,.02),1.-smoothstep(.009,.017,abs(y-.029-.065*x)));
    } else if(species<1.5) {
      c=mix(vec3(1.,.59,.13),vec3(1.,.031,.097),h);
      c=mix(c,vec3(.72,.12,.6),1.-smoothstep(.006,.012,abs(y-.2*x+.041)));
      c+=vec3(.3,.15,.03)*smoothstep(.18,.34,x);
    } else if(species<2.5) {
      float s=x-.17*y-.86*y*y;
      c=mix(vec3(1.,.57,.009),vec3(1.,.9,.55),h);
      c=mix(c,milk,smoothstep(.098,.116,s));
      c=mix(c,ink,1.-smoothstep(.071,.084,abs(s+.123)));
      c=mix(c,ink,1.-smoothstep(.045,.054,abs(s-.233)));
      c=mix(c,ink,1.-smoothstep(.041,.049,abs(s-.34)));
      c=mix(c,milk,1.-smoothstep(.022,.039,abs(s+.235)));
    } else if(species<3.5) {
      c=mix(vec3(.024,.31,1.),vec3(.015,.048,.54),h);
      float d=length((p.xy-vec2(.004,.033))*vec2(.66,1.));
      c=mix(c,ink,smoothstep(.086,.094,d)*smoothstep(-.046,-.022,y-.28*x)*(1.-smoothstep(.14,.31,x)));
      c=mix(c,ink,1.-smoothstep(.016,.026,abs(y+.026-.12*x)));
      c=mix(c,vec3(1.,.72,0.),1.-smoothstep(.002,.025,abs(y)+.45*(x+.195)));
    } else {
      float s=x-.18*y+.46*y*y;
      float stripe=abs(fract((s-.144)*5.36)-.5);
      c=mix(ink,milk,smoothstep(.26,.3,stripe));
      c=mix(c,vec3(1.,.34,.009),1.-smoothstep(.212,.24,stripe));
      c=mix(c,milk,smoothstep(.31,.42,x));
      float spot=length(vec2(x+.124,y-.145));
      c=mix(c,milk,1.-smoothstep(.048,.053,spot));
      c=mix(c,ink,1.-smoothstep(.032,.036,spot));
    }
    c*=1.-.285*smoothstep(.72,.99,h);
    float gill=abs(x-.224+1.8*y*y);
    c*=1.-.28*(1.-smoothstep(.002,.009,gill))*(1.-smoothstep(.059,.112,abs(y)));
    float d=length(vec2(x-.328,y-fishHeight*.225));
    float r=.019+.065*fishHeight;
    c=mix(c,ink,1.-smoothstep(r+.001,r+.005,d));
    c=mix(c,vec3(1.,.76,.22),1.-smoothstep(r-.004,r,d));
    c=mix(c,ink,1.-smoothstep(r*.67,r*.82,d));
    c+=vec3(.84)*(1.-smoothstep(.001,.005,length(vec2(x-.333,y-fishHeight*.225-.005))));
  } else {
    float rays=abs(sin((y*6.+x*1.6)*28.));
    c*=.8+.26*rays;
  }
  c*=waterMark.x*(.96+.23*pow(max(0.,waterMark.y),6.));
  diffuseColor.rgb=c;
  totalEmissiveRadiance+=c*.216;
`;

// Smooth fusiform cross sections taper to a narrow peduncle. Fins use
// separate, double-sided faces so their normals never crease the body.
function shape(k,small){
  const [,h,b,tail,edge]=kinds[k],tall=k===2||k===4;
  const pts=[],cols=[],lobes=[],indices=[];
  const tint=new T.Color();
  function v(x,y,z,c,mark){
    pts.push(x,y,z); tint.setHex(c);cols.push(tint.r,tint.g,tint.b);
    lobes.push(mark);return lobes.length-1;
  }
  const stations=[[-.319,.147],[-.27,.18],[-.21,.42],[-.128,.73],[-.024,.935],[.095,1],[.188,.943],[.267,.793],[.345,.586],[.395,.353],[.439,.167],[.47,.028]];
  const n=small?6:9;
  for(let j=0;j<stations.length;j++){
    let [x,s]=stations[j];
    if(tall&&j>=2&&j<9)s=Math.min(1,s*1.145);
    if(tall&&j>=9)s*=.65;
    for(let u=0;u<n;u++){
      const a=TAU*u/n, y=h*s*cos(a);
      const i=v(x,y+(j>8&&tall?-.047*(j-8)/3:.0),b*s*sin(a),0xffffff,0);
      if(j){
        const p=u===n-1?i-n+1:i+1;
        indices.push(i-n,p-n,i,i,p-n,p);
      }
    }
  }
  for(let u=1;u<n-1;u++){
    const a=stations.length*n-n;indices.push(0,u+1,u,a,a+u,a+u+1);
  }
  const fin=(coords,colors,m=1)=>{
    const f=coords.map(([x,y,z],i)=>v(x,y,z||0,colors[i]??colors[0],m));
    for(let i=1;i<f.length-1;i++)indices.push(f[0],f[i],f[i+1]);
  };
  const broad=k>1,L=broad?-.449:-.403,H=broad?.123:.139;
  for(const side of [-1,1]){
    fin([[-.252,0],[-.296,.023*side],[-.508,H*side],[L,.0]],[tail,tail,k===2?0xe5eada:edge,tail]);
    fin([[.125,.01,side*b*.96],[-.045,-h*.38,side*.148],[.056,-h*.38,side*b*.93]],[edge,tail,edge],2);
    if(!small)fin([[.025,-h*.91,side*.016],[-.071,-h*1.44,side*.052],[-.036,-h*.87,side*.021]],[tail,edge,tail]);
  }
  const d=k===1?.103:.061;
  fin([[.242,h*.78],[.127,h+d],[-.086,h*1.11],[-.296,h*.41],[-.148,h*.47]],[tail,edge,edge,tail,tail]);
  fin([[.059,-h*.83],[-.183,-h*1.07],[-.245,-h*.38],[-.144,-h*.56]],[tail,edge,tail,tail]);
  if(k===2){
    fin([[.18,.235],[.097,.346],[-.081,.422],[-.248,.438],[-.047,.384],[.109,.252]],[0x171525,0xffffec,0xfffae4,0xcfffff,0xfefdf5,0xfffee2]);
    fin([[-.08,.422],[-.25,.438],[-.419,.403],[-.233,.415]],[0xedffff,0xfffee1,0xfcfade,0xfffee1]);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3));
  g.setAttribute('color',new T.Float32BufferAttribute(cols,3));
  g.setAttribute('lobe',new T.Float32BufferAttribute(lobes,1));g.setIndex(indices);
  g.computeVertexNormals();return g;
}

export function createShoals(parent,variant=0,low=false,mode='wreck',solids=[]){
  let seed=185416+variant*517+(mode==='reef'?710:mode==='cave'?1331:0);
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const shoals=[[],[],[],[],[]],clock={value:0},nodes=[];
  // Course tables follow the seabed relief. Spread height changes over the
  // approach to a rock so the whole school banks around the obstruction.
  const N=96;
  function lane(k,count,reduced,L,X,Y,Z,A,B,start,travel,speed,width,corridor=false){
    const m=low?reduced:count,maxR=L*.78;
    const heights=new Float32Array(N);
    const turn=travel*speed/Math.max(A,B);
    const extra=width*.55+maxR+.33;
    for(let i=0;i<N;i++){
      const a=i*TAU/N,x=X+A*cos(a),z=Z+B*sin(a);
      let h=Y+.35*sin(a*2+variant);
      for(const b of solids){
        if(x<b[0]-extra||x>b[3]+extra||z<b[2]-extra||z>b[5]+extra)continue;
        if(corridor||h+extra<b[1])continue;
        h=Math.max(h,b[4]+extra);
      }
      heights[i]=h;
    }
    for(let i=0;i<N*2;i++){
      const j=i%N;
      heights[j]=Math.max(heights[j],heights[(j+N-1)%N]-.24);
      const p=N-j-1;
      heights[p]=Math.max(heights[p],heights[(p+1)%N]-.24);
    }
    for(let i=0;i<m;i++){
      const row=(i+.5)/m-.5;
      const radial=(random()-.5)*width;
      shoals[k].push({X,Y,Z,A:A+radial,B:B+radial,heights,turn,corridor,
        phase:start+row*2.2+(random()-.5)*.19,
        y:(random()-.5)*width*.71,f:random()*TAU,
        length:L*(.77+random()*.41),avoid:new T.Vector3(),old:new T.Vector3(),now:new T.Vector3(),forward:new T.Vector3()});
    }
  }
  const s=variant===1?-1:1,deep=mode==='cave',r=variant*.42;
  if(deep){
    // Sneak through the narrow opening, then reassemble in front of the cave.
    const mouth=[4.65,3.65,5.61][variant];
    lane(0,18,8,.343,.1,3.6,mouth+3.7,7.4,.7,1.57+r,-s,1.59,.71);
    lane(0,12,5,.421,0,6.64,-.1,11.76,10.16,4.08-r,s,1.72,1.59);
    lane(1,7,3,.312,-.13,1.93,0,1.24,7.9,1.4+r,-s,.75,.39,true);
    lane(1,7,3,.354,-.07,2.38,0,1.27,8.7,3.16+variant,s,.61,.48,true);
    lane(3,8,4,.469,.03,1.42,0,1.34,8.1,-.14+r,-s,.77,.5,true);
    lane(2,6,3,.521,.11,2.62,mouth+2.2,2.31,.61,1.34+r,-s,.76,.51);
    lane(4,4,2,.58,-.12,1.73,mouth+2.6,2.16,.61,2.09-r,s,.67,.61);
  }else{
    lane(0,18,8,.381,0,3.98,.1,8.8,6.3,1.67+r,-s,1.57,1.17);
    lane(0,12,5,.498,-2,6.23,-3,10.7,9.87,4.08-r,s,1.72,1.59);
    for(const side of [-1,1]){
      lane(1,7,3,.317,side*3.92,1.78,3.85,1.82,2.23,side*2+r,side*s,.63,.86);
      lane(3,4,2,.509,side*4.2,2.1,1.5,2.47,3.4,side*1.1-r,-side*s,.68,.97);
    }
    lane(2,6,3,.588,.12,2.99,1.33,5.89,4.04,1.3+r,-s,.82,.93);
    lane(4,4,2,.628,.26,2.61,-.72,5.16,4.59,2.09-r,s,.79,.97);
  }
  for(let k=0;k<shoals.length;k++){
    const school=shoals[k],g=shape(k,low),cycles=[];
    for(const p of school)cycles.push(p.f,7+random()*5, .75+random()*.39);
    g.setAttribute('cycle',new T.InstancedBufferAttribute(new Float32Array(cycles),3));
    const mat=new T.MeshPhongMaterial({vertexColors:true,side:T.DoubleSide,specular:0x435868,shininess:49});
    mat.onBeforeCompile=shader=>{
      shader.uniforms.swimClock=clock;shader.uniforms.species={value:k};shader.uniforms.fishHeight={value:kinds[k][1]};
      shader.vertexShader=vs+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n'+bend);
      shader.fragmentShader='varying vec4 skinPoint; varying vec2 waterMark; uniform float species, fishHeight;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+pigment);
    };
    mat.customProgramCacheKey=()=>'treasureShoals1';
    const mesh=new T.InstancedMesh(g,mat,school.length);
    mesh.frustumCulled=false;mesh.name='reef_'+kinds[k][0];mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    parent.add(mesh);nodes.push(mesh);
  }
  const dummy=new T.Object3D(),away=new T.Vector3();
  function at(p,a,out){
    const q=(a/TAU-Math.floor(a/TAU))*N,i=Math.floor(q),h=p.heights,f=q-i;
    const y0=h[(i+N-1)%N],y1=h[i],y2=h[(i+1)%N],y3=h[(i+2)%N];
    const y=.25*((1-f)*(y0+2*y1+y2)+f*(y1+2*y2+y3));
    out.set(p.X+p.A*cos(a),y+p.y+.091*sin(a*5+p.f),p.Z+p.B*sin(a));
  }
  let last=-1;
  function tick(t,eye){
    const dt=last<0||t-last>.5?0:Math.max(0,t-last);
    clock.value=t;last=t;
    for(let k=0;k<nodes.length;k++){
      const school=shoals[k],mesh=nodes[k];
      for(let j=0;j<school.length;j++){
        const p=school[j],a=p.phase+p.turn*t+.031*sin(.92*t+p.f);
        at(p,a,p.now);
        if(eye){
          away.subVectors(p.now,eye);const l=away.length();
          away.multiplyScalar(Math.min(1.27,Math.max(0,2.34-l)*.87)/Math.max(l,.01));
          p.avoid.lerp(away,dt?1-Math.exp(-dt*(l>2.34?2:6)):1);
          p.now.add(p.avoid);
        }
        const pos=p.now,e=p.length*.63;
        pos.y=Math.max(e+.3,pos.y);
        if(p.corridor){
          pos.x=Math.max(-1.64,Math.min(1.64,pos.x));
          pos.y=Math.min(2.98,Math.max(1.15,pos.y));
        }
        for(const b of solids){
          if(pos.x<b[0]-e||pos.x>b[3]+e||pos.z<b[2]-e||pos.z>b[5]+e||pos.y+e<b[1]||pos.y-e>b[4])continue;
          pos.y=pos.y<(b[1]+b[4])*.5&&b[1]>e*2+.3?b[1]-e-.005:b[4]+e+.005;
        }
        at(p,a+.034*Math.sign(p.turn),p.forward);
        const f=p.forward;
        if(dt>0)f.subVectors(pos,p.old); else f.sub(pos);
        p.old.copy(pos); dummy.position.copy(pos);
        const yaw=-Math.atan2(f.z,f.x),pitch=Math.max(-.7,Math.min(.7,Math.atan2(f.y,Math.hypot(f.z,f.x))));
        if(!dt){p.yaw=yaw;p.pitch=pitch;}
        const follow=1-Math.exp(-dt*10);
        p.yaw+=Math.atan2(sin(yaw-p.yaw),cos(yaw-p.yaw))*follow;
        p.pitch+=(pitch-p.pitch)*follow;
        dummy.rotation.set(.078*sin(p.f+t*2.1)+p.turn*.35,p.yaw,p.pitch,'YZX');
        dummy.scale.setScalar(p.length);dummy.updateMatrix();mesh.setMatrixAt(j,dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate=true;
    }
  }
  tick(0,null);
  return tick;
}
