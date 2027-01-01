// Level milestones are display-only. Signed, continuous account progress
// plus a canonical preference receipt is the only local eligibility proof.
export const MILESTONE_STEP=50, MAX_MILESTONE=238150;
export const isMilestone=n=>Number.isInteger(n)&&n>=MILESTONE_STEP&&n<=MAX_MILESTONE&&n%MILESTONE_STEP===0;
export function milestoneFromProgress(p){
 if(p?.ok!==true||p.enabled!==true||p.progressionMode!=='continuous'||!Number.isSafeInteger(p.level)||p.level<1)return null;
 return Math.min(MAX_MILESTONE,Math.floor(p.level/MILESTONE_STEP)*MILESTONE_STEP);
}
const early=[0x71eba5,0x5f98ff,0xfd5362,0xbe79ff,0x47e5ef,0xfca74d,0xf37ed8,0x8fd3ff];
function hsl(h,s,l){
 const f=n=>{const k=(n+h/30)%12,a=s*Math.min(l,1-l);return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1))));};
 return (f(0)<<16)|(f(8)<<8)|f(4);
}
export function milestoneStyle(level){
 if(!isMilestone(level))return null;
 const n=level/50, rgb=early[n-1]??hsl((n*137.507764)%360,.67+.13*(n%3)/2,.55+.09*(n%5)/4);
 return {rgb,style:1+(n-1)%5,name:'Level '+level+' aura',css:'#'+rgb.toString(16).padStart(6,'0')};
}
export function decodePeerMilestone(v){
 if(!v||!isMilestone(v.milestone)||typeof v.explicit!=='boolean'||!Number.isFinite(v.ttl)||v.ttl<=0)return null;
 return {milestone:v.milestone,explicit:v.explicit,ttl:Math.min(45000,v.ttl)};
}
const EMPTY=Object.freeze({ready:false,through:0,selection:0,milestone:0,explicit:false});
export function createLevelAuraProof({read,call,capture,now=()=>performance.now()}){
 let state=EMPTY,proofUntil=0,next=-Infinity,epoch=0,pending=null,busy=false,guard=null;
 const listeners=new Set();
 function emit(){for(const f of listeners)try{f();}catch{}}
 function invalidate(){epoch++;pending=null;busy=false;guard=null;state=EMPTY;proofUntil=0;next=-Infinity;emit();}
 function current(){
  if(guard&&!guard()){invalidate();return EMPTY;}
  return proofUntil>now()?state:EMPTY;
 }
 function accept(prog,reply){
  const through=milestoneFromProgress(prog),selected=reply?.selection;
  if(through===null||reply?.ok!==true||reply.protocol!=='level_aura_v1'||reply.progressionMode!=='continuous'||
     !Number.isInteger(reply.through)||reply.through<0||reply.through>MAX_MILESTONE||reply.through%50||
     !(selected===0||isMilestone(selected))||selected>reply.through)return false;
  // Concurrent XP can increase between the two reads. Never show an aura
  // beyond either signed proof; re-read if a new selected tier is ahead.
  const bound=Math.min(through,reply.through);
  if(selected>bound)return false;
  state={ready:true,through:bound,selection:selected,milestone:selected||bound,explicit:selected>0};
  proofUntil=now()+120000;next=now()+60000;emit();return true;
 }
 function refresh(force=false){
  current();if(pending||busy||!force&&now()<next)return pending?.promise??null;
  const e=epoch,owner=capture();guard=owner;const flight={};pending=flight;next=now()+25000;emit();
  const p=Promise.resolve().then(read).then(async prog=>{
   if(e!==epoch||!owner())return false;
   if(milestoneFromProgress(prog)===null){if(prog?.ok===true){state=EMPTY;proofUntil=0;emit();}return false;}
   const reply=await call({});if(e!==epoch||!owner())return false;
   return accept(prog,reply);
  }).catch(()=>false).finally(()=>{if(pending===flight){pending=null;emit();}});
  flight.promise=p;return p;
 }
 async function select(level){
  const s=current();if(busy||pending||!s.ready||!(level===0||isMilestone(level))||level>s.through)return false;
  const owner=capture(),e=epoch;busy=true;emit();
  try{
   const reply=await call({selection:level});if(e!==epoch||!owner())return false;
   const prog=await read();if(e!==epoch||!owner()||reply?.selection!==level)return false;
   return accept(prog,reply);
  }catch{return false;}finally{if(e===epoch){busy=false;emit();}}
 }
 function tick(on){if(on)refresh();}
 return {current,refresh,select,tick,invalidate,busy:()=>busy||!!pending,subscribe:f=>{listeners.add(f);return()=>listeners.delete(f);}};
}
let shared;
export function sharedLevelAura(options){
 if(!shared){
  shared=createLevelAuraProof(options);
  for(const event of ['pfp-xp-identity','pfp-xp-refresh'])globalThis.addEventListener?.(event,()=>shared.invalidate());
 }
 return shared;
}
export function bindLevelAuraProfile(root,controller,isOpen=()=>true){
 if(!root)return()=>{};
 const note=root.querySelector('[data-level-aura-note]'), input=root.querySelector('[data-level-aura-input]'),
  equip=root.querySelector('[data-level-aura-equip]'),defaults=root.querySelector('[data-level-aura-auto]'),
  preview=root.querySelector('[data-level-aura-preview]');
 let dirty=false;
 const showPreview=()=>{const tier=Number(input.value),style=milestoneStyle(tier),s=controller.current();
  preview.textContent=style&&tier<=s.through?style.name:'Choose an unlocked tier';
  preview.style.color=style&&tier<=s.through?style.css:'';equip.disabled=controller.busy()||!s.ready||!style||tier>s.through;};
 function render(){
  if(!isOpen())return;
  const s=controller.current(),disabled=controller.busy()||!s.ready||s.through<50;
  input.disabled=disabled;defaults.disabled=controller.busy()||!s.ready||s.selection===0;
  input.max=String(Math.max(50,s.through));
  if(!dirty||!s.ready||Number(input.value)>s.through)input.value=String(s.milestone||50);
  note.textContent=!s.ready?'Checking signed account level…':
   s.through===0?'Unlock your first aura at Level 50.':
   `Unlocked through Level ${s.through}. ${s.explicit?'Equipped: Level '+s.selection+'.':'Automatic: NFT or legacy aura first, then highest level aura.'}${s.through<MAX_MILESTONE?' Next: Level '+(s.through+50)+'.':''}`;
  showPreview();if(disabled)equip.disabled=true;
 }
 input.addEventListener('input',()=>{dirty=true;showPreview();});
 equip.addEventListener('click',async()=>{const tier=Number(input.value);if(await controller.select(tier)){dirty=false;render();}else note.textContent='Aura not confirmed. Reopen your profile to retry.';});
 defaults.addEventListener('click',async()=>{if(await controller.select(0)){dirty=false;render();}else note.textContent='Default not confirmed. Reopen your profile to retry.';});
 controller.subscribe(render);
 const refresh=()=>{dirty=false;render();void controller.refresh(true)?.then(render);};
 for(const event of ['pfp-xp-identity','pfp-xp-refresh'])globalThis.addEventListener?.(event,()=>{if(isOpen())refresh();});
 return refresh;
}
