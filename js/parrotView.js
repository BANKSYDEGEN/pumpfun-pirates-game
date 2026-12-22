import * as T from 'three';
import { gfxFlags } from './phoneMode.js';
import { createFlightParrot, colorParrot, animateParrot, perchParrot, parrotPreviewEl, releaseParrotPreviews } from './parrotFlight.js';
// Presentation only: purchase and level gates are unchanged.
export const PARROT_COLORS = [
  ['parrot_green','Default',0,'#3fd16a'], ['parrot_red','Red',1,'#e8231d'],
  ['parrot_blue','Blue',2,'#1e74e8'], ['parrot_cockatoo','White',4,'#f6f4ee'],
  ['parrot_black','Black',6,'#383842'], ['parrot_gold','Gold',8,'#ffc21f'],
  ['parrot_diamond','Diamond',10,'#bfe8ff'],
];
import { parrotBoost } from './boosts.js';
import { formatGoldAmount as money } from './goldFormat.js';

export const escapeText = x => String(x ?? '').replace(/[&<>"']/g, c=>'&#'+c.charCodeAt(0)+';');
const palette = id => PARROT_COLORS.find(p=>p[0]===id) || PARROT_COLORS[0];
export const colorName = id=>palette(id)[1];
const percent = n=> n ? '+'+Math.round(n*1000)/10+'%' : '—';
const labels=[['goldFind','Booty find',0],['digLuck','Dig luck',3],['sell','Vendor sales',6],['swordHit','Sword & musket hit',10]];
export function perks(lv, shop=false) {
  const a=parrotBoost(lv), next=shop?10:Math.min(10,lv+1), b=parrotBoost(next);
  return `<div class="av-stats"><div><span>Equipped perks</span><span>LV ${lv}</span>${lv<10?'<span>LV '+next+'</span>':''}</div>${
    labels.map(([key,label,start])=>`<div><span>${label}</span><span>${a[key]?percent(a[key]):'LV '+start}</span>${lv<10?'<strong>'+percent(b[key])+'</strong>':''}</div>`).join('')
  }</div>`;
}
export function swatches(id, allowed=null) {
  return `<div class="av-line"><b>Plumage</b><span>${colorName(id)}</span></div>
    <div class="av-swatches" role="group" aria-label="Plumage">${PARROT_COLORS.map(([key,label,need,color])=>`<button type="button" data-paint="${key}" aria-label="${label}${need ? ' · level '+need : ''}" title="${label}${need ? ' · level '+need : ''}" ${allowed && !allowed.includes(key) ? 'disabled data-lock="'+need+'"' : ''} aria-pressed="${id===key}" style="--tone:${color}"></button>`).join('')}</div>`;
}
const quill=`<svg width="30" height="35" viewBox="0 0 32 38" aria-hidden="true" fill="currentColor"><path d="M4 29Q1 18 9 10l2 6 1-9Q20 1 30 2l-1 9-8 4 7-1q-1 7-7 10l-6-1 3 3-10 3L25 7 5 34H1z"/></svg>`;
const horizon=`<svg viewBox="0 0 400 180" preserveAspectRatio="none" aria-hidden="true"><path fill="#427477" d="M0 80 43 65 99 98 131 111 235 112 279 94 318 90 369 44 400 52V180H0Z"/><path fill="#285b60" d="M0 64 35 75 62 85 79 104 116 115H235L290 109 328 99 364 69 400 63V180H0Z"/><path fill="#194750" d="m0 86 33 3 33 21 62 9h186l86-34v96H0Z"/><path fill="#153c45" d="M0 116h400v64H0z"/><path d="M0 121h87m-64 7h119m98-7h102m-66 10h124m-245-7h57m-90 10h78m-12 8h104m-34 10h47m24-11h66m-380-4h35" stroke="#e6cc8a" opacity=".28"/></svg>`;
const dial=`<svg viewBox="-180 -180 360 360" aria-hidden="true" fill="none" stroke="currentColor"><circle r="149"/><circle r="143" stroke-width="6" stroke-dasharray="1 6.488"/><circle r="128" stroke-dasharray="3 6"/>${Array.from({length:8},(_,i)=>`<path transform="rotate(${i*45})" d="M-6 -145 0 -166 6 -145 0 -135Z M0 -139V-151"/>`).join('')}</svg>`;
export function frame(root,title,close) {
  if(!document.getElementById('av-style')){
    const link=document.createElement('link');link.id='av-style';link.rel='stylesheet';link.href=new URL('../css/parrotView.css',import.meta.url).href;document.head.append(link);
  }
  const box=document.createElement('section');box.className='av-box';
  box.innerHTML=`<div class="av-head">${quill}<h2>${title}</h2><span class="av-balance"></span><button type="button" class="av-close" aria-label="Close">×</button></div>
  <div class="av-body"><div class="av-scene"><div class="av-dial">${dial}</div><div class="av-sea">${horizon}</div>
    <div class="av-frame" aria-label="Macaw preview. Drag to rotate." role="img"></div>
    <div class="av-modes"><button data-mode="fly">Flight</button><button data-mode="rest">Perch</button></div></div>
    <div class="av-info"><div class="av-data"></div><div class="av-notice" role="status" aria-live="polite"></div></div></div>`;
  root.append(box);
  const q=s=>box.querySelector(s), viewport=q('.av-frame');
  q('.av-close').onclick=close;
  const view=viewer(viewport);
  box.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>view.mode(b.dataset.mode));
  view.mode(title==='Pet Store'?'fly':'rest');
  box.addEventListener('keydown',e=>{
    if(e.key!=='Tab')return;
    const controls=[...box.querySelectorAll('button:not(:disabled),input,select')].filter(n=>n.offsetWidth);
    if(e.shiftKey&&document.activeElement===controls[0]){e.preventDefault();controls.at(-1)?.focus();}
    else if(!e.shiftKey&&document.activeElement===controls.at(-1)){e.preventDefault();controls[0]?.focus();}
  });
  q('.av-close').focus({preventScroll:true});
  return {box,q,view,body:q('.av-data'),status:s=>{q('.av-notice').textContent=s;},
    balance:g=>{q('.av-balance').textContent=Number.isFinite(g)?money(g)+' Booty':'—';},
    remove(){view.dispose();box.remove();}};
}

// A single capped renderer for the selected bird, never one context per card.
function viewer(host) {
  let dead=false, r, scene, cam, bird, bar, flying=true, angle=-.61, color='', drag=null, last=-100, raf=0, start=performance.now(), fallback=false;
  const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  function showFallback(){
    if(dead)return;
    fallback=true; releaseParrotPreviews(host);host.replaceChildren(parrotPreviewEl(color));
    host.parentNode.querySelector('.av-modes').hidden=true;
  }
  const draw=(now)=>{
    if(dead||fallback||!bird||!r)return;
    const t=reduced ? .42 : (now-start)/1000;
    if(!reduced && !fallback)raf=requestAnimationFrame(draw);
    if(document.hidden||(!reduced&&now-last<40))return;
    last=now;
    const w=host.clientWidth,h=host.clientHeight;
    if(!w||!h)return;
    const dpr=Math.min(window.devicePixelRatio||1,1.65,640/Math.max(w,h));
    const W=Math.round(w*dpr),H=Math.round(h*dpr);
    if(r.domElement.width!==W||r.domElement.height!==H)r.setSize(W,H,false);
    const span=flying?Math.max(.64,1.17*h/w):Math.max(.84,.85*h/w);
    cam.left=-span*w/h/2;cam.right=-cam.left;cam.top=span/2;cam.bottom=-cam.top;cam.updateProjectionMatrix();
    const yaw=angle+(reduced?0:.115*Math.sin(t*.82));
    if(flying) {
      const glide=reduced?1:T.MathUtils.smoothstep(Math.cos(t*2.1),-.42,.3);
      bird.rotation.set(.015,yaw,.11*Math.sin(t*1.7),'YXZ');
      bird.position.y=.008+.024*Math.cos(t*2)+.008*(1-glide)*Math.sin(t*17);
      animateParrot(bird,t,{phase:t*17,glide,bank:.18*Math.sin(t*1.7),drive:.86});
    } else {
      perchParrot(bird,t,2.35);bird.rotation.y+=yaw-Math.PI/2;
      bird.position.y=.078;
      bar.rotation.y=bird.rotation.y;bar.position.y=-.104;
    }
    bar.visible=!flying;
    r.render(scene,cam);
  };
  function redraw(){if(reduced)draw(performance.now());}
  async function init(){
    try{
      if(gfxFlags.compact){showFallback();return;}
      const model=await createFlightParrot(color);
      if(dead){model.userData.dispose();return;}
      bird=model;colorParrot(bird,color);
      r=new T.WebGLRenderer({antialias:true,alpha:true,powerPreference:'low-power'});
      r.domElement.addEventListener('webglcontextlost',()=>{if(!dead){cancelAnimationFrame(raf);showFallback();}});
      scene=new T.Scene();cam=new T.OrthographicCamera(-1,1,1,-1,.01,20);
      cam.position.set(0,.93,3);cam.lookAt(0,0,0);
      const sun=new T.DirectionalLight(0xfff1da,2.25),rim=new T.DirectionalLight(0xb6f6ff,1.35);
      sun.position.set(-2,3,3);rim.position.set(1,2,-3);
      bar=new T.Mesh(new T.CylinderGeometry(.016,.022,.63,16).rotateZ(Math.PI/2),new T.MeshStandardMaterial({color:0xa06d3c,roughness:.72}));
      scene.add(bird,bar,sun,rim,new T.HemisphereLight(0xf0fdff,0xffddcc,1.96));
      host.replaceChildren(r.domElement);draw(performance.now());
    }catch{showFallback();}
  }
  host.onpointerdown=e=>{drag=e.clientX;host.setPointerCapture?.(e.pointerId);};
  host.onpointermove=e=>{if(drag===null)return;angle+=(e.clientX-drag)*.014;drag=e.clientX;redraw();};
  host.onpointerup=host.onpointercancel=host.onlostpointercapture=()=>{drag=null;};
  return {
    paint(id){const first=!color;color=palette(id)[0];if(first)init();else if(fallback)showFallback();else if(bird){colorParrot(bird,color);redraw();}},
    mode(mode){flying=mode==='fly';for(const el of host.parentNode.querySelectorAll('[data-mode]'))el.setAttribute('aria-pressed',String(el.dataset.mode===mode));redraw();},
    dispose(){dead=true;cancelAnimationFrame(raf);releaseParrotPreviews(host);bird?.userData.dispose();bar?.geometry.dispose();bar?.material.dispose();r?.dispose();r?.forceContextLoss();}
  };
}

export function createPetCounter(root, {close,retry,purchase}) {
  const ui=frame(root,'Pet Store',close);
  let color=PARROT_COLORS[0][0], state=null,failed=false, price=0, confirm=false, busy=false, dead=false;
  function draw(){
    if(dead)return;
    const scroll=ui.q(".av-fields")?.scrollTop||0;
    const due=state?.owner?0:price, short=state?Math.max(0,due-state.gold):0;
    ui.balance(state?.gold);ui.view.paint(color);
    ui.body.innerHTML=`<div class="av-fields"><span class="av-kicker">Flying companion</span><h3>${colorName(color)} macaw</h3>
      <p>The store sells the default green macaw. Other colors shown here are previews, unlocked by leveling your bird at the ship’s cage.</p>
      ${swatches(color)}${perks(0,true)}</div>
      <div class="av-cta">${confirm?`<p>${money(state.gold)} − ${money(due)} = ${money(state.gold-due)} Booty left</p><div class="av-actions"><button data-cancel>Back</button><button class="av-primary" data-buy>Confirm green macaw</button></div>`:
        `<button class="av-primary" data-buy ${!state||short?'disabled':''}>${state?'Buy green macaw · '+money(due)+' Booty':'Checking balance…'}</button>${failed?'<button data-retry>Retry balance</button>':''}`}
      </div>`;
    ui.q('.av-fields').scrollTop=scroll;
    if(busy){ui.body.querySelectorAll('button').forEach(b=>b.disabled=true);ui.q('[data-buy]').textContent='Buying…';}
    ui.status(failed?'Could not load your Booty balance.':short?'You need '+money(short)+' more Booty.':confirm?'Adds one green macaw to your inventory.':'');
  }
  function cancelReview(){
    if(!confirm||busy||dead)return false;
    confirm=false;draw();
    (ui.q('[data-buy]:not(:disabled)')||ui.q('.av-close'))?.focus({preventScroll:true});
    return true;
  }
  ui.body.onclick=async e=>{
    const b=e.target.closest('button');if(!b||b.disabled||busy)return;
    if(b.dataset.paint){confirm=false;color=b.dataset.paint;draw();ui.q('[data-paint="'+color+'"]').focus({preventScroll:true});}
    else if(b.hasAttribute('data-retry'))retry();
    else if(b.hasAttribute('data-cancel'))cancelReview();
    else if(b.hasAttribute('data-buy')&&state){
      if(!confirm){confirm=true;draw();ui.q('[data-cancel]').focus({preventScroll:true});return;}
      busy=true;draw();
      let r;try{r=await purchase();}catch{}
      if(r?.ok)window.dispatchEvent(new CustomEvent('pfp-parrot-cage-sync'));
      if(dead)return;
      busy=false;confirm=false;
      if(r?.state)state=r.state;else state=null;
      draw();
      ui.status(r?.ok?'Added to inventory. Equip your macaw there or at the cage.':r?.error||'Check your inventory before trying again.');
      if(!state)retry();
    }
  };
  return {cancelReview,update(st,err,cost){if(!busy){state=st;failed=err;price=cost;draw();}},remove(){dead=true;ui.remove();}};
}
