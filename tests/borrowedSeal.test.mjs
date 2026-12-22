import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {route,restoreVoyage,reduceVoyage} from '../js/dock/voyageRules.js'
import {leadTrial,markEvidence} from '../js/dock/borrowedSeal.js'
const at=id=>route.findIndex(r=>r[0]===id)
const kit={work:[3,3,3,3],lens:[3,0,1,2]}
test('late legacy accounts retain completed evidence and partially completed local trial phases',()=>{
 for(const [id,step,leadMark] of [['seal',1,6],['echo',0,3],['echo',1,0],['lookout',3,1]]){
  const a=at(id),legacy=restoreVoyage({version:2,at:a,acceptedAt:a,kit,step})
  assert.equal(legacy.at,a);assert.equal(legacy.step,step);assert.equal(legacy.leadMark,0)
  const current=restoreVoyage({...legacy,leadMark})
  assert.equal(current.leadMark,leadMark)
  assert.equal(restoreVoyage({...current,leadMark:99}).leadMark,0)
 }
 const after=restoreVoyage({version:2,at:at('splice'),kit})
 assert.equal(after.at,at('splice'))
 assert.equal(leadTrial('splice',after),null)
})
test('scene clues use readable echo times and still reject remote/wrong proof',()=>{
 const stage=at('echo')
 let w=restoreVoyage({version:2,at:stage,acceptedAt:stage,kit}),say=a=>leadTrial('echo',a).line
 const e={stage,near:true,inside:true,step:0,leadMark:0,action:'lead-ring'}
 assert.equal(reduceVoyage(w,{...e,inside:false}),w)
 w=reduceVoyage(w,e);assert.match(say(w),/Left 0\.79 s · Right 0\.32 s/)
 assert.match(markEvidence('echo',1,0,0,true),/aria-label="West alcove\. Right arrives first\."/)
 assert.equal(reduceVoyage(w,e),w,'old snapshot/button cannot trigger another move')
 w=reduceVoyage(w,{...e,leadMark:1,action:'lead-right'})
 assert.doesNotMatch(say(w),/0\.79/)
 w=reduceVoyage(w,{...e,leadMark:2})
 assert.match(say(w),/Left 0\.32 s · Right 0\.79 s/)
 assert.match(markEvidence('echo',3,0,1,true),/aria-label="East alcove\. Left arrives first\."/)
})
test('the game mixer schedules the audible pair at the journal times and respects mute',()=>{
 const source=readFileSync(new URL('../js/audio.js',import.meta.url),'utf8')
 const start=source.indexOf('  voyageBell:'),end=source.indexOf('  },',start)
 assert.ok(start>=0&&end>start)
 const nodes=[],hits=[],timeouts=[],state={muted:false,settings:{sfx:1},live:()=>true,voice:()=>true,
  ctx:{state:'running',currentTime:2,createStereoPanner:()=>({pan:{value:0},connect(){},disconnect(){nodes.push(this)}})},
  sfxBus:{},ring:x=>hits.push([x.t,x.out.pan?.value??0]),setTimeout:f=>timeouts.push(f)}
 const sound=runInNewContext('({'+source.slice(start,end+4)+'}).voyageBell',state)
 sound(false);assert.deepEqual(hits,[[2,0],[2.32,.86],[2.79,-.86]])
 hits.length=0;sound(true);assert.deepEqual(hits,[[2,0],[2.32,-.86],[2.79,.86]])
 state.muted=true;hits.length=0;sound(false);assert.equal(hits.length,0)
 for(const fn of timeouts)fn();assert.equal(nodes.length,6)
})
