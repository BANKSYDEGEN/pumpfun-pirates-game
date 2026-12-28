// Presentation-only campaign progress. The emitting gameplay systems retain
// their existing receipts and awards; nothing here can award Booty, XP,
// inventory, a kill, or any persistent campaign reward.
let receiver=null;
export function receiveVoyage(fn,scope=()=>null,recoveryScope=()=>null){
  const token={fn,scope,recoveryScope};
  receiver=token;
  return ()=>{if(receiver===token)receiver=null;};
}
export function reportVoyage(action,detail={}){
  try{receiver?.fn(action,detail);}catch(err){console.warn('[voyage] local log',err);}
}
// An async receipt must not advance another wallet's local campaign.
export function captureVoyage(){
  const token=receiver, owner=token?.scope();
  return (action,detail={})=>{
    if(token&&receiver===token&&token.scope()===owner) reportVoyage(action,detail);
  };
}

// Local journal recovery scope only; never an economic or physical proof.
export function voyageRecoveryScope(action){try{return receiver?.recoveryScope(action)||null;}catch{return null;}}
