// Physical rack prompt list and category-specific native dialog.
// No fake catalog purchase; requires confirmed stock state and exact receipt
// controller. Otto's existing interaction is never moved or intercepted.
export function shipRackPrompts({stands,shipStore,toHarbor,enabled,floorY}){
 if(enabled!==true||!Number.isFinite(floorY))return [];
 return stands.map(s=>{const [x,z]=toHarbor(shipStore.lx+s.x,shipStore.lz+s.z);return {id:'ship_parts_'+s.category,kind:'ship_parts_rack',category:s.category,x,z,r:.85,label:s.label+' · BUY SUPPLIES',mapHidden:true,scopeFloor:floorY,yReach:.65};});
}
export function createShipRackDialog({controller,document=globalThis.document,formatGold=n=>n.toLocaleString('en-US')+' Booty'}){
 let root=null,category=null,busy=false,disposed=false,message='';
 const el=(tag,txt)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;return n;};
 function close(){category=null;if(root)root.hidden=true;document.documentElement?.classList.remove('supply-rack-open');}
 function ensure(){if(root)return;root=el('section');root.id='pfp-ship-supply-rack';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Ship supply rack');Object.assign(root.style,{position:'fixed',inset:'0',zIndex:'210',display:'grid',placeItems:'center',background:'#071521b5'});root.style.display='none';
 document.body.append(root);
 for(const ev of ['pointerdown','mousedown','touchstart','wheel'])root.addEventListener(ev,e=>e.stopPropagation(),{passive:true});
 root.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'&&!busy){e.preventDefault();hide();}});
 }
 function hide(){close();if(root)root.style.display='none';}
 function redraw(){
  if(!root||!category)return;const v=controller.view(category);if(!v.open){hide();return;}
  const box=el('div');box.className='supply-panel';
  const head=el('header');head.className='supply-header';const title=el('h2',category.toUpperCase()+' SUPPLIES');title.id='supply-rack-heading';root.setAttribute('aria-labelledby',title.id);const x=el('button','Close');x.className='supply-close';x.type='button';x.dataset.close='';x.disabled=busy;x.onclick=()=>{if(!busy)hide();};head.append(title,x);box.append(head);
  const status=el('p',message||(v.recoverable?'Recover your original purchase before buying again.':!v.enabled?'Supplies are not available for this account yet.':'Choose a quantity to purchase.'));if(Number.isSafeInteger(v.balance)&&v.balance>=0)status.textContent='Balance: '+formatGold(v.balance)+' · '+status.textContent;status.className='supply-status';status.setAttribute('role','status');status.setAttribute('aria-live','polite');box.append(status);
  const list=el('div');list.className='supply-list';box.append(list);
  const previousScroll=root.querySelector('.supply-list')?.scrollTop||0;
  for(const p of v.products){const row=el('section');row.className='supply-product';
   const info=el('div');info.className='supply-info';const price=el('span',formatGold(p.price)+' each');price.className='supply-price';const owned=el('span','Owned: '+(p.owned??'—'));owned.className='supply-owned';info.append(el('strong',p.label),price,owned);row.append(info);
   const controls=el('div');controls.className='supply-controls';const stepper=el('div');stepper.className='supply-stepper';const qty=el('input');qty.type='number';qty.min='1';qty.max='9999';qty.step='1';qty.value='1';qty.setAttribute('aria-label',p.label+' quantity');qty.inputMode='numeric';qty.disabled=busy||!v.enabled;const minus=el('button','−'),plus=el('button','+');for(const [b,dir] of [[minus,'Decrease'],[plus,'Increase']]){b.type='button';b.setAttribute('aria-label',dir+' '+p.label+' quantity');}stepper.append(minus,qty,plus);const buy=el('button','Buy '+formatGold(p.price));buy.type='button';buy.className='supply-buy';const valid=()=>Number.isSafeInteger(Number(qty.value))&&Number(qty.value)>=1&&Number(qty.value)<=9999;
   function sync(){const total=valid()?p.price*Number(qty.value):null;const shortage=total!==null&&Number.isSafeInteger(v.balance)&&v.balance>=0?Math.max(0,total-v.balance):0;buy.disabled=busy||!v.enabled||total===null||shortage>0;buy.textContent=total===null?'Enter quantity':shortage>0?'Need '+formatGold(shortage)+' more':'Buy · '+formatGold(total);price.textContent=formatGold(p.price)+' each'+(shortage>0?' · Total '+formatGold(total):'');minus.disabled=busy||!v.enabled||(valid()&&Number(qty.value)<=1);plus.disabled=busy||!v.enabled||(valid()&&Number(qty.value)>=9999);}qty.oninput=sync;const step=change=>{qty.value=String(Math.max(1,Math.min(9999,(valid()?Number(qty.value):1)+change)));sync();};minus.onclick=()=>step(-1);plus.onclick=()=>step(1);sync();
   buy.onclick=async()=>{if(buy.disabled)return;const n=Number(qty.value),rack=category;busy=true;message='Waiting for confirmed receipt…';redraw();await settle(Promise.resolve().then(()=>controller.buy(rack,p.sku,n)));};
   if(Number.isSafeInteger(p.nextQty)&&p.nextQty>=1&&p.nextQty<=9999){
    const nextQty=el('button','Next upgrade: '+p.nextQty);nextQty.type='button';nextQty.disabled=busy||!v.enabled;
    nextQty.setAttribute('aria-label','Set '+p.label+' quantity for next upgrade');
    nextQty.onclick=()=>{if(!nextQty.disabled){qty.value=String(p.nextQty);sync();}};
    nextQty.className='supply-next';
    controls.append(stepper,buy,nextQty);
   }else controls.append(stepper,buy);
   row.append(controls);list.append(row);
  }
  const recovery=el('button',v.recoverable?'Recover pending purchase':'No pending purchase');recovery.type='button';recovery.className='supply-recovery';recovery.disabled=busy||!v.recoverable;recovery.onclick=async()=>{busy=true;message='Checking original receipt…';redraw();await settle(Promise.resolve().then(()=>controller.recover()));};box.append(recovery);root.replaceChildren(box);list.scrollTop=previousScroll;
 }
 async function settle(work){
  try{const r=await work;
   if(r.status==='finished')message='Supplies received.';
   else if(r.status==='receipt_unknown'||r.status==='recover_pending'||r.status==='recovery_required')message='Purchase not yet confirmed. Recover the original receipt before another purchase.';
   else if(r.status==='nothing_pending')message='No pending purchase to recover.';
   else if(r.status==='move_to_rack')message='Stand beside this supply rack.';
   else if(r.status==='save_not_acknowledged')message='Progress save not confirmed. Save your progress and try again.';
   else if(r.status==='not_enough_gold')message='Not enough Booty. Choose a smaller quantity.';
   else message='Purchase unavailable. No new stock confirmed.';
  }catch{message='Purchase status uncertain. Recover the original receipt before trying again.';}
  finally{busy=false;if(!disposed)redraw();}
 }
 return {open(rack){if(disposed||busy||!(controller.view(rack).enabled||controller.view(rack).recoverable))return false;ensure();category=rack;message='';document.documentElement?.classList.add('supply-rack-open');root.hidden=false;root.style.display='grid';redraw();return true;},close:hide,refresh(){if(category&&!controller.view(category).open)hide();},dispose(){disposed=true;close();root?.remove();root=null;}};
}
