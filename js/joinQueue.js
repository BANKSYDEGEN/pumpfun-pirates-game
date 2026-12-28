// [join-queue] BANKSY t2505u "Add the join queue too": extend the v577 SEAS ARE CROWDED
// card (js/netGate.js) — same UI, same 6 s → 60 s jittered backoff — with a server cap
// (pvp_scale_config.world_cap, one value to raise later), a place in line, and an owner
// bypass. Players who press ENTER GAME wait on the title screen when the world is full
// and get in automatically when a slot opens. Polls are lock-free on the server, paused
// when the tab is hidden, and cancelled on MAIN MENU. Stale queue rows expire in 135 s.
import { netGate, onGate } from './netGate.js';
import { tabHidden } from './pollScale.js';
import { burstMs, JOIN_BURST_MS } from './joinBurst.js';
import { joinGate as joinGateApi } from './pvpSave.js';

export const JOIN_STALE_S = 135; // must match supabase/migrations/20261114220000_join_queue.sql
export const WORLD_CAP_DEFAULT = 120; // docs only; the live cap is the server config row

export const JOIN_TIMEOUT_MS=9000;
let waiting = false, held = false, mayHold = false, timer = 0, onAdmit = null, onBlocked = null, watch = false, poll = null, leaving = null, epoch = 0;
export const joinEpoch=()=>epoch;

export const isJoinWaiting = () => waiting;

export async function requestJoin({ spectate = false, enter, blocked } = {}) {
  if(waiting||poll)return 'wait';
  const generation=++epoch;
  onAdmit = typeof enter === 'function' ? enter : null;
  onBlocked = typeof blocked === 'function' ? blocked : null;
  watch = !!spectate;
  if(leaving)await leaving;
  if(generation!==epoch)return 'cancelled';
  const r = await ask('poll');
  if(generation!==epoch)return 'cancelled';
  if(r?.banned===true&&r.state==='banned'){const blocked=onBlocked;cancelJoin();blocked?.();return 'banned';}
  if (r?.state === 'enter') { if (!r.fallback) held = true; clearWait(); return 'enter'; }
  if (r?.state === 'wait') held = true;
  showWait(r);
  armTimer();
  return 'wait';
}

export function cancelJoin() {
  const was=held||mayHold||!!poll;
  epoch++; held=false;mayHold=false; onAdmit=null;onBlocked=null; clearWait();
  poll?.stop();
  if(was&&!leaving)leaving=ask('leave').finally(()=>{leaving=null;});
}

function clearWait() {
  waiting = false;
  clearTimeout(timer); timer = 0;
  netGate.ok('join');
}

function armTimer() {
  waiting = true;
  clearTimeout(timer);
  const w = Math.max(0, netGate.wait('join'));
  const j = burstMs(Math.min(JOIN_BURST_MS, Math.max(500, w * 0.25)));
  timer = setTimeout(tick, (w || 0) + j);
}

async function tick() {
  if (!waiting) return;
  if (tabHidden()) { armTimer(); return; }
  if (poll) { armTimer(); return; }
  const generation=epoch;
  const r = await ask('poll');
  if (!waiting||generation!==epoch) return;
  if(r?.banned===true&&r.state==="banned"){const blocked=onBlocked;cancelJoin();blocked?.();return;}
  if (r?.state === 'enter') {
    if (!r.fallback) held = true;
    const enter = onAdmit;
    const spec = watch;
    clearWait();
    if (enter) enter(spec);
    return;
  }
  if (r?.state === 'wait') held = true;
  showWait(r);
  armTimer();
}

function showWait(r) {
  const full = r?.state === 'wait';
  netGate.fail('join', {
    full,
    status: full ? 200 : (r?.status || 0),
    pos: r?.pos | 0,
    cap: r?.cap | 0,
    in_world: r?.in_world | 0,
    ahead: r?.ahead | 0,
    queue: r?.queue | 0,
    solo: false, // still on the title screen: no private-harbor option
  });
}

async function ask(op) {
  const abort=new AbortController();
  let end, timer;
  const deadline=new Promise(resolve=>{
    const stop=()=>{resolve({state:'error',status:0});abort.abort();};
    end={stop};timer=setTimeout(stop,op==='poll'?JOIN_TIMEOUT_MS:2200);
  });
  if(op==='poll'){poll=end;mayHold=true;}
  try{
    const r=await Promise.race([joinGateApi(op,abort.signal),deadline]);
    return r?.banned===true&&r.state==='banned'?r:r?.ok===true&&['enter','wait','leave'].includes(r.state)?r:{state:'error',status:0};
  }catch(e){
    // Missing endpoint or an ordinary HTTP error isn't a granted seat.
    // Only an explicit server enter response may start the game.
    return {state:'error',status:e?.status||0};
  }finally{
    clearTimeout(timer);
    if(poll===end)poll=null;
  }
}

onGate(what=>{
  if(what==='cancelJoin')cancelJoin();
  else if(what==='now'&&waiting)tick();
});
const doc = globalThis.document;
doc?.addEventListener('visibilitychange', () => {
  if (!waiting || tabHidden()) return;
  netGate.retryNow('join');
  tick();
});
