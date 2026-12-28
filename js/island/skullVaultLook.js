// One small repeatable field for rough stone, bronze wear, timber and dust.
// The tile is generated on first approach. No image downloads or shadow maps.
import * as THREE from 'three';

function grainTexture(low) {
  const n=low?128:256, data=new Uint8Array(n*n*4), field=new Float32Array(n*n);
  let seed=751;
  for(let i=0;i<field.length;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    field[i]=seed/4294967296;
  }
  function at(x,y,w){
    const u=x*w,v=y*w,i=Math.floor(u),j=Math.floor(v),a=u-i,b=v-j;
    const f=a*a*(3-2*a),g=b*b*(3-2*b);
    const x0=i&(w-1),x1=(i+1)&(w-1),y0=(j&(w-1))*n,y1=((j+1)&(w-1))*n;
    return (1-g)*((1-f)*field[x0+y0]+f*field[x1+y0])+g*((1-f)*field[x0+y1]+f*field[x1+y1]);
  }
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k+=4){
    const u=i/n,v=j/n,a=at(u,v,4),b=at(u,v,8),c=at(u,v,16),d=at(u,v,32),e=at(u,v,64),f=field[k>>2];
    const s=at(u+.08*c+.02*e,v+.13*b+.03*d,8);
    data[k]=255*(a*.30+b*.17+c*.18+d*.15+e*.12+f*.08);
    data[k+1]=255*(1-Math.abs(2*s-1));
    data[k+2]=255*(d*.36+e*.34+f*.30);
    data[k+3]=255*(f*.6+e*.4);
  }
  const t=new THREE.DataTexture(data,n,n);
  t.wrapS=t.wrapT=THREE.RepeatWrapping;
  t.generateMipmaps=true;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.needsUpdate=true;
  return t;
}

export const surfaces={rock:0,wood:1,gold:2,metal:3,cloth:4,rope:5,bone:6,ember:7,jade:8,gem:9,paving:10,bed:11};
export function vaultMaterial(low,uTime,origin){
  return new THREE.ShaderMaterial({
    name:'Skull Cave • lamplight',vertexColors:true,side:THREE.DoubleSide,
    uniforms:{uTime,uOrigin:{value:new THREE.Vector3(origin.x,origin.y,origin.z)},tStone:{value:grainTexture(low)}},defines:low?{LIGHTWEIGHT:1}:{},
    vertexShader:`
      uniform vec3 uOrigin;
      attribute float aSurface;
      #ifdef LOWER_GALLERY
        attribute float aClearance;
        varying float floorDistance;
      #endif
      varying vec3 p, n, eye, pigment;
      varying float kind;
      void main(){
        #ifdef LOWER_GALLERY
          floorDistance=aClearance;
        #endif
        kind=aSurface; p=position; n=normal; pigment=color;
        // Rigid, uniformly scaled group. Keep all lighting in cave-local space.
        eye=(cameraPosition-(modelMatrix*vec4(position,1.)).xyz)*mat3(modelMatrix);
        if(kind>=16.){
          // The selectable altar belongs to the world-space Kit batch.
          vec3 basis=vec3(-1.,1.,-1.);
          kind-=16.;p=(position-uOrigin)*basis;n*=basis;eye*=basis;
        }
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D tStone;
      #ifdef LOWER_GALLERY
        uniform vec4 uSeams[10];
        varying float floorDistance;
      #endif
      uniform float uTime;
      varying vec3 p, n, eye, pigment;
      varying float kind;
      const float pi=3.14159265;
      float sat(float v){return clamp(v,0.,1.);}
      float line(float x,float size,float aa){return 1.-smoothstep(size-aa,size+aa,abs(x));}
      float cell(vec2 q){return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.545);}
      vec4 grain(vec3 q,vec3 w){
        #ifdef LIGHTWEIGHT
          return texture2D(tStone,w.y>.5?q.xz:(w.x>w.z?q.zy:q.xy));
        #else
          return texture2D(tStone,q.zy)*w.x+texture2D(tStone,q.xz)*w.y+texture2D(tStone,q.xy)*w.z;
        #endif
      }
      // Alternating split points of a mariner's rose. The tips point down the
      // aisle and the longest one is aimed at the 21 sockets.
      void rose(inout vec3 base,inout float metal,vec2 q,float aa,float wear){
        float r=length(q),a=atan(q.x,-q.y+.00001),stepA=pi*.25;
        if(r>2.87)return;
        float b=mod(a+.5*stepA,stepA)-.5*stepA;
        float longArm=step(.71,abs(cos(a*2.)));
        float tip=mix(1.58,2.21,longArm);
        float d=r*abs(sin(b))-.39*(1.-r*cos(b)/tip);
        float leaf=1.-smoothstep(-aa,aa,d);
        float inset=line(d,.024,aa),star=line(r,2.73,aa);
        float compass=line(r-2.67,.034,aa)+line(r-2.49,.013,aa)+line(r-2.27,.018,aa);
        float needle=abs(fract(a*(36./pi)+.5)-.5);
        compass+=line(needle,.073,aa*3.)*line(r-2.383,.076,aa);
        compass+=line(r-1.91,.016,aa)+line(r-1.817,.013,aa);
        compass+=line(r-.53,.028,aa)+line(r-.35,.014,aa)+line(r,.16,aa);
        float brass=sat(leaf*.89+inset+compass)*smoothstep(.02,.24,wear);
        base=mix(base,vec3(.028,.061,.069),.61*star);
        vec3 alloy=mix(vec3(.39,.15,.032),vec3(.96,.61,.21),max(step(0.,b),sat(compass+inset)));
        base=mix(base,alloy*(.30+.66*wear),brass);metal=brass*.52;
      }
      vec3 N,V,light,spec;
      float gloss;
      void lamp(vec3 at,vec3 rgb,float radius){
        vec3 delta=at-p;
        float d2=dot(delta,delta)+.0001;
        // Outside radius the old attenuation (and both light contributions)
        // was exactly zero. Skip normalization and specular work there.
        if(d2>=radius*radius)return;
        vec3 L=delta*inversesqrt(d2);
        float att=max(0.,1.-d2/(radius*radius));
        vec3 power=rgb*att*att/(.85+d2);
        light+=power*(.119+.881*max(0.,dot(N,L)));
        #ifndef LIGHTWEIGHT
          spec+=power*pow(sat(dot(normalize(L+V),N)),gloss);
        #endif
      }
      void main(){
        V=normalize(eye);N=normalize(n);
        if(dot(N,V)<0.)N=-N;
        vec3 w=pow(abs(N),vec3(4.));w/=max(.0001,w.x+w.y+w.z);
        float id=floor(kind+.5);
        bool stone=id==0.||id>9.5,planks=id==1.;
        vec3 q=p*.367;
        if(planks)q*=vec3(.46,3.5,1.25);
        vec4 grainA=grain(q,w);
        vec4 g=grain(q*3.71+grainA.r*.057,w);
        float fleck=g.b-.5;
        float ridges=grainA.g*.58+g.g*.42;
        float sediment=p.y*.93+.13*p.z+.07*p.x+.79*grainA.r+.24*g.r;
        float split=smoothstep(.76,.96,ridges);
        float seam=1.-smoothstep(.001,.035,abs(fract(sediment)-.5));
        float textureH=(grainA.r-.5)*.78+(g.r-.5)*.54+fleck*.23-ridges*.133-.17*split;
        float ao=1.,wet=0.,metal=0.;
        vec3 base=pigment;
        float pixel=clamp(length(fwidth(p))*.36,.001,.041);
        if(stone){
          float band=w.y>.6?0.:seam;
          textureH-=band*.14;
          base=mix(base*vec3(.72,.91,.98),base*vec3(1.15,1.02,.87),smoothstep(.12,.81,g.r));
          base*=max(.16,1.08+textureH*2.32-.21*band-.18*split);
          wet=smoothstep(.31,.71,grainA.r+fleck*.2);
          if(id==10.){
            vec2 stoneUV=(p.xz+vec2(0.,.2))*vec2(.75,1.045);
            stoneUV.x+=.5*mod(floor(stoneUV.y),2.);
            vec2 gap=.5-abs(fract(stoneUV)-.5);
            float grout=1.-smoothstep(.004-pixel,.013+pixel,min(gap.x,gap.y)+.011*fleck);
            textureH-=grout*.14;
            base*=mix(.73,1.21,cell(floor(stoneUV)))*(1.-grout*.74);
            rose(base,metal,p.xz+vec2(0.,3.57),pixel,g.r);
            ao*=.45+.55*smoothstep(0.,.88,min(6.5-abs(p.x),p.z+12.50));
            ao*=.27+.73*smoothstep(.09,.94,length(max(abs(p.xz-vec2(4.75,-10.4))-vec2(1.00,1.02),0.)));
            float posts=length(vec2(abs(p.x)-5.85,min(abs(p.z-1.5),abs(p.z+5.98))));
            ao*=.31+.69*smoothstep(.43,1.58,posts);
            ao*=.27+.73*smoothstep(.25,1.15,length(vec2(abs(p.x)-4.,p.z+6.)));
          }
        }else{
          if(id==2.||id==3.||id==9.)metal=id==3.?.66:1.;
          if(planks){
            float vein=sin(28.*grainA.r+50.*g.r+43.*p.y+4.*fleck);
            base*=max(.25,1.+1.7*textureH+.14*vein);
            textureH=textureH*.42+.024*vein;
          }else{
            base*=.97+textureH*(id==6.?1.13:.64)+fleck*.21;
            textureH*=mix(.26,.055,metal);
          }
        }
        if(id==4.){
          vec2 f=vec2(abs(p.x)-4.06,p.y-5.22);
          float a=atan(f.x,f.y+.0001),r=length(f);
          float b=mod(a+pi*.125,pi*.25)-pi*.125;
          float star=abs(r*sin(b))-.073*(1.-r*cos(b)/mix(.295,.54,step(.7,abs(cos(2.*a)))));
          float thread=line(r-.37,.011,pixel)+line(r-.405,.006,pixel)+line(abs(f.x)-.708,.018,pixel);
          thread+=1.-smoothstep(-pixel,pixel,star);
          thread+=line(f.x,.019,pixel)*line(f.y,.86,pixel);
          float weave=.83+.15*sin(p.y*249.)+.14*sin(p.x*317.)+fleck;
          base=mix(base,vec3(.85,.49,.14),sat(thread))*weave;
          base*=.89+.26*sin(12.*f.x+1.36-f.y);
        }
        #ifndef LIGHTWEIGHT
          // Surface-gradient perturbation tracks seams continuously across projections.
          vec3 dx=dFdx(p),dy=dFdy(p);
          vec3 S=cross(dy,N),T=cross(N,dx);
          float det=dot(dx,S);
          vec3 grad=(dFdx(textureH)*S+dFdy(textureH)*T)*sign(det)/max(abs(det),1e-7);
          N=normalize(N-grad*min(.037,.63/max(length(grad),.001)));
        #endif
        float fres=pow(1.-sat(dot(N,V)),3.);
        gloss=mix(16.,79.,metal);
        #ifdef LOWER_GALLERY
          float yBed=floorDistance;
        #else
          float yBed=p.y-min(0.,.29*(p.z+12.46));
        #endif
        if(id<9.5)ao*=.29+.71*smoothstep(.04,.79,yBed);
        // Soft contact and occlusion behind the props. Baked in local space
        // so that even the phone path needs no shadow render passes.
        if(p.z> -12.52){
          if(id==10.){
            vec2 a=vec2(abs(p.x),p.z);
            float rim=length(max(abs(a-vec2(.0,-11.75))-vec2(1.30,.65),0.));
            ao*=.18+.82*smoothstep(.0,.67,rim);
            ao*=.26+.74*smoothstep(.11,1.10,length(a-vec2(2.6,-11.8)));
            ao*=.24+.76*smoothstep(.12,1.06,length(a-vec2(6.,-2.11)));
            ao*=.17+.83*smoothstep(.0,.18,abs(length(a-vec2(4.,-6.))-.13));

          }
          if(id==0.){
            float wall=smoothstep(5.71,6.36,abs(p.x));
            float rib=min(abs(p.z-1.5),abs(p.z+5.98));
            ao*=1.-.75*wall*(1.-smoothstep(.20,.98,rib));
            ao*=1.-.59*wall*smoothstep(4.74,7.02,p.y);
            ao*=1.-.66*smoothstep(12.23,12.55,-p.z)*(1.-smoothstep(1.82,2.53,abs(p.x)));
          }
        }else if(id==11.){
          ao*=.48+.52*smoothstep(.04,.69,length(p.xz-vec2(6.87,-39.17)));
        }
        light=vec3(.034,.066,.082)*(.77+.37*N.y);spec=vec3(0.);
        float flick=1.+.045*sin(7.8*uTime)+.027*sin(14.1*uTime+.9);
        vec3 fire=vec3(1.,.335,.068)*flick;
        vec3 pool=vec3(.035,.58,.76);
        #ifdef LOWER_GALLERY
        // Only local lamps, the jade seams and daylight at each mouth.
        for(int i=0;i<10;i++){
          vec4 s=uSeams[i];
          #ifdef WATERFALL_HALL
          if(s.w>1.5)lamp(s.xyz,vec3(12.,33.,38.),15.);
          else if(s.w>0.)lamp(s.xyz,fire*17.,11.6);
          else lamp(s.xyz,pool*14.,9.);
          #else
          if(s.w>1.5)lamp(s.xyz,vec3(24.,33.,38.),12.);
          else if(s.w>0.)lamp(s.xyz,fire*9.3,8.2);
          else lamp(s.xyz,pool*8.6,7.7);
          #endif
        }
        #else
        if(p.z>-18.){
          lamp(vec3(0.,4.5,5.8),vec3(13.,19.,23.),19.);
          lamp(vec3(0.,5.,-3.),vec3(1.,3.8,5.45),11.);
          lamp(vec3(-4.,2.82,-6.),fire*10.8,8.5);
          lamp(vec3( 4.,2.82,-6.),fire*10.8,8.5);
          lamp(vec3(2.6,2.87,-11.8),fire*6.3,6.);
          lamp(vec3(sign(p.x)*4.2,4.64,-10.07),fire*3.5,4.1);
          lamp(vec3(-1.45,4.87,-9.6),vec3(7.75,5.5,3.45),6.5);
          lamp(vec3(.0,1.82,-10.8),fire*2.25,3.95);
          lamp(vec3(4.42,1.62,-9.72),vec3(1.95,1.03,.246),3.56);
          lamp(vec3(sign(p.x)*5.82,1.39,-2.11),pool*3.2,5.4);
          lamp(vec3(-5.65,1.44,-10.69),pool*6.,5.25);
        }
        if(p.z< -10.){
          lamp(vec3(-5.48,.89,-17.6),fire*6.8,6.);
          lamp(vec3(-5.55,-1.91,-26.63),fire*6.8,6.);
          lamp(vec3(7.9,-1.86,-26.46),fire*6.8,6.);
          lamp(vec3(6.87,-5.57,-39.17),fire*6.8,6.);
          lamp(vec3(-1.,-1.17,-21.8),pool*9.,8.);
          lamp(vec3(-8.58,-4.42,-33.79),pool*7.,7.);
          lamp(vec3(3.78,-3.61,-31.29),pool*10.,7.);
          lamp(vec3(-3.55,-5.81,-39.78),pool*8.,7.);
          if(p.x< -11.){
            lamp(vec3(-17.5,-2.58,-29.83),fire*6.8,5.4);
            lamp(vec3(-22.9,-3.04,-27.62),fire*6.8,5.4);
            lamp(vec3(-25.,-2.54,-24.),vec3(13.,19.,22.),10.);
          }
        }
        #endif
        vec3 refl=reflect(-V,N);
        vec3 result=light*base*ao;
        vec3 tint=mix(vec3(1.),base,metal);
        result+=spec*tint*(.035+.17*wet+metal*1.9);
        result+=tint*(.022+.22*wet+metal)*(.18+fres)*vec3(.22,.37,.43);
        result+=metal*base*(.25+.36*refl.y+.31*abs(sin(6.*refl.x+3.*refl.z)));
        if(id==7.)result=base*2.75*flick+vec3(.36,.098,.006);
        if(id==8.)result=base*(.34+.55*N.y+.31*grainA.r)+vec3(.003,.066,.082)*fres*1.9+result*.56;
        if(id==9.)result+=base*.77;
        result*=.79+.21*ao;
        if(stone)result*=.88;${low?'':`
        // High-only stone finish: the existing sediment bands supply pale
        // calcite, while damp rock darkens and catches the existing light.
        // Use the generated grain and current floor distance; no new
        // texture lookup, lamp, trigonometry, geometry or route state.
        if(id==0.||id==11.){
          float mineral=(1.-smoothstep(.012,.095,abs(fract(sediment)-.5)))*(1.-w.y)*smoothstep(.26,.65,grainA.r);
          float damp=wet*(1.-smoothstep(.12,1.25,max(0.,yBed)))*smoothstep(.12,.80,N.y);
          result*=mix(vec3(1.),vec3(.52,.73,.88),damp*.90);
          result*=mix(vec3(1.),vec3(1.46,1.33,1.19),mineral*.76);
          result+=spec*tint*damp*vec3(.042,.085,.107);
        }`}
        if(id==0.||id==11.)result*=mix(.76,1.,smoothstep(.22,.95,grainA.r));
        if(id==2.)result=mix(result,result*vec3(1.,.76,.52),.25);
        result*=1./(1.+.24*result);
        result=pow(max(result,vec3(0.)),vec3(1.048));
        result=mix(max(result,vec3(.0)),vec3(.013,.037,.049),min(.31,.0068*length(eye)));
        gl_FragColor=vec4(result,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
}
