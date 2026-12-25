// [Timothy] COLOUR pickers for Emerly's island shop. Free, any time, re-dress your on-foot pirate + your captain at once and save
// (setLocalGear); other players see the pick (one digit each in 'gr'). Self-contained: inline styles, no CSS file, phones + mouse + keyboard.
//   kind 'hat'  : HAT COLOUR, 12 swatches + DEFAULT (the hat's own colour) (BANKSY: "they can pick their ... hat color")
//   kind 'cloth': CLOTHES COLOUR (BANKSY: "can change clothes colors"): 12 swatches + SHIP (= match your ship skin, the default)
//   kind 'look' : SKIN + HAIR, the captain creator's colours (BANKSY: "skin color and hair color choice"): curated lists, natural tones first
//
//   import { openGearColorPicker } from './gearColorPicker.js';
//   const close = openGearColorPicker({ kind: 'hat' | 'look', onPick(key, i) {}, onClose() {} });   // i = swatch index (0 = DEFAULT)
import { HAT_SWATCHES, SKIN_SWATCHES, HAIR_SWATCHES, EYE_SWATCHES, CLOTH_SWATCHES, outfitColors, getLocalColors, hatColorHex, getLocalGear, setLocalGear, CAPE_SWATCHES, wardrobeFabric } from './pirateGear.js';

const BASE_SKIN = '#d99b6c', BASE_HAIR = '#2b1b12';   // Raul's baked defaults (js/pirates.js lookColors index 0)
let _open = null;
export function openGearColorPicker({ kind = 'hat', onPick = null, onClose = null, parent = document.body, title = null } = {}) {
  _open?.();
  const opener=document.activeElement;
  const g = getLocalGear(), hat = g.hat !== 'none' ? g.hat : 'tricorn';
  const wrap = document.createElement('div'); wrap.className = kind === 'look' ? 'pfp-hatcolor pfp-lookcolor' : 'pfp-hatcolor';
  wrap.setAttribute('role','dialog');wrap.setAttribute('aria-modal','true');
  wrap.setAttribute('aria-label',title||(kind==='look'?'Body, skin, hair and eyes':kind==='cloth'?'Clothes colour':'Hat colour'));
  wrap.style.cssText = 'position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.55);font:700 13px/1.2 system-ui,sans-serif;color:#fff2c4';
  const box = document.createElement('div');
  box.style.cssText = 'box-sizing:border-box;background:#2a1a0e;border:3px solid #e9b949;border-radius:12px;padding:12px 12px 10px;width:min(92vw,440px);max-height:92vh;overflow-y:auto;box-shadow:0 8px 30px rgba(0,0,0,.6)';
  wrap.appendChild(box);
  const section = (label, key, items) => {
    const h = document.createElement('div'); h.style.cssText = 'letter-spacing:.08em;margin:2px 0 8px;text-align:center'; h.textContent = label;
    const grid = document.createElement('div'); grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(58px,1fr));gap:6px;margin-bottom:10px';
    const btns = items.map(([name, hex], i) => {
      const b = document.createElement('button'); b.type = 'button'; b.dataset[key] = String(i); b.title = name;
      b.style.cssText = 'display:flex;flex-direction:column;align-items:center;gap:4px;padding:6px 2px;border-radius:8px;cursor:pointer;background:#1a0f08;color:inherit;font:inherit;font-size:10px;border:2px solid transparent;min-height:44px';
      b.innerHTML = `<i style="display:block;width:30px;height:30px;border-radius:50%;background:${hex};box-shadow:inset 0 -4px 0 rgba(0,0,0,.25),0 0 0 2px rgba(255,255,255,.15)"></i>${name}`;
      b.onclick = (e) => { e.stopPropagation(); setLocalGear({ [key]: i }); mark(i); try { onPick?.(key, i); } catch (err) { console.warn(err); } };
      grid.appendChild(b); return b;
    });
    const mark = (i) => btns.forEach((b, k) => { b.style.borderColor = k === i ? '#e9b949' : 'transparent'; b.setAttribute('aria-pressed', String(k === i)); });
    mark(g[key] || 0); box.append(h, grid);
  };
  if (kind === 'cloth') {
    section(title || 'CLOTHES COLOUR', 'outfitColor', [['SHIP', outfitColors(g.outfit !== 'shirtless' ? g.outfit : 'tank', getLocalColors()).cloth], ...CLOTH_SWATCHES]);
    const r = document.createElement('button'); r.type = 'button'; r.className = 'pfp-cloth-reset'; r.textContent = '↺ RESET TO SHIP COLOURS';
    r.style.cssText = 'display:block;margin:0 auto 8px;padding:6px 14px;border-radius:8px;border:2px solid #e9b949;background:transparent;color:#fff2c4;font:inherit;cursor:pointer;min-height:36px';
    r.onclick = (e) => { e.stopPropagation(); setLocalGear({ outfitColor: 0 }); box.querySelectorAll('[data-outfit-color]').forEach((b, k) => { b.style.borderColor = k === 0 ? '#e9b949' : 'transparent'; b.setAttribute('aria-pressed', String(k === 0)); }); try { onPick?.('outfitColor', 0); } catch {} };
    box.append(r);
  } else if (kind === 'look') {
    // [v112] BANKSY: BODY pick, Male / Female (free, any time; your pirate + captain re-bake live, gear stays on; your own voice follows it)
    const h = document.createElement('div'); h.style.cssText = 'letter-spacing:.08em;margin:2px 0 8px;text-align:center'; h.textContent = 'BODY';
    const row = document.createElement('div'); row.className = 'pfp-body-pick'; row.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:10px';
    const bb = [['♂ MALE', 0], ['♀ FEMALE', 1]].map(([name, v]) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.body = String(v); b.textContent = name;
      b.style.cssText = 'padding:10px 4px;border-radius:8px;cursor:pointer;background:#1a0f08;color:inherit;font:inherit;font-size:12px;border:2px solid transparent;min-height:44px';
      b.onclick = (e) => { e.stopPropagation(); setLocalGear({ body: v }); markB(v); try { onPick?.('body', v); } catch (err) { console.warn(err); } }; row.appendChild(b); return b; });
    const markB = (v) => bb.forEach((b, k) => { b.style.borderColor = k === v ? '#e9b949' : 'transparent'; b.setAttribute('aria-pressed', String(k === v)); });
    markB(g.body | 0); box.append(h, row);
    section(title || 'SKIN TONE', 'skinColor', [['DEFAULT', g.body === 1 ? BASE_SKIN : '#f5b07c'], ...SKIN_SWATCHES]); section('HAIR + BEARD', 'hairColor', [['DEFAULT', g.body === 1 ? BASE_HAIR : '#d5a848'], ...HAIR_SWATCHES]); section('EYES', 'eyeColor', [['DEFAULT', '#88c0f0'], ...EYE_SWATCHES]); } // [v120] 0 = DEFAULT = the drawn blue (BANKSY's v5 references)
  else section(title || 'HAT COLOUR', 'hatColor', [['DEFAULT', hatColorHex(hat, 0)], ...HAT_SWATCHES]);
  const done = document.createElement('button'); done.type = 'button'; done.textContent = 'DONE';
  done.style.cssText = 'display:block;margin:4px auto 0;padding:8px 26px;border-radius:8px;border:0;background:#e9b949;color:#2a1a0e;font:inherit;cursor:pointer;min-height:40px';
  box.append(done); parent.appendChild(wrap);
  const key = (e) => {
    if(e.code==='Escape'){e.stopImmediatePropagation();e.preventDefault();close();return;}
    if(e.key!=='Tab')return;
    const stops=[...box.querySelectorAll('button:not(:disabled)')], i=stops.indexOf(document.activeElement);
    if(i<0||i===(e.shiftKey?0:stops.length-1)){
      e.preventDefault();(e.shiftKey?stops.at(-1):stops[0])?.focus();
    }
    e.stopImmediatePropagation();
  };
  function close() {
    if(!wrap.isConnected)return;
    const restore=wrap.contains(document.activeElement);
    wrap.remove();removeEventListener('keydown',key,true);_open=null;
    try{onClose?.();}catch(err){console.warn(err);}
    if(restore&&document.activeElement===document.body&&opener?.isConnected)opener.focus?.();
  }
  done.onclick = close; wrap.onclick = (e) => { if (e.target === wrap) close(); }; addEventListener('keydown', key, true);
  (box.querySelector('button[aria-pressed=true]')||done).focus();
  return (_open = close);
}

const PALETTES={hat:['hatColor',HAT_SWATCHES,'Hat'],outfit:['outfitColor',CLOTH_SWATCHES,'Top'],cape:['capeColor',CAPE_SWATCHES,'Cape'],pants:['pantsColor',CAPE_SWATCHES,'Pants'],boots:['bootsColor',CAPE_SWATCHES,'Footwear']};
const TINTABLE={
  hat:new Set(['bandana','tricorn','bicorne','helmet_hq','mask_luchador']),
  outfit:new Set(['tank','tshirt','coat','shirt','suit','singlet']),
  cape:new Set(['cape_tattered','cape_captain','cape_royal']),
  pants:new Set(['classic_pants','canvas_pants','sailor_trousers','leather_breeches']),
  boots:new Set(['boots_buckle','boots_cavalier','boots_gold','boots_classic','sandals','shoes_buckle','boots_sea']),
};
export const wardrobePalette=(slot,id)=>TINTABLE[slot]?.has(id)?PALETTES[slot]:null;
export const wardrobeToneName=(slot,id,i)=>i>0?wardrobePalette(slot,id)?.[1][i-1]?.[0]||'Match ship':'Match ship';
const PALETTE_STYLE=`
.pfp-wardrobe-tone{position:fixed;inset:0;z-index:10130;display:grid;place-items:center;box-sizing:border-box;padding:max(10px,env(safe-area-inset-top)) max(10px,env(safe-area-inset-right)) max(10px,env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left));background:#030810cb;color:#ffedc8;font:600 14px/1.35 system-ui,sans-serif;touch-action:manipulation}
.pfp-wardrobe-tone *{box-sizing:border-box}
.pfp-wardrobe-tone .wt-card{width:min(100%,760px);max-height:min(850px,calc(100dvh - 24px));overflow:auto;overscroll-behavior:contain;border:1px solid #aa8950;border-radius:16px;background:linear-gradient(155deg,#1d2c38,#101923 50%,#0b121c);box-shadow:0 18px 55px #000b}
.pfp-wardrobe-tone .wt-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:16px 20px;border-bottom:1px solid #a88b573f}
.pfp-wardrobe-tone h2{margin:2px 0 0;font-size:clamp(18px,4vw,26px);line-height:1.16}
.pfp-wardrobe-tone .wt-tag{color:#e0b873;font-size:11px;letter-spacing:.13em;text-transform:uppercase}
.pfp-wardrobe-tone button{cursor:pointer;color:#fff1cd;background:#172632;border:1px solid #63727d;border-radius:8px;min-height:44px;font:700 13px system-ui;padding:7px 11px;touch-action:manipulation}
.pfp-wardrobe-tone button:focus-visible{outline:2px solid #fff1be;outline-offset:2px}
.pfp-wardrobe-tone button:disabled{cursor:default;opacity:.5}
.pfp-wardrobe-tone .wt-grid{display:grid;grid-template-columns:minmax(170px,.8fr) minmax(0,1.2fr);gap:16px;padding:14px 20px 16px}
.pfp-wardrobe-tone figure{margin:0;min-height:190px;display:grid;grid-template-rows:minmax(0,1fr) auto;align-items:center;justify-items:center;border:1px solid #665434;border-radius:10px;overflow:hidden;background:radial-gradient(ellipse at 50% 40%,#38526b,#1a2b3b 48%,#0a121c 85%)}
.pfp-wardrobe-tone figure img{max-width:100%;max-height:245px;object-fit:contain;grid-area:1/1}
.pfp-wardrobe-tone figure img[hidden]{display:none}
.pfp-wardrobe-tone .wt-sample{width:58px;height:58px;grid-area:1/1;background:var(--tone);border:1px solid #ffeed1;border-radius:50%;box-shadow:0 3px 14px #0009}
.pfp-wardrobe-tone figure[data-ready=true] .wt-sample{display:none}
.pfp-wardrobe-tone figcaption{font-size:11px;color:#d5dae0;width:100%;text-align:center;background:#090f18c9;padding:6px}
.pfp-wardrobe-tone .wt-picks{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;margin-top:9px}
.pfp-wardrobe-tone .wt-swatch{display:flex;align-items:center;justify-content:center;flex-direction:column;gap:3px;text-align:center;font-size:10px;padding:5px 3px}
.pfp-wardrobe-tone .wt-swatch[data-idx="0"]{grid-column:1/-1;flex-direction:row;justify-content:flex-start;padding:6px 10px;gap:8px}
.pfp-wardrobe-tone .wt-dot{width:22px;height:22px;border-radius:50%;box-shadow:inset 0 -4px 8px #0004;border:1px solid #fff8;background:var(--tone);flex:none}
.pfp-wardrobe-tone .wt-swatch[aria-pressed=true]{border-color:#ffd98f;background:#423924;box-shadow:inset 0 0 0 1px #ffd98f}
.pfp-wardrobe-tone .wt-swatch[data-worn=true]::after{content:'✓';color:#ffe4a6;font-weight:800;line-height:1;margin-left:4px}
.pfp-wardrobe-tone .wt-summary{font-size:12px;color:#e1d5bf}
.pfp-wardrobe-tone .wt-footer{position:sticky;bottom:0;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;padding:9px 20px;background:#101923;border-top:1px solid #6d5a37;align-items:center}
.pfp-wardrobe-tone .wt-apply{background:linear-gradient(#f1d18e,#bd904b);color:#261c10;border-color:#ffe0a0}
.pfp-wardrobe-tone .wt-note{font-size:12px;color:#e9d8b7;margin:0}
@media(max-width:520px){.pfp-wardrobe-tone .wt-head,.pfp-wardrobe-tone .wt-footer{padding-left:10px;padding-right:10px}.pfp-wardrobe-tone .wt-grid{grid-template-columns:minmax(88px,.55fr) minmax(0,1.45fr);gap:8px;padding:9px 10px}.pfp-wardrobe-tone figure{min-height:145px}.pfp-wardrobe-tone .wt-picks{grid-template-columns:repeat(3,minmax(0,1fr))}.pfp-wardrobe-tone figure img{max-height:170px}}
@media(max-height:500px) and (min-width:521px){.pfp-wardrobe-tone figure img{max-height:175px}.pfp-wardrobe-tone .wt-head{padding-top:7px;padding-bottom:7px}}
`;
let activeWardrobe;
export function openWardrobePalette({parent=document.body,slot,item,label,crew=false,start=0,wear,look={},onApply,onClose}={}) {
  const spec=wardrobePalette(slot,item);
  if(!spec||typeof onApply!=='function')return null;
  activeWardrobe?.();
  const [key,swatches,category]=spec, opener=document.activeElement;
  if(!document.getElementById('wardrobe-tone-style')){
    const st=document.createElement('style');st.id='wardrobe-tone-style';st.textContent=PALETTE_STYLE;document.head.append(st);
  }
  let equipped=Number.isInteger(start)&&start>=0&&start<=swatches.length?start:0, selected=equipped, serial=0, busy=false, raf=0;
  const root=document.createElement('div');root.className='pfp-hatcolor pfp-wardrobe-tone';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-labelledby','wt-title');
  root.innerHTML='<section class="wt-card"><header class="wt-head"><div><span class="wt-tag"></span><h2 id="wt-title"></h2></div><button type="button" class="wt-x" aria-label="Close color picker">✕</button></header><div class="wt-grid"><figure><i class="wt-sample" aria-hidden="true"></i><img hidden alt="Preview on the in-game pirate model"><figcaption>Preparing preview…</figcaption></figure><div><div class="wt-summary"></div><div class="wt-picks" role="group" aria-label="Available colors"></div></div></div><footer class="wt-footer"><p class="wt-note" role="status" aria-live="polite"></p><button type="button" class="wt-apply">Apply color</button></footer></section>';
  const $=q=>root.querySelector(q), figure=$('figure'), image=$('img'), summary=$('.wt-summary'), status=$('.wt-note'), apply=$('.wt-apply');
  $('.wt-tag').textContent=(crew?'Crew uniform':'Your wardrobe')+' · '+category;
  $('h2').textContent=label||category;
  const btns=[];
  for(let i=0;i<=swatches.length;i++){
    const b=document.createElement('button');b.type='button';b.className='wt-swatch';b.dataset.idx=String(i);
    const dot=document.createElement('i');dot.className='wt-dot';dot.setAttribute('aria-hidden','true');b.append(dot,i?swatches[i-1][0]:'Default / Match ship');
    b.addEventListener('click',()=>{if(!busy&&selected!==i){selected=i;update();}});
    $('.wt-picks').append(b);btns.push(b);
  }
  function close(){
    if(!root.isConnected)return;
    ++serial;cancelAnimationFrame(raf);
    removeEventListener('keydown',keys,true);removeEventListener('pfp-wardrobe-livery',paintChanged);removeEventListener('pfp-xp-identity',close);
    root.remove();activeWardrobe=null;
    onClose?.();if(opener?.isConnected)opener.focus({preventScroll:true});
  }
  function keys(e){
    if(e.code==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();return;}
    if(e.key==='Tab'){
      const stops=[...root.querySelectorAll('button:not(:disabled)')],i=stops.indexOf(document.activeElement);
      if(i<0||i===(e.shiftKey?0:stops.length-1)){e.preventDefault();(e.shiftKey?stops.at(-1):stops[0])?.focus();}
      e.stopImmediatePropagation();return;
    }
    if(root.contains(document.activeElement))e.stopImmediatePropagation();
  }
  function paintChanged(){update();}
  function update(note=''){
    const colors=getLocalColors(), ship=wardrobeFabric(slot,item,colors), choice=selected;
    const hex=choice?swatches[choice-1][1]:ship;figure.style.setProperty('--tone',hex);
    for(let i=0;i<btns.length;i++){
      const b=btns[i];b.disabled=busy;b.style.setProperty('--tone',i?swatches[i-1][1]:ship);
      b.setAttribute('aria-pressed',String(i===choice));b.dataset.worn=String(i===equipped);
      b.setAttribute('aria-label',(i?swatches[i-1][0]:'Default / Match ship')+(i===equipped?' (equipped)':''));
    }
    summary.textContent='Equipped: '+wardrobeToneName(slot,item,equipped)+' · Preview: '+wardrobeToneName(slot,item,choice);
    status.textContent=note||(choice===0?'Follows your current ship livery.':'Custom color stays selected when your ship changes.');
    apply.disabled=busy||choice===equipped;apply.textContent=busy?'Applying…':choice===equipped?'Equipped':'Apply color';
    const id=++serial;cancelAnimationFrame(raf);figure.dataset.ready='false';image.hidden=true;
    $('figcaption').textContent='Preparing real gear preview…';
    raf=requestAnimationFrame(async()=>{
      let url;try{
        const {gearThumb}=await import('./gearThumbs.js');
        if(id!==serial||!root.isConnected)return;
        const piece={...wear,...look,[key]:choice};
        const narrow=matchMedia('(max-width:520px)').matches;
        url=await gearThumb(slot,item,{...piece,wear:piece,colors,frame:narrow?'detail':'full',w:192,h:208,priority:true,palettePreview:true,previewActive:()=>id===serial&&root.isConnected});
      }catch{}
      if(id!==serial||!root.isConnected)return;
      if(url){image.src=url;image.hidden=false;figure.dataset.ready='true';$('figcaption').textContent=crew?'In-game crew model':'Your in-game pirate';}
      else $('figcaption').textContent='Color swatch · model preview not available';
    });
  }
  apply.onclick=async()=>{
    if(busy||selected===equipped)return;
    const index=selected;busy=true;
    apply.disabled=true;apply.textContent='Applying…';btns.forEach(b=>b.disabled=true);
    try{
      if(await onApply(index)!==true)throw new Error('Color was not confirmed. Try again.');
      if(!root.isConnected)return;
      equipped=index;busy=false;update('Color applied.');btns[selected]?.focus();
    }catch(e){if(root.isConnected){busy=false;update(e?.message||'Could not apply color.');apply.focus();}}
  };
  $('.wt-x').onclick=close;root.addEventListener('pointerdown',e=>{e.stopPropagation();if(e.target===root)close();});
  parent.append(root);activeWardrobe=close;addEventListener('keydown',keys,true);addEventListener('pfp-wardrobe-livery',paintChanged);addEventListener('pfp-xp-identity',close);
  update();btns[selected]?.focus();return close;
}
