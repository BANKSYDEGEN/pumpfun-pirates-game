import { drawPublicCartography } from './mapCartography.js';
import { atlasPlan } from './mapSurvey.js';
import { chartStyle, CHART_BOUNDS as B, newSurvey, sampleSurvey, paintRows, drawPlan, drawAtlasPlaces, ATLAS_INK, drawOceanTile } from './mapAtlas.js';
import { createCaptainChart, chartRouteLabel, drawChartRoute } from './captainChart.js';
import { onPadMode, padActive, padGlyph } from './gamepad.js';
import { createBuildingWaypoint, buildingPinButton, waypointOutsideView, drawBuildingPin } from './mapWaypoint.js';
// HUD and expanded chart share one native terrain survey and a bounded
// cache of finished maps. Player, reveal and navigation layers stay live.
// Harbor frame = foot frame - HC (no rotation), so headings are the same in both.
import * as THREE from 'three';
import { shopIcon, drawShopIcon, getMapStyle, THEMES, SHOP_ICONS } from './mapIcons.js'; // [v153] shop badges + MINIMAP STYLE // [minimap-themes] + NIGHT / GOLD / BLUEPRINT
import { VILLAGE_ON, ROAD_LABELS } from './island/village.js';   // [post-village]
import { mapBuildings, drawBuildingFootprints, drawBuildingEmblems } from './mapBuildings.js';
import { SAIL, SAIL_ALL } from './dock/canoe.js';
import { DEEP_TREASURE_SITES } from './dock/deepTreasure.js';
import { mapLandmarks, mapDocks } from './mapLandmarks.js'; // [minimap-themes] castle / fort / battle areas / shops / docks / D2 ruins from the island's own data
import { mapSafeZoneRings, SAFEZONES_ON, insideSafeZone, SAFE_POLY } from './island/safeZones.js'; // [backpack-pvp] t1727u unified polygon
import { GEO_LABELS, ISLAND_STREETS, locatePoint, streetLabelPose } from './islandGeography.js'; // [map-streets]
const BAKE_C = new THREE.Color(); // colour scratch for the bake
const MMICONS_LEGACY = typeof location !== 'undefined' && /[?&]mmicons=0(?:&|$)/.test(location.search); // [minimap-icons] &mmicons=0 = old duplicated pets/crew (+ 10 dock) set
const POI = { shop: ['$', '#ffc93c', '#161616', 'SHOP'], squadhall: ['S', '#9b5cff', '#fff', 'SQUAD HALL'], arena: ['K', '#d4bd8a', '#16252d', 'KING OF THE HILL'],
  spyglass: ['◎', '#e8e2d4', '#161616', 'SPYGLASS'], tavern: ['⚑', '#8a5a2b', '#fff', 'TAVERN'], bounties: ['!', '#e8e2d4', '#161616', 'BOUNTIES'],
  shop_clothes: ['👕', '#d8322f', '#fff', 'CLOTHES SHOP'], shop_ships: ['⛵', '#2a6df4', '#fff', 'SHIP SKINS'], token_AHOY: ['$', '#22c55e', '#161616', 'TOKENS'],
  cave: ['', '#161616', '#ffffff', 'SKULL CAVE'],
  fort_flag: ['⚑', '#ffcd00', '#161616', 'DAILY FLAG'], fort_spyglass: ['◎', '#e8e2d4', '#161616', 'CASTLE SPYGLASS'], // [minimap-icons] castle flag + fort spyglass
  route_board: ['!', '#e8e2d4', '#161616', 'NOTICE BOARD'], // [hide-notice] only in interact when &noticeboard=1
  pot: ['🦀', '#e07a2a', '#161616', 'CRAB POT'], crate: ['📦', '#c9a66b', '#161616', 'SMUGGLER CRATES'] }; // [crab-crates-beach] + [smuggler-start-cannonhill] money-maker spots
const POI_HIDE = new Set(['wish_fountain', 'cottage_well']); // wishing fountain + cottage well stay off the map (hidden feature)
const LH_S = (t) => ['✦', '#ffe08a', '#7a3b00', t]; // lighthouses: map + radar
const ROOK_BADGES={red_rook:['⚑','#b52e24','#fff1cb','THE RED ROOK'],blue_rook:['⚑','#1962a4','#fff1cb','THE BLUE ROOK']};
const FPOI = { skullpeak: 'SKULL PEAK', falls: 'WATERFALL', gallows: 'GALLOWS RUM WORKS', bridge: "HANGMAN'S BRIDGE", lighthouse: 'LIGHTHOUSE', sandbar_lh: 'SANDBAR LIGHT', southstar_lh: 'SOUTHSTAR LIGHT', crimson_lh: 'CRIMSON LIGHT', gate: 'TOWN GATE', cove: "SMUGGLERS' COVE" };
const skullPin = typeof Image === 'undefined' ? null : new Image();
if (skullPin) skullPin.src = 'assets/skull_transparent.png';
const GEO_POI = new Set(['skullpeak','falls','gallows','bridge','gate','cove','fort_flag','fort_spyglass']); // [map-streets] typography only — never icon these

const MAPZOOM_ON = typeof location === 'undefined' || !/[?&]mapzoom=0(?:&|$)/.test(location.search); // [map-zoom] BANKSY 2:43 PM; &mapzoom=0 = old tap-anywhere-to-close, no zoom/pan
// Show general dive locations only on the full sailing chart. No claim data,
// exact chest coordinates, radar targets or routes through uncharted terrain.
const DIVE_CHART_ON = SAIL_ALL && (typeof location === 'undefined' ||
  !/[?&](?:coast|freeswim|coastalwrecks|divegardens)=0(?:&|$)/.test(location.search));
const DIVE_AREAS = DEEP_TREASURE_SITES.map(({id,name,x,z}) => {
  const kind = ['deep_storm','deep_siren','deep_crimson'].includes(id) ? 'CAVE'
    : ['deep_east','deep_golden'].includes(id) ? 'REEF' : 'WRECK';
  const title = id==='deep_east' ? 'EAST REEF' : name.toUpperCase();
  return {x,z,kind,label:title.includes(kind) ? title : title+' · '+kind};
});
function diveBadge(c,x,y,r,kind) {
  c.save(); c.translate(x,y); c.scale(r/10,r/10);
  c.lineCap = c.lineJoin = 'round';
  c.beginPath(); c.arc(0,0,10,0,Math.PI*2);
  c.fillStyle='#073a40'; c.fill();
  c.lineWidth=3; c.strokeStyle='#072a31'; c.stroke();
  c.lineWidth=1.35; c.strokeStyle='#edc578'; c.stroke();
  c.beginPath(); c.strokeStyle='#95fff0'; c.lineWidth=1.85;
  if(kind==='REEF'){
    c.moveTo(0,6); c.lineTo(0,-5.5);
    c.moveTo(0,2); c.lineTo(-5,-1); c.lineTo(-5,-4);
    c.moveTo(0,-1); c.lineTo(4,-3); c.lineTo(4,-5);
    c.moveTo(0,4); c.lineTo(5,1); c.lineTo(5,-.5);
    c.moveTo(-3,6); c.lineTo(3,6);
  } else if(kind==='CAVE'){
    c.moveTo(-6,4); c.lineTo(-5,-1); c.lineTo(-1,-5);
    c.lineTo(3,-4); c.lineTo(6,4); c.lineTo(3,4);
    c.quadraticCurveTo(0,-5,-3,4); c.closePath();
  } else {
    c.moveTo(-6,1); c.lineTo(-3,5); c.lineTo(3,5); c.lineTo(6,1); c.closePath();
    c.moveTo(0,1); c.lineTo(-2,-6); c.lineTo(3,-4); c.lineTo(-1,-2);
  }
  c.stroke(); c.restore();
}
function diveLayer(c,project,k,dpr,zoom,hit,pushBox,inkLabel,cursor) {
  const r = dpr * Math.min(10,5 + k/dpr*10), pad = r + 1.6*dpr;
  const W = c.canvas.width, H = c.canvas.height;
  let hover = '';
  for (const q of DIVE_AREAS) {
    const [x,y] = project(q.x,q.z);
    if (x<pad || y<pad || x>W-pad || y>H-pad) continue;
    // At overview scale the east reef can coincide with Crimson Wharf.
    // Put its badge farther out to sea and lead back to the survey point.
    const len = Math.hypot(q.x,q.z);
    for (let i=0;i<=3;i++) {
      const a=x+i*pad*q.x/len, b=y+i*pad*q.z/len;
      const box=[a-pad,b-pad,a+pad,b+pad];
      if(a<pad || b<pad || a>W-pad || b>H-pad || hit(box)) continue;
      if(i){
        c.save(); c.strokeStyle='#e5c682'; c.lineWidth=dpr;
        c.beginPath(); c.moveTo(x,y); c.lineTo(a,b); c.stroke(); c.restore();
      }
      diveBadge(c,a,b,r,q.kind); pushBox(box);
      if (cursor && Math.hypot(cursor[0]-a,cursor[1]-b)<=pad+2*dpr) hover=q.label;
      if (zoom>=1.6 && k/dpr>=.22) {
        const n = pad+6*dpr, size=12*dpr;
        const right = (q.x>0 && W-a>165*dpr) || a<165*dpr;
        if(!inkLabel(q.label,a+(right?n:-n),b,size,'#b4fff0',right?'left':'right'))
          inkLabel(q.label,a,b+(q.z<0?-1:1)*(n+size*.5),size,'#b4fff0');
      }
      break;
    }
  }
  return hover;
}
// Overlay panels float above the full-bleed canvas. Fit/zoom/pan use the unobstructed area.
export function mapOverlayViewport(width, height, left = 0, right = 0) {
  const x0 = Math.min(Math.max(0,left),width*0.48), x1 = Math.max(x0+1,width-Math.max(0,right));
  return { x:(x0+x1)/2, y:height/2, width:Math.max(1,x1-x0), height:Math.max(1,height) };
}
function bindChartPadHint(root) {
  const hint = root.querySelector('.im-padhint');
  if (!hint) return;
  const sync = () => {
    hint.hidden = !padActive();
    if (!hint.hidden) hint.textContent = `L-stick pan · ${padGlyph('LT')}/${padGlyph('RT')} zoom · ▲/▼ choose stop · ${padGlyph('X')} pin/clear · ${padGlyph('Y')} players · ${padGlyph('A')} recentre · ${padGlyph('B')} close`;
  };
  onPadMode(sync);
  sync();
}
export function createIslandMap({ world, layout, low, islands = null, paperSheet = null }) { // paperSheet() = the MAPS parchment chart (js/dock/treasureMap.js sheet())
  const waypoint = createBuildingWaypoint(); let revealPin = false;
  const FM = layout.FM, toF = layout.harborToFoot, toH = layout.footToHarbor;
  const dives = DIVE_CHART_ON && !!FM.CO?.COAST_ON;
  const chart = createCaptainChart({ world, townToFoot:FM.townToWorld, footToHarbor:toH, enabled:!!FM.CO?.COAST_ON,
    revision:() => (FM.TERRAIN?.rev || 0) + ':' + (FM.ADMIN_COL?.ver || 0) });
  let chartChoice = 0;
  const chartAt = st => chart?.current(waypoint.current, st?.me || st?.ship);
  // Shape + contrast identify the ward even with no color or emoji fonts.
  function drawWardShield(ctx, x, y, size) {
    ctx.beginPath(); ctx.moveTo(x - size * .50, y - size * .47);
    ctx.lineTo(x + size * .50, y - size * .47); ctx.lineTo(x + size * .42, y + size * .13);
    ctx.lineTo(x, y + size * .50); ctx.lineTo(x - size * .42, y + size * .13); ctx.closePath();
    ctx.fillStyle = '#f4f6e6'; ctx.fill();
  }
  // The real sanctuary polygon, on the full island map and walking radar only.
  // It is not a combat availability indicator (e.g. exit grace or cottages).
  function drawSafeOverlay(ctx, T, o = {}) {
    if (!SAFEZONES_ON || !SAFE_POLY?.length) return false;
    const paper = !!o.paper;
    ctx.save();
    ctx.beginPath();
    SAFE_POLY.forEach(([fx, fz], i) => { const [a, b] = T(...toH(fx, fz)); i ? ctx.lineTo(a, b) : ctx.moveTo(a, b); });
    ctx.closePath();
    ctx.fillStyle = paper ? 'rgba(61, 111, 172, 0.18)' : 'rgba(94, 178, 246, 0.17)';
    ctx.fill();
    // navy and ice double-stroke: an edge with contrast on either map style
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    ctx.strokeStyle = '#14273f'; ctx.lineWidth = Math.max(3.5, (o.lw || 2.4) * 1.7); ctx.stroke();
    ctx.strokeStyle = '#acf2ff'; ctx.lineWidth = o.lw || 2.4; ctx.stroke();
    ctx.restore();
    return true;
  }
  function drawSafeZoneRings(ctx, T, k, dpr = 1, o = {}) {
    if (!SAFEZONES_ON) return;
    drawSafeOverlay(ctx, T, { paper: !!o.paper, lw: (o.small ? 1.8 : 2.6) * dpr });
    if (o.labels === false) return;
    // Keep a single badge over Harbor Plaza; all other POI labels stay unchanged.
    ctx.save(); const fs = (o.small ? 9 : 11) * dpr;
    ctx.font = `bold ${Math.round(fs)}px system-ui,sans-serif`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const plaza = mapSafeZoneRings().find((z) => z.id === 'harbor_plaza') || { x: -620, z: -130 };
    const [a, b] = T(...toH(plaza.x, plaza.z)), t = 'ON-FOOT SAFE ZONE', tw = ctx.measureText(t).width + 2.35 * fs;
    ctx.fillStyle = '#14273f'; ctx.fillRect(a - tw / 2, b - .82 * fs, tw, 1.64 * fs);
    drawWardShield(ctx, a - tw / 2 + .9 * fs, b, .85 * fs);
    ctx.fillText(t, a - tw / 2 + 1.65 * fs, b + .5);
    ctx.restore();
  }
  function safeCanvas() { return null; } // legacy no-op (vector path replaced the grid bake)
  const N = low ? 512 : 1024, mpp = (B.x1 - B.x0) / N, NZ = Math.round((B.z1 - B.z0) / mpp);
  let survey=null, pending=null, plan=null, done=false, P=null, LB=null;
  let atlasIds=new Set();
  let publicMap = [], flow = [], buildings = [], zoomPOIs = [], FB = null, buildingStamp = '';
  const footProject = T => (x, z) => T(...toH(x, z));
  const buildingLayer = (ctx, T, th, dpr = 1) => drawBuildingFootprints(ctx, buildings, footProject(T), { theme: th, dpr });
  const publicLayer = (ctx,T,th,k,dpr=1) => drawPublicCartography(ctx,publicMap,flow,footProject(T),{scale:k,dpr,theme:th});
  let badgeSource=null, badgeAtlas=null, badgePois=null, mapBadges=[];
  function badges(){
    if(badgeSource!==buildings||badgeAtlas!==atlasIds||badgePois!==P){
      const icons=new Set((P||[]).filter(p=>p.icon).map(p=>p.id));
      mapBadges=buildings.filter(b=>!b.chart&&!atlasIds.has(b.id)&&!icons.has(b.id));
      badgeSource=buildings; badgeAtlas=atlasIds; badgePois=P;
    }
    return mapBadges;
  }
  const buildingBadges = (ctx,T,th,dpr=1) => drawBuildingEmblems(ctx,badges(),footProject(T),{theme:th,maxRadius:9*dpr,minRadius:3*dpr});
  const bboxCache=new WeakMap(), localBuildings=[], localBadges=[];
  function localSubset(list, out, x,z,r){
    out.length=0;
    for(const b of list){
      let box=bboxCache.get(b);
      if(!box){
        let x0=b.x,x1=b.x,z0=b.z,z1=b.z;
        for(const polygon of b.polygons)for(const [px,pz] of polygon){
          x0=Math.min(px,x0); x1=Math.max(px,x1);
          z0=Math.min(pz,z0); z1=Math.max(pz,z1);
        }
        box={x0,x1,z0,z1}; bboxCache.set(b,box);
      }
      const dx=Math.max(box.x0-x,0,x-box.x1), dz=Math.max(box.z0-z,0,z-box.z1);
      if(!(dx*dx+dz*dz>r*r))out.push(b);
    }
    return out;
  }
  function placeLayer(ctx,T,th,k,mode,width,height,dpr=1,boxes=[]){
    return drawAtlasPlaces(ctx,plan.places,footProject(T),chartStyle(th),{k,dpr,mode,width,height,boxes});
  }
  function refreshPlan(){
    shipArt=null;
    plan=atlasPlan(FM,layout,world.foot?.spots,world,buildings);
    publicMap=plan.publicMap;flow=plan.flow;
    atlasIds=new Set(plan.places.map(p=>p.id));
    if(atlasIds.has('skullpeak'))atlasIds.add('cave');
    if(atlasIds.has('jungle_temple'))atlasIds.add('ruin_steps');
    if(atlasIds.has('mossbeard_outpost'))atlasIds.add('mossbeard');
    if(atlasIds.has('valley_yard'))atlasIds.add('gallows');
    if(atlasIds.has('gilly_shop'))atlasIds.add('lagoon_gilly_shop');
  }
  const pois = () => { // [minimap-icons] one icon per id; interact/foot first (real walk-up spots), then FOOT_POIS / landmarks / docks. &mmicons=0 skips the id dedupe.
    const raw = [...layout.interact, ...(world.footInteract || [])].filter(q => !q.mapHidden && !POI_HIDE.has(q.id) && (POI[q.id] || POI[q.kind] || POI[q.mm] || shopIcon(q))).map(q => { const [fx, fz] = toF(q.x, q.z), ic = shopIcon(q); // [v153] shops: a badge per shop id
      return { id: q.id, x: fx, z: fz, s: ic ? ['', ic[1], ic[2], ic[4]] : (POI[q.id] || POI[q.kind] || POI[q.mm]), icon: ic }; })
      .concat((FM.FOOT_POIS || []).filter(p => FPOI[p.id]).map(p => ({ id: p.id, x: p.x, z: p.z, s: /lighthouse|_lh$/.test(p.id) ? LH_S(FPOI[p.id]) : ['▲', '#fde68a', '#161616', FPOI[p.id]], far: true, lh: /lighthouse|_lh$/.test(p.id), geo: GEO_POI.has(p.id) || !/lighthouse|_lh$/.test(p.id) })))
      .concat((FM.FOOT_POIS || []).filter(p=>ROOK_BADGES[p.id]).map(p=>({id:p.id,x:p.x,z:p.z,s:ROOK_BADGES[p.id],far:true})))
      .concat(rockLights())
      .concat([...mapLandmarks(FM), ...mapDocks(layout)].map(l => { const ic = SHOP_ICONS[l.icon] || SHOP_ICONS.shop; return { id: l.id, x: l.x, z: l.z, s: ['', ic[1], ic[2], l.label], icon: ic, far: l.far, mark: true, geo: !!l.geo }; }));
    zoomPOIs = raw.filter(p => p.icon && !p.mark).map(p => ({...p})); // retain the original radar proximity/zoom inputs
    if (MMICONS_LEGACY) return raw;
    const seen = new Set(), out = [];
    for (const p of raw) {
      const building = buildings.find(b=>b.id===p.id || b.aliases.includes(p.id));
      if (building) { p.id=building.id; p.x=building.x; p.z=building.z; p.icon=building.icon; p.s=['',building.icon[1],building.icon[2],building.name]; p.geo=false; }
      const k = p.id || (p.s && p.s[3]) || `${p.x|0},${p.z|0}`; if (seen.has(k)) continue; seen.add(k); out.push(p); }
    return out; };
  function refreshBuildings(force = false) {
    // Money-maker shop names arrive asynchronously after the terrain bake. Refresh metadata, not terrain.
    const stamp = [layout.interact.length, world.footInteract?.length || 0, FM.LOTS_MAP?.length || 0, FM.LIGHTHOUSES?.length || 0,FM.FOOT_POIS?.length||0,layout.decks?.length||0,world.lighthouse?1:0].join(':');
    if (!force && stamp === buildingStamp) return;
    buildingStamp = stamp;
    const interactions = [...layout.interact, ...(world.footInteract || [])].map(q => { const [fx,fz] = toF(q.x,q.z), [lx,lz] = FM.worldToTown(fx,fz); return {...q,lx,lz}; });
    buildings = [...chart.pins.map(b=>({...b,icon:SHOP_ICONS[b.icon] || SHOP_ICONS.fort})),...mapBuildings(FM, interactions)]; const old=waypoint.current; if(old){ const b=buildings.find(b=>b.id===old.id); b?waypoint.select(b):waypoint.clear(); } P = pois(); updateBuildingKey();
    if(done&&!force){refreshPlan();themed.clear();}
  }
  // [v108] the offshore rock lighthouse(s) (props.js grid rocks) inside the mapped box
  const rockLights = () => { if (!islands?.lighthousesIn) return []; const [hx0, hz0] = toH(B.x0, B.z0), [hx1, hz1] = toH(B.x1, B.z1);
    return islands.lighthousesIn(Math.min(hx0, hx1), Math.max(hx0, hx1), Math.min(hz0, hz1), Math.max(hz0, hz1)).map((c, i) => { const [x, z] = toF(c.x, c.z); return { id: 'rock_lh_' + i, x, z, s: LH_S('ROCK LIGHT'), far: true, lh: true }; }); };
  // Bake in strips. An edited island remains visible until its replacement
  // is complete. Never mutate terrain, interaction state or the player route.
  let rev=FM.TERRAIN?.rev||0,again=false;
  const themed=new Map(),theme=()=>THEMES[getMapStyle()]||THEMES.colored;
  function checkRev(){
    refreshBuildings();
    if(done&&!again&&rev!==(FM.TERRAIN?.rev||0))again=true;
  }
  function texture(id,im){
    const cv=document.createElement('canvas');cv.width=N;cv.height=NZ;
    const g=cv.getContext('2d');
    if(!im){im=g.createImageData(N,NZ);paintRows(im,survey,id);}
    g.putImageData(im,0,0);
    g.save();g.scale(1/mpp,1/mpp);g.translate(-B.x0,-B.z0);
    drawPlan(g,plan,id,1/mpp,{survey});g.restore();
    if(themed.size>=2)themed.delete(themed.keys().next().value);
    themed.set(id,cv);return cv;
  }
  function base(th){
    const id=chartStyle(th);
    return themed.get(id)||texture(id);
  }
  // Do not turn an unfinished chart into a large synchronous terrain survey
  // on the first frame ashore. The full chart keeps its explicit row budget.
  function bakeRadar(n){
    const until=performance.now()+2;
    do {
      bakeRows(1);
    } while((!done||again)&&--n>0&&performance.now()<until);
    return done;
  }
  function bakeRows(n){
    if(done&&!again)return true;
    if(!pending){
      const stage=document.createElement('canvas');
      const id=chartStyle(theme());
      pending={s:newSurvey(B,FM.TERRAIN?.G||4),row:0,rev:FM.TERRAIN?.rev||0,
        im:stage.getContext('2d').createImageData(N,NZ),id:id==='treasure'&&paperSheet?'colored':id};
    }
    const q=pending;
    if(q.rev!==(FM.TERRAIN?.rev||0)){pending=null;return false;}
    const end=Math.min(NZ,q.row+n),cut=Math.floor(NZ*.44);
    if(q.row<cut)sampleSurvey(q.s,FM,BAKE_C,Math.floor(q.row*q.s.h/cut),Math.min(q.s.h,Math.floor(end*q.s.h/cut)));
    if(end>cut)paintRows(q.im,q.s,q.id,Math.max(0,Math.floor((q.row-cut)*NZ/(NZ-cut))),Math.floor((end-cut)*NZ/(NZ-cut)));
    q.row=end;
    if(end>=NZ){
      survey=q.s;rev=q.rev;pending=null;themed.clear();
      refreshBuildings(true);refreshPlan();fitSurvey();
      texture(q.id,q.im);done=true;again=false;
    }
    return done;
  }
  function fitSurvey(){
    const {x0:lx0,x1:lx1,z0:lz0,z1:lz1}=Number.isFinite(survey.x0)?survey:B;
    const cx=(lx0+lx1)/2,cz=(lz0+lz1)/2;
    let radius=Math.max(lx1-lx0,lz1-lz0)/2;
    for(const p of [...plan.places,...plan.decks])radius=Math.max(radius,Math.hypot(p.x-cx,p.z-cz));
    LB={cx,cz,r:radius*1.08+16};
    // Full-map ocean framing follows the playable sailing disc, not the terrain raster's crop.
    // Radar/local zoom still uses LB and zr exactly as before.
    const [sx,sz] = toF(SAIL.cx,SAIL.cz), sr = SAIL.r + 60;
    const x0 = SAIL_ALL ? Math.min(lx0,sx-sr) : lx0-180, x1 = SAIL_ALL ? Math.max(lx1,sx+sr) : lx1+180;
    const z0 = SAIL_ALL ? Math.min(lz0,sz-sr) : lz0-80, z1 = SAIL_ALL ? Math.max(lz1,sz+sr) : lz1+80;
    FB = {cx:(x0+x1)/2,cz:(z0+z1)/2,rx:(x1-x0)/2,rz:(z1-z0)/2};
  }
  // ---------- markers (shared by the radar and the full map) ----------
  // st: { me: {x, z, yaw, foot}, ship: {x, z, yaw} | null, peers: [{x, z, foot}], ai: [{x, z, boss}], loot: [{x, z}], dig: {x, z, r} | null } (harbor frame)
  function markers(ctx, T, k, st, sz, clip, th = THEMES.colored) { // T(xh, zh) -> screen; k = px per metre; th = the MINIMAP theme (ink + X colours)
    if (th === true) th = THEMES.paper; else if (!th) th = THEMES.colored; const paper = th.badge === 'paper';
    const out = (a, b) => clip && Math.hypot(a - clip[0], b - clip[1]) > clip[2];
    if (st.dig) { const [a, b] = T(st.dig.x, st.dig.z), r = Math.max(sz * 1.3, st.dig.r * k), ph = (performance.now() / 600) % 1;
      ctx.strokeStyle = paper ? 'rgba(181,21,13,0.6)' : '#ff3b3b'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.arc(a, b, r * (1 + ph * 0.25), 0, 7); ctx.stroke(); ctx.setLineDash([]);
      ctx.lineCap = 'round'; ctx.strokeStyle = '#161616'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(a - sz * 0.6, b - sz * 0.6); ctx.lineTo(a + sz * 0.6, b + sz * 0.6); ctx.moveTo(a + sz * 0.6, b - sz * 0.6); ctx.lineTo(a - sz * 0.6, b + sz * 0.6); ctx.stroke(); // [v153] dark edge: the X reads on sand + parchment
      ctx.strokeStyle = th.x; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(a - sz * 0.6, b - sz * 0.6); ctx.lineTo(a + sz * 0.6, b + sz * 0.6); ctx.moveTo(a + sz * 0.6, b - sz * 0.6); ctx.lineTo(a - sz * 0.6, b + sz * 0.6); ctx.stroke(); ctx.lineCap = 'butt'; }
    if (st.mission && !st.questStart) { const [a, b] = T(st.mission.x, st.mission.z); if (!out(a, b)) storyPin(ctx, a, b, Math.max(6, sz * 0.7)); }
    for (const q of st.shards || []) { const [a, b] = T(q.x, q.z); if (out(a, b)) continue; shardMark(ctx, a, b, Math.max(5.5, sz * 0.55)); } // [story-missions] today's 5 idol shards only
    for (const l of st.loot || []) { const [a, b] = T(l.x, l.z); if (out(a, b)) continue; ctx.fillStyle = '#ffcd77'; ctx.beginPath(); ctx.arc(a, b, sz * 0.32, 0, 7); ctx.fill(); }
    // [minimap-themes] AI ships: red with a dark edge; the Commodore: a gold crown badge (reads on every theme)
    for (const e of st.ai || []) { const [a, b] = T(e.x, e.z); if (out(a, b)) continue; if (e.boss) { drawShopIcon(ctx, SHOP_ICONS.commodore, a, b, Math.max(7, sz * 0.72)); continue; }
      ctx.fillStyle = '#fa0d0d'; ctx.strokeStyle = th.ink === '#e6f2ff' ? '#06264f' : '#161616'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(a, b, sz * 0.4, 0, 7); ctx.fill(); ctx.stroke(); }
    // Hostile local Pilly: same live projection and rim clip as AI ships,
    // but a two-tone capsule instead of a ship dot. Only drawLocal supplies it.
    for (const p of st.pillyBlips || []) {
      const [x,z]=T(p.x,p.z);if(out(x,z))continue;
      const h=Math.max(5.4,sz*.63),r=h*.54,w=h*.51;
      ctx.save();ctx.translate(x,z);ctx.rotate(-.62);
      ctx.beginPath();ctx.moveTo(-w,-r);ctx.lineTo(w,-r);
      ctx.quadraticCurveTo(w+r,-r,w+r,0);ctx.quadraticCurveTo(w+r,r,w,r);ctx.lineTo(-w,r);
      ctx.quadraticCurveTo(-w-r,r,-w-r,0);ctx.quadraticCurveTo(-w-r,-r,-w,-r);ctx.closePath();
      ctx.fillStyle='#c34834';ctx.fill();
      ctx.save();ctx.clip();ctx.fillStyle='#ffe6b3';ctx.fillRect(-2*h,-r,2*h,2*r);ctx.restore();
      ctx.lineWidth=1.25;ctx.strokeStyle='#211618';ctx.stroke();ctx.restore();
    }
    for(const flag of st.ctfBlips||[]){
      const [a,b]=T(flag.x,flag.z);if(out(a,b))continue;
      const r=Math.max(5,sz*.74);ctx.save();ctx.translate(a,b);ctx.lineWidth=1.3;
      ctx.strokeStyle='#201810';ctx.fillStyle=flag.side==='red'?'#ff4545':'#3d8dff';
      ctx.beginPath();ctx.moveTo(-r*.6,-r);ctx.lineTo(r,-r);ctx.lineTo(r*.58,-r*.1);ctx.lineTo(-r*.6,-r*.1);ctx.closePath();ctx.fill();ctx.stroke();
      ctx.beginPath();ctx.moveTo(-r*.6,-r);ctx.lineTo(-r*.6,r);ctx.stroke();ctx.restore();
    }
    for (const c2 of st.crew || []) { const [a, b] = T(c2.x, c2.z); if (out(a, b)) continue; const r = Math.max(3.2, sz * 0.32); // [v340] BANKSY t1802u: crew = GREEN diamonds (was cyan)
      ctx.fillStyle = '#2fd866'; ctx.strokeStyle = '#082412'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(a, b - r); ctx.lineTo(a + r, b); ctx.lineTo(a, b + r); ctx.lineTo(a - r, b); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    const contrabandMark = (a,b,r) => { ctx.save(); ctx.translate(a,b); ctx.fillStyle='#f5a942';ctx.strokeStyle='#381b0c';ctx.lineWidth=1.6;ctx.fillRect(-r,-r,r*2,r*2);ctx.strokeRect(-r,-r,r*2,r*2);ctx.beginPath();ctx.moveTo(-r,-r);ctx.lineTo(r,r);ctx.moveTo(r,-r);ctx.lineTo(-r,r);ctx.stroke();ctx.restore(); };
    if(st.crateTarget) { const [a,b]=T(st.crateTarget.x,st.crateTarget.z); if(!out(a,b)) contrabandMark(a,b,Math.max(5,sz*.65)); }
    for (const p of st.peers || []) { const [a, b] = T(p.x, p.z); if (out(a, b)) continue; const r = Math.max(4, sz * 0.46); // [v340] squad GREEN, other players BLACK + cream rim
      if(p.crate) { contrabandMark(a,b,r+1.5); continue; }
      const sq = !!p.squad; // squadmate: dark edge + white ring + GREEN · other player: dark hairline + light rim + BLACK (reads on water AND sand / parchment)
      ctx.fillStyle = '#161616'; ctx.beginPath(); ctx.arc(a, b, r + (sq ? 1.2 : 1.3), 0, 7); ctx.fill();
      ctx.fillStyle = sq ? '#ffffff' : '#f5efe0'; ctx.beginPath(); ctx.arc(a, b, r, 0, 7); ctx.fill();
      ctx.fillStyle = sq ? '#2fd866' : '#0d0d10'; ctx.beginPath(); ctx.arc(a, b, r * 0.68, 0, 7); ctx.fill(); }
    if (st.ship) { const [a, b] = T(st.ship.x, st.ship.z), L = Math.max(sz * 0.9, 18 * k), W = L * 0.36; ctx.save(); ctx.translate(a, b); ctx.rotate(Math.PI - st.ship.yaw);
      ctx.fillStyle = '#ffcd77'; ctx.strokeStyle = '#161616'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, -L); ctx.quadraticCurveTo(W, -L * 0.3, W * 0.8, L * 0.7); ctx.lineTo(-W * 0.8, L * 0.7); ctx.quadraticCurveTo(-W, -L * 0.3, 0, -L); ctx.fill(); ctx.stroke(); ctx.restore(); }
    const pin=waypoint.current; if(pin){const [a,b]=T(...toH(pin.x,pin.z)); if(!out(a,b))drawBuildingPin(ctx,pin,footProject(T),Math.max(6,sz*.7));}
    if (st.me) { const [a, b] = T(st.me.x, st.me.z), s = sz * (st.me.foot ? 0.85 : 1); ctx.save(); ctx.translate(a, b); ctx.rotate(Math.PI - st.me.yaw);
      ctx.fillStyle = th.me; ctx.strokeStyle = th.ink === '#e6f2ff' ? '#06264f' : th.ink; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, -s); ctx.lineTo(s * 0.7, s * 0.75); ctx.lineTo(0, s * 0.35); ctx.lineTo(-s * 0.7, s * 0.75); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
    if(st.me?.crate) { const [a,b]=T(st.me.x,st.me.z);contrabandMark(a+sz*.8,b+sz*.65,Math.max(3.5,sz*.36)); }
    // [v678] BANKSY t3055u: nametags on other REAL players' minimap dots (ships + on-foot pirates; AI / crew stay unnamed, you are the centre arrow).
    // Bold cream text (squad = light green) with a heavy dark outline + soft dark pill so it reads over water, sand and parchment.
    // Long names trimmed, kept inside the round radar, and a tag that would overlap an earlier one moves above its dot (or is skipped).
    { const tags = [], fs = Math.max(12, Math.round(sz * 1.08)), seen = new Set();
      for (const p of st.peers || []) if (p.foot && p.id != null && p.name) seen.add(p.id); // on foot: their walking pirate carries the name, not their moored ship
      for (const p of st.peers || []) { if (!p.name || (!p.foot && p.id != null && seen.has(p.id))) continue; const [a, b] = T(p.x, p.z); if (out(a, b)) continue;
        let t = String(p.name).replace(/[<>&"'`\\]/g, '').trim(); if (!t) continue; if (t.length > 11) t = t.slice(0, 10).trimEnd() + '…';
        tags.push({ a, b, t, sq: !!p.squad, r: Math.max(4, sz * 0.46) }); }
      if (tags.length) { ctx.save(); ctx.font = `bold ${fs}px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
        const placed = [], px = 3, py = 1.5, bh = fs + py * 2;
        const inside = (x0, y0, x1, y1) => { if (!clip) return true; const [cx, cy, cr] = clip, rr = cr - 1;
          for (const X of [x0, x1]) for (const Y of [y0, y1]) if (Math.hypot(X - cx, Y - cy) > rr) return false; return true; };
        const hits = (q) => placed.some(o => q.x0 < o.x1 && q.x1 > o.x0 && q.y0 < o.y1 && q.y1 > o.y0);
        for (const g of tags) { const bw = ctx.measureText(g.t).width + px * 2; let box = null;
          const spots = [[g.a, g.b + g.r + 2 + bh / 2], [g.a, g.b - g.r - 2 - bh / 2], [g.a + g.r + 2 + bw / 2, g.b], [g.a - g.r - 2 - bw / 2, g.b]]; // below, above, right, left
          for (const [sx, cy] of spots) { let cx = sx;
            if (clip) { const [ccx, , cr] = clip, half = Math.min(bw / 2, cr - 2); cx = Math.max(ccx - cr + 2 + half, Math.min(ccx + cr - 2 - half, cx)); }
            const q = { x0: cx - bw / 2, x1: cx + bw / 2, y0: cy - bh / 2, y1: cy + bh / 2, cx, cy };
            if (inside(q.x0, q.y0, q.x1, q.y1) && !hits(q)) { box = q; break; } }
          if (!box) continue; placed.push(box);
          ctx.fillStyle = 'rgba(4, 10, 14, 0.62)'; ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(box.x0, box.y0, bw, bh, bh / 2); else ctx.rect(box.x0, box.y0, bw, bh); ctx.fill();
          ctx.lineWidth = Math.max(3, fs * 0.3); ctx.strokeStyle = '#05080a'; ctx.strokeText(g.t, box.cx, box.cy + 0.5);
          ctx.fillStyle = g.sq ? '#9dffbe' : '#fff4d6'; ctx.fillText(g.t, box.cx, box.cy + 0.5); }
        ctx.restore(); } }
    // BANKSY Dec 7 12:37 PM: one bold next-quest start icon, on top of every other mark; clamp to the rim / sheet edge as an arrow
    if (st.questStart) { const [a, b] = T(st.questStart.x, st.questStart.z); questStartMark(ctx, a, b, Math.max(11, sz * 1.2), clip); }
  }
  // headings: yaw 0 = +z (south on the map, north = -z up), so a screen rotation of (PI - yaw) points the arrow along the heading
  let shipArt=null;
  function draw(ctx, W, st) { // the round radar: whole island, north up
    if (!done) { bakeRows(low ? 14 : 18); return false; } // until it's mapped the sea radar stays
    checkRev(); if (again) bakeRows(low ? 6 : 10); const th = theme(), SH = th.sheet && paperSheet ? paperSheet(true) : null; // [map-streets] bare
    const R = W / 2, k = (R - 2) / LB.r, ox = R - (LB.cx - B.x0) * k, oz = R - (LB.cz - B.z0) * k;
    const T = (xh, zh) => { const [fx, fz] = toF(xh, zh); return [ox + (fx - B.x0) * k, oz + (fz - B.z0) * k]; };
    ctx.clearRect(0, 0, W, W); ctx.save(); ctx.beginPath(); ctx.arc(R, R, R - 1, 0, 7); ctx.clip();
    ctx.fillStyle = th.sea; ctx.fillRect(0, 0, W, W); ctx.imageSmoothingEnabled = true;
    // North-up artwork is static between surveys. Downsample once at the
    // actual radar size. Never put a player, target or private pin in this layer.
    if(!shipArt || shipArt.plan!==plan || shipArt.th!==th || shipArt.width!==W || shipArt.sheet!==!!SH){
      const cv=document.createElement('canvas');cv.width=cv.height=Math.ceil(W);
      const g=cv.getContext('2d');
      g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
      if(SH)g.drawImage(SH.cv,ox+(SH.x0-B.x0)*k,oz+(SH.z0-B.z0)*k,SH.w/SH.k*k,SH.h/SH.k*k);
      else g.drawImage(base(th),ox,oz,N*mpp*k,NZ*mpp*k);
      publicLayer(g,T,th,k);buildingLayer(g,T,th);buildingBadges(g,T,th);
      placeLayer(g,T,th,k,'hud',W,W);
      shipArt={cv,plan,th,width:W,sheet:!!SH};
    }
    ctx.drawImage(shipArt.cv,0,0);
    const sz = Math.max(4.5,W/22);
    for (const p of P || []) { if (atlasIds.has(p.id)) continue; if (p.far && !p.lh && !p.icon) continue; const [a, b] = T(...toH(p.x, p.z)); if (p.lh) { const ph = 0.6 + 0.4 * Math.sin(performance.now() / 420); ctx.fillStyle = `rgba(255,224,138,${ph})`; ctx.strokeStyle = '#3a1d00'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.arc(a, b, sz * 0.4, 0, 7); ctx.fill(); ctx.stroke(); continue; } if (p.icon) { if (p.far) drawShopIcon(ctx, p.icon, a, b, sz * 0.62, th.badge); continue; } ctx.fillStyle = p.s[1]; ctx.beginPath(); ctx.arc(a, b, sz * 0.42, 0, 7); ctx.fill(); }
    // [t1726u] NO Safe Zone rings on the ship/island radar (draw) — only drawLocal + Full Map M
    markers(ctx, T, k, st, sz, [R, R, R - 3], th);
    ctx.restore();
    ctx.strokeStyle = th.ring; ctx.lineWidth = th.ringW; ctx.beginPath(); ctx.arc(R, R, R - 1, 0, 7); ctx.stroke();
    ctx.fillStyle = th.nFg; ctx.font = `bold ${Math.round(W / 11)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillText('N', R, 3);
    return true;
  }
  // [v108] ON FOOT: GTA-style local radar built from the island map: centred on you, zoomed in, turning with the camera
  // heading (up = where the camera looks), your arrow fixed in the middle, N marker on the rim. At sea the harbor keeps
  // the original radar (main.js); M / tap = the full-screen island map.
  // [v153] range: 95 m out on the island, eases in to 52 m round the plaza shops so their badges sit apart (shops are ~10 m apart)
  let zr = 95;
  const SEA_P = '#cfc79d'; // the parchment's sea (ead6a4 + the chart's sea wash)
  function drawLocal(ctx, W, st, heading, range = 95) {
    if (!done) { bakeRadar(low ? 14 : 18); return false; }
    if (!st.me) return false;
    checkRev(); if (again) bakeRadar(low ? 6 : 10);
    const th = theme(), SH = th.sheet && paperSheet ? paperSheet(true) : null, [mx, mz] = toF(st.me.x, st.me.z);
    { let dn = 1e9; for (const p of zoomPOIs) dn = Math.min(dn, Math.hypot(p.x - mx, p.z - mz)); const want = dn < 45 ? 52 : dn > 90 ? range : 52 + (range - 52) * (dn - 45) / 45; zr += (want - zr) * 0.08; if (Math.abs(want - zr) < 0.05) zr = want; }
    const R = W / 2, k = (R - 2) / zr, rot = heading - Math.PI, c = Math.cos(rot), s = Math.sin(rot);
    const T = (xh, zh) => { const [fx, fz] = toF(xh, zh), dx = fx - mx, dz = fz - mz; return [R + k * (dx * c - dz * s), R + k * (dx * s + dz * c)]; };
    ctx.clearRect(0, 0, W, W); ctx.save(); ctx.beginPath(); ctx.arc(R, R, R - 1, 0, 7); ctx.clip();
    ctx.fillStyle = SH ? SEA_P : th.sea; ctx.fillRect(0, 0, W, W);
    ctx.save(); ctx.translate(R, R); ctx.rotate(rot); ctx.scale(k, k); ctx.translate(-mx, -mz); ctx.imageSmoothingEnabled = true;
    if (SH) ctx.drawImage(SH.cv, SH.x0, SH.z0, SH.w / SH.k, SH.h / SH.k); else ctx.drawImage(base(th), B.x0, B.z0, N * mpp, NZ * mpp); ctx.restore();
    publicLayer(ctx,T,th,k);
    // The existing circular clip already excludes these buildings. Project
    // only candidates, with extra room for strokes, badges and icon outlines.
    const reach=(R+24)/k, project=footProject(T);
    drawBuildingFootprints(ctx,localSubset(buildings,localBuildings,mx,mz,reach),project,{theme:th});
    drawBuildingEmblems(ctx,localSubset(badges(),localBadges,mx,mz,reach),project,{theme:th,maxRadius:9,minRadius:3});
    const szHere = SAFEZONES_ON && insideSafeZone(mx, mz); drawSafeZoneRings(ctx, T, k, 1, { labels: false }); // [backpack-pvp] t1710u the sanctuary boundary, turning with you
    if (th.burn) { const gr = ctx.createRadialGradient(R, R, R * 0.55, R, R, R); gr.addColorStop(0, 'rgba(90,45,12,0)'); gr.addColorStop(0.75, 'rgba(110,60,20,.28)'); gr.addColorStop(1, 'rgba(60,28,8,.75)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, W); } // [minimap-themes] TREASURE MAP: burnt parchment edge
    const sz = Math.max(6, W / 13), ir = Math.max(7, W / 15);
    placeLayer(ctx,T,th,k,'local',W,W);
    const icons = [];
    for (const p of P || []) { if(atlasIds.has(p.id))continue; const [a, b] = T(...toH(p.x, p.z)); if (Math.hypot(a - R, b - R) > R - 4) continue; if (p.icon) { icons.push([p.icon, a, b]); continue; }
      { const d = sz * 0.36, lite = th.badge === 'line' ? '#0b3772' : '#fff7e3'; ctx.save(); ctx.translate(a, b); ctx.rotate(Math.PI / 4); ctx.fillStyle = lite; ctx.strokeStyle = th.badge === 'line' ? '#e6f2ff' : '#161616'; ctx.lineWidth = 1.4; ctx.fillRect(-d, -d, 2 * d, 2 * d); ctx.strokeRect(-d, -d, 2 * d, 2 * d); ctx.fillStyle = p.s[1]; ctx.fillRect(-d * 0.45, -d * 0.45, d * 0.9, d * 0.9); ctx.restore(); } } // [minimap-themes] BANKSY 11:57: no plain colour dots: a small outlined landmark diamond
    icons.sort((u, v) => u[2] - v[2]); for (const [ic, a, b] of icons) drawShopIcon(ctx, ic, a, b, ir, th.badge); // lower on screen drawn last (on top)
    drawChartRoute(ctx, chartAt(st), T, .85);
    if (st.dig) digPointer(ctx, T, R, st, W, th); // trail from you + an edge pin when the X is off the radar
    else if (st.mission) digPointer(ctx, T, R, { dig: st.mission }, W, { ...(th && th !== true ? th : {}), badge: th === true ? 'paper' : th?.badge, x: '#ffcd3c' }); // [story-missions] the same trail in mission gold
    const fix = (o) => o && { ...o, yaw: Math.PI - (Math.PI - o.yaw + rot) }; // markers() turns arrows by (PI - yaw) in screen space: add the map rotation
    markers(ctx, T, k, { ...st, me: fix(st.me), ship: fix(st.ship) }, sz, [R, R, R - 3], th);
    ctx.restore();
    ctx.strokeStyle = th.ring; ctx.lineWidth = th.ringW; ctx.beginPath(); ctx.arc(R, R, R - th.ringW / 2, 0, 7); ctx.stroke();
    { const r = R - W / 14, ax = R + r * s, ay = R - r * c; // north (-z) after the rotation
      ctx.fillStyle = th.nBg; ctx.beginPath(); ctx.arc(ax, ay, W / 15, 0, 7); ctx.fill();
      ctx.fillStyle = th.nFg; ctx.font = `bold ${Math.round(W / 11)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('N', ax, ay + 1); }
    if (SAFEZONES_ON) {
      // This badge describes sanctuary membership only, not your location or whether combat is possible.
      const t = szHere ? 'SAFE ZONE' : 'OPEN AREA', fs = Math.max(9, Math.round(W / 13));
      ctx.font = `bold ${fs}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const tw = ctx.measureText(t).width + fs * (szHere ? 2.05 : 1.1), py = W - fs * .95;
      ctx.fillStyle = szHere ? '#14273f' : '#292721'; ctx.strokeStyle = szHere ? '#acf2ff' : '#d1c6ae'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(R - tw / 2, py - fs * .7, tw, fs * 1.4, fs * .7) : ctx.rect(R - tw / 2, py - fs * .7, tw, fs * 1.4); ctx.fill(); ctx.stroke();
      if (szHere) drawWardShield(ctx, R - tw / 2 + .78 * fs, py, .76 * fs);
      ctx.fillStyle = '#f4f6e6'; ctx.fillText(t, R + (szHere ? .40 * fs : 0), py + 1);
    }
    return true;
  }
  // [story-missions] a GTA-style contact blip (gold disc + the contact's letter; ring pulses when they have your next job) and the objective pin
  function clampMark(a, b, clip, ctx) { if (clip) { const [cx, cy, r] = clip, dx = a - cx, dy = b - cy, L = Math.hypot(dx, dy) || 1, pad = Math.min(14, r * 0.22);
    if (L <= r - pad) return { a, b, edge: false, ang: Math.atan2(dy, dx) };
    return { a: cx + dx / L * (r - pad), b: cy + dy / L * (r - pad), edge: true, ang: Math.atan2(dy, dx) }; }
    const W = ctx.canvas.width, H = ctx.canvas.height, pad = Math.max(16, Math.min(W, H) * 0.04);
    const x = Math.max(pad, Math.min(W - pad, a)), y = Math.max(pad, Math.min(H - pad, b));
    return { a: x, b: y, edge: x !== a || y !== b, ang: Math.atan2(b - y, a - x) }; }
  function questStartMark(ctx, a, b, r, clip) { const c = clampMark(a, b, clip, ctx); a = c.a; b = c.b; ctx.save();
    const ph = (performance.now() / 650) % 1; ctx.strokeStyle = `rgba(255, 205, 60, ${0.95 - ph * 0.85})`; ctx.lineWidth = Math.max(2.6, r * 0.2);
    ctx.beginPath(); ctx.arc(a, b, r * (1.3 + ph * 0.95), 0, 7); ctx.stroke();
    if (c.edge) { ctx.translate(a, b); ctx.rotate(c.ang); ctx.fillStyle = '#ffcd3c'; ctx.strokeStyle = '#161616'; ctx.lineWidth = 2.1;
      const s = r * 1.2; ctx.beginPath(); ctx.moveTo(s, 0); ctx.lineTo(-s * 0.65, s * 0.78); ctx.lineTo(-s * 0.2, 0); ctx.lineTo(-s * 0.65, -s * 0.78); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.rotate(-c.ang); ctx.fillStyle = '#161616'; ctx.font = `bold ${Math.round(r * 1.2)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', 0, 1); }
    else { ctx.fillStyle = '#161616'; ctx.beginPath(); ctx.arc(a, b, r + 2.6, 0, 7); ctx.fill(); ctx.fillStyle = '#ffcd3c'; ctx.beginPath(); ctx.arc(a, b, r, 0, 7); ctx.fill();
      ctx.fillStyle = '#161616'; ctx.font = `bold ${Math.round(r * 1.55)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('!', a, b + 1); }
    ctx.restore(); }
  function storyBlip(ctx, a, b, r, c) { ctx.save(); if (c.hot) { const ph = (performance.now() / 700) % 1; ctx.strokeStyle = `rgba(255,205,60,${1 - ph})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(a, b, r * (1.1 + ph * 0.7), 0, 7); ctx.stroke(); }
    ctx.fillStyle = '#161616'; ctx.beginPath(); ctx.arc(a, b, r + 1.6, 0, 7); ctx.fill(); ctx.fillStyle = c.hot ? '#ffcd3c' : '#e8d8b0'; ctx.beginPath(); ctx.arc(a, b, r, 0, 7); ctx.fill();
    ctx.fillStyle = '#161616'; ctx.font = `bold ${Math.round(r * 1.25)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(c.letter || '?', a, b + 0.5); ctx.restore(); }
  function shardMark(ctx, a, b, r) { ctx.save(); ctx.translate(a, b); ctx.fillStyle = '#ffc93c'; ctx.strokeStyle = '#161616'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, -r * 1.25); ctx.lineTo(r * 0.75, 0); ctx.lineTo(0, r * 1.25); ctx.lineTo(-r * 0.75, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.beginPath(); ctx.moveTo(0, -r * 0.9); ctx.lineTo(r * 0.3, -r * 0.1); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill(); ctx.restore(); }
  function storyPin(ctx, a, b, r) { ctx.save(); ctx.translate(a, b); ctx.fillStyle = '#ffcd3c'; ctx.strokeStyle = '#161616'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-r * .3, -r * .6, -r, -r * .9, -r, -r * 1.6); ctx.arc(0, -r * 1.6, r, Math.PI, 0); ctx.bezierCurveTo(r, -r * .9, r * .3, -r * .6, 0, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#161616'; ctx.beginPath(); ctx.arc(0, -r * 1.6, r * .34, 0, 7); ctx.fill(); ctx.restore(); }
  // [v153] the dig X on the radar: a dotted trail from you (the centre) to the X; off the radar = a red pin on the rim pointing at it
  function digPointer(ctx, T, R, st, W, th) { const paper = th === true || th?.badge === 'paper';
    const [a, b] = T(st.dig.x, st.dig.z), dx = a - R, dy = b - R, L = Math.hypot(dx, dy); if (L < W / 12) return;
    const inside = L < R - W / 12, ex = inside ? a : R + dx / L * (R - W / 12), ey = inside ? b : R + dy / L * (R - W / 12);
    ctx.save(); ctx.fillStyle = paper ? 'rgba(150,18,10,0.9)' : th.x || '#ff3b3b'; const step = W / 22, r0 = W / 70, off = (performance.now() / 1000 * step * 1.6) % step;
    for (let d = W / 14 + off; d < Math.hypot(ex - R, ey - R) - W / 22; d += step) { ctx.beginPath(); ctx.arc(R + dx / L * d, R + dy / L * d, r0, 0, 7); ctx.fill(); }
    if (!inside) { const ang = Math.atan2(dy, dx), s2 = W / 16; ctx.translate(ex, ey); ctx.rotate(ang);
      ctx.fillStyle = paper ? '#b5150d' : '#ff3b3b'; ctx.strokeStyle = paper ? '#3b2410' : '#161616'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(s2 * 1.1, 0); ctx.lineTo(-s2 * 0.7, -s2 * 0.75); ctx.lineTo(-s2 * 0.7, s2 * 0.75); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.rotate(-ang); ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(-s2 * 0.3, -s2 * 0.3); ctx.lineTo(s2 * 0.3, s2 * 0.3); ctx.moveTo(s2 * 0.3, -s2 * 0.3); ctx.lineTo(-s2 * 0.3, s2 * 0.3); ctx.stroke(); }
    ctx.restore();
  }
  // ---------- full-screen map ----------
  // [map-zoom] BANKSY 2:43-2:44 PM: wheel / pinch / stick zoom + drag / stick pan on the ISLAND MAP (fit → ~4×), icons stay screen-sized.
  let el = null, fc = null, open = false, getSt = null, raf = 0, opener = null;
  let z = 1, panX = 0, panZ = 0; // z = zoom (1 = fit whole map), pan = foot-metre offset of the view centre from FB
  let curFX = null, curFZ = null, locEl = null, curEl = null; // [map-streets] cursor + you callouts
  let vx = 0, vz = 0; // pan velocity (foot m / s) for inertia
  let view = {x:0,y:0,width:1,height:1};
  let fitK = 1; // px-per-metre at z=1 for the current canvas (set each frame)
  const ZMIN = 1, ZMAX = 12; // expanded sailing chart still zooms close enough to read individual shop footprints
  const clampZ = (v) => Math.max(ZMIN, Math.min(ZMAX, v));
  function clampPan() { // pan across the whole sailing chart, not just the old land crop
    if (!FB || fitK <= 0) return;
    const k = fitK * z;
    const maxX = Math.max(0, FB.rx - (view.width / 2) / k + 8), maxZ = Math.max(0, FB.rz - (view.height / 2) / k + 8);
    panX = Math.max(-maxX, Math.min(maxX, panX)); panZ = Math.max(-maxZ, Math.min(maxZ, panZ));
  }
  function resetView() { z = 1; panX = panZ = 0; vx = vz = 0; }
  function zoomAt(factor, sx, sy) { // sx,sy = canvas CSS px relative to canvas top-left (centre of zoom); keep that world point under the cursor
    if (!MAPZOOM_ON || !FB || !fc) { z = clampZ(z * factor); return; }
    const dpr = Math.min(2, devicePixelRatio || 1);
    const cx = sx == null ? view.x : sx*dpr, cy = sy == null ? view.y : sy*dpr;
    const k0 = fitK * z, nz = clampZ(z * factor), k1 = fitK * nz;
    // world foot under cursor before zoom: viewCentre + (screen - safeViewportCentre) / k
    const fx = FB.cx + panX + (cx - view.x) / k0, fz = FB.cz + panZ + (cy - view.y) / k0;
    z = nz; panX = fx - FB.cx - (cx - view.x) / k1; panZ = fz - FB.cz - (cy - view.y) / k1; clampPan(); vx = vz = 0;
  }
  function panByPx(dx, dy) { // canvas CSS delta → foot metres (north-up: +y screen = +z foot)
    if (!MAPZOOM_ON || !fitK) return;
    const dpr = Math.min(2, devicePixelRatio || 1), k = fitK * z;
    panX -= dx * dpr / k; panZ -= dy * dpr / k; clampPan();
  }
  function build() {
    el = document.createElement('div'); el.id = 'isle-map'; el.hidden = true;
    const hint = MAPZOOM_ON
      ? 'arrows / drag to pan · +/− or pinch to zoom · 0 to recentre · M · Esc'
      : 'tap anywhere · M · Esc to close';
    el.innerHTML = `<div class="im-head"><div class="im-title"><small>EXPLORE THE HARBOR</small><b>CAPTAIN’S CHART</b></div><div class="im-status"><span class="im-loc" id="im-you-loc"></span><span class="im-cur" id="im-cur-loc"></span></div><span class="im-hint">${hint}</span>` +
      (MAPZOOM_ON ? '<div class="im-zoom" role="group" aria-label="Map zoom"><button type="button" class="im-zbtn" data-z="out" aria-label="Zoom out">−</button><button type="button" class="im-zbtn" data-z="in" aria-label="Zoom in">+</button><button type="button" class="im-zbtn" data-z="reset" aria-label="Recentre"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" style="display:block;margin:auto" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/></svg></button></div>' : '') +
      `<button class="im-x" aria-label="Close">✕</button></div><details class="im-building-key" open><summary aria-label="Toggle building key"><span class="im-key-toggle" aria-hidden="true">≡</span><span class="im-key-heading"><small>PLACES & LANDMARKS</small><strong>Places &amp; Routes</strong></span><span class="im-building-count"></span></summary><div class="im-pin-status"><span class="im-pin-label" role="status" aria-live="polite">Choose a place to pin it privately.</span><span class="im-chart-route" style="display:block;color:#f6daa4;font:12px/1.32 system-ui"></span><button type="button" class="im-pin-clear" disabled>Clear pin</button></div><div class="im-buildings" aria-label="Building key"></div></details><canvas tabindex="0" role="img" aria-label="Island chart. Arrow keys or drag to pan. Plus and minus or pinch to zoom. Home to recentre." aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Home"></canvas>` +
      '<details class="im-key"><summary class="im-legend-toggle">Legend</summary><span class="im-legend-item"><i style="background:#fff"></i>you </span><span class="im-legend-item"><i style="background:#ffcd77"></i>your ship </span><span class="im-legend-item"><i class="im-k-other" style="background:#0d0d10;box-shadow:0 0 0 2px #f5efe0,0 0 0 3px #161616"></i>other pirates </span><span class="im-legend-item"><i class="im-k-squad" style="background:#2fd866;box-shadow:0 0 0 2px #fff,0 0 0 3px #161616"></i>squad </span><span class="im-legend-item"><i class="im-k-crew" style="background:#2fd866;transform:rotate(45deg);border-radius:1px;box-shadow:0 0 0 1px #082412"></i>crew </span><span class="im-legend-item"><i style="background:#ffcd00"></i>Commodore </span><span class="im-legend-item"><i class="im-k-ai" style="background:#fa0d0d;box-shadow:0 0 0 1px #161616"></i>AI ships </span><span class="im-legend-item"><b style="color:#ff3b3b">✕</b> treasure </span><span class="im-legend-item"><i class="im-tr" style="background:#fa0d0d"></i>crimson trail </span><span class="im-legend-item"><i class="im-tr" style="background:#ffc93c"></i>doubloon trail </span><span class="im-legend-item"><i class="im-st"></i>steep (no way up) </span><span class="im-legend-item"><i style="background:rgba(94,178,246,.35);border:1.5px solid #14273f"></i>on-foot safe zone</span><span class="im-legend-item" style="white-space:normal"><i aria-hidden="true" style="background:linear-gradient(#285c85 0 31%,#e9eee1 31% 62%,#366f99 62%);border:1px solid #d8e7e1;border-radius:3px;width:9px;height:12px"></i>Blue/ivory buoys: main Harbor ship boundary</span>' +
      (dives ? '<span class="im-legend-item"><i style="background:#073a40;box-shadow:0 0 0 1px #edc578"></i>scuba sites</span>' : '') +
      '</details>' + (MAPZOOM_ON ? '<span class="im-padhint" hidden></span>' : '');
    document.body.appendChild(el); fc = el.querySelector('canvas'); locEl = el.querySelector('#im-you-loc'); curEl = el.querySelector('#im-cur-loc');
    if (innerWidth <= 900) el.querySelector('.im-building-key').open = false;
    const legend = el.querySelector('.im-key');
    if (legend && 'open' in legend) {
      const mobileLegend = matchMedia('(max-width: 700px)');
      const summary = legend.querySelector('summary');
      let phoneOpen = false;
      summary?.addEventListener('blur', e => {
        // Browsers may clear focus as soon as the wider CSS hides Summary.
        if (!mobileLegend.matches && !e.relatedTarget && !el.hidden) {
          queueMicrotask(() => { if (document.activeElement === document.body) fc.focus({preventScroll:true}); });
        }
      });
      legend.open = !mobileLegend.matches;
      const syncLegend = ({ matches }) => {
        if (matches) legend.open = phoneOpen;
        else {
          phoneOpen = legend.open;
          legend.open = true;
          if (!el.hidden && document.activeElement === summary) fc.focus({preventScroll:true});
        }
      };
      if (mobileLegend.addEventListener) mobileLegend.addEventListener('change', syncLegend);
      else mobileLegend.addListener?.(syncLegend);
    }
    updateBuildingKey();
    el.querySelector('.im-pin-clear').addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' ')e.stopPropagation();});
    el.querySelector('.im-pin-clear').addEventListener('click', e=>{e.stopPropagation();clearPin();});
    el.querySelector('.im-x').addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); close(); });
    if (!MAPZOOM_ON) {
      el.addEventListener('pointerdown', (e) => { if(e.target.closest('.im-building-key')) return; e.preventDefault(); e.stopPropagation(); setTimeout(close, 0); });
    } else { wireZoom(el, fc); bindChartPadHint(el); }
  }
  function updateBuildingKey() {
    const key = el?.querySelector('.im-buildings'); if (!key) return;
    const outline = key.closest('.im-building-key'), scroll = outline.scrollTop;
    const active = document.activeElement, focused = key.contains(active);
    const focusedBuilding = focused && active.dataset.building;
    const focusedGroup = focused && active.closest('.im-key-group')?.dataset.group;
    const closed = new Set([...key.querySelectorAll('details:not([open])')].map(g=>g.dataset.group));
    key.replaceChildren();
    const groups = new Map();
    for (const b of buildings) {
      const group = b.chart ? 'Charted Landmarks' : /^(rent_|musket_shop|sword_shop|squad_hall)/.test(b.id) ? 'Hill Street' : /^casino/.test(b.id) ? 'The Golden Doubloon' : /^(castle|coliseum)/.test(b.id) ? 'Citadel & Colosseum' : /^cottage_/.test(b.id) ? 'Cottage Village' : /^village_/.test(b.id) ? 'Rum Row Village' : /magazine|lighthouse|_lh$|bell_bone|cape_ember|thornwatch/.test(b.id) ? 'Coast & Headland' : 'Harbor Waterfront';
      if (!groups.has(group)) groups.set(group,[]); groups.get(group).push(b);
    }
    for (const [name, places] of groups) {
      const group = document.createElement('details'), heading = document.createElement('summary'), list = document.createElement('div');
      group.className='im-key-group'; group.dataset.group=name; group.open=!closed.has(name);
      heading.textContent=name; list.className='im-key-places'; group.append(heading,list);
      for (const b of places) {
        const item = buildingPinButton(document,b,waypoint.current?.id===b.id,selectBuildingPin), badge = document.createElement('canvas'), label = document.createElement('span');
        item.className = 'im-building'; badge.width = badge.height = 48; badge.setAttribute('aria-hidden','true');
        drawShopIcon(badge.getContext('2d'),b.icon,24,24,19,theme().badge);
        label.textContent = b.name; item.append(badge,label); list.append(item);
      }
      key.append(group);
    }
    const count=el.querySelector('.im-building-count'); if(count) count.textContent=String(buildings.length); syncPinUi();
    outline.scrollTop = scroll;
    if(focused){
      // Late streamed landmarks can rebuild the legend while it has focus.
      // Never substitute another landmark action for one that vanished.
      const same = focusedBuilding ? [...key.querySelectorAll('[data-building]')].find(b=>b.dataset.building===focusedBuilding) : null;
      const group = focusedGroup ? [...key.querySelectorAll('.im-key-group')].find(g=>g.dataset.group===focusedGroup) : null;
      const summary = outline.querySelector('summary');
      const target = same?.getClientRects().length ? same : group?.querySelector('summary') || summary;
      focusPlace(target, outline, summary);
    }

  }
  function focusPlace(target, outline, summary = outline?.querySelector('summary')) {
    target?.focus({preventScroll:true});
    if (!outline || !target || target === summary) return;
    const rect = target.getBoundingClientRect(), box = outline.getBoundingClientRect(), top = box.top + outline.clientTop;
    // The sticky Places heading masks rows above its lower edge.
    const visibleTop = Math.max(top, summary?.getBoundingClientRect().bottom ?? top);
    const visibleBottom = top + outline.clientHeight;
    if (rect.top < visibleTop) outline.scrollTop += rect.top - visibleTop;
    else if (rect.bottom > visibleBottom) outline.scrollTop += rect.bottom - visibleBottom;
  }

  function syncPinUi() {
    const pin=waypoint.current;
    for(const button of el?.querySelectorAll('button[data-building]') || [])button.setAttribute('aria-pressed',String(button.dataset.building===pin?.id));
    const label=el?.querySelector('.im-pin-label'),clear=el?.querySelector('.im-pin-clear');
    if(label)label.textContent=pin?'PRIVATE PIN · '+pin.name+' · Only you':'Choose a place to pin it privately.';
    syncChartStatus(pin ? chartAt(getSt?.()) : null);
    if(clear)clear.disabled=!pin;
  }
  function syncChartStatus(route) {
    const label = el?.querySelector('.im-chart-route');
    if (!label) return;
    const text = route ? chartRouteLabel(route) : '';
    if(label.textContent!==text)label.textContent=text;
  }
  function chartChoose(dir) {
    if(!open || !chart.pins.length)return;
    const q = chart.pins[chartChoice];
    // First movement brings the controller into the list without changing the pin.
    const first = document.activeElement?.dataset?.building !== q.id;
    if(!first)chartChoice = (chartChoice + dir + chart.pins.length) % chart.pins.length;
    const item=el?.querySelector(`button[data-building="${chart.pins[chartChoice].id}"]`);
    const accordion=el?.querySelector('.im-building-key'), group=item?.closest('details');
    if(accordion)accordion.open = true;
    if(group)group.open = true;
    focusPlace(item, accordion);
  }
  function chartPinChoice() {
    if (!open) return;
    const outline = el?.querySelector('.im-building-key');
    const row = document.activeElement?.closest?.('button[data-building]');
    // X on the bare chart reveals a decision; it never silently pins a prior stop.
    if (!outline?.open || !row || !outline.contains(row) || !row.getClientRects().length) {
      chartChoose(0);
      return;
    }
    const rect = row.getBoundingClientRect(), box = outline.getBoundingClientRect(), top = box.top + outline.clientTop;
    const visibleTop = Math.max(top, outline.querySelector('summary')?.getBoundingClientRect().bottom ?? top);
    if (rect.top < visibleTop - .5 || rect.bottom > top + outline.clientHeight + .5) {
      focusPlace(row, outline);
      return;
    }
    const id = row.dataset.building;
    if (waypoint.current?.id === id) clearPin();
    else selectBuildingPin(id);
  }
  function selectBuildingPin(id) {
    const building=buildings.find(b=>b.id===id);if(!waypoint.select(building))return false;
    const choice=chart.pins.findIndex(p=>p.id===id);if(choice>=0)chartChoice=choice;
    revealPin=true;vx=vz=0;syncPinUi();return true;
  }
  function clearPin(){waypoint.clear();revealPin=false;syncPinUi();}
  function wireZoom(root, canvas) {
    root.querySelector('.im-zoom')?.addEventListener('click', (e) => {
      const b = e.target.closest('[data-z]'); if (!b) return; e.preventDefault(); e.stopPropagation();
      if (b.dataset.z === 'in') zoomAt(1.25); else if (b.dataset.z === 'out') zoomAt(1 / 1.25); else resetView();
    });
    // swallow page scroll / browser pinch-zoom while the map is up (canvas handles real zoom)
    const swallow = (e) => { if (e.target.closest('.im-building-key, .im-key')) { e.stopPropagation(); return; } e.preventDefault(); e.stopPropagation(); };
    root.addEventListener('wheel', swallow, { passive: false });
    root.addEventListener('gesturestart', swallow, { passive: false });
    root.addEventListener('gesturechange', swallow, { passive: false });
    // ----- desktop wheel (cursor-centred) -----
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault(); e.stopPropagation();
      const r = canvas.getBoundingClientRect();
      const f = Math.exp(-e.deltaY * 0.0015); zoomAt(f, e.clientX - r.left, e.clientY - r.top);
    }, { passive: false });
    const syncCur = (e) => {
      if (!FB || !fc || !fitK) return;
      const r = canvas.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
      const sx = (e.clientX - r.left) * dpr, sy = (e.clientY - r.top) * dpr, kk = fitK * z;
      const cx = FB.cx + panX, cz = FB.cz + panZ;
      curFX = cx + (sx - view.x) / kk; curFZ = cz + (sy - view.y) / kk;
    };
    canvas.addEventListener('pointermove', syncCur);
    canvas.addEventListener('pointerleave', () => { curFX = curFZ = null; });
    // ----- pointer drag pan + double-click/tap reset -----
    let dragging = false, pid = null, lastX = 0, lastY = 0, lastT = 0, moved = 0, lastTap = 0;
    const pts = new Map(); // pointerId -> {x,y} for pinch
    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation();
      if (e.pointerType === 'mouse' && e.button === 0) canvas.focus({preventScroll:true});
      canvas.setPointerCapture?.(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) {
        dragging = true; pid = e.pointerId; lastX = e.clientX; lastY = e.clientY; lastT = performance.now(); moved = 0; vx = vz = 0;
        const now = performance.now();
        if (now - lastTap < 320) { resetView(); lastTap = 0; } else lastTap = now;
      }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      e.preventDefault();
      const prev = pts.get(e.pointerId); pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size >= 2) { // pinch
        const [a, b] = [...pts.values()];
        if (!canvas._pinch) { canvas._pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; dragging = false; return; }
        const d = Math.hypot(a.x - b.x, a.y - b.y), p = canvas._pinch;
        if (p.d > 4 && d > 4) {
          const r = canvas.getBoundingClientRect();
          zoomAt(d / p.d, (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
        }
        canvas._pinch = { d, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
        // pan by midpoint motion
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        if (p.cx != null) panByPx(mx - p.cx, my - p.cy);
        return;
      }
      if (!dragging || e.pointerId !== pid) return;
      const dx = e.clientX - lastX, dy = e.clientY - lastY, now = performance.now(), dt = Math.max(1, now - lastT) / 1000;
      panByPx(dx, dy); moved += Math.abs(dx) + Math.abs(dy);
      // velocity in foot m/s
      const dpr = Math.min(2, devicePixelRatio || 1), k = fitK * z || 1;
      vx = -(dx * dpr / k) / dt; vz = -(dy * dpr / k) / dt;
      lastX = e.clientX; lastY = e.clientY; lastT = now;
      if (moved > 8) lastTap = 0; // don't treat a drag as a double-tap
    });
    const endPtr = (e) => {
      pts.delete(e.pointerId);
      if (pts.size < 2) canvas._pinch = null;
      if (e.pointerId === pid) { dragging = false; pid = null; }
      // cancel tiny residual velocity
      if (Math.hypot(vx, vz) < 2) vx = vz = 0;
    };
    canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr); // no pointerleave — capture keeps the drag even if the cursor slips off the canvas
    // The chart surface owns panning, not the landmarks list or the
    // adjacent social controls, which retain their normal keyboard behavior.
    root.addEventListener('keydown', (e) => {
      if (!open || !MAPZOOM_ON || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey ||
          e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      const pan = e.target === canvas && {
        ArrowLeft: [64,0], ArrowRight: [-64,0], ArrowUp: [0,64], ArrowDown: [0,-64],
      }[e.key];
      if (pan) { e.preventDefault(); vx = vz = 0; panByPx(...pan); }
      else if (e.code === 'Equal' || e.code === 'NumpadAdd' || e.key === '+') { e.preventDefault(); zoomAt(1.2); }
      else if (e.code === 'Minus' || e.code === 'NumpadSubtract' || e.key === '-') { e.preventDefault(); zoomAt(1 / 1.2); }
      else if (e.code === 'Digit0' || e.code === 'Numpad0' || (e.target === canvas && e.key === 'Home')) { e.preventDefault(); resetView(); }
    });

  }
  // Full colored chart: one small, lazily painted backing tile. Scale
  // and anchor it to the same world-to-screen transform as the opaque
  // atlas, so water dashes pan and zoom with the chart. All land and
  // markers are drawn after it; alternate chart styles remain untouched.
  let oceanPattern=null;
  function drawChartOcean(c,W,H,ox,oz,k){
    if(!oceanPattern){
      const tile=document.createElement('canvas');
      tile.width=Math.ceil(N/2);tile.height=Math.ceil(NZ/2);
      const g=tile.getContext('2d');g.scale(1/mpp,1/mpp);
      drawOceanTile(g,1/mpp,tile.width*mpp,tile.height*mpp);
      oceanPattern=c.createPattern(tile,'repeat');
    }
    if(!oceanPattern)return;
    const scale=k*mpp;
    c.save();c.translate(ox,oz);c.scale(scale,scale);c.fillStyle=oceanPattern;
    c.fillRect(-ox/scale,-oz/scale,W/scale,H/scale);c.restore();
  }
  function frame() {
    if (!open) return; raf = requestAnimationFrame(frame); if (!done) bakeRows(40);
    const dpr = Math.min(2, devicePixelRatio || 1), Wc = Math.max(1, Math.floor(fc.clientWidth * dpr)), Hc = Math.max(1, Math.floor(fc.clientHeight * dpr));
    if (fc.width !== Wc || fc.height !== Hc) { fc.width = Wc; fc.height = Hc; }
    const canvasRect = fc.getBoundingClientRect(), keyRect = el.querySelector('.im-building-key').getBoundingClientRect();
    const phoneMap = typeof matchMedia === 'function' && matchMedia('(max-width: 700px)').matches;
    const panel = document.getElementById('soc-panel'), socialRect = (!phoneMap && panel && !panel.hidden) ? panel.getBoundingClientRect() : null;
    const left = Math.max(0,keyRect.right-canvasRect.left+16)*dpr;
    const right = socialRect ? Math.max(0,canvasRect.right-socialRect.left+16)*dpr : 16*dpr;
    view = mapOverlayViewport(Wc,Hc,left,right);
    const c = fc.getContext('2d'); c.clearRect(0, 0, Wc, Hc); if (!done) { c.fillStyle = '#ffcd77'; c.font = `${30 * dpr}px "Just Another Hand", cursive`; c.textAlign = 'center'; c.fillText('mapping the island…', Wc / 2, Hc / 2); return; }
    checkRev(); if (again) bakeRows(40);
    // inertia
    if (MAPZOOM_ON && (vx || vz)) { const dt = 1 / 60; panX += vx * dt; panZ += vz * dt; vx *= 0.92; vz *= 0.92; if (Math.hypot(vx, vz) < 0.4) vx = vz = 0; clampPan(); }
    fitK = Math.min(view.width / (2 * FB.rx), view.height / (2 * FB.rz));
    const k = MAPZOOM_ON ? fitK * z : fitK;
    if (MAPZOOM_ON) clampPan();
    if(revealPin && waypoint.current && MAPZOOM_ON){
      const pin=waypoint.current,project=(x,z)=>[view.x+(x-FB.cx-panX)*k,view.y+(z-FB.cz-panZ)*k];
      if(waypointOutsideView(pin,project,view)){panX=pin.x-FB.cx;panZ=pin.z-FB.cz;vx=vz=0;clampPan();}
      revealPin=false;
    }
    const cx = MAPZOOM_ON ? FB.cx + panX : FB.cx, cz = MAPZOOM_ON ? FB.cz + panZ : FB.cz;
    const ox = view.x - (cx - B.x0) * k, oz = view.y - (cz - B.z0) * k;
    const T = (xh, zh) => { const [fx, fz] = toF(xh, zh); return [ox + (fx - B.x0) * k, oz + (fz - B.z0) * k]; };
    const th = theme(), SH = th.sheet && paperSheet ? paperSheet('island') : null; // [map-streets] bare parchment — NEVER stack treasureMap text under islandMap labels
    const baseAt = (ox2, oz2, kk) => SH ? c.drawImage(SH.cv, ox2 + (SH.x0 - B.x0) * kk, oz2 + (SH.z0 - B.z0) * kk, SH.w / SH.k * kk, SH.h / SH.k * kk) : c.drawImage(base(th), ox2, oz2, N * mpp * kk, NZ * mpp * kk);
    c.fillStyle = SH ? SEA_P : th.sea; c.fillRect(0, 0, Wc, Hc); c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
    if (!SH && th === THEMES.colored) drawChartOcean(c,Wc,Hc,ox,oz,k);
    baseAt(ox, oz, k);
    publicLayer(c,T,th,k,dpr); buildingLayer(c, T, th, dpr); buildingBadges(c, T, th, dpr);
    // [map-streets] shop/dock icons only; geographic names = clean typography (no ▲ pins). Collision boxes prevent overlap.
    const sz = 9 * dpr; c.textBaseline = 'middle';
    const boxes = [];
    const art=placeLayer(c,T,th,k,'page',Wc,Hc,dpr,boxes);
    const hit=art.hits;
    const pushBox = (r) => { boxes.push(r); };
    const inkLabel = (txt, a, b, px, col = '#f7e7c2', align = 'center', ang = 0) => {
      c.save(); c.translate(a, b); c.rotate(ang);
      c.font = `bold ${Math.round(px)}px "Just Another Hand", system-ui, sans-serif`;
      c.textAlign = align; c.textBaseline = 'middle';
      const tw = c.measureText(txt).width, thh = px * 0.9, pad = 3 * dpr;
      const local = align === 'left' ? [0, -thh / 2, tw, thh / 2] : align === 'right' ? [-tw, -thh / 2, 0, thh / 2] : [-tw / 2, -thh / 2, tw / 2, thh / 2];
      const co=Math.abs(Math.cos(ang)),si=Math.abs(Math.sin(ang));
      const hw=(tw*co+thh*si)/2+pad,hh=(tw*si+thh*co)/2+pad;
      const center=(local[0]+local[2])/2,tx=a+center*Math.cos(ang),tz=b+center*Math.sin(ang);
      const rr=[tx-hw,tz-hh,tx+hw,tz+hh];
      if(hit(rr)||rr[0]<0||rr[1]<0||rr[2]>Wc||rr[3]>Hc){c.restore();return false;}
      pushBox(rr);
      c.lineWidth = Math.max(2.5 * dpr, px * 0.14); c.strokeStyle = ATLAS_INK[chartStyle(th)].halo; c.strokeText(txt, 0, 0);
      c.fillStyle = th.badge==='paper'?ATLAS_INK[chartStyle(th)].ink:col; c.fillText(txt, 0, 0); c.restore(); return true;
    };
    // town shops / boards / docks: compact icons; hide text when zoomed out so town never piles up
    const showShopText = k/dpr >= 1.05;
    const atlasLabel={crown_citadel:'castle',cannon_headland:'battery',bloodstone:'coliseum',harbor_quay:'harbor_quay',
      waterfall:'falls',hangmans_bridge:'bridge',cottage_village:'cottage_green',rum_works:'valley_yard',
      mossbeard:'mossbeard_outpost',sunken_ruins:'jungle_temple',smugglers_cove:'cove'};
    for (const p of P || []) {
      if(atlasIds.has(p.id)||p.geo||p.id==='fort_flag'||p.id==='fort_spyglass')continue;
      if(k/dpr<.58&&!p.lh&&!p.far)continue;
      const [a, b] = T(...toH(p.x, p.z)); if (a < -40 || b < -40 || a > Wc + 40 || b > Hc + 40) continue;
      if (p.lh) { // lighthouse — tiny mark, no duplicate text from FPOI
        const ph = 0.75; c.fillStyle = `rgba(255,224,138,${ph})`; c.strokeStyle = '#3a1d00'; c.lineWidth = 1.2 * dpr; c.beginPath(); c.arc(a, b, sz * 0.45, 0, 7); c.fill(); c.stroke();
        if (z >= 1.25) inkLabel(p.s[3], a + sz * 1.2, b, 11 * dpr, '#ffe08a', 'left');
        continue;
      }
      if(hit([a-sz,b-sz,a+sz,b+sz]))continue;
      if (p.icon) {
        drawShopIcon(c, p.icon, a, b, sz * 1.05, th.badge);
        pushBox([a - sz, b - sz, a + sz, b + sz]);
        if (showShopText) inkLabel(p.s[3], a + sz * 1.15, b, 11 * dpr, '#fff', 'left');
        continue;
      }
      // non-geo leftover POIs (boards etc.): small badge, text only when zoomed
      c.fillStyle = p.s[1]; c.strokeStyle = '#161616'; c.lineWidth = 1.5 * dpr; c.beginPath(); c.arc(a, b, sz * 0.85, 0, 7); c.fill(); c.stroke();
      c.font = `bold ${Math.round(sz)}px system-ui, sans-serif`; c.textAlign = 'center'; c.fillStyle = p.s[2]; if (p.id === 'cave' && skullPin?.naturalWidth) c.drawImage(skullPin,a-sz*.59,b-sz*.59,sz*1.18,sz*1.18);
      else c.fillText(p.s[0], a, b + 0.5);
      pushBox([a - sz, b - sz, a + sz, b + sz]);
      if (showShopText) inkLabel(p.s[3], a + sz + 3, b, 11 * dpr, '#fff', 'left');
    }
    const diveHover = dives && diveLayer(c,footProject(T),k,dpr,z,hit,pushBox,inkLabel,
      curFX!=null ? T(...toH(curFX,curFZ)) : null);
    // District names (overview + zoomed)
    for (const gl of GEO_LABELS.filter(g => g.kind === 'district')) {
      if(art.labels.has(atlasLabel[gl.id]))continue;
      const [a,b]=T(...toH(gl.x,gl.z));
      const px = Math.max(11, (gl.size || 12) * dpr * (z < 1.2 ? 1.05 : z < 2 ? 0.95 : 0.85));
      inkLabel(gl.name, a, b, px, 'rgba(255, 220, 150, 0.88)');
    }
    // Spot labels (waterfall / town gate) — zoomed only
    if(z>=1.25)for(const gl of GEO_LABELS.filter(g=>g.kind==='spot'||g.kind==='street')){
      if(art.labels.has(atlasLabel[gl.id]))continue;
      const [a, b] = T(...toH(gl.x, gl.z)); inkLabel(gl.name, a, b, Math.max(10, (gl.size || 11) * dpr * 0.9), 'rgba(247, 231, 194, 0.9)');
    }
    // Street / trail names angled along roads
    const primaryIds = new Set(['market_row','gunpowder_row','lantern_lane','crimson_trail','doubloon_trail','boardwalk']);
    const secondaryIds = new Set(['thornwatch_trail','highgate_road','gladiator_way','citadel_ramp','anglers_path','idol_trail','hangmans_bridge','battery_trail','pier_1','pier_2','pier_3','pier_4','pier_5']);
    const streetList = ISLAND_STREETS.filter(st => (z < 1.25 ? primaryIds.has(st.id) : (primaryIds.has(st.id) || secondaryIds.has(st.id))));
    if (VILLAGE_ON && FM.townToWorld && z >= 1.25) for (const [nm, lx, lz, vert] of ROAD_LABELS) { const [fx, fz] = FM.townToWorld(lx, lz), [fx2, fz2] = FM.townToWorld(lx + (vert ? 0 : 1), lz + (vert ? 1 : 0));
      const [a, b] = T(...toH(fx, fz)), [a2, b2] = T(...toH(fx2, fz2)); let ang = Math.atan2(b2 - b, a2 - a); if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI;
      inkLabel(nm, a, b, Math.max(10, 10.5 * dpr), 'rgba(255, 236, 190, 0.92)', 'center', ang); }   // [post-village]
    for (const st of streetList) {
      if(st.id==='hangmans_bridge'&&art.labels.has('bridge'))continue;
      const pose = streetLabelPose(st); const [a, b] = T(...toH(pose.x, pose.z));
      let ang = pose.ang - Math.PI / 2; // screen: +z down
      if (ang > Math.PI / 2) ang -= Math.PI; if (ang < -Math.PI / 2) ang += Math.PI;
      const col = st.color || 'rgba(255, 236, 190, 0.92)';
      const px = Math.max(10, (st.primary ? 12 : 10.5) * dpr);
      inkLabel(st.name, a, b, px, col, 'center', ang);
    }
    drawSafeZoneRings(c, T, k, dpr, { paper: th === THEMES.paper || th?.badge === 'paper' }); // [backpack-pvp] t1727u vector sanctuary
    const st = getSt ? getSt() : {}, route = chartAt(st);
    drawChartRoute(c, route, T, dpr); syncChartStatus(route);
    markers(c, T, k, st, 11 * dpr, null, th);
    // scale bar (metres): length tracks zoom
    const barM = z >= 2.5 ? 25 : z >= 1.5 ? 50 : 100;
    c.strokeStyle = '#fff'; c.lineWidth = 3 * dpr; c.beginPath(); c.moveTo(14 * dpr, Hc - 14 * dpr); c.lineTo(14 * dpr + barM * k, Hc - 14 * dpr); c.stroke();
    c.fillStyle = '#fff'; c.font = `bold ${Math.round(11 * dpr)}px system-ui`; c.textAlign = 'left'; c.fillText(barM + ' m', 14 * dpr, Hc - 24 * dpr);
    if (MAPZOOM_ON && z > 1.02) { c.fillStyle = 'rgba(255,205,119,.85)'; c.font = `bold ${Math.round(12 * dpr)}px system-ui`; c.textAlign = 'right'; c.fillText(z.toFixed(1) + '×', Wc - 14 * dpr, Hc - 14 * dpr); }
    // [map-streets] YOU + CURSOR district · street callouts
    { const who = st.me || st.ship || null, me = who ? toF(who.x, who.z) : null; // [sea-map] at sea: your ship's location
      const you = me ? locatePoint(me[0], me[1], { onFoot: !!st.me?.foot }) : null;
      if (locEl) { const t = you ? ('📍 YOUR LOCATION: ' + you.callout) : ''; if (locEl.textContent !== t) locEl.textContent = t; }
      if (curEl) { const cur = (curFX != null) ? locatePoint(curFX, curFZ, { onFoot: true }) : null; const t = diveHover ? 'SCUBA · ' + diveHover : cur ? ('CURSOR: ' + cur.callout) : ''; if (curEl.textContent !== t) curEl.textContent = t; } }
  }
  // controller: left stick pan (foot m/s), LT/RT or right-stick Y zoom, Y recentre, B close — called from gamepad.js map mode
  function padTick(s) {
    if (!open || !MAPZOOM_ON || !s) return;
    const dt = 1 / 60, speed = (LB?.r || 400) * 0.55 / Math.max(z, 1); // ~half the fit radius per second at 1×
    if (Math.abs(s.lx) > 0.18 || Math.abs(s.ly) > 0.18) { panX += s.lx * speed * dt; panZ += s.ly * speed * dt; clampPan(); vx = vz = 0; }
    const zoomIn = (s.rt || 0) > 0.15 || s.ry < -0.35, zoomOut = (s.lt || 0) > 0.15 || s.ry > 0.35;
    if (zoomIn || zoomOut) zoomAt(Math.exp((zoomIn ? 1 : -1) * 1.2 * dt));
    if (s.recenter) resetView();
    if (s.close) close();
  }
  function openMap(fn) {
    if (!el) build();
    if (!open) opener = document.activeElement;
    getSt = fn || getSt; open = true; resetView(); el.hidden = false;
    document.documentElement.classList.add('isle-map-open'); cancelAnimationFrame(raf); frame();
    (MAPZOOM_ON ? fc : el.querySelector('.im-x')).focus({preventScroll:true});
  }
  function close() {
    if (!open) return;
    const roster=document.getElementById('soc-panel');
    const restore = (el.contains(document.activeElement)||roster?.contains(document.activeElement)) && opener?.isConnected;
    roster?._closePadRoster?.();
    open = false; cancelAnimationFrame(raf); el.hidden = true;
    document.documentElement.classList.remove('isle-map-open'); vx = vz = 0;
    if (restore) opener.focus({preventScroll:true});
    opener = null;
  }
  // Owner portal reuses this exact terrain bake and harbor->foot transform, not a second map asset.
  function drawAdminChart(canvas, players = []) {
    checkRev(); if (!done || again) bakeRows(24);
    const c = canvas.getContext('2d'), W = canvas.width, H = canvas.height, dpr = W / Math.max(1, canvas.clientWidth || W);
    c.fillStyle = '#123541'; c.fillRect(0, 0, W, H);
    if (!done) { c.fillStyle = '#ffe0a0'; c.font = '16px system-ui'; c.fillText('Mapping the island…', 20, 35); return false; }
    const dots = players.filter(p => /^Harbor/.test(p.room || '') && !['hull', 'cottage'].includes(p.mode) && Number.isFinite(p.x) && Number.isFinite(p.z)).map(p => ({ ...p, f: toF(p.x, p.z) }));
    // Expand the chart for sailors beyond the island; arena/interior frames must never be projected here.
    const xs = [B.x0, B.x1, ...dots.map(p => p.f[0])], zs = [B.z0, B.z1, ...dots.map(p => p.f[1])];
    const x0 = Math.min(...xs) - 30, x1 = Math.max(...xs) + 30, z0 = Math.min(...zs) - 30, z1 = Math.max(...zs) + 30;
    const k = Math.min(W / (x1 - x0), H / (z1 - z0));
    const T = (x, z) => [W / 2 + (x - (x0 + x1) / 2) * k, H / 2 + (z - (z0 + z1) / 2) * k];
    const [ox, oz] = T(B.x0, B.z0); c.drawImage(base(THEMES.colored), ox, oz, N * mpp * k, NZ * mpp * k);
    drawPublicCartography(c,publicMap,flow,T,{scale:k,dpr,theme:THEMES.colored});
    drawBuildingFootprints(c,buildings,T,{theme:THEMES.colored,dpr});
    drawAtlasPlaces(c,plan.places,T,'colored',{k,dpr,width:W,height:H});
    dots.forEach((p, i) => { const [a,b] = T(...p.f); c.beginPath(); c.arc(a,b,6*dpr,0,Math.PI*2); c.fillStyle='#68f0cb'; c.fill(); c.strokeStyle='#071d25'; c.lineWidth=2; c.stroke(); c.fillStyle='#fff4d3'; c.textAlign='left'; c.fillText(`${p.label || i+1} ${String(p.name || 'PIRATE').slice(0,20)}`,a+9*dpr,b-8*dpr); });
    c.textAlign='left'; c.fillStyle='#ffe0a0'; c.fillText('N ↑ · island & sea · harbor coordinates',14*dpr,22*dpr);
    return true;
  }
  return { selectBuildingPin, clearPin, chartChoose, chartPinChoice, get pin(){return waypoint.current;}, drawAdminChart, draw, drawLocal, drawSafeOverlay, safeCanvas, zoomAt: (f, x, y) => zoomAt(f, x, y), bakeRows, bakeRadar, open: openMap, close, toggle: (fn) => open ? close() : openMap(fn), padTick, resetView, zoomIn: () => zoomAt(1.25), zoomOut: () => zoomAt(1 / 1.25), locate: locatePoint, get isOpen() { return open; }, get ready() { return done; }, get pois() { return P || []; }, get zoom() { return z; } };
}
