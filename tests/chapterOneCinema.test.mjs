import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
assert.doesNotMatch(readFileSync(new URL('../js/main.js',import.meta.url),'utf8'),/installTheater\s*\(/)
assert.match(readFileSync(new URL('../js/dock/firstVoyage.js',import.meta.url),'utf8'),/makeHarborFilms\s*\(/)
import {installTheater} from '../js/dock/voyageCinema.js'
import {movieParts,REEL_FRAMES} from '../js/dock/voyageMedia.js'
import {cuts} from '../js/dock/voyageCuts.js'
let active=false,frame,dialog,buttons=[],videos=[]
function element(tag){
 const el={tag,style:{},setAttribute(){},addEventListener(){},append(){},
  getAttribute(k){return this[k]??null},removeAttribute(k){delete this[k]},pause(){this.paused=true},
  play(){this.paused=false;this.onplaying?.();return Promise.resolve()},showModal(){this.open=true},close(){this.open=false},
  load(){this.readyState=this.src?3:0;this.onloadedmetadata?.()}}
 if(tag==='button')buttons.push(el)
 if(tag==='video')videos.push(el)
 if(tag==='dialog')dialog=el
 return el
}
globalThis.window={HTMLDialogElement:true}
globalThis.requestAnimationFrame=fn=>{frame=fn;return 1};globalThis.cancelAnimationFrame=()=>{frame=null}
globalThis.document={querySelector:()=>element('div'),createElement:element,body:element('body')}
const all=movieParts(0,REEL_FRAMES.at(-1))
assert.equal(all.length,7)
assert.equal(all.reduce((n,p)=>n+Math.round(p.duration*24),0),3770)
assert.ok(Object.values(cuts).every(c=>movieParts(...c).length===1))
for(const bounds of [[0,cuts.deliveryB[1]],[cuts.berthB[0],cuts.shipA[1]],[cuts.bladeB[0],cuts.runB[1]],[cuts.gunB[0],cuts.refitB[1]]])assert.equal(movieParts(...bounds).length,1)
installTheater(()=>!active)
assert.ok(videos.every(v=>!v.src&&v.preload==='none'))
const click=name=>buttons.find(x=>x.textContent===name).onclick()
active=true;click('Chapter 1 films');assert(!dialog.open)
active=false;click('Chapter 1 films');click('Southstar');assert(dialog.open&&!videos[0].paused&&videos[0].src.endsWith('reel-02.mp4'));frame()
active=true;frame();assert(!dialog.open&&videos.every(v=>v.paused&&!v.src))
active=false;click('Chapter 1 films');click('Full reel')
for(const [i,part] of all.entries()){
 const v=videos[i%2]; assert.equal(v.src,part.src);assert.ok(!v.hidden&&!v.paused)
 v.currentTime=part.end;frame()
}
assert.ok(videos.every(v=>v.paused&&!v.src))
click('Full reel');click('Skip · Esc / B');assert.ok(videos.every(v=>v.paused&&!v.src));click('Close');assert(!dialog.open)
console.log('Title bootstrap has no movie requests; active-session refusal, auto-close on join, all segment transitions, cue seek and safe skip passed.')
