// Broken beds of limestone and sea-glass formations, hand-placed clear of the
// old walk limits. All helpers emit transformed local geometry for batching.
import * as THREE from 'three';
import { skullTunnelFloor as floor } from './skullCaveArt.js';

const TAU=Math.PI*2;
export function dressStone(emit,low,deep,tunnels,flames,part=null){
  let seed=deep?786:1996;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const rock=[0x756e66,0x615957,0x716d68,0x68635b,0x665c52];
  function relief(x,y,z,w,h,d,shape,lean=0){
    const segments=low?5:7, p=[],ix=[],angle=rand()*TAU;
    const ridges=Array.from({length:segments},()=>.78+.34*rand());
    shape.forEach(([a,r],j)=>{
      for(let i=0;i<segments;i++){
        const theta=angle+TAU*(i+.12*rand())/segments;
        const radial=r*ridges[i]*(.91+.15*rand());
        p.push(x+Math.cos(theta)*radial*w+lean*a,y+(a+rand()*.046)*h,z+Math.sin(theta)*radial*d);
        if(j){
          const b=(j-1)*segments+i,c=(j-1)*segments+(i+1)%segments;
          ix.push(b,b+segments,c,c,b+segments,c+segments);
        }
      }
    });
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setIndex(ix);
    g.computeVertexNormals();
    emit(g,rock[Math.floor(rand()*rock.length)],'rock');
  }
  const ledge=[[0,.05],[.19,.88],[.49,1],[.78,.87],[1,.04]];
  const finger=[[0,1],[.24,.76],[.55,.37],[.9,.13],[1,.014]];
  function teeth(x,y,z,h,r){
    relief(x,y,z,r,-h,r*.88,finger,r*(rand()-.5)*.6);
    if(!low){
      relief(x+r*.76,y,z+r*.14,r*.67,-h*.76,r*.71,finger);
      if(r>.42)relief(x-r*.55,y,z-r*.4,r*.53,-h*.61,r*.62,finger);
    }
  }
  function crystal(x,y,z,size){
    relief(x,y-.28,z,.55*size,.63,.68*size,ledge);
    const num=low?4:9;
    for(let j=0;j<num;j++){
      const a=j*2.4,r=j===0?0:.14+rand()*.32;
      const height=(1.32-r*1.91)*size, radius=(.061+height*.088)*size;
      const geo=new THREE.CylinderGeometry(radius*.82,radius,height,5,1,true).translate(0,height/2,0);
      const tip=new THREE.ConeGeometry(radius*.82,radius*1.62,5,1,true).translate(0,height+radius*.81,0);
      for(const g of [geo,tip]){
        g.rotateX(r*.96).rotateY(a).translate(x+Math.sin(a)*r*size,y+.083,z+Math.cos(a)*r*size);
        emit(g,g===tip?0x5abdab:[0x166473,0x299398,0x208292,0x34878e][j%4],'jade');
      }
    }
  }
  for(const [x,y,z] of flames){
    // Use the lamp anchor on the exit ramp, which has its own floor.
    const foot=deep?y-2.24:.035,H=y-foot-.23;
    const cyl=(rt,rb,h,v,c,k)=>emit(new THREE.CylinderGeometry(rt,rb,h,low?7:10,1,k==="wood").translate(x,foot+v,z),c,k);
    cyl(.235,.294,.3,.11,0x645d53,'rock');
    cyl(.13,.206,.32,.39,0x413c37,'metal');
    cyl(.066,.106,H-.49,(H+.43)/2,0x4e3626,'wood');
    for(const v of [.29,.55,H-.47,H-.30])cyl(.13,.145,.062,v,0xb78340,'gold');
    cyl(.34,.14,.244,H-.139,0x413129,'metal');
    cyl(.354,.348,.052,H-.03,0xc88e3e,'gold');
    cyl(.282,.28,.044,H+.005,0xff7319,'ember');
    for(let i=0;i<(low?4:7);i++){
      const m=i*TAU/(low?4:7);
      emit(new THREE.BoxGeometry(.042,.41,.05).rotateX(.54).rotateY(m)
        .translate(x+Math.sin(m)*.253,foot+H-.112,z+Math.cos(m)*.253),0x9b6f3d,'metal');
    }
  }
  if(part){
    if(part.hall){
      // Rooted ribs and scalloped shelves frame both routes around the
      // pearl chest. Keep every pendant above the camera's walking band.
      for(const sign of [-1,1]){
        for(const [i,[a,b,h]] of part.hall.rows.entries()){
          if(i>10)break;
          const x=sign<0?a[0]:b[0],z=a[2],gap=h*.34;
          const top=h-gap;
          relief(x+sign*.34,-.48,z,.82+rand()*.25,top+1.68,1.53,ledge,.16*sign);
          relief(x+sign*.17,top-1.31,z,1.46,2.71,1.8,ledge,-.62*sign);
          if(i%2===0)relief(x+sign*.29,-.47,z,.96,1.24,1.6,ledge);
          if(i>=2)teeth(x*.86,top+1.9,z,1.27+rand()*1.7,.29+rand()*.5);
          if(i>=4&&i<=9)teeth(x*.46,h-.13,z+.77,1.16+rand()*1.8,.32+rand()*.5);
        }
        relief(4.59*sign,-.31,-3.25,1.03,6.1,.81,ledge,.27*sign);
        relief(4.08*sign,3.65,-3.56,1.45,2.86,1.24,ledge,-.83*sign);
        teeth(2.91*sign,5.7,-3.16,1.51,.36);
      }
    }
    if(part.mine){
      const {rim,center}=part.mine;
      for(const [x,y,z] of rim.slice(1,-2)){
        relief(x,y-.22,z,.84,1.13,.8,ledge);
        relief(x,y+2.52,z,1.08,1.79,.94,ledge);
        teeth(x*.78+center[0]*.22,y+5.06,z*.78+center[2]*.22,1.12+rand()*.95,.47);
        if(!low)relief(x,y+1.57,z,.61,1.61,.63,ledge);
      }
    }
    if(part.hub){
      const [x,y,z]=part.hub;
      // Split bedding and pendants around the three door heads.
      for(const sign of [-1,1]){
        for(const i of [-1,1]){
          const a=x+sign*3.09,b=z+i*3.08;
          relief(a,y-.25,b,.61,3.94,.64,ledge);
          relief(a,y+2.65,b,1.05,1.55,.95,ledge);
          teeth(a-.68*sign,y+4.6,b-.52*i,1.48,.35);
        }
        for(let i=-2;i<=2;i++){
          relief(x+sign*3.97,y+3.24+.1*Math.cos(i),z+i,.81,1.42,.89,ledge);
          if(i%2)teeth(x+sign*3.74,y+4,z+i,.82,.22);
        }
        relief(x+sign*1.8,y+2.87,z-3.99,1.37,1.47,.98,ledge);
        teeth(x+sign*1.39,y+4.14,z-3.53,1.17,.31);
      }
    }
    for(const [x,y,z] of part.gems)crystal(x,y,z,.69+.19*rand());
    for(const [x,y,z] of part.teeth){
      teeth(x,y+3.99,z,1.02+rand()*.54,.33);
      relief(x,y+2.88,z,.64,1.25,.67,ledge);
      if(!low)relief(x,y-.19,z,.29,.43,.33,ledge);
    }
    return;
  }
  if(deep){
    // Mineral seams alternate with the lamps, so the two walks around the
    // pillar have different silhouettes. Stay inside the 42 cm rock margin.
    for(const [x,z,s] of [[-1,-23.47,.78],[-9.28,-33.68,.8],[2.24,-31.16,.76],[-4.93,-42.77,.8],[-2.48,-15,.63]]){
      crystal(x,floor(z),z,s);
    }
    for(const [x,z] of [[-5.65,-14.49],[-2.77,-16.4],[.87,-20.65],[-7.23,-20.56],[-10.2,-22.12],
      [-8.62,-39.1],[-5.63,-30.2],[-8.74,-33],[2.86,-27.2],[7.35,-24.4],[8.85,-29.3],[2.1,-32],[8.6,-37.9],[-12.74,-24.5]]){
      const y=floor(z);
      teeth(x,y+4.01,z,1.02+rand()*.67,.58);
      relief(x,y+2.47,z,1.08,1.52,.92,ledge);
    }
    return;
  }
  for(const side of [-1,1]){
    // Taper high on the walls so the vault reads as an excavated space.
    for(let i=0;i<10;i++){
      const z=-11.6+i*1.79;
      relief(side*6.73,2.31+rand()*.67,z,.74+rand()*.48,4.66,1.46,ledge,-side*.85);
      relief(side*6.06,5.08+rand()*.65,z,1.38+rand()*.8,2.54,1.51,ledge,-side*1.07);
      relief(side*6.85,-.64,z,.66+rand()*.23,3.7+rand()*1.35,1.36,ledge,side*.22);
      if(!low||i%2===0)teeth(side*(4+rand()*1.77),7.48,z,1.6+rand()*1.77,.21+rand()*.37);
    }
    for(let i=0;i<6;i++){
      const x=side*(.62+1.01*i);
      relief(x,5.78+rand()*.41,-12.81,1.39,1.8,1.36,ledge,side*.19);
      teeth(x,7.42,-10.3+rand()*.9,.93+rand()*1.51,.21+rand()*.26);
    }
    crystal(side*6.06,.035,-2.11,1.02);
    // Salvaged red sailcloth pinned to a spar in the rock. A split hem keeps
    // the left-hand arch readable. The field is embroidered in the shader.
    const X=side*4.06, Y=6.21, Z=-11.14;
    const cols=low?9:21, rows=low?4:9;
    const flag=new THREE.PlaneGeometry(1.58,2.25,cols,rows);
    const v=flag.attributes.position;
    for(let i=0;i<v.count;i++){
      const x=v.getX(i),t=(1.125-v.getY(i))/2.25;
      const fray=t===1?.074*Math.sin(i*31.8)+.072*Math.cos(i*5.831):0;
      const ripple=.057*Math.sin(11.82*x+t*2.3)+.029*Math.sin(21.87*x+t*3.62);
      v.setXYZ(i,X+x,Y-(2.45-.39*(1.-Math.abs(x)/.79)+fray)*t,
        Z+ripple*(.69+t*.81)+.105*Math.sin(t*Math.PI));
    }
    flag.computeVertexNormals();emit(flag,0x96251d,'cloth');
    emit(new THREE.CylinderGeometry(.061,.061,1.98,8).rotateZ(Math.PI/2).translate(X,Y,Z),0xa57843,'metal');
    for(const sign of [-1,1]){
      emit(new THREE.CylinderGeometry(.057,.075,1.88,6).rotateX(Math.PI/2).translate(X+sign*.885,Y,Z-.89),0x453933,'metal');
      emit(new THREE.IcosahedronGeometry(.103,0).translate(X+sign*.996,Y,Z),0xc79047,'gold');
    }
    // Small chips live at the foot of each wall.
    for(let i=0;i<(low?11:34);i++){
      const r=.036+rand()**2*.19;
      emit(new THREE.IcosahedronGeometry(r,0).scale(1.23,.61,.89).rotateY(rand()*TAU)
        .translate(side*(5.09+rand()*1.38),.037,-11.7+rand()*16.4),rock[i%5],'rock');
    }
  }
  crystal(-5.92,.035,-10.69,1.02);
  if(tunnels){
    // Dressed stones follow the rectangular rear opening. The keystone and
    // arch sit above player height. No pier narrows the mouth.
    const X=-4.10,Z=-12.35;
    for(const side of [-1,1])for(let j=0;j<5;j++){
      const w=side===1?.25:.46;
      emit(new THREE.BoxGeometry(w,.57,.68).translate(X+side*(1.63+w/2),.29+j*.582,Z),rock[(j+2)%5],'rock');
    }
    const voussoirs=low?9:15;
    for(let i=0;i<voussoirs;i++){
      const a=(i+.5)*Math.PI/voussoirs;
      const x=Math.cos(a)*1.78,y=2.88+.91*Math.sin(a);
      const length=Math.hypot(Math.sin(a)*1.78,Math.cos(a)*.91)*Math.PI/voussoirs;
      emit(new THREE.BoxGeometry(length*1.05,i===(voussoirs-1)/2?.6:.38,.71)
        .rotateZ(Math.atan2(-.91*Math.cos(a),1.78*Math.sin(a))).translate(X+x,y,Z),rock[i%5],'rock');
    }
    for(const side of [-1,1])relief(X+side*1.34,3.09,Z-.26,.78,2.6,.63,ledge);
  }
}

// Local, depth-tested glow. Single transparent batch for every lamp and
// wind-borne ember. The game's own buildFlames supplies the actual flames.
export function torchHaze(lamps,low,uTime){
  const p=[],uv=[],phases=[],ix=[];
  for(const [x,y,z] of lamps)for(let j=0;j<=(low?3:8);j++){
    const n=p.length/3;
    for(const [s,t] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      p.push(x,y,z);uv.push(s,t);phases.push(j*.36);
    }
    ix.push(n,n+1,n+2,n,n+2,n+3);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  g.setAttribute('aPhase',new THREE.Float32BufferAttribute(phases,1));g.setIndex(ix);
  const m=new THREE.ShaderMaterial({transparent:true,blending:THREE.AdditiveBlending,
    uniforms:{uTime},depthWrite:false,
    vertexShader:`
      uniform float uTime;
      attribute float aPhase;
      varying vec2 offset;
      varying float gain;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        float t=uTime+position.x*1.21+position.z;
        float size=1.48+.11*sin(9.1*t);
        gain=.36+.036*sin(t*12.);
        if(aPhase>.0){
          float k=fract(.63*t+aPhase+cos(aPhase)*.22);
          size=.008+.011*(1.-k);
          p.xy+=vec2((.12+.18*k)*sin(3.7*t+17.*aPhase),k*1.17);
          gain=(1.-k)*1.4;
        }
        p.xy+=uv*size;
        offset=uv;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 offset;
      varying float gain;
      void main(){
        float u=dot(offset,offset);
        float a=gain*max(0.,1.-u)/(1.+u*22.);
        gl_FragColor=vec4(1.,.49,.115,a);
      }`
  });
  const out=new THREE.Mesh(g,m);out.name='skull_firelight';out.renderOrder=5;out.userData.noMerge=true;
  return out;
}
