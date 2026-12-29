import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const read=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');
const main=read('js/main.js'),pvp=read('js/pvp.js');
const extract=(s,n)=>{const a=s.match(new RegExp('^( *)function '+n+'\\(','m'));assert.ok(a,n);const b=s.slice(a.index);const end=b.match(new RegExp('^'+a[1]+'\\}\\s*(?=\\n|$)','m'));assert.ok(end,n+' closer');return b.slice(0,end.index+end[0].length).trim()};
const run=(s,n,c)=>Function(...Object.keys(c),extract(s,n)+';return '+n)(...Object.values(c));
const noop=()=>{},clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const spawnEnemy=(x,z,tier,type,pilly)=>({x,z,type,pilly,alive:true,hp:100,maxHp:100,state:'engage',mesh:{parent:true},bar:{querySelector:()=>({}),classList:{add:noop}}});
const defs=Array.from({length:6},(_,id)=>({id}));
const fleetBotId=(seq,suffix,d)=>d?'b'+seq+'f'+d.id+suffix:null;
const fleetBotClass=id=>defs[Number(id.match(/f([0-5])/)?.[1])]||null;
const player={x:0,z:0,alive:true,hp:100,maxHp:100,calm:0};
const damage=run(main,'damage',{player,dock:null,ADM:{},crewHit:noop,fx:{hit:noop},sfx:{impact:noop},ARMORED:{},clamp,popup:noop,addScore:noop,updateHud:noop,game:{}});
test('native Harbor AI spawn and host adoption on all six classes and legacy fallback cannot trigger low-HP flee',()=>{
 for(const def of [null,...defs]){
  const protocol=def?1:0,bots=new Map(),K={spawnEnemy};
  const tick=run(pvp,'aiTick',{hbNet:{protocol},hb:{fleetAdmission:true},bossTick:noop,where:'harbor',spec:{},populationEnabled:()=>true,dropShip:noop,botT:0,aiWanted:()=>true,capPiles:noop,harborAiCount:()=>1,copyLevel:()=>0,SAIL_ALL:false,room:null,HARBOR_NET:{},livePeers:()=>[],fleetRoomReady:()=>!!protocol,nextFleetPatrol:()=>def,botSeq:0,fleetSpec:()=>({len:20}),pickSpawn:()=>({pt:[1,1]}),myId:'abcd',fleetBotId,fleetBotClass,K,islandPatrolInit:noop,scaleAi:noop,clearLocalAi:noop,bots});
  tick(1/60);const e=[...bots.values()][0];assert.ok(e?.noFlee,JSON.stringify(def));damage(e,71,{},player);assert.equal(e.hp,29);assert.equal(e.state,'engage');
  const proxy=run(pvp,'makeProxy',{fleetBotClass,K,PILLY_FLEET:defs,boss:{},scaleMesh:noop,bots,clamp});const b=proxy(fleetBotId(2,'abcd',def)||'b2abcd',false,3,3,1,2);
  b.netState={x:3,z:3,y:0,v:1,h:20,m:100};run(pvp,'adoptBots',{bots,console:{info:noop}})();assert.equal(b.remote,false);assert.ok(b.noFlee);damage(b,10,{},player);assert.equal(b.hp,10);assert.equal(b.state,'roam');
 }
 const e=spawnEnemy(0,0,1);damage(e,71,{},player);assert.equal(e.state,'flee');
 const ally={...spawnEnemy(0,0,1),ally:true};damage(ally,71,{},player);assert.equal(ally.state,'engage');
 damage(player,71,{},null);assert.equal(player.hp,29);assert.notEqual(player.state,'flee');
});
