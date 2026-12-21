import { MARKET, KEY_RE } from './catalog.js';
import { available, intInRange, cleanText, category, vendorPrice } from './pack.js';
import { rarityRank } from './raritySort.js';

// mkt_browse is a window of the cheapest open listings. Never assume it is a full account history.
export function normalizeListings(input, lookup) {
  const out = [], seen = new Set();
  for (const raw of Array.isArray(input) ? input : []) {
    if (!raw || typeof raw.item !== 'string' || (!KEY_RE.test(raw.item) && !/^map:[a-z0-9_-]{1,80}$/i.test(raw.item)) || !lookup(raw.item)) continue;
    const id = intInRange(raw.id,1,Number.MAX_SAFE_INTEGER);
    const qty = intInRange(raw.qty,1,999);
    const price = intInRange(raw.price,1,Number.MAX_SAFE_INTEGER);
    if (!id || !qty || !price || seen.has(id)) continue;
    seen.add(id);
    out.push({...raw,id,qty,price,mine:raw.mine===true,seller:String(raw.seller||'Pirate')});
  }
  return out;
}
export function marketLimits(limits) {
  const positive = (v, d) => intInRange(v,1,Number.MAX_SAFE_INTEGER) || d;
  const minPrice = positive(limits?.minPrice, MARKET.minPrice);
  const maxPrice = positive(limits?.maxPrice, MARKET.maxPrice);
  return {
    minPrice: minPrice <= maxPrice ? minPrice : MARKET.minPrice,
    maxPrice: minPrice <= maxPrice ? maxPrice : MARKET.maxPrice,
    maxActive: positive(limits?.maxActive,MARKET.maxActive),
    feePct: intInRange(limits?.feePct,0,100) ?? MARKET.feePct
  };
}
export function counterPrice(s, mode) {
  if (mode==='market') return 0;
  return Math.max(0,Number(s.info.kind==='island' ? s.info.sell?.[mode] : s.info[mode]) || 0);
}
// Tradeable is already net of shop purchases. Test kit copies are included in that number.
export function saleLimit(s, mode, data) {
  const kit = data.flags?.test_only_lock ? intInRange(s.kit,0,s.qty) || 0 : 0;
  const active = data.equipped?.[s.info.slot] === s.key || (s.info.kind==='parrot' && data.parrotEquipped===s.key.slice(4));
  const n = s.tradeable === true ? s.qty : (intInRange(s.tradeable,0,s.qty) || 0);
  const transferable = Math.min(n-kit, s.qty-Number(active));
  const cap = ['weapon','parrot','map'].includes(s.info.kind) ? 1 : s.info.kind==='island' ? 999 : 100000;
  return Math.max(0,Math.min(cap,available({...s,tradeable:transferable},s.qty,mode)));
}
export function saleQuote({qty, price, limit, unit, listing, fee, limits=MARKET}) {
  const count = intInRange(qty,1,limit);
  if (!count) return {error:'Choose a whole quantity from 1 to '+limit+'.'};
  const amount = listing ? intInRange(price,limits.minPrice,limits.maxPrice) : count*unit;
  if (!Number.isSafeInteger(amount) || amount<=0)
    return {error:'Total must be '+limits.minPrice.toLocaleString('en-US')+'–'+limits.maxPrice.toLocaleString('en-US')+' Booty.'};
  const cut = listing && fee ? Math.floor(amount*limits.feePct/100) : 0;
  return {count,amount,cut,net:amount-cut,each:amount/count};
}
export function browseRows(rows,{query='',group='all',sort='price',pins=new Set(),funds=Infinity}={}) {
  const words=query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matches=rows.filter(r=>{
    if (group==='star' ? !pins.has(r.key) : group!=='all' && category(r.info)!==group) return false;
    if (r.listing && r.price>funds) return false;
    if (!words.length) return true;
    const names=[r.name,cleanText(r.info.name),r.info.kind,r.info.slot,r.info.rarity,r.chart?.title,r.listing?.seller,r.key.split(':')[1]?.replaceAll('_',' ')].join(' ').toLowerCase();
    return words.every(t=>names.includes(t));
  });
  const amount=r=>r.price || vendorPrice(r.info);
  const unit=r=>r.listing ? r.price/r.qty : amount(r);
  const orders={
    price:(a,b)=>amount(a)-amount(b), high:(a,b)=>amount(b)-amount(a), unit:(a,b)=>unit(a)-unit(b),
    name:(a,b)=>a.name.localeCompare(b.name),count:(a,b)=>b.qty-a.qty,
    rare:(a,b)=>rarityRank(b.info)-rarityRank(a.info) || (b.info.level||0)-(a.info.level||0)
  };
  const compare=orders[sort]||orders.price;
  return matches.sort((a,b)=>compare(a,b) || (a.listing ? a.listing.id-b.listing.id : a.name.localeCompare(b.name)));
}
