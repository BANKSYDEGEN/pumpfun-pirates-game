// Two non-wagering tavern games. A replay contains only die faces / bank actions
// or one new note per phrase. No currency, XP, inventory or remote HTML.
const GAME_NAMES={dice:'Corsair Dice',echo:'Tankard Echo'};
const GOAL=30,MAX=64,SONG=12;
const PIP=[[0,0],[-1,-1],[1,1],[-1,1],[1,-1],[-1,0],[1,0]];
const FACES=[[0],[1,2],[1,0,2],[1,2,3,4],[1,2,0,3,4],[1,2,3,4,5,6]];
const NOTES=['Anchor','Star','Wheel','Wave'];
const rnd=n=>Math.floor(Math.random()*n);
const html=s=>String(s).replace(/[&<>"']/g,v=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[v]));
const clean=s=>String(s||'Pirate').replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,21)||'Pirate';
const die=(face=5)=>'<div class="die" aria-label="Die showing '+face+'">'+FACES[face-1].map(i=>'<i style="--x:'+PIP[i][0]+';--y:'+PIP[i][1]+'"></i>').join('')+'</div>';
const symbols=[
 '<circle cx="0" cy="-9" r="3"/><path d="M0 -6V12M-7 -3H7M-10 3Q-8 10 0 12Q8 10 10 3M-11 7L-10 3L-6 4M11 7L10 3L6 4"/>',
 '<path d="M0 -13L3 -3L12 0L3 3L0 13L-3 3L-12 0L-3 -3Z"/><path d="M-7 -8L-4 -5M7 -8L4 -5M-7 8L-4 5M7 8L4 5"/>',
 '<circle r="9"/><circle r="2"/>'+Array.from({length:8},(_,i)=>'<path transform="rotate('+i*45+')" d="M0 -2V-12"/>').join(''),
 '<path d="M-11 -6Q-6 -11 0 -6T11 -6M-11 0Q-6 -5 0 0T11 0M-11 6Q-6 1 0 6T11 6"/>'
];
function tank(n,prefix){
 const id=prefix+n, shade=['#a04631','#157870','#2a628e','#8d4a87'][n],ref='url(#a'+id+')';
 return `<svg class="mug" viewBox="0 0 108 118" aria-hidden="true">
 <defs>
 <linearGradient id="a${id}"><stop stop-color="#9b5d2c"/><stop offset=".11" stop-color="#f8c66a"/><stop offset=".37" stop-color="#ae713b"/><stop offset=".64" stop-color="#ffdf94"/><stop offset="1" stop-color="#9e672c"/></linearGradient>
 <linearGradient id="b${id}"><stop stop-color="#381d13"/><stop offset=".18" stop-color="#a55d2e"/><stop offset=".42" stop-color="#8e4721"/><stop offset=".73" stop-color="#b97239"/><stop offset="1" stop-color="#421c0e"/></linearGradient>
 </defs>
 <path d="M75 35Q105 24 99 56Q96 83 74 84" fill="none" stroke="#412310" stroke-width="14"/>
 <path d="M75 35Q105 24 99 56Q96 83 74 84" fill="none" stroke="${ref}" stroke-width="10"/>
 <path d="M13 22L8 99Q47 112 84 99L79 22Z" stroke="#371c0d" stroke-width="2" fill="url(#b${id})"/>
 ${Array.from({length:5},(_,i)=>'<path stroke="#4a280f" stroke-width="1.7" d="M'+(19+i*14)+' 28l'+((i-2)*1.8)+' 70"/>').join('')}
 ${[0,66].map((y,k)=>'<path transform="translate(0 '+y+') scale('+(k?'1.11 1':'1')+') translate('+(k?'-4.5':'0')+' 0)" d="M12 23Q46 31 80 23L81 35Q46 44 11 35Z" fill="'+ref+'" stroke="#5b3916"/><g transform="translate(0 '+y+')" fill="#5b3513"><circle cx="19" cy="30" r="1.75"/><circle cx="73" cy="30" r="1.75"/></g>').join('')}
 <ellipse cx="46" cy="21" rx="34" ry="7" stroke="${ref}" stroke-width="3" fill="#703413"/>
 <path d="M14 21Q9 10 23 11Q28 3 40 8Q47 1 59 8Q76 6 77 19L78 25Q74 31 66 24Q56 27 54 38Q48 42 47 31Q47 23 38 25Q33 26 30 31Q24 35 22 24Z" fill="#ffe8b6"/>
 <circle cx="46" cy="63" r="22" fill="${ref}" stroke="#513019"/><circle cx="46" cy="63" r="18.5" fill="${shade}" stroke="#613315"/>
 <g transform="translate(46 63)" fill="none" stroke="#fff0c2" stroke-width="2.15" stroke-linecap="round" stroke-linejoin="round">${symbols[n]}</g>
 </svg>`;
}

const skin=`
:host{--gold:#f2cd83;--cream:#fff1cf;--mint:#9ae0ce;--line:#e4c48646;--bg:#071d25;--wood:repeating-linear-gradient(3deg,#1b0e050f 0px,transparent 2px 5px,#ffc37709 7px 8px,#1b0e050f 10px),repeating-linear-gradient(0deg,#2e180e 0 2px,#78472c 3px,#62331e 12px,#522914 58px,#804725 60px);font:15px system-ui,sans-serif;line-height:1.35;color:var(--cream)}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent;user-select:none}
[hidden]{display:none!important}button{font:inherit;line-height:1.2;font-weight:650;cursor:pointer;color:inherit;touch-action:manipulation;border-radius:8px;background:#fffbeb0b;border:1px solid var(--line);padding:12px 16px;transition:transform .13s,background .13s;min-height:43px}
button:not(:disabled):hover{background:#ffebb51a;border-color:var(--gold)}button:not(:disabled):active{transform:translateY(2px)}
button:disabled{opacity:.46;cursor:default}button:focus-visible{outline:2px solid var(--mint);outline-offset:3px}
button.primary{background:linear-gradient(#ffe4aa,#edbc6d);color:#332310;box-shadow:inset 0 -2px #9d622c48;border-color:#ffeab2}
button.primary:hover:not(:disabled){background:#ffeac2}
.shade,.request{pointer-events:auto;position:fixed;z-index:2147483450}
.shade{inset:0;background:#001019a3;backdrop-filter:blur(5px);display:grid;place-items:center;overscroll-behavior:contain;touch-action:pan-y;padding:8px}
.panel:focus{outline:none}
.panel,.request{background:radial-gradient(ellipse at 50% 0,#194450,transparent 65%),linear-gradient(145deg,#092631,var(--bg));border:1px solid #dca76b96;border-radius:20px;box-shadow:0 20px 70px #0009,inset 0 0 0 4px #061e26,inset 0 0 0 5px #ecc57829;text-align:center}
.request{bottom:max(16px,env(safe-area-inset-bottom));right:12px;max-width:min(360px,94vw);padding:19px 21px}
.request p{margin:5px 0 12px}.request strong{color:var(--gold)}.request button{padding:8px 15px;font-size:14px}
.panel{position:relative;width:min(575px,calc(100vw - 16px));max-height:calc(100dvh - 16px);overflow-y:auto;padding:25px 27px 23px;touch-action:pan-y}
h2{font:normal clamp(27px,4vw,38px)/1 Georgia,serif;margin:7px 0 0;letter-spacing:-.03em}
h3{font:normal 24px Georgia,serif;margin:12px auto}
p{color:#d8e4dd;margin:12px auto;max-width:415px;font-size:14px;line-height:1.5}
.cap,.ink{font-size:10px;color:var(--gold);font-weight:750;letter-spacing:.2em;text-transform:uppercase}
.cap{display:flex;align-items:center;justify-content:center;gap:12px}
.cap:before,.cap:after{content:"";width:31px;height:1px;background:#dbb06870}
.close,.back{position:absolute;top:18px;width:38px;min-height:38px;padding:0;font-weight:400;font-size:21px;line-height:1;border:none;border-radius:50%}
.close{right:18px}.back{left:18px}
.board{position:relative;margin:17px 0 0;border:1px solid #dfb27475;border-radius:12px;box-shadow:inset 0 2px 16px #08070080;background:radial-gradient(ellipse at 50%,transparent 0%,#1a08049e),var(--wood);isolation:isolate}
.show{display:flex;align-items:center;justify-content:center;min-height:141px;padding:15px;gap:15px}
.die{--d:82px;width:var(--d);height:var(--d);border:2px solid #fff2c9;border-radius:19%;background:radial-gradient(ellipse at 30% 10%,#fffdeb,#e2c286);box-shadow:inset 0 -4px 4px #7c481c42,inset 0 0 0 4px #ffebaf,0 5px #b7894d,0 7px #66361a,0 12px 19px #130500a6;position:relative;transform:rotate(-9deg)}
.die:after{content:"";position:absolute;inset:7px;border:1px solid #b9946054;border-radius:15%}
.die i{position:absolute;top:calc(50% + var(--y)*26%);left:calc(50% + var(--x)*26%);width:16%;height:16%;background:linear-gradient(#211916,#613522);box-shadow:inset 0 1px 3px #160f08,0 1px 1px #ffebcb;border-radius:50%;transform:translate(-50%,-50%)}
.die i:only-child{background:#aa322a}
.show .die:nth-child(2){transform:rotate(16deg) translateY(-5px);z-index:3}
.show .die:nth-child(3){transform:rotate(-14deg) translateY(3px)}
.show .mug{width:min(23%,97px);filter:drop-shadow(0 8px 5px #09040170)}
.show .mug:nth-child(odd){transform:rotate(-6deg)}.show .mug:nth-child(even){transform:rotate(4deg) translateY(-5px)}
.action{display:flex;gap:9px;justify-content:center;margin-top:15px}
.action button{flex:1;min-width:0;font-size:14px}
.peerlist{margin:16px auto 0;color:#98c3c4;font-size:12px}.peerlist .ink{margin-bottom:9px}
.peerlist button{min-height:34px;margin:2px 3px;font-size:13px;padding:8px 11px}
kbd{font:600 10px system-ui;opacity:.78;line-height:1;display:inline-block;vertical-align:1px;margin-left:5px;padding:3px 4px;border-radius:4px;border:1px solid currentColor}
.scores{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:stretch;gap:11px;margin-top:18px}
.pl{display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px;padding:9px 14px;border:1px solid var(--line);border-radius:10px;text-align:left;opacity:.7;font-size:14px}
.pl b{white-space:nowrap;text-overflow:ellipsis;overflow:hidden}
.pl em{font:24px Georgia,serif;font-variant-numeric:tabular-nums;color:var(--gold)}
.pl.now{background:#30776c4f;border-color:var(--mint);color:var(--mint);opacity:1}.pl.now em{color:#fff2cd}
.vs{align-self:center;color:var(--gold);font:italic 17px Georgia,serif}
.status{font:normal 21px Georgia,serif;color:var(--cream);margin:15px auto 0;overflow-wrap:anywhere}.sub{margin:5px auto 0;font-size:13px;min-height:20px;color:#b5d8d9}
.rolling{animation:toss .28s ease-out both}
.pot{text-align:center;min-width:97px;margin-left:17px;text-shadow:0 2px 5px #321200}.pot strong{display:block;font:48px/1.07 Georgia,serif;color:var(--cream)}
.tray{display:flex;align-items:center;gap:6px;padding:11px}
.cup{flex:1;min-width:0;background:transparent;border:1px solid transparent;padding:5px 0}.cup:disabled{opacity:1}
.cup svg{display:block;width:100%;max-width:108px;margin:auto;filter:drop-shadow(0 5px 6px #190c03b8);transition:transform .15s}
.cup span{display:block;font-size:12px;text-shadow:0 1px 3px #170704}
.cup.lit svg{filter:drop-shadow(0 0 10px #fff688) brightness(1.24);transform:translateY(-7px) rotate(-5deg)}
.cup.lit{background:#ffe68a32;border-color:#f7d998}.dots{display:flex;gap:6px;justify-content:center;min-height:10px;margin-top:14px}
.dots i{border:1px solid var(--line);width:10px;height:10px;border-radius:50%}.dots .on{background:var(--mint)}.dots .add{border-color:var(--gold)}
@keyframes toss{from{opacity:.5;transform:translate(-45px,-15px) rotate(-180deg) scale(1.13)}to{opacity:1;transform:rotate(-9deg)}}
@media(max-width:540px){
.panel{padding:21px 15px 18px}.back,.close{top:12px;width:32px;min-height:32px}.back{left:11px}.close{right:11px}
.show{min-height:126px;gap:10px}.show .die{--d:65px}.cap{font-size:9px;letter-spacing:.15em}.cap:before,.cap:after{width:17px}
p{font-size:13px}.scores{gap:6px}.pl{padding:7px 8px;font-size:12px}.pl em{font-size:21px}.action button{padding:11px 7px;font-size:13px}.status{font-size:19px}.tray{padding:9px 5px;gap:1px}.cup span{font-size:11px}.pot strong{font-size:41px}.pot{margin-left:4px}}
@media(pointer:coarse),(max-width:440px){kbd{display:none}}
@media(max-height:495px) and (min-width:520px){
.panel{padding:14px 20px}.back,.close{top:10px;width:33px;min-height:33px}
.cap{display:none}h2{font-size:24px;margin-top:1px}.show{min-height:84px;padding:6px}.show .die{--d:53px}.show .mug,.cup svg{max-width:58px}.board,.scores{margin-top:9px}.tray{padding:4px}.dots{margin-top:7px}.pl{padding:4px 9px}.pl em{font-size:20px}
p{font-size:13px;margin:7px auto}.action,.status,.peerlist{margin-top:8px}.peerlist .ink{margin-bottom:3px}.status{font-size:18px}.sub{margin-top:3px;font-size:12px}.action button{padding:10px 12px;min-height:37px}.pot strong{font-size:34px}}
@media(prefers-reduced-motion:reduce){*,*::after,*::before{animation:none!important;transition:none!important}}
`;
// Validate and replay the complete, bounded turn log. In a network update
// every appended action must belong to the sender, including the final bank.
export function pubScore(g,steps,prior=0,who=-1){
 if(!['dice','echo'].includes(g)||!Array.isArray(steps)||steps.length>MAX)return null;
 let player=0,win=null,pot=0,face=0,last='',score=[0,0];
 for(let i=0;i<steps.length;i++){
  const n=steps[i];
  if(!Number.isInteger(n)||n<0||n>6||win!==null||(who>=0&&i>=prior&&player!==who))return null;
  if(g==='dice'){
   if(n===0&&!pot)return null;
   if(n>0)face=n;
   if(n<=1){
    if(n===0)score[player]+=pot;
    last=n?'Rolled a one and lost the turn':'Banked '+pot+' points';
    player=1-player;pot=0;
   }else{
    pot+=n;last='Rolled '+n;
    if(pot+score[player]>=GOAL){score[player]+=pot;win=player;pot=0}
   }
   if(win===null&&i===MAX-1)win=score[0]===score[1]?2:+(score[1]>score[0]);
  }else{
   if(n>4||n===4&&i===0)return null;
   if(n===4)win=1-player;
   else{score[player]++;player=1-player;if(i===SONG-1)win=2}
  }
 }
 return {score,pot,face,player,win,last};
}
let uid=0;
export function createGames({cue=()=>{},onClose=()=>{},onOpen=()=>{},send,peers=()=>[],myId=()=>''}={}){
 let kind='',mode='',steps=[],match='',op=null,seat=0,phase='',input=0,wait=0,invite=null,audio=null,host,root,view,panel,request,alive=true;
 let times=[],ticker=0,lastPeers='',list=[],message='';
 const archive=new Set(),prefix='pub'+(++uid)+'x';
 const scores=()=>pubScore(kind,steps);
 const active=()=>!!kind;
 const name=i=>mode==='local'?['Captain A','Captain B'][i]:i===seat?'You':mode==='cpu'?'Pip':clean(op?.name);
 const theirs=i=>mode!=='local'&&i!==seat;
 function sound(k){try{cue(k)}catch{}}
 function enable(){try{
  const C=globalThis.AudioContext||globalThis.webkitAudioContext;
  if(!C)return;if(!audio)audio=new C();
  if(audio.state==='suspended')audio.resume()?.catch(()=>{});
 }catch{}}
 function note(i){
  if(audio?.state!=='running')return;
  for(const f of [1,2.012,3.68]){
   const osc=audio.createOscillator(),vol=audio.createGain(),t=audio.currentTime;
   osc.frequency.value=[293.66,369.99,440,587.33][i]*f;
   vol.gain.setValueAtTime(.0001,t);vol.gain.exponentialRampToValueAtTime(.09/(f*f),t+.006);vol.gain.exponentialRampToValueAtTime(.0001,t+.61/f**.46);
   osc.connect(vol);vol.connect(audio.destination);osc.start();osc.stop(t+.7);
  }
 }
 function later(ms,fn){times.push(setTimeout(fn,ms))}
 function halt(){for(const h of times)clearTimeout(h);times=[]}
 function init(){
  if(host)return;
  host=document.createElement('div');host.dataset.pirateTavern='games';
  root=host.attachShadow({mode:'open'});root.innerHTML='<style>'+skin+'</style><div class="shade" hidden><section class="panel" aria-labelledby="ttl" role="dialog" tabindex="-1" aria-modal="true"></section></div><aside class="request" aria-live="polite" hidden></aside>';
  document.body.appendChild(host);view=root.querySelector('.shade');panel=root.querySelector('.panel');request=root.querySelector('.request');
  root.addEventListener('click',e=>{
   e.stopPropagation();const b=e.target.closest('button');if(b&&!b.disabled)press(b.dataset.act)
  });
  for(const type of ['pointerdown','pointerup','touchstart','touchend','wheel'])root.addEventListener(type,e=>e.stopPropagation());
  window.addEventListener('keydown',key,true);
 }
 function key(e){
  if(!active()||e.metaKey||e.ctrlKey||e.altKey)return;
  e.stopImmediatePropagation();const k=e.key.toLowerCase();
  if(k==='tab'){
   const btns=[...root.querySelectorAll('button:not([disabled])')].filter(x=>x.offsetWidth>0);
   if(btns.length){e.preventDefault();const i=btns.indexOf(root.activeElement);btns[(i+(e.shiftKey?-1:1)+btns.length)%btns.length].focus()}return;
  }
  if(e.repeat){e.preventDefault();return}
  if(k==='escape'){e.preventDefault();close();return}
  const action=({r:'roll',b:'bank','1':'cup0','2':'cup1','3':'cup2','4':'cup3'})[k];
  if(action&&panel.querySelector('[data-act="'+action+'"]:not([disabled])')){e.preventDefault();press(action)}
 }
 const btn=(act,caption,cl='',off=false)=>'<button data-act="'+act+'" class="'+cl+'" '+(off?'disabled':'')+'>'+caption+'</button>';
 function backdrop(){
  return '<div class="board show">'+(kind==='dice'?die(5)+die(2)+die(6):NOTES.map((_,i)=>tank(i,prefix)).join(''))+'</div>';
 }
 function updatePeers(force=false){
  if(!active()||mode||!send)return;
  const box=panel.querySelector('.peerlist');if(!box)return;
  const fresh=(peers()||[]).filter(q=>q.id&&q.id!==myId()).slice(0,6).map(q=>({id:String(q.id),name:clean(q.name)}));
  const k=JSON.stringify(fresh);
  if(!force&&lastPeers===k)return;
  lastPeers=k;list=fresh;
  box.innerHTML=fresh.length?'<div class="ink">Challenge a nearby pirate</div>'+fresh.map((p,i)=>btn('peer'+i,html(p.name))).join(' '):'Nearby pirates will appear here for a challenge.';
 }
 function paint(){
  if(!kind)return;
  let s=btn('close','<span aria-label="Close">×</span>','close')+(mode?btn('back','<span aria-label="Games menu">‹</span>','back'):'')+
   '<div class="cap">Tavern games</div><h2 id="ttl">'+GAME_NAMES[kind]+'</h2>';
  if(!mode){
   s+=backdrop()+'<p>'+(kind==='dice'?'Roll to build your turn. Bank to keep the points and pass the die. A one wipes your turn. First to <b>30</b> wins.':'Tap a tankard to start a tune. Your rival repeats it and adds one note. Trade turns until someone slips or you both reach <b>12 notes</b>.')+'</p>';
   if(message)s+='<div class="sub" role="status">'+html(message)+'</div>';
   s+='<div class="action">'+btn('cpu','Play against Pip','primary')+btn('local','Pass &amp; play')+'</div>'+(send?'<div class="peerlist"></div>':'');
  }else if(phase==='pending'){
   s+=backdrop()+'<p>Waiting for '+html(op.name)+' to join…</p>'+btn('back','Cancel challenge');
  }else{
   const {player:p,score,pot,face,last,win}=scores(),busy=phase!=='input'||theirs(p)||win!==null;
   const slot=i=>'<div class="pl '+((win??p)===i?'now':'')+'"><b>'+html(name(i))+'</b><em>'+score[i]+'</em></div>';
   s+='<div class="scores">'+slot(0)+'<span class="vs">vs</span>'+slot(1)+'</div>';
   let status=name(p)==='You'?'Your turn':name(p)+'’s turn',hint='';
   if(kind==='dice'){
    hint=last||'First to 30 points';
    s+='<div class="board show"><div class="'+(phase==='rolling'?'rolling':'')+'">'+die(face||5)+'</div><div class="pot"><span class="ink">At risk</span><strong>+'+pot+'</strong></div></div>';
   }else{
    const cups=NOTES.map((n,i)=>btn('cup'+i,tank(i,prefix)+'<span>'+n+'<kbd>'+(i+1)+'</kbd></span>','cup',busy)).join('');
    s+='<div class="board tray">'+cups+'</div><div class="dots">'+Array.from({length:Math.min(SONG,steps.length+1)},(_,i)=>'<i class="'+(i===steps.length?'add':i<input?'on':'')+'"></i>').join('')+'</div>';
    if(phase==='listen'){status='Watch the tankards';hint='Remember the order'}
    else if(!busy)hint=input<steps.length?'Repeat the tune · '+input+' / '+steps.length:steps.length?'Add your own note':'Choose the first note';
    else hint=phase==='handoff'?'Pass the controls to the next captain':'Waiting for the next note';
   }
   if(win!==null){
    status=win===2?'Honors even':name(win)==='You'?'You win!':name(win)+' wins!';
    hint=kind==='dice'?score[0]+' to '+score[1]:win===2?'A perfect duet':'The tune lasted '+(steps.length-1)+(steps.length===2?' note':' notes');
   }
   s+='<div role="status"><div class="status">'+html(status)+'</div><div class="sub">'+html(hint)+'</div></div>';
   if(win!==null)s+='<div class="action">'+btn(mode==='net'?'back':'again',mode==='net'?'Find another game':'Play again','primary')+btn('close','Leave table')+'</div>';
   else if(phase==='handoff')s+='<div class="action">'+btn('pass','Ready for the tune','primary')+'</div>';
   else if(kind==='dice')s+='<div class="action">'+btn('roll','Roll <kbd>R</kbd>','primary',busy)+btn('bank','Bank '+pot+' <kbd>B</kbd>','',busy||!pot)+'</div>';
  }
  panel.innerHTML=s;updatePeers(true);
 }
 function flash(i){
  note(i);const b=panel.querySelector('[data-act="cup'+i+'"]');if(!b)return;
  b.classList.add('lit');later(282,()=>b.classList.remove('lit'));
 }
 function beginTurn(pass=true){
  halt();input=0;phase='input';
  const a=scores(),p=a.player;
  if(a.win!==null){phase='over';sound(a.win===seat||mode==='local'||a.win===2?'win':'miss');paint();return}
  if(theirs(p)){
   phase='watch';paint();
   if(mode==='cpu'){
    if(kind==='dice')later(815,()=>play((a.pot>=9+rnd(6)&&a.score[p]<25)?0:rnd(6)+1));
    else{
      const miss=steps.length>=4&&Math.random()<Math.min(.68,.14+(steps.length-4)*.1);
      const stop=miss?Math.floor(steps.length*.73):steps.length;
      for(let j=0;j<stop;j++)later(440+j*315,()=>flash(steps[j]));
      const n=miss?(steps[stop]+1)%4:rnd(4);
      later(440+stop*315,()=>flash(n));later(820+stop*315,()=>play(miss?4:n));
    }
   }
   return;
  }
  if(kind==='echo'&&steps.length){
   if(mode==='local'&&pass){phase='handoff';paint();return}
   phase='listen';paint();
   steps.forEach((n,i)=>later(560+i*565,()=>flash(n)));
   later(550+steps.length*565,()=>{phase='input';paint()});return;
  }
  paint();
 }
 function wire(id,p){try{return !!send&&send(id,p)!==false}catch{return false}}
 function tell(act){
  return wire(op.id,{g:kind,match,n:act==='invite'?0:act==='ok'?1:act==='turn'?steps.length+1:66,act,steps:steps.slice()});
 }
 function play(n){
   halt();steps.push(n);
   if(mode==='net'&&!tell('turn')){menu('Your opponent left the table.');return}
   effect();
 }
 function effect(){
  if(kind==='dice'){
    phase='rolling';sound(steps.at(-1)===0?'cheers':steps.at(-1)===1?'miss':'dice');paint();later(345,()=>beginTurn());
  }else beginTurn();
 }
 function cup(i){
   if(phase!=='input'||kind!=='echo'||performance.now()<wait)return;
   wait=performance.now()+92;
   const wrong=input<steps.length&&steps[input]!==i;
   if(!wrong&&input<steps.length){input++;paint();flash(i);return}
   phase='strike';flash(i);later(325,()=>play(wrong?4:i));
 }
 function press(act){
  if(act==='close'){close();return}
  if(act==='back'){menu();return}
  if(act==='ignore'){dismiss();return}
  if(act==='join'){join();return}
  if(!kind)return;
  if(act==='cpu'||act==='local'||act==='again'){
   dismiss();if(kind==='echo')enable();halt();if(act!=='again')mode=act;
   steps=[];seat=0;beginTurn();return
  }
  if(act.startsWith('peer')){
   const chosen=list[Number(act.slice(4))];if(!chosen||mode)return;
   if(kind==='echo')enable();dismiss();op=chosen;mode='net';seat=0;phase='pending';match=String(100000000+rnd(900000000));steps=[];
   paint();later(23500,()=>menu('The challenge expired.'));
   if(!tell('invite'))menu('Your opponent is unavailable.');return;
  }
  if(act==='pass'&&phase==='handoff'){enable();beginTurn(false);return}
  if(phase!=='input'||theirs(scores().player))return;
  if(act.startsWith('cup'))cup(Number(act.slice(3)));
  else if(kind==='dice'&&act==='roll')play(1+rnd(6));
  else if(kind==='dice'&&act==='bank'&&scores().pot>0)play(0);
 }
 function archiveId(k){archive.add(k);if(archive.size>32)archive.delete(archive.values().next().value)}
 function dismiss(reply=true){
  if(!invite)return;
  const {id,p,timer}=invite;clearTimeout(timer);request.hidden=true;invite=null;
  archiveId(id+p.match);if(reply)wire(id,{g:p.g,match:p.match,n:66,act:'refuse',steps:[]});
 }
 function leave(notify=true){
  halt();
  if(mode==='net'&&op){archiveId(op.id+match);if(notify)tell('bye')}
  op=null;match='';mode=phase='';steps=[];input=seat=0;wait=0;
 }
 function menu(msg='',notify=true){leave(notify);message=msg;paint()}
 function open(g){
  if(!alive||!['dice','echo'].includes(g))return false;
  init();dismiss();if(kind)leave();clearInterval(ticker);
  kind=g;view.hidden=false;onOpen(g);menu();panel.focus({preventScroll:true});
  ticker=setInterval(()=>{
    if(!mode)updatePeers();
    else if(mode==='net'&&phase!=='over'&&op&&!(peers()||[]).some(p=>p.id===op.id))menu('Your opponent left the table.',false);
  },1250);return true;
 }
 function close(){
  dismiss();if(!kind)return;leave();clearInterval(ticker);kind='';view.hidden=true;panel.innerHTML='';audio?.suspend()?.catch(()=>{});onClose();
 }
 function join(){
   if(!invite)return;
   const {id,p,who}=invite;if(p.g==='echo')enable();dismiss(false);open(p.g);
   match=p.match;seat=1;op={id,name:who};mode='net';beginTurn();
   if(!tell('ok'))menu('Your opponent left the table.',false);
 }
 function receive(id,p){
  if(!alive||!send||!p||!['dice','echo'].includes(p.g)||typeof p.match!=='string'||!/^\d{1,16}$/.test(p.match)||!Array.isArray(p.steps)||p.steps.length>MAX)return;
  if(invite&&invite.id===id&&p.match===invite.p.match&&p.act==='bye'){dismiss(false);return}
  if(p.act==='invite'){
    if(archive.has(id+p.match)||p.n!==0||p.steps.length!==0||invite)return;
    const who=(peers()||[]).find(x=>x.id===id);if(!who)return;
    if(mode==='net'&&op?.id===id&&match===p.match)return;
    if(mode){
      archiveId(id+p.match);wire(id,{g:p.g,match:p.match,n:66,act:'refuse',steps:[]});return;
    }
    init();invite={id,p,who:clean(who.name),timer:setTimeout(()=>dismiss(),20000)};
    request.innerHTML='<div class="ink">Table invitation</div><p><strong>'+html(invite.who)+'</strong> invites you to '+GAME_NAMES[p.g]+'.</p>'+btn('join','Join','primary')+' '+btn('ignore','Decline');request.hidden=false;return;
  }
  if(mode!=='net'||op?.id!==id||p.match!==match||kind!==p.g||phase==='over')return;
  if(p.act==='bye'||p.act==='refuse'){menu(p.act==='bye'?'Your opponent left the table.':'Challenge declined.',false);return}
  if(p.act==='ok'&&phase==='pending'&&p.n===1&&p.steps.length===0){beginTurn();return}
  if(p.act!=='turn'||phase==='pending'||p.n!==p.steps.length+1||p.steps.length<=steps.length||steps.some((v,i)=>p.steps[i]!==v)||!pubScore(kind,p.steps,steps.length,1-seat))return;
  halt();steps=p.steps.slice();effect();
 }
 function dispose(){close();alive=false;window.removeEventListener('keydown',key,true);host?.remove();audio?.close()?.catch(()=>{})}
 return {open,close,dispose,receive,get active(){return !!kind},get kind(){return kind}};
}
