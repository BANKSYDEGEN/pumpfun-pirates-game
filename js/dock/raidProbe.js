// Owner-only inert setup check; no enabling action, no raid/event ID or token
// requested by the browser, no secret/fingerprint kept in the UI.
export const validRaidProbe=r=>r?.ok===true&&r.certified===true&&r.roleAccepted===true&&r.scopeAccepted===true&&r.noLease===true&&r.inputDenied===true&&r.roleStatus===200&&r.inputStatus===200;
export function createRaidProbe({allowed,identity,call,onChange=()=>{}}){
 let busy=false,result=null,proof=null,generation=0;
 const state=()=>({busy,verified:!!proof?.()&&result===true,result:proof?.()?result:null});
 const paint=()=>onChange(state());
 function clear(){generation++;busy=false;result=null;proof=null;paint();}
 async function run(){
  if(busy||!allowed())return false;
  const same=identity(),g=++generation;proof=same;busy=true;result=null;paint();
  const current=()=>g===generation&&same()&&allowed();
  try{
   const own=await call('admin_status');if(!current()||own?.ok!==true||own.owner!==true)return false;
   const r=await call('admin_raid_role_probe_v1');if(!current())return false;
   result=validRaidProbe(r);return result;
  }catch{if(current())result=false;return false;}
  finally{if(g===generation){busy=false;if(!same()||!allowed()){proof=null;result=null;}paint();}}
 }
 return {state,run,clear};
}
