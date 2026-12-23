import './helpers/threeRegister.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Color} from 'three';
globalThis.location=new URL('http://localhost/?coast=1');
const F=await import('../js/island/foot.js');
const {coastLayout}=await import('../js/dock/layout.js');
const {atlasPlan}=await import('../js/mapSurvey.js');
const {ATLAS_INK,chartStyle,newSurvey,sampleSurvey,paintRows,drawAtlasPlaces}=await import('../js/mapAtlas.js');
const {THEMES}=await import('../js/mapIcons.js');
const {STATIONS,COAST_LIGHTS}=await import('../js/island/areas/southSites.js');
const {TOWERS}=await import('../js/island/areas/roostSite.js');
const {mapBuildings}=await import('../js/mapBuildings.js');
const {createTreasureMap}=await import('../js/dock/treasureMap.js');
const {createIslandMap}=await import('../js/islandMap.js');
const layout=await coastLayout(),atlas=new Proxy({}, {get:()=>[0,0,1,1]});
F.buildInland(atlas,true,[]);
const plan=atlasPlan(F,layout,null);
const pos=id=>plan.places.find(p=>p.id===id);
test('Survey covers all public stations, light centres, Rooks, bridges, dock geometry and no hidden dig pins',()=>{
  assert.equal(F.LIGHTHOUSES.length,4);
  for(const p of [...F.LIGHTHOUSES,...STATIONS,...TOWERS])
    assert.deepEqual([pos(p.id).x,pos(p.id).z],[p.x,p.z],p.id);
  assert.equal(plan.places.length,new Set(plan.places.map(p=>p.id)).size);
  for(const id of ['gilly_shop','crimson_wharf','falls','hill_round','jungle_temple','mossbeard_outpost','valley_yard','skullpeak','summit_lake'])assert.ok(pos(id),id);
  assert.ok(!plan.places.some(p=>/dig|chest|grotto|shard/i.test(p.id)));
  const thorn=F.HIGH_BRIDGES.find(b=>b.id==='thornwatch_bridge');
  assert.ok(thorn,'registered new river crossing');
  const bridges=plan.decks.filter(d=>d.bridge);
  assert.equal(bridges.length,3);
  assert.deepEqual(bridges.map(d=>[d.id,d.hl*2]),[
    ['rope_crossing',F.BRIDGE.L],['thornwatch_bridge',thorn.L],['high_crossing',F.HIGH_BRIDGES.find(b=>b.L>100).L]]);
  const cross=bridges.find(d=>d.id==='thornwatch_bridge');
  assert.deepEqual([cross.x,cross.z],[(thorn.ax+thorn.bx)/2,(thorn.az+thorn.bz)/2]);
  assert.ok(plan.decks.some(d=>d.id==='lagoon_dock'));
  assert.ok(plan.publicMap.some(d=>d.id==='mole'));
  assert.equal(layout.berths.length,14);
  for(const d of layout.decks){
    const p=plan.decks.find(p=>p.id===d.id);
    assert.deepEqual([p.x,p.z],layout.harborToFoot(d.x,d.z));
  }
  const b=mapBuildings(F);
  assert.ok(!b.some(q=>q.id==='keeper_cottage'));
  for(const p of [...STATIONS,...COAST_LIGHTS]){
    const q=b.find(q=>q.id===p.id);
    assert.deepEqual([q.x,q.z],[p.x+p.entry[0],p.z+p.entry[1]]);
  }
});
test('Pilly Island has one walkable beach, the existing yard and seven reachable maps',async()=>{
  const {describeTreasure}=await import('../js/dock/treasure.js');
  const {spotById}=await import('../js/island/digSpots.js');
  assert.equal(pos('pilly_stronghold').name,'Pilly Fort');
  assert.equal(pos('bell_bone').name,'Pilly Island');
  assert.equal(plan.decks.filter(d=>d.id?.startsWith('pilly_fort_')).length,12);
  const bell=pos('bell_bone'),winch=F.INTERACT.find(s=>s.id==='bell_bone');
  assert.deepEqual([bell.x,bell.z,winch.x,winch.z],[-330,560,-330,563]);
  assert.ok(Math.abs(F.H(winch.x,winch.z)-winch.y)<.01);
  const ink=new Color();
  for(let z=372;z<=468;z+=4)for(let x=-518;x<=-422;x+=4){
    assert.ok(F.H(x,z)<-6 && F.waterAt(x,z)!==null && F.WATER_KIND.k==='sea');
    assert.equal(F.mapPixel(x,z,ink),2);
    assert.ok(!F.hitCollider(x,z));
  }
  // Flood from the west landing on the terrain mesh, excluding wet, steep
  // and obstructed ground. A disconnected sandbar cannot pass this test.
  const start=[-552,600],queue=[start],key=(x,z)=>z*2048+x,seen=new Set([key(...start)]);
  for(let i=0;i<queue.length;i++){
    const [x,z]=queue[i],y=F.Htri(x,z);
    for(const [a,b] of [[x-2,z],[x+2,z],[x,z-2],[x,z+2]]){
      const k=key(a,b);
      if(seen.has(k)||a< -600||a> -200||b<480||b>700)continue;
      const h=F.Htri(a,b);
      if(h<.65||Math.abs(h-y)>2*F.WALK_RULES.slope||F.hitCollider(a,b))continue;
      seen.add(k);queue.push([a,b]);
    }
  }
  const reaches=(x,z)=>seen.has(key(2*Math.round(x/2),2*Math.round(z/2)));
  assert.ok(reaches(winch.x,winch.z));
  for(const [x,z] of [[-550,612],[-462,664],[-408,582],[-330,512],[-242,578]])
    assert.ok(reaches(x,z)&&F.mapPixel(x,z,ink)!==2,[x,z].join());
  for(const n of [16,17,21,22,25,26,27]){
    const id='dig'+n,s=spotById(id),d=F.DIGS.find(q=>q.id===id);
    assert.deepEqual([d.x,d.z],[s.x,s.z]);
    assert.ok(reaches(d.x,d.z)&&!F.hitCollider(d.x,d.z)&&F.waterAt(d.x,d.z)===null,id);
    const desc=describeTreasure({spot:id},d);
    assert.equal(desc.title,'Pilly Island');
    assert.deepEqual(desc.landmark,{x:bell.x,z:bell.z});
  }
});
test('All six styles use a single terrain registration and deterministic independent inks',()=>{
  const s=sampleSurvey(newSurvey(),F,new Color()),keys=new Set();
  assert.deepEqual([s.w,s.h],[411,401]);
  assert.equal(s.tint[4*(Math.round((-130+820)/4)*411+Math.round((-205+940)/4))+3],3);
  for(const th of Object.values(THEMES)){
    const id=chartStyle(th),im={width:410,height:400,data:new Uint8ClampedArray(410*400*4)};
    assert.ok(ATLAS_INK[id]);paintRows(im,s,id);
    const d=new Uint8ClampedArray(im.data.length);
    paintRows({...im,data:d},s,id,0,123);paintRows({...im,data:d},s,id,123,400);
    assert.deepEqual(d,im.data);
    assert.ok(d.every((v,i)=>i%4!==3||v===255));keys.add(d.slice(0,3).join());
  }
  assert.equal(keys.size,6);
});
function fakeDOM(){
  let paints=0,style='colored',next;
  const texts=[];
  const element=tag=>{
    const node={tag,dataset:{},style:{},width:1240,height:860,clientWidth:1240,clientHeight:860,hidden:false,
      classList:{add(){},remove(){},contains(){return false;}},
      getBoundingClientRect:()=>({top:0,left:0,right:tag==='canvas'?1240:226,width:1240,height:860}),
      querySelector:q=>q==='.im-padhint'?null:element(q==='canvas'?q:'div'),querySelectorAll:()=>[],
      closest:()=>node,contains:()=>false,focus(){},scrollTop:0,
      appendChild(){},append(){},replaceChildren(){},setAttribute(){},addEventListener(){}};
    const ctx=new Proxy({canvas:node,measureText:t=>({width:t.length*7}),
      createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),
      putImageData:im=>{paints++;assert.ok(im.data.every((v,i)=>i%4!==3||v===255));},
      fillText:t=>texts.push(t),createRadialGradient:()=>({addColorStop(){}})},
      {get:(o,q)=>o[q]??((...args)=>{for(const v of args)if(typeof v==='number')assert.ok(Number.isFinite(v),String(q));})});
    node.getContext=()=>ctx;return node;
  };
  Object.assign(globalThis,{document:{createElement:element,body:element('body'),head:element('head'),documentElement:element('html'),getElementById:()=>null},
    addEventListener(){},localStorage:{getItem:()=>style},innerWidth:1240,devicePixelRatio:1,requestAnimationFrame:f=>{next=f;return 1;},cancelAnimationFrame(){}});
  return {c:element('canvas').getContext(),select:id=>style=id,paintCount:()=>paints,frame:()=>next(),texts};
}
test('Production ship, rotating local radar, M, private pins and reward parchment, including a terrain revision',()=>{
  const {c,select,paintCount,frame,texts}=fakeDOM();
  const FM={...F,TERRAIN:{rev:0,G:4}},session={...layout,FM},world={foot:{},footInteract:[]};
  const sheet=createTreasureMap({FM,layout:session,decks:layout.decks,toF:layout.harborToFoot,low:true}).sheet;
  const radar=createIslandMap({world,layout:session,low:true,paperSheet:sheet});
  const [x,z]=layout.footToHarbor(132,516),st={me:{x,z,foot:true,yaw:.1},ship:{x:0,z:0,yaw:.7},peers:[],crew:[],ctfBlips:[],pillyBlips:[]};
  for(let j=0;!radar.ready&&j<60;j++)radar.bakeRows(14);
  assert.ok(radar.ready);assert.ok(radar.selectBuildingPin('cape_ember'));assert.equal(radar.pin.audience,'private');
  radar.open(()=>st);
  for(const id of Object.keys(THEMES)){
    select(id);radar.draw(c,206,st);radar.drawLocal(c,206,st,1.07);frame();
    const n=paintCount();
    assert.ok(radar.draw(c,206,st));assert.ok(radar.drawLocal(c,206,st,.3));frame();assert.equal(paintCount(),n);
  }
  radar.close();const old=sheet(true);
  FM.TERRAIN.rev++;radar.draw(c,204,st);radar.bakeRows(1200);
  assert.equal(radar.pin.id,'cape_ember');assert.notEqual(sheet(true),old);
  texts.length=0;sheet(false);
  assert.ok(texts.includes('PUMPFUN PIRATES'));
  for(const name of ['PILLY ISLAND','CAPE EMBER','THORNWATCH','CRIMSON WHARF','SOUTHSTAR LIGHT','CRIMSON LIGHT'])assert.ok(texts.includes(name),name);
});

test('Fractional screen positions never collide with the landmark’s own box',()=>{
  const {c}=fakeDOM();
  for(const dpr of [1,1.25,1.52,2,2.12,3])for(let i=0;i<350;i++){
    const pt={...pos('cape_ember'),x:780+Math.sin(i)*320,z:800+Math.cos(i)*320};
    const art=drawAtlasPlaces(c,[pt],(x,z)=>[x,z],'colored',{k:1960/1528,dpr,mode:'sheet',width:1960,height:1960,boxes:[]});
    assert.ok(art.labels.has(pt.id));
  }
});
