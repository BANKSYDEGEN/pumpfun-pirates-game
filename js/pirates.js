import { LOCAL_VOICE_FACE, voiceFaceFor } from './voiceFace.js';
import { PIRATE_STANDING_HEIGHT, refreshDeckFigure } from './crewScale.js';
import { currentFootSkin } from './onfoot/skinChoice.js';
import { updateFlyingParrot, disposeFlyingParrot } from './parrotFlight.js';
// [Emerly v100] PUMPFUN PIRATES: Raul's Blender pirates v4 (js/pirateGLB.js, assets/pirates/*.glb) in the game.
// One helper for every place a v4 pirate stands: the on-foot pirate (js/onfoot/pirate.js) and YOUR captain at the wheel
// (js/captainSlot.js builder). Returns a Group right away (sync callers) and fills it when the GLB arrives; until then
// (or if it fails) the caller's fallback stays visible. Every live pirate's mixer is ticked from tickPirates(dt).
import * as THREE from 'three';
import { PirateGLB } from './pirateGLB.js';
import { setOptCamera } from './opt.js';
import { registerNpcUltra,tickNpcUltra,releaseNpcDetailRig } from './npc/ultraNpcDetail.js'; // [Emerly perf-v304]
import { gearOnReady, getLocalGear, getLocalColors, markLocal, unmarkLocal, normalizeGear } from './pirateGear.js'; // [Timothy] island-shop gear

const LIVE = new Set();
// [v102] GEAR HOOK for Timothy's gear meshes: window.applyPirateGear(pirateObj, gear) puts the equipped gear on one pirate.
//   pirateObj = the Group from pirateFigure() / loadPirate().object (its v4 PirateGLB is pirateObj.userData.v4 or a child's, once loaded)
//   gear      = { hat, outfit, eyes, parrot, hook } ids from js/shopCatalog.js ('none' / 'shirtless' / 'plain' = nothing)
// Called for your on-foot pirate (js/dock/index.js, on every change) and your captain (look.gear, when the figure loads). Default: no-op.
// [v105] Timothy's gear is in: the hook is now his applyGear (js/pirateGear.js)
// [Timothy] window.applyPirateGear is set by js/pirateGear.js itself (adds your hat colour / sides / skin + hair and your ship-skin clothes colours)
const SKIN = ['#d99b6c', '#f2c9a0', '#e0a97c', '#c68a5e', '#9a6440', '#6e4528'];
const HAIR = ['#2b1b12', '#4a2c17', '#161616', '#8a5a2b', '#c9a25a'];
export const lookColors = (look = {}) => ({ skin: SKIN[(look.skin || 0) % SKIN.length], hair: HAIR[(look.hair || 0) % HAIR.length] });

// opts: { look, low, height (m), clip, female, onReady(p), gear ({ hat, outfit, eyes, parrot, hook, hatColor }, see js/pirateGear.js), gearColors ({ skin }), local }
// [v112] bodyFromGear: this figure is a PLAYER (yours, a remote player's captain / on-foot pirate, the shop thumbs): its body
// (male / female) = gear.body, the free BODY pick, and applyGear swaps it live (js/pirateGear.js). Crew + followers keep their seat look.
export function pirateFigure({ look = {}, low = false, height = PIRATE_STANDING_HEIGHT, clip = 'idle', female = !!look.female, onReady = null, onLoadFailure = null, gear = null, local = false, gearColors = null, bodyFromGear = local, v8Display = false, worldLitWardrobe = false, ultraNear = true, remoteDetail=false, voiceKey = null } = {}) {
  const root = new THREE.Group(); root.name = 'pirate-v4'; root.userData.v4 = null;
  if (gear) { root.userData.gear = normalizeGear(gear); root.userData.gearColors = local ? getLocalColors() : gearColors; } if (local) markLocal(root);
  root.userData.bodyFromGear = bodyFromGear; root.userData.voiceFaceKey = voiceKey;
  let ticket = 0,readyForDetail=false;
  const build = (fem) => { readyForDetail=false;const tk = ++ticket; root.userData.bodyF = fem;
    return PirateGLB.create({ female: fem, lod: low ? 'lo' : 'hi', v8Display, lowPlaitLocal: local, colors: bodyFromGear ? null : lookColors(look) }).then((p) => { // [v121] players keep the v5 drawn skin / hair as DEFAULT (picks: setBodyLook)
      if (root.userData.disposed || tk !== ticket) { try { p.dispose?.(); } catch {} return null; }   // a newer pick won
      const box = p.copyStandingBounds(new THREE.Box3()), h = Math.max(0.01, box.max.y - box.min.y);
      p.root.scale.setScalar(height / h); p.root.position.y = -box.min.y * height / h;
      p.root.traverse((o) => { if (o.isMesh) { o.castShadow = !low; o.frustumCulled = false; } });
      const old = root.userData.v4; p.play(old?.clip || clip, { fade: 0 }); root.add(p.root); root.userData.v4 = p; LIVE.add(p);
      if (local && clip === 'steer') {
        let skin=null, loading=false, disposed=false;
        p.syncHelmSkin=()=>{
          const selected=currentFootSkin()==='skeleton'?'skeleton':'pirate';
          if(skin)return skin.set(selected);
          if(selected!=='skeleton'||loading||disposed)return;
          loading=true;
          import('./onfoot/footSkin.js').then(({makeFootSkin})=>{
            if(disposed)return;
            skin=makeFootSkin(p);p.syncHelmSkin();
          }).catch(err=>console.warn('[helm] skeleton unavailable',err));
        };
        const dispose=p.dispose?.bind(p);
        p.dispose=()=>{ disposed=true; skin?.dispose(); dispose?.(); };
        p.syncHelmSkin();
      }
      if (old) { LIVE.delete(old); disposeFlyingParrot(old); old.root.removeFromParent(); try { old.dispose?.(); } catch {} }   // the old body goes once the new one is in (no blank frame)
      // Actual world actors (including the owner's compact wardrobe) share
      // the lit body route. Thumbnail/preview and baked crew callers opt
      // out by leaving this false.
      p.worldLitWardrobe = worldLitWardrobe;
      p.localWardrobe = !!local;
      const dressed = gearOnReady(root, p);
      onReady?.(p, dressed);
      return Promise.resolve(dressed).then(() => {if(tk===ticket&&!root.userData.disposed&&root.userData.v4===p)readyForDetail=true;return p;});
    }).catch((e) => { console.warn('[pirates] v4 GLB failed, keeping the fallback', e); return null; }); };
  root.userData.setBody = (fem) => (root.userData.bodyF === !!fem ? null : build(!!fem));
  // Existing desktop Lo display actors opt in, without changing their
  // initial spawn, skin, body, wardrobe or public identity. The ordinary
  // figure API remains the only active model, and swaps stage off-scene.
  let unregisterDetail=null;
  if(ultraNear&&low&&!local&&((v8Display&&worldLitWardrobe&&!bodyFromGear)||remoteDetail)){
    unregisterDetail=registerNpcUltra(root,async(high,valid)=>{
      const old=root.userData.v4,tk=ticket;
      if(!readyForDetail||!old||old.lod===(high?'hi':'lo')||!valid())return false;
      let p;
      try{
        p=await PirateGLB.create({female:root.userData.bodyF,lod:high?'hi':'lo',v8Display,colors:bodyFromGear?null:lookColors(look)});
        if(root.userData.disposed||tk!==ticket||old!==root.userData.v4||!valid()||!p.v7||
          (high&&!p.v9)){await releaseNpcDetailRig(p);return false;}
        const box=p.copyStandingBounds(new THREE.Box3()),h=Math.max(.01,box.max.y-box.min.y);
        p.root.scale.setScalar(height/h);p.root.position.y=-box.min.y*height/h;
        p.root.traverse(o=>{if(o.isMesh){o.castShadow=false;o.frustumCulled=false;}});
        p.worldLitWardrobe=worldLitWardrobe;
        const g=root.userData.gear,colors=root.userData.gearColors;
        const dressed=gearOnReady(root,p);await dressed;
        if(root.userData.disposed||tk!==ticket||old!==root.userData.v4||!valid()||
          g!==root.userData.gear||colors!==root.userData.gearColors||(g&&!p.gearKey)||
          (high&&Object.entries(old.items||{}).some(([slot,it])=>p.items?.[slot]?.id!==it.id))){await releaseNpcDetailRig(p);return false;}
        p.play(old.clip||clip,{fade:0});
        if(Number.isFinite(old.mixer?.time))p.mixer.setTime(old.mixer.time);
        // No bare high model appears while wardrobe pieces are loading.
        root.add(p.root);root.userData.v4=p;LIVE.add(p);
        LIVE.delete(old);disposeFlyingParrot(old);old.root.removeFromParent();
        try{onReady?.(p,dressed);}catch(e){console.warn('[npc ultra] detail callback',e);}
        await releaseNpcDetailRig(old);
        return true;
      }catch(e){if(p&&root.userData.v4!==p)await releaseNpcDetailRig(p);console.warn('[npc ultra] body detail',e);return false;}
    });
  }
  const initial = build(bodyFromGear && root.userData.gear ? root.userData.gear.body === 1 : female);
  if (onLoadFailure) initial.then(p => { if (!p && ticket === 1 && !root.userData.disposed) onLoadFailure(); });
  root.userData.dispose = () => { root.userData.disposed = true;unregisterDetail?.(); unmarkLocal(root); const p = root.userData.v4; if (p) { disposeFlyingParrot(p); LIVE.delete(p); root.userData.v4 = null; if(unregisterDetail)void releaseNpcDetailRig(p);else try { p.dispose?.(); } catch {} } }; // [shop-exit-crash] + the GLB body + the local-gear list (disposeShip calls this for the captain)
  return root;
}
const inScene = (o) => { while (o.parent) { if (!o.visible) return false; o = o.parent; } return !!o.isScene && o.visible; };
export function tickPirates(dt, camera) { if (camera) setOptCamera(camera); for (const p of LIVE) { if (!inScene(p.root)) { if (!p.root.parent?.parent?.parent) LIVE.delete(p); continue; } refreshDeckFigure(p.root.parent); p.syncHelmSkin?.(); p.voiceFace = p.root.parent?.userData.captain?.voiceOnFoot ? null : voiceFaceFor(p.root.parent?.userData.voiceFaceKey); p.update(dt); updateFlyingParrot(p, dt, camera); } tickNpcUltra(camera); }
// captainSlot builder: captain JSON -> a ~2.1-unit figure (captainSlot scales it to the deck crew height) on the 'steer' clip
// gear: captain.gear ({ hat, outfit, eyes, parrot, hook, hatColor }), captain.skin = their ship skin (clothes colours); captain.local = YOUR captain (re-dressed by setLocalGear, reads the local save)
// captain.remote = another player's captain (Low LOD everywhere: 2 draw calls + 1 for the gear)
export const buildCaptainV4 = (low) => (captain) => pirateFigure({ look: captain?.look || captain || {}, low: low || !!captain?.remote, height: 2.1, clip: 'steer', worldLitWardrobe:true,
  gear: captain?.local ? getLocalGear() : (captain?.gear || null), gearColors: captain?.skin ? { skin: captain.skin } : null, local: !!captain?.local, voiceKey: captain?.local ? LOCAL_VOICE_FACE : captain?.voiceId, bodyFromGear: !!(captain?.local || captain?.gear),remoteDetail:!low&&!!captain?.remote });
