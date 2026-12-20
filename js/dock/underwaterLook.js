import { Color, ShaderMaterial, BackSide, Mesh, Group, BufferGeometry, Float32BufferAttribute, Points, AdditiveBlending, DoubleSide, PlaneGeometry } from 'three';
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const blend=(a,b,t)=>a+(b-a)*t;

function makeGodRays() {
  const g = new Group();
  g.name = 'underwater_god_rays';
  const mat = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, fog: false,
    uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 }, uTint: { value: new Color(0x7be6ee) } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: [
      'uniform float uTime, uAlpha; uniform vec3 uTint; varying vec2 vUv;',
      'void main() {',
      '  float edge = sin(vUv.x * 3.14159);',
      '  float vertical = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.12, vUv.y);',
      '  float shimmer = 0.72 + 0.28 * sin(uTime * 1.15 + vUv.x * 6.283);',
      '  float a = edge * edge * vertical * shimmer * uAlpha;',
      '  gl_FragColor = vec4(uTint, a);',
      '}'
    ].join('\n'),
  });
  const baseGeo = new PlaneGeometry(2.4, 16, 1, 1);
  const offsets = [
    [-4.5, 4.5, -5.0, 0.18, 0.3],
    [3.8, 4.8, -6.2, -0.15, 1.1],
    [-1.2, 5.2, -8.5, 0.12, 2.0],
    [6.0, 4.2, -2.5, -0.20, 0.7],
    [-6.2, 4.6, 2.0, 0.16, 1.6],
    [2.0, 5.0, 5.8, -0.14, 2.5],
  ];
  for (const [x, y, z, tilt, rotY] of offsets) {
    const m = new Mesh(baseGeo, mat);
    m.position.set(x, y, z);
    m.rotation.set(0.14, rotY, tilt);
    m.frustumCulled = false;
    g.add(m);
  }
  g.visible = false;
  g.userData.mat = mat;
  return g;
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
    if (!low) {
      godRays = makeGodRays();
      fxGroup.add(godRays);
    }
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
  function underside(mesh,sea){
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
        'varying vec3 ' + p + '; ' + (hasFogDepth ? 'varying float vFogDepth;' : ''),
        'void main(){',
        '  float viewZ=' + viewDepth + ';',
        '  float up=uCamDepth/max(viewZ,.001), lim=smoothstep(.05,.73,up);',
        '  vec2 q=' + p + '.xz;',
        '  float rip=sin(q.x*1.28+q.y*.83+uTime*1.4)*sin(q.y*1.66-q.x*.49-uTime*.9);',
        '  float haze=exp(-viewZ*viewZ*.004);',
        '  vec3 col=uUnderTint*(1.0+haze*(.13+.48*lim+.12*rip));',
        '  gl_FragColor=vec4(col,uUnderClarity*(.68+.24*lim));',
        '  #include <tonemapping_fragment>',
        '  #include <colorspace_fragment>',
        '}'
      ].join('\n')});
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
        warming.delete(src);return;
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
    const salt=sample.kind==='sea'||sample.kind==='cove';
    base.copy(salt?seaColor:fresh).lerp(deep,D);
    originalFog.copy(fog.color);
    fog.color.lerp(base,amount);fog.density=blend(density,(salt ? .058 : .078)+D*.052,amount);
    scene.background=mixed.copy(oldBg?.isColor?oldBg:originalFog).lerp(base,amount);
    sky.visible=false;
    originalHemi.copy(hemi.color);originalGround.copy(hemi.groundColor);originalSun.copy(sun.color);
    const a=hemi.intensity,b=sun.intensity;
    hemi.color.lerp(light,amount*.88);hemi.groundColor.lerp(bounced,amount*.95);
    hemi.intensity*=1-amount*(.27+.12*D);
    sun.color.lerp(coolSun,amount*.86);sun.intensity*=1-amount*(.59+.33*D);
    const water=salt?ocean:sample.freshWater;
    const prev=water?.material;
    if (fxGroup && amount > 0.12) {
      fxGroup.visible = true;
      fxGroup.position.set(p.x, p.y, p.z);
      if (particles) {
        particles.visible = true;
        particles.userData.mat.uniforms.uTime.value = clock;
        particles.userData.mat.uniforms.uAlpha.value = amount * 0.42;
      }
      if (godRays) {
        const sunLift = clamp((sun.intensity || 0) * 0.75, 0, 1);
        godRays.visible = sunLift > 0.08;
        godRays.userData.mat.uniforms.uTime.value = clock;
        godRays.userData.mat.uniforms.uAlpha.value = amount * (1 - D * 0.72) * 0.17 * sunLift;
      }
    }
    try{
      if(prev&&sample.kind!=='cove'&&(!renderer||ready.has(prev))){
        const m=underside(water,salt);
        m.uniforms.uUnderTint.value.copy(base);m.uniforms.uUnderClarity.value=amount;m.uniforms.uCamDepth.value=sample.depth;
        water.material=m;
      }
      return frame();
    }finally{
      if (fxGroup) fxGroup.visible = false;
      if(prev)water.material=prev;
      sky.visible=skyVisible;scene.background=oldBg;fog.color.copy(originalFog);fog.density=density;
      hemi.color.copy(originalHemi);hemi.groundColor.copy(originalGround);sun.color.copy(originalSun);
      hemi.intensity=a;sun.intensity=b;
    }
  }
  return {draw,warm,getDropletRemaining:()=>dropletT};
}
