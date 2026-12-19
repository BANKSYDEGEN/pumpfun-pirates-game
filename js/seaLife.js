// Local ambience only. One indexed school per species. All measurements in
// body lengths with the nose on +Z. Mammals flex vertically, fish laterally.
import * as T from 'three';

function animal(kind, low) {
  const whale = kind === 'whale', shark = kind === 'shark', fish = kind === 'fish';
  const mammal = whale || kind === 'dolphin';
  const back = new T.Color(whale ? 0x243953 : shark ? 0x405964 : fish ? 0x128e94 : 0x477e9e);
  const belly = new T.Color(fish ? 0xffe098 : 0xcadede);
  const pos=[], rgb=[], indices=[], sides=low ? 8 : 16;
  const point=(x,y,z,c)=>{ pos.push(x,y,z); rgb.push(c.r,c.g,c.b); };
  const radius=whale ? 0.145 : fish ? 0.158 : 0.103;
  const profile=[[-0.45,.12],[-.33,.28],[-.20,.59],[-.06,.86],[.10,1],[.24,.94],
    [.34,whale?.87:.74],[.39,whale?.69:.51],[.415,whale?.58:mammal?.22:.38],[.49,whale?.34:.15],[.50,.015]];
  for(let j=0;j<profile.length;j++){
    const [z,r]=profile[j];
    for(let i=0;i<sides;i++){
      const a=i*2*Math.PI/sides, y=Math.sin(a);
      const tone = back.clone().lerp(belly,T.MathUtils.smoothstep(-y,-.04,.62));
      if(fish && (j===3 || j===5)) tone.multiplyScalar(.5);
      point(Math.cos(a)*r*radius*(fish?.44:1),y*r*radius,z,tone);
      const u=j*sides+i,v=j*sides+(i+1)%sides;
      if(j) indices.push(u-sides,v-sides,u,u,v-sides,v);
    }
  }
  // Faceted fins with a ridge along the leading edge.
  function fin(a,b,c,ridge,color=back){
    const n=pos.length/3;
    for(const p of [a,b,c,ridge]) point(...p,color);
    for(const i of [0,1,3,1,2,3,2,0,3,0,2,1])indices.push(n+i);
  }
  fin([0,radius*.6,.13],[0,whale?.18:shark?.27:.20,-.10],[0,.05,-.14],[.024,radius,0]);
  for(const s of [-1,1]){
    fin([s*.035,0,.23],[s*(whale?.31:.205),-.068,-.08],[s*.04,0,.025],[s*.09,-.033,.12]);
    const tint=fish ? new T.Color(0xf6af38) : back;
    if(mammal) fin([0,0,-.35],[s*.22,0,-.54],[0,0,-.48],[s*.06,.024,-.43]);
    else fin([0,0,-.34],[0,s*(shark && s>0?.245:.15),-.57],[0,0,-.47],[.02,s*.05,-.43],tint);
    const x=s*radius*(fish?.34:whale?.88:.76),z=.325;
    fin([x,.03,z-.023],[x,.03,z+.023],[x,.002,z],[x+s*.017,.02,z],new T.Color(0x061421));
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}

// Currents/pitch change the body silhouette, not the pod's circle. Cover
// the whole circle (including the largest per-animal radius and nose/tail)
// before letting any dolphin start a leap. The extra grid cell covers the
// gap between shelf samples. No new geometry or per-animal shore queries.
export function dolphinOrbitDeep(land, x, z, radius, length) {
  const edge=radius+4+length*.64+4, step=4, n=Math.ceil(edge/step);
  for(let dz=-n;dz<=n;dz++)for(let dx=-n;dx<=n;dx++){
    if(dx*dx+dz*dz>(n+.5)**2)continue;
    if(land(x+dx*step,z+dz*step))return false;
  }
  return true;
}

export function seaLife(scene, islands, wave, tier, splash, swimmer = null) {
  const low=tier==='low', ultra=tier==='ultra', clock={value:0};
  const dummy=new T.Object3D();
  const groups=[];
  let nextSound=0;
  // Keep pods in fixed ocean cells so rotating the camera never drags them along.
  for(const [kind,count,length,radius,speed,period] of [
    ['fish',low?5:ultra?22:12,.83,11,5,4.5], ['dolphin',low?2:4,3.3,26,8,6],
    ['shark',low?1:2,4.9,31,4,13], ['whale',1,16,52,4.5,23]]) {
    const g=animal(kind,low), mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
    const axis=kind==='fish'||kind==='shark'?'x':'y';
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
      wasUp:new Uint8Array(count),clear:false,check:-1});
  }
  return function update(t,focus,active){
    for(const pod of groups){
      const {mesh,kind,count,length,radius,speed,period,phase}=pod;
      if(!active){mesh.visible=false;pod.check=-1;continue;}
      const span=radius*2.6+60;
      const ix=Math.round(focus.x/span-phase), iz=Math.round(focus.z/span+phase);
      const cx=(ix+phase)*span, cz=(iz-phase)*span;
      const changed=ix!==pod.ix || iz!==pod.iz;
      const dolphin=kind==='dolphin';
      const zone=dolphin ? islands.harborZone : null;
      const zoneChanged=dolphin && zone!==pod.zone;
      if(changed || zoneChanged || t>=pod.check || t<pod.check-1){
        const previous=pod.clear;
        const shelf=zone?.wildlifeLand || zone?.land;
        pod.clear=islands.isFree(cx,cz,radius+length+5) &&
          (!dolphin || !shelf || dolphinOrbitDeep(shelf,cx,cz,radius,length));
        pod.check=t+.75;pod.ix=ix;pod.iz=iz;
        if(dolphin)pod.zone=zone;
        if(changed || zoneChanged || (dolphin && previous!==pod.clear))pod.wasUp.fill(0);
      }
      mesh.visible=false;
      if(!pod.clear){if(dolphin)mesh.count=0;continue;}
      clock.value=t;
      let used=0;
      for(let i=0;i<count;i++){
        const a=phase+t*speed/radius+i*(kind==='fish'?.074:.21);
        const r=radius+Math.sin(7*i+phase)*(kind==='fish'?2:4);
        const x=cx+Math.cos(a)*r,z=cz+Math.sin(a)*r;
        const u=(t/period+phase+i*.082)%1, jump=kind==='fish'||kind==='dolphin';
        const width=kind==='fish'?.18:.24;
        const k=u/width;
        const up=jump ? (k<1 ? 4*k*(1-k) : -1) : Math.cos(u*2*Math.PI);
        const lift=jump ? up*(kind==='fish'?1.12:3.25)-length*.20 :
          kind==='shark' ? up*.59-.86 : up*2.2-3.36;
        const dist=Math.hypot(focus.x-x,focus.z-z);
        const surfaced=lift>-.1*length;
        if(!surfaced && pod.wasUp[i] && t>=nextSound && dist<85 && i<3){
          splash(x,z,length,dist);nextSound=t+1.3;
        }
        pod.wasUp[i]=+surfaced;
        if (swimmer && kind === 'fish' && i < 6 && lift < -0.08 && dist < 48) {
          // Same path, pose and wave height as the surface school.
          swimmer(x, wave(x,z,t) + lift, z, -a);
        }
        if(lift < -length*.48 || dist < length*.6+3)continue;
        dummy.position.set(x,wave(x,z,t)+lift,z);
        dummy.rotation.set(jump?(2*k-1)*.76:Math.sin(u*2*Math.PI)*.16,-a,.06*Math.sin(a),'YXZ');
        dummy.scale.setScalar(length*(1-.065*(i%3)));dummy.updateMatrix();
        mesh.setMatrixAt(used++,dummy.matrix);
      }
      mesh.count=used;mesh.visible=used>0;
      if(used)mesh.instanceMatrix.needsUpdate=true;
    }
  };
}
