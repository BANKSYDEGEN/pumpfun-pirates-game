import {captureVoyage} from './voyageEvents.js';
import {PATROL_LAYOUT} from './pillySites.js';
// Land patrol rewards never credit a local save. A request is tied to the
// server encounter and retried only with its original idempotency key.
const rid=()=>globalThis.crypto?.randomUUID?.()||('patrol_'+Date.now().toString(36)+'_'+Math.random().toString(36).slice(2));
const retryable=r=>!r || (!r.ok && ((r.status|0)>=500 || /offline|network|failed to fetch|timeout/i.test(String(r.error||''))));
export function createPatrolRewards({call,refreshPresence,netId,credit,notify,onChart,captureOwner,now=Date.now}){
  let lastAt=-Infinity,lastPoint=null,refresh=null,lastNotice=-Infinity,chain=Promise.resolve(),live=false;
  const tell=(m)=>{if(now()-lastNotice>=2500){lastNotice=now();notify?.(m);}};
  const changed=()=>({ok:false,error:'identity_changed'});
  async function request(action,b,same){
    const body={...b,patrol_layout:PATROL_LAYOUT,reqId:rid()};const net=netId?.();if(net)body.net_id=net;
    let r,retried=false;
    if(!same())return {reply:changed(),recovered:false};
    try{r=await call?.(action,body);}catch{}
    if(!same())return {reply:changed(),recovered:false};
    if(retryable(r)){
      retried=true;
      try{r=await call?.(action,body);}catch{}
    }
    if(!same())return {reply:changed(),recovered:false};
    // Only a retry we ourselves just made can recover this exact operation.
    // A first-response historical replay never qualifies as a new mission event.
    return {reply:r||{ok:false,error:'offline'},recovered:retried&&r?.ok===true&&r.retry===true};
  }
  async function presence(s){
    if(!refreshPresence)return;
    if(now()-lastAt<12000 && lastPoint && Math.hypot(s.x-lastPoint.x,s.z-lastPoint.z)<18)return;
    if(refresh)return refresh;
    refresh=Promise.resolve().then(()=>refreshPresence()).then(()=>{lastAt=now();lastPoint={x:s.x,z:s.z};}).catch(()=>{}).finally(()=>{refresh=null;});
    return refresh;
  }
  async function perform(e,s,same,voyage){
    if(!same())return changed();
    // Snapshot only the existing hit path, not UI or a client death event.
    if(e.o&&!e.o.parent)return {ok:false,error:'despawned'};
    let startHp;
    if(!e.encounter){
      await presence(s);
      if(!same())return changed();
      const {reply:r}=await request('isl_patrol_v2_start',{spawn:s.spawn,x:s.x,z:s.z},same);
      if(!same())return changed();
      if(!r.ok){
        if(/respawn|cooldown/i.test(String(r.error||'')))return {cooldown:r.left_s||48};
        if(!live && (retryable(r)||/unknown action|bad action|closed/i.test(String(r.error||'')))){tell('PATROL · OFFLINE PRACTICE, NO BOOTY');return {practice:true};}
        tell('PATROL · WAITING FOR HARBOR SYNC');return r;
      }
      if(!r.encounter)return {ok:false};
      e.encounter=r.encounter;live=true;
      if(Number.isFinite(r.hp))startHp=r.hp;
      if(e.o&&!e.o.parent)return {ok:false,error:'despawned'};
    }
    const encounter=e.encounter;
    const {reply:r,recovered}=await request('isl_patrol_v2_hit',{...s,encounter},same);
    if(!same())return changed();
    if(r.ok){
      if(r.gold!=null&&Number.isFinite(+r.gold))credit?.(r);
      if(r.dead&&Number(r.delta)===50&&!e.rewardShown){
        e.rewardShown=true;
        // A durable kill receipt from this exact same-operation retry can
        // count the original guard. Do not count unrelated/historical replays.
        const recoveredKill=recovered&&r.encounter===encounter&&r.receipt===encounter;
        if(!r.practice&&(!r.retry||recoveredKill)&&encounter&&e.encounter===encounter)voyage('patrol',{key:String(encounter),spawn:s.spawn});
        if(r.fort_chart==='legendary'||r.fort_chart==='rare'){
          onChart?.(r.fort_chart);
          notify?.('+50 BOOTY · '+r.fort_chart.toUpperCase()+' TREASURY MAP · CHECK YOUR CHARTS',4800);
        }else if(r.fort_progress>0&&r.fort_progress<4){
          notify?.('+50 BOOTY · STRONGHOLD '+r.fort_progress+'/4 · DEFEAT DIFFERENT GUARDS',2800);
        }else notify?.('+50 BOOTY · PILLY DEFEATED',2000);
      }
      // A streamed-back guard may already be wounded. Only report this blow.
      return startHp==null?r:{...r,startHp};
    }
    if(/encounter|expired|not found/i.test(String(r.error||'')))e.encounter=null;
    if(/respawn/i.test(String(r.error||'')))return {...r,cooldown:r.left_s||48};
    // No fake gold or optimistic defeat when an encounter already exists.
    if(retryable(r))tell('PATROL REWARD · RECONNECTING');
    else if(/presence|position|stale|movement/i.test(String(r.error||''))){lastAt=-Infinity;tell('PATROL · WAITING FOR HARBOR SYNC');await presence(s);}
    return r;
  }
  function hit(e,s){
    // Capture at the actual hit, not when a delayed queue item eventually runs.
    const same=captureOwner?.()||(()=>true),voyage=captureVoyage();
    const work=chain.then(()=>perform(e,s,same,voyage));chain=work.catch(()=>{});return work;
  }
  return {hit};
}
