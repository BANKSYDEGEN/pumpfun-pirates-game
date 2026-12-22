import { REPLACEMENTS } from '../shipCrewRoster.js';

export function openCrewRosterPanel({slots,roster,apply}) {
  const origin=document.activeElement,dialog=document.createElement('dialog');
  dialog.id='ship-crew-roster';
  dialog.setAttribute('aria-labelledby','ship-crew-roster-title');
  dialog.style.cssText='width:min(430px,calc(100% - 32px));border:1px solid #ac8b50;border-radius:14px;padding:20px;color:#f7dfad;background:#14232c;font:600 15px system-ui';
  const h=document.createElement('h2'); h.id='ship-crew-roster-title'; h.textContent='Ship crew roster';
  const copy=document.createElement('p'); copy.textContent='Swap one pirate at a time. Uniforms stay the same. Saved on this browser.';
  const station=document.createElement('select'), replacement=document.createElement('select');
  station.autofocus=true;
  station.setAttribute('aria-label','Crew station'); replacement.setAttribute('aria-label','Replacement pirate');
  for(const s of slots)station.add(new Option(s.label,s.key));
  replacement.add(new Option('Original crewmate',''));
  for(const r of REPLACEMENTS) replacement.add(new Option(r.label,r.id));
  const save=document.createElement('button'),close=document.createElement('button'),status=document.createElement('p');
  status.setAttribute('role','status');save.textContent='Assign crewmate';close.textContent='Done';
  let current={...roster};
  const sync=()=>{replacement.value=current[station.value]||'';}; sync();
  station.onchange=()=>{sync();status.textContent='';};
  save.onclick=()=>{const result=apply(station.value,replacement.value);if(!result){dialog.close();return;}
    current=result.roster;sync();status.textContent=result.persisted?'Crew updated.':'Crew updated for this visit. Browser storage is unavailable.';};
  close.dataset.crewDone='';close.onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{dialog.remove();origin?.focus?.({preventScroll:true});},{once:true});
  for(const control of [station,replacement,save,close])control.style.cssText='background:#233847;color:#f7dfad;border:1px solid #ac8b50;border-radius:7px;padding:8px;margin:4px 7px 4px 0;font:inherit';
  // Vertical rows let D-pad Up/Down move between the two selects while
  // Left/Right changes the focused choice, regardless of viewport width.
  for(const control of [station,replacement])control.style.cssText+=';display:block;box-sizing:border-box;width:100%';
  dialog.append(h,copy,station,replacement,save,close,status);document.body.append(dialog);dialog.showModal();station.focus();return dialog;
}
