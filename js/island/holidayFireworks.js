import * as T from 'three';
import {newYearTarget} from '../holidayCalendar.js';

const tau=2*Math.PI;
export function showSeconds(theme,now,phase,rehearsal=0,localNow=now){
  if(theme!=='newyear' && theme!=='july')return -1;
  if(rehearsal){
    const dt=(now-rehearsal)/1000;
    return dt>=0&&dt<25?dt:-1;
  }
  if(theme==='newyear'){
    // Real midnight takes priority even if the in-game sky is frozen at noon.
    const dt=(localNow-newYearTarget(localNow))/1000;
    if(dt>=-90 && dt<90)return dt>=0&&dt<25?dt:-1;
  }
  const t=(now%90000)/1000;
  return (phase>=.74||phase<.235) && t<25?t:-1;
}

// A single point batch for the nearest launch areas. The timeline analytically
// samples every comet and burst, so late arrivals see the same show.
export function createFireworkShow(parent,theme,low,sites){
  const rays=low?32:68, slots=low?5:8, trails=low?3:4, cap=low?2:4;
  const crystal=!low&&theme==='newyear';
  const colors=(theme==='july'?[0xff1434,0xf4faff,0x236cff,0xff2536,0x93d4ff]:
    crystal?[0xffc451,0x56daff,0xff69a6,0xa175ff,0xfff3c9,0x74e8bb,0xff934e]:
    [0xffc451,0x56daff,0xff69a6,0xa175ff,0xfff3c9]).map(x=>new T.Color(x));
  // Existing point slots already sample a short trajectory. Give its hot
  // leading bead a distinct colored shell, fading toward warmer spent
  // sparks behind it. Prepare every profile once, not per point per tick.
  const ember=crystal?new T.Color(0xe4a658):null;
  const profile=col=>[col,col.clone().lerp(ember,.09),col.clone().lerp(ember,.24),col.clone().lerp(ember,.43)];
  const styles=crystal?colors.map(profile):null;
  const comet=crystal?profile(new T.Color(0xffe6b5)):null;
  const near=[], size=cap*slots*rays*trails;
  let sparks=null,p,c;
  function init(){
    const geo=new T.BufferGeometry();
    p=new T.BufferAttribute(new Float32Array(3*size),3);
    c=new T.BufferAttribute(new Float32Array(3*size),3);
    geo.setAttribute('position',p.setUsage(T.DynamicDrawUsage));
    geo.setAttribute('color',c.setUsage(T.DynamicDrawUsage));
    const mat=new T.ShaderMaterial({
      transparent:true,depthWrite:false,blending:T.AdditiveBlending,premultipliedAlpha:true,vertexColors:true,toneMapped:false,
      vertexShader:`varying vec3 tint;
        void main(){
          vec4 p=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*p;
          gl_PointSize=clamp(595./max(8.,-p.z),3.,14.);
          tint=color*(1.-smoothstep(185.,340.,-p.z));
        }`,
      fragmentShader:crystal?`varying vec3 tint;
        void main(){
          vec2 uv=2.*gl_PointCoord-1.;
          float k=max(0.,1.-dot(uv,uv));
          float core=pow(k,18.);
          // Compact hot pearl at the center; a dimmer colored halo retains
          // the shell hue without washing the whole bead into white bloom.
          float hot=max(tint.r,max(tint.g,tint.b));
          vec3 glow=tint*(.135*k*k*k+1.02*core)+vec3(hot)*(.28*core);
          gl_FragColor=vec4(glow,0.);
          #include <colorspace_fragment>
        }`:`varying vec3 tint;
        void main(){
          vec2 uv=2.*gl_PointCoord-1.;
          float k=max(0.,1.-dot(uv,uv));
          vec3 glow=tint*(.11*k*k*k+1.45*pow(k,18.));
          gl_FragColor=vec4(glow,0.);
          #include <colorspace_fragment>
        }`
    });
    sparks=new T.Points(geo,mat);sparks.frustumCulled=false;
    sparks.name=theme+'_fireworks';sparks.renderOrder=5;parent.add(sparks);
  }
  function update(now,phase,rehearsal,camera,localNow=now){
    const seconds=showSeconds(theme,now,phase,rehearsal,localNow);
    if(sparks)sparks.visible=false;
    if(seconds<0){if(sparks)dispose();return;}
    near.length=0;
    for(const s of sites){
      s.distance=(s.x-camera.x)**2+(s.z-camera.z)**2;
      if(s.distance<(low?200:310)**2)near.push(s);
    }
    if(!near.length){if(sparks)dispose();return;}
    if(!sparks)init();
    if(near.length>cap)near.sort((a,b)=>a.distance-b.distance);
    let k=0;
    const interval=low?.64:.43;
    for(let index=0;index<Math.min(cap,near.length);index++){
      const site=near[index], clock=seconds-site.delay;
      const last=Math.floor(clock/interval);
      for(let id=last;id>=0 && id>last-slots;id--){
        if(id*interval>21.68 || (id%4===3 && clock<17))continue;
        const age=clock-id*interval, seed=site.seed+id, angle=seed*2.39996;
        const d=site.spread*(.68+.32*Math.sin(8*seed)**2);
        const x=site.x+Math.sin(angle)*d, z=site.z+Math.cos(angle)*d;
        const height=site.y+site.rise*(.85+.26*Math.cos(seed*4.1));
        const ring=seed%4===1, willow=seed%5===2;
        const color=colors[seed%colors.length];
        const colorStyle=crystal?styles[seed%colors.length]:null;
        const accentStyle=crystal?styles[(seed+1)%colors.length]:null;
        for(let i=0;i<rays;i++){
          const h=ring?.072*Math.cos(i*2):2*(i+.5)/rays-1;
          const w=Math.sqrt(1-h*h),spin=ring?i*tau/rays:i*2.39996+id;
          const ux=w*Math.cos(spin),uz=w*Math.sin(spin);
          const shade=i%8===0?colors[(seed+1)%colors.length]:color;
          const style=i%8===0?accentStyle:colorStyle;
          for(let j=0;j<trails;j++){
            const t=age-j*.051, u=t-(id===0?0:.83);
            if(t<0||u>2.32)continue;
            if(u<0&&i)break;
            const r=u<0?0:(1-Math.exp(-1.6*u))*site.radius*(ring?1:.9+.18*Math.sin(i*13.13));
            const rise=u<0?(height-site.y)*u/.83:(ring?uz*.94:h)*r-(willow?.39:.23)*site.radius*u*u;
            const v=(1-j/trails)*(1-Math.max(0,u)/2.32)**2*(j?1.09:2.25);
            p.setXYZ(k,x+ux*r, height+rise, z+(ring?h:uz)*r);
            const pigment=crystal?(u<0?comet[j]:style[j]):shade;
            c.setXYZ(k++,pigment.r*v,pigment.g*v,pigment.b*v);
          }
        }
      }
    }
    sparks.visible=k>0;sparks.geometry.setDrawRange(0,k);
    p.clearUpdateRanges();c.clearUpdateRanges();
    if(k){p.addUpdateRange(0,k*3);c.addUpdateRange(0,k*3);p.needsUpdate=c.needsUpdate=true;}
  }
  function dispose(){
    if(!sparks)return;
    sparks.removeFromParent();sparks.geometry.dispose();sparks.material.dispose();sparks=p=c=null;
  }
  return {update,dispose};
}
