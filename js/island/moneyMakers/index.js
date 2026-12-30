export {createDirectObjectiveFactory} from './directObjective.js';
import {wildCrabs} from '../wildCrabs.js';
import {captureVoyage} from '../../dock/voyageEvents.js';
import { getPulse } from '../../pulse.js';
import { GUILD_ON } from '../guildSwitch.js';
import { guildEvents } from '../guildEvents.js';
import { LAGOON_TREASURE_SITES } from '../../dock/deepTreasure.js';
import { batchShopFront } from './staticBatch.js';
import { formatGoldAmount } from '../../goldFormat.js';
import { deviceXp } from '../../deviceXp.js';
import { itemIconHtml } from '../../inventory/itemIcon.js';
// [v349 money-makers] BANKSY t203u "How else could they make money on island?" -> t204u "Add the first 5". Loaded with a dynamic
// import() from js/dock/index.js (the harbor preload list stays as it is). Everything here hangs off a few 1-line hooks:
//   dock/index.js   interact (q.mm) · the 'bounties' case · tick · netState / onPeer (the smuggler crate others can see + loot)
//   onfoot/battle.js  globalThis.PFP_PVE sword / musket checks · 'pfp-pvp-kill' / 'pfp-pvp-down' events
//   onfoot/walker.js  w.carryK (80% speed while hauling) · dock/zipline.js  w.noZipline (no ziplines while hauling)
//   Gallows Rum Works owns all brewing and bottling; cottages provide ingredients
//   inventory/ui.js   'pfp-inv-render' (the ISLAND GOODS strip + SELL at the Fish Market / Treasure Trader)
// Gold: api.js (server first via migration 053 + island.ts, practice mode on this device otherwise).
import * as THREE from 'three';
import * as C from './config.js';
import * as P from './props.js';
import { createEnemies } from './enemies.js';
import { shopFront } from './shopFronts.js';
import { createMMApi, rid } from './api.js';
import { createMMUi, esc, gfmt } from './ui.js';
import { createRumCounter } from './rumCounter.js';
import { getPackPreferences } from '../../inventory/packPreferences.js';
import { ISLAND_GOODS, islKey, islPrice, ISL_SHOP_NAMES } from '../../inventory/islandGoods.js';
import { RENTABLE_SHOPS as HILL_RENTABLE } from '../hillShops.js';
import { VILLAGE_RENTABLE } from '../village.js';   // [post-village v3] the village rentals use the same rent-shop data path
const RENTABLE_SHOPS = [...HILL_RENTABLE, ...VILLAGE_RENTABLE];
import { COAST_ON,t2w,t2wYaw,toHarbor,w2t } from '../coast.js';
import { COLISEUM_ON,ARENA_CENTER,inDuel } from '../battleAreas.js';
import { FOOT } from '../coliseum.js';
import { ISL_BOARD_NEAR_S, ISL_BOARD_OPEN_S, tabHidden } from '../../pollScale.js'; // [scale] Fix 2: quieter wanted-board pulls
// [v372] BANKSY t1973u "move each stand into an empty rental shop": the counter stands move off the plaza / wharf / concourse into empty
// hill-street rent shops (rent_1 = the Treasure Trader, so never that one). Each stand sits against the shop's back wall facing the door,
// on the shop floor (floorY follows the street slope); the E prompt is in front of it, inside. A name board hangs over each shop door.
const inShop = (id, name) => { const S = RENTABLE_SHOPS.find(r => r.id === id); if (!S) return null; const I = S.interior, f = Math.sin(S.facing) >= 0 ? 1 : -1;
  const lx = f > 0 ? I.lx0 + 1.5 : I.lx1 - 1.5, lz = S.lz, y = I.floorY.atLz0 + (lz - I.lz0) / (I.lz1 - I.lz0) * (I.floorY.atLz1 - I.floorY.atLz0);
  const [x, z] = toHarbor(...t2w(lx, lz)), ry = t2wYaw(S.facing), [dx, dz] = toHarbor(...t2w(S.door.lx + f * 1.1, S.door.lz));
  return { x, z, y: y + 0.02, ry, fx: Math.sin(ry), fz: Math.cos(ry), shop: id, name, door: { x: dx, z: dz, y: S.doorY, out: 1.1 } }; };

export const MM_ON = C.MM_ON;
// ---------------- where everything stands (harbor frame; checked flush + off the paths, see tools in the v349 report) ----------------
export const SITES = {
  wanted: inShop('rent_2', 'WANTED BOARD') || { x: 298, z: 58.6, ry: 0 },          // [v372] hill-street shop L1 (was Harbor Plaza)
  fight: inShop('rent_16', 'FIGHT MASTER') || { x: 374, z: 106.5, ry: 0 },         // [v372] hill-street shop R5 by the coliseum (was the concourse)
  arena: { x: 374, z: 106.5 },                                         // prize-fight foes still spawn on the coliseum concourse
  horde: { x: 374.5, z: 124, r: 7 },                                  // the Skeleton Horde ring on the concourse floor
  rum: inShop('rent_3', 'RUM IMPORTS') || { x: 297, z: 160, ry: -Math.PI / 2 },   // [v372] hill-street shop L2 (was the wharf)
  // Both haul tiers start at the actual Gallows Rum Works mill door. Old sites no longer accept crates.
  crates: { windmill: { x: toHarbor(C.SMUGGLER_DOOR.x,C.SMUGGLER_DOOR.z)[0], z: toHarbor(C.SMUGGLER_DOOR.x,C.SMUGGLER_DOOR.z)[1], ry: Math.PI, name: 'Gallows Windmill' } },
  buyers: { fort: { x: 474, z: 104, ry: Math.PI / 2, name: 'Fort Quartermaster' }, jungle: { x: 884, z: -228, ry: Math.PI / 2, name: 'Jungle Crate Drop' }, harbor: { ...(inShop('rent_4', 'HARBOR FENCE') || { x: 300, z: 140, ry: -Math.PI / 2 }), name: 'Harbor Fence' } },   // [v372] harbor fence: hill-street shop L3
  raiders: { x: 1096, z: 446, r: 9 }, stalkers: { x: 930, z: -300, r: 9 },
  // [crab-crates-beach] t2465u/t2470u/t2471u/t2472u: 6 crab pots on the flat sand lobe south of Cannon Headland
  // (user-map player-arrow spot: shoreline facing the two islets). Dry crab-band sand, gentle slope. maxPots/loot unchanged.
  pots: [
    { id: 'beach_a', x: -641, z: 124 }, { id: 'beach_b', x: -638, z: 121 }, { id: 'beach_c', x: -643, z: 120 },
    { id: 'beach_d', x: -638, z: 127 }, { id: 'beach_e', x: -640, z: 117 }, { id: 'beach_f', x: -646, z: 117 },
  ],
  mine: [{ id: 'iron', x: 975.1, z: 340.5, ry: Math.PI / 2, kind: 'iron' }, { id: 'saltpeter', x: 984.9, z: 344.5, ry: -Math.PI / 2, kind: 'saltpeter' }, { id: 'gold', x: 981.8, z: 349.7, ry: Math.PI, kind: 'gold' }],
};
// The legacy slots are the same server timer/reward IDs. On the expanded
// Skull Cave, use one real, reachable mine stand per kind instead of
// creating low-poly boulders at world.ground() on the roof above the hall.
export function skullMineSites(layout) {
  const D=layout.FM?.SKULL_DESCENT,S=layout.FM?.SKULL;
  if(!D?.mines||!S)return SITES.mine;
  const nodes=D.mines.flatMap(m=>m.nodes);
  return SITES.mine.map(m=>{
    const node=nodes.find(n=>n.kind===m.kind);
    if(!node)return null;
    const [a,y,b]=node.stand,[x,z]=layout.footToHarbor(S.x-a,S.z-b);
    return {...m,x,z,scopeFloor:S.y+y,yReach:.9,nativeOre:node.id};
  }).filter(Boolean);
}
export const ROUTES = [
  { id: 'windmill_std', from: 'windmill', to: 'harbor', tier: 'standard' },
  { id: 'windmill_cut', from: 'windmill', to: 'harbor', tier: 'cutthroat' },
];
const plotSpot = (c, door) => { // behind the cottage: centre - (door - centre) direction, 2.4 m past its back wall
  const dx = door.x - c.x, dz = door.z - c.z, d = Math.hypot(dx, dz) || 1, back = d + 2.6; return { x: c.x - dx / d * back, z: c.z - dz / d * back, ry: Math.atan2(dx, dz) }; };

// Only real item awards in the active game/practice session cause chatter.
export function awardedCrewCue(kind, result) {
  if (!result?.ok || result.retry || !result.items ||
      !Object.values(result.items).some(q => Number.isFinite(q) && q > 0)) return null;
  return kind === 'dive' || kind === 'pots' ? kind : null;
}

// The Horde is a local encounter. Use the existing sand PvP footprint,
// not a separate permission radius or the safe surrounding concourse.
export function createHordeArena(layout, world, full=COLISEUM_ON&&COAST_ON) {
  const toH=(lx,lz)=>layout.footToHarbor(...t2w(lx,lz));
  const centre=full?toH(...ARENA_CENTER):[SITES.horde.x,SITES.horde.z];
  const legal=(x,z,y)=>{
    if(!full)return Math.hypot(x-centre[0],z-centre[1])<=SITES.horde.r+9;
    if(Number.isFinite(y)&&Math.abs(y-FOOT.y)>2.35)return false; // no roof/tiers projected onto sand
    return inDuel(...w2t(...layout.harborToFoot(x,z)));
  };
  function edge(a) {
    if(!full)return [centre[0]+Math.cos(a)*SITES.horde.r,centre[1]+Math.sin(a)*SITES.horde.r];
    const ux=Math.cos(a),uz=Math.sin(a),[x,z]=ARENA_CENTER;
    let low=0,high=Math.hypot(FOOT.lx1-FOOT.lx0,FOOT.lz1-FOOT.lz0);
    for(let k=0;k<19;k++){
      const mid=(low+high)*.5;
      if(inDuel(x+ux*mid,z+uz*mid))low=mid;else high=mid;
    }
    return toH(x+ux*low,z+uz*low);
  }
  function start() {
    const [hx,hz]=centre;
    if(!full)return [hx,hz+3];
    for(const [dx,dz] of [[0,0],[5,0],[-5,0],[0,5],[0,-5]]) {
      const x=hx+dx,z=hz+dz;
      if(legal(x,z,world.ground(x,z))&&!world.blocked(x,z)&&world.water(x,z)===null)return [x,z];
    }
    return null;
  }
  function spawn(a, used) {
    for(const turn of [0,.12,-.12,.29,-.29,.55,-.55,.97,-.97,1.57,-1.57,Math.PI]){
      const [bx,bz]=edge(a+turn),[cx,cz]=centre;
      for(const r of [.79,.67,.56,.44]){
        const x=cx+(bx-cx)*r,z=cz+(bz-cz)*r;
        if(legal(x,z,world.ground(x,z))&&!world.blocked(x,z)&&world.water(x,z)===null&&used.every(([u,v])=>Math.hypot(x-u,z-v)>2.1))return [x,z];
      }
    }
    return null;
  }
  function boundary() {
    const n=full?96:48,vertices=[],colors=[],[cx,cz]=centre, c=new THREE.Color(0xff6338);
    const attrs=(p,depth,alpha)=>{
      const r=Math.hypot(p[0]-cx,p[1]-cz);
      const d=depth/Math.max(1,r),x=p[0]+(cx-p[0])*d,z=p[1]+(cz-p[1])*d;
      vertices.push(x,(full?FOOT.y+.255:world.ground(x,z)+.065),z);
      colors.push(c.r,c.g,c.b,alpha);
    };
    for(let i=0;i<n;i++){
      const a=edge(i*2*Math.PI/n),b=edge((i+1)*2*Math.PI/n);
      for(const [o,oa,p,pa] of [[.015,0,.13,.97],[.13,.97,.36,.93],[.36,.93,.84,0]]){
        attrs(a,o,oa);attrs(b,o,oa);attrs(a,p,pa);
        attrs(b,o,oa);attrs(b,p,pa);attrs(a,p,pa);
      }
    }
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));
    const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,toneMapped:false,side:THREE.DoubleSide}));
    m.name='horde_arena_glow';m.visible=false;return m;
  }
  return {full,centre,legal,edge,start,spawn,boundary};
}

export function createMoneyMakers(ctx) {
  const { scene, world, layout, walker, pirate, battle, houses, fnet, game, toast, sfx, touch } = ctx;
  if (!C.MM_ON) return null;
  const root = new THREE.Group(); root.name = 'mm_money_makers'; world.root.add(root);
  const api = createMMApi({ pvp: ctx.pvp, game, updateHud: ctx.updateHud, sfx,suppressPendingRead:()=>ctx.directObjective?.pending?.()===true,captureOwner:ctx.directOwnerProof,contractScope:ctx.contractScope });
  const ui = createMMUi();
  const G = (x, z) => world.ground(x, z);
  const put = (o, x, z, ry = 0, y = null) => { o.position.set(x, y ?? G(x, z), z); o.rotation.y = ry; root.add(o); if(o.isGroup) batchShopFront(o); return o; };
  const myName = () => { try { return ctx.pvp?.()?.name || 'PIRATE'; } catch { return 'PIRATE'; } };
  const W = () => walker.w;
  const say = (m, ms = 2200, cue = null) => toast?.(m, ms, cue);
  const spots = [];   // interact points (world.footInteract): { id, kind: 'mm', mm, x, z, r, label, used }
  const spot = (id, mm, x, z, r, label, extra = {}) => { const q = { id: 'mm_' + id, kind: 'mm', mm, x, z, r, label, used: false, ...extra }; spots.push(q); world.footInteract.push(q); return q; };

  // ======================= props =======================
  const fx = (S, d) => S.x + (S.fx ?? 0) * d, fz = (S, d) => S.z + (S.fz ?? 1) * d;   // [v372] a point d m in front of a stand (toward the shop door)
  const FRONT = { 'WANTED BOARD': 'wanted', 'FIGHT MASTER': 'fight', 'RUM IMPORTS': 'rum', 'HARBOR FENCE': 'fence' };
  const FRONT_ID = { rent_2: 'wanted', rent_16: 'fight', rent_3: 'rum', rent_4: 'fence' };   // [hill-shopfronts] by shop id (the fence site is named 'Harbor Fence')
  const doorBoard = (S) => { if (!S.door) return null; try { const f = shopFront(S, FRONT_ID[S.shop] || FRONT[S.name]); if (f) { batchShopFront(f); root.add(f); } return f; } catch (e) { console.warn('[mm-front]', e); return null; } };   // [v373] dressed shop fronts
  // [hill-shopfronts v3] in the 4 hill-street shops the business is FITTED into the room (shopFronts.js interior: joinery + counter + the wanted board /
  // the gong); the freestanding v349 stall prop is only built where there is no shop (or if the fitted room failed). E spots below are unchanged.
  const fitted = (S, make) => {
    if(GUILD_ON && S.door && FRONT_ID[S.shop])return {userData:guildEvents};
    return (S.door && doorBoard(S)) || make();
  };
  const wanted = fitted(SITES.wanted, () => put(P.wantedBoard(), SITES.wanted.x, SITES.wanted.z, SITES.wanted.ry, SITES.wanted.y)); spot('wanted', 'board', fx(SITES.wanted, 1.6), fz(SITES.wanted, 1.6), 3.0, 'WANTED BOARD · CONTRACTS + BOUNTIES');
  const fm = fitted(SITES.fight, () => put(P.fightMaster(), SITES.fight.x, SITES.fight.z, SITES.fight.ry, SITES.fight.y)); spot('fight', 'coliseum', fx(SITES.fight, 1.6), fz(SITES.fight, 1.6), 3.0, 'FIGHT MASTER · PRIZE FIGHTS · BETS · HORDE');
  const hordeArena=createHordeArena(layout,world);
  const hordeRing=hordeArena.boundary(); root.add(hordeRing);
  fitted(SITES.rum, () => put(P.rumStall(), SITES.rum.x, SITES.rum.z, SITES.rum.ry, SITES.rum.y)); spot('rum', 'rum', fx(SITES.rum, 1.4), fz(SITES.rum, 1.4), 3.0, 'HARBOR RUM IMPORTS · SELL RUM');
  // Props stream with the valley. This entry lives on the same interaction
  // list as Rum Imports, in harbor coordinates, independent of visual LOD.
  const works = COAST_ON && spot('rum_works', 'rum_works',
    ...layout.footToHarbor(C.RUM_WORKS.x, C.RUM_WORKS.z), C.RUM_WORKS.r, 'GALLOWS RUM WORKS');
  const mill = SITES.crates.windmill;
  spot('crate_windmill', 'crate', mill.x, mill.z, C.SMUGGLER_DOOR.r, 'WINDMILL · PICK UP CONTRABAND', { from: 'windmill' });
  const buyerMk = {};
  for (const [k, s] of Object.entries(SITES.buyers).filter(([k]) => k === 'harbor')) { fitted(s, () => put(P.buyerPost(s.name.toUpperCase(), '#5a2a2a'), s.x, s.z, s.ry, s.y));
    const ringM = put(P.ring(s.door ? 2.4 : C.CRATE.deliverR, 0xffcd77), s.x, s.z, 0, s.y); ringM.position.y += 0.08; const bc = put(P.beacon(), s.door ? s.door.x : s.x, s.door ? s.door.z : s.z, 0, s.door ? s.door.y : null); ringM.visible = bc.visible = false; buyerMk[k] = { ring: ringM, beacon: bc };
    spot('buyer_' + k, 'buyer', s.x, s.z, C.CRATE.deliverR, `${s.name.toUpperCase()} · DELIVER CRATE`, { to: k }); }
  // Only current free-swim lagoon pearl spots use these authored clam props.
  // The obsolete offshore station markers and timed dive prompts are gone.
  for (const d of LAGOON_TREASURE_SITES) {
    const clam=P.clam();clam.name=d.id;clam.scale.setScalar(2.5);put(clam,d.x,d.z,d.x%3);
  }
  const potM = {};
  for (const p of SITES.pots) { const o = put(P.crabPot(), p.x, p.z, 0); const lb = P.label(''); lb.position.y = 1.55; o.add(lb); potM[p.id] = { o, lb }; spot('pot_' + p.id, 'pot', p.x, p.z, 2.4, 'SET CRAB POT', { p }); }
  const mineM = {};
  for (const m of skullMineSites(layout)) { const K = C.MINE.kinds[m.kind]; const o = m.nativeOre ? null : put(P.oreVein(m.kind, K.color, K.glow), m.x, m.z, m.ry); mineM[m.id] = { o, site:m }; spot('mine_' + m.id, 'mine', m.x, m.z, 2.6, `MINE ${m.kind.toUpperCase()} VEIN`, { m, scopeFloor:m.scopeFloor, yReach:m.yReach }); }
  const plotM = {};
  try { const cs = houses?.cottages?.() || [], doors = houses?.doors || [];
    for (const c of cs) { const door = doors.find(d => d.id === c.id); if (!door) continue; const [hx, hz] = layout.footToHarbor(c.x, c.z); const ps = plotSpot({ x: hx, z: hz }, door);
      const o = put(P.spicePlot(), ps.x, ps.z, ps.ry); const lb = P.label('', { occluded: true }); lb.position.y = 1.72; lb.visible = false; o.add(lb); plotM[c.id] = { o, lb, x: ps.x, z: ps.z, name: c.name || c.id, running: false };
      spot('plot_' + c.id, 'plot', ps.x, ps.z, 2.6, 'SPICE PLOT', { cid: c.id }); } } catch (e) { console.warn('[money-makers] plots', e); }
  // the crate on your back + dropped crates (yours / a peer's)
  const myCrate = P.carriedCrate(); myCrate.visible = false;
  const drops = new Map();  // key -> { o, x, z, tier, run, until, peer }
  const peerCr = new Map(); // peer id -> mesh in their hands

  // ======================= enemies (PvE) =======================
  const pve = createEnemies({ root, ground: G, insideSafe: ctx.insideSafe, blocked: (x, z) => world.blocked(x, z), hordeFloor: hordeArena.full ? hordeArena.legal : null, me: () => ({ x: W().x, z: W().z, y: W().y, alive: walkerOn() && !(battle?.me?.down > 0) && !houses?.inHouse }),
    hurt: (n, kind) => hurt(n, kind) });
  globalThis.PFP_PVE = { sword: (Wk, f, S) => pve.sword(Wk, f, S), shot: (x, z, f, best, dmg, vOk) => pve.shot(x, z, f, best, dmg, vOk), aimables: pve.aimables, list: pve.list };
  const walkerOn = () => !!(ctx.onFoot?.() && W().active);
  function hurt(n, kind) {
    const me = battle?.me; if (!me || me.down > 0 || (me.guard || 0) > 0) return;
    me.hp = Math.max(0, (me.hp ?? 100) - n); me.lastHitT = performance.now() / 1000; try { sfx?.playerHit?.(0.6); } catch {}
    if (me.hp <= 0) { me.hp = 100; overwhelmed(kind); }
  }
  function overwhelmed(kind) {
    const H = horde; if (H.on) { endHorde(false, 'the horde overwhelmed you'); }
    if (carry) dropCrate('ko');
    const w = W(), s = kind === 'gladiator' || kind === 'captain' ? SITES.arena : kind === 'stalker' ? SITES.buyers.jungle : { x: 1086, z: 430 }; const x = s.x + 2, z = s.z + 2;
    w.x = x; w.z = z; w.y = G(x, z); walker.snapCam?.(); battle.me.guard = 3;
    say('💀 OVERWHELMED<small>you crawl back to safety · no haul lost</small>', 2400);
  }
  addEventListener('pfp-pve-kill', (e) => { const k = e.detail?.kind; if (!k || e.detail?.tag === 'story') return; /* [story-missions] chapter raiders never count toward contracts */ const pr = api.onKill(k);
    const c = C.CONTRACTS.find(c => c.kind === k); if (c && (pr[c.id] | 0)>0 && (pr[c.id] | 0) < c.need && !api.contracts().find(x=>x.id===c.id)?.claimed) say(`${c.icon} ${c.name.toUpperCase()} ${pr[c.id]}/${c.need}`, 1500);
    if (horde.on && e.detail.tag === 'horde') horde.kills++; });

  // camps: keep raiders / stalkers topped up while you are near (perf: nothing when far)
  const camps = [{ kind: 'raider', s: SITES.raiders, n: 5, tag: 'raiders', t: 0 }, { kind: 'stalker', s: SITES.stalkers, n: 4, tag: 'stalkers', t: 0 }];
  function tickCamps(dt) { const w = W();
    for (const c of camps) { const d = Math.hypot(w.x - c.s.x, w.z - c.s.z), al = pve.alive(c.tag).length;
      if (d > 140) { if (al) pve.clear(c.tag); continue; }
      c.t -= dt; if (al < c.n && c.t <= 0 && d > 14) { c.t = al === 0 ? 0 : 7; const a = Math.random() * 6.28, r = Math.random() * c.s.r; const x = c.s.x + Math.cos(a) * r, z = c.s.z + Math.sin(a) * r;
        if (!world.blocked(x, z) && world.water(x, z) == null && (c.kind !== 'stalker' || !ctx.insideSafe?.(x, z))) pve.spawn(c.kind, x, z, { home: [c.s.x, c.s.z], leash: c.s.r + 8, tag: c.tag }); } } }

  // ======================= 1. WANTED board: contracts + bounties =======================
  let board = { wanted: [], duels: [], claims: [] }, boardAt = 0, tab = 'contracts', lastClaimSeen = '';
  let trackedContract=null, trackedOwner=null, trackedDay='', checkingContracts=false, claimInFlight=false;
  function activeTrack(){
    if(trackedContract&&(trackedDay!==C.dayKey()||trackedOwner&&!trackedOwner()))trackedContract=null;
    return trackedContract?api.contracts().find(c=>c.id===trackedContract&&!c.claimed):null;
  }
  function trackHint(c){
    const site=c.done?SITES.wanted:c.route&&SITES[c.route];
    const target=c.done?'Return to the Wanted Board':c.where;
    if(!site)return target;
    const w=W(),dist=Math.round(Math.hypot(w.x-site.x,w.z-site.z));
    return target+' · '+dist+' m away';
  }
  function trackHud(){
    const c=activeTrack();if(!c)return '';
    return c.icon+' '+c.name.toUpperCase()+' · '+c.prog+'/'+c.need+'<small>'+trackHint(c)+'</small>';
  }
  async function checkContracts(view){
    checkingContracts=true;if(ui.view===view)ui.draw();
    try{await api.refreshContracts();}finally{checkingContracts=false;if(ui.view===view)ui.draw();}
  }
  function contractCards(cs){
    const ready=api.contractReady(),claimed=cs.filter(c=>c.claimed).length,complete=cs.filter(c=>c.done&&!c.claimed).length;
    const cards=cs.map(c=>{
      const status=c.claimed?'Claim recorded':c.done?(ready?'Ready to claim':'Completion recorded locally'):(c.prog?'In progress':'Available');
      return `<article class="mm-contract ${c.claimed?'recorded':c.done?'complete':''}"><div class="mm-contract-top"><div class="mm-contract-icon">${c.icon}</div><div><b class="mm-contract-rank">${c.rank} · ${status}</b><h3>${c.name}</h3></div><div class="mm-contract-reward">${gfmt(c.gold)}<small>listed reward</small></div></div><p>${c.task}</p><div class="mm-contract-place">${trackHint(c)}</div><div class="mm-contract-progress"><span>${c.prog} / ${c.need} complete</span><progress aria-label="${c.name} progress" value="${c.prog}" max="${c.need}"></progress></div><div class="mm-contract-actions">${c.claimed?'<span class="mm-contract-stamp">CLAIM RECORDED</span>':`<button class="mm-btn" data-a="track:${c.id}" aria-pressed="${activeTrack()?.id===c.id}">${activeTrack()?.id===c.id?'STOP TRACKING':c.done?'TRACK RETURN':'TRACK CONTRACT'}</button><button class="mm-btn grn" data-a="claim:${c.id}" ${c.done&&ready&&!checkingContracts&&!claimInFlight?'':'disabled'}>${c.done?'CLAIM REWARD':'COMPLETE OBJECTIVE'}</button>`}</div></article>`;
    }).join('');
    return `<div class="mm-contract-summary"><div><b>${cs.length} daily contracts</b><span>${ready?claimed+' recorded · '+complete+' ready':checkingContracts?'Checking your claim ledger…':'Claim ledger not connected'}</span></div><div><b>${gfmt(C.DAY_CAPS.contract)}</b><span>maximum listed daily rewards</span></div></div>${ready?'':'<div class="mm-note mm-contract-warning">Reward claims require a live server connection. Your captain’s local completion counters are retained.<button class="mm-btn" data-a="refresh-contracts" '+(checkingContracts?'disabled':'')+'>CHECK CONNECTION</button></div>'}${cards}<div class="mm-note">The board resets at midnight in Indianapolis. Captain-scoped completion counters guide you; claims are recorded by the server once per contract per day. Wallet limits may reduce actual credit. Old device-wide counters cannot be safely transferred between captains.</div>`;
  }

  async function pullBoard(force = false) { if (!force && performance.now() - boardAt < 8000) return board; boardAt = performance.now();
    const r = await api.call('isl_board'); if (r?.ok && !r.practice) { board = { wanted: r.wanted || [], duels: r.duels || [], claims: r.claims || [] }; wanted.userData.setPosters(board.wanted.slice(0, 3));
      const c = board.claims[0]; const sig = c ? `${c.killer}:${c.target}:${c.at}` : ''; if (c && sig !== lastClaimSeen && lastClaimSeen !== '') say(`🪙 BOUNTY CLAIMED<small>${esc(c.killer)} took ${gfmt(c.gold)} for ${esc(c.target)}</small>`, 3000); lastClaimSeen = sig; }
    return board; }
  const practiceNote = () => api.live === false ? '<div class="mm-prac">⚓ PRACTICE MODE · the island Booty server is offline here: contracts, hauls and goods pay this device. Bounties, prize fights + bets open when it is live.</div>' : '';
  function boardView() {
    const view={ wantedBoard:true, html: () => {
      const cs = api.contracts(); let h = `<h2>☠ WANTED BOARD</h2><div class="mm-sub">daily contracts · live bounties on pirates</div><div class="mm-tabs"><button data-a="t:contracts" class="${tab === 'contracts' ? 'on' : ''}">CONTRACTS</button><button data-a="t:wanted" class="${tab === 'wanted' ? 'on' : ''}">WANTED</button><button data-a="t:post" class="${tab === 'post' ? 'on' : ''}">POST A BOUNTY</button></div>`;
      if (tab === 'contracts') h += contractCards(cs);
      else if (tab === 'wanted') h += (board.wanted.length ? board.wanted.map(w => `<div class="mm-row"><div class="ic">💀</div><div class="tx">${esc(w.name)}<small>${w.posts | 0} poster${(w.posts | 0) === 1 ? '' : 's'} · KO them outside a Safe Zone</small></div><div class="g">${gfmt(w.pot)}</div></div>`).join('') : '<div class="mm-note">no bounties posted · be the first</div>')
        + (board.claims.length ? `<div class="mm-note">recent: ${board.claims.slice(0, 3).map(c => `${esc(c.killer)} → ${esc(c.target)} ${gfmt(c.gold)}`).join(' · ')}</div>` : '');
      else { const me0 = C.nameKey(myName() || ''), names = [...new Set([...(fnet?.peers?.values?.() || [])].map(p => p.name).concat((() => { try { return window.PFP_PVP?.playerNames?.() || []; } catch { return []; } })()).map(n => String(n || '').trim()).filter(n => n && C.nameKey(n) !== me0))].sort((x, y) => x.localeCompare(y)).slice(0, 60);   // [v370] BANKSY t1968u: pick a pirate in YOUR server (no typing)
        h += `<div class="mm-note">your Booty goes into the pot on their head · whoever KOs them takes it all · ${C.BOUNTY.min}-${formatGoldAmount(C.BOUNTY.max)} Booty</div><div class="mm-inline">${names.length ? `<select id="mm-bt"><option value="">☠ PICK A PIRATE (${names.length} IN THIS SERVER)</option>${names.map(n => `<option value="${esc(n)}">${esc(n)}</option>`).join('')}</select>` : `<div class="mm-note">no other pirates in this server right now</div>`}</div>
          <div class="mm-inline">${C.BOUNTY.stakes.map(s => `<button class="mm-btn red" data-a="post:${s}" ${api.live === false ? 'disabled' : ''}>POST ${gfmt(s)}</button>`).join('')}</div>`; }
      return h; },
      act: async (a, b, body) => { if (a.startsWith('t:')) { tab = a.slice(2); if (tab !== 'contracts') await pullBoard(true); else if(!api.contractReady())void checkContracts(view); if(ui.view===view)ui.draw(); return; }
        if(a==='refresh-contracts'){void checkContracts(view);return;}
        if(a.startsWith('track:')){
          const id=a.slice(6);if(!C.CONTRACT_BY_ID[id])return;
          if(activeTrack()?.id===id){trackedContract=null;ui.draw();return;}
          trackedContract=id;trackedDay=C.dayKey();trackedOwner=ctx.directOwnerProof?.()||null;ui.close();return;
        }
        if (a.startsWith('claim:')) {
          if(claimInFlight||!api.contractReady())return;
          claimInFlight=true;const id=a.slice(6);b.disabled=true;ui.draw();
          try{const r=await api.claimContract(id);
            if(r?.ok){if(trackedContract===id)trackedContract=null;say('📜 '+C.contractReceiptNotice(r));}
            else if(r?.claimed)say('📜 CONTRACT ALREADY RECORDED');
            else if(r?.error!=='identity_changed')say(why(r));
          }finally{claimInFlight=false;if(ui.view===view)ui.draw();}
          return;
        }
        if (a.startsWith('post:')) { const t = (body.querySelector('#mm-bt')?.value || '').trim(); if (!t) { say('PICK A PIRATE FIRST'); return; } b.disabled = true;
          const r = await api.call('isl_bounty_post', { target: t, amount: +a.slice(5), name: myName() }); if (r?.ok) say(`☠ BOUNTY POSTED<small>${esc(t)} · pot ${gfmt(r.pot)}</small>`, 2600); else say(why(r)); await pullBoard(true); tab = 'wanted'; if(ui.view===view)ui.draw(); } } };
    return view;
  }
  function openBoard() { tab='contracts';const view=boardView();ui.open(view);void checkContracts(view);pullBoard(true).then(()=>ui.view===view&&ui.draw()); }
  // a KO of a wanted pirate claims their pot (the server pays only a real pot, never on yourself, rate-limited)
  addEventListener('pfp-pvp-kill', async (e) => { const n = e.detail?.name; if (!n) return;
    if (duel.id && duel.status === 'live' && C.nameKey(n) === C.nameKey(duel.opp)) settleDuel('won');
    if (api.live === false) return; await pullBoard(false); const w = board.wanted.find(x => C.nameKey(x.name) === C.nameKey(n)); if (!w) return;
    if (ctx.insideSafe?.(W().x, W().z)) return;
    // the server pays only once the KO is confirmed by both sides on the kill board (claimKill), so wait for it: now, +4 s, +10 s, +20 s
    for (const wait of [1500, 4000, 6000, 10000]) { await new Promise(res => setTimeout(res, wait)); const r = await api.call('isl_bounty_claim', { target: n, name: myName() });
      if (r?.ok) { if ((r.claimed | 0) > 0) say(`🪙 BOUNTY CLAIMED · +${gfmt(r.claimed)}<small>${esc(n)} is no longer wanted</small>`, 3000); break; }
      if (r?.error !== 'no confirmed kill') break; }
    pullBoard(true); });
  addEventListener('pfp-pvp-down', (e) => { const by = e.detail?.by; if (carry) dropCrate('ko'); if (duel.id && duel.status === 'live' && by && C.nameKey(by) === C.nameKey(duel.opp)) settleDuel('lost'); });

  // ======================= 2. COLISEUM: prize fights, ringside bets, Skeleton Horde =======================
  const duel = { id: null, side: null, opp: '', stake: 0, status: '', t: 0 };
  let cTab = 'fights';
  function coliView() {
    return { html: () => {
      let h = `<h2>⚔ THE COLISEUM</h2><div class="mm-sub">1v1 prize fights in the Sword Pit · ringside bets · the Pilly Horde</div>${practiceNote()}<div class="mm-tabs"><button data-a="t:fights" class="${cTab === 'fights' ? 'on' : ''}">PRIZE FIGHTS</button><button data-a="t:horde" class="${cTab === 'horde' ? 'on' : ''}">PILLY HORDE</button></div>`;
      if (cTab === 'fights') {
        if (duel.id) h += `<div class="mm-row"><div class="ic">🏟️</div><div class="tx">YOUR FIGHT · ${duel.status === 'live' ? `vs ${esc(duel.opp)} · LIVE` : 'waiting for a challenger'}<small>pot ${gfmt(C.duelPot(duel.stake))} · KO them in the Sword Pit</small></div>${duel.status === 'open' ? '<button class="mm-btn" data-a="cancel">CANCEL</button>' : ''}</div>`;
        else h += `<div class="mm-note">stake Booty · a challenger matches it · the winner takes the pot</div><div class="mm-inline">${C.DUEL.stakes.map(s => `<button class="mm-btn red" data-a="post:${s}" ${api.live === false ? 'disabled' : ''}>FIGHT FOR ${gfmt(s)}</button>`).join('')}</div>`;
        const ds = board.duels.filter(d => d.status === 'open' || d.status === 'live' || d.status === 'done');
        h += ds.length ? ds.map(d => `<div class="mm-row"><div class="tx"><div class="mm-vs"><span class="r">${esc(d.red)}</span><span>vs</span><span class="b">${esc(d.blue || '???')}</span></div><small>${d.status === 'done' ? `🏆 ${esc(d.winner === 'r' ? d.red : d.blue)} won ${gfmt(d.stake * 2)}` : `stake ${gfmt(d.stake)} · bets 🔴 ${gfmt(d.pool_r)} · 🔵 ${gfmt(d.pool_b)}`}</small></div>
            ${d.status === 'open' && d.id !== duel.id && C.nameKey(d.red) !== C.nameKey(myName()) ? `<button class="mm-btn red" data-a="accept:${d.id}">ACCEPT</button>` : ''}
            ${(d.status === 'open' || (d.status === 'live' && (d.live_s ?? 99) < C.DUEL.betWindowS)) && d.id !== duel.id ? `<button class="mm-btn" data-a="bet:${d.id}:r">BET 🔴</button><button class="mm-btn" data-a="bet:${d.id}:b">BET 🔵</button>` : ''}</div>`).join('')
          : '<div class="mm-note">no fights posted right now</div>';
        h += `<div class="mm-inline"><span class="mm-note">ringside bet</span><select id="mm-bet">${[50, 100, 250, 500].map(v => `<option value="${v}">${gfmt(v)}</option>`).join('')}</select><span class="mm-note">winners split the whole pool</span></div>`;
      } else {
        const runsLeft = Math.max(0, C.HORDE.runsPerDay - (api.st.hordeRuns | 0));
        h += C.HORDE.waves.map((w, i) => `<div class="mm-row"><div class="ic">${w.cap ? '☠️' : '💀'}</div><div class="tx">WAVE ${i + 1} · ${w.n} Pilly gladiators${w.cap ? ' + a Cursed Captain' : ''}</div><div class="g">${gfmt(C.HORDE.gold[i])}</div></div>`).join('')
          + `<div class="mm-row"><div class="ic">🏆</div><div class="tx">CHAMPION · clear all 5<small>${gfmt(C.hordeRunGold())} a full run · ${C.HORDE.runsPerDay} paid runs a day</small></div><div class="g">+${gfmt(C.HORDE.champion)}</div></div>
          <div class="mm-inline"><button class="mm-btn red" data-a="horde" ${horde.on || runsLeft <= 0 ? 'disabled' : ''}>${horde.on ? 'HORDE IN PROGRESS' : runsLeft > 0 ? 'STRIKE THE GONG · START' : 'COME BACK TOMORROW'}</button><span class="mm-note">${runsLeft} run${runsLeft === 1 ? '' : 's'} left today · stay inside the glowing sand boundary</span></div>`;
      }
      return h; },
      act: async (a, b, body) => {
        if (a.startsWith('t:')) { cTab = a.slice(2); ui.draw(); return; }
        if (a === 'horde') { ui.close(); startHorde(); return; }
        if (a === 'cancel') { const r = await api.call('isl_duel_settle', { duel: duel.id, result: 'cancel' }); if (r?.ok) { say(duelSettlementNotice(r,'cancel')); duel.id = null; duel.pendingResult=null; } else say(why(r)); await pullBoard(true); ui.draw(); return; }
        if (a.startsWith('post:')) { b.disabled = true; const s = +a.slice(5); const r = await api.call('isl_duel_post', { stake: s, name: myName() });
          if (r?.ok) { Object.assign(duel, { id: r.duel, side: 'r', stake: s, status: 'open', opp: '', t: performance.now(), pendingResult:null, settleProof:ctx.directOwnerProof?.()||null }); say(`🏟️ FIGHT POSTED · ${gfmt(s)}<small>waiting for a challenger</small>`); } else say(why(r)); await pullBoard(true); ui.draw(); return; }
        if (a.startsWith('accept:')) { b.disabled = true; const id = a.slice(7); const r = await api.call('isl_duel_accept', { duel: id, name: myName() });
          if (r?.ok) { Object.assign(duel, { id, side: 'b', stake: r.stake, status: 'live', opp: r.red || '', t: performance.now(), pendingResult:null, settleProof:ctx.directOwnerProof?.()||null }); ui.close(); toPit(); say(`⚔ PRIZE FIGHT vs ${esc(r.red)}<small>pot ${gfmt(C.duelPot(r.stake))} · KO them!</small>`, 2600); } else say(why(r)); await pullBoard(true); if (ui.isOpen) ui.draw(); return; }
        if (a.startsWith('bet:')) { const [, id, side] = a.split(':'); const amt = +(body.querySelector('#mm-bet')?.value || 50); b.disabled = true;
          const r = await api.call('isl_bet', { duel: id, side, amount: amt, name: myName() }); if (r?.ok) say(`🎲 BET ${gfmt(amt)} ON ${side === 'r' ? '🔴 RED' : '🔵 BLUE'}`); else say(why(r)); await pullBoard(true); ui.draw(); return; } } };
  }
  function openColiseum() { cTab = 'fights'; ui.open(coliView()); pullBoard(true).then(() => ui.view && ui.draw()); }
  function toPit() { try { const w = W(), x = 351 + (duel.side === 'r' ? -6 : 6), z = 121; w.x = x; w.z = z; w.y = G(x, z); w.yaw = w.camYaw = duel.side === 'r' ? Math.PI / 2 : -Math.PI / 2; walker.snapCam?.(); } catch {} }
  function duelSettlementNotice(r,result){
    // Terminal replays or a different captain settling do not confirm new
    // caller money. The actual credited value may be zero at the wallet cap.
    const paid=Number.isInteger(r.credited)?r.credited:Number.isInteger(r.delta)&&r.gold!=null?r.delta:null;
    const suffix=paid===null?' · SETTLED':paid>0?' · +'+gfmt(paid):' · WALLET FULL';
    if(r.status==='cancelled'||result==='cancel')return '⚔ FIGHT CANCELLED'+suffix;
    if(r.you_won===true||r.you_won==null&&!r.settled&&result==='won')return '🏆 PRIZE FIGHT WON'+suffix;
    if(r.you_won===false||!r.settled&&result==='lost')return '💀 PRIZE FIGHT LOST<small>better luck in the pit</small>';
    return '⚔ FIGHT SETTLED';
  }
  async function settleDuel(result) {
    if(!duel.id||duel.settling||duel.settleProof&&!duel.settleProof())return;
    const id=duel.id;duel.settleProof??=ctx.directOwnerProof?.()||null;duel.settling=true;duel.settlingId=id;
    let r;try{r=await api.call('isl_duel_settle',{duel:id,result});}catch{r=null;}finally{if(duel.settlingId===id){duel.settling=false;duel.settlingId=null;}}
    if(duel.id!==id||duel.settleProof&&!duel.settleProof())return;
    if(!r?.ok&&r?.error==='settlement payment pending'&&(r.pending===true||r.status===409)){
      duel.pendingResult=result;say('⚔ SETTLEMENT PENDING<small>Retrying safely; no payment confirmed yet.</small>',2600);return;
    }
    if(!r?.ok&&/confirm/.test(String(r?.error||''))){duel.pendingResult=null;say(`⚔ KO!<small>waiting for ${esc(duel.opp)}'s side to confirm · unconfirmed fights refund after 10 min</small>`,2600);return;}
    if(r?.ok){say(duelSettlementNotice(r,result),3000);duel.id=null;duel.status='';duel.pendingResult=null;pullBoard(true);}
  }
  let creditSince = 0;
  async function pollDuel() { // the challenger arrived / your bets + wins landed (credits since last poll)
    if (api.live !== true) return; await pullBoard(true);
    if (duel.id) { const d = board.duels.find(x => x.id === duel.id); if (d && d.status === 'live' && duel.status !== 'live') { duel.status = 'live'; duel.opp = duel.side === 'r' ? d.blue : d.red; toPit(); say(`⚔ ${esc(duel.opp)} ACCEPTED YOUR FIGHT<small>pot ${gfmt(C.duelPot(duel.stake))} · KO them in the pit!</small>`, 3000); }
      if (d && d.status === 'done') { duel.id = null; duel.status = ''; duel.pendingResult=null; }
      else if(d&&d.status==='live'&&duel.pendingResult)await settleDuel(duel.pendingResult);
      else if (d && d.status === 'live' && (d.live_s | 0) > 605) { const r = await api.call('isl_duel_settle', { duel: d.id, result: 'cancel' }); if (r?.ok) { say(duelSettlementNotice(r,'cancel'), 2400); duel.id = null; duel.status = ''; duel.pendingResult=null; } } /* [review fix 3] timeout refund */ if (!d && performance.now() - duel.t > 15 * 60e3) {duel.id = null;duel.pendingResult=null;} }
    const st = await api.call('isl_state', { since: creditSince }); if (!st?.ok || st.practice) return;
    const cr = (st.credits || []).filter(c => c.delta > 0&&Number(c.id)>creditSince); if (creditSince) for (const c of cr) say(`🪙 +${gfmt(c.delta)} · ${String(c.kind).replace('_', ' ').toUpperCase()}${st.accountSync?' · SYNCING BALANCE':''}`, 2400);
    // Ordinary account reads have no absolute balance. Canonical acct_sync
    // carries drift; never rebase this device's snapshot from async credits.
    if (creditSince && cr.length && st.gold != null&&!st.accountSync) { try { ctx.pvp?.()?.serverGold?.(st.gold, { rev: st.rev, owner: !!st.owner }); } catch {} }
    creditSince=Math.max(creditSince,Number(st.last_id)||0);
  }
  // Direct receipt recovery is opt-in for verified guest/wallet/owner
  // saves. Ordinary nonowner accounts still use their existing path.
  const objectiveRewardMode=()=>ctx.directObjectiveReady?ctx.directObjectiveReady():false;
  let haulPayment=null,wavePayment=null;
  let recoveryAt=0;
  async function servicePayment(job,force=false){
    if(!job||job.busy||job.done||(!force&&performance.now()<job.next)||(force&&job.lastAttempt!=null&&performance.now()-job.lastAttempt<750))return;
    job.busy=true;job.lastAttempt=performance.now();job.next=job.lastAttempt+5000;
    let result;try{result=await job.payment.attempt();}catch{result={state:'pending',error:'payment unavailable'};}
    job.busy=false;
    if(!result||!['pending','paid','terminal'].includes(result.state))result={state:'pending',error:'payment unavailable'};
    if(result.state==='pending'){job.error=result.error||'payment pending';say(job.label+' · PAYMENT PENDING<small>Retrying safely; no payment confirmed yet.</small>',2200);return;}
    job.done=true;job.finish(result);
  }
  // ---- the Skeleton Horde ----
  const horde = { on: false, run: '', wave: 0, next: 0, kills: 0, paid: 0, cool: 0, xpWave: null };
  function startHorde() {
    if(wavePayment){servicePayment(wavePayment,true);return;}
    const rewardMode=objectiveRewardMode();
    if(rewardMode!==false&&rewardMode!==true){say('PAYMENT STATUS UNAVAILABLE<small>Retry the Fight Master shortly.</small>');return;}
    if (horde.on) return; const now = performance.now() / 1000; if (now < horde.cool) { say(`THE GONG IS STILL RINGING · ${Math.ceil(horde.cool - now)}s`); return; }
    if ((api.st.hordeRuns | 0) >= C.HORDE.runsPerDay) { say('THE HORDE IS SPENT FOR TODAY'); return; }
    const start=hordeArena.start(); if(!start){say('THE ARENA FLOOR IS BLOCKED');return;}
    Object.assign(horde, { on: true, run: rid('horde'), wave: 0, next: now + 3, kills: 0, paid: 0, rewardMode,ownerProof:ctx.directOwnerProof?.()||null }); hordeRing.visible = true;
    api.st.hordeRuns = (api.st.hordeRuns | 0) + 1; api.save(); fm.userData.gong.rotation.z = 0.4; try { sfx?.cannon?.(0.25); } catch {}
    const w = W(), [x,z] = start; w.x = x; w.z = z; w.y = G(x, z); walker.snapCam?.(); if (battle?.setStance && !(battle.stance > 0)) try { battle.setStance(1, true); } catch {}
    say('🔔 THE PILLY HORDE RISES<small>5 waves · stay within the glowing sand boundary</small>', 2600);
  }
  function spawnWave(n) {
    const w=C.HORDE.waves[n-1], used=[], ratio=Math.random()*Math.PI*2, home=hordeArena.centre;
    const slots=Array.from({length:w.n},(_,i)=>['gladiator',w.hp,ratio+i*2*Math.PI/w.n]);
    if(w.cap)slots.push(['captain',C.HORDE.captainHp,ratio+Math.PI/w.n]);
    // Prepare every position before spawning; the award path must never
    // treat a missing or partially spawned wave as a clear.
    for(const [kind,,a] of slots){
      const legacy=kind==='captain'?[home[0],home[1]-SITES.horde.r+1.2]:[home[0]+Math.cos(a)*(SITES.horde.r-1),home[1]+Math.sin(a)*(SITES.horde.r-1)];
      const p=hordeArena.full?hordeArena.spawn(a,used):legacy;
      if(!p)return false;used.push(p);
    }
    const proof = { expected: slots.length, defeated: 0 };
    const onDefeat = () => { proof.defeated++; };
    horde.xpWave = proof;
    slots.forEach(([kind,hp],i)=>pve.spawn(kind,...used[i],{tag:'horde',hp,home,leash:hordeArena.full?67:30,aggro:hordeArena.full?125:40,onDefeat}));
    return true;
  }
  async function payWave(n, fought) {
    const voyage=captureVoyage(); const run=horde.run;
    if(horde.ownerProof&&!horde.ownerProof()){endHorde(false,'captain changed');return;}
    if(horde.rewardMode!==false){
      const payment=fought&&horde.rewardMode===true&&horde.ownerProof?.()?ctx.directObjective?.({action:'isl_horde',run,wave:n,voyage}):null;
      if(!payment){endHorde(false,'wave payout could not be confirmed');return;}
      const job={payment,run,n,next:0,busy:false,done:false,label:'WAVE '+n,finish(result){
        if(wavePayment!==job)return;wavePayment=null;
        if(result.state!=='paid'){if(horde.on&&horde.run===run)endHorde(false,'wave was not paid');if(result.error!=='identity_changed')say(why({error:result.error}));return;}
        const r=result.receipt,g=r.credited|0;
        if(horde.run===run)horde.paid+=g;
        let xp=0;try{xp=deviceXp.completeHordeWave(run,n);}catch{}
        if(horde.on&&horde.run===run){if(n>=5)endHorde(true);else horde.next=performance.now()/1000+12.5;}
        say('💀 WAVE '+n+' CLEARED · '+(g?'+'+gfmt(g):'WALLET FULL')+(xp?' · +'+xp+' device XP':''),2600);
      }};
      wavePayment=job;return servicePayment(job,true);
    }
    const r = await api.call('isl_horde', { run, wave: n });
    if (r?.ok) {
      const g = r.delta | 0; horde.paid += g;
      if (fought && !r.practice && !r.retry && n>=1 && g>0) voyage('wave');
      // Keep old payout untouched; only a fresh server receipt after the actual enemies fell earns local XP.
      const xp = fought && !r.practice && !r.retry && g > 0 ? deviceXp.completeHordeWave(run, n) : 0;
      say(`💀 WAVE ${n} CLEARED · +${gfmt(g)}${xp ? ` · +${xp} device XP` : ''}${n === 5 ? '<small>🏆 HORDE CHAMPION!</small>' : `<small>wave ${n + 1} in 12s</small>`}`, 2600);
    } else say(`WAVE ${n} CLEARED<small>${why(r)}</small>`);
  }
  function endHorde(won, msg) { if (!horde.on) return; horde.on = false; horde.xpWave = null; hordeRing.visible = false; pve.clear('horde'); horde.cool = performance.now() / 1000 + (C.MM_FAST ? 5 : C.HORDE.cooldownS); fm.userData.gong.rotation.z = 0;
    if (!won) say(`☠ HORDE OVER · ${msg}<small>you kept ${gfmt(horde.paid)}</small>`, 2800); }
  function tickHorde() { if (!horde.on) return; const now = performance.now() / 1000, w = W();
    hordeRing.material.opacity=.91+.09*Math.sin(now*1.9);
    if (!hordeArena.legal(w.x,w.z,w.y)) { endHorde(false, 'you left the arena floor'); return; }
    if(wavePayment?.run===horde.run)return;
    const al = pve.alive('horde').length;
    if (horde.wave > 0 && al === 0 && horde.next === 0) {
      const n = horde.wave, proof = horde.xpWave;
      const fought = walkerOn() && !(battle?.me?.down > 0) && !houses?.inHouse && !!proof && proof.defeated === proof.expected;
      horde.xpWave = null; payWave(n, fought);
      if(wavePayment?.run===horde.run||!horde.on)return;
      if (n >= 5) { endHorde(true); return; } horde.next = now + 12.5;
    }
    if (horde.next && now >= horde.next) { horde.next = 0; horde.wave++; if(!spawnWave(horde.wave)){endHorde(false,'the arena floor is blocked');return;} say(`💀 WAVE ${horde.wave}/5${C.HORDE.waves[horde.wave - 1].cap ? '<small>a CURSED CAPTAIN leads them</small>' : ''}`, 1600); }
  }

  // ======================= 3. SMUGGLER CRATE RUNS =======================
  let carry = null; // { tier, route, to, run, t0, pvpM, lx, lz, buyer }
  function crateView(from) {
    return { html: () => `<h2>📦 SMUGGLER CRATES</h2><div class="mm-sub">${SITES.crates[from].name} · carry it to the Harbor Fence · 80% speed · weapons and ziplines disabled · drop it if you're KO'd</div>${practiceNote()}`
      + ROUTES.filter(r => r.from === from).map(r => { const b = SITES.buyers[r.to], d = Math.round(Math.hypot(b.x - SITES.crates[from].x, b.z - SITES.crates[from].z));
        return `<div class="mm-row"><div class="ic">${r.tier === 'cutthroat' ? '☠️' : '📦'}</div><div class="tx">${C.CRATE.tiers[r.tier].name}<small>→ ${b.name} · ${d} m${r.tier === 'cutthroat' ? ` · ${C.CRATE.tiers.cutthroat.pvpMeters} m+ through PvP ground or it pays ${gfmt(C.crateGold('standard'))}` : ''}</small></div><div class="g">${gfmt(C.crateGold(r.tier))}</div><button class="mm-btn ${r.tier === 'cutthroat' ? 'red' : ''}" data-a="take:${r.id}" ${carry||haulPayment ? 'disabled' : ''}>HAUL</button></div>`; }).join('')
      + `<div class="mm-note">${(api.st.crates | 0)}/${C.CRATE.perDay} paid hauls today</div>`,
      act: (a) => { if (a.startsWith('take:')) { const r = ROUTES.find(x => x.id === a.slice(5)); ui.close(); const w = W(), s = SITES.crates[from]; if (walkerOn() && !houses?.inHouse && !w.freeSwimming && !(battle?.me?.down > 0) && Math.hypot(w.x-s.x,w.z-s.z) <= C.SMUGGLER_DOOR.r && Math.abs(w.y-G(s.x,s.z)) < 2.3) takeCrate(r); else say('RETURN TO THE WINDMILL DOOR'); } } };
  }
  function takeCrate(r, from = null) {
    if (carry || haulPayment || !r || from?.ownerProof&&!from.ownerProof()) return false; const rewardMode=from?.rewardMode??objectiveRewardMode();
    if(rewardMode!==false&&rewardMode!==true){if(!from)say('PAYMENT STATUS UNAVAILABLE<small>Retry shortly.</small>');return false;}
    const b = SITES.buyers[r.to]; const w = W();
    carry = { tier: r.tier, route: r.id, to: r.to, run: from?.run || rid('crate'), t0: performance.now(), pvpM: from?.pvpM || 0, lx: w.x, lz: w.z, buyer: b.name, rewardMode,ownerProof:from?.ownerProof||ctx.directOwnerProof?.()||null };
    pirate.object.add(myCrate); myCrate.visible = true; pirate.object.userData.smugglerCarry = true; w.carryK = C.CRATE.speedK; w.noZipline = true; buyerMk[r.to].ring.visible = buyerMk[r.to].beacon.visible = true;
    say(`📦 CONTRABAND ABOARD<small>deliver to the ${b.name}</small>`, 2200);return true;
  }
  function stopCarry() { const w = W(); if (carry) { buyerMk[carry.to].ring.visible = buyerMk[carry.to].beacon.visible = false; } carry = null; pirate.object.userData.smugglerCarry = false; myCrate.visible = false; myCrate.removeFromParent(); w.carryK = 0; w.noZipline = false; }
  function dropCrate(why2) { if (!carry) return; const w = W(); const key = 'me:' + carry.run; const o = P.crateMesh(1); put(o, w.x + 0.6, w.z + 0.6); const lb = P.label('☠ LOOT CRATE'); lb.position.y = 1.4; o.add(lb);
    drops.set(key, { o, x: w.x + 0.6, z: w.z + 0.6, tier: carry.tier, route: carry.route, run: carry.run, pvpM: carry.pvpM, rewardMode:carry.rewardMode, ownerProof:carry.ownerProof, until: performance.now() + C.CRATE.dropS * 1000, mine: true });
    stopCarry(); if (why2 === 'ko') say('📦 YOUR CRATE DROPPED<small>anyone can loot it for 3 minutes</small>', 2400); }
  function returnUnpaidCrate(original){
    const route=ROUTES.find(x=>x.id===original.route);if(!route)return;
    const site=SITES.buyers[original.to],w=W();
    if(walkerOn()&&!carry&&!houses?.inHouse&&!(battle?.me?.down>0)&&Math.hypot(w.x-site.x,w.z-site.z)<=C.CRATE.deliverR&&Math.abs(w.y-(site.y??G(site.x,site.z)))<2.5){
      if(takeCrate(route,{run:original.run,pvpM:original.pvpM,rewardMode:original.rewardMode,ownerProof:original.ownerProof}))return;
    }
    const key='me:'+original.run,o=P.crateMesh(1);put(o,site.x,site.z);const lb=P.label('☠ LOOT CRATE');lb.position.y=1.4;o.add(lb);
    drops.set(key,{o,x:site.x,z:site.z,tier:original.tier,route:original.route,run:original.run,pvpM:original.pvpM,rewardMode:original.rewardMode,ownerProof:original.ownerProof,until:performance.now()+C.CRATE.dropS*1000,mine:true});
  }
  async function deliver(to) {
    if(haulPayment){
      if(haulPayment.to===to)await servicePayment(haulPayment,true);
      else say('CONTRABAND PAYMENT PENDING<small>Finish the existing delivery before starting another.</small>');
      return;
    }
    if (!carry || carry.to !== to) { say(carry ? `THE ${SITES.buyers[to].name.toUpperCase()} DOESN'T WANT THIS ONE<small>take it to the ${carry.buyer}</small>` : `${SITES.buyers[to].name.toUpperCase()}<small>bring a smuggler crate here</small>`); return; }
    const w = W(), site = SITES.buyers[to];
    if (!walkerOn() || houses?.inHouse || battle?.me?.down > 0 || Math.hypot(w.x-site.x,w.z-site.z)>C.CRATE.deliverR || Math.abs(w.y-(site.y ?? G(site.x,site.z)))>=2.5) { say('RETURN TO THE HARBOR FENCE COUNTER'); return; }
    const tier = carry.tier === 'cutthroat' && carry.pvpM < C.CRATE.tiers.cutthroat.pvpMeters ? 'standard' : carry.tier; const run = carry.run;
    if(carry.ownerProof&&!carry.ownerProof()){stopCarry();return;}
    if(carry.rewardMode!==false){
      const voyage=captureVoyage();
      const payment=carry.rewardMode===true&&carry.ownerProof?.()?ctx.directObjective?.({action:'isl_crate',run,tier,voyage}):null;
      if(!payment){say('PAYMENT SYNCHRONIZATION PENDING<small>Keep the crate and retry the fence later.</small>');return;}
      const original={...carry};
      const job={payment,to,run,next:0,busy:false,done:false,label:'CONTRABAND',finish(result){
        if(haulPayment!==job)return;haulPayment=null;
        if(result.state!=='paid'){
          // Restore only a definite pre-payment refusal; an old/replayed
          // receipt or identity switch must never create a second crate.
          if(payment.sameOwner()&&!payment.hasReceipt&&/^(daily cap|no save yet|closed)$/.test(String(result.error)))returnUnpaidCrate(original);
          if(result.error!=='identity_changed')say(why({error:result.error}));return;
        }
        const r=result.receipt,g=r.credited|0;api.st.crates=(api.st.crates|0)+1;api.save();if(payment.sameOwner())api.onKill('salvage',()=>payment.sameOwner());
        say('📦 DELIVERED · '+(g?'+'+gfmt(g):'WALLET FULL'),2400);
      }};
      stopCarry();haulPayment=job;return servicePayment(job,true);
    }
    stopCarry();
    const voyage=captureVoyage(),contractOwner=ctx.directOwnerProof?.()||(()=>true); const r = await api.call('isl_crate', { tier, run }); if (r?.ok) { if (!r.practice && !r.retry && Number(r.delta)>0) { voyage('haul'); } api.st.crates = (api.st.crates | 0) + (r.retry ? 0 : (r.practice ? 0 : 1)); api.save(); if(!r.practice&&!r.retry)api.onKill('salvage',contractOwner); say(`📦 DELIVERED · +${gfmt(r.delta || C.crateGold(tier))}`, 2400); } else say(why(r)); }
  function tickCrate(dt) { if (!carry) return; const w = W(); const d = Math.hypot(w.x - carry.lx, w.z - carry.lz); if (d < 30 && !ctx.insideSafe?.(w.x, w.z)) carry.pvpM += d; carry.lx = w.x; carry.lz = w.z;
    if (w.ride || w.swim || w.body?.swim) { if (w.body?.swim) { dropCrate('water'); say('📦 THE CRATE SANK TO THE SHALLOWS<small>wade back and grab it</small>'); } } }
  // the crate others see: in your hands (1) or dropped (2) — netState mc: [state, x, z, tier 0/1, run]
  function netState() { if (carry) return { mc: [1, 0, 0, carry.tier === 'cutthroat' ? 1 : 0, carry.run.slice(-10)] }; const d = [...drops.values()].find(x => x.mine && x.until > performance.now()); return d ? { mc: [2, Math.round(d.x * 10) / 10, Math.round(d.z * 10) / 10, d.tier === 'cutthroat' ? 1 : 0, d.run.slice(-10)] } : {}; }
  const taken = new Set();
  function syncPeerCrates() {
    for (const [id, p] of fnet?.peers || []) {
      let pc = peerCr.get(id);
      if (p.pirate.object.userData.smugglerCarry) { if (!pc) { pc = P.carriedCrate(); peerCr.set(id,pc); } if (pc.parent !== p.pirate.object) p.pirate.object.add(pc); pc.visible = true; }
      else if (pc) pc.visible = false;
    }
    for (const [id,pc] of peerCr) if (!fnet?.peers?.has(id)) { pc.removeFromParent(); peerCr.delete(id); }
  }
  function onPeer(m) { if (!m || typeof m.i !== 'string') return; const p = fnet?.peers?.get(m.i); const mc = Array.isArray(m.mc) && m.mc.length === 5 ? m.mc : null;
    if (p) p.pirate.object.userData.smugglerCarry = mc?.[0] === 1;
    // their crate in their hands
    let pc = peerCr.get(m.i); if (mc && mc[0] === 1 && p?.pirate?.object) { if (!pc) { pc = P.carriedCrate(); peerCr.set(m.i, pc); } if (pc.parent !== p.pirate.object) p.pirate.object.add(pc); pc.visible = true;
      for (const [k, d] of drops) if (d.mine && k.endsWith(String(mc[4]))) { root.remove(d.o); drops.delete(k); say('📦 A PIRATE TOOK YOUR DROPPED CRATE'); } }
    else if (pc) pc.visible = false;
    const key = 'p:' + m.i; const ex = drops.get(key);
    if (mc && mc[0] === 2 && Number.isFinite(+mc[1]) && Number.isFinite(+mc[2]) && !taken.has(String(mc[4]))) { if (!ex) { const o = P.crateMesh(1); put(o, +mc[1], +mc[2]); const lb = P.label('☠ LOOT CRATE'); lb.position.y = 1.4; o.add(lb);
      drops.set(key, { o, x: +mc[1], z: +mc[2], tier: mc[3] ? 'cutthroat' : 'standard', run: String(mc[4]), until: performance.now() + 10000, peer: m.i }); } else ex.until = performance.now() + 10000; }
    else if (ex) { root.remove(ex.o); drops.delete(key); } }
  function tickDrops() { const now = performance.now(), w = W(); for (const [k, d] of drops) { if (now > d.until) { root.remove(d.o); drops.delete(k); continue; } d.o.rotation.y += 0.01;
      if (!carry && !haulPayment && !w.freeSwimming && walkerOn() && Math.hypot(w.x - d.x, w.z - d.z) < C.CRATE.pickR) {
        const from = d.mine ? (d.route ? ROUTES.find(r => r.id === d.route) : null) : null; const route = from || ROUTES.find(r => r.tier === d.tier) || ROUTES[0];
        if(!takeCrate(route, { run: d.mine ? d.run : rid('loot'), pvpM: d.pvpM || 0, ...(d.mine?{rewardMode:d.rewardMode,ownerProof:d.ownerProof}:{}) }))continue;
        root.remove(d.o); drops.delete(k); if(d.peer)taken.add(d.run);say(`📦 LOOTED A CONTRABAND CRATE<small>deliver to the ${SITES.buyers[route.to].name}</small>`); } } }

  // ======================= 4. CRAB POTS / MINING =======================
  // crab pots
  const potKey = (id) => `crab:${id}`;
  async function usePot(p) { const t = api.timers()[potKey(p.id)];
    if (!t) { const r = await api.call('isl_timer_start', { kind: 'crab', slot: p.id }); if (r?.ok) { if (!r.practice) api.st.timers[potKey(p.id)] = { t0: Date.parse(r.started_at) || Date.now(), meta: {} }; api.save(); say(`🦀 POT SET<small>haul it in ${C.fmtClock(C.CRAB.fillS)}</small>`); } else say(why(r)); return; }
    const s = C.potState(t.t0, Date.now()); if (!s.full) { say(`🦀 SOAKING · ${C.fmtClock(s.left)}`); return; }
    const contractOwner=ctx.directOwnerProof?.()||(()=>true),r = await api.call('isl_timer_finish', { kind: 'crab', slot: p.id }); if (r?.ok) { if (!r.practice) delete api.st.timers[potKey(p.id)]; api.save(); if(!r.practice&&!r.retry)api.onKill('salvage',contractOwner); say(`🦀 HAULED ${itemsTxt(r.items)}<small>sell at the Fish Market</small>`, 2600, awardedCrewCue('pots', r)); refreshInv(); } else say(why(r)); }
  // mining
  let swinging = 0;
  async function mineAt(m) { m=mineM[m?.id]?.site; const w=W(); if (swinging > 0||!m||Math.hypot(w.x-m.x,w.z-m.z)>2.6||(m.nativeOre&&Math.abs(w.y-m.scopeFloor)>m.yReach)) return; swinging = C.MINE.swingS; try { pirate.emote?.(4); const motion=pirate.object?.userData?.emote; if(motion?.e===4)motion.mine=true; } catch {} try { sfx?.hit?.(0.6); } catch {}
    const contractOwner=ctx.directOwnerProof?.()||(()=>true),r = await api.call('isl_gather', { src: 'mine', spot: m.id, kind: m.kind });
    if (r?.ok) { if(!r.practice&&!r.retry)api.onKill('salvage',contractOwner); const left = r.left ?? null; mineM[m.id].o?.userData.setCharges(left ?? 2); say(`⛏️ ${itemsTxt(r.items)}${left != null ? `<small>${left} swing${left === 1 ? '' : 's'} left in this vein</small>` : ''}`, 1800); refreshInv(); }
    else { if (/deplet|mined out|empty/i.test(String(r?.error))) mineM[m.id].o?.userData.setCharges(0); say(why(r)); } }

  // ======================= 5. COTTAGE SPICE PLOTS + COPPER STILL + RUM STALL =======================
  const owns = (cid) => { try { return !!houses?.owned?.[cid] || !!ctx.isOwner?.(); } catch { return false; } };
  async function usePlot(cid) {
    if (!owns(cid)) { say('🌱 SPICE PLOT<small>Own this cottage to grow cane and spices for reserve rum.</small>', 2800); return; }
    const t = api.timers()[`plot:${cid}`];
    if (!t) { const r = await api.call('isl_timer_start', { kind: 'plot', slot: cid }); if (r?.ok) { if (!r.practice) api.st.timers[`plot:${cid}`] = { t0: Date.parse(r.started_at) || Date.now(), meta: {} }; api.save(); labels(); say(`🌱 CANE + SPICES PLANTED<small>Ready in ${C.fmtClock(C.PLOT.growS)}. Check back at this plot.</small>`); } else say(why(r)); return; }
    const s = C.plotStage(t.t0, Date.now());
    if (!s.ready) { say(`🌱 ${C.PLOT.stages[s.stage].toUpperCase()}<small>Harvest in ${C.fmtClock(s.left)}.</small>`); return; }
    const r = await api.call('isl_timer_finish', { kind: 'plot', slot: cid }); if (r?.ok) { if (!r.practice) delete api.st.timers[`plot:${cid}`]; api.save(); labels(); say(`🎋 HARVESTED ${itemsTxt(r.items)}<small>Take your harvest to Gallows Rum Works.</small>`, 3300); refreshInv(); } else say(why(r));
  }
  const stillOut = (t) => t?.meta?.out || C.stillOutput(!!t?.meta?.homegrown);
  const stillBusy = new Set(), stillStatus = new Map();
  const rumPath = (stage) => '<ol class="mm-rum-path" aria-label="Rum business steps">' + ['Ingredients', 'Brew', 'Bottle', 'Sell'].map((name,i) => `<li class="${i<stage?'done':''}" ${i===stage?'aria-current="step"':''}><b>${i<stage?'✓':i+1}</b>${name}</li>`).join('') + '</ol>';
  const rumLine = (label) => label ? `<div class="mm-rum-feedback" role="status">${label}</div>` : '';
  const rumIcon = (id, icon) => itemIconHtml({ kind:'island', ...ISLAND_GOODS[id] }, icon, islKey(id));
  function rumFailure(r, fallback) {
    const mapped = WHYS[String(r?.error || '')];
    return mapped || (r?.error === 'busy' ? 'The still already has a batch. Check its status again.'
      : r?.error === 'no goods' || r?.error === 'not enough items' ? 'Not enough goods in the bag. Check your inventory.'
      : fallback);
  }
  const orders = () => C.rumOrders(owns, api.timers());
  const orderName = id => esc(houses?.cottages?.().find(c => c.id === id)?.name || id);
  const atWorks = () => {
    const w = W();
    return C.atRumWorks(works, w, walkerOn(), !!houses?.inHouse, battle?.me?.down > 0, G);
  };
  function voyageRum(){return ['brew','delivery'].includes(ctx.voyageLeg?.());}
  function rumDestination(){return voyageRum()?'the rear bar at the Gilded Kraken':'Harbor Rum Imports on Hill Street';}
  function visitWorks() {
    if (!atWorks()) return;
    const first = orders()[0];
    if (first) return ui.open(stillView(first.id));
    ui.open({
      works: true,
      html: () => `<section class="mm-rum"><h2>Gallows Rum Works</h2>
        <div class="mm-sub">Each cottage has a place at this copper still.</div>
        <div class="mm-row"><div class="tx"><strong>Get a cottage on Lantern Lane</strong>
        <small>Once you own a cottage, bring its ingredients here to brew and bottle your batch.</small></div></div>
        <div class="mm-row"><div class="tx"><strong>Choose a recipe</strong>
        <small>Buy mash for ${gfmt(C.STILL.mashGold)} or bring ${C.STILL.need.island_cane} cane and ${C.STILL.need.island_spices} spice from your garden for Reserve.</small></div></div>
        <div class="mm-note">After ${C.fmtClock(C.STILL.brewS)}, bottle your rum and take it to ${rumDestination()}.</div></section>`,
    });
  }
  function stillView(cid) {
    const key = `still:${cid}`, state = () => C.stillState(api.timers()[key]?.t0, Date.now());
    let shownClock = '';
    const stamp = s => `${s.phase}:${s.phase==='brewing'?Math.ceil(s.left):''}`;
    const view = {
      works: true,
      stillClock: () => stamp(state()) !== shownClock,
      html: () => {
        const t=api.timers()[key], s=state(), busy=stillBusy.has(cid), cane=api.qty('island_cane'), sp=api.qty('island_spices');
        shownClock=stamp(s);
        const need=C.STILL.need, dc=Math.max(0,need.island_cane-cane), ds=Math.max(0,need.island_spices-sp);
        let h = `<section class="mm-rum"><h2>Gallows Rum Works</h2><div class="mm-sub">${C.STILL.bottles} bottles per batch · ${C.fmtClock(C.STILL.brewS)} to brew</div>${rumPath(s.phase==='idle'?0:s.phase==='brewing'?1:2)}${practiceNote()}`;
        {
          const others = orders().filter(o => o.id !== cid);
          h += `<div class="mm-rum-feedback">Production order for ${orderName(cid)}. Brew and bottle here at the works.</div>`;
          if (others.length) h += '<div class="mm-rum-actions">' + others.map(o =>
            `<button class="mm-btn" data-a="switch:${o.id}">${orderName(o.id)} · ${o.phase}</button>`
          ).join('') + '</div>';
        }
        h += rumLine(busy ? 'Waiting for the still…' : stillStatus.get(cid));
        if (s.phase === 'idle') {
          const ingredient = (id,label,have,required) => `<div class="mm-ingredient ${have>=required?'ready':'missing'}"><span class="ic">${rumIcon(id,'🌿')}</span><div><strong>${label}</strong><small>${have} / ${required} in bag</small><span class="mm-ing-status">${have>=required?'Ready':'Need '+(required-have)+' more'}</span></div></div>`;
          h += '<h3 class="mm-rum-label">Ingredients for Reserve rum</h3><div class="mm-ingredients">' + ingredient('island_cane','Sugar cane',cane,need.island_cane) + ingredient('island_spices','Spices',sp,need.island_spices) + '</div>';
          h += '<h3 class="mm-rum-label">Choose your batch</h3>';
          const recipe = (id, icon, note, action, btn, allowed) => `<div class="mm-row mm-recipe"><div class="ic">${rumIcon(id,icon)}</div><div class="tx"><strong>${ISLAND_GOODS[id].name}</strong><small>${note}</small><span class="mm-yield">${C.STILL.bottles} bottles · ${C.fmtClock(C.STILL.brewS)} brewing</span><small>${gfmt(ISLAND_GOODS[id].sell.rum)} per bottle at Rum Imports</small></div><button class="mm-btn ${action==='home'?'grn':''}" data-a="${action}" ${busy||!allowed?'disabled':''}>${btn}</button></div>`;
          h += recipe('cottage_spiced_rum','🍾',`Buy a ready-made mash · ${gfmt(C.STILL.mashGold)} per batch`,'mash',`Brew · ${gfmt(C.STILL.mashGold)}`,true)
            + recipe('reserve_spiced_rum','🥃',`Cane ${cane}/${need.island_cane} · spices ${sp}/${need.island_spices}`,'home','Brew Reserve',!dc&&!ds);
          if (dc || ds) h += `<div class="mm-note">For Reserve, harvest ${[dc?`${dc} more cane`:'',ds?`${ds} more spice`:''].filter(Boolean).join(' and ')} from the cottage plot.</div>`;
        } else if (s.phase === 'brewing') {
          const name=ISLAND_GOODS[stillOut(t)]?.name || 'Rum';
          const pct=Math.max(0,Math.min(100,Math.round(s.frac*100)));
          h += `<div class="mm-row"><div class="ic">🔥</div><div class="tx"><strong>${name} is brewing</strong><span class="mm-countdown">${C.fmtClock(s.left)} left</span><small>${pct}% brewed · ${C.STILL.bottles} bottles when complete</small><div class="mm-bar" role="progressbar" aria-label="Brewing progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div></div></div>`;
        } else {
          h += `<div class="mm-row"><div class="ic">${rumIcon(stillOut(t),'🍾')}</div><div class="tx"><strong>${C.STILL.bottles} × ${ISLAND_GOODS[stillOut(t)]?.name || 'Rum'} ready</strong><span class="mm-ing-status">Batch complete</span><small>Bottling puts the finished rum into your bag.</small></div><button class="mm-btn grn" data-a="collect" ${busy?'disabled':''}>Bottle batch</button></div>`;
        }
        return h + `<div class="mm-note">Finished bottles go to your inventory. Take them to ${rumDestination()} to sell.</div></section>`;
      },
      act: async (a) => {
        if (!atWorks()) return ui.close();
        if (a.startsWith('switch:')) {
          const next = orders().find(o => a === 'switch:' + o.id);
          if (next) ui.open(stillView(next.id));
          return;
        }
        const {phase}=state(), homegrown=a==='home';
        if (stillBusy.has(cid) || !owns(cid)) return;
        if (a==='collect' ? phase!=='ready' : phase!=='idle' || (a!=='home' && a!=='mash')) return;
        if (homegrown && Object.entries(C.STILL.need).some(([id,n])=>api.qty(id)<n)) { ui.draw(); return; }
        stillBusy.add(cid); stillStatus.delete(cid); ui.draw();
        try {
          const voyage=captureVoyage(); const r=a==='collect' ? await api.call('isl_timer_finish',{kind:'still',slot:cid}) : await api.call('isl_timer_start',{kind:'still',slot:cid,homegrown});
          if (r?.ok && a==='collect') {
            if (!r.practice && !r.retry) voyage('bottled');
            if (!r.practice) delete api.st.timers[key];
            api.save(); say(`🥃 BOTTLED ${itemsTxt(r.items)}<small>sell at ${rumDestination()}</small>`,2600); refreshInv();
            stillStatus.set(cid,`Batch bottled. Check your bag, then visit ${rumDestination()}.`);
          } else if (r?.ok) {
            if (!r.practice) api.st.timers[key]={t0:Date.parse(r.started_at)||Date.now(),meta:{homegrown}};
            else if (r.goods) api.takeGoods(r);
            api.save(); say('🔥 THE STILL IS BUBBLING');
          } else { stillStatus.set(cid,rumFailure(r,'The still did not confirm that action. Check its status before trying again.')); say(why(r)); }
        } catch { stillStatus.set(cid,'The still did not confirm that action. Check its status before trying again.'); }
        finally { stillBusy.delete(cid); if (ui.view?.stillClock) ui.draw(); }
      },
    };
    return view;
  }
  globalThis.PFP_MM = {
    valleyPhase: () => orders()[0]?.phase || 'idle',
  };
  const inventoryName = () => String(ctx.pvp?.()?.name || 'me').toLowerCase();
  const counter = createRumCounter({ ui, api, who: inventoryName, balance: () => game?.gold, sell });
  // The inventory merchants and both rum counters share one island goods sale path.
  let selling = false;
  async function sell(id, n, shop) {
    const item = islKey(id), price = islPrice(item, shop), name = inventoryName();
    if (selling) return { ok:false, error:'busy' };
    if (!Number.isInteger(n) || n < 1 || n > 999 || !price) return { ok:false, error:'bad request' };
    if (getPackPreferences(name).locks.has(item)) {
      say('PROTECTED · UNLOCK IN INVENTORY');
      return { ok:false, error:'protected' };
    }
    selling = true;
    try {
      if(shop==='tavern'){
        if(!atTavernBar())return {ok:false,error:'return to the tavern bar'};
        try { await getPulse()?.kick(); } catch {}
        if(inventoryName()!==name || !atTavernBar())return {ok:false,error:'return to the tavern bar'};
      }
      const voyage=captureVoyage(); const r = await api.call('isl_sell', { item, qty:n, shop });
      if (inventoryName() !== name) return { ok:false, error:'pirate changed' };
      if (r?.ok) {
        if (!r.practice && !r.retry && shop==='tavern' && /spiced_rum$/.test(id)) { voyage('soldRum'); }
        else if (!r.practice && !r.retry) { voyage('sale'); }
        if (r.goods) api.takeGoods(r);
        else api.st.goods[id] = Math.max(0, api.qty(id) - n);
        api.save();
        say(`SOLD ${n} × ${ISLAND_GOODS[id].name.toUpperCase()} · +${gfmt(r.delta ?? price*n)}`);
        refreshInv();
      } else say(why(r));
      return r;
    } finally { selling = false; }
  }
  // [v375] island goods are bag items now (js/inventory/ui.js islSlots, BANKSY t1978u): the inventory reads + sells them through this hook
  globalThis.PFP_MM.isl = { goods: () => api.goods(), sell: (id, n, shop) => sell(id, n, shop) };
  // the old inventory strip: off now (?islstrip=1 brings it back)
  if (/[?&]islstrip=1(&|$)/.test(globalThis.location?.search || '')) addEventListener('pfp-inv-render', (e) => { const { el, mode } = e.detail || {}; if (!el) return; let s = el.querySelector('#iv-isl'); const grid = el.querySelector('.iv-grid'); if (!grid) return;
    const shop = mode === 'fish' ? 'fish' : mode === 'antiques' ? 'antiques' : null; const rows = Object.entries(api.goods()).filter(([id]) => mode === 'bag' || (shop && ISLAND_GOODS[id]?.sell?.[shop]));
    if (!(mode === 'bag' || shop) || !rows.length) { s?.remove(); return; }
    if (!s) { s = document.createElement('div'); s.id = 'iv-isl'; s.style.cssText = 'margin:8px 4px;padding:6px 8px;border:2px solid #c9a66b;border-radius:10px;background:rgba(40,24,10,.55);font:20px Just Another Hand,cursive;color:#f1e2bd'; }
    if (s.previousElementSibling !== grid) grid.after(s);
    s.innerHTML = `<div style="color:#ffcd77">ISLAND GOODS${shop ? ` · ${ISL_SHOP_NAMES[shop]} BUYS` : ''}</div>` + rows.map(([id, q]) => { const g = ISLAND_GOODS[id]; return `<div style="display:flex;align-items:center;gap:8px;margin:3px 0"><span style="font-size:24px">${itemIconHtml({ kind: 'island', ...g }, '❔', islKey(id))}</span><span style="flex:1">${g.name} ×${q}</span>${shop ? `<b style="color:#ffcd77">${gfmt(g.sell[shop])}</b><button data-isl="${id}" style="min-height:40px;font:20px Just Another Hand,cursive;border:2px solid #161616;border-radius:8px;background:#ffcd77;padding:2px 10px 0">SELL ALL</button>` : ''}</div>`; }).join('');
    s.querySelectorAll('[data-isl]').forEach(b => { b.onclick = async (ev) => { ev.stopPropagation(); b.disabled = true; await sell(b.dataset.isl, api.qty(b.dataset.isl), shop); try { ctx.inventory?.()?.render?.(); } catch {} }; }); });
  function refreshInv() { try { const iv = ctx.inventory?.(); if (iv?.isOpen) (iv.refresh || iv.render)(); } catch {} } // [055] goods are pvp_inv rows: re-read the bag
  const itemsTxt = (items) => Object.entries(items || {}).map(([k, q]) => { const id = String(k).replace(/^isl:/, ''), g = ISLAND_GOODS[id]; return g ? `${q} × ${itemIconHtml({ kind: 'island', ...g }, '❔', islKey(id))} ${g.name.toUpperCase()}` : ''; }).filter(Boolean).join(' · ') || 'NOTHING';
  const WHYS = { 'balance cap': 'BOOTY LIMIT · ITEMS KEPT', 'not enough gold': 'NOT ENOUGH BOOTY', 'not enough Booty': 'NOT ENOUGH BOOTY', 'live only': 'OPENS WHEN THE ISLAND BOOTY SERVER IS LIVE', 'slow down': 'SLOW DOWN A MOMENT', 'daily cap reached': 'DAILY LIMIT REACHED · BACK TOMORROW', 'daily cap': 'DAILY LIMIT REACHED · BACK TOMORROW', 'claimed today': 'ALREADY PAID TODAY',
    'buy this cottage first': 'BUY THIS COTTAGE FIRST', 'three pots max': '3 CRAB POTS MAX', 'max pots': '3 CRAB POTS MAX', 'not ready': 'NOT READY YET', 'depleted': 'THIS SPOT IS PICKED CLEAN · COME BACK LATER', 'bets are locked': 'BETS ARE LOCKED', 'fighters cannot bet': "FIGHTERS CAN'T BET" };
  function why(r) { const e = String(r?.error || 'offline'); return WHYS[e] || (r?.left_s ? `${e.toUpperCase()} · ${C.fmtClock(r.left_s)}` : `THAT DIDN'T WORK<small>${esc(e)}</small>`); }

  // ======================= interact + tick =======================
  const beach=wildCrabs(root,world,{low:ctx.low});
  function interact(q) {
    switch (q.mm) {
      case 'board': openBoard(); break;
      case 'coliseum': openColiseum(); break;
      case 'rum': counter.open(); break;
      case 'rum_works': visitWorks(); break;
      case 'crate': if (carry) say('YOU ARE ALREADY HAULING ONE'); else ui.open(crateView(q.from)); break;
      case 'buyer': deliver(q.to); break;
      case 'pot': usePot(q.p); break;
      case 'mine': mineAt(q.m); break;
      case 'plot': usePlot(q.cid); break;
    }
  }
  let acc = 0, slow = 0, wasOn = false;
  function labels() { const now = Date.now(), T = api.timers();
    for (const p of SITES.pots) { const t = T[potKey(p.id)], M = potM[p.id], q = spots.find(s => s.id === 'mm_pot_' + p.id); if (!t) { M.lb.userData.set(''); M.o.userData.crab.visible = false; q.label = '🦀 SET CRAB POT'; continue; }
      const s = C.potState(t.t0, now); M.o.userData.crab.visible = s.full; M.lb.userData.set(s.full ? 'FULL!' : C.fmtClock(s.left), s.full ? '#8acb4a' : '#ffcd77'); q.label = s.full ? '🦀 HAUL CRAB POT' : `🦀 CRAB POT · ${C.fmtClock(s.left)}`; }
    for (const [cid, M] of Object.entries(plotM)) { const t = T[`plot:${cid}`], q = spots.find(s => s.id === 'mm_plot_' + cid); const s = C.plotStage(t?.t0, now); M.running = !!t; M.o.userData.setStage(s.stage);
      M.lb.userData.set(!t ? '' : s.ready ? 'READY!' : C.fmtClock(s.left), s.ready ? '#8acb4a' : '#ffcd77'); q.label = !owns(cid) ? '🌱 SPICE PLOT · COTTAGE OWNERS' : !t ? '🌱 PLANT CANE + SPICES' : s.ready ? '🎋 HARVEST CANE + SPICES' : `🌱 GROWING · ${C.fmtClock(s.left)}`; }
    if (works && Math.hypot(W().x - works.x, W().z - works.z) < 12) {
      const order = orders()[0];
      works.label = !order ? 'GALLOWS RUM WORKS · RECIPES' : order.phase === 'ready'
        ? 'GALLOWS RUM WORKS · BOTTLE RUM' : order.phase === 'brewing'
          ? `GALLOWS RUM WORKS · ${C.fmtClock(order.left)}` : 'GALLOWS RUM WORKS · BREW';
    }
  }
  function tick(dt, onFoot) {
    if(ctx.directObjective?.recover&&performance.now()>=recoveryAt){recoveryAt=performance.now()+5000;ctx.directObjective.recover().catch(()=>{}); }
    // Only nearby planted plots get a world-space timer; the depth buffer handles real obstructions.
    const w = W();
    beach.tick(dt,w,onFoot,scene.userData?.allowHarborArt);
    for (const id in plotM) {
      const M = plotM[id], dx = w.x-M.x, dy = w.y-M.o.position.y, dz = w.z-M.z;
      M.lb.visible = onFoot && M.running && dx*dx+dy*dy+dz*dz <= 24*24;
    }
    if (ui.view?.works && (!onFoot || !atWorks())) ui.close();
    if (!onFoot) { if (wasOn) { wasOn = false; if (carry) dropCrate('aboard'); endHorde(false, 'you went aboard'); pve.clear(); ui.setHud(''); } return; }
    syncPeerCrates();
    if (!wasOn) { wasOn = true; api.refresh().then(() => labels()).catch(() => {}); }
    if(haulPayment)servicePayment(haulPayment);if(wavePayment)servicePayment(wavePayment);
    tickCamps(dt); pve.tick(dt); tickHorde(); tickCrate(dt); tickDrops(); swinging = Math.max(0, swinging - dt);
    acc += dt; if (acc > 0.5) { acc = 0; labels();
      if (ui.view?.stillClock?.()) ui.draw();
    }
    slow += dt; const boardEvery = (duel.id || ui.isOpen) ? ISL_BOARD_OPEN_S : ISL_BOARD_NEAR_S; if (slow > boardEvery) { slow = 0; if (!tabHidden()) { if (duel.id || ui.isOpen) pollDuel(); else if (api.live !== false && Math.hypot(W().x - SITES.wanted.x, W().z - SITES.wanted.z) < 40) pullBoard(false); } }
    const H = carry ? `${C.crateBanner(carry.buyer)}${carry.tier === 'cutthroat' ? `<small>PvP ground ${Math.min(C.CRATE.tiers.cutthroat.pvpMeters, Math.round(carry.pvpM))}/${C.CRATE.tiers.cutthroat.pvpMeters} m · ${Math.round(Math.hypot(W().x - SITES.buyers[carry.to].x, W().z - SITES.buyers[carry.to].z))} m to go</small>` : `<small>${Math.round(Math.hypot(W().x - SITES.buyers[carry.to].x, W().z - SITES.buyers[carry.to].z))} m to go</small>`}`
      : haulPayment ? '📦 CONTRABAND RECEIVED<small>payment pending · retry the fence</small>'
      : horde.on ? `💀 PILLY HORDE · WAVE ${Math.max(1, horde.wave)}/5<small>${wavePayment?.run===horde.run?'payment pending':horde.next ? `next wave in ${Math.ceil(horde.next - performance.now() / 1000)}s` : `${pve.alive('horde').length} left`} · earned ${gfmt(horde.paid)}</small>`
      : duel.id && duel.status === 'live' ? `⚔ PRIZE FIGHT vs ${esc(duel.opp)}<small>pot ${gfmt(C.duelPot(duel.stake))} · KO them in the Sword Pit</small>` : trackHud();
    ui.setHud(H);
  }
  addEventListener('keydown', (e) => { if (e.code === 'Escape' && ui.isOpen) { ui.close(); e.preventDefault(); } });
  // ---------------- test / QA hooks (window.PFP_MM.t) ----------------
  globalThis.PFP_MM.t = { api, ui, SITES, ROUTES, spots, houses, pve, horde, duel, get carry() { return carry; }, openBoard, openColiseum, openRum: () => counter.open(), openCrates: (f) => ui.open(crateView(f)), openStill: (cid) => { if (atWorks() && owns(cid)) ui.open(stillView(cid)); },
    takeCrate: (id) => takeCrate(ROUTES.find(r => r.id === id)), dropCrate, deliver, startHorde, endHorde, usePot, usePlot, mineAt, interact, sell,
    setBoard(b) { board = { wanted: b.wanted || [], duels: b.duels || [], claims: b.claims || [] }; wanted.userData.setPosters(board.wanted.slice(0, 3)); },
    ff(sec) { for (const t of Object.values(api.st.timers)) t.t0 -= sec * 1000; api.save(); labels(); }, labels };
  function atTavernBar(){
    const w=W();
    return !!(w?.active&&!w.swim&&w.x>=268.7&&w.x<=280.3&&w.z>=186&&w.z<=189.3);
  }
  function openBarRum(){if(atTavernBar()&&!counter.busy)counter.open(true);}
  function voyageActivity(){
    if(horde.on){
      const [x,z]=hordeArena.centre, proof=horde.xpWave;
      return {arena:{x,z,wave:horde.wave,down:proof?.defeated||0,count:proof?.expected||0}};
    }
    if(carry)return {};
    let nearest=null,dist=Infinity;
    const w=W(),now=performance.now();
    for(const d of drops.values()){
      if(!d.mine||d.until<=now)continue;
      const meters=Math.hypot(w.x-d.x,w.z-d.z);
      if(meters<dist){dist=meters;nearest={x:d.x,z:d.z,seconds:Math.ceil((d.until-now)/1000)};}
    }
    return nearest?{drop:nearest}:{};
  }
  return { interact, tick, openBarRum, voyageActivity, voyageBusy:()=>!!(horde.on||carry||(duel.id&&duel.status==='live')), crateTarget: () => carry ? SITES.buyers[carry.to] : null, prizeFightActive: () => !!duel.id && duel.status === 'live', diveActions: () => null, cancelDive: () => {}, openBoard, openColiseum, netState, onPeer, root, api, ui, clear: () => tick(0, false) };
}
