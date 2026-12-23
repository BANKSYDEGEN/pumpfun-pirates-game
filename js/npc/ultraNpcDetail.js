// Desktop Ultra only. Maintain a small global budget of nearby detailed
// humanoid pirates, including staged swaps. No duplicate persistent rig.
import { Vector3 } from 'three';
import { gfxFlags } from '../phoneMode.js';
export const NPC_ULTRA_DETAIL=Object.freeze({near:14,retain:22,max:4,cadence:250,buildGap:500,entryGrace:1500});
export const npcUltraEnabled=flags=>!!((flags.ultra||flags.nativeTex)&&!flags.phoneMode&&!flags.compact);

// State records have distance in metres (negative/Infinity = hidden is
// normalized by the caller), and active or pending High detail.
export function selectNpcUltra(records,limit=NPC_ULTRA_DETAIL.max){
  return records.filter(e=>Number.isFinite(e.distance)&&e.distance<(e.high||e.pendingHigh?NPC_ULTRA_DETAIL.retain:NPC_ULTRA_DETAIL.near))
    .sort((a,b)=>(a.distance-((a.high||a.pendingHigh)?2:0))-(b.distance-((b.high||b.pendingHigh)?2:0)))
    .slice(0,limit);
}
const entries=new Set(),point=new Vector3();
let last=-Infinity,nextBuild=0,entryAt=0,inFlight=null;
function visible(o){for(let p=o;p;p=p.parent){if(!p.visible)return false;if(p.isScene)return true;}return false;}
export function registerNpcUltra(root,swap){
  if(!npcUltraEnabled(gfxFlags))return null; // graphics quality is fixed per page
  const e={root,swap,high:false,pendingHigh:false,distance:Infinity,wanted:false,disposed:false,retryAt:0};
  entries.add(e);
  return ()=>{e.disposed=true;e.wanted=false;entries.delete(e);};
}
function change(e,high,now){
  inFlight=e;e.pendingHigh=high;nextBuild=now+NPC_ULTRA_DETAIL.buildGap;
  const valid=()=>!e.disposed&&entries.has(e)&&(high?(e.wanted&&visible(e.root)&&npcUltraEnabled(gfxFlags)):!e.wanted);
  Promise.resolve().then(()=>e.swap(high,valid)).then(ok=>{
    if(ok&&!e.disposed)e.high=high;else e.retryAt=performance.now()+2000;
  }).catch(e=>console.warn('[npc ultra] detail swap skipped',e?.message)).finally(()=>{e.pendingHigh=false;if(inFlight===e)inFlight=null;});
}
export const npcV9Budget=flags=>flags.ultra?NPC_ULTRA_DETAIL.max:flags.nativeTex?2:0;
export function tickNpcUltra(camera){
  if(!entries.size||!camera||typeof document==='undefined'||document.hidden)return;
  const enabled=npcUltraEnabled(gfxFlags),budget=npcV9Budget(gfxFlags),arrived=document.documentElement.dataset.arrival==='off';
  const now=performance.now();
  if(!arrived){entryAt=0;for(const e of entries)e.wanted=false;return;}
  if(!entryAt)entryAt=now;
  if(!enabled&&!inFlight&&![...entries].some(e=>e.high))return;
  if(now-last<NPC_ULTRA_DETAIL.cadence)return;
  last=now;
  for(const e of entries){
    e.distance=enabled&&visible(e.root)?e.root.getWorldPosition(point).distanceTo(camera.position):Infinity;
    e.wanted=false;
  }
  if(enabled&&now-entryAt>=NPC_ULTRA_DETAIL.entryGrace)for(const e of selectNpcUltra([...entries],budget))e.wanted=true;
  if(inFlight||now<nextBuild)return;
  // Release expensive offscreen/far detail before assigning another slot.
  const release=[...entries].find(e=>e.high&&!e.wanted&&now>=e.retryAt);
  if(release){change(release,false,now);return;}
  if([...entries].filter(e=>e.high).length>=budget)return;
  const next=[...entries].filter(e=>e.wanted&&!e.high&&now>=e.retryAt).sort((a,b)=>a.distance-b.distance)[0];
  if(next)change(next,true,now);
}
export function npcUltraDiagnostics(){return {entries:entries.size,high:[...entries].filter(e=>e.high).length,pending:!!inFlight,
  actors:[...entries].map(e=>({name:e.root.name,high:e.high,distance:e.distance,wanted:e.wanted}))};}

// Local detail swap owns one wardrobe/rig, not cached atlas/source meshes.
// Dismantle per-wearer items using the existing wardrobe release path.
export async function releaseNpcDetailRig(p){
  if(!p||p._npcDetailReleased)return;
  p._npcDetailReleased=true;p.root.removeFromParent();
  p.mixer?.stopAllAction?.();if(p.scene)p.mixer?.uncacheRoot?.(p.scene);
  if(p.dispose){try{p.dispose();}catch{}return;}
  try{
    if(p.items){
      const {unequip}=await import('../pirateItems.js');
      for(const slot of Object.keys(p.items))unequip(p,slot);
    }
  }catch(e){console.warn('[npc ultra] wardrobe release',e);}
  if(p.gearMesh){
    const m=p.gearMesh;m.removeFromParent();m.geometry?.dispose();if(m.userData.bird)m.material?.dispose();p.gearMesh=null;
  }
  const seen=new Set();
  p.root.traverse(o=>{
    for(const q of [o.skeleton,...[o.material].flat()]){
      if(q&&!o.userData.keepMat&&!seen.has(q)){seen.add(q);q.dispose?.();}
    }
    // ownGeometry wrappers share the loader/profile attributes. Dispose
    // the wrapper without deleting shared GLB/cache vertex buffers.
    if(o.isMesh&&o.userData.ownGeo&&o.geometry&&!seen.has(o.geometry)){
      const g=o.geometry;seen.add(g);
      for(const k of Object.keys(g.attributes))g.deleteAttribute(k);
      g.setIndex(null);g.dispose();
    }
  });
}
