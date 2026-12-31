// HELD: physical rack prompt list and category-specific native dialog.
// No fake catalog purchase; requires confirmed stock state and exact receipt
// controller. Otto's existing interaction is never moved or intercepted.
export function shipRackPrompts({stands,shipStore,toHarbor,enabled,floorY}){
 if(enabled!==true||!Number.isFinite(floorY))return [];
 return stands.map(s=>{const [x,z]=toHarbor(shipStore.lx+s.x,shipStore.lz+s.z);return {id:'ship_parts_'+s.category,kind:'ship_parts_rack',category:s.category,x,z,r:.85,label:s.label+' · BUY SUPPLIES',mapHidden:true,scopeFloor:floorY,yReach:.65};});
}
export function createShipRackDialog({controller,document=globalThis.document,formatGold=n=>n.toLocaleString('en-US')+' Booty'}){
 let root=null,category=null,busy=false,disposed=false,message='';
 const el=(tag,txt)=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;return n;};
 function close(){category=null;if(root)root.hidden=true;}
 function ensure(){if(root)return;root=el('section');root.id='pfp-ship-supply-rack';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Ship supply rack');Object.assign(root.style,{position:'fixed',inset:'0',zIndex:'210',display:'grid',placeItems:'center',background:'#071521b5'});root.style.display='none';
 document.body.append(root);
 for(const ev of ['pointerdown','mousedown','touchstart','wheel'])root.addEventListener(ev,e=>e.stopPropagation(),{passive:true});
 root.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'&&!busy){e.preventDefault();hide();}});
 }
 function hide(){close();if(root)root.style.display='none';}
 function redraw(){
  if(!root||!category)return;const v=controller.view(category);if(!v.open){hide();return;}
  const box=el('div');Object.assign(box.style,{width:'min(570px,94vw)',maxHeight:'min(82vh,640px)',overflow:'auto',padding:'18px',border:'2px solid #e3bd70',borderRadius:'14px',color:'#f7e6c6',background:'#122532',font:'16px system-ui'});
  const head=el('header');Object.assign(head.style,{display:'flex',justifyContent:'space-between',alignItems:'center',gap:'12px'});const title=el('h2',category.toUpperCase()+' SUPPLIES');title.style.margin='0';const x=el('button','Close');x.type='button';x.dataset.close='';x.disabled=busy;x.onclick=()=>{if(!busy)hide();};head.append(title,x);box.append(head);
  const status=el('p',message||(v.recoverable?'Recover your original purchase before buying again.':!v.enabled?'Supplies are not available for this account yet.':'Choose a quantity to purchase.'));status.setAttribute('role','status');status.setAttribute('aria-live','polite');box.append(status);
  for(const p of v.products){const row=el('section');Object.assign(row.style,{display:'grid',gridTemplateColumns:'minmax(100px,1fr) auto',gap:'8px',padding:'12px 0',borderTop:'1px solid #bfa36d66'});
   const info=el('div');info.append(el('strong',p.label),el('div',formatGold(p.price)+' each · Owned: '+(p.owned??'—')));row.append(info);
   const controls=el('div');const qty=el('input');qty.type='number';qty.min='1';qty.max='9999';qty.step='1';qty.value='1';qty.setAttribute('aria-label',p.label+' quantity');qty.style.width='64px';const buy=el('button','Buy '+formatGold(p.price));buy.type='button';const valid=()=>Number.isSafeInteger(Number(qty.value))&&Number(qty.value)>=1&&Number(qty.value)<=9999;
   function sync(){buy.disabled=busy||!v.enabled||!valid();buy.textContent=valid()?'Buy '+formatGold(p.price*Number(qty.value)):'Enter quantity';}qty.oninput=sync;sync();
   buy.onclick=async()=>{if(buy.disabled)return;busy=true;message='Waiting for confirmed receipt…';redraw();await settle(Promise.resolve().then(()=>controller.buy(category,p.sku,Number(qty.value))));};
   if(Number.isSafeInteger(p.nextQty)&&p.nextQty>=1&&p.nextQty<=9999){
    const nextQty=el('button','Next upgrade: '+p.nextQty);nextQty.type='button';nextQty.disabled=busy||!v.enabled;
    nextQty.setAttribute('aria-label','Set '+p.label+' quantity for next upgrade');
    nextQty.onclick=()=>{if(!nextQty.disabled){qty.value=String(p.nextQty);sync();}};
    nextQty.style.display='block';nextQty.style.marginTop='6px';
    controls.append(qty,buy,nextQty);
   }else controls.append(qty,buy);
   row.append(controls);box.append(row);
  }
  const recovery=el('button','Recover pending purchase');recovery.type='button';recovery.disabled=busy;recovery.onclick=async()=>{busy=true;message='Checking original receipt…';redraw();await settle(Promise.resolve().then(()=>controller.recover()));};box.append(recovery);root.replaceChildren(box);
 }
 async function settle(work){
  try{const r=await work;
   if(r.status==='finished')message='Supplies received.';
   else if(r.status==='receipt_unknown'||r.status==='recover_pending'||r.status==='recovery_required')message='Purchase not yet confirmed. Recover the original receipt before another purchase.';
   else if(r.status==='move_to_rack')message='Stand beside this supply rack.';
   else if(r.status==='save_not_acknowledged')message='Save your progress before buying.';
   else message='Purchase unavailable. No new stock confirmed.';
  }catch{message='Purchase status uncertain. Recover the original receipt before trying again.';}
  finally{busy=false;if(!disposed)redraw();}
 }
 return {open(rack){if(disposed||busy||!(controller.view(rack).enabled||controller.view(rack).recoverable))return false;ensure();category=rack;message='';root.hidden=false;root.style.display='grid';redraw();return true;},close:hide,refresh(){if(category&&!controller.view(category).open)hide();},dispose(){disposed=true;close();root?.remove();root=null;}};
}
