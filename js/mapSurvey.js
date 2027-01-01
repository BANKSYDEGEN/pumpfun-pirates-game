// The public feature list is shared by the HUD, M map, and treasure sheet.
// Exclude unmarked interiors, dialogue, quest triggers and dig locations.
import { VILLAGE_ON,VILLAGE_ROADS } from './island/village.js';
import { PARCEL,PATHS } from './tavern/parcel.js';
import { SUMMIT } from './island/summit.js';
import { STATIONS } from './island/areas/southSites.js';
import { QUAY,WHARF_NAME } from './dock/eastPort.js';
import { BATTERY } from './island/battery.js';
import { mapBuildings } from './mapBuildings.js';
import { makePublicCartography,riverFlowMarks } from './mapCartography.js';

export function atlasPlan(FM,layout,spots,world={},buildings=mapBuildings(FM,FM.INTERACT)){
  const point=id=>FM.FOOT_POIS?.find(q=>q.id===id);
  const buildingsAt=id=>buildings.find(q=>q.id===id);
  const tt=FM.townToWorld;
  const areas=FM.AREA_DECKS||[],roads=[],decks=[],squares=[],trees=[],stones=[],peaks=[],places=[],harborLights=[];
  const paths=FM.MAP_PATHS?.();
  const road=(pts,w,key='road')=>{if(pts?.length>1)roads.push([pts,w,key]);};
  const width=FM.TRAIL_WIDTH??6.6;
  for(const a of paths?.areas||[])road(a.pts,width,a.pave?'road':'path');
  for(const r of paths?.ramps||[])road(r,4.2);
  if(paths){
    road(paths.street,10);
    for(const r of paths.ASegments||[paths.A])road(r,width,'red');
    road(paths.B,width,'gold');
  }
  if(VILLAGE_ON&&tt)for(const [a,b,c,d] of VILLAGE_ROADS)
    squares.push([[a,c],[b,c],[b,d],[a,d]].map(p=>tt(...p)));
  if(FM.CO?.COAST_ON&&FM.PV?.PLAZA_V2){
    for(const r of PATHS)road(r.points.map(([x,,z])=>tt(PARCEL.lx+x,PARCEL.lz+z)),r.width);
    squares.push([[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>tt(PARCEL.lx+i*PARCEL.hw,PARCEL.lz+j*PARCEL.hd)));
  }
  const deck=(d,x=d.x,z=d.z)=>decks.push({id:d.id,x,z,hw:d.hw,hl:d.hl,section:d.section,yaw:d.yaw||0,steps:/stair|step|ramp|climb/.test(d.id)});
  for(const d of layout.decks||[]){
    const [x,z]=layout.harborToFoot(d.x,d.z);deck(d,x,z);
    for(const i of [-1,1])harborLights.push([x+i*d.hl*Math.sin(d.yaw||0),z+i*d.hl*Math.cos(d.yaw||0)]);
  }
  for(const d of areas){
    if(/^lagoon_stone_/.test(d.id))stones.push([d.x,d.z,d.r]);
    if(d.id==='rb_climb'&&d.path)road(d.path,d.hw*2);
    if(/^(pilly_fort_|lagoon_(dock|cast_head|gilly_)|fort_(stair|landing)|rb_(hb_east|castle|west)|rope_bridge_steps|thornwatch_1)/.test(d.id)&&d.hw&&d.hl)deck(d);
  }
  for(const b of [FM.BRIDGE,...(FM.HIGH_BRIDGES||[])])if(b?.L&&(b===FM.BRIDGE||b.id==='thornwatch_bridge'||b.L>100)){
    decks.push({id:b.id==='thornwatch_bridge'?b.id:b===FM.BRIDGE?'rope_crossing':'high_crossing',x:(b.ax+b.bx)/2,z:(b.az+b.bz)/2,
      hw:Math.max(b.half||2,2),hl:b.L/2,yaw:Math.atan2(b.bx-b.ax,b.bz-b.az),bridge:true});
  }
  for(const [list,kind] of [[spots?.trees,0],[spots?.palms,1]])for(const t of list||[])trees.push([t[0],t[2],kind]);
  trees.sort((a,b)=>a[1]-b[1]);
  for(let z=-730;z<710;z+=24)for(let x=-870;x<640;x+=24){
    const h=FM.H(x,z);
    if(h>46&&[[24,0],[0,24],[24,24],[-24,24]].every(([u,v])=>h>FM.H(x+u,z+v)&&h>FM.H(x-u,z-v)))
      peaks.push([x,z,Math.min(24,h*.18+5)]);
  }
  function add(id,kind,name,p=point(id),rank=1){
    if(p&&Number.isFinite(p.x)&&Number.isFinite(p.z)&&!places.some(q=>q.id===id))
      places.push({id,kind,name,x:p.x,z:p.z,rank});
  }
  const names={lighthouse:'Harbor Light',sandbar_lh:'Sandbar Light',southstar_lh:'Southstar Light',crimson_lh:'Crimson Light'};
  for(const p of FM.LIGHTHOUSES||[])add(p.id,'light',names[p.id]||p.name||'Lighthouse',p,0);
  add('pilly_stronghold','bastion','Pilly Fort',point('pilly_stronghold'),0);
  for(const s of STATIONS)if(FM.CO?.COAST_ON||point(s.id))add(s.id,({thornwatch:'bastion',cape_ember:'ember',bell_bone:'salvage'})[s.id],s.name,s,0);
  if(layout.decks?.some(d=>d.remote))add('crimson_wharf','quay',WHARF_NAME,{x:QUAY.start-5,z:QUAY.z},0);
  for(const side of ['red','blue','yellow']){
    const id=side+'_rook';
    add(id,id,side[0].toUpperCase()+side.slice(1)+' Rook');
  }
  add('skullpeak','skull','Skull Cave',FM.SKULL||point('skullpeak'),0);
  add('jungle_temple','ruins','Sunken Ruins');
  add('mossbeard_outpost','camp','Mossbeard’s Outpost');
  add('valley_yard','rum','Gallows Rum Works');
  add('gilly_shop','fish','Gilly’s Landing',point('gilly_shop')||point('lagoon_dock'));
  add('falls','cascade','Waterfall');
  add('castle','citadel','Crown Citadel',point('fort')||buildingsAt('castle'));
  add('coliseum','arena','Bloodstone Colosseum',buildingsAt('coliseum'),2);
  if(FM.CO?.COAST_ON){
    const [x,z]=tt(BATTERY.lx,BATTERY.lz);add('battery','cannon','Cannon Hill',{x,z});
    const [qx,qz]=tt(0,2);add('harbor_quay','quay','Harbor Quay',{x:qx,z:qz},0);
    if(FM.PV?.PLAZA_V2){const [x,z]=tt(PARCEL.lx,PARCEL.lz);add('gilded_kraken','houses','Gilded Kraken',{x,z},2);}
  }
  add('cottage_green','houses','Cottage Village',point('cottage_green'),2);
  for(const [id,name] of [['high_bridge','High Bridge'],['hill_round','Fountain Plaza'],['summit_lake','Summit Lake'],['bridge','Hangman’s Bridge'],['cove','Smugglers’ Cove']])
    add(id,'',name,point(id),2);
  add('gallery','houses','The Captains’ Gallery',buildingsAt('gallery'),2);
  add('casino','houses','The Golden Doubloon Casino',buildingsAt('casino'),2);
  const fall=point('falls'),falls=fall&&point('summit_lake')?{...SUMMIT,x:fall.x,z:fall.z}:null;
  const publicMap=makePublicCartography(FM,world,layout.harborToFoot,paths),flow=riverFlowMarks(FM,paths);
  return {places,roads,trees,peaks,stones,squares,decks,falls,harborLights,publicMap,flow};
}
