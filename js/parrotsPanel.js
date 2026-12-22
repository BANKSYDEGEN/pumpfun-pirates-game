import { formatGoldAmount as money } from './goldFormat.js';
import { parrotUpgradeState } from './inventory/parrotUpgrade.js';
import { frame, swatches, perks, escapeText as esc, colorName } from './parrotView.js';
import { WALK_XP_S, tabHidden } from './pollScale.js';
import { getPulse } from './pulse.js';
import { onLanguageChange, tr } from './i18n.js';
export { PARROT_COLORS } from './parrotView.js';

// Existing parrot_list / parrot_treat / parrot_color contracts. In this
// build recoloring also equips the selected bird; don't promise otherwise.
export function createParrotsPanel(ctx) {
  let root, ui, birds=[], selected=null, equipped=null, busy=false, walkT=0, seq=0, opener;
  const call=async (a,b={})=>{try{return await ctx.call(a,b)||{ok:false,why:'offline'};}catch{return {ok:false,why:'offline'};}};
  const notify=p=>window.dispatchEvent(new CustomEvent('pfp-parrot',{detail:p||null}));
  const current=()=>birds.find(p=>p.id===selected);
  let notice='', noticeIsRaw=false, stopLanguage=()=>{};
  const setCopy=(node,label)=>{if(node&&node.textContent!==label)node.textContent=label;};
  function localize(){
    if(!ui)return;
    root.setAttribute('aria-label',tr('Parrot Cage'));
    setCopy(ui.q('.av-head h2'),tr('Parrot Cage'));
    for(const node of ui.body.querySelectorAll('[data-cage-copy]'))setCopy(node,tr(node.dataset.cageCopy));
    const name=ui.q('[data-name]');
    if(name){name.setAttribute('aria-label',tr('Parrot name'));name.placeholder=tr('Name your macaw');}
    setCopy(ui.q('[data-op="name"]'),tr('Rename'));
    setCopy(ui.q('.av-notice'),noticeIsRaw?notice:tr(notice));
  }
  function status(value,raw=false){notice=value;noticeIsRaw=raw;localize();}
  function close(){
    if(!ui)return;
    ++seq;stopLanguage();stopLanguage=()=>{};root.hidden=true;ui.remove();ui=null;opener?.focus?.({preventScroll:true});
  }
  function ensure(){
    if(root)return;
    root=document.createElement('div');root.id='parrot-cage-panel';root.hidden=true;
    root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');
    root.addEventListener('pointerdown',e=>{e.stopPropagation();if(e.target===root)close();});
    for(const event of ['keyup','mousedown','touchstart','wheel'])root.addEventListener(event,e=>e.stopPropagation(),{passive:true});
    window.addEventListener('keydown',e=>{
      if(!ui)return;
      if(e.key==='Escape'){close();e.preventDefault();e.stopImmediatePropagation();return;}
      if(e.key==='Enter'&&e.target.matches?.('[data-name]')){e.preventDefault();ui.q('[data-op="name"]')?.click();}
      if(e.key!=='Tab')e.stopPropagation();
    },true);
    root.addEventListener('change',e=>{
      if(ui&&!busy&&e.target.matches('[data-bird]')){selected=e.target.value;draw();ui.q('[data-bird]')?.focus();}
    });
    root.addEventListener('click',act);
    document.body.append(root);
  }
  function draw(){
    if(!ui)return;
    ui.balance(ctx.balance?.());
    const p=current();
    if(!p){
      ui.body.innerHTML='<h3 data-cage-copy="Empty perch"></h3><p data-cage-copy="Buy a macaw at the Pet Store or trade for one at the Marketplace."></p><button data-retry data-cage-copy="Refresh"></button>';
      localize();
      return;
    }
    const u=parrotUpgradeState(p.xp,0), lv=p.lv|0, on=equipped===p.id&&(!ctx.equipped||ctx.equipped()===p.color);
    const fill=u.max?100:100*(1-u.remaining/(100+200*u.lv)), scroll=ui.q('.av-fields')?.scrollTop||0;
    ui.view.paint(p.color);
    const previous=ui.q('.av-fields');
    const editing=previous?.querySelector('[data-name]');
    const keepName=editing&&document.activeElement===editing&&previous.dataset.birdId===p.id;
    const content=`<div class="av-fields" data-bird-id="${esc(p.id)}">${birds.length>1?`<select data-bird aria-label="Choose parrot">${birds.map((b,i)=>`<option value="${esc(b.id)}" ${b.id===selected?'selected':''}>${i+1}. ${esc(b.name||colorName(b.color)+' macaw')} · LV ${b.lv|0}${equipped===b.id?' ★':''}</option>`).join('')}</select>`:'<span class="av-kicker">Ship’s quarters</span>'}
      <div class="av-actions"><input data-name maxlength="16" aria-label="Parrot name" placeholder="Name your macaw" value="${esc(p.name)}"><button data-op="name">Rename</button></div>
      <div class="av-line"><b>Level ${lv} / 10</b><span>${money(u.xp)} XP</span></div>
      <div class="av-level" role="progressbar" aria-label="Level progress" aria-valuenow="${Math.round(fill)}" aria-valuemin="0" aria-valuemax="100"><i style="width:${fill}%"></i></div>
      <p class="av-small">${u.max?'Maximum level reached.':money(u.remaining)+' XP to level '+(u.lv+1)+'.'}</p>
      ${swatches(p.color,Array.isArray(p.colors)?p.colors:[])}
      <p class="av-small">Choose an unlocked color to recolor and equip this bird. Other colors unlock as it levels up.</p>
      ${perks(lv)}</div>
      <div class="av-actions av-purchase"><button data-op="equip" ${on?'disabled':''}>${on?'Equipped':'Equip'}</button><button class="av-primary" data-op="treat" ${u.max?'disabled':''}>${u.max?'Max level':'Treat +100 XP · '+money(u.cost)+' Booty'}</button></div>`;
    if(keepName){
      // A walk-XP refresh can finish after a rename has started. Leave the
      // live input attached, preserving selection, IME and the touch keyboard.
      const template=document.createElement('template');template.innerHTML=content;
      const [fields,actions]=template.content.children;
      const rename=editing.parentElement;
      const nextRename=fields.querySelector('[data-name]').parentElement;
      while(rename.previousSibling)rename.previousSibling.remove();
      while(rename.nextSibling)rename.nextSibling.remove();
      while(nextRename.previousSibling)rename.before(nextRename.parentNode.firstChild);
      while(nextRename.nextSibling)rename.after(fields.lastChild);
      previous.nextElementSibling.replaceWith(actions);
    }else ui.body.innerHTML=content;
    ui.q('.av-fields').scrollTop=scroll;
    localize();
    if(busy)setDisabled();
  }
  function setDisabled(){ui?.body.querySelectorAll('button,input,select').forEach(el=>el.disabled=true);}
  async function load(){
    const n=++seq, r=await call('parrot_list');
    if(n!==seq)return;
    if(!r.ok||!Array.isArray(r.parrots)){
      if(ui){ui.body.innerHTML='<h3 data-cage-copy="Birds unavailable"></h3><button data-retry data-cage-copy="Retry"></button>';status('Could not load the cage. Try again.');}
      return;
    }
    birds=r.parrots;equipped=r.equipped||null;
    selected=current()?.id||birds.find(p=>p.id===equipped)?.id||birds[0]?.id||null;
    notify(birds.find(p=>p.id===equipped));draw();
  }
  async function act(e){
    const b=e.target.closest('button');if(!ui||!b||b.disabled||busy)return;
    if(b.hasAttribute('data-retry')){b.disabled=true;return load();}
    const p=current(), color=b.dataset.paint, op=color?'color':b.dataset.op;
    if(!p||!op||(color&&(!p.colors?.includes(color)||color===p.color)))return;
    const name=ui.q('[data-name]')?.value;
    busy=true;setDisabled();status('Saving…');
    try{
      if(op==='treat')await ctx.flush?.();
      const r=await call('parrot_'+op,{id:p.id,name,color});
      if(r.ok){
        if(r.gold!=null)ctx.gold?.(r);
        if(op==='equip'||op==='color')await ctx.equip?.(r.color);
      }
      busy=false;
      if(!ui)return;
      await load();
      if(ui){
        const why=r.why||r.error;
        if(r.ok)status('Saved.');
        else if(why==='offline')status('Could not connect. Try again.');
        else if(why)status(String(why),true); // Unrecognized provider text stays literal.
        else status('Could not save. Try again.');
      }
    }catch{busy=false;if(ui){draw();status('Could not save. Check your connection.');}}
  }
  function open(){
    if(ui)return;
    ensure();opener=document.activeElement;root.hidden=false;
    ui=frame(root,'Parrot Cage',close);stopLanguage=onLanguageChange(localize);status('Loading your birds…');selected=null;load().then(()=>{if(ui?.q('.av-fields'))status('');});
  }
  function hookPulse(){
    const pulse=getPulse();if(!pulse||hookPulse.on)return pulse;
    hookPulse.on=true;
    pulse.setWalks('parrot',()=>!ctx.out?.()||!String(ctx.equipped?.()).startsWith('parrot_')?[]:[{action:'parrot_walk'}]);
    pulse.onWalk('parrot_walk',r=>{if(r?.ok&&ui&&!busy&&!ui.q('[data-name]')?.matches(':focus'))load();});
    return pulse;
  }
  async function tick(dt){
    if(hookPulse()||tabHidden())return;
    walkT+=dt;if(walkT<WALK_XP_S)return;walkT=0;
    if(!ctx.out?.()||!String(ctx.equipped?.()).startsWith('parrot_')||document.hidden)return;
    const r=await call('parrot_walk');if(r.ok&&ui&&!busy&&!ui.q('[data-name]')?.matches(':focus'))await load();
  }
  return {open,close,load,tick,get isOpen(){return !!ui;}};
}
