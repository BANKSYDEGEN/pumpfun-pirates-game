import { GUILD_PET } from '../island/guildSwitch.js';
import { gfxFlags } from '../phoneMode.js';
import { warmBuildingGPU } from './gpuWarmup.js';
import { boardRefreshDue, boardDataKey } from '../pumpfun/boardRefresh.js';
import { ageLabel } from '../pumpfun/liveui.js';
import { BOARD_ROWS, BOOST_STEP_MS, mainBoardRow, boardRows, compactBoards } from '../pumpfun/boardgrid.js';
// Proximity-built PUMPFUN hall + hill L4 pet store. No server writes, wallets, paid services or external images.
import * as THREE from 'three';
import { HQ, PET_LOT, PET_SHOP, petFloor, hqDistance } from '../pumpfun/site.js';
import { t2w, t2wYaw, w2t } from '../island/coast.js';
import { marketFeed, WATCH_TOKENS } from '../pumpfun/market.js';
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
 // A distant, texture-free shell only; expensive detail, canvases, pets and keeper load near their respective rooms.
 const proxy=new THREE.Group(); // Shell is merged into the plaza stone kit, not a mismatched distant box.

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
 function dress(){if(hq||!mod)return;try{hq=mod.buildHQ(low,{deferPanels:true});hqBoardAt=dexAt=0;root.add(hq.group);proxy.visible=false;try{dex=mod.attachDexPanel?.(hq,low,compact)||null;dexRev=-1;}catch(e){console.warn('[pumpfun] dex panel skipped',e.message);dex=null;}try{walls=mod.attachWallPanels?.(hq,low,compact)||[];wallRev=-1;}catch(e){console.warn('[pumpfun] wall boards skipped',e.message);walls=[];}hq.finalizePanels?.();}catch(e){console.warn('[pumpfun] hall detail unavailable',e.message);hq=null;mod=null;loading=Promise.resolve();}}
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
  const style=document.createElement('style');style.textContent=`#pumpfun-panel{position:fixed;inset:5vh max(3vw,calc(50vw - 640px));z-index:75;box-sizing:border-box;color:#f3ead6;font:17px system-ui,sans-serif;padding:22px;overflow:auto;overscroll-behavior:contain;border-radius:16px;border:3px solid #c9973f;background:radial-gradient(120% 80% at 50% 0,rgba(0,0,0,0) 40%,rgba(0,0,0,.45)),repeating-linear-gradient(0deg,rgba(0,0,0,.18) 0 2px,rgba(0,0,0,0) 2px 92px),linear-gradient(#3e2617,#24150c);box-shadow:0 0 0 6px #1a0e07,0 18px 60px rgba(0,0,0,.6),inset 0 0 0 1px rgba(255,205,119,.35)}#pumpfun-panel.hidden{display:none}#pumpfun-panel h2{color:#ffcd77;font:44px/1 'Just Another Hand',cursive;letter-spacing:1px;margin:2px 0 6px;text-shadow:2px 2px 0 rgba(0,0,0,.6);display:flex;align-items:center;gap:10px;padding-right:120px}#pumpfun-panel h2 img{width:40px;height:40px;flex:none}#pumpfun-panel button{cursor:pointer;font:inherit;color:#f3ead6;min-height:44px;border-radius:10px;border:1px solid rgba(255,205,119,.28);background:rgba(255,226,170,.07);padding:8px 12px;text-align:left;-webkit-tap-highlight-color:transparent}#pumpfun-panel button:hover{background:rgba(255,205,119,.14);border-color:rgba(255,205,119,.6)}#pumpfun-panel button:focus-visible{outline:3px solid #ffcd77;outline-offset:2px}#pumpfun-panel .ph-x{position:sticky;top:0;float:right;z-index:2;min-width:96px;background:#7a1d14;border-color:#c9973f;color:#ffcd77;font:24px 'Just Another Hand',cursive;text-align:center}#pumpfun-panel .ph-actions{display:flex;flex-wrap:wrap;gap:10px;margin:12px 0 16px}#pumpfun-panel .ph-actions button{background:linear-gradient(#b3241b,#7a1610);border-color:#c9973f;color:#ffe9b8;font:24px 'Just Another Hand',cursive;letter-spacing:.5px;padding:8px 18px}#pumpfun-panel .ph-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:14px}#pumpfun-panel .ph-col{min-width:0;padding:12px;border-radius:12px;background:rgba(14,9,6,.55);border:1px solid rgba(255,205,119,.3)}#pumpfun-panel h3{display:flex;align-items:center;gap:8px;margin:0 0 4px;padding:6px 10px;border-radius:8px;background:linear-gradient(#8e1912,#5e0f0b);border:1px solid #c9973f;color:#ffcd77;font:28px/1.1 'Just Another Hand',cursive;letter-spacing:.5px}#pumpfun-panel h3 svg{width:22px;height:22px;flex:none;padding:3px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#fff0c4,#ffcd77 55%,#9a6a24);fill:#2a160b;stroke:#2a160b}#pumpfun-panel small{display:block;color:#c9b48c;font-size:13px;line-height:1.45;margin:6px 2px}#pumpfun-panel .ph-rows{display:grid;gap:6px}#pumpfun-panel .ph-row.ph-flash{background:rgba(63,210,127,.22);box-shadow:inset 3px 0 #3fd27f}#pumpfun-panel .ph-row{display:grid;grid-template-columns:36px minmax(0,1fr) auto;align-items:center;gap:10px;width:100%;min-height:54px}#pumpfun-panel .ph-col>.ph-row:nth-of-type(even){background:rgba(0,0,0,.28)}#pumpfun-panel .ph-logo{width:36px;height:36px;border-radius:50%;border:2px solid #ffcd77;overflow:hidden;display:grid;place-items:center;font:22px 'Just Another Hand',cursive;color:#fff8e6;box-sizing:border-box}#pumpfun-panel .ph-logo img{width:100%;height:100%;object-fit:cover;display:block}#pumpfun-panel .ph-main{min-width:0;display:grid;gap:2px}#pumpfun-panel .ph-sym{font:26px/1 'Just Another Hand',cursive;color:#ffe9b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#pumpfun-panel .ph-sub{font-size:12.5px;color:#c9b48c;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#pumpfun-panel .ph-right{display:grid;justify-items:end;gap:3px;font-size:15px;font-variant-numeric:tabular-nums;white-space:nowrap}#pumpfun-panel .ph-pill{font-style:normal;font-size:12.5px;font-weight:700;padding:2px 8px;border-radius:999px;background:rgba(201,180,140,.25);color:#c9b48c}#pumpfun-panel .ph-pill.up{background:#3fd27f;color:#0b2a16}#pumpfun-panel .ph-pill.down{background:#ff5a4f;color:#fff}#pumpfun-panel .ph-bar{height:7px;border-radius:4px;background:rgba(0,0,0,.55);border:1px solid rgba(255,205,119,.45);overflow:hidden}#pumpfun-panel .ph-bar i{display:block;height:100%;background:linear-gradient(90deg,#9a6a24,#ffcd77 60%,#3fd27f)}#pumpfun-panel .ph-alt{font-size:13px;color:#c9b48c;min-height:44px;margin:-2px 0 4px 46px;width:calc(100% - 46px);background:transparent;border-style:dashed}#pumpfun-panel .ph-link{width:100%;text-align:center;font:22px 'Just Another Hand',cursive;color:#ffcd77}#pumpfun-panel .ph-all{position:sticky;top:0;float:left;z-index:2;min-width:110px;background:linear-gradient(#b3241b,#7a1610);border-color:#c9973f;color:#ffe9b8;font:24px 'Just Another Hand',cursive;text-align:center}#pumpfun-panel.ph-solo .ph-grid{grid-template-columns:1fr;clear:both;padding-top:10px}#pumpfun-panel.ph-solo h3{font-size:36px;padding:8px 12px}#pumpfun-panel.ph-solo h3 svg{width:30px;height:30px}#pumpfun-panel.ph-solo .ph-row{min-height:60px;grid-template-columns:44px minmax(0,1fr) auto}#pumpfun-panel.ph-solo .ph-logo{width:44px;height:44px}#pumpfun-panel.ph-solo .ph-sym{font:700 22px/1.1 system-ui,sans-serif}#pumpfun-panel.ph-solo .ph-sub{font-size:14px;color:#e2d2ae}#pumpfun-panel.ph-solo .ph-right{font-size:18px;font-weight:700;color:#fff8e6}#pumpfun-panel.ph-solo .ph-pill{font-size:14px}#pumpfun-panel.ph-solo small{font-size:14px}@media(max-width:700px){#pumpfun-panel{inset:max(8px,env(safe-area-inset-top)) 8px 8px;padding:12px;border-radius:12px}#pumpfun-panel h2{font-size:30px;padding-right:104px;margin-top:4px}#pumpfun-panel h2 img{width:28px;height:28px}#pumpfun-panel .ph-sub{white-space:normal;line-height:1.3}#pumpfun-panel .ph-sym{font:700 20px/1.1 system-ui,sans-serif}#pumpfun-panel .ph-sub{font-size:13.5px;color:#e2d2ae}#pumpfun-panel .ph-right{font-size:16px;font-weight:700}#pumpfun-panel small{font-size:13.5px}#pumpfun-panel .ph-pill{font-size:13px}#pumpfun-panel .ph-grid{grid-template-columns:1fr}#pumpfun-panel .ph-actions button{flex:1 1 100%}}`;document.head.append(style);
  panel.addEventListener('pointerdown',e=>e.stopPropagation());panel.addEventListener('click',e=>{if(performance.now()-openedAt<500){e.stopPropagation();e.preventDefault();}},true); // the tap that opened the board must not also hit a row (ghost click)addEventListener('keydown',e=>{if(e.code==='Escape'&&isOpen()){e.stopPropagation();close();}},true);
 }
 function isOpen(){return !!panel&&!panel.classList.contains('hidden');}
 function close(){panel?.classList.add('hidden');panel?.classList.remove('on');solo=null;}
 // nearest wall board the player stands in front of (phones: the HQ prompt opens that board's 2D read-out)
 function nearestBoard(){if(!lastPos||!hq)return null;const v=new THREE.Vector3();let best=null,bd=7;for(const [m,key] of [...walls.map(w=>[w.mesh,w.board.key]),...(dex?.mesh?[[dex.mesh,'dexpaid']]:[])]){m.getWorldPosition(v);const d=Math.hypot(v.x-lastPos.x,v.z-lastPos.z);if(d<bd){bd=d;best=key;}}return best;}
 let openedAt=-1e9;function open(key){openedAt=performance.now();if(typeof key!=='string')key=compact?nearestBoard():null;solo=key||null;createPanel();panel.classList.remove('hidden');panel.classList.add('on');panel.scrollTop=0;renderPanel();panel.querySelector(solo?'.ph-row':'button')?.focus({preventScroll:true});}
 function button(text,act,parent){const b=document.createElement('button');b.type='button';b.textContent=text;b.onclick=act;parent.append(b);return b;}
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
 function renderPanel(){if(!panel)return;const focused=panel.querySelector(':focus')?.dataset.key;const s=marketFeed.state,now=Date.now();panel.replaceChildren();panel.classList.toggle('ph-solo',!!solo);const x=button('Close ×',close,panel);x.className='ph-x';
  if(solo){const all=button('All boards',()=>{solo=null;panel.scrollTop=0;renderPanel();},panel);all.className='ph-all';}
  const want=k=>!solo||solo===k||(solo==='prices'&&k==='ours');
  if(!solo){const h=document.createElement('h2');const sk=new Image();sk.src='assets/skull_transparent.png';sk.alt='';h.append(sk,document.createTextNode('PUMPFUN PIRATES / TOKEN HALL'));panel.append(h);
  const note=document.createElement('small');note.textContent='Free snapshots + live PumpPortal launches/migrations; not live trades. Promotions are not endorsements. Tap a token to open it on pump.fun.';panel.append(note);
  const actions=document.createElement('div');actions.className='ph-actions';panel.append(actions);button('Get the pump.fun app',()=>openReferral(),actions);button('Join our squad · PFPIRATES',openSquad,actions);}
  const grid=document.createElement('div');grid.className='ph-grid';panel.append(grid);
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
   for(const r of rows){const b=tokenRow(c,r,{sym:r.symbol||r.mint.slice(0,6),...spec[key](r)},()=>openPump(r.mint));b.dataset.feed=key;if(s.flashes?.[key]?.[r.mint]>now)b.classList.add('ph-flash');}}
  if(!solo)for(const daily of [false,true]){const c=col(daily?'DAILY LEADERBOARDS':'PUMPFUN SQUAD LEADERBOARD','LIVE RANKINGS ON PUMP.FUN · no ranking feed connected','ranks');const tabs=document.createElement('small');tabs.textContent='Traders  /  Perps  /  Squads  /  Rewards';c.append(tabs);button('View live '+(daily?'daily leaderboard':'squad standings'),()=>openLeaderboard(daily),c).className='ph-link';}
  uiRev=s.revision;lastAge=Math.floor(now/1000);if(focused){const b=[...panel.querySelectorAll('button')].find(b=>b.dataset.key===focused);b?.focus();}}
 function update(on,position,t){active=!!on&&!document.hidden;lastPos=position||null;const [lx,lz]=position?localPoint(position):[1e6,1e6];nearHQ=active&&hqDistance(lx,lz)<32;approachHQ=active&&hqDistance(lx,lz)<70;petDist=Math.hypot(lx-PET_SHOP.lx,lz-PET_SHOP.lz);nearPet=active&&petDist<PET_STREAM.actors;
  if(!active){close();if(hq)hq.group.visible=false;if(petDress)petDress.visible=false;petActors.visible=false;petKeeper.visible=false;return;}
  if(nearHQ)preloadedHQ=false;
  const dist=hqDistance(lx,lz);if(hq&&dist>(preloadedHQ?180:70)){try{hq.dispose();}catch(e){}hq=null;rev=-1;dex=null;walls=[];}proxy.visible=dist>=40||!hq;if(dist<40&&!hq)loadRender().then(dress).catch(()=>{});if(hq){hq.group.visible=dist<40;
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
  const wb=walls.find(w=>w.mesh===hit.object);if(wb){const m=hit.uv?mod.wallPanelMint(wb.board,marketFeed.state,hit.uv,wb.at):null;if(m)openPump(m);else open();return;}
  if(dm.includes(hit.object)){const i=hit.uv?mod.dexPanelRow(hit.uv):-1,entry=(marketFeed.state.dexpaid||[])[i];if(entry)openPump(entry.mint);else open();return;}
  if(hit.object===hq.referral||hit.object.userData.referral)openReferral();else if(hit.object.userData.pumpAction){const a=hit.object.userData.pumpAction;if(a==='squad')openSquad();else openLeaderboard(a==='daily_ranks');}else if(hit.uv){const x=hit.uv.x,y=1-hit.uv.y;const col=Math.min(2,Math.floor(x*3));if(y<.31)openPump(WATCH_TOKENS[Math.min(WATCH_TOKENS.length-1,Math.floor(x*WATCH_TOKENS.length))].ca);else{const key=['bonding','trending','callouts'][col],row=mainBoardRow(hit.uv),entry=boardRows(marketFeed.state,key,hqBoardAt)[row];if(entry&&row>=0&&row<BOARD_ROWS)openPump(entry.mint);else open();}}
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
