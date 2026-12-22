// The theater exists on the disconnected title screen. Never begin a film in a live harbor.
import {cuts} from './voyageCuts.js'
import {movieParts,unloadMovie} from './voyageMedia.js'
const labels=['','Blue binding','The rush order','The wrong wax','The first tip','Three missing blades','Gallows steel','No lanterns','A cracked seal','The Commodore','The chart','Two knocks','A maker’s mark','Four corners','Causeway','Sandbar','Crimson Light','Southstar','The wax seal','Boone’s press','Tallow’s thread','Pip and the splice','Berth six','Six suppers','Under the plates','The missing beat','Hill Street','One more','The ribbon']
export function installTheater(safe){
 const parent=document.querySelector('#title .col-a')
 if(!parent||!window.HTMLDialogElement)return
 const make=(tag,where,css='')=>{const el=document.createElement(tag);el.style.cssText=css;where.append(el);return el}
 const button=(text,where,fn)=>{
 const el=make('button',where,'padding:8px 12px;margin:4px;min-height:42px;cursor:pointer;background:#102832;border:1px solid #967853;border-radius:8px;color:#ffe5a6;font:600 14px system-ui')
 el.type='button';el.textContent=text;el.onclick=fn;return el}
 const modal=make('dialog',document.body,'padding:0;width:min(100vw,1100px);max-width:100vw;background:#040c13;color:white;border:1px solid #476163;max-height:96vh;overflow:auto')
 modal.setAttribute('aria-label','First Voyage films')
 const selection=make('div',modal,'text-align:center;padding:14px')
 const stage=make('div',modal,'background:#020507;text-align:center;position:relative')
 const videos=Array.from({length:2},()=>{
  const v=make('video',stage,'display:block;max-height:82vh;width:100%;object-fit:contain');
  v.style.display='';v.hidden=true;v.playsInline=true;v.disablePictureInPicture=true;v.preload='none';return v
 });
 let active=false,frame=0,last=false,timeout=0,session=0,parts=[],index=0,v=videos[0],muted=false,starting=false
 const pad=()=>{try{return Array.from(navigator.getGamepads?.()||[]).some(x=>x?.buttons[1]?.pressed)}catch{return false}}
 function stop(){
  ++session;active=false;starting=false;clearTimeout(timeout);
  for(const video of videos){unloadMovie(video);video.hidden=true}
  stage.hidden=true;selection.hidden=false
 }
 function close(){stop();cancelAnimationFrame(frame);modal.close()}
 function check(){
  if(!modal.open)return
  if(!safe())return close()
  const b=pad()
  if(b&&!last){if(active)stop();else return close()}
  last=b
  if(active&&!starting&&!v.seeking&&v.readyState>=2&&v.currentTime>=parts[index].end-.005)advance()
  frame=requestAnimationFrame(check)
 }
 const warn=make('p',selection)
 function setup(video,part){
  const token=session;
  video.onloadedmetadata=()=>{if(session===token&&active)video.currentTime=part.start};
  video.preload='auto';video.src=part.src;video.load();
 }
 function fail(){
  stop();warn.textContent='The film could not load. Retry when the movie is available.'
 }
 function advance(){
  if(!active||starting)return
  if(index+1>=parts.length)return stop();
  clearTimeout(timeout);v.pause();start(index+1);
 }
 function syncAudio(){
  for(const video of videos)video.muted=muted;
  audio.textContent=muted?'Sound on':'Mute'
 }
 function start(i){
  const token=session,prior=v,video=videos[i%videos.length],part=parts[i],valid=()=>session===token&&active&&safe();
  starting=true;index=i;
  const show=()=>{
   if(!valid()||!starting)return
   starting=false;v=video;video.hidden=false;video.style.opacity=1;
   if(prior!==video){prior.hidden=true;unloadMovie(prior)}
   clearTimeout(timeout);
   timeout=setTimeout(()=>{if(valid())advance()},Math.ceil((part.duration+6)*1000));
   if(parts[i+1])setup(videos[(i+1)%videos.length],parts[i+1]);
  }
  video.onended=()=>{if(valid()&&!starting&&v===video)advance()};
  video.onerror=()=>{if(valid())fail()};
  video.onplaying=show;video.muted=muted;
  const launch=()=>{
   if(!valid())return
   try{
    video.currentTime=part.start;
    video.play()?.catch(()=>{
     if(!valid())return
     // Mobile autoplay rules can require a fresh gesture on a different
     // media element. Continue visually rather than breaking the reel.
     if(i===0||muted)return fail()
     muted=true;syncAudio();video.play()?.catch(()=>{if(valid())fail()});
    })
   }catch{if(valid())fail()}
  };
  clearTimeout(timeout);timeout=setTimeout(()=>{if(valid())fail()},10000);
  if(video.src===part.src&&video.readyState>=1&&!video.error)launch();
  else{video.preload='auto';video.onloadedmetadata=launch;video.src=part.src;video.load()}
 }
 function play(id){
  if(!safe())return close()
  stop()
  warn.textContent='';active=true;stage.hidden=false;selection.hidden=true
  const bounds=id==='knocks'?[cuts.gillA[0],cuts.lampsB[1]]:id==='shift'?[cuts.shirtB[0],cuts.deliveryB[1]]:id==='wax'?[cuts.berthB[0],cuts.pennantB[1]]:id==='night'?[cuts.bladeB[0],cuts.runB[1]]:id==='coats'?[cuts.gunB[0],cuts.refitB[1]]:cuts[id]||[cuts.shirtB[0],Math.max(...Object.values(cuts).map(c=>c[1]))]
  parts=movieParts(...bounds);v=videos[0];
  if(!parts.length)return fail()
  start(0)
 }
 const audio=button('Mute',stage,()=>{muted=!muted;syncAudio()})
 button('Skip · Esc / B',stage,stop)
 button('Full reel',selection,()=>play('reel'))
 button('First Shift · 0:20',selection,()=>play('shift'))
 button('The Borrowed Seal · 0:27',selection,()=>play('wax'))
 button('Fight Night · 0:21',selection,()=>play('night'))
 button('Three Green Coats · 0:22',selection,()=>play('coats'))
 button('Two Knocks and Four Lights · 0:40',selection,()=>play('knocks'))
 button('Close',selection,close)
 const list=make('div',selection,'display:grid;grid-template-columns:repeat(auto-fit,minmax(135px,1fr));padding:8px 0')
 const sections={shirtB:'First Shift',bladeB:'Fight Night',gunB:'Three Green Coats',gillA:'Nell’s bell and the four towers',berthB:'Red Wax',shipB:'The missing watch'}
 Object.keys(cuts).forEach((id,i)=>{
  // Old opener describes credit rather than the real 0 Booty voucher.
  if(id==='shirtA')return
  if(sections[id])make('h3',list,'grid-column:1/-1;margin:14px 0 6px;color:#c0e2db;font:600 17px Georgia').textContent=sections[id]
  button(({gunB:'The gunsmith’s test',huntA:'Pip’s lookout',huntB:'The sailing order',refitB:'Otto’s test',bossB:'The flagship’s brass case',caseB:'Open the brass case',pennantB:'Pip’s reversed pennant'})[id]||labels[i-(i>=13?4:0)-(i>=16?1:0)],list,()=>play(id))
 })
 modal.oncancel=e=>{e.preventDefault();if(active)stop();else close()}
 modal.addEventListener('keydown',e=>e.stopPropagation())
 button('Chapter 1 films',parent,()=>{
 if(!safe()||modal.open)return
 stop();last=pad();modal.showModal();frame=requestAnimationFrame(check)
 })
}
