import { PEOPLE, answer, bulletin, relationship, topicOf } from './people.js';

const style=`
#npc-talk,#npc-talk *{box-sizing:border-box}
#npc-talk{position:fixed;inset:0;z-index:240;display:flex;align-items:flex-end;justify-content:center;padding:14px 12px calc(18px + env(safe-area-inset-bottom,0px));background:linear-gradient(0deg,#071417ba,transparent 85%);pointer-events:auto;touch-action:auto;color:#fff1ce;text-align:left;font:15px/1.4 system-ui,sans-serif}
#npc-talk section{width:min(560px,100%);border:1px solid #d4aa64;border-radius:15px;background:linear-gradient(145deg,#193438fa,#0a1b20fc);box-shadow:0 10px 40px #0008,inset 0 0 0 4px #132125;padding:17px 19px;max-height:calc(100% - 4px);overflow:auto;overscroll-behavior:contain;touch-action:pan-y}
#npc-talk header,#npc-talk footer,#npc-talk form,#npc-talk nav{display:flex;gap:7px;align-items:center;flex-wrap:wrap}
#npc-talk header{justify-content:space-between;flex-wrap:nowrap;border-bottom:1px solid #e2bd783b;padding-bottom:9px}
#npc-talk strong{font:700 25px/1.1 Georgia,serif;color:#ffdda1}
#npc-talk small{font:650 10px/1.5 system-ui,sans-serif;color:#a2cfbf;letter-spacing:.1em;text-transform:uppercase}
#npc-talk p{font:18px/1.4 Georgia,serif;overflow-wrap:anywhere;margin:13px 0;color:#fcf0d3;white-space:normal}
#npc-talk button,#npc-talk input{font:600 13px/1.15 system-ui,sans-serif;cursor:pointer;color:#fff0cd;background:#1d3c40;border:1px solid #8eacaa7d;border-radius:8px;min-height:40px;padding:9px 11px;appearance:none;box-shadow:none;text-shadow:none;touch-action:manipulation;text-transform:none;letter-spacing:normal;position:static}
#npc-talk button:hover,#npc-talk button:focus-visible,#npc-talk input:focus-visible,#npc-talk .pad-focus{outline:2px solid #ffe5ac;outline-offset:1px;background:#32545b}
#npc-talk button.main{background:#f0be6c;color:#271e16;border-color:#ffdc95}
#npc-talk button[aria-pressed=true]{background:#9d482a}
#npc-talk button:disabled{opacity:.65;cursor:wait}
#npc-talk form{margin:10px 0 8px;flex-wrap:nowrap}
#npc-talk input{min-width:0;width:0;flex:1;cursor:text;font-size:16px;font-weight:400;background:#09191c;color:white;user-select:text;touch-action:auto}
#npc-talk input::placeholder{color:#afc2bd}
#npc-talk [data-hint]{font:12px/1.35 system-ui,sans-serif;color:#b6cfca;letter-spacing:0;text-transform:none}
#npc-talk footer{margin-top:7px;font-size:12px;color:#ffd78c}
#npc-talk [data-job]{flex:1 1 120px}
#npc-talk [hidden]{display:none!important}
@media(max-height:510px){#npc-talk{padding:4px;align-items:center}#npc-talk section{max-width:650px;padding:10px 12px}#npc-talk p{font-size:16px;margin:7px 0}#npc-talk button{min-height:35px;padding:7px 10px}#npc-talk header{padding-bottom:5px}#npc-talk form{margin:7px 0}#npc-talk strong{font-size:20px}}
@media(max-width:440px){#npc-talk section{padding:14px}#npc-talk button{padding:9px}#npc-talk form,#npc-talk nav{gap:5px}#npc-talk header button{min-height:38px}}
`;
const card=`<section><header><div><strong id="npc-name"></strong><br><small data-role></small></div>
<button type="button" data-read>Listen</button><button type="button" data-close aria-label="End conversation">Leave</button></header>
<p aria-live="polite"></p><nav aria-label="What to ask"><button type="button" data-ask="rumor" autofocus>Any news?</button>
<button type="button" data-ask="treasure">Treasure</button><button type="button" data-ask="pilly">Pilly</button>
<button type="button" data-ask="memory">Remember me?</button><button type="button" data-ask="peace">Make peace</button></nav>
<form><input aria-label="Ask a question" maxlength="180" autocomplete="off" placeholder="Ask a question…"><button type="button" data-mic title="Use browser speech recognition (may use an online speech service)">Mic</button>
<button type="submit" class="main">Ask</button></form>
<small data-hint aria-live="polite"></small><footer><span data-job></span><button type="button" data-cancel>Abandon</button><button type="button" class="main" data-take></button></footer></section>`;

export function createConversation({book,call,conditions,onClose}){
  let el=null,id='',ref=null,focus=null,utter=null,rec=null,serial=0,previous='',pending=false,timeout;
  const $=q=>el.querySelector(q);
  const Voice=globalThis.SpeechRecognition||globalThis.webkitSpeechRecognition;
  const context=()=>{
    const c=conditions();return {...c,news:bulletin(c.ms,c.storm,id),job:book().current()};
  };
  function stopSpeaking(){
    if(utter){globalThis.speechSynthesis?.cancel();utter=null;}
  }
  function endRecording(){
    if(rec){const r=rec;rec=null;r.onresult=r.onend=r.onerror=null;try{r.abort();}catch{}}
    if(el){$('[data-mic]').textContent='Mic';$('[data-mic]').setAttribute('aria-pressed','false');}
  }
  function close(){
    if(!el)return;
    ++serial;clearTimeout(timeout);stopSpeaking();endRecording();
    window.removeEventListener('keydown',keys,true);
    window.removeEventListener('blur',endRecording);
    el.remove();el=null;onClose?.(ref);ref=null;id='';previous='';pending=false;
    if(focus?.isConnected)focus.focus?.({preventScroll:true});focus=null;
  }
  function keys(e){
    if(!el||document.querySelector('#pad-kb:not([hidden])')?.offsetWidth)return;
    if(e.key==='Escape'||e.code==='Escape'){e.stopImmediatePropagation();e.preventDefault();close();return;}
    if(e.key==='Tab'){
      const a=[...el.querySelectorAll('input,button')].filter(b=>!b.disabled&&!b.hidden);
      const i=a.indexOf(document.activeElement),to=(i+(e.shiftKey?-1:1)+a.length)%a.length;
      e.preventDefault();a[to]?.focus();
    }
    e.stopImmediatePropagation();
  }
  function info(s){if(el)$('[data-hint]').textContent=s;}
  function sync(){
    const c=PEOPLE.get(id),m=book().get(id),{job,deliveries,ms,news}=context();
    $('[data-role]').textContent=(c.place||c.role)+'  ·  '+relationship(m);
    $('[data-ask=peace]').hidden=!m.grudge;
    const done=book().done(ms),dest=job&&PEOPLE.get(job.to);
    $('footer').hidden=!deliveries;
    $('[data-job]').textContent=job?'Deliver '+job.item+' to '+dest.name+' · '+dest.role:
      done?'Favor delivered. Check back with the next tide.':news.title+' · '+news.why;
    $('[data-take]').hidden=job?job.to!==id:done;
    $('[data-take]').textContent=job?'Deliver':'Take favor';
    $('[data-cancel]').hidden=!job;
  }
  function say(text,hint=''){
    if(!el)return;
    stopSpeaking();$('p').textContent=text;info(hint||(call?'Quick replies are local. Ask sends text for an AI reply.':'Local dialogue · Ask about the island, fishing, Pilly or work. Mic may use your browser’s speech service.'));sync();
  }
  function cancelRequest(){
    ++serial;clearTimeout(timeout);pending=false;
    if(el)$('[type=submit]').disabled=false;
  }
  function local(topic){
    cancelRequest();endRecording();
    const reply=answer(id,topic,book().get(id),context());
    book().record(id,topic);say(reply);previous='';
  }
  async function ask(e){
    e.preventDefault();
    const question=$('input').value.trim().slice(0,180);
    if(!question||pending)return;
    $('input').value='';endRecording();stopSpeaking();
    const topic=topicOf(question),m=book().get(id),c=context();
    const fallback=answer(id,topic,m,c);
    book().record(id,topic);sync();
    if(!call||topic==='peace'||topic==='memory'){say(fallback,'Local reply · no message sent');return;}
    const ticket=++serial;
    pending=true;$('[type=submit]').disabled=true;info('Waiting for '+PEOPLE.get(id).name+'…');
    let r;
    try{
      r=await Promise.race([call('npc_talk',{npc:id,question,previous,topic,
        hour:Math.floor(c.hour),storm:!!c.storm,story:!!c.story,
        visits:m.visits,favors:m.favors,grudge:m.grudge,delivery:c.job?.to||''}),
        new Promise(resolve=>{timeout=setTimeout(()=>resolve(null),6800);})]);
    }catch{}
    if(!el||ticket!==serial)return;
    cancelRequest();
    const text=r?.ok&&typeof r.reply==='string'?r.reply.trim().slice(0,340):'';
    say(text||fallback,text?'AI reply':'Local reply · AI unavailable');
    previous=(question+' / '+(text||fallback)).slice(0,300);
  }
  function listen(){
    if(utter){stopSpeaking();return;}
    endRecording();utter=new SpeechSynthesisUtterance($('p').textContent);
    utter.lang='en-US';utter.rate=.94;utter.pitch=PEOPLE.get(id).female?1.04:.89;
    utter.onend=utter.onerror=()=>{utter=null;};speechSynthesis.speak(utter);
  }
  function mic(){
    if(rec){endRecording();info('Microphone off.');return;}
    stopSpeaking();
    try{
      rec=new Voice();rec.lang='en-US';rec.continuous=false;rec.interimResults=false;
      rec.onresult=e=>{if(!el)return;$('input').value=(e.results[0][0].transcript||'').slice(0,180);info('Review your words, then press Ask.');};
      rec.onerror=()=>{info('Microphone unavailable. Type your question instead.');endRecording();};
      rec.onend=()=>endRecording();rec.start();
      $('[data-mic]').textContent='Stop';$('[data-mic]').setAttribute('aria-pressed','true');info('Listening…');
    }catch{endRecording();info('Microphone unavailable. You can still type.');}
  }
  function show(who,target){
    if(!PEOPLE.has(who))return;
    close();id=who;ref=target;focus=document.activeElement;
    if(!document.getElementById('npc-talk-style')){
      const css=document.createElement('style');css.id='npc-talk-style';css.textContent=style;document.head.append(css);
    }
    if(document.pointerLockElement)document.exitPointerLock?.();
    el=document.createElement('div');el.id='npc-talk';el.setAttribute('role','dialog');
    el.setAttribute('aria-modal','true');el.setAttribute('aria-labelledby','npc-name');
    el.innerHTML=card;document.body.append(el);
    $('#npc-name').textContent=PEOPLE.get(id).name;
    for(const b of el.querySelectorAll('[data-ask]'))b.onclick=()=>local(b.dataset.ask);
    $('[data-read]').hidden=!globalThis.speechSynthesis||!globalThis.SpeechSynthesisUtterance;
    $('[data-read]').onclick=listen;
    $('[data-close]').onclick=close;
    $('[data-mic]').hidden=!Voice;$('[data-mic]').onclick=mic;
    $('form').onsubmit=ask;
    $('[data-take]').onclick=()=>{
      cancelRequest();const c=context();
      if(c.job&&book().hand(id,c.ms)){say('Just in time, Captain. The next good tip I hear is yours.','Favor delivered · trust earned');return;}
      const j=book().take(id,c.ms,c.storm);
      if(j)say('Carry '+j.item+' to '+PEOPLE.get(j.to).name+' at '+PEOPLE.get(j.to).role+'. Choose Chat when you get there.','Favor accepted');
      else sync();
    };
    $('[data-cancel]').onclick=()=>{cancelRequest();book().cancel();say('I’ll find another hand for the job.','Favor abandoned');};
    for(const n of ['pointerdown','pointerup','click','touchstart','touchend'])el.addEventListener(n,e=>e.stopPropagation());
    window.addEventListener('keydown',keys,true);window.addEventListener('blur',endRecording);
    const m=book().record(id,'visit'),c=context();
    say(c.job?.to===id?answer(id,'job',m,c):answer(id,'greet',m,c));
    $('[data-ask=rumor]').focus({preventScroll:true});
  }
  return {show,close,get open(){return !!el;},get id(){return id;},get ref(){return ref;}};
}
