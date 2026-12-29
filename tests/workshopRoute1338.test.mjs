import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const src=readFileSync(new URL('../js/shop.js',import.meta.url),'utf8');
const pvp=readFileSync(new URL('../js/pvp.js',import.meta.url),'utf8');
const extract=(start,end)=>src.slice(src.indexOf(start),src.indexOf(end)).replace(/^export /,'');
test('the actual shop entry refuses Harbor even for old island callers, and permits Storm Hunt',()=>{
  let harbor=true,pointers=0,rendered=0,previews=0,showed=0;
  const ctx={game:{state:'playing',gold:1000},getPlayer:()=>({alive:true}),prebuildShips:()=>{}};
  const panel={classList:{toggle(){},remove(k){if(k==='hidden')showed++}},querySelector:()=>({scrollTop:100})};
  const scene={ctx,PVP:()=>harbor,islandPointer:()=>pointers++,run:{levels:{hull:0}},UPGRADES:[{id:'hull',tiers:[1]}],$:(id)=>id==='shop'?panel:({classList:{remove(){}},textContent:''}),fromIsland:false,selectedTrack:'',tab:'upg',document:{querySelector:()=>({textContent:''})},SUB_UPG:()=>'',setTab:()=>{},render:()=>rendered++,refreshPreviews:()=>previews++};
  const fn=vm.runInNewContext(extract('export function open(opts','export function close()')+'\nopen',scene);
  assert.equal(fn(),false);assert.equal(fn({island:true}),false);assert.equal(pointers,2);
  assert.equal(ctx.game.state,'playing');assert.equal(rendered,0);assert.equal(showed,0);
  harbor=false;assert.equal(fn(),true);assert.equal(ctx.game.state,'shop');assert.equal(rendered,1);assert.equal(previews,1);assert.equal(showed,1);
});
test('legacy Harbor global does not change menus or open the old panel',()=>{
  const line=pvp.split('\n').find(l=>l.trim().startsWith('window.PFP_OPEN_UPGRADES = ')).split(' // ')[0];
  let pointer=0;const scene={window:{},active:true,where:'harbor',islandPointer:()=>pointer++};
  vm.runInNewContext(line,scene);
  assert.equal(scene.window.PFP_OPEN_UPGRADES(),false);assert.equal(pointer,1);
  scene.where='battle';assert.equal(scene.window.PFP_OPEN_UPGRADES(),false);assert.equal(pointer,1);
});
test('own-berth installer retains expected level, alive, allowed and full-price gates',()=>{
  const ctx={game:{state:'playing',gold:1000},getPlayer:()=>({alive:true})};
  const run={levels:{hull:0}};let calls=[];
  const scene={ctx,PVP:()=>true,run,UPGRADES:[{id:'hull',tiers:[350,810]}],costOf:t=>t,buy:(id,opts)=>{calls.push({id,inline:opts.inline});return true;}};
  const fn=vm.runInNewContext(extract('export function installBerthUpgrade','export function berthUpgradePreview')+'\ninstallBerthUpgrade',scene);
  assert.equal(fn('hull',0,()=>false),false);
  assert.equal(fn('hull',1,()=>true),false);
  ctx.game.gold=349;assert.equal(fn('hull',0,()=>true),false);
  ctx.game.gold=350;assert.equal(fn('hull',0,()=>true),true);
  assert.deepEqual(calls,[{id:'hull',inline:true}]);
});
