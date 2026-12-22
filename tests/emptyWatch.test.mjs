import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {route,freshVoyage,restoreVoyage,reduceVoyage,missionGivers} from '../js/dock/voyageRules.js'
import {sceneFor} from '../js/dock/harborFilms.js'
test('Empty Watch retains old saved route positions and requires play to earn the cut',()=>{
 for(const [i,id,clip] of [[21,'splice','shipB'],[22,'steps','cookA'],[23,'supper','cookB'],[24,'stage','musicA']]){
  assert.equal(route[i][0],id)
  const begin=restoreVoyage({...freshVoyage(),at:i,acceptedAt:i,step:0,map:true,kit:{work:[3,3,3,3],lens:[3,0,1,2]}})
  assert.equal(begin.at,i);assert.equal(begin.acceptedAt,i)
  assert.equal(reduceVoyage(begin,{stage:i,action:'choice-999',near:true,step:0}),begin)
  assert.equal(sceneFor({...begin,acceptedAt:-1},begin,id,'accept'),null)
  assert.equal(sceneFor(begin,{...begin,step:1},id,'choice-0'),null)
  assert.equal(sceneFor(begin,{...begin,at:i+1},id,'choice-0'),clip)
 }
 assert.equal(route.length,29)
 assert.deepEqual(missionGivers.steps.slice(0,2),['Barnaby','pier'])
 assert.equal(route[22][3],'b6')
})
test('Empty Watch is range-served on demand, never prefetched or precached',()=>{
 const sw=readFileSync(new URL('../sw.js',import.meta.url),'utf8')
 assert.match(sw,/two-knocks\|empty-watch\|seventh-bowl\|reel/)
 assert.doesNotMatch(sw,/['"].*\/empty-watch\.mp4['"]/)
})
