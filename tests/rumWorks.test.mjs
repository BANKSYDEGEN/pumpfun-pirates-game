import test from 'node:test';
import assert from 'node:assert/strict';
import { createMMApi } from '../js/island/moneyMakers/api.js';
import { rumOrders, RUM_WORKS, STILL, atRumWorks } from '../js/island/moneyMakers/config.js';
import { readFileSync } from 'node:fs';
import { toHarbor, fromHarbor } from '../js/island/coast.js';

test('the still is at the north aisle in foot coordinates and uses existing cottage slots only', () => {
  const { x, z, r } = RUM_WORKS;
  const [u, v] = fromHarbor(...toHarbor(x,z));
  assert.ok(Math.hypot(u-110,v+315.7) < 1e-6 && r < 3 && r > 1);
  const now = 2e12, sec = STILL.brewS * 1000;
  const timers = {
    'still:garden': {t0: now - sec/2},
    'still:gabled': {t0: now - sec},
    'still:dormer': {t0: now - sec},
    'plot:balcony': {t0: now - sec},
  };
  assert.deepEqual(rumOrders(id => id === 'ship_quarters', timers, now), []);
  const rows = rumOrders(id => ['garden','gabled','balcony'].includes(id), timers, now);
  assert.deepEqual(rows.map(o=>[o.id,o.phase]), [
    ['gabled','ready'], ['garden','brewing'], ['balcony','idle'],
  ]);
});

test('practice production reuses the same batch and does not consume ingredients or award bottles twice', async () => {
  const game = {gold: 50}, a = createMMApi({game});
  const slot = 'garden', key = 'still:' + slot, body = {kind:'still',slot,homegrown:true};
  a.st.goods = {...STILL.need};
  a.st.timers = {};
  assert.equal((await a.call('isl_timer_start', body)).ok, true);
  assert.equal((await a.call('isl_timer_start', body)).ok, false);
  assert.equal((await a.call('isl_timer_finish', body)).ok, false);
  assert.equal(a.qty('island_cane') + a.qty('island_spices'), 0);
  assert.equal(game.gold, 50);
  a.st.timers[key].t0 -= STILL.brewS * 1000 + 1;
  assert.equal(rumOrders(id => id===slot,a.timers())[0].phase, 'ready');
  assert.equal((await a.call('isl_timer_finish', body)).ok, true);
  assert.equal((await a.call('isl_timer_finish', body)).ok, false);
  assert.equal(a.qty('reserve_spiced_rum'), STILL.bottles);
  assert.equal(rumOrders(id => id===slot,a.timers())[0].phase, 'idle');
});

test('production and collection are factory-only; existing cottage batch IDs remain unchanged',()=>{
 const site = {...RUM_WORKS}, actor={x:site.x,y:20,z:site.z};
 const here=(w=actor, foot=true,house=false,down=false)=>atRumWorks(site,w,foot,house,down,()=>20);
 assert.equal(here(),true);
 assert.equal(here({...actor,x:site.x+site.r+.001}),false);
 assert.equal(here({...actor,y:22.5}),false);
 assert.equal(here(actor,false),false);
 assert.equal(here(actor,true,true),false);
 assert.equal(here(actor,true,false,true),false);
 const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
 const mm=read('js/island/moneyMakers/index.js'), houses=read('js/dock/houses.js');
 assert.doesNotMatch(mm,/installCottageStill|stillPrompt|stillAct|worksView|or your cottage still|at either still/);
 assert.doesNotMatch(houses,/PFP_MM\?\.houseRoom|spots\.still|PFP_MM\?\.stillAct/);
 assert.match(mm,/act: async \(a\) => \{\s*if \(!atWorks\(\)\) return ui\.close\(\)/);
 assert.match(mm,/isl_timer_finish',\{kind:'still',slot:cid\}/);
 assert.match(mm,/isl_timer_start',\{kind:'still',slot:cid,homegrown\}/);
 assert.match(read('js/inventory/ui.js'),/Bring 2 Island Cane and 1 Island Spices to Gallows Rum Works/);
});

test('factory panel opens, starts and bottles existing per-cottage orders; a stale or indoor click cannot brew',async()=>{
 const {runInNewContext}=await import('node:vm');
 const C=await import('../js/island/moneyMakers/config.js');
 const {ISLAND_GOODS,islKey}=await import('../js/inventory/islandGoods.js');
 const game={gold:80},api=createMMApi({game}),slot='garden',key='still:'+slot;
 api.st.timers={};
 api.st.goods={...STILL.need};
 const actor={...RUM_WORKS,y:20},houses={inHouse:false,cottages:()=>[{id:slot,name:'Garden Cottage'}]};
 let view=null,closed=0,calls=0;
 const orig=api.call.bind(api);
 api.call=async(...a)=>{calls++;return orig(...a);};
 const ui={get view(){return view;},open(v){view=v;v.html();},close(){view=null;closed++;},draw(){view?.html();}};
 const text=readFileSync(new URL('../js/island/moneyMakers/index.js',import.meta.url),'utf8');
 const body=text.slice(text.indexOf('  const stillOut ='),text.indexOf('  let rumBusy = false;'));
 const ctx={C,api,houses,owns:id=>id===slot,works:RUM_WORKS,W:()=>actor,walkerOn:()=>true,G:()=>20,battle:{me:{down:0}},ui,
  esc:String,gfmt:String,itemIconHtml:()=>'',islKey,ISLAND_GOODS,WHYS:{},practiceNote:()=>'',say:()=>{},itemsTxt:()=>'',refreshInv:()=>{},why:()=>''};
 runInNewContext(body+';globalThis.visitWorks=visitWorks;',ctx);
 // An old order already brewing in the original cottage slot is collectible here.
 api.st.timers[key]={t0:Date.now()-STILL.brewS*1000-1,meta:{out:'reserve_spiced_rum'}};
 ctx.visitWorks();assert.match(view.html(),/Bottle batch/);
 await view.act('collect');
 assert.equal(api.qty('reserve_spiced_rum'),STILL.bottles);
 assert.equal(api.st.timers[key],undefined);
 assert.equal(calls,1);
 ctx.visitWorks();const panel=view;assert.match(panel.html(),/Brew Reserve/);
 actor.x+=RUM_WORKS.r+1;
 await panel.act('home');assert.equal(calls,1);assert.equal(closed,1);
 ctx.visitWorks();assert.equal(view,null);
 actor.x=RUM_WORKS.x;
 houses.inHouse=true;ctx.visitWorks();assert.equal(view,null);
 houses.inHouse=false;ctx.visitWorks();await view.act('home');
 assert.equal(calls,2);assert.equal(api.qty('island_cane'),0);assert.match(view.html(),/is brewing/);
 api.st.timers[key].t0-=STILL.brewS*1000+1;await view.act('collect');
 assert.equal(api.qty('reserve_spiced_rum'),STILL.bottles*2);
 assert.equal(calls,3);
 await view.act('collect');assert.equal(calls,3);
});
