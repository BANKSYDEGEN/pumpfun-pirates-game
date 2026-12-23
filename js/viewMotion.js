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
  out.release=Math.sin(Math.PI*swing);
  out.closed=swing<.03||swing>.97;
  return out;
}
const back=new T.Vector3(0,0,1),aim=v(),twist=new T.Euler(),offset=new T.Quaternion();
// Read the current gear first, even during a weapon model or outfit change.
export function bladeIndex(gear,rig){
  if(gear?.hook&&gear.hook!=='none')return gear.hookSide==='L'?1:0;
  return (gear?.hook===undefined&&rig?.swordHand==='L')?0:1;
}
export const swimForearmLength=d=>clamp(d,.22,.335);
export function swimElbow(out,wrist,side,width){
  // A high elbow starts the pull. Keep the wrist above the elbow, even on
  // the way back, with a small lateral sweep instead of a hinged hand.
  const reach=s(-wrist.z,.29,.45);
  return out.set(side*(.388-.031*reach)*width,wrist.y-.082-.048*reach,wrist.z+.232+.018*reach);
}
export function swimPose(h,i,m,brace=0,defer=false){
  const side=i?1:-1,a=m.stroke+(m.dive?i*.84:i*Math.PI);
  const reach=(1-Math.cos(a))*.5,pull=Math.sin(a),drive=m.drive||0;
  const catchWeight=reach*Math.max(0,-pull),effort=m.quiet?.4:1;
  const x=(m.dive?.220:.232)+(.022+.021*drive)*pull+.035*(1-reach);
  const y=-.232+(.058+.043*drive)*reach+.013*Math.sin(2*a)+.019*catchWeight*effort;
  h.position.set(side*(x+.036*brace),y+.033*(m.vertical||0)*reach-.041*brace,
    -.302-(.101+.047*drive)*reach+.037*brace);
  if(!defer)freeWrist(h,i,m,1,false,brace);
}
// Presentation only. The walker owns the floor, slide steering, air time and speed.
// A free hand leads from the elbow. Roll about the forearm changes palm
// direction without breaking the line through the wrist and knuckles.
// Evaluate in eye space after aspect correction. Return the actual arm length.
export function freeWrist(h,i,m,width,guarded,brace){
  const side=i?1:-1,p=h.position,kind=m?.kind;
  let roll=.53,flex=.022,yaw=.02;
  if(kind==='swim'){
    swimElbow(aim,p,side,width);
    const a=m.stroke+(m.dive?i*.84:i*Math.PI),pull=Math.sin(a);
    const catchWeight=Math.max(0,-pull)*(.5-.5*Math.cos(a));
    roll=.36+.21*pull-.26*catchWeight;
    flex=.035-.115*catchWeight;
    yaw=.022+.028*pull;
  }else if(guarded){
    aim.set(side*.393*width,-.373-.034*brace,-.184);
    roll=1.10+.19*brace;flex=.043; yaw=.034;
  }else if(kind==='ground'){
    const flight=m.flight||0,run=m.run||0,slide=m.slide||0;
    const pump=run*side*Math.sin(m.stride-.43),fall=s(-m.air,-.12,.79);
    aim.set(side*(.369+.039*flight-.019*pump+.076*slide)*width,
      -.46+.027*pump+.039*flight+.025*slide,-.108-.074*pump-.045*flight);
    roll=.89+.26*run+.09*pump-(.42+.27*fall)*flight-.66*slide;
    flex=.017+.028*pump-.04*flight+.035*m.knee;
  }else{
    aim.set(side*.398*width,-.412,-.08);
    if(kind==='mantle')roll=.18;
  }
  aim.sub(p);
  const length=aim.length();
  h.quaternion.setFromUnitVectors(back,aim.normalize())
    .multiply(offset.setFromEuler(twist.set(flex,side*yaw,side*roll,'YXZ')));
  return length;
}
export function braceWeight(act,timing){
  if(!act||!timing)return 0;
  const {hitAt:hit,dur}=timing;
  return s(act.t,0,hit)*(1-s(act.t,hit,dur));
}
// Counterbalance a cut with a high, compact fist. Avoid the path of a
// backhand and absorb the landing through the elbow.
export function offGuard(h,i,m,brace){
  const side=i?1:-1,run=m.run||0,step=m.stride||0;
  const pump=(m.quiet?.42:1)*side*Math.sin(step)*(.024*run+.009*m.walk);
  h.position.set(side*(.232+.064*brace-.016*run-pump*.35),
    -.195+.026*brace+pump+.041*m.flight-.034*m.knee+.008*Math.sin(m.time*2.35),
    -.421+.050*brace-.042*m.flight-.037*m.slide-pump*1.5);
}
// Short diagonal underwater cut, with forward extension at the actual
// shark contact frame. Ease back to the moving guard as the water arrests it.
export function swimSwordPose(h,i,m,act,timing,width,draw=0){
  const side=i?1:-1,force=m.quiet?.42:1;
  const a=m.stroke+(m.dive?.84:Math.PI);
  const beat=Math.sin(a)*force,lift=Math.cos(a)*force;
  const hit=timing?.hitAt||.2,dur=timing?.dur||.42;
  const t=act?clamp(act.t,0,dur):0;
  const reverse=act?.seq%2===0?-1:1;
  const drive=s(t,.14*hit,hit)*(1-s(t,hit,hit+.94*(dur-hit)));
  const window=.55*Math.min(hit,dur-hit);
  const cross=s(t,hit-window,hit+window);
  const sweep=reverse*(s(t,0,hit-window)*(1-cross)
    -cross*(1-s(t,hit+window,dur)));
  const rest=1-drive;
  const stall=draw*rest;
  h.position.set(side*width*(.224+.017*beat*rest-.143*drive+.055*sweep),
    -.199+(.021*lift+.015*(m.vertical||0))*rest+.026*drive+.038*sweep-.18*stall,
    -.455+.026*beat*rest-.095*drive+.042*sweep+.034*stall);
  h.rotation.set(-.86+.055*lift*rest-.426*drive+.27*sweep-.31*stall,
    side*(-.103*rest+.12*sweep),side*(.064+.068*drive-.44*sweep+.045*beat*rest),'YXZ');
}
export function createMotion(){
  const m={time:0,stride:0,stroke:0,drive:0,run:0,walk:0,air:0,flight:0,slide:0,vertical:0,land:0,impact:0,knee:0,
    recoil:0,fireSide:'',step:0,eyes:0,water:null,waterOffset:0,wasAir:false,reach:[v(),v()],
    contacts:[false,false],rungs:[{},{}],kind:'',heading:0,lean:0,grip:0,station:'',exit:0};
  m.reset=()=>{
    m.water=null;m.wasAir=false;m.impact=m.recoil=m.run=m.walk=m.flight=m.air=m.slide=m.eyes=m.grip=0;
    m.waterOffset=m.lean=m.vertical=m.drive=0;m.kind='';m.station='';m.lastKind='';
  };
  m.tick=(dt,t,w,data,mode,vr,quiet)=>{
    dt=clamp(dt,0,.08);
    m.time=t;m.dig=null;m.contacts.fill(false);m.lastKind=m.kind;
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
    m.flight=damp(m.flight,air?1:0,dt,air?17:12);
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
export function groundPose(root,i,m,defer=false){
  const side=i?1:-1, run=m.run, walk=m.walk*(1-run), step=m.stride;
  const reach=side*Math.sin(step);
  // Fold the elbow on the forward stroke; the backswing hangs naturally.
  // Opposite-arm footfalls still share the existing locomotion clock.
  const lead=s(Math.max(0,reach),0,1)-s(Math.max(0,-reach),0,1);
  const lift=side*Math.sin(step-.30),forward=side*Math.sin(step+.20);
  const swing=(m.quiet?.56:1)*(.038*walk+.086*run);
  const brace=.072*m.knee;
  root.position.set(side*(.289-.02*run-swing*.38*forward+.054*m.slide),
    -.353+.076*walk+.114*run+lift*swing+.017*run*lead+.036*m.air-brace+.115*m.slide,
    -.387-.041*walk-.049*run-swing*.98*reach-.026*lead*run-.129*m.slide-.045*m.air);
  const jump=(m.flight||0)*(m.quiet?.54:1);
  if(jump||m.knee){
    // Gather on takeoff, flare at the apex, reach out before the landing.
    const fall=s(-m.air,-.12,.79),flare=1-Math.abs(m.air);
    root.position.x+=side*(jump*(.032*flare-.052*fall)-.02*m.knee);
    root.position.y+=jump*(.131+.034*fall+.021*side*m.air)+.054*m.knee;
    root.position.z-=jump*(.074+.070*fall)+.083*m.knee;
  }
  if(!defer)freeWrist(root,i,m,1,false,0);
}
