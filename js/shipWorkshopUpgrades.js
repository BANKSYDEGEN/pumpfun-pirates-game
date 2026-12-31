// The berth view is independent of purchase authority. A caller supplies the
// live progression/price projection and installer; future material receipts
// can use the same cards without moving or duplicating gameplay transactions.
import {formatGoldAmount} from './goldFormat.js';
import {tr} from './i18n.js';
import {partsOwned,supplyBundle} from './shipPartsCatalog.js';

const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n;};
const booty=n=>formatGoldAmount(n)+' '+tr('Booty');
const fmt=(s,values)=>tr(s).replace(/\{(\w+)\}/g,(_,k)=>String(values[k]??''));
export function upgradeAction(track,busy=false,bundle=false){
  const complete=!track.next;
  const blocked=!!track.blocked;
  const short=track.short>0;
  return {disabled:busy||complete||blocked||short,
    ready:complete?tr('Track complete'):blocked?fmt('Requires {hull}',{hull:track.blocked}):short?fmt('Need {gold} more Booty',{gold:formatGoldAmount(track.short)}):tr('Ready to install'),
    label:complete?tr('Fully upgraded'):fmt(bundle?'Buy supplies & install · {cost}':'Upgrade with Booty · {cost}',{cost:booty(track.cost)})};
}

export function renderWorkshopUpgrades(root,plan,{busy=false,actionOf=upgradeAction,parts=null,bundles=false,materialMode=false}={}){
  const header=root.querySelector('.work-upgrade-summary'), grid=root.querySelector('.paint-tracks');
  if(!plan){header.textContent='';grid.textContent=plan===undefined?tr('Reading your ship’s upgrades…'):tr('Ship progress is not available here.');return;}
  header.replaceChildren(node('strong','work-upgrade-gold',booty(plan.gold)),
    node('span','work-upgrade-count',fmt('{installed} / {cap} tiers installed · {affordable} affordable now',plan)));
  // Keyed cards retain the install control and roadmap disclosure when the
  // live balance or a tier changes. Controller and keyboard focus stays put.
  for(const t of plan.tracks){
    let art=grid.querySelector('[data-work-track="'+t.id+'"]');
    if(!art){
      if(!grid.querySelector('article'))grid.replaceChildren();
      art=node('article','work-upgrade-card');art.dataset.workTrack=t.id;
      const title=node('div','work-upgrade-title'),h=node('h4'),state=node('span','work-upgrade-state');
      title.append(h,state);
      const tier=node('p','paint-track-tier'),pips=node('div','work-upgrade-pips');
      pips.setAttribute('aria-hidden','true');for(let i=0;i<t.cap;i++)pips.append(node('i'));
      const tip=node('p','work-upgrade-tip'), stats=node('dl','paint-track-stats');
      const supplies=node('div','work-upgrade-supplies');
      const install=node('button','paint-save work-upgrade-install');install.type='button';install.dataset.installUpgrade=t.id;
      const details=node('details','work-upgrade-roadmap'),summary=node('summary',null,tr('Details & all tiers'));summary.tabIndex=0;
      details.append(summary,tip,node('dl','paint-track-stats work-upgrade-extra-stats'),node('div','work-upgrade-tier-rows'),node('p','work-upgrade-remaining'));
      const direct=node('button','ghost work-upgrade-direct');direct.type='button';direct.dataset.directInstall=t.id;direct.hidden=true;
      art.append(title,tier,pips,stats,supplies,install,direct,details);grid.append(art);
    }
    const materialsLive=parts?.enabled===true&&parts.retail===true;
    const stockMode=materialMode||materialsLive;
    const stockRows=stockMode&&t.next?supplyBundle(t.id,t.level+1,t.cost)||[]:[];
    const stockReady=materialsLive&&parts.paidBerthEnabled===true&&stockRows.length>0&&stockRows.every(r=>(parts.stock?.[r.sku]??-1)>=r.qty);
    const bundle=(!materialMode&&!materialsLive&&bundles&&t.next)?supplyBundle(t.id,t.level+1,t.cost):null;
    const action=stockMode?{disabled:busy||!materialMode||!t.next||!!t.blocked||!stockReady,ready:!t.next?tr('Track complete'):!materialMode||!materialsLive?tr('Save receipt not confirmed'):stockReady?tr('Supplies ready'):tr('Missing supplies'),label:!t.next?tr('Fully upgraded'):tr('Install from inventory')} : actionOf(t,busy,!!bundle);
    art.classList.toggle('complete',!t.next);
    art.classList.toggle('ready',!!t.next&&!action.disabled);
    art.querySelector('h4').textContent=t.icon+' '+tr(t.name);
    art.querySelector('.work-upgrade-state').textContent=action.ready;
    art.querySelector('.paint-track-tier').textContent=t.next?fmt('Current: {current} · Next: {next}',{current:tr(t.owned),next:t.nextLabel}):fmt('{current} · Fully upgraded',{current:tr(t.owned)});
    Array.from(art.querySelectorAll('.work-upgrade-pips i')).forEach((pip,i)=>pip.classList.toggle('installed',i<t.level));
    art.querySelector('.work-upgrade-tip').textContent=tr(t.tip);
    const next=new Map((t.next||[]).map(m=>[m.name,m.value]));
    const metric=m=>{
      const row=node('div'),value=next.get(m.name);
      row.append(node('dt',null,tr(m.name)),node('dd',null,value==null||value===m.value?m.value:m.value+' → '+value));return row;
    };
    const primary=new Set([t.base[0]?.name,...(t.id==='hull'?['Hull class']:t.id==='cannons'?['Broadside shots / side (all decks)','Upper-deck mount capacity / side']:[])]);
    art.querySelector('.paint-track-stats').replaceChildren(...t.base.filter(m=>primary.has(m.name)).map(metric));
    art.querySelector('.work-upgrade-extra-stats').replaceChildren(...t.base.filter(m=>!primary.has(m.name)).map(metric));
    const supplies=art.querySelector('.work-upgrade-supplies');
    const show=materialMode||materialsLive||!!bundle;
    supplies.hidden=!show;supplies.style.display=show?'':'none';
    const rows=stockMode?stockRows:bundle||[];
    supplies.replaceChildren(node('b',null,tr(materialMode||materialsLive?(t.next?'Next tier supplies':'Supplies'):'Current direct-install bundle')));
    if(rows.length){
      for(const r of rows){
        const owned=parts?.retail===true?(parts.stock?.[r.sku]??null):partsOwned(parts,r.sku);
        const row=node('div','work-upgrade-supply');
        row.append(node('span',null,materialMode||materialsLive?tr(r.label):r.qty+' × '+tr(r.label)),
          node('strong',null,materialMode||materialsLive?(owned==null?fmt('{needed} needed',{needed:r.qty}):fmt('{owned} / {needed}',{owned,needed:r.qty})):booty(r.qty*r.price)));
        supplies.append(row);
      }
      if(bundle){
        const total=node('div','work-upgrade-supply work-upgrade-supply-total');
        total.append(node('span',null,tr('Bundle total')),node('strong',null,booty(t.cost)));
        supplies.append(total,node('small',null,tr('Current direct-install quote · no loose inventory stock')));
      }
    }else{supplies.append(node('span','work-upgrade-no-supplies',tr('No further supplies needed.')));}
    const button=art.querySelector('[data-install-upgrade]');
    const hadFocus=document.activeElement===button;
    button.dataset.expectedLevel=String(t.level);
    button.textContent=action.label;button.disabled=action.disabled;button.hidden=!t.next;
    button.setAttribute('aria-label',tr(t.name)+' · '+action.label);
    const direct=art.querySelector('[data-direct-install]');
    direct.hidden=!(materialMode&&parts?.directBundleEnabled===true&&t.next);
    direct.disabled=busy||!materialsLive||parts?.paidBerthEnabled!==true||!!t.blocked||t.short!==0;
    direct.dataset.expectedLevel=String(t.level);direct.textContent=fmt('Buy supplies & install · {cost}',{cost:booty(t.cost)});
    art.querySelector('summary').textContent=tr('Details & all tiers');
    art.querySelector('.work-upgrade-tier-rows').replaceChildren(...t.steps.map(step=>{
      const r=node('div','work-upgrade-tier-row'+(step.level===t.level+1?' next':''));
      const ingredients=(stockMode||bundles?supplyBundle(t.id,step.level,step.cost)||[]:[]).map(part=>part.qty+' × '+tr(part.label)).join(' · ');
      r.append(node('b',null,step.label),node('span',null,step.value),node('span','work-upgrade-tier-price',booty(step.cost)),
        node('small',null,step.level<=t.level?tr('Installed'):step.requiresHull?fmt('Requires {hull}',{hull:step.requiresHull}):step.level===t.level+1?tr('Next'):tr('Previous tier required')),
        ...(ingredients?[node('small','work-upgrade-tier-supplies',ingredients)]:[]));
      return r;
    }));
    art.querySelector('.work-upgrade-remaining').textContent=t.remaining?fmt('{cost} to finish this track. Tiers install in order.',{cost:booty(t.remaining)}):tr('All tiers installed.');
    // If the action just completed or became unaffordable, keep keyboard
    // users on that track instead of dropping focus back onto the game.
    if(button.disabled&&hadFocus)art.querySelector('summary').focus({preventScroll:true});
  }
}
