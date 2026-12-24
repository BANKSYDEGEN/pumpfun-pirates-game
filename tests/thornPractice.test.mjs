import test from 'node:test';import A from 'node:assert/strict';
import './helpers/threeRegister.mjs';
globalThis.location=new URL('http://localhost/?coast=1');
const T=await import('three'),F=await import('../js/island/foot.js');
const {createThornPractice,planThornRoutes,THORN_PRACTICE}=await import('../js/dock/thornPractice.js');
F.buildInland(new Proxy({}, {get:()=>[0,0,1,1]}),true,[]);
const ground=F.H;
const world={root:new T.Group(),ground,water:F.waterAt,deckAt:F.areaDeckAt,layer:F.setLayer,blocked:(x,z)=>F.hitCollider(x,z,.45)};
const layout={footToHarbor:(x,z)=>[x,z],harborToFoot:(x,z)=>[x,z]};
function legal(q,p){return world.water(q.x,q.z)==null&&world.deckAt(q.x,q.z)==null&&!world.blocked(q.x,q.z)&&Math.abs(ground(q.x,q.z)-ground(p.x,p.z))<.52;}
test('actual Thornwatch terrain and colliders validate at least two surveyed approach lanes to powder door',()=>{
 F.setLayer(16.25);try{
 const routes=planThornRoutes(layout.footToHarbor,legal);console.log(routes.map(p=>[p[0],p.at(-1),p.length]));
 A.ok(routes.length>=2);
 for(const route of routes)for(let j=1;j<route.length;j++){
  const a=route[j-1],b=route[j],n=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.32);let p=a;
  for(let i=1;i<=n;i++){const q={x:a.x+(b.x-a.x)*i/n,z:a.z+(b.z-a.z)*i/n};A.ok(legal(q,p));p=q;}
 }
 }finally{F.setLayer(null);}
});
function fixture(){
 let owner=true,eligible=true;const p={x:304,z:82,y:16.25,alive:true};let enemies=null;
 const ownWorld={...world,root:new T.Group()};
 const core=createThornPractice({world:ownWorld,layout,actor:()=>p,eligible:()=>eligible,low:true,
 enemyFactory:ctx=>{const root=new T.Group(),list=[];ctx.root.add(root);
   enemies={root,list,ctx,
    spawn:(kind,x,z,opt)=>{const e={x,z,hp:opt.hp,cool:0,swing:0,hitT:0};list.push(e);return e;},
    alive:()=>list.filter(e=>e.hp>0),
    tick:dt=>{for(const e of list){if(e.hp<=0)continue;e.cool=Math.max(0,e.cool-dt);e.swing=Math.max(0,e.swing-dt);const q=ctx.directive(e);
      if(!q.hold){const d=Math.hypot(e.x-q.x,e.z-q.z);if(d>.001){const n=Math.min(d,dt*3);const x=e.x+(q.x-e.x)/d*n,z=e.z+(q.z-e.z)/d*n;if(!ctx.blocked(x,z,e)){e.x=x;e.z=z;}}}}},
    clear:()=>list.splice(0),aimables:()=>list,sword:()=>{const e=list.find(e=>e.hp>0);if(!e)return false;e.hp=0;return true;},shot:()=>{const e=list.find(e=>e.hp>0);if(!e)return null;e.hp=0;return{a:2};}};return enemies;}});
 return{core,p,world:ownWorld,proof:()=>owner,deny:()=>owner=false,disable:()=>eligible=false,get enemies(){return enemies}};
}
test('verified start waits near site, duplicate denied, owner revocation cleans actors and private door',()=>{
 const f=fixture();A.equal(f.core.start(()=>false).ok,false);A.equal(f.world.root.children.length,0);
 f.p.x=90;A.equal(f.core.start(f.proof).ok,true);f.core.tick(.05);A.equal(f.core.status().state,'waiting');
 f.p.x=304;f.core.tick(.05);A.equal(f.core.status().state,'fighting');A.ok(f.enemies.ctx.emitKills===false);A.equal(f.core.start(f.proof).ok,false);
 f.deny();f.core.tick(.05);A.equal(f.core.status().state,'idle');A.equal(f.world.root.children.length,0);
});
test('uninterrupted door bashes complete once per swing; lost cleanup and no damage to real captain',()=>{
 const f=fixture();f.core.start(f.proof);f.core.tick(.05);for(let i=0;i<4000&&f.core.active;i++)f.core.tick(.05);
 A.equal(f.core.status().state,'lost');A.equal(f.core.status().hp,0);A.equal(f.world.root.children.length,0);A.equal(f.p.alive,true);
});
test('three deterministic practice waves clear with no external reward; stale attack tokens rejected',()=>{
 const f=fixture();f.core.start(f.proof);f.core.tick(.05);const token=f.core.combatToken(f.p);
 for(let wave=1;wave<=3;wave++){A.equal(f.core.status().wave,wave);while(f.enemies.alive().length)A.ok(f.core.sword(token,f.p,{x:0,z:1},{clearPath:()=>true}));for(let i=0;i<51;i++)f.core.tick(.05);}
 A.equal(f.core.status().state,'won');A.equal(f.world.root.children.length,0);A.equal(f.core.sword(token,f.p,{},{}),false);
 f.core.start(f.proof);f.core.tick(.05);A.notEqual(f.core.combatToken(f.p),token);A.equal(f.core.sword(token,f.p,{},{}),false);f.core.stop();A.equal(f.world.root.children.length,0);
});
test('actual native Three enemy controller completes route, bashes private door and can be stopped without emitting kills',async()=>{
 const {createEnemies}=await import('../js/island/moneyMakers/enemies.js');
 const previous=globalThis.document,previousFetch=globalThis.fetch,progress=globalThis.ProgressEvent;
 globalThis.document={baseURI:'https://offline.invalid/',createElement:()=>({getContext:()=>({clearRect(){},fillRect(){},strokeRect(){}})})};
 const {readFile}=await import('node:fs/promises');
 globalThis.fetch=async request=>{const u=new URL(request.url||String(request));A.equal(u.origin,'https://offline.invalid');const b=await readFile(new URL('..'+u.pathname,import.meta.url));return new Response(b,{headers:{'content-length':String(b.length)}})};
 globalThis.ProgressEvent??=class extends Event{constructor(n,p){super(n);Object.assign(this,p);}};
 let ecore;const local={...world,root:new T.Group()},p={x:304,z:82,y:16.25,alive:true};
 try{
  const practice=createThornPractice({world:local,layout,actor:()=>p,eligible:()=>true,low:true,enemyFactory:ctx=>{ecore=createEnemies(ctx);return ecore;}});
  A.equal(practice.start(()=>true).ok,true);practice.tick(.05);A.equal(ecore.list.length,3);
  const ready=Date.now()+9000;while(ecore.list.some(e=>!e.pilly?.root)&&Date.now()<ready)await new Promise(r=>setTimeout(r,50));
  A.ok(ecore.list.every(e=>e.pilly?.root),'actual Pilly rig loaded');
  for(let i=0;i<1800&&practice.active&&practice.status().hp===THORN_PRACTICE.hp;i++)practice.tick(.05);
  A.ok(practice.status().hp<THORN_PRACTICE.hp,'real native Pilly approached and bashed private door');
  practice.stop();A.equal(local.root.children.length,0);A.equal(p.alive,true);
 }finally{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;globalThis.fetch=previousFetch;globalThis.ProgressEvent=progress;}
});
