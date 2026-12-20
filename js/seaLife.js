// Local ambience only. One indexed school per species. All measurements in
// body lengths with the nose on +Z. Mammals flex vertically, fish laterally.
import * as T from 'three';
import { seaWildlifeEnvelope } from './ocean.js';

// Rings: longitudinal position, width, depth and vertical center in body
// lengths. Give each species a distinct silhouette without another mesh or
// spending triangles: compressed fish, shark wedge, dolphin beak, whale brow.
const SHAPES = {
  fish: {
    colors: [0x374f53, 0xb7b9ad, 0x6d7c79], eye: [.048,.026,.30],
    rings: [[-.46,.008,.014,0],[-.35,.018,.027,0],[-.24,.038,.067,0],[-.12,.063,.111,0],[.02,.073,.137,0],[.15,.072,.130,0],[.25,.060,.104,0],[.31,.044,.073,0],[.38,.029,.052,0],[.45,.019,.023,0],[.50,.006,.009,0]],
    dorsal: [[0,.09,.15],[0,.19,.05],[0,.07,-.19],[.017,.112,-.02]],
    pectoral: [[.051,.003,.24],[.15,-.061,.004],[.058,-.034,.11],[.076,-.027,.14]],
    tail: [.127,.57,.010],
  },
  shark: {
    colors: [0x34424a, 0xb7c0bd, 0x626f71], eye: [.078,.029,.31],
    rings: [[-.46,.012,.013,0],[-.35,.026,.025,0],[-.22,.054,.042,0],[-.08,.083,.071,0],[.07,.105,.103,0],[.19,.102,.095,-.006],[.29,.087,.071,-.013],[.36,.069,.043,-.019],[.42,.049,.021,-.023],[.47,.027,.012,-.024],[.52,.004,.004,-.024]],
    dorsal: [[0,.080,.11],[0,.249,-.075],[0,.048,-.179],[.023,.118,-.016]],
    pectoral: [[.075,-.021,.20],[.288,-.092,-.18],[.072,-.049,.017],[.131,-.048,.06]],
    tail: [.221,.58,.007],
  },
  dolphin: {
    colors: [0x3a515a, 0xaebdc0, 0x657a81], eye: [.066,.034,.283],
    rings: [[-.458,.014,.012,0],[-.35,.023,.031,.001],[-.21,.051,.061,-.002],[-.08,.077,.089,.002],[.08,.095,.105,.008],[.20,.091,.102,.014],[.29,.071,.080,.019],[.365,.048,.042,.006],[.40,.034,.016,-.021],[.475,.024,.012,-.021],[.515,.005,.005,-.020]],
    dorsal: [[0,.075,.111],[0,.183,-.079],[0,.066,-.163],[.019,.097,-.016]],
    pectoral: [[.056,-.031,.213],[.192,-.106,-.054],[.059,-.045,.079],[.096,-.053,.116]],
    tail: [.205,.555,.018],
  },
  whale: {
    colors: [0x263541, 0x929fa2, 0x53636b], eye: [.103,-.005,.32],
    rings: [[-.46,.022,.021,0],[-.35,.034,.040,0],[-.23,.057,.069,-.006],[-.10,.090,.100,-.002],[.03,.133,.143,0],[.17,.147,.145,-.012],[.28,.137,.124,-.015],[.37,.112,.088,-.016],[.43,.086,.058,-.021],[.486,.057,.039,-.020],[.53,.005,.008,-.006]],
    dorsal: [[0,.087,-.10],[0,.145,-.188],[0,.054,-.268],[.014,.099,-.177]],
    pectoral: [[.105,-.036,.239],[.315,-.116,-.124],[.096,-.069,.102],[.18,-.079,.089]],
    tail: [.248,.565,.025],
  },
};

function animal(kind, low) {
  const {colors,eye,rings,dorsal,pectoral,tail}=SHAPES[kind];
  const whale=kind==='whale',shark=kind==='shark',fish=kind==='fish',mammal=!fish&&!shark;
  const [back,belly,flank]=colors.map(c=>new T.Color(c)), ink=new T.Color(0x151d21);
  const pos=[],rgb=[],indices=[],sides=low?8:16;
  const point=(x,y,z,c)=>{pos.push(x,y,z);rgb.push(c.r,c.g,c.b);};
  const tone=new T.Color();
  for(let j=0;j<rings.length;j++){
    const [z,rx,ry,cy]=rings[j];
    for(let i=0;i<sides;i++){
      const a=i*2*Math.PI/sides, y=Math.sin(a), x=Math.cos(a);
      // Natural countershading instead of solid toy colors or black bands.
      tone.copy(back).lerp(flank,T.MathUtils.smoothstep(-y,-.87,.20))
        .lerp(belly,T.MathUtils.smoothstep(-y,.16,.95));
      const mottling=1+.044*Math.sin(i*1.87+j*2.3)+.032*Math.cos(i*2.4-j*3.7);
      tone.multiplyScalar(mottling*(fish&&j===7&&Math.abs(y)<.45?.79:1));
      point(x*rx,y*ry+cy,z,tone);
      const u=j*sides+i,v=j*sides+(i+1)%sides;
      if(j)indices.push(u-sides,v-sides,u,u,v-sides,v);
    }
  }
  // Ridge faces pick up ambient shade on the upper/back sides of the fins.
  function fin(points, inner, edge){
    const n=pos.length/3;
    points.forEach((p,i)=>point(...p,i===1||i===2?edge:inner));
    for(const i of [0,1,3,1,2,3,2,0,3,0,2,1])indices.push(n+i);
  }
  const darkFin=back.clone().lerp(ink,.28), tips=flank.clone().lerp(belly,whale?.22:.06);
  fin(dorsal,back,darkFin);
  const [spread,tipZ,ridge]=tail;
  for(const s of [-1,1]){
    fin(pectoral.map(([x,y,z])=>[s*x,y,z]),flank,tips);
    if(mammal)fin([[0,0,-.398],[s*spread,0,-tipZ],[0,-.005,-.476],[s*.08,ridge,-.477]],back,darkFin);
    else fin([[0,0,-.396],[0,s*spread*(shark&&s<0?.64:1),-tipZ],[0,0,-.491],[ridge,s*.047,-.463]],flank,darkFin);
    const [ex,ey,ez]=eye,x=s*ex,r=fish?.009:whale?.007:.008;
    fin([[x,ey+r,ez-r],[x,ey+r,ez+r],[x,ey-r,ez],[x+s*.006,ey,ez]],ink,ink);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}

// Reuse the ocean fish silhouette for inland wildlife, without starting a sea pod.
export function freshwaterFishMesh(clock, count, eyeDepth = { value: 0 }) {
  const g = animal('fish', true);
  const mat = new T.MeshBasicMaterial({
    vertexColors: true, side: T.DoubleSide, transparent: true, depthWrite: false,
    depthTest: true, forceSinglePass: true,
  });
  mat.onBeforeCompile = s => {
    s.uniforms.freshSwimTime = clock;
    s.uniforms.freshEyeDepth = eyeDepth;
    s.vertexShader = 'uniform float freshSwimTime;\nvarying vec3 freshView;\n'
      + s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n'
        + 'transformed.x += smoothstep(0.0, 0.54, -position.z) * 0.115'
        + ' * sin(freshSwimTime * 7.0 + position.z * 6.0 + float(gl_InstanceID) * 2.4);')
        .replace('#include <project_vertex>', '#include <project_vertex>\nfreshView = -mvPosition.xyz;');
    // This is the fish's transmitted mesh color, not another water effect.
    // Depth testing still occludes the real geometry against ground and props.
    // Dampen color at grazing angle and distance; keep backlighting legible.
    s.fragmentShader = 'uniform float freshEyeDepth;\nvarying vec3 freshView;\n' + s.fragmentShader.replace('#include <opaque_fragment>',
      'float freshUp = dot(normalize(freshView), (viewMatrix * vec4(0.0,1.0,0.0,0.0)).xyz);\n'
      + 'float freshAbove = mix(0.20, 0.46, smoothstep(0.075, 0.60, freshUp)) * smoothstep(-0.02, 0.11, freshUp);\n'
      + 'float freshBelow = 0.63 * (1.0-smoothstep(-0.22,-0.02,freshUp));\n'
      // At an underwater eye the actual ray to the fish can be horizontal.
      // Don't let the surface-transmission grazing-angle fade erase the mesh.
      + 'float freshUnder = smoothstep(.035, .16, freshEyeDepth);\n'
      + 'float freshAlpha = mix(freshAbove + freshBelow, max(.66, freshAbove + freshBelow), freshUnder);\n'
      + 'diffuseColor.a *= freshAlpha * (1.0-smoothstep(18.0, 47.0, length(freshView)));\n'
      + '#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'freshwater_fish';
  const mesh = new T.InstancedMesh(g, mat, count);
  mesh.name = 'foot_freshwater_fish';
  mesh.renderOrder = 3.1; // local water=3, waterfall=4; transparent water does not write depth
  mesh.frustumCulled = false; // collection is already gated spatially, and instances move
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.count = 0;
  return mesh;
}

// Currents/pitch change the body silhouette, not the pod's circle. Cover
// the whole circle (including the largest per-animal radius and nose/tail)
// to keep the pod over deep water, even during a breach. The extra grid cell covers the
// gap between shelf samples. No new geometry or per-animal shore queries.
export function dolphinOrbitDeep(land, x, z, radius, length) {
  const edge=radius+4+length*.64+4, step=4, n=Math.ceil(edge/step);
  for(let dz=-n;dz<=n;dz++)for(let dx=-n;dx<=n;dx++){
    if(dx*dx+dz*dz>(n+.5)**2)continue;
    if(land(x+dx*step,z+dz*step))return false;
  }
  return true;
}

export function seaLife(scene, islands, wave, tier, splash, swimmer = null, dolphinOptics = null) {
  const low=tier==='low', ultra=tier==='ultra', clock={value:0}, immersed={value:0};
  const dummy=new T.Object3D();
  const groups=[], water={slope:0,grid:0};
  let nextSound=0;
  // Keep pods in fixed ocean cells so rotating the camera never drags them along.
  for(const [kind,count,length,radius,speed,period] of [
    ['fish',low?5:ultra?22:12,.83,11,5,4.5], ['dolphin',low?2:4,3.3,26,8,6],
    ['shark',low?1:2,4.9,31,4,13], ['whale',1,16,52,4.5,23]]) {
    const g=animal(kind,low), mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    const axis=kind==='fish'||kind==='shark'?'x':'y';
    // Include the entire animated vertex envelope, not just the pod center.
    let footprint=0, bodyTop=0;
    const vertices=g.attributes.position;
    for(let i=0;i<vertices.count;i++){
      const x=vertices.getX(i),y=vertices.getY(i),z=vertices.getZ(i);
      const flex=.115*T.MathUtils.smoothstep(-z,0,.54);
      footprint=Math.max(footprint,Math.hypot(Math.abs(x)+(axis==='x'?flex:0),Math.abs(y)+(axis==='y'?flex:0),z));
      bodyTop=Math.max(bodyTop,Math.abs(y)+(axis==='y'?flex:0));
    }
    mat.onBeforeCompile=s=>{
      s.uniforms.swimTime=clock;
      s.uniforms.marineImmersed=immersed;
      // Retain normal fog in every above-water pass; in the sea the moving
      // silhouettes fall off into the same hue without vanishing at arm's length.
      s.fragmentShader='uniform float marineImmersed;\n'+s.fragmentShader.replace('#include <fog_fragment>',
        T.ShaderChunk.fog_fragment.replace(/\bfogDensity\b/g,'(fogDensity * (1.0 - .31 * marineImmersed))'));
      s.vertexShader='uniform float swimTime;\n'+s.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>
        float tail = smoothstep(0.0,0.54,-position.z);
        transformed.${axis} += tail*0.115*sin(swimTime*${(speed/length*4+1).toFixed(2)}+position.z*6.0+float(gl_InstanceID)*2.4);`);
    };
    mat.customProgramCacheKey=()=> 'swim_immersible_'+kind;
    const mesh=new T.InstancedMesh(g,mat,count);
    mesh.name='sea_'+kind; mesh.frustumCulled=false; mesh.visible=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);
    groups.push({mesh,kind,count,length,radius,speed,period,phase:groups.length*1.71,
      footprint,bodyTop,wasUp:false,clear:false,check:-1});
  }
  return function update(t,focus,active,view=null){
    seaWildlifeEnvelope(tier,water);
    const eye=active&&view?.submerged ? view.camera : null;
    immersed.value=eye?1:0;
    clock.value=t;
    for(const pod of groups){
      const {mesh,kind,count,length,radius,speed,period,phase,footprint,bodyTop}=pod;
      if(!active){mesh.visible=false;pod.check=-1;pod.wasUp=false;continue;}
      const span=radius*2.6+60;
      const ix=Math.round(focus.x/span-phase), iz=Math.round(focus.z/span+phase);
      const cx=(ix+phase)*span, cz=(iz-phase)*span;
      const changed=ix!==pod.ix || iz!==pod.iz;
      const dolphin=kind==='dolphin', whale=kind==='whale';
      const zone=dolphin||whale ? islands.harborZone : null;
      const zoneChanged=zone!==pod.zone;
      const interval=dolphin?68:105, window=dolphin?1.35:2.8;
      const cycle=(t+(dolphin?41:17))%interval;
      const wantsBreach=(dolphin||whale) && cycle>=0 && cycle<window;
      if(changed || zoneChanged || wantsBreach!==pod.wantsBreach || t>=pod.check || t<pod.check-1){
        const shelf=zone?.wildlifeLand || zone?.land;
        pod.clear=islands.isFree(cx,cz,radius+length+5) &&
          (!dolphin || !shelf || dolphinOrbitDeep(shelf,cx,cz,radius,length));
        // At most one mammal breaches per window. At Harbor the sampled
        // shelf must be clear as well as the normal procedural ocean keepout.
        pod.breach=wantsBreach && pod.clear &&
          (dolphin || !shelf || dolphinOrbitDeep(shelf,cx,cz,radius,length));
        pod.wantsBreach=wantsBreach;pod.check=t+.75;pod.ix=ix;pod.iz=iz;pod.zone=zone;
        if(changed || zoneChanged || !pod.clear)pod.wasUp=false;
      }
      mesh.visible=false;
      let used=0;
      // The Ultra shore shelf school already animated as opacity from above.
      // Reserve slots in the same fish mesh for those exact poses below, not
      // a second pod or another draw. Protect nose/tail against abrupt terrain.
      if(eye&&kind==='fish'&&view.shoreGround){
        const n=Math.min(count,view.shoreCount??0);
        for(let i=0;i<n;i++){
          const f=view.shoreFish?.[i];if(!f)break;
          const dx=Math.sin(f.w)*.37,dz=Math.cos(f.w)*.37;
          const bed=Math.max(view.shoreGround(f.x,f.z),view.shoreGround(f.x+dx,f.z+dz),view.shoreGround(f.x-dx,f.z-dz));
          if(!Number.isFinite(bed)||f.y-bed<.19||(f.x-eye.x)**2+(f.y-eye.y)**2+(f.z-eye.z)**2<.25**2)continue;
          dummy.position.set(f.x,f.y,f.z);dummy.rotation.set(0,f.w,0);dummy.scale.setScalar(.83);dummy.updateMatrix();
          mesh.setMatrixAt(used++,dummy.matrix);
        }
      }
      if(!pod.clear&&!used){mesh.count=0;continue;}
      for(let i=0;pod.clear&&i<count&&used<count;i++){
        const a=phase+t*speed/radius+i*(kind==='fish'?.074:.21);
        const r=radius+Math.sin(7*i+phase)*(kind==='fish'?2:4);
        const x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r;
        const dist=Math.hypot(focus.x-x,focus.z-z);
        if(!eye&&dist<length*.6+3)continue;
        const u=(t/period+phase+i*.082)*2*Math.PI;
        const roll=.045*Math.sin(a), swimPitch=.105*Math.sin(u);
        const scale=length*(1-.065*(i%3));
        // Tilt can raise the farthest vertex by sin(pitch)+sin(roll).
        // Wave variation across the body and grid error cover troughs, too.
        const clearance=scale*(bodyTop+footprint*(Math.abs(Math.sin(swimPitch))+Math.abs(Math.sin(roll))+water.slope))+water.grid+.18;
        const glide=(kind==='fish'?.11:dolphin?.38:whale?.96:.55)*(.5+.5*Math.sin(u));
        let lift=-clearance-glide, pitch=swimPitch;
        if(i===0 && (dolphin||whale)){
          if(pod.breach){
            const k=cycle/window, rise=Math.sin(Math.PI*k)**2;
            lift=T.MathUtils.lerp(lift,dolphin?1.05:.85,rise);
            pitch+=Math.sin(2*Math.PI*k)*(dolphin?.42:.22);
          }
          const surfaced=pod.breach && lift>0;
          if(!surfaced && pod.wasUp && pod.breach && t>=nextSound && dist<85){
            splash?.(x,z,length,dist);nextSound=t+1.3;
          }
          pod.wasUp=surfaced;
        }
        const y=wave(x,z,t)+lift;
        // A deck camera can hide close crossings; a swimming eye should not.
        // Only the tiny physical volume around the submerged camera is culled.
        if(eye&&(x-eye.x)**2+(y-eye.y)**2+(z-eye.z)**2<(.25+scale*.17)**2)continue;
        if(swimmer && kind==='fish' && i<6 && dist<48)swimmer(x,y,z,-a);
        // Only the same rendered, fully swimming member may appear through water.
        if(dolphinOptics && dolphin && !(i===0 && pod.breach) && lift<-.35 && lift>-4.7 && dist<52)
          dolphinOptics(x,y,z,-a,scale);
        dummy.position.set(x,y,z);
        dummy.rotation.set(pitch,-a,roll,'YXZ');
        dummy.scale.setScalar(scale);dummy.updateMatrix();
        mesh.setMatrixAt(used++,dummy.matrix);
      }
      mesh.count=used;mesh.visible=used>0;
      if(used)mesh.instanceMatrix.needsUpdate=true;
    }
  };
}

// Two coastal sites offshore from the NW boardwalk / Coral Swim Cove.
// Coordinates are island/foot metres; do not reuse these in ocean world space.
export const HARBOR_REEFS = Object.freeze([
  Object.freeze({ id: 'cove_outer_reef', x: -655, z: -353, radius: 8.4, seed: 3817 }),
  Object.freeze({ id: 'north_boardwalk_reef', x: -655, z: -395, radius: 8.7, seed: 5969 }),
  Object.freeze({ id: 'cove_dive_garden', x: -663, z: -316, radius: 8.5, seed: 6839, garden: true }),
]);

// Sample the active terrain chunk's actual triangles rather than the physics
// sampler's bilinear height. Both sites are on regular, untrimmed grid cells.
// A cold/missing mesh is not a valid sample and never grows floating coral.
function reefBed(geometry, terrain, ci) {
  const p = geometry?.attributes.position;
  if (!p || p.count < 4) return null;
  const x0 = p.getX(0), z0 = p.getZ(0), step = p.getX(1) - x0;
  const rows = Math.round((Math.min(terrain.NX, (ci + 1) * terrain.CH) * terrain.G + terrain.X0 - x0) / step) + 1;
  if (!(step > 0) || rows < 2 || p.getZ(rows) - z0 !== step) return null;
  return (x, z) => {
    const fx = (x - x0) / step, fz = (z - z0) / step;
    const i = Math.floor(fx), j = Math.floor(fz), a = j * rows + i, b = a + rows;
    if (i < 0 || i >= rows - 1 || j < 0 || b + 1 >= p.count ||
        p.getX(a) !== x0 + i * step || p.getZ(a) !== z0 + j * step ||
        p.getZ(b) - p.getZ(a) !== step) return NaN;
    const u = fx - i, v = fz - j;
    return u + v <= 1 ? p.getY(a) * (1 - u - v) + p.getY(a + 1) * u + p.getY(b) * v
      : p.getY(b + 1) * (u + v - 1) + p.getY(a + 1) * (1 - v) + p.getY(b) * (1 - u);
  };
}

function reefColonyMesh(q, bed, FM, seaY, low) {
  let state = q.seed;
  const rand = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
  const pos = [], colors = [], idx = [], palette = [
    [0x594a34, 0xb7aa70, 0xdad3a9], // antler coral, shaded base and pale growing tips
    [0x48394e, 0x926b83, 0xb0908c], // folded sea fan
    [0x66442f, 0xae714a, 0xd1a368], // fluted tube sponge
    [0x414b34, 0x748759, 0xaab482], // layered lettuce coral
  ].map(c => c.map(v => new T.Color(v)));
  const garden = q.garden ? [
    [0x58483d, 0xb19b70, 0xd8cfa1], // limestone antler
    [0x513747, 0xb48980, 0xd0ac97], // rose sea fans
    [0x5b4638, 0xab7554, 0xd5a673], // ochre sponges
    [0x414f3e, 0x83966d, 0xbdc48f], // broad cup coral
  ].map(c => c.map(v => new T.Color(v))) : null;
  const W = {}, color = new T.Color();
  // Even the independent Tempest field's worst possible trough is > -3.3 m.
  // Leave a generous 0.45 m environmental margin, including the rocky rim.
  const limit = seaY - 3.78;
  function tri(a, b, c) { idx.push(a,b,c); }
  const vec = (x, y, z) => new T.Vector3(x, y, z);
  const stack = [];
  function vertex(v, c0, c1, shade, grain = 1) {
    const k = pos.length / 3;
    pos.push(v.x, Math.min(v.y, limit), v.z);
    color.copy(c0).lerp(c1, shade).multiplyScalar(grain);
    colors.push(color.r,color.g,color.b); return k;
  }
  function axis(a, b, r0, r1, tones, end = .78, hollow = false) {
    const sides = low ? 5 : 7;
    const dir = b.clone().sub(a).normalize();
    const r = vec(0,0,1).cross(dir).normalize(), k = dir.clone().cross(r);
    const bend = r.clone().multiplyScalar(r0 * .38), rings = hollow ? 4 : 2;
    const bottom = pos.length / 3;
    for (let layer = 0; layer < rings; layer++) for (let j = 0; j < sides; j++) {
      const theta = j * 2 * Math.PI / sides, lip = layer === rings-1;
      const R0 = hollow ? [r0, r0*.87, r1, r1*.61][layer] : (layer === 0 ? r0 : r1);
      const R = R0 * (1+.13*Math.sin(theta*3 + layer*.75));
      const d = r.clone().multiplyScalar(Math.cos(theta) * R).addScaledVector(k, Math.sin(theta) * R);
      const p = layer===0 ? a.clone() : hollow&&layer===1 ? a.clone().lerp(b,.49).add(bend) : b.clone();
      p.add(d);
      if (hollow && lip) p.addScaledVector(dir, -.052 - r1*.46);
      else if (layer) p.y += Math.sin(theta*2.2)*R*.23;
      const wear=.77+.22*Math.sin(theta+layer*.19)**2, inside=hollow&&lip;
      vertex(p,tones[inside||!layer?0:1],tones[inside?0:2],inside?.02:!layer?.12:hollow&&layer===1?.18:end,wear);
    }
    for(let layer=0;layer<rings-1;layer++)for(let j=0;j<sides;j++){
      const i=bottom+layer*sides+j,n=bottom+layer*sides+(j+1)%sides;
      tri(i,n,i+sides);tri(n,n+sides,i+sides);
    }
    const cap=bottom+(rings-1)*sides;
    for(let j=1;j<sides-1;j++)tri(cap,cap+j,cap+j+1);
  }
  function plate(center, width, phase, tones, fan) {
    const sides = low ? 9 : 15, n = pos.length / 3, rings = fan || low ? [.55,1] : [.42,.69,1];
    vertex(center,tones[0],tones[1],.18);
    for(const radial of rings)for(let i=0;i<=sides;i++){
      const a=fan?((i/sides)-.5)*2.72:phase+i*Math.PI*2/sides;
      const edge=1+.15*Math.cos(i*2.4)+.07*Math.sin(i*4.2), l=width*radial*edge;
      const furl=.075*width*Math.cos(i*2.22+radial*3)*radial;
      const p=fan
        ? vec(center.x+Math.cos(phase)*Math.sin(a)*l-Math.sin(phase)*furl,center.y+Math.cos(a)*l,center.z+Math.sin(phase)*Math.sin(a)*l+Math.cos(phase)*furl)
        : vec(center.x+Math.cos(a)*l,center.y+width*(.12*Math.cos(a)+.21*radial**2*Math.sin(i*2.16+.7)+.12*Math.sin(radial*3.9)),center.z+Math.sin(a)*l);
      vertex(p,tones[radial<.48?0:1],tones[2],radial*(.55+.26*Math.cos(i*2.53)),.68+.27*Math.sin(i*1.9+radial)**2);
    }
    for(let i=0;i<sides;i++)tri(n,n+1+i,n+2+i);
    for(let k=0;k<rings.length-1;k++)for(let i=0;i<sides;i++){
      const a=n+1+k*(sides+1)+i,b=a+sides+1;tri(a,b,a+1);tri(b,b+1,a+1);
    }
  }
  for (let i=0; i < (low ? 17 : 26); i++) {
    const theta = .19 + 2.399963 * i, radius = Math.sqrt((i+.6) / 26) * q.radius;
    // The garden has two staggered outcrops and a corridor between them.
    // Each stem is still sampled against the current terrain triangle.
    const bank = i%2 ? 1 : -1;
    const x = q.x + (garden ? bank*(3.42+Math.cos(theta)*radius*.43) : Math.cos(theta)*radius);
    const z = q.z + (garden ? Math.sin(theta)*radius*.94+bank*.77 : Math.sin(theta)*radius*.76);
    const bottom=bed(x,z), nominal=FM.waterAt(x,z,W);
    const phase=rand()*6.28, design=garden?(i+Math.floor(i/4))%4:i%4;
    const size=(.65+rand()*.65)*(garden?(i%7===0?1.33:.90):1);
    const tones=(garden||palette)[design];
    if (W.k!=='sea' || !Number.isFinite(nominal) || !Number.isFinite(bottom) || bottom>limit-.25) continue;
    const h = Math.min(size, (limit-bottom)*.83), y=bottom-.07;
    stack.push({x,z,base:bottom,top:Math.min(limit,y+h*1.24),radius:h*.88});
    if (design===0) {
      const trunk=vec(x+.075,y+h*.54,z-.09), root=vec(x,y,z);
      axis(root,trunk,h*.11,h*.058,tones,.38);
      for(let branch = 0; branch < (low ? 3 : 4); branch++){
        const a=phase+branch*2.15, dx=Math.cos(a), dz=Math.sin(a);
        const fork=root.clone().lerp(trunk,.30+branch*.18);
        const tip=vec(x+dx*h*.52-dz*h*.12,y+h*(.68+rand()*.18),z+dz*h*.54+dx*h*.15);
        const joint=vec(x+dx*h*.29+dz*h*.07,y+h*(.43+branch*.029),z+dz*h*.31-dx*h*.10);
        axis(fork,joint,h*.068,h*.046,tones,.36);
        axis(joint,tip,h*.05,h*.023,tones,.62);
        axis(tip,vec(tip.x-dz*h*.18,tip.y+h*.17,tip.z+dx*h*.17),h*.024,h*.013,tones,1);
        if(!low&&branch%2===0)axis(joint,vec(joint.x+dz*h*.15,joint.y+h*.34,joint.z-dx*h*.18),h*.029,h*.011,tones,.93);
      }
    } else if (design===1) {
      const a=vec(x,y,z), b=vec(x,y+h*.49,z);
      axis(a,b,h*.079,h*.033,tones,.24);
      plate(b,h*.62,phase,tones,true);
      if(!low)plate(vec(x-.13*h,y+h*.33,z+.11*h),h*.39,phase+.43,tones,true);
    } else if (design===2) {
      for(let n=0;n<(low?3:5);n++){
        const a=phase+n*2.24, r=n===0?0:.24*h, Y=h*(.55+.37*rand());
        axis(vec(x+Math.cos(a)*r,y,z+Math.sin(a)*r),
          vec(x+Math.cos(a)*(r+h*.12),y+Y,z+Math.sin(a)*(r+h*.12)),h*.102,h*.132,tones,.70,true);
      }
    } else {
      axis(vec(x,y,z),vec(x,y+h*.55,z),h*.109,h*.04,tones,.25);
      for(let n=0;n<3;n++)plate(vec(x+Math.cos(phase+n)*h*.17,y+h*(.25+n*.17),z+Math.sin(phase+n)*h*.17),
        h*(.57+.10*n),phase+n*1.4,tones,false);
    }
  }
  if (!idx.length) return null;
  const g = new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(idx);g.computeBoundingSphere();
  return { g, anchors: stack };
}

// Static seafloor discoveries, not the offshore timed salvage wrecks.
// Coordinates are in foot-world metres and deliberately miss the reef gardens/berths.
export const COASTAL_WRECKS = Object.freeze([
  Object.freeze({ id:'cove_schooner_wreck', x:-693, z:-396, yaw:2.0, seed:117, type:0 }),
  Object.freeze({ id:'outer_harbor_cutter_wreck', x:-671, z:-267, yaw:0, seed:493, type:1 }),
  Object.freeze({ id:'battery_south_cargo_wreck', x:-724, z:121, yaw:1.22, seed:829, type:2 }),
]);

function buildCoastalWreck(q, bed, FM, low) {
  const pos=[], colors=[], ids=[], heightCells=new Map();
  const C=Math.cos(q.yaw), S=Math.sin(q.yaw), waterTag={}, color=new T.Color();
  const woods = (q.type===0 ? [0x38362f,0x555347,0x65574b,0x4e5d55]
    : q.type===1 ? [0x3b342d,0x665039,0x75614c,0x4d5c55]
    : [0x443932,0x675340,0x786755,0x59645a]).map(c=>new T.Color(c));
  const iron=new T.Color(0x3b4139), sediment=new T.Color(0x706e58);
  const zScale=q.type===1?.82:1, width=q.type===2?1.00:q.type===1?.78:.91;
  const limit=FM.FOOT_SWIM.seaY-3.8;
  let seed=q.seed;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const cell=(i,j)=>i*64+j;
  function V(lx,h,lz,fill,wear) {
    const x=q.x+lx*C+lz*S, z=q.z-lx*S+lz*C, floor=bed(x,z), water=FM.waterAt(x,z,waterTag);
    if(!Number.isFinite(floor)||!Number.isFinite(water)||waterTag.k!=='sea'||floor>limit-.16)return -1;
    const y=Math.min(floor+h,limit),i=pos.length/3;
    pos.push(Math.fround(x),Math.fround(y),Math.fround(z));
    color.copy(fill).lerp(sediment,Math.max(0,.13-h*.15)).multiplyScalar(wear);
    colors.push(color.r,color.g,color.b);return i;
  }
  function face(i,j,k) {
    if(i<0||j<0||k<0)return;
    ids.push(i,j,k);
    // Use the very same upper triangles for free-swim/foot bounds. Vertical
    // faces or gaps contribute no floor; interiors are not filled by a box.
    const a=i*3,b=j*3,c=k*3, x=pos[a],z=pos[a+2], bx=pos[b]-x,bz=pos[b+2]-z,cx=pos[c]-x,cz=pos[c+2]-z;
    const det=bx*cz-bz*cx;
    if(Math.abs(det)<1e-5)return;
    const row=[x,z,pos[a+1],bx,bz,pos[b+1]-pos[a+1],cx,cz,pos[c+1]-pos[a+1],1/det];
    for(let l=Math.floor(.5*(Math.min(x,pos[b],pos[c])-q.x));l<=Math.floor(.5*(Math.max(x,pos[b],pos[c])-q.x));l++)
      for(let m=Math.floor(.5*(Math.min(z,pos[b+2],pos[c+2])-q.z));m<=Math.floor(.5*(Math.max(z,pos[b+2],pos[c+2])-q.z));m++){
        const key=cell(l,m);let bucket=heightCells.get(key);if(!bucket)heightCells.set(key,bucket=[]);bucket.push(row);
      }
  }
  function panel(points,fill,dim=1) {
    const n=points.map((p,i)=>V(...p,fill,dim*(.88+(i%3)*.065+rand()*.07)));
    if(n.some(i=>i<0))return;
    face(n[0],n[1],n[2]);face(n[0],n[2],n[3]);
  }
  function timber(a,b,span,fill,thick=.12) {
    const dx=b[0]-a[0], dz=b[2]-a[2], L=Math.hypot(dx,dz)||1;
    const x=-dz/L*span, z=dx/L*span;
    const A=[a[0]+x,a[1],a[2]+z], B=[b[0]+x,b[1],b[2]+z];
    const C=[b[0]-x,b[1],b[2]-z], D=[a[0]-x,a[1],a[2]-z];
    const down=p=>[p[0],p[1]-thick,p[2]];
    panel([A,B,C,D],fill);
    panel([D,C,down(C),down(D)],fill,.70);
    panel([B,A,down(A),down(B)],fill,.79);
    panel([A,D,down(D),down(A)],fill,.91);
    panel([C,B,down(B),down(C)],fill,.79);
  }
  const stations=[[-6.25,.50,1.08],[-4.7,1.53,1.43],[-2.80,2.10,1.54],[-.75,2.21,1.57],[1.44,2.16,1.46],[3.66,1.69,1.31],[5.23,.93,1.29],[6.63,.19,1.35]];
  const timberAt=(k,s,h)=>{const row=stations[k];return [row[1]*width*s*(.49+.51*h),.095+(row[2]+s*.17)*h,row[0]*zScale];};
  // Rib cage and bow stem read as a hull even where sides have broken away.
  for(let k=0;k<stations.length-1;k++){
    const a=stations[k][0]*zScale,b=stations[k+1][0]*zScale;
    timber([0,.19,a],[0,.21,b],.115,woods[0],.26);
  }
  for(let j=0;j<stations.length;j++){
    if(low&&j===2)continue;
    for(const side of [-1,1]){
      const mid=timberAt(j,side,.42);
      timber([0,.23,mid[2]],mid,low?.075:.093,woods[j%3],.16);
      if(!(j===4&&side<0))timber(mid,timberAt(j,side,1.),low?.077:.1,woods[j%3],.135);
    }
  }
  const breaks=q.type===0?[new Set([1,2,5]),new Set([0,3,4])]:q.type===1
    ? [new Set([1,4,5]),new Set([0,1,5])]:[new Set([0,3,5]),new Set([0,2,3])];
  for(let j=0;j<stations.length-1;j++)for(const s of [-1,1]){
    const absent=breaks[s>0?1:0].has(j);
    for(let k=0;k<(low?2:3);k++){
      if(absent&&k>0)continue;
      const levels=low?[.19,.54,.96]:[.17,.43,.68,.96], h0=levels[k], h1=levels[k+1]-.042;
      const p=timberAt(j,s,h0),q0=timberAt(j+1,s,h0+.015),r=timberAt(j+1,s,h1),t=timberAt(j,s,h1-.016);
      if(absent){q0[2] -= .26; r[2] -= .45; r[1] -= .06;}
      panel([p,q0,r,t],woods[(j+k)%woods.length],.87+.13*rand());
      if(!low&&k===2){const ap=timberAt(j,s,1),bp=timberAt(j+1,s,1);timber(ap,bp,.072,woods[0],.10);}
    }
  }
  // Fallen beams and a half deck; there is intentionally no high, intact mast.
  const deckN=low?4:7;
  for(let j=0;j<deckN;j++){
    const z=-4.70+j*.39, width=.8+j*.14;
    timber([-width,.54+.14*j, z*zScale],[width-.19-(j%3)*.15,.50+.14*j,(z+.085*(j%2))*zScale],.162,woods[(j+1)%4],.105);
  }
  timber([-.32,.38,-1.52],[1.28,.33,2.74],.132,woods[2],.22); // snapped mast
  timber([-.6,.32,.9],[-1.69,.29,2.3],.09,woods[1],.14);
  timber([.26,.52,-2.95],[.53,.49,-2.21],.075,iron,.16); // strap bound to remaining timber
  if(!low){
    timber([-.7,.26,3.65],[-1.62,.29,5.44],.087,woods[3],.12);
    timber([1.01,.26,2.8],[2.87,.30,2.18],.087,woods[3],.12);
    timber([-.31,.26,-2.31],[-1.82,.27,-2.88],.073,woods[1],.12);
  }
  if(!ids.length)return null;
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geo.setIndex(ids);geo.computeVertexNormals();geo.computeBoundingSphere();
  function floor(x,z){
    const near=heightCells.get(cell(Math.floor((x-q.x)*.5),Math.floor((z-q.z)*.5)));
    if(!near)return -Infinity;
    let y=-Infinity;
    for(const a of near){
      const dx=x-a[0],dz=z-a[1],i=(dx*a[7]-dz*a[6])*a[9],j=(dz*a[3]-dx*a[4])*a[9];
      if(i>=-1e-6&&j>=-1e-6&&i+j<=1.000001)y=Math.max(y,a[2]+i*a[5]+j*a[8]);
    }
    return y;
  }
  return {geo,floor};
}

export function createCoastalWrecks({footRoot,FM,quality}){
  if(!footRoot||!FM?.waterAt||!FM?.TERRAIN||!FM.CO?.COAST_ON||
     (typeof location!=='undefined'&&new URLSearchParams(location.search).get('coastalwrecks')==='0'))return null;
  const terrain=FM.TERRAIN,low=quality==='low', sites=COASTAL_WRECKS.map(q=>{
    const i=Math.floor((q.x-terrain.X0)/(terrain.G*terrain.CH)),j=Math.floor((q.z-terrain.Z0)/(terrain.G*terrain.CH));
    return {...q,i,name:'chunk_'+i+'_'+j};
  });
  let active=null, last=-Infinity, mesh=null, built=null, cached=null,geometry=null,revision=-1;
  function update(cam,t){
    if(!cam||!Number.isFinite(t)||(t>=last&&t-last<.065))return;
    last=t;
    let near=null,d2=Infinity;
    if(cam.y<=24&&cam.y>-30)for(const q of sites){
      const d=(q.x-cam.x)**2+(q.z-cam.z)**2;
      if(d<d2&&d<(q===active?34:28)**2){near=q;d2=d;}
    }
    if(!near){active=null;if(mesh)mesh.visible=false;return;}
    const chunk=footRoot.getObjectByName(near.name), g=chunk?.geometry;
    if(!chunk?.visible||!g?.attributes.position){active=null;if(mesh)mesh.visible=false;return;}
    if(!built||cached!==near||geometry!==g||revision!==terrain.rev){
      const bed=reefBed(g,terrain,near.i);
      const next=bed?buildCoastalWreck(near,bed,FM,low):null;
      if(!next){active=null;if(mesh)mesh.visible=false;return;}
      if(!mesh){
        mesh=new T.Mesh(next.geo,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}));
        mesh.name='coastal_sunken_wreck';footRoot.add(mesh);
      }else{mesh.geometry.dispose();mesh.geometry=next.geo;}
      mesh.userData.site=near.id;
      built=next;cached=near;geometry=g;revision=terrain.rev;
    }
    active=near;
    mesh.visible=cam.y<26;
  }
  function floor(x,z){
    if(!active||!built||(x-active.x)**2+(z-active.z)**2>55)return -Infinity;
    return built.floor(x,z);
  }
  return {update,floor};
}

export function createHarborReefs({ footRoot, FM, quality, footToHarbor, waveHeight, clock, setReefSchool }) {
  if (!footRoot || !FM?.waterAt || !FM?.TERRAIN || !FM.CO?.COAST_ON ||
      (typeof location !== 'undefined' && new URLSearchParams(location.search).get('reefs') === '0')) return null;
  const low = quality === 'low', terrain = FM.TERRAIN, seaY = FM.FOOT_SWIM.seaY;
  const gardenOff = typeof location !== 'undefined' && new URLSearchParams(location.search).get('divegarden') === '0';
  const sites = HARBOR_REEFS.filter(q => !q.garden || !gardenOff).map(q => {
    const ci=Math.floor((q.x-terrain.X0)/(terrain.G*terrain.CH)), cj=Math.floor((q.z-terrain.Z0)/(terrain.G*terrain.CH));
    return { ...q, ci, name: 'chunk_'+ci+'_'+cj };
  });
  let use = null, chunkGeom = null, last = -Infinity, bed = null, reef = null, fish = null, info = null, rev = -1;
  const W = {}, water = {slope:0,grid:0}, dummy = new T.Object3D(), fishClock={value:0.0};
  const optics = !low && typeof setReefSchool === 'function';
  const data = optics ? new Float32Array(8*5) : null;
  const edge = optics ? [[.64,0],[-.64,0],[0,.64],[0,-.64]] : null;
  let rotationY=0;
  if (optics) {
    const [x,z]=footToHarbor(0,0), [ex,ez]=footToHarbor(1,0);
    rotationY=Math.atan2(z-ez,ex-x);
  }
  function empty() {
    if (reef) reef.visible=false; if (fish) fish.visible=false;
    if (optics) setReefSchool(null,0);
  }
  return function update(cam, t) {
    if (!cam || !Number.isFinite(t) || (t>=last && t-last<1/30)) return;
    last=t;
    let nearest = (use ? 37 : 31) ** 2, q = null;
    for(const s of sites){
      const d=(s.x-cam.x)**2+(s.z-cam.z)**2;
      // Tight default range and brief hysteresis keep a single buffered site.
      if(d<nearest && (s===use || d<31**2)){nearest=d;q=s;}
    }
    if(!q || cam.y>(optics?28:18) || cam.y<-15){empty();return;}
    const chunk=footRoot.getObjectByName(q.name), g=chunk?.geometry;
    if (!chunk?.visible || !g?.attributes.position) {empty();return;}
    if(q!==use || g!==chunkGeom || rev!==terrain.rev){
      use=q;chunkGeom=g;rev=terrain.rev;bed=reefBed(g,terrain,q.ci);
      if(reef){reef.geometry.dispose();reef.visible=false;}
      info=bed ? reefColonyMesh(q,bed,FM,seaY,low) : null;
      if(!info){empty();return;}
      if(!reef){
        reef=new T.Mesh(info.g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));
        reef.name='foot_coral_reef';footRoot.add(reef);
      }else reef.geometry=info.g;
      reef.userData.site=q.id; reef.userData.anchors=info.anchors;
    }
    if(!reef||!info||!bed){empty();return;}
    // At surface-camera height only the refraction signal is needed;
    // skip real reef draws occluded by the opaque ocean above this height.
    const underwaterDraw = cam.y<28;
    reef.visible=underwaterDraw;
    const count=low?4:8;
    if(!fish){
      fish=new T.InstancedMesh(animal('fish', true),
        new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),count);
      const m=fish.material;
      m.onBeforeCompile = s => {
        s.uniforms.reefSwimTime=fishClock;
        s.vertexShader='uniform float reefSwimTime;\n'+s.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\ntransformed.x += .115*smoothstep(0.0,.54,-position.z)*sin(8.0*reefSwimTime + position.z*6.0 + float(gl_InstanceID)*1.9);');
      };
      m.customProgramCacheKey=()=> 'reef_fish';
      fish.name='foot_coral_reef_fish';fish.frustumCulled=false;
      fish.instanceMatrix.setUsage(T.DynamicDrawUsage);footRoot.add(fish);
    }
    const waveT=clock?.value ?? t;
    fishClock.value=waveT;seaWildlifeEnvelope(quality,water);
    let n=0;
    for(let i=0;i<count;i++){
      // Two staggered lanes bank together around the reef, with a breathing
      // collective orbit rather than a line of identical rigid circles.
      const a = q.garden
        ? waveT*.31 - Math.floor(i/2)*.155 + (i%2)*.11 + q.seed*.017 + .035*Math.sin(.83*waveT+i*.49)
        : optics
          ? waveT*.44 - Math.floor(i/2)*.245 + (i%2)*.135 + q.seed*.017 + .047*Math.sin(.94*waveT+i*.74)
          : waveT*.49+i*.214+q.seed*.017;
      const r = q.garden ? 3.58+(i%2)*.58+.18*Math.sin(waveT*.53+i*.61)
        : optics ? 3.75+(i%2)*.64+.32*Math.sin(waveT*.53+i*.81) : 4.2+(i%3)*.54;
      const stride = q.garden ? 1.21 : .79;
      // Low's coarser ocean grid needs the deeper flank of the same route,
      // especially at a Tempest trough. Slope clearance is still verified below.
      const x = q.x+Math.cos(a)*r-(q.garden && low ? 2.2 : 0), z = q.z+Math.sin(a)*r*stride;
      const b=bed(x,z), f=FM.waterAt(x,z,W);
      if(W.k!=='sea'||!Number.isFinite(f)||!Number.isFinite(b))continue;
      const [wx,wz]=footToHarbor(x,z), size=(optics ? .57 : .48)+(i%4)*.06;
      const top=seaY+waveHeight(wx,wz,waveT)-water.grid-water.slope*size*.64-.23-size*.19;
      let floor=Math.max(b,W.h);
      if (optics) {
        let valid=true;
        for(const [dx,dz] of edge) {
          const X=x+dx*size,Z=z+dz*size,Y=bed(X,Z);
          const wet=FM.waterAt(X,Z,W);
          if (!Number.isFinite(wet) || W.k!=='sea' || !Number.isFinite(Y)) {valid=false;break;}
          floor=Math.max(floor,Y,W.h);
        }
        if (!valid) continue;
      }
      for(const stem of info.anchors)if((stem.x-x)**2+(stem.z-z)**2<(stem.radius+size*.64)**2) floor=Math.max(floor,stem.top);
      floor+=.22+size*.14;
      if(top<floor)continue;
      const schoolDepth = q.garden ? .92 + .20*Math.sin(a*.5+waveT*.24) + (i%2)*.23
        : .71+.13*Math.sin(waveT*.8+i);
      const y=Math.max(floor,top-schoolDepth);
      const heading=Math.atan2(-Math.sin(a),Math.cos(a)*stride);
      dummy.position.set(x,y,z);
      dummy.rotation.set(0,heading,q.garden ? .10*Math.cos(a*2.0) : 0);
      dummy.scale.setScalar(size);dummy.updateMatrix();
      fish.setMatrixAt(n,dummy.matrix);
      if (optics) {
        data[n*5]=wx;data[n*5+1]=y;data[n*5+2]=wz;
        data[n*5+3]=heading+rotationY;data[n*5+4]=size;
      }
      n++;
    }
    fish.count=n;fish.visible=n>0&&underwaterDraw;
    if(n)fish.instanceMatrix.needsUpdate=true;
    if (optics) {
      const [hx,hz]=footToHarbor(q.x,q.z);
      setReefSchool(data,n,hx,hz);
    }
  };
}

// ---------- coastal clear-water marine life (visible through crystal-clear shallows) ----------
// Low-poly procedural vertex-coloured geometries (zero textures, zero per-frame allocations).
function buildMarineGeo(tris) {
  const pos = [], col = [];
  const c = new T.Color();
  for (const [a, b, d, hex] of tris) {
    c.setHex(hex);
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], d[0], d[1], d[2]);
    col.push(c.r, c.g, c.b, c.r, c.g, c.b, c.r, c.g, c.b);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

function tropicalFishGeo() {
  // High-contrast golden-turquoise reef fish (+Z forward, +Y dorsal)
  const N = [0, 0.01, 0.34], D = [0, 0.14, 0.04], V = [0, -0.11, 0.04];
  const L = [0.068, 0.01, 0.06], R = [-0.068, 0.01, 0.06];
  const T0 = [0, 0.0, -0.22], T1 = [0, 0.12, -0.40], T2 = [0, -0.11, -0.40];
  const FIN = [0, 0.21, -0.05];
  const gold = 0xffcf48, aqua = 0x26d8d0, navy = 0x185c8a, coral = 0xff784f;
  return buildMarineGeo([
    [N, D, L, gold], [N, R, D, gold], [N, L, V, aqua], [N, V, R, aqua],
    [D, T0, L, aqua], [D, R, T0, aqua], [L, T0, V, navy], [R, V, T0, navy],
    [D, FIN, T0, coral], [D, T0, FIN, coral],
    [T0, T1, T2, gold], [T0, T2, T1, gold],
  ]);
}

function stingrayGeo() {
  // Diamond-winged tropical stingray / manta (+Z nose, +/-X wide pectoral wings, -Z whip tail)
  const N = [0, 0.02, 0.44], C = [0, 0.09, 0.02], B = [0, -0.03, 0.02];
  const WL = [0.68, 0.0, -0.06], WR = [-0.68, 0.0, -0.06];
  const ML = [0.36, 0.03, 0.22], MR = [-0.36, 0.03, 0.22];
  const RL = [0.30, 0.01, -0.32], RR = [-0.30, 0.01, -0.32];
  const TB = [0, 0.01, -0.34], TT = [0, 0.0, -1.08], TL = [0.028, 0.01, -0.34], TR = [-0.028, 0.01, -0.34];
  const back = 0x2a5668, wing = 0x3f7b8e, rim = 0x6ba6b4, belly = 0xdce8e6, tail = 0x1e3c4a;
  return buildMarineGeo([
    [N, C, ML, back], [N, MR, C, back],
    [C, WL, ML, wing], [C, MR, WR, wing],
    [C, RL, WL, rim], [C, WR, RR, rim],
    [C, TB, RL, back], [C, RR, TB, back],
    // underside
    [N, ML, B, belly], [N, B, MR, belly],
    [B, ML, WL, belly], [B, WR, MR, belly],
    [B, WL, RL, belly], [B, RR, WR, belly],
    [B, RL, TB, belly], [B, TB, RR, belly],
    // slender whip tail
    [TL, TT, TR, tail], [TR, TT, TL, tail],
  ]);
}

function seaTurtleGeo() {
  // Olive-emerald sea turtle (+Z head, +/-X sweeping front flippers)
  const C = [0, 0.16, 0.0], F = [0, 0.04, 0.36], A = [0, 0.03, -0.36];
  const L1 = [0.27, 0.04, 0.16], L2 = [0.25, 0.03, -0.18];
  const R1 = [-0.27, 0.04, 0.16], R2 = [-0.25, 0.03, -0.18];
  const B = [0, -0.05, 0.0];
  // head
  const H0 = [0, 0.05, 0.56], HL = [0.075, 0.03, 0.38], HR = [-0.075, 0.03, 0.38];
  // front flippers
  const FL0 = [0.23, 0.01, 0.22], FL1 = [0.64, -0.02, 0.06], FL2 = [0.34, 0.0, 0.01];
  const FR0 = [-0.23, 0.01, 0.22], FR1 = [-0.64, -0.02, 0.06], FR2 = [-0.34, 0.0, 0.01];
  // rear flippers
  const BL0 = [0.16, 0.0, -0.26], BL1 = [0.32, -0.01, -0.46], BL2 = [0.08, 0.0, -0.36];
  const BR0 = [-0.16, 0.0, -0.26], BR1 = [-0.32, -0.01, -0.46], BR2 = [-0.08, 0.0, -0.36];
  const shell = 0x2d6e4c, amber = 0x7a9644, rim = 0x458b5f, skin = 0x628c5c, belly = 0xc8c096;
  return buildMarineGeo([
    [C, F, L1, amber], [C, R1, F, amber],
    [C, L1, L2, shell], [C, R2, R1, shell],
    [C, L2, A, rim], [C, A, R2, rim],
    [B, L1, F, belly], [B, F, R1, belly],
    [B, L2, L1, belly], [B, R1, R2, belly],
    [B, A, L2, belly], [B, R2, A, belly],
    [H0, HL, HR, skin], [H0, HR, HL, skin],
    [FL0, FL1, FL2, skin], [FL0, FL2, FL1, skin],
    [FR0, FR2, FR1, skin], [FR0, FR1, FR2, skin],
    [BL0, BL1, BL2, skin], [BL0, BL2, BL1, skin],
    [BR0, BR2, BR1, skin], [BR0, BR1, BR2, skin],
  ]);
}

export function createCoastalMarineLife({ footRoot, FM, quality, footToHarbor, waveHeight, clock }) {
  if (!footRoot || !FM?.waterAt || !FM?.TERRAIN || !FM.CO?.COAST_ON ||
      (typeof location !== 'undefined' && new URLSearchParams(location.search).get('marinelife') === '0')) return null;
  const low = quality === 'low', ultra = quality === 'ultra';
  const seaY = FM.FOOT_SWIM.seaY;
  const fishCount = low ? 14 : ultra ? 48 : 32;
  const rayCount = low ? 2 : ultra ? 8 : 5;
  const turtleCount = low ? 1 : ultra ? 5 : 3;
  const schoolCount = low ? 2 : ultra ? 5 : 4;
  const shadowCap = low ? 0 : rayCount + turtleCount + schoolCount * 2;
  const timeU = { value: 0 };

  function makeSwimMat(kind) {
    const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    m.onBeforeCompile = s => {
      s.uniforms.uMarineTime = timeU;
      let anim = '';
      if (kind === 'fish') {
        anim = 'transformed.x += 0.085 * smoothstep(0.05, 0.42, -position.z) * sin(9.5 * uMarineTime + position.z * 7.0 + float(gl_InstanceID) * 1.7);';
      } else if (kind === 'ray') {
        anim = 'float wx = abs(position.x); transformed.y += 0.14 * smoothstep(0.14, 0.68, wx) * sin(3.4 * uMarineTime - wx * 4.2 + float(gl_InstanceID) * 2.1);';
      } else {
        anim = 'float fx = abs(position.x); if (position.z > -0.05 && fx > 0.22) transformed.y += 0.12 * smoothstep(0.22, 0.64, fx) * sin(2.6 * uMarineTime + float(gl_InstanceID) * 2.5);';
      }
      s.vertexShader = 'uniform float uMarineTime;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + anim);
    };
    m.customProgramCacheKey = () => 'coastal_marine_' + kind;
    return m;
  }

  const fishMesh = new T.InstancedMesh(tropicalFishGeo(), makeSwimMat('fish'), fishCount);
  fishMesh.name = 'coastal_tropical_fish'; fishMesh.frustumCulled = false; fishMesh.visible = false;
  fishMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);

  const rayMesh = new T.InstancedMesh(stingrayGeo(), makeSwimMat('ray'), rayCount);
  rayMesh.name = 'coastal_stingrays'; rayMesh.frustumCulled = false; rayMesh.visible = false;
  rayMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);

  const turtleMesh = new T.InstancedMesh(seaTurtleGeo(), makeSwimMat('turtle'), turtleCount);
  turtleMesh.name = 'coastal_sea_turtles'; turtleMesh.frustumCulled = false; turtleMesh.visible = false;
  turtleMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);

  let shadowMesh = null;
  if (shadowCap > 0) {
    const sg = new T.CircleGeometry(0.55, 8);
    sg.rotateX(-Math.PI / 2);
    const sm = new T.MeshBasicMaterial({ color: 0x041a22, transparent: true, opacity: 0.34, depthWrite: false });
    shadowMesh = new T.InstancedMesh(sg, sm, shadowCap);
    shadowMesh.name = 'coastal_marine_shadows'; shadowMesh.frustumCulled = false; shadowMesh.visible = false;
    shadowMesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    shadowMesh.renderOrder = 1;
    footRoot.add(shadowMesh);
  }
  footRoot.add(fishMesh, rayMesh, turtleMesh);

  // Pre-allocated anchor slots (no per-frame allocations)
  const MAX_ANCHORS = 14;
  const anchorsX = new Float32Array(MAX_ANCHORS);
  const anchorsZ = new Float32Array(MAX_ANCHORS);
  const anchorsD = new Float32Array(MAX_ANCHORS);
  let anchorCount = 0, lastScanX = Infinity, lastScanZ = Infinity, nextScan = -Infinity, lastTick = -Infinity;
  const W = {}, water = { slope: 0, grid: 0 }, dummy = new T.Object3D();

  function hideAll() {
    fishMesh.visible = false; rayMesh.visible = false; turtleMesh.visible = false;
    if (shadowMesh) shadowMesh.visible = false;
  }

  function scanAnchors(cx, cz) {
    anchorCount = 0;
    const step = 9, range = low ? 36 : 45;
    for (let dz = -range; dz <= range && anchorCount < MAX_ANCHORS; dz += step) {
      for (let dx = -range; dx <= range && anchorCount < MAX_ANCHORS; dx += step) {
        const d2 = dx * dx + dz * dz;
        if (d2 < 36 || d2 > range * range) continue;
        const x = Math.round((cx + dx) / step) * step;
        const z = Math.round((cz + dz) / step) * step;
        const f = FM.waterAt(x, z, W);
        if (W.k !== 'sea' || !Number.isFinite(f)) continue;
        const depth = seaY - W.h;
        if (depth < 1.15 || depth > 8.6) continue;
        // Keep anchors spaced at least 11m apart so schools & rays spread naturally
        let tooClose = false;
        for (let k = 0; k < anchorCount; k++) {
          const ex = anchorsX[k] - x, ez = anchorsZ[k] - z;
          if (ex * ex + ez * ez < 121) { tooClose = true; break; }
        }
        if (tooClose) continue;
        anchorsX[anchorCount] = x; anchorsZ[anchorCount] = z; anchorsD[anchorCount] = depth;
        anchorCount++;
      }
    }
  }

  return function update(cam, t) {
    if (!cam || !Number.isFinite(t) || (t >= lastTick && t - lastTick < 1 / 30)) return;
    lastTick = t;
    if (cam.y > 32 || cam.y < -18) { hideAll(); return; }
    const moved2 = (cam.x - lastScanX) ** 2 + (cam.z - lastScanZ) ** 2;
    if (moved2 > 360 || t >= nextScan || t < nextScan - 5) {
      lastScanX = cam.x; lastScanZ = cam.z; nextScan = t + 1.8;
      scanAnchors(cam.x, cam.z);
    }
    if (anchorCount === 0) { hideAll(); return; }

    const waveT = clock?.value ?? t;
    timeU.value = waveT;
    seaWildlifeEnvelope(quality, water);
    let shN = 0;

    // 1. Tropical fish schools cruising in organic figure-8 / elliptical ribbons
    let fN = 0;
    const activeSchools = Math.min(schoolCount, anchorCount);
    const perSchool = Math.max(1, Math.floor(fishCount / Math.max(1, activeSchools)));
    for (let s = 0; s < activeSchools && fN < fishCount; s++) {
      const ax = anchorsX[s], az = anchorsZ[s];
      const leadAngle = waveT * (0.34 + (s % 3) * 0.06) + s * 1.9;
      const rad = 3.2 + (s % 3) * 1.1;
      for (let j = 0; j < perSchool && fN < fishCount; j++) {
        const lag = j * 0.14;
        const a = leadAngle - lag;
        const lane = ((j % 3) - 1) * 0.55;
        const r = rad + lane + 0.35 * Math.sin(waveT * 0.7 + j * 1.3 + s);
        const x = ax + Math.cos(a) * r;
        const z = az + Math.sin(a) * r * 0.72;
        const f = FM.waterAt(x, z, W);
        if (W.k !== 'sea' || !Number.isFinite(f)) continue;
        const [wx, wz] = footToHarbor(x, z);
        const size = 0.72 + (j % 4) * 0.11;
        const top = seaY + waveHeight(wx, wz, waveT) - water.grid - 0.36;
        const floor = W.h + 0.30;
        if (top <= floor) continue;
        const midY = floor + (top - floor) * (0.42 + 0.18 * Math.sin(waveT * 0.9 + j * 0.8 + s));
        const y = Math.max(floor, Math.min(top, midY));
        const heading = Math.atan2(-Math.sin(a), Math.cos(a) * 0.72);
        dummy.position.set(x, y, z);
        dummy.rotation.set(0.06 * Math.cos(waveT * 1.1 + j), heading, 0.08 * Math.sin(a));
        dummy.scale.setScalar(size);
        dummy.updateMatrix();
        fishMesh.setMatrixAt(fN++, dummy.matrix);
        // Drop a soft seabed shadow under the lead fish of each school
        if (shadowMesh && j < 2 && shN < shadowCap) {
          const hAbove = Math.max(0.2, y - W.h);
          dummy.position.set(x + 0.12 * hAbove, W.h + 0.08, z + 0.10 * hAbove);
          dummy.rotation.set(0, heading, 0);
          dummy.scale.set(0.75 + hAbove * 0.08, 1, 1.35 + hAbove * 0.10);
          dummy.updateMatrix();
          shadowMesh.setMatrixAt(shN++, dummy.matrix);
        }
      }
    }
    fishMesh.count = fN; fishMesh.visible = fN > 0;
    if (fN) fishMesh.instanceMatrix.needsUpdate = true;

    // 2. Gliding stingrays skimming just above the sunlit sandy seabed
    let rN = 0;
    for (let i = 0; i < rayCount; i++) {
      const idx = (i * 2 + 1) % anchorCount;
      const ax = anchorsX[idx], az = anchorsZ[idx];
      const a = waveT * (0.19 + (i % 3) * 0.04) * (i % 2 ? -1 : 1) + i * 2.15;
      const rad = 4.6 + (i % 3) * 1.5;
      const x = ax + Math.cos(a) * rad;
      const z = az + Math.sin(a) * rad * 0.84;
      const f = FM.waterAt(x, z, W);
      if (W.k !== 'sea' || !Number.isFinite(f)) continue;
      const [wx, wz] = footToHarbor(x, z);
      const top = seaY + waveHeight(wx, wz, waveT) - water.grid - 0.52;
      const hover = 0.42 + 0.22 * Math.sin(waveT * 0.55 + i * 1.7);
      const floor = W.h + hover;
      if (top <= floor) continue;
      const y = Math.min(top, floor);
      const dir = i % 2 ? -1 : 1;
      const heading = Math.atan2(-Math.sin(a) * dir, Math.cos(a) * 0.84 * dir);
      const scale = 1.15 + (i % 3) * 0.24;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0.05 * Math.sin(waveT * 0.8 + i), heading, 0.14 * dir);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      rayMesh.setMatrixAt(rN++, dummy.matrix);
      if (shadowMesh && shN < shadowCap) {
        dummy.position.set(x + 0.15 * hover, W.h + 0.07, z + 0.12 * hover);
        dummy.rotation.set(0, heading, 0);
        dummy.scale.set(scale * 1.25, 1, scale * 1.15);
        dummy.updateMatrix();
        shadowMesh.setMatrixAt(shN++, dummy.matrix);
      }
    }
    rayMesh.count = rN; rayMesh.visible = rN > 0;
    if (rN) rayMesh.instanceMatrix.needsUpdate = true;

    // 3. Sea turtles cruising lazily through mid-depth clear shallows
    let tN = 0;
    for (let i = 0; i < turtleCount; i++) {
      const idx = (i * 3 + 2) % anchorCount;
      const ax = anchorsX[idx], az = anchorsZ[idx];
      const a = waveT * (0.14 + (i % 2) * 0.03) + i * 2.6;
      const rad = 5.0 + (i % 2) * 1.8;
      const x = ax + Math.cos(a) * rad;
      const z = az + Math.sin(a) * rad * 0.78;
      const f = FM.waterAt(x, z, W);
      if (W.k !== 'sea' || !Number.isFinite(f)) continue;
      const [wx, wz] = footToHarbor(x, z);
      const top = seaY + waveHeight(wx, wz, waveT) - water.grid - 0.55;
      const floor = W.h + 0.50;
      if (top <= floor) continue;
      const y = Math.max(floor, Math.min(top, floor + (top - floor) * (0.55 + 0.16 * Math.sin(waveT * 0.45 + i))));
      const heading = Math.atan2(-Math.sin(a), Math.cos(a) * 0.78);
      const scale = 1.05 + (i % 2) * 0.22;
      dummy.position.set(x, y, z);
      dummy.rotation.set(0.08 * Math.cos(waveT * 0.5 + i), heading, 0.06 * Math.sin(a));
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      turtleMesh.setMatrixAt(tN++, dummy.matrix);
      if (shadowMesh && shN < shadowCap) {
        const hAbove = Math.max(0.3, y - W.h);
        dummy.position.set(x + 0.14 * hAbove, W.h + 0.07, z + 0.12 * hAbove);
        dummy.rotation.set(0, heading, 0);
        dummy.scale.set(scale * 0.95, 1, scale * 1.10);
        dummy.updateMatrix();
        shadowMesh.setMatrixAt(shN++, dummy.matrix);
      }
    }
    turtleMesh.count = tN; turtleMesh.visible = tN > 0;
    if (tN) turtleMesh.instanceMatrix.needsUpdate = true;

    if (shadowMesh) {
      shadowMesh.count = shN; shadowMesh.visible = shN > 0;
      if (shN) shadowMesh.instanceMatrix.needsUpdate = true;
    }
  };
}
