import {SHIP_SUPPLY_ITEMS} from '../shipSupplyItems.js';
// Deep-water salvage: client discovery only; reward requires a server receipt.
// Foot-world coordinates, distinct from harbor coordinates. Static IDs are the
// server's allowlist; no arbitrary spot IDs or local/practice reward.
export const DEEP_TREASURE_VERSION='wrecks-v1';
export const DEEP_TREASURE_SITES=Object.freeze([
  ['deep_blackwake','Blackwake Wreck',-850,-480,0.4,1173,0],
  ['deep_northstar','Northstar Wreck',-530,-610,1.1,2953,1],
  ['deep_siren','Siren’s Grave',-55,-710,2.4,3895,2],
  ['deep_storm','Storm Passage',475,-610,0.8,4109,0],
  ['deep_east','East Reef Wreck',645,-160,2.7,5931,1],
  ['deep_crimson','Crimson Deep',475,400,1.6,6299,2],
  ['deep_south','Southern Graveyard',-160,560,0.2,7027,0],
  ['deep_golden','Golden Current',-755,480,1.9,8017,1],
].map(([id,name,x,z,yaw,seed,type])=>Object.freeze({id,name,x,z,yaw,seed,type,deepTreasure:true})));
export const LAGOON_TREASURE_VERSION='lagoon-v1';
// The two original lagoon clam locations, now collectible during free swimming.
export const LAGOON_TREASURE_SITES=Object.freeze([
  Object.freeze({id:'lagoon_a',name:'Lagoon Pearl Bed',x:680,z:15,y:7.68,lagoon:true}),
  Object.freeze({id:'lagoon_b',name:'Lagoon Pearl Bed',x:690,z:26,y:7.70,lagoon:true}),
]);
export function lagoonTreasureAt(w,ground,water){
  if(!w?.freeSwimming)return null;
  for(const s of LAGOON_TREASURE_SITES){
    if(Math.hypot(w.x-s.x,w.z-s.z)>3)continue;
    const y=ground(s.x,s.z)+.55, surface=water(s.x,s.z);
    if(Number.isFinite(y)&&Math.abs(y-s.y)<=1&&Number.isFinite(surface)&&Math.abs(surface-20.05)<.5)return {...s,y};
  }
  return null;
}
export const TREASURE_DEPTH=14;
export const TREASURE_REACH=2.3;
export const TREASURE_STOCK_CHEST_Y=-16.85;
// Offset from hull centre; match the chest mesh and claim anchor exactly.
export function chestXZ(site){return [site.x+3.5*Math.cos(site.yaw),site.z-3.5*Math.sin(site.yaw)];}
export function diveTelemetry(w,water,instance){
  if(!w?.active||!w.freeSwimming||w.ride||!Number.isFinite(water)||![w.x,w.y,w.z].every(Number.isFinite)||
    typeof instance!=='string'||!/^(harbor|pfp-harbor)([:_-][a-z0-9_-]{1,32})?$/.test(instance))return null;
  return {x:w.x,y:w.y,z:w.z,depth:water-w.y,instance};
}
export function deepTreasureEligibility({w,site,water,oxygen,active,evidence,instance}={}){
  if(!active||!w?.active||!w.freeSwimming||w.down||w.ride||!site||!Number.isFinite(water)||![w.x,w.y,w.z,site.x,site.y,site.z].every(Number.isFinite))return null;
  const lagoon=LAGOON_TREASURE_SITES.find(s=>s.id===site.id), minDepth=lagoon?10:TREASURE_DEPTH;
  if(Math.abs(site.y-(lagoon?.y??TREASURE_STOCK_CHEST_Y))>1||water-w.y<minDepth||Math.hypot(w.x-site.x,w.y-site.y,w.z-site.z)>TREASURE_REACH)return null;
  if(oxygen?.entitled!==true)return 'SCUBA KIT REQUIRED';
  if(!oxygen.submerged||!Number.isFinite(oxygen.airLeft)||oxygen.airLeft<=0||oxygen.drowning)return 'SURFACE FOR AIR';
  if(oxygen.deepTreasureVersion!==DEEP_TREASURE_VERSION||(lagoon&&oxygen.lagoonTreasureVersion!==LAGOON_TREASURE_VERSION))return 'TREASURE SALVAGE UNAVAILABLE';
  if(oxygen.mode!=='free_swim'||oxygen.divePosVerified!==true||!evidence||evidence.instance!==instance||evidence.depth<minDepth||
      ![evidence.x,evidence.y,evidence.z].every(Number.isFinite)||Math.hypot(evidence.x-site.x,evidence.y-site.y,evidence.z-site.z)>TREASURE_REACH)
    return 'VERIFYING DIVE POSITION…';
  return 'ready';
}
// Accept only the actual server's fixed-wreck / lagoon loot table. A
// malformed success is not a reward confirmation and must retain its request.
export function validatedTreasureLoot(id,items){
  if(!items||typeof items!=='object'||Array.isArray(items))return null;
  const names={'isl:sea_pearl':'SEA PEARL','isl:black_pearl':'BLACK PEARL','isl:barnacled_doubloons':'BARNACLED DOUBLOONS'};
  const entries=Object.entries(items),lagoon=LAGOON_TREASURE_SITES.some(s=>s.id===id);
  if(entries.length<1||entries.length>2||entries.some(([k,n])=>!Object.hasOwn(names,k)||!Number.isSafeInteger(n)||n<1||n>2||(lagoon&&k==='isl:barnacled_doubloons'))||entries.reduce((sum,[,n])=>sum+n,0)>2)return null;
  return entries.map(([k,n])=>`${n} × ${names[k]}`).join(' · ');
}
export function createDeepTreasure({sample,call,notify,refresh,now=()=>Date.now(),requestId=()=>globalThis.crypto.randomUUID()}){
  let pending=false,retryAt=0,generation=0; const requests=new Map();
  const recovered=new Map();
  const remember=(id,r)=>recovered.set(id,Number.isFinite(r.nextClaimAt)&&r.nextClaimAt>now()?r.nextClaimAt:now()+30000);
  const unavailable=id=>(recovered.get(id)||0)>now();
  function reset(){generation++;requests.clear();retryAt=0;recovered.clear();}
  async function claim(){
    const ctx=sample(),site=ctx?.site;
    if(deepTreasureEligibility(ctx)!=='ready'||pending||now()<retryAt||unavailable(site?.id))return false;
    const id=site.id,g=generation;
    // Reuse ID after transport uncertainty; cannot mint a new reward by tapping again.
    if(!requests.has(id))requests.set(id,requestId());
    pending=true;
    try{
      const r=await call('deep_treasure_claim',{site:id,reqId:requests.get(id)});
      if(g!==generation)return false;
      const loot=r?.ok&&r.site===id&&typeof r.receipt==='string'&&r.receipt&&Number.isSafeInteger(r.nextClaimAt)&&r.nextClaimAt>0?validatedTreasureLoot(id,r.items):null;
      if(loot){
        remember(id,r);requests.delete(id);retryAt=now()+2000;
        // The older Edge reply omits Parts; never infer them from a chest.
        const parts=r.musketParts===3?' · 3 × MUSKET PARTS':'';
        const extra=(r.retailItems||[]).filter(x=>Number.isInteger(x.qty)&&x.qty>0&&x.qty<=6&&(Object.hasOwn(SHIP_SUPPLY_ITEMS,x.item)||x.item==='val:musket_parts'&&!parts)).map(x=>' · '+x.qty+' × '+(SHIP_SUPPLY_ITEMS[x.item]?.name||'Musket Parts').toUpperCase()).join('');
        const use=extra?'VALUABLES AT TREASURE TRADER · SUPPLIES AT WORKSHOP · PARTS AT GUNSMITH':parts?'VALUABLES AT TREASURE TRADER · PARTS AT GUNSMITH':'SELL AT TREASURE TRADER';
        notify(`TREASURE ${r.retry===true?'RECORDED':'SECURED'} · ${loot}${parts}${extra}<br><small>ADDED TO INVENTORY · ${use}</small>`);
        try{await refresh?.(r);}catch{}return true;
      }
      if(r?.ok){retryAt=now()+3000;notify('TREASURE RECEIPT NOT VERIFIED · TRY AGAIN');return false;}
      if(r?.error==='already claimed'&&Number.isSafeInteger(r.nextClaimAt)&&r.nextClaimAt>now()){
        remember(id,r);requests.delete(id);retryAt=now()+5000;notify('TREASURE ALREADY RECOVERED');
        // A lost response or page reload may have hidden a committed grant.
        // Read canonical inventory only; never trust goods from an error.
        try{await refresh?.();}catch{}
      }
      else{retryAt=now()+3000;
        const why={'daily cap':'DAILY TREASURE LIMIT REACHED','scuba kit required':'SCUBA KIT REQUIRED','out of air':'SURFACE FOR AIR','too far':'MOVE CLOSER TO THE CHEST','dive position not verified':'WAIT FOR DIVE POSITION','stale dive session':'WAIT FOR DIVE POSITION','closed':'TREASURE SALVAGE UNAVAILABLE'}[r?.error];
        notify(why||'TREASURE NOT RECOVERED · TRY AGAIN');}
      return false;
    }catch{if(g===generation){retryAt=now()+3000;notify('TREASURE NOT RECOVERED · TRY AGAIN');}return false;}
    finally{pending=false;}
  }
  function prompt(){
    const ctx=sample(),status=deepTreasureEligibility(ctx);
    if(!status)return null;
    if(pending)return {label:'RECOVERING TREASURE…',disabled:true};
    if(status!=='ready')return {label:status,disabled:true};
    if(unavailable(ctx.site.id))return {label:'TREASURE RECOVERED · '+Math.ceil((recovered.get(ctx.site.id)-now())/60000)+'m',disabled:true};
    if(now()<retryAt)return {label:'CHECKING TREASURE…',disabled:true};
    return {label:ctx.site.lagoon?'COLLECT PEARL':'RECOVER TREASURE',key:'E',tag:'collect',fn:claim};
  }
  return {prompt,claim,reset,unavailable};
}

// Keep the normal dive/surface controls when no salvage is nearby. At a
// salvage site, E stays bound to that pickup while eligibility/receipt changes.
// H / Cross remains a distinct, immediately available way to surface.
export function deepTreasureActions(swimming,treasure){
  if(!swimming)return [];
  if(!treasure)return [swimming.a,swimming.b,null];
  return [{...treasure,key:'E',tag:'collect',primary:true},swimming.b,
    swimming.a?{...swimming.a,key:'H',tag:'surface',primary:false}:null];
}
