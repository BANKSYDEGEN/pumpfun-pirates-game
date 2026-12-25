import test from 'node:test';import A from 'node:assert/strict';import {readFileSync} from 'node:fs';
const candidate=readFileSync(new URL('../../js/dock/index.js',import.meta.url),'utf8');
// Portable counterfactual: remove only the new consumed flag cleanup.
// Native A/B evidence separately used the exact unmodified live v1224.
const baseline=candidate.replace('delete deckWalk.ropeContact;delete deckWalk.overboardPending;','delete deckWalk.ropeContact;');
const clean=s=>{const start=s.indexOf('delete deckWalk.dockJump;');A.ok(start>=0);const end=s.indexOf('deckWalk.surface.freezeJump?.(null);',start);return s.slice(start,end);};
const consume=s=>{const start=s.indexOf('if(D.overboardPending){');const end=s.indexOf('      const jump=D.dockJump;',start);A.ok(start>=0&&end>start);return s.slice(start,end);};
function replay(s){
 const cleanup=new Function('deckWalk',clean(s)),deckWalk={overboardPending:true,dockJump:{crossed:true},dockJumpReady:true,deckHop:true,ropeContact:{}};
 // Execute the actual camera branch and actual cleanup statements; vector
 // math stubs record transfer without changing the tested flag semantics.
 const run=new Function('D','cleanup',`let departures=0;const W={x:1,y:2,z:3,yaw:0,camYaw:0,body:{}};
 const THREE={Vector3:class{}},camera={position:{add(){}}},pirate={object:{position:{copy(){}},rotation:{}}};
 D.offset={clone(){return {x:1,y:2,z:3,sub(){return this;}};}};D.frame={yaw:0}; const P=()=>({yaw:0,speed:0}),endDeckWalk=()=>{departures++;cleanup(D);};
 function frame(){${consume(s)} return false;} const first=frame(); // real outbound consumed
 const flags={pending:!!D.overboardPending,jump:!!D.dockJump,ready:!!D.dockJumpReady,hop:!!D.deckHop,contact:!!D.ropeContact};
 // Same moored frame reused by stepOn. No new launch is allowed/needed.
 W.ride={exteriorRope:true};const second=frame();return {first,second,flags,departures};`);
 return run(deckWalk,cleanup);
}
test('actual original cleanup leaves consumed outbound flag on reused moored frame; exact fix clears it only with other outbound state',()=>{
 const before=replay(baseline),after=replay(candidate);
 A.equal(before.first,true);A.equal(after.first,true);A.equal(before.departures,2);A.equal(before.second,true);
 A.equal(after.departures,1);A.equal(after.second,false);A.equal(before.flags.pending,true);A.equal(after.flags.pending,false);
 A.deepEqual({...before.flags,pending:false},after.flags);
 A.equal(consume(candidate),consume(baseline),'actual departure/render branch unchanged');
 A.equal(candidate,baseline.replace('delete deckWalk.ropeContact;','delete deckWalk.ropeContact;delete deckWalk.overboardPending;'));
});
