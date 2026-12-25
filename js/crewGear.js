// Crew wear their separately selected Crew Room uniform, NEVER the captain's outfit.
// [Historical v106] CREW WEARS THE CAPTAIN'S CLOTHES (BANKSY: "Make sure all the pirates on my ship wear same clothes I choose").
// syncCrewGear(ship, gear, colors): every crew pirate on that ship (deck crew, a gunner per gun, the lookout) gets the captain's
// HAT (+ hat colour) and OUTFIT, keeping their own body / skin / hair. Hooks, pegs, parrots and eyewear stay on the captain
// (no ship full of parrots). Baked once per gear + colours (js/crewV4.js crewGearV4), merged into the ship's crew mesh: still
// ONE draw call per ship. Your ship: your equipped gear (re-baked on every change, 'pfp-gear'). Other players' ships: their gear
// from the gear netcode (p.captain.gear). AI ships: never called, default outfits.
import { crewGearV4, crewGearOf, captainExtras, crewWeaponsOf } from './crewV4.js';
import { setCrewGear, setLocalCrewGearWhenReady, crewGearTag, crewLow } from './crew.js';

const pending = new WeakMap(), failed = new Map(); // [v109b] tag -> when it failed: retried after 15 s (a one-off load hiccup must not undress the crew for good)
export const crewGearKey = (gear, colors) => { const g = crewGearOf(gear); return g ? JSON.stringify([g, colors || null]) : ''; };
// [Raul shop2 fixes] captain (optional): the captain's gear; the crew also wear his shop-items-2 extras (js/crewV4.js captainExtras)
export function syncCrewGear(ship, gear, colors = null, captain = null, incremental = false) {
  if (captain) gear = { ...(gear || {}), ...captainExtras(captain, crewLow()), ...crewWeaponsOf(captain) };   // [crew-weapons] + the captain's sword / musket
  const body = ship?.userData?.body || ship; if (!body) return;
  if (body.userData?.dressCrew) { if (!body.userData.disposed) body.userData.dressCrew(gear, colors); return; }
  const cur = crewGearTag(body); if (cur === null) return; // no crew mesh (yet)
  const tag = crewGearKey(gear, colors) || '@crew-empty';
  if(cur===tag){pending.delete(body);return;} // reverting a choice also cancels obsolete pending work
  if(performance.now()-(failed.get(tag)??-1e9)<15000||pending.get(body)?.tag===tag)return;
  const generation={tag};pending.set(body,generation);
  const valid=()=>!body.userData?.disposed&&pending.get(body)===generation;
  const finish=async ch=>{
    try{
      if(!valid())return;
      if(!ch){failed.set(tag,performance.now());return;}
      if(incremental)await setLocalCrewGearWhenReady(body,ch,tag,valid);
      else setCrewGear(body,ch,tag);
    }catch(e){console.warn('[crew wardrobe]',e);if(valid())failed.set(tag,performance.now());}
    finally{if(pending.get(body)===generation)pending.delete(body);}
  };
  if(tag==='@crew-empty'){finish({uniformEmpty:true,gear:gear||{},colors});return;}
  crewGearV4(gear,colors).then(finish,()=>finish(null));
}
