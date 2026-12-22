import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {cuts} from '../js/dock/voyageCuts.js'
import {movieParts,REEL_FRAMES} from '../js/dock/voyageMedia.js'
import {sceneFor} from '../js/dock/harborFilms.js'
import {route,freshVoyage,reduceVoyage,restoreVoyage,casePending} from '../js/dock/voyageRules.js'
const at=id=>route.findIndex(r=>r[0]===id)
const bytes=name=>readFileSync(new URL('../assets/first-voyage/'+name,import.meta.url))
test('fast-start native film files and every authored cue fit their exact single-reel range',()=>{
 assert.equal(REEL_FRAMES.at(-1),5022)
 for(const [name,count] of [['bell-on-the-chart.mp4',576],['two-knocks.mp4',969],['borrowed-seal.mp4',842],['empty-watch.mp4',840]]){
  const b=bytes(name),m=b.indexOf('moov'),data=b.indexOf('mdat'),sizes=b.indexOf('stsz')
  assert.ok(m>=0&&m<data&&sizes>=0)
  assert.equal(b.readUInt32BE(sizes+12),count)
  assert.ok(b.length<9_500_000,'lazy runtime variant only')
 }
 assert.equal(Object.keys(cuts).length,34)
 for(const [id,frames] of Object.entries(cuts)){
  const [part,...rest]=movieParts(...frames)
  assert.ok(part&&!rest.length,id)
  assert.equal(part.duration,(frames[1]-frames[0])/24,id)
 }
 assert.ok(movieParts(...cuts.caseB)[0].src.endsWith('bell-on-the-chart.mp4'))
 for(const id of ['gillA','gillB','wickB','causewayB','sandbarB','crimsonB','southstarB','lampsB'])
  assert.ok(movieParts(...cuts[id])[0].src.endsWith('two-knocks.mp4'),id)
 for(const id of ['berthB','caveB','pennantB'])
  assert.ok(movieParts(...cuts[id])[0].src.endsWith('borrowed-seal.mp4'),id)
 for(const [id,start] of [['shipB',0],['cookA',9],['cookB',18],['musicA',27]])
  assert.equal(movieParts(...cuts[id])[0].start,start),assert.match(movieParts(...cuts[id])[0].src,/empty-watch\.mp4$/)
 assert.equal(movieParts(...cuts.hillB)[0].start,90/24)
 const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8')
 assert.match(sw,/first-voyage\\\/\(\?:borrowed-seal\|bell-on-the-chart\|two-knocks/)
 assert.doesNotMatch(sw,/[\"']\.\/assets\/first-voyage\/(?:bell-on-the-chart|two-knocks)\.mp4[\"']/)
})
test('unrecognized boss, stale action, older sea chart and accepted-only Gill cue use stable route slots',()=>{
 assert.equal(route.length,29)
 const boss={...freshVoyage(),at:at('boss'),acceptedAt:at('boss')}
 const event=(s,action,extra)=>reduceVoyage(s,{stage:s.at,action,...extra})
 assert.equal(event(boss,'sunk',{boss:false}),boss)
 let s=event(boss,'sunk',{boss:true})
 assert.ok(casePending(s))
 assert.equal(event(s,'case-3',{near:true,caseStep:2}),s)
 s=restoreVoyage(event(s,'case-3',{near:true,caseStep:0}));assert.equal(s.caseStep,1)
 assert.equal(restoreVoyage({version:2,at:at('map'),acceptedAt:at('map'),map:true}).map,true)
 assert.equal(restoreVoyage({version:2,at:at('bell'),acceptedAt:at('bell'),step:2}).step,2)
 const before={...freshVoyage(),at:at('bell')}
 const after=event(before,'accept',{near:true})
 assert.equal(sceneFor(before,before,'bell','accept'),null)
 assert.equal(sceneFor(before,after,'bell','accept'),'gillA')
 assert.equal(sceneFor(after,after,'bell','accept'),null)
 assert.equal(sceneFor(before,after,'bell','arrive'),null)
})
