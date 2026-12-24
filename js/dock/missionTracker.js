// Read-only mission HUD presentation. Story progression, clues, rewards and
// save ownership remain in storyMissions.js; this widget stores no preference.
const CSS = `
#story-obj{position:fixed;z-index:9;left:calc(var(--safe-l,0px) + 8px);top:100px;width:max-content;max-width:calc(100vw - var(--safe-l,0px) - var(--safe-r,0px) - 16px);box-sizing:border-box;
 display:none;pointer-events:auto;color:var(--vh-ink,#fff1cb);font:600 13px/1.35 var(--vh-type,system-ui,sans-serif);background:var(--vh-surface,#091d29f5);
 border:1px solid var(--vh-edge,#b69a63aa);border-radius:12px;box-shadow:var(--vh-shadow,0 4px 14px #0006);text-shadow:none;-webkit-tap-highlight-color:transparent}
#story-obj.on{display:block}
#story-obj.expanded{width:min(212px,63vw)}
#story-obj [hidden]{display:none!important}
#story-obj .so-toggle{box-sizing:border-box;width:100%;min-height:34px;display:grid;grid-template-columns:minmax(0,1fr) 10px;align-items:center;gap:9px;
 border:0;border-radius:inherit;margin:0;padding:5px 10px;background:transparent;color:inherit;text-align:left;cursor:pointer;touch-action:manipulation}
#story-obj .so-toggle:hover{background:#f7dc9a13}
#story-obj .so-k{display:block;color:var(--vh-brass,#f3cf88);font:750 11px/1.2 var(--vh-type,system-ui,sans-serif);letter-spacing:.065em;text-transform:uppercase;overflow-wrap:anywhere}
#story-obj .so-head{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:start;gap:6px;margin-bottom:7px}
#story-obj .so-h{display:block;min-width:0;overflow-wrap:anywhere;font:750 13px/1.19 var(--vh-type,system-ui,sans-serif);letter-spacing:.015em}
#story-obj .so-step{max-width:76px;overflow-wrap:anywhere;font:750 9px/1.15 var(--vh-type,system-ui,sans-serif);letter-spacing:.045em;font-variant-numeric:tabular-nums;
 color:#f3d59c;background:#050f18;border:1px solid #b894593f;padding:3px 5px;border-radius:5px}
#story-obj .so-chev{grid-column:2;width:7px;height:7px;justify-self:center;border:solid var(--vh-brass,#f3cf88);border-width:0 1.5px 1.5px 0;transform:rotate(45deg) translate(-1px,-1px)}
#story-obj .so-toggle[aria-expanded="true"] .so-chev{transform:rotate(225deg) translate(-1px,-1px)}
#story-obj .so-body{border-top:1px solid #c9ab6945;padding:9px;max-height:min(50vh,245px);overflow:auto;overscroll-behavior:contain}
#story-obj .so-o{letter-spacing:.005em;overflow-wrap:anywhere}
#story-obj .so-o b{color:#ffda8a;font-weight:750}
#story-obj .so-o i{font-style:normal;color:#f7e3b6;padding:1px 4px;border-radius:4px;background:#050f18;font-variant-numeric:tabular-nums;white-space:nowrap}
#story-obj .so-meta{color:#bacdd1;font-size:11px;line-height:1.35;margin-top:5px;overflow-wrap:anywhere}
#story-obj .so-d{color:#d9be87}
#story-obj .so-actions{display:flex;gap:5px;margin-top:8px;align-items:stretch;flex-wrap:wrap}
#story-obj .so-actions button{flex:1 0 auto;min-height:34px;border:1px solid #be9b596c;border-radius:7px;background:#132936;color:#ffe2ac;padding:4px 6px;
 font:750 10px/1.2 var(--vh-type,system-ui,sans-serif);cursor:pointer;touch-action:manipulation;white-space:nowrap}
#story-obj .so-actions button.so-hint{background:#dbb665;color:#132029}
#story-obj .so-actions button:hover{border-color:#ffe2a2;filter:brightness(1.13)}
#story-obj button:focus-visible{outline:2px solid #ffdc91;outline-offset:-2px}
#story-obj.pulse{animation:soPulse 1s ease-in-out 3}
@keyframes soPulse{50%{box-shadow:0 0 15px #ffcb6688;border-color:#ffe1a1}}
html.hud-hide #story-obj,html.pfp-inhull #story-obj{display:none!important}
@media (max-width:600px),(max-height:520px){
 #story-obj.expanded{width:min(180px,59vw)}
 #story-obj .so-toggle{min-height:44px}
 #story-obj .so-h{font-size:12px}
 #story-obj .so-step{font-size:8px;padding:3px 4px}
 #story-obj .so-body{padding:7px;max-height:38vh}
 #story-obj .so-actions button{min-height:40px}
}
@media (pointer:coarse){#story-obj .so-toggle{min-height:44px}}
@media (prefers-reduced-motion:reduce){#story-obj.pulse{animation:none}}
`;

const markup=`<button type="button" class="so-toggle" aria-expanded="false" aria-controls="story-obj-details">
<span class="so-k">MISSIONS</span><span class="so-chev" aria-hidden="true"></span></button>
<section class="so-body" id="story-obj-details" aria-label="Mission details" hidden>
<div class="so-head"><span class="so-h"></span><span class="so-step" hidden></span></div><div class="so-o"></div><div class="so-meta" hidden></div>
<div class="so-actions"><button class="so-log" type="button">Mission log</button><button class="so-hint" type="button" hidden></button></div></section>`;

export function createMissionTracker({openLog,onHint}) {
  const css=document.createElement('style');css.textContent=CSS;document.head.appendChild(css);
  const obj=document.createElement('div');obj.id='story-obj';obj.setAttribute('role','region');obj.setAttribute('aria-label','Mission tracker');obj.innerHTML=markup;document.body.appendChild(obj);
  const toggle=obj.querySelector('.so-toggle'),body=obj.querySelector('.so-body'),title=obj.querySelector('.so-h'),step=obj.querySelector('.so-step');
  const objective=obj.querySelector('.so-o'),meta=obj.querySelector('.so-meta'),log=obj.querySelector('.so-log'),hint=obj.querySelector('.so-hint');
  let expanded=false;
  function setExpanded(next){expanded=!!next;obj.classList.toggle('expanded',expanded);toggle.setAttribute('aria-expanded',String(expanded));body.hidden=!expanded;}
  function showLog(){openLog?.();}
  toggle.addEventListener('click',()=>setExpanded(!expanded));
  log.addEventListener('click',showLog);
  hint.addEventListener('click',()=>onHint?.());
  for(const ev of ['pointerdown','touchstart','mousedown','wheel','click'])obj.addEventListener(ev,e=>e.stopPropagation(),{passive:true});
  obj.addEventListener('keydown',e=>{
    if(e.code==='Escape'&&expanded){e.preventDefault();e.stopPropagation();setExpanded(false);toggle.focus();return;}
    if(e.code==='Enter'||e.code==='Space')e.stopPropagation(); // native button click, never a jump
  });
  const put=(el,value)=>{if(el.textContent!==value)el.textContent=value;};
  function draw({name,stage='',html='',note='',hintLabel='',logLabel='Mission log'}){
    put(title,name);
    put(step,stage);step.hidden=!stage;
    if(objective.innerHTML!==html)objective.innerHTML=html; // trusted authored objective markup from storyMissions
    put(meta,note);meta.hidden=!note;
    const restoreFocus=!hintLabel&&document.activeElement===hint;
    put(hint,hintLabel);hint.hidden=!hintLabel;
    if(restoreFocus)log.focus();
    put(log,logLabel);
  }
  function fromPad(){
    if(!obj.classList.contains('on')||expanded){showLog();return;}
    // LB can reveal the objective without pulling the player into a menu.
    // Pressing again opens the existing controller-navigable log/hints.
    setExpanded(true);
  }
  return {obj,draw,fromPad};
}
