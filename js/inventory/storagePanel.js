// The adapter owns network requests and persisted inventory. Never mutate its
// rows, or use the order of a filtered/sorted grid to identify a chest slot.
import { escHtml as esc } from '../safe.js';
import { formatGoldAmount as fmt, heldGold } from '../goldFormat.js';
import { itemInfo, RARITY_COLOR } from './catalog.js';
import { shownSlots, cleanText, intInRange, GROUPS, category } from './pack.js';
import { getSort, setSort } from './raritySort.js';
import { itemGuide } from './itemGuide.js';
import { itemIconHtml } from './itemIcon.js';
import { icon } from './packPanel.js';
import { getPackPreferences } from './packPreferences.js';
import { storageStyle } from './storageStyle.js';

const sorts = {default:'Slot order',desc:'Rarest first',asc:'Common first',name:'Name A–Z',value:'Unit value',count:'Quantity'};
const sides = ['bag', 'chest'];
const glyphs = {
  hull:'M4 6h16v7M12 3v9M2 11l10-3 10 3-3 7-7 3-7-3zM12 10v11M8 6V3h8v3',
  cottage:'m2 11 10-9 10 9M5 9v12h14V9m-9 12v-8h4v8M16 5V3h3v5',
  right:'M3 12h18m-7-7 7 7-7 7', left:'M21 12H3m7-7-7 7 7 7',
  exit:'M10 3H4v18h6M9 12h12m-5-5 5 5-5 5',
  plus:'M12 4v16m-8-8h16', minus:'M4 12h16'
};
const glyph = k => `<svg class="ip-ico" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${glyphs[k]}"/></svg>`;
const stamp = ship => `<svg class="hs-horizon" viewBox="0 0 320 76" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
  <circle cx="152" cy="42" r="33" stroke-dasharray="1 2.2"/><circle cx="152" cy="42" r="29"/>
  <path opacity=".5" d="M1 63q19 1 30-7l22-15 16 6 10-7 36 20m82-1 31-8 16-9 10 3 18-11 20 16 28 6M1 66h318m-262 4h194m-147 4h90"/>
  <path d="M69 27q7-2 11 4 3-6 12-7m122-5q5-3 9 3 4-6 10-5M203 33q4-2 7 2 3-4 8-4"/>
  ${ship ? `<path fill="#193138" d="m101 53 12 10h68l16-13-12 2v-6h-23v5l-40 3-24-6zm9 5 72-2 7-5M151 52V1l-18 5 18 3m21 36V8l-12 4 12 3m-46 36V15l-11 3 11 3"/>
  <path fill="currentColor" fill-opacity=".32" d="M148 9q-10 13-4 33l-20 2q7-24 24-35zm5 0 2 34 14 2q-11-20-16-36zm-29 14-2 23-20-2q13-9 22-21zm52-3-1 21 17 1Z"/>
  <path d="M74 64h152M95 50l31 3 26-50 30 44M122 33l49-6m-47-5 50-6m-50 45h45" />` :
  `<path fill="#183237" d="m113 61 9-7V36l21-21 38 5 17 20-6-1v22zm6-22 25-21 14 18 34 3m-38-3v23m4-39v-9h8v10m-40 39V44h8v16m8-17h8v8h-8zm22-1h8v9h-8zm14 0h8v9h-8zm-70 21h92M131 33h15m-8-4v8"/>
  <path d="M87 60q12-8 26-2m-26-30q9-3 17 4 2-8 12-9-5 6-10 11 6-3 13 4-7-3-14-2 4 4 3 12-1-6-5-11-8 4-13 11 1-9 12-13-11 0-17 6 1-5 13-8zm13 7q-1 16 8 23m-6-22q1 17 9 21m78 3q6-9 12-4 4-9 10-6 2-8 12-6 8 0 12 9l5 3"/>`}
</svg>`;

function project(row, side, index) {
  const key=row.item, info=itemInfo(key) || {kind:'unknown',name:'Unknown item',rarity:'common'};
  if (info.kind==='parrot' && row.pet) {
    const level=Math.min(10,Math.floor(Math.sqrt(Math.max(0,+row.pet.xp||0)/100)));
    info.color=row.pet.color;
    info.name=String(row.pet.name||'Parrot')+' · Lv '+level;
    info.level=level;
    info.rarity=level>=8?'legendary':level>=6?'epic':level>=4?'rare':level>=1?'uncommon':'common';
  }
  const gid=row.gid ?? row.meta?.gid;
  const identity=JSON.stringify([side,key,gid ?? (side==='chest'?row.slot:index)]);
  const n=info.kind==='weapon'?1:row.qty;
  const name=cleanText(info.name).replace(/^(Common|Uncommon|Rare|Epic|Legendary) /,'').replace(/ · Lv \d+$/,'');
  const mods=Object.values(row.meta?.acc||row.acc||{}).filter(Boolean).map(k=>itemInfo(k)?.name).filter(Boolean);
  return {row, side, n, name, gid, identity, mods, s:{key,info,qty:n}};
}
function artwork(entry) {
  return `<i aria-hidden="true">${itemIconHtml(entry.s.info,'?',entry.s.key)}</i>`;
}
function cell(entry, selected, pins) {
  const {row,n,side,gid,name,s:{info,key},mods}=entry;
  const tier=RARITY_COLOR[info.rarity]||RARITY_COLOR.common;
  const qty=n>1?'×'+fmt(n):info.level!=null?'L'+info.level:'';
  const badge=entry.locked||row.equipped?icon('lock'):pins.has(key)?icon('star'):'';
  return `<button type="button" class="hs-slot${row.equipped?' eq':''}${selected?' sel':''}" data-side="${side}" data-item="${esc(key)}" data-qty="${n}" data-row="${entry.index}"
    ${side==='chest'?`data-slot="${Number(row.slot)}"`:''}${gid?` data-gid="${esc(String(gid))}"`:''}
    style="--tier:${tier}" aria-pressed="${selected}" aria-label="${esc(cleanText(info.name))}, ${n}${row.equipped?', equipped':entry.locked?', protected':''}" title="${esc(cleanText(info.name))}">
    ${artwork(entry)}<span>${esc(name)}</span>${badge?`<b class="hs-badge">${badge}</b>`:''}
    ${qty?`<b class="hs-qty">${esc(qty)}</b>`:''}
    ${row.equipped?'<b class="hs-lock">Equipped</b>':mods.length?`<b class="hs-accpip">${mods.length}/4</b>`:''}
  </button>`;
}
function pane(side) {
  return `<section class="hs-col" data-pane="${side}">
    <button type="button" class="hs-pane-head" data-open-side="${side}" aria-controls="hs-${side}">
      ${icon(side==='bag'?'bag':'loot')}<span></span><small class="hs-cap" data-${side==='bag'?'bag-':''}cap></small><i></i>
    </button>
    <div class="hs-grid" data-${side} id="hs-${side}"></div></section>`;
}
const shell = () => `<div class="hs-box" role="dialog" aria-modal="true" aria-labelledby="hs-title" tabindex="-1">
  <div class="hs-head">
    <div class="hs-emblem"></div><div class="hs-label"><small data-sub></small><span id="hs-title">Storage</span></div>
    <div class="hs-view"></div><div class="hs-money"></div>
    <button type="button" data-a="upgrade"></button>
    <button type="button" data-a="leave" title="Leave cottage" aria-label="Leave cottage">${glyph('exit')}</button>
    <button type="button" class="hs-x" data-a="close" aria-label="Close storage">${icon('close')}</button>
  </div>
  <div class="hs-tools">
    <label>${icon('glass')}<input type="search" maxlength="70" placeholder="Search items" aria-label="Search storage and backpack" autocomplete="off" spellcheck="false"></label>
    <label>${icon('sort')}<select data-sort aria-label="Sort storage">${Object.entries(sorts).map(([key,label])=>`<option value="${key}">${label}</option>`).join('')}</select></label>
    <div class="hs-filters" role="tablist" data-filters aria-label="Categories"></div>
  </div>
  <div class="hs-cols">${sides.map(pane).join('')}</div>
  <div class="hs-foot"></div>
  <div class="hs-notice" role="status" aria-live="polite" hidden></div>
  <div class="hs-message" hidden></div>
</div>`;

export function createStoragePanel(panel, callbacks) {
  if (!document.getElementById('hs-panel-style')) {
    const style=document.createElement('style');
    style.id='hs-panel-style';style.textContent=storageStyle;document.head.appendChild(style);
  }
  panel.innerHTML=shell();
  const $=q=>panel.querySelector(q);
  const box=$('.hs-box'), input=$('input[type=search]'), sort=$('[data-sort]'), foot=$('.hs-foot'), message=$('.hs-message'), notice=$('.hs-notice');
  const wide=()=>!window.matchMedia('(max-width:640px) and (orientation:portrait), (max-width:500px)').matches;
  let state=null, group='all', active='bag', pins=new Set(), selected=null, busy=false, confirming=false;
  let rows={bag:[],chest:[]}, filtered={bag:[],chest:[]}, session=0, timer, drag;
  const title=side=>side==='bag'?'Backpack':state.ship?'Ship cargo':'Cottage chest';
  const dest=side=>side==='bag'?'chest':'bag';
  const canUse=()=>state&&!busy&&!confirming&&message.hidden;
  function announce(text,error=false) {
    clearTimeout(timer);notice.hidden=false;notice.textContent=text;
    notice.classList.toggle('hs-alert',error);
    timer=setTimeout(()=>{notice.hidden=true;},error?4000:2400);
  }
  function hide() {
    ++session;state=null;selected=null;busy=false;confirming=false;cancelDrag();
    clearTimeout(timer);notice.hidden=true;box.removeAttribute('aria-busy');
    rows={bag:[],chest:[]};filtered={bag:[],chest:[]};
    for(const side of sides) $('[data-'+side+']').replaceChildren();
    foot.replaceChildren();
  }
  function loading() {
    hide();box.dataset.status='loading';message.hidden=false;
    $('.hs-money').textContent='';$('.hs-view').replaceChildren();$('.hs-emblem').innerHTML=icon('loot');
    $('#hs-title').textContent='Storage';$('[data-sub]').textContent='';
    message.innerHTML='<div role="status">Opening storage…</div>';box.focus({preventScroll:true});
  }
  function error(text) {
    loading();box.dataset.status='error';
    message.innerHTML=`<div role="alert">${esc(text||'Storage is unavailable.')}</div><button type="button" data-a="retry">${icon('refresh')} Retry</button>`;
    $('[data-a=retry]').focus({preventScroll:true});
  }
  function show(next) {
    const fresh=!state||next.id!==state.id||next.who!==state.who;
    if(fresh){
      hide();group='all';active='bag';input.value='';
      sort.value=getSort('storage');
      try {
        const choice=localStorage.getItem('pfp_storage_sort_v1:'+String(next.who||'me').toLowerCase());
        if(Object.hasOwn(sorts,choice))sort.value=choice;
      } catch {}
      $('.hs-emblem').innerHTML=glyph(next.ship?'hull':'cottage');
      $('.hs-view').innerHTML=stamp(next.ship);
      $('#hs-title').textContent=next.ship?'Hull storage':'Cottage storage';
      $('[data-sub]').textContent=next.ship?'Captain’s quarters':next.name;
      $('[data-a=leave]').hidden=!!next.ship;
    }
    state=next;confirming=false;message.hidden=true;box.dataset.status='ready';
    const prefs=getPackPreferences(state.who);
    pins=state.pins||prefs.pins;
    $('.hs-money').innerHTML=`${icon('coin')} ${fmt(heldGold(state.gold))}<small>Booty</small>`;
    const upgrade=$('[data-a=upgrade]'), count=extraSlots();
    upgrade.disabled=!count;upgrade.hidden=state.ship;
    upgrade.innerHTML=count?`${glyph('plus')}${fmt(count)} slots<span> · ${fmt(state.upgradePrice)} Booty</span>`:'Max slots';
    upgrade.title=count?`Expand by ${count} slots for ${fmt(state.upgradePrice)} Booty`:'Fully expanded';
    const categories=new Set();
    for(const side of sides){
      rows[side]=state[side].map((r,i)=>{
        const entry=project(r,side,i);
        entry.locked=!!r.locked||prefs.locks.has(r.item);entry.index=i;
        categories.add(category(entry.s.info));return entry;
      });
      const used=side==='bag'?state.bagUsed:state.chest.length, max=side==='bag'?state.bagCap:state.slots;
      const head=$('.hs-pane-head[data-open-side='+side+']');
      head.querySelector('span').textContent=title(side);
      head.querySelector('small').textContent=fmt(used)+' / '+(max==null?'∞':fmt(max));
      head.classList.toggle('full',max!=null&&used>=max);
      head.style.setProperty('--usage',(max?Math.min(100,used*100/max):0)+'%');
    }
    // Only an empty backpack on first open can start on the other pane.
    // Once a side is chosen, filtering and refreshes must never reverse the
    // direction of the primary action (Store vs Withdraw).
    if(fresh&&!rows.bag.length&&rows.chest.length)active='chest';
    const groups=GROUPS.filter(([k])=>['all','star','arms','loot','catch','goods'].includes(k)||categories.has(k));
    if(!groups.some(([key])=>key===group))group='all';
    $('[data-filters]').innerHTML=groups.map(([k,label])=>`<button type="button" role="tab" data-f="${k}" title="${label}">${icon(k)}<span>${label}</span></button>`).join('');
    render(fresh);
    if(fresh)box.focus({preventScroll:true});
  }
  function extraSlots(){return Math.max(0,Math.min(state.maxSlots-state.slots,state.upgradeSlots));}
  function reason(entry,n) {
    const {side,row}=entry;
    if(row.equipped)return 'Unequip this item in your inventory first.';
    if(side==='bag'&&entry.locked)return 'Unlock this item in your inventory first.';
    if(row.blocked)return row.blocked;
    if(row.limit===0)return 'No copies can move.';
    if(entry.s.info.kind==='unknown')return 'This item is unavailable.';
    if(side==='bag'&&state.chest.length>=state.slots&&(entry.s.info.kind==='weapon'||!state.chest.some(x=>x.item===row.item)))
      return 'Storage full. Withdraw an item to make room.';
    if(side==='chest'&&state.canTake&&!state.canTake(row,n))return 'Backpack full. Store an item to make room.';
    return '';
  }
  function render(reset=false) {
    cancelDrag();
    const was=selected?.identity;
    for(const b of panel.querySelectorAll('[data-f]')){
      b.classList.toggle('on',b.dataset.f===group);b.setAttribute('aria-selected',String(b.dataset.f===group));
    }
    for(const side of sides)filtered[side]=shownSlots(rows[side],{query:input.value,sort:sort.value,group,pins,guide:itemGuide}).map(x=>x.v);
    const list=filtered[active];
    selected=list.find(x=>x.identity===was)||list.find(x=>!reason(x,1))||list[0];
    for(const side of sides){
      const grid=$('[data-'+side+']'), pos=reset?0:grid.scrollTop;
      const browsing=!input.value&&group==='all', found=filtered[side];
      let html=found.map(x=>cell(x,x===selected,pins)).join('');
      if(!found.length){
        const other=dest(side);
        const switchSide=filtered[other].length?`<button type="button" data-open-side="${other}">Show ${browsing?'':'matching '}${title(other)} items</button>`:'';
        const message=browsing?`${icon(side==='bag'?'bag':'loot')}${title(side)} is empty`:`No matching items <button type="button" data-a="reset">Clear filters</button>`;
        html=`<div class="hs-empty">${message}${switchSide}</div>`;
      }
      const available=side==='bag'?(state.bagCap??state.bagUsed)-state.bagUsed:state.slots-state.chest.length;
      if(browsing&&available>0)html+='<div class="hs-slot hs-empty-slot" aria-hidden="true" data-empty="1"></div>'.repeat(Math.min(available,12));
      grid.innerHTML=html;grid.scrollTop=pos;
    }
    details();
  }
  function select(el) {
    if(!canUse())return;
    const entry=rows[el?.dataset.side]?.[+el?.dataset.row];
    if(!entry||!panel.contains(el)||!filtered[entry.side].includes(entry))return;
    active=entry.side;selected=entry;details();
  }
  const limit=entry=>Math.min(999,entry.n,entry.row.limit??entry.n);
  function details() {
    box.dataset.side=active;
    for(const h of panel.querySelectorAll('.hs-pane-head[data-open-side]'))h.setAttribute('aria-pressed',String(h.dataset.openSide===active));
    for(const el of panel.querySelectorAll('.hs-slot.sel')){el.classList.remove('sel');el.setAttribute('aria-pressed','false');}
    if(!selected){
      foot.innerHTML=`<div class="hs-empty">${icon('stack')} Select an item to move it to ${title(dest(active)).toLowerCase()}.</div>`;
      return;
    }
    const {index,n,name,s:{info},mods}=selected;
    const el=$('[data-side='+active+'][data-row="'+index+'"]');
    el.classList.add('sel');el.setAttribute('aria-pressed','true');
    const blocked=reason(selected,1), depositing=active==='bag';
    const colour=RARITY_COLOR[info.rarity]||RARITY_COLOR.common;
    const controls=`<div class="hs-controls">
      <div class="hs-numbers">
        <button type="button" data-a="minus" aria-label="Decrease quantity">${glyph('minus')}</button>
        <input type="number" class="hs-qty-input" aria-label="Quantity" inputmode="numeric" min="1" step="1" max="${limit(selected)}" value="${limit(selected)}">
        <button type="button" data-a="plus" aria-label="Increase quantity">${glyph('plus')}</button>
      </div>
      <button type="button" data-a="half" data-sp-set="half">Half</button>
      <button type="button" data-a="all" data-sp-set="all">${n>limit(selected)?'Max':'All'}</button>
    </div>`;
    foot.innerHTML=`<div class="hs-focus" style="--tier:${colour}">
      ${artwork(selected)}<div><small>${esc(info.rarity)} · ${fmt(n)} held${info.level?' · Lv '+info.level:''}</small>
      <strong>${esc(name)}</strong><span class="hs-preview"></span></div></div>
      ${blocked?`<div class="hs-blocked">${icon('lock')} ${esc(String(blocked))}</div>`:`
      ${n>1?controls:''}<button type="button" data-a="transfer" class="hs-main">
      ${depositing?'':glyph('left')}<span></span>${depositing?glyph('right'):''}</button>`}`;
    if(!blocked)preview();
  }
  function preview() {
    const field=$('.hs-qty-input'), button=$('[data-a=transfer]');
    if(!button||!selected)return;
    const n=field?intInRange(field.value,1,limit(selected)):1;
    const why=n?reason(selected,n):'Enter 1–'+fmt(limit(selected))+' whole items.';
    if(field){
      field.setAttribute('aria-invalid',String(!n));
      $('[data-a=minus]').disabled=n===1;$('[data-a=plus]').disabled=n===limit(selected);
    }
    const total=rows[dest(active)].reduce((sum,x)=>sum+(x.s.key===selected.s.key?x.n:0),0);
    const help=$('.hs-preview');
    help.classList.toggle('hs-alert',!!why);
    help.textContent=why||(selected.mods.length?selected.mods.join(' · '):
      `${title(active)} ${fmt(selected.n-n)} · ${title(dest(active))} ${fmt(total+n)} after move`);
    help.title=help.textContent;
    button.querySelector('span').textContent=(active==='bag'?'Store':'Withdraw')+(n&&selected.n>1?' ×'+fmt(n):'');
    button.disabled=busy||!!why;
  }
  async function act(upgrade=false) {
    if(!state||busy||upgrade!==confirming)return;
    const e=selected, field=$('.hs-qty-input'), n=field?intInRange(field.value,1,limit(e)):1;
    if(upgrade){
      if(state.ship||!extraSlots()||heldGold(state.gold)<state.upgradePrice)return;
    }else if(!e||!n||reason(e,n)||!$('[data-a=transfer]'))return;
    const run=session, trigger=$('[data-a='+(upgrade?'confirm-upgrade':'transfer')+']');
    const restore=panel.contains(document.activeElement);
    busy=true;cancelDrag();box.setAttribute('aria-busy','true');
    trigger.disabled=true;trigger.textContent=upgrade?'Expanding…':'Moving…';
    let result;
    try {
      result=await (upgrade?callbacks.upgrade(state.id):callbacks.transfer({id:state.id,side:e.side,item:e.s.key,qty:n,slot:e.row.slot,gid:e.gid}));
    } catch {result={ok:false,error:'Connection lost. Refresh storage before trying again.'};}
    if(run!==session||!state)return;
    busy=false;box.removeAttribute('aria-busy');confirming=false;
    details();
    if(result?.ok)announce(upgrade?'Storage expanded':`${e.side==='bag'?'Stored':'Withdrew'} ${fmt(n)} × ${e.name}`);
    else {
      if(field&&$('.hs-qty-input')&&e?.identity===selected?.identity){$('.hs-qty-input').value=String(n);preview();}
      announce(result?.error||'Storage could not be updated.',true);
    }
    if(restore)($('.hs-slot.sel')||box).focus({preventScroll:true});
  }
  function askUpgrade() {
    if(!canUse()||state.ship||!extraSlots())return;
    confirming=true;
    const price=state.upgradePrice, balance=heldGold(state.gold), enough=balance>=price;
    foot.innerHTML=`<div class="hs-confirm" role="alert">
      <strong>Expand to ${fmt(state.slots+extraSlots())} slots?</strong>
      <span>${price?enough?`${fmt(price)} Booty · ${fmt(balance-price)} left`:`You need ${fmt(price-balance)} more Booty.`:'No charge'}</span></div>
      <button type="button" data-a="cancel-upgrade">Cancel</button>
      <button type="button" data-a="confirm-upgrade" class="hs-main" ${enough?'':'disabled'}>Expand</button>`;
    $('[data-a=cancel-upgrade]').focus({preventScroll:true});
  }
  function cancel() {
    confirming=false;details();$('[data-a=upgrade]').focus({preventScroll:true});
  }
  function step(action) {
    const field=$('.hs-qty-input');if(!field)return;
    const max=limit(selected),n=intInRange(field.value,1,max)||1;
    field.value=String(Math.max(1,Math.min(max,{minus:n-1,plus:n+1,half:Math.ceil(max/2),all:max}[action])));
    preview();
  }
  panel.addEventListener('click',event=>{
    const target=event.target.closest?.('button');if(!target||target.disabled)return;
    const {a,f,openSide}=target.dataset;
    if(a==='close'){callbacks.close();return;}
    if(a==='retry'){callbacks.retry();return;}
    if(busy||!state)return;
    if(confirming){
      if(a==='confirm-upgrade')act(true);
      else if(a==='cancel-upgrade')cancel();
      return;
    }
    if(f){group=f;render(true);}
    else if(openSide){
      // Opening the pane already on screen is navigation, not a new move draft.
      if(openSide===active)return;
      active=openSide;selected=filtered[active][0];details();
      if(!target.classList.contains('hs-pane-head'))$(`.hs-pane-head[data-open-side="${active}"]`)?.focus({preventScroll:true});
    }
    else if(a==='leave'&&!state.ship)callbacks.leave();
    else if(a==='upgrade')askUpgrade();
    else if(a==='reset'){group='all';input.value='';render(true);}
    else if(a==='transfer')act();
    else if(['minus','plus','half','all'].includes(a))step(a);
    else if(target.classList.contains('hs-slot'))select(target);
  });
  panel.addEventListener('dblclick',e=>{
    const el=e.target.closest?.('.hs-slot[data-item]');if(!el||!canUse())return;
    e.preventDefault();select(el);act();
  });
  input.oninput=()=>{if(!state||busy)return;confirming=false;render(true);};
  sort.onchange=()=>{
    if(!state||busy)return;confirming=false;
    const entry=selected,draft=$('.hs-qty-input')?.value;
    setSort('storage',sort.value);
    try{localStorage.setItem('pfp_storage_sort_v1:'+String(state.who||'me').toLowerCase(),sort.value);}catch{}
    render(true);
    // Reordering the same receipt does not create a new move draft.
    const field=$('.hs-qty-input');
    if(field&&selected===entry&&draft!=null){field.value=draft;preview();}
  };
  foot.addEventListener('input',e=>{if(e.target.matches('.hs-qty-input'))preview();});

  function cancelDrag() {
    if(!drag)return;
    drag.ghost?.remove();drag.el.classList.remove('hs-from');drag.zone.classList.remove('hs-drop');drag=null;
  }
  panel.addEventListener('pointerdown',e=>{
    const el=e.target.closest?.('.hs-slot[data-item]');
    if(!el||e.button!==0||!wide()||!canUse()||!e.isPrimary)return;
    cancelDrag();const zone=$('[data-pane='+dest(el.dataset.side)+']');
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,el,zone};
    try{el.setPointerCapture(e.pointerId);}catch{}
  });
  panel.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(!drag.ghost){
      if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<9)return;
      const ghost=drag.el.querySelector('i').cloneNode(true);
      ghost.className='hs-ghost';panel.appendChild(ghost);drag.ghost=ghost;
      drag.el.classList.add('hs-from');
    }
    drag.ghost.style.transform=`translate3d(${e.clientX-29}px,${e.clientY-29}px,0)`;
    drag.over=drag.zone.contains(document.elementFromPoint(e.clientX,e.clientY));
    drag.zone.classList.toggle('hs-drop',drag.over);
  });
  panel.addEventListener('pointerup',e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const {ghost,over,el}=drag;cancelDrag();
    if(!ghost)return;
    // The pointer capture generates a click on release. Suppress that one
    // click so dropping outside a pane really does cancel.
    const swallow=e=>e.stopImmediatePropagation();el.addEventListener('click',swallow,{once:true});
    setTimeout(()=>el.removeEventListener('click',swallow),0);
    if(!over||!canUse())return;
    select(el);
    if(selected?.n===1)act();
    else $('.hs-qty-input')?.focus({preventScroll:true});
  });
  for(const event of ['pointercancel','lostpointercapture'])panel.addEventListener(event,cancelDrag);
  panel.addEventListener('dragstart',e=>e.preventDefault());
  for(const event of ['pointerdown','touchstart','mousedown'])panel.addEventListener(event,e=>e.stopPropagation(),{passive:true});
  panel.addEventListener('keydown',e=>{
    if(e.key==='Escape'){
      e.stopPropagation();e.preventDefault();
      if(confirming&&!busy)cancel();
      else if(input.value&&e.target===input){input.value='';render(true);}
      else callbacks.close();
      return;
    }
    if(e.key==='Tab'){
      const stops=[...panel.querySelectorAll('button,input,select')].filter(el=>!el.disabled&&el.offsetWidth&&el.offsetHeight);
      if(stops.length&&(e.target===box||e.target===(e.shiftKey?stops[0]:stops.at(-1)))){
        e.preventDefault();(e.shiftKey?stops.at(-1):stops[0]).focus();
      }
      return;
    }
    if(!canUse())return;
    if(e.target.matches('.hs-qty-input')&&e.key==='Enter'){e.preventDefault();act();return;}
    if(e.target.matches('[data-f]')&&['ArrowLeft','ArrowRight'].includes(e.key)){
      const tabs=[...panel.querySelectorAll('[data-f]')];
      const neighbor=tabs[(tabs.indexOf(e.target)+tabs.length+(e.key==='ArrowRight'?1:-1))%tabs.length];
      e.preventDefault();neighbor.click();neighbor.focus();return;
    }
    if(!e.target.matches('.hs-slot[data-item]'))return;
    const list=[...e.target.parentElement.querySelectorAll('.hs-slot[data-item]')];
    const cols=getComputedStyle(e.target.parentElement).gridTemplateColumns.split(' ').length;
    const offset={ArrowRight:1,ArrowLeft:-1,ArrowUp:-cols,ArrowDown:cols}[e.key];
    if(!offset)return;
    e.preventDefault();e.stopPropagation();
    const el=list[list.indexOf(e.target)+offset];
    if(el){select(el);el.focus();}
  });
  return {show,hide,loading,error,select};
}
