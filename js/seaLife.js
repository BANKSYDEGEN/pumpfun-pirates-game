// Local wildlife only. Real swimmers use the same positions for surface
// transmission, bubbles and spray. Body lengths in metres, nose faces +Z.
import * as T from 'three';
import { seaWildlifeEnvelope } from './ocean.js';
import { swimMesh } from './swimRig.js';
import { sharkKinds } from './marineForms.js';

export function freshwaterFishMesh(clock,count,eyeDepth={value:0},kind='fish',low=false) {
  const mesh=swimMesh(kind,low,count,clock,{eyeDepth,balanced:!low&&kind!=='leviathan'});
  mesh.name='foot_freshwater_'+kind;
  mesh.renderOrder=3.1; // after local water, before the waterfall
  mesh.count=0;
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

// Average interval, first peak, ballistic height, tail frequency (rad/s).
// Spaced peaks plus a small deterministic variation keep the school together
// and avoid a per-frame dice roll that changes with the frame rate.
const SWIM = {
  fish:    [143, 54,     .34,  12.2],
  dolphin: [68,  27.675,1.62,   5.62],
  shark:   [227,132,    1.04,   3.28],
  hammerhead:[281,179,  .52,   3.7],
  tiger:   [303,146,     .61,   2.8],
  blacktip:[159, 46,     .88,   5.1],
  whale:   [105, 89.4,  2.15,   1.64],
  blueWhale:[257,114,    .14,   1.1],
  orca:    [173, 72,    2.02,   3.2],
};
function peakTime(kind,t) {
  const [interval,first]=SWIM[kind];
  const turn=Math.max(0,Math.round((t-first)/interval));
  return first+turn*interval+Math.sin(turn*7.37)*interval*.063;
}

// Let the larger surface events finish before another animal jumps. Test
// the scheduled peaks so the result is independent of update rate and camera.
const precedence=['dolphin','whale','blueWhale','orca',...sharkKinds,'fish'];
function separatedPeak(kind,peak) {
  for(const other of precedence){
    if(other===kind)break;
    if(Math.abs(peak-peakTime(other,peak))<(other==='blueWhale'||kind==='blueWhale'?7:4))return false;
  }
  return true;
}

export function seaLife(scene,islands,wave,tier,splash,swimmer=null,dolphinOptics=null,spray=null,{defer=false,balanced=false}={}) {
  const low=tier==='low', ultra=tier==='ultra',clock={value:0},immersed={value:0};
  const dummy=new T.Object3D(),groups=[],water={slope:0,grid:0};
  let nextSound=0,previous=-Infinity;
  // Species sharing the same range use a common cell grid. Reserve just
  // one whale and one or two sharks across all the variants in that cell.
  for(const [kind,count,length,radius,speed,period,phase,bodyTop] of [
    ['fish',low?5:ultra?22:12,.83,11,4.1,4.5,0,.22],
    ['dolphin',low?2:4,3.3,26,8,6,1.71,.21],
    ['shark',1,4.9,31,4,13,3.42,.225],
    ['hammerhead',1,3.65,31,3.45,12,3.42,.27],
    ['tiger',1,4.35,31,3.05,15,3.42,.225],
    ['blacktip',1,1.85,31,4.6,6,3.42,.22],
    ['whale',1,16,52,4.5,23,5.13,.21],
    ['blueWhale',1,24,52,3.4,33,5.13,.20],
    ['orca',low?2:3,6.5,35,6.4,9,6.84,.34],
  ]){
    const sharkIndex=sharkKinds.indexOf(kind);
    const pod={mesh:null,kind,count,length,radius,speed,period,phase,sharkIndex,
      bodyTop,wasUp:false,clear:false,check:-1};
    groups.push(pod);
    if(!defer) makePod(pod);
  }
  function makePod(pod) {
    const {kind,count,sharkIndex}=pod;
    const mesh=swimMesh(kind,low,count,clock,{immersed,balanced});
    mesh.name='sea_'+(sharkIndex>0?'shark_':'')+kind;
    mesh.visible=false;mesh.count=0;scene.add(mesh);
    return pod.mesh=mesh;
  }
  return function update(t,focus,active,view=null){
    seaWildlifeEnvelope(tier,water);
    const eye=active&&view?.submerged ? view.camera : null;
    const cut=t<previous||t-previous>.5;
    if(t<previous)nextSound=0;
    previous=t;immersed.value=eye?1:0;clock.value=t;
    let built=false;
    for(const pod of groups){
      const {kind,count,length,radius,speed,period,phase,bodyTop,sharkIndex}=pod;
      let {mesh}=pod;
      if(!active){if(mesh){mesh.visible=false;mesh.count=0;}pod.check=-1;pod.wasUp=false;continue;}
      const span=radius*2.6+60;
      const ix=Math.round(focus.x/span-phase),iz=Math.round(focus.z/span+phase);
      const cx=(ix+phase)*span,cz=(iz-phase)*span;
      const fish=kind==='fish',dolphin=kind==='dolphin',whale=kind==='whale';
      const blue=kind==='blueWhale',orca=kind==='orca';
      const slot=sharkIndex<0?0:(sharkIndex-ix-iz)&3;
      if(slot>=(low?1:2)||((whale||blue)&&Boolean((ix+iz)&1)!==blue)){
        if(mesh){mesh.count=0;mesh.visible=false;}pod.wasUp=false;pod.check=-1;continue;
      }
      const zone=islands.harborZone,changed=ix!==pod.ix||iz!==pod.iz||zone!==pod.zone;
      const peak=peakTime(kind,t),tau=t-peak,half=Math.sqrt(2*SWIM[kind][2]/9.81);
      const wantsBreach=!slot&&Math.abs(tau)<(blue?9:whale?7:4)&&separatedPeak(kind,peak);
      if(changed||cut||wantsBreach!==pod.wantsBreach||t>=pod.check){
        const shelf=zone?.wildlifeLand||zone?.land;
        pod.clear=islands.isFree(cx,cz,radius+length+5);
        // The harbor height field is static within a zone. Cache a whole
        // route test, rather than probing hundreds of points on every frame.
        if(changed||pod.deep===undefined||pod.shelf!==shelf||(wantsBreach&&!pod.wantsBreach)){
          pod.shelf=shelf;
          pod.deep=!shelf||dolphinOrbitDeep(shelf,cx,cz,radius,length);
        }
        if(dolphin||zone?.wildlifeLand)pod.clear=pod.clear&&pod.deep;
        pod.breach=wantsBreach&&pod.clear&&pod.deep;
        pod.wantsBreach=wantsBreach;pod.check=t+.75;pod.ix=ix;pod.iz=iz;pod.zone=zone;
        if(changed||cut||!pod.clear)pod.wasUp=false;
      }
      if(!mesh) {
        // Avoid building every possible fish before the title is playable, and
        // don't compile an entire pod lineup on a single frame after casting off.
        if(built||(!pod.clear&&!(eye&&fish&&view.shoreCount&&view.shoreGround)))continue;
        mesh=makePod(pod);
        built=true;
      }
      mesh.visible=false;
      // The underwater shelf can share fish slots across distant anchors.
      // Otherwise the entire pod fits in a fixed, conservative cell sphere.
      mesh.frustumCulled=!(eye&&fish);
      if(changed||!mesh.boundingSphere){
        mesh.boundingSphere ??= new T.Sphere();
        mesh.boundingSphere.center.set(cx,0,cz);
        mesh.boundingSphere.radius=radius+length+12;
      }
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
          mesh.userData.pose(used,i*2.4,11.2);mesh.setMatrixAt(used++,dummy.matrix);
        }
      }
      if(!pod.clear&&!used){mesh.count=0;continue;}
      for(let i=0;pod.clear&&i<count&&used<count;i++){
        const seed=phase+i*2.4;
        const scale=length*(orca&&i===2?.74:1-.065*(i%3));
        const u=(t/period+phase+i*.082)*2*Math.PI;
        // Fish draft in loose ranks, sharks patrol separately, dolphins
        // stagger side by side. Face the derivative of the moving lane.
        const lane=slot?-8:fish?(i%4-1.5)*.76:Math.sin(7*i+phase)*2.45;
        const offset=fish?Math.floor(i/4)*.108+.041*(i%4):slot*1.8+i*(dolphin?.21:orca?.27:1.12);
        const beat=t*(fish?.91:.33)+seed;
        const a=phase+t*speed/radius+offset+(fish?.055:.023)*Math.sin(beat);
        const r=radius+lane+(fish?.44:1.25)*Math.sin(u*.37+seed);
        const dr=(fish?.44:1.25)*.37*2*Math.PI/period*Math.cos(u*.37+seed);
        const forward=r*(speed/radius+(fish?.055*.91:.023*.33)*Math.cos(beat));
        const x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r,heading=-a+Math.atan2(dr,forward);
        const dist=Math.hypot(focus.x-x,focus.z-z);
        if(!eye&&dist<scale*.6+3){if(!i)pod.wasUp=false;continue;}
        const rate=SWIM[kind][3]*(1+.058*Math.sin(seed));
        let roll=.052*Math.sin(a)-.047, pitch=.075*Math.cos(u);
        const clearance=scale*(bodyTop+.59*(Math.abs(Math.sin(pitch))+Math.abs(Math.sin(roll))+water.slope))+water.grid+.18;
        const drift=(fish?.16:dolphin?.5:whale?1.8:blue?3.5:1.1)*(.5+.5*Math.sin(u));
        const depth=clearance+drift;
        let lift=-depth,effort=(blue?.63:whale?.71:.83)+.17*Math.cos(u*.72);
        let breaching=false;
        if(i===0&&pod.breach&&blue){
          // The long back rolls through the surface while most of the body
          // remains in the water. Ease in and out over eighteen seconds.
          const turn=tau*Math.PI/9, surface=(.5+.5*Math.cos(turn))**2;
          breaching=true;
          lift=T.MathUtils.lerp(-depth,SWIM[kind][2],surface);
          pitch=T.MathUtils.lerp(pitch,.18*Math.sin(turn),surface);
          roll+=.30*surface;
          effort*=1-.65*surface;
        }else if(i===0&&pod.breach){
          // Match velocity at both water crossings. Underwater thrust eases
          // in from cruising depth, then the body coasts under gravity.
          const v=9.81*half,edge=Math.abs(tau)-half,ramp=2*depth/v;
          if(edge<ramp){
            breaching=true;
            const blend=T.MathUtils.clamp(1-edge/ramp,0,1);
            const vy=edge<=0?-9.81*tau:-Math.sign(tau)*v*blend;
            lift=edge<=0?4.905*(half*half-tau*tau):depth*(blend*blend-1);
            pitch=T.MathUtils.lerp(pitch,-Math.atan2(vy,forward),Math.sqrt(blend));
            roll+=blend*(whale?.63:orca?.42:dolphin?.21:.085)*Math.cos(Math.PI*tau/(half*2));
            effort=edge<0?.19+.83*(tau/half)**2:T.MathUtils.lerp(effort,1.02,blend);
          }
        }
        const y=wave(x,z,t)+lift;
        if(eye&&(x-eye.x)**2+(y-eye.y)**2+(z-eye.z)**2<(.25+scale*.17)**2)continue;
        if(i===0){
          const up=breaching&&lift>0;
          if(up!==pod.wasUp&&breaching&&!cut&&!changed&&dist<85){
            spray?.(x,z,heading,blue?4:scale,t,!up);
            if(!up&&t>=nextSound&&dist<(fish?26:orca?55:85)){splash?.(x,z,blue?4:scale,dist);nextSound=t+1.3;}
          }
          pod.wasUp=up;
        }
        if(swimmer&&fish&&i<6&&dist<48&&!breaching)swimmer(x,y,z,heading);
        if(dolphinOptics&&dolphin&&!breaching&&lift<-.35&&lift>-4.7&&dist<52)
          dolphinOptics(x,y,z,heading,scale);
        dummy.position.set(x,y,z);dummy.rotation.set(pitch,heading,roll,'YXZ');
        dummy.scale.setScalar(scale);dummy.updateMatrix();
        mesh.userData.pose(used,seed,rate,effort,fish||sharkIndex>=0?-.23:0);
        mesh.setMatrixAt(used++,dummy.matrix);
      }
      mesh.count=used;mesh.visible=used>0;
      if(used)mesh.userData.flush();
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
      fish=swimMesh('fish',low,count,fishClock);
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
      fish.userData.pose(n,i*1.9,8.3,.83,-.43);
      fish.setMatrixAt(n,dummy.matrix);
      if (optics) {
        data[n*5]=wx;data[n*5+1]=y;data[n*5+2]=wz;
        data[n*5+3]=heading+rotationY;data[n*5+4]=size;
      }
      n++;
    }
    fish.count=n;fish.visible=n>0&&underwaterDraw;
    if(n)fish.userData.flush();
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

// Fixed swim lanes beside the quay, boardwalk and recovery ladders. Gill's
// designs are scenery here; fishing and catch rewards remain at the lagoon.
export const GILL_HARBOR_LANES = Object.freeze([
  [-150,66,3.2], [-98,66,3.2], [-46,66,3.2], [6,66,3.2], [58,66,3.2],
  [-255,22,4.0], [-195,22,4.0], [-135,23,4.0], [-78,22,4.0],
  [-118,40,3.2], [-180,52,3.2], [-7.5,17,3.2], [39.5,19,3.2],
  [98,45,3.4], [98,87,3.4], [117,87,3.4],
  [-224,-44,3.0,'cove'],
]);
export function createHarborGillShoals({footRoot,FM,low,footToHarbor,waveHeight,timeU}) {
  if (!FM.CO?.t2w) return null;
  const lanes = GILL_HARBOR_LANES.map(([lx,lz,r,kind='sea'],i) => {
    const [x,z]=FM.CO.t2w(lx,lz);
    return {x,z,r,kind,i};
  });
  const maxFish=low?6:10, W={}, dummy=new T.Object3D();
  let mesh=null;
  function waterSite(x,z,kind) {
    const y=FM.waterAt(x,z,W);
    return W.k===kind&&Number.isFinite(y)&&Number.isFinite(W.h) ? y : null;
  }
  return function tick(cam,t,grid) {
    if(mesh){mesh.count=0;mesh.visible=false;}
    // The nearest *authored* lane is stable until the next dock section.
    // Nothing swims toward the camera and there is never more than one draw.
    let lane=null,best=24*24;
    for(const q of lanes){
      const d=(cam.x-q.x)**2+(cam.z-q.z)**2;
      if(d<best){lane=q;best=d;}
    }
    if(!lane||cam.y>18||cam.y< -10)return;
    const {x:cx,z:cz,r,kind,i:site}=lane;
    let n=0;
    for(let i=0;i<maxFish;i++){
      const a=t*.43+site*.61-i*.23, radius=r+(i%3-1)*.34;
      const x=cx+Math.cos(a)*radius,z=cz+Math.sin(a)*radius*.69;
      let surface=waterSite(x,z,kind);
      if(surface===null)continue;
      const h=W.h, heading=Math.atan2(-Math.sin(a),Math.cos(a)*.69);
      if(kind==='sea'){
        const [wx,wz]=footToHarbor(x,z);
        surface+=waveHeight(wx,wz,t)-grid;
      }
      const y=surface-(kind==='cove'?.64:1.05)-.12*Math.sin(t*1.4+i);
      if(y<h+.31||Math.abs(cam.y-y)>13)continue;
      // Check nose and tail, so a saved bank edit cannot put fish in stone.
      const size=.44+(i%4)*.07, dx=Math.sin(heading)*size*.6, dz=Math.cos(heading)*size*.6;
      if(waterSite(x+dx,z+dz,kind)===null||y<W.h+.25||
         waterSite(x-dx,z-dz,kind)===null||y<W.h+.25)continue;
      if(!mesh){
        mesh=swimMesh('snapper',low,maxFish,timeU,{balanced:!low});
        mesh.name='harbor_gill_shoals';
        footRoot.add(mesh);
      }
      dummy.position.set(x,y,z);
      dummy.rotation.set(.05*Math.sin(t+i),heading,.07*Math.cos(a),'YXZ');
      dummy.scale.setScalar(size);
      dummy.updateMatrix();
      mesh.userData.pose(n,i*1.9,11.5,.77,.13);
      mesh.setMatrixAt(n++,dummy.matrix);
    }
    if(mesh&&n){mesh.count=n;mesh.visible=true;mesh.userData.flush();}
  };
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
  const tickGill = createHarborGillShoals({footRoot,FM,low,footToHarbor,waveHeight,timeU});

  function makeSwimMat(kind) {
    const m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    m.onBeforeCompile = s => {
      s.uniforms.uMarineTime = timeU;
      let anim = '';
      if (kind === 'ray') {
        anim = 'float wx = abs(position.x); transformed.y += 0.14 * smoothstep(0.14, 0.68, wx) * sin(3.4 * uMarineTime - wx * 4.2 + float(gl_InstanceID) * 2.1);';
      } else {
        anim = 'float fx = abs(position.x); if (position.z > -0.05 && fx > 0.22) transformed.y += 0.12 * smoothstep(0.22, 0.64, fx) * sin(2.6 * uMarineTime + float(gl_InstanceID) * 2.5);';
      }
      s.vertexShader = 'uniform float uMarineTime;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + anim);
    };
    m.customProgramCacheKey = () => 'coastal_marine_' + kind;
    return m;
  }

  const fishMesh = swimMesh('fish',true,fishCount,timeU);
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
    const waveT = clock?.value ?? t;
    timeU.value = waveT;
    seaWildlifeEnvelope(quality, water);
    tickGill?.(cam, waveT, water.grid);
    if (cam.y > 32 || cam.y < -18) { hideAll(); return; }
    const moved2 = (cam.x - lastScanX) ** 2 + (cam.z - lastScanZ) ** 2;
    if (moved2 > 360 || t >= nextScan || t < nextScan - 5) {
      lastScanX = cam.x; lastScanZ = cam.z; nextScan = t + 1.8;
      scanAnchors(cam.x, cam.z);
    }
    if (anchorCount === 0) { hideAll(); return; }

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
        const size = 0.53 + (j % 4) * 0.08;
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
        fishMesh.userData.pose(fN, s * 1.42 + j * 1.7, 9.5, .85, -.37);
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
    if (fN) fishMesh.userData.flush();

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
