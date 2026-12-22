// Rum deliveries share the inventory's pictures, preferences and prices. The
// island API owns the sale, including its offline practice mode and wallet.
import { formatGoldAmount as fmt, heldGold } from '../../goldFormat.js';
import { getPackPreferences } from '../../inventory/packPreferences.js';
import { intInRange } from '../../inventory/pack.js';
import { icon } from '../../inventory/packPanel.js';
import { itemIconHtml } from '../../inventory/itemIcon.js';
import { ISLAND_GOODS, islKey } from '../../inventory/islandGoods.js';
import { RARITY_COLOR } from '../../inventory/catalog.js';

const bottles = Object.entries(ISLAND_GOODS).filter(([,g]) => g.sell.rum).map(([id,g]) => ({
  id, key: islKey(id), label: g.name, prices: g.sell, color: RARITY_COLOR[g.rarity], rarity: g.rarity,
  art: itemIconHtml({kind:'island', ...g}, g.icon, islKey(id))
}));
const coin = icon('coin');
const headerArt = `<svg viewBox="0 0 32 32" aria-hidden="true" stroke="currentColor" fill="none" stroke-linejoin="round" stroke-width="1.5">
  <path d="M13 2h6v4h-6zM14 6v5c0 2-6 4-6 9v8q0 2 2 2h12q2 0 2-2v-8c0-5-6-7-6-9V6M8 18h16M8 27h16M16 20l3 2.5-3 2.5-3-2.5Z"/>
</svg>`;

// Inserted with this view only, so the other MM dialogs retain their themes.
const style = `<style>
#mm-card{width:min(800px,96vw);max-height:94vh;max-height:calc(100dvh - 20px - env(safe-area-inset-bottom,0px) - env(safe-area-inset-top,0px));padding:0;overflow:hidden;color:#f5eedf;background:#0d1b23;border:1px solid #997f52;border-radius:14px;box-shadow:0 26px 80px #0009,0 0 0 4px #081116d9,0 0 0 5px #ae966550}
#mm-body{max-height:94vh;max-height:calc(100dvh - 22px - env(safe-area-inset-bottom,0px) - env(safe-area-inset-top,0px));overflow:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#3f6268 #0c1a22}
#mm-x{z-index:1;top:8px;right:8px;width:44px;height:44px;background:#0a191d77;border:1px solid #6c818355;color:#d0dede;font:400 18px system-ui;border-radius:7px}
.rc-shop,.rc-shop *{box-sizing:border-box}
.rc-shop{font:500 14px/1.4 system-ui,sans-serif;font-variant-numeric:tabular-nums;--gold:#f0cc8b;--muted:#a1b8bf;--line:#304349;--mint:#78d8c1}
.rc-shop button,.rc-shop input{font:inherit;font-weight:650;color:inherit;text-shadow:none;letter-spacing:normal;text-transform:none;touch-action:manipulation}
.rc-shop button{cursor:pointer;border:1px solid #41565b;border-radius:7px;background:#1c3137;padding:6px 12px;min-height:42px}
.rc-shop button:disabled{cursor:default;opacity:.55}
.rc-shop button:enabled:hover{border-color:var(--gold);filter:brightness(1.1)}
.rc-shop .ip-ico{display:inline-block;width:18px;height:18px;vertical-align:middle;flex:none}
.rc-shop .rc-gold{color:var(--gold);display:flex;align-items:center;gap:5px;font-weight:680}
.rc-gold svg{fill:#a87527;color:#ffdc82}
.rc-shop header{display:flex;align-items:center;gap:10px;padding:12px 66px 12px 19px;min-height:62px;background:linear-gradient(95deg,#263939,#182b30 45%,#101e24);border-bottom:1px solid #a0834a66}
.rc-shop header>svg{width:33px;color:var(--gold);flex:none}
#mm-card .rc-shop h2{margin:0;font:400 clamp(22px,3.5vw,29px)/1.1 Georgia,serif;color:inherit;letter-spacing:0}
.rc-shop header>div{margin-left:auto}
.rc-shop header span,.rc-shop small{color:var(--muted);font:500 12px/1.45 system-ui,sans-serif}
.rc-body{display:grid;grid-template-columns:1fr 1fr;background:radial-gradient(ellipse at 20% 0%,#20363d80,transparent 72%)}
.rc-bag,.rc-order{min-width:0;padding:20px}
.rc-bag>div:first-child,.rc-quote,.rc-num,.rc-actions,.rc-unit{display:flex;align-items:center;justify-content:space-between;gap:6px}
.rc-shop .rc-label{font:700 11px/1.4 system-ui,sans-serif;letter-spacing:.12em;text-transform:uppercase;color:var(--muted)}
.rc-grid{display:grid;gap:10px;margin:14px 0}
.rc-grid .rc-stock{display:grid;grid-template-columns:72px minmax(0,1fr) auto;align-items:center;text-align:left;padding:8px 12px 8px 6px;gap:6px;background:linear-gradient(155deg,#263e43,#12232c);position:relative}
.rc-stock[aria-pressed=true]{border-color:var(--gold);box-shadow:0 0 0 1px #eabd70,inset 0 0 24px #eabd7022;background:linear-gradient(145deg,#493c28,#1e2b30)}
.rc-stock .rc-gold{margin-top:4px;font-size:13px}
.rc-stock strong{font:600 15px/1.25 system-ui,sans-serif}
.rc-stock>b{align-self:start;color:#e5edeb;font-size:13px}
.rc-stock>span>svg{color:var(--gold);width:15px!important}
.rc-art{display:grid;place-items:center;position:relative;font-size:45px;min-width:0}
.rc-art img{height:74px;width:100%;position:relative;filter:drop-shadow(0 6px 5px #0007)}
.rc-stock .rc-art:after{content:"";position:absolute;bottom:-3px;height:3px;border-radius:3px;width:28px;background:var(--tint)}
.rc-bag p{display:flex;align-items:start;gap:7px;margin:9px 0;color:var(--muted);font-size:13px}
.rc-bag p svg{color:#c59f65}
.rc-order{display:flex;flex-direction:column;gap:12px;border-left:1px solid var(--line);background:#0b171d88}
.rc-preview{display:flex;gap:16px;align-items:center}
.rc-preview .rc-art{width:114px;height:114px;flex:none;border-radius:50%;background:radial-gradient(circle,#d1b86625 0%,transparent 68%),repeating-conic-gradient(#dec78445 0 1deg,transparent 1deg 6deg)}
.rc-preview .rc-art:before{position:absolute;content:"";inset:6px;border:1px solid #9f875866;box-shadow:0 0 0 8px #1c3035aa;border-radius:50%;background:radial-gradient(#39403a,#101e25)}
.rc-preview img{height:105px}
.rc-preview b{display:block;margin:3px 0 4px;font:400 23px/1.15 Georgia,serif}
.rc-unit{border-bottom:1px solid var(--line);padding-bottom:10px;color:var(--muted);font-size:13px}
.rc-num{display:grid;grid-template-columns:1fr 42px 62px 42px auto}
.rc-num input{width:100%;height:42px;border:1px solid #41565b;border-radius:7px;background:#06121a;text-align:center;color:#f5eedf;font-size:16px;appearance:textfield}
.rc-num input[aria-invalid=true]{border-color:#efaa8f}
.rc-num input::-webkit-inner-spin-button,.rc-num input::-webkit-outer-spin-button{display:none}
.rc-num button{padding:5px 9px}
.rc-quote{margin-top:auto;color:var(--mint)}
.rc-quote .rc-gold{font-size:18px}
.rc-actions button{flex:1}
.rc-actions button.rc-primary{flex:2;background:linear-gradient(#f2d69d,#d4ac68);border-color:#e9c583;color:#171e20}
.rc-note{font:600 13px/1.4 system-ui,sans-serif;color:var(--gold);margin:0}
.rc-note.good{color:var(--mint)}
@media(max-width:690px){
.rc-bag,.rc-order{padding:14px}
.rc-grid .rc-stock{grid-template-columns:52px minmax(0,1fr) auto}
.rc-preview .rc-art{width:85px;height:85px}
.rc-preview img{height:82px}
.rc-preview b{font-size:21px}
.rc-num{grid-template-columns:1fr 38px 52px 38px auto}
.rc-num button{padding:4px}
.rc-order{gap:10px}
}
@media(max-width:566px){
#mm-card{width:min(95vw,450px)}
#mm-card .rc-shop h2{font-size:20px}
.rc-shop header{padding:10px 59px 10px 12px;min-height:55px;gap:6px}
.rc-shop header>svg,.rc-shop header span,.rc-bag .rc-hint{display:none}
#mm-x{top:8px;right:8px}
.rc-body{grid-template-columns:1fr}
.rc-bag{padding:11px 12px 12px}
.rc-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:8px 0 0}
.rc-grid .rc-stock{grid-template-columns:24% minmax(0,1fr);align-items:end;gap:5px;padding:8px 4px 8px 2px}
.rc-stock strong{font-size:12px;display:block}
.rc-stock>b{position:absolute;top:4px;left:5px;font-size:11px}
.rc-stock .rc-gold,.rc-stock small{font-size:11px}
.rc-stock img{height:47px}
.rc-stock .rc-art{font-size:26px}
.rc-preview .rc-art{width:75px;height:75px}
.rc-preview img{height:70px}
.rc-order{border:0;border-top:1px solid var(--line);gap:10px}
.rc-shop .rc-num{grid-template-columns:1fr 42px 58px 42px auto}
}
@media(orientation:landscape) and (max-height:465px){
.rc-shop header{min-height:44px;padding-block:6px}
#mm-x{top:0}
.rc-shop header>svg{width:26px}
#mm-card .rc-shop h2{font-size:22px}
.rc-bag,.rc-order{padding:10px 14px;gap:6px}
.rc-preview .rc-art{width:56px;height:56px}
.rc-preview img{height:52px}
.rc-preview b{font-size:18px;margin:0}
.rc-grid{gap:6px;margin:5px 0}
.rc-stock img{height:52px}
.rc-unit{padding-bottom:4px}
.rc-shop .rc-hint{display:none}
}
</style>`;

export function createRumCounter({ui,api,who,balance,sell}) {
  let paying = false, checking;
  const quantity = id => Math.max(0,api.qty(id)|0);
  function open(bar=false) {
    if (paying) return;
    const shop = bar ? 'tavern' : 'rum', price = b => b.prices[shop];
    const identity = who(), prefs = () => getPackPreferences(identity);
    const best = () => bottles.find(b=>quantity(b.id) && !prefs().locks.has(b.key)) || bottles.find(b=>quantity(b.id)) || bottles[0];
    let chosen = best(), amount = '1', review = null, loading = false, failed = false, status = '', success = false, focus = '';
    const same = () => ui.view===view && identity===who();
    const tavernOffline = () => bar && api.live===false;
    const limit = () => Math.min(quantity(chosen.id),999);
    const count = () => intInRange(amount,1,limit());
    const redraw = target => { if(same()){focus=target;ui.draw();} };
    async function load(keepBottle=false) {
      loading=true; failed=false; review=null; redraw();
      let ok;
      try {
        checking ??= Promise.resolve(api.refresh()).finally(()=>{checking=null;});
        ok=(await checking)?.ok;
      } catch { ok=false; }
      if(!same())return;
      loading=false;failed=!ok;
      if(!keepBottle)chosen=best();amount='1';
      redraw(keepBottle?(failed?'retry':tavernOffline()?'availability':'pick:'+chosen.id):'pick:'+chosen.id);
    }
    const view = {
      rumExport:true,
      html(){
        const {locks,pins}=prefs(), stock=quantity(chosen.id), n=count(), total=bottles.reduce((s,b)=>s+quantity(b.id),0);
        const locked=locks.has(chosen.key), blocked=loading||paying||failed, offline=tavernOffline(), gold=balance();
        const message = loading?'Checking your inventory…':paying?'Confirming sale…':failed?'Couldn’t check your inventory. Try again.':status;
        const stockCard = b => `<button type="button" class="rc-stock" style="--tint:${b.color}" data-a="pick:${b.id}" aria-pressed="${b===chosen}" ${blocked?'disabled':''}>
          <span class="rc-art">${b.art}</span><span>${locks.has(b.key)?icon('lock')+' ':''}${pins.has(b.key)?icon('star')+' ':''}<strong>${b.label}</strong>
          <span class="rc-gold">${coin}${fmt(price(b))} <small>each</small></span></span><b>×${fmt(quantity(b.id))}</b></button>`;
        const quote = `<div class="rc-quote">Payout <strong class="rc-gold" aria-live="polite">${coin}<span data-payout>${n?fmt(n*price(chosen))+' Booty':'—'}</span></strong></div>`;
        const steps = `<div class="rc-num"><label for="rc-count">Bottles</label>
          <button data-a="less" aria-label="Decrease quantity">−</button>
          <input type="number" id="rc-count" inputmode="numeric" value="${n||1}" min="1" max="${limit()}" step="1" aria-label="Bottles to sell">
          <button data-a="more" aria-label="Increase quantity">+</button><button data-a="max">Max</button></div>`;
        return `${style}<section class="rc-shop"><header>${headerArt}<h2 id="rc-title">${bar?'Gilded Kraken':'Harbor Rum Imports'}</h2>
          ${Number.isFinite(gold)?`<div class="rc-gold">${coin}${fmt(heldGold(gold))}<span>Booty</span></div>`:''}</header>
          <div class="rc-body"><div class="rc-bag">
          <div><span class="rc-label">${bar?'Premium rum deliveries':'Bottled rum'}</span><small>${fmt(total)} in bag</small></div>
          <div class="rc-grid">${bottles.map(stockCard).join('')}</div>
          <p class="${total?'rc-hint':''}">${icon('goods')}Brew and bottle rum at Gallows Rum Works. Reserve batches use your cottage cane and spices.</p>
          ${api.live===false&&!bar?'<p>Practice mode · Earnings stay on this device.</p>':''}</div>
          <div class="rc-order">
          <div class="rc-preview"><div class="rc-art">${chosen.art}</div><div>
            <span class="rc-label" style="color:${chosen.color}">◆ ${chosen.rarity}</span><b>${chosen.label}</b><small>${fmt(stock)} in bag${pins.has(chosen.key)?' · Pinned':''}</small>
          </div></div>
          <div class="rc-unit">${offline?'Live price per bottle':'Price per bottle'} <span class="rc-gold">${coin}${fmt(price(chosen))} Booty</span></div>
          ${message?`<p class="rc-note ${success&&!blocked?'good':''}" role="status">${message}</p>`:''}
          ${failed?'<button data-a="retry">Retry</button>':blocked?'':offline?
            '<p class="rc-note" role="status">Tavern deliveries are unavailable offline. Reconnect to Harbor to sell here.</p><button type="button" data-a="availability">Recheck connection</button>':locked?`<div class="rc-note">${icon('lock')} Protected · Unlock in your inventory to sell.</div>`:
            !stock?'<p class="rc-note">No bottles of this rum in your bag.</p>':
            review?`<div>Sell <strong>${fmt(review.qty)} × ${chosen.label}</strong>?</div>${quote}
              <div class="rc-actions"><button data-a="edit">Edit</button><button class="rc-primary" data-a="sell">Confirm sale</button></div>`:
            `${steps}<small data-hint>${stock>999?'Up to 999 bottles per sale.':''}</small>${quote}
              <div class="rc-actions"><button class="rc-primary" data-a="review">Review sale</button></div>`}
          </div></div></section>`;
      },
      after(body){
        const input=body.querySelector('#rc-count'), button=a=>body.querySelector('[data-a="'+a+'"]');
        if(input){
          const sync = () => {
            amount=input.value;
            const n=count();
            input.setAttribute('aria-invalid',String(!n));
            button('review').disabled=!n;
            button('less').disabled=n===1;
            button('more').disabled=n===limit();
            body.querySelector('[data-payout]').textContent=n?fmt(n*price(chosen))+' Booty':'—';
            const hint=body.querySelector('[data-hint]');
            hint.textContent=!n?'Choose a whole number from 1 to '+fmt(limit())+'.':quantity(chosen.id)>999?'Up to 999 bottles per sale.':'';
            hint.hidden=!hint.textContent;
          };
          input.oninput=sync;
          input.onkeydown=e=>{if(e.key==='Enter'&&!e.repeat){e.preventDefault();button('review').click();}};
          sync();
        }
        const root=body.querySelector('.rc-shop');
        root.onkeydown=e=>{
          if(e.key==='Escape'){e.preventDefault();review?view.act('edit'):ui.close();}
        };
        if(focus)button(focus)?.focus({preventScroll:true});
      },
      async act(a,b,body){
        if(!same()||loading||paying||b?.isConnected===false)return;
        if(failed){if(a==='retry')await load();return;}
        if(a.startsWith('pick:')){
          const pick=bottles.find(x=>x.id===a.slice(5));if(!pick)return;
          if(pick===chosen&&!review)return; // reselecting the active card keeps the draft quote
          chosen=pick;amount='1';review=null;status='';redraw(a);return;
        }
        if(a==='edit'){review=null;redraw('review');return;}
        if(tavernOffline()){
          if(a==='availability')await load(true);
          return;
        }
        if(prefs().locks.has(chosen.key)){review=null;redraw();return;}
        if(!review&&['less','more','max'].includes(a)){
          const n=count()||0, input=body.querySelector('#rc-count');
          input.value=String(a==='max'?limit():Math.max(1,Math.min(limit(),n+(a==='more'?1:-1))));
          input.oninput();return;
        }
        if(a==='review'&&!review&&count()){
          review={qty:count(),stock:quantity(chosen.id)};
          status='';redraw('edit');return;
        }
        if(a!=='sell'||!review)return;
        if(!count()||review.stock!==quantity(chosen.id)||review.qty!==count()){
          status='Your stock changed. Check the quantity again.';success=false;amount='1';review=null;redraw();return;
        }
        const qty=review.qty;
        paying=true;review=null;status='';redraw();
        let result;
        try { result=await sell(chosen.id,qty,shop); }
        catch { result=null; }
        finally { paying=false; }
        if(!same())return;
        success=!!result?.ok;
        status=success?`Sold ${fmt(qty)} × ${chosen.label} · +${fmt(result.delta??price(chosen)*qty)} Booty`:
          'Sale unconfirmed. Check the refreshed stock before trying again.';
        if(!success){await load();return;}
        if(!quantity(chosen.id))chosen=best();
        amount='1';redraw('pick:'+chosen.id);
      }
    };
    ui.open(view);
    return load();
  }
  return {open,get busy(){return paying;}};
}
