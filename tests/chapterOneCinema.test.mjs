import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {movieParts,REEL_FRAMES} from '../js/dock/voyageMedia.js'
import {cuts} from '../js/dock/voyageCuts.js'
import {makeHarborFilms,sceneFor} from '../js/dock/harborFilms.js'

for(const file of ['index.html','js/main.js','js/preloadList.js']){
 const text=readFileSync(new URL('../'+file,import.meta.url),'utf8')
 assert.doesNotMatch(text,/installTheater|voyageCinema|Chapter\s+(?:1|One)\s+films|Full\s+reel/i,file)
}
const voyage=readFileSync(new URL('../js/dock/firstVoyage.js',import.meta.url),'utf8')
assert.match(voyage,/makeHarborFilms\s*\(/)
assert.match(voyage,/collapsed&&route\[at\]\[0\]==='end'\)addSceneButton\(\)/)
assert.match(voyage,/if\(films\.offer\(id,at\)\)films\.watch\(\)/)

const all=movieParts(0,REEL_FRAMES.at(-1))
assert.deepEqual(all.map(p=>new URL(p.src).pathname.split('/').pop()),[
 'reel-00.mp4','reel-01.mp4','three-green-coats.mp4','bell-on-the-chart.mp4',
 'two-knocks.mp4','borrowed-seal.mp4','empty-watch.mp4','seventh-bowl.mp4',
])
assert.equal(all.reduce((n,p)=>n+Math.round(p.duration*24),0),5328)
all.forEach((part,i)=>{
 assert.ok(existsSync(new URL(part.src)),part.src)
 assert.equal(Math.round(part.duration*24),REEL_FRAMES[i+1]-REEL_FRAMES[i])
})
assert.ok(Object.values(cuts).every(c=>movieParts(...c).length===1))
assert.deepEqual(['hillB','mealA','mealB'].map(c=>movieParts(...cuts[c]).map(p=>[p.start,p.end])),[[[0,10]],[[10,17]],[[17,27]]])

const before={at:27,acceptedAt:27},after={...before,at:28}
assert.equal(sceneFor(before,before,'ribbon','arrive'),null)
assert.equal(sceneFor({...before,acceptedAt:-1},after,'ribbon','last-long'),null)
assert.equal(sceneFor(before,after,'ribbon','last-long'),'mealB')

const elements=[],timers=new Map()
function element(tag){
 const el={tag,style:{},children:[],attributes:{},append(...x){this.children.push(...x)},setAttribute(k,v){this.attributes[k]=v},
  getAttribute(k){return this[k]??null},removeAttribute(k){delete this[k]},focus(){},addEventListener(){},removeEventListener(){},
  pause(){this.paused=true},play(){this.paused=false;this.onplaying?.();return Promise.resolve()},load(){if(this.src)requests++}}
 elements.push(el)
 return el
}
let ready=false,requests=0,i=0
const doc={hidden:false,createElement:element,body:element('body'),addEventListener(){},removeEventListener(){}}
const win={navigator:{},requestAnimationFrame:()=>++i,cancelAnimationFrame(){},setTimeout:f=>(timers.set(++i,f),i),clearTimeout:k=>timers.delete(k),addEventListener(){},removeEventListener(){}}
const films=makeHarborFilms({ready:()=>ready,reset(){},position:()=>({x:1,y:2,z:3}),notify(){},doc,win})
const stage=elements.find(e=>e.attributes.role==='dialog'),video=elements.find(e=>e.tag==='video')
films.account('captain')
assert.equal(video.preload,'none')
assert.equal(requests,0)
assert.ok(films.offer('mealB',after.at))
assert.ok(!films.watch(),'unsafe viewing cannot request media')
ready=true
films.tick(after.at)
assert.equal(requests,0,'returning to safety does not autoplay')
assert.ok(films.watch())
assert.equal(requests,1)
assert.match(video.src,/seventh-bowl\.mp4$/)
assert.equal(stage.hidden,true)
video.duration=27.01;video.readyState=2;video.onloadedmetadata()
assert.equal(video.currentTime,17)
assert.equal(stage.hidden,false)
elements.find(e=>e.textContent==='Skip scene').onclick({stopPropagation(){}})
assert.equal(stage.hidden,true)
assert.equal(video.src,undefined)
console.log('No title theater: earned Chapter One ending range and explicit safe playback/Skip are wired through HarborFilms only.')
