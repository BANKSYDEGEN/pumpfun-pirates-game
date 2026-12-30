// The actual browser entry route is exercised separately with standard Gamepad API
// snapshots. These portable tests pin the controller/renderer lifecycle and
// same-frame/held-input fences without relying on a real controller or WebGL.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import * as campaign from '../js/dock/fifthLightCampaign.js';
import * as rules from '../js/dock/fifthLightLocal.js';
import {beacons} from '../js/dock/lights.js';
import {earned} from '../js/dock/drownedBellScenes.js';
import {binds} from '../js/keybinds.js';
import {BTN} from '../js/gamepad.js';
import {campaignTr as ct, language,onLanguageChange,setLanguage} from '../js/i18n.js';

const source=f=>readFileSync(new URL('../'+f,import.meta.url),'utf8');

function journal({stage=21,accepted=false}={}){
 let owner='test',live=true,foot=true,blocked=false,receiver,modeListener,subscribed=true;
 const w={x:210,z:-94.6,y:2.9,active:true,body:{}};
 const values=new Map([[rules.storyKey(owner),JSON.stringify({v:1,stage,accepted,step:0})]]);
 const document={hidden:false,querySelector:()=>null,getElementById:()=>null,createElement:element};
 function element(tag){
  return {tag,style:{},children:[],dataset:{},attrs:{},
   append(...children){this.children.push(...children)},
   contains(node){return this===node||this.children.some(c=>c.contains(node))},
   replaceChildren(...children){if(this.contains(document.activeElement))document.body.focus();this.children=children},
   setAttribute(k,v){this.attrs[k]=v},
   querySelector(selector){return this.querySelectorAll(selector)[0]||null},
   querySelectorAll(selector){
    const match=c=>selector==='button'||selector==='canvas'?c.tag===selector:
     selector==='[data-primary]'?!!c.dataset.primary:selector==='[data-journal-control]'?!!c.dataset.journalControl:false;
    return this.children.flatMap(c=>[...(match(c)?[c]:[]),...c.querySelectorAll(selector)])
   },
   focus(){document.activeElement=this},blur(){document.activeElement=document.body},
   addEventListener(){},remove(){},getContext:()=>null,scrollIntoView(){},
   click(){this.onclick?.({preventDefault(){},stopPropagation(){}})}
  };
 }
 document.body=element('body');document.activeElement=document.body;
 const stubs={...campaign,...rules,document,beacons,earned,cue:()=>null,THREE:{},ct,language,onLanguageChange,
  onPadMode:fn=>{modeListener=fn;return()=>subscribed=false},restorePadFocus:()=>false,padActive:()=>false,
  receiveVoyage:fn=>{receiver=fn;return()=>receiver=null},
  localStorage:{getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)},innerHeight:375};
 const code=source('js/dock/fifthLight.js').replace(/^import .*$/gm,'').replace('export function installVoyage','function installVoyage');
 const ctor=Function(...Object.keys(stubs),code+';return installVoyage')(...Object.values(stubs));
 const ctx={world:{footInteract:[],ground:()=>2.9},walker:{w},scope:()=>owner,live:()=>live,foot:()=>foot,blocked:()=>blocked,toast(){},
  battle:{me:{}},layout:{interact:[],FM:{LIGHTHOUSES:[]},footToHarbor:(x,z)=>[x,z],CO:{t2w:()=>[240,14]}},
  hero:()=>w,mooredBerth:()=>null,crate:()=>null,activity:()=>({}),hull:()=>1,atStand:()=>false};
 const ui=ctor(ctx);ui.tick(.13);
 const panel=document.body.children[0].children[0];
 const tick=()=>ui.tick(.13);
 const click=txt=>{const b=panel.querySelectorAll('button').find(b=>b.textContent===txt);assert.ok(b,txt);b.focus();b.click();tick();};
 return {ui,panel,w,values,tick,click,document,mode:on=>modeListener(on),scope:id=>{owner=id},block:v=>{blocked=v},
  live:v=>{live=v},foot:v=>{foot=v},report:a=>receiver?.(a,{}),subscribed:()=>subscribed};
}

test('only deliberate standalone pad entry focuses the journal; stable scene, skip and chart controls; no extra progression write',()=>{
 const j=journal(),{ui,panel,values,click,document}=j,save=values.get(rules.storyKey('test'));
 ui.padTracker();assert.equal(panel.dataset.campaignPad,'0');assert.equal(panel.querySelector('button').textContent,'MISSIONS ▴');
 assert.ok(ui.standalonePadReady());ui.padTracker(true);assert.equal(panel.dataset.campaignPad,'1');
 assert.equal(panel.querySelector('button').dataset.journalFocus,'campaign-close');
 assert.ok(panel.style.maxHeight.includes('env(safe-area-inset-bottom'));
 click('Scenes & playback');assert.equal(document.activeElement.textContent,'Close scenes');
 click('Skip cutscenes');assert.equal(document.activeElement.textContent,'Turn cutscenes on');
 assert.equal(values.get(rules.storySkipKey('test')),'1');
 click('Pilot’s treasure map');assert.equal(document.activeElement.textContent,'Fold the map');
 click('MISSIONS ▴');assert.equal(panel.dataset.campaignPad,'0');assert.equal(panel.querySelectorAll('button').length,1);
 assert.equal(values.get(rules.storyKey('test')),save);assert.equal(values.size,2);
 ui.dispose();assert.equal(j.subscribed(),false);
});
test('focus gates actual current contact, owner, block, live, foot, air and pad loss without stealing an NPC offer',()=>{
 const j=journal(),{ui,panel,w,values,tick}=j;
 Object.assign(w,{x:240,z:14,y:2.95});tick();
 assert.equal(ui.standalonePadReady(),false);ui.padTracker(true);assert.equal(panel.dataset.offerOpen,'1');assert.equal(panel.dataset.campaignPad,'0');
 ui.dismissOffer();tick();Object.assign(w,{x:210,z:-94.6,y:2.9});tick();
 for(const flag of ['air','ride','swim','rest']){w[flag]=true;assert.equal(ui.standalonePadReady(),false);w[flag]=false;}
 ui.padTracker(true);assert.equal(panel.dataset.campaignPad,'1');j.mode(false);assert.equal(panel.dataset.campaignPad,'0');
 ui.padTracker(true);j.click('Scenes & playback');const staleSkip=panel.querySelectorAll('button').find(b=>b.textContent==='Skip cutscenes');assert.ok(staleSkip);j.scope('other');staleSkip.click();
 assert.equal(panel.dataset.campaignPad,'0');assert.equal(values.has(rules.storySkipKey('test')),false);
 tick();ui.padTracker(true);assert.equal(panel.dataset.campaignPad,'1');j.block(true);ui.tick(.001);assert.equal(panel.dataset.campaignPad,'0');
 j.block(false);tick();ui.padTracker(true);j.foot(false);ui.tick(.001);assert.equal(panel.dataset.campaignPad,'0');
 j.foot(true);tick();ui.padTracker(true);j.live(false);ui.tick(.001);assert.equal(panel.dataset.campaignPad,'0');
 j.live(true);tick();ui.padTracker(true);ui.suspend();assert.equal(panel.dataset.campaignPad,'0');ui.dispose();
});
test('a real existing voyage progress event releases standalone focus without changing reward authority',()=>{
 const j=journal({stage:7,accepted:true});j.ui.padTracker(true);assert.equal(j.panel.dataset.campaignPad,'1');
 j.report('haul');assert.equal(j.panel.dataset.campaignPad,'0');assert.equal(JSON.parse(j.values.get(rules.storyKey('test'))).stage,8);
 assert.equal(j.values.size,1);j.ui.dispose();
});
test('dock routes the explicit standalone intent only if campaign is ready; active side quests retain LB priority',()=>{
 const code=source('js/dock/index.js'),m=code.match(/questLog: .*?, quests: .*?,\n\s*campaignPadReady:.*?,\n/);
 assert.ok(m);const calls=[];let side=false,ready=true;
 const route=runInNewContext('({'+m[0]+'})',{sideStory:{active:()=>side,padTracker:()=>calls.push('side')},story:{active:()=>true,standalonePadReady:()=>ready,padTracker:f=>calls.push(['main',f])}});
 assert.equal(route.campaignPadReady(),true);route.questLog(true);side=true;assert.equal(route.campaignPadReady(),false);route.questLog(true);
 side=false;ready=false;assert.equal(route.campaignPadReady(),false);route.questLog(false);
 assert.deepEqual(calls,[['main',true],'side',['main',false]]);
});
test('actual pad driver: menu-opened journal and held exit input do not jump, attack, move or look; fresh input works',async()=>{
 const win=new EventTarget(),body=new EventTarget(),classes=new Set(),pad=[null],calls=[],journalEl={dataset:{campaignPad:'0'}},keep={};
 const el=()=>({classList:{add(){},remove(){},contains:()=>false},style:{},querySelector:()=>null,querySelectorAll:()=>[],appendChild(){},matches:()=>false});
 body.querySelectorAll=()=>[];body.matches=()=>false;body.appendChild=()=>{};body.closest=()=>null;body.tagName='BODY';
 const document={documentElement:{classList:{add:(...c)=>c.forEach(x=>classes.add(x)),remove:(...c)=>c.forEach(x=>classes.delete(x)),contains:c=>classes.has(c),toggle(c,v){v?classes.add(c):classes.delete(c)}},dataset:{}},
  body,head:el(),createElement:el,querySelector:()=>null,querySelectorAll:()=>[],getElementById:id=>id==='first-voyage-journal'?journalEl:null,get activeElement(){return body;}};
 class KE extends Event{constructor(t,o={}){super(t,o);this.code=o.code;}}
 body.addEventListener('keydown',e=>calls.push('key:'+e.code));
 for(const [k,v] of Object.entries({window:win,document,navigator:{userAgent:'Mozilla/5.0',getGamepads:()=>pad},location:{search:''},addEventListener:win.addEventListener.bind(win),KeyboardEvent:KE,getComputedStyle:()=>({}),innerWidth:960,innerHeight:540})){
  keep[k]=Object.getOwnPropertyDescriptor(globalThis,k);Object.defineProperty(globalThis,k,{value:v,configurable:true,writable:true});
 }
 try{
  const gp=await import('../js/gamepad.js?journal1275='+Date.now());
  gp.registerPadDock({on:()=>true,onFoot:()=>true,zone:()=>false,armed:()=>true,quests:()=>true,campaignPadReady:()=>true,
   questLog:f=>{assert.equal(f,true);journalEl.dataset.campaignPad='1';calls.push('entry');},
   prompts:()=>[],jump:()=>calls.push('jump'),move:(x,y,act)=>{if(act)calls.push('move')},look:()=>calls.push('look'),ads:()=>{}});
  const drv=gp.initGamepad({game:()=>({state:'playing',mode:'pvp'}),binds,spectating:()=>false});
  const input=(b=[],axes=[0,0,0,0])=>{const first=!pad[0];pad[0]={index:0,id:'Xbox Wireless Controller',connected:true,mapping:'standard',axes,buttons:Array.from({length:17},(_,i)=>({pressed:b.includes(i),value:b.includes(i)?1:0}))};
   if(first)win.dispatchEvent(Object.assign(new Event('gamepadconnected'),{gamepad:pad[0]}));drv.tick(.016);};
  input([BTN.RB]);input();calls.length=0;
  // Missions / pause menu owns explicit journal entry now, not L1.
  journalEl.dataset.campaignPad='1';calls.push('entry');
  input([BTN.A,BTN.RT],[.9,.4,.9,.3]);assert.deepEqual(calls,['entry']);assert.equal(drv.mode,'ui');
  // Account, block or Back may remove the explicit layer before the next poll.
  journalEl.dataset.campaignPad='0';
  input([BTN.A,BTN.RT],[.9,.4,.9,.3]);input([BTN.A,BTN.RT],[.9,.4,.9,.3]);
  assert.deepEqual(calls,['entry']);assert.equal(drv.mode,'foot');
  input();input([BTN.A]);assert.deepEqual(calls,['entry','jump']);
 }finally{for(const [k,v] of Object.entries(keep)){if(v)Object.defineProperty(globalThis,k,v);else delete globalThis[k];}}
});

test('current campaign clue and focused controller controls switch languages without changing the journal',async()=>{
 await setLanguage('en',false);
 const j=journal({stage:9,accepted:true}),{ui,panel,w,values,tick,document,click}=j;
 const key=rules.storyKey('test'),save=values.get(key);
 ui.padTracker(true);assert.equal(panel.dataset.campaignPad,'1');
 click('Scenes & playback');
 await setLanguage('es',false);
 assert.equal(panel.dataset.campaignPad,'1');
 assert.equal(document.activeElement.textContent,'Cerrar escenas');
 assert.equal(values.get(key),save);assert.equal(values.size,1);
 await setLanguage('ja',false);
 assert.equal(document.activeElement.textContent,'シーン一覧を閉じる');
 assert.equal(values.get(key),save);assert.equal(values.size,1);
 await setLanguage('en',false);assert.equal(document.activeElement.textContent,'Close scenes');
 ui.dismissOffer();tick();
 Object.assign(w,{x:285.5,z:107,y:2.73});tick();ui.padTracker(true);
 assert.equal(panel.dataset.offerOpen,'1');
 const button=()=>panel.querySelectorAll('button').find(b=>b.dataset.journalControl==='answer:powder');
 assert.equal(button().textContent,'Powder · broken left wing');button().focus();
 await setLanguage('es',false);assert.match(panel.children.map(x=>x.textContent).join(' '),/ala izquierda rota/);
 assert.equal(button().textContent,'Pólvora · ala izquierda rota');assert.equal(document.activeElement,button());
 click('Ron · ala derecha rota');assert.equal(values.get(key),save);
 await setLanguage('ja',false);assert.match(panel.children.map(x=>x.textContent).join(' '),/左の翼が折れたカモメ/);
 assert.equal(button().textContent,'火薬 · 左の翼が折れている');assert.equal(values.get(key),save);
 await setLanguage('en',false);assert.equal(button().textContent,'Powder · broken left wing');
 click('Canvas · whole gull');assert.equal(values.get(key),save);
 await setLanguage('ja',false);click('火薬 · 左の翼が折れている');
 assert.equal(JSON.parse(values.get(key)).stage,10);assert.equal(values.size,1);assert.ok(!panel.children.some(el=>el.textContent?.includes('証拠と一致しません')));
 ui.dispose();await setLanguage('en',false);
});
