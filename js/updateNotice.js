// A pinned release stays coherent while a sailor plays. Only an explicit
// fresh-title request may ask a verified waiting worker to take over; the
// worker must confirm this is the sole window in its scope.
import {BUILD_VERSION} from './buildVersion.js';
let locked=false;
export const updateLaunchBlocked=()=>locked;

export function watchReleaseUpdate(reg,{canUpdate=()=>false}={}){
  if(!reg||!navigator.serviceWorker)return;
  let timer=0, box,button,check,note,cover, titlePanel,oldInert=false,requestId=0, replyTimer=0;
  const stopEvent=e=>{if(locked){e.preventDefault();e.stopImmediatePropagation();}};
  function mount(){
    if(box)return;
    const enter=document.getElementById('btn-pvp'),row=enter?.closest('.start-row')||enter;
    if(!row)return;
    box=document.createElement('div');box.id='pfp-release-update';box.hidden=true;
    Object.assign(box.style,{margin:'6px auto',width:'min(100%,340px)',textAlign:'center',color:'#f8d89c',font:'600 12px/1.3 system-ui,sans-serif'});
    button=document.createElement('button');button.type='button';button.textContent='Update ready · Reload game';
    Object.assign(button.style,{font:'700 12px/1.3 system-ui,sans-serif',minHeight:'44px',padding:'6px 12px',background:'#162b36',color:'#f8d89c',border:'1px solid #d8b274',borderRadius:'8px',cursor:'pointer'});
    note=document.createElement('p');note.setAttribute('role','status');note.style.margin='4px 0';
    check=document.createElement('button');check.type='button';check.textContent='Check for game updates';
    Object.assign(check.style,{font:'600 12px/1.3 system-ui,sans-serif',minHeight:'44px',padding:'5px 12px',background:'transparent',color:'#f8d89c',border:'1px solid #806940',borderRadius:'8px',cursor:'pointer'});
    check.addEventListener('click',()=>{if(!locked&&canUpdate())location.assign('./update.html?nocache=1&pfpCheck='+Date.now().toString(36));});
    box.append(button,check,note);row.after(box);
    button.addEventListener('click',request);
  }
  function refresh(){
    const waiting=reg.waiting;
    mount();
    if(waiting){if(!timer)timer=setInterval(refresh,1000);}
    else if(timer){clearInterval(timer);timer=0;}
    if(box){box.hidden=locked||!canUpdate();button.hidden=!waiting;check.hidden=!!waiting;}
  }
  function coverText(text){
    if(!cover){
      cover=document.createElement('section');cover.id='pfp-update-lock';cover.setAttribute('role','status');
      Object.assign(cover.style,{position:'fixed',inset:'0',display:'grid',placeItems:'center',zIndex:'2147483000',background:'#06111ad9',padding:'18px',font:'600 15px/1.5 system-ui,sans-serif',color:'#ffe6b6',textAlign:'center'});
      const card=document.createElement('div');Object.assign(card.style,{width:'min(100%,370px)',boxSizing:'border-box',padding:'22px',border:'1px solid #cca86e',borderRadius:'12px',background:'#14232c'});
      cover.append(card);document.body.append(cover);
      titlePanel=document.querySelector('#title > .panel');
      if(titlePanel){oldInert=titlePanel.inert;titlePanel.inert=true;}
      document.addEventListener('click',stopEvent,true);
      document.addEventListener('keydown',stopEvent,true);
    }
    cover.firstElementChild.textContent=text;
  }
  function unlock(reason){
    locked=false;clearTimeout(replyTimer);cover?.remove();cover=null;
    if(titlePanel)titlePanel.inert=oldInert;
    document.removeEventListener('click',stopEvent,true);document.removeEventListener('keydown',stopEvent,true);
    if(note)note.textContent=reason||'';
    refresh();button?.focus({preventScroll:true});
  }
  function request(){
    const worker=reg.waiting;
    if(locked||!worker||!canUpdate())return;
    // Lock first; no Enter, Spectate, gamepad launch or account form can be
    // started while a cache transition is uncertain.
    locked=true;const id=++requestId;refresh();
    coverText('Checking that every other game window is closed…');
    const channel=new MessageChannel(),deadline=Date.now()+6000;
    channel.port1.onmessage=e=>{
      if(id!==requestId||!locked)return;
      const result=e.data;
      if(result?.type!=='PFP_RELEASE_UPDATE_RESULT')return;
      clearTimeout(replyTimer);channel.port1.close();
      if(result.ok===true){coverText('Update verified. Reloading to the new game version…');replyTimer=setTimeout(()=>{if(locked)coverText('Update is still waiting. Close this game window and reopen it to continue.');},15000);return;}
      unlock(result.reason==='other_windows'?'Close your other game tabs or installed game windows, then try again.':'Could not switch releases yet. Close all game windows and reopen to update.');
    };
    replyTimer=setTimeout(()=>{
      if(id!==requestId||!locked)return;
      channel.port1.close();
      // An activation request may still be underway. Never unlock into
      // gameplay on an ambiguous timeout. Closing the tab remains safe.
      coverText('Update is waiting. Close this game window and reopen it to continue.');
    },10000);
    try{worker.postMessage({type:'PFP_RELEASE_UPDATE',current:BUILD_VERSION,deadline},[channel.port2]);}
    catch{channel.port1.close();unlock('Could not request the update. Close all game windows and reopen.');}
  }
  navigator.serviceWorker.addEventListener('controllerchange',()=>{
    // No automatic reload on first install, idle title, account form or live
    // gameplay. The only reload is the explicit locked fresh-title handoff.
    if(!locked)return;
    clearTimeout(replyTimer);++requestId;coverText('New version active. Verifying…');
    const recovery=new URL('update.html',location.href);
    recovery.searchParams.set('nocache','1');recovery.searchParams.set('autocheck','1');
    recovery.searchParams.set('pfpCheck',Date.now().toString(36));
    location.replace(recovery.href);
  });
  const observe=worker=>worker?.addEventListener('statechange',refresh);
  reg.addEventListener('updatefound',()=>{observe(reg.installing);refresh();});
  observe(reg.installing);observe(reg.waiting);
  document.addEventListener('visibilitychange',refresh);
  if(typeof MutationObserver!=='undefined')new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['data-arrival']});
  refresh();
}
