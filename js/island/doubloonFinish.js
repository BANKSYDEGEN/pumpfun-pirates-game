import * as T from 'three';

// A local reflection model for the candlelit interiors. It is independent of
// the outdoor sun and requires neither cube probes nor shadow map renders.
export function finishMaterial(mat,low=false,attributes=false){
 const prev=mat.onBeforeCompile.bind(mat);
 const originalKey=mat.customProgramCacheKey();
 mat.customProgramCacheKey=()=>originalKey+'/doubloon/4/'+Number(low)+'/'+Number(attributes);
 mat.onBeforeCompile=(s,renderer)=>{
   prev(s,renderer);
   const common='\nvarying vec3 vDblP; varying vec3 vDblN; varying vec2 vDblM;\n';
   s.vertexShader=common+(attributes?'attribute vec2 trimKind;\n':'')+s.vertexShader;
   s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     vec4 dp = vec4(position,1.);
     vec3 dn = normal;
     #ifdef USE_INSTANCING
       dp = instanceMatrix*dp;
       dn = mat3(instanceMatrix)*dn;
     #endif
     vDblP=dp.xyz;
     vDblN=normalize(normalMatrix*dn);
     vDblM=${attributes?'trimKind':'vec2(0.)'};
   `);
   s.fragmentShader=common+`
     float dblHash(vec2 p){
       vec3 v=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
       v+=dot(v,v.yzx+33.33);
       return fract((v.x+v.y)*v.z);
     }
     float dblNoise(vec2 p){
       vec2 i=floor(p),u=fract(p);
       u=u*u*(3.-2.*u);
       return mix(mix(dblHash(i),dblHash(i+vec2(1.,0.)),u.x),
                  mix(dblHash(i+vec2(0.,1.)),dblHash(i+vec2(1.)),u.x),u.y);
     }
   `+s.fragmentShader;
   s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`
     #include <color_fragment>
     {
       vec3 base=diffuseColor.rgb;
       vec3 n=normalize(vDblN);
       vec3 pos=vDblP;
       vec2 uvw=pos.xz+vec2(.57,1.37)*pos.y;
       float metal=vDblM.x, lamp=max(0.,vDblM.y);
       ${attributes?'':'metal=smoothstep(0.1,0.45,base.r-base.b)*smoothstep(.14,.52,base.g);'}
       float grain=dblNoise(uvw*vec2(21.,6.));
       float scratch=sin(uvw.x*235.+grain*11.+sin(uvw.y*28.));
       float fine=dblHash(floor(uvw*340.))-.5;
       float fade=1.-smoothstep(.0007,.01,length(fwidth(uvw)));
       vec3 V;
       // Reconstruct the true viewing ray for both joined and instanced surfaces.
       V=normalize(-vDblEye);
       vec3 L=normalize(mat3(viewMatrix)*vec3(.42,1.,.31));
       vec3 H=normalize(V+L);
       float fres=pow(1.-clamp(dot(n,V),0.,1.),4.);
       vec3 c=base*(.89+.16*grain+fade*(.115*fine+.043*scratch));
       float key=pow(max(0.,dot(H,n)),mix(29.,81.,metal));
       vec3 reflected=reflect(-V,n);
       vec3 rd=vec3(dot(reflected,viewMatrix[0].xyz),dot(reflected,viewMatrix[1].xyz),dot(reflected,viewMatrix[2].xyz));
       float band=pow(max(0.,1.-abs(rd.y-.32)*2.7),3.);
       vec3 glow=vec3(1.,.71,.36)*(key*(.052+.6*metal)+metal*(.08+band*.58));
       ${low?'':`
       vec3 stripe=normalize(vec3(-.76,.46,.3));
       float windowLight=pow(max(dot(rd,stripe),0.),34.);
       glow+=vec3(.76,.86,1.)*windowLight*(.058+.42*metal);
       glow+=vec3(.84,.67,.46)*fres*(.055+.24*metal);
       `}
       ${attributes?`
       // World scale materials. Anisotropic wood, patterned silk, wool and
       // leather use one interpolator and share the existing batched draw.
       float type=-vDblM.y;
       float detail=1.-smoothstep(.01,.095,length(fwidth(uvw)));
       if(type>.5 && type<1.5){
         float rings=sin(uvw.x*24.+2.8*dblNoise(uvw*vec2(3.3,.65))+sin(uvw.y*2.));
         c*=vec3(1.08,1.,.94)*(.89+.16*grain+.059*rings*detail);
         glow*=.71;
       }else if(type>1.5 && type<2.5){
         float cut=pos.z*.96+pos.x*.38+grain*.042+dblNoise(pos.xz*1.7)*.45;
         float vein=abs(sin(cut*5.1));
         c*=.93+.09*grain;
         c=mix(c,c*vec3(.44,.42,.39),detail*(1.-smoothstep(.01,.19,vein)));
         glow+=vec3(.145,.097,.056)*(band*.28+key);
       }else if(type>2.5 && type<3.5){
         vec2 silk=vec2(pos.x+pos.z,pos.y)*vec2(2.35,1.52);
         vec2 ss=abs(fract(silk)-.5);
         float border=abs(ss.x+ss.y-.485);
         float leaf=abs(length(ss*vec2(1.6,.93))-.214);
         float inlay=1.-smoothstep(.012,.043,min(border,leaf));
         c*=1.+.18*detail*inlay;
         c+=vec3(.046,.022,.005)*inlay*detail;
         glow*=.31;
       }else if(type>3.5 && type<4.5){
         vec2 wool=pos.xz*vec2(1.7,1.26);
         vec2 d=abs(fract(wool)-.5);
         float thread=abs(d.x+d.y-.36);
         float motif=(1.-smoothstep(.012,.048,thread))+.44*(1.-smoothstep(.035,.16,length(d)));
         c*=vec3(1.08,.93,1.03)*(.86+.19*grain);
         c+=detail*(vec3(.091,.031,.008)*motif+vec3(.009,.004,.002)*fine);
         glow*=.17;
       }else if(type>4.5){
         c*=1.04+fine*.21*fade;
         glow*=.66+.25*grain;
       }
       if(pos.x< -8.4 && pos.y>2.54 && pos.z<6.41 && pos.y<11.87){
         vec2 a=pos.xz-vec2(-20.6,.46),b=pos.xz-vec2(-13.72,-7.75);
         vec2 h=pos.xz-vec2(-26.5,1.35),g=pos.xz-vec2(-15.,-17.62);
         float pool=min(min(dot(a,a),dot(h,h)),min(dot(b,b),dot(g,g)));
         c*=vec3(.84,.84,.9)+vec3(.58,.44,.26)/(1.+.25*pool);
         float rim=smoothstep(3.7,6.31,pos.z)*smoothstep(6.4,9.9,pos.y);
         c+=vec3(.13,.056,.015)*rim;
       }
       `:''}
       diffuseColor.rgb=mix(c+glow,base*1.34,lamp);
     }
   `);
   s.vertexShader='varying vec3 vDblEye;\n'+s.vertexShader.replace('#include <project_vertex>','#include <project_vertex>\n vDblEye=mvPosition.xyz;');
   s.fragmentShader='varying vec3 vDblEye;\n'+s.fragmentShader;
 };
 return mat;
}

// Detail resolves only at the table. A single atlas stores the weave, scuffs,
// double gold rule and the engraved house compass, with a smaller phone version.
const clothCache=new Map();
export function clothMap(low,burgundy=false){
 const k=Number(low)+2*Number(burgundy);
 if(clothCache.has(k))return clothCache.get(k);
 const c=globalThis.document?.createElement?.('canvas'),g=c?.getContext?.('2d');
 if(!g?.createImageData)return null;
 const w=c.width=low?512:1024,h=c.height=w/2;
 const img=g.createImageData(w,h);
 let seed=719;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   seed=(1664525*seed+1013904223)>>>0;
   const u=x/w-.5,v=y/h-.5,i=(y*w+x)*4;
   const n=(seed/4294967296-.5)*16+((x+y)%3-1)*3;
   const value=1.08-.40*Math.pow(4*u*u+4*v*v,1.58)+.035*Math.sin(u*17+v*2)+.04*Math.cos(u*36-v*15);
   const rgb=burgundy?[97,33,40]:[18,86,71];
   for(let j=0;j<3;j++)img.data[i+j]=rgb[j]*value+n;
   img.data[i+3]=255;
 }
 g.putImageData(img,0,0);
 g.scale(w/1024,h/512);g.translate(512,256);
 g.lineWidth=2;g.strokeStyle='#deb16a';
 for(const r of [230,236]){g.beginPath();g.ellipse(0,0,2*r,r,0,0,7);g.stroke();}
 g.fillStyle='#f8cf83';g.globalAlpha=.54;
 for(let i=0;i<40;i++){
   g.rotate(Math.PI/20);
   const r=i%10?i%5?53:81:103;
   g.beginPath();g.moveTo(-3,-32);g.lineTo(0,-r);g.lineTo(3,-32);g.fill();
 }
 g.globalAlpha=.72;
 for(const r of [26,31,76]){g.beginPath();g.arc(0,0,r,0,7);g.stroke();}
 g.font='bold 15px Georgia';g.textAlign='center';g.fillText('T H E   G O L D E N   D O U B L O O N',0,-124);
 g.font='13px Georgia';g.fillText('F I V E   C A R D   D R A W',0,131);
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=low?2:8;
 clothCache.set(k,map);return map;
}
export function dressPoker(group,x,z,height,low,red){
 const map=clothMap(low,red);
 if(!map)return;
 const face=new T.CircleGeometry(1,low?52:96);face.rotateX(-Math.PI/2);
 const felt=new T.Mesh(face,new T.MeshBasicMaterial({map}));
 felt.scale.set(1.658,1,.953);felt.position.set(x,height,z);group.add(felt);
 for(const [radius,tube,col,shine] of [[1.74,.091,0x421c16,0],[1.84,.012,0xb4863e,1],[1.637,.009,0xe7ba65,1]]){
    const geo=new T.TorusGeometry(radius,tube,low?8:16,low?60:112);geo.rotateX(-Math.PI/2);geo.scale(1,1,.60);
    const a=geo.attributes.position,cs=[],kind=[];
    for(let i=0;i<a.count;i++){
      const t=.71+.26*geo.attributes.normal.getY(i)+.10*Math.cos(a.getX(i)*7);
      cs.push(t,t,t);kind.push(shine,0);
    }
    geo.setAttribute('color',new T.Float32BufferAttribute(cs,3));geo.setAttribute('trimKind',new T.Float32BufferAttribute(kind,2));
    const rail=new T.Mesh(geo,finishMaterial(new T.MeshBasicMaterial({color:col,vertexColors:true}),low,true));
    rail.position.set(x,height-.046,z);group.add(rail);
 }
}
