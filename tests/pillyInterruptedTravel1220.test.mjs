import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {readFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
register('./helpers/threeLoader.mjs',import.meta.url);
const T=await import('three');
const root=process.env.PFP_BASE?pathToFileURL(process.env.PFP_BASE+'/'):new URL('../',import.meta.url);
const {makePillyRaider}=await import(new URL('js/crewAiPilly.js',root));
const {createEnemies}=await import(new URL('js/island/moneyMakers/enemies.js',root));
function offline(t){
 const save={document:globalThis.document,fetch:globalThis.fetch,ProgressEvent:globalThis.ProgressEvent};
 globalThis.document={baseURI:'https://offline.invalid/',createElement:()=>({getContext:()=>({clearRect(){},fillRect(){},fillText(){}})})};
 globalThis.fetch=async req=>{const u=new URL(req.url||String(req));assert.equal(u.origin,'https://offline.invalid');const b=await readFile(fileURLToPath(new URL(u.pathname.slice(1),root)));return new Response(b,{headers:{'content-length':String(b.length)}});};
 globalThis.ProgressEvent??=class extends Event{constructor(n,p){super(n);Object.assign(this,p);}};
 t.after(()=>Object.assign(globalThis,save));
}
function capture(t){
 const byRig=new Map(),orig=T.AnimationMixer.prototype.clipAction;
 T.AnimationMixer.prototype.clipAction=function(...args){const a=orig.apply(this,args),k=this.getRoot(),byName=byRig.get(k)||{};byName[a.getClip().name]=a;byRig.set(k,byName);return a;};
 t.after(()=>T.AnimationMixer.prototype.clipAction=orig);
 return q=>{const rig=q.root.getObjectByName('pilly-raider-rig');return {rig,actions:byRig.get(rig)};};
}
const close=(a,b,e=1e-6)=>Math.abs(a-b)<e;
const active=a=>a.isScheduled()&&a.enabled?a.getEffectiveWeight():0;
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
test('native High sword stop/start reverses from live blend and preserves active stride phase',async t=>{
 offline(t);const cap=capture(t),a=await makePillyRaider({low:false,phase:.17});t.after(()=>a.dispose());
 const {rig,actions}=cap(a),foot=rig.getObjectByName('foot_R'),dt=.025;let clock=0,maxReverse=0;
 const step=(moving,chase=false,swing=0)=>{const prev=foot.position.clone();clock+=dt;a.update({moving,chase,swing,still:!moving&&!swing,pace:.75,dt,t:clock});const sum=Object.values(actions).reduce((s,v)=>s+active(v),0);assert.ok(close(sum,1),String(sum));return foot.position.distanceTo(prev);};
 for(let i=0;i<10;i++)step(false);
 for(let i=0;i<2;i++)step(true);
 for(let i=0;i<3;i++){
  const old=active(actions.Walk);maxReverse=Math.max(maxReverse,step(false));
  assert.ok(active(actions.Walk)<old,'stopping must reduce, not increase walk contribution');
  step(false);
  const phase=actions.Walk.time,weight=active(actions.Walk);maxReverse=Math.max(maxReverse,step(true));
  assert.ok(active(actions.Walk)>weight,'resuming must increase, not reduce walk contribution');
  assert.ok(close((actions.Walk.time-phase+actions.Walk.getClip().duration)%actions.Walk.getClip().duration,dt*.75),'already-running walk phase must not reset');
  step(true);
 }
 assert.ok(maxReverse<.012,'actual native foot reversal movement '+maxReverse);
 for(let i=0;i<8;i++)step(true);assert.ok(active(actions.Walk)>.99);
 for(let i=0;i<8;i++)step(false);assert.ok(active(actions.Idle)>.99);assert.equal(active(actions.Walk),0);
 // End mid-envelope by pursuing, then exercise normal run→idle and swing.
 step(true);step(false);step(true,true);
 for(let i=0;i<8;i++)step(true,true);assert.ok(active(actions.Run)>.99);assert.equal(active(actions.Walk),0);assert.equal(active(actions.Idle),0);
 for(let i=0;i<8;i++)step(false,false,.33);assert.ok(active(actions.Idle)>.99);
 // Same clip takeover: an externally timed hit/swing can begin while
 // the current desired clip remains Idle. The manual blend ends at once
 // without changing the already-running Idle clock or any overlay clock.
 for(const field of ['hitT','swing']){
  for(let i=0;i<8;i++)step(false);
  step(true);step(false);
  assert.ok(active(actions.Walk)>0&&active(actions.Idle)<1);
  const time=actions.Idle.time;
  a.update({moving:false,chase:false,still:false,pace:1,dt:0,t:clock,[field]:.2});
  assert.equal(actions.Idle.time,time);
  assert.equal(active(actions.Idle),1);assert.equal(active(actions.Walk),0);
 }
 console.log('native immediate reversal peak foot movement:',maxReverse.toFixed(6));
});
for(const low of [true,false])test((low?'Low':'High')+' actual route repeated obstruction then existing Pilly combat retains exact state/clock log',async t=>{
 offline(t);let blocked=false,combat=false;const hits=[],log=[];let e;
 const core=createEnemies({root:new T.Group(),low,ground:()=>0,me:()=>combat?{alive:true,x:e.x,z:e.z+1,y:0}:null,blocked:()=>blocked,emitKills:false,hurt:(n,k,q)=>hits.push([clock,n,k,q.id]),directive:(q,p)=>combat?{x:p.x,z:p.z,chase:true,attackTarget:p}:{x:0,z:8,chase:false}});
 e=core.spawn('raider',0,0,{tag:'story'});e.cool=.9;e.yaw=.3;t.after(()=>core.clear());
 const until=Date.now()+5000;while(!e.pilly?.root&&Date.now()<until)await new Promise(r=>setTimeout(r,5));assert.ok(e.pilly?.root);
 let clock=0;
 const step=()=>{clock+=.025;const old=[e.x,e.z];core.tick(.025,clock);log.push([e.x,e.z,e.hp,e.yaw,e.cool,e.swing,e.walk,e.hitT]);return Math.hypot(e.x-old[0],e.z-old[1]);};
 blocked=true;for(let i=0;i<10;i++)assert.equal(step(),0);
 for(let i=0;i<6;i++){blocked=false;for(let j=0;j<2;j++)assert.ok(step()>0);blocked=true;for(let j=0;j<2;j++)assert.equal(step(),0);}
 blocked=false;combat=true;for(let i=0;i<280;i++)step();
 assert.ok(hits.length>0);assert.equal(e.hp,e.max);
 assert.equal(sha(log),'7867584894ff79fc13c2329c57aec70cd09a19b3941a1623219722c9d8aef6aa','exact v1219 movement/HP/cooldown/swing state log');
 assert.equal(sha(hits),'229ba3b2d8c59c912e8097c9d86b236674855b02cda2be71988c463c89ca26f2','exact v1219 hit time and damage log');
 console.log('actual route hash',low?'Low':'High',sha(log),'hit hash',sha(hits),'hits',JSON.stringify(hits));
});
