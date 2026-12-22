// Ownership is confirmed by the existing shop provider. Register the owned
// kit once while at the Harbor (preferably before entering the water), then
// change its appearance locally as the captain enters/exits the water.
// No purchase, breath grant, or unequip on every shoreline crossing.
export function createAutoScuba({ equip, now=()=>performance.now(), retryMs=8000 }){
  let busy=false, nextAt=0;
  function step({eligible,owned,equipped}){
    if(!eligible||!owned||equipped||busy||now()<nextAt)return;
    busy=true;nextAt=now()+retryMs;
    Promise.resolve().then(equip).catch(()=>{}).finally(()=>{busy=false;});
  }
  return {step,reset(){nextAt=0;},get busy(){return busy;}};
}
export function scubaOutfitWanted({eligible,onFoot,owned,equipped,free=false,salvage=false,swim=false,swimHop=false,wade=0,aboard=false,indoor=false}={}){
  return !!(eligible&&onFoot&&owned&&equipped&&!aboard&&!indoor&&(free||salvage||swim||swimHop||wade>=.23));
}


// This only keeps the currently owned/equipped visual outfit on. It never
// changes a dive receipt, the server budget, or the inventory itself.
export function createScubaOutfitGrace({now=()=>performance.now(), dryMs=3000}={}) {
  let wasWet=false, dryUntil=-Infinity;
  function reset(){wasWet=false;dryUntil=-Infinity;}
  function step({eligible,owned,equipped,wet}){
    if(!eligible||!owned||!equipped){reset();return false;}
    const t=now();
    if(wet){wasWet=true;dryUntil=-Infinity;return true;}
    if(wasWet){wasWet=false;dryUntil=t+dryMs;}
    return t<dryUntil;
  }
  return {step,reset};
}

export function exteriorRopeWet(ride, feet, water) {
  return !!ride?.exteriorRope && Number.isFinite(feet) &&
    Number.isFinite(water) && feet<=water;
}
