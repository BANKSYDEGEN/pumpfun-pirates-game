import test from 'node:test';import assert from 'node:assert/strict';import './helpers/threeRegister.mjs';
globalThis.location={search:'?coast=1',href:'http://localhost/?coast=1'};
const T=await import('three');const {HARBOR_RESIDENTS,routeFrom,routePoint,dutyFor,makeResident,stepResident,createHarborLife,harborBudget}=await import('../js/island/harborLife.js');
const F=await import('../js/island/foot.js'),{coastLayout}=await import('../js/dock/layout.js'),{createHarborDeckLookup,harborLifeNear}=await import('../js/dock/world.js');
const atlas=new Proxy({},{get:()=>[0,0,1,1]});F.buildInland(atlas,true,[]);F.buildCoast(atlas,true,[],false);F.setLayer(F.PV.STREET_Y);const L=await coastLayout();const deckAt=createHarborDeckLookup(L.decks);
const convert=(x,z)=>L.footToHarbor(...L.CO.t2w(x,z));
const {hit:tavernHit}=await import('../js/tavern/layout.js');
const {walkY:tavernWalk}=await import('../js/tavern/parcel.js');
const height=(x,z)=>{
 const w=L.harborToFoot(x,z),p=L.CO.w2t(...w);
 return Math.max(deckAt(x,z)??-Infinity,tavernWalk(...p)??-Infinity,F.H(...w));
};
test('every resident route is dry and has walking clearance against plaza, hill and tavern colliders',()=>{
 let probes=0;
 for(const def of HARBOR_RESIDENTS){
  const r=routeFrom(def.path,convert);
  let lastY=null;
  for(let d=0;d<=r.length+.119;d+=.12){
   const p=routePoint(r,d),fx=L.harborToFoot(p.x,p.z),deck=deckAt(p.x,p.z),y=height(p.x,p.z),why=def.id+' at '+d.toFixed(2);
   assert.equal(F.hitCollider(...fx),false,why);
   assert.equal(tavernHit(p.z-178,274-p.x,.45),false,why+' tavern walls');
   assert.ok(deck!==null||F.waterAt(...fx)===null,why+' water');
   assert.ok(Number.isFinite(y)&&y<26,why+' height '+y);
   if(lastY!==null)assert.ok(Math.abs(lastY-y)<.45,why+' step '+(y-lastY));
   lastY=y;probes++;
  }
 }
 assert.ok(probes>4500,probes);
});
test('entering Hill Street or the tavern first can lazily wake the outdoor cast',()=>{
 for(const def of HARBOR_RESIDENTS)for(const [x,z] of def.path)assert.ok(harborLifeNear(x,z),def.id);
 assert.equal(harborLifeNear(5,-194,36),true);
 assert.equal(harborLifeNear(5,-194,40),false);
 assert.equal(harborLifeNear(20,-22,36),false);
 for(const [x,z] of [[-296,-70],[35,-240],[165,-35],[60,-175],[6,250]])assert.equal(harborLifeNear(x,z),false);
});
test('clock selects dawn fishing, daytime shopping and work, evening drinking, nighttime rest',()=>{assert.equal(dutyFor('fish',5),'fish');assert.equal(dutyFor('shop',12),'shop');assert.equal(dutyFor('work',12),'work');assert.equal(dutyFor('walk',12),'walk');assert.equal(dutyFor('social',19),'drink');assert.equal(dutyFor('shop',2),'off');assert.equal(dutyFor('tavern',23),'drink');assert.equal(dutyFor('watch',2),'walk');assert.equal(dutyFor('watch',12),'off');});
test('residents walk continuously rather than teleporting when schedules change',()=>{for(const [i,def] of HARBOR_RESIDENTS.entries()){const a=makeResident(def,routeFrom(def.path,convert),i,4);let seen=new Set();for(let s=0;s<1200;s+=.05){const prev=a.d;stepResident(a,(s/1200)*24,.05);assert.ok(Math.abs(a.d-prev)<=.073);assert.ok(a.d>=0&&a.d<=a.route.length);seen.add(a.action);} assert.ok(seen.has('walk')||seen.has('carry'),def.id);if(def.role==='fish')assert.ok(seen.has('fish'));if(def.role==='shop')assert.ok(seen.has('shop'));if(def.role==='social'||def.role==='tavern')assert.ok(seen.has('drink'));}});
test('visible native rigs are capped, created gradually, released on approach change; obstruction hides actors',()=>{for(const quality of ['low','high','ultra']){const parent=new T.Group();let made=0,disposed=0,blocked=false;const fake=opts=>{assert.equal(opts.worldLitWardrobe,true);made++;const g=new T.Group();g.userData.dispose=()=>disposed++;return g;};const life=createHarborLife({parent,layout:L,quality,ground:()=>2.73,water:()=>null,blocked:()=>blocked,makeFigure:fake,clock:()=>.5});const [x,z]=convert(22,-22),cam={x,y:4,z};for(let t=0;t<5;t+=.05)life.update(cam,t);assert.ok(made>0);assert.ok(life.group.children.length<=harborBudget(quality));assert.ok(life.group.children.some(q=>q.visible));blocked=true;for(let t=5;t<5.5;t+=.05)life.update(cam,t);assert.ok(life.group.children.every(q=>!q.visible));for(let t=6;t<7;t+=.05)life.update({x:10000,y:4,z:10000},t);assert.equal(life.group.children.length,0);assert.equal(disposed,made);life.dispose();assert.equal(parent.children.length,0);}});

test('visible Hill Street residents track moving footholds without raising the obstruction cadence',()=>{
 const parent=new T.Group();let floors=0,waters=0,blocks=0;
 const body=createHarborLife({parent,layout:L,quality:'high',clock:()=>2/24,makeFigure:()=>new T.Group(),
   ground(x,z){floors++;return height(x,z);},water(){waters++;return null;},blocked(){blocks++;return false;}});
 try{
  const watch=body.residents.find(a=>a.def.id==='tom');
  let max=0,steps=0;const n=2100;
  for(let i=0;i<n;i++){
   const {x,z}=watch.position;body.update({x,y:height(x,z)+1.6,z},i/60);
   if(!watch.fig?.visible||!watch.moving||watch.d<30||watch.d>40)continue;
   const {x:a,y,z:b}=watch.fig.position;
   max=Math.max(max,Math.abs(y-height(a,b)-.012));steps++;
  }
  assert.ok(steps>280,'walked the steep last segment with the resident active');
  assert.ok(max<.001,`resident root lagged real walk height by ${max.toFixed(4)} m`);
  assert.equal(blocks,waters,'original paired safety samples remain in sync');
  assert.ok(blocks<.45*n&&floors<=blocks+n*4,'keep height-only work bounded to four Hill Street rigs');
 }finally{body.dispose();}
});

test('switching regular pirates off keeps quest and shop shifts and removes only ambience',async()=>{
 const {essentialHarborResident}=await import('../js/island/harborLife.js');
 const {applyPopulationWorld,POPULATION}=await import('../js/worldPopulation.js');
 const parent=new T.Group();
 const life=createHarborLife({parent,layout:L,quality:'high',clock:()=>.5,makeFigure:()=>new T.Group(),ground:()=>2.73,water:()=>null,blocked:()=>false});
 const names=()=>life.residents.filter(a=>a.fig);
 const [x,z]=convert(22,-22),cam={x,y:4,z};
 const run=(a,b)=>{for(let i=a;i<b;i+=.05)life.update(cam,i);};
 try{
   applyPopulationWorld({});run(0,5);
   assert.ok(names().some(a=>!essentialHarborResident(a.def)));
   applyPopulationWorld({[POPULATION.residents.key]:{enabled:false}});
   life.update(cam,5.01);assert.ok(names().every(a=>essentialHarborResident(a.def)));
   run(5.05,10);assert.ok(names().length>0);assert.ok(names().every(a=>essentialHarborResident(a.def)));
   for(const id of ['bea','barnaby','ada','silas','lev','otto'])assert.ok(essentialHarborResident(life.residents.find(a=>a.def.id===id).def),id);
   applyPopulationWorld({});run(10,15);
   assert.ok(names().some(a=>!essentialHarborResident(a.def)));
 }finally{applyPopulationWorld({});life.dispose();}
});

test('first presentation can wait through a jump, nearby and already visible residents never disappear',()=>{
  const parent=new T.Group(),calls=[];
  const body=createHarborLife({parent,layout:L,quality:'high',clock:()=>12/24,
    makeFigure:()=>new T.Group(),allowArt:f=>{calls.push(f);return false;},
    ground:()=>3,water:()=>null,blocked:()=>false});
  const mateo=body.residents.find(a=>a.def.id==='mateo');
  const cam={x:mateo.position.x+10,y:5,z:mateo.position.z};
  for(let i=0;i<90;i++)body.update(cam,i*.05);
  assert.ok(mateo.fig&&calls.includes(mateo.fig));
  assert.ok(!mateo.fig.visible);
  cam.x=mateo.position.x;cam.z=mateo.position.z;body.update(cam,4.6);
  assert.ok(mateo.fig.visible);
  cam.x+=12;body.update(cam,4.65);
  assert.ok(mateo.fig.visible);
  body.dispose();
});
