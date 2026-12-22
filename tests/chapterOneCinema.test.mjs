import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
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
assert.deepEqual(all.map(p=>new URL(p.src).pathname.split('/').pop()),[
 'reel-00.mp4','reel-01.mp4','three-green-coats.mp4','bell-on-the-chart.mp4',
 'two-knocks.mp4','borrowed-seal.mp4','empty-watch.mp4','reel-04.mp4',
])
assert.equal(all.reduce((n,p)=>n+Math.round(p.duration*24),0),5022)
assert.equal(all.length,REEL_FRAMES.length-1)
all.forEach((part,i)=>{
 assert.ok(existsSync(new URL(part.src)),part.src)
 assert.equal(Math.round(part.duration*24),REEL_FRAMES[i+1]-REEL_FRAMES[i])
 assert.equal(Math.round((part.end-part.start)*24),Math.round(part.duration*24))
 assert.ok(part.start>=0)
})
assert.equal(all.at(-1).start,90/24)
assert.ok(Object.values(cuts).every(c=>movieParts(...c).length===1))
const anthologies=[
 [cuts.shirtB[0],cuts.deliveryB[1]],[cuts.berthB[0],cuts.pennantB[1]],
 [cuts.bladeB[0],cuts.runB[1]],[cuts.gunB[0],cuts.refitB[1]],[cuts.gillA[0],cuts.lampsB[1]]
]
for(const [lo,hi] of anthologies){
 const part=movieParts(lo,hi)
 assert.equal(part.length,1)
 assert.equal(part[0].duration,(hi-lo)/24)
}
installTheater(()=>!active)
assert.ok(videos.every(v=>!v.src&&v.preload==='none'))
const click=name=>buttons.find(x=>x.textContent===name).onclick()
active=true;click('Chapter 1 films');assert(!dialog.open)
active=false;click('Chapter 1 films');click('Southstar');
const southstar=movieParts(...cuts.southstarB)[0]
assert.ok(dialog.open&&!videos[0].paused&&videos[0].src.endsWith('two-knocks.mp4'))
assert.equal(videos[0].currentTime,southstar.start);frame()
active=true;frame();assert(!dialog.open&&videos.every(v=>v.paused&&!v.src))
active=false;click('Chapter 1 films');click('Full reel')
for(const [i,part] of movieParts(cuts.shirtB[0],5022).entries()){
 const v=videos[i%2]; assert.equal(v.src,part.src);assert.ok(!v.hidden&&!v.paused);assert.equal(v.currentTime,part.start)
 v.currentTime=part.end;frame()
}
assert.ok(videos.every(v=>v.paused&&!v.src))
click('Full reel');click('Skip · Esc / B');assert.ok(videos.every(v=>v.paused&&!v.src));click('Close');assert(!dialog.open)
console.log('Title bootstrap has no movie requests; active-session refusal, auto-close on join, all segment transitions, cue seek and safe skip passed.')
