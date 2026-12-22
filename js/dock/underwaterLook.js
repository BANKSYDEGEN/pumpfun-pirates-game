import { Color, ShaderMaterial, BackSide, Mesh, Group, BufferGeometry, Float32BufferAttribute, Points, AdditiveBlending, DoubleSide, Vector2 } from 'three';
import { beginSeabedLight, endSeabedLight, seabedSun } from '../dive/seabedLight.js';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const blend=(a,b,t)=>a+(b-a)*t;

// A single depth-tested mesh of refracted shafts, anchored to a world
// lattice at the actual water surface. Two crossed sheets per shaft retain
// volume as the pirate swims around them; no camera-facing flat overlay.
export function makeGodRays(low) {
  const p=[],uv=[],anchors=[],pitch=7.5,range=low?2:3;
  for(let j=-range;j<=range;j++)for(let i=-range;i<=range;i++)for(let axis=0;axis<2;axis++){
    for(const [x,h] of [[-1,0],[1,0],[-1,1],[1,0],[1,1],[-1,1]]){
      p.push(axis===0?x:0,h,axis===1?x:0);
      uv.push(x,h);anchors.push(i*pitch,j*pitch);
    }
  }
  const geo=new BufferGeometry();geo.setAttribute('position',new Float32BufferAttribute(p,3));
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2));geo.setAttribute('aAnchor',new Float32BufferAttribute(anchors,2));
  const mat=new ShaderMaterial({
    transparent:true,depthWrite:false,depthTest:true,forceSinglePass:true,blending:AdditiveBlending,side:DoubleSide,fog:false,
    uniforms:{uTime:{value:0},uAlpha:{value:0},uSlope:{value:new Vector2()},uTint:{value:new Color(0x8be6ef)}},
    vertexShader:`
      uniform vec2 uSlope;attribute vec2 aAnchor;varying vec2 vUv;varying float vRange,vDepth,vSeed;
      #include <common>
      #include <logdepthbuf_pars_vertex>
      float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){
        vec2 cell=aAnchor+modelMatrix[3].xz;float seed=hash(cell);
        vec2 jitter=vec2(seed,hash(cell+31.7))-.5;
        float depth=position.y*34.,width=mix(.26,.63,seed)*(1.+depth*.033);
        vec3 local=vec3(aAnchor.x+jitter.x*3.8+position.x*width,-depth,aAnchor.y+jitter.y*3.8+position.z*width);
        local.xz-=uSlope*depth;
        vec4 eye=modelViewMatrix*vec4(local,1.);
        vUv=uv;vSeed=seed;vRange=length(eye.xyz);vDepth=depth;
        gl_Position=projectionMatrix*eye;
        #include <logdepthbuf_vertex>
      }`,
    fragmentShader:`
      uniform float uTime,uAlpha;uniform vec3 uTint;varying vec2 vUv;varying float vRange,vDepth,vSeed;
      #include <common>
      #include <logdepthbuf_pars_fragment>
      void main(){
        #include <logdepthbuf_fragment>
        float x=vUv.x+.047*sin(uTime*.72+vSeed*9.+vDepth*.16);
        float core=exp(-6.7*x*x), fringe=exp(-1.9*x*x);
        float strand=.67+.33*sin(x*19.+vSeed*13.+uTime*.85);
        float end=smoothstep(.3,1.65,vDepth)*(1.-smoothstep(25.,34.,vDepth));
        float nearFade=smoothstep(1.1,4.2,vRange),farFade=1.-smoothstep(18.,33.,vRange);
        float alpha=(core*.73+fringe*.18)*strand*end*nearFade*farFade*exp(-.027*vDepth)*uAlpha;
        gl_FragColor=vec4(uTint,alpha);
      }`,
  });
  const m=new Mesh(geo,mat);m.name='underwater_god_rays';m.frustumCulled=false;m.visible=false;
  m.userData.mat=mat;m.userData.pitch=pitch;return m;
}

function makeUnderwaterParticles(low) {
  const count = low ? 36 : 110;
  const pos = new Float32Array(count * 3);
  const seed = new Float32Array(count);
  let s = 1337;
  const rand = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (rand() - 0.5) * 18;
    pos[i * 3 + 1] = (rand() - 0.5) * 10;
    pos[i * 3 + 2] = (rand() - 0.5) * 18;
    seed[i] = rand();
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new Float32BufferAttribute(seed, 1));
  const mat = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, fog: false,
    uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 }, uTint: { value: new Color(0xaef2f0) } },
    vertexShader: [
      'attribute float aSeed; uniform float uTime; varying float vA;',
      'void main() {',
      '  vec3 p = position;',
      '  p.x += sin(uTime * 0.45 + aSeed * 19.0) * 0.55;',
      '  p.y = mod(p.y + uTime * (0.18 + aSeed * 0.22) + 5.0, 10.0) - 5.0;',
      '  p.z += cos(uTime * 0.38 + aSeed * 13.0) * 0.55;',
      '  vec4 mv = modelViewMatrix * vec4(p, 1.0);',
      '  float d = max(1.0, -mv.z);',
      '  gl_PointSize = clamp((14.0 + 18.0 * aSeed) / d, 1.5, 6.5);',
      '  vA = (0.35 + 0.55 * sin(uTime * 1.4 + aSeed * 25.0) * 0.5 + 0.25) * smoothstep(14.0, 2.5, d);',
      '  gl_Position = projectionMatrix * mv;',
      '}'
    ].join('\n'),
    fragmentShader: [
      'uniform float uAlpha; uniform vec3 uTint; varying float vA;',
      'void main() {',
      '  float r = length(gl_PointCoord - 0.5);',
      '  if (r > 0.5) discard;',
      '  gl_FragColor = vec4(uTint, smoothstep(0.5, 0.08, r) * vA * uAlpha);',
      '}'
    ].join('\n'),
  });
  const pts = new Points(geo, mat);
  pts.name = 'underwater_particles';
  pts.frustumCulled = false;
  pts.visible = false;
  pts.userData.mat = mat;
  return pts;
}

function makeLensDroplets() {
  if (typeof document === 'undefined' || !document.body?.appendChild) return null;
  let el = document.getElementById('pfp-water-droplets');
  if (el) return el;
  el = document.createElement('div');
  el.id = 'pfp-water-droplets';
  el.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:12;opacity:0;overflow:hidden;transition:none;';
  const drops = [
    [14, 18, 26], [28, 34, 18], [46, 15, 22], [68, 24, 30], [82, 38, 20],
    [19, 62, 24], [38, 72, 16], [58, 56, 28], [76, 68, 22], [88, 20, 15],
    [10, 44, 17], [52, 36, 14],
  ];
  for (const [x, y, sz] of drops) {
    const d = document.createElement('div');
    d.style.cssText = 'position:absolute;left:' + x + '%;top:' + y + '%;width:' + sz + 'px;height:' + Math.round(sz * 1.18) + 'px;border-radius:48% 52% 50% 50%/56% 56% 44% 44%;background:radial-gradient(circle at 35% 30%,rgba(255,255,255,0.62),rgba(170,238,248,0.22) 48%,rgba(14,72,96,0.16) 82%,rgba(255,255,255,0.28) 100%);box-shadow:inset 0 -2px 4px rgba(10,55,75,0.22),0 2px 6px rgba(0,25,40,0.12);';
    el.appendChild(d);
  }
  document.body.appendChild(el);
  return el;
}

export function createUnderwaterLook({scene,sky,ocean,hemi,sun,renderer,quality='high'}) {
  const low = quality === 'low';
  const originalFog=new Color(), originalHemi=new Color(),originalGround=new Color(),originalSun=new Color();
  const base=new Color(), mixed=new Color(), seaColor=new Color(0x1f7d99), lakeColor=new Color(0x2e8275), riverColor=new Color(0x327566);
  const deep=new Color(0x072942), light=new Color(0x88d4dc), bounced=new Color(0x1f555b), coolSun=new Color(0x58bfd4);
  const under=new WeakMap();
  let warming=new WeakSet(), ready=new WeakSet();
  let immersed=false,amount=0,lastX=0,lastZ=0,lastKind='',clock=0;
  let dropletT=0;
  const dropletEl = makeLensDroplets();
  let fxGroup = null, godRays = null, particles = null;
  if (typeof scene?.add === 'function') {
    fxGroup = new Group();
    fxGroup.name = 'underwater_atmosphere';
    fxGroup.visible = false;
    particles = makeUnderwaterParticles(low);
    fxGroup.add(particles);
    godRays = makeGodRays(low);
    fxGroup.add(godRays);
    scene.add(fxGroup);
  }
  function updateDroplets(dt, nowImmersed, wasImmersed) {
    if (nowImmersed) {
      dropletT = 0;
      if (dropletEl) dropletEl.style.opacity = '0';
      return;
    }
    if (wasImmersed && !nowImmersed) dropletT = 2.2;
    if (dropletT > 0) {
      dropletT = Math.max(0, dropletT - clamp(dt || 0, 0, 0.1));
      if (dropletEl) {
        const k = dropletT / 2.2;
        dropletEl.style.opacity = (k * k * 0.72).toFixed(3);
        dropletEl.style.transform = 'translateY(' + ((1 - k) * 26).toFixed(1) + 'px)';
      }
    } else if (dropletEl && dropletEl.style.opacity !== '0') {
      dropletEl.style.opacity = '0';
    }
  }
  function underside(mesh,sea,cove){
    let m=under.get(mesh.material);
    if(m)return m;
    const src=mesh.material,tint=new Color();
    const p=sea?'vWorld':/\bvarying\s+vec3\s+vW\b/.test(src.vertexShader)?'vW':'vP';
    const hasFogDepth=sea||!!src.fog&&src.vertexShader.includes('<fog_vertex>');
    const viewDepth=hasFogDepth?'vFogDepth':'1.0/max(gl_FragCoord.w,.0001)';
    m=new ShaderMaterial({side:BackSide, depthWrite:false, transparent:true, forceSinglePass:true, fog:!sea,
      defines:src.defines, vertexShader:src.vertexShader,
      uniforms:{...src.uniforms,uUnderTint:{value:tint},uUnderClarity:{value:0},uCamDepth:{value:0}},
      fragmentShader:[
        'uniform float uTime,uUnderClarity,uCamDepth; uniform vec3 uUnderTint;',
        'varying vec3 ' + p + '; ' + (hasFogDepth ? 'varying float vFogDepth;' : '') + (cove ? 'varying vec2 vD;' : ''),
        'void main(){',
        '  float viewZ=' + viewDepth + ';',
        '  float up=uCamDepth/max(viewZ,.001), lim=smoothstep(.05,.73,up);',
        '  vec2 q=' + p + '.xz;',
        '  float rip=sin(q.x*1.28+q.y*.83+uTime*1.4)*sin(q.y*1.66-q.x*.49-uTime*.9);',
        '  float haze=exp(-viewZ*viewZ*.004);',
        '  vec3 col=uUnderTint*(1.0+haze*(.13+.48*lim+.12*rip));',
        '  float alpha=uUnderClarity*(.68+.24*lim);',
        ...(cove ? ['  alpha *= smoothstep(0.,.14,vD.x)*(1.-smoothstep(.987,1.02,vD.y));'] : []),
        '  gl_FragColor=vec4(col,alpha);',
        '  #include <tonemapping_fragment>',
        '  #include <colorspace_fragment>',
        '}'
      ].join('\n')});
    under.set(src,m);return m;
  }
  function warm(sample,camera){
    if(!renderer?.compileAsync||!sample||typeof requestIdleCallback!=='function')return;
    const sea=sample.kind==='sea', cove=sample.kind==='cove';
    const mesh=sea?ocean:cove?sample.coveWater:sample.freshWater;
    if(!mesh)return;
    const src=mesh.material;
    if(warming.has(src)||ready.has(src))return;
    warming.add(src);
    const readyForContext=ready, pendingForContext=warming;
    const submit=deadline=>{
      if(readyForContext!==ready)return;
      if(globalThis.document?.hidden||renderer.getContext().isContextLost()){warming.delete(src);return;}
      if(!renderer.extensions.has('KHR_parallel_shader_compile')&&deadline.timeRemaining()<10){
        warming.delete(src);return;
      }
      const stub=new Mesh(mesh.geometry,underside(mesh,sea,cove));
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
    const wasImmersed = immersed;
    clock += clamp(dt || 0, 0, 0.12);
    if (!sample || !Number.isFinite(sample.depth) || sample.depth<=0 || !scene.fog?.isFogExp2) {
      immersed=false;amount=0;lastKind='';
      updateDroplets(dt, false, wasImmersed);
      return frame();
    }
    if(sample.kind!==lastKind||Math.hypot(p.x-lastX,p.z-lastZ)>9){immersed=false;amount=0;}
    lastKind=sample.kind;lastX=p.x;lastZ=p.z;
    immersed=sample.depth>(immersed ? .035 : .09);
    updateDroplets(dt, immersed, wasImmersed);
    const desired=immersed?clamp((sample.depth+.14)/.43,.37,1):0;
    amount=blend(amount,desired,1-Math.exp(-clamp(dt,0,.12)*(immersed?25:14)));
    if(immersed)amount=Math.max(amount,Math.min(desired,.31));
    if(amount<.06&&!immersed)return frame();
    const fog=scene.fog,density=fog.density,oldBg=scene.background,skyVisible=sky.visible;
    const D=clamp(sample.depth/11,0,.92);
    const fresh=sample.kind==='lake'?lakeColor:riverColor;
    const sea=sample.kind==='sea', cove=sample.kind==='cove', salt=sea||cove;
    base.copy(salt?seaColor:fresh).lerp(deep,D);
    originalFog.copy(fog.color);
    fog.color.lerp(base,amount);fog.density=blend(density,(salt ? .040+D*.026 : .078+D*.052),amount);
    scene.background=mixed.copy(oldBg?.isColor?oldBg:originalFog).lerp(base,amount);
    sky.visible=false;
    originalHemi.copy(hemi.color);originalGround.copy(hemi.groundColor);originalSun.copy(sun.color);
    const a=hemi.intensity,b=sun.intensity;
    const lightState=seabedSun(sky,sun),surface=Number.isFinite(sample.surface)?sample.surface:p.y+sample.depth;
    hemi.color.lerp(light,amount*.88);hemi.groundColor.lerp(bounced,amount*.95);
    hemi.intensity*=1-amount*(.27+.12*D);
    sun.color.lerp(coolSun,amount*.86);sun.intensity*=1-amount*(salt?(.44+.22*D):(.59+.33*D));
    const water=sea?ocean:cove?sample.coveWater:sample.freshWater;
    const prev=water?.material, oceanWasVisible=ocean?.visible;
    const openFloor=salt?sample.floor:null;
    if(salt)beginSeabedLight(surface,amount,lightState.day,clock,lightState.sx,lightState.sz);
    if (fxGroup && amount > 0.12) {
      fxGroup.visible = true;
      fxGroup.position.set(p.x, p.y, p.z);
      if (particles) {
        particles.visible = true;
        particles.userData.mat.uniforms.uTime.value = clock;
        particles.userData.mat.uniforms.uAlpha.value = amount * 0.42;
      }
      if (godRays) {
        const sunLift=lightState.day,pitch=godRays.userData.pitch;
        godRays.visible=sunLift>.04;
        // fxGroup carries plankton near the camera; rays are anchored at the
        // actual wave surface and do not follow the camera between cells.
        godRays.position.set(Math.floor(p.x/pitch)*pitch-p.x,surface-p.y,Math.floor(p.z/pitch)*pitch-p.z);
        const u=godRays.userData.mat.uniforms;u.uTime.value=clock;
        u.uAlpha.value=amount*(salt?.39:.19)*sunLift;
        u.uSlope.value.set(lightState.sx,lightState.sz);
      }
    }
    try{
      // The raised, sealed swimming pond is not connected to the global
      // wave plane below it. At trough-to-crest transitions the latter can
      // intersect the carved bed, presenting rolling seawater inside the pond.
      if(cove&&ocean)ocean.visible=false;
      if(openFloor)openFloor.visible=true;
      if(prev&&(!renderer||ready.has(prev))){
        const m=underside(water,sea,cove);
        m.uniforms.uUnderTint.value.copy(base);m.uniforms.uUnderClarity.value=amount;m.uniforms.uCamDepth.value=sample.depth;
        water.material=m;
      }
      return frame();
    }finally{
      if (fxGroup) fxGroup.visible = false;
      if(openFloor)openFloor.visible=false;
      endSeabedLight();
      if(prev)water.material=prev;
      if(cove&&ocean)ocean.visible=oceanWasVisible;
      sky.visible=skyVisible;scene.background=oldBg;fog.color.copy(originalFog);fog.density=density;
      hemi.color.copy(originalHemi);hemi.groundColor.copy(originalGround);sun.color.copy(originalSun);
      hemi.intensity=a;sun.intensity=b;
    }
  }
  return {draw,warm,getDropletRemaining:()=>dropletT};
}
