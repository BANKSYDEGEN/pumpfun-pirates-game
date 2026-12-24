import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import './helpers/threeRegister.mjs';
import {holidayAt,easterSunday,ballState,newYearTarget,HOLIDAYS,holidayChoice} from '../js/holidayCalendar.js';
globalThis.location={hostname:'localhost',search:'?coast=1',href:'http://localhost/?coast=1'};
const AW=await import('../js/adminWorld.js');
const server=await import('../supabase/functions/pvp/adminWorld.ts');
const {adminAction}=await import('../supabase/functions/pvp/admin.ts');
const T=await import('three');
const FM=await import('../js/island/foot.js');
const CO=await import('../js/island/coast.js');
const {lighthouseGallery}=await import('../js/dock/lighthouseClimb.js');
const {default:round,_hb}=await import('../js/island/areas/hillRound.js');
const {createHolidayDisplay,holidaySites}=await import('../js/island/holidayDisplay.js');
const {holidayBatch,PALETTES}=await import('../js/island/holidayCraft.js');
const {launchSites}=await import('../js/island/holidayRoutes.js');
const {showSeconds,createFireworkShow}=await import('../js/island/holidayFireworks.js');
const {landingPlan}=await import('../js/island/summit.js');
const {winterMaterials}=await import('../js/island/winterCraft.js');
if(!_hb.L)round.register({H:FM.H,INTERACT:[],AREA_DECKS:[],poi(){},addDeck(){},addBox(){},addCirc(){return {};}});
const tower=(x,z,h)=>({position:new T.Vector3(x,2.4,z),userData:{gallery:lighthouseGallery(h,0)}});
const [x,z]=CO.t2w(6,-12.4);
const options=(theme,low)=>({theme,low,CO,FM,parent:new T.Group(),ground:FM.H,plaza:{x,z,yaw:CO.t2wYaw(0),groundY:()=>2.73},
  layout:{harborToFoot:(x,z)=>[x,z],decks:['west','east','peak','castle'].map((site,i)=>({
    x:100+i*50,z:-300,y:68,yaw:i*1.12,landing:landingPlan(site,()=>0)}))},
  foot:{H:FM.H,lighthouses:[tower(...CO.t2w(CO.MOLE.lx,CO.MOLE.lz1),20),tower(...CO.t2w(CO.ISLET.lx,CO.ISLET.lz),14)]}});

test('Eastern midnight boundaries, including leap day, summer DST, December handover and January wrap',()=>{
  const cases=[
    ['2026-12-01T05:00Z','off','christmas'],['2026-12-26T05:00Z','christmas','newyear'],
    ['2027-01-04T05:00Z','newyear','off'],['2028-02-01T05:00Z','off','valentine'],
    ['2028-03-01T05:00Z','valentine','off'],['2027-03-22T04:00Z','off','easter'],
    ['2027-03-29T04:00Z','easter','off'],['2026-07-01T04:00Z','off','july'],
    ['2026-08-01T04:00Z','july','off'],['2026-10-01T04:00Z','off','halloween'],
    ['2026-11-01T04:00Z','halloween','off']];
  for(const [at,before,after] of cases){
    assert.equal(holidayAt(Date.parse(at)-1),before,at);assert.equal(holidayAt(Date.parse(at)),after,at);
  }
  for(const d of ['2024-03-31','2026-04-05','2027-03-28','2028-04-16','2038-04-25']){
    assert.equal(easterSunday(+d.slice(0,4)),Date.parse(d));
    for(let i=-6;i<=0;i++)assert.equal(holidayAt(Date.parse(d)+864e5*i+432e5),'easter');
    assert.equal(holidayAt(Date.parse(d)-7*864e5+432e5),'off');
  }
});
test('auto theme, manual weather and Off are independent, including overlap day',()=>{
  const game={mode:'pvp'}, day=Date.parse('2026-12-26T21:00Z');
  AW.applyWeather({},game,day);assert.equal(game.holiday,'newyear');assert.ok(game.snow);
  for(const [holiday,storm,snow] of [['off',null,false],['halloween',.275,true],['christmas',0,false],['christmas',null,true],['easter',null,false]]){
    const env=AW.envStep({storm},{k:'holiday',id:holiday});
    AW.applyWeather(env,game,day);assert.equal(game.holiday,holiday);assert.equal(game.snow,snow);
    assert.equal(AW.envStep(env,{k:'time',id:'sunset'}).holiday,holiday);
  }
});
test('owner API persists all allowed choices and drops unknown data, serves a clock without peer authority',async()=>{
  let stored={pieces:{},updated_at:'2026-12-23T00:00:00.000Z'};
  const db={from(){return {select:()=>({eq:()=>({maybeSingle:async()=>({data:stored})})}),update(next){return {eq:()=>({eq:()=>({select:async()=>{stored=next;return{data:[{id:'island'}]};}})})};}};}};
  const now=Date.parse('2026-12-23T17:00Z');
  const action=(owner,key,data)=>adminAction({db,json:(status,body)=>({status,body}),now:()=>now,whoAmI:async()=>({owner})},key,data);
  assert.equal((await action(false,'admin_world_put',{set:{'!env':{holiday:'july'}}})).status,403);
  for(const id of [...Object.keys(HOLIDAYS),'constructor','__proto__',{},null]){
    const clean=server.cleanEnv({holiday:id,holidayRehearsal:123});
    assert.equal(clean.holiday??'auto',holidayChoice(id));
    assert.equal(clean.holidayRehearsal,undefined);
    assert.equal((await action(true,'admin_world_put',{set:{'!env':{holiday:id}}})).status,200);
    const get=await action(false,'admin_world_get',{});
    assert.equal(get.body.serverNow,now);assert.equal(get.body.holidayV1,true);assert.equal(get.body.world['!env'].holiday??'auto',holidayChoice(id));
  }
});
test('admin dropdown dispatch, double input, local rehearsal isolation, discard and server-clock rollover',async()=>{
  const game={mode:'pvp'}, writes=[], world={};
  const wa=AW.createWorldAdmin({game,dock:()=>null,isOwner:()=>true,send(){},toast(){},
    invRead:async()=>({ok:true,world,holidayV1:true,serverNow:Date.parse('2027-07-02T05:00Z')}),
    call:async(k,v)=>{writes.push(v);Object.assign(world,v.set);return {ok:true,world};}});
  const select=id=>wa.input({dataset:{wi:'holiday'},value:id});
  await wa.fetchWorld();select('easter');select('easter');
  wa.click({dataset:{w:'sync'}});select('newyear');wa.click({dataset:{w:'rehearse'}});
  await wa.flush();assert.equal(writes.length,1);assert.equal(writes[0].set['!env'].holiday,'easter');
  assert.ok(game.holidayRehearsal);assert.equal(game.holiday,'newyear');
  await wa.fetchWorld();assert.equal(game.holiday,'newyear');
  await wa.click({dataset:{w:'discard'}});assert.equal(game.holiday,'easter');assert.equal(game.holidayRehearsal,0);
  assert.equal(writes.length,1);select('auto');await wa.flush();assert.equal(game.holiday,'july');
  game.holidayOffset=Date.parse('2027-10-31T17:00Z')-Date.now();wa.frame(4000);
  assert.equal(game.holiday,'halloween');assert.equal(writes.length,2);
});
test('legacy weather updates cannot erase the shared holiday or any terrain and population records',()=>{
  const original={'!env':{holiday:'halloween',mode:'hold',phase:.5,t:1,storm:null},'!pop_land_pilly':{enabled:false},'!col_abcde':{s:'box',x:5,z:2,w:1,d:3,y0:0,y1:3},'t:5,-2':{h:17},'chest_archive':{saved:1}};
  let r=server.mergeWorld(original,{'!env':{mode:'hold',phase:.75,storm:.42}});
  assert.equal(r.pieces['!env'].holiday,'halloween');assert.equal(r.pieces['!env'].phase,.75);
  for(const k of Object.keys(original).filter(k=>k!=='!env'))assert.deepEqual(r.pieces[k],original[k],k);
  r=server.mergeWorld(r.pieces,{'!env':{holiday:'auto',mode:'hold',phase:.75,storm:.42}});
  assert.equal(r.pieces['!env'].holiday,undefined);
  assert.equal(original['!env'].holiday,'halloween');
});
test('old server permits local holiday preview but never writes a holiday override, and shared weather still works',async()=>{
  const game={mode:'pvp'},writes=[],world={};
  const wa=AW.createWorldAdmin({game,dock:()=>null,isOwner:()=>true,send(){},toast(){},
    invRead:async()=>({ok:true,world}),call:async(k,v)=>{writes.push(v);Object.assign(world,v.set);return{ok:true,world}}});
  const select=id=>wa.input({dataset:{wi:'holiday'},value:id});
  await wa.fetchWorld();select('halloween');assert.equal(game.holiday,'halloween');await wa.flush();assert.equal(writes.length,0);
  await wa.click({dataset:{w:'discard'}});assert.notEqual(game.holiday,'halloween');
  wa.click({dataset:{w:'storm',id:'clear'}});await wa.flush();assert.equal(writes.length,1);assert.equal(writes[0].set['!env'].storm,0);assert.equal(writes[0].set['!env'].holiday,undefined);
});
test('ball reaches the bottom at local midnight for late joins and across calendar years',()=>{
  for(const year of [2027,2028,2040]){
    const t=new Date(year,0,1).getTime();
    for(const [dt,progress] of [[-65000,0],[-60000,0],[-30000,.5],[0,1],[62000,1],[86400000,1]]){
      assert.equal(newYearTarget(t+dt),t);
      const s=ballState(t+dt);assert.equal(s.drop,progress);assert.equal(s.year,year);assert.equal(s.celebrating,dt===0);
    }
  }
});
test('fireworks are synchronized at three Rooks, tavern, harbor and both ends of Hill Street',()=>{
  const sites=launchSites(options('july',false));
  assert.deepEqual(sites.map(s=>s.id),['harbor','tavern','hill-street','hill-crown','red_rook','blue_rook','yellow_rook']);
  const day=Date.UTC(2027,6,4,16);
  for(const theme of ['newyear','july']){
    const start=day-day%90000+3000;
    assert.equal(showSeconds(theme,start,.5),-1);
    assert.equal(showSeconds(theme,start,.8),3);
    assert.equal(showSeconds(theme,start+90000,.04),3);
    assert.equal(showSeconds(theme,start+30000,.04),-1);
    assert.equal(showSeconds(theme,start,.5,start-1234),1.234);
    for(const low of [true,false]){
      const root=new T.Group(),fx=createFireworkShow(root,theme,low,sites);
      for(const s of sites){
        fx.update(start,.8,null,s);
        const mesh=root.getObjectByName(theme+'_fireworks'),geo=mesh.geometry;
        assert.ok(mesh.visible && geo.drawRange.count>0 && geo.drawRange.count<=geo.attributes.position.count);
        assert.ok(geo.attributes.position.array.every(Number.isFinite));
        const hasBurst=Array.from({length:geo.drawRange.count},(_,i)=>i).some(i=>{
          const p=geo.attributes.position;
          return Math.hypot(p.getX(i)-s.x,p.getZ(i)-s.z)<s.spread+12 && p.getY(i)>s.y+10;
        });
        assert.ok(hasBurst,s.id);
      }
      fx.update(start,.5,null,sites[0]);assert.equal(root.children.length,0);fx.dispose();
    }
  }
  assert.equal(showSeconds('newyear',new Date(2027,0,1,0,0,3).getTime(),.5),3);
  assert.equal(showSeconds('newyear',new Date(2026,11,31,23,59,15).getTime(),.9),-1);
});
for(const low of [true,false])for(const theme of Object.keys(PALETTES)){
  test(theme+' / '+(low?'mobile':'desktop')+' streets, GPU budgets, plaza animation and cleanup',()=>{
    const opt=options(theme,low), sites=holidaySites(opt), materials=winterMaterials({value:0},low);
    assert.equal(sites.length,24);
    let tris=0, bulbs=0;
    for(const site of sites){
      const b=holidayBatch(theme,low);site.build(b);
      const g=b.finish(site.id,materials);
      assert.equal(g.children.length,2);bulbs+=g.userData.bulbs;
      for(const m of g.children){
        const geo=m.geometry;tris+=geo.index.count/3;
        assert.ok(geo.index.array.every(i=>i<geo.attributes.position.count));
        for(const a of Object.values(geo.attributes))assert.ok(a.array.every(Number.isFinite),site.id);
        geo.dispose();
      }
    }
    materials.trim.dispose();materials.glass.dispose();
    console.log({theme,low,tris,bulbs});
    assert.ok(tris<(low?65000:115000));assert.ok(bulbs>2000);
    const disp=createHolidayDisplay(opt), root=opt.parent, t=new Date(2027,0,1).getTime();
    for(let i=0;i<140;i++)disp.update({x,z},1,t-60000);
    assert.ok(root.getObjectByName(theme+'_plaza'));assert.ok(root.getObjectByName(theme+'_harbor-jetties'));
    if(theme==='newyear'){
      const ball=root.getObjectByName('newyear_ball');assert.equal(ball.position.y,16.46);
      disp.update({x,z},2,t-30000);assert.ok(Math.abs(ball.position.y-11.66)<.001);
      disp.update({x,z},3,t+2000);assert.ok(Math.abs(ball.position.y-6.86)<.001);
      const fx=root.getObjectByName('newyear_fireworks');assert.ok(fx.visible&&fx.geometry.drawRange.count>0);
      disp.update({x,z},4,t+26000);assert.equal(fx.visible,false);
    }
    const shapes=new Set(), freed=new Set();
    root.traverse(m=>{if(m.geometry){
      shapes.add(m.geometry);m.geometry.addEventListener('dispose',()=>freed.add(m.geometry));
      for(const a of Object.values(m.geometry.attributes))assert.ok(a.array.every(Number.isFinite));
    }});
    disp.update({x:9000,z:8000},5,t);assert.equal(root.children.length,0);assert.equal(freed.size,shapes.size);
    disp.update({x,z},6,t);disp.dispose();disp.dispose();assert.equal(root.children.length,0);
  });
}
test('holiday swap during import does not spawn stale geometry, including while sheltered',async()=>{
  const source=readFileSync(new URL('../js/dock/world.js',import.meta.url),'utf8');
  const state=source.slice(source.indexOf('  let wonderland='),source.indexOf('  // ---- the main island'));
  const tick=source.slice(source.indexOf('  function clearDisplay'),source.indexOf('  let harborLife=null'));
  let theme='off',resolve,loads=0;
  const log=[],load=()=>{loads++;return new Promise(r=>resolve=r);};
  const {tickHoliday:frame,setSurfaceWeather:weather}=new Function('load','holiday','FM','layout','foot','LOW','weather','weatherShelter','HARBOR_HOLIDAY_SITE','holidayTime','rehearsal',
    state+tick.replace("import('../island/holidayDisplay.js')",'load()')+'\nreturn {tickHoliday,setSurfaceWeather};'
  )(load,()=>theme,FM,{CO,footToHarbor:(x,z)=>[x,z]},{root:new T.Group()},true,{step(){}},{},{lx:6,lz:-12.4},Date.now,null);
  frame({},0);assert.equal(loads,0);theme='easter';frame({},1);assert.equal(loads,1);
  theme='off';resolve({createHolidayDisplay:({theme})=>{log.push(theme);return {update(){},dispose(){log.push('end');}};}});
  await new Promise(r=>setImmediate(r));frame({},2);assert.deepEqual(log,[]);
  theme='july';frame({},3);theme='halloween';frame({},4);theme='christmas';weather(0,true,.01);
  assert.deepEqual(log,['july','end','halloween','end']);assert.equal(loads,1);
});
