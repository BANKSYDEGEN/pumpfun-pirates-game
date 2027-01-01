import {ACCESSORY_ROWS,currentTreasureAccessories,readTreasureAccessories,selectTreasureAccessory} from './treasureAccessories.js';
let modal=null,origin=null,epoch=0,pending=false;
export function closeTreasureAccessoryDialog(){
 epoch++;pending=false;modal?.remove();modal=null;origin?.focus?.({preventScroll:true});origin=null;
}
export async function openTreasureAccessoryDialog(parent){
 if(!parent||modal)return false;
 origin=document.activeElement;const own=++epoch;
 const root=document.createElement('section');modal=root;root.id='pfp-treasure-jewelry';
 root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label','Treasure Jewelry');
 Object.assign(root.style,{position:'absolute',inset:'0',zIndex:'20',display:'grid',placeItems:'center',background:'#071521d9',padding:'12px',color:'#f1dfba'});
 parent.append(root);
 const panel=document.createElement('div');Object.assign(panel.style,{width:'min(100%,520px)',maxHeight:'min(85dvh,680px)',overflow:'auto',background:'#162d3a',border:'1px solid #c4a268',borderRadius:'12px',padding:'14px',boxSizing:'border-box',font:'500 16px system-ui,sans-serif'});root.append(panel);
 const el=(tag,t)=>{const n=document.createElement(tag);n.textContent=t;return n;};
 const button=(t,fn)=>{const b=el('button',t);b.type='button';Object.assign(b.style,{display:'block',width:'100%',minHeight:'44px',margin:'6px 0',color:'#13242e',background:'#e0bc72',border:'1px solid #f3dbab',borderRadius:'8px',font:'600 15px system-ui,sans-serif'});b.onclick=fn;return b;};
 for(const ev of ['pointerdown','mousedown','touchstart','wheel'])root.addEventListener(ev,e=>e.stopPropagation(),{passive:true});
 root.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();closeTreasureAccessoryDialog();}else if(e.key==='Tab'){const b=[...panel.querySelectorAll('button:not(:disabled)')];const f=b[0],l=b.at(-1);if(e.shiftKey&&document.activeElement===f||!e.shiftKey&&document.activeElement===l){e.preventDefault();e.stopPropagation();(e.shiftKey?l:f)?.focus();}}});
 function redraw(message=''){
  if(own!==epoch||modal!==root)return;
  const s=currentTreasureAccessories();panel.replaceChildren(el('h2','TREASURE JEWELRY'),el('p','Wear one ring and one crafted necklace. A crafted necklace hides your existing pearl chain without changing its saved selection.'),button('Close',closeTreasureAccessoryDialog));
  const status=el('p',message||(!s?.enabled?'Jewelry unavailable.':'Take treasure to the Blacksmith to craft more jewelry.'));status.setAttribute('role','status');panel.append(status);
  if(!s?.enabled)return;
  for(const slot of ['ring','necklace']){
   panel.append(el('h3',slot==='ring'?'Ring':'Necklace'));
   for(const a of [{id:'none',label:'None'},...ACCESSORY_ROWS.filter(r=>r.slot===slot)]){
    if(a.id!=='none'&&!s.owned.includes(a.id))continue;
    const selected=s.equipped[slot]===a.id;
    const b=button(a.label+(selected?' · EQUIPPED':''),async()=>{
     if(pending)return;pending=true;redraw('Confirming your choice…');
     const ok=await selectTreasureAccessory(slot,a.id);if(own!==epoch)return;pending=false;
     redraw(ok?'Equipped.':'Could not confirm; refresh to recover.');
    });
    b.disabled=pending||selected;b.setAttribute('aria-pressed',String(selected));panel.append(b);
   }
  }
  panel.append(button('Refresh jewelry',async()=>{if(pending)return;pending=true;await readTreasureAccessories();if(own===epoch){pending=false;redraw();}}));
 }
 redraw('Checking your jewelry…');await readTreasureAccessories();if(own===epoch){redraw();panel.querySelector('button')?.focus();}return true;
}
