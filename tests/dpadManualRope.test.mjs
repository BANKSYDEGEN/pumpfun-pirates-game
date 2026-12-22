import test from 'node:test';
import assert from 'node:assert/strict';
import {BTN,manualLadderDpad,padAction} from '../js/gamepad.js';
import {ladderAxis,ladderReach} from '../js/ladderMotion.js';
const buttons=(...ids)=>Array.from({length:18},(_,i)=>ids.includes(i));
test('D-pad Up and Down mount and drive a ladder with the same correct signs as analog',()=>{
  const up=buttons(BTN.UP),down=buttons(BTN.DOWN),both=buttons(BTN.UP,BTN.DOWN);
  assert.equal(manualLadderDpad('foot',up,d=>d===1),1);
  assert.equal(manualLadderDpad('foot',down,d=>d===-1),-1);
  assert.equal(manualLadderDpad('foot',both,()=>true),0);
  assert.equal(ladderAxis({joy:{on:true,x:0,y:-manualLadderDpad('foot',up,()=>true)}}),1);
  assert.equal(ladderAxis({joy:{on:true,x:0,y:-manualLadderDpad('foot',down,()=>true)}}),-1);
});
test('out of range, at helm, or in a menu: D-pad falls through to the normal binding',()=>{
  for(const mode of ['sea','menu','map'])assert.equal(manualLadderDpad(mode,buttons(BTN.DOWN),()=>true),null);
  assert.equal(manualLadderDpad('foot',buttons(BTN.UP),()=>false),null);
  assert.equal(manualLadderDpad('foot',buttons(BTN.DOWN),()=>false),null);
  assert.equal(manualLadderDpad('foot',buttons(BTN.X),()=>true),null);
  assert.equal(padAction('foot',BTN.UP,{},{}),'emote');
  assert.equal(padAction('foot',BTN.DOWN,{},{}),'inventory');
  assert.equal(padAction('sea',BTN.UP,{},{}),'sailUp');
});
test('near-rung claim checks reach and facing but does not read or write active movement',()=>{
 const w={x:1,z:2,camYaw:0,joy:{on:false}};
 assert.equal(ladderReach(w,1,2.7,.81),true);
 assert.equal(ladderReach(w,1,3,.81),false);
 assert.equal(ladderReach(w,1,1.4,.81),false);
 assert.equal(w.joy.on,false);
});
