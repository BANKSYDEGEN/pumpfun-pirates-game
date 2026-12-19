import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCrewChatter } from '../js/onfoot/followers.js';
import { awardedCrewCue } from '../js/island/moneyMakers/index.js';

const captain={x:0,y:1,z:0};
const follower=(x=1)=>({x,y:1,z:0,p:{object:{visible:true}},body:{air:false}});
test('v7 crew slot identity and tone are stable on Low and desktop',()=>{
 const low=Array.from({length:2},()=>follower()), desktop=[...low,follower()];
 const play=(crew)=>{const cue=createCrewChatter();return [['dive',0],['pots',23000],['dive',46000],['pots',69000]].map(([e,now])=>cue(e,{crew,captain,now}));};
 const a=play(low),b=play(desktop);
 assert.deepEqual(a.slice(0,2),b.slice(0,2));
 assert.deepEqual(a.map(n=>n.speaker),['Rook','Tamsin','Rook','Tamsin']);
 assert.deepEqual(b.map(n=>n.speaker),['Rook','Tamsin','Flint','Rook']);
 assert.notEqual(a[0].text,a[2].text);
 assert.deepEqual(b,play(desktop));
});
test('no chatter with absent, hidden, busy, airborne or distant crew; missed cues do not use cooldown',()=>{
 const a=follower(),b=follower(9),c=follower();a.p.object.visible=false;c.fight=true;
 const cue=createCrewChatter();
 assert.equal(cue('dive',{crew:[a,b,c],captain,now:0}),null);
 assert.equal(cue('unknown',{crew:[follower()],captain,now:1}),null);
 assert.equal(cue('dive',{crew:[follower()],captain,now:2}).speaker,'Rook');
 assert.equal(cue('pots',{crew:[follower()],captain,now:22001}),null);
 assert.equal(cue('dive',{crew:[follower()],captain,now:22002}),null);
 assert.equal(cue('pots',{crew:[follower()],captain,now:22002}).speaker,'Rook');
});
test('a successful pot haul or salvage award can speak, not soaks, failed, empty or duplicate claims',()=>{
 assert.equal(awardedCrewCue('dive',{ok:true,items:{old_coin:2}}),'dive');
 assert.equal(awardedCrewCue('pots',{ok:true,items:{crab:1},practice:true}),'pots');
 for(const r of [null,{ok:false,items:{crab:1}},{ok:true},{ok:true,items:{crab:0}},{ok:true,retry:true,items:{crab:1}}])
  assert.equal(awardedCrewCue('pots',r),null);
 const source=readFileSync(new URL('../js/dock/index.js',import.meta.url),'utf8');
 assert.match(source,/cue && harborOn\(\) && onFoot && crewF\?\.active && !anyModalOpen\?\.\(\) && !document.hidden/);
 assert.match(source,/crewStatus.setAttribute\('aria-live', 'polite'\)/);
 assert.match(source,/toast: \(m2, ms, cue\) => toast\(m2, ms, cue\)/);
});
