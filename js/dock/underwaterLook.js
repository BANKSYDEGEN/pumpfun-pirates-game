import { Color, ShaderMaterial, BackSide, Mesh } from 'three';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const blend=(a,b,t)=>a+(b-a)*t;
export function createUnderwaterLook({scene,sky,ocean,hemi,sun,renderer}) {
  const originalFog=new Color(), originalHemi=new Color(),originalGround=new Color(),originalSun=new Color();
  const base=new Color(), mixed=new Color(), seaColor=new Color(0x307d93), lakeColor=new Color(0x427d72), riverColor=new Color(0x416f62);
  const deep=new Color(0x0c344c), light=new Color(0x84cbd2), bounced=new Color(0x245354), coolSun=new Color(0x51b1c4);
  const under=new WeakMap();
  let warming=new WeakSet(), ready=new WeakSet();
  let immersed=false,amount=0,lastX=0,lastZ=0,lastKind='';
  function underside(mesh,sea){
    let m=under.get(mesh.material);
    if(m)return m;
    const src=mesh.material,tint=new Color();
    // Native river/lagoon surfaces supply vW; the legacy freshwater mesh
    // supplies vP and has no fog varying. Keep the sea path unchanged.
    const p=sea?'vWorld':/\bvarying\s+vec3\s+vW\b/.test(src.vertexShader)?'vW':'vP';
    const hasFogDepth=sea||!!src.fog&&src.vertexShader.includes('<fog_vertex>');
    const viewDepth=hasFogDepth?'vFogDepth':'1.0/max(gl_FragCoord.w,.0001)';
    m=new ShaderMaterial({side:BackSide, depthWrite:false, transparent:true, forceSinglePass:true, fog:!sea,
      defines:src.defines, vertexShader:src.vertexShader,
      uniforms:{...src.uniforms,uUnderTint:{value:tint},uUnderClarity:{value:0},uCamDepth:{value:0}},
      fragmentShader:`uniform float uTime,uUnderClarity,uCamDepth; uniform vec3 uUnderTint;
      varying vec3 ${p}; ${hasFogDepth?'varying float vFogDepth;':''}
      void main(){
        float viewZ=${viewDepth};
        float up=uCamDepth/max(viewZ,.001), lim=smoothstep(.05,.73,up);
        vec2 q=${p}.xz;
        float rip=sin(q.x*1.28+q.y*.83+uTime*1.4)*sin(q.y*1.66-q.x*.49-uTime*.9);
        float haze=exp(-viewZ*viewZ*.004);
        vec3 col=uUnderTint*(1.0+haze*(.13+.48*lim+.12*rip));
        gl_FragColor=vec4(col,uUnderClarity*(.68+.24*lim));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`});
    under.set(src,m);return m;
  }
  function warm(sample,camera){
    if(!renderer?.compileAsync||!sample||typeof requestIdleCallback!=='function')return;
    const sea=sample.kind==='sea', mesh=sea?ocean:sample.freshWater;
    if(!mesh||sample.kind==='cove')return;
    const src=mesh.material;
    if(warming.has(src)||ready.has(src))return;
    warming.add(src);
    const readyForContext=ready, pendingForContext=warming;
    const submit=deadline=>{
      if(readyForContext!==ready)return;
      if(globalThis.document?.hidden||renderer.getContext().isContextLost()){warming.delete(src);return;}
      if(!renderer.extensions.has('KHR_parallel_shader_compile')&&deadline.timeRemaining()<10){
        warming.delete(src);return; // never force a synchronous compile on the dive/render frame
      }
      const stub=new Mesh(mesh.geometry,underside(mesh,sea));
      try{
        renderer.compileAsync(stub,camera,scene).then(()=>{readyForContext.add(src);},()=>pendingForContext.delete(src));
      }catch{warming.delete(src);}
    };
    requestIdleCallback(submit);
  }
  function resetPrograms(){warming=new WeakSet();ready=new WeakSet();}
  renderer?.domElement?.addEventListener('webglcontextrestored',resetPrograms);
  function draw(sample, camera, dt, frame) {
    const p=camera.position;
    if (!sample || !Number.isFinite(sample.depth) || sample.depth<=0 || !scene.fog?.isFogExp2) {
      immersed=false;amount=0;lastKind='';return frame();
    }
    if(sample.kind!==lastKind||Math.hypot(p.x-lastX,p.z-lastZ)>9){immersed=false;amount=0;}
    lastKind=sample.kind;lastX=p.x;lastZ=p.z;
    immersed=sample.depth>(immersed ? .035 : .09);
    // The free-swim eye starts 0.17 m below water. Apply a first-frame low-opacity optical layer
    // rather than leaving dry pink sky visible during the next few descent frames.
    const desired=immersed?clamp((sample.depth+.14)/.43,.37,1):0;
    amount=blend(amount,desired,1-Math.exp(-clamp(dt,0,.12)*(immersed?25:14)));
    if(immersed)amount=Math.max(amount,Math.min(desired,.31));
    if(amount<.06&&!immersed)return frame();
    const fog=scene.fog,density=fog.density,oldBg=scene.background,skyVisible=sky.visible;
    const D=clamp(sample.depth/11,0,.92);
    const fresh=sample.kind==='lake'?lakeColor:riverColor;
    const salt=sample.kind==='sea'||sample.kind==='cove';
    base.copy(salt?seaColor:fresh).lerp(deep,D);
    originalFog.copy(fog.color);
    fog.color.lerp(base,amount);fog.density=blend(density,(salt ? .063 : .084)+D*.047,amount);
    scene.background=mixed.copy(oldBg?.isColor?oldBg:originalFog).lerp(base,amount);
    sky.visible=false;
    originalHemi.copy(hemi.color);originalGround.copy(hemi.groundColor);originalSun.copy(sun.color);
    const a=hemi.intensity,b=sun.intensity;
    hemi.color.lerp(light,amount*.88);hemi.groundColor.lerp(bounced,amount*.95);
    hemi.intensity*=1-amount*(.27+.12*D);
    sun.color.lerp(coolSun,amount*.86);sun.intensity*=1-amount*(.59+.33*D);
    const water=salt?ocean:sample.freshWater;
    const prev=water?.material;
    try{
      if(prev&&sample.kind!=='cove'&&(!renderer||ready.has(prev))){
        const m=underside(water,salt);
        m.uniforms.uUnderTint.value.copy(base);m.uniforms.uUnderClarity.value=amount;m.uniforms.uCamDepth.value=sample.depth;
        water.material=m;
      }
      return frame();
    }finally{
      if(prev)water.material=prev;
      sky.visible=skyVisible;scene.background=oldBg;fog.color.copy(originalFog);fog.density=density;
      hemi.color.copy(originalHemi);hemi.groundColor.copy(originalGround);sun.color.copy(originalSun);
      hemi.intensity=a;sun.intensity=b;
    }
  }
  return {draw,warm};
}
