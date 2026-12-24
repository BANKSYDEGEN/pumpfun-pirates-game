import { marketFeed } from '../pumpfun/market.js';
import { TOKEN_BOARD_SPOTS } from '../pumpfun/site.js';
import { tokenURL, tokenFallbackURL, openPump, openReferral, REFERRAL_CODE } from '../pumpfun/links.js';
// One physical King of the Hill stands at the original Arena position.
// One shared canvas presents three existing read-only standings feeds.
// The token kiosks and market paths remain independent.
import * as THREE from 'three';
import * as CO from '../island/coast.js';
import { PLAZA_BOARD } from '../island/foot.js';
import { ISLAND_TOKENS } from '../config.js';
import { leaderboard } from '../leaderboard.js';
import { readPlayerProgress, fetchKillsTop } from '../pvpSave.js';
import { captainBoard, stormCaptainName, KING_OF_THE_HILL_TITLE, CAPTAIN_BOARD_SORT, CAPTAIN_BOARD_EMPTY, CAPTAIN_BOARD_OFFLINE } from '../captainBoard.js';
import { PHYSICAL_BOARDS as BOARDS, BOARD_W as CW, BOARD_H as CH, drawPlazaBoard } from '../plazaBoardArt.js';
import { copyText } from '../tokenChip.js';
import { isBase58 } from '../safe.js'; // [security] third-party (DexScreener) values are validated before they reach a link

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = (n) => (+n || 0).toLocaleString('en-US');

// The Arena combat tab uses the existing all-time confirmed PvP feed.
 // It includes Harbor and Arena; never present these counts as arena-only.
export function combatRows(rows,n){
  if(!Array.isArray(rows))return null;
  const count=v=>{const x=typeof v==='string'&&/^\d+$/.test(v)?Number(v):v;return Number.isSafeInteger(x)&&x>=0?x:null;};
  return rows.slice(0,n).map((r,i)=>{
    const k=count(r?.kills),d=count(r?.deaths);
    return {rank:i+1,name:typeof r?.name==='string'?r.name.trim().slice(0,20)||'PIRATE':'PIRATE',
      kills:k===null?'—':fmt(k),deaths:d===null?'—':fmt(d),kd:k===null||d===null?'—':(k/Math.max(1,d)).toFixed(2)};
  });
}
async function rowsFor(id,n){
  if(id==='waves')return (await leaderboard.getTop(n,'all')).map((r,i)=>({name:stormCaptainName(r,i+1),sub:'',v:fmt(r.score)}));
  if(id==='arena')return combatRows(await fetchKillsTop('all'),n);
  return captainBoard(await readPlayerProgress({board:true}),n);
}
// Conservative camera demand for the physical standings only. Unknown
// cameras, VR/scope passes and explicit panels keep the original cadence.
const boardFrustum=new THREE.Frustum(),boardVP=new THREE.Matrix4(),boardSphere=new THREE.Sphere(),boardEye=new THREE.Vector3();
export function plazaBoardDemand(mesh,camera,{scope=false,panelOpen=false,hidden=false}={}){
  if(hidden)return false;
  if(scope||panelOpen||!mesh?.geometry||!camera?.isCamera)return true;
  try{
    mesh.updateWorldMatrix(true,false);camera.updateWorldMatrix(true,false);
    if(!mesh.geometry.boundingSphere)mesh.geometry.computeBoundingSphere();
    boardSphere.copy(mesh.geometry.boundingSphere).applyMatrix4(mesh.matrixWorld);
    boardEye.setFromMatrixPosition(camera.matrixWorld);
    if(![boardSphere.center.x,boardSphere.center.y,boardSphere.center.z,boardSphere.radius,boardEye.x,boardEye.y,boardEye.z].every(Number.isFinite))return true;
    // Warm the board within 80 world metres even when the camera faces away.
    if(boardEye.distanceTo(boardSphere.center)<=80+boardSphere.radius)return true;
    // No backface or distance cutoff: distant lookouts still qualify.
    boardSphere.radius+=12;
    boardVP.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    if(!boardVP.elements.every(Number.isFinite))return true;
    boardFrustum.setFromProjectionMatrix(boardVP);
    return boardFrustum.intersectsSphere(boardSphere);
  }catch{return true;}
}
export function createPlaza({world,ctx={},boardRead=rowsFor}){
  const cv=document.createElement('canvas');cv.width=CW;cv.height=CH;
  const g=cv.getContext('2d'),tex=new THREE.CanvasTexture(cv);
  tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;
  const B=PLAZA_BOARD,q=CO.PLAZA_POIS.find(p=>p.id==='arena');
  let mesh=null;
  if(q){
    const [x,z]=CO.t2w(q.lx,q.lz),yaw=CO.t2wYaw(q.yaw),geo=new THREE.PlaneGeometry(B.w,B.h);
    mesh=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:tex,toneMapped:false}));
    mesh.name='plaza_leaderboards';mesh.position.set(x+Math.sin(yaw)*B.face,CO.QUAY.y+B.y,z+Math.cos(yaw)*B.face);
    mesh.rotation.y=yaw;mesh.matrixAutoUpdate=false;mesh.updateMatrix();(world.footGroup||world.root).add(mesh);
  }
  const previews=new Map();
  let lastBoards=-Infinity,lastBoardUpdate=-Infinity,busyB=false,boardDeferred=false;
  function draw(){drawPlazaBoard(g,previews);tex.needsUpdate=true;}
  async function refreshBoards(){
    if(busyB)return;
    busyB=true;lastBoards=performance.now();
    try{
      await Promise.all(BOARDS.map(async b=>{
        try{const rows=await boardRead(b.id,10);previews.set(b.id,{rows,err:rows===null});}
        catch{previews.set(b.id,{rows:[],err:true});}
      }));
      draw();
    }finally{busyB=false;}
  }
  draw();
  // [v240] the hidden $HQ / $RETARDIO hall posters (coast.js hallTokenHidden, &hallboards=1 = back) are not fetched
  // ---- token prices on the billboards' live strip (shared atlas), DexScreener tokens API, every 2 min ----
  const TOK = ISLAND_TOKENS.filter(t => !CO.hallTokenHidden(t.sym)).map(t => ({ ...t, chart: t.dex, pair: null }));
  const fmtP = (v) => { const n = +v; if (!n) return '—'; return n >= 1 ? '$' + n.toFixed(2) : n >= 0.01 ? '$' + n.toFixed(4) : '$' + n.toPrecision(3); };
  // [v112] BANKSY: "on token boards show mc not price": DexScreener marketCap (fdv when missing), short: MC $123.4K / MC $1.2M
  const fmtMC = (p) => { const n = +(p?.marketCap || p?.fdv || 0); if (!(n > 0)) return 'MC —'; const [d, u] = n >= 1e9 ? [1e9, 'B'] : n >= 1e6 ? [1e6, 'M'] : n >= 1e3 ? [1e3, 'K'] : [1, '']; const v = n / d; return 'MC $' + (u ? (v >= 100 ? v.toFixed(0) : v.toFixed(1)) : v.toFixed(0)) + u; };
  let tokRevision = -1;
  function syncTokens() {
    if (tokRevision === marketFeed.state.revision) return;
    tokRevision = marketFeed.state.revision;
    for (const t of TOK) { const snap = marketFeed.state.prices[t.sym]; if (!snap) continue;
      t.pair = snap.pair; t.stale = snap.stale; const ch = snap.change;
      world.atlas?.drawTokenBoard(t.sym, [fmtMC(t.pair), `${ch == null ? '—' : (ch >= 0 ? '▲' : '▼') + ' ' + Math.abs(ch).toFixed(1) + '%'} 24h${snap.stale ? ' · STALE' : ''}`, ch >= 0 ? '#7cff6b' : '#ff6b6b']);
    }
    if (panel.dataset.sym) showToken(panel.dataset.sym);
  }
  // ---- the panel (full leaderboard / token CA) ----
  const panel = document.createElement('div'); panel.id = 'plaza-panel'; panel.className = 'plaza-panel hidden'; panel.setAttribute('role', 'dialog'); document.body.appendChild(panel);
  const close = () => { panel.classList.add('hidden'); panel.dataset.sym = ''; panel.dataset.board = ''; delete panel.dataset.leaderboards; };
  addEventListener('keydown', (e) => { if (e.code === 'Escape' && !panel.classList.contains('hidden')) { e.stopPropagation(); close(); } }, true);
  panel.addEventListener('pointerdown', (e) => e.stopPropagation());
  const head = (title, col) => `<div class="pz-head" style="--pz:${col}"><b>${title}</b><button type="button" class="pz-x" aria-label="Close">✕</button></div>`;
  let boardTicket = 0, openingTicket = 0;
  const subtitle=id=>id==='waves'?'Best Storm Hunt score per pirate · all time':
    id==='arena'?'Ranked by confirmed PvP kills · Arena + Harbor · all time':CAPTAIN_BOARD_SORT+' · confirmed PvP kills shown';
  async function openBoard(){
    const ticket=++boardTicket, started=performance.now();openingTicket=ticket;
    panel.dataset.leaderboards='1';panel.dataset.sym='';panel.dataset.board='all';
    panel.innerHTML=`${head(KING_OF_THE_HILL_TITLE,'#29444c')}<div class="pz-board-grid">${BOARDS.map(b=>`<section data-standings="${b.id}" aria-label="${b.tab}"><h3>${b.tab}</h3><small class="pz-foot">${subtitle(b.id)}</small><ol class="pz-list" aria-label="${b.tab} standings"><li class="empty">Loading standings…</li></ol></section>`).join('')}</div>
      <div class="pz-row pz-board-actions">${ctx.startWaves?'<button type="button" class="pz-go" data-join="waves">Join Storm Hunt</button>':''}${ctx.openArena?'<button type="button" class="pz-go" data-join="arena">Join Arena / Spectate</button>':''}</div>`;
    panel.querySelector('.pz-x').onclick=close;
    panel.querySelectorAll('[data-join]').forEach(el=>el.onclick=()=>{close();(el.dataset.join==='arena'?ctx.openArena:ctx.startWaves)?.();});
    panel.classList.remove('hidden');
    try{
      const ready=await Promise.all(BOARDS.map(b=>loadStandings(b.id,ticket)));
      if(ready.every(Boolean)&&ticket===boardTicket&&panel.dataset.board==='all'){
        lastBoards=Math.max(lastBoards,started);boardDeferred=false;
      }
    }finally{if(openingTicket===ticket)openingTicket=0;}
  }
  async function loadStandings(id,ticket){
    let rows=[],err=false;
    try{rows=await boardRead(id,50);err=rows===null;}catch{err=true;}
    if(panel.dataset.board!=='all'||ticket!==boardTicket)return false;
    previews.set(id,{rows,err});draw();
    const list=panel.querySelector(`[data-standings="${id}"] .pz-list`);
    const F=id==='xp'?window.PFP_FRIENDS:null,meN=String(F?.me||'').toLowerCase();
    const frB=n=>{if(!F||!n||n==='PIRATE'||n.toLowerCase()===meN)return '';
      const st=F.relationOf?.(n)||'';
      return st==='friend'?'<small class="pz-fr-ok" title="Friend">👥</small>':`<button type="button" class="pz-fr" data-fr="${esc(n)}" title="Add friend" aria-label="Add ${esc(n)} as a friend"${st==='sent'?' disabled':''}>${st==='sent'?'…':'+👥'}</button>`;
    };
    list.innerHTML=rows?.length?rows.map((r,k)=>id==='xp'?
      `<li class="pz-captain"><i>${r.rank}.</i><span>${esc(r.name)}${frB(r.name)}<small>${esc(r.level)}</small></span><span><b>${esc(r.xp)}</b><small class="pz-kd">${esc(r.kills+' · '+r.kd)}</small></span></li>`:
      id==='arena'?`<li class="pz-captain"><i>${r.rank}.</i><span>${esc(r.name)}<small>${esc(r.deaths)} deaths</small></span><span><b>${esc(r.kills)} kills</b><small class="pz-kd">K/D ${esc(r.kd)}</small></span></li>`:
      `<li class="pz-captain"><i>${k+1}.</i><span>${esc(r.name)}${r.sub?`<small>${esc(r.sub)}</small>`:''}</span><b>${esc(r.v)}</b></li>`).join(''):
      `<li class="empty">${id==='xp'?err?CAPTAIN_BOARD_OFFLINE:CAPTAIN_BOARD_EMPTY:err?'Board offline, try again soon.':id==='arena'?'No confirmed PvP results yet.':'No scores yet. Take the top spot!'}</li>`;
    list.querySelectorAll('.pz-fr').forEach(el=>{el.onclick=async e=>{e.stopPropagation();el.disabled=true;el.textContent='…';await F?.request?.(el.dataset.fr);};});
    return !err;
  }
  function showToken(sym) {
    delete panel.dataset.leaderboards;
    const t = TOK.find(q => q.sym === sym) || TOK[0]; panel.dataset.sym = t.sym; panel.dataset.board = '';
    const p = t.pair, ch = +(p?.priceChange?.h24 ?? 0), chart = t.chart || (p && typeof p.url === 'string' && /^https:\/\/dexscreener\.com\/[A-Za-z0-9/_-]+$/.test(p.url) ? p.url : '') || `https://dexscreener.com/solana/${isBase58(t.ca) ? t.ca : ''}`;
    // [v108] title, logo, CA + copy, DexScreener link only (BANKSY); [v111] + the live price strip, CA first4…last4 on narrow screens (copy = full CA)
    const logo = t.logo ? `<img class="pz-logo" src="${esc(t.logo)}" alt="${esc(t.title)} logo" width="96" height="96">` : `<span class="pz-logo pz-skull" style="--pz:${t.color}"><img src="assets/skull_transparent.png" alt="" width="64" height="64"></span>`;
    panel.innerHTML = `${head(esc(t.title || '$' + t.sym), t.color)}
      <div class="pz-tabs">${TOK.map(q => `<button type="button" data-sym="${q.sym}" class="${q.sym === t.sym ? 'on' : ''}" style="--pz:${q.color}">${esc(q.title || '$' + q.sym)}</button>`).join('')}</div>
      <div class="pz-logo-row">${logo}</div>
      <div class="pz-price">${p ? `${t.stale ? 'STALE · ' : ''}${fmtMC(p)} <span style="color:${ch >= 0 ? '#7cff6b' : '#ff6b6b'}">${ch >= 0 ? '▲' : '▼'} ${Math.abs(ch).toFixed(1)}% 24h</span>` : 'market cap loading…'}</div>
      <div class="pz-ca"><code title="${esc(t.ca)}"><span class="pz-ca-full">${esc(t.ca)}</span><span class="pz-ca-short">${esc(t.ca.slice(0, 4) + '…' + t.ca.slice(-4))}</span></code><button type="button" class="pz-copy">COPY CA</button></div>
      <div class="pz-row"><button type="button" class="pz-go pz-pump">OPEN ON PUMP.FUN ▸</button><button type="button" class="pz-alternative">ALTERNATIVE TOKEN PAGE</button></div>`;
    panel.querySelector('.pz-x').onclick = close;
    panel.querySelector('.pz-pump').onclick = () => openPump(t.ca);
    panel.querySelector('.pz-alternative').onclick = () => window.open(tokenFallbackURL(t.ca), '_blank', 'noopener,noreferrer');
    panel.querySelector('.pz-copy').onclick = async (e) => { const ok = await copyText(t.ca); e.target.textContent = ok ? 'COPIED ✓' : 'COPY FAILED'; setTimeout(() => { if (e.target.isConnected) e.target.textContent = 'COPY CA'; }, 1800); };
    panel.querySelectorAll('.pz-tabs button').forEach(b => b.onclick = () => { showToken(b.dataset.sym); const selected = TOK.find(t => t.sym === b.dataset.sym); if (selected) openPump(selected.ca); });
    panel.classList.remove('hidden');
  }
  // ---- tick: refresh while the harbor world is shown (boards every 60 s, prices every 120 s) ----
  function update(on, { position = null, nearHQ = false, hqOpen = false, worldOn = on, camera = null, scope = false } = {}) {
    const now=performance.now();
    // Hidden tabs can stop rendering entirely; the first resumed frame
    // still must not show an out-of-date board as current.
    if(now-lastBoardUpdate>2000&&now-lastBoards>60000)boardDeferred=true;
    lastBoardUpdate=now;
    if (!on) { if(now-lastBoards>60000)boardDeferred=true;if (!panel.classList.contains('hidden')) close(); marketFeed.tick(false,false,worldOn)?.catch?.(()=>{}); return; }
    if (now - lastBoards > 60000 && !(openingTicket&&panel.dataset.board==='all')) {
      if(plazaBoardDemand(mesh,camera,{scope,panelOpen:panel.dataset.leaderboards==='1',hidden:document.hidden})){
        // An offscreen board may be older than the existing 60 s cadence.
        // Show the normal loading state rather than presenting it as current.
        if(boardDeferred&&!busyB&&previews.size){previews.clear();draw();}
        boardDeferred=false;
        refreshBoards();
      }else boardDeferred=true;
    }
    let nearTokens = false;
    if (position) { const [fx,fz] = world.layout?.harborToFoot?.(position.x,position.z) || ctx.harborToFoot?.(position.x,position.z) || [1e6,1e6];
      nearTokens = Object.values(TOKEN_BOARD_SPOTS).some(q => { const [x,z]=CO.t2w(q.lx,q.lz); return Math.hypot(fx-x,fz-z)<28; }); }
    marketFeed.tick(!document.hidden && (nearTokens || nearHQ || hqOpen || !!panel.dataset.sym), nearHQ || hqOpen, worldOn)?.catch?.(()=>{});
    syncTokens();
  }
  return { update, openBoard, openToken: showToken, close, refreshBoards, mesh, get open() { return !panel.classList.contains('hidden'); } };
}
