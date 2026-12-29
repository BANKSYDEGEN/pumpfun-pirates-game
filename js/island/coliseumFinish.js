// The arena is split into three cullable groups and two shared decal batches.
// All pieces retain Kit transforms, bounds and editor ranges. There is no per-frame CPU update.
import * as T from 'three';
import { M } from './kit.js';
import { STREET_BOUNCE } from './courtFinish.js';
import { t2w, t2wYaw } from './coast.js';

// Enamel direction plates. The same atlas and geometry batch serves both
// sides of the four gates. The strings face the approaching player.
const legend=['COLISEUM','HILL STREET','FOUNTAIN PLAZA','CANNON HILL','FISH MARKET'];
function nameplates(low){
  const cv=document.createElement('canvas'),q=low ? .5:1;
  cv.width=1024*q;cv.height=1024*q;
  const g=cv.getContext('2d');g.scale(q,q);g.textAlign='center';g.textBaseline='middle';
  g.fillStyle='#191209';g.fillRect(0,0,1024,1024);
  for(const [i,label] of legend.entries()){
    const y=204*i+102;
    const field=g.createLinearGradient(0,y-93,0,y+93);
    field.addColorStop(0,i?'#184847':'#812827');
    field.addColorStop(1,i?'#071e23':'#3d0e19');
    g.fillStyle=field;g.fillRect(0,y-95,1024,190);
    for(const p of [8,19]){
      g.strokeStyle=p===8?'#efbd69':'#a57039';g.lineWidth=p===8?7:3;
      g.strokeRect(p,y-95+p,1024-p*2,190-2*p);
    }
    for(const x of [61,963]){
      g.save();g.translate(x,y);g.scale(.7,1.2);g.rotate(Math.PI/4);
      g.fillStyle='#ffdb89';g.fillRect(-20,-20,40,40);g.restore();
    }
    let n=123;
    do{g.font='bold '+n+'px Georgia,serif';n--;}while(n>45&&g.measureText(label).width>842);
    g.fillStyle='#170c04';g.fillText(label,512,y+10);
    g.fillStyle='#ffebae';g.fillText(label,512,y+4);
  }
  const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=low?4:8;tex.userData.shared=true;return tex;
}

const cache=new Map();
function maps(low,urls) {
  if(cache.has(low))return cache.get(low);
  const data={};
  cache.set(low,data);
  if(typeof Image==='undefined')return data;
  if(typeof document!=='undefined')data.signs={value:nameplates(low)};
  const loader=new T.TextureLoader();
  const suffix=low?'-low.webp':'.webp';
  for(const [type,url] of [['rock','assets/island/tex/coliseum'+suffix],['seal','assets/island/tex/coliseum-seal'+suffix],['mark','assets/skull_transparent.png']]){
    const ready=data[type+'Ready']={value:0};
    const tex=loader.load(urls?.[url]||url,()=>{ready.value=1;},undefined,()=>{ready.value=0;});
    if(type==='seal')tex.colorSpace=T.SRGBColorSpace;
    tex.anisotropy=low?1:4;tex.userData.shared=true;data[type]={value:tex};
  }
  return data;
}
const shared=`
varying vec3 aPos;
varying vec3 aN;
varying float am;
varying vec2 aUV;
`;
const fragment=`
uniform sampler2D rock,seal,mark,signs;
uniform float rockReady,sealReady,markReady;
vec3 tile(vec2 uv,vec2 cell) {
  // Mirrored tile edges keep horizontal courses aligned. Explicit gradients
  // prevent mip bleeding across the four unrelated atlas cells.
  vec2 grid=abs(fract(uv*.5)*2.-1.);
  vec2 dx=dFdx(uv)*.49,dy=dFdy(uv)*.49;
  vec2 pt=cell*.5+.005+grid*.49;
  vec3 rgb=textureGrad(rock,pt,dx,dy).rgb;
  return mix(vec3(.71),rgb,rockReady);
}
`;
function makeMaterial(tex,kind,low){
  const [ox,oz]=t2w(0,0),angle=t2wYaw(0);
  const m=new T.MeshStandardMaterial({color:0xffffff,roughness:kind==='seal'?.68:.89,
    metalness:kind==='seal'?.14:.014,vertexColors:true,side:T.DoubleSide});
  m.customProgramCacheKey=()=> 'port-coliseum-4-architecture-'+kind+(low?'Lo':'Hi');
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,tex);
    s.vertexShader='attribute float aMat;\n'+shared+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    aN=normal;am=aMat;aUV=uv;
    vec2 local=position.xz-vec2(${ox.toFixed(5)},${oz.toFixed(5)});
    aPos=vec3(dot(local,vec2(${Math.cos(angle).toFixed(7)},${(-Math.sin(angle)).toFixed(7)})),position.y-9.2,
               dot(local,vec2(${Math.sin(angle).toFixed(7)},${Math.cos(angle).toFixed(7)})));`);
    s.fragmentShader=shared+fragment+s.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec3 N=abs(normalize(aN)),p=aPos;
    vec2 uvA=(N.y>.64?p.xz:vec2(N.z>N.x?p.z:p.x,p.y));
    float relief=0.;
    float lightPool=0.;
    float tunnel=0.;

    `+(kind==='mark'?`
      if(am>31.5){
        float row=floor(am-31.5);
        vec2 pUV=vec2(aUV.x,1.-(row*204.+9.+186.*(1.-aUV.y))/1024.);
        vec3 face=texture2D(signs,pUV).rgb;
        diffuseColor.rgb=face*.38;
        totalEmissiveRadiance+=face*.85;
      }else{
      float ratio=abs(am);
      vec2 uvLogo=(aUV-.5)*vec2(max(1.,1./ratio),max(1.,ratio))/.73+.5;
      float bounds=max(abs(uvLogo.x-.5),abs(uvLogo.y-.5));
      float logo=texture2D(mark,clamp(uvLogo,0.,1.)).a*markReady*(1.-smoothstep(.493,.500,bounds));
      float b=min(min(aUV.x,1.-aUV.x),min(aUV.y,1.-aUV.y)*ratio);
      float aa=min(fwidth(b),.022);
      float edge=1.-smoothstep(.004,.009+aa,abs(b-.043));
      edge=max(edge,1.-smoothstep(.001,.005+aa,abs(b-.066)));
      edge*=1.-smoothstep(.009,.034,aa);
      vec3 fabric=tile(uvA*1.31,vec2(1.,1.));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.94,.66,.27),edge);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.,.899,.687),logo);
      diffuseColor.rgb*=.59+.49*fabric.r;
      relief=.07*fabric.r;
      totalEmissiveRadiance+=diffuseColor.rgb*.165;
      }
    `:kind==='seal'?`
      vec3 mosaic=texture2D(seal,aUV).rgb;
      diffuseColor.rgb*=mix(vec3(.37,.24,.12),mosaic,sealReady);
      totalEmissiveRadiance+=diffuseColor.rgb*.11;
      relief=dot(mosaic,vec3(.22,.26,.18));
    `:`
      vec2 cell=vec2(1.,1.);
      vec2 tc=uvA/2.28;
      if(am>10.5&&am<11.5){cell=vec2(0.,1.);tc=uvA/3.16;}
      if(am>9.5&&am<10.5){cell=vec2(1.,0.);tc=uvA/3.7+vec2(.197,.626);}
      if(am>7.5&&am<8.5){cell=vec2(0.);tc=uvA/5.45;}
      if(am>1.5&&am<2.5){tc*=vec2(.61,2.5);}
      vec3 grain=tile(tc,cell);
      float v=dot(grain,vec3(.24,.61,.15));
      float albedo=am>10.5?.69:(am>9.5?.57:am>7.5?.65:.725);
      vec3 texel=clamp(mix(vec3(v),grain,.30)/albedo,.19,1.59);
      relief=v*(am<1.? .12:am<4.? .39:am>7.5&&am<8.5?.36:1.);
      if(am>7.5&&am<8.5){
        vec3 macro=tile(mat2(.78,.62,-.62,.78)*tc*.31+3.117,vec2(0.));
        float grit=${low?'v':'tile(mat2(.37,.93,-.93,.37)*tc*1.91+2.37,vec2(0.)).g'};
        texel*=.41+.69*macro.g+.19*grit;
        texel*=mix(.75,1.,smoothstep(.36,.61,macro.g));
        texel*=mix(.78,1.,smoothstep(.0,3.8,abs(length((p.xz-vec2(61.,-136.))/vec2(1.,2.77))-14.8)));
        relief+=.24*grit;
        float scuff=length(p.xz-vec2(61.,-136.));
        texel*=1.-.18*exp(-abs(scuff-8.)*.95);
        float lane=length((p.xz-vec2(61.,-136.))/vec2(1.,2.77));
        float rake=sin((lane+macro.g*.23)*23.)*(1.-smoothstep(.056,.23,fwidth(lane)));
        float worn=smoothstep(14.93,16.42,lane)*(1.-smoothstep(17.27,18.93,lane));
        texel*=1.-worn*(.046+.054*rake);
      }
      if(am>1.5&&am<2.5){
        float fibres=sin(uvA.y*74.+grain.x*9.+sin(uvA.x*3.));
        texel*=.9+.1*fibres;
      }
      if(am<.5)texel=mix(vec3(1.),texel,.45);
      diffuseColor.rgb*=texel*texel;
      if(am>14.5&&am<15.5)totalEmissiveRadiance+=vec3(2.119,.818,.196);
      if(am>11.5&&am<12.5){
        diffuseColor.rgb=mix(diffuseColor.rgb,vColor.rgb,.62);
        totalEmissiveRadiance+=.184*diffuseColor.rgb;
      }
      if(am>16.5&&am<17.5){
        vec2 course=p.xz/vec2(1.24,.839);
        course.x+=.5*mod(floor(course.y),2.);
        vec2 seams=abs(fract(course)-.5);
        float edge=max(seams.x,seams.y);
        float blend=min(.069,fwidth(edge)*.5);
        float join=smoothstep(.481-blend,.497+blend,edge);
        diffuseColor.rgb*=vec3(.85,.914,.965)*(1.-.49*join);
        relief-=join*.21;
      }
    `)+`
      // Soft contact and vaulted-gallery bounce. One analytic row of sconces
      // replaces twelve live point lights and shadow casters.
      vec2 normBowl=abs((p.xz-vec2(61.,-136.))/vec2(27.,64.));
      float wall=pow(normBowl.x,2.7)+pow(normBowl.y,2.7);
      float edgeFade=smoothstep(.38,1.07,wall)*(1.-smoothstep(1.5,8.,p.y));
      vec2 hall=vec2(p.x-14.,abs(p.z+114.761));
      float streetFace=(1.-smoothstep(.45,3.2,abs(hall.x)))*(1.-smoothstep(4.9,5.5,hall.y));
      // The open gate is beyond the bowl. Keep the base contact but don't
      // lay the stands' shadow across the entire face of the stone arch.
      diffuseColor.rgb*=1.-${low?'.52':'.381'}*edgeFade*(1.-.88*streetFace);
      diffuseColor.rgb*=1.-.22*(1.-smoothstep(.0,.38,abs(p.y-2.29)))*(1.-N.y)*smoothstep(.58,.83,wall);
      if(am>10.5&&am<11.5){
        // Rain streaks underneath the courses and a stained waterline.
        float rain=${low?'.57':'tile(uvA*vec2(.48,.079),vec2(1.,1.)).g'};
        diffuseColor.rgb*=mix(vec3(.55,.64,.5),vec3(1.),smoothstep(.28,.71,rain));
      }
      if(streetFace>0.){
        ${STREET_BOUNCE}
        float base=.925-.11*clamp(p.z+114.761,-3.41,3.41);
        vec3 source=vec3(hall.x-.65,hall.y-2.65,p.y-2.76-base);
        float spill=1./(1.22+dot(source,source));
        float footing=mix(.60,1.,smoothstep(-.24,.95,p.y-base));
        vec3 reflected=streetFill+vec3(.71,.36,.14)*spill*mix(.48,1.,streetNight);
        totalEmissiveRadiance+=diffuseColor.rgb*streetFace*footing*reflected;
      }
      tunnel=smoothstep(-.2,2.8,hall.x)*(1.-smoothstep(20.,24.,hall.x))*(1.-smoothstep(3.31,3.9,hall.y))*(1.-smoothstep(6.8,8.25,p.y));
      if(tunnel>.001){
        float along=clamp(floor((hall.x-.65)/4.57+.5),0.,5.);
        float drop=(.925-.11*clamp(p.z+114.761,-3.41,3.41))*(1.-smoothstep(0.,21.,hall.x));
        vec3 d=vec3(hall.x-.65-4.57*along,hall.y-2.65,p.y-2.76-drop);
        lightPool=1./(.31+dot(d,d));
        diffuseColor.rgb*=mix(vec3(1.),vec3(${low?'.37,.39,.42':'.49,.48,.47'}),tunnel);
        // Pendant and paving inlay receiving light are confined to this gallery;
        // no change to the active wide plaza/bridge lamp shader.
        float pend=abs(mod(hall.x+1.568,8.872)-4.436);
        vec3 fromPendant=vec3(pend,hall.y,p.y-6.58);
        lightPool+=1.41/(.55+dot(fromPendant,fromPendant));
        float dial=1.-smoothstep(1.53,1.78,length(vec2(hall.x-11.74,hall.y)));
        if(p.y<1.38)totalEmissiveRadiance+=tunnel*dial*diffuseColor.rgb*.83;
        totalEmissiveRadiance+=tunnel*lightPool*vec3(1.73,.66,.135)*diffuseColor.rgb;
      }
    `);
    if(!low)s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`
      #include <normal_fragment_maps>
      vec3 dxA=dFdx(-vViewPosition),dyA=dFdy(-vViewPosition);
      vec3 iA=cross(dyA,normal),jA=cross(normal,dxA);
      float detA=dot(dxA,iA);
      vec3 gradA=(dFdx(relief)*iA+dFdy(relief)*jA)*sign(detA);
      normal=normalize(normal-.032*gradA/max(abs(detA),1e-7));`);
  };
  return m;
}

export function arenaFinish(o){
  const {k,low}=o;
  let part='bowl';
  const layer=(name,fn)=>k.visualSection?k.visualSection('coliseum_'+name,fn):fn();
  function W(kit,g,c,mat,m){
    if(!kit.visualSection)return o.W(kit,g,c,mat,m,false);
    return layer(part,()=>kit.add(g,c,{mat,m,outline:false}));
  }
  function flag(matrix,width,height,variant,fly=false){
    const seal=variant==='seal';
    let g;
    if(seal){
      g=new T.CircleGeometry(width*.5,low?48:96);
      if(width<10){
        const bezel=new T.CylinderGeometry(width*.519,width*.53,.068,low?32:56).rotateX(Math.PI*.5);
        W(k,bezel,0xbd904b,0,matrix.clone().multiply(M(0,0,-.043)));
      }
    }else{
      g=new T.PlaneGeometry(width,height,low?7:12,low?3:6);
      const v=g.attributes.position,uv=g.attributes.uv;
      for(let i=0;i<v.count;i++){
        const u=uv.getX(i),t=1-uv.getY(i);
        const ripple=(.062*Math.sin(19*u+1.8*t)+.028*Math.cos(35*u+1.2*t))*(.4+.6*t);
        const billow=.12*Math.sin(Math.PI*u)*Math.sin(Math.PI*t);
        if(fly)v.setXYZ(i,v.getX(i)-u*.12,v.getY(i)+u*(.17*Math.sin(6*u)-.1),u*.37*Math.sin(9*u+t));
        else v.setXYZ(i,v.getX(i),v.getY(i)+height*.126*Math.abs(u-.5)*2*Math.pow(t,6),.05+ripple+billow);
      }
      g.computeVertexNormals();
    }
    const type=seal?'seal':'mark';
    if(!k.visualSection)return;
    // Kit.add normally drops UVs. Retain only the UVs for the two art batches.
    g.setAttribute('arenaUV',g.attributes.uv);
    layer(type,()=>k.add(g,seal?0xffffff:variant==='green'?0x12594e:0x9c2423,{m:matrix,mat:height/width,outline:false}));
  }
  function plaque(matrix,width,height,row){
    if(!k.visualSection)return;
    const g=new T.PlaneGeometry(width,height);
    g.setAttribute('arenaUV',g.attributes.uv);
    layer('mark',()=>k.add(g,0xffffff,{m:matrix,mat:32+row,outline:false}));
  }
  return {...o,W,flag,plaque,lamps:[],part(key,fn){
    part=key;
    const old=k.ao;k.ao=null;
    try{k.detail('coli_'+key,fn);}finally{k.ao=old;}
  },attach(){
    const previous=k.finishBeds;
    k.finishBeds=group=>{
      previous?.(group);
      const tex=maps(!!low,o.arenaTextures);
      const stone=makeMaterial(tex,'masonry',low);
      for(const child of group.children){
        const key=child.userData.visualSection||'';
        if(!key.startsWith('coliseum_'))continue;
        const kind=key.slice('coliseum_'.length),g=child.geometry;
        if(g.attributes.arenaUV){
          g.setAttribute('uv',g.attributes.arenaUV);g.deleteAttribute('arenaUV');
          child.material=makeMaterial(tex,kind,low);
        }else child.material=stone;
        child.userData.noMerge=true;
        child.castShadow=child.receiveShadow=!low;
      }
    };
  }};
}
