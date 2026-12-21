import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const src=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
test('fresh and saved menu settings leave Tab free and preserve chosen non-Tab shortcut',async()=>{
 const fresh=await import('../js/keybinds.js?fresh-aura');
 assert.deepEqual(fresh.binds('menu'),['','']);
 assert.equal(fresh.setBind('menu',0,'Tab'),false);
 globalThis.localStorage={getItem:()=>JSON.stringify({menu:['Tab','KeyL'],weapon:['KeyQ','']})};
 try{
  const saved=await import('../js/keybinds.js?saved-aura');
  assert.deepEqual(saved.binds('menu'),['','KeyL']);
  assert.equal(saved.isKey('menu','Tab'),false);
  assert.equal(saved.isKey('menu','KeyL'),true);
  assert.equal(saved.isKey('weapon','KeyQ'),true);
 }finally{delete globalThis.localStorage;}
});
test('actual legacy key handler in active Harbor and arena never consumes Tab',()=>{
 const srcHandler=src('js/pvp.js').match(/addEventListener\('keydown', \(e\) => \{([^\n]*isKey\('menu'[^\n]*)\}\);/)?.[1];
 assert.ok(srcHandler);
 let opens=0;
 for(const where of ['harbor','arena']){
  // Deliberately simulate an old in-memory Tab binding independently of settings migration.
  const handle=new Function('active','where','isKey','toggleMenu','e',srcHandler).bind(null,true,where,(_,code)=>['Tab','KeyL'].includes(code),()=>opens++);
  for(const [code,shiftKey,defaultPrevented,expected] of [['Tab',false,false,0],['Tab',true,false,0],['KeyL',false,false,1],['KeyL',false,true,0]]){
   let prevented=0;const before=opens;handle({code,shiftKey,defaultPrevented,target:{tagName:'BUTTON'},preventDefault(){prevented++;}});
   assert.equal(prevented,expected,where);assert.equal(opens-before,expected,where);
  }
 }
});
test('explicit HUD and pad access, game Settings and spectator board remain separate',()=>{
 const pvp=src('js/pvp.js'), gamepad=src('js/gamepad.js'), main=src('js/main.js'), html=src('index.html');
 assert.match(pvp,/menuButton\.addEventListener\('click'.*if \(active\) toggleMenu\(\)/);
 assert.match(gamepad,/n === 'menu'.*getElementById\('btn-pvp-menu'\)\?\.click/);
 assert.match(main,/btn-set-pvpmenu.*toggleMenu\(true\)/);
 assert.match(pvp,/tap\('spec-board-tab', \(\) => setBoard/);
 assert.match(html,/id="pvp-waves-go"[^>]*>START STORM HUNT/);
 assert.doesNotMatch(html,/id="btn-pvp-menu"[^>]*\(Tab\)/);
});
