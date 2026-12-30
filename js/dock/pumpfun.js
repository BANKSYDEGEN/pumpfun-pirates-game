import { buildHQFar } from '../pumpfun/gatehouse.js';
import { GUILD_PET } from '../island/guildSwitch.js';
import { gfxFlags } from '../phoneMode.js';
import { warmBuildingGPU } from './gpuWarmup.js';
import { boardRefreshDue, boardDataKey } from '../pumpfun/boardRefresh.js';
import { ageLabel } from '../pumpfun/liveui.js';
import { BOARD_ROWS, BOOST_STEP_MS, mainBoardRow, compactBoards, wallRow, displayedBoardMint } from '../pumpfun/boardgrid.js';
// Proximity-built PUMPFUN hall + hill L4 pet store. No server writes, wallets, paid services or external images.
import * as THREE from 'three';
import { HQ, PET_LOT, PET_SHOP, petFloor, hqDistance } from '../pumpfun/site.js';
import { t2w, t2wYaw, w2t } from '../island/coast.js';
import { marketFeed, WATCH_TOKENS } from '../pumpfun/market.js';
import { tickerLabel } from '../pumpfun/portal.js';
import { openPump, openReferral, openSquad, openLeaderboard, tokenURL, tokenFallbackURL } from '../pumpfun/links.js';
import { safeImageURL, pumpImageURL } from '../pumpfun/logos.js';
const moneyLong=v=>v==null?'—':'$'+Number(v).toLocaleString('en-US',{maximumSignificantDigits:5});
// phones: $2.49K / $1.91M so the ticker keeps its room
const moneyShort=v=>{if(v==null||!Number.isFinite(+v))return '—';v=+v;const a=Math.abs(v);return '$'+(a>=1e9?(v/1e9).toFixed(2)+'B':a>=1e6?(v/1e6).toFixed(2)+'M':a>=1e3?(v/1e3).toFixed(1)+'K':a>=1?v.toFixed(2):v.toPrecision(3));};
// Stream this shop along its own approach only; remote Harbor spawns do not load props or actors.
export const PET_STREAM = Object.freeze({prepare:36, draw:22, actors:17, keeperLow:24, keeperHigh:32});
const localIdle=()=>new Promise(resolve=>typeof requestIdleCallback==='function'?requestIdleCallback(resolve,{timeout:240}):setTimeout(resolve,0));
export function createPumpfun({world,layout,camera,canvas,low=false}) {
 const root=new THREE.Group();root.name='pumpfun_hq';root.position.set(t2w(0,0)[0],0,t2w(0,0)[1]);root.rotation.y=t2wYaw(0);(world.footGroup||world.root).add(root);
 // Use the real new exterior's economical distant variant, not the old
 // castle shell. Full hall/boards/near finish still load only on approach.
 let farArt=null;
 const coast=(world.footGroup||world.root).getObjectByName('foot_coast');
 const originalShell=coast?.children.filter(o=>o.userData.visualSection==='hq_legacy_shell')||[];
 const producerShell=coast?.children.filter(o=>o.userData.visualSection==='hq_producer_shell')||[];
 const tracks=new Set(originalShell);
 const savedParts=[...(coast?.userData.kitItems?.values()||[])].filter(it=>it.ranges.some(([m])=>tracks.has(m)));
 const upgradeAvailable=!!(originalShell.length&&producerShell.length);
 if(upgradeAvailable)try{farArt=buildHQFar();root.add(farArt);}catch(e){console.warn('[pumpfun] HQ distance art unavailable',e.message);}
 function switchHQ(on){
  const editing=globalThis.document?.documentElement?.classList?.contains('pfp-tedit')||savedParts.some(it=>it.cur);
  const nearReady=!!(on&&hq?.buildingUpgrade);
  const failedNear=!!(on&&hq&&!hq.buildingUpgrade);
  const showUpgrade=!!(upgradeAvailable&&!editing&&!failedNear&&(nearReady||farArt));
  for(const mesh of originalShell)mesh.visible=!showUpgrade;
  for(const mesh of producerShell)mesh.visible=showUpgrade;
  if(farArt)farArt.visible=showUpgrade&&!nearReady;
  hq?.setBuildingUpgrade?.(showUpgrade&&nearReady);
 }
 // The genuine far art is ready before the first frame. Keep the indexed
 // shell only as a fallback for an edit or if constructing the art fails.
 for(const mesh of originalShell)mesh.visible=!farArt;
 for(const mesh of producerShell)mesh.visible=!!farArt;


 let preloadedHQ=false;
 let mod=null,loading=null,hq=null,petDress=null,petLoad=null,petTried=0,petRetryAt=0,birds=[],rev=-1,active=false,nearHQ=false,lastPet=0,nearPet=false,hqBoardAt=0;
 const petKeeper=new THREE.Group();petKeeper.name='pet_store_keeper';petKeeper.visible=false;root.add(petKeeper);
 const petActors=new THREE.Group();petActors.name='pet_store_actors';petActors.visible=false;root.add(petActors);
 let actorsStarted=false,keeperStarted=false,petDist=Infinity,petInView=true,petViewAt=0;const petViewSphere=new THREE.Sphere();
 let approachHQ=false,panel=null,uiRev=-1,dex=null,dexRev=-1,dexAt=0,walls=[],wallRev=-1,wallAt=0,solo=null,lastPos=null,lastAge=0;
 const compact=compactBoards(); // phones / touch: big-type board canvases + tap-to-read 2D board
 const money=compact?moneyShort:moneyLong;
 const R=()=>marketFeed.state.revision+'/'+(mod?.logoRev?.()||0);
 const rendered=o=>{for(let n=o;n;n=n.parent)if(!n.visible)return false;return true;};
 const boardFrustum=new THREE.Frustum(), boardVP=new THREE.Matrix4(), boardSphere=new THREE.Sphere(), boardNormal=new THREE.Vector3(), boardPosition=new THREE.Vector3(), boardToCamera=new THREE.Vector3();let boardCheckAt=0;
 const boardVisible=mesh=>{if(!mesh||!rendered(mesh))return false;mesh.updateWorldMatrix(true,false);const g=mesh.geometry;if(!g.boundingSphere)g.computeBoundingSphere();boardSphere.copy(g.boundingSphere).applyMatrix4(mesh.matrixWorld);if(!boardFrustum.intersectsSphere(boardSphere))return false;if(mesh.material.side!==THREE.DoubleSide){boardNormal.setFromMatrixColumn(mesh.matrixWorld,2);boardPosition.setFromMatrixPosition(mesh.matrixWorld);boardToCamera.subVectors(camera.position,boardPosition);if(boardNormal.dot(boardToCamera)<=0)return false;}return true;};
 const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();let down=null;
 function localPoint(p){return w2t(...layout.harborToFoot(p.x,p.z));}
 function loadRender(){return loading||(loading=import('../pumpfun/render.js').then(m=>(mod=m)).catch(e=>{loading=null;console.warn('[pumpfun] render unavailable',e.message);}));}
 function dress(){if(hq||!mod)return;try{hq=mod.buildHQ(low,{deferPanels:true,buildingUpgrade:upgradeAvailable});hqBoardAt=dexAt=0;root.add(hq.group);try{dex=mod.attachDexPanel?.(hq,low,compact)||null;dexRev=-1;}catch(e){console.warn('[pumpfun] dex panel skipped',e.message);dex=null;}try{walls=mod.attachWallPanels?.(hq,low,compact)||[];wallRev=-1;}catch(e){console.warn('[pumpfun] wall boards skipped',e.message);walls=[];}hq.finalizePanels?.();}catch(e){console.warn('[pumpfun] hall detail unavailable',e.message);hq=null;mod=null;loading=Promise.resolve();}}
 function preparePetDress(){
  if(petDress||petLoad||petTried>=2||performance.now()<petRetryAt)return;
  petLoad=loadRender().then(async()=>{
   if(!mod)throw new Error('room renderer unavailable');
   await localIdle();if(!active||document.hidden||petDist>=PET_STREAM.prepare)return;
   petDress=mod.buildPetDress(low);petDress.visible=petDist<PET_STREAM.draw;root.add(petDress);
   petDress.updateWorldMatrix(true,true);new THREE.Box3().setFromObject(petDress).getBoundingSphere(petViewSphere);
  }).catch(e=>{petTried++;petRetryAt=performance.now()+2200;console.warn('[pet store] room unavailable',e.message);}).finally(()=>{petLoad=null;});
 }
 async function loadPetKeeper(){
  const {lx,lz}=PET_SHOP.keeper;
  if(low){const{addShopKeepers}=await import('../island/shopKeepers.js');addShopKeepers(petKeeper,[{x:lx,y:petFloor(),z:lz,yaw:Math.PI/2}],true,'pet_store_keeper_low');return;}
  if((gfxFlags.ultra||gfxFlags.nativeTex)&&!gfxFlags.phoneMode&&!gfxFlags.compact){
    const {pirateFigure}=await import('../pirates.js');
    const keeper=pirateFigure({low:true,v8Display:true,worldLitWardrobe:true,gear:{outfit:'shirt',hat:'none',pants:'classic_pants',boots:'boots_classic'},
      onReady(p){p.root.scale.setScalar(1.1);p.root.position.y=0;p.mixer.setTime(.35);}});
    keeper.name='pet_store_keeper_desktop';keeper.position.set(lx,petFloor(),lz);keeper.rotation.y=Math.PI/2;petKeeper.add(keeper);return;
  }
  const [{PirateGLB},{applyGear}]=await Promise.all([import('../pirateGLB.js'),import('../pirateGear.js')]);
  const keeper=await PirateGLB.create({lod:'lo',v8Display:true});keeper.worldLitWardrobe=true;await applyGear(keeper,{outfit:'shirt',hat:'none',pants:'classic_pants',boots:'boots_classic'});
  keeper.root.name='pet_store_keeper_desktop';keeper.root.position.set(lx,petFloor(),lz);keeper.root.rotation.y=Math.PI/2;keeper.root.scale.setScalar(1.1);keeper.mixer.setTime(.35);petKeeper.add(keeper.root);
 }
 async function loadPetBirds(){
  const {createFlightParrot,animateParrot}=await import('../parrotFlight.js');
  await Promise.allSettled((low?['parrot_green']:['parrot_green','parrot_red']).map(async id=>{
   const bird=await createFlightParrot(id);bird.name='pet_store_flight_'+id;bird.scale.setScalar(.48);bird.visible=false;bird.userData.shopAnimate=animateParrot;
   petActors.add(bird);birds.push(bird);
  }));
 }
 function preparePetActors(){
  if(actorsStarted)return;actorsStarted=true;
  // A slow or unavailable bird must not delay the keeper (and vice versa).
  loadPetBirds().catch(e=>console.warn('[pet store] birds unavailable',e.message));
 }
 function createPanel(){if(panel)return;panel=document.createElement('section');panel.id='pumpfun-panel';panel.className='gp-modal hidden';panel.setAttribute('role','dialog');panel.setAttribute('aria-modal','true');panel.setAttribute('aria-label','PUMPFUN PIRATES token boards');document.body.append(panel);
  const style=document.createElement('style');style.textContent=`
#pumpfun-panel {
  --ph-gap:8px; --ph-pad:16px;
  position:fixed; inset:5vh max(3vw,calc(50vw - 640px)); z-index:75;
  display:flex; flex-direction:column; min-width:0; min-height:0;
  box-sizing:border-box; color:var(--chrome-ink,#f6e8ca); font:15px/1.35 var(--action-face,system-ui,sans-serif); letter-spacing:0;
  border-radius:17px; border:1px solid var(--chrome-line,#8a704c);
  background:linear-gradient(145deg,#17242df2,#121b21f5 68%); box-shadow:0 18px 60px #0009,inset 0 1px #fff1;
  overflow:hidden; overscroll-behavior:contain;
}
#pumpfun-panel.hidden { display:none; }
#pumpfun-panel .ph-head { display:flex; align-items:center; justify-content:space-between; gap:10px; flex:none; min-width:0; padding:12px var(--ph-pad); border-bottom:1px solid var(--chrome-divider,#69563e); background:#101e29eb; }
#pumpfun-panel h2 { display:flex; align-items:center; gap:9px; min-width:0; margin:0; color:var(--chrome-title,#fff0cb); font:800 23px/1.16 var(--action-face,system-ui,sans-serif); letter-spacing:.02em; overflow-wrap:anywhere; }
#pumpfun-panel h2 img { flex:none; width:30px; height:30px; object-fit:contain; }
#pumpfun-panel .ph-scroll { flex:1 1 auto; min-height:0; min-width:0; overflow-x:hidden; overflow-y:auto; overscroll-behavior:contain; -webkit-overflow-scrolling:touch; touch-action:pan-y; scrollbar-color:#aa8750 #17222a; padding:var(--ph-pad); scroll-padding:8px; }
#pumpfun-panel button { cursor:pointer; font:700 14px/1.25 var(--action-face,system-ui,sans-serif); color:var(--action-ink,#ffe7bb); min-height:44px; min-width:0; border-radius:var(--action-radius,9px); border:1px solid var(--action-line,#ac8651); background:var(--action-fill,#112431); box-shadow:var(--action-shadow,inset 0 1px #fff1); padding:8px 12px; text-align:left; touch-action:manipulation; -webkit-tap-highlight-color:transparent; }
#pumpfun-panel button:hover { background:#23353f; border-color:#e0bf80; }
#pumpfun-panel button:focus-visible, #pumpfun-panel .ph-scroll:focus-visible { outline:2px solid var(--action-focus,#fff0bc); outline-offset:-2px; }
#pumpfun-panel .ph-head button { flex:none; text-align:center; white-space:nowrap; }
#pumpfun-panel .ph-all { background:var(--action-primary,linear-gradient(#f7db9e,#c9984e)); color:var(--action-primary-ink,#211709); border-color:var(--action-primary-line,#f7d68b); }
#pumpfun-panel .ph-all:hover { background:#f5d391; color:#211709; }
#pumpfun-panel .ph-x { margin-left:auto; }
#pumpfun-panel .ph-actions { display:flex; flex-wrap:wrap; gap:8px; margin:10px 0 14px; }
#pumpfun-panel .ph-actions button { text-align:center; }
#pumpfun-panel .ph-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(min(100%,330px),1fr)); gap:var(--ph-gap); }
#pumpfun-panel.ph-solo .ph-grid { grid-template-columns:minmax(0,1fr); }
#pumpfun-panel .ph-col { min-width:0; padding:10px; border:1px solid #a98b554f; border-radius:12px; background:#192730d9; }
#pumpfun-panel h3 { display:flex; align-items:center; gap:8px; min-width:0; margin:0 0 5px; padding:7px 8px; border-radius:8px; background:#10232e; border:1px solid #ac86517a; color:var(--chrome-caption,#eac78a); font:800 16px/1.15 var(--action-face,system-ui,sans-serif); letter-spacing:.045em; overflow-wrap:anywhere; }
#pumpfun-panel h3 svg { width:24px; height:24px; flex:none; padding:4px; border-radius:50%; background:var(--action-glyph-fill,#f5d391); fill:var(--action-glyph-ink,#211709); stroke:var(--action-glyph-ink,#211709); }
#pumpfun-panel small { display:block; color:#bfcbd1; font:500 12px/1.35 var(--action-face,system-ui,sans-serif); letter-spacing:0; margin:5px 1px 8px; overflow-wrap:anywhere; }
#pumpfun-panel .ph-row { display:grid; grid-template-columns:34px minmax(0,1fr) auto; align-items:center; gap:8px; min-width:0; width:100%; min-height:50px; padding:5px 8px; margin-top:4px; border:1px solid #a98b5542; border-radius:8px; background:#101f29c9; color:var(--chrome-ink,#f6e8ca); box-shadow:none; text-align:left; }
#pumpfun-panel .ph-col>.ph-row:nth-of-type(even) { background:#253640b8; }
#pumpfun-panel button.ph-row:hover { border-color:#e0bf80; background:#293c47; }
#pumpfun-panel .ph-row.ph-flash { background:#244c43; box-shadow:inset 3px 0 #3fd27f; }
#pumpfun-panel .ph-logo { width:34px; height:34px; border-radius:50%; border:1px solid #d6ad6ca8; overflow:hidden; display:grid; place-items:center; color:#fff8e6; font:800 16px/1 var(--action-face,system-ui,sans-serif); }
#pumpfun-panel .ph-logo img { width:100%; height:100%; object-fit:cover; display:block; }
#pumpfun-panel .ph-main { min-width:0; display:grid; gap:2px; }
#pumpfun-panel .ph-sym { min-width:0; color:#ffe9be; font:800 15px/1.15 var(--action-face,system-ui,sans-serif); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
#pumpfun-panel .ph-sub { min-width:0; font:500 12px/1.25 var(--action-face,system-ui,sans-serif); color:#c5ced1; white-space:normal; overflow-wrap:anywhere; }
#pumpfun-panel .ph-right { min-width:0; display:grid; justify-items:end; gap:2px; color:#fcf7e9; font:700 13px/1.2 var(--action-face,system-ui,sans-serif); font-variant-numeric:tabular-nums; text-align:right; white-space:normal; overflow-wrap:anywhere; }
#pumpfun-panel .ph-pill { font:750 11px/1.2 var(--action-face,system-ui,sans-serif); padding:2px 6px; border-radius:999px; background:#45525a;color:#d7dfe0; }
#pumpfun-panel .ph-pill.up { background:#245c44; color:#b3f0ca; }
#pumpfun-panel .ph-pill.down { background:#613339; color:#ffd1ca; }
#pumpfun-panel .ph-bar { height:5px; border-radius:4px; background:#08161c; overflow:hidden; }
#pumpfun-panel .ph-bar i { display:block; height:100%; background:linear-gradient(90deg,#b7924e,#f4cd88 60%,#3fd27f); }
#pumpfun-panel .ph-alt { display:block; font-size:12px; min-height:44px; margin:4px 0 3px; width:100%; background:#142631; border-style:dashed; }
#pumpfun-panel .ph-link { width:100%; text-align:center; }
#pumpfun-panel.ph-solo h3 { font-size:19px; }
#pumpfun-panel.ph-solo .ph-row { min-height:54px; grid-template-columns:36px minmax(0,1fr) auto; }
#pumpfun-panel.ph-solo .ph-logo { width:36px; height:36px; }
#pumpfun-panel.ph-solo .ph-sym { font-size:16px; }
#pumpfun-panel.ph-solo .ph-right { font-size:14px; }
@media (max-width:700px), (max-height:520px) {
  #pumpfun-panel { --ph-gap:7px; --ph-pad:8px; --ph-top:max(6px,var(--safe-t,0px)); --ph-bottom:max(6px,var(--safe-b,0px));
    inset:var(--ph-top) max(6px,var(--safe-r,0px)) auto max(6px,var(--safe-l,0px));
    height:calc(var(--app-h,100vh) - var(--ph-top) - var(--ph-bottom)); border-radius:12px; }
  #pumpfun-panel .ph-head { padding:6px var(--ph-pad); gap:5px; }
  #pumpfun-panel h2 { font-size:15px; gap:5px; }
  #pumpfun-panel h2 img { width:24px; height:24px; }
  #pumpfun-panel .ph-head button { padding:6px 10px; }
  #pumpfun-panel .ph-col { padding:6px; }
  #pumpfun-panel .ph-grid { grid-template-columns:minmax(0,1fr); }
  #pumpfun-panel h3,#pumpfun-panel.ph-solo h3 { font-size:16px; padding:5px 7px; }
  #pumpfun-panel h3 svg { width:22px; height:22px; }
  #pumpfun-panel .ph-row,#pumpfun-panel.ph-solo .ph-row { grid-template-columns:31px minmax(0,1fr) minmax(0,auto); gap:6px; padding:4px 6px; margin-top:4px; min-height:46px; }
  #pumpfun-panel .ph-logo,#pumpfun-panel.ph-solo .ph-logo { width:31px; height:31px; }
  #pumpfun-panel .ph-sym,#pumpfun-panel.ph-solo .ph-sym { font-size:14px; }
  #pumpfun-panel .ph-sub { font-size:11.5px; }
  #pumpfun-panel .ph-right,#pumpfun-panel.ph-solo .ph-right { font-size:12px; }
  #pumpfun-panel .ph-pill { font-size:11px; }
  #pumpfun-panel .ph-actions button { flex:1 1 100%; }
}
`;document.head.append(style);
  for(const type of ['pointerdown','pointerup','pointermove','wheel','touchstart','touchmove','touchend'])panel.addEventListener(type,e=>e.stopPropagation(),{passive:true});
  // Suppress only the opening pointer's ghost click, not an intentional
  // keyboard or controller action. Close remains usable immediately.
  panel.addEventListener('click',e=>{if(e.detail>0&&performance.now()-openedAt<500&&e.target.closest('.ph-row,.ph-actions,.ph-alt,.ph-link')){e.stopPropagation();e.preventDefault();}},true);
  panel.addEventListener('keydown',e=>{if(e.code==='Escape'){e.preventDefault();e.stopPropagation();close();}});
  
 }
 function isOpen(){return !!panel&&!panel.classList.contains('hidden');}
 let returnFocus=null;
 function close(){const wasOpen=isOpen();panel?.classList.add('hidden');panel?.classList.remove('on');solo=null;if(wasOpen){const target=returnFocus;returnFocus=null;if(target?.isConnected&&target!==document.body&&target.getClientRects().length)target.focus?.({preventScroll:true});}}
 // nearest wall board the player stands in front of (phones: the HQ prompt opens that board's 2D read-out)
 function nearestBoard(){if(!lastPos||!hq)return null;const v=new THREE.Vector3();let best=null,bd=7;for(const [m,key] of [...walls.map(w=>[w.mesh,w.board.key]),...(dex?.mesh?[[dex.mesh,'dexpaid']]:[])]){m.getWorldPosition(v);const d=Math.hypot(v.x-lastPos.x,v.z-lastPos.z);if(d<bd){bd=d;best=key;}}return best;}
 let openedAt=-1e9;function open(key){if(!isOpen())returnFocus=document.activeElement;openedAt=performance.now();if(typeof key!=='string')key=compact?nearestBoard():null;solo=key||null;createPanel();panel.classList.remove('hidden');panel.classList.add('on');renderPanel(true);panel.querySelector(solo?'.ph-row':'.ph-x')?.focus({preventScroll:true});}
 function button(text,act,parent){const b=document.createElement('button');b.type='button';b.textContent=text;b.dataset.phAction=text;b.onclick=act;parent.append(b);return b;}
 const SVGNS='http://www.w3.org/2000/svg',ICONS={paid:'M10 3h4v2.2c1.8.4 3 1.6 3.2 3.3h-2.6c-.2-.7-.9-1.2-2.2-1.2-1.4 0-2 .5-2 1.2 0 .8.8 1.1 2.6 1.5 2.6.6 4.4 1.4 4.4 3.8 0 1.8-1.3 3-3.4 3.4V19h-4v-1.9c-2-.4-3.4-1.7-3.5-3.6h2.6c.2.9 1 1.5 2.6 1.5 1.5 0 2.2-.6 2.2-1.3 0-.8-.7-1.1-2.7-1.6-2.4-.5-4.2-1.3-4.2-3.6 0-1.7 1.2-2.9 3-3.3z',bond:'M6 2h12v4l-4.5 6 4.5 6v4H6v-4l4.5-6L6 6zm2 2v1.4L12 11l4-5.6V4z',callout:'M3 9h4l9-5v16l-9-5H3zm5 7 2 5h2.5l-2-5z',migrated:'M12 2a3 3 0 0 1 1 5.8V9h3v2h-3v8.9c2.8-.5 5-2.6 5.6-5.4l-1.6.5L19.5 11l2 4-1.7-.6A9 9 0 0 1 3 15.6l-1.6.6 2-4 2.5 4.5-1.6-.5c.6 2.8 2.8 4.9 5.7 5.3V11H8V9h3V7.8A3 3 0 0 1 12 2zm0 2a1 1 0 1 0 0 2 1 1 0 0 0 0-2z',volume:'M3 20h18v2H3zM4 12h4v7H4zm6-5h4v12h-4zm6-4h4v16h-4z',ours:'M12 2c4.4 0 8 3.1 8 7.5 0 2.4-1.1 4-2.5 5V17h-3v2h-5v-2h-3v-2.5C5.1 13.5 4 11.9 4 9.5 4 5.1 7.6 2 12 2zM8.5 8a2 2 0 1 0 0 4 2 2 0 0 0 0-4zm7 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM12 12l-1.3 2.5h2.6z',trending:'M3 17l6-6 4 4 7-7v5h2V3h-10v2h5l-4 4-4-4-8 8z',ranks:'M7 2h10v3h4v3a5 5 0 0 1-4.6 5A5 5 0 0 1 13 15.9V19h3v3H8v-3h3v-3.1A5 5 0 0 1 7.6 13 5 5 0 0 1 3 8V5h4zm-2 5v1a3 3 0 0 0 2 2.8V7zm14 0h-2v3.8A3 3 0 0 0 19 8z'};
 function svgIcon(kind){const s=document.createElementNS(SVGNS,'svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');const p=document.createElementNS(SVGNS,'path');p.setAttribute('d',ICONS[kind]||ICONS.ours);s.append(p);return s;}
 const el=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
 const LOCAL_LOGO=Object.fromEntries(WATCH_TOKENS.map(t=>[t.ca,'assets/tokens/'+t.sym.toLowerCase()+'.png']));
 function logoEl(mint,url,sym){const b=el('span','ph-logo');const initial=()=>{let h=0;for(const c of String(mint||sym||''))h=(h*31+c.charCodeAt(0))>>>0;b.style.background=`radial-gradient(circle at 35% 35%,hsl(${h%360} 60% 58%),hsl(${h%360} 55% 30%))`;b.textContent=((String(sym||'?').replace(/^\$/,'').match(/[A-Za-z0-9]/)||['?'])[0]).toUpperCase();};
  const src=LOCAL_LOGO[mint]||safeImageURL(url)||pumpImageURL(mint); // [token-images] fall back to the pump.fun image for this mint
  if(!src){initial();return b;}const im=new Image();im.alt='';im.loading='lazy';im.decoding='async';im.referrerPolicy='no-referrer';im.onerror=()=>{im.remove();initial();};im.src=src;b.append(im);return b;}
 const pctTxt=v=>v==null?'—':(v>=0?'+':'')+v.toFixed(1)+'%';
 // one token row: logo · big symbol + detail line (+ optional bonding bar) · value + change pill; taps open pump.fun
 function tokenRow(parent,r,{sym,sub,right,change,bar},act){const b=el('button','ph-row');b.type='button';b.onclick=act;b.dataset.key=r.mint;
  b.append(logoEl(r.mint,r.imageUrl,sym));const m=el('span','ph-main');m.append(el('span','ph-sym',sym),el('span','ph-sub',sub));
  if(bar!=null){const t=el('span','ph-bar'),f=el('i');f.style.width=Math.max(0,Math.min(100,bar)).toFixed(1)+'%';t.append(f);m.append(t);}b.append(m);
  const rt=el('span','ph-right');if(right)rt.append(el('span','',right));if(change!==undefined){const p=el('i','ph-pill'+(change==null?'':change<0?' down':' up'),pctTxt(change));rt.append(p);}b.append(rt);
  b.setAttribute('aria-label',sym+' · '+sub+(right?' · '+right:'')+(change!==undefined?' · '+pctTxt(change)+' 24h':'')+' · open on pump.fun');parent.append(b);return b;}
 function renderPanel(resetScroll=false){if(!panel)return;const activeEl=panel.querySelector(':focus'),focused=activeEl?.dataset.key,focusedFeed=activeEl?.dataset.feed,focusedAction=activeEl?.dataset.phAction,focusedControl=activeEl?.classList.contains('ph-x')?'.ph-x':activeEl?.classList.contains('ph-all')?'.ph-all':null;
  const previousScroll=panel.querySelector('.ph-scroll')?.scrollTop||0;const s=marketFeed.state,now=Date.now();panel.replaceChildren();panel.classList.toggle('ph-solo',!!solo);
  const head=document.createElement('header');head.className='ph-head';panel.append(head);
  const scroll=document.createElement('div');scroll.className='ph-scroll';scroll.tabIndex=0;scroll.setAttribute('aria-label','Token board results');
  const want=k=>!solo||solo===k||(solo==='prices'&&k==='ours');
  if(solo){const all=button('All boards',()=>{solo=null;renderPanel(true);panel.querySelector('.ph-x')?.focus({preventScroll:true});},head);all.className='ph-all';}
  else {const h=document.createElement('h2');const sk=new Image();sk.src='assets/skull_transparent.png';sk.alt='';h.append(sk,document.createTextNode('PUMPFUN PIRATES / TOKEN HALL'));head.append(h);}
  const x=button('Close ×',close,head);x.className='ph-x';panel.append(scroll);
  if(!solo){const note=document.createElement('small');note.textContent='Free snapshots + live PumpPortal launches/migrations; not live trades. Promotions are not endorsements. Tap a token to open it on pump.fun.';scroll.append(note);
  const actions=document.createElement('div');actions.className='ph-actions';scroll.append(actions);button('Get the pump.fun app',()=>openReferral(),actions);button('Join our squad · PFPIRATES',openSquad,actions);}
  const grid=document.createElement('div');grid.className='ph-grid';scroll.append(grid);
  const col=(title,status,ic,key=null)=>{const c=document.createElement('div');c.className='ph-col';const t=document.createElement('h3');t.append(svgIcon(ic),document.createTextNode(title));c.append(t);const st=document.createElement('small');st.textContent=status||'Waiting for a free snapshot';if(key){st.dataset.feed=key;st.dataset.baseStatus=s.status[key]||'Feed offline';st.textContent=st.dataset.baseStatus+(s.updated?.[key]?' · '+ageLabel(s.updated[key],now):'');}c.append(st);grid.append(c);return c;};
  const mins=t=>Math.max(0,Math.floor((now-t)/60000)),agoTxt=t=>{const m=mins(t);return m<60?m+'m':Math.floor(m/60)+'h '+(m%60)+'m';};
  if(want('ours')){const prices=col('OUR TOKENS',s.status.prices,'ours','prices');for(const t of WATCH_TOKENS){const p=s.prices[t.sym],hold=s.details?.[t.sym]?.holders;
   tokenRow(prices,{mint:t.ca,imageUrl:p?.imageUrl},{sym:'$'+t.sym,sub:(p?.cap!=null?'MC '+money(p.cap):'FDV '+money(p?.fdv))+' · VOL '+money(p?.volume)+(hold!=null?' · '+Number(hold).toLocaleString('en-US')+' holders':'')+(p?.stale?' · STALE':''),right:money(p?.price),change:p?.change??null},()=>openPump(t.ca));
   const f=button('Alternative coin page · $'+t.sym,()=>window.open(tokenFallbackURL(t.ca),'_blank','noopener,noreferrer'),prices);f.className='ph-alt';}}
  // hq-data-v2: TOP HOLDERS (Helius full scan; short addresses, pools/curve labelled,
  // the owner's wallets removed server-side). Plain rows, no wallet links; nothing shown without a real source.
  const infoRow=(parent,left,main,mid,right,color)=>{const d=el('div','ph-row');const l=el('span','ph-sym',left);if(color)l.style.color=color;d.append(l);const m=el('span','ph-main');m.append(el('span','ph-sym',main),el('span','ph-sub',mid));d.append(m);const rt=el('span','ph-right');rt.append(el('span','',right));d.append(rt);parent.append(d);return d;};
  if(!solo&&s.holdersTop)for(const t of WATCH_TOKENS){const h=s.holdersTop[t.sym];if(!h)continue;const at=s.updated?.['holders'+t.sym];const c=col('TOP HOLDERS · $'+t.sym,(h.status||'Helius holder scan')+(at?' · '+ageLabel(at,now):''),'ours');
   if(h.top10Pct!=null)c.append(el('small','','Top 10 wallets hold '+h.top10Pct.toFixed(1)+'%'+(h.holders!=null?' · '+Number(h.holders).toLocaleString('en-US')+' holders':'')));
   if(!h.rows.length){c.append(el('small','','—'));continue;}h.rows.forEach((r,i)=>infoRow(c,'#'+(i+1),r.label||r.wallet,r.label?'program account · not a wallet':'wallet',r.pct.toFixed(2)+'%'));}
  const spec={dexpaid:r=>({sub:'Paid DexScreener profile '+agoTxt(r.paidAt)+' ago',right:r.mcUsd!=null?'MC '+money(r.mcUsd):'MC —'}),
   bonding:r=>({sub:'≈'+r.progress.toFixed(1)+'% bonded'+(r.cap!=null?' · MC '+money(r.cap):''),right:'≈'+r.progress.toFixed(1)+'%',bar:r.progress}),
   callouts:r=>({sub:'+'+(r.boost||r.amount)+' boost · '+agoTxt(r.seenAt)+' ago',right:r.cap!=null?'MC '+money(r.cap):'MC —',change:r.change??null}),
   newtokens:r=>({sub:agoTxt(r.observedAt)+' since observed launch',right:r.capSol!=null?'MC '+r.capSol.toFixed(1)+' SOL':'MC —'}),
   migrated:r=>({sub:agoTxt(r.createdAt)+(r.source==='pumpportal'?' since migration observed':' since pool opened'),right:r.cap!=null?'MC '+money(r.cap):'MC —',change:r.change??null}),
   volume:r=>({sub:money(r.volume)+' volume / 24h',right:r.cap!=null?'MC '+money(r.cap):'MC —',change:r.change??null}),
   trending:r=>({sub:money(r.volume)+' volume / 24h',right:r.cap!=null?'MC '+money(r.cap):'',change:r.change??null})};
  for(const [key,title,ic] of [['newtokens','NEW TOKENS','trending'],['dexpaid','DEX JUST PAID','paid'],['bonding','ABOUT TO BOND','bond'],['callouts','DEX BOOSTED','callout'],['migrated','JUST MIGRATED','migrated'],['volume','VOLUME LEADERS','volume'],['trending','TRENDING TOKENS','trending']]){if(!want(key))continue;const c=col(title,s.status[key],ic,key);const rows=(s[key]||[]).slice(0,BOARD_ROWS);if(!rows.length){const n=document.createElement('small');n.textContent=/offline/i.test(s.status[key]||'')?'Feed offline. Retrying while you are nearby.':'—';c.append(n);}
   for(const r of rows){const b=tokenRow(c,r,{sym:tickerLabel(r),...spec[key](r)},()=>openPump(r.mint));b.dataset.feed=key;if(s.flashes?.[key]?.[r.mint]>now)b.classList.add('ph-flash');}}
  if(!solo)for(const daily of [false,true]){const c=col(daily?'DAILY LEADERBOARDS':'PUMPFUN SQUAD LEADERBOARD','LIVE RANKINGS ON PUMP.FUN · no ranking feed connected','ranks');const tabs=document.createElement('small');tabs.textContent='Traders  /  Perps  /  Squads  /  Rewards';c.append(tabs);button('View live '+(daily?'daily leaderboard':'squad standings'),()=>openLeaderboard(daily),c).className='ph-link';}
  uiRev=s.revision;lastAge=Math.floor(now/1000);scroll.scrollTop=resetScroll?0:previousScroll;
  if(!resetScroll){const b=focused?[...panel.querySelectorAll('button')].find(b=>b.dataset.key===focused&&b.dataset.feed===focusedFeed):focusedControl?panel.querySelector(focusedControl):focusedAction?[...panel.querySelectorAll('button')].find(b=>b.dataset.phAction===focusedAction):activeEl?.classList.contains('ph-scroll')?scroll:null;b?.focus({preventScroll:true});}}
 function update(on,position,t){active=!!on&&!document.hidden;lastPos=position||null;const [lx,lz]=position?localPoint(position):[1e6,1e6];nearHQ=active&&hqDistance(lx,lz)<32;approachHQ=active&&hqDistance(lx,lz)<70;petDist=Math.hypot(lx-PET_SHOP.lx,lz-PET_SHOP.lz);nearPet=active&&petDist<PET_STREAM.actors;
  if(!active){close();switchHQ(false);if(hq)hq.group.visible=false;if(petDress)petDress.visible=false;petActors.visible=false;petKeeper.visible=false;return;}
  if(nearHQ)preloadedHQ=false;
  const dist=hqDistance(lx,lz);if(hq&&dist>(preloadedHQ?180:70)){try{hq.dispose();}catch(e){}hq=null;rev=-1;dex=null;walls=[];}if(dist<40&&!hq)loadRender().then(dress).catch(()=>{});switchHQ(dist<40);if(hq){hq.group.visible=dist<40;
   const now=Date.now();if(nearHQ&&now-boardCheckAt>=250){boardCheckAt=now;camera.updateMatrixWorld();boardVP.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);boardFrustum.setFromProjectionMatrix(boardVP);const logos=mod?.logoRev?.()||0,revision=boardDataKey(marketFeed.state,'main',logos);
    if(boardVisible(hq.board)&&boardRefreshDue(rev,revision,hqBoardAt,now)){try{mod.drawHQBoard(hq.cv,marketFeed.state,now);hq.tex.needsUpdate=true;rev=revision;hqBoardAt=now;}catch(e){console.warn('[pumpfun] board draw',e.message);}}
    if(dex&&boardVisible(dex.mesh)&&boardRefreshDue(dexRev,boardDataKey(marketFeed.state,'dexpaid',logos),dexAt,now)){try{mod.drawDexPanel(dex.cv,marketFeed.state,now,compact);dex.tex.needsUpdate=true;dexRev=boardDataKey(marketFeed.state,'dexpaid',logos);dexAt=now;}catch(e){console.warn('[pumpfun] dex panel draw',e.message);dex=null;}}
    for(const w of walls){if(w.failed||!boardVisible(w.mesh))continue;const wallKey=boardDataKey(marketFeed.state,w.board.key,logos);if(!boardRefreshDue(w.rev,wallKey,w.at||0,now,w.board.tickMs))continue;try{mod.drawWallPanel(w.cv,w.board,marketFeed.state,now,compact);w.tex.needsUpdate=true;w.rev=wallKey;w.at=now;}catch(e){console.warn('[pumpfun] wall board draw',w.board.slot,e.message);w.failed=true;}}
   }}
  if(!GUILD_PET&&petDist<PET_STREAM.prepare)preparePetDress();
  if(petDress)petDress.visible=petDist<PET_STREAM.draw;
  const showKeeper=petDist<(low?PET_STREAM.keeperLow:PET_STREAM.keeperHigh);
  petKeeper.visible=showKeeper;
  if(showKeeper&&!keeperStarted){
    keeperStarted=true;
    loadPetKeeper().catch(e=>console.warn('[pet store] keeper unavailable',e.message));
  }
  if(nearPet)preparePetActors();
  petActors.visible=nearPet;
  if(nearPet){const now=performance.now();if(petDress&&now-petViewAt>=250){petViewAt=now;camera.updateMatrixWorld();boardVP.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);boardFrustum.setFromProjectionMatrix(boardVP);petInView=boardFrustum.intersectsSphere(petViewSphere);}if(petInView&&now-lastPet>(low?50:33)){lastPet=now;birds.forEach((b,i)=>{const a=t*.48+i*2.094;const bx=PET_SHOP.birds.lx+Math.cos(a)*(GUILD_PET?1.45:1.1),bz=(GUILD_PET?PET_SHOP.lz-.5:PET_SHOP.birds.lz)+Math.sin(a)*1.8;b.position.set(bx,petFloor(bz)+(GUILD_PET?3.15:2.35)+Math.sin(a*1.7+i)*.24,bz);b.rotation.set(.05,-a-Math.PI/2,-.16);b.userData.shopAnimate(b,t+i);b.visible=true;});}}
  else for(const b of birds)b.visible=false;
  if(isOpen()){const now=Date.now(),s=marketFeed.state;if(uiRev!==s.revision)renderPanel();else if(lastAge!==Math.floor(now/1000)){lastAge=Math.floor(now/1000);for(const e of panel.querySelectorAll('small[data-feed]')){const k=e.dataset.feed;e.textContent=e.dataset.baseStatus+(s.updated?.[k]?' · '+ageLabel(s.updated[k],now):'');}for(const b of panel.querySelectorAll('.ph-flash'))if(!(s.flashes?.[b.dataset.feed]?.[b.dataset.key]>now))b.classList.remove('ph-flash');}}

 }
 canvas?.addEventListener('pointerdown',e=>{down={x:e.clientX,y:e.clientY};});
 canvas?.addEventListener('pointerup',e=>{if(!active||!nearHQ||!hq||!down||Math.hypot(e.clientX-down.x,e.clientY-down.y)>8||isOpen())return;const r=canvas.getBoundingClientRect();ndc.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(ndc,camera);const dm=dex?.mesh?[dex.mesh]:[],wm=walls.map(w=>w.mesh);const refs=[hq.referral,hq.referral2].filter(Boolean);const hit=ray.intersectObjects([hq.board,...refs,...hq.squadBoards,...dm,...wm],false)[0];if(!hit)return; const solid=ray.intersectObjects((world.footGroup||world.root).children,true).find(h=>rendered(h.object)&&h.object!==hq.board&&!refs.includes(h.object)&&!hq.squadBoards.includes(h.object)&&!dm.includes(h.object)&&!wm.includes(h.object));if(solid&&solid.distance<hit.distance-.05)return;
  if(compact){const wb2=walls.find(w=>w.mesh===hit.object);if(wb2){open(wb2.board.key);return;}if(dm.includes(hit.object)){open('dexpaid');return;}if(hit.object===hq.board&&hit.uv){const col=Math.min(2,Math.floor(hit.uv.x*3));open(1-hit.uv.y<.31?'prices':['bonding','trending','callouts'][col]);return;}}
  const wb=walls.find(w=>w.mesh===hit.object);if(wb){const m=hit.uv?(wb.board.ours?mod.wallPanelMint(wb.board,marketFeed.state,hit.uv,wb.at):displayedBoardMint(wb.cv,wb.board.key,wallRow(hit.uv,compact))):null;if(m)openPump(m);else open();return;}
  if(dm.includes(hit.object)){const i=hit.uv?mod.dexPanelRow(hit.uv,compact):-1,m=displayedBoardMint(dex.cv,'dexpaid',i);if(m)openPump(m);else open();return;}
  if(hit.object===hq.referral||hit.object.userData.referral)openReferral();else if(hit.object.userData.pumpAction){const a=hit.object.userData.pumpAction;if(a==='squad')openSquad();else openLeaderboard(a==='daily_ranks');}else if(hit.uv){const x=hit.uv.x,y=1-hit.uv.y;const col=Math.min(2,Math.floor(x*3));if(y<.31)openPump(WATCH_TOKENS[Math.min(WATCH_TOKENS.length-1,Math.floor(x*WATCH_TOKENS.length))].ca);else{const key=['bonding','trending','callouts'][col],row=mainBoardRow(hit.uv),mint=displayedBoardMint(hq.cv,key,row);if(mint)openPump(mint);else open();}}
 });
 async function prepare(renderer,scene){await loadRender();dress();if(!hq)return null;preloadedHQ=true;hq.group.visible=false;
  const now=Date.now(),logos=mod.logoRev?.()||0;try{mod.drawHQBoard(hq.cv,marketFeed.state,now);hq.tex.needsUpdate=true;rev=boardDataKey(marketFeed.state,'main',logos);hqBoardAt=now;}catch(e){}
  if(dex)try{mod.drawDexPanel(dex.cv,marketFeed.state,now,compact);dex.tex.needsUpdate=true;dexRev=boardDataKey(marketFeed.state,'dexpaid',logos);dexAt=now;}catch(e){}
  for(const w of walls)try{mod.drawWallPanel(w.cv,w.board,marketFeed.state,now,compact);w.tex.needsUpdate=true;w.rev=boardDataKey(marketFeed.state,w.board.key,logos);w.at=now;}catch(e){}
  return warmBuildingGPU({renderer,scene,camera,roots:[hq.group],collectTextures:true});
 }
 function showAt(position){if(!position)return Promise.resolve(false);update(true,position,0);if(hq&&hq.group.visible)return Promise.resolve(true);return loadRender().then(()=>{dress();update(true,position,0);return !!(hq&&hq.group.visible);});}
 return {prepare,update,showAt,open,close,get openNow(){return isOpen();},get near(){return nearHQ;},get approach(){return approachHQ;},root};
}
