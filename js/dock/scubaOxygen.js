// Oxygen is a server receipt, never a client countdown or local entitlement.
const modes=new Set(['surface','free_swim','salvage','canoe','menu']);
const HEAD_DEPTH=1.65;
export function scubaExposure({eligible=false,onFoot=false,free=false,salvage=false,water,y,menu=false,canoe=false}={}){
  const submerged=!!(eligible&&onFoot&&(free||salvage)&&Number.isFinite(water)&&Number.isFinite(y)&&water-y>HEAD_DEPTH);
  return {eligible:!!eligible,submerged,mode:submerged?(menu?'menu':salvage?'salvage':'free_swim'):canoe?'canoe':'surface'};
}
function receipt(r){
  if(!r?.ok||typeof r.submerged!=='boolean'||!modes.has(r.mode)||typeof r.entitled!=='boolean'||
     ![r.airLeft,r.maxAir,r.damage,r.totalDrain,r.serverTimeMs].every(Number.isFinite)||
     r.maxAir<=0||r.airLeft<0||r.airLeft>r.maxAir||r.damage<0||r.totalDrain<0)return null;
  return {...r};
}
export function createScubaOxygen({call,now=()=>performance.now(),applyDamage=()=>false,onChange=()=>{},interval=1000,retry=4000}){
  let generation=0,inflight=false,state=null,last=null,lastAt=-Infinity,nextAt=0,needsRead=true,interrupted=false,resetAfterDeath=false;
  let evidence=null;
  let status='pending',refreshSurface=false,queuedDamage=0,queuedReceipt=null,desired={eligible:false,submerged:false,mode:'surface'};
  const signal=()=>{onChange(state,status,desired);};
  function invalidate(){
    generation++;evidence=null;state=null;last=null;lastAt=-Infinity;nextAt=0;needsRead=true;interrupted=false;resetAfterDeath=false;refreshSurface=false;queuedDamage=0;queuedReceipt=null;status='pending';signal();
  }
  function complete(r,kind,request,g){
    if(g!==generation)return;
    const next=receipt(r);
    if(!next){status='unavailable';nextAt=now()+retry;signal();return;}
    if(state&&next.serverTimeMs<state.serverTimeMs){nextAt=now()+retry;return;}
    const prev=state;state=next;
    evidence=kind==='tick'&&request?.telemetry&&next.divePosVerified===true&&next.submerged&&next.mode==='free_swim'
      ? {...request.telemetry,at:lastAt} : null;
    status='ready';nextAt=0;
    if(kind==='state'){
      needsRead=false;last=null;
      // Reloading onto a ship must not pretend the previous dive was already
      // surfaced. Settle the continuous server episode before the real surface.
      interrupted=next.submerged&&!desired.submerged;
    }else{
      // Single serialized stream; each reply is consumed once. If a response was
      // lost after its server commit, cumulative drain repairs that gap on the
      // next receipt, unless the server has actually refilled/reset the air.
      let damage=next.damage;
      if(prev&&!next.refilled&&next.totalDrain>=prev.totalDrain&&next.submerged) damage=Math.max(damage,next.totalDrain-prev.totalDrain);
      if(prev&&next.serverTimeMs===prev.serverTimeMs&&next.totalDrain===prev.totalDrain)damage=0;
      last=request;if(!request.submerged)refreshSurface=false;
      if(request.respawn&&next.refilled)resetAfterDeath=false;
      if(request.reconcile)interrupted=false;
      if(damage>0){queuedDamage+=damage;queuedReceipt=next;consumeDamage();}

      if(next.refilled)resetAfterDeath=false;
    }
    signal();
  }
  function consumeDamage(){
    if(!desired.eligible||queuedDamage<=0)return;
    const damage=Math.round(queuedDamage*100)/100,r=queuedReceipt;
    queuedDamage=0;queuedReceipt=null;
    const lethal=applyDamage(damage,r)===true;
    // Lower starting HP may die before cumulative drain reaches 100.
    // Only an actual lethal receipt can request the server respawn reset.
    if(lethal&&r.totalDrain>=100)resetAfterDeath=true;
  }
  function send(kind,request){
    const g=generation;inflight=true;lastAt=now();
    const body=kind==='state'?{}:{submerged:request.submerged,mode:request.mode,...(request.respawn?{respawn:true}:{}),...(request.submerged&&request.mode==='free_swim'?request.telemetry||{}:{})};
    Promise.resolve().then(()=>call(kind==='state'?'scuba_state':'scuba_tick',body)).then(r=>complete(r,kind,request,g),
      ()=>{if(g===generation){status='unavailable';nextAt=now()+retry;signal();}}).finally(()=>{inflight=false;});
  }
  function step(exposure){
    const prev=desired;desired=exposure;
    if(!exposure.eligible){
      if(prev.eligible&&(prev.submerged||state?.submerged))interrupted=true;
      return;
    }
    consumeDamage();
    if(exposure.submerged!==prev.submerged||exposure.mode!==prev.mode||!prev.eligible)signal();
    if(inflight||now()<nextAt)return;
    if(needsRead){send('state',null);return;}
    if(interrupted&&state?.submerged&&!exposure.submerged){send('tick',{submerged:true,mode:'menu',reconcile:true});return;}
    if(exposure.submerged)interrupted=false;
    // No polling idle surface at full breath; one false transition and one
    // server-confirmed refill are sufficient. Canoe/menu changes do not refill.
    const req={submerged:exposure.submerged,mode:exposure.mode,...(exposure.submerged&&exposure.mode==='free_swim'&&exposure.telemetry?{telemetry:{...exposure.telemetry}}:{}),...(resetAfterDeath&&!exposure.submerged?{respawn:true}:{})};
    const changed=refreshSurface&&!req.submerged||!last||last.submerged!==req.submerged||(req.submerged&&last.mode!==req.mode)||!!req.respawn&&!last.respawn;
    const incompleteSurface=!req.submerged&&(state?.submerged||state?.airLeft<state?.maxAir||state?.totalDrain>0||state?.refilled===false&&state?.airLeft<state?.maxAir);
    if(!req.submerged&&!incompleteSurface&&!resetAfterDeath&&!state?.submerged&&!refreshSurface){last=req;return;}
    if(changed||now()-lastAt>=interval)send('tick',req);
  }
  return {step,invalidate,refreshSurface:()=>{refreshSurface=true;},get state(){return state;},get status(){return status;},get busy(){return inflight;},get diveEvidence(){return status==='ready'&&evidence&&desired.submerged&&desired.mode==='free_swim'&&now()-evidence.at<5000?evidence:null;}};
}
