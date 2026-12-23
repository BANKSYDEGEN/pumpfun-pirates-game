import {reportVoyage} from '../../dock/voyageEvents.js';
// Both games work with pointer, touch, keyboard or a standard gamepad.
// Scoped native dialog, isolated styles and the dock's existing minigame lock.
import {makeSignal,makeWinch,nextMove,seals} from './coastTrials.js';

let current;
export function closeCoastPanel(id){
 if(current&&(!id||current.id===id))current.close();
}
const theme=`
:host{all:initial}*{box-sizing:border-box}dialog{color:#fcf0d3;width:min(590px,95vw);max-width:95vw;max-height:94dvh;overflow:auto;border:1px solid #c8ab6e;border-radius:16px;padding:0;
 font:15px/1.48 system-ui,sans-serif;background:radial-gradient(ellipse at 50% 5%,#25484a,#102e32 70%);box-shadow:0 18px 75px #0008,inset 0 0 0 5px #081a1a66;overscroll-behavior:contain}
dialog::backdrop{background:#04141b99;backdrop-filter:blur(3px)}
header,main,footer{padding:19px clamp(18px,5vw,32px)}header{padding-bottom:15px;border-bottom:1px solid #e9d0993a}
h2{font:normal clamp(27px,4vw,37px)/1.2 Georgia,serif;letter-spacing:-.02em;margin:5px 0 0}
small,strong{font-weight:750;text-transform:uppercase;font-size:10px;letter-spacing:.19em;color:#ffd285}
p{margin:0 0 15px;font-size:14px}b{color:#ffdd9e}
button{cursor:pointer;color:inherit;touch-action:manipulation;background:#071c2088;border:1px solid #cebf975c;font:650 14px system-ui,sans-serif;border-radius:8px;min-width:40px;min-height:40px;padding:9px}
button:focus-visible{outline:3px solid #ffdf93;outline-offset:2px}button:hover:not(:disabled){filter:brightness(1.25);border-color:#ffe6a3}
button:disabled{cursor:default;opacity:.45}button:active:not(:disabled){transform:scale(.97)}
#exit{border-radius:50%;float:right;font-size:22px;line-height:1}
#status{min-height:24px;text-align:center;margin:13px 0;color:#ffe2a9;font-size:14px;font-weight:600}
#tools,.wheels,.lamps,.scores{display:flex;gap:9px;align-items:center;justify-content:center}
#tools{flex-wrap:wrap}#tools button{min-width:78px}button.go{background:linear-gradient(#ffe2a0,#e5ae5c);color:#241904;border-color:#e2bb70;padding:11px 22px}
.scores{justify-content:space-between;margin:9px 0 15px;color:#cae1d7;font:650 12px system-ui}
.wheel{flex:1;min-width:0;text-align:center}.wheel div{display:flex;gap:5px;justify-content:center}
.wheel button{flex:1;max-width:58px;font-size:21px;line-height:1;padding:7px;min-width:32px}
svg{display:block;width:100%;max-width:148px;margin:0 auto 9px;filter:drop-shadow(0 6px 3px #0004)}
.lamp{display:grid;justify-items:center;flex:1;min-width:0;min-height:116px;align-content:center;gap:12px;padding:12px 4px;font-size:13px;color:#ece1cb}
.lamp:disabled{opacity:1}.lamp i{display:grid;place-items:center;font:700 clamp(21px,4vw,32px) Georgia,serif;color:#fff;width:clamp(38px,11vw,68px);aspect-ratio:1;border-radius:50%;border:3px double #d7b475;
 background:radial-gradient(circle at 42% 36%,#ffffff50,transparent 46%),var(--hue);box-shadow:inset 0 -6px 16px #07151690,0 0 0 4px #091b1b}
.lamp.lit{background:#ffdf9a30;border-color:#ffdf9a}.lamp.lit i{background:#fffae5;color:#082228;box-shadow:0 0 38px 10px var(--hue);transform:scale(1.1)}
footer{border-top:1px solid #d8c08e52;background:#0a191944;padding-block:14px 19px}
ol{margin:9px 0 0;padding:0;list-style:none;display:flex;gap:6px}
li{flex:1;text-align:center;border-top:3px solid #60767588;padding-top:6px;color:#adc5c4;font-size:11px}
li.sealed{color:#ffe1a4;border-color:#ecbb6d}#key{font-size:11px;color:#adc6c3;text-align:center;margin:10px 0 0}
@media(max-height:570px){header,main,footer{padding-block:10px}.lamp{min-height:86px}svg{max-width:90px}h2{font-size:23px}p,.scores{margin-bottom:8px}#status{margin:5px 0}}
@media(max-width:390px){li{font-size:10px}#tools{gap:5px}#tools button{min-width:54px}.wheel div{gap:3px}#exit{min-width:34px;min-height:34px;padding:5px}}
dialog.chat{width:min(450px,94vw);margin:auto max(3vw,12px) max(5dvh,16px) auto;box-shadow:0 8px 32px #04131177}
dialog.chat::backdrop{background:linear-gradient(0deg,#04141b55,transparent 42%);backdrop-filter:none}
.chat header{padding:14px 20px 0;border:0}.chat h2{font-size:29px}
.chat main{padding:10px 20px 17px}.chat #line{color:#fff2d5;font:17px/1.4 Georgia,serif}
.chat .scores,.chat #board,.chat #status,.chat footer,.chat #key{display:none}
.chat #tools{justify-content:start}.chat #tools button{font-size:13px;padding:10px 13px}
@media(max-width:760px){dialog.chat{margin:auto auto max(12px,env(safe-area-inset-bottom)) auto}.chat main{padding:9px 14px 14px}.chat header{padding:13px 14px 0}.chat #tools button{padding:10px;font-size:12px}.chat #line{font-size:16px}}
`;
const hues=['#d64732','#ec9a20','#008e84','#2474d7'],names=['Red','Amber','Teal','Blue'];
function dial(n,i){
 const tint=['#c77a21','#b63725','#117977'][i];
 const ticks=Array.from({length:8},(_,j)=>'<circle transform="rotate('+j*45+' 60 60)" cx="60" cy="22" r="2.5" fill="#ffe6b0"/>').join('');
 return `<svg viewBox="0 0 120 120" role="img" aria-label="Drum ${i+1}, position ${n} of 8">
 <circle cx="60" cy="60" r="51" fill="#302519" stroke="#b78545" stroke-width="4"/>
 <circle cx="60" cy="60" r="46" fill="${n===0?'#2e7355':'#0d2628'}" stroke="#e2bd72" stroke-width="1.6"/>
 ${ticks}<path d="M52 3H68L60 16Z" fill="#ffdf92"/>
 <path transform="rotate(${n*45} 60 60)" d="M51 54L60 18L69 54Z" fill="#fff0bb"/>
 <circle cx="60" cy="60" r="19" fill="${tint}" stroke="#f8cc83" stroke-width="2"/>
 <text x="60" y="67" text-anchor="middle" fill="white" font-family="Georgia" font-size="21">${n===0?'✓':n}</text></svg>`;
}
export function openCoastPanel(id,book,hooks={}){
 if(typeof document==='undefined'||!['cape_ember','bell_bone'].includes(id))return;
 closeCoastPanel();
 const signal=id==='cape_ember',host=document.createElement('div');
 host.id='south-coast-game';const ui=host.attachShadow({mode:'open'});
 ui.innerHTML=`<style>${theme}</style><dialog aria-labelledby="title">
 <header><button id="exit" aria-label="Leave challenge">×</button><small>${signal?'Cape Ember · Silas Wick':'Pilly Island · Salvage yard'}</small>
 <h2 id="title">${signal?'Call and response':'Raise the bell'}</h2></header>
 <main><p id="line">${signal?'Watch my lamps, then tap them in the same order.':'Turn all three pointers to the gold marks at the top. Each handle also moves the drum to its right. The last handle turns the first drum twice.'}</p>
 <div class="scores"><span id="total"></span><span id="record"></span></div>
 <div id="board" class="${signal?'lamps':'wheels'}"></div>
 <div id="status" role="status"></div><div id="tools"></div>
 <p id="key">${signal?'Tap a lamp or press 1–4':'Tap the arrows or use 1–3 · Hold Shift to turn left'} · Esc to leave</p></main>
 <footer><strong id="score"></strong><ol></ol></footer></dialog>`;
 const el=q=>ui.querySelector(q),all=q=>[...ui.querySelectorAll(q)],dlg=el('dialog');
 const claimed=document.documentElement.classList.contains('mg-on');
 document.documentElement.classList.add('mg-on');document.body.append(host);
 let stopped=false,w,g,started=0,assist=false,lastPad=[],raf,finished=false;
 const timers=new Set();
 const later=(fn,ms)=>{const k=setTimeout(()=>{timers.delete(k);if(!stopped)fn();},ms);timers.add(k);};
 function clear(){for(const k of timers)clearTimeout(k);timers.clear();hooks.flash?.(-1);}
 function close(){
  if(stopped)return;stopped=true;clear();cancelAnimationFrame(raf);
  window.removeEventListener('keydown',key,true);window.removeEventListener('pagehide',close);
  if(!claimed)document.documentElement.classList.remove('mg-on');
  if(dlg.open)dlg.close();host.remove();current=null;hooks.finish?.();
 }
 current={id,close};el('#exit').onclick=close;
 dlg.oncancel=e=>{e.preventDefault();close();};dlg.onclose=close;
 function log(){
  el('#score').textContent='Coastal Circuit'+(book.size===seals.length?' complete':'')+' · '+book.size+'/'+seals.length;
  el('ol').innerHTML=seals.map((s,i)=>'<li class="'+(book.has(s)?'sealed':'')+'">'+(book.has(s)?'✓ ':'')+['Thornwatch','Cape Ember','Pilly Island','Southstar','Crimson'][i]+'</li>').join('');
  const best=book.best(id);el('#record').textContent=best==null?'No record yet':signal?'Best '+(best/1000).toFixed(1)+' s':'Best '+best+' turns';
 }
 function status(t){el('#status').textContent=t;}
 function tools(...items){
  el('#tools').replaceChildren();
  for(const [label,fn,hot] of items){
   const b=document.createElement('button');b.textContent=label;b.onclick=fn;
   if(hot)b.className='go';el('#tools').append(b);
  }
 }
 function win(){
  if(finished)return;finished=true;
  const value=signal?Math.round(performance.now()-started):w.count;
  book.stamp(id,assist?undefined:value);log();
  if (signal) { reportVoyage('signal',{station:id}); }
  if(signal){
   hooks.speak?.();
   el('#line').textContent='“Every flash came back clean. I’d trust you on the night watch.”';
  }
  status((signal?'Signal received · '+(value/1000).toFixed(1)+' s':'Bell raised · '+value+' turns')+(assist?' · Practice':' · Stamped'));
  tools(['Play again',reset],['Finish',close,true]);hooks.win?.(id);
 }
 function draw(){
  for(const [i,n] of w.dials.entries())el('#wheel'+i).innerHTML=dial(n,i);
  el('#total').textContent='Turns '+w.count+'   /   Par '+w.goal;
  status(w.done?'All three aligned':w.dials.filter(n=>!n).length+' of 3 aligned');
  for(const b of all('.wheel button'))b.disabled=w.done;
  if(w.done)win();
 }
 function turn(i,k){if(!finished&&w.turn(i,k))draw();}
 function hint(){
  const m=nextMove(w.dials);if(!m)return;
  assist=true;status('Turn drum '+(m[0]+1)+(m[1]===1?' clockwise ↻':' counterclockwise ↺'));
 }
 function light(i){
  all('.lamp').forEach((b,j)=>b.classList.toggle('lit',i===j));hooks.flash?.(i);
 }
 function enable(v){for(const b of all('.lamp'))b.disabled=!v;}
 function greet(){
  dlg.classList.add('chat');
  el('header small').textContent='Cape Ember · Signal keeper';
  el('#title').textContent='Silas Wick';
  const line=el('#line');line.setAttribute('aria-live','polite');
  line.textContent=book.has(id)
   ?'“Back for another watch? Let’s see if you can beat your last run.”'
   :'“Silas Wick. I keep the lights talking when fog rolls in. I’ll flash a signal. Can you send it back?”';
  hooks.speak?.();
  tools(['Start signal',show,true],['Where are the lights?',()=>{
   line.textContent='“Southstar’s on the islet off Skull Peak. For Crimson Light, sail north from Crimson Berth. Climb both and get your watch stamps.”';
   hooks.speak?.();
   tools(['Start signal',show,true],['Leave',close]);
   el('#tools .go').focus();
  }]);
 }
 function show(){
  if(finished||g.stage==='watch')return;
  dlg.classList.remove('chat');
  el('header small').textContent='Cape Ember · Silas Wick';
  el('#title').textContent='Call and response';
  el('#line').textContent='“Watch my lamps, then tap them in the same order.”';
  if(!started)started=performance.now();
  clear();enable(false);light(-1);tools();
  const list=g.play();
  el('#total').textContent='Round '+g.round+' / 3';status('Watch the lamps');
  list.forEach((v,i)=>{later(()=>light(v),300+i*700);later(()=>light(-1),770+i*700);});
  later(()=>{g.listen();enable(true);status('Your turn · '+list.length+' lamps');tools(['Replay sequence',show]);},220+list.length*700);
 }
 function tap(i){
  if(g.stage!=='repeat')return;
  clear();light(i);later(()=>light(-1),215);
  const ok=g.press(i);
  if(!ok){enable(false);status('Wrong lamp. Try this round again.');tools(['Watch again',show,true]);return;}
  if(g.stage==='done'){enable(false);win();return;}
  if(g.stage==='next'){enable(false);status('Aye, that’s it. One more lamp.');tools();later(show,940);return;}
  status('Your turn · '+g.hits+' / '+(g.round+2));
 }
 function reset(){
  clear();finished=assist=false;started=0;log();
  const root=el('#board');root.replaceChildren();
  if(signal){
   g=makeSignal();el('#total').textContent='Round 1 / 3';
   names.forEach((n,i)=>{const b=document.createElement('button');b.className='lamp';b.style.setProperty('--hue',hues[i]);b.innerHTML='<i>'+(i+1)+'</i>'+n;b.onclick=()=>tap(i);root.append(b);});
   enable(false);status('Three rounds · 3, 4, then 5 flashes');greet();
  }else{
   w=makeWinch();
   for(let i=0;i<3;i++){
    const slot=document.createElement('div');slot.className='wheel';
    slot.innerHTML='<span id="wheel'+i+'"></span><div></div>';
    for(const k of [-1,1]){
     const b=document.createElement('button');b.setAttribute('aria-label','Drum '+(i+1)+(k>0?' clockwise':' counterclockwise'));
     b.textContent=k>0?'↻':'↺';b.onclick=()=>turn(i,k);slot.lastChild.append(b);
    }
    root.append(slot);
   }
   tools(['Undo',()=>{w.undo();draw();}],['Reset',()=>{w.reset();draw();}],['Hint',hint]);draw();
  }
 }
 function key(e){
  if(stopped||e.metaKey||e.ctrlKey||e.altKey)return;
  e.stopImmediatePropagation();
  if(e.key==='Tab')return;
  if(e.key==='Escape'){e.preventDefault();close();return;}
  if(e.repeat){e.preventDefault();return;}
  const n=/^Digit[1-4]$/.test(e.code)?Number(e.code.slice(-1))-1:Number(e.key)-1;
  if(n>=0&&n<(signal?4:3)){e.preventDefault();signal?tap(n):turn(n,e.shiftKey?-1:1);}
  if((e.key===' '||e.key==='Enter')&&(!ui.activeElement||ui.activeElement===dlg)){
    e.preventDefault();el('#tools .go')?.click();
  }
 }
 function pad(){
  if(stopped)return;
  let gp;try{gp=navigator.getGamepads?.()?.[0];}catch{return;}
  if(gp){
   const buttons=gp.buttons.map(b=>b.pressed);
   const down=j=>lastPad.length&&buttons[j]&&!lastPad[j];
   const options=all('button:enabled'),ix=options.indexOf(ui.activeElement);
   if(down(1)){close();return;}
   if(down(0)) (options[ix]||el('#tools .go')||options[1])?.click();
   const step=down(14)||down(12)?-1:down(15)||down(13)?1:0;
   if(step&&options.length)options[(Math.max(0,ix)+step+options.length)%options.length].focus();
   lastPad=buttons;
  }
  raf=requestAnimationFrame(pad);
 }
 reset();window.addEventListener('keydown',key,true);window.addEventListener('pagehide',close);
 if(document.pointerLockElement)document.exitPointerLock?.();
 try{dlg.showModal();}catch{close();return;}(el('#tools .go')||el('.wheel button'))?.focus();
 if(navigator.getGamepads)raf=requestAnimationFrame(pad);
}
