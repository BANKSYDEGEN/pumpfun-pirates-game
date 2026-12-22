import * as T from 'three';

const {clamp,lerp,smoothstep:s}=T.MathUtils;
const tau=2*Math.PI;
const v=()=>new T.Vector3();
const damp=(a,b,dt,k=11)=>lerp(a,b,1-Math.exp(-dt*k));
export const broadsideTime=(p,side)=>Math.ceil(Math.max(0,p?.cd?.[side]||0)*10)/10;

// Each hand rests on a fixed rung, arcs out, then catches the next one.
// Using the fractional rung index makes a descent or reversal retrace the climb.
export function rung(step,spacing,i,out) {
  const n=(step-i)*.5, index=Math.floor(n), u=n-index;
  const swing=s(u,.50,.99);
  out.y=(2*swing-2*u)*spacing;
  out.z=Math.sin(Math.PI*swing)*.125;
  out.index=2*index+i+(swing>.97?2:0);
  out.closed=swing<.03||swing>.97;
  return out;
}
export function swimPose(h,i,m) {
  const side=i?1:-1;
  // Phase the hands apart underwater too. Wrists stay in front of their own
  // shoulder, and the pull travels out/down rather than crossing the mask.
  const a=m.stroke+(m.dive?i*.84:i*Math.PI);
  const reach=(1-Math.cos(a))*.5, pull=Math.sin(a);
  const drive=m.drive||0, vertical=m.vertical||0;
  const x=(m.dive?.222:.241)+(.027+.024*drive)*pull+.024*(1-reach);
  const y=-.315+(.052+.037*drive)*reach+.024*Math.sin(2*a);
  h.position.set(side*x,y+.041*vertical*reach,-.285-(.114+.051*drive)*reach);
  h.rotation.set(.28-.58*reach+.31*vertical,-side*(.18+.31*pull),side*(.28+.33*reach),'YXZ');
}
// Swim view is wrist-to-elbow, not wrist-to-shoulder. The forearm has a
// world-length ceiling so camera aspect and reach can't grow the sleeves.
export const swimForearmLength=(d)=>clamp(d,.22,.335);
export function swimElbow(out,wrist,side,width){
  return out.set(side*(.334*width+Math.abs(wrist.x)*.10),wrist.y-.225,wrist.z+.185);
}
// Presentation only. The walker owns the floor, slide steering, air time and speed.
export function createMotion(){
  const m={time:0,stride:0,stroke:0,drive:0,run:0,walk:0,air:0,slide:0,vertical:0,land:0,impact:0,knee:0,
    recoil:0,fireSide:'',step:0,eyes:0,water:null,waterOffset:0,wasAir:false,reach:[v(),v()],
    contacts:[false,false],rungs:[{},{}],kind:'',heading:0,lean:0,grip:0,station:'',exit:0};
  m.reset=()=>{
    m.water=null;m.wasAir=false;m.impact=m.recoil=m.run=m.walk=m.air=m.slide=m.eyes=m.grip=0;
    m.waterOffset=m.lean=m.vertical=m.drive=0;m.kind='';m.station='';m.lastKind='';
  };
  m.tick=(dt,t,w,data,mode,vr,quiet)=>{
    dt=clamp(dt,0,.08);
    m.time=t;m.contacts.fill(false);m.lastKind=m.kind;
    const foot=mode==='foot'||mode==='deck';
    const swim=foot&&!!(w?.body?.swim||w?.freeSwimming);
    const ladder=foot&&w?.ridePose==='ladder',zip=foot&&!!w?.ride?.isZipline;
    const speed=foot?Math.min(10,Math.max(0,w?.speed||0)):0;
    const mantle=foot&&!!w?.ride?.mantle;
    m.mantle=mantle?(w.mantle||0):0;
    m.kind=mantle?'mantle':ladder?'ladder':zip?'zip':swim?'swim':foot?'ground':mode;
    m.dive=swim&&!!w.freeSwimming;
    const air=foot&&!!w?.air&&!swim&&!w?.ride;
    if(m.wasAir&&!air&&m.kind==='ground'){
      m.land=0;m.impact=clamp((w?.body?.impact||5)/10,.22,1);
      vr?.pulse(0,.28*m.impact,45);vr?.pulse(1,.28*m.impact,45);
    }
    m.land+=dt;m.wasAir=air;
    if(m.kind!=='ground')m.impact=0;
    m.knee=m.impact*Math.sin(Math.PI*clamp(m.land/.26,0,1))*Math.exp(-m.land*4);
    m.air=damp(m.air,air?clamp((w.vy||0)/7,-1,1):0,dt,16);
    m.slide=damp(m.slide,foot&&w?.slide?1:0,dt,16);
    m.run=damp(m.run,m.kind==='ground'&&!air&&!w?.slide?s(speed,3.6,9.4):0,dt);
    m.walk=damp(m.walk,m.kind==='ground'&&!air&&!w?.slide?s(speed,.12,4.2):0,dt);
    // One cycle spans two footfalls. Top speed used to produce five
    // arm pumps per second and made the camera bounce faster than a stride.
    const cadence=lerp(5.78,10.95,s(speed,3.8,9.6))*s(speed,0,1.7);
    m.stride=(m.stride+dt*(air?1:cadence))%tau;
    m.quiet=!!quiet;
    m.drive=damp(m.drive,swim?clamp(speed/6.4,0,1):0,dt);
    m.vertical=damp(m.vertical,swim?clamp((data?.diveVy||0)/2.45,-1,1):0,dt);
    m.stroke=(m.stroke+dt*(1.45+3.2*m.drive+1.08*Math.abs(m.vertical)))%tau;
    m.recoil=Math.max(0,m.recoil-dt*2.9);
    const move=vr||quiet?0:1;
    m.eyes=move*(.009*m.run*Math.sin(m.stride*2-.35)-.085*m.knee-.018*m.slide);
    m.lean=move*.008*m.slide;
    if(foot&&m.water!==null&&m.water!==m.dive&&swim){
      m.waterOffset=m.dive?.49:-.49;
      vr?.pulse(0,.18,36);vr?.pulse(1,.18,36);
    }
    m.water=swim?m.dive:null;
    m.waterOffset=swim?damp(m.waterOffset,0,dt,18):0;
    m.eyes+=m.waterOffset;
    if(swim&&!m.dive)m.eyes+=move*.016*Math.sin(m.stroke*2)*(.4+.6*m.drive);
    if(ladder){
      m.heading=w.yaw;m.grip=clamp(data?.ladderOver||0,0,1);
      const gap=clamp(data?.ladderSpacing||.32,.18,.76);
      const step=data?.ladderStep??w.y/gap;
      for(let i=0;i<2;i++){
        const idx=m.rungs[i].index;
        const k=rung(step,gap,i,m.rungs[i]);
        const side=i?1:-1, over=s(m.grip,.06,.92);
        const cross=side*(.20+.052*over),ahead=.32-k.z*(1-over)+over*.072;
        // +Z is the walker forward vector. Hands remain on the ladder during free look.
        const h=gap*Math.round(1.38/gap)+k.y;
        m.reach[i].set(-cross*Math.cos(w.yaw)+ahead*Math.sin(w.yaw),lerp(h,.97-side*.04,over),
          cross*Math.sin(w.yaw)+ahead*Math.cos(w.yaw));
        m.contacts[i]=true;
        if(k.closed&&idx!==undefined&&idx!==k.index)vr?.pulse(i,.2,24);
      }
    }
    return m;
  };
  return m;
}
// Follow an arc from the elbow. The lead hand comes in a little before
// reaching its highest point. The trailing hand drops past the lower corner.
export function groundPose(root,i,m){
  const side=i?1:-1, run=m.run, walk=m.walk*(1-run), step=m.stride;
  const reach=side*Math.sin(step);
  // Fold the elbow on the forward stroke; the backswing hangs naturally.
  // Opposite-arm footfalls still share the existing locomotion clock.
  const lead=s(Math.max(0,reach),0,1)-s(Math.max(0,-reach),0,1);
  const lift=side*Math.sin(step-.30),forward=side*Math.sin(step+.20);
  const swing=(m.quiet?.56:1)*(.038*walk+.086*run);
  const brace=.072*m.knee;
  root.position.set(side*(.289-.02*run-swing*.38*forward+.054*m.slide),
    -.425+.026*walk+.071*run+lift*swing+.022*run*lead+.048*m.air-brace+.138*m.slide,
    -.350-.033*walk-.049*run-swing*1.20*reach-.050*lead*run-.157*m.slide-.055*m.air);
  root.rotation.set(.025+.18*run+lift*swing*1.42-.21*m.slide+.22*m.air,
    side*(-.09-.13*run-.078*reach*run),side*(.11+.12*run+.54*m.slide-.064*forward*run),'YXZ');
}
