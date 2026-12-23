// Extra motion for the high V8 body. The walker still owns world transforms,
// collisions, event clocks, reach, rewards, and attack timing.
import * as T from 'three';
import { BONES, rig, arm, leg, sm, TAU } from './swimPose.js';
const {sin,cos,abs,exp,min,max,PI}=Math, limit=(v,a,b)=>max(a,min(b,v));
const sides=['L','R'], pulse=(a,b,c,t)=>sm(a,b,t)*(1-sm(b,c,t));
const makeTable=()=>Object.fromEntries(BONES.map(n=>[n,new T.Quaternion()]));
// One immutable visual prop shared by local/remote actors; never allocate new
// GPU geometry or materials for repeat mining or wardrobe/body swaps.
let pickTemplate=null;
function miningPick(){
  if(!pickTemplate){
    pickTemplate=new T.Group();pickTemplate.name='v8_mining_pick';
    const part=(g,c,y,metalness)=>{
      const o=new T.Mesh(g,new T.MeshStandardMaterial({color:c,metalness,roughness:.52}));
      o.position.y=y;o.userData.sharedGeo=true;o.userData.keepMat=true;pickTemplate.add(o);
    };
    part(new T.CylinderGeometry(.016,.019,.63,10),0x965834,.112,.03);
    part(new T.CylinderGeometry(.028,.025,.092,12),0xb7823d,.377,.62);
    const edge=new T.CatmullRomCurve3([new T.Vector3(0,-.091,-.22),new T.Vector3(0,0,-.064),new T.Vector3(0,0,.07),new T.Vector3(0,-.067,.185)]);
    part(new T.TubeGeometry(edge,14,.023,6,false),0x536877,.405,.69);
  }
  return pickTemplate.clone();
}
// Sole clearance at 12 samples per cycle, in model metres. The two skeletons
// have different shin lengths. Keep the unsupported flight interval of a run.
const sole=[
  [[.021,.021,.020,.023,.009,.004,.020,.024,.020,.024,.013,.003],
   [-.014,.010,-.007,-.009,-.037,-.022,-.019,.011,-.005,-.011,-.040,-.022]],
  [[-.005,.009,.001,-.007,-.035,-.020,-.010,.009,.002,-.002,-.033,-.023],
   [-.027,-.015,-.050,-.076,-.084,-.055,-.031,-.010,-.041,-.074,-.082,-.050]]
];
export function soleHeight(female,run,u){
  const a=sole[+!!female][+!!run],t=(u-Math.floor(u))*a.length,i=Math.floor(t),f=t-i;
  const b=a[i],c=a[(i+1)%12],v=(c-a[(i+11)%12])*.5,w=(a[(i+2)%12]-b)*.5;
  return b+f*(v+f*(3*(c-b)-2*v-w+f*(2*(b-c)+v+w)));
}

export function createV8Motion(p){
  const r=rig(p); if(!r)return;
  const {B,R,dir}=r, Q=makeTable(),base=makeTable(),pos=new T.Vector3();
  const q=new T.Quaternion(),e=new T.Euler(),hip=B.root.position;
  let captured=false, walk=0, run=0, stair=0, phase=0, elapsed=0, slide=0, air=0, lastY,lastX,lastZ, slope=0, hold=0, row=0, realTread=false;
  const eligible=()=>!p.footSkin||p.footSkin==='pirate';
  // A fitted hand prosthesis keeps the existing grip/gesture rather than
  // introducing a new hand-target which was authored against the bare wrist.
  const toolsAllowed=()=>eligible()&&!p.items?.handR&&!p.items?.handL;
  const v={data:null,battle:null,preview:null,restore,capture,terrain,apply,jig,excavate,eligible,toolsAllowed};
  function capture(){
    for(const n of BONES)base[n].copy(B[n].quaternion);
    pos.copy(hip);captured=true;
  }
  function restore(){
    if(!captured)return;
    for(const n of BONES)B[n].quaternion.copy(base[n]);
    hip.copy(pos);captured=false;
  }
  function turn(n,x=0,y=0,z=0){B[n].quaternion.premultiply(q.setFromEuler(e.set(x,y,z)))}
  function reach(s,x,y,z,bend,w){
    arm(Q,R,dir,s,x,y,z,bend);
    B['upperarm.'+s].quaternion.slerp(Q['upperarm.'+s],w);
    B['forearm.'+s].quaternion.slerp(Q['forearm.'+s],w);
  }
  function flex(s,x,y,z,w){
    leg(Q,R,s,x,y,z);
    B['thigh.'+s].quaternion.slerp(Q['thigh.'+s],w);
    B['shin.'+s].quaternion.slerp(Q['shin.'+s],w);
  }
  function load(w,side=0){
    hip.y-=(p.female ? .049:.038)*w;hip.x+=side*.018*w;
    for(const s of sides){
      const n=(s==='L'?1:-1)*side, a=(.29+.06*n)*w;
      turn('thigh.'+s,-a,0,0);turn('shin.'+s,a*1.87,0,0);
    }
  }
  // Reading actual displacements makes backing down stairs work too. Ignore
  // teleports and flight. Briefly hold between discrete riser contacts.
  function terrain(w,planted,tread){
    realTread=!!tread;
    if(!eligible()||!w||!planted){lastY=undefined;hold=0;slope=0;realTread=false;return}
    if(lastY!==undefined){
      const d=Math.hypot(w.x-lastX,w.z-lastZ),dy=w.y-lastY;
      if(d>.001&&d<.85&&abs(dy)<.34&&abs(dy)>.002&&(tread||abs(dy)>.042||abs(dy/d)>.28)){
        slope=limit(dy/max(.09,d)*2,-1,1);hold=.20;
      }
    }
    lastX=w.x;lastZ=w.z;lastY=w.y;
  }
  // Solve in the leg's sagittal plane. The shin also carries the foot, so
  // test the lower of heel and toe, not just the ankle joint. Use a fixed
  // iteration count; no raycasts or new objects are needed for this pass.
  function stepLeg(side,t,direction,weight) {
    const f=p.female, raw=2*t+(side==='L'?1.5:.5),u=raw%2, swing=max(0,u-1);
    const advance=sm(.065,.93,swing);
    const dz=.5-u+2*advance,dy=.5-u+2*(direction>0?sm(.01,.74,swing):sm(.29,.98,swing));
    const toe=f ? .126:.146, heel=f ? .082:.094;
    const joint=B['shin.'+side].position,hipY=hip.y+B['thigh.'+side].position.y;
    const calf=f ? .302:.212, kneeZ=joint.z, run=.29, rise=.082;
    const z=dz*run+.002, floor=direction*dy*rise-(f ? .017:.012)+(f?-.003:sm(.42,.95,Math.min(1,u))*sm(1.5,1,u)*(direction>0 ? .006:.013))+.093*sin(PI*swing)**2;
    let low=-1.96,high=.55,thigh=0,shin=0;
    for(let j=0;j<10;j++){
      thigh=(low+high)*.5;
      const sn=sin(thigh),cs=cos(thigh),forward=joint.y*sn+kneeZ*cs;
      const bend=limit((forward-z)/calf,-.86,.994);
      shin=Math.asin(bend);
      const y=hipY+joint.y*cs-kneeZ*sn-calf*cos(shin)-(bend>0?toe:-heel)*bend;
      if(y>floor)low=thigh;else high=thigh;
    }
    flex(side,thigh,limit(shin-thigh,.025,2.35),.018,weight);
  }

  function gait(t){
    const power=run+walk, a=TAU*t, beat=sin(a), drift=cos(a-.35);
    // The preview treads are 8.2 cm high; real Harbor treads vary and the
    // battery is 18.4 cm. Keep the game-owned groundContact leg solution
    // authoritative on all real slopes/steps. Do not overwrite its pelvis or
    // leg inputs with a demonstration-specific height. Boots/pegs also keep
    // the original measured sole geometry rather than a barefoot correction.
    const liveStair=!v.preview?.stair&&(realTread||abs(stair)>.001);
    // Live stairs use the original walk/run clip and ground-contact pose.
    // Keep the added flat-ground gait, but no added stair lean or bone offsets.
    if(liveStair)return;
    if(!liveStair){
      if(!p.items?.boots&&!p.items?.legL&&!p.items?.legR)hip.y+=soleHeight(p.female,false,t)*walk+soleHeight(p.female,true,t)*run;
      hip.x-=drift*(walk*.014+run*.010);
    }
    const yaw=(.053*walk+.078*run)*beat;
    if(!liveStair)turn('root',0,yaw,-.022*drift*power);
    turn('spine',.031*run,-1.82*yaw,.041*drift*power);
    turn('head',-.023*run-.013*power*cos(a*2-.32),.68*yaw,-.016*drift*power);
    for(const s of sides){
      const m=s==='L'?1:-1, drive=m*sin(a-.31);
      turn('upperarm.'+s,(.056*walk+.078*run)*drive,0,m*(.025*walk+.042*run));
      turn('forearm.'+s,0,-m*(.062*walk+.13*run)*(1-.52*drive),0);
    }
    if(abs(stair)<.001)return;
    const up=stair>0,k=abs(stair)*power;
    // Raise the knee on the approach, brake on the support leg on descent.
    // groundContact runs after this and fits the visible soles to the treads.
    turn('spine',up ? .115*k:.034*k,0,0);turn('head',up?-.067*k:.135*k,0,0);
    if(liveStair)return; // visible upper-body direction; actual foot IK follows after
    hip.x-=k*.012*drift;
    const previewStep=v.preview?.stair;
    const baseline=p.female ? .592:.402;
    const bodyRise=baseline-(up ? .046:.067)+.016*cos(2*a-.31);
    hip.y+=(bodyRise-hip.y)*k;
    for(const s of sides){
      const d=s==='L'?1:-1,b=d*sin(a+.59),lift=sm(-.13,.94,b);
      const set=sm(-.5,.66,-b),fold=(up ? .50:.24)*lift+(up ? .09:.22)*set;
      const amount=previewStep?1:.67;
      if(amount<1){turn('thigh.'+s,-fold*k*(1-amount),0,0);turn('shin.'+s,k*(1-amount)*((up ? .74:.42)*lift+(up ? .16:.39)*set),0,0)}
      stepLeg(s,t,up?1:-1,k*amount);
      turn('upperarm.'+s,.10*lift*k,0,.092*d*k);
    }
  }
  function jig(t,w){
    if(!eligible())return;
    if(w>.05)v.bouncing=true;
    const a=t*TAU/1.12,rock=sin(a),beat=sin(2*a-.45),stamp=(1-cos(2*a))*.5;
    hip.x+=.034*rock*w;hip.y+=(.026*stamp-.009)*w;
    turn('root',0,.094*rock*w,.043*rock*w);
    turn('spine',-.078*beat*w,-.21*rock*w,-.12*rock*w);
    turn('head',.071*sin(2*a-.87)*w,.096*sin(a-.4)*w,.049*rock*w);
    for(const s of sides){
      const m=s==='L'?1:-1, kick=max(0,m*sin(a-.41));
      turn('thigh.'+s,-.28*kick*w,0,.095*kick*w*m);
      turn('shin.'+s,-.34*kick*kick*w);
      turn('upperarm.'+s,.16*sin(a-.4)*m*w,0,m*.17*beat*w);
      turn('forearm.'+s,0,m*.22*cos(2*a-.8)*w,0);
    }
  }
  function gesture(m){
    const w=sm(0,1,m.w),t=m.t,id=m.e;
    if(id===7){jig(t,w);return}
    if(id===102||id===103||id===101){
      const cast=id===102, fish=id===101, a=t*TAU*1.7;
      const pull=cast?pulse(.01,.26,.46,t)-.86*pulse(.29,.5,.8,t):fish ? .46*sin(t*4):.50+.41*sin(a);
      turn('spine',-.14*pull*w,.136*pull*w,.042*pull*w);
      turn('head',.07*pull*w,-.09*pull*w,.028*sin(4*t)*w);
      if(id===103)turn('forearm.L',.15*cos(a)*w,-.18*sin(a)*w,0);
      if((p.footSpeed||0)<.25&&!v.data?.canoeSeat)load(.35*abs(pull)*w,-1);
      return;
    }
    const sign=[1,-1,1,-1,-1,1,1][id]||1;
    const lead=sm(0,.15,t),hit=sin(t*(id===3?10.47:6.2)-.27);
    turn('head',.064*hit*w,sign*.106*lead*w,.044*cos(t*5)*w);
    turn('spine',-.037*hit*w,-sign*.084*sin(t*4)*w,sign*.038*hit*w);
    if(id!==100)turn('forearm.R',.077*sin(t*6.2-.5)*w,0,.058*hit*w);
    if((p.footSpeed||0)<.25&&id!==100)load(w*(id===4 ? .75:.29)*(.55+.45*hit),sign);
  }
  function excavate(t,w=1){
    if(!eligible())return;
    if(w>.05)v.bouncing=true;
    const press=pulse(.24,.42,.72,t)+pulse(.86,1.05,1.39,t);
    const cast=pulse(.44,.7,.9,t)+pulse(1.08,1.35,1.68,t);
    load(w*(.15+.74*press),-1);
    turn('spine',.065*press*w,.18*(cast-press)*w,-.053*cast*w);
    turn('head',.08*press*w,-.11*cast*w,0);
  }
  // The rod already owns the float and the line. Only the near endpoint
  // follows the arm. The far endpoint and bite checks remain authoritative.
  const hand=new T.Vector3(),axis=new T.Vector3(),upAxis=new T.Vector3(0,1,0);
  function holdRod(item){
    if(!toolsAllowed())return;
    const t=item.castTime||0,fish=item.fighting,cast=pulse(0,.21,.43,t);
    const tug=fish ? .5+.5*sin(t*9.8):0;
    const w=sm(0,.14,t),drive=.65-.97*cast+.14*tug;
    reach('R',.22,-.55+.61*cast,.87,.63+.34*tug,w);
    reach('L',.01,-.29+.38*cast,1,.22+.15*cos(t*9.8)*tug,w);
    turn('spine',w*(.079-.19*cast-.14*tug),w*(.12-.25*cast),0);
    turn('head',w*(.074+.051*cast),-.08*w,0);
    B['forearm.R'].localToWorld(hand.set(p.female?-.143:-.135,0,0));
    axis.subVectors(item.target,hand);axis.y=0;
    if(axis.lengthSq()<.0001)return;
    axis.normalize().multiplyScalar(sin(drive+.23));axis.y=cos(drive+.23);
    // Rod geometry is 1 unit high; its existing Y scale defines the actual
    // length. Place the lower grip at the wrist and update the visible line
    // on this same post-mixer frame, not a frame before the hand pose.
    const length=Number.isFinite(item.rod.scale.y)&&item.rod.scale.y>0?item.rod.scale.y:1.7;
    const gripOffset=.11*length;
    item.rod.position.copy(hand).addScaledVector(axis,length*.5-gripOffset);
    item.rod.quaternion.setFromUnitVectors(upAxis,axis);
    item.tip.copy(hand).addScaledVector(axis,length-gripOffset);
    const line=item.line?.geometry?.attributes?.position;
    if(line){line.setXYZ(0,item.tip.x,item.tip.y,item.tip.z);line.needsUpdate=true;item.line.geometry.computeBoundingSphere();}
  }
  let pick=null;
  function pickSwing(t,w){
    if(!pick){pick=miningPick();p.root.add(pick);}
    pick.visible=w>.04;
    B['forearm.R'].localToWorld(hand.set(p.female?-.143:-.135,0,0));pick.position.copy(p.root.worldToLocal(hand));
    const lift=pulse(.01,.35,.59,t),hit=pulse(.35,.59,.99,t);
    pick.rotation.set(.82-.87*lift+1.51*hit,0,.22+.42*lift);
  }

  function mining(t,strength){
    const w=strength*sm(0,.14,t)*(1-sm(.82,1.1,t)),wind=pulse(0,.36,.58,t),hit=pulse(.38,.59,.94,t),echo=pulse(.59,.65,.78,t);
    const heave=wind-hit+.19*echo;
    load(w*(.21+.72*hit),-1);
    turn('spine',w*(.09-.30*heave),w*.28*heave,-.055*hit*w);
    turn('head',w*(.11+.14*heave),-.16*w*heave,0);
    reach('R',.39+.31*wind,.78*heave-.14,.70,.32+.39*wind,w);
    reach('L',.04,.74*heave-.34,.89,.55+.55*wind,w);
    pickSwing(t,w);
  }
  function combat(action,kick,w){
    const u=action?limit(action.t/.42,0,1):0, coil=pulse(0,.25,.46,u),cut=pulse(.26,.5,.91,u);
    load((.46*coil+.76*cut+.23*kick)*w,-1);
    turn('spine',(.058*cut-.049*coil-.043*kick)*w,0,.038*(coil-cut)*w);
    turn('head',(.031*kick-.026*cut)*w,0,0);
  }
  function apply(dt){
    const d=v.data||{},sw=p._sw,zip=p._zip,em=p._em,st=v.battle,preview=v.preview;
    if(!eligible()){if(pick)pick.visible=false;v.bouncing=false;walk=run=stair=slide=air=row=hold=slope=0;lastY=undefined;realTread=false;return;}
    dt=limit(dt||0,0,.1);elapsed+=dt;hold-=dt;
    const blend=1-exp(-dt*14), wet=sw?.w||0, gripped=zip?.w||0;
    const free=!wet&&!gripped&&!d.air&&!d.slide&&!d.crouch&&!d.canoeSeat&&!d.cabinRest&&!p.tavernMotion?.dance;
    const cycle=p.clip==='walk'||p.clip==='run';
    if(cycle&&p.action)phase=p.action.time/p.action.getClip().duration;
    else phase=(phase+dt*(run>.45?1.7:1.14))%1;
    const step=preview?.stair??(hold>0?slope:0);
    stair+=((free?step:0)-stair)*(1-exp(-dt*12));
    walk+=((free&&p.clip==='walk'?1:0)-walk)*blend;
    run+=((free&&p.clip==='run'?1:0)-run)*blend;
    if(walk+run>.001)gait(phase);
    if(free&&!cycle&&p.clip==='idle'&&!em&&!st?.w){
      const b=sin(2.09*elapsed);turn('spine',.012*b,0,.009*sin(1.16*elapsed));
      turn('head',-.009*b,.031*sin(.93*elapsed),-.005*b);
    }
    slide+=((d.slide?1:0)-slide)*blend;air+=((d.air?1:0)-air)*blend;
    if(slide>.001){
      const low=slide*(1-air);turn('spine',-.068*low,-.13*low,-.094*low);
      turn('head',.044*low,.103*low,.074*low);
      turn('upperarm.L',.14*low,0,.12*low);turn('shin.R',.14*low);
    }
    if(air>.001){
      const vy=limit((d.airVy||0)/7,-1,1);
      turn('spine',.086*vy*air,0,.04*air);
      turn('head',-.12*vy*air,0,-.032*air);
      turn('upperarm.L',.25*air,0,-.19*air);turn('upperarm.R',-.31*air,0,.20*air);
      turn('forearm.L',0,-.20*air*(1+vy),0);turn('forearm.R',0,.20*air*(1+vy),0);
    }
    if(wet){
      if(sw.st==='swim'||sw.st==='tread'){
        const roll=sin(sw.ph-.6)*sw.drive,drift=sin(sw.kick-.35)*sw.under,down=limit(-sw.vy/3,-1,1)*sw.under;
        turn('spine',(.16*down+.04*drift)*wet,-.073*roll*wet,.05*drift*wet);
        turn('head',(-.068*down-.041*drift)*wet,.076*roll*wet,0);
        for(const s of sides){
          const m=s==='L'?1:-1, a=sw.under?sw.kick:sw.ph*3;
          turn('shin.'+s,.085*m*sin(a-1.21)*wet*(.3+.7*sw.drive));
          turn('forearm.'+s,0,-m*.105*wet*(1+m*sin((sw.under?sw.pull:sw.ph)-.57)),0);
        }
      }else if(sw.st==='ladder'){
        const k=wet*(1-sm(0,1,sw.over)),b=sin(PI*sw.rung);
        turn('head',-.055*cos(PI*sw.rung)*k,.111*b*k,-.03*b*k);
        turn('shin.L',.105*max(0,b)*k);turn('shin.R',.105*max(0,-b)*k);
      }else if(sw.st==='climb'||sw.st==='hop'){
        const u=sw.kk,pull=pulse(.04,.37,.71,u),over=pulse(.38,.68,.98,u);
        turn('spine',(.084*pull+.096*over)*wet,.114*over*wet,0);
        turn('head',-.12*pull*wet,-.08*over*wet,0);
        turn('thigh.L',-.32*over*wet);turn('shin.L',.39*over*wet);
        turn('thigh.R',.13*pull*wet);
      }
    }
    if(gripped){
      const a=zip.cycle-.72, k=gripped*sm(1,24,zip.speed);
      turn('head',.035*cos(a)*k,.097*sin(a)*k,-.032*zip.swing*k);
      turn('shin.L',.13*sin(a)*k);turn('shin.R',-.111*sin(a-.41)*k);
    }
    row+=((sw?.st==='canoe'&&wet&&!em&&!v.rod?d.rowPower||0:0)-row)*(1-exp(-dt*8));
    if(row>.001&&sw?.st==='canoe'&&wet&&!em){
      const a=d.rowCycle||0,pull=sin(a),w=wet*row;
      turn('spine',(.068+.065*cos(2*a))*w,-.24*pull*w,.058*sin(a-.4)*w);
      turn('head',-.054*cos(2*a)*w,.18*pull*w,0);
      for(const s of sides){const m=s==='L'?1:-1;
        reach(s,.62,-.31-.27*m*cos(a),.54+.43*m*pull,.76-.48*m*sin(a-.23),w)}
    }
    if(pick)pick.visible=false;
    if(v.rod && toolsAllowed() && !gripped && !d.air && (!wet||d.canoeSeat))holdRod(v.rod);
    if(em?.w>0){if(em.mine&&toolsAllowed())mining(em.t,em.w);else if(!em.mine)gesture(em)}
    v.bouncing=!!(em?.w>0||gripped||air>.05||slide>.05||p.tavernMotion?.dance||st?.act||st?.recoil>.03||preview?.dig!=null||sw?.st==='ladder'&&wet);
    if(st?.w>0&&free)combat(st.act,st.recoil||0,st.w);
    if(preview?.dig!=null)excavate(preview.dig,sm(0,.12,preview.dig)*(1-sm(1.57,1.92,preview.dig)));
  }
  p.addPost('v8Motion',apply,2.5);
  return v;
}
