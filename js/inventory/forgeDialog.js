import {FORGE_INPUTS} from './forgeRecipes.js';
const messages={refreshed:'Materials refreshed.',finished:'Crafted and received.',receipt_unknown:'Receipt not confirmed. Recover this same job before retrying.',recover_pending:'Recover the original job first.',move_to_forge:'Stand at the blacksmith first.',not_enough_material:'Not enough materials. Mine more or choose another recipe.',inventory_full:'Inventory full. Make room before crafting.',already_owned:'You already own this item. Materials were kept.',request_conflict:'Job conflicts with the original receipt.',identity:'Identity unavailable. Reopen the forge.',identity_changed:'Pirate changed. Reopen the forge.',bad_recipe:'Recipe unavailable. Update the game.',storage_unavailable:'Cannot preserve the receipt on this device. Nothing sent.',no_pending:'No pending job.'};
export function createForgeDialog({controller,document=globalThis.document}){
 let root=null,busy=false,open=false,message='',activeInput=null;
 const el=(tag,txt,style={})=>{const n=document.createElement(tag);if(txt!=null)n.textContent=txt;Object.assign(n.style,style);return n;};
 const button=(txt,fn,disabled=false)=>{const n=el('button',txt,{minHeight:'44px',padding:'8px 14px',border:'1px solid #c5a267',borderRadius:'8px',background:disabled?'#394350':'#bd904c',color:disabled?'#d0d9e0':'#101c24',font:'600 14px system-ui,sans-serif',touchAction:'manipulation'});n.type='button';n.disabled=disabled;n.onclick=fn;return n;};
 function ensure(){
  if(root)return;
  root=el('section',null,{position:'fixed',inset:'0',padding:'max(6px,env(safe-area-inset-top)) 8px max(6px,env(safe-area-inset-bottom))',zIndex:'211',display:'none',placeItems:'center',boxSizing:'border-box',background:'#071521bb',font:'500 15px/1.35 system-ui,sans-serif',color:'#f3e4cb'});
  root.id='pfp-blacksmith';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Cape Ember Blacksmith');
  document.body.append(root);
  for(const ev of ['pointerdown','mousedown','touchstart','wheel'])root.addEventListener(ev,e=>e.stopPropagation(),{passive:true});
  root.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();if(!busy)close();}});
 }
 function close(force=false){if(busy&&!force)return;open=false;if(root){root.hidden=true;root.style.display='none';}}
 async function run(job){
  if(busy)return;
  busy=true;message='Waiting for the blacksmith’s receipt…';redraw();
  try{const r=await job();message=messages[r?.status]||'Crafting unavailable.';if(r?.status==='finished'&&r.receipt.kind==='gear')message=r.receipt.output.startsWith('gear:flag:')||r.receipt.output.startsWith('gear:figure:')?'Unlocked! Equip the decoration at your ship wardrobe.':r.receipt.output.startsWith('gear:trim:treasure_')?'Unlocked! Open Treasure Jewelry at Accessories or your wardrobe.':'Unlocked! Equip your reward at Accessories or your wardrobe.';}
  catch{message=messages.receipt_unknown;}
  finally{busy=false;if(open)redraw();}
 }
 function redraw(){
  if(!root||!open)return;
  const v=controller.view(),s=v.state,pending=v.pending;
  const prev=root.querySelector('[data-forge-list]')?.scrollTop||0;
  const panel=el('div',null,{width:'min(600px,100%)',maxHeight:'min(90dvh,750px)',display:'flex',flexDirection:'column',gap:'10px',boxSizing:'border-box',padding:'14px',background:'linear-gradient(145deg,#203540,#10232d)',border:'2px solid #cba568',borderRadius:'14px',overflow:'hidden'});
  const head=el('header',null,{display:'flex',alignItems:'center',justifyContent:'space-between',gap:'10px'});
  head.append(el('h2','CAPE EMBER BLACKSMITH',{fontSize:'18px',margin:'0',lineHeight:'1.2'}));const x=button('Close',()=>close(),busy);x.dataset.close='';head.append(x);panel.append(head);
  const status=el('p',message||(pending?'Recover the original job.':s?'Craft with mined and salvaged goods. No Booty required.':'Inventory unavailable. Retry at the forge.'),{margin:'0',color:'#d9e4eb'});status.setAttribute('role','status');status.setAttribute('aria-live','polite');panel.append(status);
  const inputs=Object.keys(FORGE_INPUTS);
  if(!activeInput||!inputs.includes(activeInput))activeInput=inputs[0];
  const choose=el('label','Choose a material',{display:'flex',flexDirection:'column',gap:'5px',fontSize:'14px'});
  const select=el('select',null,{minHeight:'44px',width:'100%',border:'1px solid #a18a65',borderRadius:'8px',padding:'7px',font:'600 15px system-ui,sans-serif',color:'#182730',background:'#f5e9d4'});
  select.disabled=busy;select.setAttribute('aria-label','Choose material');
  for(const k of inputs){const option=el('option',FORGE_INPUTS[k]+(s?' · '+s.stock[k]:'')+(s?.stock[k]===0?' (none)':''));option.value=k;select.append(option);}
  select.value=activeInput;select.onchange=()=>{activeInput=select.value;message='';redraw();};choose.append(select);panel.append(choose);
  const list=el('div',null,{overflowY:'auto',minHeight:'70px',flex:'1',overscrollBehavior:'contain',display:'flex',flexDirection:'column',gap:'8px'});list.dataset.forgeList='';panel.append(list);
  for(const r of v.recipes.filter(r=>r.input===activeInput)){
   const row=el('section',null,{border:'1px solid #647b85',borderRadius:'9px',padding:'10px',display:'flex',flexDirection:'column',gap:'6px'});
   row.append(el('strong',r.label+(r.kind==='stock'?' ×'+r.qty:''),{fontSize:'16px'}),el('small',r.detail,{color:'#c1ccd4'}),el('span','Needs '+r.cost+' '+FORGE_INPUTS[r.input]+' per craft',{color:'#ffe0a5'}));
   const owned=r.kind==='gear'&&(s?.gear[r.output]||s?.owner);
   if(r.kind==='stock')row.append(el('small','In inventory: '+(s?s.held[r.output]:'–'),{color:'#b9c7d1'}));
   if(owned)row.append(el('span','✓ Already owned',{color:'#b3e7c1'}));
   const qty=r.kind==='stock'?el('input',null,{width:'64px',minHeight:'44px',borderRadius:'6px',textAlign:'center',font:'600 15px system-ui,sans-serif',boxSizing:'border-box'}):null;
   const controls=el('div',null,{display:'flex',gap:'8px',alignItems:'center',flexWrap:'wrap'});
   const craft=button('Craft',()=>{const n=qty?Number(qty.value):1;if(!craft.disabled)run(()=>controller.craft(r.id,n));},true);
   const blocked=()=>busy||!!pending||!s||owned||!v.reach;
   function sync(){
    const n=qty?Number(qty.value):1,valid=Number.isInteger(n)&&n>=1&&n<=(r.kind==='gear'?1:99);
    craft.disabled=blocked()||!valid||s.stock[r.input]<n*r.cost;craft.style.background=craft.disabled?'#394350':'#bd904c';craft.style.color=craft.disabled?'#d0d9e0':'#101c24';
    craft.textContent=valid?(r.kind==='gear'?'Unlock':'Craft ×'+(r.qty*n))+' · '+n*r.cost+' needed':'Enter quantity 1–99';
   }
   if(qty){qty.type='number';qty.inputMode='numeric';qty.min='1';qty.max='99';qty.step='1';qty.value='1';qty.disabled=blocked();qty.setAttribute('aria-label',r.label+' quantity');qty.oninput=sync;controls.append(qty);}
   controls.append(craft);row.append(controls);sync();list.append(row);
  }
  panel.append(button('Refresh materials',()=>run(async()=>{await controller.refresh();message=controller.view().state?'Materials refreshed.':'Inventory unavailable.';return {status:controller.view().state?'refreshed':'identity'};}),busy));
  if(pending)panel.append(button('Recover pending job',()=>run(()=>controller.recover()),busy||!v.reach));
  root.replaceChildren(panel);list.scrollTop=prev;
 }
 return {open(){ensure();if(busy||!controller.view().reach)return false;open=true;root.hidden=false;root.style.display='grid';message='';redraw();return true;},close,get isOpen(){return open;},closeIfAway(){if(open&&!controller.view().reach)close(true);}};
}
