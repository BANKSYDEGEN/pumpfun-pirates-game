import { FITTING_ART, fittingSlots, fittingKey, fittingLabel, fittingArtId, supportsFittingArt } from '../musketFittingArt.js';
import { GUN_ITEMS, MUSKET_MAX_LV, muskTierOf, muskTierStart, muskLevelCost } from './catalog.js';
import { gunsmithLevelParts, GUNSMITH_ATTACHMENT_PARTS } from '../gunsmithContract.js';
import { scopeLensZoom } from '../onfoot/tpsMath.js';
import { GUN_ACC } from '../musketUpgrades.js';
import { formatGoldAmount as fmt } from '../goldFormat.js';

const costText=c=>fmt(c.gold)+' Booty'+(c.parts?' + '+c.parts+' musket part'+(c.parts===1?'':'s'):'');
const partsText=n=>n+' musket part'+(n===1?'':'s');
export function fittingPanel({gun,info,parts,gold,owner,accessories,loose,ready,fitControls=false,gunsmith={mode:'off'}}) {
  const mode=gunsmith.mode, active=mode==='active', available=active||mode==='off';
  if(active){parts=gunsmith.parts; owner=gunsmith.owner;}
  const step=active?(lv=>{const n=gunsmithLevelParts(lv);return n==null?null:{gold:0,parts:n};}):muskLevelCost;
  const display=active?(c=>partsText(c.parts)):costText;
  const lv=info.level, next=available?step(lv):null;
  const target=muskTierStart(info.rarity)+5;
  let milestone='';
  if(available&&target<=MUSKET_MAX_LV){
    const total={gold:0,parts:0};
    for(let l=lv;l<target;l++){const c=step(l);total.gold+=c.gold;total.parts+=c.parts;}
    milestone='<span>Lv '+target+' · '+muskTierOf(target).toUpperCase()+(target===lv+1?'':' · '+(owner?'Free':display(total))+' total from here')+'</span>';
  }
  const missing=next&&!owner?[
    ...(!active&&Number.isFinite(gold)&&next.gold>gold?[fmt(next.gold-gold)+' Booty']:[]),
    ...(next.parts>parts?[next.parts-parts+' musket part'+(next.parts-parts===1?'':'s')]:[])
  ]:[];
  const styles=ready&&supportsFittingArt(gun);
  let remaining=0;if(active)for(let l=lv;l<MUSKET_MAX_LV;l++)remaining+=gunsmithLevelParts(l);
  const effectHeading=gun?.place==='equip'?'Fitted effect':'Effect when equipped';
  const rows=accessories&&gun?.gid?fittingSlots.map(slot=>{
    const label=fittingLabel[slot], key=fittingKey(slot), fitted=gun.acc?.[slot]===key;
    const image='<img loading="lazy" src="./assets/items/val_acc_'+slot+'.webp" width="48" height="48" alt="">';
    const fallback=fitted?'Original finish':loose(key)>0?'Available in your bag':!available?'Gunsmith unavailable':active?(owner?'Free at the Musket Shop':partsText(GUNSMITH_ATTACHMENT_PARTS[key])+' at the Musket Shop'):fmt(GUN_ITEMS['acc_'+slot].price)+' Booty at the Musket Shop';
    const entries=FITTING_ART[slot];
    const finishId=fittingArtId(gun,slot);
    const select='<select aria-label="'+label+' appearance" data-fit-art="'+slot+'">'+entries.map(([id,name,at])=>
      '<option value="'+id+'"'+(at>lv?' disabled':'')+(id===finishId?' selected':'')+'>'+name+(slot==='scope'?' · '+scopeLensZoom(id)+'×':'')+(at>lv?' · Lv '+at:'')+'</option>').join('')+'</select>';
    const direct=fitControls&&ready&&gun.place==='equip';
    const action=direct?(fitted?'<button type="button" data-fit-drop="'+slot+'" aria-label="Detach '+label+'">Detach</button>':loose(key)>0?'<button type="button" data-fit-add="'+slot+'" aria-label="Fit '+label+'">Fit now</button>':''):'';
    const effect=ready&&fitted?(slot==='scope'?'scope zoom '+scopeLensZoom(finishId)+'x · spread -5%':GUN_ACC.find(a=>a.slot===slot)?.fx):null;
    return '<div class="fit-line'+(ready&&fitted?' fit-line-fitted':'')+'">'+image+'<b>'+label+(ready&&fitted?'<small class="fit-fitted">Fitted</small>':'')+'</b>'+(action?'<div class="fit-controls">'+(fitted&&styles?select:!fitted?'':'<span>'+fallback+'</span>')+action+'</div>':(fitted&&styles?select:'<span>'+fallback+'</span>'))+'</div>'+
      (effect?'<small>'+label+' · '+effectHeading+': '+effect+'</small>':'');
  }).join(''):'';
  return '<section class="fit-panel" aria-label="Musket progression">'+
    '<div class="fit-head"><strong>Level '+lv+' / '+MUSKET_MAX_LV+'</strong><span>'+(active?partsText(parts)+' available':mode==='off'?parts+' musket parts in bag':'Parts balance unavailable')+'</span></div>'+
    '<progress value="'+lv+'" max="'+MUSKET_MAX_LV+'" aria-label="Musket level"></progress>'+
    '<div class="fit-rank-strip" aria-hidden="true">'+['common','rare','epic','legendary'].map(r=>'<span class="'+(r===muskTierOf(lv)?'current':'')+'"><i></i>'+r+'</span>').join('')+'</div>'+
    (!available?'<span>Gunsmith unavailable</span>':next?'<span>Next level · '+(owner?'Free':display(next))+'</span>':'<span>Maximum level reached</span>')+
    (missing.length?'<span class="fit-need">Still need '+missing.join(' and ')+'</span>':'')+milestone+
    (active&&remaining?'<span>To Lv 20 · '+(owner?'Free':partsText(remaining))+'</span>':'')+
    (rows?'<div class="fit-rows"><strong>Fittings</strong>'+rows+'<small>'+(styles?'Scope lenses change view zoom only. Other finishes are cosmetic. Choices are saved for this musket on this device.':'Your musket keeps its original fitting finishes.')+'</small></div>':'')+
    '</section>';
}
