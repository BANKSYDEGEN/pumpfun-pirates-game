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
