// Lightweight portable fishing overlay; the dock's own skill HUD remains intact.
import {tr} from '../i18n.js';
import {STRIKES, fishKg, fmtKg} from '../island/areas/fishTune.js';
const RARITY={common:'#c8d5db',uncommon:'#7de29b',rare:'#72b8ff',epic:'#d4a0ff',legendary:'#ffd479'};
// Reel on contact for timing, but ignore alternate buttons and extra touches.
export function isPrimaryFishingPress(e) {
 return e.button===0 && e.isPrimary!==false && !(e.pointerType==='mouse' && e.ctrlKey);
}
// Keep the interaction in the input dispatcher; suppress only its duplicate visual caption.
export function portableFishingPromptVisible(action, frame, phase) {
 return !(action?.tag==='portableFish' && frame && phase!=='idle' && phase!=='equipping');
}
const copy=(key,values)=>tr(key).replace(/\{(\w+)\}/g,(_,name)=>String(values[name.toLowerCase()]));
export function createPortableFishingHud({press=()=>{},key=()=> 'F'}={}){
 let root=null,card=null,nodes=null,catchNodes=null,hideTimer=0;
 const put=(el,value)=>{if(el.textContent!==String(value))el.textContent=value;};
 const lastStyle=new WeakMap();
 const css=(el,key,value)=>{let cache=lastStyle.get(el);if(!cache){cache={};lastStyle.set(el,cache);}if(cache[key]!==value){cache[key]=value;el.style[key]=value;}};
 function ensure(){
  if(root)return;
  const style=document.createElement('style');style.textContent=`
#portable-fish-hud,#portable-fish-catch{position:fixed;left:50%;transform:translateX(-50%);z-index:64;color:#fff4d6;background:linear-gradient(145deg,#182d31f2,#102024f7);border:1px solid #caa16b;box-shadow:0 8px 25px #0009;border-radius:13px;text-align:center;font:700 14px/1.3 system-ui,sans-serif;box-sizing:border-box}
#portable-fish-hud{bottom:clamp(128px,20vh,190px);width:min(360px,80vw);padding:10px 14px;pointer-events:none}
#portable-fish-hud[hidden],#portable-fish-catch[hidden]{display:none}
#portable-fish-hud .pfh-title{font:800 15px/1.3 system-ui;letter-spacing:.05em;color:#ffe1a3}
#portable-fish-hud .pfh-meter{position:relative;height:26px;margin:8px 0;border:2px solid #dec496;border-radius:9px;background:#040d15;overflow:hidden}
#portable-fish-hud .pfh-zone{position:absolute;top:0;bottom:0;background:repeating-linear-gradient(40deg,#57c87a,#57c87a 7px,#72e894 7px,#72e894 12px);border:1px solid #deffe7;box-sizing:border-box}
#portable-fish-hud .pfh-marker{position:absolute;width:5px;top:-2px;bottom:-2px;background:white;box-shadow:0 0 7px #fff;transform:translateX(-50%)}
#portable-fish-hud .pfh-line{display:flex;justify-content:space-between;gap:7px;font-size:12px}
#portable-fish-hud .pfh-cue{min-height:18px;color:#b9eaff;margin:3px 0 5px}
#portable-fish-hud .pfh-cue[data-bad="true"]{color:#ffac9a}
#portable-fish-hud button{pointer-events:auto;touch-action:manipulation;color:#14282c;background:linear-gradient(#ffe5a4,#e5b96c);border:1px solid #f8e3af;border-radius:8px;font:800 14px system-ui;min-height:44px;min-width:140px;padding:6px 14px}
#portable-fish-hud button[hidden]{display:none}
#portable-fish-hud .pfh-key{font-size:11px;color:#d9c59f;margin-left:5px}
#portable-fish-catch{top:13%;width:min(280px,80vw);padding:12px;border:2px solid var(--fish-rarity,#e4c18e);pointer-events:none}
#portable-fish-catch img{width:min(130px,33vw);height:92px;object-fit:contain}
#portable-fish-catch .pfc-rarity{font-size:11px;text-transform:uppercase;color:var(--fish-rarity)}
#portable-fish-catch .pfc-name{font-size:20px;color:#ffe1a3}
#portable-fish-catch small{color:#b9e6bb}
@media(max-height:520px){#portable-fish-hud{top:58px;bottom:auto;width:min(305px,76vw);padding:6px 9px}#portable-fish-hud .pfh-meter{height:20px;margin:4px 0}#portable-fish-hud button{min-height:42px}}
`;document.head.append(style);
  root=document.createElement('aside');root.id='portable-fish-hud';root.hidden=true;
  root.innerHTML='<div class="pfh-title"></div><div class="pfh-meter"><div class="pfh-zone"></div><div class="pfh-marker"></div></div><div class="pfh-line"><span class="pfh-progress"></span><span class="pfh-strikes"></span><span class="pfh-time"></span></div><div class="pfh-cue" role="status" aria-live="polite"></div><button type="button" hidden>REEL IN</button><span class="pfh-key"></span>';
  nodes=Object.fromEntries(['title','meter','zone','marker','line','progress','strikes','time','cue','key'].map(k=>[k,root.querySelector('.pfh-'+k)]));
  const btn=nodes.btn=root.querySelector('button');
  btn.addEventListener('pointerdown',e=>{
   e.preventDefault();e.stopPropagation();
   if(!btn.hidden&&isPrimaryFishingPress(e))press();
  });
  btn.addEventListener('contextmenu',e=>{e.preventDefault();e.stopPropagation();});
  // The pointer has already acted. A keyboard or assistive click still reels.
  btn.addEventListener('click',e=>{e.stopPropagation();if(!btn.hidden&&e.detail===0)press();});
  document.body.append(root);card=document.createElement('aside');card.id='portable-fish-catch';card.hidden=true;card.setAttribute('role','status');card.innerHTML='<div class="pfc-rarity"></div><img alt=""><div class="pfc-name"></div><div class="pfc-size"></div><small>IN YOUR INVENTORY · SELL AT THE FISH STAND</small>';document.body.append(card);catchNodes={rarity:card.querySelector('.pfc-rarity'),img:card.querySelector('img'),name:card.querySelector('.pfc-name'),size:card.querySelector('.pfc-size'),note:card.querySelector('small')};
 }
 function show(s){
  if(typeof document==='undefined')return;ensure();if(root.hidden)root.hidden=false;const n=nodes,f=s.fight;
  const fight=s.phase==='fight',bite=s.phase==='bite';const title=fight?copy('REEL FIGHT · {tier}',{tier:tr(s.tier.toUpperCase())}):tr(bite?'FISH ON!':s.phase==='casting'?'CASTING…':s.phase==='landing'?'LANDING YOUR FISH':'WAIT FOR THE FLOAT TO DIP');
  put(n.title,title);css(n.meter,'display',fight?'block':'none');css(n.line,'display',fight||bite?'flex':'none');
  if(n.btn.hidden!==(!fight&&!bite))n.btn.hidden=!fight&&!bite;put(n.btn,tr(bite?'HOOK IT!':'REEL IN'));
  put(n.key,(fight||bite)?key():'');
  if(fight&&f){css(n.zone,'left',((f.zc-f.zone/2)*100).toFixed(3)+'%');css(n.zone,'width',(f.zone*100).toFixed(3)+'%');css(n.marker,'left',(f.p*100).toFixed(3)+'%');put(n.progress,copy('{got}/{need} PULLS',{got:f.got,need:f.need}));put(n.strikes,copy('{count} STRIKES LEFT',{count:STRIKES-f.miss}));put(n.time,copy('{seconds}s',{seconds:Math.ceil(s.remaining)}));}
  else if(bite){put(n.progress,tr('HOOK NOW'));put(n.strikes,'');put(n.time,copy('{seconds}s',{seconds:s.remaining.toFixed(1)}));}
  const cue=s.feedback||(fight?'Pull only while the marker is green.':bite?'Press quickly before the bite ends.':s.phase==='landing'?'Confirming your catch…':'Stay still; the fish will bite.');
  put(n.cue,tr(cue));const bad=String(cue==='LINE STRAIN');if(n.cue.dataset.bad!==bad)n.cue.dataset.bad=bad;
 }
 return {show,clear(){if(root)root.hidden=true;},catch(c){if(typeof document==='undefined')return;ensure();clearTimeout(hideTimer);card.style.setProperty('--fish-rarity',RARITY[c.rarity]||'#e4c18e');put(catchNodes.rarity,tr(c.rarity));put(catchNodes.note,tr('IN YOUR INVENTORY · SELL AT THE FISH STAND'));catchNodes.img.src=new URL('../../assets/items/fish_'+c.id+'.webp',import.meta.url).href;put(catchNodes.name,c.name);put(catchNodes.size,c.cm+' cm · '+fmtKg(fishKg(c.id,c.cm)));card.hidden=false;hideTimer=setTimeout(()=>{card.hidden=true;},4300);}};
}
