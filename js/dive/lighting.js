import * as T from 'three';
// Sample material grain and light depth in site space, so caustics stay
// attached to geometry while camera and ship move independently.
export function reefLight(atlas,uniforms){
 return new T.ShaderMaterial({
   name:'Sun through swell',side:T.DoubleSide,vertexColors:true,
   uniforms:{...uniforms,atlas:{value:atlas}},vertexShader:`
   uniform float tide;
   attribute vec2 reef;
   varying vec3 P,C;varying float K,Z;
   #include <common>
   #include <logdepthbuf_pars_vertex>
   void main(){
    vec3 p=position;
    float w=sin(p.x*.84+p.z*.49-tide*1.3);
    p.xz+=vec2(.15*w,.085*sin(.41*p.z+tide*1.75))*reef.x;
    C=color;K=reef.y;P=p;
    vec4 eye=modelViewMatrix*vec4(p,1.);
    Z=length(eye.xyz);gl_Position=projectionMatrix*eye;
    #include <logdepthbuf_vertex>
   }`,fragmentShader:`
   uniform float tide,loot;uniform sampler2D atlas;
   varying vec3 P,C;varying float K,Z;
   #include <common>
   #include <logdepthbuf_pars_fragment>
   float pool(vec2 uv){
      vec2 p=uv+.105*sin(uv.yx*3.15+tide*.37+sin(uv*.86+tide*.7));
      p+=sin(p.yx*1.64+tide*.84)*.24+.11*cos(p.yx*2.8-tide*.96);
      vec3 b=vec3(p.x, .51*p.x+.866*p.y, .51*p.x-.866*p.y);
      vec3 v=sin(3.15*b+vec3(.65,-.93,.52)*tide);
      float w=abs(dot(v,vec3(.55))+.23);
      return .95*exp(-18.*w)+.29*exp(-3.7*w);
   }
   float mask(vec2 uv,float y){
     float d=texture2D(atlas,uv).r*15.94-.5-y;
     return smoothstep(.08,.68,d);
   }
   void main(){
    #include <logdepthbuf_fragment>
    vec3 N=normalize(cross(dFdx(P),dFdy(P)));
    vec2 uv=P.xz-vec2(.43,.24)*P.y;
    vec2 u=.5+uv/44.;
    float shade=(mask(u,P.y)*2.+mask(u+.003,P.y)+mask(u-.003,P.y)+mask(u+vec2(.003,-.003),P.y)+mask(u+vec2(-.003,.003),P.y))/6.;
    vec2 tex=P.xz+P.y*vec2(.61,1.15);
    vec2 a=texture2D(atlas,tex*.035).gb,b=texture2D(atlas,tex*.198).gb;
    vec2 fine=texture2D(atlas,tex*.55).gb;
    float wet=.55+.52*a.x+.31*b.y+.18*(fine.x-.5);
    float sky=clamp(.65+.35*N.y,.18,1.);
    float caust=pool(uv*.91+vec2(.12,-.084)*tide)+.39*pool(uv*1.81+.056*tide);
    float hot=max(0.,dot(N,normalize(vec3(.43,1.,.24))));
    vec3 color=C;float nearChest=exp(-1.76*length(P-vec3(.0,.85,.25)));
    if(K>.5&&K<1.5){
      float ripple=P.z*12.+P.x*2.5+sin(P.x*1.68+P.z)*.95+sin(P.z*2.-P.x*.46)*2.2;
      float n=sin(ripple)+.36*sin(2.*ripple+.43);
      color*=.93+.085*n+.14*a.y+.14*(fine.y-.5);
      color*=.58+.42*smoothstep(.55,1.57,length(P.xz*vec2(.95,1.23)));
    }else if(K<.5){
      float grain=.85+.28*texture2D(atlas,vec2(tex.x*.017,P.y*.31+P.z*.22+.003*a.y)).b;
      color*=grain;
      color=mix(color,vec3(.035,.096,.052),.33*smoothstep(.53,.88,a.x*.73+b.x*.27)*max(.0,N.y));
    }
    if((K>.16&&K<.4)||(K>1.5&&K<2.5)){
       vec2 plank=vec2(P.x+.63*P.z,P.y*1.68+.02*a.y+.04*cos(P.x*3.+P.z*4.));
       float grain2=texture2D(atlas,plank*vec2(.018,.52)).g;
       color*=.62+.58*grain2+.17*sin(151.*plank.y+b.x*3.);
       color=mix(color,vec3(.023,.044,.025),.56*smoothstep(.69,.93,.55*a.y+.45*b.x));
    }
    float warm=clamp((K-1.1)*1.2,0.,1.);
    vec3 ambient=mix(vec3(.26,.51,.62),vec3(.51,.56,.61),warm);
    vec3 light=ambient*sky*(1.-.38*shade)+vec3(.93,1.48,1.47)*hot*(1.-.91*shade)*(.72+1.39*caust);
    color*=light*wet;
    color+=vec3(1.,.43,.07)*nearChest*(.28+loot*.65)*(.85+.12*sin(2.5*tide));
    if(K>1.5)color+=C*vec3(.59,.31,.12);
    if(K>2.5)color+=C*vec3(1.45,1.12,.39)*(.39+loot*.59)*(.46+.56*b.y);
    if(K>3.5)color=vec3(1.9,.83,.07)*(.21+loot*(1.35+.48*sin(3.*tide)));
    vec3 atten=exp(-vec3(.049,.018,.014)*max(Z-2.,0.));
    vec3 fog=mix(vec3(.004,.082,.124),vec3(.014,.29,.362),smoothstep(.0,14.,P.y));
    float haze=1.-exp(-Z*Z*.00185);
    gl_FragColor=vec4(mix(color*atten,fog,haze),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 });
}
export function upwell(parent,rand,low,uniforms){
 const g=new T.BufferGeometry(),b=[],s=[];
 const n=low?134:320;
 for(let i=0;i<n;i++){
    const cluster=i%23;
    const x=cluster===0?1.22:cluster===1?-5.2:cluster===2?6.1:(rand()-.5)*27;
    const z=cluster===0?.08:cluster===1?2.95:cluster===2?-3.3:(rand()-.5)*28;
    b.push(x,rand()*16.2,z);s.push(rand(),cluster<=2?1:0);
 }
 g.setAttribute('position',new T.Float32BufferAttribute(b,3));g.setAttribute('grain',new T.Float32BufferAttribute(s,2));
 const m=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,vertexShader:`
    uniform float tide;attribute vec2 grain;varying vec2 v;varying float f;
    void main(){
     vec3 p=position;v=grain;
     p.y=mod(p.y+tide*(.051+grain.y*.68+grain.x*.092),16.2);
     p.x+=.28*sin(p.y*1.62+tide*.89+grain.x)+.135*cos(p.z+.74*tide);
     p.z+=.23*cos(p.y+tide*.7+grain.x*3.);
     vec4 q=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*q;
     gl_PointSize=clamp((9.+12.*grain.x+grain.y*41.)/max(1.,-q.z),1.,13.);
     f=(1.-smoothstep(7.,21.,-q.z))*smoothstep(.26,2.,-q.z)*(.28+.14*sin(tide+p.x*7.));
    }`,fragmentShader:`
    varying vec2 v;varying float f;
    void main(){vec2 uv=gl_PointCoord-.5;float r=length(uv);
     float a=mix(1.-smoothstep(.02,.5,r),smoothstep(.26,.39,r)*(1.-smoothstep(.39,.5,r))+.93*(1.-smoothstep(.03,.14,length(uv+.17))),v.y);
     gl_FragColor=vec4(.6,.96,1.,a*f);}
    `});
 const dust=new T.Points(g,m);dust.name='Bubbles and suspended plankton';dust.frustumCulled=false;parent.add(dust);
 // Volumetric patches. An inclined sheet narrows as it reaches the surface.
 const buffers=[],coords=[],phases=[];
 for(let i=0;i<(low?6:12);i++){
   const x=i===0?-.1:(rand()-.5)*24,z=i===0?-.35:(rand()-.5)*22;
   const width=.48+rand()*2.5;
   for(const [l,h] of [[-1,0],[1,0],[-1,1],[1,0],[1,1],[-1,1]]){
     buffers.push(x+l*width*(1.-.63*h)+7*h,h*17,z+3.8*h+l*.28);coords.push(l,h);phases.push(i*1.6);
   }
 }
 const beam=new T.BufferGeometry();
 beam.setAttribute('position',new T.Float32BufferAttribute(buffers,3));beam.setAttribute('uv',new T.Float32BufferAttribute(coords,2));beam.setAttribute('ph',new T.Float32BufferAttribute(phases,1));
 const glow=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:`attribute float ph;varying vec2 v;varying float d,k;void main(){v=uv;k=ph;vec4 eye=modelViewMatrix*vec4(position,1.);d=-eye.z;gl_Position=projectionMatrix*eye;}`,
    fragmentShader:`uniform float tide;varying vec2 v;varying float d,k;void main(){
     float x=v.x+.064*cos(tide*.74+k+v.y*.72);float w=.55+.38*cos(x*5.7+k+tide*.69)+.085*sin(x*32.-tide);
     float a=(1.-smoothstep(.0,1.,abs(x)))*(.16+.19*v.y)*smoothstep(0.,.25,v.y)*smoothstep(.4,4.,d)*(1.-smoothstep(17.,27.,d))*w;
     gl_FragColor=vec4(.26,.91,1.,a);}`});
 glow.forceSinglePass=true;
 const sun=new T.Mesh(beam,glow);sun.name='Refracted sun shafts';parent.add(sun);
}
