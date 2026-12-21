// Inventory is a projection of server rows. Never send a display position to the server.
import { sortByRarity } from './raritySort.js';
import { weaponStats, GIFT, MARKET } from './catalog.js';
import { applyMuskUpg, applyGunAcc, gunAccOn } from '../musketUpgrades.js';

export const GROUPS = [
  ['all','All'],['star','Pinned'],['arms','Gear'],['loot','Treasure'],
  ['charts','Maps'],['catch','Catch'],['goods','Goods'],['crew','Crew']
];
export function category(info) {
  if (info.kind === 'island' && info.src === 'crab') return 'catch';
  return ({weapon:'arms',gunacc:'arms',part:'arms',valuable:'loot',map:'charts',
    fish:'catch',island:'goods',parrot:'crew',dup:'crew'})[info.kind] || 'goods';
}
export const vendorPrice = info => Math.max(0,info.fish||0,info.antiques||0,...Object.values(info.sell||{}));
export const cleanText = s => String(s??'').replace(/&(?:amp|lt|gt|quot|#39|#96);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'",'&#96;':'`'})[m]);
export function shownSlots(view, {group='all',query='',sort='default',pins=new Set(),guide=()=>({})}={}) {
  const words=query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const rows=[];
  for (let i=0;i<view.length;i++){
    const v=view[i], s=v?.s;
    if(!s){ if(group==='all'&&!words.length)rows.push({v,i}); continue; }
    if(group!=='all' && !(group==='star'?pins.has(s.key):category(s.info)===group))continue;
    if(words.length){
      const inf=s.info, g=guide(s);
      const hay=[cleanText(inf.name),inf.kind,inf.rarity,inf.slot,inf.acc,inf.id?.replaceAll('_',' '),
        s.chart?.title,s.chart?.code,s.chart?.clue,...(g.tags||[])].join(' ').toLowerCase();
      if(!words.every(word=>hay.includes(word)))continue;
    }
    rows.push({v,i});
  }
  if(sort==='default')return rows;
  const full=rows.filter(row=>row.v), empty=rows.filter(row=>!row.v);
  const by=r=>r.v.s.info;
  if(sort==='name')full.sort((a,b)=>by(a).name.localeCompare(by(b).name));
  if(sort==='value')full.sort((a,b)=>vendorPrice(by(b))-vendorPrice(by(a)));
  if(sort==='count')full.sort((a,b)=>b.v.n-a.v.n);
  return [...sortByRarity(full,sort,by),...empty];
}

// Preserve per-copy attachments through reorder, refresh and changing server order.
// A physical slot with no gid (legacy save) only claims an unreserved copy.
export function bindCopies(order,guns) {
  const pool=new Map(guns.filter(g=>g?.gid&&g.place==='bag').map(g=>[g.gid,g]));
  for(const entry of order)if(entry?.gid){
    if(pool.get(entry.gid)?.item===entry.k)pool.delete(entry.gid);
    else delete entry.gid;
  }
  for(const entry of order)if(entry?.k.startsWith('wpn:musket:')&&!entry.gid){
    for (const [gid,g] of pool) if(g.item===entry.k){entry.gid=gid;pool.delete(gid);break;}
  }
  return order;
}
export function stackCopies(order) {
  const seen=new Map(),out=order.map(e=>e?{...e}:null);
  let merged=0;
  out.forEach((e,i)=>{
    if(!e || /^(wpn|par|map):/.test(e.k))return;
    if(!seen.has(e.k)){seen.set(e.k,i);return;}
    out[seen.get(e.k)].n+=e.n;out[i]=null;merged++;
  });
  return {out,merged};
}
export function intInRange(value,min,max){
  if(!/^\d+$/.test(String(value)))return null;
  const n=Number(value);
  return Number.isSafeInteger(n)&&n>=min&&n<=max?n:null;
}
export function available(s,n,mode){
  const tradable=s.tradeable===true?s.qty:Math.max(0,Math.trunc(Number(s.tradeable)||0));
  if(mode==='bag')return Math.min(s.info.kind==='weapon'?1:n,s.qty,GIFT.maxQty);
  return Math.min(s.qty,tradable,mode==='market'?999:100000);
}
export function listingPrice(value){return intInRange(value,MARKET.minPrice,MARKET.maxPrice);}

// Mirror arena baselines and the exact order of the battle.js modifiers.
const BASE={sword:{dmg:19,reach:2.5,cool:.55},musket:{dmg:19,range:60,wide:.55,reload:1.25}};
export function weaponReadout(i,flags={},acc={}){
  const slot=i.slot, musket=slot==='musket';
  const raw=weaponStats(slot,i.rarity,BASE[slot],flags.weapon_stats,flags.musket_levels?i.level:0);
  if(!musket)return [['Damage',raw.dmg,''],['Reach',raw.reach,'m'],['Recovery',raw.cool,'s',true]];
  const stats=applyGunAcc(applyMuskUpg(raw,i.rarity),gunAccOn()?acc:{});
  return [['Damage',stats.dmg,''],['Range',stats.range,'m'],['Reload',stats.reload,'s',true],['Spread',stats.wide,'',true]];
}
