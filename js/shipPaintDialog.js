import { PAINT, PAINT_LABELS, PAINT_THEMES, freshPaint, loadPaint, savePaint, paintColors, loadAppliedPaint, writeAppliedPaint } from './shipPaint.js';

import { walletSession } from './pvpSave.js';
import { onLanguageChange, tr } from './i18n.js';
import { CABIN_DECOR } from './quartersFinish.js';
import {renderWorkshopUpgrades} from './shipWorkshopUpgrades.js';

const keys = Object.keys(PAINT);
let style, active;
const views = [
  { name:'Bow quarter', file:'bow' },
  { name:'Stern quarter', file:'stern' },
];
function image(file) {
  const im = new Image(); im.decoding = 'async';
  const loaded = new Promise((resolve,reject) => { im.onload=() => resolve(im); im.onerror=reject; });
  im.src = new URL('../assets/ships/paint/'+file+'.png', import.meta.url).href;
  return loaded;
}
function decode(im) {
  const c = document.createElement('canvas'); c.width=im.naturalWidth; c.height=im.naturalHeight;
  try {
    const g=c.getContext('2d',{willReadFrequently:true}); g.drawImage(im,0,0);
    return g.getImageData(0,0,c.width,c.height);
  } finally {
    c.width=c.height=1; // release the separate decode surface immediately
  }
}
// The mask encodes hue group in RGB dominance, not transparent geometry.
// Preserve original line work, shading and official white skull throughout.
// Pass previous only when result still contains the same angle in those
// colors. Every changed component reads original pixels, never old paint.
export function recolor(source, result, colors, previous = null) {
  const d = source.data, out = result.data;
  const palette = keys.map(key => colors[key] === previous?.[key] ? null :
    colors[key].match(/[\da-f]{2}/gi).map(h => parseInt(h,16)));
  if (previous && palette.every(color => !color)) return false;
  if (!previous) out.set(d);
  const scales = [154,173,172,167];
  for(let i=0;i<d.length;i+=4) {
    if (!d[i+3]) continue;
    const r=d[i],g=d[i+1],b=d[i+2];
    const region = r>=g && g>=b ? 0 : g>r && g>b ? 1 : b>r && g>r ? 2 : r>g && b>g ? 3 : -1;
    if (region<0 || !palette[region]) continue;
    const hi=Math.max(r,g,b), span=hi-Math.min(r,g,b);
    const chroma = Math.min(1, Math.max(0,(span-(region===0?52:18))/(region===0?49:45)));
    if (!chroma) continue;
    const shade=hi/scales[region];
    for(let j=0;j<3;j++)out[i+j]=d[i+j]*(1-chroma) + palette[region][j]*shade*chroma;
  }
  return true;
}

export const shipPaintOpen=()=>!!active;
export function closeShipPaint(){active?.close();}
export function openShipPaint(trigger,{berth=false,ship=null,work=null}={}) {
  // Paint is exclusively available inside the owner’s berth workshop.
  if(active || !berth || !work?.allowed?.()) return;
  if(!style){
    style=document.createElement('link');style.rel='stylesheet';
    style.href=new URL('../css/shipPaint.css',import.meta.url).href;
    document.head.append(style);
  }
  let storage; try {storage=localStorage;}catch{}
  const wallet=walletSession()?.wallet;
  const lockCopy=work?'Applying paint switches to Classic. Special skins stay in your collection and keep their own finish.':'';
  let draft=loadPaint(storage,wallet,loadAppliedPaint(wallet,storage)||freshPaint()), angle=0, raf=0, alive=true;
  const sources=new Map();
  let pixels=null, paintedSource=null, paintedColors=null;
  const el=document.createElement('dialog');el.className='ship-paint';el.setAttribute('aria-labelledby','paint-heading');el.setAttribute('aria-describedby',lockCopy?'paint-about paint-fit':'paint-about');
  el.innerHTML=`<header><div><small>THE SHIPWRIGHT’S WORKBENCH</small><h2 id="paint-heading">${work?'Work on ship':berth?'Berth shipwright':'Design a ship skin'}</h2></div><button type="button" class="paint-close" aria-label="Close ship designer">✕</button></header>
    ${berth?`<div class="paint-views" role="tablist" aria-label="Berth shipwright"><button type="button" id="berth-tab-paint" data-section="paint" role="tab" aria-selected="true" aria-controls="berth-paint-panel">Paint</button>${work?`<button type="button" id="berth-tab-skin" data-section="skin" role="tab" aria-selected="false" aria-controls="berth-skin-panel" tabindex="-1">Skins</button><button type="button" id="berth-tab-decor" data-section="decor" role="tab" aria-selected="false" aria-controls="berth-decor-panel" tabindex="-1">Interior decor</button>`:''}<button type="button" id="berth-tab-upgrades" data-section="upgrades" role="tab" aria-selected="false" aria-controls="berth-upgrades-panel" tabindex="-1">Supplies</button></div>`:''}
    <div class="paint-layout" id="berth-paint-panel"${berth?' role="tabpanel" aria-labelledby="berth-tab-paint"':''}><section class="paint-stage" aria-label="Ship preview"><div class="paint-waterline"></div>
    <canvas role="img" aria-label="Preview of a customized pirate ship"></canvas><p class="paint-loading" role="status">Preparing the ship preview…</p>
    <div class="paint-angles" aria-label="Preview angles">${views.map((x,i)=>`<button type="button" data-angle="${i}">${x.name}</button>`).join('')}</div></section>
    <section class="paint-tools" aria-label="Paint controls">
    <p id="paint-about"><b>Free standard ship paint.</b> Only you see these colors, on this device. Preview shows a sample hull.</p>${lockCopy?'<p id="paint-fit" data-paint-fit></p>':''}
    <div class="paint-themes" aria-label="Starter designs">${Object.keys(PAINT_THEMES).map(s=>`<button type="button" data-theme="${s}">${s}</button>`).join('')}</div>
    ${keys.map(k=>`<fieldset><legend>${PAINT_LABELS[k]} <span data-label="${k}"></span></legend><div class="paint-colors">${PAINT[k].map(c=>`<button type="button" data-area="${k}" data-color="${c.id}" style="--paint-chip:${c.hex}" aria-label="${PAINT_LABELS[k]}: ${c.label}" title="${c.label}"></button>`).join('')}</div></fieldset>`).join('')}
    </section></div>${work?`<section id="berth-skin-panel" class="paint-work-panel" role="tabpanel" aria-labelledby="berth-tab-skin" hidden><h3>Ship skins</h3><p>Equip a ship skin you already own. Special skins keep their designed colors.</p><div class="work-skin-grid" aria-label="Owned ship skins"></div><p class="work-skin-status" role="status"></p></section>
    <section id="berth-decor-panel" class="paint-work-panel" role="tabpanel" aria-labelledby="berth-tab-decor" hidden><h3>Captain’s quarters</h3><p>Your cabin automatically matches your equipped ship skin or paint. Rearrange the island chart, add or move the brass compass. Fixed furniture and access routes stay clear. Layout saves on this device for connected wallets; otherwise it lasts this session.</p><div class="paint-decor-choices">${CABIN_DECOR.map(x=>`<button type="button" data-decor="${x.id}" aria-pressed="false"><span class="paint-layout-sample" aria-hidden="true"><svg viewBox="0 0 120 64"><path d="M4 59V7H116V59H77V28H43V59Z" fill="#203743" stroke="#b89456" stroke-width="2"/><rect x="84" y="${x.chart?12:32}" width="22" height="17" rx="1" fill="#d6ba82" stroke="#745e35" stroke-width="2"/><path d="M87 ${x.chart?24:44}l6-6 4 3 6-4" fill="none" stroke="#725f40"/>${x.crest?`<circle cx="${x.crest<0?22:60}" cy="17" r="7" fill="#142934" stroke="#edc17a" stroke-width="2"/><path d="M${x.crest<0?22:60} 10v14m-7-7h14" stroke="#edc17a"/>`:''}</svg></span><strong>${x.label}</strong></button>`).join('')}</div><p class="paint-decor-status" role="status"></p></section>`:''}${berth?`<div id="berth-upgrades-panel" class="paint-upgrades" role="tabpanel" tabindex="0" aria-labelledby="berth-tab-upgrades" hidden><div class="work-upgrade-head"><h3>Ship supplies &amp; upgrades</h3><div class="work-upgrade-summary"></div></div><p class="paint-plan-note">Buy a supply bundle to install its ship upgrade immediately. This is the current direct Booty price, not the future stock recipe; bundles do not create loose inventory stock.</p><p class="work-upgrade-status" role="status"></p><button type="button" data-material-recover hidden>Recover pending supply receipt</button><div class="paint-tracks" aria-label="Ship upgrade tracks">Reading your ship’s upgrades…</div></div>`:''}<footer><div class="paint-commands"><button type="button" data-reset>Use original colors</button><button type="button" data-save>Save draft</button><button type="button" class="paint-save" data-apply>Apply paint</button></div><span class="paint-status" role="status"></span></footer>`;
  const canvas=el.querySelector('canvas'), g=canvas.getContext('2d'), loading=el.querySelector('.paint-loading');
  const query=(selector)=>el.querySelector(selector);
  const status=(s)=>{query('.paint-status').textContent=s;};
  let busy=false, watcher=0, plan, planRequest=0, upgradeShop=null, upgradeStamp='', stopLanguage=()=>{};
  function close(){
    if(!alive) return; alive=false; active=null; clearInterval(watcher); stopLanguage(); cancelAnimationFrame(raf); sources.clear();
    pixels=paintedSource=paintedColors=null;
    canvas.width=canvas.height=1;
    el.close?.();el.remove();
    if(trigger?.isConnected && trigger.offsetWidth) trigger.focus({preventScroll:true});
  }
  active={close};
  function displayPreview() {
    if(!alive || section!=='paint') return;
    const src=sources.get(angle);
    if(src===false){fallback(angle);return;}
    if(!src){ loading.hidden=false;loading.textContent='Preparing the ship preview…';canvas.hidden=true;return; }

    loading.hidden=true;canvas.hidden=false;
    if(canvas.width!==src.width||canvas.height!==src.height){canvas.width=src.width;canvas.height=src.height;}
    if (!pixels || pixels.width!==src.width || pixels.height!==src.height) {
      pixels=g.createImageData(src.width,src.height);
      paintedSource=null;
    }
    const colors=paintColors(draft);
    if (!recolor(src,pixels,colors,src===paintedSource?paintedColors:null)) return;
    g.putImageData(pixels,0,0);
    paintedSource=src;
    paintedColors=colors;
  }
  function render() {
    keys.forEach(k=>{query('[data-label="'+k+'"]').textContent=PAINT[k].find(c=>c.id===draft[k]).label;});
    el.querySelectorAll('[data-area]').forEach(b=>b.setAttribute('aria-pressed',String(draft[b.dataset.area]===b.dataset.color)));
    el.querySelectorAll('[data-theme]').forEach(b=>b.setAttribute('aria-pressed',String(keys.every(k=>draft[k]===PAINT_THEMES[b.dataset.theme][k]))));
    el.querySelectorAll('[data-angle]').forEach(b=>b.setAttribute('aria-pressed',String(angle===Number(b.dataset.angle))));
    cancelAnimationFrame(raf);raf=requestAnimationFrame(displayPreview);
  }
  let section='paint';
  function renderDecor(){
    if(!work)return;
    el.querySelectorAll('[data-decor]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.decor===work.decor())));
  }
  function setSection(next){
    if(!query('#berth-'+next+'-panel'))return;
    section=next;
    for(const panel of el.querySelectorAll('[role="tabpanel"]'))panel.hidden=panel.id!=='berth-'+section+'-panel';
    query('footer').hidden=section!=='paint';
    el.querySelectorAll('[data-section]').forEach(tab=>{
      const on=tab.dataset.section===section;
      tab.setAttribute('aria-selected',String(on));tab.tabIndex=on?0:-1;
    });
    if(section==='paint'){prepare(angle);render();return;}
    if(section==='skin'){paintGrid();return;}
    if(section==='decor'){renderDecor();return;}
    if(section!=='upgrades')return;
    if(upgradeShop){refreshUpgradePlan(true);return;}
    plan=undefined;
    localizeBerth();
    const request=++planRequest;
    import('./shop.js').then(x=>{
      if(!alive||request!==planRequest)return;
      upgradeShop=x;refreshUpgradePlan(true);
    }).catch(()=>{if(alive&&request===planRequest){plan=null;localizeBerth();}});
  }
  function localizeBerth(){
    if(lockCopy){
      query('[data-paint-fit]').textContent=tr(lockCopy);
    }
    query('#paint-heading').textContent=tr(work?'Work on ship':'Berth shipwright');
    query('.paint-views').setAttribute('aria-label',tr('Berth shipwright'));
    query('#berth-tab-paint').textContent=tr('Paint');
    query('#berth-tab-upgrades').textContent=tr('Supplies');
    if(work){
      query('#berth-tab-skin').textContent=tr('Skins');
      query('#berth-tab-decor').textContent=tr('Interior decor');
      for(const b of el.querySelectorAll('[data-decor] strong'))b.textContent=tr(CABIN_DECOR.find(d=>d.id===b.parentElement.dataset.decor).label);
    }
    query('.paint-upgrades h3').textContent=tr('Ship supplies & upgrades');
    query('.paint-plan-note').textContent=tr(work?.materialMode?'Install owned supplies here, or buy the current direct bundle while it remains available. Buy loose supplies from the four Ship Shop racks.':'Buy a supply bundle to install its ship upgrade immediately. This is the current direct Booty price, not the future stock recipe; bundles do not create loose inventory stock.');
    query('[data-material-recover]').hidden=!work?.materialMode;
    renderWorkshopUpgrades(query('#berth-upgrades-panel'),plan,{busy,bundles:true,materialMode:!!work?.materialMode,parts:work?.materialState?.()});
  }
  function refreshUpgradePlan(force=false){
    if(!upgradeShop||!alive||section!=='upgrades')return;
    const stamp=upgradeShop.berthUpgradeStamp()+JSON.stringify(work?.materialState?.()||null);
    if(!force&&stamp===upgradeStamp)return;
    upgradeStamp=stamp;plan=upgradeShop.berthUpgradePreview();
    renderWorkshopUpgrades(query('#berth-upgrades-panel'),plan,{busy,bundles:true,materialMode:!!work?.materialMode,parts:work?.materialState?.()});
  }
  async function upgrade(id,expectedLevel,direct=false){
    if(busy||!allowed()||section!=='upgrades'||!work.installUpgrade)return;
    const t=plan?.byId[id],note=query('.work-upgrade-status');
    if(!t||t.level!==expectedLevel||!t.next||(!work.materialMode||direct)&&t.short!==0||t.blocked)return refreshUpgradePlan(true);
    // Disable only while a real install is in progress, then read the actual
    // run state again. A stale click cannot purchase a second tier.
    busy=true;note.textContent=tr('Installing upgrade…');
    const button=query('[data-install-upgrade="'+id+'"]');
    button?.setAttribute('aria-busy','true');
    let ok=false;try{ok=await (work.materialMode&&!direct?work.installStock(id,expectedLevel):work.installUpgrade(id,expectedLevel));}catch{}
    busy=false;button?.removeAttribute('aria-busy');
    if(!allowed())return;
    refreshUpgradePlan(true);
    const advanced=(plan?.byId[id]?.level??-1)>expectedLevel;
    note.textContent=tr(ok||advanced?'Upgrade installed.':'Upgrade not installed. Check your Booty and try again.');
  }
  const allowed=()=>alive&&work?.allowed?.()&&walletSession()?.wallet===wallet;
  function paintGrid(){
    const grid=query('.work-skin-grid');
    const equipped=work.equipped();
    const items=work.skins();
    if(items.length===grid.children.length&&items.every((s,i)=>s.id===grid.children[i].dataset.workSkin)){
      for(const b of grid.children)updateSkinCard(b,equipped);
      return;
    }
    grid.replaceChildren(...items.map(({id,name,label})=>{
      const b=document.createElement('button'), im=new Image(), text=document.createElement('strong'), mark=document.createElement('small');
      b.type='button';b.dataset.workSkin=id;
      im.alt='';im.loading='lazy';im.decoding='async';im.width=320;im.height=180;
      im.src=new URL('../assets/ships/thumbs/pvp_'+encodeURIComponent(id)+'.webp',import.meta.url).href;
      im.onerror=()=>{im.remove();b.classList.add('work-skin-unavailable');};
      text.textContent=tr(name||label||id);
      b.append(im,text,mark);updateSkinCard(b,equipped);return b;
    }));
  }
  function updateSkinCard(b,equipped){
    const on=b.dataset.workSkin===equipped;
    b.setAttribute('aria-pressed',String(on));
    b.setAttribute('aria-disabled',String(busy||on));
    b.querySelector('small').textContent=tr(on?'Equipped':'Equip');
  }
  async function equipSkin(id){
    if(busy||!allowed()||id===work.equipped()||!work.skins().some(s=>s.id===id))return;
    const note=query('.work-skin-status');busy=true;
    const card=()=>[...query('.work-skin-grid').children].find(b=>b.dataset.workSkin===id);
    paintGrid();card()?.setAttribute('aria-busy','true');
    note.textContent=tr('Equipping ship skin…');
    let ok=false;
    try{ok=await work.equipSkin(id);}catch{}
    busy=false;
    card()?.removeAttribute('aria-busy');
    if(!allowed())return;
    paintGrid();
    note.textContent=tr(ok?'Ship skin equipped.':'Could not equip this skin.');
  }
  let storyColorChosen=false;
  async function applyPaint(reset){
    if(!allowed())return;
    const next=reset?null:{...draft}, previous=loadAppliedPaint(wallet,storage);
    const changing=work.equipped()!=='classic';
    if(!writeAppliedPaint(wallet,next,storage))return status(tr('Could not save to this device.'));
    if(changing){
      busy=true;status(tr('Switching to Classic…'));
      let ok=false;try{ok=await work.equipSkin('classic');}catch{}
      busy=false;
      if(!ok&&work.equipped()!=='classic'){
        const restored=writeAppliedPaint(wallet,previous,storage);
        if(allowed())status(tr(restored?'Could not switch to Classic. Paint was not changed.':'Could not switch to Classic or restore saved paint.'));
        return;
      }
    }
    if(reset)draft=freshPaint();
    savePaint(storage,draft,wallet);
    const detail={};
    dispatchEvent(new CustomEvent('pfp-ship-paint',{detail}));
    if(!reset&&storyColorChosen&&berth&&allowed())work?.painted?.();
    if(reset)storyColorChosen=false;
    if(allowed()){
      status(tr(changing?'Classic equipped. It will show your colors when it loads.':reset?'Original standard colors restored.':detail.applied?'Paint applied on this device.':'Paint saved for Classic.'));
      render();
    }
  }
  if(berth){localizeBerth();stopLanguage=onLanguageChange(localizeBerth);}
  const pending=new Set();
  function prepare(i){
    if(pending.has(i)||sources.has(i))return;pending.add(i);
    if(!g){fallback(i);return;}
    image(views[i].file).then(im=>{
      pending.delete(i);
      // A quick switch to skins or another angle should not read back
      // hidden canvases. The next paint visit can retry from HTTP cache.
      if(!alive || section!=='paint' || i!==angle)return;
      sources.set(i,decode(im));
      displayPreview();
    }).catch(()=>fallback(i));
  }
  function fallback(i){if(!alive)return;sources.set(i,false); if(i===angle){canvas.hidden=true;loading.hidden=false; loading.textContent='Preview unavailable. You can still save your colors.';} }
  el.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b)return;
    e.stopPropagation();
    if(b.matches('.paint-close'))return close();
    if(work&&!work.allowed()){close();return;}
    if(walletSession()?.wallet!==wallet){close();return;}
    if(b.dataset.section)return setSection(b.dataset.section);
    if(work&&b.dataset.workSkin)return equipSkin(b.dataset.workSkin);
    if(work&&b.dataset.directInstall)return upgrade(b.dataset.directInstall,Number(b.dataset.expectedLevel),true);
    if(work&&b.hasAttribute('data-material-recover')){
      if(busy||!allowed()||!work.materialMode)return;
      busy=true;const note=query('.work-upgrade-status');note.textContent=tr('Checking original supply receipt…');
      Promise.resolve(work.recoverMaterials()).then(ok=>{note.textContent=tr(ok?'Original receipt recovered.':'No install confirmed. Keep your saved progress.');}).finally(()=>{busy=false;refreshUpgradePlan(true);});return;
    }
    if(work&&b.dataset.installUpgrade)return upgrade(b.dataset.installUpgrade,Number(b.dataset.expectedLevel));
    if(work&&b.dataset.decor){
      query('.paint-decor-status').textContent=work.setDecor(b.dataset.decor)?tr(work.decorSaved?.(b.dataset.decor)?'Cabin layout saved on this device.':'Cabin layout applied for this session.'):tr('Cabin layout unavailable.');
      renderDecor();return;
    }
    if(b.hasAttribute('data-save'))return status(savePaint(storage,draft,wallet)?'Draft saved on this device.':'Could not save to this device.');
    if(busy)return;
    if(b.hasAttribute('data-apply')||b.hasAttribute('data-reset'))return applyPaint(b.hasAttribute('data-reset'));
    if(b.dataset.area){storyColorChosen=true;draft[b.dataset.area]=b.dataset.color;status('');}
    if(b.dataset.theme){storyColorChosen=true;draft={...PAINT_THEMES[b.dataset.theme]};status('');}
    if(b.dataset.angle!==undefined){angle=Number(b.dataset.angle);prepare(angle);}
    render();
  });
  el.addEventListener('keydown',e=>{
    e.stopPropagation();
    if(e.key==='Escape'){e.preventDefault();close();}
    if(e.target.matches('[data-section]')&&['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){
      e.preventDefault();
      const tabs=[...el.querySelectorAll('[data-section]')], index=tabs.indexOf(e.target);
      const next=e.key==='Home'?0:e.key==='End'?tabs.length-1:(index+(e.key==='ArrowLeft'?-1:1)+tabs.length)%tabs.length;
      tabs[next].focus();setSection(tabs[next].dataset.section);
    }
  });
  el.addEventListener('cancel',e=>{e.preventDefault();close();});
  document.body.append(el);
  if(typeof el.showModal==='function'){try{el.showModal();}catch{el.setAttribute('open','');}}else el.setAttribute('open','');
  query('.paint-close').focus({preventScroll:true});
  watcher=setInterval(()=>{if(!allowed()){close();return;}if(section==='upgrades'&&!busy)refreshUpgradePlan();},500);
  prepare(0);render();
}
