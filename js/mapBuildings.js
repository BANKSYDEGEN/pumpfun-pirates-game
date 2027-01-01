// Map-only building inventory. Coordinates come from world builders, never from a second map layout.
// Polygons are foot-world coordinates; callers project every vertex (including on the rotating radar).
import { STATIONS, COAST_LIGHTS } from './island/areas/southSites.js';
import { HQ, HQ_TOWERS, PET_LOT, PET_SHOP, PET_STORE } from './pumpfun/site.js';
import { RENTABLE_SHOPS, MAIN_ST_SHOPS, SQUAD_HALL } from './island/hillShops.js';
import { PLAZA_V2, HALLS, HOUSES, FISH_MARKET, FACADE_LZ, ROW_D } from './island/plazaTown.js';
import { OUTFIT_STORE } from './island/outfitStore.js';
import { SHIP_STORE } from './island/shipStore.js';
import { RANGE_GATE, RANGE_POLYGON } from './island/battleAreas.js';
import { COLISEUM_ON, ellPoint } from './island/coliseum.js';
import { CLUB_ROOMS } from './island/casinoClub.js';
import { CASINO_ON, CASINO_HALL, CASINO_WING } from './island/casinoData.js';
import { FORT } from './island/areas/fort.js';
import { COTTAGES_ON, COTTAGES, COL_SIZES } from './island/areas/cottages.js';
import { MAG, MAG_COLLIDERS } from './island/battery.js';
import { SHOP_ICONS, drawShopIcon } from './mapIcons.js';
import { isHillHouse } from './island/townHouses.js';
import { VILLAGE_ON, VILLAGE_LOTS } from './island/village.js';   // [post-village]

export function rectangle(x, z, w, d, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b]) => [x + a*w/2*c + b*d/2*s, z - a*w/2*s + b*d/2*c]);
}
const ring = (x,z,r) => Array.from({length: 24}, (_,i) => [x+Math.cos(i*Math.PI/12)*r,z+Math.sin(i*Math.PI/12)*r]);
const boxPet = () => [[PET_STORE.x0,PET_STORE.z0],[PET_STORE.x1,PET_STORE.z0],[PET_STORE.x1,PET_STORE.z1],[PET_STORE.x0,PET_STORE.z1]];
const mid = r => [(r.lx0+r.lx1)/2,(r.lz0+r.lz1)/2];
const title = s => s.replace(/^E\s*·\s*/, '').split(' · ')[0];

export function mapBuildings(FM, interactions = []) {
  const out = [], town = p => FM.townToWorld(...p);
  const add = (id, name, icon, polygons, center, aliases = []) => out.push({id,name,icon: SHOP_ICONS[icon] || SHOP_ICONS.shop, polygons, x:center[0],z:center[1],aliases});
  const tr = (id,name,icon,r,aliases=[]) => add(id,name,icon,[rectangle(...mid(r),r.lx1-r.lx0,r.lz1-r.lz0).map(town)],town(mid(r)),aliases);
  const shop = (s,name,icon,aliases=[]) => tr(s.id,name,icon,{lx0:s.lx-s.w/2,lx1:s.lx+s.w/2,lz0:s.facadeLz-s.depth,lz1:s.facadeLz},aliases);
  if (PLAZA_V2) {
    tr(HQ.id,'PUMPFUN PIRATES HQ',HQ.id,HQ);
    out.at(-1).polygons.push(...HQ_TOWERS.map(t => ring(t.lx,t.lz,t.r).map(town)));
    shop(OUTFIT_STORE,OUTFIT_STORE.name,OUTFIT_STORE.id,OUTFIT_STORE.areas.map(a=>a.id));
    shop(SHIP_STORE,'SHIP STORE · UPGRADES & SKINS',SHIP_STORE.id,SHIP_STORE.counters.map(a=>a.id));
    for (const h of HALLS) tr(h.id,h.market?'MARKETPLACE':'Harbor hall',h.market?'market':'shop',{lx0:h.lx-h.w/2,lx1:h.lx+h.w/2,lz0:FACADE_LZ-ROW_D,lz1:FACADE_LZ},h.market?['invshop_market']:[]);
    tr('fish_market','FISH MARKET','fish_stand',{lx0:FISH_MARKET.lx-FISH_MARKET.w/2,lx1:FISH_MARKET.lx+FISH_MARKET.w/2,lz0:FISH_MARKET.lz-FISH_MARKET.d/2,lz1:FISH_MARKET.lz+FISH_MARKET.d/2},['invshop_fish']);
    for (const h of HOUSES) tr(h.id,'Harbor house '+h.id,'shop',{lx0:h.lx-h.w/2,lx1:h.lx+h.w/2,lz0:FACADE_LZ-ROW_D,lz1:FACADE_LZ});
  }
  // LOTS_MAP records only the buildings actually placed, including GLB fallbacks and merged weapon lots.
  // It also contains the open square and casino: neither is an extra hill shop.
  const known = [...RENTABLE_SHOPS,...MAIN_ST_SHOPS,SQUAD_HALL];
  const seen = new Set();
  for (const lot of FM.LOTS_MAP || []) {
    if (lot.id==='gallery') {
      const outline=[[-31.78,8.986],[-31.78,-15.816],[-21.446,-26.157],[-18.04,-33.36],[-17.987,-50.998],[7.94,-68.239],[7.94,-7.235],[8.32,-7.235],[8.32,8.986]];
      add('gallery',lot.label,'gallery',[outline.map(([x,z])=>town([lot.lx-z,lot.z+x]))],town([lot.lx-6.8,lot.z]));
      continue;
    }
    if (/CASINO|HIGH SEAS|SQUARE|POKER & BAR|LANTERN GALLERY/i.test(lot.label || '')) continue;
    const src = known.reduce((a,b) => Math.hypot(b.lx-lot.lx,b.lz-lot.z)<Math.hypot(a.lx-lot.lx,a.lz-lot.z)?b:a,known[0]);
    const matched = Math.hypot(src.lx-lot.lx,src.lz-lot.z)<4;
    const petLot = /^PET STORE/.test(lot.label || ''), id = petLot ? PET_LOT.id : matched ? src.id : 'hill_'+lot.side+'_'+lot.z;
    if (seen.has(id)) continue; seen.add(id);
    const isPet = petLot;
    const aliases = isPet ? [PET_SHOP.id] : matched && src.id===SQUAD_HALL.id ? ['squadhall'] : matched && src.id==='rent_1' ? ['invshop_antiques'] : [];
    const inside = interactions.find(q=>q.id?.startsWith('mm_') && Math.abs(q.lx-lot.lx)<lot.d/2 && Math.abs(q.lz-lot.z)<lot.w/2);
    const house = matched && !isPet && !inside && isHillHouse(src.lot);
    const name = house ? 'HILL STREET HOUSE · '+src.lot : isPet ? PET_SHOP.name : inside ? title(inside.label) : matched && src.id===SQUAD_HALL.id ? 'SQUAD HALL' : matched && src.id==='rent_1' ? 'TREASURE TRADER' : matched && MAIN_ST_SHOPS.includes(src) ? SHOP_ICONS[src.id][4] : 'Hill shop '+(matched?src.lot:id);
    const icon = house ? 'townhouse' : isPet ? PET_SHOP.id : matched && src.id===SQUAD_HALL.id ? 'squadhall' : matched && src.id==='rent_1' ? 'antiques' : matched && MAIN_ST_SHOPS.includes(src) ? src.id : inside?.id==='mm_fight' ? 'battle' : 'shop';
    if(isPet) add(id,name,icon,[boxPet().map(town)],town([PET_STORE.x1,PET_STORE.door.lz]),aliases);
    else tr(id,name,icon,{lx0:lot.lx-lot.d/2,lx1:lot.lx+lot.d/2,lz0:lot.z-lot.w/2,lz1:lot.z+lot.w/2},aliases);
  }
  if (VILLAGE_ON && PLAZA_V2) for (const o of VILLAGE_LOTS) tr('village_'+o.n,o.usa?'$USA250 · USA250 DIGITAL IMPACT NETWORK #'+o.n:(o.n===7?'RUM ROW MANOR':'TOWNHOUSE')+' #'+o.n,o.usa?'shop':'townhouse',{lx0:o.lx0,lx1:o.lx1,lz0:o.lz0,lz1:o.lz1});   // [post-village] BANKSY's numbered lots   // [usa250] #23 = the $USA250 / DIN hall
  if (CASINO_ON && (FM.LOTS_MAP || []).some(l=>/CASINO/i.test(l.label || ''))) {
    for (const r of CLUB_ROOMS) if(FM.LOTS_MAP.some(l=>l.label===r.name))tr(r.id,r.name,'casino',r.rect,r.id==='casino_club'?['squadhall','squad_hall']:[]);
    tr('casino',CASINO_HALL.name+' CASINO','casino',CASINO_HALL.rect);
    if ((FM.LOTS_MAP || []).some(l=>/HIGH SEAS/i.test(l.label || ''))) tr('casino_wing','THE HIGH SEAS ROOM','casino',CASINO_WING.rect);
  }
  if (COLISEUM_ON) {
    const points = Array.from({length:64},(_,i)=>town(ellPoint(i*Math.PI/32)));
    const center = points.reduce((a,p)=>[a[0]+p[0]/64,a[1]+p[1]/64],[0,0]);
    add('coliseum','BLOODSTONE COLOSSEUM','battle',[points],center);
    add('musket_range','MUSKET PRACTICE RANGE','battle',[RANGE_POLYGON.map(town)],town(RANGE_GATE));
  }
  // Current walk-in fort is in foot coordinates (NOT the old coast.FORT prompt).
  add('castle','CROWN CITADEL','castle',[rectangle(FORT.x,FORT.z,FORT.half*2,FORT.half*2),...[-1,1].flatMap(x=>[-1,1].map(z=>ring(FORT.x+x*FORT.half,FORT.z+z*FORT.half,3.6)))],[FORT.x,FORT.z]);
  add('castle_keep','CITADEL COURTYARD','castle',[rectangle(FORT.x,FORT.z,17.8,12.2)],[FORT.x,FORT.z],['fort_table']);
  if (COTTAGES_ON) for (const c of COTTAGES) add('cottage_'+c.id,c.kind.toUpperCase()+' COTTAGE','camp',[rectangle(c.x,c.z,...COL_SIZES[c.kind],c.ry)],[c.x,c.z]);
  const [mx,mz]=MAG_COLLIDERS[0].box;
  add('powder_magazine','CANNON HEADLAND · POWDER MAGAZINE','fort',[rectangle(mx,mz,MAG.w,MAG.d,MAG.a).map(town)],town([mx,mz]));
  for(const s of STATIONS)if(FM.CO?.COAST_ON||FM.FOOT_POIS?.some(p=>p.id===s.id)){
    add(s.id,s.name.toUpperCase(),s.icon,[rectangle(s.x,s.z,s.w,s.d)],[s.x+s.entry[0],s.z+s.entry[1]]);
  }
  for(const l of FM.LIGHTHOUSES||[]){
    const site=COAST_LIGHTS.find(s=>s.id===l.id);
    const name=site?site.name.toUpperCase()+'HOUSE':l.id==='sandbar_lh'?'SANDBAR LIGHTHOUSE':'LIGHTHOUSE';
    add(l.id,name,'fort',[ring(l.x,l.z,l.opts.baseR || (l.opts.height || 18)*0.16+0.2)],
        site?[l.x+site.entry[0],l.z+site.entry[1]]:[l.x,l.z]);
  }
  // The main beacon now opens onto a stone forecourt.
  return out;
}

// Same screen-space path on fit, zoomed, and rotating maps. Never inflate the world footprint to fit a badge.
export function drawBuildingFootprints(ctx, buildings, project, {theme={}, dpr=1}={}) {
  ctx.save(); ctx.lineJoin='round'; ctx.lineWidth= Math.max(0.8,dpr);
  ctx.fillStyle=theme.badge==='night'?'#51658e':theme.badge==='gold'?'#a05c17':theme.badge==='line'?'#244c73':theme.badge==='paper'?'#ae8d61':'#b68357';
  ctx.strokeStyle=theme.badge==='night'?'#f7d28b':theme.badge==='gold'?'#ffe09a':theme.badge==='line'?'#d3e8ff':'#35271e';
  for(const b of buildings) for(const polygon of b.polygons) {
    const pts=polygon.map(([x,z])=>project(x,z));
    const trace=ps=>{ctx.beginPath();ps.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));ctx.closePath();};
    trace(pts);ctx.fill();ctx.stroke();
    if(!b.id||!pts.length)continue;
    const [a,c,d,e]=pts;
    if(!e)continue;
    const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
    const tone=theme.badge,sky=tone==='line'?'#a5ecff':tone==='night'?'#b0d7ff':tone==='gold'?'#f4c655':'#f8d3a1';
    if(b.id==='coliseum'){
      const [cx,cy]=project(b.x,b.z);
      ctx.save();
      for(const f of [.88,.72,.59]){
        trace(pts.map(([x,y])=>[cx+(x-cx)*f,cy+(y-cy)*f]));
        if(f===.59){ctx.fillStyle=sky;ctx.fill();}
        ctx.globalAlpha=.74;ctx.lineWidth=.85*dpr;ctx.stroke();
      }ctx.restore();
    }
    if(pts.length!==4||Math.min(dist(a,c),dist(c,d))<5*dpr||b.id==='castle'||b.id==='musket_range')continue;
    const [A,B,C,D]=dist(a,c)>dist(c,d)?[a,c,d,e]:[c,d,e,a];
    const lerp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
    const m=lerp(A,D,.5),n=lerp(B,C,.5),u=lerp(m,n,.18),v=lerp(m,n,.82);
    ctx.save();ctx.fillStyle=sky;ctx.globalAlpha=.46;trace([A,B,v,u]);ctx.fill();
    ctx.fillStyle='#301d1a';ctx.globalAlpha=.25;trace([C,D,u,v]);ctx.fill();
    ctx.globalAlpha=.72;ctx.lineWidth=.85*dpr;
    ctx.beginPath();
    for(const [a,b] of [[A,u],[D,u],[u,v],[B,v],[C,v]]){ctx.moveTo(...a);ctx.lineTo(...b);}ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}
export function buildingEmblems(buildings, project, maxRadius=10, minRadius=3) {
  return buildings.map(b=>{
    const [x,y]=project(b.x,b.z), pts=b.polygons[0].map(p=>project(...p));
    const w=Math.max(...pts.map(p=>p[0]))-Math.min(...pts.map(p=>p[0]));
    const h=Math.max(...pts.map(p=>p[1]))-Math.min(...pts.map(p=>p[1]));
    return {b,x,y,r:Math.min(maxRadius,Math.min(w,h)*0.34)};
  }).filter(p=>p.r>=minRadius);
}
export function drawBuildingEmblems(ctx,buildings,project,{theme={},maxRadius=10,minRadius=3}={}) {
  for(const p of buildingEmblems(buildings,project,maxRadius,minRadius)) drawShopIcon(ctx,p.b.icon,p.x,p.y,p.r,theme.badge);
}
