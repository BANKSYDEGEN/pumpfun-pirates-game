// Pure cosmetic proof from the signed account progress reader. The server
// confirms either canonical ship or player prestige, never local ship state.
export const PRESTIGE_SILVER=0xdce8f7;
export const prestigeAuraEligible=p=>p?.ok===true&&p.enabled===true&&
 (typeof p.silverAuraEligible==='boolean'?p.silverAuraEligible:
  p.silverAuraEligible===undefined&&Number.isSafeInteger(p.prestige)&&p.prestige>0&&p.prestige<=100);
export function createPrestigeAuraProof({read,capture=()=>()=>true,now=()=>performance.now()}){
 let active=false,epoch=0,pending=null,next=-Infinity,until=0;
 function invalidate(){epoch++;pending=null;until=0;next=-Infinity;}
 function tick(on,t=now()){
  if(!on){if(active){active=false;invalidate();}return;}
  active=true;
  if(pending||t<next)return;
  const current=capture(),e=epoch,flight={};pending=flight;next=t+60000;
  return Promise.resolve().then(read).then(p=>{
   if(!active||e!==epoch||!current())return;
   if(prestigeAuraEligible(p))until=now()+120000;
   else if(!p||p.ok!==true){next=now()+25000;}else until=0;
  },()=>{if(e===epoch)next=now()+25000;}).finally(()=>{if(pending===flight)pending=null;});
 }
 return{tick,invalidate,visible:()=>active&&until>now()};
}
