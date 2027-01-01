import {FORGE_INPUTS} from './forgeRecipes.js';
const messages={refreshed:'Materials refreshed.',finished:'Crafted and received.',receipt_unknown:'Receipt not confirmed. Recover this same job before retrying.',recover_pending:'Recover the original job first.',move_to_forge:'Stand at the blacksmith first.',not_enough_material:'Not enough materials. Mine more or choose another recipe.',inventory_full:'Inventory full. Make room before crafting.',already_owned:'You already own this item. Materials were kept.',request_conflict:'Job conflicts with the original receipt.',identity:'Identity unavailable. Reopen the forge.',identity_changed:'Pirate changed. Reopen the forge.',bad_recipe:'Recipe unavailable. Update the game.',storage_unavailable:'Cannot preserve the receipt on this device. Nothing sent.',no_pending:'No pending job.'};

// Keep the forge visible on a wide screen, with the order fixed below the
// scrollable pattern list. A phone in landscape uses two shorter columns.
const css=`
#pfp-blacksmith{position:fixed;inset:0;z-index:211;display:none;align-items:center;justify-items:end;padding:max(env(safe-area-inset-top),10px) max(env(safe-area-inset-right),16px) max(env(safe-area-inset-bottom),10px) max(env(safe-area-inset-left),16px);background:linear-gradient(90deg,transparent 16%,#060c1033 51%,#03090ec9);font:500 14px/1.35 system-ui,sans-serif;color:#ffedce;letter-spacing:0;text-align:left}
#pfp-blacksmith,#pfp-blacksmith *{box-sizing:border-box}
#pfp-blacksmith .workbench{display:grid;grid-template-rows:auto auto minmax(0,1fr) auto;max-height:100%;height:min(655px,100%);min-height:0;width:min(415px,100%);background:linear-gradient(140deg,#1b3137,#101f26 70%);border:1px solid #ecbf75;border-radius:9px;box-shadow:inset 0 0 0 4px #091215,inset 0 0 0 5px #b3874e6e,0 12px 45px #030708aa;overflow:hidden;padding:18px;gap:12px}
#pfp-blacksmith header,#pfp-blacksmith .row,#pfp-blacksmith .order{display:flex;align-items:center;gap:10px}
#pfp-blacksmith header{border-bottom:1px solid #ebbb7155;padding-bottom:12px}
#pfp-blacksmith h2{font:700 21px Georgia,serif;letter-spacing:2.2px;color:#ffe1a1;margin:0 auto 0 0}
#pfp-blacksmith button,#pfp-blacksmith input,#pfp-blacksmith select{display:block;appearance:none;min-height:44px;font:inherit;color:#ffedce;background:#0b1920;border:1px solid #a98756;border-radius:5px;cursor:pointer;touch-action:manipulation;box-shadow:none;letter-spacing:0;text-transform:none;padding:7px 11px;margin:0;max-width:100%}
#pfp-blacksmith button:focus-visible,#pfp-blacksmith select:focus-visible,#pfp-blacksmith input:focus-visible{outline:2px solid #ffd277;outline-offset:-3px}
#pfp-blacksmith button:disabled,#pfp-blacksmith input:disabled{opacity:.5;cursor:default}
#pfp-blacksmith .icon{width:44px;height:44px;padding:0;font-size:24px;display:grid;place-items:center}
#pfp-blacksmith label,#pfp-blacksmith .groupname{display:block;position:relative;min-width:0;flex:1}
#pfp-blacksmith select{width:100%;padding-right:31px;font-weight:bold;text-overflow:ellipsis}
#pfp-blacksmith label:after{content:"";position:absolute;right:14px;top:16px;border:solid #e4c083;border-width:0 2px 2px 0;width:7px;height:7px;transform:rotate(45deg);pointer-events:none}
#pfp-blacksmith .patterns{display:flex;flex-direction:column;overflow:auto;overscroll-behavior:contain;min-height:0;border-block:1px solid #ba905555;scrollbar-color:#967444 #0f2025;scrollbar-width:thin;gap:0}
#pfp-blacksmith .pattern{flex:none;display:flex;align-items:center;gap:12px;width:100%;font-weight:650;text-align:left;min-height:54px;background:none;border-width:0 0 1px;border-color:#f7ce831a;border-radius:0;padding:8px}
#pfp-blacksmith .pattern:hover{background:#bbc0ac12}
#pfp-blacksmith .pattern[aria-pressed=true]{background:linear-gradient(95deg,#8a492dc9,#af6b3521);box-shadow:inset 3px 0 #ffc464;color:#ffe3ab}
#pfp-blacksmith small{display:block;font-weight:450;font-size:12px;color:#c4d1cb}
#pfp-blacksmith .pattern span{flex:1}
#pfp-blacksmith .pattern b{font:600 13px system-ui,sans-serif;color:#ecc389}
#pfp-blacksmith .pattern svg{width:32px;height:32px;flex:none}
#pfp-blacksmith footer{display:grid;gap:7px;align-content:end}
#pfp-blacksmith .total{display:flex;justify-content:space-between;align-items:baseline;gap:6px;color:#f2dba8}
#pfp-blacksmith .total strong{font:700 18px Georgia,serif}
#pfp-blacksmith .stepper{display:flex;align-items:center}
#pfp-blacksmith .batches small{margin-bottom:3px}
#pfp-blacksmith .order{align-items:end}
#pfp-blacksmith .total span{text-align:right;font-size:13px}
#pfp-blacksmith input{width:43px;text-align:center;padding:5px;border:0;border-radius:0;appearance:textfield;font-size:16px}
#pfp-blacksmith input::-webkit-inner-spin-button{appearance:none}
#pfp-blacksmith .stepper button{width:42px;font-size:20px;padding:0}
#pfp-blacksmith .strike{flex:1;min-width:0;background:linear-gradient(#ffd888,#cea055);border:1px solid #f4ca7f;color:#291704;font-size:15px;font-weight:750}
#pfp-blacksmith .strike:not(:disabled):hover{filter:brightness(1.11)}
#pfp-blacksmith [role=status]{font-size:13px;color:#d4dbd5;margin:0}
@media(max-width:540px){#pfp-blacksmith{padding-inline:9px;justify-items:center}#pfp-blacksmith .workbench{padding:14px;gap:8px}#pfp-blacksmith h2{font-size:18px}}
@media(max-height:505px) and (min-width:555px){
 #pfp-blacksmith .workbench{width:min(750px,100%);height:100%;grid-template-columns:1fr 1fr;grid-template-rows:auto auto minmax(0,1fr);padding:12px;gap:8px 15px}
 #pfp-blacksmith header{grid-column:1/3;padding-bottom:5px}
 #pfp-blacksmith .patterns{grid-column:1;grid-row:3}
 #pfp-blacksmith footer{grid-column:2;grid-row:2/4;align-content:center;overflow:auto}
 #pfp-blacksmith .order{flex-wrap:wrap}
}
@media(max-height:505px) and (max-width:554px){#pfp-blacksmith .workbench{overflow:auto;display:flex;flex-direction:column}#pfp-blacksmith .patterns{min-height:138px}}
`;
// Engraved silhouettes for the main families of forged goods.
const icons={
 anvil:'M2 7h6V5h22l-2 6-4 2h-4q-4 6 3 8l3 1v4H8v-4l4-1q5-3 1-8H9Q4 12 2 7Z',
 plate:'M2 13 16 5l14 7-14 8Zm1 4 13 6 13-7v3l-13 7-13-6Z',
 pin:'M4 12 12 4l4 4-2 3 13 13-3 3-13-13-3 2Zm17-7h6v5h-6Zm1 7h4v6l-4-4Z',
 cannon:'M2 9l24-3v11l-24-3Zm24-5h4v15h-4ZM3 18h19l6 8H3Z',
 jewel:'M2 11 9 5h14l7 6-14 17Zm4 1 7 10-3-10Zm7 0 3 11 3-11Z',
 hook:'M14 3h6v6h-6Zm1 8h4v9a8 8 0 1 1-16 0v-6l7 6H7a4 4 0 1 0 8 0Z'
};
export function createForgeDialog({controller,document=globalThis.document}){
 let root=null,busy=false,open=false,message='',activeInput=null,selected=null,amount=1,focus=null,reviewId=null;
 const el=(tag,txt,cls)=>{const node=document.createElement(tag);if(txt!=null)node.textContent=txt;if(cls)node.className=cls;return node;};
 const mark=(kind,size=32)=>{
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.setAttribute('width',size);svg.setAttribute('height',size);svg.setAttribute('viewBox','0 0 32 32');svg.setAttribute('aria-hidden','true');
  const path=document.createElementNS(svg.namespaceURI,'path');
  path.setAttribute('fill','#e7bb75');path.setAttribute('d',icons[kind]);svg.append(path);return svg;
 };
 const button=(label,fn,cls,disabled=false)=>{
  const b=el('button',label,cls);b.type='button';b.disabled=disabled;b.onclick=fn;return b;
 };
 function ensure(){
  if(root)return;
  root=el('section');root.id='pfp-blacksmith';root.hidden=true;
  root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Blacksmith');
  document.body.append(root);
  for(const ev of ['pointerdown','mousedown','touchstart','wheel'])root.addEventListener(ev,e=>e.stopPropagation(),{passive:true});
  root.addEventListener('keydown',e=>{
   e.stopPropagation();
   if(e.key==='Escape'){e.preventDefault();close();}
   if(e.key==='Tab'){
    const tabs=root.querySelectorAll('button:enabled,select:enabled,input:enabled');
    if(!tabs.length)return;
    const first=tabs[0],last=tabs[tabs.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus();}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus();}
   }
  });
 }
 function close(force=false){
  if(busy&&!force)return;
  open=false;reviewId=null;if(root){root.hidden=true;root.style.display='none';}
  focus?.focus?.({preventScroll:true});focus=null;
 }
 async function run(job){
  if(busy)return;
  busy=true;reviewId=null;message='Waiting for the blacksmith’s receipt…';redraw();
  try{const r=await job();if(r?.status==='finished')amount=1;message=messages[r?.status]||'Crafting unavailable.';if(r?.status==='finished'&&r.receipt.kind==='gear')message=r.receipt.output.startsWith('gear:flag:')||r.receipt.output.startsWith('gear:figure:')?'Unlocked! Equip the decoration at your ship wardrobe.':r.receipt.output.startsWith('gear:trim:treasure_')?'Unlocked! Open Treasure Jewelry at Accessories or your wardrobe.':'Unlocked! Equip your reward at Accessories or your wardrobe.';}
  catch{message=messages.receipt_unknown;}
  finally{busy=false;if(open)redraw();}
 }

 function redraw(reset=false,target=''){
  if(!root||!open)return;
  const v=controller.view(),s=v.state,pending=v.pending;
  const scroll=reset?0:(root.querySelector('[data-forge-list]')?.scrollTop||0);
  const panel=el('div',null,'workbench'),head=el('header');
  const exit=button('×',()=>close(),'icon',busy);
  exit.dataset.close='';exit.setAttribute('aria-label','Close');
  head.append(mark('anvil',38),el('h2','BLACKSMITH'),exit);panel.append(head);
  const row=el('div',null,'row'),label=el('label'),select=el('select');
  select.setAttribute('aria-label','Choose material');select.disabled=busy||!s;
  const keys=Object.keys(FORGE_INPUTS).filter(k=>!s||v.recipes.some(r=>r.input===k));
  if(!keys.includes(activeInput))activeInput=keys.find(k=>s?.stock[k]>0)||keys[0];
  for(const k of keys){
   const option=el('option',FORGE_INPUTS[k]+(s?'  ·  '+s.stock[k]+' held':''));
   option.value=k;select.append(option);
  }
  select.value=activeInput;
  select.onchange=()=>{activeInput=select.value;selected=null;reviewId=null;amount=1;message='';redraw(true,'select');};
  const refresh=button('↻',()=>run(async()=>{await controller.refresh();return {status:controller.view().state?'refreshed':'offline'};}),'icon',busy);
  refresh.setAttribute('aria-label','Refresh materials');refresh.title='Refresh materials';
  label.append(select);row.append(label,refresh);panel.append(row);
  const list=el('div',null,'patterns');list.dataset.forgeList='';panel.append(list);
  const recipes=v.recipes.filter(r=>r.input===activeInput);
  if(activeInput==='val:golden_idol')recipes.sort((a,b)=>Number(b.id==='idol_pendant')-Number(a.id==='idol_pendant'));
  const owned=r=>r.kind==='gear'&&(s?.gear[r.output]||s?.owner);
  const recipe=recipes.find(r=>r.id===selected)||recipes.find(r=>!owned(r)&&s?.stock[r.input]>=r.cost)||recipes[0];
  selected=recipe?.id;
  for(const r of recipes){
   const b=button('',()=>{selected=r.id;reviewId=null;amount=1;message='';redraw(false,'[aria-pressed=true]');},'pattern',busy);
   b.setAttribute('aria-pressed',String(r===recipe));
   const name=el('span',r.label+(r.qty>1?' × '+r.qty:''));
   name.append(el('small',r.kind==='stock'?(s?.held[r.output]??'–')+' in inventory':owned(r)?'Already owned':'Equipment'));
   const unit=r.input==='isl:iron_ore'?'ore':r.input==='isl:cave_gold_nugget'?(r.cost===1?'nugget':'nuggets'):'needed';
   b.append(mark(r.kind==='gear'?(/hook/.test(r.id)?'hook':'jewel'):/pins|rivets/.test(r.id)?'pin':/mount/.test(r.id)?'cannon':'plate'),name,el('b',r.cost+' '+unit));
   b.title=r.cost+' '+FORGE_INPUTS[r.input];list.append(b);
  }
  const footer=el('footer'),status=el('p',message);
  status.setAttribute('role','status');status.setAttribute('aria-live','polite');
  if(pending){
   status.textContent=message||'A previous order needs its receipt.';
   footer.append(button('Recover pending job',()=>run(()=>controller.recover()),'strike',busy||!v.reach));
  }else if(recipe&&s){
   const r=recipe,gear=r.kind==='gear',idol=r.input==='val:golden_idol'&&['idol_pendant','idol_imperial'].includes(r.id),blocked=busy||owned(r)||!v.reach;
   const totals=el('div',null,'total'),product=el('strong'),cost=el('span');
   totals.append(product,cost);
   const controls=el('div',null,'order');
   const craft=button('',()=>{if(craft.disabled)return;if(idol){reviewId=r.id;redraw(false,'[data-idol-cancel]');return;}run(()=>controller.craft(r.id,gear?1:amount));},'strike');
   const qty=el('input'),less=button('−',()=>adjust(-1)),more=button('+',()=>adjust(1));
   function adjust(d){amount=Math.min(99,Math.max(1,(Number.isInteger(amount)?amount:1)+d));qty.value=String(amount);sync();}
   function sync(){
    const n=gear?1:amount,valid=Number.isInteger(n)&&n>=1&&n<=99,need=n*r.cost,have=s.stock[r.input];
    less.disabled=blocked||n<=1;more.disabled=blocked||n>=99||have<need+r.cost;
    product.textContent=r.label;
    cost.textContent=valid?need+' × '+FORGE_INPUTS[r.input]:'';
    craft.disabled=blocked||!valid||have<need;
    const units=r.qty*n;
    const name=units===1&&r.id==='iron_plate'?'iron plate':units===1&&r.id==='iron_mount'?'cannon mount':r.label.toLowerCase();
    craft.textContent=owned(r)?'Owned':!valid?'Enter 1–99':have<need?'Need '+(need-have)+' more':gear?(idol?'Review unlock':'Unlock'):units===1?'Craft '+name:'Craft '+units+' '+name;
   }
   if(!gear){
    qty.type='number';qty.min='1';qty.max='99';qty.step='1';qty.inputMode='numeric';qty.value=String(amount);qty.disabled=blocked;
    qty.setAttribute('aria-label',r.label+' quantity');less.setAttribute('aria-label','One fewer batch');more.setAttribute('aria-label','One more batch');
    qty.oninput=()=>{amount=Number(qty.value);sync();};
    const group=el('div',null,'stepper'),box=el('div',null,'batches');
    group.append(less,qty,more);box.append(el('small','Batches'),group);controls.append(box);
   }
   controls.append(craft);sync();footer.append(totals,el('small',r.detail));
   if(idol){footer.append(el('small','The Golden Idol Pendant requires an Idol. Imperial Crown can also be made with 5 Royal Crown Jewels.'));}
   if(idol&&reviewId===r.id){
    footer.append(el('small','Spend one finished Golden Idol to unlock '+r.label+'?'));
    const confirm=button('Spend 1 Golden Idol',()=>{if(!confirm.disabled)run(()=>controller.craft(r.id,1));},'strike',blocked||s.stock[r.input]<r.cost);
    const cancel=button('Cancel',()=>{reviewId=null;redraw(false,'[aria-pressed=true]');});cancel.dataset.idolCancel='';
    controls.replaceChildren(confirm,cancel);
   }
   footer.append(controls);
  }else status.textContent=message||'Inventory unavailable. Refresh materials to retry.';
  if(status.textContent)footer.append(status);
  panel.append(footer);
  root.replaceChildren(el('style',css),panel);list.scrollTop=scroll;
  const next=target&&root.querySelector(target);
  if(!busy)(next||exit).focus({preventScroll:true});
 }
 return {open(){
  ensure();if(busy||!controller.view().reach)return false;
  focus=document.activeElement;open=true;root.hidden=false;root.style.display='grid';
  message='';amount=1;selected=null;reviewId=null;redraw(true);return true;
 },close,get isOpen(){return open;},closeIfAway(){if(open&&!controller.view().reach)close(true);}};
}
