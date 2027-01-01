import { escHtml as esc } from '../safe.js';
import { heldGold, formatGoldAmount as fmt } from '../goldFormat.js';
import { RARITY_COLOR, IDOL_SHARDS, itemInfo, MARKET } from './catalog.js';
import { GROUPS, cleanText, weaponReadout, vendorPrice, intInRange, listingPrice } from './pack.js';
import { relicForKey } from '../legendary/collection.js';
import { MUSKETS, musketForKey } from '../legendary/firearms.js';
import { itemGuide } from './itemGuide.js';

const icons={
  bag:'M7 7V5a5 4 0 0 1 10 0v2M3 8l3-2h12l3 2v12l-2 2H5l-2-2ZM3 10l7 3m4 0 7-3M10 11h4v5h-4zM6 8v12M18 8v12',
  coin:'M20 12a8 8 0 1 1-16 0a8 8 0 1 1 16 0ZM12 7l3 5-3 5-3-5Z',
  lock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
  unlock:'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0m-4 8v2',
  glass:'M17 10a7 7 0 1 1-14 0a7 7 0 1 1 14 0Zm-2 5 6 6',
  close:'M6 6l12 12M6 18 18 6',
  all:'M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z',
  star:'M12 2l3 6.4 7 1-5 5.1 1.2 6.8L12 18l-6.2 3.3L7 14.5 2 9.4l7-1Z',
  arms:'M3 3l4 1 11 11-3 3L4 7Zm10 16 6-6m-2 4 4 4M4 21l4-4m-3-3 5 5m-4-3 3-3m4-4 5-5 3-1-1 4-5 5',
  loot:'M3 10V8a4 4 0 0 1 4-4h10a4 4 0 0 1 4 4v12H3Zm0 0h7m4 0h7M7 4v16M17 4v16M10 9h4v5h-4z',
  charts:'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3Zm7-3v17m6-14v17M5 12l2-3m-2 0 2 3',
  catch:'M7 12Q13 2 22 12 13 22 7 12ZM7 12 2 7v10Zm10-1v.3m-4-3q-2 4 0 8',
  goods:'M4 5l8-3 8 3v14l-8 3-8-3Zm0 0 8 3 8-3M12 8v14m-8-4 8-9 8 9',
  crew:'M6 21l3-9c0-7 3-10 7-10q6 1 6 7h-5l-1 6-10 6Zm5-9 3-4m2-3h.2M6 15l-4 5',
  sort:'M3 5h11M3 11h8m-8 6h5m10-13v16l-4-4m4 4 4-4',
  stack:'M2 7l10-5 10 5-10 5Zm0 5 10 5 10-5M2 17l10 5 10-5',
  refresh:'M4 11a8 8 0 0 1 14-5l2 2V3M20 8h-6m6 5a8 8 0 0 1-14 5l-2-2v5m0-5h6'
};
export function icon(id){
  return `<svg class="ip-ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[id]}"/></svg>`;
}
export const rose=`<svg class="ip-rose" aria-hidden="true" viewBox="0 0 200 200" fill="none" stroke="currentColor">
 <circle cx="100" cy="100" r="80"/><circle cx="100" cy="100" r="74" stroke-width="6" stroke-dasharray="1 4.167"/><circle cx="100" cy="100" r="65"/>
 ${Array.from({length:8},(_,i)=>`<g transform="rotate(${i*45} 100 100)"><path d="M100 ${i%2?33:4} 112 76 100 100 88 76Z"/><path d="M100 ${i%2?33:4} 112 76 100 100Z" fill="currentColor" opacity=".4"/></g>`).join('')}</svg>`;

export function panelHtml(){
  return `<div class="iv-box" role="dialog" aria-modal="true" aria-labelledby="ip-title">
  <div class="iv-head"><span class="ip-brand">${icon('bag')}</span><span class="iv-title" id="ip-title">Inventory</span>
  <small></small><span class="iv-slots" hidden></span><span class="ip-money" hidden></span>
  <button type="button" class="iv-x" aria-label="Close inventory">${icon('close')}</button></div>
  <div class="ip-notice" role="status" hidden></div>
  <div class="ip-tools">
    <label class="ip-find">${icon('glass')}<input type="search" maxlength="70" placeholder="Search items" aria-label="Search inventory" autocomplete="off" spellcheck="false"></label>
    <label class="ip-sort">${icon('sort')}<select aria-label="Sort inventory"><option value="default">Slot order</option><option value="desc">Rarest first</option><option value="asc">Common first</option><option value="name">Name A–Z</option><option value="value">Unit value</option><option value="count">Quantity</option></select></label>
    <button type="button" data-pack="merge" aria-label="Merge split stacks" title="Merge split stacks">${icon('stack')}<span>Stack</span></button>
  </div>
  <div class="iv-tabs"></div><div class="iv-grid" aria-label="Inventory slots"></div><div class="iv-act" aria-label="Item details"></div>
  </div>`;
}
export const tabsHtml=(group,arranging)=>GROUPS.map(([key,title])=>
  `<button type="button" role="tab" aria-label="${title}" aria-selected="${group===key}" title="${title}" data-group="${key}" class="${key===group?'on':''}" ${arranging?'disabled':''}>${icon(key)}<span>${title}</span></button>`).join('');

export function paintHeader(el,meter,gold){
  const currency=el.querySelector('.ip-money'), haul=el.querySelector('.iv-slots');
  currency.hidden=!Number.isFinite(gold);
  currency.innerHTML=`${icon('coin')}${fmt(heldGold(gold))}<span>Booty</span>`;
  const limited=Number.isFinite(meter.max);
  haul.innerHTML=`<span>Haul</span> ${meter.used} / ${limited?meter.max:'∞'}${limited?`<i><b style="width:${Math.min(100,meter.used*100/meter.max)}%"></b></i>`:''}`;
  haul.title='Each loose weapon and each item type takes a haul slot. Maps and equipped weapons are excluded. Splitting a stack uses no extra capacity.';
}

function readout(info,flags,acc,primary,worn){
  const previous=primary&&weaponReadout(primary,flags,worn);
  const rows=weaponReadout(info,flags,acc);
  return `<div class="ip-stats">${rows.map(([name,val,unit,lower],i)=>{
    const d=previous?+(val-previous[i][1]).toFixed(3):0;
    return `<div><span>${name}</span><strong>${val}${unit}</strong>${d?`<em class="${(d<0)===!!lower?'up':'down'}">${d>0?'+':''}${d}</em>`:''}</div>`;
  }).join('')}</div>`;
}
export function itemCard({s,n,pinned,locked,eq,art,flags,acc,primary,worn,all}) {
  const i=s.info, g=itemGuide(s), color=RARITY_COLOR[i.rarity]||RARITY_COLOR.common;
  const arm=i.kind==='weapon', kind=arm?i.slot:({gunacc:'Fitting',dup:'Cosmetic',valuable:'Valuable',island:'Island goods',map:'Treasure map',part:'Material'})[i.kind]||i.kind;
  const piece=relicForKey(s.key)||musketForKey(s.key);
  const heading=piece?.name || s.chart?.title || (arm?`${i.base==='blunder'?'Blunderbuss':i.base+' '+i.slot}`:cleanText(i.name));
  const note=piece?piece.tale:s.chart?`${s.chart.code} · ${s.chart.clue}`:g.effect;
  const prices=i.sell||{fish:i.fish,antiques:i.antiques};
  const best=Object.entries(prices).filter(([,p])=>p>0).sort((a,b)=>b[1]-a[1]);
  const vendors={fish:'Fish Market',antiques:'Treasure Trader',rum:'Harbor Rum Imports',tavern:'Gilded Kraken'};
  const trading=s.tradeable===true?s.qty:Math.max(0,Math.min(s.qty,Number(s.tradeable)||0));
  let extra='';
  if(arm){
    extra+=readout(i,flags,acc,eq?null:primary,worn);
    if(!eq&&primary)extra+=`<p class="ip-small">vs. ${esc(primary.slot==='sword'&&primary.rarity==='legendary'?primary.name:(MUSKETS.find(g=>g.base===primary.base)?.name||primary.base+' '+primary.slot))}</p>`;
    if(i.slot==='musket'){
      const mods=Object.values(acc||{}).filter(Boolean).map(key=>itemInfo(key)?.name).filter(Boolean);
      if(mods.length)extra+=`<p class="ip-small ip-fittings">Fitted · ${mods.map(esc).join(' · ')}</p>`;
    }
  }
  if(s.key==='val:idol_shard')extra+=`<div class="ip-progress"><progress max="${IDOL_SHARDS}" value="${s.qty}"></progress>${s.qty} / ${IDOL_SHARDS} shards</div>`;
  if(i.src==='plot'){
    const qty=id=>all.find(item=>item.key==='isl:'+id)?.qty||0;
    extra+=`<p class="ip-small">${Math.floor(Math.min(qty('island_cane')/2,qty('island_spices')))} batches ready at Gallows Rum Works</p>`;
  }
  const hero=`<div class="ip-hero">${rose}${art}<div class="ip-fav">
    <button type="button" data-pack="pin" aria-label="${pinned?'Unpin':'Pin'} item type" title="Pin this item type" aria-pressed="${pinned}">${icon('star')}</button>
    <button type="button" data-pack="protect" aria-label="${locked?'Unlock':'Protect'} item type" title="Protect this item type in inventory and shops" aria-pressed="${locked}">${icon(locked?'lock':'unlock')}</button>
    </div></div>`;
  const status=eq?'Equipped':`${fmt(n)} held${s.qty!==n?' · '+fmt(s.qty)+' total':''}`;
  return `<section class="ip-card" style="--tier:${color}">
    ${hero}<div class="ip-body">
    <div class="ip-tier"><span>${esc(i.rarity)}</span><i>${esc(kind)}</i>${i.level&&flags.musket_levels?`<i>Lv ${i.level}</i>`:''}</div>
    <h2>${esc(heading)}</h2>
    <div class="ip-facts"><span>${status}</span>${best.length&&trading?`<span>${icon('coin')} ${fmt(vendorPrice(i))}${n>1?' each':''}</span>`:''}</div>
    ${extra}<p>${esc(note)}</p>
    ${best.length&&trading&&!arm?`<p class="ip-small">${best.map(([k,p])=>esc(vendors[k])+(best.length>1?' · '+fmt(p):'')).join(' &nbsp; / &nbsp; ')}</p>`:''}
    ${trading<s.qty&&!eq?`<p class="ip-small">${trading?trading+' of '+s.qty+' available to sell':arm?'Shop weapon · gifts allowed, resale unavailable':'Resale unavailable'}</p>`:''}
    ${locked?'<p class="ip-locknote">Protected here on this device. Unlock to sell, list, give, drop or salvage. PvP loot rules still apply.</p>':''}
    </div></section>`;
}
export function numberControls(a){
  const input=a.querySelector('input.n, input.sp');
  if(!input)return;
  const controls=document.createElement('div');
  controls.className='ip-count';
  controls.innerHTML='<span>Quantity</span><button type="button" aria-label="Decrease quantity">−</button><button type="button" aria-label="Increase quantity">+</button><button type="button" aria-label="Set maximum quantity">Max</button>';
  input.before(controls);
  const [minus,plus,max]=controls.querySelectorAll('button');
  controls.insertBefore(input,plus);input.inputMode='numeric';input.step='1';
  const adjust=d=>{
    const n=intInRange(input.value,1,+input.max)||0;
    input.value=Math.min(+input.max,Math.max(1,d?(n+d):+input.max));input.dispatchEvent(new Event('input',{bubbles:true}));
  };
  minus.onclick=()=>adjust(-1);plus.onclick=()=>adjust(1);max.onclick=()=>adjust(0);
}
export function validateFields(a,unit=0){
  const input=a.querySelector('.n,.sp'),price=a.querySelector('.pr');
  if(!input&&!price)return;
  const help=document.createElement('small');help.className='ip-validation';help.setAttribute('aria-live','polite');
  const affected=[...a.querySelectorAll('[data-a]')].filter(b=>!b.disabled&&['drop','give','sell','list','isell','splitgo'].includes(b.dataset.a));
  function sync(){
    const n=input?intInRange(input.value,1,+input.max):1;
    const p=price?listingPrice(price.value):null;
    const valid=n&&(!price||p);
    if(input)input.setAttribute('aria-invalid',String(!n));
    if(price)price.setAttribute('aria-invalid',String(!p&&!!price.value));
    for(const b of affected)b.disabled=!valid;
    help.textContent=!n?'Enter a whole number from 1 to '+fmt(input.max):
      price?(p?'Listing total · '+fmt(p)+' Booty for '+fmt(n):'Total price · '+fmt(MARKET.minPrice)+'–'+fmt(MARKET.maxPrice)+' Booty'):
      unit?'Base payout · '+fmt(unit*n)+' Booty':'';
    help.hidden=!help.textContent;
  }
  if(price){price.placeholder='Total Booty';price.addEventListener('input',sync);}
  input?.addEventListener('input',sync);
  a.appendChild(help);sync();
}
