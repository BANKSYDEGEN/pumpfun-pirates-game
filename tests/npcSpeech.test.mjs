import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, statSync} from 'node:fs';
import {connectNpcSpeech, endNpcLine, npcLine, activeNpc} from '../js/npcSpeech.js';
const read = path => readFileSync(new URL('../'+path,import.meta.url),'utf8');

test('all local and peer wheel actions are motion and text only, even with old voice options', async t => {
  const elements = new Map(), poses = [], sent = [];
  let talk = 0, downloads = 0, played = 0, time = 4000;
  t.mock.method(performance, 'now', () => time);
  function element() {
    return {classList:{add(){},remove(){},toggle(){}},setAttribute(){},addEventListener(){},
      contains:()=>false,remove(){},style:{},appendChild(el){if (el.id) elements.set(el.id,el);this.last=el;}};
  }
  globalThis.document={body:element(),createElement:element,getElementById:k=>elements.get(k),addEventListener(){}};
  globalThis.localStorage={getItem:()=>null};
  globalThis.addEventListener=()=>{};
  globalThis.window={};
  globalThis.fetch=async()=>{downloads++;throw Error('emote requested an asset')};
  connectNpcSpeech({enabled:()=>true,play:()=>{played++}});
  const {EMOTES,initEmotes,sendEmote,showEmote,clearEmotes}=await import('../js/emotes.js');
  const me={alive:true}, other={alive:true}, anchor={userData:{v4:{talk:()=>talk++}},parent:{}};
  initEmotes({canEmote:()=>true,getPlayer:()=>me,send:i=>sent.push(i),foot:i=>{poses.push(i);return anchor;}});
  assert.equal(EMOTES.length,8);
  for(let i=0;i<8;i++){
    time+=2200;
    assert.equal(sendEmote(i),true);
    assert.equal(sendEmote(i),false);
    assert.equal(showEmote(other,i,{body:i%2?'f':'m',pitch:1.2,vol:1,anchor}),true);
    assert.ok(elements.get('emote-bubbles').last.textContent.includes(EMOTES[i].t));
  }
  assert.equal(sendEmote(8),false);
  assert.deepEqual(poses,[0,1,2,3,4,5,6,7]);assert.deepEqual(sent,poses);
  assert.equal(talk+downloads+played,0);
  clearEmotes();
  assert.doesNotMatch(read('js/emotes.js'), /audio\.js|\.talk\b|speechSynthesis|crewVoices|npcLine/);
  assert.doesNotMatch(read('js/audio.js'), /pirateVoice|crewCall|vo_(?:arrr|fire|attack)|\.emote\b|emote:\s*\(/);
  assert.match(read('js/pvp.js'), /peerEmote\?\.\(m\.i, m\.e\)/);
  assert.match(read('js/pvp.js'), /showEmote\(p\.ship, m\.e, \{ anchor \}\)/);
});

function setup() {
  const requests=[],sources=[];
  let enabled=true;
  const engine={enabled:()=>enabled,small:()=>true,decode:async()=>({duration:1}),play:()=>{
    const src={stopped:false,stop(){this.stopped=true}};sources.push(src);return src;
  }};
  connectNpcSpeech(engine);
  globalThis.fetch=async(url,init)=>{requests.push({url,init});return {ok:true,arrayBuffer:async()=>new ArrayBuffer(2)}};
  return {requests,sources,engine,disable:()=>enabled=false};
}
test('only NPC interactions load allowlisted clips, with no repeat, overlap, or wardrobe triggers', async()=>{
  const {requests,sources,disable}=setup();
  for(const [scope,id] of [['emote','arr'],['keeper','wardrobe'],['keeper','crew'],['trade','bag'],['keeper','../../anything']])
    assert.equal(await npcLine(scope,id),false);
  assert.equal(requests.length,0);
  assert.equal(await npcLine('keeper','shipwright'),true);
  assert.equal(await npcLine('keeper','shipwright'),false);
  assert.equal(await npcLine('voyage','shirt'),true);
  assert.equal(sources[0].stopped,true);
  endNpcLine('keeper');assert.equal(activeNpc(),'voyage.shirt');
  sources[1].onended();assert.equal(activeNpc(),null);
  assert.equal(await npcLine('voyage','shirt'),false);
  assert.deepEqual(requests.map(r=>r.url),['./assets/audio/npc/shipwright.mp3','./assets/audio/npc/redcoat.mp3']);
  disable();assert.equal(await npcLine('keeper','muskets'),false);
  assert.equal(requests.length,2);
});
test('late loads and decodes cannot speak after closing, switching counters or changing context',async()=>{
  const {engine,sources,requests}=setup();
  let release;
  const first=npcLine('voyage','shirt');endNpcLine('voyage');
  assert.ok(requests[0].init.signal.aborted);assert.equal(await first,false);
  engine.decode=()=>new Promise(r=>release=r);
  const second=npcLine('keeper','muskets');
  await new Promise(resolve=>setImmediate(resolve));
  endNpcLine('keeper');release({duration:1});
  assert.equal(await second,false);
  engine.decode=async()=>({duration:1});
  let valid=true;
  const third=npcLine('voyage','pickup',()=>valid);valid=false;
  assert.equal(await third,false);
  assert.equal(sources.length,0);
  globalThis.fetch=async()=>({ok:false});
  assert.equal(await npcLine('story','redcoat'),false);
  assert.equal(activeNpc(),null);
});
test('every NPC file is present and credited, with no voice in the eager shell',()=>{
  const ids=[...read('js/npcSpeech.js').matchAll(/^\s*'[\w.]+': '(\w+)'/gm)].map(m=>m[1]);
  assert.equal(new Set(ids).size,8);
  const credits=read('assets/audio/npc/CREDITS.md');
  for(const id of new Set(ids)){
    const path='assets/audio/npc/'+id+'.mp3';
    assert.ok(statSync(new URL('../'+path,import.meta.url)).size>1000);
    assert.ok(credits.includes(id+'.mp3'));
  }
  assert.ok(read('sw.js').includes('"./js/npcSpeech.js"'));
  assert.doesNotMatch(read('sw.js'),/assets\/audio\/(?:npc\/|vo_)/);
});

test('NPC receipts are scoped to physical visits with unchanged authority, no remote or virtual speakers',()=>{
  const shop=read('js/islandShop.js'),vo=read('js/dock/firstVoyage.js'),story=read('js/dock/storyMissions.js');
  assert.match(shop,/physicalCounter=opts\.from==='island'/);
  assert.match(shop,/visit === shopVisit && source === provider && vendor === view.vendor && state\?\.source !== 'mock'/);
  assert.match(shop,/if \(r\?\.ok\) keeperReceipt/);
  assert.match(vo,/o\.castId!=='foreman'/);
  assert.match(story,/if \(o\.quote && !o\.remote\) npcLine/);
  assert.doesNotMatch(read('js/npcSpeech.js'),/speechSynthesis|getUserMedia|RTCPeerConnection|WebSocket|trade\.|story\.completed|keeper\.clothes/);
});
