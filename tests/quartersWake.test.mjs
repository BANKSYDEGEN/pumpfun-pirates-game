import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDocking} from '../js/dock/docking.js';
import {parkedPose} from '../js/dock/parkPose.js';

const src=p=>readFileSync(new URL('../js/'+p+'.js',import.meta.url),'utf8');
const dock=src('dock/index'), battle=src('onfoot/battle'), pvp=src('pvp'), main=src('main'), view=src('playerView');
const functions=(src,from,to)=>src.slice(src.indexOf('  function '+from+'('),src.indexOf('  function '+to+'('));
const mk=(id,x,remote=false)=>({id,x,z:120,yaw:.5,len:38,beam:12,out:{x:1,z:0},remote});
const fixture=(
  berths=[mk('P1',25),mk('P2',50),mk('P3',75),mk('E1',600,true)],
  safe=(x)=>x>32,
)=>{
  const docking=createDocking({berths,myId:'CAPTAIN'}), s={x:40,z:8,yaw:1.4,speed:6,sail:2,turn:1,mesh:{userData:{}}};
  const queue=new Function('docking','parkedPose','zone','BERTH_SPAWN',`let seaPend=1,spawnFrom=null;${functions(dock,'berthSafeForWake','showQuartersWake')};return queueQuartersWake;`)(docking,parkedPose,{inside:safe},true);
  return {docking,berths,s,queue};
};
test('wake skips unsafe and occupied slips, keeping the selected claim and anchoring',()=>{
  const {docking,berths,s,queue}=fixture();
  docking.onPeer('OTHER','P2',0);
  queue(s);
  assert.equal(docking.berth,berths[2]);
  assert.equal(docking.takenBy('P2'),'OTHER');
  assert.equal(s.anchor,true);assert.equal(s.speed,0);assert.equal(s.sail,0);assert.equal(s.turn,0);assert.equal(s._wakeInQuarters,true);
  queue(s);assert.equal(docking.berth,berths[2]);
});
test('wake picks a free Crimson slip if west is full; with both ports full it retains free-water anchorage',()=>{
  const {docking,berths,s,queue}=fixture();
  for(const b of berths.filter(q=>!q.remote))docking.onPeer('OCCUPANT-'+b.id,b.id,0);
  queue(s);assert.equal(docking.berth,berths[3]);
  docking.onPeer('FRIEND','E1',0);
  queue(s);assert.equal(docking.mode,'sea');assert.equal(s.x,696);assert.equal(s.z,120);
  queue(s);assert.equal(docking.mode,'sea');assert.equal(s.x,696);assert.equal(s._wakeInQuarters,true);
});
test('wake enters only the local physical cabin and uses its authored bed, not a pocket',()=>{
  const checks=[];
  const D={surface:{deck:{route:{door:{closed:false},plan:{bed:true},leaves:[{hinge:{rotation:{y:1}}}]}}}};
  const show=new Function('docking','inHarbor','game','anyModalOpen','startDeckWalk','restAt','setActs','shipRest','toast','frameShipRest','berthLabel','deckWalk',functions(dock,'showQuartersWake','dockNow')+'return showQuartersWake;')(
    {mode:'sea'},()=>true,{state:'playing'},()=>false,(...a)=>(checks.push(a),true),(t,p)=>(assert.equal(t,'bed'),assert.equal(p.bed,true),true),(a)=>checks.push(a),{end:()=>checks.push('up')},()=>{},()=>checks.push('camera'),()=>'',D);
  const s={alive:true,_wakeInQuarters:true};assert.ok(show(s));
  assert.equal(s._wakeInQuarters,false);assert.deepEqual(checks[0],[true,false,true]);assert.equal(D.surface.deck.route.door.closed,true);
  assert.equal(D.surface.deck.route.leaves[0].hinge.rotation.y,0);
  assert.equal(checks[2].label,'GET UP');checks[2].fn();assert.equal(checks.at(-1),'up');assert.equal(show(s),false);
});
test('Harbor KO routes keep mode gates and original death effects, but prefer the ship cabin',()=>{
  const open=functions(battle,'respawn','onPeer'), patrol=functions(battle,'takePatrolHit','harborRespawn');
  assert.ok(open.indexOf('captureFlag?.()?.respawn')<open.indexOf('if (open)'));
  assert.match(open,/if \(open\) \{[\s\S]*respawnOnShip\?\.\(\)[\s\S]*harborRespawn\(\)/);
  assert.match(patrol,/ctf\.respawn\(\)[\s\S]*if\(respawnOnShip\?\.\(\)\)/);
  assert.match(battle,/takeDrowningHit[\s\S]*!ctf\?\.respawn\(\)&&!respawnOnShip/);
  assert.match(battle,/takeSharkHit[\s\S]*ctf\?\.respawn\(\)\|\|respawnOnShip/);
  assert.match(pvp,/pl\._wakeInQuarters = afterDeath && where === 'harbor'/);
  assert.match(dock,/if\(s\._wakeInQuarters\)\{goAboard\(true\);queueQuartersWake\(s\);\}/);
  assert.match(view,/!desired&&d\?\.deckAtSea&&!d\?\.deckWake/);
});
test('new PvP joins reset perspective without resetting stored sensitivity, FOV, distance or the toggle',()=>{
  const reset=functions(view,'startAtHelm','reset');
  assert.match(main,/if \(game.mode === 'pvp'\) playerView\?\.startAtHelm\(\)/);
  const opts={first:true,sensitivity:.8,fov:82};
  const run=new Function('opts','unlock','clearWalker','reset','labels','appliedDistance',reset+'startAtHelm();');
  run(opts,()=>{},()=>{},()=>{},()=>{},1);assert.deepEqual(opts,{first:false,sensitivity:.8,fov:82});
  assert.match(functions(view,'toggle','showPerspective'),/opts\.first=!opts\.first/);
});
test('shore death recalls the owned anchored ship from an away canoe and cannot revive a sunk ship',()=>{
  const called=[];
  const player={alive:true,x:12,z:22,yaw:0};
  const run=new Function('P','on','inHarbor','canoe','controls','goAboard','queueQuartersWake','ctx',dock.slice(dock.indexOf('  function respawnOnShip('),dock.indexOf('  let patrol ='))+'return respawnOnShip;')(
    ()=>player,true,()=>true,{state:{ax:101,az:201,ayaw:1.2},mode:'beached',clearAll:s=>called.push(['stow',s])},null,
    b=>called.push(['aboard',b]),s=>called.push(['wake',s]),{});
  assert.equal(run(),true);
  assert.deepEqual([player.x,player.z,player.yaw],[101,201,1.2]);
  assert.deepEqual(called,[['stow',player],['aboard',true],['wake',player]]);
  player.alive=false;assert.equal(run(),false);assert.equal(called.length,3);
});
