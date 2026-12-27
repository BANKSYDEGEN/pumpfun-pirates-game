import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {formatNewYearRemaining,ballState,newYearTarget,holidayHint} from '../js/holidayCalendar.js';
import {createPlaza} from '../js/island/holidayPlaza.js';
import {showSeconds} from '../js/island/holidayFireworks.js';

test('same instant resolves different local midnights, including half-hour and date-line offsets',()=>{
  const url=new URL('../js/holidayCalendar.js',import.meta.url).href;
  const source=`import {newYearTarget,ballState,formatNewYearRemaining} from ${JSON.stringify(url)};
  const now=Date.parse('2026-12-24T19:18:00Z'); const target=newYearTarget(now), state=ballState(now);
  console.log(JSON.stringify({target:new Date(target).toISOString(),year:state.year,value:formatNewYearRemaining(state.remaining),justBefore:ballState(target-1000).remaining,drop:ballState(target).drop,celebrating:ballState(target).celebrating,late:ballState(target+864e5).year}));`;
  const cases=[
    ['America/New_York','2027-01-01T05:00:00.000Z','177:42:00'],
    ['America/Los_Angeles','2027-01-01T08:00:00.000Z','180:42:00'],
    ['UTC','2027-01-01T00:00:00.000Z','172:42:00'],
    ['Asia/Kolkata','2026-12-31T18:30:00.000Z','167:12:00'],
    ['Pacific/Auckland','2026-12-31T11:00:00.000Z','159:42:00'],
    ['Pacific/Kiritimati','2026-12-31T10:00:00.000Z','158:42:00']
  ];
  for(const [tz,target,value] of cases){
    const actual=JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',source],{env:{...process.env,TZ:tz},encoding:'utf8'}));
    assert.deepEqual(actual,{target,year:2027,value,justBefore:1,drop:1,celebrating:true,late:2027},tz);
  }
});

test('total hours do not wrap, even in the final minute; late-season manual activation looks ahead',()=>{
  assert.equal(formatNewYearRemaining(86400+3600*56+61),'80:01:01');
  assert.equal(formatNewYearRemaining(59),'00:00:59');
  assert.equal(formatNewYearRemaining(0),'00:00:00');
  assert.equal(formatNewYearRemaining(8760*3600),'8760:00:00');
  assert.equal(newYearTarget(new Date(2027,0,5)),new Date(2028,0,1).getTime());
  assert.match(holidayHint('newyear',Date.now()),/local midnight/);
});

for(const low of [true,false])test(`actual ${low?'Low':'High'} plaza sign and ball use device clock, separate from server rehearsal`,t=>{
  const writes=[];
  const prior=globalThis.document;
  globalThis.document={createElement:()=>({getContext:()=>({
    scale(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fill(){},arc(){},
    createRadialGradient(){return {addColorStop(){}};},
    fillRect(){},strokeRect(){},fillText(value){writes.push(value);}
  })})};
  t.after(()=>{if(prior===undefined)delete globalThis.document;else globalThis.document=prior;});
  const plaza=createPlaza('newyear',low);
  t.after(()=>plaza.dispose());
  const camera={x:2,z:4}, target=new Date(2027,0,1).getTime();
  const device=target-(80*3600+1*60+1)*1000, shared=target+3000;
  const sign=plaza.group.getObjectByName('newyear_clock'), ball=plaza.group.getObjectByName('newyear_ball');
  assert.ok(sign?.isMesh&&ball);
  assert.equal(sign.geometry.attributes.position.count,16,'four permanently mounted dials');
  assert.equal(sign.geometry.index.count,24);
  assert.ok(sign.material.depthTest&&sign.material.depthWrite&&!sign.material.transparent);
  // The new dial paints each digit individually; verify the actual canvas
  // text sequence, including grouping/units, rather than the retired sprite's
  // single concatenated text draw. Keep the same remaining-time expectations.
  const expectedCountdown=(hh,mm,ss)=>[
    'N E W   Y E A R',...hh,'HOURS',...mm,'MINUTES',...ss,'SECONDS','LOCAL MIDNIGHT','2027'
  ];
  plaza.update(0,shared,0,camera,device);
  assert.deepEqual(writes,expectedCountdown('80','01','01'));
  assert.equal(ball.position.y,16.46);
  const count=writes.length;
  plaza.update(1,shared+50,0,camera,device+50);
  assert.equal(writes.length,count,'no duplicate canvas paint within a second');
  assert.equal(showSeconds('newyear', shared,.5,0,device),-1,'server midnight must not trigger local fireworks');
  plaza.update(2,shared,0,camera,target-30000);
  assert.ok(Math.abs(ball.position.y-11.66)<.001);
  assert.deepEqual(writes.slice(-expectedCountdown('00','00','30').length),expectedCountdown('00','00','30'));
  assert.equal(showSeconds('newyear',shared,.9,0,target-45000),-1);
  plaza.update(3,shared,0,camera,target+3000);
  assert.ok(Math.abs(ball.position.y-6.86)<.001);
  assert.deepEqual(writes.slice(-3),['HAPPY NEW YEAR','2027','P U M P F U N   P I R A T E S']);
  assert.equal(showSeconds('newyear',shared,.5,0,target+3000),3);
  // Rehearsal still uses shared clock for timeline even if local date differs.
  plaza.update(4,shared,shared+30000,camera,device);
  assert.deepEqual(writes.slice(-expectedCountdown('00','00','30').length),expectedCountdown('00','00','30'));
  assert.equal(showSeconds('newyear',shared,.5,shared-1234,device),1.234);
});

test('Harbor update supplies raw device time only for New Year to both visual paths',()=>{
  const world=readFileSync(new URL('../js/dock/world.js',import.meta.url),'utf8');
  const display=readFileSync(new URL('../js/island/holidayDisplay.js',import.meta.url),'utf8');
  assert.match(world,/display\.update\(cam,t,now,rehearsal\?\.\(\),theme==='newyear'\?Date\.now\(\):now\)/);
  assert.match(display,/show\?\.update\(now,skyPhase\(now\),rehearsal,camera,localNow\)/);
  assert.match(display,/display\.update\(t,now,rehearsal,local,localNow\)/);
});
