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
