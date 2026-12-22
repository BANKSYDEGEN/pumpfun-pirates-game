import {readFileSync} from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';

const read = path => readFileSync(new URL('../js/' + path, import.meta.url), 'utf8');
const dockSource = read('dock/index.js');
const battleSource = read('onfoot/battle.js');
const dockKey = dockSource.slice(dockSource.indexOf('const onKeyDown = (e) => {') + 'const onKeyDown = '.length, dockSource.indexOf('\n  const onKeyUp')).trim().replace(/;$/, '');
const stanceKeys = battleSource.slice(battleSource.indexOf("  addEventListener('keydown', (e) => {\n    if (!STANCES_ON"), battleSource.indexOf('  let msgT = 0;'));
const make = (src, globals) => new Function(...Object.keys(globals), src)(...Object.values(globals));

function fixture({slots=['board','skin',null,'fish'],hidden=-1,modal=false,chat=false,map=false,deck=false,weapon='KeyQ',firstHelm=false,offshore=false,sail='KeyW'}={}) {
  const counts={board:0,skin:0,dive:0,fish:0,helm:0,stance:0,close:0,exitHelm:0,sail:0,hull:0};
  const el = (hidden=false) => ({hidden,getClientRects:()=>hidden?[]:[{}]});
  const buttons = [0,1,2,3].map(i=>el(i===hidden));
  const picker = {isOpen:false,close(){counts.close++;this.isOpen=false;},handleKeyDown(e){if(!this.isOpen)return false;e.stopImmediatePropagation();e.preventDefault();if(!e.repeat&&['Escape','KeyQ'].includes(e.code))this.close();return true;}};
  const data = {
    board:['E','board',()=>counts.board++],
    skin:['Q','dockSkin',()=>{counts.skin++;picker.isOpen=true;}],
    dive:['Q','swimUnder',()=>counts.dive++],
    hull:['H','hull',()=>counts.hull++],
    fish:['F','portableFish',()=>counts.fish++],
  };
  const [actA,actB,actC,actD] = slots.map(k=>data[k]&&({key:data[k][0],tag:data[k][1],fn:data[k][2]}));
  const doc={getElementById:()=>null,querySelector:()=>null,documentElement:{classList:{contains:n=>n==='pfp-chat-open'&&chat}}};
  const context = {
    landScope:null,landScopeKeys:new Set(),rosterPanel:null,tavern:null,sideStory:null,islandPirates:null,story:null,on:true,casinoUi:null,treasure:{isOpen:false},ADM:{frozen:false},window:{},document:doc,
    squadHall:null,houses:null,inventory:null,imap:{isOpen:map},isKey:(act,key)=>(act==='weapon'&&key===weapon)||(act==='sailUp'&&key===sail),
    game:{state:'playing'},anyModalOpen:()=>modal,skinPick:picker,sharkPunchPrompt:()=>null,
    fishingKeyFor:()=>weapon==='KeyF'?'KeyK':'KeyF',confirmedRod:()=>true,portableRod:{label:()=>slots.includes('fish'),press:()=>counts.fish++},portableContext:()=>true,deckWalk:deck?{surface:{nearHelm:()=>true}}:null,
    leaveDeckScope:()=>false,stopDeckWalk:()=>counts.helm++,canoe:null,shipHull:null,onFoot:!firstHelm&&!offshore,zip:null,
    takeHelm:()=>counts.helm++,firstDockHelm:()=>firstHelm,exitDockHelm:()=>counts.exitHelm++,docking:{mode:firstHelm?'docked':'sea'},P:()=>({anchor:offshore}),
    setSail:()=>counts.sail++,enterHull:()=>counts.hull++,
    actA,actB,actC,actD,buttons,getComputedStyle:()=>({visibility:'visible'}),press:a=>a?.fn(),
    crouchInput:{keyDown:()=>false},walker:{active:true,w:{},onKey:()=>false},
  };
  const dock=make('return ('+dockKey+')',context);
  const battle=make('let fn; const addEventListener=(_type,listener)=>fn=listener;'+stanceKeys+'\nreturn fn;',{
    ...context,STANCES_ON:true,me:{onFoot:!firstHelm},cycleStance:()=>counts.stance++,stanceForKey:()=>null,
  });
  const emit=(code,target={tagName:'BODY'},repeat=false)=>{
    const event={code,target,repeat,stopped:false,defaultPrevented:false,
      stopImmediatePropagation(){this.stopped=true;},stopPropagation(){this.stopped=true;},preventDefault(){this.defaultPrevented=true;}};
    dock(event);
    if (!event.stopped) battle(event);
    return event;
  };
  return {emit,counts,picker};
}

test('visible berth prompt consumes Q before weapon even with other prompts and holds only open once',()=>{
  for(let i=0;i<4;i++){
    const slots=[null,null,null,null];slots[i]='skin';slots[(i+1)%4]='board';slots[(i+2)%4]='fish';
    const {emit,counts,picker}=fixture({slots});
    assert.equal(emit('KeyQ').stopped,true);
    assert.equal(picker.isOpen,true);
    emit('KeyQ',undefined,true);
    assert.equal(counts.skin,1); assert.equal(counts.stance,0); assert.equal(counts.close,0);
    emit('KeyQ'); assert.equal(counts.close,1); assert.equal(picker.isOpen,false);
    emit('KeyF'); assert.equal(counts.fish,1);
  }
});
test('hidden prompts do not take Q; normal weapons respect their actual binding',()=>{
  const hidden=fixture({hidden:1}); hidden.emit('KeyQ');assert.equal(hidden.counts.skin,0);assert.equal(hidden.counts.stance,1);
  const remapped=fixture({slots:['board',null,null,null],weapon:'KeyK'});
  remapped.emit('KeyQ'); assert.equal(remapped.counts.stance,0);
  remapped.emit('KeyK'); assert.equal(remapped.counts.stance,1);
});
test('typing is not a skin or weapon shortcut, including textarea and generic textbox',()=>{
  for(const target of [{tagName:'INPUT'},{tagName:'TEXTAREA'},{isContentEditable:true},{closest:s=>s==='[role="textbox"]'?{}:null}]){
    const {emit,counts}=fixture();assert.equal(emit('KeyQ',target).defaultPrevented,false);assert.equal(counts.skin,0);assert.equal(counts.stance,0);
  }
  for(const blockers of [{modal:true},{chat:true}]) { const {emit,counts}=fixture(blockers);emit('KeyQ');assert.equal(counts.skin,0);assert.equal(counts.stance,0); }
});
test('dive and return to helm retain Q precedence; fishing still uses F',()=>{
  const dive=fixture({slots:['board','dive',null,'fish']});dive.emit('KeyQ');dive.emit('KeyF');assert.equal(dive.counts.dive,1);assert.equal(dive.counts.fish,1);assert.equal(dive.counts.stance,0);
  const deck=fixture({deck:true,slots:[null,null,null,null]});deck.emit('KeyQ');assert.equal(deck.counts.helm,1);assert.equal(deck.counts.skin,0);assert.equal(deck.counts.stance,0);
});

test('docked wheel in either perspective claims exit, blocks legacy shore/hull shortcuts, and honors remapped sail',()=>{
  const {emit,counts}=fixture({slots:[null,null,null,null],firstHelm:true,sail:'KeyK'});
  assert.equal(emit('KeyE').stopped,true);
  emit('KeyE',undefined,true);
  emit('KeyH'); emit('KeyQ'); emit('KeyW'); emit('KeyK');
  assert.equal(counts.exitHelm,1);
  assert.equal(counts.hull,0);
  assert.equal(counts.board,0);
  assert.equal(counts.stance,0);
  assert.equal(counts.sail,1);
});

test('docked deck walk no longer displays the redundant Ship View button',()=>{
  const source=readFileSync(new URL('../js/dock/index.js',import.meta.url),'utf8');
  assert.doesNotMatch(source,/['"]SHIP VIEW['"]/);
  assert.match(source,/surf\.nearHelm\(\)\?\{label:'TAKE HELM'/);
  assert.match(source,/deckWalk\.atSea\?\{label:'RETURN TO HELM'/);
});

test('third-person helm exits at the physical stand with no legacy shore or hull buttons',()=>{
  const helmFn=dockSource.match(/const firstDockHelm = (.+?);/s)[1];
  const exitFn=dockSource.match(/const exitDockHelm = (.+?);/s)[1];
  let calls=[];
  for(const first of [false,true]){
    const release=first?()=>calls.push('first-view-release'):null;
    const context={on:true,docking:{mode:'docked'},deckWalk:null,onFoot:false,canoe:null,shipHull:null,leaveFirstDockHelm:release,startDeckWalk:(...args)=>calls.push(args)};
    assert.equal(make('return ('+helmFn+')',context)(),true);
    make('return ('+exitFn+')',context)();
  }
  assert.deepEqual(calls,[[false,true],'first-view-release']);
  const branch=dockSource.slice(dockSource.indexOf('else if (firstDockHelm()) {'),dockSource.indexOf("else if (docking.mode === 'sea' && s.alive"));
  assert.match(branch,/SET SAIL/);assert.match(branch,/EXIT HELM/);
  assert.doesNotMatch(branch,/GO ASHORE|ENTER HULL|WALK DECK/);
});


test('F fishes without stealing E starboard at the offshore helm or H hull; deck E never casts',()=>{
  const sea=fixture({offshore:true,slots:['hull',null,null,'fish']});
  assert.equal(sea.emit('KeyE').stopped,false,'fall through to gameplay starboard binding');
  assert.equal(sea.emit('KeyF').stopped,true);
  assert.equal(sea.counts.fish,1); assert.equal(sea.counts.hull,0);
  assert.equal(sea.emit('KeyH').stopped,true); assert.equal(sea.counts.hull,1);
  const deck=fixture({deck:true,slots:['fish',null,null,null]});
  deck.emit('KeyE'); assert.equal(deck.counts.fish,0);
  deck.emit('KeyF'); assert.equal(deck.counts.fish,1);
  const shore=fixture({slots:['board',null,null,'fish']});
  shore.emit('KeyE'); shore.emit('KeyF'); assert.equal(shore.counts.board,1); assert.equal(shore.counts.fish,1);
});

test('Custom F weapon binding cannot steal the manual fishing key',()=>{ const c=fixture({weapon:'KeyF',slots:['board',null,null,'fish']});c.emit('KeyF');assert.equal(c.counts.fish,0);c.emit('KeyK');assert.equal(c.counts.fish,1);});
