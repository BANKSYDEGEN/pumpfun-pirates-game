import test from 'node:test';
import assert from 'node:assert/strict';
import {register} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {readFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
register('./helpers/threeLoader.mjs',import.meta.url);
const root=process.env.PFP_BASE?pathToFileURL(process.env.PFP_BASE+'/'):new URL('../',import.meta.url);
const T=await import('three');
const {createEnemies}=await import(new URL('js/island/moneyMakers/enemies.js',root));
function offline(t){
 const before={doc:globalThis.document,fetch:globalThis.fetch,progress:globalThis.ProgressEvent};
 globalThis.document={baseURI:'https://offline.invalid/',createElement:()=>({getContext:()=>({clearRect(){},fillRect(){},fillText(){}})})};
 globalThis.fetch=async req=>{const u=new URL(req.url||String(req));assert.equal(u.origin,'https://offline.invalid');const bytes=await readFile(fileURLToPath(new URL(u.pathname.slice(1),root)));return new Response(bytes,{headers:{'content-length':String(bytes.length)}});};
 globalThis.ProgressEvent??=class extends Event{constructor(n,p){super(n);Object.assign(this,p);}};
 t.after(()=>{globalThis.document=before.doc;globalThis.fetch=before.fetch;globalThis.ProgressEvent=before.progress;});
}
const sha=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
test('actual Low native static Pilly legal tiny shoulder yield does not bob like a full walk; normal return, hit and combat unchanged',async t=>{
 offline(t);
 let mode='hold',clock=0;const hits=[],target={alive:true,x:0,z:0,y:0};
 const core=createEnemies({root:new T.Group(),low:true,ground:()=>0,me:()=>mode==='combat'?target:null,blocked:()=>false,emitKills:false,hurt:n=>hits.push([clock,n]),directive:e=>mode==='hold'?{x:e.x,z:e.z,chase:true,hold:true}:mode==='combat'?{x:target.x,z:target.z,chase:true,attackTarget:target}:{x:e.hx,z:e.hz,chase:false}});
 const a=core.spawn('raider',-2,0,{tag:'story'}),b=core.spawn('captain',2,0,{tag:'horde'});a.cool=b.cool=.9;a.yaw=b.yaw=.3;t.after(()=>core.clear());
 const es=[a,b],until=Date.now()+5000;
 while(es.some(e=>!e.pilly?.root)&&Date.now()<until)await new Promise(r=>setTimeout(r,10));
 assert.ok(es.every(e=>e.pilly?.root?.getObjectByName('pilly-raider-lite')),'actual native Low GLTF baked bodies');
 const states=[null,null];
 for(const [i,e]of es.entries()){const old=e.pilly.update;e.pilly.update=s=>{states[i]={...s};old(s);}}
 const logs=[];
 const sample=tag=>{clock+=.05;const prev=es.map(e=>[e.x,e.z]);core.tick(.05,clock);
  for(const [i,e]of es.entries()){
   const o=e.pilly.root.getObjectByName('pilly-raider-lite'),pivot=new T.Vector3(0,o.userData.y0,0).applyQuaternion(o.quaternion),lift=o.position.y-pivot.y,st=states[i];
   logs.push({tag,i,t:clock,step:Math.hypot(e.x-prev[i][0],e.z-prev[i][1]),x:e.x,z:e.z,yaw:e.yaw,walk:e.walk,hp:e.hp,cool:e.cool,swing:e.swing,hitT:e.hitT,moving:st.moving,pace:st.pace,side:st.side,chase:st.chase,lift,pitch:o.rotation.x,roll:o.rotation.z});
  }
 };
 for(let i=0;i<20;i++)sample('idle');
 // Two legal actors overlap by only two mm total; real existing spacing
 // solver eases out without changing collision or attack state.
 const gap=a.pilly.hitRadius*a.K.scale+b.pilly.hitRadius*b.K.scale+.02;
 a.x=-gap/2+.001;b.x=gap/2-.001;a.o.position.x=a.x;b.o.position.x=b.x;
 for(let i=0;i<12;i++)sample('yield');
 for(let i=0;i<15;i++)sample('settle');
 mode='move';for(let i=0;i<30;i++)sample('return');
 core.react(a,'sword',{recoilSide:.4,recoilForward:-.9});for(let i=0;i<15;i++)sample('hitpause');
 Object.assign(target,{x:a.x,z:a.z+1});mode='combat';for(let i=0;i<140;i++)sample('combat');
 const statesHash=sha(logs.map(({lift,pitch,roll,...x})=>x)),hitHash=sha(hits);
 const ordinaryHash=sha(logs.filter(x=>x.tag==='idle'||x.tag==='hitpause'||x.tag==='combat').map(x=>[x.lift,x.pitch,x.roll].map(v=>Math.round(v*1e10)/1e10)));
 const peak=tag=>Math.max(...logs.filter(x=>x.tag===tag).map(x=>x.lift));
 const yields=logs.filter(x=>x.tag==='yield'&&x.moving);
 assert.ok(yields.length>=7&&yields.every(x=>x.step<=.00101&&x.pace>0&&x.pace<.015));
 console.log('actual Low body lift idle/yield/return/hit/combat',...['idle','yield','return','hitpause','combat'].map(peak),'state SHA',statesHash,'hit SHA',hitHash,'ordinary SHA',ordinaryHash,'hits',JSON.stringify(hits));
 assert.equal(statesHash,'a03276e883754deb90d7c62f393ed0b3aeed1acbf484a69ecee389569775b6c5','positions/speeds/gait input/HP/cooldown/attack/hit clocks exact v1225');
 assert.equal(hitHash,'5a40f3c6455df7e050c410f3b6410e2236b755deaa27d049f49171a8cfdf514d','all eleven actual local hit clocks/damage exact v1225');
 assert.equal(ordinaryHash,'0eb5a042100ecac6a53dd51b535ab35219c7fe7d33e71557ce609ddc1a46cc2c','ordinary initial idle, later hit pause and combat body transforms exact');
 assert.ok(peak('yield')<.012,'one mm movement cannot lift as a normal 4cm stride');
 assert.ok(Math.abs(peak('return')-.046686815868107634)<1e-7,'normal return retains full body motion');
});
