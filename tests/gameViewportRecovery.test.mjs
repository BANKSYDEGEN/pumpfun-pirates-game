import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {gameViewportSize,renderPixelRatio,phoneBufferBudget} from '../js/graphicsBudget.js';
const main=readFileSync(new URL('../js/main.js',import.meta.url),'utf8');
test('mobile page scale or stale narrow viewport cannot shrink the logical canvas; normal keyboard/toolbars still adjust height',()=>{
 for(const [width,height] of [[390,844],[844,390],[320,568],[414,896]]) {
  assert.deepEqual(gameViewportSize(width,height,{width:width/2.4,height:height/2.4,scale:2.4},true),[width,height]);
  assert.deepEqual(gameViewportSize(width,height,{width:width/2.4,height:height/2.4,scale:1},true),[width,height]);
  assert.deepEqual(gameViewportSize(width,height,{width,height:height-70,scale:1},true),[width,height-70]);
  assert.deepEqual(gameViewportSize(width,height,{width:width-.4,height:height-.4,scale:1.001},true),[width,height]);
  assert.deepEqual(gameViewportSize(width,height,null,true),[width,height]);
 }
 // Nonmobile retains its existing visible viewport sizing.
 assert.deepEqual(gameViewportSize(1920,1080,{width:1906,height:930,scale:1},false),[1906,930]);
 const w=390,h=844,budget=phoneBufferBudget({compact:true});
 const r=renderPixelRatio(w,h,1.5,false,budget);
 assert.ok(w*h*r*r<=budget.pixels&&r<=budget.ratio);
});
test('periodic mobile check schedules only actual divergence, coalesces, and ignores desktop/hidden/XR',()=>{
 const source=main.slice(main.indexOf('let resizeQueued = false'),main.indexOf("addEventListener('resize', queueResize);"));
 let now=0,logical=[390,844],want=[390,844],ratio=.75,reads=0,resizeCalls=0;const pending=[];
 const size={x:0,y:0},canvas={width:292,height:633,style:{width:'390px',height:'844px'}};
 const ctx={isMobile:true,document:{hidden:false},renderer:{xr:{isPresenting:false},
   getSize(o){reads++;[o.x,o.y]=logical},getPixelRatio:()=>ratio},
   performance:{now:()=>now},viewSize:()=>want,viewportSize:size,canvas,
   requestAnimationFrame:f=>pending.push(f),onResize(){resizeCalls++;logical=[...want];canvas.width=Math.floor(want[0]*ratio);canvas.height=Math.floor(want[1]*ratio);canvas.style.width=want[0]+'px';canvas.style.height=want[1]+'px';}};
 const run=vm.runInNewContext(source+'\nreconcileViewport',ctx);
 // Simulate two seconds of play: read sizes <= 9 times, no scheduled RAF.
 for(let i=0;i<120;i++){run();now+=1000/60;}
 assert.ok(reads<=9);assert.equal(pending.length,0);assert.equal(resizeCalls,0);
 want=[390,560];now+=250;run();run();assert.equal(pending.length,1);pending.shift()();
 assert.equal(resizeCalls,1);assert.equal(canvas.style.height,'560px');
 want=[390,844];now+=251;run();assert.equal(pending.length,1);pending.shift()();
 assert.equal(resizeCalls,2);assert.equal(canvas.style.height,'844px');
 canvas.style.width='163px';now+=251;run();assert.equal(pending.length,1);pending.shift()();
 assert.equal(resizeCalls,3);assert.equal(canvas.style.width,'390px');
 canvas.width=203;now+=251;run();assert.equal(pending.length,1);pending.shift()();
 assert.equal(resizeCalls,4);assert.equal(canvas.width,292);
 ctx.document.hidden=true;canvas.width=1;now+=251;run();assert.equal(pending.length,0);
 ctx.document.hidden=false;ctx.renderer.xr.isPresenting=true;now+=251;run();assert.equal(pending.length,0);
 delete ctx.renderer.xr.isPresenting;ctx.isMobile=false;now+=251;run();assert.equal(pending.length,0);
});
test('normal renderer loop initializes viewport declarations before animation starts; repaired CSS and canvas attrs do not change camera zoom controls',()=>{
 assert.ok(main.indexOf('let resizeQueued = false')<main.indexOf('renderer.setAnimationLoop('));
 assert.match(main,/function drawGameFrame\(\) \{\s*reconcileViewport\(\)/);
 assert.match(main,/canvas\.width !== Math\.floor\(w\*pr\) \|\| canvas\.height !== Math\.floor\(h\*pr\)/);
 const onResize=main.slice(main.indexOf('function onResize('),main.indexOf('let resizeQueued ='));
 assert.match(onResize,/Math\.min\(cap, requestedRatio \?\?/);
 assert.doesNotMatch(onResize,/camera\.zoom\s*=/);
});

test('height-only stale rotation or zoom report cannot crop an unfocused phone, while keyboard may shorten it',()=>{
 for (const [w,h] of [[390,844],[414,896],[320,568],[844,390]]) {
  const report={width:w,height:Math.round(h*.4),scale:1};
  assert.deepEqual(gameViewportSize(w,h,report,true,false),[w,h]);
  assert.deepEqual(gameViewportSize(w,h,report,true,true),[w,report.height]);
  assert.deepEqual(gameViewportSize(w,h,report,false,false),[w,report.height]);
 }
 assert.deepEqual(gameViewportSize(390,844,{width:390,height:390,scale:1},true),[390,844]);
 assert.deepEqual(gameViewportSize(390,844,{width:390,height:774,scale:1},true),[390,774]);
 assert.deepEqual(gameViewportSize(844,390,{width:844,height:280,scale:1},true),[844,280]);
 assert.deepEqual(gameViewportSize(390,844,{width:390,height:338,scale:2.4},true,true),[390,844]);
});

test('Safari double tap cannot shrink both reported viewport dimensions away from the actual CSS layout',()=>{
 for(const [width,height] of [[390,844],[844,390],[320,568],[414,896]]){
  const layout={width,height},small={width:Math.round(width*.4),height:Math.round(height*.4)};
  for(const scale of [2.5,1,undefined]){
   assert.deepEqual(gameViewportSize(small.width,small.height,{...small,scale},true,false,layout),[width,height]);
  }
  assert.deepEqual(gameViewportSize(width,height,{width,height:height-65,scale:1},true,false,layout),[width,height-65]);
  assert.deepEqual(gameViewportSize(width,height,{width,height:Math.round(height*.4),scale:1},true,true,layout),[width,Math.round(height*.4)]);
  assert.deepEqual(gameViewportSize(width,height,{width,height,scale:1},true,false,{width:0,height:0}),[width,height]);
 }
 const source=main.slice(main.indexOf('function viewSize()'),main.indexOf('function fitCamera('));
 const size=vm.runInNewContext(source+'\nviewSize',{document:{activeElement:null,documentElement:{clientWidth:390,clientHeight:844}},innerWidth:156,innerHeight:338,window:{visualViewport:{width:156,height:338,scale:2.5}},isMobile:true,gameViewportSize});
 assert.deepEqual(size(),[390,844]);
 assert.match(main,/const \[viewW0,viewH0\]=viewSize\(\)/,'initial renderer allocation also takes the real layout');
});
test('rapid touch releases cancel only native zoom on pointer-driven controls, not actual jump presses or modal clicks',()=>{
 const snippet=main.slice(main.indexOf('const gameTapTargets='),main.indexOf('function holdButton('));
 const registered=new Map(),doc={addEventListener(t,f,o){registered.set(t,{f,o});}};
 vm.runInNewContext(snippet,{document:doc,isMobile:true});
 assert.deepEqual([...registered.keys()],['touchend','gesturestart','gesturechange','dblclick']);
 assert.ok([...registered.values()].every(x=>x.o.capture===true&&x.o.passive===false));
 let canceled=0;
 const press=(target,kind='touchend',cancelable=true)=>{
  const record=registered.get(kind);record?.f({target:{closest:selector=>selector.split(',').includes(target)?{}:null},cancelable,preventDefault(){canceled++;}});
 };
 // No pointerdown listener is added, so legitimate repeated pointer presses
 // remain exactly the existing in-game jump edge triggers.
 press('#dk-jump','pointerdown');press('#dk-jump');press('#dk-jump','pointerdown');press('#dk-jump');
 assert.equal(canceled,2);
 press('#dk-jump','gesturestart');press('#dk-jump','dblclick');
 press('#dk-jump','touchend',false);
 for(const target of ['#bt-stance','#inventory','#pfp-ship-supply-rack button','#casino-ui button','#game','body','#menu-input'])press(target);
 assert.equal(canceled,4);
 const desktop=new Map();vm.runInNewContext(snippet,{document:{addEventListener(t){desktop.set(t,true);}},isMobile:false});
 assert.equal(desktop.size,0);
});
