import './helpers/threeRegister.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { batteryAim } from '../js/dock/battery.js';

for(const [aim,sensitivity] of [[{yaw:.85,pitch:[-.30,.36],rest:-.02},.85],[{yaw:.5,pitch:[.03,.45],rest:.1},.6]]){
  test('manual Cannon Hill aim keeps limits, neutral, and smooth precision near center',()=>{
    const rest=3.1;
    assert.deepEqual(batteryAim(rest,rest,.28,aim,sensitivity),{yaw:rest,pitch:aim.rest});
    for(const sign of [-1,1]){
      const pitch=sign<0?aim.pitch[0]:aim.pitch[1];
      const w=batteryAim(rest,rest+sign*2,.28-sign*4,aim,sensitivity);
      assert.ok(Math.abs(w.pitch-pitch)<1e-12);
      assert.ok(Math.abs(w.yaw-(rest+sign*aim.yaw))<1e-12);
      const fine=batteryAim(rest,rest,.28-sign*.04,aim,sensitivity);
      const wide=batteryAim(rest,rest,.28-sign*.08,aim,sensitivity);
      assert.ok(sign*(fine.pitch-aim.rest)>0);
      assert.ok(Math.abs(fine.pitch-aim.rest)<sensitivity*.04);
      assert.ok(Math.abs(wide.pitch-aim.rest)>Math.abs(fine.pitch-aim.rest));
    }
    assert.ok(Math.abs(batteryAim(rest,rest-2*Math.PI+.1,.28,aim,sensitivity).yaw-rest-.1)<1e-12);
  });
}
