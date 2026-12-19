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
export function freshwaterFishMesh(clock, count) {
  const g = animal('fish', true);
  const mat = new T.MeshBasicMaterial({
    vertexColors: true, side: T.DoubleSide, transparent: true, depthWrite: false,
    depthTest: true, forceSinglePass: true,
  });
  mat.onBeforeCompile = s => {
    s.uniforms.freshSwimTime = clock;
    s.vertexShader = 'uniform float freshSwimTime;\nvarying vec3 freshView;\n'
      + s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n'
        + 'transformed.x += smoothstep(0.0, 0.54, -position.z) * 0.115'
        + ' * sin(freshSwimTime * 7.0 + position.z * 6.0 + float(gl_InstanceID) * 2.4);')
        .replace('#include <project_vertex>', '#include <project_vertex>\nfreshView = -mvPosition.xyz;');
    // This is the fish's transmitted mesh color, not another water effect.
    // Depth testing still occludes the real geometry against ground and props.
    // Dampen color at grazing angle and distance; keep backlighting legible.
    s.fragmentShader = 'varying vec3 freshView;\n' + s.fragmentShader.replace('#include <opaque_fragment>',
      'float freshUp = dot(normalize(freshView), (viewMatrix * vec4(0.0,1.0,0.0,0.0)).xyz);\n'
      + 'float freshAbove = mix(0.20, 0.46, smoothstep(0.075, 0.60, freshUp)) * smoothstep(-0.02, 0.11, freshUp);\n'
      + 'float freshBelow = 0.63 * (1.0-smoothstep(-0.22,-0.02,freshUp));\n'
      + 'diffuseColor.a *= (freshAbove + freshBelow) * (1.0-smoothstep(18.0, 47.0, length(freshView)));\n'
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
  const low=tier==='low', ultra=tier==='ultra', clock={value:0};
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
      s.vertexShader='uniform float swimTime;\n'+s.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>
        float tail = smoothstep(0.0,0.54,-position.z);
        transformed.${axis} += tail*0.115*sin(swimTime*${(speed/length*4+1).toFixed(2)}+position.z*6.0+float(gl_InstanceID)*2.4);`);
    };
    mat.customProgramCacheKey=()=> 'swim_'+kind;
    const mesh=new T.InstancedMesh(g,mat,count);
    mesh.name='sea_'+kind; mesh.frustumCulled=false; mesh.visible=false;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(mesh);
    groups.push({mesh,kind,count,length,radius,speed,period,phase:groups.length*1.71,
      footprint,bodyTop,wasUp:false,clear:false,check:-1});
  }
  return function update(t,focus,active){
    seaWildlifeEnvelope(tier,water);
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
      if(!pod.clear){mesh.count=0;continue;}
      clock.value=t;
      let used=0;
      for(let i=0;i<count;i++){
        const a=phase+t*speed/radius+i*(kind==='fish'?.074:.21);
        const r=radius+Math.sin(7*i+phase)*(kind==='fish'?2:4);
        const x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r;
        const dist=Math.hypot(focus.x-x,focus.z-z);
        if(dist<length*.6+3)continue;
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
    if(!q || cam.y>(optics?20:3.5) || cam.y<-15){empty();return;}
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
    const underwaterDraw = (!optics && !q.garden) || cam.y<3.25;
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
