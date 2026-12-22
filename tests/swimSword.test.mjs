import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as T from 'three';
import {swimPose,swimElbow,swimForearmLength} from '../js/viewMotion.js';
import {BTN,padAction} from '../js/gamepad.js';

test('in-game swim arms stay compact and do not cross through the mask',()=>{
  for(const dive of [false,true])for(const drive of [0,.5,1])for(const vertical of [-1,0,1])
    for(const width of [.47,.75,1])for(let j=0;j<120;j++)for(let i=0;i<2;i++){
      const h=new T.Group(), out=new T.Vector3(), side=i?1:-1;
      swimPose(h,i,{dive,drive,vertical,stroke:j*Math.PI/60});
      h.position.x*=width;
      assert.ok(side*h.position.x>.075);
      assert.ok(h.position.z>=-.451);
      const elbow=swimElbow(out,h.position,side,width);
      assert.ok(side*elbow.x>0);
      assert.ok(elbow.y<h.position.y);
      const length=swimForearmLength(elbow.distanceTo(h.position));
      assert.ok(length>=.22&&length<=.335);
    }
});

test('keyboard and dock pad/touch defense share the swim sword route, not the PvP resolver',()=>{
  const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
  const dock=read('js/dock/index.js'), battle=read('js/onfoot/battle.js');
  assert.match(dock,/KeyF'\|\|e.code==='KeyR'.*defendShark/);
  assert.match(dock,/punchShark:\(\)=>defendShark\(\)/);
  assert.match(dock,/label:battle\?\.swimSword\?'SLASH SHARK':'PUNCH SHARK'.*fn:defendShark/);
  assert.match(dock,/battle\?\.swimSword\?battle.swingAtShark\(\):sharkPunch\(\)/);
  assert.match(battle,/const held = W.carryK\|\|inWater\(\) \? 0/);
  assert.match(battle,/if\(a.swimId\)\{if\(swimId===a.swimId\)slashShark\(\);\}\s*else swordHit/);
  assert.equal(padAction('foot',BTN.RT,{}, {sharkPunch:true}),'sharkPunch');
  assert.notEqual(padAction('foot',BTN.RT,{}, {sharkPunch:false}),'sharkPunch');
});
