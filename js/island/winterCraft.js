// The Midwinter regatta. One indexed trim mesh and one depth-tested glass /
// bloom mesh per street. All fittings are in local Foot metres, not pixels.
import * as T from 'three';

const palettes = {
  rainbow:[0xffbb48,0xff374e,0xffe4a0,0x12ebb0,0xffa949,0x55bdff,0xff4667,0xffde85,0x31e3b0,0xffefc1],
  warm:[0xffce6d,0xffe8a3,0xffb44d,0xffe9b4,0xffd478,0xffde89],
  ruby:[0xff2942,0xffdf9f,0xffc34e,0xff4854,0xffdf93,0x19d88e],
  ice:[0x8beaff,0xfff9e2,0x80bdff,0xd2faff,0xffdd84,0xb2eaff],
};
const brass=0xc48635, gilt=0xffdd84, fir=0x0e4638, iron=0x33261e;
const pi=Math.PI, tau=pi*2, UP=[0,1,0];
const add=(p,q,k=1)=>[p[0]+q[0]*k,p[1]+q[1]*k,p[2]+q[2]*k];
const lift=(p,y)=>[p[0],p[1]+y,p[2]];
const blend=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
const norm=p=>{const s=1/(Math.hypot(...p)||1);return [p[0]*s,p[1]*s,p[2]*s];};
const right=(a,b)=>norm([b[0]-a[0],0,b[2]-a[2]]);
const ink=new T.Color();
const paint=(data,at,color,shade=1)=>{
  data.p.push(...at);ink.setHex(color);
  data.c.push(ink.r*shade,ink.g*shade,ink.b*shade);
};

// The outer haze is additive, the glass core opaque. A minimum angular
// width keeps far strings legible on small screens. Each bulb has its own
// phase but remains lit, with a slow gold glint passing around the street.
export function winterMaterials(clock,low){
  const trim=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false});
  const glass=new T.ShaderMaterial({
    transparent:true,depthWrite:false,premultipliedAlpha:true,toneMapped:false,vertexColors:true,
    uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),uClock:clock,uReach:{value:low?155:248}},
    vertexShader:`
      uniform float uClock,uReach;
      attribute vec3 aLamp;
      varying vec2 vUv;
      varying vec3 vTint;
      varying vec3 vLight;
      #include <fog_pars_vertex>
      void main(){
        vec4 at=modelViewMatrix*vec4(position,1.);
        float d=length(at.xyz);
        float flare=pow(max(0.,cos(uClock*1.28-aLamp.y)),12.);
        float twinkle=.92+.08*sin(aLamp.y*11.68+uClock*2.04);
        float scale=max(aLamp.x*6.8,min(aLamp.x*14.,d*.0058));
        if(aLamp.z<0.){
          // Light on the pitched paving, drawn in the same batch. Scene
          // depth still masks the pool behind people, props and steps.
          vec2 ground=uv*aLamp.x;
          at=modelViewMatrix*vec4(position+vec3(ground.x,ground.x*aLamp.y,-ground.y),1.);
        }else{
          at.xy+=uv*scale;
          at.z+=aLamp.x*.4;
        }
        vec4 mvPosition=at;
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
        vLight=vec3((twinkle+flare*.23)*aLamp.z,flare,1.-smoothstep(uReach*.67,uReach,d));
        vUv=uv;vTint=color;
      }`,
    fragmentShader:`
      varying vec2 vUv;
      varying vec3 vTint;
      varying vec3 vLight;
      #include <common>
      #include <fog_pars_fragment>
      void main(){
        float r2=dot(vUv,vUv);
        if(r2>=1.)discard;
        float r=sqrt(r2);
        float edge=max(.016,min(.09,fwidth(r)));
        float lamp=1.-smoothstep(.139-edge,.139+edge,r);
        float fringe=(1.-r)*(1.-r)/(1.+16.*r2);
        float ray=max(0.,1.-min(abs(vUv.x),abs(vUv.y))*28.);
        float glint=vLight.y*ray*ray*(1.-r)*(1.-r);
        vec3 glass=mix(vTint,vec3(1.,.99,.94),.62*(1.-smoothstep(.01,.118,r)));
        vec3 rgb=glass*lamp + vTint*(.58*fringe+.29*glint)*vLight.x;
        if(vLight.x<0.){
          lamp=0.;
          rgb=vTint*.051*(1.-r2)*(1.-r2);
        }
        // Premultiplied bulb halos fade to transparent, not opaque fog discs.
        float clarity=vLight.z;
        #ifdef USE_FOG
          #ifdef FOG_EXP2
            clarity*=exp(-pow(fogDensity*vFogDepth,2.));
          #else
            clarity*=1.-smoothstep(fogNear,fogFar,vFogDepth);
          #endif
        #endif
        gl_FragColor=vec4(rgb*clarity,lamp*clarity);
        #include <colorspace_fragment>
      }`,
  });
  return {trim,glass};
}

export function createTrimmings(low=false){
  const solid={p:[],c:[],i:[]}, light={p:[],c:[],i:[],uv:[],data:[]};
  let serial=0;
  function triangle(a,b,c,col,s=1){
    const k=solid.p.length/3;
    paint(solid,a,col,s);paint(solid,b,col,s*.94);paint(solid,c,col,s*.82);
    solid.i.push(k,k+1,k+2);
  }
  // Closed rings give cable, ribbons and mounting hardware real depth when
  // viewed from the reverse direction, from above or directly underneath.
  function rod(a,b,r,col=iron,r1=r,sides=low?3:5){
    const dir=norm([b[0]-a[0],b[1]-a[1],b[2]-a[2]]);
    const u=norm(cross(dir,Math.abs(dir[1])<.9?UP:[1,0,0])), v=cross(dir,u);
    const n=solid.p.length/3;
    for(let i=0;i<sides;i++){
      const angle=tau*i/sides,axis=add(add([0,0,0],u,Math.cos(angle)),v,Math.sin(angle));
      const shade=.77+.22*axis[1]+.13*axis[2];
      paint(solid,add(a,axis,r),col,shade);
      paint(solid,add(b,axis,r1),col,shade);
      const p=n+2*i,q=n+2*((i+1)%sides);
      solid.i.push(p,p+1,q,q,p+1,q+1);
    }
  }
  function jewel(p,r,col){
    const mid=lift(p,r*.14);
    rod(lift(p,-r),mid,.001,col,r,6);
    rod(mid,lift(p,r),r,col,.001,6);
  }
  function bulb(at,col,r=.07,power=1,phase=serial*.49){
    const i=light.p.length/3;
    for(const [x,y] of [[-1,-1],[1,-1],[-1,1],[1,1]]){
      paint(light,at,col);light.uv.push(x,y);light.data.push(r,phase,power);
    }
    light.i.push(i,i+1,i+2,i+1,i+3,i+2);if(power>0)serial++;
  }
  function bow(p,u,size=.42){
    const out=cross(u,UP);
    for(const s of [-1,1]){
      const at=(x,y,z)=>add(lift(add(p,u,x*size*s),y*size),out,z*size);
      const a=at(.06,.02,0),d=at(.84,.55,0),e=at(1,-.14,0),m=at(.62,.19,.25);
      triangle(a,d,m,0xff4050);triangle(m,d,e,0xc80f31);triangle(m,e,a,0x981128);
      triangle(a,d,e,0xa50d2c,.61);
      const b=at(.17,-.11,0), c=at(.46,-.88,.12);
      triangle(a,b,c,0xe72037);triangle(a,c,at(.14,-1.15,.21),0xce1030);
      triangle(b,at(.67,-1.06,.07),c,0xb5112d);
      if(!low)rod(d,e,.011,brass);
    }
    jewel(p,size*.28,gilt);
  }
  function wreath(p,u=[1,0,0],r=.46){
    const at=(i,k=1)=>lift(add(p,u,r*k*Math.sin(tau*i/16)),r*k*Math.cos(tau*i/16));
    for(let i=0;i<16;i++){
      rod(at(i),at(i+1),r*.224,i%2?0x135543:fir,r*.24);
      triangle(at(i,.63),at(i+.6,1.45),at(i+1),0x348363);
      if(i%2===0)bulb(at(i,1.15),i%4?0xff244a:0xffda79,r*.1);
      else jewel(at(i,1.14),r*.127,i%4===1?0xec1339:0xdbab48);
    }
    bow(at(0),u,r*.81);
  }
  // A little ship's compass in hammered gold, alternating with the
  // six-armed, forked snow crystals above the cross street.
  function pendant(p,u,type,r=.51){
    const at=(a,k)=>lift(add(p,u,r*Math.sin(a)*k),r*Math.cos(a)*k);
    const ice=type==='flake',n=ice?6:8,col=ice?0xbfeaff:0xffd868;
    for(let i=0;i<n;i++){
      const a=tau*i/n, tip=at(a,ice||i%2===0?1:.66);
      if(ice){
        rod(p,tip,.022,col,.015,4);
        for(const s of [-1,1])rod(at(a,.54),at(a+.27*s,.81),.018,col,.012,3);
        rod(at(a,.34),at(a+tau/n,.34),.015,0x78bddd,.015,3);
      }else{
        const ridge=add(p,cross(u,UP),r*.135);
        triangle(ridge,at(a-pi/n,.32),tip,0xf49828);
        triangle(ridge,tip,at(a+pi/n,.32),0xffef9a);
      }
      bulb(tip,col,r*.067,.84);
    }
    bulb(p,ice?0xd8fbff:0xffd87d,r*.21,1.47);
  }
  function flag(p,u,i,w){
    const col=[0xb81d30,0x175b50,0xd59d35,0x993148,0x234b68][i%5];
    const edge=add(lift(p,-w*1.39),u,Math.sin(i*18.4)*w*.22);
    const ridge=add(lift(p,-w*.6),cross(u,UP),w*.137);
    for(const s of [1,-1]){
      const corner=add(p,u,s*w*.5);
      triangle(corner,ridge,edge,col,s>0?.91:1.16);triangle(p,corner,ridge,col,.88);
      if(!low)triangle(corner,blend(corner,p,.105),edge,0xd8ad55);
    }
  }
  function string(a,b,{sag=.58,spacing=.61,palette='warm',pine=false,icicles=false,flags=false,pendant:design=null}={}){
    const L=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    if(!(L>.01))return;
    const u=right(a,b), normal=cross(u,UP), colors=palettes[palette]||palettes.warm;
    const point=t=>lift(blend(a,b,t),-4*t*(1-t)*sag);
    const n=Math.max(2,Math.round(L/spacing)), parts=Math.max(4,Math.min(30,Math.ceil(L/(low?1.22:.82))));
    const top=t=>lift(point(t),2.94*t*(1-t));
    for(let i=0;i<parts;i++){
      const p=point(i/parts),q=point((i+1)/parts);
      rod(p,q,pine?.077:.018,pine?fir:iron);
      if(flags)rod(top(i/parts),top((i+1)/parts),.015,iron);
    }
    if(flags){
      const count=Math.floor(L/.87);
      for(let i=0;i<count;i++){
        const t=(i+.5)/count;
        if(t>.135&&t<.865)flag(top(t),u,i,.43);
      }
    }
    if(pine){
      const k=Math.ceil(L/(low?.29:.156));
      for(let i=0;i<k;i++){
        const q=point((i+.5)/k),r=add(q,u,-.14),h=add(q,u,.17);
        for(const s of [-1,1]){
          const tip=add(lift(q,-.10+.09*Math.sin(i*7.1+s)),normal,s*(.17+.07*Math.cos(i*23)));
          triangle(r,tip,lift(h,.06),i%2?0x1c6346:0x144e3b);
          triangle(lift(r,.06),add(lift(q,.084),normal,s*.11),lift(h,.05),i%3?0xc1ddea:0xf4fafc);
          if(!low)triangle(r,add(lift(h,-.21),normal,.095*s),tip,0x2a7650);
        }
      }
    }
    const phase=serial*.113;
    for(let i=0;i<n;i++){
      const t=(i+.5)/n,p=point(t);
      const d=pine?.16:.092;
      const q=lift(p,-d);
      if(!low||spacing>.7)rod(p,lift(q,.021),.021,brass,.035,4);
      bulb(q,colors[i%colors.length],pine?.059:.086,pine?.68:1,phase+i*.37);
      if(pine && i%3===1 && !low){
        const knot=point((i+.84)/n);
        rod(knot,lift(knot,-.19),.012,brass);
        jewel(lift(knot,-.24),.094,i%2?0xe62238:0xffc257);
      }
      if(icicles && i%2===0){
        const a=point((i+.93)/n), h=(.26+.34*(.5+.5*Math.sin(i*8.17+phase)));
        rod(a,lift(a,-h),.034,0xadd8e8,.006,3);
        bulb(lift(a,-h),i%4?0xd8f9ff:0xffecad,.046,.82);
      }
    }
    if(design){
      const m=point(.5),r=Math.min(.59,L*.049);
      rod(m,lift(m,-.31),.014,brass);
      pendant(lift(m,-r-.31),u,design,r);
    }
  }
  function finish(id,materials){
    const group=new T.Group();group.name='winter_'+id;
    for(const src of [solid,light]){
      if(!src.i.length)continue;
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(src.p,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(src.c,3));
      if(src===light){
        geo.setAttribute('uv',new T.Float32BufferAttribute(src.uv,2));
        geo.setAttribute('aLamp',new T.Float32BufferAttribute(src.data,3));
      }
      geo.setIndex(src.i);
      geo.computeBoundingSphere();geo.boundingSphere.radius+=1.25;
      const mesh=new T.Mesh(geo,src===light?materials.glass:materials.trim);
      mesh.name=group.name+(src===light?'_lamps':'_trim');
      mesh.userData.noMerge=true;mesh.matrixAutoUpdate=false;mesh.renderOrder=src===light?3:0;
      group.add(mesh);
    }
    group.userData.bulbs=serial;
    return group;
  }
  return {rod,string,bulb,wreath,bow,pendant,triangle,finish,
    pool:(p,r,grade)=>bulb(p,0xffb658,r,-1,grade)};
}
