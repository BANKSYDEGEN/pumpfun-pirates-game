import test from 'node:test';
import assert from 'node:assert/strict';
import {createScubaOxygen,scubaExposure} from '../js/dock/scubaOxygen.js';
import {stepScubaState,SCUBA_CONFIG} from '../supabase/functions/pvp/scuba.ts';
const tickMicro=()=>new Promise(r=>setImmediate(r));
const sub=(mode='free_swim')=>({eligible:true,submerged:true,mode});
const surface={eligible:true,submerged:false,mode:'surface'};
const absent={eligible:false,submerged:false,mode:'surface'};
function setup({kit=false,prior=null,status=0}={}){
 let ms=100000, row=prior, entitled=kit, damage=0, hp=100, dead=0, lose=false, hold=null;
 const calls=[],states=[];
 const call=async(action,body)=>{
   calls.push({action,...body});if(hold)await hold;
   if(action==='scuba_state')return {ok:true,submerged:row?.submerged??false,airLeft:row?.airLeft??(entitled?120:10),maxAir:entitled?120:10,drowning:!!row?.submerged&&row.airLeft<=0,damage:0,totalDrain:row?.totalDrain??0,entitled,mode:row?.mode??'surface',serverTimeMs:ms,config:SCUBA_CONFIG};
   const out=stepScubaState(row,{...body,entitled},ms);row=out.state;
   const reply={ok:true,...row,drowning:out.drowning,damage:out.damage,refilled:out.refilled,entitled,serverTimeMs:ms,config:SCUBA_CONFIG};
   if(lose){lose=false;throw Error('reply dropped after commit');}return reply;
 };
 const ctl=createScubaOxygen({call,now:()=>ms,applyDamage(n){damage+=n;hp-=n;if(hp<=0){dead++;hp=100;return true;}return false;},onChange(s,st){states.push({s,st});}});
 const step=async(s,dt=0)=>{ms+=dt;ctl.step(s);await tickMicro();};
 return {ctl,step,calls,states,get damage(){return damage;},get dead(){return dead;},get row(){return row;},setKit(v){entitled=v;},lose(){lose=true;},hold(p){hold=p;}};
}
test('actual head depth, not menu state/camera, detects both free and salvage; surface/canoe does not take oxygen',()=>{
 for(const key of ['free','salvage']){
  const a={eligible:true,onFoot:true,water:2,y:0,[key]:true};
  assert.equal(scubaExposure(a).submerged,true);assert.equal(scubaExposure(a).mode,key==='free'?'free_swim':'salvage');
  assert.equal(scubaExposure({...a,menu:true}).mode,'menu');assert.equal(scubaExposure({...a,y:.8}).submerged,false);
  assert.equal(scubaExposure({...a,eligible:false}).submerged,false);
 }
 assert.equal(scubaExposure({eligible:true,canoe:true}).mode,'canoe');
 assert.equal(scubaExposure({eligible:true,onFoot:true,water:5,y:0}).submerged,false);
});
test('no-kit first 10 seconds followed by exact server damage and no surface spam',async()=>{
 const g=setup();await g.step(surface);await g.step(surface);
 for(let i=0;i<9;i++)await g.step(surface,1000);
 assert.deepEqual(g.calls.map(c=>c.action),['scuba_state']);
 await g.step(sub());for(let i=0;i<10;i++)await g.step(sub(),1000);
 assert.equal(g.ctl.state.airLeft,0);assert.equal(g.damage,0);
 await g.step(sub(),1000);assert.equal(g.damage,10);
 await g.step(surface,50);assert.equal(g.ctl.state.airLeft,0);
 await g.step(surface,1000);assert.equal(g.ctl.state.airLeft,10);
 const count=g.calls.length;for(let i=0;i<20;i++)await g.step(surface,1000);
 assert.equal(g.calls.length,count);assert.equal(g.damage,10);
});
test('120 seconds with confirmed kit and continuous menu/salvage switch; no refill in 300ms surface blip',async()=>{
 const g=setup({kit:true});await g.step(sub());await g.step(sub());
 for(let i=0;i<5;i++)await g.step(sub(),1000);
 await g.step(sub('salvage'),1000);await g.step(sub('menu'),1000);
 assert.equal(g.ctl.state.airLeft,113);
 await g.step(surface,50);await g.step(sub(),300);assert.equal(g.ctl.state.airLeft,113);
 for(let i=0;i<113;i++)await g.step(sub(),1000);
 assert.equal(g.damage,0);assert.equal(g.ctl.state.airLeft,0);
 await g.step(sub(),1000);assert.equal(g.damage,10);
});
test('serialized requests and lost response recover cumulative server receipts once',async()=>{
 const g=setup();await g.step(sub());await g.step(sub());
 await g.step(sub(),10000);assert.equal(g.ctl.state.airLeft,0);
 g.lose();await g.step(sub(),1000);assert.equal(g.damage,0);
 await g.step(sub(),4000);assert.equal(g.damage,50);
 let release;g.hold(new Promise(r=>release=r));await g.step(sub(),1000);
 const n=g.calls.length;
 for(let i=0;i<7;i++)await g.step(sub(),100);
 assert.equal(g.calls.length,n);
 release();await tickMicro();assert.equal(g.damage,67);
});
test('lethal server drain alone permits explicit respawn reset',async()=>{
 const g=setup();await g.step(sub());await g.step(sub());
 await g.step(sub(),10000);
 for(let i=0;i<10;i++)await g.step(sub(),1000);
 assert.equal(g.dead,1);assert.equal(g.damage,100);
 await g.step(surface,1);
 assert.equal(g.calls.at(-1).respawn,true);assert.equal(g.ctl.state.airLeft,10);
 assert.equal(g.ctl.state.totalDrain,0);
});
test('identity changes discard old response; actual reconnect reconciles continuous previous submerged state first',async()=>{
 const g=setup();let release;g.hold(new Promise(r=>release=r));await g.step(sub());
 g.ctl.invalidate();release();await tickMicro();assert.equal(g.ctl.state,null);g.hold(null);
 await g.step(sub());await g.step(sub());assert.ok(g.ctl.state?.submerged);
 await g.step(absent,1000);await g.step(surface,12000);
 assert.equal(g.calls.at(-1).mode,'menu');assert.equal(g.calls.at(-1).submerged,true);assert.ok(g.damage>0);
 await g.step(surface,20);assert.equal(g.calls.at(-1).submerged,false);
 await g.step(surface,1000);assert.equal(g.ctl.state.airLeft,10);
});
test('equipment change above water requests one server-confirmed refill only',async()=>{
 const g=setup();await g.step(surface);await g.step(surface);
 g.setKit(true);g.ctl.refreshSurface();await g.step(surface,1000);
 assert.equal(g.ctl.state.maxAir,120);
 // New row created at authenticated surface already grants max kit.
 for(let i=0;i<4;i++)await g.step(surface,1000);
 assert.equal(g.ctl.state.airLeft,120);const n=g.calls.length;
 await g.step(surface,1000);assert.equal(g.calls.length,n);
});
