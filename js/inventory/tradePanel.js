import { escHtml as esc } from '../safe.js';
import { heldGold, formatGoldAmount as fmt } from '../goldFormat.js';
import { RARITY_COLOR } from './catalog.js';
import { icon, rose, paintHeader } from './packPanel.js';
import { cleanText, category, GROUPS, intInRange } from './pack.js';
import { itemGuide } from './itemGuide.js';
import { getPackPreferences } from './packPreferences.js';
import { browseRows, counterPrice, saleLimit, saleQuote } from './trade.js';

const unitFmt = new Intl.NumberFormat('en-US',{maximumFractionDigits:2});
const per = x => Number.isInteger(x) ? fmt(x) : x<.01 ? '<0.01' : '≈'+unitFmt.format(x);
const titles={market:'Marketplace',fish:'Fish Market',antiques:'Treasure Trader'};
const symbols={market:'M12 2v19M6 22h12M3 7l9-3 9 3M5 7l-4 8h8Zm14 0-4 8h8ZM1 15q4 5 8 0m6 0q4 5 8 0'};
const brand=mode=>mode==='market'?`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" class="ip-ico" aria-hidden="true"><path d="${symbols.market}"/></svg>`:icon(mode==='fish'?'catch':'loot');
const coin=n=>`${icon('coin')}${fmt(n)}`;
const stat=(label,value)=>`<div class="tr-line"><span>${label}</span><strong>${value}</strong></div>`;
const option=([key,label],value)=>`<option value="${key}"${value===key?' selected':''}>${label}</option>`;
const subtitle={arms:'Gear',loot:'Treasure',charts:'Map',catch:'Catch',goods:'Island goods',crew:'Companion'};
const tier=r=>RARITY_COLOR[r.info.rarity]||'#9fbcc1';
const button=(key,label,more='')=>`<button type="button" data-a="${key}" ${more}>${label}</button>`;

// Changes are submitted once, only after a review of the same listing / inventory revision.
// The host owns the network calls, server reconciliation, game flags and account life cycle.
export function createTradePanel(el,{infoOf,art,shortName,refresh,submit,canAct,current,readGold}){
  const $=s=>el.querySelector(s), grid=$('.iv-grid'), tabs=$('.iv-tabs'), pane=$('.iv-act');
  let model, tab, chosen, sorting, group, query, budget, draft, review, viewId=0;
  const trading=()=>model.mode==='market';
  const listing=()=>trading()&&tab==='mine';
  const board=()=>trading()&&!listing();
  const wallet=()=>Number.isFinite(readGold())?heldGold(readGold()):Infinity;
  const cap=()=>model.listings.filter(l=>l.mine).length;
  const nameOf=s=>cleanText(s.chart?.title || shortName(s.info));
  function clear(){
    chosen=null;draft={qty:'1',price:''};review=null;viewId++;
  }
  function reset(next='browse'){
    tab=next;query='';group='all';sorting=next==='mine'?'name':'price';budget=false;
    clear();grid.scrollTop=0;
  }
  function rows(){
    if(board())return model.listings.filter(l=>tab!=='active'||l.mine).map(l=>{
      const info=infoOf(l.item), key=l.item;
      return {key,info,qty:l.qty,price:l.price,listing:l,id:'L'+l.id,name:nameOf({info,key})};
    });
    return model.slots.map(s=>({...s,name:nameOf(s),id:s.key,price:counterPrice(s,model.mode),
      locked:model.locks.has(s.key),limit:saleLimit(s,model.mode,model.data)})).filter(s=>trading()||s.price>0);
  }
  function reason(r){
    if(!model.ready)return 'Refresh to check your inventory.';
    if(r.listing?.mine)return '';
    if(trading()&&!model.data.flags.market)return 'Trading is closed. You can still reclaim your listings.';
    if(r.listing)return wallet()<r.price?'You need '+fmt(r.price-wallet())+' more Booty.':'';
    if(r.locked)return 'Protected. Unlock this item in your inventory first.';
    if(!r.limit){
      if(model.data.equipped?.[r.info.slot]===r.key || (r.info.kind==='parrot'&&model.data.parrotEquipped===r.key.slice(4)))
        return 'Unequip this item before trading it.';
      return 'No tradeable copies. Purchased or restricted items stay in your bag.';
    }
    if(listing()&&cap()>=model.limits.maxActive)return 'Reclaim a listing before adding another.';
    if(!trading()&&!model.sellOn)return 'This counter is closed.';
    if(!trading()&&r.info.kind==='island'&&!globalThis.PFP_MM?.isl?.sell)return 'The island counter is unavailable.';
    return '';
  }
  function render(next){
    const sameCounter=model?.mode===next.mode&&model?.who===next.who;
    const focused=document.activeElement;
    const field=sameCounter&&chosen!=null&&pane.contains(focused)
      ? focused.matches('.tr-qty input.n')?'quantity':focused.matches('.tr-input input.pr')?'price':null : null;
    const item=chosen;
    if(!model||!next.ready||model.revision!==next.revision||model.who!==next.who){review=null;viewId++;}
    model=next;
    grid.oncontextmenu=null;grid.classList.remove('iv-has-eqs');el.classList.remove('iv-moving');
    $('.iv-title').textContent=titles[model.mode];
    $('.ip-brand').innerHTML=brand(model.mode);
    $('.iv-x').setAttribute('aria-label','Close '+titles[model.mode]);
    grid.setAttribute('aria-label',board()?'Market listings':'Items in your bag');
    pane.setAttribute('aria-label','Transaction details');
    paintHeader(el,model.meter,readGold());
    $('.iv-slots').hidden=!model.showMeter;
    $('.iv-head small').textContent=trading()?'Player trading':'Sell from your bag';
    toolbar(sameCounter);
    // Keep editing the same draft after a fresh snapshot, but never focus a
    // replacement item or action when the original field has disappeared.
    if(field&&chosen===item){
      const replacement=pane.querySelector(field==='quantity'?'.tr-qty input.n':'.tr-input input.pr');
      if(replacement&&!replacement.disabled)replacement.focus?.();
    }
  }
  function toolbar(keepFocusedSearch=false){
    const kinds=new Set(rows().map(r=>category(r.info)));
    const compact=typeof matchMedia==='function'&&matchMedia('(max-width:760px)').matches;
    const cats=GROUPS.filter(([id])=>id==='all'||(!board()&&id==='star')||kinds.has(id))
      .map(([id,l])=>[id,id==='all'?(compact?'All':'All items'):l]);
    if(!cats.some(([id])=>id===group))group='all';
    const sorts=[...(!listing()?[['price','Lowest price'],['high','Highest price']]:[]),
      ...(board()?[['unit','Lowest per item']]:[]),['rare','Rarest first'],['name','Name A–Z'],['count','Quantity']];
    if(compact){
      const labels={price:'Price ↑',high:'Price ↓',unit:'Per item',name:'A–Z',rare:'Rarity',count:'Qty'};
      for(const row of sorts)row[1]=labels[row[0]];
    }
    tabs.removeAttribute('role');
    const tabBtn=([id,label])=>`<button type="button" class="${tab===id?'on':''}" role="tab" aria-selected="${tab===id}" data-t="${id}">${label}</button>`;
    const budgetKnown=Number.isFinite(wallet());
    const html=`<div class="tr-nav" ${trading()?'role="tablist" aria-label="Marketplace"':''}>
      ${trading()?[['browse','Browse'],['mine','Sell items'],['active','My listings']].map(tabBtn).join(''):`<strong>${model.mode==='fish'?'Your catch':'Your valuables'}</strong>`}
      <span class="tr-count"></span>
      <button type="button" class="tr-refresh" title="Refresh" aria-label="Refresh">${icon('refresh')}</button></div>
      <div class="tr-tools"><label>${icon('glass')}<input type="search" placeholder="${compact?'Search':board()?'Item or seller':'Search items'}" maxlength="70" autocomplete="off" aria-label="Search trade items"></label>
      <select aria-label="Category" class="tr-category">${cats.map(o=>option(o,group)).join('')}</select>
      <select aria-label="Sort" class="tr-sort">${sorts.map(o=>option(o,sorting)).join('')}</select>
      ${board()&&tab==='browse'?`<button type="button" class="tr-budget" aria-pressed="${budget&&budgetKnown}" title="${budgetKnown?'Only show lots within your balance':'Balance unavailable'}" aria-label="${budgetKnown?'Within budget':'Within budget unavailable: balance unknown'}" ${budgetKnown?'':'disabled'}>${icon('coin')}<span>${budgetKnown?'In budget':'Balance unavailable'}</span></button>`:''}</div>`;
    const prior = $('.tr-tools input');
    const keep = keepFocusedSearch && prior && prior === document.activeElement;
    if(keep){
      // A listing refresh can add categories while a player is typing.
      // Keep the live input attached so the caret and on-screen keyboard stay.
      const next = document.createElement('template');next.innerHTML=html;
      const tools = $('.tr-tools'), label = prior.closest('label');
      const nextTools = next.content.querySelector('.tr-tools');
      prior.placeholder = nextTools.querySelector('input').placeholder;
      nextTools.querySelector('label').remove();
      $('.tr-nav').replaceWith(next.content.querySelector('.tr-nav'));
      for(const child of [...tools.children])if(child!==label)child.remove();
      tools.append(...nextTools.children);
    }else tabs.innerHTML=html;
    const find=$('.tr-tools input');if(!keep)find.value=query;
    const filter=()=>{clear();grid.scrollTop=0;draw();};
    find.oninput=()=>{query=find.value;filter();};
    $('.tr-category').onchange=e=>{group=e.target.value;filter();};
    $('.tr-sort').onchange=e=>{sorting=e.target.value;filter();};
    tabs.querySelectorAll('[data-t]').forEach(b=>b.onclick=()=>{
      if(b.dataset.t===tab)return;
      reset(b.dataset.t);toolbar();$('.tr-nav .on')?.focus?.({preventScroll:true});
    });
    if(board()&&tab==='browse')$('.tr-budget').onclick=e=>{
      if(!Number.isFinite(wallet()))return;
      budget=!budget;e.currentTarget.setAttribute('aria-pressed',String(budget));filter();
    };
    $('.tr-refresh').onclick=()=>{if(!el.matches?.('[aria-busy=true]'))refresh();};
    draw();
  }
  function tile(r){
    const own=r.listing?.mine, pinned=!board()&&model.pins.has(r.key);
    const marker=r.locked?'lock':pinned?'star':null;
    const attr=r.listing?`data-l="${r.listing.id}"`:`data-k="${esc(r.key)}"`;
    const line=board()?own?'Your listing':esc(r.listing.seller):listing()?
      (r.locked?'Protected':!r.limit?'Unavailable':fmt(r.limit)+' available'):'Each';
    return `<button type="button" class="iv-slot tr-tile${r.id===chosen?' sel':''}" ${attr} aria-pressed="${r.id===chosen}" style="--tier:${tier(r)}">
      <div class="tr-tileart">${art(r.key,r.info)}${r.qty>1?`<small>×${fmt(r.qty)}</small>`:''}
      ${marker?`<aside>${icon(marker)}</aside>`:own?'<aside>Yours</aside>':r.info.level?`<aside>Lv ${r.info.level}</aside>`:''}</div>
      <div class="tr-name">${esc(r.name)}</div><div class="tr-by${own?' tr-own':''}">${line}</div>
      ${listing()?'':`<div class="tr-price">${coin(r.price)}</div>`}</button>`;
  }
  function draw(){
    const all=rows();
    const balance=wallet(), withinBudget=budget&&Number.isFinite(balance);
    const visible=browseRows(all,{query,group,sort:sorting,pins:model.pins,funds:withinBudget?balance:Infinity});
    const selected=visible.find(r=>r.id===chosen)||visible[0];
    if(selected?.id!==chosen){clear();chosen=selected?.id;}
    $('.tr-count').textContent=fmt(visible.length)+(board()?(visible.length===1?' lot':' lots'):(visible.length===1?' item':' items'));
    const filtered=!!(query||group!=='all'||withinBudget);
    const empty=filtered?'No matching items':board()?tab==='active'?'No listings of yours on this board':'No listings yet':
      model.mode==='fish'?'No catch to sell':trading()?'No items to list':'Nothing this trader buys';
    grid.innerHTML=visible.length ? visible.map(tile).join('') :
      `<div class="tr-empty">${icon(board()?'goods':'bag')}<h3>${empty}</h3>
      ${filtered?button('clear','Clear filters'):board()?button('start','Sell an item'):model.mode==='fish'?'Cast a line at Grandpa Gill’s dock.':'Bring your finds back here.'}</div>`;
    const resetBtn=grid.querySelector('[data-a=clear]');if(resetBtn)resetBtn.onclick=()=>{reset(tab);toolbar();};
    const sellBtn=grid.querySelector('[data-a=start]');if(sellBtn)sellBtn.onclick=()=>{reset('mine');toolbar();};
    const tiles=grid.querySelectorAll('.tr-tile');
    tiles.forEach((node,i)=>node.onclick=()=>{
      const r=visible[i];if(chosen===r.id)return;
      clear();chosen=r.id;
      for(const t of tiles){
        t.classList.toggle('sel',node===t);
        t.setAttribute('aria-pressed',String(node===t));
      }
      inspect(r);
    });
    inspect(selected);
  }
  function inspect(r){
    pane.scrollTop=0;
    if(!r){pane.innerHTML=`<div class="tr-quiet">${brand(model.mode)} Select an item to see its details.</div>`;return;}
    const l=r.listing, level=r.info.level;
    const type=subtitle[category(r.info)]||'Item';
    const label=l ? (l.mine?'Your listing':'From '+esc(l.seller)) : fmt(r.qty)+' held'+(r.limit<r.qty?' · '+fmt(r.limit)+' available':'');
    const heading=`<div class="tr-showcase" style="--tier:${tier(r)}">
      <div class="tr-art">${rose}${art(r.key,r.info,true)}</div>
      <div class="tr-details"><div class="tr-eyebrow">${l&&r.info.kind==='map'?'Uncharted':esc(r.info.rarity||'common')} · ${type}${level?' · Lv '+level:''}</div>
      <h2>${esc(r.name)}</h2><div class="tr-held">${label}</div></div></div>`;
    const action=l?(l.mine?'cancel':'buy'):listing()?'list':r.info.kind==='island'?'isell':'sell';
    const text={buy:'Buy lot',cancel:'Reclaim lot',list:'List for sale',sell:'Sell',isell:'Sell'}[action];
    const reasonText=reason(r);
    const qtyField=(!l&&r.limit>1)?`<div class="tr-qty"><label for="tr-n">Quantity</label>
      ${button('less','−','aria-label="Decrease quantity"')}<input class="n" id="tr-n" inputmode="numeric" type="number" step="1" min="1" max="${r.limit}">
      ${button('more','+','aria-label="Increase quantity"')}${button('max','Max')}</div>`:'';
    const sellPrice=listing()?`<label class="tr-input">Total Booty<input class="pr" aria-label="Total listing price" inputmode="numeric" type="number" step="1" min="${model.limits.minPrice}" max="${model.limits.maxPrice}" placeholder="Lot price"></label>`:'';
    const best=listing()?Math.min(...model.listings.filter(x=>x.item===r.key&&!x.mine).map(x=>x.price/x.qty)):Infinity;
    const priceLine=l?stat('Quantity',fmt(r.qty))+stat('Per item',esc(per(r.price/r.qty))+' Booty')+stat('Lot total',coin(r.price)):
      listing()?(Number.isFinite(best)?'<div class="tr-ask">'+stat('Lowest ask per item',esc(per(best))+' Booty')+'</div>':''):stat('Offer per item',coin(r.price));
    const guide=itemGuide(r);
    const note=l?.mine?'Reclaiming returns the full lot to your bag.':listing()?'Listed items leave your bag until sold or reclaimed.':
      (r.info.slot==='musket'&&!l?'The server chooses a matching copy. Review its fittings first.':guide.effect);
    const warning=model.listings.length>=100&&board()?'<p class="tr-note">This board shows the 100 lowest-priced lots. Higher asks may be missing.</p>':'';
    const counter=()=>`<div class="tr-content">
      ${priceLine}${qtyField}${sellPrice}<div class="tr-quote${listing()?' tr-net':''}" aria-live="polite"></div>
      ${button(action,text,'class="tr-go"')}${note?`<p class="tr-note">${esc(note)}</p>`:''}${warning}</div>`;
    const compute=()=>l?{count:l.qty,amount:l.price,net:l.price,cut:0}:saleQuote({
      qty:r.limit>1?draft.qty:1,limit:r.limit,price:draft.price,unit:r.price,listing:listing(),fee:model.data.flags.market_fee,limits:model.limits});
    const ticket=viewId, revision=model.revision, player=model.who;
    if(review&&!reasonText){
      const q=review;
      const summary=l?.mine?'Return to bag':l?'You pay':listing()?'Listing total':'Base payout';
      const explanation=l?.mine?'The full lot will leave the marketplace.':l?'The entire lot will move to your inventory.':listing()?
        'Once listed, another pirate can buy the whole lot.':'This sale is final. Any active bonus is applied at the counter.';
      pane.innerHTML=heading+`<div class="tr-content tr-review"><h3>Review ${listing()?'listing':l?.mine?'return':l?'purchase':'sale'}</h3>
        ${stat('Quantity',fmt(q.count))}${stat(summary,l?.mine?'Full lot':coin(q.amount))}
        ${listing()?stat('After sale fee',coin(q.net)):''}
        <p class="tr-note">${explanation}</p>
        <div class="tr-decide">${button('back','Back')}${button('confirm','Confirm','class="tr-go"')}</div></div>`;
      const back=pane.querySelector('[data-a=back]'),confirm=pane.querySelector('[data-a=confirm]');
      back.onclick=()=>{review=null;inspect(r);pane.querySelector('.tr-go')?.focus?.({preventScroll:true});};
      confirm.onclick=async()=>{
        if(!canAct()||!current(player,revision)||ticket!==viewId||!review||confirm.disabled||confirm.isConnected===false)return;
        const activeLock=!l&&getPackPreferences(player).locks.has(r.key);
        if(activeLock||reason(r)){review=null;refresh();return;}
        confirm.disabled=true;back.disabled=true;confirm.textContent='Working…';review=null;
        const ok=await submit(action,r,q);
        if(!ok&&ticket===viewId&&current(player,revision)&&confirm.isConnected)inspect(r);
      };
      back.focus?.({preventScroll:true});return;
    }
    pane.innerHTML=heading+counter();
    const get=s=>pane.querySelector(s);
    const submitBtn=get('.tr-go'),box=get('.tr-quote'),count=get('.n'),price=get('.pr');
    function update(){
      const q=compute();
      const problem=reasonText||q.error;
      submitBtn.disabled=!!problem;submitBtn.textContent=text;
      if(count)count.setAttribute('aria-invalid',String(!intInRange(draft.qty,1,r.limit)));
      if(price)price.setAttribute('aria-invalid',String(!!draft.price&&!intInRange(draft.price,model.limits.minPrice,model.limits.maxPrice)));
      if(problem){box.innerHTML=`<p class="${reasonText||draft.price||!listing()?'tr-caution':'tr-note'}">${esc(problem)}</p>`;return;}
      box.innerHTML=l?(l.mine||!Number.isFinite(wallet())?'':stat('Remaining balance',coin(wallet()-q.amount))):
        listing()?stat('Per item',esc(per(q.each))+' Booty')+stat('Sale fee',coin(q.cut))+stat('If sold',coin(q.net)):stat('Base payout',coin(q.net));
      if(!l?.mine)submitBtn.textContent=text+' · '+fmt(q.amount)+' Booty';
    }
    if(count){
      count.value=draft.qty;
      count.oninput=()=>{draft.qty=count.value;update();};
      const set=n=>{draft.qty=count.value=String(Math.min(r.limit,Math.max(1,n)));update();};
      get('[data-a=less]').onclick=()=>set((+count.value||1)-1);
      get('[data-a=more]').onclick=()=>set((+count.value||0)+1);
      get('[data-a=max]').onclick=()=>set(r.limit);
    }
    if(price){price.value=draft.price;price.oninput=()=>{draft.price=price.value;update();};}
    submitBtn.onclick=()=>{
      if(!canAct()||!current(player,revision)||ticket!==viewId||submitBtn.isConnected===false||reason(r))return;
      const q=compute();if(q.error)return;
      review=q;inspect(r);
    };
    update();
  }
  function escape(){
    if(review){pane.querySelector('[data-a=back]')?.click?.();return true;}
    if(query||group!=='all'||budget){reset(tab);toolbar();return true;}
    return false;
  }
  return {render,reset,escape,committed(){clear();},closed(){clear();model=null;}};
}
