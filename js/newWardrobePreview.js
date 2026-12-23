import {gfxFlags} from './phoneMode.js';
import {NEW_COLLECTION,COLLECTION_TABS,PREVIEW_PANTS,PREVIEW_BOOTS,newCollectionPick} from './newCollectionCatalog.js';
// A quarantined collection preview. It never calls gear ownership, equip, shop
// purchase, local player state, profile, or crew APIs, including for owners.
const IMAGE_ROOT=new URL('../assets/pirates/thumbs/new-collection/',import.meta.url).href;
const CSS=`
#new-wardrobe-preview{position:fixed;inset:0;z-index:2147483646;display:grid;place-items:center;padding:12px;background:#080f14cf;color:#f7e8c9;font:14px/1.4 system-ui,sans-serif}
#new-wardrobe-preview *{box-sizing:border-box}#new-wardrobe-preview .nwp-panel{width:min(100%,1040px);max-height:calc(100dvh - 24px);overflow:auto;overscroll-behavior:contain;background:linear-gradient(146deg,#253944,#111d24);border:1px solid #bc9a58;border-radius:14px;box-shadow:0 12px 60px #000b}
#new-wardrobe-preview header{position:sticky;top:0;z-index:2;background:#192b35;display:flex;align-items:center;justify-content:space-between;gap:14px;padding:15px 20px;border-bottom:1px solid #5b523e}#new-wardrobe-preview h2{font:800 clamp(20px,4vw,28px)/1.1 Georgia,serif;margin:0 0 4px;color:#ffdb92}#new-wardrobe-preview header small{color:#d5c4a1}#new-wardrobe-preview button,#new-wardrobe-preview select{border:1px solid #88764c;background:#20323a;color:#f3e3c0;border-radius:7px;min-height:40px;padding:8px 12px;font:700 13px system-ui;cursor:pointer}#new-wardrobe-preview button:hover,#new-wardrobe-preview button:focus-visible,#new-wardrobe-preview select:focus-visible{outline:2px solid #e9bb65;outline-offset:2px}#new-wardrobe-preview button[aria-pressed=true]{border-color:#ffda77;background:#755c30}#new-wardrobe-preview .nwp-note{margin:12px 20px;color:#ffdf9c;border-left:3px solid #cca75b;padding:8px 12px;background:#191c1c;font-size:13px}
#new-wardrobe-preview .nwp-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:11px 20px}#new-wardrobe-preview .nwp-body{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(245px,.9fr);gap:14px;padding:0 20px 20px}#new-wardrobe-preview .nwp-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;align-content:start}#new-wardrobe-preview .nwp-card{display:flex;flex-direction:column;padding:5px;align-items:center;text-align:center;justify-content:flex-start;gap:3px;white-space:normal;position:relative;min-height:110px}#new-wardrobe-preview .nwp-card img{width:100%;aspect-ratio:1.13;object-fit:contain;background:#14272f;border-radius:5px}#new-wardrobe-preview .nwp-card small{color:#ffe2a8;font:10px system-ui}#new-wardrobe-preview .nwp-detail{border:1px solid #786747;background:#13232a;border-radius:10px;padding:12px;display:flex;flex-direction:column;gap:9px}#new-wardrobe-preview .nwp-detail h3{margin:0;color:#f5d28b;font:18px Georgia}#new-wardrobe-preview .nwp-description{font-size:12px;min-height:33px;color:#bfc9c7}#new-wardrobe-preview .nwp-stage{width:100%;height:min(40dvh,320px);min-height:180px;background:radial-gradient(ellipse,#334e58,#15242b);border-radius:7px;overflow:hidden;display:flex;align-items:center;justify-content:center;touch-action:none}#new-wardrobe-preview .nwp-stage img{max-height:100%;max-width:100%;object-fit:contain}#new-wardrobe-preview .nwp-stage canvas{width:100%!important;height:100%!important;display:block}
#new-wardrobe-preview .nwp-controls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}#new-wardrobe-preview label{font-size:11px;color:#d9bb7e;display:flex;flex-direction:column;gap:3px}#new-wardrobe-preview select{width:100%;max-width:100%;min-width:0;padding:6px}#new-wardrobe-preview .nwp-status{font-size:11px;color:#d6c7a5;min-height:1.5em}#new-wardrobe-preview .nwp-render{background:#735b2d;color:#ffe7ae}#new-wardrobe-preview .nwp-scuba-views{display:flex;gap:6px}#new-wardrobe-preview .nwp-scuba-views button{min-height:44px}#new-wardrobe-preview [hidden]{display:none!important}
@media(max-width:760px){#new-wardrobe-preview .nwp-body{grid-template-columns:minmax(0,1fr) minmax(190px,1fr);padding:0 10px 12px;gap:8px}#new-wardrobe-preview .nwp-grid{grid-template-columns:repeat(2,minmax(0,1fr))}#new-wardrobe-preview .nwp-card{font-size:11px;min-height:95px}#new-wardrobe-preview .nwp-note,#new-wardrobe-preview .nwp-tabs{margin:9px 10px}#new-wardrobe-preview header{padding:11px}#new-wardrobe-preview .nwp-stage{min-height:150px}}
@media(max-width:460px){#new-wardrobe-preview{padding:5px}#new-wardrobe-preview .nwp-panel{max-height:calc(100dvh - 10px)}#new-wardrobe-preview .nwp-body{display:flex;flex-direction:column}.nwp-detail{order:-1}#new-wardrobe-preview .nwp-grid{grid-template-columns:repeat(3,minmax(0,1fr))}#new-wardrobe-preview .nwp-stage{height:29dvh;min-height:120px}}
`;
let active=null;
export function closeNewWardrobePreview(){active?.close()}
const thumb=(item,body)=>IMAGE_ROOT+(item.scuba?'scuba-front':item.key+'-'+(body===1?'female':'male'))+'.webp';
function el(type,cls,text){const r=document.createElement(type);if(cls)r.className=cls;if(text!=null)r.textContent=text;return r}
const select=(label,values,selected,change)=>{const l=el('label','',label),s=el('select');for(const [v,t] of values){const o=el('option','',t);o.value=String(v);o.selected=String(v)===String(selected);s.append(o)}s.onchange=()=>change(s.value);l.append(s);return l};
export function openNewWardrobePreview({parent=null,context='clothes'}={}){
 closeNewWardrobePreview();
 if(!document.getElementById('nwp-styles')){const s=el('style');s.id='nwp-styles';s.textContent=CSS;document.head.append(s)}
 const prev=document.activeElement,priorInert=parent?.inert;
 if(parent)parent.inert=true;
 const root=el('div');root.id='new-wardrobe-preview';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-labelledby','nwp-title');const panel=el('section','nwp-panel');root.append(panel);
 const titles={crew:'Crew collection preview',wardrobe:'Wardrobe collection preview',accessories:'New accessory collection',clothes:'New clothing collection'};
 const header=el('header'),titlewrap=el('div'),title=el('h2','',titles[context]||'New collection preview');title.id='nwp-title';titlewrap.append(title,el('small','','Privateers · diving kit'));const done=el('button','','✕ Close');done.type='button';header.append(titlewrap,done);panel.append(header);
 panel.append(el('p','nwp-note','Preview only · visit the regular shop for account-approved items. Nothing can be bought, equipped or saved here; existing owned clothing remains in your shop, closet and crew room.'));
 const tabs=el('div','nwp-tabs');tabs.setAttribute('aria-label','Collection categories');panel.append(tabs);
 const body=el('div','nwp-body'),grid=el('div','nwp-grid'),detail=el('section','nwp-detail');body.append(grid,detail);panel.append(body);
 const dtitle=el('h3'),desc=el('div','nwp-description'),stage=el('div','nwp-stage'),scubaViews=el('div','nwp-scuba-views'),controls=el('div','nwp-controls'),renderButton=el('button','nwp-render','Try on in 3D'),status=el('div','nwp-status');status.setAttribute('role','status');renderButton.type='button';
 scubaViews.setAttribute('role','group');scubaViews.setAttribute('aria-label','Diving outfit views');
 detail.append(dtitle,desc,stage,scubaViews,controls,renderButton,status);
 let filter=context==='accessories'?'hat':'all',selection={body:0,cut:0,hat:-1,trim:0,pants:'classic_pants',boots:'boots_classic',detail:(gfxFlags.ultra||gfxFlags.nativeTex)&&!gfxFlags.compact&&!gfxFlags.phoneMode?'hi':'lo',pose:'idle'},picked=NEW_COLLECTION.find(x=>x.slot===filter)||NEW_COLLECTION[0],renderer=null,rendering=false,closed=false,revision=0;
 const say=t=>status.textContent=t, showPhoto=(path,view)=>{stage.replaceChildren();const i=el('img');i.alt=picked.label+(view?' · '+view+' view':' preview');i.src=path;stage.append(i)};
 function closeRenderer(){revision++;renderer?.close();renderer=null;rendering=false;renderButton.disabled=false;renderButton.textContent='Try on in 3D'}
 const categoryButtons=new Map(), cards=new Map();
 let gridFilter=null;
 function drawTabs(){
  for(const [v,label] of COLLECTION_TABS){
   const b=el('button','',label);b.type='button';categoryButtons.set(v,b);
   b.onclick=()=>{
    filter=v;
    for(const [key,button] of categoryButtons)button.setAttribute('aria-pressed',String(key===filter));
    if(v!=='all'&&picked.slot!==v)pick(NEW_COLLECTION.find(x=>x.slot===v));
    else drawGrid();
   };
   b.setAttribute('aria-pressed',String(filter===v));tabs.append(b);
  }
 }
 function drawGrid(){
  // Only a new category changes the card list. Keep the focused card in
  // place when selecting an item or refreshing its body thumbnail.
  if(gridFilter!==filter){
   gridFilter=filter;cards.clear();grid.replaceChildren();
   for(const i of NEW_COLLECTION.filter(i=>filter==='all'||i.slot===filter)){
    const b=el('button','nwp-card');b.type='button';
    const p=el('img');p.loading='lazy';p.decoding='async';p.alt='';
    b.append(p,el('strong','',i.label),el('small','','PREVIEW'));b.onclick=()=>pick(i);
    cards.set(i,{button:b,photo:p});grid.append(b);
   }
  }
  for(const [i,{button,photo}] of cards){
   button.setAttribute('aria-pressed',String(picked.key===i.key));
   const src=thumb(i,selection.body);
   if(photo.src!==src)photo.src=src;
  }
 }
 function drawControls(){
 controls.replaceChildren();
 if(picked.scuba)return;
 const update=(target,val)=>{selection={...selection,[target]:val};if(target==='body')drawGrid();if(renderer)tryOn();else showPhoto(thumb(picked,selection.body));};
 controls.append(select('Body',[[0,'Male'],[1,'Female']],selection.body,v=>update('body',+v)));
 controls.append(select('Coat',NEW_COLLECTION.filter(i=>i.slot==='outfit').map(i=>[i.cut,i.label]),selection.cut,v=>update('cut',+v)));
 controls.append(select('Hat',[[-1,'None'],...NEW_COLLECTION.filter(i=>i.slot==='hat').map(i=>[i.hat,i.label])],selection.hat,v=>update('hat',+v)));
 controls.append(select('Accessory',[[0,'None'],...NEW_COLLECTION.filter(i=>i.slot==='trim').map(i=>[i.trim,i.label])],selection.trim,v=>update('trim',+v)));
 controls.append(select('Existing trousers',PREVIEW_PANTS,selection.pants,v=>update('pants',v)));
 controls.append(select('Existing shoes',PREVIEW_BOOTS,selection.boots,v=>update('boots',v)));
 }
 async function tryOn(){
  if(closed||picked.scuba)return;
  const req=++revision;
  rendering=true;renderButton.disabled=true;say('Loading isolated preview mannequin…');
  try{
   if(!renderer){const {mountCollectionRenderer}=await import('./privateerPreviewRig.js');if(closed||req!==revision)return;stage.replaceChildren();renderer=mountCollectionRenderer(stage,{low:true})}
   const info=await renderer.show(selection);if(closed||req!==revision||!info)return;
   say('Visual mix only · drag to rotate · '+(info.version===9?'V9 ': '')+(info.lod==='hi'?'high detail':'compact detail'));if(innerWidth<=760)stage.scrollIntoView({block:'nearest',inline:'nearest'});renderButton.textContent='Return to item photo';rendering=false;
  }catch{if(!closed&&req===revision){closeRenderer();showPhoto(thumb(picked,selection.body));say('3D preview unavailable on this device. Item photo remains available.');}}
  finally{if(!closed&&req===revision){renderButton.disabled=false;rendering=false}}
 }
 function pick(item){
  if(!item)return;
  picked=item;selection=newCollectionPick(selection,item);
  dtitle.textContent=item.label;desc.textContent=item.detail;
  scubaViews.replaceChildren();scubaViews.hidden=!item.scuba;
  renderButton.hidden=!!item.scuba;
  if(item.scuba){
   closeRenderer();
   let selectedView=null;
   const views=[['front','Front'],['back','Back']].map(([id,label])=>({id,label,button:el('button','',label)}));
   function setView(view){
    if(selectedView===view.id)return;
    selectedView=view.id;
    for(const {id,button} of views)button.setAttribute('aria-pressed',String(id===view.id));
    showPhoto(IMAGE_ROOT+'scuba-'+view.id+'.webp',view.label);
   }
   for(const view of views){view.button.type='button';view.button.onclick=()=>setView(view);scubaViews.append(view.button)}
   say('Visual kit only · no air or health change is active');setView(views[0]);
  }
  else if(renderer)tryOn();
  else if(!renderer){showPhoto(thumb(item,selection.body));say('Choose independent pieces, then try the combination in 3D.')}
  drawGrid();drawControls();
 }
 renderButton.onclick=()=>{if(renderer&&!rendering){closeRenderer();showPhoto(thumb(picked,selection.body));say('Item photo · choose Try on in 3D to see the combined look.')}else if(!rendering)tryOn()};
 function close(){if(closed)return;closed=true;closeRenderer();root.remove();window.removeEventListener('keydown',key,true);if(parent)parent.inert=priorInert;try{prev?.focus({preventScroll:true})}catch{};if(active?.root===root)active=null}
 function key(e){if(closed)return;if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();return}
 // Limit focus to the overlay and stop key events reaching game input.
 if(e.key==='Tab'){const items=[...root.querySelectorAll('button:not([disabled]),select')].filter(x=>x.getClientRects().length);const i=items.indexOf(document.activeElement);items[(i+(e.shiftKey?-1:1)+items.length)%items.length]?.focus();e.preventDefault()}
 e.stopImmediatePropagation();}
 done.onclick=close;root.addEventListener('pointerdown',e=>{e.stopPropagation();if(e.target===root)close()});for(const ev of ['touchstart','mousedown','wheel'])root.addEventListener(ev,e=>e.stopPropagation(),{passive:true});
 active={root,close};document.body.append(root);window.addEventListener('keydown',key,true);drawTabs();pick(picked);done.focus();
 return active;
}
