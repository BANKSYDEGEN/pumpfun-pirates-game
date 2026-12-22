import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync, existsSync} from 'node:fs';
import {stageTitleShip} from '../js/shipCompile.js';
const read = name => readFileSync(new URL('../'+name,import.meta.url),'utf8');
const boot = read('js/boot.js'), main = read('js/main.js');
const section = (s, first, last) => {
  const i = s.indexOf(first), j = s.indexOf(last,i + first.length);
  assert.ok(i >= 0 && j > i, first);
  return s.slice(i,j);
};

test('the title preloads exactly one ship kit for the chosen tier and connection', () => {
  const code = section(boot,'(function preloadShipKit()', '// Recover from real startup errors');
  for (const [ua, cores, saved, search, safe, compact, coarse, touch] of [
    ['Win',8,null,'',false,false], ['Win',4,null,'',false,true],
    ['Win',4,'high','',false,false], ['Win',8,'low','?quality=ultra',false,false],
    ['Win',8,'ultra','?quality=low',false,true], ['Win',8,'high','',true,true],
    ['Macintosh',8,'high','',false,true,false,5], ['iPhone',8,'high','',false,true],
    ['Android',8,'ultra','',false,true], ['Linux',8,'high','',false,true,true],
    ['Xbox Series X',8,null,'',false,false,true], ['PlayStation 5',8,null,'',false,true]
  ]) {
    const hints=[];
    vm.runInNewContext(code, {
      navigator:{userAgent:ua,hardwareConcurrency:cores,maxTouchPoints:touch||0},
      matchMedia:()=>({matches:!!coarse}),location:{search},URLSearchParams,
      document:{createElement:()=>({}),head:{appendChild:l=>hints.push(l)}},
      localStorage:{getItem:()=>saved},sessionStorage:{getItem:()=>safe?JSON.stringify({n:1,ts:Date.now()}):null}
    });
    assert.equal(hints.length,7);
    assert.equal(new Set(hints.map(h=>h.href)).size,7);
    assert.equal(hints[0].as,'fetch');assert.equal(hints[0].crossOrigin,'anonymous');
    for (const h of hints) {
      assert.equal(/_lo\./.test(h.href),compact,h.href+' '+ua);
      assert.ok(existsSync(new URL('../'+h.href, import.meta.url)));
      if(h.as==='image')assert.equal(h.crossOrigin,undefined);
    }
  }
});

test('a slow connection never clears good files or interrupts progress at the watchdog deadline', () => {
  const timers=[],nodes=[];
  let reloads=0,reads=0,ready=false;
  const panel={appendChild:n=>nodes.push(n)};
  const ctx={
    navigator:{userAgent:'Windows'},location:{search:'?pad=0',hostname:'example.test',reload:()=>reloads++},
    window:{caches:{}},caches:{keys:()=>{reads++;return Promise.resolve([]);}},
    document:{documentElement:{classList:{contains:()=>ready}},querySelector:()=>panel,
      getElementById:()=>({classList:{contains:()=>ready}}),
      createElement:()=>({addEventListener(type,fn){this[type]=fn;}})},
    setTimeout:(fn,ms)=>timers.push([fn,ms]),addEventListener(){},matchMedia:()=>({matches:false})
  };
  vm.runInNewContext(boot,ctx);
  const timeout=timers.find(t=>t[1]===30000)[0];
  timeout();
  assert.equal(reloads,0);assert.equal(reads,0);assert.equal(nodes.length,2);
  assert.equal(nodes[1].textContent,'RELOAD');
  ready=true;nodes[1].click();timeout();assert.equal(reloads,0);assert.equal(nodes.length,2);
});

function title() {
  const frames=[],events=[];
  let time=0, current=true, blocked=false;
  const build=stageTitleShip({
    frame:f=>frames.push(f), budget:1, now:()=>time++, key:'base',
    current:()=>current, canAdvance:()=>!blocked, dispose:m=>events.push('dispose '+m.key),
    publish:m=>events.push('publish '+m.key),
    *build(work) {
      events.push('start'); work.mesh={key:'base'};
      try {yield; events.push('rig'); yield; return work.mesh;}
      finally {events.push('close');}
    }
  });
  return {events,build,step:()=>frames.shift()?.(),leave:()=>{current=false;}, block:()=>{blocked=true;}};
}

test('the title paints first, then a single matching ship can finish on click or in the background',()=>{
  for(const clickAfter of [0,1,2,3]){
    const c=title();assert.deepEqual(c.events,[]);
    for(let i=0;i<clickAfter;i++)c.step();
    const chosen=c.build.take('base');
    if(clickAfter<3)assert.equal(chosen.key,'base');else assert.equal(chosen,null);
    c.step();c.build.cancel();
    assert.deepEqual(c.events,['start','rig','close',...(clickAfter===3?['publish base']:[])]);
  }
});

test('admission pauses speculative assembly and may still drain the exact selected ship',()=>{
  const c=title();c.step();c.block();
  c.step();c.step();assert.deepEqual(c.events,['start']);
  assert.equal(c.build.take('base').key,'base');
  c.step();assert.deepEqual(c.events,['start','rig','close']);
});

test('a different saved loadout or leaving the title retires staged work without publishing it',()=>{
  for(const leave of [false,true]) {
    const c=title();c.step();
    if(leave)c.leave();else assert.equal(c.build.take('upgraded'),null);
    c.step();c.build.cancel();
    assert.deepEqual(c.events,['start','close','dispose base']);
  }
});

test('the real title awaits the selected kit and compiles the complete ship before revealing the menu',()=>{
  const init=section(main,'// Prepare the selected-tier','// The first deck can use');
  assert.ok(init.indexOf('await shipKitReady') < init.indexOf('compileShip(titleLevels, shipOpts())'));
  assert.match(init,/let player = makeTitlePlayer\(\)/);
  assert.doesNotMatch(init,/harborShipModel|remoteHullSpec|stageTitleShip/);
  assert.ok(main.indexOf('let player = makeTitlePlayer()') < main.indexOf("document.documentElement.classList.add('pfp-booted')"));
});

test('profile restore reuses matching hulls and never accepts a compact title model as playable',()=>{
  const sync=section(main,'function syncRunShip(levels)', 'function rebuildPlayerShip(levels)');
  for(const [mounted,wanted,count] of [
    ['base','base',0],['base','diamond',1],[null,'base',1],
    [null,'upgraded',1]
  ]) {
    let builds=0;
    const ctx={player:{mesh:{userData:{key:mounted,harborModel:!mounted}}},
      skinBuildKey:l=>l.key,shipOpts:()=>({}),
      rebuildPlayerShip:l=>{builds++;return {userData:{key:l.key}};}
    };
    const mesh=vm.runInNewContext(sync+'\nsyncRunShip',ctx)({key:wanted});
    assert.equal(mesh.userData.key,wanted);assert.ok(!mesh.userData.harborModel);
    assert.equal(builds,count);
  }
  const fresh=vm.runInNewContext(section(main,'function freshPlayer(mesh)','// Prepare the selected-tier')+'\nfreshPlayer');
  const hull={},a=fresh(hull);a.cd.port=10;a.hp=0;a.anchor=true;a.yaw=2;a.speed=3;
  const b=fresh(hull);
  assert.equal(b.mesh,hull);
  assert.deepEqual([b.hp,b.anchor,b.yaw,b.speed,b.cd.port],[100,false,0,0,0]);
});

test('Enter overlaps the two admitted paths but cannot start the game before the profile and detail kit are ready', async () => {
  const events = [];
  let completeKit, giveModule, admit;
  const button = {childNodes:[],replaceChildren(){},setAttribute(){}, removeAttribute(){}};
  const profile = {id: 'ticket'};
  const api = {prepare: async ticket => events.push(ticket.id), spectate: watch => events.push(watch)};
  const ctx = {
    $:()=>button, performance, window:{__pfpLoad:{titleMs:750}}, pvp:null, pvpCtx:{}, DOCK_ON:true, dock:null, game:{state:'title'}, arrivalState(){}, joinEpoch:()=>1,
    warmDockEntry:()=>events.push('hints'), prepareHarborArt:()=>events.push('art'),
    prepareHarborLayout:()=>events.push('terrain'),
    requestJoin:()=>new Promise(r=>{admit=r;events.push('gate');}),
    fetchModule:()=>new Promise(r=>{giveModule=r;events.push('code');}),
    loadEntryProfile:async ready=>{events.push('guest');await ready;return profile;},
    shipKitReady:new Promise(r=>completeKit=r),
    startGame:mode=>events.push(mode), dockLoad:()=>events.push('world')
  };
  const src = section(main, 'let enteredAt = null','function toTitle()').replace("import('./pvp.js')","fetchModule()");
  const start = vm.runInNewContext(src+'\nstartPvp',ctx);
  const pending = start();
  const flush = () => new Promise(r=>setImmediate(r));
  await flush();
  assert.deepEqual(events,['code','gate','hints','art']);
  admit('enter'); await flush();
  assert.deepEqual(events.slice(4), ['terrain','guest']);
  giveModule({createPvp(){events.push('control'); return api;}});
  await flush();
  assert.deepEqual(events.slice(6), ['control','ticket']);
  completeKit(); await pending;
  assert.deepEqual(events.slice(8),[false,'pvp','world']);
  assert.equal(ctx.window.__pfpLoad.titleMs,750);
  assert.ok(ctx.window.__pfpLoad.profileMs>=ctx.window.__pfpLoad.admittedMs);
  assert.equal(ctx.window.__pfpLoad.enterToDockMs,undefined);
});

test('playability waits for an uncovered visible frame and measures both clocks without rounding a miss down',()=>{
  const end=section(main,'  // No background merge scans','  harborResumeTick();');
  const finish=section(main,'function recordDockArrival()', '\n}');
  for(const [now,click,met,pageMet] of [[3000,0,true,true],[3200,200,true,false],[3200.01,200,false,false]]) {
    let count=0;
    const ctx={window:{__pfpLoad:{}},document:{hidden:false},glLost:false,
      performance:{now:()=>now},enteredAt:click,PLAY_TARGET_MS:3000,
      dockCover:{style:{display:'flex'}},dock:{on:false},pvp:{where:'harbor'},
      game:{state:'playing'},announcePlayable:()=>{count++;ctx.window.__pfpPlayable=true;}};
    const run = vm.runInNewContext(finish+'\n}\n()=>{\n'+end+'\n}',ctx);
    run();ctx.dock.on=true;run();
    ctx.glLost=true;ctx.dockCover.style.display='none';run();
    ctx.glLost=false;ctx.document.hidden=true;run();
    assert.equal(count,0);assert.equal(ctx.window.__pfpLoad.dockMs,undefined);
    ctx.document.hidden=false;run();run();
    assert.equal(count,1);assert.equal(ctx.enteredAt,null);
    assert.equal(ctx.window.__pfpLoad.enterToDockMs,Math.round(now-click));
    assert.equal(ctx.window.__pfpLoad.metTarget,met);
    assert.equal(ctx.window.__pfpLoad.pageToDockMetTarget,pageMet);
  }
});

test('dock art starts ahead of the loader graph once, with the selected tier and legacy switches',()=>{
  for(const [search,low,names] of [
    ['',false,['town_kit','nature_kit','docks','battery']],
    ['nature=0&docksglb=0',true,['town_kit','battery']],
    ['batteryglb=0&plaza=1',false,['town_kit','nature_kit']]
  ]) {
    const links=[];
    const document={createElement:()=>({}),head:{appendChild:link=>links.push(link)}};
    const hint=vm.runInNewContext(section(main,'const harborArtHints =','function prepareHarborArt()')+'\nhintHarborArt',{document});
    for(let pass=0;pass<2;pass++)hint(low,new URLSearchParams(search));
    assert.deepEqual(links.map(l=>l.href),names.map(n=>'assets/island/'+n+(low?'_low':'')+'.glb'));
    for (const l of links) {
      assert.equal(l.as,'fetch'); assert.equal(l.crossOrigin,'anonymous'); assert.equal(l.rel,'preload');
      assert.ok(existsSync(new URL('../'+l.href, import.meta.url)));
    }
  }
});
